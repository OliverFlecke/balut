"use client";

import { useRouter } from "next/navigation";
import { Button } from "../../styles/elements";
import styles from "./BoardControls.module.css";

interface BoardControlsProps {
	clearBoard?: () => void;
}

export const BoardControls = ({ clearBoard }: BoardControlsProps) => {
	const router = useRouter();
	return (
		<>
			<hr className={styles.divider} />
			<div className={styles.controls}>
				<Button onClick={() => router.push("/multiplayer")}>Multiplayer</Button>
				<Button
					onClick={() => {
						if (window.confirm("Start a new game? This clears your board.")) {
							clearBoard?.();
						}
					}}
				>
					New game
				</Button>
			</div>
		</>
	);
};
