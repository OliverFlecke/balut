import { describe, expect, it } from "vitest";
import { challengeOf, me, signJwt } from "./auth";

const env = {
	SESSION_SECRET: "test-secret-test-secret-test-secret",
} as unknown as Env;

describe("challengeOf", () => {
	// RFC 7636 appendix B test vector.
	it("matches the S256 vector from RFC 7636", async () => {
		expect(
			await challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
		).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
	});
});

describe("me", () => {
	const requestWith = (cookie: string) =>
		new Request("https://balut.app/api/me", { headers: { Cookie: cookie } });

	it("returns the user from a valid session cookie", async () => {
		const token = await signJwt(env, { sub: "u1", name: "Ada" }, 60);
		expect(await me(requestWith(`balut_session=${token}`), env)).toEqual({
			sub: "u1",
			name: "Ada",
		});
	});

	it("returns the avatar url when the session has one", async () => {
		const token = await signJwt(
			env,
			{ sub: "u1", name: "Ada", picture: "https://img.example/a.png" },
			60,
		);
		expect(await me(requestWith(`balut_session=${token}`), env)).toEqual({
			sub: "u1",
			name: "Ada",
			picture: "https://img.example/a.png",
		});
	});

	it("rejects a session signed with another secret", async () => {
		const token = await signJwt(
			{ SESSION_SECRET: "other-secret-other-secret-other!!" } as unknown as Env,
			{ sub: "u1", name: "Ada" },
			60,
		);
		expect(await me(requestWith(`balut_session=${token}`), env)).toBeNull();
	});

	it("rejects an expired session", async () => {
		const token = await signJwt(env, { sub: "u1", name: "Ada" }, -10);
		expect(await me(requestWith(`balut_session=${token}`), env)).toBeNull();
	});

	it("returns null without a cookie", async () => {
		expect(await me(requestWith("other=1"), env)).toBeNull();
	});
});
