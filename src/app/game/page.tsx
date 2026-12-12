"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RoomView } from "../../components/Multiplayer/RoomView";
import {
	loadSession,
	type Session,
	saveSession,
} from "../../multiplayer/client";
import { Button, Form, H3, Input } from "../../styles/elements";

export default function GamePage() {
	return (
		<Suspense fallback={null}>
			<GameRoute />
		</Suspense>
	);
}

function GameRoute() {
	const code = useSearchParams().get("code")?.toUpperCase() ?? "";
	// undefined until we've read localStorage on the client.
	const [session, setSession] = useState<Session | null | undefined>(undefined);

	useEffect(() => {
		setSession(code ? loadSession(code) : null);
	}, [code]);

	if (!code) {
		return (
			<p>
				No game code. <Link href="/multiplayer">Create or join a game</Link>
			</p>
		);
	}
	if (session === undefined) return null;
	if (session === null) return <NameForm code={code} onJoin={setSession} />;
	return <RoomView code={code} session={session} />;
}

function NameForm({
	code,
	onJoin,
}: {
	code: string;
	onJoin: (session: Session) => void;
}) {
	const [name, setName] = useState("");

	const submit = (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) return;
		const session = { code, name: trimmed };
		saveSession(session);
		onJoin(session);
	};

	return (
		<Form onSubmit={submit}>
			<H3>Join game {code}</H3>
			<Input
				value={name}
				onChange={(e) => setName(e.target.value)}
				placeholder="Your name"
				maxLength={20}
			/>
			<Button type="submit">Join</Button>
		</Form>
	);
}
