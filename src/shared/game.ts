import { Category } from "../Category";
import { enumStrings } from "../utils/enums";

export type Roll = [number, number, number, number, number];
export type RollLock = [boolean, boolean, boolean, boolean, boolean];

// Type to represent a entry on the Balut board.
// 'null' = cell unused
// 'X' = cell scratched
// else the value entered
export type Value = number | "X" | null;
export type RowState = [Value, Value, Value, Value];

export type BalutValues = { [key: string]: RowState };

export type WriteValue = (
	category: Category,
	index: number,
	value: Value,
) => void;

// Returns a number in [0, 1). Server code passes a crypto-backed one.
export type Rng = () => number;

export function randomDice(rng: Rng = Math.random): number {
	return Math.floor(rng() * 6) + 1;
}

export function doRoll(
	locked: RollLock,
	current?: Roll,
	rng: Rng = Math.random,
): Roll {
	return (current ?? [...Array(5)]).map((v, i) =>
		locked[i] ? v : randomDice(rng),
	) as Roll;
}

export function resetLocked(): RollLock {
	return [...Array(5)].map(() => false) as RollLock;
}

export function sumNumbers(roll: number[]) {
	return roll.reduce((acc, v) => acc + v, 0);
}

export function initBalutValues(): BalutValues {
	return enumStrings(Category).reduce<Record<string, RowState>>((acc, key) => {
		acc[key] = [null, null, null, null];

		return acc;
	}, {});
}
