import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker/index.ts" with { type: "cf-worker" };

export default defineConfig(({ isPreview }) => ({
	worker: {
		name: "balut",
		compatibilityDate: "2026-07-12",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		assets: {
			htmlHandling: "none",
			notFoundHandling: "none",
			runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
		},
		observability: { enabled: true },
		exports: {
			GameRoom: exports.durableObject({ storage: "sqlite" }),
		},
		env: {
			ASSETS: bindings.assets(),
			// Game results for signed-in players. Schema in migrations/.
			// Previews get their own database so test games never reach production stats.
			DB: bindings.d1({
				name: isPreview ? "balut-stats-preview" : "balut-stats",
			}),
			// Public Auth0 client ID, not a secret.
			OIDC_CLIENT_ID: bindings.text("OobMYnTemXesL7emahsdqYoZ4ZLgk5vD"),
			// Value set with `cf workers secrets update`, declared here so local dev gets it from .dev.vars.
			SESSION_SECRET: bindings.secret(),
		},
	},
}));
