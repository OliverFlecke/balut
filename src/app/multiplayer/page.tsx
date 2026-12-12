"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createGame, saveSession } from "../../multiplayer/client";
import { Button, Form, H3, Input, Line } from "../../styles/elements";

export default function MultiplayerPage() {
	const router = useRouter();
	const [name, setName] = useState("");
	const [code, setCode] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const create = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) return;
		setBusy(true);
		try {
			const newCode = await createGame();
			saveSession({ code: newCode, name: trimmed });
			router.push(`/game?code=${newCode}`);
		} catch {
			setError("Couldn't reach the server. Try again later.");
			setBusy(false);
		}
	};

	const join = (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const trimmedName = name.trim();
		const trimmedCode = code.trim().toUpperCase();
		if (!trimmedName || !/^[A-Z0-9]{4}$/.test(trimmedCode)) {
			setError("Enter your name and a 4-character code.");
			return;
		}
		saveSession({ code: trimmedCode, name: trimmedName });
		router.push(`/game?code=${trimmedCode}`);
	};

	return (
		<div className="flex flex-col justify-center max-w-md">
			<Input
				value={name}
				onChange={(e) => setName(e.target.value)}
				placeholder="Your name"
				maxLength={20}
			/>
			<Form onSubmit={create}>
				<H3>Create new game</H3>
				<Button type="submit" disabled={busy}>
					Create
				</Button>
			</Form>
			<Line />
			<Form onSubmit={join}>
				<H3>Join a game</H3>
				<Input
					value={code}
					onChange={(e) => setCode(e.target.value)}
					placeholder="Enter code"
					maxLength={4}
				/>
				<Button type="submit">Join</Button>
			</Form>
			{error && <p>{error}</p>}
			<p>
				<Link href="/">Back to single player</Link>
			</p>
		</div>
	);
}
