"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ApiError } from "@/api/http";
import { useGame, useGames } from "@/api/queries";
import styles from "@/app/stats/page.module.css";
import { Board } from "@/components/Board/Board";
import { MyStats } from "@/components/MyStats";
import { Button, H3, H4 } from "@/styles/elements";

const localDate = (sqlTime: string) =>
	new Date(`${sqlTime.replace(" ", "T")}Z`).toLocaleString();

const isStatus = (error: unknown, status: number) =>
	error instanceof ApiError && error.status === status;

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
		<p className={styles.message}>
			<Link href="/auth/login" prefetch={false}>
				Log in
			</Link>{" "}
			to see your games.
		</p>
	);
}

function LoadError({ onRetry }: { onRetry: () => void }) {
	return (
		<div className={styles.message}>
			<p>Couldn't load your games.</p>
			<Button onClick={onRetry}>Try again</Button>
		</div>
	);
}

function GameListView({ page }: { page: number }) {
	const { data, error, refetch } = useGames(page);
	if (isStatus(error, 401)) return <SignedOut />;
	if (error) return <LoadError onRetry={refetch} />;
	if (!data) return null;
	const lastPage = Math.max(1, Math.ceil(data.total / data.size));

	return (
		<>
			<H3>Your games</H3>
			{data.games.length === 0 ? (
				<p className={styles.message}>
					No finished games yet. Finish a game while signed in and it will
					appear here. <Link href="/">Play a game</Link>
				</p>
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
			<Pager page={page} lastPage={lastPage} />
		</>
	);
}

function Pager({ page, lastPage }: { page: number; lastPage: number }) {
	return (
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
	);
}

function GameView({ id }: { id: string }) {
	const { data, error, refetch } = useGame(id);
	if (isStatus(error, 401)) return <SignedOut />;
	if (isStatus(error, 404))
		return <p className={styles.message}>Game not found.</p>;
	if (error) return <LoadError onRetry={refetch} />;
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
