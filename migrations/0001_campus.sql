-- The player id is a digest of a random browser token. Never store raw guesses from the daily quiz.
CREATE TABLE IF NOT EXISTS campus_play (
  day TEXT NOT NULL, mode TEXT NOT NULL, player TEXT NOT NULL,
  round INTEGER NOT NULL, started INTEGER NOT NULL, answer TEXT,
  PRIMARY KEY (day, mode, player, round)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS campus_count (
  day TEXT NOT NULL, mode TEXT NOT NULL, round INTEGER NOT NULL,
  answer TEXT NOT NULL, votes INTEGER NOT NULL,
  PRIMARY KEY (day, mode, round, answer)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS campus_vote AFTER UPDATE OF answer ON campus_play
WHEN OLD.answer IS NULL AND NEW.answer <> ''
BEGIN
  INSERT INTO campus_count(day,mode,round,answer,votes)
    VALUES(NEW.day,NEW.mode,NEW.round,NEW.answer,1)
    ON CONFLICT(day,mode,round,answer) DO UPDATE SET votes=votes+1;
END;

CREATE TABLE IF NOT EXISTS campus_room (
  id TEXT PRIMARY KEY, expires INTEGER NOT NULL, prompt TEXT NOT NULL,
  turn INTEGER NOT NULL DEFAULT 0, holder TEXT, started INTEGER,
  previous TEXT, history TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS campus_expiry ON campus_room(expires);

CREATE TABLE IF NOT EXISTS campus_wechat (
  appid TEXT PRIMARY KEY, ticket TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS campus_friend (
  game TEXT NOT NULL, challenge TEXT NOT NULL, player TEXT NOT NULL,
  score INTEGER NOT NULL, expires INTEGER NOT NULL,
  PRIMARY KEY (game,challenge,player)
);
CREATE INDEX IF NOT EXISTS campus_friend_expiry ON campus_friend(expires);

-- Bound opportunistic expiry work per insert. No cron and no full table scans.
CREATE TRIGGER IF NOT EXISTS campus_prune_rooms AFTER INSERT ON campus_room
BEGIN
  DELETE FROM campus_room WHERE id IN (
    SELECT id FROM campus_room WHERE expires<=NEW.expires-172800000 LIMIT 16
  );
END;
CREATE TRIGGER IF NOT EXISTS campus_prune_friends AFTER INSERT ON campus_friend
BEGIN
  DELETE FROM campus_friend WHERE rowid IN (
    SELECT rowid FROM campus_friend WHERE expires<=NEW.expires-604800000 LIMIT 16
  );
END;
CREATE TRIGGER IF NOT EXISTS campus_prune_daily AFTER INSERT ON campus_play WHEN NEW.round=0
BEGIN
  DELETE FROM campus_play WHERE (day,mode,player,round) IN (
    SELECT day,mode,player,round FROM campus_play WHERE day<NEW.day LIMIT 32
  );
  DELETE FROM campus_count WHERE (day,mode,round,answer) IN (
    SELECT day,mode,round,answer FROM campus_count WHERE day<NEW.day LIMIT 32
  );
END;
