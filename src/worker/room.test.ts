import { describe, expect, it } from "vitest";
import { Category } from "../Category";
import {
	type ClientMessage,
	MAX_PLAYERS,
	newRoom,
	parseClientMessage,
	type Result,
	type Room,
	transition,
} from "./room";

let nextId = 0;
const deps = (rng: () => number = () => 0.5) => ({
	newId: () => `p${++nextId}`,
	rng,
});

type Ok = Extract<Result, { ok: true }>;

function play(
	room: Room,
	playerId: string | undefined,
	msg: ClientMessage,
	d = deps(),
): Ok {
	const r = transition(room, playerId, msg, d);
	if (!r.ok) throw new Error(`unexpected ${r.error}`);
	return r;
}

function lobbyWith(n: number) {
	let room = newRoom("ABCD");
	const ids: string[] = [];
	for (let i = 0; i < n; i++) {
		const r = play(room, undefined, { type: "join", name: `P${i}` });
		room = r.room;
		ids.push(r.playerId as string);
	}
	return { room, ids };
}

function started(n = 2) {
	const { room, ids } = lobbyWith(n);
	return { room: play(room, ids[0], { type: "start" }).room, ids };
}

describe("joining", () => {
	it("makes the first joiner host and caps the lobby", () => {
		const { room, ids } = lobbyWith(MAX_PLAYERS);
		expect(room.hostId).toBe(ids[0]);
		expect(
			transition(room, undefined, { type: "join", name: "x" }, deps()),
		).toEqual({
			ok: false,
			error: "game_full",
		});
	});

	it("rejects new players once started, but lets known players reattach", () => {
		const { room, ids } = started(2);
		expect(
			transition(room, undefined, { type: "join", name: "late" }, deps()),
		).toEqual({
			ok: false,
			error: "game_started",
		});
		const r = transition(
			room,
			undefined,
			{ type: "join", name: "again", playerId: ids[1] },
			deps(),
		);
		expect(r.ok && r.playerId).toBe(ids[1]);
	});
});

describe("starting", () => {
	it("needs the host and at least two players", () => {
		const solo = lobbyWith(1);
		expect(
			transition(solo.room, solo.ids[0], { type: "start" }, deps()),
		).toEqual({
			ok: false,
			error: "not_enough_players",
		});

		const two = lobbyWith(2);
		expect(transition(two.room, two.ids[1], { type: "start" }, deps())).toEqual(
			{
				ok: false,
				error: "not_host",
			},
		);
		expect(transition(two.room, two.ids[0], { type: "start" }, deps()).ok).toBe(
			true,
		);
	});
});

describe("turns", () => {
	it("only lets the current player act", () => {
		const { room, ids } = started(2);
		expect(transition(room, ids[1], { type: "roll" }, deps())).toEqual({
			ok: false,
			error: "not_your_turn",
		});
		expect(transition(room, "nobody", { type: "roll" }, deps())).toEqual({
			ok: false,
			error: "not_joined",
		});
	});

	it("allows three rolls, then no more", () => {
		const { room, ids } = started(2);
		const d = deps();
		let r = play(room, ids[0], { type: "roll" }, d).room;
		r = play(r, ids[0], { type: "roll" }, d).room;
		r = play(r, ids[0], { type: "roll" }, d).room;
		expect(transition(r, ids[0], { type: "roll" }, d)).toEqual({
			ok: false,
			error: "roll_limit",
		});
	});

	it("needs a roll before locking or scoring", () => {
		const { room, ids } = started(2);
		const d = deps();
		expect(
			transition(room, ids[0], { type: "toggleLock", index: 0 }, d),
		).toEqual({
			ok: false,
			error: "no_roll",
		});
		expect(
			transition(
				room,
				ids[0],
				{ type: "score", category: Category.Fours, index: 0 },
				d,
			),
		).toEqual({ ok: false, error: "no_roll" });
	});
});

describe("scoring", () => {
	it("writes the server-computed value and passes the turn", () => {
		const { room, ids } = started(2);
		const rolled = play(
			room,
			ids[0],
			{ type: "roll" },
			deps(() => 0.99),
		).room; // all sixes
		const r = play(rolled, ids[0], {
			type: "score",
			category: Category.Sixes,
			index: 0,
		}).room;
		expect(r.players[0].values.Sixes[0]).toBe(30);
		expect(r.turn.playerIndex).toBe(1);
		expect(r.turn.roll).toBeUndefined();
		expect(r.turn.rollNumber).toBe(0);
	});

	it("stores 0 as X, like the board does", () => {
		const { room, ids } = started(2);
		const rolled = play(
			room,
			ids[0],
			{ type: "roll" },
			deps(() => 0.99),
		).room; // no fours
		const r = play(rolled, ids[0], {
			type: "score",
			category: Category.Fours,
			index: 0,
		}).room;
		expect(r.players[0].values.Fours[0]).toBe("X");
	});

	it("only fills the first empty cell in a row", () => {
		const { room, ids } = started(2);
		const rolled = play(room, ids[0], { type: "roll" }).room;
		expect(
			transition(
				rolled,
				ids[0],
				{ type: "score", category: Category.Fours, index: 1 },
				deps(),
			),
		).toEqual({ ok: false, error: "invalid_cell" });
	});

	it("plays a full two-player game to finished", () => {
		let { room, ids } = started(2);
		const d = deps();
		// 7 categories x 4 cells x 2 players = 56 turns, one roll and one score each.
		for (let turn = 0; turn < 56; turn++) {
			expect(room.status).toBe("playing");
			const id = ids[room.turn.playerIndex];
			room = play(room, id, { type: "roll" }, d).room;
			const values = room.players[room.turn.playerIndex].values;
			const category = [0, 1, 2, 3, 4, 5, 6].find(
				(c) => values[Category[c]].indexOf(null) !== -1,
			) as Category;
			const index = values[Category[category]].indexOf(null);
			room = play(room, id, { type: "score", category, index }, d).room;
		}
		expect(room.status).toBe("finished");
	});
});

describe("parseClientMessage", () => {
	it("rejects malformed input and accepts valid messages", () => {
		expect(parseClientMessage(null)).toBeNull();
		expect(parseClientMessage({ type: "join", name: 5 })).toBeNull();
		expect(parseClientMessage({ type: "nope" })).toBeNull();
		expect(parseClientMessage({ type: "toggleLock", index: 5 })).toBeNull();
		expect(
			parseClientMessage({ type: "score", category: 99, index: 0 }),
		).toBeNull();
		expect(
			parseClientMessage({ type: "score", category: Category.Fours, index: 4 }),
		).toBeNull();
		expect(
			parseClientMessage({
				type: "score",
				category: Category.Chance,
				index: 2,
			}),
		).toEqual({
			type: "score",
			category: Category.Chance,
			index: 2,
		});
	});
});
