import { env } from "cloudflare:workers";
import { getGame } from "../../../../../worker/api";

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ id: string }> },
) {
	const { id } = await params;
	return getGame(request, env, id);
}
