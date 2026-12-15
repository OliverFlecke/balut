import handler from "vinext/server/app-router-entry";
import {
	CORS,
	connectGame,
	createGame,
	getGame,
	getMe,
	getMyStats,
	json,
	listGames,
	saveSingleGame,
} from "./api";
import { callback, login, logout } from "./auth";

export { GameRoom } from "./GameRoom";

export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);
		const { method } = request;
		const path = url.pathname;

		if (method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS });
		}

		switch (`${method} ${path}`) {
			case "POST /api/games":
				return createGame(ctx);
			case "GET /api/me":
				return getMe(request, env);
			case "GET /api/stats/me":
				return getMyStats(request, env);
			case "GET /api/stats/games":
				return listGames(request, env, url);
			case "POST /api/stats/single":
				return saveSingleGame(request, env);
			case "GET /auth/login":
				return login(request, env);
			case "GET /auth/callback":
				return callback(request, env);
			case "POST /auth/logout":
				return logout(request, env);
		}

		// Parameterized paths can't be switch cases.
		const game = path.match(/^\/api\/games\/([^/]+)\/ws$/);
		if (game && request.headers.get("Upgrade") === "websocket") {
			return connectGame(request, ctx, game[1]);
		}
		const statsGame = path.match(/^\/api\/stats\/games\/([^/]+)$/);
		if (statsGame && method === "GET") {
			return getGame(request, env, statsGame[1]);
		}

		if (path.startsWith("/api/")) return json({ error: "not_found" }, 404);

		// Everything else is the vinext App Router.
		return handler.fetch(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
