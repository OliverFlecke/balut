"use client";

import { useEffect, useState } from "react";

interface Summary {
	played: number;
	wins?: number | null;
	average: number | null;
	best: number | null;
}

// null = no games of that type yet.

interface Stats {
	multiplayer: Summary | null;
	single: Summary | null;
}

// Renders nothing unless signed in (the API returns 401 otherwise).
export const MyStats = () => {
	const [stats, setStats] = useState<Stats | null>(null);

	useEffect(() => {
		fetch("/api/stats/me")
			.then((r) => (r.ok ? (r.json() as Promise<Stats>) : null))
			.then(setStats)
			.catch(() => setStats(null));
	}, []);

	if (!stats) return null;

	return (
		<>
			<h3>Multiplayer</h3>
			<dl>
				<dt>Games played</dt>
				<dd>{stats.multiplayer?.played ?? 0}</dd>
				<dt>Wins</dt>
				<dd>{stats.multiplayer?.wins ?? 0}</dd>
				<dt>Average score</dt>
				<dd>{stats.multiplayer?.average ?? "-"}</dd>
				<dt>Best score</dt>
				<dd>{stats.multiplayer?.best ?? "-"}</dd>
			</dl>
			<h3>Single player (self-reported)</h3>
			<dl>
				<dt>Games played</dt>
				<dd>{stats.single?.played ?? 0}</dd>
				<dt>Average score</dt>
				<dd>{stats.single?.average ?? "-"}</dd>
				<dt>Best score</dt>
				<dd>{stats.single?.best ?? "-"}</dd>
			</dl>
		</>
	);
};
