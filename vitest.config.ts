import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Playwright specs in e2e/ run with `pnpm test:e2e`, not here.
export default defineConfig({
	resolve: {
		// Matches the "@/*" path in tsconfig.json.
		alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
	},
	test: {
		include: ["src/**/*.test.ts"],
	},
});
