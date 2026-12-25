-- Run once in the D1 console of the database bound as COUNTS.
CREATE TABLE IF NOT EXISTS daily (day TEXT NOT NULL, word TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, word));

-- To read it:
-- SELECT day, word, n FROM daily ORDER BY day DESC, word;
