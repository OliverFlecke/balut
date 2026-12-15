import {
	useCallback,
	useEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from "react";
import type { Category } from "../../Category";
import { Button } from "../../styles/elements";
import { Board } from "../Board/Board";
import { BoardControls } from "../Board/BoardControls";
import { Dice } from "./Dice";

const DICE_KEYS = ["dice-0", "dice-1", "dice-2", "dice-3", "dice-4"];

import { playDiceRattle } from "../../shared/diceSound";
import { doRoll } from "../../shared/game";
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
	const state = useMemo(() => derive(history.events), [history.events]);
	const [roll, setRoll] = useState(state.roll);
	const [spinning, setSpinning] = useState(false);
	useEffect(() => setRoll(state.roll), [state.roll]);
	useEffect(() => saveHistory(history), [history]);

	// The spin's timeout reads the latest state, not the one from when Roll was clicked.
	const latest = useRef(state);
	useEffect(() => {
		latest.current = state;
	});

	const executeRoll = useCallback(() => {
		setSpinning(true);
		const interval = setInterval(() => {
			setRoll(doRoll(latest.current.locked, latest.current.roll));
		}, 50);
		const stopRattle = playDiceRattle();

		setTimeout(() => {
			clearInterval(interval);
			stopRattle();
			const { locked, roll } = latest.current;
			dispatch({
				type: "event",
				event: { type: "rolled", dice: doRoll(locked, roll) },
			});
			setSpinning(false);
		}, 1000);
	}, []);
	const toggleLock = useCallback(
		(index: number) =>
			dispatch({ type: "event", event: { type: "toggled", index } }),
		[],
	);
	const writeValue = useCallback(
		(category: Category, index: number, value: Value) => {
			const event: GameEvent = { type: "filled", category, index, value };
			dispatch({ type: "event", event });
			onTurnFinished?.(derive([...history.events, event]).values);
		},
		[history.events, onTurnFinished],
	);
	const clearBoard = useCallback(() => dispatch({ type: "reset" }), []);
	const undo = useCallback(() => dispatch({ type: "undo" }), []);
	const redo = useCallback(() => dispatch({ type: "redo" }), []);

	const cannotRoll = state.rollNumber === 3 || spinning;
	const canUndo = history.events.some((e) => e.type === "filled");
	const canRedo = history.undone.length > 0;

	return (
		<div className="center-column">
			<Board roll={state.roll} values={state.values} writeValue={writeValue} />
			{(canUndo || canRedo) && (
				<div className="button-row">
					{canUndo && (
						<Button
							variant={spinning ? "disabled" : "primary"}
							disabled={spinning}
							onClick={undo}
						>
							Undo
						</Button>
					)}
					{canRedo && (
						<Button
							variant={spinning ? "disabled" : "primary"}
							disabled={spinning}
							onClick={redo}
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
						dice={roll?.[i]}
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

			<BoardControls clearBoard={clearBoard} />
		</div>
	);
};
