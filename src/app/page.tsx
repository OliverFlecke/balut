"use client";

import { useMe, useSubmitSingle } from "@/api/queries";
import { Game } from "@/components/Game/Game";
import { MyStats } from "@/components/MyStats";
import type { BalutValues } from "@/shared/game";
import { isFinishedBoard } from "@/shared/rules";

export default function HomePage() {
	// Stats are only sent by a signed-in user, so check the session before sending anything.
	const { data: user } = useMe();
	const submit = useSubmitSingle();

	const submitFinished = (values: BalutValues) => {
		if (!user || !isFinishedBoard(values)) return;
		// One id per finished board. A retry of this submit reuses the id on the server.
		submit.mutate({ values, gameId: crypto.randomUUID() });
	};

	return (
		<>
			<Game onTurnFinished={submitFinished} />
			<MyStats />
		</>
	);
}
