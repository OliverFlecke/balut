import { Dices, Redo2, Undo2 } from "lucide-react";
import { useEffect, useReducer, useState, useSyncExternalStore } from "react";
import type { Category } from "../../Category";
import { Button } from "../../styles/elements";
import { Board } from "../Board/Board";
import { BoardControls } from "../Board/BoardControls";
import { Dice } from "./Dice";
import styles from "./Game.module.css";

const DICE_KEYS = ["dice-0", "dice-1", "dice-2", "dice-3", "dice-4"];

import { playDiceRattle } from "../../shared/diceSound";
import { doRoll, type Roll, resetLocked } from "../../shared/game";
import { motionAllowed, useSettings } from "../../shared/settings";
import {
	type BalutValues,
	derive,
	type GameEvent,
	historyReducer,
	initialHistory,
	saveHistory,
	type Value,
} from "./state/GameState";

// False on the server and during hydration. Random dice would not match the server HTML.
const noSubscribe = () => () => {};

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
	const settings = useSettings();
	const motion = settings.motion && motionAllowed();
	const sound = settings.sound;
	// Random frames shown while the dice spin. The real result is stored in the log.
	const [spinFrame, setSpinFrame] = useState<Roll>();
	const [spinning, setSpinning] = useState(false);
	// Random faces shown before the first roll of a turn. Not stored, so they are re-rolled after each fill.
	const [idleDice, setIdleDice] = useState<Roll>(() => doRoll(resetLocked()));
	const mounted = useSyncExternalStore(
		noSubscribe,
		() => true,
		() => false,
	);
	useEffect(() => saveHistory(history), [history]);

	// The 1s window runs regardless, so the sound and the lock-out last the same time.
	const executeRoll = () => {
		const dice = doRoll(state.locked, state.roll);
		const land = () =>
			dispatch({ type: "event", event: { type: "rolled", dice } });
		setSpinning(true);
		const interval = motion
			? setInterval(() => setSpinFrame(doRoll(state.locked, state.roll)), 50)
			: undefined;
		const stopRattle = sound ? playDiceRattle() : () => {};
		if (!motion) land();

		setTimeout(() => {
			clearInterval(interval);
			stopRattle();
			setSpinFrame(undefined);
			setSpinning(false);
			if (motion) land();
		}, 1000);
	};
	const toggleLock = (index: number) => {
		if (!spinning)
			dispatch({ type: "event", event: { type: "toggled", index } });
	};
	const writeValue = (category: Category, index: number, value: Value) => {
		const event: GameEvent = { type: "filled", category, index, value };
		dispatch({ type: "event", event });
		setIdleDice(doRoll(resetLocked()));
		onTurnFinished?.(derive([...history.events, event]).values);
	};

	const cannotRoll = state.rollNumber === 3 || spinning;
	const canUndo = !spinning && history.events.some((e) => e.type === "filled");
	const canRedo = !spinning && history.undone.length > 0;
	const animating = spinning && motion;
	const shown =
		(animating ? spinFrame : state.roll) ?? (mounted ? idleDice : undefined);
	const idle = animating ? !spinFrame : !state.roll;

	return (
		<div className="center-column">
			<Board
				roll={state.roll}
				values={state.values}
				// Scoring during a spin would store a value against the previous roll.
				writeValue={spinning ? undefined : writeValue}
			/>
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
						idle={idle}
						index={i}
						toggleLock={toggleLock}
						locked={state.locked[i]}
					/>
				))}
			</div>

			<div className={styles.actions}>
				<Button
					className={styles.action}
					aria-label="Undo"
					title="Undo"
					variant={canUndo ? "primary" : "disabled"}
					disabled={!canUndo}
					onClick={() => dispatch({ type: "undo" })}
				>
					<Undo2 size={24} />
				</Button>
				<Button
					className={styles.action}
					aria-label="Roll"
					title="Roll"
					variant={cannotRoll ? "disabled" : "primary"}
					onClick={executeRoll}
					disabled={cannotRoll}
				>
					<Dices size={24} />
				</Button>
				<Button
					className={styles.action}
					aria-label="Redo"
					title="Redo"
					variant={canRedo ? "primary" : "disabled"}
					disabled={!canRedo}
					onClick={() => dispatch({ type: "redo" })}
				>
					<Redo2 size={24} />
				</Button>
			</div>

			<BoardControls
				clearBoard={() => {
					dispatch({ type: "reset" });
					setIdleDice(doRoll(resetLocked()));
				}}
			/>
		</div>
	);
};
