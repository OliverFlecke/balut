import { env } from "cloudflare:workers";
import { getMyStats } from "../../../../worker/api";

export function GET(request: Request) {
	return getMyStats(request, env);
}
