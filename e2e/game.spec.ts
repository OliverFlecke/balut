import {
	type BrowserContext,
	test as base,
	expect,
	type Locator,
	type Page,
} from "@playwright/test";

type OpenOptions = { reducedMotion?: boolean; width?: number; height?: number };
type Open = (opts?: OpenOptions) => Promise<Page>;

// Each player gets their own browser context, so each has a separate saved seat.
// Any page error fails the test.
const test = base.extend<{ open: Open }>({
	open: async ({ browser }, use) => {
		const contexts: BrowserContext[] = [];
		const errors: string[] = [];
		await use(async (opts = {}) => {
			const context = await browser.newContext({
				reducedMotion: opts.reducedMotion ? "reduce" : "no-preference",
				viewport: { width: opts.width ?? 1280, height: opts.height ?? 900 },
			});
			contexts.push(context);
			const page = await context.newPage();
			page.on("pageerror", (e) => errors.push(e.message));
			page.on("console", (m) => {
				if (m.type() === "error") errors.push(m.text());
			});
			return page;
		});
		for (const context of contexts) await context.close();
		expect(errors).toEqual([]);
	},
});

// The app is server-rendered, so wait for hydration before clicking; a click
// that lands first is a native form submit.
const visit = async (page: Page, url: string) => {
	await page.goto(url);
	await page.waitForLoadState("networkidle");
};

const rollButton = (page: Page) =>
	page.getByRole("button", { name: "Roll", exact: true });

// A player's board, matched by the name in its heading.
const boardOf = (page: Page, name: string) =>
	page
		.locator('section[id^="board-"]')
		.filter({ has: page.locator("h4", { hasText: name }) });

// A row's text starts with its category name. No category name is a prefix of another.
const rowOf = (board: Locator, category: string) =>
	board.locator("tr").filter({ hasText: new RegExp(`^${category}`) });

// Anna creates the game and Ben joins from the link. Stops in the lobby.
async function createAndJoin(open: Open, hostOpts?: OpenOptions) {
	const anna = await open(hostOpts);
	await visit(anna, "/multiplayer");
	await anna.getByPlaceholder("Your name").fill("Anna");
	await anna
		.getByRole("button", { name: "Create new game", exact: true })
		.click();
	await anna.waitForURL(/\/game\?code=/);
	const code = new URL(anna.url()).searchParams.get("code") ?? "";
	await expect(
		anna.getByRole("heading", { name: `Game ${code}` }),
	).toBeVisible();

	const ben = await open();
	await visit(ben, `/game?code=${code}`);
	await ben.getByPlaceholder("Your name").fill("Ben");
	await ben.getByRole("button", { name: "Join", exact: true }).click();
	await expect(anna.getByText("Ben", { exact: true })).toBeVisible();
	return { anna, ben, code };
}

// Same as above, then Anna starts the game. Anna's turn.
async function startGame(open: Open, hostOpts?: OpenOptions) {
	const game = await createAndJoin(open, hostOpts);
	await game.anna
		.getByRole("button", { name: "Start game", exact: true })
		.click();
	await expect(
		game.anna.getByRole("heading", { name: "Your turn" }),
	).toBeVisible();
	await expect(
		game.ben.getByRole("heading", { name: "Anna's turn" }),
	).toBeVisible();
	return game;
}

test("only the host sees Start in the lobby", async ({ open }) => {
	const { anna, ben } = await createAndJoin(open);
	await expect(
		anna.getByRole("button", { name: "Start game", exact: true }),
	).toBeVisible();
	await expect(
		ben.getByRole("button", { name: "Start game", exact: true }),
	).toHaveCount(0);
	await expect(ben.getByText("Waiting for the host to start…")).toBeVisible();
});

test("the active player's Roll is enabled and the other player's is not", async ({
	open,
}) => {
	const { anna, ben } = await startGame(open);
	await expect(rollButton(anna)).toBeEnabled();
	await expect(rollButton(ben)).toBeDisabled();
});

test("the roller's dice spin for about a second before the result", async ({
	open,
}) => {
	const { anna } = await startGame(open);
	const start = Date.now();
	await rollButton(anna).click();
	await expect(rollButton(anna)).toBeDisabled();
	await expect(rollButton(anna)).toBeEnabled({ timeout: 5000 });
	expect(Date.now() - start).toBeGreaterThanOrEqual(900);
	await expect(anna.getByText("Roll #1 of 3")).toBeVisible();
});

test("spectators see the spin too, then the active player's suggestions", async ({
	open,
}) => {
	const { anna, ben } = await startGame(open);
	const annaOnBen = boardOf(ben, "Anna");
	const start = Date.now();
	await rollButton(anna).click();
	await expect(annaOnBen.locator('[class*="suggestion"]').first()).toBeVisible({
		timeout: 5000,
	});
	expect(Date.now() - start).toBeGreaterThanOrEqual(900);
	await expect(ben.getByText("Roll #1 of 3")).toBeVisible();
});

test("scoring writes the value and passes the turn, and each screen shows the right boards", async ({
	open,
}) => {
	const { anna, ben } = await startGame(open);
	await rollButton(anna).click();
	await expect(anna.getByText("Roll #1 of 3")).toBeVisible();
	// Suggestions appear after the spin, and scoring is blocked until then.
	await expect(rollButton(anna)).toBeEnabled({ timeout: 5000 });
	await rowOf(boardOf(anna, "Anna"), "Fours").locator("td").nth(0).click();

	await expect(ben.getByRole("heading", { name: "Your turn" })).toBeVisible();
	await expect(anna.getByRole("heading", { name: "Ben's turn" })).toBeVisible();
	// Ben's screen shows only his board once it's his turn. Anna's shows hers and Ben's.
	await expect(ben.locator('section[id^="board-"]')).toHaveCount(1);
	await expect(anna.locator('section[id^="board-"]')).toHaveCount(2);
	await expect(
		rowOf(boardOf(anna, "Anna"), "Fours").locator("td").nth(0),
	).not.toHaveText("");

	// A reload keeps Anna in her seat.
	await anna.reload();
	await expect(anna.getByRole("heading", { name: "Ben's turn" })).toBeVisible();
	await expect(anna.locator('section[id^="board-"]')).toHaveCount(2);
});

test("after three rolls the Roll button is disabled", async ({ open }) => {
	const { anna } = await startGame(open);
	for (let i = 1; i <= 3; i++) {
		await rollButton(anna).click();
		await expect(anna.getByText(`Roll #${i} of 3`)).toBeVisible();
		if (i < 3) await expect(rollButton(anna)).toBeEnabled({ timeout: 5000 });
	}
	await expect(rollButton(anna)).toBeDisabled();
});

test("wide screens show boards side by side, narrow screens stack them and scroll to the active one", async ({
	open,
}) => {
	const { ben } = await startGame(open);
	const benBoard = boardOf(ben, "Ben");
	const annaBoard = boardOf(ben, "Anna");

	await ben.setViewportSize({ width: 1280, height: 900 });
	const wideBen = await benBoard.boundingBox();
	const wideAnna = await annaBoard.boundingBox();
	expect(wideBen && wideAnna).toBeTruthy();
	expect(Math.abs((wideBen?.y ?? 0) - (wideAnna?.y ?? 0))).toBeLessThan(4);
	expect(wideAnna?.x ?? 0).toBeGreaterThan(wideBen?.x ?? 0);

	await ben.setViewportSize({ width: 500, height: 700 });
	await expect(async () => {
		const narrowBen = await benBoard.boundingBox();
		const narrowAnna = await annaBoard.boundingBox();
		expect(Math.abs((narrowBen?.x ?? 0) - (narrowAnna?.x ?? 0))).toBeLessThan(
			4,
		);
		expect(narrowAnna?.y ?? 0).toBeGreaterThan(narrowBen?.y ?? 0);
	}).toPass();

	// The active board is scrolled into view when the turn starts.
	await expect(async () => {
		const box = await annaBoard.boundingBox();
		expect(box && box.y < 700 && box.y + box.height > 0).toBeTruthy();
	}).toPass({ timeout: 5000 });
});

test("reduced motion shows the roll result at once", async ({ open }) => {
	const { anna } = await startGame(open, { reducedMotion: true });
	const start = Date.now();
	await rollButton(anna).click();
	await expect(anna.getByText("Roll #1 of 3")).toBeVisible();
	expect(Date.now() - start).toBeLessThan(500);
	await expect(rollButton(anna)).toBeEnabled();
});

test("a late joiner is turned away once the game has started", async ({
	open,
}) => {
	const { code } = await startGame(open);
	const late = await open();
	await visit(late, `/game?code=${code}`);
	await late.getByPlaceholder("Your name").fill("Late");
	await late.getByRole("button", { name: "Join", exact: true }).click();
	await expect(late.getByText("This game has already started")).toBeVisible();
});

test("solo: undo takes back a fill and keeps the roll count, redo puts it back", async ({
	open,
}) => {
	const page = await open();
	await visit(page, "/");
	await rollButton(page).click();
	await expect(page.getByText("Roll #1 of 3")).toBeVisible();
	await expect(rollButton(page)).toBeEnabled({ timeout: 5000 });
	const rollX = (await rollButton(page).boundingBox())?.x;

	const undo = page.getByRole("button", { name: "Undo", exact: true });
	const redo = page.getByRole("button", { name: "Redo", exact: true });
	await expect(undo).toBeDisabled();
	await expect(redo).toBeDisabled();
	await page.locator('[class*="suggestion"]').first().click();
	await expect(undo).toBeEnabled();
	await expect(redo).toBeDisabled();

	await undo.click();
	await expect(undo).toBeDisabled();
	await expect(redo).toBeEnabled();
	await expect(page.getByText("Roll #1 of 3")).toBeVisible();
	await expect(rollButton(page)).toBeEnabled();
	expect((await rollButton(page).boundingBox())?.x).toBeCloseTo(rollX ?? 0);

	await redo.click();
	await expect(redo).toBeDisabled();
	await expect(undo).toBeEnabled();
	await expect(page.getByText("Roll your dice!")).toBeVisible();
});
