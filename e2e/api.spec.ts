import { type APIRequestContext, expect, test } from "@playwright/test";
import type { ServerMessage } from "../src/worker/room";

// The WebSocket API is checked directly, without a browser.
const WS = "ws://127.0.0.1:8787";

type Socket = { ws: WebSocket; log: ServerMessage[]; closeCode?: number };

async function connect(
	code: string,
	name: string,
	playerId?: string,
): Promise<Socket> {
	const ws = new WebSocket(`${WS}/api/games/${code}/ws`);
	const sock: Socket = { ws, log: [] };
	ws.addEventListener("message", (e) =>
		sock.log.push(JSON.parse(e.data as string) as ServerMessage),
	);
	ws.addEventListener("close", (e) => {
		sock.closeCode = e.code;
	});
	await new Promise<void>((resolve, reject) => {
		ws.addEventListener("open", () => resolve());
		ws.addEventListener("error", () => reject(new Error("websocket failed")));
	});
	ws.send(JSON.stringify({ type: "join", name, playerId }));
	return sock;
}

// Waits for a message matching `pred` and returns it.
async function waitFor(sock: Socket, pred: (m: ServerMessage) => boolean) {
	await expect.poll(() => sock.log.some(pred), { timeout: 4000 }).toBe(true);
	return sock.log.find(pred) as ServerMessage;
}

const send = (sock: Socket, msg: object) => sock.ws.send(JSON.stringify(msg));

// Two players in a started game. Anna (host) is first.
async function startedGame(request: APIRequestContext) {
	const created = await request.post("/api/games");
	const { code } = (await created.json()) as { code: string };
	const anna = await connect(code, "Anna");
	const annaId = (await waitFor(anna, (m) => m.type === "joined")) as Extract<
		ServerMessage,
		{ type: "joined" }
	>;
	const ben = await connect(code, "Ben");
	await waitFor(ben, (m) => m.type === "joined");
	await waitFor(anna, (m) => m.type === "state" && m.room.players.length === 2);
	send(anna, { type: "start" });
	await waitFor(anna, (m) => m.type === "state" && m.room.status === "playing");
	return { code, anna, ben, annaId: annaId.playerId };
}

test("create returns a 4-character join code", async ({ request }) => {
	const res = await request.post("/api/games");
	expect(res.status()).toBe(201);
	const { code } = (await res.json()) as { code: string };
	expect(code).toMatch(/^[A-HJ-KM-NP-Z2-9]{4}$/);
});

test("the server enforces turns and rolls the dice", async ({ request }) => {
	const { anna, ben } = await startedGame(request);

	send(ben, { type: "roll" });
	await waitFor(ben, (m) => m.type === "error" && m.error === "not_your_turn");

	send(anna, { type: "roll" });
	const rolled = (await waitFor(
		ben,
		(m) => m.type === "state" && m.room.turn.rollNumber === 1,
	)) as Extract<ServerMessage, { type: "state" }>;
	const dice = rolled.room.turn.roll ?? [];
	expect(dice).toHaveLength(5);
	expect(dice.every((d) => d >= 1 && d <= 6)).toBe(true);
});

test("a score uses the server's value, passes the turn, and bad moves are rejected", async ({
	request,
}) => {
	const { anna, ben } = await startedGame(request);
	send(anna, { type: "roll" });
	const rolled = (await waitFor(
		ben,
		(m) => m.type === "state" && m.room.turn.rollNumber === 1,
	)) as Extract<ServerMessage, { type: "state" }>;
	const dice = rolled.room.turn.roll ?? [];

	// The client sends only the cell. The server works out the value.
	send(anna, { type: "score", category: 0, index: 0 });
	const scored = (await waitFor(
		ben,
		(m) => m.type === "state" && m.room.turn.playerIndex === 1,
	)) as Extract<ServerMessage, { type: "state" }>;
	const fours = dice.filter((d) => d === 4).reduce((a, b) => a + b, 0);
	expect(scored.room.players[0].values.Fours[0]).toBe(
		fours === 0 ? "X" : fours,
	);

	// Ben can't score a cell out of order, or send junk.
	send(ben, { type: "roll" });
	await waitFor(ben, (m) => m.type === "state" && m.room.turn.rollNumber === 1);
	send(ben, { type: "score", category: 0, index: 3 });
	await waitFor(ben, (m) => m.type === "error" && m.error === "invalid_cell");
	ben.ws.send("not json");
	await waitFor(ben, (m) => m.type === "error" && m.error === "bad_message");
});

test("a late joiner is refused and the socket is closed", async ({
	request,
}) => {
	const { code } = await startedGame(request);
	const late = await connect(code, "Late");
	await waitFor(late, (m) => m.type === "error" && m.error === "game_started");
	await expect.poll(() => late.closeCode, { timeout: 4000 }).toBe(4000);
});

test("reconnecting with a playerId keeps the same seat", async ({
	request,
}) => {
	const { code, annaId } = await startedGame(request);
	const back = await connect(code, "Anna", annaId);
	const joined = (await waitFor(back, (m) => m.type === "joined")) as Extract<
		ServerMessage,
		{ type: "joined" }
	>;
	expect(joined.playerId).toBe(annaId);
});

test("an unknown game returns 404", async ({ request }) => {
	const res = await request.get("/api/games/ZZZZ/ws", {
		headers: { Upgrade: "websocket" },
	});
	expect(res.status()).toBe(404);
});
