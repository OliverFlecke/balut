import { defineConfig, devices } from "@playwright/test";

const PORT = 8787;

// Tests run against the real app: the app served by the Worker through `cf dev`.
export default defineConfig({
	testDir: "e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		trace: "on-first-retry",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: `pnpm build && pnpm start --port ${PORT} --host 127.0.0.1 --strictPort`,
		url: `http://127.0.0.1:${PORT}/multiplayer`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
	},
});
