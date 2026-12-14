import { useCallback, useEffect, useReducer, useState } from "react";
import type { Category } from "../../Category";
import { Button } from "../../styles/elements";
import { Board } from "../Board/Board";
import { BoardControls } from "../Board/BoardControls";
import { Dice } from "./Dice";

const DICE_KEYS = ["dice-0", "dice-1", "dice-2", "dice-3", "dice-4"];

import { playDiceRattle } from "../../shared/diceSound";
import { doRoll } from "../../shared/game";
import { ClearBoard } from "./state/actions/ClearBoard";
import { ResetRollAction } from "./state/actions/ResetRollAction";
import { RollAction } from "./state/actions/RollAction";
import { StoreValue } from "./state/actions/StoreValue";
import { ToggleDiceAction } from "./state/actions/ToggleDiceAction";
import {
	type BalutValues,
	gameReducer,
	initialGameState,
	type Value,
} from "./state/GameState";

interface GameProps {
	onTurnFinished?: (values: BalutValues) => void;
}

export const Game = ({ onTurnFinished }: GameProps) => {
	const [state, dispatch] = useReducer(gameReducer, initialGameState());
	const [roll, setRoll] = useState(state.roll);
	useEffect(() => setRoll(state.roll), [state.roll]);

	const executeRoll = useCallback(() => {
		const interval = setInterval(() => {
			setRoll(doRoll(state.locked, state.roll));
		}, 50);
		const stopRattle = playDiceRattle();

		setTimeout(() => {
			clearInterval(interval);
			stopRattle();
			dispatch(new RollAction());
		}, 1000);
	}, [state]);
	const toggleLock = useCallback(
		(index: number) => dispatch(new ToggleDiceAction(index)),
		[],
	);
	const newRoll = useCallback(() => {
		dispatch(new ResetRollAction());
	}, []);
	const writeValue = useCallback(
		(category: Category, index: number, value: Value) => {
			const action = new StoreValue(category, index, value);
			dispatch(action);
			newRoll();
			if (onTurnFinished) {
				onTurnFinished(action.reduce(state).values);
			}
		},
		[newRoll, state, onTurnFinished],
	);
	const clearBoard = useCallback(() => {
		dispatch(new ClearBoard());
		dispatch(new ResetRollAction());
	}, []);

	return (
		<div className="flex flex-col items-center">
			<Board roll={state.roll} values={state.values} writeValue={writeValue} />
			<h3>
				{state.rollNumber === 0
					? "Roll your dice!"
					: `Roll #${state.rollNumber} of 3`}
			</h3>
			<div className="flex justify-center flex-wrap">
				{DICE_KEYS.map((key, i) => (
					<Dice
						key={key}
						dice={roll?.[i]}
						index={i}
						toggleLock={toggleLock}
						locked={state.locked[i]}
					/>
				))}
			</div>

			<div className="flex my-2">
				<Button
					variant={state.rollNumber === 3 ? "disabled" : "primary"}
					onClick={executeRoll}
					disabled={state.rollNumber === 3}
				>
					Roll
				</Button>
			</div>

			<BoardControls clearBoard={clearBoard} />
		</div>
	);
};
