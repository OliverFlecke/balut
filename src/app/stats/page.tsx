"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Board } from "../../components/Board/Board";
import { MyStats } from "../../components/MyStats";
import type { BalutValues } from "../../shared/game";
import { H3, H4 } from "../../styles/elements";
import styles from "./page.module.css";

interface GameRow {
	game_id: string;
	game_type: "single" | "multiplayer";
	finished_at: string;
	score: number;
	player_count: number | null;
	placement: number | null;
}

interface GameList {
	page: number;
	size: number;
	total: number;
	games: GameRow[];
}

interface GameDetail {
	game_id: string;
	game_type: "single" | "multiplayer";
	finished_at: string;
	players: {
		you: boolean;
		score: number;
		placement: number;
		board: BalutValues;
	}[];
}

// status 401 = signed out, 404 = not one of your games, undefined data = loading.
function useJson<T>(url: string) {
	const [state, setState] = useState<{
		data?: T;
		status?: number;
		url?: string;
	}>({});
	useEffect(() => {
		fetch(url)
			.then(async (r) =>
				setState({
					url,
					status: r.status,
					data: r.ok ? ((await r.json()) as T) : undefined,
				}),
			)
			.catch(() => setState({ url, status: 0 }));
	}, [url]);
	return state.url === url ? state : {};
}

const localDate = (sqlTime: string) =>
	new Date(`${sqlTime.replace(" ", "T")}Z`).toLocaleString();

export default function StatsPage() {
	return (
		<Suspense fallback={null}>
			<StatsRoute />
		</Suspense>
	);
}

function StatsRoute() {
	const params = useSearchParams();
	const gameId = params.get("game");
	const page = Number.parseInt(params.get("page") ?? "1", 10) || 1;

	return (
		<div className={styles.page}>
			<MyStats />
			{gameId ? <GameView id={gameId} /> : <GameListView page={page} />}
		</div>
	);
}

function SignedOut() {
	return (
		<p>
			<Link href="/auth/login">Log in</Link> to see your games.
		</p>
	);
}

function GameListView({ page }: { page: number }) {
	const { data, status } = useJson<GameList>(`/api/stats/games?page=${page}`);
	if (status === 401) return <SignedOut />;
	if (!data) return null;
	const lastPage = Math.max(1, Math.ceil(data.total / data.size));

	return (
		<>
			<H3>Your games</H3>
			{data.games.length === 0 ? (
				<p>No finished games yet.</p>
			) : (
				<table className={styles.table}>
					<thead>
						<tr>
							<th>Finished</th>
							<th>Type</th>
							<th>Score</th>
							<th>Placement</th>
						</tr>
					</thead>
					<tbody>
						{data.games.map((g) => (
							<tr key={g.game_id}>
								<td>
									<Link href={`/stats?game=${g.game_id}`}>
										{localDate(g.finished_at)}
									</Link>
								</td>
								<td>{g.game_type}</td>
								<td>{g.score}</td>
								<td>
									{g.game_type === "multiplayer"
										? `${g.placement} of ${g.player_count}`
										: "-"}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
			<div className={styles.pager}>
				{page > 1 ? (
					<Link href={`/stats?page=${page - 1}`}>Previous</Link>
				) : (
					<span />
				)}
				<span>
					Page {page} of {lastPage}
				</span>
				{page < lastPage ? (
					<Link href={`/stats?page=${page + 1}`}>Next</Link>
				) : (
					<span />
				)}
			</div>
		</>
	);
}

function GameView({ id }: { id: string }) {
	const { data, status } = useJson<GameDetail>(
		`/api/stats/games/${encodeURIComponent(id)}`,
	);
	if (status === 401) return <SignedOut />;
	if (status === 404) return <p>Game not found.</p>;
	if (!data) return null;

	return (
		<>
			<Link href="/stats" className={styles.back}>
				{"< All games"}
			</Link>
			<H3>
				{data.game_type === "multiplayer" ? "Multiplayer" : "Single player"} ·{" "}
				{localDate(data.finished_at)}
			</H3>
			{data.players.map((p) => (
				<div key={JSON.stringify(p.board)} className={styles.game}>
					<H4>
						{p.you ? "You" : "Other player"} · {p.score} points · placed{" "}
						{p.placement}
					</H4>
					<Board values={p.board} />
				</div>
			))}
		</>
	);
}
