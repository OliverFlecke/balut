import { Button } from "../../styles/elements";
import styles from "./BoardControls.module.css";

interface BoardControlsProps {
	clearBoard?: () => void;
}

export const BoardControls = ({ clearBoard }: BoardControlsProps) => (
	<div className={styles.controls}>
		<Button onClick={clearBoard}>New game</Button>
	</div>
);
