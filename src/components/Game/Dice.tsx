import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6 } from "lucide-react";
import styles from "./Dice.module.css";

const FACES = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

interface DiceProps {
	dice?: number; // undefined only before the first roll of a multiplayer turn: a grey placeholder
	locked: boolean;
	idle?: boolean; // a random face shown before any roll, not yet rolled, so not clickable
	index: number;
	toggleLock: (index: number) => void;
}

// Lucide draws outlines. Setting `fill` fills the die body, and the pips stay visible.
export const Dice = ({ dice, locked, idle, index, toggleLock }: DiceProps) => {
	const Face = FACES[(dice ?? 1) - 1];
	if (dice === undefined || idle) {
		return <Face size={60} className={styles.die} fill="gray" color="white" />;
	}
	return (
		<Face
			size={60}
			className={styles.die}
			fill={locked ? "red" : "white"}
			color={locked ? "white" : "black"}
			onClick={() => toggleLock(index)}
		/>
	);
};
