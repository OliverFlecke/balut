import React from "react";
import {
	type BalutValues,
	initBalutValues,
	type Roll,
	type RollLock,
	resetLocked,
} from "../../../shared/game";

export * from "../../../shared/game";

export interface GameState {
	roll?: Roll;
	locked: RollLock;
	rollNumber: number;
	name?: string;
	values: BalutValues;
}

export interface GameAction {
	reduce(state: GameState): GameState;
}

function isBrowser(): boolean {
	return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

export function gameReducer(state: GameState, action: GameAction): GameState {
	const newState = action.reduce(state);

	if (isBrowser()) {
		localStorage.setItem("gameState", JSON.stringify(newState));
	}

	return newState;
}

interface GameContextValue {
	state: GameState;
	dispatch: React.Dispatch<GameAction>;
}

export const GameContext = React.createContext<GameContextValue>(
	null as unknown as GameContextValue,
);

export function initialGameState(): GameState {
	if (isBrowser()) {
		const stored = localStorage.getItem("gameState");
		if (stored !== null) {
			try {
				return JSON.parse(stored) as GameState;
			} catch {}
		}
	}

	return {
		rollNumber: 0,
		locked: resetLocked(),
		values: initBalutValues(),
	};
}
