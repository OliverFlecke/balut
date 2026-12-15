import { env } from "cloudflare:workers";
import { listGames } from "../../../../worker/api";

export function GET(request: Request) {
	return listGames(request, env, new URL(request.url));
}
