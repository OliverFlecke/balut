import { describe, expect, it } from "vitest";
import { getGame } from "@/worker/api";
import { signJwt } from "@/worker/auth";

// Fake env: a session secret and a DB that returns fixed rows for any query.
const fakeEnv = (rows: unknown[]) =>
	({
		SESSION_SECRET: "test-secret",
		DB: {
			prepare: () => ({
				bind: () => ({ all: async () => ({ results: rows }) }),
			}),
		},
	}) as unknown as Env;

const requestAs = async (sub: string, env: Env) => {
	const token = await signJwt(env, { sub, name: "test" }, 60);
	return new Request("https://example.test/api/stats/games/G1", {
		headers: { Cookie: `balut_session=${token}` },
	});
};

const row = (user_id: string, score: number) => ({
	user_id,
	game_type: "multiplayer",
	finished_at: "2026-01-01 10:00:00",
	score,
	board: "{}",
});

describe("getGame", () => {
	it("returns 404 to a user who did not play the game", async () => {
		const env = fakeEnv([row("alice", 100)]);
		const res = await getGame(await requestAs("bob", env), env, "G1");
		expect(res.status).toBe(404);
	});

	it("marks the caller's board and ranks everyone by score", async () => {
		// Rows come back ordered by score, as the real query does.
		const env = fakeEnv([row("alice", 150), row("carol", 150), row("bob", 90)]);
		const body = (await (
			await getGame(await requestAs("bob", env), env, "G1")
		).json()) as { players: { you: boolean; placement: number }[] };
		expect(body.players.map((p) => [p.you, p.placement])).toEqual([
			[false, 1],
			[false, 1],
			[true, 3],
		]);
	});
});
