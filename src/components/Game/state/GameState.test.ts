import { describe, expect, it } from "vitest";
import { Category } from "../../../Category";
import {
	derive,
	type GameEvent,
	type History,
	historyReducer,
} from "./GameState";

const roll = [1, 2, 3, 4, 5] as const;
const rolled: GameEvent = { type: "rolled", dice: [...roll] };
const fill: GameEvent = {
	type: "filled",
	category: Category.Fours,
	index: 0,
	value: 4,
};

const run = (
	history: History,
	...actions: Parameters<typeof historyReducer>[1][]
) => actions.reduce(historyReducer, history);
const empty: History = { events: [], undone: [] };

describe("derive", () => {
	it("counts rolls in the current turn and resets them on a fill", () => {
		const turn = derive([rolled, rolled]);
		expect(turn.rollNumber).toBe(2);
		expect(turn.roll).toEqual(roll);

		const after = derive([rolled, rolled, fill]);
		expect(after.rollNumber).toBe(0);
		expect(after.roll).toBeUndefined();
		expect(after.values.Fours[0]).toBe(4);
	});

	it("does not change the states it derived earlier", () => {
		const before = derive([rolled, { type: "toggled", index: 2 }]);
		derive([rolled, { type: "toggled", index: 2 }, fill]);
		expect(before.values.Fours).toEqual([null, null, null, null]);
		expect(before.locked[2]).toBe(true);
	});
});

describe("history", () => {
	it("undo restores the roll count, so the player can keep rolling", () => {
		const h = run(
			empty,
			{ type: "event", event: rolled },
			{ type: "event", event: rolled },
			{ type: "event", event: fill },
			{ type: "undo" },
		);
		const state = derive(h.events);
		expect(state.rollNumber).toBe(2);
		expect(state.values.Fours[0]).toBeNull();
	});

	it("redo re-applies the undone fill, and multiple undos step back in turn", () => {
		const second: GameEvent = { ...fill, index: 1, value: 8 };
		const h = run(
			empty,
			{ type: "event", event: fill },
			{ type: "event", event: second },
			{ type: "undo" },
			{ type: "undo" },
		);
		expect(derive(h.events).values.Fours).toEqual([null, null, null, null]);

		const back = run(h, { type: "redo" });
		expect(derive(back.events).values.Fours).toEqual([4, null, null, null]);
		expect(derive(run(back, { type: "redo" }).events).values.Fours).toEqual([
			4,
			8,
			null,
			null,
		]);
	});

	it("a new event clears the redo stack", () => {
		const h = run(
			empty,
			{ type: "event", event: fill },
			{ type: "undo" },
			{ type: "event", event: rolled },
		);
		expect(h.undone).toEqual([]);
		expect(run(h, { type: "redo" }).events).toEqual([rolled]);
	});

	it("undo with nothing filled is a no-op", () => {
		const h = run(empty, { type: "event", event: rolled }, { type: "undo" });
		expect(h).toEqual({ events: [rolled], undone: [] });
	});
});
