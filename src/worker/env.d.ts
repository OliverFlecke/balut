// Adds our vars to the generated Cloudflare.Env. Set them in .dev.vars locally and as secrets in Cloudflare.
declare namespace Cloudflare {
	interface Env {
		// Public client ID of the Auth0 application (not a secret).
		OIDC_CLIENT_ID: string;
		// Signs the session and PKCE cookies. Rotating it logs everyone out.
		SESSION_SECRET: string;
		// Finished multiplayer games per signed-in player.
		DB: D1Database;
	}
}
