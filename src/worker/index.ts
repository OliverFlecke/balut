import handler from "vinext/server/app-router-entry";
import { isFinishedBoard, totalScore } from "../shared/rules";
import { callback, login, logout, me } from "./auth";

export { GameRoom } from "./GameRoom";

// Same alphabet as before, without I, L, O, 0, 1 so codes are easy to read out loud.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = new RegExp(`^[${ALPHABET}]{4}$`);
const CORS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);

		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS });
		}

		if (url.pathname === "/api/games" && request.method === "POST") {
			// Retry on the rare collision with an existing code.
			for (let attempt = 0; attempt < 5; attempt++) {
				const code = randomCode();
				const stub = ctx.exports.GameRoom.get(
					ctx.exports.GameRoom.idFromName(code),
				);
				if (await stub.init(code)) {
					return json({ code }, 201);
				}
			}
			return json({ error: "could_not_allocate_code" }, 503);
		}

		const match = url.pathname.match(/^\/api\/games\/([^/]+)\/ws$/);
		if (match && request.headers.get("Upgrade") === "websocket") {
			const code = match[1].toUpperCase();
			if (!CODE_RE.test(code)) return json({ error: "not_found" }, 404);
			return ctx.exports.GameRoom.get(
				ctx.exports.GameRoom.idFromName(code),
			).fetch(request);
		}

		if (url.pathname === "/auth/login") return login(request, env);
		if (url.pathname === "/auth/callback") return callback(request, env);
		if (url.pathname === "/auth/logout" && request.method === "POST")
			return logout(request, env);
		// No CORS here: the session is user-specific and must stay same-origin.
		if (url.pathname === "/api/me")
			return Response.json(await me(request, env));
		if (url.pathname === "/api/stats/me") {
			const session = await me(request, env);
			if (!session)
				return Response.json({ error: "unauthorized" }, { status: 401 });
			const rows = await env.DB.prepare(
				"SELECT r.game_type, COUNT(*) AS played, SUM(r.game_type = 'multiplayer' AND r.score = (SELECT MAX(g.score) FROM game_results g WHERE g.game_id = r.game_id)) AS wins, ROUND(AVG(r.score), 1) AS average, MAX(r.score) AS best FROM game_results r WHERE r.user_id = ? GROUP BY r.game_type",
			)
				.bind(session.sub)
				.all<{ game_type: string }>();
			const byType = Object.fromEntries(
				rows.results.map((r) => [r.game_type, r]),
			);
			return Response.json({
				multiplayer: byType.multiplayer ?? null,
				single: byType.single ?? null,
			});
		}
		if (url.pathname === "/api/stats/single" && request.method === "POST") {
			const session = await me(request, env);
			if (!session)
				return Response.json({ error: "unauthorized" }, { status: 401 });
			const body = (await request.json().catch(() => null)) as {
				values?: unknown;
			} | null;
			const values = body?.values;
			if (!isFinishedBoard(values))
				return Response.json({ error: "bad_board" }, { status: 400 });
			// Score is recomputed here, not trusted from the client.
			await env.DB.prepare(
				"INSERT INTO game_results (game_id, user_id, game_type, score, board) VALUES (?, ?, 'single', ?, ?)",
			)
				.bind(
					crypto.randomUUID(),
					session.sub,
					totalScore(values),
					JSON.stringify(values),
				)
				.run();
			return Response.json({ ok: true }, { status: 201 });
		}

		if (url.pathname.startsWith("/api/"))
			return json({ error: "not_found" }, 404);

		// Everything else is the vinext App Router.
		return handler.fetch(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;

function randomCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(4));
	return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json", ...CORS },
	});
}
