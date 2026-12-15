import { env } from "cloudflare:workers";
import { getMe } from "../../../worker/api";

export function GET(request: Request) {
	return getMe(request, env);
}
