import { expect, type Page, test } from "@playwright/test";
import { initBalutValues, resetLocked } from "../src/shared/game";

const signedIn = async (page: Page) => {
	await page.route("**/api/me", (route) =>
		route.fulfill({
			json: { sub: "e2e-user", name: "E2E" },
		}),
	);
	await page.route("**/api/stats/me", (route) =>
		route.fulfill({ json: { multiplayer: null, single: null } }),
	);
};

test("signed-out visitors see a login prompt, and the login link is not prefetched", async ({
	page,
}) => {
	const loginRequests: string[] = [];
	page.on("request", (r) => {
		if (r.url().includes("/auth/login")) loginRequests.push(r.url());
	});

	await page.goto("/stats");
	await expect(page.getByText("Log in to see your games.")).toBeVisible();
	expect(loginRequests).toEqual([]);
});

test("an empty history shows the empty state", async ({ page }) => {
	await signedIn(page);
	await page.route("**/api/stats/games**", (route) =>
		route.fulfill({
			json: { page: 1, size: 20, total: 0, games: [] },
		}),
	);

	await page.goto("/stats");
	await expect(page.getByText("No finished games yet.")).toBeVisible();
	await expect(page.getByRole("link", { name: "Play a game" })).toBeVisible();
});

test("a failed list request shows an error, and Try again loads the list", async ({
	page,
}) => {
	await signedIn(page);
	let fail = true;
	await page.route("**/api/stats/games**", (route) =>
		fail
			? route.fulfill({ status: 500, json: {} })
			: route.fulfill({
					json: { page: 1, size: 20, total: 0, games: [] },
				}),
	);

	await page.goto("/stats");
	// The query retries 5xx responses twice before it reports the error.
	await expect(page.getByText("Couldn't load your games.")).toBeVisible({
		timeout: 15_000,
	});

	fail = false;
	await page.getByRole("button", { name: "Try again" }).click();
	await expect(page.getByText("No finished games yet.")).toBeVisible();
});

// Seeds a board with one empty cell, so a single turn finishes it.
const almostFinished = () => {
	const values = initBalutValues();
	const keys = Object.keys(values);
	for (const key of keys) values[key] = [0, 0, 0, 0];
	values[keys[keys.length - 1]] = [null, 0, 0, 0];
	// The game is stored as an event log, starting from a restored state.
	const state = { rollNumber: 0, locked: resetLocked(), values };
	return JSON.stringify({ events: [{ type: "restored", state }], undone: [] });
};

test("finishing a single-player game saves it, and a failed save can be retried", async ({
	page,
}) => {
	await signedIn(page);
	await page.addInitScript(
		(history) => localStorage.setItem("gameHistory", history),
		almostFinished(),
	);
	const bodies: string[] = [];
	await page.route("**/api/stats/single", (route) => {
		bodies.push(route.request().postData() ?? "");
		// The first save fails. The retry succeeds.
		return bodies.length === 1
			? route.fulfill({ status: 500, json: {} })
			: route.fulfill({ status: 201, json: { ok: true } });
	});

	await page.goto("/");
	const roll = page.getByRole("button", { name: "Roll", exact: true });
	const suggestions = page.locator('table tbody td[variant="suggestion"]');

	// One roll gives suggestions for the empty cell, and scoring it finishes the board.
	await roll.click();
	await expect(roll).toBeEnabled({ timeout: 5000 });
	await suggestions.first().click();
	await expect.poll(() => bodies.length).toBe(1);

	await expect(page.getByText("Couldn't save your game")).toBeVisible();
	// The error toast stays until dismissed, past sonner's default duration.
	await page.waitForTimeout(6000);
	await expect(page.getByText("Couldn't save your game")).toBeVisible();
	await page.getByRole("button", { name: "Retry" }).click();
	await expect(page.getByText("Game saved")).toBeVisible();

	// The retry sends the same gameId, so the server can ignore a duplicate.
	expect(JSON.parse(bodies[1]).gameId).toBe(JSON.parse(bodies[0]).gameId);
});
