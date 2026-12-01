-- One row per finished playthrough sent to the ranking.
CREATE TABLE scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_sub TEXT NOT NULL,          -- Google account id (never sent back to the browser)
  name TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL,
  monster TEXT NOT NULL,             -- species id of Adriana's monster
  ending TEXT NOT NULL,              -- 'bad' | 'good' | 'secret'
  created_at TEXT NOT NULL           -- ISO date
);
CREATE INDEX idx_scores_rank ON scores (score DESC, id ASC);
CREATE INDEX idx_scores_player ON scores (google_sub, created_at);
