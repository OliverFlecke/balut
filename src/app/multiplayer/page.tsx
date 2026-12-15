"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCreateGame } from "@/api/queries";
import styles from "@/app/multiplayer/page.module.css";
import { MyStats } from "@/components/MyStats";
import { saveSession } from "@/multiplayer/client";
import { Button, Form, H3, Input } from "@/styles/elements";

export default function MultiplayerPage() {
	const router = useRouter();
	const [name, setName] = useState("");
	const [code, setCode] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const createGame = useCreateGame();

	const create = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) return;
		setBusy(true);
		try {
			const newCode = await createGame.mutateAsync();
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
		<div className={styles.page}>
			<Link href="/" className={styles.back}>
				{"< Back"}
			</Link>
			<div className={styles.nameField}>
				<Input
					value={name}
					onChange={(e) => setName(e.target.value)}
					placeholder="Your name"
					maxLength={20}
					className={styles.nameInput}
				/>
			</div>
			<Form onSubmit={create}>
				<Button type="submit" disabled={busy}>
					Create new game
				</Button>
			</Form>
			<div className={styles.divider} />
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
			{error && <p className={styles.error}>{error}</p>}
			<MyStats />
		</div>
	);
}
