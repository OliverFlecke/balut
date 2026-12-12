# Multiplayer Balut — Plan

## Status

Phases 1–6 are implemented and verified locally (see Phases below). Phase 7 (deploy) has not been run.

Deviations from the plan during implementation:

- Create and join live on `/multiplayer`, linked from the nav, not on the home page. The home page stays single player.
- Added `vitest` for the rule tests (`pnpm test`). Node's built-in runner can't resolve this repo's extensionless imports.
- Biome's config schema (2.6.10) doesn't match the pinned CLI (2.6.9), so `pnpm fmt` and `pnpm lint` are flaky here. Biome also excludes the generated `worker-configuration.d.ts`.

## Goal

A player creates a game and gets a short join code. Others open the game URL with that code and join. All browsers see the same state. The server decides whose turn it is, and only that player can roll or score.

## Current state (what the repo has today)

- **Static export**: `next.config.ts` uses `output: "export"`. `wrangler.jsonc` serves `out/` as Workers static assets. There is no server code.
- **Half-built SignalR client**: `src/connection.ts` hardcodes `https://localhost:5001/play`. That hub is not in this repo. `StartMultiplayerModal.tsx` and `GameHub.tsx` are unused, `Chat/Chat.tsx` is unused, and the modal is commented out in `ClientLayout.tsx`. `@microsoft/signalr` is in `package.json`.
- **Turn-less multiplayer tabs**: `MultiplayerGame.tsx` shows "Me" and other players' boards, but nothing enforces turns and the state is not authoritative.
- **Client decides the score**: `Row.tsx` computes `calculateSuggestion(category, roll)` and `Cell.tsx` writes that value. A client-authoritative design would let anyone write any value.
- **Reusable pure logic**: `src/components/Board/rules.ts` (`calculateSuggestion`, `categoryPoints`, `extraPointScore`), `Category.ts`, `initBalutValues`, `doRoll`. The `GameState.ts` file imports React, so the types need to move out before a server can import them.
- **No test setup**: there is no test script or test files.

## Decisions (with recommendations)

Confirmed: D2 (no SignalR hub; the dependency is leftover, so it gets removed), D6 (query param). Moved to v2: late-join spectating (D9) and disconnect handling (D10).

| #   | Decision        | Recommendation                                                                                                      | Why                                                                                                                  |
| --- | --------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| D1  | Backend         | **Cloudflare Worker + one Durable Object per game**, native WebSocket                                               | Already on Cloudflare. A DO gives one authoritative, serialized place for each game's state. No extra hosting or DB. |
| D2  | Transport       | Native `WebSocket` (drop `@microsoft/signalr`)                                                                      | Confirmed: no hub exists. Only needs a broadcast channel.                                                            |
| D3  | Authority       | **Confirmed.** Server owns dice, turn, and scoring value. Client sends intents only                                 | Makes "whose turn" real and stops cheating. Client sends `{category, index}`, never a value.                         |
| D4  | Join code       | 4 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L)                                                       | Easy to read out loud. Collisions are handled by retrying `/init` on the DO.                                         |
| D5  | Player identity | Server issues a random `playerId` on join. Client stores `{code, playerId}` in `localStorage`. Name is display only | Lets a refresh or reconnect reattach to the same seat.                                                               |
| D6  | URL             | `/game?code=ABCD` (static route, query param)                                                                       | Static export can't handle arbitrary `[code]` segments without `generateStaticParams`.                               |
| D7  | Turn order      | Join order. Turns advance after each score                                                                          | Simple and predictable.                                                                                              |
| D8  | Start rule      | **Confirmed.** Host starts, needs ≥2 players. Max 8 players                                                         | Max keeps the tab UI sane.                                                                                           |
| D9  | Late join       | v1: rejected, shows a "game in progress" screen. v2: spectate (see v2 section)                                      | Keeps v1 small.                                                                                                      |
| D10 | Disconnects     | **v2.** v1 waits indefinitely; a player rejoins with their `playerId` to resume                                     | No timers in v1. Sketch in v2 section.                                                                               |
| D11 | Persistence     | Game lives in DO storage until it finishes. No history                                                              | Enough for a casual game.                                                                                            |

## Architecture

```
Browser (Next static export)                 Cloudflare
┌──────────────────────────┐   HTTP   ┌──────────────────────────────┐
│ /         (single-player)│────────▶│ Worker (src/worker/index.ts) │
│ /game?code=ABCD (MP)     │◀──WS───▶│  POST /api/games  → create   │
│  - lobby / board / turns │         │  GET  /api/games/:code/ws    │
└──────────────────────────┘         │        │                     │
                                     │        ▼                     │
                                     │ Durable Object: GameRoom     │
                                     │  (one per code, authoritative)│
                                     └──────────────────────────────┘
```

- `wrangler.jsonc` gets `main` (the Worker), a DO binding `GAME_ROOM`, and a `migrations` entry with `new_sqlite_classes` (required for free-plan DOs). Keep `assets.directory: "out"`. Route `/api/*` to the Worker with `assets.run_worker_first`. Verify the exact option name in the Wrangler docs before writing it.
- Single-player (`/`) stays as it is, using localStorage. Multiplayer never touches the `gameState` localStorage key.

## Shared code

Move these out of `src/components/Game/state/GameState.ts` and `gameUtils.ts` into `src/shared/` with no React imports:

- `Category`, `Roll`, `RollLock`, `RowState`, `Value`, `BalutValues`, `initBalutValues`
- `doRoll(locked, current, rng = Math.random)`. The Worker passes an RNG backed by `crypto.getRandomValues` so dice come only from the server.
- `src/components/Board/rules.ts` (move as-is)

The worker imports `src/shared/*`. The client imports it too. Do not reuse the `GameAction` classes. `ClearBoard` touches localStorage, and the rest would need a `GameState` they don't have. The server gets a small pure `transition(room, playerId, msg)` function instead.

## Server model

```ts
type RoomState = {
	code: string;
	status: "lobby" | "playing" | "finished";
	hostId: string;
	players: { id: string; name: string; values: BalutValues }[]; // join order = turn order
	turn: {
		playerIndex: number;
		roll?: Roll;
		locked: RollLock;
		rollNumber: number;
	};
};
```

Client → server messages:

| Message                   | Allowed when                                                                  | Effect                                                                                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `join {name, playerId?}`  | lobby (new), any status (reconnect with known id)                             | Adds player or reattaches. Replies `joined {playerId}`                                                                                                                     |
| `start`                   | host, lobby, ≥2 players                                                       | status → playing, turn → player 0                                                                                                                                          |
| `roll`                    | current player, playing, `rollNumber < 3`                                     | `doRoll(locked, roll)` with server RNG, `rollNumber++`                                                                                                                     |
| `toggleLock {index}`      | current player, `rollNumber ≥ 1`                                              | Flips lock                                                                                                                                                                 |
| `score {category, index}` | current player, `rollNumber ≥ 1`, `index` is the first empty cell in that row | Server computes `calculateSuggestion(category, roll)`, maps `0 → "X"` like `Row.tsx`, writes it. Resets turn, advances to next player. If every board is full → `finished` |

Server → client: `state {room}` broadcast after every accepted message. This is the full public state, roughly 8 players × 28 cells, so no diffs. There is no hidden information, so no per-player redaction. `error {message}` goes only to the sender.

Rejected messages never change state.

## Client changes

- Replace `src/connection.ts` with `src/multiplayer/client.ts`. Use a native WebSocket with reconnect and backoff. Expose a `useRoom(code)` hook using `useSyncExternalStore`.
- `AppState` / `AppActions`: drop `connection`, `players`, and the SignalR actions. Keep `{code, playerId, name}`, persisted to localStorage.
- Home page: "Create game" (name → `POST /api/games` → navigate) and "Join" (code + name → navigate). Reuse the modal markup from `StartMultiplayerModal.tsx` if it's convenient.
- `src/app/game/page.tsx`: reads `code` with `useSearchParams` (static export needs a `<Suspense>` boundary around it). Three views:
  - **Lobby**: code and share link with copy button, player list, Start button for host.
  - **Playing**: the existing `Board` for each player (reuse the tabs from `MultiplayerGame.tsx`). Dice, Roll, and score clicks are enabled only on my turn. "Waiting for <name>" otherwise.
  - **Finished**: final scores with the existing `FinalScore`.
- Refactor `Game.tsx` into a presentational component that takes `state` and handlers as props. The single-player wrapper keeps its reducer. The 1s roll animation stays client-side, and the result comes from the server.
- Hide `BoardControls` (clear board) in multiplayer.

## Phases

Each phase should leave `pnpm build` and `pnpm lint` passing.

1. **Extract shared code.** Move the pure modules into `src/shared/`. Single-player behavior is unchanged. Verify: build passes, single-player plays a full game.
2. **Worker + DO skeleton.** `wrangler.jsonc` updated, `POST /api/games` creates a room and returns a code, WebSocket `join` returns `joined` and `state`. Verify: `wrangler dev` plus a small script that opens two sockets.
3. **Game transitions.** Implement `start`, `roll`, `toggleLock`, `score`, turn advance, and game end in the pure `transition` function. Add tests (below). Verify: all tests pass.
4. **Client lobby + reconnect.** Home create/join, `/game` lobby, `playerId` persisted, refresh reattaches, plus the late-joiner "game in progress" screen (no spectate button in v1). Verify: refresh mid-lobby keeps your seat; joining a started game shows the message.
5. **Client play.** Turn-gated controls, other players' boards, waiting state, finished screen. Verify: two browser windows play a full game.
6. **Cleanup.** Delete `src/connection.ts`, `Chat/Chat.tsx`, `GameHub.tsx`, the SignalR modal wiring, and `@microsoft/signalr`. Update the README with the dev flow (`pnpm dev` plus `wrangler dev`). Verify: `pnpm lint`, `pnpm build`.
7. **Deploy.** Check that `.github/workflows/main.yml` deploy job still runs `wrangler deploy` correctly with `main` set. Verify on a preview deploy before merging.

## Testing

- **Unit (the one check that matters)**: `node:test` against the pure `transition` function. Cover:
  - out-of-turn actions are rejected
  - a fourth roll is rejected
  - scoring without a roll is rejected
  - scoring a non-first cell is rejected
  - the server-computed value is what gets written, including `0 → "X"`
  - turns advance and the game finishes when every board is full
- **Manual**: two browsers (one normal, one private window) play a full game, including refresh and reconnect.

## Risks and known gaps

- **Dev WebSocket**: `pnpm dev` serves Next on `https://localhost:3000`. The worker on `wrangler dev` (`http`/`ws`) may hit mixed-content rules. Either run `wrangler dev --local-protocol https` or confirm the browser allows it. Verify early in phase 2.
- **Disconnect stalls the table** (D10, v2). In v1 a disconnected player blocks the table until they rejoin with their `playerId`.
- **No auth.** Anyone with the code can join before start. Fine for a casual game. Codes are not secrets.
- **Out of scope for v1**: spectators (v2), disconnect handling (v2), chat, timers, accounts, persistent history, rematch.

## v2: Late joiners and spectators

Not in v1. The v1 screen below is the base for it.

### Late-joiner screen

Shown at `/game?code=ABCD` when the game is `playing` or `finished` and this browser has no seat in it.

```
┌─────────────────────────────────────────┐
│ Balut                                   │
│                                         │
│  Game ABCD is already in progress       │
│                                         │
│  Players: Anna (on turn), Ben, Chris    │
│  Totals:  Anna 128 · Ben 97 · Chris 84  │
│                                         │
│  Your name: [______________]  (v2)      │
│  [ Watch as spectator ]       (v2)      │
│                                         │
│  [ Back to home ]                       │
└─────────────────────────────────────────┘
```

- **v1**: heading, player list with the current turn, totals, and "Back to home". The server answers `join` with `error {code: "game_started"}` and the client renders this screen.
- **v2**: adds the name field and "Watch as spectator". Name is display-only; blank shows "Spectator".
- Totals are summed client-side from the broadcast boards using `categoryPoints` and `extraPointScore`. No new server data.

### Spectating

- Server keeps `spectators: {id, name}[]` separate from `players`. Spectators are not in turn order and do not count toward the player cap or the start rule.
- New message `spectate {name}`. Allowed only when status is `playing` or `finished`. In the lobby, use `join`.
- Spectator sockets receive every `state` broadcast. Any `roll`, `toggleLock`, or `score` from a spectator gets `error {code: "not_a_player"}` and changes nothing.
- Reconnect works like players: localStorage stores `{code, playerId, role}`, and `join` with a spectator id reattaches as a spectator.
- Spectator view is the playing view with controls hidden and a "Watching · N spectators" line. Finished view is the same.
- No spectator cap. The DO sends each state to every socket, which is fine for dozens of viewers.

### Disconnects (v2 sketch, not designed in detail)

- On socket close, mark the player `connected: false`. Start a grace period with a DO alarm (`ctx.storage.setAlarm`).
- If the current player is still disconnected when the alarm fires, skip their turn. Their board stays, and they resume with their `playerId`.
- **Open design point:** a skipped player can't fill cells, so "every board is full" never becomes true and the game never finishes. The end rule has to change, for example "every connected player's board is full" or "host ends the game". Decide this before building it.

## Open questions

None. D3 (server dice) and D8 (2–8 players) are confirmed. Next step is Phase 1: extract shared code.
