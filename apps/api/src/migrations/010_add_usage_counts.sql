CREATE TABLE IF NOT EXISTS usage_counts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  day DATE NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind, day)
);
