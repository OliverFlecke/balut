import { isFinishedBoard, totalScore } from "@/shared/rules";
import { me } from "@/worker/auth";

// Same alphabet as before, without I, L, O, 0, 1 so codes are easy to read out loud.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = new RegExp(`^[${ALPHABET}]{4}$`);
export const CORS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

export function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json", ...CORS },
	});
}

const unauthorized = () =>
	Response.json({ error: "unauthorized" }, { status: 401 });

function randomCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(4));
	return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

// POST /api/games
export async function createGame(ctx: ExecutionContext): Promise<Response> {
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

// GET /api/games/:code/ws (WebSocket upgrade)
export function connectGame(
	request: Request,
	ctx: ExecutionContext,
	rawCode: string,
): Response | Promise<Response> {
	const code = rawCode.toUpperCase();
	if (!CODE_RE.test(code)) return json({ error: "not_found" }, 404);
	return ctx.exports.GameRoom.get(ctx.exports.GameRoom.idFromName(code)).fetch(
		request,
	);
}

// GET /api/me. No CORS: the session is user-specific and must stay same-origin.
export async function getMe(request: Request, env: Env): Promise<Response> {
	return Response.json(await me(request, env));
}

// GET /api/stats/me
export async function getMyStats(
	request: Request,
	env: Env,
): Promise<Response> {
	const session = await me(request, env);
	if (!session) return unauthorized();
	const rows = await env.DB.prepare(
		"SELECT r.game_type, COUNT(*) AS played, SUM(r.game_type = 'multiplayer' AND r.score = (SELECT MAX(g.score) FROM game_results g WHERE g.game_id = r.game_id)) AS wins, SUM(r.score) AS total, ROUND(AVG(r.score), 1) AS average, MAX(r.score) AS best, MIN(r.score) AS worst FROM game_results r WHERE r.user_id = ? GROUP BY r.game_type",
	)
		.bind(session.sub)
		.all<{ game_type: string }>();
	const byType = Object.fromEntries(rows.results.map((r) => [r.game_type, r]));
	return Response.json({
		multiplayer: byType.multiplayer ?? null,
		single: byType.single ?? null,
	});
}

// GET /api/stats/games?page=N
export async function listGames(
	request: Request,
	env: Env,
	url: URL,
): Promise<Response> {
	const session = await me(request, env);
	if (!session) return unauthorized();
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

// GET /api/stats/games/:id
export async function getGame(
	request: Request,
	env: Env,
	gameId: string,
): Promise<Response> {
	const session = await me(request, env);
	if (!session) return unauthorized();
	const { results } = await env.DB.prepare(
		"SELECT user_id, game_type, finished_at, score, board FROM game_results WHERE game_id = ? ORDER BY score DESC",
	)
		.bind(gameId)
		.all<{
			user_id: string | null;
			game_type: string;
			finished_at: string;
			score: number;
			board: string;
		}>();
	// Only players in the game can see it. Other players are anonymous here: no user IDs.
	const mine = results.find((r) => r.user_id === session.sub);
	if (!mine) return Response.json({ error: "not_found" }, { status: 404 });
	return Response.json({
		game_id: gameId,
		game_type: mine.game_type,
		finished_at: mine.finished_at,
		players: results.map((r) => ({
			you: r.user_id === session.sub,
			score: r.score,
			placement: 1 + results.filter((o) => o.score > r.score).length,
			board: JSON.parse(r.board),
		})),
	});
}

// POST /api/stats/single
// The client sends one UUID per finished board, so a retried submit is ignored.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveSingleGame(
	request: Request,
	env: Env,
): Promise<Response> {
	const session = await me(request, env);
	if (!session) return unauthorized();
	const body = (await request.json().catch(() => null)) as {
		values?: unknown;
		gameId?: unknown;
	} | null;
	const { values, gameId } = body ?? {};
	if (!isFinishedBoard(values))
		return Response.json({ error: "bad_board" }, { status: 400 });
	if (typeof gameId !== "string" || !UUID.test(gameId))
		return Response.json({ error: "bad_game_id" }, { status: 400 });
	// Score is recomputed here, not trusted from the client.
	await env.DB.prepare(
		"INSERT OR IGNORE INTO game_results (id, game_id, user_id, game_type, score, board) VALUES (?, ?, ?, 'single', ?, ?)",
	)
		.bind(
			crypto.randomUUID(),
			gameId,
			session.sub,
			totalScore(values),
			JSON.stringify(values),
		)
		.run();
	return Response.json({ ok: true }, { status: 201 });
}
