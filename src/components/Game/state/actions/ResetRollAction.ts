import { resetLocked } from "../../../../shared/game";
import type { GameAction, GameState } from "../GameState";

export class ResetRollAction implements GameAction {
	reduce(state: GameState): GameState {
		return {
			...state,
			locked: resetLocked(),
			roll: undefined,
			rollNumber: 0,
		};
	}
}
