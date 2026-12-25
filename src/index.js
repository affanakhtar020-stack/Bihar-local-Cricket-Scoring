// Bihar Local Cricket Scoring — Cloudflare Worker (API + static assets)
// Founder & Owner: Affan Ansari, Gaya (Bihar). Sab free shuruaat.
// Secrets (wrangler secret put): BREVO_API_KEY, EMAIL_FROM (verified sender), SESSION_SECRET
import { replay, playerPoints } from './engine.js';
import { commentaryAudio } from './tts.js';

const enc = new TextEncoder();
const now = () => Date.now();
const uid = (p = '') => p + [...crypto.getRandomValues(new Uint8Array(9))].map(b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
const playerCode = () => 'BLCS-' + [...crypto.getRandomValues(new Uint8Array(4))].map(b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
async function sha256(s) { const h = await crypto.subtle.digest('SHA-256', enc.encode(s)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function hashPassword(pw) {
  const salt = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return salt + ':' + [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('') === hash;
}
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
const err = (msg, status = 400) => json({ error: msg }, status);
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');
// DP (photo) aur jersey number ke column — purana data tode bina migration
// Speed (26 Dec 2026): pehle ye jaanch ~25 database query ek ke baad ek
// chalati thi, isliye thande server par pehli API slow padti thi. Ab saari
// jaanch batch mein ek saath hoti hai aur ek hi baar ka vaada sab request
// baantti hain. Migration wahi hain, kuch hataya nahi gaya.
let schemaPromise = null;
function ensureSchema(env) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const P = sql => env.DB.prepare(sql);
      // Saari table/index ek batch mein (purana data tode bina migration)
      await env.DB.batch([
        P(`CREATE TABLE IF NOT EXISTS teams (
          id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL,
          logo_id TEXT NOT NULL DEFAULT 'logo-01', player_ids TEXT NOT NULL DEFAULT '[]',
          created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
        P('CREATE INDEX IF NOT EXISTS idx_teams_owner ON teams(owner_id, updated_at)'),
        P(`CREATE TABLE IF NOT EXISTS tournament_fixtures (
          id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL,
          team_a_id TEXT NOT NULL, team_b_id TEXT NOT NULL,
          stage TEXT DEFAULT 'league', match_id TEXT, created_at INTEGER NOT NULL)`),
        P('CREATE INDEX IF NOT EXISTS idx_fixtures_tournament ON tournament_fixtures(tournament_id, created_at)'),
        P(`CREATE TABLE IF NOT EXISTS follows (
          follower_id TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
          created_at INTEGER NOT NULL, PRIMARY KEY (follower_id, target_type, target_id))`),
        P('CREATE INDEX IF NOT EXISTS idx_follows_target ON follows(target_type,target_id)'),
        P(`CREATE TABLE IF NOT EXISTS announcements (
          id TEXT PRIMARY KEY, creator_id TEXT NOT NULL, team_a TEXT NOT NULL, team_b TEXT NOT NULL,
          venue TEXT DEFAULT '', match_datetime TEXT DEFAULT '', overs INTEGER DEFAULT 10,
          note TEXT DEFAULT '', created_at INTEGER NOT NULL)`),
        P(`CREATE TABLE IF NOT EXISTS rate_limits (
          key TEXT PRIMARY KEY, count INTEGER DEFAULT 0, window_start INTEGER NOT NULL)`),
        P(`CREATE TABLE IF NOT EXISTS approval_records (
          id TEXT PRIMARY KEY, ref_type TEXT NOT NULL, ref_id TEXT NOT NULL,
          player_id TEXT NOT NULL, method TEXT NOT NULL, photo TEXT,
          approved_by TEXT, disputed INTEGER DEFAULT 0, created_at INTEGER NOT NULL,
          UNIQUE(ref_type, ref_id, player_id))`),
        P('CREATE INDEX IF NOT EXISTS idx_approval_ref ON approval_records(ref_type, ref_id)'),
        P(`CREATE TABLE IF NOT EXISTS match_photos (
          id TEXT PRIMARY KEY, match_id TEXT NOT NULL, uploader_id TEXT NOT NULL,
          photo TEXT NOT NULL, caption TEXT DEFAULT '', created_at INTEGER NOT NULL)`),
        P('CREATE INDEX IF NOT EXISTS idx_match_photos ON match_photos(match_id, created_at)'),
        P(`CREATE TABLE IF NOT EXISTS match_exclusions (
          match_id TEXT NOT NULL, player_id TEXT NOT NULL, created_at INTEGER NOT NULL,
          PRIMARY KEY (match_id, player_id))`),
      ]);
      // Column jaanch ek batch mein
      const [users, teams, tt, matches, tourneys, fixtures, stats] = await env.DB.batch([
        P('PRAGMA table_info(users)'), P('PRAGMA table_info(teams)'),
        P('PRAGMA table_info(tournament_teams)'), P('PRAGMA table_info(matches)'),
        P('PRAGMA table_info(tournaments)'), P('PRAGMA table_info(tournament_fixtures)'),
        P('PRAGMA table_info(player_match_stats)'),
      ]);
      const has = (r, col) => r.results.map(c => c.name).includes(col);
      const alters = [];
      const add = (r, table, col, type) => { if (!has(r, col)) alters.push(P(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`)); };
      // DP photo, jersey number, mobile (sirf jaankari, number public kabhi nahi),
      // admin (sabse pehla account owner), PIN approval (sirf hash save hota hai)
      add(users, 'users', 'jersey_number', 'INTEGER');
      add(users, 'users', 'photo', 'TEXT');
      add(users, 'users', 'mobile', "TEXT DEFAULT ''");
      add(users, 'users', 'is_admin', 'INTEGER DEFAULT 0');
      add(users, 'users', 'pin_hash', 'TEXT');
      add(users, 'users', 'pin_failed', 'INTEGER DEFAULT 0');
      add(users, 'users', 'pin_locked_until', 'INTEGER DEFAULT 0');
      // Meri Team: gallery logo, sheher, captain
      add(teams, 'teams', 'logo_photo', 'TEXT');
      add(teams, 'teams', 'city', "TEXT DEFAULT ''");
      add(teams, 'teams', 'captain_id', 'TEXT');
      // Tournament team: sticker logo, captain asal captain hai, jodne wala created_by
      add(tt, 'tournament_teams', 'logo_id', 'TEXT');
      add(tt, 'tournament_teams', 'created_by', 'TEXT');
      // Dusra scorer aur YouTube live link
      add(matches, 'matches', 'scorer_id', 'TEXT');
      add(matches, 'matches', 'youtube_url', 'TEXT');
      // 26 Dec 2026 ke 9 naye feature: tournament format (league/group/playoff),
      // team ka group, fixture ka group, Pair Cricket ke dismissals ginati
      add(tourneys, 'tournaments', 'format', "TEXT DEFAULT 'league'");
      add(tt, 'tournament_teams', 'group_name', 'TEXT');
      add(fixtures, 'tournament_fixtures', 'group_name', 'TEXT');
      add(stats, 'player_match_stats', 'dismissals', 'INTEGER DEFAULT 0');
      if (alters.length) await env.DB.batch(alters);
      // Admin na ho to sabse pehle account ko owner banao
      const adminCount = await P('SELECT COUNT(*) c FROM users WHERE is_admin=1').first();
      if (!adminCount.c) {
        const first = await P('SELECT id FROM users ORDER BY created_at ASC LIMIT 1').first();
        if (first) await P('UPDATE users SET is_admin=1 WHERE id=?').bind(first.id).run();
      }
    })().catch(e => { schemaPromise = null; throw e; });
  }
  return schemaPromise;
}
function cleanJersey(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 999) throw new Error('Jersey number 1 se 999 ke beech hona chahiye');
  return n;
}
// Mobile number saaf karo: khaali chalega, likho to 10 ank ka sahi number ho.
// +91 / 91 / space / dash apne aap hat jayega. Ye sirf jaankari hai, OTP is par nahi jata.
function cleanMobile(v) {
  if (v === null || v === undefined || String(v).trim() === '') return '';
  let d = String(v).replace(/[\s\-()]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.startsWith('91') && d.length === 12) d = d.slice(2);
  else if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  if (!/^[6-9]\d{9}$/.test(d)) throw new Error('Mobile number 10 ank ka sahi likho (jaise: 9876543210), ya khaali chhod do');
  return d;
}
function cleanPhoto(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v))
    throw new Error('DP sirf photo (JPG/PNG/WebP) honi chahiye');
  if (v.length > 280000) throw new Error('DP bahut badi hai, chhoti photo chuno (lagbhag 200KB tak)');
  return v;
}
// PIN — sirf 4 ank. Asal PIN kabhi save/log nahi hota, sirf PBKDF2 hash rakha jata hai.
function cleanPin(v, required = true) {
  if (v === null || v === undefined || String(v).trim() === '') {
    if (required) throw new Error('PIN sirf 4 ank ka rakho (jaise: 4 number)');
    return null;
  }
  const pin = String(v).trim();
  if (!/^\d{4}$/.test(pin)) throw new Error('PIN sirf 4 ank ka rakho (jaise: 4 number)');
  return pin;
}
const PIN_MAX_WRONG = 5;          // itni baar galat PIN = PIN wala raasta kuch der band
const PIN_LOCK_MS = 15 * 60e3;    // 15 minute band
// PIN check karo — galat ho to ginati badhao, hadd par kuch der band karo.
// Sahi ho to ginati saaf. PIN ki value kahin likhi nahi jati.
async function verifyPlayerPin(env, player, pin) {
  if (!player.pin_hash)
    throw new Error('Is khiladi ka PIN set nahi hai. Pehle apne account se PIN set karo, tab tak Email OTP se approve karo.');
  if ((player.pin_locked_until || 0) > now()) {
    const mins = Math.max(1, Math.ceil((player.pin_locked_until - now()) / 60e3));
    throw new Error(`Bahut baar galat PIN dala gaya, PIN wala raasta ${mins} minute ke liye band hai. Email OTP se approve karo ya thodi der baad try karo.`);
  }
  if (!(await checkPassword(pin, player.pin_hash))) {
    const failed = (player.pin_failed || 0) + 1;
    if (failed >= PIN_MAX_WRONG) {
      await env.DB.prepare('UPDATE users SET pin_failed=0, pin_locked_until=? WHERE id=?')
        .bind(now() + PIN_LOCK_MS, player.id).run();
      throw new Error('Bahut baar galat PIN dala gaya, PIN wala raasta 15 minute ke liye band ho gaya. Email OTP se approve karo.');
    }
    await env.DB.prepare('UPDATE users SET pin_failed=? WHERE id=?').bind(failed, player.id).run();
    throw new Error(`Galat PIN hai. ${PIN_MAX_WRONG - failed} koshish aur bachi hai, phir PIN wala raasta kuch der band ho jayega.`);
  }
  await env.DB.prepare('UPDATE users SET pin_failed=0, pin_locked_until=0 WHERE id=?').bind(player.id).run();
}
// Approval ka record rakho — tareeka (email_otp/pin/self), ground photo, kis ke phone se hua
async function recordApproval(env, refType, refId, playerId, method, approvedBy, photo = null) {
  await env.DB.prepare(`INSERT INTO approval_records (id,ref_type,ref_id,player_id,method,photo,approved_by,disputed,created_at)
    VALUES (?,?,?,?,?,?,?,0,?)
    ON CONFLICT(ref_type,ref_id,player_id) DO UPDATE SET method=excluded.method,
      photo=COALESCE(excluded.photo, approval_records.photo),
      approved_by=excluded.approved_by, created_at=excluded.created_at`)
    .bind(uid('ap_'), refType, refId, playerId, method, photo, approvedBy || null, now()).run();
}
async function approvalInfoFor(env, refType, refId) {
  const rows = await env.DB.prepare(
    'SELECT player_id,method,approved_by,disputed,created_at,(photo IS NOT NULL) AS has_photo FROM approval_records WHERE ref_type=? AND ref_id=?')
    .bind(refType, refId).all();
  const out = {};
  for (const r of rows.results) out[r.player_id] = { method: r.method, approvedBy: r.approved_by,
    hasPhoto: !!r.has_photo, disputed: !!r.disputed, at: r.created_at };
  return out;
}
async function pinSetFor(env, ids) {
  const out = {};
  const clean = [...new Set((ids || []).filter(Boolean))];
  if (!clean.length) return out;
  const ph = clean.map(() => '?').join(',');
  const rows = await env.DB.prepare(`SELECT id,(pin_hash IS NOT NULL) AS has_pin FROM users WHERE id IN (${ph})`)
    .bind(...clean).all();
  for (const r of rows.results) out[r.id] = !!r.has_pin;
  return out;
}

// Team logo ke do raaste: website ke bane hue sticker design (ek sticker kitni bhi team use kar sakti hai, koi rok nahi)
// ya gallery se apna logo photo (player DP jaisa surakshit tareeka). Match/tournament mein photo wali team
// 'photo:<teamId>' se judti hai taaki photo har jagah ek hi jagah se aaye.
const LOGO_COUNT = 32;
function cleanLogo(v) {
  if (v === null || v === undefined || v === '') return null;
  if (/^photo:[\w-]+$/.test(String(v))) return v;
  const m = String(v).match(/^logo-(\d{2})$/);
  if (!m || +m[1] < 1 || +m[1] > LOGO_COUNT) throw new Error('Team logo sticker design mein se chuno ya gallery se apna logo lagao');
  return v;
}
function cleanText(v, max = 80) { return String(v || '').trim().replace(/\s+/g, ' ').slice(0, max); }
// YouTube live/video link — sirf asal YouTube ka link chalega, video ID nikaal kar
// pakka wala link save hota hai taaki galat/ajnabi site ka video na lage.
function youtubeVideoId(v) {
  const raw = String(v || '').trim();
  if (!raw) return null;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/').filter(Boolean)[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['live', 'embed', 'shorts', 'v'].includes(parts[0])) id = parts[1];
  }
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}
function cleanYoutubeUrl(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const id = youtubeVideoId(v);
  if (!id) throw new Error('Sahi YouTube live link dalo (youtube.com ya youtu.be wala)');
  return 'https://www.youtube.com/watch?v=' + id;
}
function cleanToss(t) {
  if (!t || typeof t !== 'object') return null;
  const mode = ['website', 'outside', 'skip'].includes(t.mode) ? t.mode : null;
  if (!mode) return null;
  if (mode === 'skip') {
    if (!['A', 'B'].includes(t.battingFirst)) throw new Error('Toss skip karna hai to pehle batting karne wali team chuno');
    return { mode, battingFirst: t.battingFirst };
  }
  if (!['A', 'B'].includes(t.winner)) throw new Error(mode === 'website'
    ? 'Pehle website mein toss karo, phir match banao'
    : 'Bahar hue toss mein jeetne wali team chuno');
  if (!['bat', 'bowl'].includes(t.decision)) throw new Error('Toss jeetne wali team ka decision chuno — batting ya bowling');
  const out = { mode, winner: t.winner, decision: t.decision };
  if (mode === 'website') {
    if (['A', 'B'].includes(t.callingTeam)) out.callingTeam = t.callingTeam;
    if (['heads', 'tails'].includes(t.call)) out.call = t.call;
    if (['heads', 'tails'].includes(t.coinResult)) out.coinResult = t.coinResult;
  }
  return out;
}
function battingFirstFromToss(cfg) {
  const t = cfg?.toss;
  if (!t) return null;
  if (t.mode === 'skip') return t.battingFirst;
  if (t.winner && t.decision) return t.decision === 'bat' ? t.winner : (t.winner === 'A' ? 'B' : 'A');
  return null;
}
// Captain hamesha usi team ke khiladiyon mein se hoga. Chuna na ho to pehla
// khiladi captain ban jayega, taaki har team/match mein captain pakka rahe.
function cleanCaptain(v, playerIds, teamLabel) {
  const id = cleanText(v, 30);
  if (!id) return playerIds[0] || null;
  if (!playerIds.includes(id))
    throw new Error(`${teamLabel} ka captain usi team ke khiladiyon mein se chuno`);
  return id;
}
function cleanMatchConfig(c) {
  if (!c || typeof c !== 'object') throw new Error('Match ki jaankari chahiye');
  const teamA = cleanText(c.teamA, 40), teamB = cleanText(c.teamB, 40);
  if (teamA.length < 2 || teamB.length < 2) throw new Error('Dono team ke naam likho');
  const players = v => Array.isArray(v) ? [...new Set(v.map(x => cleanText(x, 30)).filter(Boolean))] : [];
  const teamAPlayers = players(c.teamAPlayers), teamBPlayers = players(c.teamBPlayers);
  if (!teamAPlayers.length || !teamBPlayers.length) throw new Error('Dono team aur khiladi chahiye');
  const overs = Math.round(Number(c.overs));
  const playersPerTeam = Math.round(Number(c.playersPerTeam));
  // Match type: sirf wahi jo sach mein chalta hai.
  const matchType = ['limited', 'box', 'hundred', 'pair', 'test'].includes(c.matchType) ? c.matchType : 'limited';
  if (matchType === 'pair') {
    if (!Number.isInteger(overs) || overs < 1 || overs > 10) throw new Error('Pair Cricket mein har jodi ke overs 1 se 10 ke beech rakho');
    if (!Number.isInteger(playersPerTeam) || playersPerTeam < 4 || playersPerTeam > 14 || playersPerTeam % 2 !== 0)
      throw new Error('Pair Cricket mein ek team mein khiladi jod sankhya (4, 6, 8, 10, 12 ya 14) rakho — har jodi mein 2 khiladi hote hain');
  } else if (matchType === 'test') {
    if (!Number.isInteger(overs) || overs < 5 || overs > 200) throw new Error('Test Match mein ek innings ki overs hadd 5 se 200 ke beech rakho');
    if (!Number.isInteger(playersPerTeam) || playersPerTeam < 2 || playersPerTeam > 15) throw new Error('Ek team mein khiladi 2 se 15 ke beech rakho');
  } else {
    if (!Number.isInteger(overs) || overs < 1 || overs > 50) throw new Error('Overs 1 se 50 ke beech rakho');
    if (!Number.isInteger(playersPerTeam) || playersPerTeam < 2 || playersPerTeam > 15) throw new Error('Ek team mein khiladi 2 se 15 ke beech rakho');
  }
  const matchDateTime = cleanText(c.matchDateTime, 30);
  if (matchDateTime && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(matchDateTime))
    throw new Error('Match ki tareekh aur samay sahi chuno');
  if (teamAPlayers.length > playersPerTeam || teamBPlayers.length > playersPerTeam)
    throw new Error('Squad mein khiladi setting se zyada hain — squad kam karo ya ek team mein khiladi badhao');
  const rules = c.rules || {};
  const cleanRole = (v, ids, label) => {
    const id = cleanText(v, 30);
    if (!id) return null;
    if (!ids.includes(id)) throw new Error(label + ' usi team ke squad mein se chuno');
    return id;
  };
  const teamA12thMan = cleanText(c.teamA12thMan, 30) || null;
  const teamB12thMan = cleanText(c.teamB12thMan, 30) || null;
  if (teamA12thMan && (teamAPlayers.includes(teamA12thMan) || teamBPlayers.includes(teamA12thMan)))
    throw new Error('Team A ka 12th Man squad se bahar ka khiladi hona chahiye');
  if (teamB12thMan && (teamAPlayers.includes(teamB12thMan) || teamBPlayers.includes(teamB12thMan)))
    throw new Error('Team B ka 12th Man squad se bahar ka khiladi hona chahiye');
  if (teamA12thMan && teamA12thMan === teamB12thMan)
    throw new Error('Ek khiladi dono team ka 12th Man nahi ho sakta');
  const officials = c.officials || {};
  const oversPerBowler = Math.max(0, Math.min(200, Math.round(Number(c.oversPerBowler)) || 0));
  const powerplayOvers = Math.max(0, Math.min(50, Math.round(Number(c.powerplayOvers)) || 0));
  if (matchType !== 'hundred' && matchType !== 'pair' && oversPerBowler > overs)
    throw new Error('Overs Per Bowler kul overs se zyada nahi ho sakta');
  if (matchType === 'pair' && oversPerBowler > overs * (playersPerTeam / 2))
    throw new Error('Overs Per Bowler kul overs se zyada nahi ho sakta');
  if (powerplayOvers > overs && matchType !== 'pair') throw new Error('Powerplay kul overs se zyada nahi ho sakta');
  // Pair mein squad poora hona chahiye (har jodi ke khiladi pakke), Test follow-on hadd
  if (matchType === 'pair' && (teamAPlayers.length !== playersPerTeam || teamBPlayers.length !== playersPerTeam))
    throw new Error(`Pair Cricket mein dono team mein poore ${playersPerTeam} khiladi chahiye — har jodi ke 2 khiladi pakke hone chahiye`);
  const followOnLead = Math.max(1, Math.min(500, Math.round(Number(c.followOnLead)) || 200));
  return {
    teamA, teamB, overs, playersPerTeam, matchType, followOnLead,
    maxBallsPerInnings: matchType === 'hundred' ? 100 : null,
    oversPerBowler, powerplayOvers,
    ball: ['Tennis', 'Leather', 'Other'].includes(c.ball) ? c.ball : 'Tennis',
    pitchType: ['Rough', 'Cement', 'Turf', 'Astroturf', 'Matting'].includes(c.pitchType) ? c.pitchType : 'Cement',
    wagonWheel: c.wagonWheel !== false,
    city: cleanText(c.city, 40),
    officials: { umpires: cleanText(officials.umpires, 80), scorers: cleanText(officials.scorers, 80),
      liveStreamer: cleanText(officials.liveStreamer, 80), others: cleanText(officials.others, 80) },
    scheduled: !!c.scheduled,
    teamAPlayers, teamBPlayers,
    teamACaptain: cleanCaptain(c.teamACaptain, teamAPlayers, 'Team A'),
    teamBCaptain: cleanCaptain(c.teamBCaptain, teamBPlayers, 'Team B'),
    teamAWicketKeeper: cleanRole(c.teamAWicketKeeper, teamAPlayers, 'Team A ka Wicket Keeper'),
    teamBWicketKeeper: cleanRole(c.teamBWicketKeeper, teamBPlayers, 'Team B ka Wicket Keeper'),
    teamA12thMan, teamB12thMan,
    teamALogo: cleanLogo(c.teamALogo), teamBLogo: cleanLogo(c.teamBLogo),
    venue: cleanText(c.venue, 80), matchDateTime,
    toss: cleanToss(c.toss),
    rules: { bye: !!rules.bye, noBallRun: !!rules.noBallRun, freeHit: !!rules.freeHit, wideRun: !!rules.wideRun },
  };
}
function validateInningsPlayers(cfg, battingTeam, openers, firstBowler) {
  const batIds = battingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
  const bowlIds = battingTeam === 'A' ? cfg.teamBPlayers : cfg.teamAPlayers;
  if (!Array.isArray(openers) || openers.length !== 2 || openers[0] === openers[1]
      || !openers.every(id => batIds.includes(id)))
    throw new Error('Batting team ke do alag opener chuno');
  if (!bowlIds.includes(firstBowler)) throw new Error('Bowling team ka pehla bowler chuno');
}
async function cleanTeamPlayers(env, ownerId, ids) {
  if (!Array.isArray(ids)) throw new Error('Team ke khiladi chuno');
  const clean = [...new Set([ownerId, ...ids.map(String)])];
  if (clean.length < 1 || clean.length > 15) throw new Error('Team mein 1 se 15 khiladi ho sakte hain');
  for (const pid of clean) {
    if (!(await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(pid).first()))
      throw new Error(`Player ID ${pid} nahi mili. Bina Player ID koi team mein add nahi hoga.`);
  }
  return clean;
}
async function careerSummaries(env, ids) {
  const out = {};
  for (const pid of ids) out[pid] = { matches: 0, runs: 0, wickets: 0, motm: 0, lastPlayedAt: null };
  if (!ids.length) return out;
  const ph = ids.map(() => '?').join(',');
  const stats = await env.DB.prepare(`SELECT player_id, COUNT(*) matches, COALESCE(SUM(runs),0) runs, COALESCE(SUM(wickets),0) wickets
    FROM player_match_stats WHERE player_id IN (${ph}) GROUP BY player_id`).bind(...ids).all();
  for (const r of stats.results) if (out[r.player_id]) Object.assign(out[r.player_id], { matches: r.matches, runs: r.runs, wickets: r.wickets });
  const motm = await env.DB.prepare(`SELECT motm_player_id pid, COUNT(*) c FROM matches WHERE motm_player_id IN (${ph}) GROUP BY motm_player_id`).bind(...ids).all();
  for (const r of motm.results) if (out[r.pid]) out[r.pid].motm = r.c;
  const last = await env.DB.prepare(`SELECT s.player_id pid, MAX(m.created_at) last_at
    FROM player_match_stats s JOIN matches m ON m.id=s.match_id
    WHERE s.player_id IN (${ph}) GROUP BY s.player_id`).bind(...ids).all();
  for (const r of last.results) if (out[r.pid]) out[r.pid].lastPlayedAt = r.last_at;
  return out;
}
async function teamView(env, row) {
  const ids = JSON.parse(row.player_ids || '[]');
  const players = [];
  const careers = await careerSummaries(env, ids);
  for (const pid of ids) {
    const u = await env.DB.prepare('SELECT id,name,city,batting_hand,bowling_hand,bowling_style,role,batting_position,jersey_number,(photo IS NOT NULL) AS has_photo FROM users WHERE id=?').bind(pid).first();
    if (u) players.push({ ...publicUser(u), career: careers[pid], lastPlayedAt: careers[pid]?.lastPlayedAt || null });
  }
  const ownerRow = await env.DB.prepare('SELECT id,name,city,batting_hand,bowling_hand,bowling_style,role,batting_position,jersey_number,(photo IS NOT NULL) AS has_photo FROM users WHERE id=?').bind(row.owner_id).first();
  // Captain: save kiya hua captain team mein ho to wahi, warna team banane wala
  const captainId = ids.includes(row.captain_id) ? row.captain_id
    : (ids.includes(row.owner_id) ? row.owner_id : (players[0]?.id || null));
  return { id: row.id, ownerId: row.owner_id, captainId,
    captain: players.find(pl => pl.id === captainId) || null,
    name: row.name, logoId: row.logo_id || 'logo-01',
    hasLogoPhoto: !!row.logo_photo,
    // Team ka gaon/sheher: team mein likha ho to wahi, warna team banane wale ka gaon/sheher
    city: (row.city || '').trim() || (ownerRow?.city || ''),
    owner: ownerRow ? publicUser(ownerRow) : null,
    playerIds: players.map(p => p.id), players, createdAt: row.created_at, updatedAt: row.updated_at };
}

// Saari Team (public) — jeet-haar record asal complete matches se.
// Team match se logo photo (photo:<teamId>) ya team ke naam se pehchani jati hai.
async function teamRecords(env) {
  const rows = await env.DB.prepare("SELECT config,winner FROM matches WHERE status='complete'").all();
  const matches = rows.results.map(r => { try { return { cfg: JSON.parse(r.config), winner: r.winner }; } catch { return null; } }).filter(Boolean);
  return (team) => {
    const rec = { played: 0, won: 0, lost: 0, tied: 0 };
    const name = String(team.name || '').trim().toLowerCase();
    const photoRef = 'photo:' + team.id;
    for (const { cfg, winner } of matches) {
      const isA = cfg.teamALogo === photoRef || String(cfg.teamA || '').trim().toLowerCase() === name;
      const isB = cfg.teamBLogo === photoRef || String(cfg.teamB || '').trim().toLowerCase() === name;
      if (isA === isB) continue; // dono taraf ek hi team naam ho to ginati saaf nahi, chhod do
      rec.played++;
      if (winner === 'tie') rec.tied++;
      else if ((winner === 'A' && isA) || (winner === 'B' && isB)) rec.won++;
      else if (winner === 'A' || winner === 'B') rec.lost++;
    }
    return rec;
  };
}
// Team ka Best Player — asal career record se, Orange/Purple Cap ke saath
function bestPlayerOf(players) {
  const played = (players || []).filter(pl => (pl.career?.matches || 0) > 0);
  if (!played.length) return null;
  const score = pl => pl.career.runs + pl.career.wickets * 20 + pl.career.motm * 30;
  const best = [...played].sort((a, b) => score(b) - score(a) || b.career.runs - a.career.runs || b.career.wickets - a.career.wickets)[0];
  const topBat = [...played].sort((a, b) => b.career.runs - a.career.runs)[0];
  const topBowl = [...played].sort((a, b) => b.career.wickets - a.career.wickets)[0];
  const caps = [];
  if (topBat.career.runs > 0 && best.id === topBat.id) caps.push('orange');
  if (topBowl.career.wickets > 0 && best.id === topBowl.id) caps.push('purple');
  return { id: best.id, name: best.name, jerseyNumber: best.jerseyNumber ?? null,
    hasPhoto: !!best.hasPhoto, caps, career: best.career };
}

// ---------- BLC Award — website ka Number 1 performance wala khiladi ----------
// Points = Run + (Wicket x 20) + (Man of the Match x 30) — Top Ranking wala hi hisaab.
// Badge automatic hai: har baar asal record se hisaab hota hai, jaise hi koi aur
// aage nikle, award apne aap uske paas chala jata hai. Points zero hon to koi award nahi.
async function rankedPlayers(env) {
  const rows = await env.DB.prepare(`SELECT u.id,u.name,u.city,u.batting_hand,u.bowling_hand,u.bowling_style,u.role,u.batting_position,
      u.jersey_number,(u.photo IS NOT NULL) AS has_photo,
      COUNT(s.match_id) AS c_matches, COALESCE(SUM(s.runs),0) AS c_runs, COALESCE(SUM(s.wickets),0) AS c_wickets,
      COALESCE(SUM(s.fours),0) AS c_fours, COALESCE(SUM(s.sixes),0) AS c_sixes,
      (SELECT COUNT(*) FROM matches m WHERE m.motm_player_id=u.id) AS c_motm
    FROM users u LEFT JOIN player_match_stats s ON s.player_id=u.id
    GROUP BY u.id`).all();
  const all = rows.results.map(u => ({ ...publicUser(u),
    career: { matches: u.c_matches, runs: u.c_runs, wickets: u.c_wickets, fours: u.c_fours, sixes: u.c_sixes, motm: u.c_motm },
    points: u.c_runs + u.c_wickets * 20 + u.c_motm * 30 }));
  // Barabari par: zyada run, phir zyada wicket, phir zyada Man of the Match,
  // phir zyada match khele hue, phir naam A-Z — Top Ranking wala hi niyam.
  const ranked = [...all].sort((a, b) => b.points - a.points
    || b.career.runs - a.career.runs || b.career.wickets - a.career.wickets
    || b.career.motm - a.career.motm || b.career.matches - a.career.matches
    || String(a.name).localeCompare(String(b.name)))
    .map((pl, i) => ({ ...pl, rank: i + 1 }));
  return { all, ranked };
}
async function blcAwardHolder(env) {
  const { ranked } = await rankedPlayers(env);
  const top = ranked[0] || null;
  return top && top.points > 0 ? top : null;
}
// Mahine ke award — is mahine (IST) ke asal match record se, nakli naam kabhi nahi.
async function monthlyAwards(env) {
  const IST = 5.5 * 3600e3;
  const istNow = new Date(now() + IST);
  const y = istNow.getUTCFullYear(), mo = istNow.getUTCMonth();
  const start = Date.UTC(y, mo, 1) - IST;
  const end = Date.UTC(y, mo + 1, 1) - IST;
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const rows = await env.DB.prepare(`SELECT u.id,u.name,u.city,u.batting_hand,u.bowling_hand,u.bowling_style,u.role,u.batting_position,
      u.jersey_number,(u.photo IS NOT NULL) AS has_photo,
      COUNT(s.match_id) AS c_matches, COALESCE(SUM(s.runs),0) AS c_runs, COALESCE(SUM(s.wickets),0) AS c_wickets,
      COALESCE(SUM(s.fours),0) AS c_fours, COALESCE(SUM(s.sixes),0) AS c_sixes,
      (SELECT COUNT(*) FROM matches m WHERE m.motm_player_id=u.id AND m.created_at>=? AND m.created_at<?) AS c_motm
    FROM users u JOIN player_match_stats s ON s.player_id=u.id
    JOIN matches mm ON mm.id=s.match_id AND mm.created_at>=? AND mm.created_at<?
    GROUP BY u.id`).bind(start, end, start, end).all();
  const list = rows.results.map(u => ({ ...publicUser(u),
    career: { matches: u.c_matches, runs: u.c_runs, wickets: u.c_wickets, fours: u.c_fours, sixes: u.c_sixes, motm: u.c_motm },
    points: u.c_runs + u.c_wickets * 20 + u.c_motm * 30 }));
  const pick = (key, tie) => {
    const cand = list.filter(pl => pl.career[key] > 0)
      .sort((a, b) => b.career[key] - a.career[key] || tie(b) - tie(a)
        || b.career.matches - a.career.matches || String(a.name).localeCompare(String(b.name)));
    return cand[0] || null;
  };
  const power = list.filter(pl => pl.career.fours + pl.career.sixes > 0)
    .sort((a, b) => (b.career.fours + b.career.sixes) - (a.career.fours + a.career.sixes)
      || b.career.sixes - a.career.sixes || String(a.name).localeCompare(String(b.name)))[0] || null;
  const allRounder = list.filter(pl => pl.points > 0)
    .sort((a, b) => b.points - a.points || b.career.runs - a.career.runs
      || b.career.wickets - a.career.wickets || String(a.name).localeCompare(String(b.name)))[0] || null;
  return { monthLabel: `${monthNames[mo]} ${y}`,
    batsman: pick('runs', pl => pl.career.sixes),
    bowler: pick('wickets', pl => pl.career.runs),
    allRounder, powerHitter: power };
}

async function sendEmail(env, to, subject, text) {
  if (!env.BREVO_API_KEY || !env.EMAIL_FROM) {
    throw new Error('Email service abhi set nahi hai. Website owner ko BREVO_API_KEY aur EMAIL_FROM secret lagana hoga, tabhi OTP jayega.');
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Bihar Local Cricket Scoring', email: env.EMAIL_FROM },
      to: [{ email: to }], subject, textContent: text,
    }),
  });
  if (!res.ok) throw new Error('OTP email nahi gaya. Thodi der baad phir try karo.');
}
const otpCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
// Spam rok — ek samay-khidki mein hadd se zyada koshish roko
async function rateLimit(env, key, max, windowMs) {
  const row = await env.DB.prepare('SELECT count,window_start FROM rate_limits WHERE key=?').bind(key).first();
  if (!row || now() - row.window_start > windowMs) {
    await env.DB.prepare('INSERT OR REPLACE INTO rate_limits (key,count,window_start) VALUES (?,1,?)').bind(key, now()).run();
    return true;
  }
  if (row.count >= max) return false;
  await env.DB.prepare('UPDATE rate_limits SET count=count+1 WHERE key=?').bind(key).run();
  return true;
}
const clientIp = req => req.headers.get('cf-connecting-ip') || 'unknown';

async function currentUser(env, req) {
  const cookie = req.headers.get('cookie') || '';
  const m = cookie.match(/blcs_session=([^;]+)/);
  if (!m) return null;
  const row = await env.DB.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash=?').bind(await sha256(m[1])).first();
  if (!row || row.expires_at < now()) return null;
  return env.DB.prepare('SELECT id,name,email,mobile,city,batting_hand,bowling_hand,bowling_style,role,batting_position,jersey_number,is_admin,(photo IS NOT NULL) AS has_photo,(pin_hash IS NOT NULL) AS has_pin FROM users WHERE id=?').bind(row.user_id).first();
}
async function makeSession(env, userId) {
  const token = uid() + uid();
  await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(token), userId, now() + 30 * 864e5).run();
  return `blcs_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`;
}
const publicUser = u => u && ({ id: u.id, name: u.name, city: u.city, battingHand: u.batting_hand, bowlingHand: u.bowling_hand, bowlingStyle: u.bowling_style, role: u.role, battingPosition: u.batting_position,
  jerseyNumber: u.jersey_number ?? null, hasPhoto: !!(u.has_photo ?? u.photo),
  style: `${u.batting_hand}-hand ${u.role}${u.bowling_style !== 'None' ? ` • ${u.bowling_hand}-arm ${u.bowling_style}` : ''}` });

async function hatTricks(env, playerId) {
  // Hat-trick: ek hi bowler ki lagatar 3 ball par 3 wicket (asal events se)
  const rows = await env.DB.prepare(`SELECT m.config,m.events FROM player_match_stats s
    JOIN matches m ON m.id=s.match_id WHERE s.player_id=? AND m.status='complete' LIMIT 100`).bind(playerId).all();
  let count = 0;
  for (const r of rows.results) {
    let state; try { state = replay(JSON.parse(r.config), JSON.parse(r.events)); } catch { continue; }
    let streak = 0;
    for (const c of state.commentary || []) {
      if (c.phase === 'super') continue;
      if (c.bowlerId !== playerId) continue;
      if (c.type === 'wicket' && c.kind !== 'runout') { streak++; if (streak >= 3) { count++; streak = 0; } }
      else if (['run', 'bye', 'legbye'].includes(c.type) || (c.type === 'wicket')) streak = 0;
      // wide/no-ball par streak nahi tootta
    }
  }
  return count;
}
async function career(env, playerId) {
  const s = await env.DB.prepare(`SELECT COUNT(*) matches, COALESCE(SUM(runs),0) runs, COALESCE(SUM(balls),0) balls,
    COALESCE(SUM(fours),0) fours, COALESCE(SUM(sixes),0) sixes, COALESCE(SUM(out),0)+COALESCE(SUM(dismissals),0) outs,
    COALESCE(SUM(wickets),0) wickets, COALESCE(SUM(runs_conceded),0) conceded, COALESCE(SUM(balls_bowled),0) bowled,
    COALESCE(MAX(runs),0) best, SUM(CASE WHEN runs>=100 THEN 1 ELSE 0 END) hundreds, SUM(CASE WHEN runs>=50 AND runs<100 THEN 1 ELSE 0 END) fifties
    FROM player_match_stats WHERE player_id=?`).bind(playerId).first();
  const motm = await env.DB.prepare('SELECT COUNT(*) c FROM matches WHERE motm_player_id=?').bind(playerId).first();
  const mots = await env.DB.prepare('SELECT COUNT(*) c FROM tournaments WHERE mots_player_id=?').bind(playerId).first();
  const fiveW = await env.DB.prepare('SELECT COUNT(*) c FROM player_match_stats WHERE player_id=? AND wickets>=5').bind(playerId).first();
  const hats = s.wickets >= 3 ? await hatTricks(env, playerId) : 0;
  // Badges — asal record se, nakli nishaan nahi
  const badges = [];
  const badge = (icon, label, count) => { if (count > 0) badges.push({ icon, label, count }); };
  badge('💯', 'Shatak', s.hundreds || 0);
  badge('🏏', 'Ardhashatak (50)', s.fifties || 0);
  badge('🎩', 'Hat-Trick', hats);
  badge('🔥', '5 Wicket Ek Match Mein', fiveW.c);
  badge('⭐', 'Man of the Match', motm.c);
  badge('👑', 'Man of the Series', mots.c);
  badge('🧢', '500 Run Poore', s.runs >= 500 ? 1 : 0);
  badge('⚾', '25 Wicket Poore', s.wickets >= 25 ? 1 : 0);
  badge('🏟️', '10 Match Khele', s.matches >= 10 ? 1 : 0);
  badge('🌱', 'Pehla Match', s.matches >= 1 ? 1 : 0);
  return { ...s, strikeRate: s.balls ? +(s.runs / s.balls * 100).toFixed(1) : 0,
    average: s.outs ? +(s.runs / s.outs).toFixed(1) : s.runs, motm: motm.c, mots: mots.c,
    hatTricks: hats, badges };
}

async function createApprovalOtps(env, purpose, refId, playerIds, contextText) {
  for (const pid of playerIds) {
    const player = await env.DB.prepare('SELECT name,email FROM users WHERE id=?').bind(pid).first();
    if (!player) throw new Error(`Player ID ${pid} nahi mili. Bina Player ID koi add nahi hoga.`);
    // Purana OTP band karo — sirf sabse naya OTP chalega
    await env.DB.prepare('UPDATE otps SET used=1 WHERE ref_id=? AND player_id=? AND used=0').bind(refId, pid).run();
    const code = otpCode();
    await env.DB.prepare('INSERT INTO otps (id,purpose,ref_id,player_id,otp_hash,expires_at,created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(uid('otp_'), purpose, refId, pid, await sha256(code), now() + 30 * 60e3, now()).run();
    await sendEmail(env, player.email, 'Bihar Local Cricket Scoring — Approval OTP',
      `Namaste ${player.name},\n\n${contextText}\n\nAgar aap iske liye raazi hain to ye OTP batao/dalo: ${code}\nYe OTP 30 minute mein khatam ho jayega. Raazi nahi ho to OTP kisi ko mat do, aap add nahi hoge.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
  }
}
async function verifyApprovalOtp(env, refId, playerId, code) {
  const row = await env.DB.prepare('SELECT * FROM otps WHERE ref_id=? AND player_id=? AND used=0 ORDER BY created_at DESC').bind(refId, playerId).first();
  if (!row) throw new Error('Is khiladi ke liye koi OTP nahi bheja gaya');
  if (row.expires_at < now()) throw new Error('OTP ka samay khatam ho gaya, naya OTP mangao');
  if (row.attempts >= 5) throw new Error('Bahut baar galat OTP dala, naya OTP mangao');
  if (await sha256(String(code)) !== row.otp_hash) {
    await env.DB.prepare('UPDATE otps SET attempts=attempts+1 WHERE id=?').bind(row.id).run();
    throw new Error('Galat OTP hai');
  }
  await env.DB.prepare('UPDATE otps SET used=1 WHERE id=?').bind(row.id).run();
}

function matchView(row) {
  const cfg = JSON.parse(row.config), events = JSON.parse(row.events), approvals = JSON.parse(row.approvals);
  let state = null;
  if (row.status !== 'pending_approval') { try { state = replay(cfg, events); } catch { state = null; } }
  // Live band kiya gaya match: scorecard waisa hi rahega, lekin haalat 'band' dikhegi (scoring pad nahi khulega)
  if (state && row.status === 'band') state.status = 'band';
  let mvp = [];
  if (state) { try { mvp = playerPoints(state, cfg).slice(0, 5)
    .map(x => ({ playerId: x.playerId, points: Math.round(x.points), reasons: x.reasons })); } catch {} }
  return { id: row.id, creatorId: row.creator_id, scorerId: row.scorer_id || null, tournamentId: row.tournament_id, stage: row.stage, mvp,
    status: row.status, config: cfg, approvals, state, result: row.result, winner: row.winner,
    youtubeUrl: row.youtube_url || null, youtubeVideoId: youtubeVideoId(row.youtube_url),
    motmPlayerId: row.motm_player_id, updatedAt: row.updated_at };
}


function formatMatchDateTime(value) {
  const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return '';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let hh = Number(m[4]); const ap = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12;
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}, ${hh}:${m[5]} ${ap}`;
}
function tossText(cfg) {
  const t = cfg.toss;
  if (!t) return '';
  const name = side => side === 'A' ? cfg.teamA : cfg.teamB;
  if (t.mode === 'skip') return `Toss skip — ${name(t.battingFirst)} pehle batting karegi`;
  const where = t.mode === 'website' ? 'Website toss' : 'Bahar toss';
  return `${where}: ${name(t.winner)} toss jeeta aur ${t.decision === 'bat' ? 'batting' : 'bowling'} chuna`;
}
function pdfSafeText(v) {
  return String(v ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[—–]/g, '-')
    .replace(/[^\x20-\x7E]/g, '?');
}
function buildPdf(lines) {
  const wrapped = [];
  for (const line of lines) {
    const text = pdfSafeText(line.text || '');
    const max = line.size >= 17 ? 52 : line.size >= 13 ? 72 : 94;
    if (!text) { wrapped.push({ ...line, text: '' }); continue; }
    let rest = text;
    while (rest.length > max) {
      let cut = rest.lastIndexOf(' ', max);
      if (cut < 30) cut = max;
      wrapped.push({ ...line, text: rest.slice(0, cut) });
      rest = rest.slice(cut).trimStart();
    }
    wrapped.push({ ...line, text: rest });
  }
  const pages = [];
  for (let i = 0; i < wrapped.length; i += 44) pages.push(wrapped.slice(i, i + 44));
  if (!pages.length) pages.push([]);
  const objects = [];
  const addObject = content => { objects.push(content); return objects.length; };
  const catalogId = 1, pagesId = 2, fontId = 3, boldFontId = 4;
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[fontId - 1] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[boldFontId - 1] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const pageIds = [];
  const escapePdf = t => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  pages.forEach((pageLines, pageIndex) => {
    let stream = '0.027 0.051 0.106 rg 0 0 595 842 re f\n';
    stream += '1 0.8 0.145 rg 0 782 595 60 re f\n';
    stream += `BT /F2 17 Tf 0.027 0.051 0.106 rg 42 818 Td (BIHAR LOCAL CRICKET SCORING) Tj ET\n`;
    stream += `BT /F1 9 Tf 0.027 0.051 0.106 rg 42 800 Td (Founder & Owner: Affan Ansari, Gaya \\(Bihar\\)) Tj ET\n`;
    let y = 758;
    for (const line of pageLines) {
      const size = line.size || 10;
      const font = line.bold ? 'F2' : 'F1';
      const color = line.color || '0.957 0.969 1';
      if (line.text) stream += `BT /${font} ${size} Tf ${color} rg 42 ${y} Td (${escapePdf(line.text)}) Tj ET\n`;
      y -= line.gap || (size >= 15 ? 24 : size >= 12 ? 19 : 15);
    }
    stream += `BT /F1 8 Tf 0.66 0.71 0.82 rg 42 28 Td (Page ${pageIndex + 1} of ${pages.length}  |  bihar-local-cricket-scoring.affanakhtar020.workers.dev) Tj ET\n`;
    const contentId = addObject(`<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}endstream`);
    const pageId = addObject(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    pageIds.push(pageId);
  });
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const encPdf = new TextEncoder();
  const chunks = [encPdf.encode('%PDF-1.4\n')];
  const offsets = [0];
  let length = chunks[0].length;
  objects.forEach((content, i) => {
    offsets[i + 1] = length;
    const chunk = encPdf.encode(`${i + 1} 0 obj\n${content}\nendobj\n`);
    chunks.push(chunk); length += chunk.length;
  });
  const xrefAt = length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  chunks.push(encPdf.encode(xref));
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let pos = 0;
  for (const chunk of chunks) { out.set(chunk, pos); pos += chunk.length; }
  return out;
}
async function scorecardPdf(env, row) {
  const cfg = JSON.parse(row.config);
  let state = null;
  if (row.status !== 'pending_approval') { try { state = replay(cfg, JSON.parse(row.events)); } catch { state = null; } }
  const ids = [...new Set([...(cfg.teamAPlayers || []), ...(cfg.teamBPlayers || []), cfg.teamA12thMan, cfg.teamB12thMan, row.creator_id, row.scorer_id].filter(Boolean))];
  const names = {};
  if (ids.length) {
    const ph = ids.map(() => '?').join(',');
    const rows = await env.DB.prepare(`SELECT id,name,jersey_number FROM users WHERE id IN (${ph})`).bind(...ids).all();
    for (const u of rows.results) names[u.id] = u.name + (u.jersey_number ? ` #${u.jersey_number}` : '');
  }
  const holder = await blcAwardHolder(env).catch(() => null);
  const nameOf = id => (names[id] || id)
    + (id && holder && id === holder.id ? ' (BLC Award)' : '')
    + (id && (id === cfg.teamACaptain || id === cfg.teamBCaptain) ? ' (C)' : '')
    + (id && (id === cfg.teamAWicketKeeper || id === cfg.teamBWicketKeeper) ? ' (WK)' : '');
  const named = text => String(text || '').replace(/BLCS-[A-Z0-9]+/g, id => nameOf(id));
  const lines = [
    { text: `${cfg.teamA} vs ${cfg.teamB}`, size: 18, bold: true, color: '1 0.8 0.145' },
    { text: `${cfg.overs} over match  |  Ball: ${cfg.ball || 'Tennis'}  |  Status: ${row.status}`, size: 10 },
  ];
  lines.push({ text: `Type: ${cfg.matchType === 'hundred' ? 'The Hundred (100 ball)' : cfg.matchType === 'box' ? 'Box Cricket' : 'Limited Overs'}  |  Pitch: ${cfg.pitchType || '-'}  |  Powerplay: ${cfg.powerplayOvers ? 'pehle ' + cfg.powerplayOvers + ' over' : 'Off'}  |  Ek bowler: ${cfg.oversPerBowler ? cfg.oversPerBowler + ' over tak' : 'koi hadd nahi'}`, size: 10 });
  if (cfg.city || cfg.venue) lines.push({ text: `Sheher / Ground: ${[cfg.city, cfg.venue].filter(Boolean).join(' - ')}`, size: 10 });
  if (cfg.matchDateTime) lines.push({ text: `Tareekh aur Samay: ${formatMatchDateTime(cfg.matchDateTime)}`, size: 10 });
  if (cfg.teamAWicketKeeper || cfg.teamBWicketKeeper)
    lines.push({ text: `Wicket Keeper: ${cfg.teamA} - ${nameOf(cfg.teamAWicketKeeper)}, ${cfg.teamB} - ${nameOf(cfg.teamBWicketKeeper)}`, size: 10 });
  if (cfg.teamA12thMan || cfg.teamB12thMan)
    lines.push({ text: `12th Man: ${cfg.teamA} - ${nameOf(cfg.teamA12thMan)}, ${cfg.teamB} - ${nameOf(cfg.teamB12thMan)}`, size: 10 });
  const off = cfg.officials || {};
  const offText = [['Umpires', off.umpires], ['Scorers', off.scorers], ['Live Streamer', off.liveStreamer], ['Others', off.others]]
    .filter(([, v]) => v).map(([k, v]) => k + ': ' + v).join('  |  ');
  if (offText) lines.push({ text: offText, size: 10 });
  const toss = tossText(cfg);
  if (toss) lines.push({ text: toss, size: 10 });
  if (cfg.teamACaptain || cfg.teamBCaptain)
    lines.push({ text: `Captain: ${cfg.teamA} - ${nameOf(cfg.teamACaptain)}, ${cfg.teamB} - ${nameOf(cfg.teamBCaptain)}`, size: 10 });
  // Approval ka tareeka scorecard par saaf — PIN wala ground par hua tha
  try {
    const info = await approvalInfoFor(env, 'match', row.id);
    const methodText = { pin: 'PIN se (ground par)', email_otp: 'Email OTP se', self: 'Ek-tap (apne account se)' };
    const parts = Object.entries(info).filter(([, v]) => methodText[v.method])
      .map(([pid, v]) => `${nameOf(pid)}: ${methodText[v.method]}${v.hasPhoto ? ' + ground photo' : ''}${v.disputed ? ' (khiladi ne mana kiya)' : ''}`);
    if (parts.length) lines.push({ text: `Approval: ${parts.join('  |  ')}`, size: 9, color: '0.66 0.71 0.82' });
  } catch { /* approval jaankari na mile to scorecard phir bhi bane */ }
  if (row.result) lines.push({ text: `Result: ${row.result}`, size: 12, bold: true, color: '0.49 0.94 0.72' });
  if (state?.motm) lines.push({ text: `Man of the Match: ${nameOf(state.motm.playerId)} - ${state.motm.reason}`, size: 10, bold: true });
  lines.push({ text: '', size: 10 });
  if (!state) {
    lines.push({ text: 'Match abhi shuru nahi hua hai. Khiladiyon ka approval baaki ho sakta hai.', size: 11 });
  } else {
    state.innings.forEach((inn, i) => {
      const team = inn.battingTeam === 'A' ? cfg.teamA : cfg.teamB;
      const title = inn.phase === 'super'
        ? `Super Over ${inn.superRound || 1} - ${inn.superPart === 2 ? 'Dusri' : 'Pehli'} Batting: ${team}`
        : `${['Pehli','Dusri','Teesri','Chauthi'][i] || (i + 1) + 'vi'} Innings: ${team}`;
      lines.push({ text: `${title}  ${inn.runs}/${inn.wickets} (${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6} over)`, size: 13, bold: true, color: '1 0.8 0.145' });
      lines.push({ text: 'Batsman                         R    B    4s   6s   SR', size: 9, bold: true });
      for (const [pid, b] of Object.entries(inn.batting)) {
        const sr = b.balls ? Math.round(b.runs / b.balls * 100) : 0;
        lines.push({ text: `${nameOf(pid).slice(0, 28).padEnd(29)} ${String(b.runs).padStart(3)}  ${String(b.balls).padStart(3)}  ${String(b.fours).padStart(3)}  ${String(b.sixes).padStart(3)}  ${String(sr).padStart(3)}`, size: 9 });
        lines.push({ text: `  ${b.out ? named(b.howOut || 'out') : 'not out'}`, size: 8, color: '0.66 0.71 0.82' });
      }
      const yet = (inn.battingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers)
        .filter(pid => !inn.batting[pid]).map(nameOf);
      if (yet.length) lines.push({ text: `Batting baaki: ${yet.join(', ')}`, size: 9 });
      lines.push({ text: `Extras: Wide ${inn.extras.wide}, No Ball ${inn.extras.noball}, Bye ${inn.extras.bye}, Leg Bye ${inn.extras.legbye}`, size: 9 });
      if (inn.fallOfWickets.length) lines.push({ text: `Fall of Wickets: ${inn.fallOfWickets.map(f => `${f.runs}/${f.wicket} (${nameOf(f.playerId)}, ${f.over} ov)`).join('; ')}`, size: 9 });
      lines.push({ text: 'Bowler                          O    M    R    W', size: 9, bold: true });
      for (const [pid, bw] of Object.entries(inn.bowling)) {
        lines.push({ text: `${nameOf(pid).slice(0, 28).padEnd(29)} ${`${Math.floor(bw.balls / 6)}.${bw.balls % 6}`.padStart(4)}  ${String(bw.maidens).padStart(3)}  ${String(bw.runs).padStart(3)}  ${String(bw.wickets).padStart(3)}`, size: 9 });
      }
      lines.push({ text: '', size: 10 });
    });
  }
  lines.push({ text: 'Super Over ke run/wicket khiladi ke career record mein nahi judte.', size: 9, color: '0.66 0.71 0.82' });
  return buildPdf(lines);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname;
    if (!path.startsWith('/api/')) {
      // Stream overlay: /overlay/<matchId> par sirf patla scorecard (transparent),
      // live karne wala stream app (OBS aadi) mein browser source laga sakta hai.
      const overlayRoute = path.match(/^\/overlay\/[\w-]+\/?$/);
      const assetReq = overlayRoute
        ? new Request(new URL('/overlay', url), req) : req; // clean URL, warna redirect mein matchId kho jayega
      const assetRes = await env.ASSETS.fetch(assetReq);
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8' };
      const ext = overlayRoute ? '.html' : (path.includes('.') ? path.slice(path.lastIndexOf('.')).toLowerCase() : '');
      const headers = new Headers(assetRes.headers);
      // Assets galat content-type (octet-stream) ke saath upload hue the, isliye
      // iPhone homepage ko file samajh raha tha. Sahi type yahan pakka lagao.
      headers.set('content-type', types[ext] || 'text/html; charset=utf-8');
      headers.delete('content-disposition');
      // Speed (26 Dec 2026): ?v= wali file har deploy par naya URL leti hai,
      // isliye use phone par pakka cache kar sakte hain — purani file chipkegi
      // hi nahi, aur app turant khulega. Bina version wali code file aur
      // sw.js hamesha taazi check hogi (naya feature turant dikhe).
      if (url.searchParams.has('v') && path !== '/sw.js') {
        headers.set('cache-control', 'public, max-age=31536000, immutable');
      } else if (['.png', '.svg', '.jpg', '.jpeg', '.webp', '.ico'].includes(ext)) {
        headers.set('cache-control', 'public, max-age=86400, stale-while-revalidate=604800');
      } else if (['.html', '.js', '.css', '.xml', '.webmanifest'].includes(ext) || !ext) {
        headers.set('cache-control', 'no-cache, must-revalidate');
      }
      return new Response(assetRes.body, { status: assetRes.status, statusText: assetRes.statusText, headers });
    }
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    try {
      // Bolti commentary ki natural Hindi awaaz (server se ban kar aati hai).
      // Ek hi line dobara maangi jaye to cache se turant milti hai.
      if (path === '/api/tts' && (req.method === 'POST' || req.method === 'GET')) {
        const text = String((req.method === 'GET' ? url.searchParams.get('text') : body.text) || '').slice(0, 700);
        const who = Number(req.method === 'GET' ? url.searchParams.get('who') : body.who) === 1 ? 1 : 0;
        const energy = String((req.method === 'GET' ? url.searchParams.get('energy') : body.energy) || '');
        if (!text.trim()) return err('Bolne ke liye kuch nahi hai');
        const cacheKey = new Request('https://tts-cache.local/' + await sha256('awaaz-v5-flow|' + who + '|' + energy + '|' + text));
        const cached = await caches.default.match(cacheKey);
        if (cached) return cached;
        await ensureSchema(env);
        if (!(await rateLimit(env, 'tts-ip:' + clientIp(req), 240, 60e3)))
          return err('Awaaz ki hadd ho gayi, thodi der baad try karo', 429);
        const { audio } = await commentaryAudio(text, who, energy);
        const res = new Response(audio, { headers: {
          'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=86400' } });
        if (ctx && ctx.waitUntil) ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
        return res;
      }
      await ensureSchema(env);
      const me = await currentUser(env, req);
      // ---------- Auth ----------
      if (path === '/api/register' && req.method === 'POST') {
        const { name, email, password, mobile, city, battingHand, bowlingHand, bowlingStyle, role, battingPosition, jerseyNumber, photo, pin } = body;
        if (!name || !validEmail(email) || !password || password.length < 6) return err('Naam, sahi email aur kam se kam 6 akshar ka password chahiye');
        // Spam rok: ek phone/net se 1 ghante mein 5 se zyada naya account nahi,
        // ek email par 1 minute se pehle dobara code nahi
        if (!(await rateLimit(env, 'reg-ip:' + clientIp(req), 5, 3600e3)))
          return err('Bahut saare account bann rahe hain. Ek ghante baad koshish karo.', 429);
        if (!(await rateLimit(env, 'reg-email:' + email.toLowerCase(), 1, 60e3)))
          return err('Code abhi bheja gaya hai. Ek minute ruko, phir koshish karo.', 429);
        const exists = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email.toLowerCase()).first();
        if (exists) return err('Is email se account pehle se hai, login karo');
        const code = otpCode();
        const cleanPinValue = cleanPin(pin, false); // chaaho to abhi PIN set karo, warna baad mein profile se
        const data = { name, email: email.toLowerCase(), passwordHash: await hashPassword(password), mobile: cleanMobile(mobile), city: city || '',
          battingHand: battingHand || 'Right', bowlingHand: bowlingHand || 'Right', bowlingStyle: bowlingStyle || 'None',
          role: role || 'Batsman', battingPosition: battingPosition || 'Middle Order',
          jerseyNumber: cleanJersey(jerseyNumber), photo: cleanPhoto(photo),
          pinHash: cleanPinValue ? await hashPassword(cleanPinValue) : null };
        await env.DB.prepare('INSERT OR REPLACE INTO pending_registrations (email,data,otp_hash,expires_at,attempts,created_at) VALUES (?,?,?,?,0,?)')
          .bind(data.email, JSON.stringify(data), await sha256(code), now() + 10 * 60e3, now()).run();
        await sendEmail(env, data.email, 'Bihar Local Cricket Scoring — Email Verification Code',
          `Namaste ${name},\n\nAapka account verification code hai: ${code}\nYe code 10 minute mein khatam ho jayega. Code dalne par hi aapka account aur Player ID banegi.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
        return json({ ok: true, message: 'Code aapke email par bheja gaya hai' });
      }
      if (path === '/api/register/verify' && req.method === 'POST') {
        const row = await env.DB.prepare('SELECT * FROM pending_registrations WHERE email=?').bind((body.email || '').toLowerCase()).first();
        if (!row) return err('Pehle account ki jaankari bharo');
        if (row.expires_at < now()) return err('Code ka samay khatam, naya code mangao');
        if (row.attempts >= 5) return err('Bahut baar galat code dala, naya code mangao');
        if (await sha256(String(body.code)) !== row.otp_hash) {
          await env.DB.prepare('UPDATE pending_registrations SET attempts=attempts+1 WHERE email=?').bind(row.email).run();
          return err('Galat code hai');
        }
        const d = JSON.parse(row.data);
        let id = playerCode();
        while (await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first()) id = playerCode();
        // Sabse pehla account website owner (admin) hai
        const userCount = await env.DB.prepare('SELECT COUNT(*) c FROM users').first();
        await env.DB.prepare(`INSERT INTO users (id,name,email,password_hash,mobile,city,batting_hand,bowling_hand,bowling_style,role,batting_position,jersey_number,photo,created_at,is_admin,pin_hash)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, d.name, d.email, d.passwordHash, d.mobile || '', d.city, d.battingHand, d.bowlingHand, d.bowlingStyle, d.role, d.battingPosition, d.jerseyNumber ?? null, d.photo ?? null, now(), userCount.c === 0 ? 1 : 0, d.pinHash ?? null).run();
        await env.DB.prepare('DELETE FROM pending_registrations WHERE email=?').bind(row.email).run();
        const user = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
        const created = { ...publicUser(user), email: user.email, mobile: user.mobile || '', hasPin: !!user.pin_hash };
        // Team/match banane wala login khiladi dost ka naya player banaye to uska
        // apna login waisa hi rahega — naya khiladi Player ID se jud jayega.
        // Account phir bhi email code se hi khula hai, niyam barkarar hai.
        if (body.keepSession && me) return json({ ok: true, created: true, user: created });
        return json({ ok: true, user: created }, 200, { 'set-cookie': await makeSession(env, id) });
      }
      if (path === '/api/login' && req.method === 'POST') {
        // Spam rok: ek email par 15 minute mein 10 se zyada koshish nahi
        if (!(await rateLimit(env, 'login:' + (body.email || '').toLowerCase(), 10, 15 * 60e3)))
          return err('Bahut baar koshish ho gayi. 15 minute baad login karo.', 429);
        const user = await env.DB.prepare('SELECT * FROM users WHERE email=?').bind((body.email || '').toLowerCase()).first();
        if (!user || !(await checkPassword(body.password || '', user.password_hash))) return err('Email ya password galat hai', 401);
        return json({ ok: true, user: { ...publicUser(user), email: user.email, mobile: user.mobile || '', hasPin: !!user.pin_hash } }, 200, { 'set-cookie': await makeSession(env, user.id) });
      }
      // ---------- Password bhool gaye (email code se naya password) ----------
      // Suraksha: email account hai ya nahi, bahar wale ko pata nahi chalega —
      // hamesha ek jaisa sandesh. Code hashed, 10 minute, 5 galat koshish par rok, ek baar hi chale.
      if (path === '/api/forgot-password' && req.method === 'POST') {
        const email = String(body.email || '').trim().toLowerCase();
        const generic = { ok: true, message: 'Agar account hai to code bhej diya hai. Email check karo.' };
        if (!validEmail(email)) return json(generic);
        const user = await env.DB.prepare('SELECT id,name,email FROM users WHERE email=?').bind(email).first();
        if (!user) return json(generic);
        const recent = await env.DB.prepare("SELECT created_at FROM otps WHERE purpose='password_reset' AND player_id=? ORDER BY created_at DESC").bind(user.id).first();
        if (recent && now() - recent.created_at < 60e3) return json(generic); // baar-baar code mat bhejo
        await env.DB.prepare("UPDATE otps SET used=1 WHERE purpose='password_reset' AND player_id=? AND used=0").bind(user.id).run();
        const code = otpCode();
        await env.DB.prepare('INSERT INTO otps (id,purpose,ref_id,player_id,otp_hash,expires_at,created_at) VALUES (?,?,?,?,?,?,?)')
          .bind(uid('otp_'), 'password_reset', user.id, user.id, await sha256(code), now() + 10 * 60e3, now()).run();
        try {
          await sendEmail(env, user.email, 'Bihar Local Cricket Scoring — Password Badalne Ka Code',
            `Namaste ${user.name},\n\nAapne password badalne ka code manga hai. Code hai: ${code}\nYe code 10 minute mein khatam ho jayega.\n\nAgar aapne code nahi manga to is email ko chhod do, aapka password waisa hi rahega. Code kisi ko mat do.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
        } catch { /* sandesh hamesha ek jaisa, email hai ya nahi pata na chale */ }
        return json(generic);
      }
      if (path === '/api/reset-password' && req.method === 'POST') {
        const email = String(body.email || '').trim().toLowerCase();
        const newPassword = String(body.newPassword || '');
        if (newPassword.length < 6) return err('Naya password kam se kam 6 akshar ka rakho');
        const user = validEmail(email)
          ? await env.DB.prepare('SELECT id,email FROM users WHERE email=?').bind(email).first() : null;
        const bad = () => err('Code galat hai ya samay khatam ho gaya hai. Naya code mangao.');
        if (!user) return bad();
        const row = await env.DB.prepare("SELECT * FROM otps WHERE purpose='password_reset' AND player_id=? AND used=0 ORDER BY created_at DESC").bind(user.id).first();
        if (!row || row.expires_at < now()) return bad();
        if (row.attempts >= 5) return err('Bahut baar galat code dala, naya code mangao');
        if (await sha256(String(body.code || '')) !== row.otp_hash) {
          await env.DB.prepare('UPDATE otps SET attempts=attempts+1 WHERE id=?').bind(row.id).run();
          return bad();
        }
        await env.DB.prepare('UPDATE otps SET used=1 WHERE id=?').bind(row.id).run();
        await env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(newPassword), user.id).run();
        await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id).run(); // purane login band
        return json({ ok: true, message: 'Naya password ban gaya hai. Ab naye password se Sign In karo.' });
      }
      if (path === '/api/logout') return json({ ok: true }, 200, { 'set-cookie': 'blcs_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
      if (path === '/api/me') return json({ user: me ? { ...publicUser(me), email: me.email, mobile: me.mobile || '', isAdmin: !!me.is_admin, hasPin: !!me.has_pin } : null });
      // ---------- Apna PIN set / badlo (sirf apne account se, login karke) ----------
      // PIN pehli baar login se set hoga. Badalna ho to purana PIN ya email code lagega,
      // taaki koi aur phone pakad kar PIN na badal de. PIN kabhi dikhta nahi.
      if (path === '/api/me/pin/code' && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        const recent = await env.DB.prepare("SELECT created_at FROM otps WHERE purpose='pin_change' AND player_id=? ORDER BY created_at DESC").bind(me.id).first();
        if (recent && now() - recent.created_at < 60e3) return err('Code abhi bheja gaya hai, ek minute baad mangao');
        await env.DB.prepare("UPDATE otps SET used=1 WHERE purpose='pin_change' AND player_id=? AND used=0").bind(me.id).run();
        const code = otpCode();
        await env.DB.prepare('INSERT INTO otps (id,purpose,ref_id,player_id,otp_hash,expires_at,created_at) VALUES (?,?,?,?,?,?,?)')
          .bind(uid('otp_'), 'pin_change', me.id, me.id, await sha256(code), now() + 10 * 60e3, now()).run();
        await sendEmail(env, me.email, 'Bihar Local Cricket Scoring — PIN Badalne Ka Code',
          `Namaste ${me.name},\n\nAapka PIN badalne ka code hai: ${code}\nYe code 10 minute mein khatam ho jayega.\n\nAgar aapne code nahi manga to is email ko chhod do, aapka PIN waisa hi rahega. Code aur PIN kisi ko mat batao.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
        return json({ ok: true, message: 'Code aapke email par bhej diya gaya hai' });
      }
      if (path === '/api/me/pin' && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        const newPin = cleanPin(body.newPin);
        const mine = await env.DB.prepare('SELECT pin_hash,pin_failed,pin_locked_until FROM users WHERE id=?').bind(me.id).first();
        if (mine.pin_hash) {
          let proved = false;
          if (body.currentPin) {
            // Purana PIN sahi hai ya nahi — galat par wahi band wala niyam lagega
            await verifyPlayerPin(env, { id: me.id, ...mine }, cleanPin(body.currentPin));
            proved = true;
          } else if (body.emailCode) {
            const row = await env.DB.prepare("SELECT * FROM otps WHERE purpose='pin_change' AND player_id=? AND used=0 ORDER BY created_at DESC").bind(me.id).first();
            if (!row || row.expires_at < now()) return err('Email code ka samay khatam ho gaya, naya code mangao');
            if (row.attempts >= 5) return err('Bahut baar galat code dala, naya code mangao');
            if (await sha256(String(body.emailCode)) !== row.otp_hash) {
              await env.DB.prepare('UPDATE otps SET attempts=attempts+1 WHERE id=?').bind(row.id).run();
              return err('Galat email code hai');
            }
            await env.DB.prepare('UPDATE otps SET used=1 WHERE id=?').bind(row.id).run();
            proved = true;
          }
          if (!proved) return err('PIN badalne ke liye purana PIN ya email code dalo');
        }
        await env.DB.prepare('UPDATE users SET pin_hash=?, pin_failed=0, pin_locked_until=0 WHERE id=?')
          .bind(await hashPassword(newPin), me.id).run();
        return json({ ok: true, hasPin: true,
          message: mine.pin_hash ? 'PIN badal gaya hai. Naya PIN kisi ko mat batao.' : 'PIN set ho gaya hai. Ground par phone na ho to PIN se approve kar sakoge. PIN kisi ko mat batao.' });
      }
      // ---------- Mere match (main kin matchon mein joda gaya) ----------
      if (path === '/api/my/joined-matches' && req.method === 'GET') {
        if (!me) return err('Pehle login karo', 401);
        const rows = await env.DB.prepare("SELECT * FROM matches WHERE status!='cancelled' ORDER BY created_at DESC LIMIT 200").all();
        const out = [];
        for (const row of rows.results) {
          let cfg; try { cfg = JSON.parse(row.config); } catch { continue; }
          const all = [...(cfg.teamAPlayers || []), ...(cfg.teamBPlayers || []), cfg.teamA12thMan, cfg.teamB12thMan].filter(Boolean);
          if (!all.includes(me.id)) continue;
          const approvals = JSON.parse(row.approvals || '{}');
          const info = await approvalInfoFor(env, 'match', row.id);
          const excluded = await env.DB.prepare('SELECT 1 x FROM match_exclusions WHERE match_id=? AND player_id=?')
            .bind(row.id, me.id).first();
          const creator = await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(row.creator_id).first();
          out.push({ matchId: row.id, teamA: cfg.teamA, teamB: cfg.teamB, status: row.status,
            result: row.result || '', createdAt: row.created_at, creatorId: row.creator_id,
            creatorName: creator?.name || row.creator_id, approved: !!approvals[me.id],
            method: info[me.id]?.method || (row.creator_id === me.id ? 'creator' : null),
            hasPhoto: !!info[me.id]?.hasPhoto, disputed: !!excluded });
          if (out.length >= 30) break;
        }
        return json({ matches: out });
      }
      // ---------- Admin Panel (sirf website owner Affan Ansari) ----------
      if (path.startsWith('/api/admin/')) {
        if (!me || !me.is_admin) return err('Ye sirf website owner ke liye hai', 403);
        if (path === '/api/admin/overview') {
          const [users, matches, teams, tournaments] = await Promise.all([
            env.DB.prepare('SELECT id,name,email,city,jersey_number,is_admin,created_at FROM users ORDER BY created_at DESC LIMIT 100').all(),
            env.DB.prepare('SELECT id,status,result,config,creator_id,created_at FROM matches ORDER BY created_at DESC LIMIT 50').all(),
            env.DB.prepare('SELECT id,name,owner_id,created_at FROM teams ORDER BY created_at DESC LIMIT 100').all(),
            env.DB.prepare('SELECT id,name,city,status,creator_id,created_at FROM tournaments ORDER BY created_at DESC LIMIT 50').all(),
          ]);
          const counts = {};
          for (const [k, tbl] of [['players', 'users'], ['matches', 'matches'], ['teams', 'teams'], ['tournaments', 'tournaments']])
            counts[k] = (await env.DB.prepare(`SELECT COUNT(*) c FROM ${tbl}`).first()).c;
          return json({ counts,
            users: users.results,
            matches: matches.results.map(r => { const c = JSON.parse(r.config); return { id: r.id, status: r.status, result: r.result, teamA: c.teamA, teamB: c.teamB, creatorId: r.creator_id, createdAt: r.created_at }; }),
            teams: teams.results, tournaments: tournaments.results });
        }
        if (path === '/api/admin/delete-user' && req.method === 'POST') {
          const target = await env.DB.prepare('SELECT id,is_admin FROM users WHERE id=?').bind(body.playerId).first();
          if (!target) return err('Khiladi nahi mila', 404);
          if (target.is_admin || target.id === me.id) return err('Owner ka account hataya nahi ja sakta');
          await env.DB.batch([
            env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(target.id),
            env.DB.prepare('DELETE FROM player_match_stats WHERE player_id=?').bind(target.id),
            env.DB.prepare('DELETE FROM teams WHERE owner_id=?').bind(target.id),
            env.DB.prepare('DELETE FROM otps WHERE player_id=?').bind(target.id),
            env.DB.prepare('DELETE FROM approval_records WHERE player_id=?').bind(target.id),
            env.DB.prepare('DELETE FROM match_exclusions WHERE player_id=?').bind(target.id),
            env.DB.prepare('DELETE FROM users WHERE id=?').bind(target.id),
          ]);
          return json({ ok: true, message: 'Galat account hata diya' });
        }
        if (path === '/api/admin/delete-team' && req.method === 'POST') {
          await env.DB.prepare('DELETE FROM teams WHERE id=?').bind(body.teamId).run();
          return json({ ok: true, message: 'Team hata di' });
        }
        if (path === '/api/admin/delete-match' && req.method === 'POST') {
          await env.DB.batch([
            env.DB.prepare('DELETE FROM player_match_stats WHERE match_id=?').bind(body.matchId),
            env.DB.prepare("DELETE FROM otps WHERE ref_id=?").bind(body.matchId),
            env.DB.prepare('UPDATE tournament_fixtures SET match_id=NULL WHERE match_id=?').bind(body.matchId),
            env.DB.prepare('DELETE FROM matches WHERE id=?').bind(body.matchId),
          ]);
          return json({ ok: true, message: 'Match hata diya' });
        }
        if (path === '/api/admin/delete-tournament' && req.method === 'POST') {
          await env.DB.batch([
            env.DB.prepare('DELETE FROM tournament_fixtures WHERE tournament_id=?').bind(body.tournamentId),
            env.DB.prepare('DELETE FROM tournament_teams WHERE tournament_id=?').bind(body.tournamentId),
            env.DB.prepare('UPDATE matches SET tournament_id=NULL WHERE tournament_id=?').bind(body.tournamentId),
            env.DB.prepare('DELETE FROM tournaments WHERE id=?').bind(body.tournamentId),
          ]);
          return json({ ok: true, message: 'Tournament hata diya' });
        }
        return err('Raasta nahi mila', 404);
      }

      // ---------- Public stats (sirf ginati, koi private jaankari nahi) ----------
      if (path === '/api/stats' && req.method === 'GET') {
        const row = await env.DB.prepare(`SELECT
          (SELECT COUNT(*) FROM users) AS players,
          (SELECT COUNT(*) FROM matches WHERE status!='cancelled') AS matches,
          (SELECT COUNT(*) FROM tournaments) AS tournaments,
          (SELECT COUNT(*) FROM teams) AS teams`).first();
        return json({ players: row.players, matches: row.matches, tournaments: row.tournaments, teams: row.teams });
      }

      // ---------- Apni profile sudharo (sirf apni, session se) ----------
      // Naam, gaon, role, left/right hand badal sakte hain.
      // Affu ka niyam: jersey number ek baar choose kar liya to wahi rahega, baad mein badalna band.
      if (path === '/api/me/profile' && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        let jersey = me.jersey_number ?? null;
        if ('jerseyNumber' in body) {
          const wanted = cleanJersey(body.jerseyNumber);
          if (jersey !== null && wanted !== jersey)
            return err(`Jersey number #${jersey} pakka ho chuka hai, ab badla nahi ja sakta`);
          if (jersey === null && wanted === null)
            return err('Jersey number 1 se 999 ke beech chuno, ek baar choose karne par wahi pakka rahega');
          jersey = wanted;
        }
        const pick = (val, allowed, current) => allowed.includes(val) ? val : current;
        const name = 'name' in body ? String(body.name || '').trim().slice(0, 60) : me.name;
        if (name.length < 2) return err('Naam likho (kam se kam 2 akshar)');
        const city = 'city' in body ? String(body.city || '').trim().slice(0, 60) : me.city;
        const battingHand = pick(body.battingHand, ['Right', 'Left'], me.batting_hand);
        const bowlingHand = pick(body.bowlingHand, ['Right', 'Left'], me.bowling_hand);
        const bowlingStyle = pick(body.bowlingStyle, ['None', 'Fast', 'Medium', 'Spin', 'Off-Spin', 'Leg-Spin'], me.bowling_style);
        const role = pick(body.role, ['Batsman', 'Bowler', 'All-rounder', 'Wicket-keeper'], me.role);
        const battingPosition = pick(body.battingPosition, ['Opener', 'Middle Order', 'Finisher', 'Tail Ender'], me.batting_position);
        const mobile = 'mobile' in body ? cleanMobile(body.mobile) : (me.mobile || '');
        if ('photo' in body) {
          await env.DB.prepare(`UPDATE users SET name=?,mobile=?,city=?,batting_hand=?,bowling_hand=?,bowling_style=?,role=?,batting_position=?,jersey_number=?,photo=? WHERE id=?`)
            .bind(name, mobile, city, battingHand, bowlingHand, bowlingStyle, role, battingPosition, jersey, cleanPhoto(body.photo), me.id).run();
        } else {
          await env.DB.prepare(`UPDATE users SET name=?,mobile=?,city=?,batting_hand=?,bowling_hand=?,bowling_style=?,role=?,batting_position=?,jersey_number=? WHERE id=?`)
            .bind(name, mobile, city, battingHand, bowlingHand, bowlingStyle, role, battingPosition, jersey, me.id).run();
        }
        const user = await env.DB.prepare('SELECT id,name,email,mobile,city,batting_hand,bowling_hand,bowling_style,role,batting_position,jersey_number,(photo IS NOT NULL) AS has_photo,(pin_hash IS NOT NULL) AS has_pin FROM users WHERE id=?').bind(me.id).first();
        return json({ ok: true, user: { ...publicUser(user), email: user.email, mobile: user.mobile || '', hasPin: !!user.has_pin } });
      }
      const photoMatch = path.match(/^\/api\/players\/([\w-]+)\/photo$/);
      if (photoMatch && req.method === 'GET') {
        const u = await env.DB.prepare('SELECT photo FROM users WHERE id=?').bind(photoMatch[1]).first();
        if (!u || !u.photo) return err('DP nahi hai', 404);
        const m = u.photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
        if (!m) return err('DP nahi hai', 404);
        const bytes = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
        return new Response(bytes, { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=300' } });
      }

      const teamLogoMatch = path.match(/^\/api\/teams\/([\w-]+)\/logo$/);
      if (teamLogoMatch && req.method === 'GET') {
        const t = await env.DB.prepare('SELECT logo_photo FROM teams WHERE id=?').bind(teamLogoMatch[1]).first();
        if (!t || !t.logo_photo) return err('Team logo photo nahi hai', 404);
        const m = t.logo_photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
        if (!m) return err('Team logo photo nahi hai', 404);
        const bytes = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
        return new Response(bytes, { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=300' } });
      }

      // ---------- Saari Team (public — sirf dekhna, email/mobile kabhi nahi, badalna/mitana nahi) ----------
      if (path === '/api/teams' && req.method === 'GET') {
        const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 60);
        const rows = await env.DB.prepare('SELECT * FROM teams ORDER BY updated_at DESC LIMIT 200').all();
        const recordOf = await teamRecords(env);
        let teams = [];
        for (const row of rows.results) {
          const view = await teamView(env, row);
          teams.push({ ...view, record: recordOf(view), bestPlayer: bestPlayerOf(view.players) });
        }
        const total = teams.length;
        if (q) teams = teams.filter(t => t.name.toLowerCase().includes(q) || (t.city || '').toLowerCase().includes(q));
        return json({ teams, total });
      }
      const publicTeamMatch = path.match(/^\/api\/teams\/([\w-]+)$/);
      if (publicTeamMatch && req.method === 'GET') {
        const row = await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(publicTeamMatch[1]).first();
        if (!row) return err('Team nahi mili', 404);
        const view = await teamView(env, row);
        const recordOf = await teamRecords(env);
        const followers = await env.DB.prepare("SELECT COUNT(*) c FROM follows WHERE target_type='team' AND target_id=?").bind(row.id).first();
        const following = me ? !!(await env.DB.prepare("SELECT 1 x FROM follows WHERE follower_id=? AND target_type='team' AND target_id=?").bind(me.id, row.id).first()) : false;
        return json({ team: { ...view, record: recordOf(view), bestPlayer: bestPlayerOf(view.players),
          followers: followers.c, following } });
      }

      // ---------- Players (public search — sirf public jaankari, email/mobile kabhi nahi) ----------
      if (path === '/api/players/search' && req.method === 'GET') {
        const raw = (url.searchParams.get('q') || '').trim().slice(0, 60);
        if (!raw) return json({ players: [] });
        const like = `%${raw.replace(/[\\%_]/g, c => '\\' + c)}%`;
        const rows = await env.DB.prepare(`SELECT u.id,u.name,u.city,u.batting_hand,u.bowling_hand,u.bowling_style,u.role,u.batting_position,
            u.jersey_number,(u.photo IS NOT NULL) AS has_photo,
            COUNT(s.match_id) AS c_matches, COALESCE(SUM(s.runs),0) AS c_runs, COALESCE(SUM(s.wickets),0) AS c_wickets,
            (SELECT COUNT(*) FROM matches m WHERE m.motm_player_id=u.id) AS c_motm,
            (SELECT COUNT(*) FROM tournaments t WHERE t.mots_player_id=u.id) AS c_mots,
            (SELECT MAX(m2.created_at) FROM player_match_stats s2 JOIN matches m2 ON m2.id=s2.match_id WHERE s2.player_id=u.id) AS last_played_at
          FROM users u LEFT JOIN player_match_stats s ON s.player_id=u.id
          WHERE u.name LIKE ? ESCAPE '\\' OR u.id LIKE ? ESCAPE '\\'
          GROUP BY u.id
          ORDER BY (u.id = ? COLLATE NOCASE) DESC, (u.name LIKE ? ESCAPE '\\') DESC, u.name COLLATE NOCASE
          LIMIT 20`).bind(like, like, raw, `${raw.replace(/[\\%_]/g, c => '\\' + c)}%`).all();
        const holder = await blcAwardHolder(env);
        return json({ players: rows.results.map(u => ({ ...publicUser(u), lastPlayedAt: u.last_played_at || null,
          blcAward: !!holder && holder.id === u.id,
          careerSummary: { matches: u.c_matches, runs: u.c_runs, wickets: u.c_wickets, motm: u.c_motm, mots: u.c_mots } })) });
      }
      // Poori website ka leaderboard — sabse zyada run / wicket (asal record se)
      // + Top Ranking Player: saare khiladiyon ki ek badi overall ranking.
      // Points = run + (wicket x 20) + (Man of the Match x 30) — team Best Player wala hi hisaab.
      if (path === '/api/leaderboard' && req.method === 'GET') {
        const { all, ranked } = await rankedPlayers(env);
        const mine = me ? ranked.find(pl => pl.id === me.id) : null;
        const holder = ranked[0] && ranked[0].points > 0 ? ranked[0] : null;
        return json({
          topRuns: [...all].filter(pl => pl.career.runs > 0).sort((a, b) => b.career.runs - a.career.runs).slice(0, 10),
          topWickets: [...all].filter(pl => pl.career.wickets > 0).sort((a, b) => b.career.wickets - a.career.wickets).slice(0, 10),
          topRanking: ranked.slice(0, 100),
          blcAwardId: holder ? holder.id : null,
          totalPlayers: ranked.length,
          matchesPlayed: ranked.reduce((n, pl) => n + pl.career.matches, 0),
          myRank: mine ? { rank: mine.rank, points: mine.points, totalPlayers: ranked.length } : null,
        });
      }
      // BLC Award — Number 1 performance wala khiladi + mahine ke award (asal record se)
      if (path === '/api/blc-award' && req.method === 'GET') {
        const { ranked } = await rankedPlayers(env);
        const holder = ranked[0] && ranked[0].points > 0 ? ranked[0] : null;
        const runnerUp = holder && ranked[1] ? ranked[1] : null;
        return json({
          holder,
          blcAwardId: holder ? holder.id : null,
          runnerUp: runnerUp ? { id: runnerUp.id, name: runnerUp.name, points: runnerUp.points } : null,
          totalPlayers: ranked.length,
          matchesPlayed: ranked.reduce((n, pl) => n + pl.career.matches, 0),
          monthly: await monthlyAwards(env),
        });
      }
      // Har hafte ka best khiladi — pichhle 7 din ke asal match record se.
      // Points wahi hisaab: run + (wicket x 20) + (Man of the Match x 30).
      if (path === '/api/weekly-best' && req.method === 'GET') {
        const since = now() - 7 * 86400e3;
        const rows = await env.DB.prepare(`SELECT s.player_id pid, COUNT(DISTINCT s.match_id) matches,
            COALESCE(SUM(s.runs),0) runs, COALESCE(SUM(s.wickets),0) wickets, COALESCE(SUM(s.fours),0) fours,
            COALESCE(SUM(s.sixes),0) sixes, u.name, u.jersey_number, (u.photo IS NOT NULL) AS has_photo
          FROM player_match_stats s JOIN matches m ON m.id=s.match_id JOIN users u ON u.id=s.player_id
          WHERE m.status='complete' AND m.updated_at>=? GROUP BY s.player_id`).bind(since).all();
        const motmRows = await env.DB.prepare(`SELECT motm_player_id pid, COUNT(*) c FROM matches
          WHERE status='complete' AND updated_at>=? AND motm_player_id IS NOT NULL GROUP BY motm_player_id`).bind(since).all();
        const motmMap = {}; for (const r of motmRows.results) motmMap[r.pid] = r.c;
        const ranked = rows.results.map(r => ({ id: r.pid, name: r.name, jerseyNumber: r.jersey_number ?? null,
          hasPhoto: !!r.has_photo, matches: r.matches, runs: r.runs, wickets: r.wickets,
          fours: r.fours, sixes: r.sixes, motm: motmMap[r.pid] || 0,
          points: r.runs + r.wickets * 20 + (motmMap[r.pid] || 0) * 30 }))
          .filter(r => r.points > 0).sort((a, b) => b.points - a.points);
        return json({ weeklyBest: ranked[0] || null, top5: ranked.slice(0, 5), since });
      }
      const playerMatch = path.match(/^\/api\/players\/([\w-]+)$/);
      if (playerMatch) {
        const u = await env.DB.prepare('SELECT id,name,city,batting_hand,bowling_hand,bowling_style,role,batting_position,jersey_number,(photo IS NOT NULL) AS has_photo FROM users WHERE id=?').bind(playerMatch[1]).first();
        if (!u) return err('Player nahi mila', 404);
        // Purane match ki list — aakhri 10, apne run/wicket ke saath
        const past = await env.DB.prepare(`SELECT m.id,m.config,m.result,m.status,m.created_at,
            s.runs,s.balls,s.fours,s.sixes,s.out,s.wickets
          FROM player_match_stats s JOIN matches m ON m.id=s.match_id
          WHERE s.player_id=? ORDER BY m.created_at DESC LIMIT 10`).bind(u.id).all();
        const recentMatches = past.results.map(r => {
          let cfg = {}; try { cfg = JSON.parse(r.config); } catch {}
          return { matchId: r.id, teamA: cfg.teamA || '', teamB: cfg.teamB || '',
            result: r.result || '', status: r.status, createdAt: r.created_at,
            runs: r.runs, balls: r.balls, fours: r.fours, sixes: r.sixes, out: !!r.out, wickets: r.wickets };
        });
        const followers = await env.DB.prepare("SELECT COUNT(*) c FROM follows WHERE target_type='player' AND target_id=?").bind(u.id).first();
        const following = me ? !!(await env.DB.prepare("SELECT 1 x FROM follows WHERE follower_id=? AND target_type='player' AND target_id=?").bind(me.id, u.id).first()) : false;
        const { ranked } = await rankedPlayers(env);
        const myRankRow = ranked.find(pl => pl.id === u.id) || null;
        const holder = ranked[0] && ranked[0].points > 0 ? ranked[0] : null;
        return json({ player: publicUser(u), career: await career(env, u.id), recentMatches,
          blcAward: !!holder && holder.id === u.id,
          rank: myRankRow ? myRankRow.rank : null,
          points: myRankRow ? myRankRow.points : 0,
          totalPlayers: ranked.length,
          followers: followers.c, following });
      }

      // ---------- Matches ----------
      if (path === '/api/matches' && req.method === 'GET') {
        const rows = await env.DB.prepare("SELECT * FROM matches WHERE status NOT IN ('pending_approval','cancelled') ORDER BY updated_at DESC LIMIT 30").all();
        return json({ matches: rows.results.map(matchView) });
      }
      if (path === '/api/matches' && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        // Spam rok: ek khiladi ek din mein 15 se zyada match nahi (email hadd bachane ke liye)
        const dayMatches = await env.DB.prepare('SELECT COUNT(*) c FROM matches WHERE creator_id=? AND created_at>?')
          .bind(me.id, now() - 86400e3).first();
        if (dayMatches.c >= 15) return err('Aaj ke match ki hadd poori ho gayi (15). Kal phir match banao.', 429);
        const c = cleanMatchConfig(body.config);
        const all = [...c.teamAPlayers, ...c.teamBPlayers, c.teamA12thMan, c.teamB12thMan].filter(Boolean);
        if (new Set(all).size !== all.length) return err('Ek khiladi dono team mein nahi ho sakta');
        for (const pid of all) {
          if (!(await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(pid).first()))
            return err(`Player ID ${pid} nahi mili. Bina Player ID koi match mein add nahi hoga.`);
        }
        const id = uid('m_');
        const approvals = { [me.id]: 1 };
        let stage = body.stage || 'normal';
        let fixture = null;
        if (body.fixtureId) {
          fixture = await env.DB.prepare('SELECT * FROM tournament_fixtures WHERE id=?').bind(body.fixtureId).first();
          if (!fixture) return err('Fixture nahi mila', 404);
          if (fixture.match_id) return err('Is fixture ka match pehle se bana hai');
          stage = fixture.stage;
        }
        await env.DB.prepare(`INSERT INTO matches (id,creator_id,tournament_id,stage,config,events,status,approvals,created_at,updated_at)
          VALUES (?,?,?,?,?,'[]','pending_approval',?,?,?)`)
          .bind(id, me.id, body.tournamentId || fixture?.tournament_id || null, stage, JSON.stringify(c), JSON.stringify(approvals), now(), now()).run();
        if (fixture) await env.DB.prepare('UPDATE tournament_fixtures SET match_id=? WHERE id=?').bind(id, fixture.id).run();
        const needOtp = all.filter(pid => pid !== me.id);
        await createApprovalOtps(env, 'match_approval', id, needOtp,
          `${me.name} ne aapko "${c.teamA} vs ${c.teamB}" match mein add karna chaha hai.`);
        return json({ ok: true, matchId: id, message: 'Har khiladi ke email par approval OTP bheja gaya hai' });
      }
      const pdfRoute = path.match(/^\/api\/matches\/([\w-]+)\/scorecard\.pdf$/);
      if (pdfRoute && req.method === 'GET') {
        const row = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(pdfRoute[1]).first();
        if (!row || row.status === 'cancelled') return err('Match nahi mila', 404);
        const pdf = await scorecardPdf(env, row);
        return new Response(pdf, { headers: {
          'content-type': 'application/pdf',
          'content-disposition': `attachment; filename="bihar-cricket-scorecard-${row.id}.pdf"`,
          'cache-control': 'no-cache, must-revalidate',
        } });
      }
      // PIN approval ki ground photo — sirf match banane wala, scorer, captain ya khiladi khud dekhe
      const apPhotoRoute = path.match(/^\/api\/matches\/([\w-]+)\/approval-photo\/([\w-]+)$/);
      if (apPhotoRoute && req.method === 'GET') {
        if (!me) return err('Pehle login karo', 401);
        const mrow = await env.DB.prepare('SELECT creator_id,scorer_id,config FROM matches WHERE id=?').bind(apPhotoRoute[1]).first();
        if (!mrow) return err('Match nahi mila', 404);
        let mcfg = {}; try { mcfg = JSON.parse(mrow.config); } catch {}
        const allowed = [mrow.creator_id, mrow.scorer_id, mcfg.teamACaptain, mcfg.teamBCaptain, apPhotoRoute[2]];
        if (!allowed.includes(me.id)) return err('Ye photo sirf match banane wala, captain ya khiladi khud dekh sakta hai', 403);
        const rec = await env.DB.prepare('SELECT photo FROM approval_records WHERE ref_type=? AND ref_id=? AND player_id=?')
          .bind('match', apPhotoRoute[1], apPhotoRoute[2]).first();
        if (!rec || !rec.photo) return err('Ground photo nahi hai', 404);
        const mm = rec.photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
        if (!mm) return err('Ground photo nahi hai', 404);
        const bytes = Uint8Array.from(atob(mm[2]), c => c.charCodeAt(0));
        return new Response(bytes, { headers: { 'content-type': mm[1], 'cache-control': 'private, max-age=300' } });
      }
      // Match photo gallery — photo dekhna sabke liye, dalna match ke logon ke liye
      const photoRoute = path.match(/^\/api\/matches\/([\w-]+)\/photos(\/([\w-]+)\/delete)?$/);
      if (photoRoute) {
        const mrow = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(photoRoute[1]).first();
        if (!mrow) return err('Match nahi mila', 404);
        const mcfg = JSON.parse(mrow.config);
        const matchPeople = [mrow.creator_id, mrow.scorer_id, mcfg.teamACaptain, mcfg.teamBCaptain,
          ...mcfg.teamAPlayers, ...mcfg.teamBPlayers].filter(Boolean);
        if (!photoRoute[2] && req.method === 'GET') {
          const rows = await env.DB.prepare(`SELECT mp.id, mp.caption, mp.created_at, mp.uploader_id, u.name AS uploader_name
            FROM match_photos mp JOIN users u ON u.id=mp.uploader_id
            WHERE mp.match_id=? ORDER BY mp.created_at DESC LIMIT 30`).bind(mrow.id).all();
          return json({ photos: rows.results.map(r => ({ id: r.id, caption: r.caption || '',
            uploaderId: r.uploader_id, uploaderName: r.uploader_name, createdAt: r.created_at,
            canDelete: !!me && (me.id === r.uploader_id || me.id === mrow.creator_id || me.is_admin) })),
            canUpload: !!me && matchPeople.includes(me.id) });
        }
        if (!photoRoute[2] && req.method === 'POST') {
          if (!me) return err('Photo dalne ke liye pehle login karo', 401);
          if (!matchPeople.includes(me.id))
            return err('Photo sirf match banane wala, scorer, captain ya match ke khiladi dal sakte hain', 403);
          const count = await env.DB.prepare('SELECT COUNT(*) c FROM match_photos WHERE match_id=?').bind(mrow.id).first();
          if (count.c >= 30) return err('Ek match mein zyada se zyada 30 photo ho sakti hain');
          const dayCount = await env.DB.prepare('SELECT COUNT(*) c FROM match_photos WHERE uploader_id=? AND created_at>?')
            .bind(me.id, now() - 86400e3).first();
          if (dayCount.c >= 20) return err('Ek din mein 20 se zyada photo nahi dal sakte', 429);
          const photo = cleanPhoto(body.photo);
          if (!photo) return err('Photo chuno');
          const id = uid('mp_');
          await env.DB.prepare('INSERT INTO match_photos (id,match_id,uploader_id,photo,caption,created_at) VALUES (?,?,?,?,?,?)')
            .bind(id, mrow.id, me.id, photo, cleanText(body.caption, 80), now()).run();
          return json({ ok: true, photoId: id, message: 'Photo gallery mein jud gayi' });
        }
        if (photoRoute[2] && req.method === 'POST') {
          if (!me) return err('Pehle login karo', 401);
          const prow = await env.DB.prepare('SELECT * FROM match_photos WHERE id=? AND match_id=?').bind(photoRoute[3], mrow.id).first();
          if (!prow) return err('Photo nahi mili', 404);
          if (me.id !== prow.uploader_id && me.id !== mrow.creator_id && !me.is_admin)
            return err('Photo sirf dalne wala, match banane wala ya owner hata sakta hai', 403);
          await env.DB.prepare('DELETE FROM match_photos WHERE id=?').bind(prow.id).run();
          return json({ ok: true, message: 'Photo hata di' });
        }
        return err('Raasta nahi mila', 404);
      }
      const photoImgRoute = path.match(/^\/api\/match-photos\/([\w-]+)$/);
      if (photoImgRoute && req.method === 'GET') {
        const prow = await env.DB.prepare('SELECT photo FROM match_photos WHERE id=?').bind(photoImgRoute[1]).first();
        if (!prow) return err('Photo nahi mili', 404);
        const m = prow.photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
        if (!m) return err('Photo nahi mili', 404);
        const bytes = Uint8Array.from(atob(m[2]), ch => ch.charCodeAt(0));
        return new Response(bytes, { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=86400' } });
      }
      const mRoute = path.match(/^\/api\/matches\/([\w-]+)(\/(approve|approve-self|approve-pin|not-me|start|ball|undo|second-innings|next-innings|super-over|scorer|youtube|captains|resend-otp|band|cancel|wait))?$/);
      if (mRoute) {
        const row = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(mRoute[1]).first();
        if (!row) return err('Match nahi mila', 404);
        const action = mRoute[3];
        if (action === 'wait' && req.method === 'GET') {
          // Live viewer ke liye long-poll (26 Dec 2026): scorer ball dalte hi
          // viewer ko khabar mil jaye. Pehle viewer har 1.5 second mein
          // poochhta tha aur phir poora match dobara load karta tha — deri
          // 2-4 second padti thi. Ab server 20 second tak ruk kar score
          // badalte hi turant jawab deta hai; request bhi bahut kam padti
          // hain, isliye free limit par bojh nahi badhta.
          const since = Number(url.searchParams.get('since') || 0);
          let cur = row;
          const deadline = now() + 20000;
          while (cur.updated_at <= since && now() < deadline) {
            await new Promise(r => setTimeout(r, 400));
            const fresh = await env.DB.prepare('SELECT updated_at,status FROM matches WHERE id=?').bind(row.id).first();
            if (!fresh) break;
            cur = { ...cur, updated_at: fresh.updated_at, status: fresh.status };
          }
          return json({ changed: cur.updated_at > since, updatedAt: cur.updated_at, status: cur.status });
        }
        if (!action) {
          // Approval ki jaankari: kaise approve hua (email OTP / PIN / ek-tap),
          // aur kiska PIN set hai — taaki screen par dono raaste saaf dikhein.
          const view = matchView(row);
          const allIds = [...view.config.teamAPlayers, ...view.config.teamBPlayers,
            view.config.teamA12thMan, view.config.teamB12thMan].filter(Boolean);
          view.approvalInfo = await approvalInfoFor(env, 'match', row.id);
          view.pinSet = await pinSetFor(env, allIds);
          return json({ match: view }); // live dekhna bina account ke
        }
        const cfg = JSON.parse(row.config), approvals = JSON.parse(row.approvals);
        if (action === 'approve') {
          await verifyApprovalOtp(env, row.id, body.playerId, body.code);
          approvals[body.playerId] = 1;
          await recordApproval(env, 'match', row.id, body.playerId, 'email_otp', me?.id || null);
          await env.DB.prepare('UPDATE matches SET approvals=?,updated_at=? WHERE id=?').bind(JSON.stringify(approvals), now(), row.id).run();
          return json({ ok: true, approvals });
        }
        // PIN se approve — ground par khiladi ke paas phone na ho to woh captain /
        // match banane wale ke phone par khud apna 4-ank ka PIN dalega.
        // PIN sahi ho tabhi approval hoga. Saath mein ground ki photo bhi save ho sakti hai.
        if (action === 'approve-pin') {
          if (!me) return err('Pehle login karo', 401);
          const captains = [cfg.teamACaptain, cfg.teamBCaptain].filter(Boolean);
          if (me.id !== row.creator_id && me.id !== row.scorer_id && !captains.includes(me.id))
            return err('PIN approval sirf match banane wala, dusra scorer ya team captain ke phone se hoga', 403);
          if (row.status !== 'pending_approval') return err('Match pehle se shuru ho chuka hai');
          const pid = cleanText(body.playerId, 30);
          const all = [...cfg.teamAPlayers, ...cfg.teamBPlayers, cfg.teamA12thMan, cfg.teamB12thMan].filter(Boolean);
          if (!all.includes(pid)) return err('Ye khiladi is match mein nahi hai');
          if (approvals[pid]) return err('Ye khiladi pehle se approve kar chuka hai');
          if (!(await rateLimit(env, 'pin-approve:' + pid + ':' + clientIp(req), 10, 15 * 60e3)))
            return err('PIN ki bahut koshish ho gayi, thodi der baad try karo ya Email OTP use karo', 429);
          const player = await env.DB.prepare('SELECT id,name,email,pin_hash,pin_failed,pin_locked_until FROM users WHERE id=?').bind(pid).first();
          if (!player) return err(`Player ID ${pid} nahi mili. Bina Player ID koi add nahi hoga.`);
          await verifyPlayerPin(env, player, cleanPin(body.pin));
          const groundPhoto = cleanPhoto(body.photo);
          approvals[pid] = 1;
          await recordApproval(env, 'match', row.id, pid, 'pin', me.id, groundPhoto);
          await env.DB.prepare('UPDATE otps SET used=1 WHERE ref_id=? AND player_id=? AND used=0').bind(row.id, pid).run();
          await env.DB.prepare('UPDATE matches SET approvals=?,updated_at=? WHERE id=?').bind(JSON.stringify(approvals), now(), row.id).run();
          // Khiladi ko email par khabar — PIN approval ki pushti uske paas bhi rahe
          let emailSent = true;
          try {
            await sendEmail(env, player.email, 'Bihar Local Cricket Scoring — PIN Se Approval Ho Gaya',
              `Namaste ${player.name},\n\nAapko "${cfg.teamA} vs ${cfg.teamB}" match mein aapke PIN se ground par approve kiya gaya hai.\n\nAgar ye aap nahi the, to apne account mein profile khol kar "Ye Main Nahi Tha" wala button dabao — ye match aapke career record se hat jayega.\n\nApna PIN kisi ko mat batao.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
          } catch { emailSent = false; }
          return json({ ok: true, approvals, emailSent,
            message: emailSent ? 'PIN se approve ho gaya, khiladi ko email par khabar bhi gayi hai'
              : 'PIN se approve ho gaya (email khabar nahi ja payi)' });
        }
        // "Ye main nahi tha" — khiladi apne account se bole to match uske
        // career record se hat jayega aur match banane wale ko khabar jayegi.
        if (action === 'not-me') {
          if (!me) return err('Pehle login karo', 401);
          const all = [...cfg.teamAPlayers, ...cfg.teamBPlayers, cfg.teamA12thMan, cfg.teamB12thMan].filter(Boolean);
          if (!all.includes(me.id)) return err('Aap is match ke khiladi nahi ho', 403);
          if (row.creator_id === me.id) return err('Ye match aapne khud banaya hai, is par ye option nahi chalega');
          const already = await env.DB.prepare('SELECT 1 x FROM match_exclusions WHERE match_id=? AND player_id=?')
            .bind(row.id, me.id).first();
          if (already) return err('Ye match pehle se aapke record se hata hua hai');
          await env.DB.prepare('INSERT OR IGNORE INTO match_exclusions (match_id,player_id,created_at) VALUES (?,?,?)')
            .bind(row.id, me.id, now()).run();
          await env.DB.prepare('DELETE FROM player_match_stats WHERE match_id=? AND player_id=?')
            .bind(row.id, me.id).run();
          if (row.motm_player_id === me.id)
            await env.DB.prepare('UPDATE matches SET motm_player_id=NULL WHERE id=?').bind(row.id).run();
          await env.DB.prepare('UPDATE approval_records SET disputed=1 WHERE ref_type=? AND ref_id=? AND player_id=?')
            .bind('match', row.id, me.id).run();
          // Match abhi approval par atka hai to approval bhi hatao — match aage nahi badhega
          if (row.status === 'pending_approval' && approvals[me.id]) {
            delete approvals[me.id];
            await env.DB.prepare('UPDATE matches SET approvals=?,updated_at=? WHERE id=?')
              .bind(JSON.stringify(approvals), now(), row.id).run();
          }
          const creator = await env.DB.prepare('SELECT name,email FROM users WHERE id=?').bind(row.creator_id).first();
          if (creator) {
            try {
              await sendEmail(env, creator.email, 'Bihar Local Cricket Scoring — Khiladi Ne Match Se Mana Kiya',
                `Namaste ${creator.name},\n\n${me.name} (${me.id}) ne kaha hai ki woh "${cfg.teamA} vs ${cfg.teamB}" match mein nahi the. Ye match unke career record se hata diya gaya hai.\n\nAgar galti hui hai to khiladi se baat karke sahi khiladi ko uski Player ID aur approval ke saath jodo.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
            } catch { /* email na jaye to bhi record hatna pakka hai */ }
          }
          return json({ ok: true, message: 'Ye match aapke career record se hat gaya hai. Match banane wale ko khabar bhej di gayi hai.' });
        }
        // Ek tap approve — login khiladi apne account se approve kare, ye uski pehchan hai.
        // Email OTP wala raasta bhi waise hi chalta rahega (Affu ka niyam).
        if (action === 'approve-self') {
          if (!me) return err('Pehle login karo', 401);
          if (row.status !== 'pending_approval') return err('Match pehle se shuru ho chuka hai');
          const all = [...cfg.teamAPlayers, ...cfg.teamBPlayers, cfg.teamA12thMan, cfg.teamB12thMan].filter(Boolean);
          if (!all.includes(me.id)) return err('Aap is match ke khiladi nahi ho', 403);
          approvals[me.id] = 1;
          await recordApproval(env, 'match', row.id, me.id, 'self', me.id);
          await env.DB.prepare('UPDATE otps SET used=1 WHERE ref_id=? AND player_id=? AND used=0').bind(row.id, me.id).run();
          await env.DB.prepare('UPDATE matches SET approvals=?,updated_at=? WHERE id=?').bind(JSON.stringify(approvals), now(), row.id).run();
          return json({ ok: true, approvals, message: 'Approve ho gaya' });
        }
        if (action === 'resend-otp') {
          const pid = body.playerId;
          if (!me || (me.id !== row.creator_id && me.id !== pid))
            return err('OTP sirf match banane wala ya khiladi khud dobara manga sakta hai', 403);
          if (row.status !== 'pending_approval') return err('Match pehle se shuru ho chuka hai');
          if (approvals[pid]) return err('Ye khiladi pehle se approve kar chuka hai');
          const recent = await env.DB.prepare('SELECT created_at FROM otps WHERE ref_id=? AND player_id=? ORDER BY created_at DESC').bind(row.id, pid).first();
          if (recent && now() - recent.created_at < 60e3) return err('OTP abhi bheja gaya hai, ek minute baad dobara mangao');
          await createApprovalOtps(env, 'match_approval', row.id, [pid], `Match "${cfg.teamA} vs ${cfg.teamB}" ke liye approval OTP dobara bheja gaya hai.`);
          return json({ ok: true, message: 'OTP dobara bhej diya gaya hai' });
        }
        const isCreator = !!me && me.id === row.creator_id;
        const isScorer = !!me && !!row.scorer_id && me.id === row.scorer_id;
        // Dusra scorer tay karna / hatana — sirf match banane wala.
        // Scorer bhi Player ID wala asal khiladi hoga, har koi scoring nahi karega.
        if (action === 'scorer') {
          if (!isCreator) return err('Dusra scorer sirf match banane wala tay kar sakta hai', 403);
          if (['complete', 'band', 'cancelled'].includes(row.status))
            return err('Match khatam/band hai, ab scorer nahi badla ja sakta');
          const playerId = body.playerId ? cleanText(body.playerId, 30) : null;
          if (playerId) {
            if (playerId === row.creator_id) return err('Match banane wala pehle se scorer hai, dusra khiladi chuno');
            const scorer = await env.DB.prepare('SELECT id,name FROM users WHERE id=?').bind(playerId).first();
            if (!scorer) return err(`Player ID ${playerId} nahi mili. Bina Player ID koi scorer nahi banega.`);
            await env.DB.prepare('UPDATE matches SET scorer_id=?,updated_at=? WHERE id=?').bind(playerId, now(), row.id).run();
            const fresh = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
            return json({ ok: true, match: matchView(fresh), message: `${scorer.name} dusra scorer ban gaya hai` });
          }
          await env.DB.prepare('UPDATE matches SET scorer_id=NULL,updated_at=? WHERE id=?').bind(now(), row.id).run();
          const fresh = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
          return json({ ok: true, match: matchView(fresh), message: 'Dusra scorer hata diya gaya hai' });
        }
        // Dono team ke captain badalna — match shuru hone se pehle, sirf banane wala
        if (action === 'captains') {
          if (!isCreator) return err('Captain sirf match banane wala badal sakta hai', 403);
          if (row.status !== 'pending_approval')
            return err('Match shuru ho chuka hai, ab captain nahi badla ja sakta');
          cfg.teamACaptain = cleanCaptain(body.teamACaptain, cfg.teamAPlayers, 'Team A');
          cfg.teamBCaptain = cleanCaptain(body.teamBCaptain, cfg.teamBPlayers, 'Team B');
          await env.DB.prepare('UPDATE matches SET config=?,updated_at=? WHERE id=?')
            .bind(JSON.stringify(cfg), now(), row.id).run();
          const freshCap = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
          return json({ ok: true, match: matchView(freshCap), message: 'Dono team ke captain tay ho gaye hain' });
        }
        // YouTube live link lagana/hatana — sirf match banane wala ya tay dusra scorer.
        if (action === 'youtube') {
          if (!isCreator && !isScorer)
            return err('YouTube live link sirf match banane wala ya tay dusra scorer laga sakta hai', 403);
          if (row.status === 'cancelled') return err('Match cancel ho gaya hai');
          const youtubeUrl = cleanYoutubeUrl(body.url);
          await env.DB.prepare('UPDATE matches SET youtube_url=?,updated_at=? WHERE id=?')
            .bind(youtubeUrl, now(), row.id).run();
          const freshYt = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
          return json({ ok: true, match: matchView(freshYt),
            message: youtubeUrl ? 'YouTube live link lag gaya hai' : 'YouTube live link hata diya gaya hai' });
        }
        if (action === 'band' || action === 'cancel') {
          if (!isCreator) return err(action === 'band'
            ? 'Live sirf match banane wala band kar sakta hai'
            : 'Match sirf match banane wala cancel kar sakta hai', 403);
        } else if (!isCreator && !isScorer) {
          return err('Scoring sirf match banane wala ya tay dusra scorer kar sakta hai', 403);
        }
        // Match Cancel Karo — sirf match banane wala. Cancel matlab match radd:
        // live list aur ginati mein nahi dikhega, khiladiyon ke record mein nahi judega.
        if (action === 'cancel') {
          if (row.status === 'cancelled') return err('Match pehle se cancel hai');
          if (row.status === 'complete') return err('Match khatam ho chuka hai, cancel nahi ho sakta');
          await env.DB.prepare('DELETE FROM player_match_stats WHERE match_id=?').bind(row.id).run();
          await env.DB.prepare("DELETE FROM otps WHERE ref_id=?").bind(row.id).run();
          await env.DB.prepare("UPDATE matches SET status='cancelled',result='',winner=NULL,motm_player_id=NULL,updated_at=? WHERE id=?").bind(now(), row.id).run();
          return json({ ok: true, message: 'Match cancel ho gaya hai' });
        }
        // Live Band Karo — sirf match banane wala, sirf chalte hue match par
        if (action === 'band') {
          if (row.status === 'band') return err('Match pehle se band hai');
          if (row.status === 'complete') return err('Match khatam ho chuka hai, band karne ki zaroorat nahi');
          if (!['live', 'innings_break', 'super_over', 'super_over_break'].includes(row.status))
            return err('Match abhi shuru nahi hua hai, live band nahi ho sakta');
          await env.DB.prepare("UPDATE matches SET status='band',updated_at=? WHERE id=?").bind(now(), row.id).run();
          const freshBand = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
          return json({ ok: true, match: matchView(freshBand), message: 'Live band ho gaya hai' });
        }
        // Band match par dobara scoring bilkul nahi hogi
        if (row.status === 'band') return err('Match band ho gaya hai, ab scoring nahi hogi');
        if (row.status === 'cancelled') return err('Match cancel ho gaya hai, ab scoring nahi hogi');
        if (action === 'start') {
          if (row.status !== 'pending_approval') return err('Match pehle se shuru ho chuka hai');
          const all = [...cfg.teamAPlayers, ...cfg.teamBPlayers, cfg.teamA12thMan, cfg.teamB12thMan].filter(Boolean);
          const pending = all.filter(pid => !approvals[pid]);
          if (pending.length) return err(`Abhi ${pending.length} khiladiyon ka OTP approval baaki hai`);
          // Toss match banate waqt tay hua ho to wahi batting team pakki hai —
          // website toss, bahar ka toss, ya toss skip karke chuni team.
          cfg.battingFirst = battingFirstFromToss(cfg)
            || (['A', 'B'].includes(body.battingFirst) ? body.battingFirst : 'A');
          cfg.openers = body.openers; cfg.firstBowler = body.firstBowler;
          validateInningsPlayers(cfg, cfg.battingFirst, cfg.openers, cfg.firstBowler);
          replay(cfg, []); // validate
          await env.DB.prepare("UPDATE matches SET config=?,status='live',updated_at=? WHERE id=?").bind(JSON.stringify(cfg), now(), row.id).run();
          const fresh = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
          return json({ ok: true, match: matchView(fresh) });
        }
        const events = JSON.parse(row.events);
        const beforeState = replay(cfg, events);
        if (action === 'undo' && row.status === 'complete') {
          // Super Over ke aakhri faisle mein galti ho to undo se sudhaar ho sake.
          if (!beforeState.innings.some(inn => inn.phase === 'super'))
            return err('Match khatam ho chuka hai');
        } else if (!['live', 'innings_break', 'super_over', 'super_over_break'].includes(row.status)) {
          return err(row.status === 'complete' ? 'Match khatam ho chuka hai' : 'Match abhi shuru nahi hua hai');
        }
        if (action === 'ball') {
          const ev = body.event;
          const allowed = ['run', 'wide', 'noball', 'bye', 'legbye', 'wicket', 'new_batsman', 'new_bowler', 'retired', 'rain', 'new_pair', 'declare'];
          if (!ev || !allowed.includes(ev.type)) return err('Galat ball event hai');
          const inn = beforeState.innings[beforeState.current];
          const batIds = inn.battingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
          const bowlIds = inn.bowlingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
          if (ev.type === 'new_batsman' && !batIds.includes(ev.playerId)) return err('Naya batsman batting team ka khiladi hona chahiye');
          if (ev.type === 'new_bowler' && !bowlIds.includes(ev.playerId)) return err('Naya bowler bowling team ka khiladi hona chahiye');
          if (ev.type === 'new_pair' && (!Array.isArray(ev.playerIds) || !ev.playerIds.every(id => batIds.includes(id))))
            return err('Nayi jodi batting team ke khiladiyon ki honi chahiye');
          if (ev.fielderId && !bowlIds.includes(ev.fielderId)) return err('Fielder bowling team ka khiladi hona chahiye');
          if (ev.fielderName) ev.fielderName = cleanText(ev.fielderName, 40);
          if ('zone' in ev && (!Number.isInteger(ev.zone) || ev.zone < 0 || ev.zone > 7)) return err('Wagon Wheel ki disha sahi chuno');
          if (ev.type === 'retired' && ![inn.strikerId, inn.nonStrikerId].includes(ev.playerId))
            return err('Retired hone wala khiladi crease par nahi hai');
          if (ev.outPlayerId && ![inn.strikerId, inn.nonStrikerId].includes(ev.outPlayerId)) return err('Out hone wala khiladi crease par nahi hai');
          if ('runs' in ev && (!Number.isInteger(ev.runs) || ev.runs < 0 || ev.runs > 7)) return err('Run ki ginati sahi dalo');
          events.push(ev);
        }
        else if (action === 'undo') events.pop();
        else if (action === 'second-innings') {
          const battingTeam = beforeState.innings[0].bowlingTeam;
          validateInningsPlayers(cfg, battingTeam, body.openers, body.firstBowler);
          events.push({ type: 'start_second_innings', openers: body.openers, firstBowler: body.firstBowler });
        }
        else if (action === 'next-innings') {
          // Test Match: agli innings (follow-on ke saath ya bina)
          if (cfg.matchType !== 'test') return err('Agli innings wala raasta sirf Test Match ke liye hai');
          const prev = beforeState.innings[beforeState.current];
          const battingTeam = (beforeState.current === 1 && body.followOn) ? prev.battingTeam : prev.bowlingTeam;
          validateInningsPlayers(cfg, battingTeam, body.openers, body.firstBowler);
          events.push({ type: 'start_next_innings', openers: body.openers, firstBowler: body.firstBowler, followOn: !!body.followOn });
        }
        else if (action === 'super-over') {
          if (!['super_over', 'super_over_break'].includes(beforeState.status))
            return err('Abhi Super Over shuru nahi ho sakta');
          const prev = beforeState.innings[beforeState.current];
          const battingTeam = beforeState.status === 'super_over_break' ? prev.bowlingTeam : prev.battingTeam;
          validateInningsPlayers(cfg, battingTeam, body.openers, body.firstBowler);
          events.push({ type: 'start_super_over', openers: body.openers, firstBowler: body.firstBowler });
        }
        const state = replay(cfg, events); // galat event yahi ruk jayega
        // "Ye main nahi tha" wala khiladi Man of the Match bhi nahi banega
        let motmId = state.motm?.playerId || null;
        if (motmId && await env.DB.prepare('SELECT 1 x FROM match_exclusions WHERE match_id=? AND player_id=?')
          .bind(row.id, motmId).first()) motmId = null;
        await env.DB.prepare('UPDATE matches SET events=?,status=?,result=?,winner=?,motm_player_id=?,updated_at=? WHERE id=?')
          .bind(JSON.stringify(events), state.status, state.result || '', state.winner || null, motmId, now(), row.id).run();
        if (state.status === 'complete') await saveStats(env, row.id, cfg, state);
        else if (row.status === 'complete')
          await env.DB.prepare('DELETE FROM player_match_stats WHERE match_id=?').bind(row.id).run();
        const fresh = await env.DB.prepare('SELECT * FROM matches WHERE id=?').bind(row.id).first();
        return json({ ok: true, match: matchView(fresh) });
      }

      // ---------- Tournaments ----------
      if (path === '/api/tournaments' && req.method === 'GET') {
        const rows = await env.DB.prepare('SELECT * FROM tournaments ORDER BY created_at DESC LIMIT 30').all();
        return json({ tournaments: rows.results });
      }
      if (path === '/api/tournaments' && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        if (!body.name) return err('Tournament ka naam chahiye');
        const id = uid('t_');
        const format = ['league', 'group', 'playoff'].includes(body.format) ? body.format : 'league';
        await env.DB.prepare('INSERT INTO tournaments (id,creator_id,name,city,overs,created_at,format) VALUES (?,?,?,?,?,?,?)')
          .bind(id, me.id, body.name, body.city || '', body.overs || 10, now(), format).run();
        return json({ ok: true, tournamentId: id, format });
      }
      const tRoute = path.match(/^\/api\/tournaments\/([\w-]+)(\/(teams|approve-team|approve-team-self|approve-team-pin|resend-team-otp|captain|fixtures|bracket|finish|group))?$/);
      if (tRoute) {
        const t = await env.DB.prepare('SELECT * FROM tournaments WHERE id=?').bind(tRoute[1]).first();
        if (!t) return err('Tournament nahi mila', 404);
        const action = tRoute[3];
        if (!action) {
          const teams = await env.DB.prepare('SELECT * FROM tournament_teams WHERE tournament_id=?').bind(t.id).all();
          const ms = await env.DB.prepare('SELECT * FROM matches WHERE tournament_id=? ORDER BY created_at').bind(t.id).all();
          const lb = await env.DB.prepare(`SELECT s.player_id pid, COUNT(*) matches, COALESCE(SUM(s.runs),0) runs, COALESCE(SUM(s.wickets),0) wickets,
            u.name, u.jersey_number, (u.photo IS NOT NULL) AS has_photo
            FROM player_match_stats s JOIN matches m ON m.id=s.match_id JOIN users u ON u.id=s.player_id
            WHERE m.tournament_id=? GROUP BY s.player_id`).bind(t.id).all();
          const motmRows = await env.DB.prepare('SELECT motm_player_id pid, COUNT(*) c FROM matches WHERE tournament_id=? AND motm_player_id IS NOT NULL GROUP BY motm_player_id').bind(t.id).all();
          const motmMap = {}; for (const r of motmRows.results) motmMap[r.pid] = r.c;
          const leaderboard = lb.results.map(r => ({ id: r.pid, name: r.name, jerseyNumber: r.jersey_number ?? null,
            hasPhoto: !!r.has_photo, career: { matches: r.matches, runs: r.runs, wickets: r.wickets, motm: motmMap[r.pid] || 0 } }));
          const fx = await env.DB.prepare('SELECT * FROM tournament_fixtures WHERE tournament_id=? ORDER BY created_at').bind(t.id).all();
          const matchById = {}; for (const r of ms.results) matchById[r.id] = r;
          const teamById = {}; for (const tm of teams.results) teamById[tm.id] = tm;
          const fixtures = fx.results.map(f => ({ id: f.id, stage: f.stage, group: f.group_name || null, matchId: f.match_id,
            teamA: teamById[f.team_a_id] ? { id: f.team_a_id, name: teamById[f.team_a_id].team_name, logoId: teamById[f.team_a_id].logo_id, captainId: teamById[f.team_a_id].captain_id, playerIds: JSON.parse(teamById[f.team_a_id].player_ids) } : null,
            teamB: teamById[f.team_b_id] ? { id: f.team_b_id, name: teamById[f.team_b_id].team_name, logoId: teamById[f.team_b_id].logo_id, captainId: teamById[f.team_b_id].captain_id, playerIds: JSON.parse(teamById[f.team_b_id].player_ids) } : null,
            matchStatus: f.match_id && matchById[f.match_id] ? matchById[f.match_id].status : null,
            result: f.match_id && matchById[f.match_id] ? matchById[f.match_id].result : '' }));
          // Tournament MVP points — har complete match ke points jod kar
          const mvpTotals = {};
          for (const r of ms.results) {
            if (r.status !== 'complete') continue;
            try {
              const st2 = replay(JSON.parse(r.config), JSON.parse(r.events));
              for (const px of playerPoints(st2, JSON.parse(r.config)))
                mvpTotals[px.playerId] = (mvpTotals[px.playerId] || 0) + px.points;
            } catch {}
          }
          const nameMap = {};
          for (const l of leaderboard) nameMap[l.id] = l;
          const mvp = Object.entries(mvpTotals).sort((a, b) => b[1] - a[1]).slice(0, 5)
            .map(([pid, pts]) => ({ playerId: pid, points: Math.round(pts),
              name: nameMap[pid]?.name || pid, jerseyNumber: nameMap[pid]?.jerseyNumber ?? null,
              hasPhoto: !!nameMap[pid]?.hasPhoto }));
          const teamsOut = [];
          for (const tm of teams.results) {
            let pids = []; try { pids = JSON.parse(tm.player_ids); } catch {}
            teamsOut.push({ ...tm, approvalInfo: await approvalInfoFor(env, 'team', tm.id),
              pinSet: await pinSetFor(env, pids) });
          }
          const format = t.format || 'league';
          const groupTables = format === 'group' ? {
            A: pointsTable(teams.results, ms.results, { stages: ['group'], group: 'A' }),
            B: pointsTable(teams.results, ms.results, { stages: ['group'], group: 'B' }),
          } : null;
          return json({ tournament: t, format, teams: teamsOut, matches: ms.results.map(matchView),
            pointsTable: pointsTable(teams.results, ms.results, { stages: ['league', 'group', 'normal'] }),
            groupTables, leaderboard, fixtures, mvp });
        }
        if (action === 'teams') {
          if (!me) return err('Pehle login karo', 401);
          const ids = [...new Set((body.playerIds || []).map(String))];
          if (!ids.length) return err('Team mein kam se kam 1 khiladi jodo — captain usi mein se hoga');
          for (const pid of ids) if (!(await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(pid).first()))
            return err(`Player ID ${pid} nahi mili. Bina Player ID koi team mein add nahi hoga.`);
          const captainId = cleanCaptain(body.captainId, ids, 'Team');
          const id = uid('tt_');
          const groupName = (t.format === 'group' && ['A', 'B'].includes(body.groupName)) ? body.groupName : null;
          await env.DB.prepare(`INSERT INTO tournament_teams (id,tournament_id,captain_id,created_by,team_name,player_ids,approvals,created_at,logo_id,group_name)
            VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(id, t.id, captainId, me.id, body.teamName, JSON.stringify(ids), JSON.stringify({ [me.id]: 1 }), now(), cleanLogo(body.logoId), groupName).run();
          await createApprovalOtps(env, 'team_approval', id, ids.filter(pid => pid !== me.id),
            `${me.name} ne aapko tournament "${t.name}" ki team "${body.teamName}" mein add karna chaha hai.`);
          return json({ ok: true, teamId: id });
        }
        if (action === 'approve-team') {
          const team = await env.DB.prepare('SELECT * FROM tournament_teams WHERE id=?').bind(body.teamId).first();
          if (!team) return err('Team nahi mili', 404);
          await verifyApprovalOtp(env, team.id, body.playerId, body.code);
          const approvals = JSON.parse(team.approvals); approvals[body.playerId] = 1;
          await recordApproval(env, 'team', team.id, body.playerId, 'email_otp', me?.id || null);
          const all = JSON.parse(team.player_ids);
          const status = all.every(pid => approvals[pid]) ? 'approved' : 'pending_approval';
          await env.DB.prepare('UPDATE tournament_teams SET approvals=?,status=? WHERE id=?').bind(JSON.stringify(approvals), status, team.id).run();
          return json({ ok: true, status });
        }
        // PIN se tournament team approve — ground par phone na ho to captain ke phone par PIN
        if (action === 'approve-team-pin') {
          if (!me) return err('Pehle login karo', 401);
          const team = await env.DB.prepare('SELECT * FROM tournament_teams WHERE id=? AND tournament_id=?').bind(body.teamId, t.id).first();
          if (!team) return err('Team nahi mili', 404);
          if (me.id !== team.captain_id && me.id !== (team.created_by || team.captain_id) && me.id !== t.creator_id)
            return err('PIN approval sirf team captain, team jodne wala ya tournament banane wala ke phone se hoga', 403);
          const pid = cleanText(body.playerId, 30);
          const all = JSON.parse(team.player_ids);
          if (!all.includes(pid)) return err('Ye khiladi is team mein nahi hai');
          const approvals = JSON.parse(team.approvals);
          if (approvals[pid]) return err('Ye khiladi pehle se approve kar chuka hai');
          if (!(await rateLimit(env, 'pin-approve:' + pid + ':' + clientIp(req), 10, 15 * 60e3)))
            return err('PIN ki bahut koshish ho gayi, thodi der baad try karo ya Email OTP use karo', 429);
          const player = await env.DB.prepare('SELECT id,name,email,pin_hash,pin_failed,pin_locked_until FROM users WHERE id=?').bind(pid).first();
          if (!player) return err(`Player ID ${pid} nahi mili. Bina Player ID koi add nahi hoga.`);
          await verifyPlayerPin(env, player, cleanPin(body.pin));
          approvals[pid] = 1;
          await recordApproval(env, 'team', team.id, pid, 'pin', me.id, cleanPhoto(body.photo));
          await env.DB.prepare('UPDATE otps SET used=1 WHERE ref_id=? AND player_id=? AND used=0').bind(team.id, pid).run();
          const status = all.every(x => approvals[x]) ? 'approved' : 'pending_approval';
          await env.DB.prepare('UPDATE tournament_teams SET approvals=?,status=? WHERE id=?').bind(JSON.stringify(approvals), status, team.id).run();
          let emailSent = true;
          try {
            await sendEmail(env, player.email, 'Bihar Local Cricket Scoring — PIN Se Approval Ho Gaya',
              `Namaste ${player.name},\n\nAapko tournament "${t.name}" ki team "${team.team_name}" mein aapke PIN se ground par approve kiya gaya hai.\n\nAgar ye aap nahi the, to website owner se sampark karo aur apna PIN badal lo.\n\nApna PIN kisi ko mat batao.\n\n— Bihar Local Cricket Scoring (Founder & Owner: Affan Ansari)`);
          } catch { emailSent = false; }
          return json({ ok: true, status, emailSent,
            message: emailSent ? 'PIN se approve ho gaya, khiladi ko email par khabar bhi gayi hai'
              : 'PIN se approve ho gaya (email khabar nahi ja payi)' });
        }
        // Ek tap approve — login khiladi apne account se tournament team approve kare
        if (action === 'approve-team-self') {
          if (!me) return err('Pehle login karo', 401);
          const team = await env.DB.prepare('SELECT * FROM tournament_teams WHERE id=? AND tournament_id=?').bind(body.teamId, t.id).first();
          if (!team) return err('Team nahi mili', 404);
          const all = JSON.parse(team.player_ids);
          if (!all.includes(me.id)) return err('Aap is team ke khiladi nahi ho', 403);
          const approvals = JSON.parse(team.approvals); approvals[me.id] = 1;
          await recordApproval(env, 'team', team.id, me.id, 'self', me.id);
          const status = all.every(pid => approvals[pid]) ? 'approved' : 'pending_approval';
          await env.DB.prepare('UPDATE otps SET used=1 WHERE ref_id=? AND player_id=? AND used=0').bind(team.id, me.id).run();
          await env.DB.prepare('UPDATE tournament_teams SET approvals=?,status=? WHERE id=?').bind(JSON.stringify(approvals), status, team.id).run();
          return json({ ok: true, status, message: 'Approve ho gaya' });
        }
        if (action === 'resend-team-otp') {
          const team = await env.DB.prepare('SELECT * FROM tournament_teams WHERE id=? AND tournament_id=?').bind(body.teamId, t.id).first();
          if (!team) return err('Team nahi mili', 404);
          const pid = body.playerId;
          if (!me || (me.id !== team.captain_id && me.id !== (team.created_by || team.captain_id) && me.id !== pid))
            return err('OTP sirf team banane wala, captain ya khiladi khud dobara manga sakta hai', 403);
          const approvals = JSON.parse(team.approvals);
          if (approvals[pid]) return err('Ye khiladi pehle se approve kar chuka hai');
          const recent = await env.DB.prepare('SELECT created_at FROM otps WHERE ref_id=? AND player_id=? ORDER BY created_at DESC').bind(team.id, pid).first();
          if (recent && now() - recent.created_at < 60e3) return err('OTP abhi bheja gaya hai, ek minute baad dobara mangao');
          await createApprovalOtps(env, 'team_approval', team.id, [pid],
            `Tournament "${t.name}" ki team "${team.team_name}" ke liye approval OTP dobara bheja gaya hai.`);
          return json({ ok: true, message: 'OTP dobara bhej diya gaya hai' });
        }
        // Tournament team ka captain badalna — team jodne wala ya maujooda captain
        if (action === 'captain') {
          if (!me) return err('Pehle login karo', 401);
          const team = await env.DB.prepare('SELECT * FROM tournament_teams WHERE id=? AND tournament_id=?').bind(body.teamId, t.id).first();
          if (!team) return err('Team nahi mili', 404);
          if (me.id !== (team.created_by || team.captain_id) && me.id !== team.captain_id)
            return err('Captain sirf team jodne wala ya maujooda captain badal sakta hai', 403);
          const captainId = cleanCaptain(body.captainId, JSON.parse(team.player_ids), 'Team');
          await env.DB.prepare('UPDATE tournament_teams SET captain_id=? WHERE id=?').bind(captainId, team.id).run();
          return json({ ok: true, captainId, message: 'Captain badal gaya hai' });
        }
        // Group format: tournament banane wala team ko Group A/B mein rakhe
        if (action === 'group') {
          if (!me || me.id !== t.creator_id) return err('Sirf tournament banane wala group tay kar sakta hai', 403);
          if ((t.format || 'league') !== 'group') return err('Ye tournament group format mein nahi hai');
          const grp = ['A', 'B'].includes(body.groupName) ? body.groupName : null;
          if (!grp) return err('Group A ya B chuno');
          const team = await env.DB.prepare('SELECT id FROM tournament_teams WHERE id=? AND tournament_id=?').bind(body.teamId, t.id).first();
          if (!team) return err('Team nahi mili', 404);
          const fxCount = await env.DB.prepare('SELECT COUNT(*) c FROM tournament_fixtures WHERE tournament_id=?').bind(t.id).first();
          if (fxCount.c > 0) return err('Fixtures ban chuke hain, ab group nahi badlega');
          await env.DB.prepare('UPDATE tournament_teams SET group_name=? WHERE id=?').bind(grp, team.id).run();
          return json({ ok: true, message: `Team Group ${grp} mein chali gayi` });
        }
        // Fixtures apne aap — league/playoff: round robin; group: har group ke andar round robin
        if (action === 'fixtures') {
          if (!me || me.id !== t.creator_id) return err('Sirf tournament banane wala fixtures bana sakta hai', 403);
          const existing = await env.DB.prepare('SELECT COUNT(*) c FROM tournament_fixtures WHERE tournament_id=?').bind(t.id).first();
          if (existing.c > 0) return err('Fixtures pehle se bane hue hain');
          const teams = await env.DB.prepare("SELECT * FROM tournament_teams WHERE tournament_id=? AND status='approved' ORDER BY created_at").bind(t.id).all();
          const format = t.format || 'league';
          const stmt = env.DB.prepare('INSERT INTO tournament_fixtures (id,tournament_id,team_a_id,team_b_id,stage,created_at,group_name) VALUES (?,?,?,?,?,?,?)');
          const inserts = [];
          if (format === 'group') {
            if (teams.results.length < 4) return err('Group format ke liye kam se kam 4 pakki (approved) team chahiye — har group mein kam se kam 2');
            // Jinki group tay nahi, unhe ek-ek karke A/B mein baanto (barabar baant)
            let flip = teams.results.filter(tm => tm.group_name === 'A').length <= teams.results.filter(tm => tm.group_name === 'B').length ? 'A' : 'B';
            for (const tm of teams.results) {
              if (!['A', 'B'].includes(tm.group_name)) {
                tm.group_name = flip; flip = flip === 'A' ? 'B' : 'A';
                await env.DB.prepare('UPDATE tournament_teams SET group_name=? WHERE id=?').bind(tm.group_name, tm.id).run();
              }
            }
            for (const grp of ['A', 'B']) {
              const gt = teams.results.filter(tm => tm.group_name === grp);
              if (gt.length < 2) return err(`Group ${grp} mein kam se kam 2 team chahiye`);
              for (let i = 0; i < gt.length; i++)
                for (let j = i + 1; j < gt.length; j++)
                  inserts.push(stmt.bind(uid('fx_'), t.id, gt[i].id, gt[j].id, 'group', now() + inserts.length, grp));
            }
          } else {
            if (teams.results.length < 2) return err('Fixtures ke liye kam se kam 2 pakki (approved) team chahiye');
            for (let i = 0; i < teams.results.length; i++)
              for (let j = i + 1; j < teams.results.length; j++)
                inserts.push(stmt.bind(uid('fx_'), t.id, teams.results[i].id, teams.results[j].id, 'league', now() + inserts.length, null));
          }
          await env.DB.batch(inserts);
          return json({ ok: true, message: `${inserts.length} fixture ban gaye`, count: inserts.length });
        }
        // Bracket apne aap — format ke hisaab se:
        // league: top4 semi (1v4, 2v3) -> final
        // group: A1 v B2, B1 v A2 semi -> final
        // playoff (IPL jaisa): Qualifier 1 (1v2) + Eliminator (3v4) -> Qualifier 2 (Q1 haarne wala v Eliminator jeetne wala) -> Final
        if (action === 'bracket') {
          if (!me || me.id !== t.creator_id) return err('Sirf tournament banane wala bracket bana sakta hai', 403);
          const teams = await env.DB.prepare('SELECT * FROM tournament_teams WHERE tournament_id=?').bind(t.id).all();
          const ms = await env.DB.prepare('SELECT * FROM matches WHERE tournament_id=?').bind(t.id).all();
          const fx = await env.DB.prepare('SELECT * FROM tournament_fixtures WHERE tournament_id=? ORDER BY created_at').bind(t.id).all();
          const matchById = {}; for (const r of ms.results) matchById[r.id] = r;
          const teamByName = {}; for (const tm of teams.results) teamByName[tm.team_name] = tm;
          const format = t.format || 'league';
          const byStage = st => fx.results.filter(f => f.stage === st);
          const insertFx = async (aId, bId, stage) => {
            await env.DB.prepare('INSERT INTO tournament_fixtures (id,tournament_id,team_a_id,team_b_id,stage,created_at) VALUES (?,?,?,?,?,?)')
              .bind(uid('fx_'), t.id, aId, bId, stage, now()).run();
          };
          const winnerOf = f => {
            const m = f.match_id && matchById[f.match_id];
            if (!m || m.status !== 'complete') return null;
            if (m.winner === 'tie' || !m.winner) return 'tie';
            return m.winner === 'A' ? f.team_a_id : f.team_b_id;
          };
          const loserOf = f => {
            const w = winnerOf(f);
            if (!w || w === 'tie') return w;
            return w === f.team_a_id ? f.team_b_id : f.team_a_id;
          };
          const stageLabel = { semi: 'Semi-final', qualifier1: 'Qualifier 1', eliminator: 'Eliminator', qualifier2: 'Qualifier 2', final: 'Final' };
          if (byStage('final').length) return err('Final fixture pehle se bana hai');

          if (format === 'playoff') {
            const q1 = byStage('qualifier1')[0], elim = byStage('eliminator')[0], q2 = byStage('qualifier2')[0];
            if (!q1 && !elim) {
              const league = byStage('league');
              if (!league.length) return err('Pehle league fixtures banao');
              const pending = league.filter(f => !f.match_id || matchById[f.match_id]?.status !== 'complete');
              if (pending.length) return err(`Abhi ${pending.length} league match baaki hain, sab khatam hone par playoff banega`);
              const table = pointsTable(teams.results, ms.results, { stages: ['league', 'normal'] });
              if (table.length < 4) return err('Qualifier–Eliminator playoff ke liye kam se kam 4 team chahiye');
              const top4 = table.slice(0, 4).map(r => teamByName[r.team]);
              if (top4.some(tm => !tm)) return err('Points table ki team nahi mili');
              await insertFx(top4[0].id, top4[1].id, 'qualifier1');
              await insertFx(top4[2].id, top4[3].id, 'eliminator');
              return json({ ok: true, message: 'Playoff ban gaya: Qualifier 1 (1 vs 2) aur Eliminator (3 vs 4)' });
            }
            if (!q2) {
              const q1Loser = loserOf(q1), elimWinner = winnerOf(elim);
              if (!q1Loser || !elimWinner) return err('Qualifier 1 aur Eliminator ke match abhi baaki hain, khatam hone par Qualifier 2 banega');
              if (q1Loser === 'tie' || elimWinner === 'tie') return err('Playoff match tie ho gaya hai — aage ke liye dobara match khelo');
              await insertFx(q1Loser, elimWinner, 'qualifier2');
              return json({ ok: true, message: 'Qualifier 2 ban gaya: Qualifier 1 haarne wala vs Eliminator jeetne wala' });
            }
            const q1Winner = winnerOf(q1), q2Winner = winnerOf(q2);
            if (!q1Winner || !q2Winner) return err('Qualifier 2 ka match abhi baaki hai, khatam hone par Final banega');
            if (q1Winner === 'tie' || q2Winner === 'tie') return err('Playoff match tie ho gaya hai — final ke liye dobara match khelo');
            await insertFx(q1Winner, q2Winner, 'final');
            return json({ ok: true, message: 'Final ban gaya — Qualifier 1 jeetne wala vs Qualifier 2 jeetne wala' });
          }

          const semis = byStage('semi');
          if (!semis.length) {
            if (format === 'group') {
              const groupFx = byStage('group');
              if (!groupFx.length) return err('Pehle group fixtures banao');
              const pending = groupFx.filter(f => !f.match_id || matchById[f.match_id]?.status !== 'complete');
              if (pending.length) return err(`Abhi ${pending.length} group match baaki hain, sab khatam hone par semi-final banega`);
              const tableA = pointsTable(teams.results, ms.results, { stages: ['group'], group: 'A' });
              const tableB = pointsTable(teams.results, ms.results, { stages: ['group'], group: 'B' });
              if (tableA.length < 2 || tableB.length < 2) return err('Semi-final ke liye har group mein kam se kam 2 team chahiye');
              const a1 = teamByName[tableA[0].team], a2 = teamByName[tableA[1].team];
              const b1 = teamByName[tableB[0].team], b2 = teamByName[tableB[1].team];
              if (!a1 || !a2 || !b1 || !b2) return err('Points table ki team nahi mili');
              await insertFx(a1.id, b2.id, 'semi');
              await insertFx(b1.id, a2.id, 'semi');
              return json({ ok: true, message: 'Semi-final ban gaya: Group A Number 1 vs Group B Number 2, aur Group B Number 1 vs Group A Number 2' });
            }
            const league = byStage('league');
            if (!league.length) return err('Pehle league fixtures banao');
            const pending = league.filter(f => !f.match_id || matchById[f.match_id]?.status !== 'complete');
            if (pending.length) return err(`Abhi ${pending.length} league match baaki hain, sab khatam hone par semi-final banega`);
            const table = pointsTable(teams.results, ms.results, { stages: ['league', 'normal'] });
            if (table.length < 4) return err('Semi-final ke liye kam se kam 4 team chahiye');
            const top4 = table.slice(0, 4).map(r => teamByName[r.team]);
            if (top4.some(tm => !tm)) return err('Points table ki team nahi mili');
            await insertFx(top4[0].id, top4[3].id, 'semi');
            await insertFx(top4[1].id, top4[2].id, 'semi');
            return json({ ok: true, message: 'Semi-final ban gaya: 1 vs 4 aur 2 vs 3' });
          }
          const winners = [];
          for (const f of semis) {
            const w = winnerOf(f);
            if (!w) return err('Semi-final match abhi baaki hain, khatam hone par final banega');
            if (w === 'tie') return err('Semi-final tie ho gaya hai — final ke liye dobara match khelo');
            winners.push(w);
          }
          await insertFx(winners[0], winners[1], 'final');
          return json({ ok: true, message: 'Final ban gaya — dono semi-final jeetne wale aamne-saamne' });
        }
        if (action === 'finish') {
          if (!me || me.id !== t.creator_id) return err('Sirf tournament banane wala khatam kar sakta hai', 403);
          const ms = await env.DB.prepare("SELECT * FROM matches WHERE tournament_id=? AND status='complete'").bind(t.id).all();
          const totals = {};
          for (const r of ms.results) {
            const cfg = JSON.parse(r.config), state = replay(cfg, JSON.parse(r.events));
            for (const p of playerPoints(state, cfg)) totals[p.playerId] = (totals[p.playerId] || 0) + p.points;
          }
          const mots = Object.entries(totals).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
          await env.DB.prepare("UPDATE tournaments SET status='complete',mots_player_id=? WHERE id=?").bind(mots, t.id).run();
          return json({ ok: true, motsPlayerId: mots });
        }
      }
      // ---------- Meri Team (save ki hui team, sirf apni) ----------
      if (path === '/api/my/teams' && req.method === 'GET') {
        if (!me) return err('Pehle login karo', 401);
        const rows = await env.DB.prepare('SELECT * FROM teams WHERE owner_id=? ORDER BY updated_at DESC').bind(me.id).all();
        return json({ teams: await Promise.all(rows.results.map(r => teamView(env, r))) });
      }
      if (path === '/api/my/teams' && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        const name = String(body.name || '').trim().slice(0, 40);
        if (name.length < 2) return err('Team ka naam likho (kam se kam 2 akshar)');
        const count = await env.DB.prepare('SELECT COUNT(*) c FROM teams WHERE owner_id=?').bind(me.id).first();
        if (count.c >= 10) return err('Zyada se zyada 10 team save ho sakti hain, purani team mitao');
        const playerIds = await cleanTeamPlayers(env, me.id, body.playerIds || []);
        const captainId = cleanCaptain(body.captainId, playerIds, 'Team');
        const id = uid('team_');
        await env.DB.prepare('INSERT INTO teams (id,owner_id,captain_id,name,city,logo_id,logo_photo,player_ids,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
          .bind(id, me.id, captainId, name, String(body.city || '').trim().slice(0, 40), cleanLogo(body.logoId) || 'logo-01', cleanPhoto(body.logoPhoto), JSON.stringify(playerIds), now(), now()).run();
        const row = await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();
        return json({ ok: true, team: await teamView(env, row) });
      }
      const teamRoute = path.match(/^\/api\/my\/teams\/([\w-]+)(\/(delete))?$/);
      if (teamRoute && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        const row = await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(teamRoute[1]).first();
        if (!row) return err('Team nahi mili', 404);
        if (row.owner_id !== me.id) return err('Ye team aapki nahi hai, sirf apni team badal/mita sakte ho', 403);
        if (teamRoute[3] === 'delete') {
          await env.DB.prepare('DELETE FROM teams WHERE id=?').bind(row.id).run();
          return json({ ok: true, message: 'Team mita di gayi' });
        }
        const name = String(body.name || row.name).trim().slice(0, 40);
        if (name.length < 2) return err('Team ka naam likho (kam se kam 2 akshar)');
        const playerIds = await cleanTeamPlayers(env, me.id, body.playerIds || JSON.parse(row.player_ids));
        // Captain badalna team malik ke haath mein hai; purana captain team se
        // hat gaya ho to naya captain pehla khiladi ban jayega
        const captainId = cleanCaptain('captainId' in body ? body.captainId
          : (playerIds.includes(row.captain_id) ? row.captain_id : ''), playerIds, 'Team');
        const logoPhoto = 'logoPhoto' in body ? cleanPhoto(body.logoPhoto) : row.logo_photo;
        const city = 'city' in body ? String(body.city || '').trim().slice(0, 40) : (row.city || '');
        await env.DB.prepare('UPDATE teams SET name=?,city=?,logo_id=?,logo_photo=?,player_ids=?,captain_id=?,updated_at=? WHERE id=?')
          .bind(name, city, cleanLogo(body.logoId) || row.logo_id, logoPhoto, JSON.stringify(playerIds), captainId, now(), row.id).run();
        const fresh = await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(row.id).first();
        return json({ ok: true, team: await teamView(env, fresh) });
      }
      // ---------- Follow (khiladi / team) ----------
      if (path === '/api/follow' && req.method === 'POST') {
        if (!me) return err('Follow karne ke liye pehle login karo', 401);
        const type = body.targetType, targetId = cleanText(body.targetId, 60);
        if (!['player', 'team'].includes(type) || !targetId) return err('Kise follow karna hai, sahi chuno');
        if (type === 'player') {
          if (targetId === me.id) return err('Khud ko follow nahi kar sakte');
          if (!(await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(targetId).first())) return err('Khiladi nahi mila', 404);
        } else if (!(await env.DB.prepare('SELECT id FROM teams WHERE id=?').bind(targetId).first())) return err('Team nahi mili', 404);
        const existing = await env.DB.prepare('SELECT 1 x FROM follows WHERE follower_id=? AND target_type=? AND target_id=?')
          .bind(me.id, type, targetId).first();
        if (existing) {
          await env.DB.prepare('DELETE FROM follows WHERE follower_id=? AND target_type=? AND target_id=?').bind(me.id, type, targetId).run();
        } else {
          await env.DB.prepare('INSERT INTO follows (follower_id,target_type,target_id,created_at) VALUES (?,?,?,?)')
            .bind(me.id, type, targetId, now()).run();
        }
        const c = await env.DB.prepare('SELECT COUNT(*) c FROM follows WHERE target_type=? AND target_id=?').bind(type, targetId).first();
        return json({ ok: true, following: !existing, followers: c.c,
          message: existing ? 'Follow hata diya' : 'Follow ho gaya — match shuru hote hi ghanti mein khabar milegi' });
      }
      if (path === '/api/my/follows' && req.method === 'GET') {
        if (!me) return err('Pehle login karo', 401);
        const rows = await env.DB.prepare('SELECT target_type,target_id,created_at FROM follows WHERE follower_id=? ORDER BY created_at DESC').bind(me.id).all();
        return json({ follows: rows.results });
      }
      // ---------- Aane wale match ki ghoshna ----------
      if (path === '/api/announcements' && req.method === 'GET') {
        const rows = await env.DB.prepare('SELECT a.*, u.name AS creator_name FROM announcements a JOIN users u ON u.id=a.creator_id ORDER BY a.match_datetime ASC, a.created_at DESC LIMIT 30').all();
        return json({ announcements: rows.results.map(r => ({ id: r.id, creatorId: r.creator_id, creatorName: r.creator_name,
          teamA: r.team_a, teamB: r.team_b, venue: r.venue, matchDateTime: r.match_datetime,
          overs: r.overs, note: r.note, createdAt: r.created_at })) });
      }
      if (path === '/api/announcements' && req.method === 'POST') {
        if (!me) return err('Ghoshna karne ke liye pehle login karo', 401);
        const teamA = cleanText(body.teamA, 40), teamB = cleanText(body.teamB, 40);
        if (teamA.length < 2 || teamB.length < 2) return err('Dono team ke naam likho');
        const dt = cleanText(body.matchDateTime, 30);
        if (dt && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dt)) return err('Match ki tareekh aur samay sahi chuno');
        const overs = Math.round(Number(body.overs)) || 10;
        if (overs < 1 || overs > 50) return err('Overs 1 se 50 ke beech rakho');
        const dayCount = await env.DB.prepare('SELECT COUNT(*) c FROM announcements WHERE creator_id=? AND created_at>?')
          .bind(me.id, now() - 86400e3).first();
        if (dayCount.c >= 5) return err('Ek din mein 5 se zyada ghoshna nahi ho sakti', 429);
        const id = uid('an_');
        await env.DB.prepare('INSERT INTO announcements (id,creator_id,team_a,team_b,venue,match_datetime,overs,note,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
          .bind(id, me.id, teamA, teamB, cleanText(body.venue, 80), dt, overs, cleanText(body.note, 140), now()).run();
        return json({ ok: true, announcementId: id, message: 'Match ki ghoshna ho gayi — homepage par sabko dikhegi' });
      }
      const annRoute = path.match(/^\/api\/announcements\/([\w-]+)\/delete$/);
      if (annRoute && req.method === 'POST') {
        if (!me) return err('Pehle login karo', 401);
        const row = await env.DB.prepare('SELECT creator_id FROM announcements WHERE id=?').bind(annRoute[1]).first();
        if (!row) return err('Ghoshna nahi mili', 404);
        if (row.creator_id !== me.id && !me.is_admin) return err('Ye ghoshna sirf banane wala hata sakta hai', 403);
        await env.DB.prepare('DELETE FROM announcements WHERE id=?').bind(annRoute[1]).run();
        return json({ ok: true, message: 'Ghoshna hata di' });
      }
      // ---------- Mera data backup / export (sirf apna, login se) ----------
      if (path === '/api/my/export' && req.method === 'GET') {
        if (!me) return err('Pehle login karo', 401);
        const myTeams = await env.DB.prepare('SELECT * FROM teams WHERE owner_id=?').bind(me.id).all();
        const myMatches = await env.DB.prepare('SELECT id,status,result,config,created_at FROM matches WHERE creator_id=? ORDER BY created_at DESC LIMIT 100').bind(me.id).all();
        const myStats = await env.DB.prepare(`SELECT s.*, m.result FROM player_match_stats s JOIN matches m ON m.id=s.match_id
          WHERE s.player_id=? ORDER BY m.created_at DESC LIMIT 200`).bind(me.id).all();
        const myFollows = await env.DB.prepare('SELECT target_type,target_id FROM follows WHERE follower_id=?').bind(me.id).all();
        const data = {
          website: 'Bihar Local Cricket Scoring', owner: 'Affan Ansari',
          exportDate: new Date(now()).toISOString(),
          profile: { ...publicUser(me), email: me.email },
          career: await career(env, me.id),
          myTeams: myTeams.results.map(r => ({ id: r.id, name: r.name, city: r.city || '', logoId: r.logo_id, captainId: r.captain_id || null, playerIds: JSON.parse(r.player_ids || '[]') })),
          myMatches: myMatches.results.map(r => { let c = {}; try { c = JSON.parse(r.config); } catch {}
            return { id: r.id, status: r.status, result: r.result, teamA: c.teamA, teamB: c.teamB, venue: c.venue || '', matchDateTime: c.matchDateTime || '' }; }),
          matchStats: myStats.results,
          follows: myFollows.results,
        };
        return new Response(JSON.stringify(data, null, 2), { headers: {
          'content-type': 'application/json; charset=utf-8',
          'content-disposition': `attachment; filename="bihar-cricket-mmera-data-${me.id}.json"`.replace('mmera', 'mera'),
          'cache-control': 'no-cache, must-revalidate' } });
      }
      if (path === '/api/my/pending') {
        if (!me) return err('Pehle login karo', 401);
        const rows = await env.DB.prepare('SELECT ref_id,purpose,expires_at FROM otps WHERE player_id=? AND used=0 AND expires_at>?').bind(me.id, now()).all();
        return json({ pending: rows.results });
      }
      // Ghanti notification — login khiladi ko dikhe kahan approve karna hai
      if (path === '/api/my/notifications' && req.method === 'GET') {
        if (!me) return err('Pehle login karo', 401);
        const items = [];
        const nameOf = async id => (await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(id).first())?.name || id;
        // Mere approve karne wale match
        const pendingMatches = await env.DB.prepare("SELECT * FROM matches WHERE status='pending_approval' ORDER BY created_at DESC LIMIT 50").all();
        for (const row of pendingMatches.results) {
          const cfg = JSON.parse(row.config), approvals = JSON.parse(row.approvals);
          const all = [...cfg.teamAPlayers, ...cfg.teamBPlayers];
          if (all.includes(me.id) && !approvals[me.id]) {
            items.push({ type: 'match_approval', matchId: row.id,
              title: `${cfg.teamA} vs ${cfg.teamB}`, byName: await nameOf(row.creator_id),
              createdAt: row.created_at });
          } else if (row.creator_id === me.id) {
            const waiting = all.filter(pid => !approvals[pid]).length;
            if (waiting) items.push({ type: 'match_waiting', matchId: row.id,
              title: `${cfg.teamA} vs ${cfg.teamB}`, waiting, createdAt: row.created_at });
          }
        }
        // Mujhe dusra scorer banaya gaya hai
        const scorerMatches = await env.DB.prepare(
          "SELECT * FROM matches WHERE scorer_id=? AND status IN ('pending_approval','live','innings_break','super_over','super_over_break') ORDER BY updated_at DESC LIMIT 20")
          .bind(me.id).all();
        for (const row of scorerMatches.results) {
          const cfg = JSON.parse(row.config);
          items.push({ type: 'scorer_assigned', matchId: row.id,
            title: `${cfg.teamA} vs ${cfg.teamB}`, byName: await nameOf(row.creator_id),
            createdAt: row.updated_at });
        }
        // Mere approve karne wali tournament team
        const pendingTeams = await env.DB.prepare("SELECT tt.*, t.name AS tournament_name FROM tournament_teams tt JOIN tournaments t ON t.id=tt.tournament_id WHERE tt.status='pending_approval' ORDER BY tt.created_at DESC LIMIT 50").all();
        for (const team of pendingTeams.results) {
          const all = JSON.parse(team.player_ids), approvals = JSON.parse(team.approvals);
          if (all.includes(me.id) && !approvals[me.id]) {
            items.push({ type: 'team_approval', tournamentId: team.tournament_id, teamId: team.id,
              title: team.team_name, tournamentName: team.tournament_name,
              byName: await nameOf(team.captain_id), createdAt: team.created_at });
          }
        }
        // Follow kiye khiladi/team ka match live ya ghoshna — ghanti mein khabar
        try {
          const myFollows = await env.DB.prepare('SELECT target_type,target_id FROM follows WHERE follower_id=?').bind(me.id).all();
          if (myFollows.results.length) {
            const followPlayers = new Set(myFollows.results.filter(f => f.target_type === 'player').map(f => f.target_id));
            const followTeams = myFollows.results.filter(f => f.target_type === 'team').map(f => f.target_id);
            const teamNames = {};
            for (const tid of followTeams) {
              const tr = await env.DB.prepare('SELECT name FROM teams WHERE id=?').bind(tid).first();
              if (tr) teamNames[tid] = tr.name.trim().toLowerCase();
            }
            const liveRows = await env.DB.prepare(
              "SELECT * FROM matches WHERE status IN ('live','innings_break','super_over','super_over_break') ORDER BY updated_at DESC LIMIT 30").all();
            for (const row of liveRows.results) {
              const cfg = JSON.parse(row.config);
              const all = [...cfg.teamAPlayers, ...cfg.teamBPlayers];
              const hitPlayer = all.find(pid => followPlayers.has(pid));
              const hitTeam = followTeams.find(tid => cfg.teamALogo === 'photo:' + tid || cfg.teamBLogo === 'photo:' + tid
                || (cfg.teamA || '').trim().toLowerCase() === teamNames[tid]
                || (cfg.teamB || '').trim().toLowerCase() === teamNames[tid]);
              if (hitPlayer || hitTeam) items.push({ type: 'follow_match', matchId: row.id,
                title: `${cfg.teamA} vs ${cfg.teamB}`,
                byName: hitPlayer ? await nameOf(hitPlayer) : (cfg.teamA || ''),
                createdAt: row.updated_at });
            }
            const annRows = await env.DB.prepare('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 30').all();
            for (const a of annRows.results) {
              const hitTeam = followTeams.find(tid => (a.team_a || '').trim().toLowerCase() === teamNames[tid]
                || (a.team_b || '').trim().toLowerCase() === teamNames[tid]);
              if (followPlayers.has(a.creator_id) || hitTeam) items.push({ type: 'follow_announcement',
                title: `${a.team_a} vs ${a.team_b}`, venue: a.venue, matchDateTime: a.match_datetime,
                byName: await nameOf(a.creator_id), createdAt: a.created_at });
            }
          }
        } catch { /* follow khabar na aaye to baaki notification na ruke */ }
        items.sort((a, b) => b.createdAt - a.createdAt);
        return json({ notifications: items, count: items.filter(i => !['match_waiting', 'follow_match', 'follow_announcement'].includes(i.type)).length });
      }
      return err('Raasta nahi mila', 404);
    } catch (e) { return err(e.message || 'Kuch galat ho gaya', 400); }
  },
};

async function saveStats(env, matchId, cfg, state) {
  await env.DB.prepare('DELETE FROM player_match_stats WHERE match_id=?').bind(matchId).run();
  // "Ye main nahi tha" wala khiladi career record mein dobara kabhi nahi judega
  const exclRows = await env.DB.prepare('SELECT player_id FROM match_exclusions WHERE match_id=?').bind(matchId).all();
  const excluded = new Set(exclRows.results.map(r => r.player_id));
  const agg = {};
  const get = id => agg[id] ??= { runs: 0, balls: 0, fours: 0, sixes: 0, out: 0, dismissals: 0, wickets: 0, conceded: 0, bowled: 0 };
  for (const pid of [...cfg.teamAPlayers, ...cfg.teamBPlayers]) get(pid);
  state.innings.filter(inn => (inn.phase || 'main') === 'main').forEach(inn => {
    for (const [id, b] of Object.entries(inn.batting)) { const a = get(id); a.runs += b.runs; a.balls += b.balls; a.fours += b.fours; a.sixes += b.sixes; a.out += b.out ? 1 : 0; a.dismissals += b.dismissals || 0; }
    for (const [id, bw] of Object.entries(inn.bowling)) { const a = get(id); a.wickets += bw.wickets; a.conceded += bw.runs; a.bowled += bw.balls; }
  });
  const stmt = env.DB.prepare(`INSERT INTO player_match_stats (match_id,player_id,runs,balls,fours,sixes,out,wickets,runs_conceded,balls_bowled,dismissals)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const inserts = Object.entries(agg).filter(([id]) => !excluded.has(id))
    .map(([id, a]) => stmt.bind(matchId, id, a.runs, a.balls, a.fours, a.sixes, a.out, a.wickets, a.conceded, a.bowled, a.dismissals));
  if (inserts.length) await env.DB.batch(inserts);
}

function pointsTable(teams, matchRows, opts = {}) {
  // opts.stages: sirf in stage ke match gino (league/group). opts.group: sirf us group ki team.
  const list = opts.group ? teams.filter(t => (t.group_name || '') === opts.group) : teams;
  const table = {};
  for (const t of list) table[t.team_name] = { team: t.team_name, teamId: t.id, group: t.group_name || null, logoId: t.logo_id || null, played: 0, won: 0, lost: 0, tied: 0, points: 0, runsFor: 0, ballsFor: 0, runsAgainst: 0, ballsAgainst: 0 };
  for (const r of matchRows) {
    if (r.status !== 'complete') continue;
    if (opts.stages && !opts.stages.includes(r.stage || 'league')) continue;
    const cfg = JSON.parse(r.config);
    if (!table[cfg.teamA] || !table[cfg.teamB]) continue;
    const state = replay(cfg, JSON.parse(r.events));
    const mains = state.innings.filter(i => (i.phase || 'main') === 'main');
    if (mains.length < 2) continue;
    const A = table[cfg.teamA], B = table[cfg.teamB];
    A.played++; B.played++;
    // NRR: saari main innings ke kul run/ball (Test/Pair mein bhi hisaab sahi rahe)
    const maxBalls = cfg.matchType === 'pair' ? (cfg.playersPerTeam / 2) * cfg.overs * 6
      : cfg.matchType === 'hundred' ? 100 : cfg.overs * 6;
    for (const inn of mains) {
      const batT = inn.battingTeam === 'A' ? A : B, bowlT = inn.battingTeam === 'A' ? B : A;
      const balls = (cfg.matchType !== 'pair' && inn.wickets >= cfg.playersPerTeam - 1) ? maxBalls : inn.legalBalls;
      batT.runsFor += inn.runs; batT.ballsFor += balls;
      bowlT.runsAgainst += inn.runs; bowlT.ballsAgainst += balls;
    }
    if (r.winner === 'tie' || !r.winner) { A.tied++; B.tied++; A.points++; B.points++; }
    else { const w = r.winner === 'A' ? A : B, l = r.winner === 'A' ? B : A; w.won++; w.points += 2; l.lost++; }
  }
  return Object.values(table).map(t => ({ ...t, nrr: +(((t.runsFor / Math.max(t.ballsFor, 1)) - (t.runsAgainst / Math.max(t.ballsAgainst, 1))) * 6).toFixed(3) }))
    .sort((a, b) => b.points - a.points || b.nrr - a.nrr);
}
