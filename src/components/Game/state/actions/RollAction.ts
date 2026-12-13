import { doRoll } from "../../../../shared/game";
import type { GameAction, GameState } from "../GameState";

export class RollAction implements GameAction {
	reduce(state: GameState): GameState {
		return {
			...state,
			roll: doRoll(state.locked, state.roll),
			rollNumber: state.rollNumber + 1,
		};
	}
}
