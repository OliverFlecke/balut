import Link from "next/link";
import { useCallback, useEffect } from "react";
import {
	type ClientError,
	type Session,
	useRoom,
} from "../../multiplayer/client";
import type { WriteValue } from "../../shared/game";
import { Button, H3 } from "../../styles/elements";
import type { Player, Room } from "../../worker/room";
import { Board } from "../Board/Board";
import { Dice } from "../Game/Dice";
import { useRollSpin } from "./useRollSpin";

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
	const { spinning, shown, startSpin } = useRollSpin(room, !!error);
	const current = room?.players[room.turn.playerIndex];
	const myTurn =
		!!room && room.status === "playing" && current?.id === playerId;

	// On a turn change, bring the active player's board into view (matters on small screens).
	const focusId = room?.status === "playing" ? current?.id : undefined;
	useEffect(() => {
		if (focusId) {
			document
				.getElementById(`board-${focusId}`)
				?.scrollIntoView({ block: "nearest", behavior: "smooth" });
		}
	}, [focusId]);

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
	const canRoll = myTurn && room.turn.rollNumber < 3 && !spinning;
	// Suggestions wait for the spin to finish, then show for the active player's board.
	const settled = spinning ? undefined : room.turn.roll;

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

	// Your board and the active player's. Everyone's boards once the game is over.
	const boards =
		room.status === "finished"
			? room.players
			: [me, current].filter(
					(p, i, all): p is Player => !!p && all.indexOf(p) === i,
				);

	return (
		<div className="flex flex-col items-center w-full">
			<h3>{heading}</h3>
			{room.status === "playing" && (
				<>
					<div className="flex justify-center flex-wrap">
						{DICE_KEYS.map((key, i) => (
							<Dice
								key={key}
								dice={shown?.[i]}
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
							onClick={() => {
								startSpin(room.turn.rollNumber + 1);
								send({ type: "roll" });
							}}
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

			<div
				className={`grid w-full gap-4 justify-items-center ${boards.length > 1 ? "lg:grid-cols-2" : ""}`}
			>
				{boards.map((p) => (
					<section
						key={p.id}
						id={`board-${p.id}`}
						className={`flex flex-col items-center w-full rounded ${p.id === focusId ? "ring-2 ring-blue-500" : ""}`}
					>
						<h4>
							{p.name}
							{p.id === playerId && " (you)"}
						</h4>
						<Board
							values={p.values}
							roll={p.id === current?.id ? settled : undefined}
							writeValue={p.id === playerId && myTurn ? writeMine : undefined}
						/>
					</section>
				))}
			</div>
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
