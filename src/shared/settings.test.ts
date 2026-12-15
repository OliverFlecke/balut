import { beforeEach, describe, expect, it, vi } from "vitest";

// Node has no localStorage, so a small in-memory stand-in is enough here.
const store = new Map<string, string>();
const stored = () => JSON.parse(store.get("balut:settings") ?? "null");

beforeEach(() => {
	store.clear();
	vi.stubGlobal("localStorage", {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => void store.set(k, v),
	});
	vi.resetModules();
});

describe("settings", () => {
	it("a toggle is saved and leaves the other setting alone", async () => {
		const { setSetting } = await import("./settings");
		setSetting("motion", false);
		expect(stored()).toEqual({ motion: false, sound: true });
	});

	it("corrupt stored JSON does not stop a later toggle from saving", async () => {
		store.set("balut:settings", "{not json");
		const { setSetting } = await import("./settings");
		setSetting("sound", false);
		expect(stored()).toEqual({ motion: true, sound: false });
	});
});
