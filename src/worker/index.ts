import handler from "vinext/server/app-router-entry";
import { CORS, connectGame, createGame } from "@/worker/api";
import { callback, login, logout } from "@/worker/auth";

export { GameRoom } from "@/worker/GameRoom";

// Only what needs the Worker entry stays here: Durable Object routes and auth.
// Everything else (REST under /api/) is an app route handler in src/app/api/.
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

		// Everything else is the vinext App Router, including src/app/api/.
		return handler.fetch(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
