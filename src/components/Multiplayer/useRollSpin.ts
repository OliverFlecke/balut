import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { playDiceRattle } from "../../shared/diceSound";
import { doRoll, type Roll } from "../../shared/game";
import { motionAllowed, useSettings } from "../../shared/settings";
import type { Room } from "../../worker/room";

// Same timing as the single-player roll.
const SPIN_MS = 1000;
const FRAME_MS = 50;

// Spins the dice for SPIN_MS on every roll, then shows the server's result.
// `from` is the roll count before the roll. The spin ends once the timer has run
// and the count has moved (the result arrived, or the turn passed), or on error.
export function useRollSpin(room: Room | null, hasError: boolean) {
	const n = room?.turn.rollNumber ?? 0;
	const locked = room?.turn.locked;
	const [spin, setSpin] = useState<{ from: number; timeUp: boolean }>();
	const [faces, setFaces] = useState<Roll>();
	const settings = useSettings();
	const motion = settings.motion && motionAllowed();
	const sound = settings.sound;
	// The roll window: runs for every roll, so the sound plays regardless of motion settings.
	const rolling = !!spin && !(spin.timeUp && (n !== spin.from || hasError));
	// Only the visual spin is skipped for reduced motion or the motion setting.
	const spinning = rolling && motion;

	// `rollNo` is the count the roll will reach. Called on click, before the
	// server answers, so the spin starts at once.
	const startSpin = useCallback((rollNo: number) => {
		setSpin((s) =>
			s?.from === rollNo - 1 ? s : { from: rollNo - 1, timeUp: false },
		);
	}, []);

	// Other players' rolls arrive only as state, so start the spin when the count moves.
	// Layout effect so the result is never painted before the spin starts.
	useLayoutEffect(() => {
		if (n > 0) startSpin(n);
	}, [n, startSpin]);

	useEffect(() => {
		if (!spin || spin.timeUp) return;
		const t = setTimeout(
			() => setSpin((s) => s && { ...s, timeUp: true }),
			SPIN_MS,
		);
		return () => clearTimeout(t);
	}, [spin]);

	// Clear a finished spin, so a later turn with the same count can't reopen it.
	useEffect(() => {
		if (spin?.timeUp && (n !== spin.from || hasError)) setSpin(undefined);
	}, [spin, n, hasError]);

	useEffect(() => {
		if (rolling && sound) return playDiceRattle();
	}, [rolling, sound]);

	useEffect(() => {
		if (!spinning || !locked) return;
		const id = setInterval(() => setFaces((f) => doRoll(locked, f)), FRAME_MS);
		return () => clearInterval(id);
	}, [spinning, locked]);

	return {
		spinning,
		shown: spinning ? faces : room?.turn.roll,
		startSpin,
	};
}
