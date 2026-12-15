"use client";

import { type Summary, useMyStats } from "../api/queries";

// Renders nothing unless signed in (the API returns 401 otherwise).
export const MyStats = () => {
	const { data: stats } = useMyStats();

	if (!stats) return null;

	return (
		<>
			<SummaryBlock title="Multiplayer" s={stats.multiplayer} showWins />
			<SummaryBlock title="Single player (self-reported)" s={stats.single} />
		</>
	);
};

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
		<>
			<h3>{title}</h3>
			<dl>
				<dt>Games played</dt>
				<dd>{played}</dd>
				{showWins && (
					<>
						<dt>Wins</dt>
						<dd>{s?.wins ?? 0}</dd>
						<dt>Win rate</dt>
						<dd>{winRate}</dd>
					</>
				)}
				<dt>Total points</dt>
				<dd>{s?.total ?? 0}</dd>
				<dt>Average score</dt>
				<dd>{s?.average ?? "-"}</dd>
				<dt>Best score</dt>
				<dd>{s?.best ?? "-"}</dd>
				<dt>Worst score</dt>
				<dd>{s?.worst ?? "-"}</dd>
			</dl>
		</>
	);
};
