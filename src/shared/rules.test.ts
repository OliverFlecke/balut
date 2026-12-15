import { describe, expect, it } from "vitest";
import { initBalutValues } from "@/shared/game";
import { isFinishedBoard } from "@/shared/rules";

describe("isFinishedBoard", () => {
	const full = () => {
		const v = initBalutValues();
		for (const k of Object.keys(v)) v[k] = [1, "X", 0, 50];
		return v;
	};

	it("accepts a full board and rejects anything else", () => {
		expect(isFinishedBoard(full())).toBe(true);
		const partial = full();
		partial.Balut[3] = null;
		expect(isFinishedBoard(partial)).toBe(false);
		const out = full();
		out.Balut[0] = 51;
		expect(isFinishedBoard(out)).toBe(false);
		expect(isFinishedBoard({ Balut: [1, 2, 3, 4] })).toBe(false);
		expect(isFinishedBoard(null)).toBe(false);
	});
});
