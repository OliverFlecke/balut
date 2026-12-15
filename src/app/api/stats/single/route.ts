import { env } from "cloudflare:workers";
import { saveSingleGame } from "../../../../worker/api";

export function POST(request: Request) {
	return saveSingleGame(request, env);
}
