-- Bihar Local Cricket Scoring — D1 schema
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,               -- Player ID, jaise BLCS-7K2P
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,       -- PBKDF2 salt:hash
  mobile TEXT DEFAULT '',            -- sirf jaankari ke liye, phone OTP nahi; public kabhi nahi dikhta
  city TEXT DEFAULT '',
  batting_hand TEXT DEFAULT 'Right',
  bowling_hand TEXT DEFAULT 'Right',
  bowling_style TEXT DEFAULT 'None',
  role TEXT DEFAULT 'Batsman',
  batting_position TEXT DEFAULT 'Middle Order',
  jersey_number INTEGER,             -- 1-999, khaali ho sakta hai
  photo TEXT,                        -- DP, chhoti base64 image (lagbhag 200KB tak)
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pending_registrations (
  email TEXT PRIMARY KEY,
  data TEXT NOT NULL,                -- JSON: naam, password_hash, profile fields
  otp_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS otps (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,             -- match_approval | team_approval
  ref_id TEXT NOT NULL,              -- match id ya tournament team id
  player_id TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER DEFAULT 0,
  used INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL,
  scorer_id TEXT,                    -- dusra tay scorer (Player ID), khaali ho sakta hai
  youtube_url TEXT,                  -- YouTube live link (match page video + overlay)
  tournament_id TEXT,
  stage TEXT DEFAULT 'normal',       -- normal | league | semi | final
  config TEXT NOT NULL,              -- JSON
  events TEXT NOT NULL DEFAULT '[]', -- JSON event list (undo = aakhri event hatao)
  status TEXT NOT NULL DEFAULT 'pending_approval', -- pending_approval|live|innings_break|complete|band (live band kiya gaya)
  approvals TEXT NOT NULL DEFAULT '{}', -- JSON playerId -> 1 approved
  winner TEXT,
  motm_player_id TEXT,
  result TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL,
  name TEXT NOT NULL,
  city TEXT DEFAULT '',
  overs INTEGER DEFAULT 10,
  status TEXT DEFAULT 'open',        -- open|live|complete
  mots_player_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tournament_teams (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL,
  captain_id TEXT NOT NULL,          -- team ka captain (khiladiyon mein se chuna hua)
  created_by TEXT,                   -- team jodne wala (purani table mein migration se judta hai)
  team_name TEXT NOT NULL,
  player_ids TEXT NOT NULL,          -- JSON array
  approvals TEXT NOT NULL DEFAULT '{}',
  status TEXT DEFAULT 'pending_approval',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS player_match_stats (
  match_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  runs INTEGER DEFAULT 0, balls INTEGER DEFAULT 0, fours INTEGER DEFAULT 0, sixes INTEGER DEFAULT 0,
  out INTEGER DEFAULT 0, wickets INTEGER DEFAULT 0, runs_conceded INTEGER DEFAULT 0, balls_bowled INTEGER DEFAULT 0,
  PRIMARY KEY (match_id, player_id)
);
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status, updated_at);
CREATE INDEX IF NOT EXISTS idx_stats_player ON player_match_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_otps_ref ON otps(ref_id, player_id);
CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,            -- team banane wala player
  captain_id TEXT,                   -- team ka captain (migration se judta hai, khiladiyon mein se)
  name TEXT NOT NULL,
  logo_id TEXT NOT NULL DEFAULT 'logo-01', -- website ke andar ka sticker design (gallery upload nahi)
  player_ids TEXT NOT NULL DEFAULT '[]',   -- JSON array of Player ID
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_teams_owner ON teams(owner_id, updated_at);
-- tournament_teams.logo_id purani table mein migration se judta hai (src/index.js ensureSchema)
-- teams.logo_photo: gallery se lagaya apna team logo (chhoti base64 image, player DP jaisa)
-- teams.city: team ka gaon/sheher (Saari Team page par dikhta hai, migration se judta hai)
CREATE TABLE IF NOT EXISTS tournament_fixtures (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL,
  team_a_id TEXT NOT NULL, team_b_id TEXT NOT NULL,
  stage TEXT DEFAULT 'league',       -- league | semi | final
  match_id TEXT,                     -- fixture se bana match
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fixtures_tournament ON tournament_fixtures(tournament_id, created_at);
-- users.is_admin INTEGER DEFAULT 0  (sabse pehla account = website owner)
-- users.mobile TEXT DEFAULT ''  (purani table mein migration se judta hai, src/index.js ensureSchema)
-- matches.scorer_id TEXT  (dusra scorer, purani table mein migration se judta hai)
-- matches.youtube_url TEXT  (YouTube live link, purani table mein migration se judta hai)
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY, count INTEGER DEFAULT 0, window_start INTEGER NOT NULL
);
-- users.pin_hash TEXT (4-ank PIN ka PBKDF2 hash, asal PIN kabhi nahi),
-- users.pin_failed INTEGER, users.pin_locked_until INTEGER (migration se judte hain)
CREATE TABLE IF NOT EXISTS approval_records (
  id TEXT PRIMARY KEY, ref_type TEXT NOT NULL, ref_id TEXT NOT NULL,
  player_id TEXT NOT NULL, method TEXT NOT NULL, -- email_otp | pin | self
  photo TEXT, approved_by TEXT, disputed INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL, UNIQUE(ref_type, ref_id, player_id)
);
CREATE TABLE IF NOT EXISTS match_exclusions (
  match_id TEXT NOT NULL, player_id TEXT NOT NULL, created_at INTEGER NOT NULL,
  PRIMARY KEY (match_id, player_id)
);
CREATE TABLE IF NOT EXISTS follows (
  follower_id TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
  created_at INTEGER NOT NULL, PRIMARY KEY (follower_id, target_type, target_id)
);
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY, creator_id TEXT NOT NULL, team_a TEXT NOT NULL, team_b TEXT NOT NULL,
  venue TEXT DEFAULT '', match_datetime TEXT DEFAULT '', overs INTEGER DEFAULT 10,
  note TEXT DEFAULT '', created_at INTEGER NOT NULL
);
-- 26 Dec 2026 ke 9 naye feature
CREATE TABLE IF NOT EXISTS match_photos (
  id TEXT PRIMARY KEY, match_id TEXT NOT NULL, uploader_id TEXT NOT NULL,
  photo TEXT NOT NULL, caption TEXT DEFAULT '', created_at INTEGER NOT NULL
);
-- tournaments.format: league | group | playoff
-- tournament_teams.group_name: A | B (group format)
-- tournament_fixtures.group_name: A | B, stage: league|group|semi|qualifier1|eliminator|qualifier2|final
-- player_match_stats.dismissals: Pair Cricket mein kitni baar out hua
