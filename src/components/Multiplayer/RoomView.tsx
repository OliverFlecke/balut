import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-tabs";
import "react-tabs/style/react-tabs.css";
import {
	type ClientError,
	type Session,
	useRoom,
} from "../../multiplayer/client";
import type { WriteValue } from "../../shared/game";
import { Button, H3 } from "../../styles/elements";
import type { Room } from "../../worker/room";
import { Board } from "../Board/Board";
import { Dice } from "../Game/Dice";

const ERROR_TEXT: Record<ClientError, string> = {
	unreachable:
		"Couldn't join this game. Check the code, or the server may be down.",
	game_started: "This game has already started, so new players can't join.",
	game_full: "This game is full.",
	bad_name: "Please enter a name.",
	not_joined: "You're not in this game.",
	not_lobby: "The game has already started.",
	not_host: "Only the host can start the game.",
	not_enough_players: "You need at least 2 players to start.",
	not_playing: "The game isn't running.",
	not_your_turn: "It's not your turn.",
	roll_limit: "No rolls left this turn.",
	no_roll: "Roll the dice first.",
	invalid_cell: "That cell can't be filled yet.",
	bad_message: "Something went wrong. Try again.",
};

const DICE_KEYS = ["dice-0", "dice-1", "dice-2", "dice-3", "dice-4"];

interface RoomViewProps {
	code: string;
	session: Session;
}

export const RoomView = ({ code, session }: RoomViewProps) => {
	const { room, error, playerId, send } = useRoom(
		code,
		session.name,
		session.playerId,
	);
	const [tab, setTab] = useState(0);
	const current = room?.players[room.turn.playerIndex];
	const myTurn =
		!!room && room.status === "playing" && current?.id === playerId;

	// Scoring happens on the Me tab, so jump there when a turn starts.
	useEffect(() => {
		if (myTurn) setTab(0);
	}, [myTurn]);

	const writeMine: WriteValue = useCallback(
		(category, index) => send({ type: "score", category, index }),
		[send],
	);

	if (!room) {
		return <p>{error ? ERROR_TEXT[error] : "Joining…"}</p>;
	}

	if (!playerId) {
		// Joining failed. The room state still shows who is playing.
		return (
			<>
				<p>{error ? ERROR_TEXT[error] : "Joining…"}</p>
				<PlayerList room={room} />
				<p>
					<Link href="/multiplayer">Back</Link>
				</p>
			</>
		);
	}

	const isHost = room.hostId === playerId;
	const me = room.players.find((p) => p.id === playerId);
	const canRoll = myTurn && room.turn.rollNumber < 3;

	if (room.status === "lobby") {
		const link = `${window.location.origin}/game?code=${code}`;
		return (
			<div className="flex flex-col items-center">
				<H3>Game {code}</H3>
				<p className="break-all text-center">Share this link: {link}</p>
				<Button onClick={() => navigator.clipboard.writeText(link)}>
					Copy link
				</Button>
				<PlayerList room={room} youId={playerId} />
				{isHost ? (
					<Button
						onClick={() => send({ type: "start" })}
						disabled={room.players.length < 2}
					>
						Start game
					</Button>
				) : (
					<p>Waiting for the host to start…</p>
				)}
				{error && <p>{ERROR_TEXT[error]}</p>}
			</div>
		);
	}

	const heading =
		room.status === "finished"
			? "Game over"
			: myTurn
				? "Your turn"
				: `${current?.name}'s turn`;

	return (
		<div className="flex flex-col items-center">
			<h3>{heading}</h3>
			{room.status === "playing" && (
				<>
					<div className="flex justify-center flex-wrap">
						{room.turn.roll?.map((x, i) => (
							<Dice
								key={DICE_KEYS[i]}
								dice={x}
								index={i}
								locked={room.turn.locked[i]}
								toggleLock={(index) =>
									myTurn && send({ type: "toggleLock", index })
								}
							/>
						))}
					</div>
					<div className="flex my-2">
						<Button
							variant={canRoll ? "primary" : "disabled"}
							disabled={!canRoll}
							onClick={() => send({ type: "roll" })}
						>
							Roll
						</Button>
					</div>
					<p>
						{room.turn.rollNumber === 0
							? "Roll your dice!"
							: `Roll #${room.turn.rollNumber} of 3`}
					</p>
				</>
			)}
			{error && <p>{ERROR_TEXT[error]}</p>}

			<Tabs selectedIndex={tab} onSelect={setTab}>
				<TabList>
					<Tab>Me</Tab>
					{room.players
						.filter((p) => p.id !== playerId)
						.map((p) => (
							<Tab key={p.id}>{p.name}</Tab>
						))}
				</TabList>

				<TabPanel>
					<Board
						values={me?.values ?? {}}
						roll={myTurn ? room.turn.roll : undefined}
						writeValue={myTurn ? writeMine : undefined}
					/>
				</TabPanel>
				{room.players
					.filter((p) => p.id !== playerId)
					.map((p) => (
						<TabPanel key={p.id}>
							<Board values={p.values} />
						</TabPanel>
					))}
			</Tabs>
		</div>
	);
};

const PlayerList = ({ room, youId }: { room: Room; youId?: string }) => (
	<ul className="list-none p-0">
		{room.players.map((p, i) => (
			<li key={p.id}>
				{p.name}
				{p.id === youId && " (you)"}
				{p.id === room.hostId && " · host"}
				{room.status === "playing" &&
					i === room.turn.playerIndex &&
					" · on turn"}
			</li>
		))}
	</ul>
);
