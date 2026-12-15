import { DurableObject } from "cloudflare:workers";
import { totalScore } from "@/shared/rules";
import { me } from "@/worker/auth";
import {
	cryptoRng,
	newRoom,
	parseClientMessage,
	type Room,
	type ServerMessage,
	transition,
} from "@/worker/room";

interface Attachment {
	playerId?: string;
	// OIDC sub of the signed-in user who opened this socket, if any.
	userId?: string;
}

// One instance per join code. Cloudflare runs one live copy at a time and
// serializes its events, so messages from different players can't race.
export class GameRoom extends DurableObject<Env> {
	// Called by the Worker when creating a game. Returns false if the code is taken.
	async init(code: string): Promise<boolean> {
		if (await this.load()) return false;
		await this.save(newRoom(code));
		return true;
	}

	async fetch(request: Request): Promise<Response> {
		if (request.headers.get("Upgrade") !== "websocket") {
			return new Response("Expected websocket", { status: 426 });
		}
		if (!(await this.load())) {
			return new Response("Game not found", { status: 404 });
		}

		const [client, server] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(server);
		server.serializeAttachment({
			userId: (await me(request, this.env))?.sub,
		} satisfies Attachment);
		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
		const msg = parseClientMessage(parseJson(raw));
		if (!msg) return this.send(ws, { type: "error", error: "bad_message" });

		const room = await this.load();
		if (!room) return;

		const attachment = ws.deserializeAttachment() as Attachment | null;
		const result = transition(room, attachment?.playerId, msg, {
			newId: () => crypto.randomUUID(),
			rng: cryptoRng,
		});

		if (!result.ok) {
			if (msg.type === "join") {
				// State goes first so the client shows the error after it clears state.
				// Closing with 4000 tells the client not to retry.
				this.send(ws, { type: "state", room });
				this.send(ws, { type: "error", error: result.error });
				ws.close(4000, result.error);
			} else {
				this.send(ws, { type: "error", error: result.error });
			}
			return;
		}

		if (msg.type === "join") {
			ws.serializeAttachment({
				playerId: result.playerId,
				userId: attachment?.userId,
			} satisfies Attachment);
			if (attachment?.userId) {
				await this.setOwner(result.playerId as string, attachment.userId);
			}
			this.send(ws, { type: "joined", playerId: result.playerId as string });
		}
		await this.save(result.room);
		this.broadcast(result.room);
		if (result.room.status === "finished" && room.status !== "finished") {
			await this.recordResults(result.room);
		}
	}

	webSocketClose(ws: WebSocket, code: number, reason: string) {
		// Required by the hibernation API. Reply so the close handshake finishes.
		// 1005 and 1006 mean the client sent no close frame, and they can't be sent back.
		if (code !== 1005 && code !== 1006) ws.close(code, reason);
	}

	// Owners live apart from Room, which is broadcast to every player.
	private async setOwner(playerId: string, userId: string) {
		const owners =
			(await this.ctx.storage.get<Record<string, string>>("owners")) ?? {};
		owners[playerId] ??= userId;
		await this.ctx.storage.put("owners", owners);
	}

	// Every multiplayer player gets a row. Anonymous players have a NULL user_id.
	private async recordResults(room: Room) {
		const owners =
			(await this.ctx.storage.get<Record<string, string>>("owners")) ?? {};
		const { DB } = this.env;
		const inserts = room.players.map((p) =>
			DB.prepare(
				"INSERT OR IGNORE INTO game_results (id, game_id, user_id, game_type, score, board) VALUES (?, ?, ?, 'multiplayer', ?, ?)",
			).bind(
				crypto.randomUUID(),
				room.code,
				owners[p.id] ?? null,
				totalScore(p.values),
				JSON.stringify(p.values),
			),
		);
		if (inserts.length) await DB.batch(inserts);
	}

	private async load(): Promise<Room | undefined> {
		return this.ctx.storage.get<Room>("room");
	}

	private save(room: Room): Promise<void> {
		return this.ctx.storage.put("room", room);
	}

	private send(ws: WebSocket, msg: ServerMessage) {
		ws.send(JSON.stringify(msg));
	}

	// Only sockets that have joined get state. Sockets that never joined
	// can't see the game.
	private broadcast(room: Room) {
		const payload = JSON.stringify({
			type: "state",
			room,
		} satisfies ServerMessage);
		for (const ws of this.ctx.getWebSockets()) {
			const attachment = ws.deserializeAttachment() as Attachment | null;
			if (attachment?.playerId) ws.send(payload);
		}
	}
}

function parseJson(raw: string | ArrayBuffer): unknown {
	try {
		return JSON.parse(
			typeof raw === "string" ? raw : new TextDecoder().decode(raw),
		);
	} catch {
		return null;
	}
}
