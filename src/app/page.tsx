"use client";

import { useEffect, useState } from "react";
import { Game } from "../components/Game/Game";
import { MyStats } from "../components/MyStats";
import type { BalutValues } from "../shared/game";
import { isFinishedBoard } from "../shared/rules";

export default function HomePage() {
	// Stats are only sent by a signed-in user, so check the session before sending anything.
	const [signedIn, setSignedIn] = useState(false);
	useEffect(() => {
		fetch("/api/me")
			.then((r) => (r.ok ? (r.json() as Promise<unknown>) : null))
			.then((user) => setSignedIn(user !== null))
			.catch(() => setSignedIn(false));
	}, []);

	const submitFinished = (values: BalutValues) => {
		if (!signedIn || !isFinishedBoard(values)) return;
		fetch("/api/stats/single", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ values }),
		});
	};

	return (
		<>
			<Game onTurnFinished={submitFinished} />
			<MyStats />
		</>
	);
}
