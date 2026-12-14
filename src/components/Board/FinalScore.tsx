import styles from "./FinalScore.module.css";

interface FinalScoreProps {
	points: number;
}

export const FinalScore = ({ points }: FinalScoreProps) => (
	<div className={styles.container}>
		<div className={styles.score}>
			<span>Final score: </span>
			<span>{points}</span>
		</div>
	</div>
);
