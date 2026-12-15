import { Category } from "../../../Category";
import {
	type BalutValues,
	initBalutValues,
	type Roll,
	type RollLock,
	type RowState,
	resetLocked,
	type Value,
} from "../../../shared/game";

export * from "../../../shared/game";

export interface GameState {
	roll?: Roll;
	locked: RollLock;
	rollNumber: number;
	values: BalutValues;
}

// The log of everything that happened. The game state is derived from it.
export type GameEvent =
	| { type: "rolled"; dice: Roll }
	| { type: "toggled"; index: number }
	| { type: "filled"; category: Category; index: number; value: Value }
	// A game saved before the event log existed, kept as a starting point.
	| { type: "restored"; state: GameState };

export interface History {
	events: GameEvent[];
	// Each entry is the events removed by one undo, most recent last.
	undone: GameEvent[][];
}

export type HistoryAction =
	| { type: "event"; event: GameEvent }
	| { type: "undo" }
	| { type: "redo" }
	| { type: "reset" };

const STORAGE_KEY = "gameHistory";
const LEGACY_KEY = "gameState";

function isBrowser(): boolean {
	return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function emptyState(): GameState {
	return { rollNumber: 0, locked: resetLocked(), values: initBalutValues() };
}

function applyEvent(state: GameState, event: GameEvent): GameState {
	switch (event.type) {
		case "restored":
			return event.state;
		case "rolled":
			return { ...state, roll: event.dice, rollNumber: state.rollNumber + 1 };
		case "toggled":
			return {
				...state,
				locked: state.locked.map((b, i) =>
					i === event.index ? !b : b,
				) as RollLock,
			};
		case "filled": {
			const key = Category[event.category];
			const row = [...state.values[key]] as RowState;
			row[event.index] = event.value;
			return {
				...state,
				values: { ...state.values, [key]: row },
				roll: undefined,
				locked: resetLocked(),
				rollNumber: 0,
			};
		}
	}
}

// Pure: the same events always give the same state.
export function derive(events: GameEvent[]): GameState {
	return events.reduce(applyEvent, emptyState());
}

export function historyReducer(
	history: History,
	action: HistoryAction,
): History {
	switch (action.type) {
		case "event":
			return { events: [...history.events, action.event], undone: [] };
		case "undo": {
			// Back to just before the last fill. Rolls and locks made after it go to redo too.
			const i = history.events.findLastIndex((e) => e.type === "filled");
			if (i < 0) return history;
			return {
				events: history.events.slice(0, i),
				undone: [...history.undone, history.events.slice(i)],
			};
		}
		case "redo": {
			const segment = history.undone.at(-1);
			if (!segment) return history;
			return {
				events: [...history.events, ...segment],
				undone: history.undone.slice(0, -1),
			};
		}
		case "reset":
			return { events: [], undone: [] };
	}
}

export function initialHistory(): History {
	if (isBrowser()) {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored !== null) {
			try {
				return JSON.parse(stored) as History;
			} catch {}
		}
		const legacy = localStorage.getItem(LEGACY_KEY);
		if (legacy !== null) {
			try {
				const state = JSON.parse(legacy) as GameState;
				localStorage.removeItem(LEGACY_KEY);
				return { events: [{ type: "restored", state }], undone: [] };
			} catch {}
		}
	}

	return { events: [], undone: [] };
}

export function saveHistory(history: History): void {
	if (isBrowser()) {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
	}
}
