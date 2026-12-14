-- One row per signed-in player per finished game. Single and multiplayer share this table.
-- All boards in a game:      SELECT user_id, board FROM game_results WHERE game_id = ?
-- Placement and player count are derived from the rows of a game, not stored.
CREATE TABLE game_results (
	id INTEGER PRIMARY KEY,
	-- Room code for multiplayer, random UUID for single player.
	game_id TEXT NOT NULL,
	user_id TEXT NOT NULL,
	game_type TEXT NOT NULL CHECK (game_type IN ('single', 'multiplayer')),
	finished_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	score INTEGER NOT NULL,
	-- This player's final board as JSON.
	board TEXT NOT NULL
);

-- One row per player per game. Re-recording a finished room is a no-op with INSERT OR IGNORE.
CREATE UNIQUE INDEX game_results_game_user ON game_results (game_id, user_id);
CREATE INDEX game_results_user_type ON game_results (user_id, game_type);
