"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createGame, saveSession } from "../../multiplayer/client";
import { Button, Form, H3, Input } from "../../styles/elements";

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
		<div className="flex flex-col w-full max-w-md md:max-w-2xl mx-auto">
			<Link href="/" className="self-start mb-4 text-gray-500 no-underline">
				{"< Back"}
			</Link>
			<Input
				value={name}
				onChange={(e) => setName(e.target.value)}
				placeholder="Your name"
				maxLength={20}
			/>
			<div className="flex flex-col md:flex-row">
				<div className="flex-1">
					<Form onSubmit={create}>
						<H3>Create new game</H3>
						<Button type="submit" disabled={busy}>
							Create
						</Button>
					</Form>
				</div>
				<div className="w-full h-px my-6 bg-gray-500 md:w-px md:h-auto md:self-stretch md:mx-8 md:my-0" />
				<div className="flex-1">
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
				</div>
			</div>
			{error && <p className="text-center">{error}</p>}
		</div>
	);
}
