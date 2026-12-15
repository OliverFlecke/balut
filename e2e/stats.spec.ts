import { expect, type Page, test } from "@playwright/test";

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

// Each turn rolls until a suggestion appears, then scores it. A board is 52 turns.
test("finishing a single-player game saves it, and a failed save can be retried", async ({
	page,
}) => {
	test.setTimeout(180_000);
	await signedIn(page);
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

	// Stop at the first failed save, so the error toast shows up.
	for (let turn = 0; turn < 60 && bodies.length === 0; turn++) {
		for (let attempt = 0; attempt < 3; attempt++) {
			if ((await suggestions.count()) > 0) break;
			await roll.click();
			await expect(page.getByText(/Roll #/)).toBeVisible();
			await expect(roll).toBeEnabled({ timeout: 5000 });
		}
		await suggestions.first().click();
		await page.waitForTimeout(500);
	}
	expect(bodies.length).toBeGreaterThan(0);

	await expect(page.getByText("Couldn't save your game")).toBeVisible();
	await page.getByRole("button", { name: "Retry" }).click();
	await expect(page.getByText("Game saved")).toBeVisible();

	// The retry sends the same gameId, so the server can ignore a duplicate.
	expect(JSON.parse(bodies[1]).gameId).toBe(JSON.parse(bodies[0]).gameId);
});
