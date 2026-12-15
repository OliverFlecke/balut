import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6 } from "lucide-react";

const FACES = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

interface DiceProps {
	dice?: number; // undefined before the first roll: a grey placeholder keeps the row's height
	locked: boolean;
	index: number;
	toggleLock: (index: number) => void;
}

export const Dice = ({ dice, locked, index, toggleLock }: DiceProps) => {
	if (dice === undefined) return <Dice1 size={60} color="gray" />;
	const Face = FACES[dice - 1];
	return (
		<Face
			size={60}
			color={locked ? "red" : "white"}
			onClick={() => toggleLock(index)}
		/>
	);
};
