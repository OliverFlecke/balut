"use client";

import { type Summary, useMe, useMyStats } from "@/api/queries";
import styles from "@/components/MyStats.module.css";

// Renders nothing unless signed in. The query is disabled while signed out, since the API returns 401.
export const MyStats = () => {
	const { data: user } = useMe();
	const { data: stats } = useMyStats(!!user);

	if (!stats) return null;

	return (
		<>
			<SummaryBlock title="Multiplayer" s={stats.multiplayer} showWins />
			<SummaryBlock title="Single player (self-reported)" s={stats.single} />
		</>
	);
};

const Stat = ({ label, value }: { label: string; value: string | number }) => (
	<div className={styles.card}>
		<dt className={styles.label}>{label}</dt>
		<dd className={styles.value}>{value}</dd>
	</div>
);

const SummaryBlock = ({
	title,
	s,
	showWins,
}: {
	title: string;
	s: Summary | null;
	showWins?: boolean;
}) => {
	const played = s?.played ?? 0;
	const winRate =
		showWins && played > 0
			? `${Math.round(((s?.wins ?? 0) / played) * 100)}%`
			: "-";
	return (
		<section className={styles.section}>
			<h3 className={styles.title}>{title}</h3>
			<dl className={styles.grid}>
				<Stat label="Games played" value={played} />
				{showWins && <Stat label="Wins" value={s?.wins ?? 0} />}
				{showWins && <Stat label="Win rate" value={winRate} />}
				<Stat label="Total points" value={s?.total ?? 0} />
				<Stat label="Average score" value={s?.average ?? "-"} />
				<Stat label="Best score" value={s?.best ?? "-"} />
				<Stat label="Worst score" value={s?.worst ?? "-"} />
			</dl>
		</section>
	);
};
