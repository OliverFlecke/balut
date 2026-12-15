import { useEffect, useReducer, useState } from "react";
import type { Category } from "../../Category";
import { Button } from "../../styles/elements";
import { Board } from "../Board/Board";
import { BoardControls } from "../Board/BoardControls";
import { Dice } from "./Dice";

const DICE_KEYS = ["dice-0", "dice-1", "dice-2", "dice-3", "dice-4"];

import { playDiceRattle } from "../../shared/diceSound";
import { doRoll, type Roll } from "../../shared/game";
import {
	type BalutValues,
	derive,
	type GameEvent,
	historyReducer,
	initialHistory,
	saveHistory,
	type Value,
} from "./state/GameState";

interface GameProps {
	onTurnFinished?: (values: BalutValues) => void;
}

export const Game = ({ onTurnFinished }: GameProps) => {
	const [history, dispatch] = useReducer(
		historyReducer,
		undefined,
		initialHistory,
	);
	const state = derive(history.events);
	// Random frames shown while the dice spin. The real result is stored in the log.
	const [spinFrame, setSpinFrame] = useState<Roll>();
	const [spinning, setSpinning] = useState(false);
	useEffect(() => saveHistory(history), [history]);

	const executeRoll = () => {
		const dice = doRoll(state.locked, state.roll);
		setSpinning(true);
		const interval = setInterval(() => {
			setSpinFrame(doRoll(state.locked, state.roll));
		}, 50);
		const stopRattle = playDiceRattle();

		setTimeout(() => {
			clearInterval(interval);
			stopRattle();
			setSpinFrame(undefined);
			setSpinning(false);
			dispatch({ type: "event", event: { type: "rolled", dice } });
		}, 1000);
	};
	const toggleLock = (index: number) => {
		if (!spinning)
			dispatch({ type: "event", event: { type: "toggled", index } });
	};
	const writeValue = (category: Category, index: number, value: Value) => {
		const event: GameEvent = { type: "filled", category, index, value };
		dispatch({ type: "event", event });
		onTurnFinished?.(derive([...history.events, event]).values);
	};

	const cannotRoll = state.rollNumber === 3 || spinning;
	const canUndo = history.events.some((e) => e.type === "filled");
	const canRedo = history.undone.length > 0;
	const shown = spinning ? spinFrame : state.roll;

	return (
		<div className="center-column">
			<Board
				roll={state.roll}
				values={state.values}
				// Scoring during a spin would store a value against the previous roll.
				writeValue={spinning ? undefined : writeValue}
			/>
			{(canUndo || canRedo) && (
				<div className="button-row">
					{canUndo && (
						<Button
							variant={spinning ? "disabled" : "primary"}
							disabled={spinning}
							onClick={() => dispatch({ type: "undo" })}
						>
							Undo
						</Button>
					)}
					{canRedo && (
						<Button
							variant={spinning ? "disabled" : "primary"}
							disabled={spinning}
							onClick={() => dispatch({ type: "redo" })}
						>
							Redo
						</Button>
					)}
				</div>
			)}
			<h3>
				{state.rollNumber === 0
					? "Roll your dice!"
					: `Roll #${state.rollNumber} of 3`}
			</h3>
			<div className="wrap-center">
				{DICE_KEYS.map((key, i) => (
					<Dice
						key={key}
						dice={shown?.[i]}
						index={i}
						toggleLock={toggleLock}
						locked={state.locked[i]}
					/>
				))}
			</div>

			<div className="button-row">
				<Button
					variant={cannotRoll ? "disabled" : "primary"}
					onClick={executeRoll}
					disabled={cannotRoll}
				>
					Roll
				</Button>
			</div>

			<BoardControls clearBoard={() => dispatch({ type: "reset" })} />
		</div>
	);
};
