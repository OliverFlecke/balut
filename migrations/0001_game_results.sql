-- One row per player per finished game. Single and multiplayer share this table.
-- user_id is NULL for anonymous multiplayer players; single player always has one.
-- All boards in a game:      SELECT user_id, board FROM game_results WHERE game_id = ?
-- Placement and player count are derived from the rows of a game, not stored.
CREATE TABLE game_results (
	id TEXT PRIMARY KEY,
	-- Random UUID per row, set by the app.
	-- Room code for multiplayer. Single player: a UUID per finished board, so a retried submit is ignored.
	game_id TEXT NOT NULL,
	user_id TEXT,
	game_type TEXT NOT NULL CHECK (game_type IN ('single', 'multiplayer')),
	finished_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	score INTEGER NOT NULL,
	-- This player's final board as JSON.
	board TEXT NOT NULL,
	CHECK (game_type = 'multiplayer' OR user_id IS NOT NULL)
);

-- Re-recording a signed-in player is a no-op. NULLs are distinct, so anonymous rows are not deduplicated here.
CREATE UNIQUE INDEX game_results_game_user ON game_results (game_id, user_id);
CREATE INDEX game_results_user_type ON game_results (user_id, game_type);
