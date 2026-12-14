import { createRemoteJWKSet, type JWTPayload, jwtVerify, SignJWT } from "jose";

// OIDC login against auth.flecke.xyz as a public client with PKCE.
// Session = signed cookie holding sub and name. No session table.

const ISSUER_URL = "https://auth.flecke.xyz/.well-known/openid-configuration";
const SESSION_COOKIE = "balut_session";
const PKCE_COOKIE = "balut_auth";
// Auth0 has no end_session_endpoint in discovery; this ends the IdP session too.
const IDP_LOGOUT = "https://auth.flecke.xyz/v2/logout";
const SESSION_TTL = 60 * 60 * 24 * 7;
const PKCE_TTL = 60 * 10;

interface Oidc {
	issuer: string;
	authorization_endpoint: string;
	token_endpoint: string;
	keys: ReturnType<typeof createRemoteJWKSet>;
}

let oidc: Promise<Oidc> | undefined;

// Cached per isolate. A failed fetch is not cached so the next request retries.
function discover(): Promise<Oidc> {
	oidc ??= fetch(ISSUER_URL)
		.then(async (r) => {
			if (!r.ok) throw new Error(`discovery failed: ${r.status}`);
			const d = (await r.json()) as {
				issuer: string;
				authorization_endpoint: string;
				token_endpoint: string;
				jwks_uri: string;
			};
			return {
				issuer: d.issuer,
				authorization_endpoint: d.authorization_endpoint,
				token_endpoint: d.token_endpoint,
				keys: createRemoteJWKSet(new URL(d.jwks_uri)),
			};
		})
		.catch((e) => {
			oidc = undefined;
			throw e;
		});
	return oidc;
}

const b64url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");

const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

export async function challengeOf(verifier: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(verifier),
	);
	return b64url(new Uint8Array(digest));
}

const key = (env: Env) => new TextEncoder().encode(env.SESSION_SECRET);

export function signJwt(env: Env, payload: JWTPayload, ttl: number) {
	return new SignJWT(payload)
		.setProtectedHeader({ alg: "HS256" })
		.setIssuedAt()
		.setExpirationTime(`${ttl}s`)
		.sign(key(env));
}

async function readJwt<T extends JWTPayload>(
	env: Env,
	token: string | undefined,
): Promise<T | null> {
	if (!token) return null;
	try {
		const { payload } = await jwtVerify(token, key(env), {
			algorithms: ["HS256"],
		});
		return payload as T;
	} catch {
		return null;
	}
}

function readCookie(request: Request, name: string): string | undefined {
	return request.headers
		.get("Cookie")
		?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];
}

function setCookie(name: string, value: string, maxAge: number): string {
	return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

const clearPkce = setCookie(PKCE_COOKIE, "", 0);

export async function login(request: Request, env: Env): Promise<Response> {
	const { authorization_endpoint } = await discover();
	const state = randomToken();
	const verifier = randomToken();
	const url = new URL(authorization_endpoint);
	url.search = new URLSearchParams({
		client_id: env.OIDC_CLIENT_ID,
		response_type: "code",
		redirect_uri: redirectUri(request),
		scope: "openid profile email",
		state,
		code_challenge: await challengeOf(verifier),
		code_challenge_method: "S256",
	}).toString();

	const headers = new Headers({ Location: url.toString() });
	headers.append(
		"Set-Cookie",
		setCookie(
			PKCE_COOKIE,
			await signJwt(env, { state, verifier }, PKCE_TTL),
			PKCE_TTL,
		),
	);
	return new Response(null, { status: 302, headers });
}

export async function callback(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);
	const pkce = await readJwt<JWTPayload & { state: string; verifier: string }>(
		env,
		readCookie(request, PKCE_COOKIE),
	);
	const code = url.searchParams.get("code");
	if (!pkce || !code || url.searchParams.get("state") !== pkce.state) {
		return failed();
	}

	try {
		const { issuer, token_endpoint, keys } = await discover();
		const res = await fetch(token_endpoint, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				grant_type: "authorization_code",
				code,
				redirect_uri: redirectUri(request),
				client_id: env.OIDC_CLIENT_ID,
				code_verifier: pkce.verifier,
			}),
		});
		if (!res.ok) return failed();
		const { id_token } = (await res.json()) as { id_token?: string };
		if (!id_token) return failed();

		const { payload } = await jwtVerify(id_token, keys, {
			issuer,
			audience: env.OIDC_CLIENT_ID,
		});
		if (!payload.sub) return failed();

		const name = String(
			payload.name ?? payload.preferred_username ?? payload.email ?? "",
		);
		// Only https avatars are rendered, so a bad claim can't inject a non-web URL.
		const picture = String(payload.picture ?? "").startsWith("https://")
			? String(payload.picture)
			: undefined;
		const session = await signJwt(
			env,
			{ sub: payload.sub, name, picture },
			SESSION_TTL,
		);

		const headers = new Headers({ Location: "/" });
		headers.append("Set-Cookie", clearPkce);
		headers.append(
			"Set-Cookie",
			setCookie(SESSION_COOKIE, session, SESSION_TTL),
		);
		return new Response(null, { status: 302, headers });
	} catch {
		return failed();
	}
}

export function logout(request: Request, env: Env): Response {
	const url = new URL(IDP_LOGOUT);
	url.search = new URLSearchParams({
		client_id: env.OIDC_CLIENT_ID,
		returnTo: `${new URL(request.url).origin}/`,
	}).toString();
	const headers = new Headers({ Location: url.toString() });
	headers.append("Set-Cookie", setCookie(SESSION_COOKIE, "", 0));
	return new Response(null, { status: 303, headers });
}

export async function me(
	request: Request,
	env: Env,
): Promise<{ sub: string; name: string; picture?: string } | null> {
	const s = await readJwt<
		JWTPayload & { sub: string; name: string; picture?: string }
	>(env, readCookie(request, SESSION_COOKIE));
	return s ? { sub: s.sub, name: s.name, picture: s.picture } : null;
}

function redirectUri(request: Request): string {
	return `${new URL(request.url).origin}/auth/callback`;
}

// Clears the PKCE cookie and sends the user home without a session.
function failed(): Response {
	return new Response(null, {
		status: 302,
		headers: { Location: "/", "Set-Cookie": clearPkce },
	});
}
