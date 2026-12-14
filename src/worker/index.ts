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
				"SELECT r.game_type, COUNT(*) AS played, SUM(r.game_type = 'multiplayer' AND r.score = (SELECT MAX(g.score) FROM game_results g WHERE g.game_id = r.game_id)) AS wins, SUM(r.score) AS total, ROUND(AVG(r.score), 1) AS average, MAX(r.score) AS best, MIN(r.score) AS worst FROM game_results r WHERE r.user_id = ? GROUP BY r.game_type",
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
		if (url.pathname === "/api/stats/games" && request.method === "GET") {
			const session = await me(request, env);
			if (!session)
				return Response.json({ error: "unauthorized" }, { status: 401 });
			const size = 20;
			const page = Math.max(
				1,
				Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
			);
			// Placement and player count are derived from the rows of each game.
			// Player count only counts signed-in players.
			const [count, rows] = await Promise.all([
				env.DB.prepare(
					"SELECT COUNT(*) AS total FROM game_results WHERE user_id = ?",
				)
					.bind(session.sub)
					.first<{ total: number }>(),
				env.DB.prepare(
					`SELECT r.game_id, r.game_type, r.finished_at, r.score,
						CASE WHEN r.game_type = 'multiplayer' THEN (SELECT COUNT(*) FROM game_results g WHERE g.game_id = r.game_id) END AS player_count,
						CASE WHEN r.game_type = 'multiplayer' THEN (SELECT COUNT(*) FROM game_results g WHERE g.game_id = r.game_id AND g.score > r.score) + 1 END AS placement
					FROM game_results r WHERE r.user_id = ?
					ORDER BY r.finished_at DESC, r.id DESC LIMIT ? OFFSET ?`,
				)
					.bind(session.sub, size, (page - 1) * size)
					.all(),
			]);
			return Response.json({
				page,
				size,
				total: count?.total ?? 0,
				games: rows.results,
			});
		}
		const gameMatch = url.pathname.match(/^\/api\/stats\/games\/([^/]+)$/);
		if (gameMatch && request.method === "GET") {
			const session = await me(request, env);
			if (!session)
				return Response.json({ error: "unauthorized" }, { status: 401 });
			const gameId = gameMatch[1];
			const { results } = await env.DB.prepare(
				"SELECT user_id, game_type, finished_at, score, board FROM game_results WHERE game_id = ? ORDER BY score DESC",
			)
				.bind(gameId)
				.all<{
					user_id: string;
					game_type: string;
					finished_at: string;
					score: number;
					board: string;
				}>();
			// Only players in the game can see it. Other players are anonymous here: no user IDs.
			if (!results.some((r) => r.user_id === session.sub))
				return Response.json({ error: "not_found" }, { status: 404 });
			const mine = results.find((r) => r.user_id === session.sub);
			return Response.json({
				game_id: gameId,
				game_type: mine?.game_type,
				finished_at: mine?.finished_at,
				players: results.map((r) => ({
					you: r.user_id === session.sub,
					score: r.score,
					placement: 1 + results.filter((o) => o.score > r.score).length,
					board: JSON.parse(r.board),
				})),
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
