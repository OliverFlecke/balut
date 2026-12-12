import { Category } from "../Category";
import {
	type BalutValues,
	doRoll,
	initBalutValues,
	type Rng,
	type Roll,
	type RollLock,
	type RowState,
	resetLocked,
	type Value,
} from "../shared/game";
import { calculateSuggestion } from "../shared/rules";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const MAX_ROLLS = 3;
const MAX_NAME_LENGTH = 20;

export type Status = "lobby" | "playing" | "finished";

export interface Player {
	id: string;
	name: string;
	values: BalutValues;
}

export interface Turn {
	playerIndex: number;
	roll?: Roll;
	locked: RollLock;
	rollNumber: number;
}

export interface Room {
	code: string;
	status: Status;
	hostId?: string;
	players: Player[];
	turn: Turn;
}

export type ClientMessage =
	| { type: "join"; name: string; playerId?: string }
	| { type: "start" }
	| { type: "roll" }
	| { type: "toggleLock"; index: number }
	| { type: "score"; category: Category; index: number };

export type ErrorCode =
	| "bad_message"
	| "not_joined"
	| "not_lobby"
	| "game_started"
	| "game_full"
	| "bad_name"
	| "not_host"
	| "not_enough_players"
	| "not_playing"
	| "not_your_turn"
	| "roll_limit"
	| "no_roll"
	| "invalid_cell";

export type ServerMessage =
	| { type: "joined"; playerId: string }
	| { type: "state"; room: Room }
	| { type: "error"; error: ErrorCode };

export interface Deps {
	newId: () => string;
	rng: Rng;
}

export type Result =
	| { ok: true; room: Room; playerId?: string }
	| { ok: false; error: ErrorCode };

export const cryptoRng: Rng = () =>
	crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

export function newRoom(code: string): Room {
	return { code, status: "lobby", players: [], turn: freshTurn(0) };
}

function freshTurn(playerIndex: number): Turn {
	return { playerIndex, locked: resetLocked(), rollNumber: 0 };
}

const fail = (error: ErrorCode): Result => ({ ok: false, error });

// Validates untrusted JSON from a socket. Returns null if the shape is wrong.
export function parseClientMessage(raw: unknown): ClientMessage | null {
	if (typeof raw !== "object" || raw === null) {
		return null;
	}
	const m = raw as Record<string, unknown>;
	switch (m.type) {
		case "join":
			if (typeof m.name !== "string") return null;
			if (m.playerId !== undefined && typeof m.playerId !== "string") {
				return null;
			}
			return { type: "join", name: m.name, playerId: m.playerId };
		case "start":
			return { type: "start" };
		case "roll":
			return { type: "roll" };
		case "toggleLock":
			return isIndex(m.index, 5)
				? { type: "toggleLock", index: m.index }
				: null;
		case "score":
			if (
				typeof m.category !== "number" ||
				Category[m.category] === undefined
			) {
				return null;
			}
			return isIndex(m.index, 4)
				? { type: "score", category: m.category, index: m.index }
				: null;
		default:
			return null;
	}
}

function isIndex(v: unknown, size: number): v is number {
	return Number.isInteger(v) && (v as number) >= 0 && (v as number) < size;
}

// Pure state transition. The Durable Object persists the result and broadcasts it.
export function transition(
	room: Room,
	playerId: string | undefined,
	msg: ClientMessage,
	deps: Deps,
): Result {
	if (msg.type === "join") {
		return join(room, msg, deps);
	}

	const idx = room.players.findIndex((p) => p.id === playerId);
	if (idx < 0) return fail("not_joined");
	if (msg.type === "start") return start(room, playerId);
	if (room.status !== "playing") return fail("not_playing");
	if (room.turn.playerIndex !== idx) return fail("not_your_turn");

	const { turn } = room;
	switch (msg.type) {
		case "roll":
			if (turn.rollNumber >= MAX_ROLLS) return fail("roll_limit");
			return ok({
				...room,
				turn: {
					...turn,
					roll: doRoll(turn.locked, turn.roll, deps.rng),
					rollNumber: turn.rollNumber + 1,
				},
			});

		case "toggleLock":
			if (turn.rollNumber < 1) return fail("no_roll");
			return ok({
				...room,
				turn: {
					...turn,
					locked: turn.locked.map((b, i) =>
						i === msg.index ? !b : b,
					) as RollLock,
				},
			});

		case "score":
			return score(room, idx, msg.category, msg.index);
	}
}

function start(room: Room, playerId: string | undefined): Result {
	if (room.status !== "lobby") return fail("not_lobby");
	if (room.hostId !== playerId) return fail("not_host");
	if (room.players.length < MIN_PLAYERS) return fail("not_enough_players");
	return ok({ ...room, status: "playing", turn: freshTurn(0) });
}

function join(
	room: Room,
	msg: Extract<ClientMessage, { type: "join" }>,
	deps: Deps,
): Result {
	if (msg.playerId && room.players.some((p) => p.id === msg.playerId)) {
		return { ok: true, room, playerId: msg.playerId };
	}
	if (room.status !== "lobby") return fail("game_started");
	if (room.players.length >= MAX_PLAYERS) return fail("game_full");

	const name = msg.name.trim().slice(0, MAX_NAME_LENGTH);
	if (!name) return fail("bad_name");

	const id = deps.newId();
	return {
		ok: true,
		playerId: id,
		room: {
			...room,
			hostId: room.hostId ?? id,
			players: [...room.players, { id, name, values: initBalutValues() }],
		},
	};
}

function score(
	room: Room,
	idx: number,
	category: Category,
	index: number,
): Result {
	const { roll } = room.turn;
	if (!roll) return fail("no_roll");

	const key = Category[category];
	const row = room.players[idx].values[key];
	// Only the first empty cell in a row can be filled, same as the UI.
	if (row.indexOf(null) !== index) return fail("invalid_cell");

	// The server decides the value. The client only names the cell.
	const suggestion = calculateSuggestion(category, roll);
	const value: Value = suggestion === 0 ? "X" : suggestion;
	const newRow = [...row] as RowState;
	newRow[index] = value;

	const players = room.players.map((p, i) =>
		i === idx ? { ...p, values: { ...p.values, [key]: newRow } } : p,
	);
	const finished = players.every((p) =>
		Object.values(p.values).every((r) => r.every((c) => c !== null)),
	);

	return ok({
		...room,
		status: finished ? "finished" : "playing",
		players,
		turn: freshTurn((idx + 1) % players.length),
	});
}

const ok = (room: Room): Result => ({ ok: true, room });
