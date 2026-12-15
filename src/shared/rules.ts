import { Category } from "@/Category";
import {
	type BalutValues,
	type Roll,
	type RowState,
	sumNumbers,
	type Value,
} from "@/shared/game";
import { enumStrings } from "@/utils/enums";

export function categoryPoints(category: Category, values: RowState): number {
	switch (category) {
		case Category.Balut:
			return 2 * values.filter((x) => typeof x === "number" && x !== 0).length;
		case Category.Chance:
			return sumValues(values) >= 100 ? 2 : 0;
		case Category.FullHouse:
			return values.filter((x) => typeof x === "number").length === 4 ? 3 : 0;
		case Category.Straight:
			return values.filter((x) => typeof x === "number").length === 4 ? 4 : 0;
		case Category.Sixes:
			return sumValues(values) >= 78 ? 2 : 0;
		case Category.Fives:
			return sumValues(values) >= 65 ? 2 : 0;
		case Category.Fours:
			return sumValues(values) >= 52 ? 2 : 0;
	}
}

// Same total the board shows: category points plus the bonus for the sum of all rows.
export function totalScore(values: BalutValues): number {
	const keys = Object.keys(values) as (keyof typeof Category)[];
	const total = keys.reduce((acc, k) => acc + sumValues(values[k]), 0);
	return (
		extraPointScore(total) +
		keys.reduce((acc, k) => acc + categoryPoints(Category[k], values[k]), 0)
	);
}

// Validates an untrusted board: every category present, 4 cells, all filled.
// Numeric cells go up to 50, the largest score a category can give (Balut).
export function isFinishedBoard(v: unknown): v is BalutValues {
	if (typeof v !== "object" || v === null) return false;
	const rows = v as Record<string, unknown>;
	const names = enumStrings(Category);
	return (
		Object.keys(rows).length === names.length &&
		names.every((name) => {
			const row = rows[name];
			return (
				Array.isArray(row) &&
				row.length === 4 &&
				row.every(
					(c) => c === "X" || (Number.isInteger(c) && c >= 0 && c <= 50),
				)
			);
		})
	);
}

export function sumValues(values: RowState): number {
	return values
		.filter((x) => typeof x === "number")
		.map((x) => x as number)
		.reduce((acc, v) => acc + v, 0);
}

const finalPointScoreThresholds = [300, 350, 400, 450, 500, 550, 600, 650];
export function extraPointScore(score: number): number {
	let points = -2;

	for (const threshold of finalPointScoreThresholds) {
		if (score < threshold) {
			break;
		}
		points++;
	}
	return points;
}

export function calculateSuggestion(category: Category, roll?: Roll): Value {
	if (!roll) {
		return null;
	}

	switch (category) {
		case Category.Fours:
			return sumNumbers(roll.filter((x) => x === 4));
		case Category.Fives:
			return sumNumbers(roll.filter((x) => x === 5));
		case Category.Sixes:
			return sumNumbers(roll.filter((x) => x === 6));
		case Category.Straight:
			return isStraight(roll) ? sumNumbers(roll) : "X";
		case Category.FullHouse:
			return isFullHouse(roll) ? sumNumbers(roll) : "X";
		case Category.Chance:
			return sumNumbers(roll);
		case Category.Balut:
			return roll.every((x) => x === roll[0]) ? sumNumbers(roll) + 20 : "X";
	}
}

export function isStraight(roll: Roll): boolean {
	return (
		roll.some((x) => x === 1 || x === 6) &&
		[2, 3, 4, 5].every((x) => roll.includes(x))
	);
}

export function isFullHouse(roll: Roll): boolean {
	const values = new Set(roll);
	if (values.size !== 2) {
		return false;
	}

	return Array.from(values).every((v) => {
		const count = roll.filter((x) => x === v).length;
		return count === 3 || count === 2;
	});
}
