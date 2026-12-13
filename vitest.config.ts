import { defineConfig } from "vitest/config";

// Playwright specs in e2e/ run with `pnpm test:e2e`, not here.
export default defineConfig({
	test: {
		include: ["src/**/*.test.ts"],
	},
});
