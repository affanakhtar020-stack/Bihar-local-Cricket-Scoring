// Bihar Local Cricket Scoring — baaki page (notification, admin, poster, team, tournament, privacy)

// Dusra scorer panel (match page)
function scorerPanel(m, isCreator) {
  const current = m.scorerId
    ? `<div class="scorerline">✍️ Dusra scorer: <strong>${pname(m.scorerId)}</strong> <span class="chip">${esc(m.scorerId)}</span></div>`
    : '<div class="scorerline muted">✍️ Dusra scorer abhi tay nahi hai.</div>';
  if (!isCreator || ['complete', 'band', 'cancelled'].includes(m.status)) return current;
  const players = [...new Set([...m.config.teamAPlayers, ...m.config.teamBPlayers])]
    .filter(pid => pid !== m.creatorId);
  return `<section class="card scorerpanel"><h3>✍️ Dusra Scorer Tay Karo</h3>
    <p class="muted">Tumhara phone band ho jaye to ye khiladi scoring jaari rakhega. Scoring sirf tum aur tay dusra scorer kar sakte ho — har koi nahi.</p>
    ${current}
    <label for="scorer-select">Match ke khiladiyon mein se chuno</label>
    <div class="row"><select id="scorer-select">
      <option value="">— Dusra scorer chuno —</option>
      ${players.map(pid => `<option value="${pid}"${pid === m.scorerId ? ' selected' : ''}>${esc((playerInfo[pid] || {}).name || pid)} (${esc(pid)})</option>`).join('')}
    </select><button type="button" class="btn" style="flex:0" onclick="assignScorer('${m.id}',document.getElementById('scorer-select').value)">Tay Karo</button></div>
    <label for="scorer-search">Ya kisi aur khiladi ko naam / Player ID se dhundho</label>
    <div class="row"><input id="scorer-search" placeholder="Naam ya Player ID"><button type="button" class="btn ghost" style="flex:0" onclick="searchScorer('${m.id}')">Dhundho</button></div>
    <div id="scorer-results"></div>
    ${m.scorerId ? `<button type="button" class="btn ghost" onclick="assignScorer('${m.id}',null)">Dusra Scorer Hatao</button>` : ''}
  </section>`;
}
async function assignScorer(matchId, playerId) {
  if (playerId === '') { toast('Pehle dusra scorer chuno'); return; }
  try {
    const d = await post(`/api/matches/${matchId}/scorer`, { playerId });
    toast(d.message || 'Dusra scorer tay ho gaya');
    viewMatch(matchId);
  } catch (e) { toast(e.message); }
}
async function searchScorer(matchId) {
  const q = document.getElementById('scorer-search').value;
  try {
    const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
    document.getElementById('scorer-results').innerHTML = players.map(pl =>
      `<div class="switch"><span class="playerline">${avatar(pl)}<span>${nameJersey(pl)} <span class="chip">${esc(pl.id)}</span></span></span>
       <button type="button" class="btn ghost" onclick="assignScorer('${matchId}','${pl.id}')">Scorer Banao</button></div>`).join('')
      || '<p class="muted">Nahi mila. Bina Player ID koi scorer nahi banega.</p>';
  } catch (e) { toast(e.message); }
}


// Privacy/Help page
function viewPrivacyHelp(section) {
  app.innerHTML = `<div class="privacyhelp">
  <section class="card" id="privacy-section">
    <h2>🔒 Privacy — Tumhara Data Surakshit Hai</h2>
    <p>Bihar Local Cricket Scoring par tumhara data sirf cricket scoring, khiladi profile aur match record ke liye rakha jata hai. Data becha nahi jata.</p>
    <h3>Hum kya jaankari rakhte hain?</h3>
    <ul>
      <li>Naam, email, Player ID, gaon/sheher, jersey number, batting/bowling style aur DP photo — jo tum khud profile mein dalte ho.</li>
      <li>Match ka score, team, ground, tareekh-samay, toss aur khiladiyon ka performance record.</li>
      <li>Login suraksha ke liye session cookie. Ye cookie tumhe login rakhti hai.</li>
    </ul>
    <h3>Kya sabko dikhta hai?</h3>
    <ul>
      <li>Khiladi ka naam, Player ID, DP, jersey number, team aur match performance public dikh sakta hai, taaki log live score aur record dekh sakein.</li>
      <li><strong>Email address public nahi dikhta.</strong> Password bhi kabhi public nahi dikhta.</li>
      <li>Password, OTP aur 4-ank ka PIN asal roop mein save nahi hote — surakshit hash mein rakhe jate hain. PIN kabhi kisi ko dikhta nahi.</li>
    </ul>
    <h3>Email aur OTP kyun aata hai?</h3>
    <p>Account pakka karne, match/team mein judne ki ijazat lene aur password badalne ke liye email par OTP bheja jata hai. Email bhejne ke liye Brevo service ka istemal hota hai. <strong>OTP, password ya PIN kisi ko mat batao</strong> — website wala bhi kabhi nahi mangega. Ground par phone na ho to khiladi captain ke phone par khud apna PIN daal kar match approve kar sakta hai; PIN approval par khiladi ko email par khabar jati hai.</p>
    <h3>Tumhari ijazat sabse pehle</h3>
    <ul>
      <li>Bina Player ID koi khiladi match mein add nahi hota.</li>
      <li>Match ya team mein judne se pehle khiladi ko email OTP, ek-tap ya apne 4-ank ke PIN se approve karna padta hai. Galat PIN baar-baar dalne par PIN wala raasta kuch der band ho jata hai.</li>
      <li>Koi match khiladi ka na ho to woh apni profile se "Ye Main Nahi Tha" bol sakta hai — woh match uske career record se hat jayega.</li>
      <li>Scoring sirf match banane wala ya uska tay dusra scorer kar sakta hai.</li>
      <li>Galat ya nakli profile/match website owner hata sakta hai, taaki sabka record saaf rahe.</li>
    </ul>
    <p class="muted">Founder &amp; Owner: Affan Ansari, Gaya (Bihar). Ye seva abhi sabke liye FREE hai.</p>
  </section>
  <section class="card" id="help-section">
    <h2>❓ Help — Website Kaise Use Karein?</h2>
    <ol>
      <li><strong>Free account banao:</strong> naam aur email dalo, email par aaya OTP dal kar account pakka karo. Tumhe apni Player ID milegi.</li>
      <li><strong>Profile sajao:</strong> DP photo, jersey number (ek baar choose karne ke baad pakka), batting/bowling style dalo.</li>
      <li><strong>Team banao:</strong> Meri Team mein khiladiyon ko naam ya Player ID se dhundh kar jodo. Ek sticker logo kitni bhi team laga sakti hai.</li>
      <li><strong>Captain chuno:</strong> team banate waqt aur har match mein dono team ka captain khiladiyon mein se chuno — captain ke naam ke paas sunehra gol C badge dikhega. Team malik baad mein captain badal bhi sakta hai.</li>
      <li><strong>Match banao:</strong> dono team, overs, ground, tareekh-samay aur rules chuno. Toss teen tareeke se ho sakta hai — website mein coin toss, bahar hue toss ka result dalna, ya toss skip karke batting team chunna.</li>
      <li><strong>Approval:</strong> har khiladi email OTP, login karke ek tap mein, ya ground par apne 4-ank ke PIN se approve karega, tab match shuru hoga. PIN profile se set hota hai — phone ground par na ho tab bhi match nahi rukega.</li>
      <li><strong>Scoring:</strong> bade button dabao ya bol kar score karo. Wide, no-ball, bye, wicket, catch/run-out sab hai. Net chala jaye to ball phone mein save ho jati hai aur net aate hi jud jati hai.</li>
      <li><strong>Dusra scorer:</strong> match banane wala kisi aur khiladi ko scoring de sakta hai, taaki phone band ho jaye to match na atke.</li>
      <li><strong>Super Over:</strong> match tie ho jaye to 1 over ka Super Over hoga — zyada se zyada 2 wicket. Phir bhi tie ho to ek aur Super Over.</li>
      <li><strong>YouTube Live:</strong> match banane wala ya dusra scorer match page par YouTube live ka link lagaye, to score ke saath live video aur video ke neeche patla scorecard dikhega. Wahi card overlay link se stream app (OBS aadi) mein laga kar YouTube video par bhi dikhaya ja sakta hai.</li>
      <li><strong>Share aur PDF:</strong> live link WhatsApp par bhejo, result poster banao, ya scorecard PDF download karo.</li>
      <li><strong>Top Ranking Player:</strong> Khiladi page par ya upar kone wale 3 dot (⋮) menu mein "Top Ranking Player" dabao — poori website ke saare khiladi ek list mein Rank 1, 2, 3… dikhenge (points: run + wicket × 20 + Man of the Match × 30). Login kiya ho to "Aapka Rank" bhi saaf dikhega.</li>
      <li><strong>BLC Award:</strong> poori website mein sabse best performance wala khiladi Number 1 hota hai (points: run + wicket × 20 + Man of the Match × 30) aur BLC Award ki trophy wala badge uske profile, ranking, search aur scorecard mein naam ke saath lagta hai. Jaise hi koi aur aage nikalta hai, badge apne aap uske paas chala jata hai. Homepage par "BLC Award" card dabakar abhi ka Number 1 aur mahine ke award dekho.</li>
      <li><strong>Naye feature:</strong> Retired Hurt/Out, substitute fielder ka naam, Wagon Wheel (chauka kahan gaya), Worm graph, MVP points, profile badges, baarish par overs kam karke naya target, khiladi/team ko Follow, aane wale match ki ghoshna, tournament poster aur apna data backup — sab free hai.</li>
      <li><strong>Phone par app:</strong> Home screen par icon lagao — Android par Install/Add to Home screen, iPhone par Safari Share → Add to Home Screen.</li>
    </ol>
    <a class="toprankbtn ytchannelcard" href="https://www.youtube.com/@BiharLocalCricketScoring" target="_blank" rel="noopener"
      aria-label="Samajh Na Aaye To Video Dekho — Bihar Local Cricket Scoring YouTube channel kholo">
      <span class="ytplay" aria-hidden="true"><span class="ytplay-tri"></span></span>
      <span class="grow"><b>Samajh Na Aaye To Video Dekho</b><br>
      <small>Bihar Local Cricket Scoring — @BiharLocalCricketScoring<br>Episode 1 se 9 tak har feature video mein samjhaya hai</small></span>
      <span style="flex:0 0 auto;background:linear-gradient(180deg,#FF2A2A,#D90000);color:#fff;font-size:12px;font-weight:800;border-radius:999px;padding:7px 11px;white-space:nowrap">▶ Channel Kholo</span></a>
    <div class="row">
      <a class="btn" href="#/player-banao">👤 Player Banao — Free</a>
      <a class="btn ghost" href="#/new-match">Match Banao</a>
      <a class="btn ghost" href="#/">Home</a>
    </div>
  </section>
  </div>`;
  // 3 dot menu se Help/Privacy dabaye to seedha wahi hissa dikhe
  if (section === 'help' || section === 'privacy')
    document.getElementById(section + '-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function viewNotifications() {
  if (!me) { app.innerHTML = '<div class="card">Notification dekhne ke liye pehle <a href="#/login">login</a> karo.</div>'; return; }
  const { notifications } = await api('/api/my/notifications');
  const card = n => {
    if (n.type === 'follow_match') return `<div class="card notifcard"><span style="font-size:24px">🔴</span>
      <div class="grow"><h3>Follow wala match LIVE hai</h3>
      <div class="muted"><strong>${esc(n.title)}</strong> — jise tum follow karte ho uska match chal raha hai.</div>
      <div class="notif-actions"><a class="btn" href="#/match/${n.matchId}">Live Score Dekho</a></div></div></div>`;
    if (n.type === 'follow_announcement') return `<div class="card notifcard"><span style="font-size:24px">📣</span>
      <div class="grow"><h3>Aane wala match</h3>
      <div class="muted"><strong>${esc(n.title)}</strong>${n.matchDateTime ? ' • ' + esc(formatMatchDateTime(n.matchDateTime)) : ''}${n.venue ? ' • 📍 ' + esc(n.venue) : ''}</div></div></div>`;
    if (n.type === 'scorer_assigned') return `<div class="card notifcard"><span style="font-size:24px">✍️</span>
      <div class="grow"><h3>Tum dusre scorer ho</h3>
      <div class="muted"><strong>${esc(n.title)}</strong> — ${esc(n.byName)} ne tumhe scoring ki zimmedari di hai. Unka phone band ho jaye to tum scoring jaari rakh sakte ho.</div>
      <div class="notif-actions"><a class="btn" href="#/match/${n.matchId}">Match kholo aur scoring karo</a></div></div></div>`;
    if (n.type === 'match_approval') return `<div class="card notifcard"><span style="font-size:24px">🏏</span>
      <div class="grow"><h3>${esc(n.title)}</h3>
      <div class="muted">${esc(n.byName)} ne aapko is match mein add karna chaha hai. Approve karoge tabhi aap match mein judoge.</div>
      <div class="notif-actions"><button class="btn ok" onclick="approveMatchSelf('${n.matchId}',true)">✓ Ek Tap Mein Approve Karo</button>
      <a class="btn ghost" href="#/match/${n.matchId}">Match Dekho</a></div>
      <p class="approve-note">Email par OTP bhi gaya hai — chaaho to match khol kar OTP dal kar bhi approve kar sakte ho.</p></div></div>`;
    if (n.type === 'team_approval') return `<div class="card notifcard"><span style="font-size:24px">🏆</span>
      <div class="grow"><h3>${esc(n.title)}</h3>
      <div class="muted">${esc(n.byName)} ne aapko tournament "${esc(n.tournamentName)}" ki is team mein add karna chaha hai.</div>
      <div class="notif-actions"><button class="btn ok" onclick="approveTeamSelf('${n.tournamentId}','${n.teamId}',true)">✓ Ek Tap Mein Approve Karo</button>
      <a class="btn ghost" href="#/tournament/${n.tournamentId}">Tournament Dekho</a></div>
      <p class="approve-note">Email par OTP bhi gaya hai — chaaho to OTP dal kar bhi approve kar sakte ho.</p></div></div>`;
    return `<div class="card notifcard"><span style="font-size:24px">⏳</span>
      <div class="grow"><h3>${esc(n.title)}</h3>
      <div class="muted">Aapke match mein ${n.waiting} khiladiyon ka approval baaki hai. Match khol kar OTP dobara bhej sakte ho.</div>
      <div class="notif-actions"><a class="btn" href="#/match/${n.matchId}">Match Kholo</a></div></div></div>`;
  };
  app.innerHTML = `<h2>🔔 Notification</h2>` + (notifications.length ? notifications.map(card).join('')
    : '<div class="card muted">Abhi koi notification nahi hai. Koi aapko match ya team mein add karega to yahan dikhega aur ek tap mein approve kar sakoge.</div>');
  updateBellBadge();
}
async function approveMatchSelf(matchId, fromNotif) {
  try { await post(`/api/matches/${matchId}/approve-self`, {}); toast('Approve ho gaya!'); updateBellBadge();
    if (fromNotif) viewNotifications(); else viewMatch(matchId); }
  catch (e) { toast(e.message); }
}
async function approveTeamSelf(tournamentId, teamId, fromNotif) {
  try { await post(`/api/tournaments/${tournamentId}/approve-team-self`, { teamId }); toast('Approve ho gaya!'); updateBellBadge();
    if (fromNotif) viewNotifications(); else viewTournament(tournamentId); }
  catch (e) { toast(e.message); }
}
async function resendMatchOtp(matchId, pid) {
  try { const d = await post(`/api/matches/${matchId}/resend-otp`, { playerId: pid }); toast(d.message); }
  catch (e) { toast(e.message); }
}
// ---------- Admin Panel (sirf owner Affan Ansari ko dikhega) ----------
async function viewAdmin() {
  if (!me || !me.isAdmin) { app.innerHTML = '<div class="card">Ye page sirf website owner ke liye hai.</div>'; return; }
  app.innerHTML = '<div class="card">Admin panel khul raha hai…</div>';
  let d;
  try { d = await api('/api/admin/overview'); } catch (e) { app.innerHTML = `<div class="card">${esc(e.message)}</div>`; return; }
  const dt = ts => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  app.innerHTML = `
  <div class="card"><h2>👑 Admin Panel</h2>
    <p class="muted">Owner: Affan Ansari — galat account, team, match ya tournament yahan se hata sakte ho. Hataane par wapas nahi aayega.</p>
    <div class="grid3">
      <div class="stat"><strong>${d.counts.players}</strong><span>Khiladi</span></div>
      <div class="stat"><strong>${d.counts.matches}</strong><span>Match</span></div>
      <div class="stat"><strong>${d.counts.teams}</strong><span>Team</span></div>
      <div class="stat"><strong>${d.counts.tournaments}</strong><span>Tournament</span></div>
    </div></div>
  <div class="card"><h3>Khiladi (${d.users.length})</h3>
    ${d.users.map(u => `<div class="switch"><span><strong>${esc(u.name)}</strong>${u.jersey_number ? ' #' + u.jersey_number : ''}${u.is_admin ? ' 👑 Owner' : ''}<br>
      <span class="muted">${u.id} • ${esc(u.email)} • ${esc(u.city || '')} • ${dt(u.created_at)}</span></span>
      ${u.is_admin ? '' : `<button class="btn danger" onclick="adminDelete('delete-user','${u.id}','${esc(u.name)} ka account')">Hatao</button>`}</div>`).join('') || '<p class="muted">Koi khiladi nahi</p>'}
  </div>
  <div class="card"><h3>Match (${d.matches.length})</h3>
    ${d.matches.map(m => `<div class="switch"><span><a href="#/match/${m.id}"><strong>${esc(m.teamA)} vs ${esc(m.teamB)}</strong></a><br>
      <span class="muted">${m.status}${m.result ? ' • ' + esc(m.result) : ''} • ${dt(m.createdAt)}</span></span>
      <button class="btn danger" onclick="adminDelete('delete-match','${m.id}','ye match')">Hatao</button></div>`).join('') || '<p class="muted">Koi match nahi</p>'}
  </div>
  <div class="card"><h3>Team (${d.teams.length})</h3>
    ${d.teams.map(t => `<div class="switch"><span><strong>${esc(t.name)}</strong><br><span class="muted">Banane wala: ${t.owner_id} • ${dt(t.created_at)}</span></span>
      <button class="btn danger" onclick="adminDelete('delete-team','${t.id}','${esc(t.name)} team')">Hatao</button></div>`).join('') || '<p class="muted">Koi team nahi</p>'}
  </div>
  <div class="card"><h3>Tournament (${d.tournaments.length})</h3>
    ${d.tournaments.map(t => `<div class="switch"><span><a href="#/tournament/${t.id}"><strong>${esc(t.name)}</strong></a><br>
      <span class="muted">${esc(t.city || '')} • ${t.status} • ${dt(t.created_at)}</span></span>
      <button class="btn danger" onclick="adminDelete('delete-tournament','${t.id}','${esc(t.name)} tournament')">Hatao</button></div>`).join('') || '<p class="muted">Koi tournament nahi</p>'}
  </div>`;
}
async function adminDelete(kind, id, label) {
  if (!confirm(`Pakka ${label} hata dun? Ye wapas nahi aayega.`)) return;
  const key = { 'delete-user': 'playerId', 'delete-team': 'teamId', 'delete-match': 'matchId', 'delete-tournament': 'tournamentId' }[kind];
  try { const d = await post('/api/admin/' + kind, { [key]: id }); toast(d.message); viewAdmin(); }
  catch (e) { toast(e.message); }
}
async function resendTeamOtp(tournamentId, teamId, pid) {
  try { const d = await post(`/api/tournaments/${tournamentId}/resend-team-otp`, { teamId, playerId: pid }); toast(d.message); }
  catch (e) { toast(e.message); }
}
const overs = b => `${Math.floor(b/6)}.${b%6}`;
function formatMatchDateTime(value) {
  const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return '';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let hh = Number(m[4]); const ap = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12;
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}, ${hh}:${m[5]} ${ap}`;
}
function tossText(cfg) {
  const t = cfg?.toss;
  if (!t) return '';
  const name = side => side === 'A' ? cfg.teamA : cfg.teamB;
  if (t.mode === 'skip') return `Toss skip — ${name(t.battingFirst)} pehle batting karegi`;
  return `${t.mode === 'website' ? 'Website toss' : 'Bahar toss'}: ${name(t.winner)} toss jeeta, ${t.decision === 'bat' ? 'batting' : 'bowling'} chuna`;
}
function battingFirstFromToss(cfg) {
  const t = cfg?.toss;
  if (!t) return null;
  if (t.mode === 'skip') return t.battingFirst;
  return t.decision === 'bat' ? t.winner : (t.winner === 'A' ? 'B' : 'A');
}
function matchMetaText(cfg) {
  const type = cfg.matchType ? matchTypeLabelHi(cfg) : '';
  const off = cfg.officials || {};
  return [type,
    cfg.city ? cfg.city : '',
    cfg.venue ? `Ground: ${cfg.venue}` : '',
    cfg.matchDateTime ? formatMatchDateTime(cfg.matchDateTime) : '',
    cfg.ball ? cfg.ball + ' ball' : '',
    cfg.pitchType ? cfg.pitchType + ' pitch' : '',
    cfg.powerplayOvers ? `Powerplay pehle ${cfg.powerplayOvers} over` : '',
    off.umpires ? 'Umpire: ' + off.umpires : '',
    tossText(cfg)].filter(Boolean).join(' • ');
}
function matchMetaHtml(cfg) {
  const text = matchMetaText(cfg);
  return text ? `<div class="matchmeta">📍 ${esc(text)}</div>` : '';
}
function scoreLine(m) {
  if (!m.state) return '<span class="muted">Approval baaki hai</span>';
  const inn = m.state.innings[m.state.current];
  const team = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const maxOvers = m.config.matchType === 'hundred' && inn.phase !== 'super' ? '100 ball' : (inn.maxBalls ? inn.maxBalls / 6 : m.config.overs);
  const target = inn.phase === 'super'
    ? (inn.superPart === 2 ? m.state.superTarget : null)
    : m.config.matchType === 'pair' ? null
    : m.config.matchType === 'test' ? (m.state.current === 3 ? m.state.target : null)
    : (m.state.current === 1 ? m.state.target : null);
  return `<strong>${inn.phase === 'super' ? 'Super Over — ' : ''}${esc(team)} ${inn.runs}/${inn.wickets}</strong> <span class="muted">(${overs(inn.legalBalls)}/${maxOvers} over)</span>` +
    (target ? ` <span class="muted">Target ${target}</span>` : '');
}
const statusLabel = s => ({ live: 'LIVE', innings_break: 'Innings Break', super_over: 'Super Over', super_over_break: 'Super Over Break', complete: 'Khatam', band: 'Band', pending_approval: 'Approval Baaki' })[s] || s;
function matchCard(m) {
  return `<div class="card"><div class="row"><div><strong>${teamLogo(m.config.teamALogo, 'small')} ${esc(m.config.teamA)} vs ${teamLogo(m.config.teamBLogo, 'small')} ${esc(m.config.teamB)}</strong>
    <div>${scoreLine(m)}</div>${matchMetaHtml(m.config)}<div class="muted">${esc(m.result || (m.status === 'band' ? 'Match band ho gaya hai' : ''))}</div></div>
    <div style="flex:0">${m.status === 'live' ? '<span class="livebadge">LIVE</span>' : `<span class="chip">${esc(statusLabel(m.status))}</span>`}
    <div style="margin-top:8px"><a class="btn ghost" href="#/match/${m.id}">${['live','innings_break','super_over','super_over_break'].includes(m.status) ? 'Live Dekho' : 'Scorecard Dekho'}</a>
    <button type="button" class="btn ghost" style="margin-top:6px" onclick="whatsappShareMatch('${m.id}')">💬 WhatsApp Score</button></div></div></div></div>`;
}

const HP_TROPHY = `<svg viewBox="0 0 120 150" aria-hidden="true"><defs>
  <linearGradient id="hpgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A3"/><stop offset=".45" stop-color="#FFC93C"/><stop offset=".75" stop-color="#E8890C"/><stop offset="1" stop-color="#B35E00"/></linearGradient></defs>
  <path d="M28 18h64v26a32 32 0 0 1-64 0z" fill="url(#hpgold)"/>
  <path d="M28 26H12a20 20 0 0 0 22 20M92 26h16a20 20 0 0 1-22 20" stroke="url(#hpgold)" stroke-width="9" fill="none"/>
  <ellipse cx="60" cy="18" rx="32" ry="6" fill="#FFF3C4"/>
  <path d="M52 74h16l4 22H48z" fill="url(#hpgold)"/>
  <rect x="38" y="96" width="44" height="10" rx="3" fill="#8A5A12"/>
  <rect x="28" y="106" width="64" height="26" rx="4" fill="#14100A" stroke="#FFC93C" stroke-width="2"/>
  <rect x="46" y="113" width="28" height="12" rx="2" fill="url(#hpgold)"/>
  <g fill="#3A2403"><circle cx="60" cy="34" r="5"/><path d="M60 39l-3 14 7 10 3-2-5-9 4-8 9-6-2-4-10 5z"/><path d="M66 34l14-12 3 3-13 13z"/></g>
  <path d="M34 24q-4 22 8 36" stroke="rgba(255,255,255,.75)" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
const HP_BATBALL = `<img src="/logo.png?v=20261225-37-blc-award" alt="Bihar Local Cricket logo" width="92" height="92">`;
function homeMatchRow(m) {
  const inn = m.state ? m.state.innings[m.state.current] : null;
  const score = inn ? `${inn.runs}/${inn.wickets} <small>(${overs(inn.legalBalls)} Ov)</small>` : '<small>Approval baaki</small>';
  return `<a class="hp-match" href="#/match/${m.id}">
    <span class="hp-mteam">${teamLogo(m.config.teamALogo, 'big')}<b>${esc(m.config.teamA)}</b></span>
    <span class="hp-vs">VS</span>
    <span class="hp-mteam">${teamLogo(m.config.teamBLogo, 'big')}<b>${esc(m.config.teamB)}</b></span>
    <span class="hp-mscore"><span class="hp-livescore">${m.status === 'live' ? 'Live Score' : esc(statusLabel(m.status))}</span><b>${score}</b>
    <small>${esc(m.result || '')}</small></span></a>`;
}

// ---------- Result / Live poster card (WhatsApp par photo ke saath share) ----------
async function sharePoster(matchId) {
  try {
    toast('Poster ban raha hai…');
    const { match: m } = await api('/api/matches/' + matchId);
    await loadNames([...m.config.teamAPlayers, ...m.config.teamBPlayers]);
    const blob = await makePoster(m);
    const file = new File([blob], 'bihar-cricket-result.png', { type: 'image/png' });
    const text = `${m.config.teamA} vs ${m.config.teamB}${m.result ? ' — ' + m.result : ' — Live score dekho'}\n${location.href}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Bihar Local Cricket Scoring', text });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'bihar-cricket-result.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      navigator.clipboard?.writeText(location.href);
      toast('Poster download ho gaya aur link copy ho gaya — WhatsApp par dono bhej do');
    }
  } catch (e) { if (e.name !== 'AbortError') toast('Poster nahi bana: ' + e.message); }
}
async function makePoster(m) {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0D1B36'); grad.addColorStop(1, '#070D1B');
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#FFCC25'; x.lineWidth = 10; x.strokeRect(28, 28, W - 56, H - 56);
  x.textAlign = 'center';
  x.fillStyle = '#FFCC25'; x.font = '900 54px Arial';
  x.fillText('BIHAR LOCAL', W / 2, 130);
  x.fillStyle = '#F4F7FF'; x.font = '900 64px Arial';
  x.fillText('CRICKET SCORING', W / 2, 205);
  const done = m.status === 'complete';
  x.fillStyle = done ? '#20C987' : '#FF5364'; x.font = '900 72px Arial';
  x.fillText(done ? '🏆 MATCH RESULT' : '🔴 LIVE MATCH', W / 2, 330);
  const innScore = team => {
    const inn = m.state.innings.find(i => i.battingTeam === team && (i.phase || 'main') === 'main');
    return inn ? `${inn.runs}/${inn.wickets} (${overs(inn.legalBalls)} over)` : 'Batting baaki';
  };
  const teamBlock = (name, score, cy) => {
    x.beginPath(); x.arc(W / 2, cy, 74, 0, Math.PI * 2);
    x.fillStyle = '#172743'; x.fill();
    x.strokeStyle = '#FFCC25'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#FFCC25'; x.font = '900 64px Arial';
    x.fillText((name || '?').trim()[0].toUpperCase(), W / 2, cy + 24);
    x.fillStyle = '#F4F7FF'; x.font = '800 58px Arial';
    x.fillText(name, W / 2, cy + 150);
    x.fillStyle = '#FFCC25'; x.font = '900 66px Arial';
    x.fillText(score, W / 2, cy + 228);
  };
  teamBlock(m.config.teamA, innScore('A'), 450);
  x.fillStyle = '#A8B6D0'; x.font = '900 44px Arial';
  x.fillText('— VS —', W / 2, 735);
  teamBlock(m.config.teamB, innScore('B'), 835);
  const meta = matchMetaText(m.config);
  if (meta) {
    x.fillStyle = '#A8B6D0'; x.font = '600 30px Arial';
    x.fillText(meta.slice(0, 72), W / 2, 1105);
  }
  let y = 1145;
  if (m.result) {
    x.fillStyle = '#20C987'; x.font = '900 52px Arial';
    x.fillText(m.result, W / 2, y); y += 66;
  }
  if (m.state.motm) {
    const p = playerInfo[m.state.motm.playerId] || {};
    x.fillStyle = '#FFB547'; x.font = '800 44px Arial';
    x.fillText(`⭐ Man of the Match: ${p.name || ''}${p.jerseyNumber ? ' #' + p.jerseyNumber : ''}`, W / 2, y);
  }
  x.fillStyle = '#A8B6D0'; x.font = '600 34px Arial';
  x.fillText('Founder & Owner: Affan Ansari, Gaya (Bihar)', W / 2, H - 110);
  x.fillStyle = '#FFCC25'; x.font = '700 32px Arial';
  x.fillText('bihar-local-cricket-scoring.affanakhtar020.workers.dev', W / 2, H - 58);
  return new Promise(resolve => c.toBlob(resolve, 'image/png'));
}
function voiceScore(id) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Is browser mein awaaz pehchan nahi hai. Button se score karo.');
  const rec = new SR(); rec.lang = 'hi-IN'; rec.interimResults = false;
  toast('Bolo: chauka, chhakka, ek run, wicket, wide, no ball…');
  rec.onresult = e => {
    const said = e.results[0][0].transcript.toLowerCase();
    const map = [
      [/chhakka|six|6/, { type: 'run', runs: 6 }], [/chauka|four|4/, { type: 'run', runs: 4 }],
      [/wicket|out|आउट/, { type: 'wicket', kind: 'bowled' }], [/wide|वाइड/, { type: 'wide', runs: 0 }],
      [/no ?ball|नो बॉल/, { type: 'noball', runs: 0 }], [/dot|zero|0/, { type: 'run', runs: 0 }],
      [/teen|three|3/, { type: 'run', runs: 3 }], [/do|two|2/, { type: 'run', runs: 2 }],
      [/ek|one|1/, { type: 'run', runs: 1 }],
    ];
    const hit = map.find(([re]) => re.test(said));
    if (hit) { toast('Suna: ' + said); sendBall(id, hit[1]); }
    else toast('Samajh nahi aaya: "' + said + '". Phir bolo.');
  };
  rec.onerror = () => toast('Awaaz nahi mili. Mic ki ijazat do ya button use karo.');
  rec.start();
}
// howOut mein khiladiyon ki ID hoti hai — naam mein badal kar dikhao (c Ram b Shyam)
function howOutText(b) {
  if (b.retiredHurt) return 'retired hurt';
  if (!b.out) return 'not out';
  return esc(String(b.howOut || 'out').replace(/BLCS-[A-Z0-9]+/g, id => (playerInfo[id] || {}).name || id));
}
function scorecardHtml(m) {
  return matchMetaHtml(m.config) + m.state.innings.map((inn, i) => `<div class="card"><h3>${inn.phase === 'super' ? `Super Over ${inn.superRound || 1} — ${inn.superPart === 2 ? 'Dusri' : 'Pehli'} Batting` : (['Pehli','Dusri','Teesri','Chauthi'][i] || (i + 1) + 'vi') + ' Innings'} — ${teamLogo(inn.battingTeam === 'A' ? m.config.teamALogo : m.config.teamBLogo, 'small')} ${esc(inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB)} ${inn.runs}/${inn.wickets} (${overs(inn.legalBalls)} over)</h3>
  <table><tr><th>Batsman</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>
  ${Object.entries(inn.batting).map(([pid, b]) => `<tr><td>${pavatar(pid)} ${pnameCap(m, pid)}<br><span class="muted" style="font-size:12px">${howOutText(b)}</span></td><td>${b.runs}</td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${b.balls ? (b.runs / b.balls * 100).toFixed(0) : 0}</td></tr>`).join('')}</table>
  <table style="margin-top:8px"><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th></tr>
  ${Object.entries(inn.bowling).map(([pid, bw]) => `<tr><td>${pavatar(pid)} ${pnameCap(m, pid)}</td><td>${overs(bw.balls)}</td><td>${bw.maidens}</td><td>${bw.runs}</td><td>${bw.wickets}</td></tr>`).join('')}</table>
  <p class="muted">Extras: Wide ${inn.extras.wide}, No Ball ${inn.extras.noball}, Bye ${inn.extras.bye}, Leg Bye ${inn.extras.legbye}</p>
  ${inn.fallOfWickets.length ? `<p class="muted">Fall of Wickets: ${inn.fallOfWickets.map(f => `${f.runs}/${f.wicket} (${pnameCap(m, f.playerId)}, ${f.over} ov)`).join('; ')}</p>` : ''}
  </div>`).join('');
}




// ---------- Team ranking + Orange/Purple Cap (asal record se) ----------
const capBadge = type => {
  const orange = type === 'orange';
  const color = orange ? '#FF8A1E' : '#9B5DE5';
  const label = orange ? 'Orange Cap — sabse zyada run' : 'Purple Cap — sabse zyada wicket';
  return `<span class="capbadge" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 15a8 8 0 0 1 16 0z" fill="${color}"/><rect x="2.5" y="15" width="19" height="2.6" rx="1.3" fill="${color}"/><circle cx="12" cy="6.4" r="1.6" fill="${color}"/></svg><small>${orange ? 'Orange Cap' : 'Purple Cap'}</small></span>`;
};
function bestPlayersHtml(players, captainId = null) {
  const list = (players || []).map(pl => ({ ...pl, c: pl.career || { matches: 0, runs: 0, wickets: 0, motm: 0 } }));
  const played = list.filter(pl => pl.c.matches > 0);
  const notPlayed = list.filter(pl => !(pl.c.matches > 0));
  if (!played.length) return `<div class="bestplayers"><h4>⭐ Best Players</h4><p class="muted">Abhi match nahi khela — pehla match hote hi yahan performance ke hisaab se ranking aur Orange/Purple Cap dikhega.</p></div>`;
  const score = pl => pl.c.runs + pl.c.wickets * 20 + pl.c.motm * 30;
  const ranked = [...played].sort((a, b) => score(b) - score(a) || b.c.runs - a.c.runs || b.c.wickets - a.c.wickets);
  const topBat = [...played].sort((a, b) => b.c.runs - a.c.runs)[0];
  const topBowl = [...played].sort((a, b) => b.c.wickets - a.c.wickets)[0];
  const row = (pl, i) => `<div class="rankrow">
    <span class="ranknum">${i + 1}</span>${avatar(pl, 'small')}
    <span class="grow"><a href="#/player/${pl.id}">${nameJersey(pl)}</a>${captainMark(captainId, pl.id)}
    ${topBat && topBat.c.runs > 0 && pl.id === topBat.id ? capBadge('orange') : ''}
    ${topBowl && topBowl.c.wickets > 0 && pl.id === topBowl.id ? capBadge('purple') : ''}
    <br><span class="muted">${pl.c.matches} match • ${pl.c.runs} run • ${pl.c.wickets} wicket • ${pl.c.motm} Man of the Match</span></span></div>`;
  return `<div class="bestplayers"><h4>⭐ Best Players — Performance Ranking</h4>
    ${ranked.map(row).join('')}
    ${notPlayed.length ? `<p class="muted" style="margin:8px 0 0">Abhi match nahi khela: ${notPlayed.map(pl => esc(pl.name) + captainMark(captainId, pl.id)).join(', ')}</p>` : ''}
  </div>`;
}

// ---------- Meri Team (save ki hui team) ----------
let myTeams = [], editTeamId = null, chosenLogo = 'logo-01', chosenLogoPhoto = undefined;
async function loadMyTeams() {
  if (!me) { myTeams = []; return myTeams; }
  try { myTeams = (await api('/api/my/teams')).teams || []; } catch { myTeams = []; }
  return myTeams;
}
function logoGridHtml() {
  return `<div class="logogrid">${TEAM_LOGOS.map(l =>
    `<button type="button" class="logochoice ${chosenLogo === l.id && !chosenLogoPhoto ? 'selected' : ''}" title="${esc(l.name)}" onclick="pickLogo('${l.id}')">${teamLogo(l.id)}<span>${esc(l.name)}</span></button>`).join('')}</div>`;
}
function pickLogo(id) {
  chosenLogo = id; chosenLogoPhoto = null; // sticker chuna to gallery logo hat jayega
  document.getElementById('logogridbox').innerHTML = logoGridHtml();
  document.getElementById('teamlogopreview').innerHTML = teamLogo(id, 'big');
  const f = document.getElementById('teamlogofile'); if (f) f.value = '';
}
async function viewMyTeams() {
  if (!me) { app.innerHTML = '<div class="card">Apni team save karne ke liye pehle <a href="#/login">login</a> karo. Account nahi hai to <a href="#/player-banao">Player Banao</a> se free account banao.</div>'; return; }
  await loadMyTeams();
  const editing = editTeamId ? myTeams.find(t => t.id === editTeamId) : null;
  chosen.myTeam = editing ? editing.players.map(pl => ({ id: pl.id, name: pl.name }))
    : [{ id: me.id, name: me.name }];
  captainChoice.myTeam = editing ? (editing.captainId || me.id) : me.id;
  chosenLogo = editing ? editing.logoId : 'logo-01';
  chosenLogoPhoto = undefined; // undefined = purana gallery logo waisa hi rahe
  app.innerHTML = `<h2>🛡️ Meri Team</h2>
  ${myTeams.length ? myTeams.map(t => `<div class="card"><div class="playerline">${teamLogo(t, 'big')}
    <span class="grow"><strong style="font-size:18px">${esc(t.name)}</strong><br>
    <span class="muted">${t.city ? esc(t.city) + ' • ' : ''}${t.players.length} khiladi: ${t.players.map(pl => esc(pl.name) + blcBadge(pl.id) + captainMark(t.captainId, pl.id)).join(', ')}</span>
    ${t.captain ? `<br><span class="muted">👑 Captain: <strong>${esc(t.captain.name)}</strong>${blcBadge(t.captain.id)}${captainBadge}</span>` : ''}</span></div>
    ${bestPlayersHtml(t.players, t.captainId)}
    <div class="row" style="margin-top:10px">
      <button class="btn ghost" onclick="editTeamId='${t.id}';viewMyTeams()">✏️ Badlo</button>
      <button class="btn danger" onclick="deleteTeam('${t.id}')">🗑️ Mitao</button>
    </div></div>`).join('')
    : '<div class="card muted">Abhi koi team save nahi hai. Neeche apni pehli team banao!</div>'}
  <div class="card"><h3>${editing ? 'Team Badlo — ' + esc(editing.name) : 'Nayi Team Banao'}</h3>
    <label>Team ka Naam</label><input id="myteamname" placeholder="Jaise: Gaya Strikers" value="${editing ? esc(editing.name) : ''}">
    <label>Team ka Gaon / Sheher</label><input id="myteamcity" placeholder="Jaise: Gaya" value="${editing ? esc(editing.city || '') : esc(me.city || '')}">
    <label>Team ka Logo / DP chuno</label>
    <div class="center" id="teamlogopreview">${teamLogo(editing || chosenLogo, 'big')}</div>
    <p class="muted center">Ya to neeche bane hue sticker logo mein se choose karo (ek sticker kitni bhi team laga sakti hai), ya gallery se apna logo lagao — marzi tumhari hai.</p>
    <label>Gallery se Apna Logo (chaaho to)</label><input id="teamlogofile" type="file" accept="image/*">
    <div id="logogridbox">${logoGridHtml()}</div>
    ${playerPicker('myTeam', 'Team ke Khiladi')}
    <p class="muted">Khiladi sirf Player ID se judenge. Match/tournament mein lagane par har khiladi ko OTP approval dena hoga, wahi purana niyam rahega.</p>
    <div class="row"><button class="btn" onclick="saveTeam()">${editing ? 'Team Save Karo' : 'Team Banao, Save Karo'}</button>
    ${editing ? '<button class="btn ghost" onclick="editTeamId=null;viewMyTeams()">Cancel</button>' : ''}</div>
  </div>`;
  renderChosen('myTeam'); consumePendingPick('myTeam');
  const fileInput = document.getElementById('teamlogofile');
  fileInput.onchange = async () => {
    try {
      const cropped = await openCropper(fileInput.files[0]);
      if (!cropped) { fileInput.value = ''; return; }
      chosenLogoPhoto = cropped;
      document.getElementById('teamlogopreview').innerHTML = `<img class="teamlogo big" src="${chosenLogoPhoto}" alt="">`;
      document.getElementById('logogridbox').innerHTML = logoGridHtml();
      toast('Gallery wala logo chuna gaya');
    } catch (err) { toast(err.message); }
  };
}
async function saveTeam() {
  try {
    const body = { name: document.getElementById('myteamname').value,
      city: document.getElementById('myteamcity').value,
      logoId: chosenLogo, playerIds: chosen.myTeam.map(p => p.id), captainId: captainOf('myTeam') };
    if (chosenLogoPhoto !== undefined) body.logoPhoto = chosenLogoPhoto;
    if (editTeamId) await post('/api/my/teams/' + editTeamId, body);
    else await post('/api/my/teams', body);
    editTeamId = null; toast('Team save ho gayi!'); viewMyTeams();
  } catch (e) { toast(e.message); }
}
async function deleteTeam(id) {
  if (!confirm('Ye team mita dein?')) return;
  try { await post(`/api/my/teams/${id}/delete`, {}); editTeamId = null; toast('Team mita di gayi'); viewMyTeams(); }
  catch (e) { toast(e.message); }
}
// Save ki hui team chunne ka dropdown (match/tournament ke liye)
function savedTeamSelect(id, onchange) {
  if (!myTeams.length) return `<p class="muted">Save ki hui team nahi hai — <a href="#/my-teams">Meri Team</a> mein bana lo, phir yahan ek tap mein aa jayegi.</p>`;
  return `<label>Save ki hui team chuno (ek tap mein khiladi aa jayenge)</label>
    <select id="${id}" onchange="${onchange}"><option value="">— Haath se team banao —</option>
    ${myTeams.map(t => `<option value="${t.id}">${esc(t.name)} (${t.players.length} khiladi)</option>`).join('')}</select>`;
}

// ---------- Saari Team (public — sab team dekho, sirf dekhna) ----------
function teamRecordPill(t) {
  const r = t.record || { played: 0, won: 0, lost: 0, tied: 0 };
  if (!r.played) return '<span class="recordpill none">Abhi match nahi khela</span>';
  return `<span class="recordpill">${r.won} Jeet • ${r.lost} Haar${r.tied ? ' • ' + r.tied + ' Tie' : ''}</span>`;
}
function teamCard(t) {
  const bp = t.bestPlayer;
  return `<a class="teamcard" href="#/team/${esc(t.id)}">${teamLogo(t, 'big')}
    <span class="grow"><strong class="teamname">${esc(t.name)}</strong><br>
    <span class="muted">${t.city ? esc(t.city) + ' • ' : ''}${t.players.length} Khiladi${t.captain ? ` • 👑 ${esc(t.captain.name)}${captainBadge}` : ''}</span><br>
    ${teamRecordPill(t)}</span>
    <span class="teambest">${bp ? `<span class="muted">Best Player</span><br><strong>${esc(bp.name)}</strong>${blcBadge(bp.id)}${(bp.caps || []).map(capBadge).join('')}`
      : '<span class="muted">Best Player<br>match ke baad</span>'}
    <span class="go">›</span></span></a>`;
}
async function viewAllTeams() {
  const { teams, total } = await api('/api/teams');
  app.innerHTML = `<div class="teamhead"><span class="teamhead-ic">⭐</span>
    <span><h2>Saari Team</h2><p class="muted">Bihar Local Cricket Scoring</p></span></div>
  <div class="teamcount"><b>${Number(total) || 0}</b><span>Team Jud Chuki Hain<br>
    <small>Asal ginati hai — nayi team bante hi number apne aap badhega</small></span></div>
  <input id="teamq" type="search" autocomplete="off" placeholder="🔍 Team ka naam ya gaon likho...">
  <div id="teamlist"></div>
  <p class="muted center">Team par tap karte hi khiladi aur Best Players dikhenge</p>`;
  const list = document.getElementById('teamlist');
  const draw = q => {
    const shown = q ? teams.filter(t => t.name.toLowerCase().includes(q) || (t.city || '').toLowerCase().includes(q)) : teams;
    list.innerHTML = shown.length ? shown.map(teamCard).join('')
      : (teams.length ? '<div class="card muted">Is naam/gaon ki koi team nahi mili</div>'
        : `<div class="card center"><div style="font-size:40px">👥</div>
           <h3>Abhi koi team nahi bani hai</h3>
           <p class="muted">Pehli team aap banao, woh yahan sabko dikhegi.</p>
           <a class="btn" href="#/my-teams">Apni Team Banao</a></div>`);
  };
  draw('');
  document.getElementById('teamq').oninput = e => draw(e.target.value.trim().toLowerCase());
}
async function viewPublicTeam(id) {
  const { team: t } = await api('/api/teams/' + id);
  app.innerHTML = `<p><a href="#/teams">‹ Saari Team</a></p>
  <div class="card center">${teamLogo(t, 'big')}
    <h2 style="margin:8px 0 4px">${esc(t.name)}</h2>
    <p class="muted" style="margin:0">${t.city ? esc(t.city) + ' • ' : ''}${t.players.length} Khiladi</p>
    <p style="margin:10px 0 0">${teamRecordPill(t)}</p>
    ${t.captain ? `<p class="muted">👑 Captain: <a href="#/player/${esc(t.captain.id)}"><strong>${nameJersey(t.captain)}</strong></a>${captainBadge}</p>` : ''}
    ${t.owner ? `<p class="muted">Team banane wala: <a href="#/player/${esc(t.owner.id)}">${nameJersey(t.owner)}</a></p>` : ''}
    <p style="margin:10px 0 0">${followBtn('team', t.id, t.following, t.followers)}</p>
    <p class="muted" style="font-size:12px">Follow karoge to is team ke match ki khabar ghanti mein milegi</p>
  </div>
  <div class="card">${bestPlayersHtml(t.players, t.captainId)}
    <p class="muted" style="margin:8px 0 0">Orange Cap sabse zyada run wale ko, Purple Cap sabse zyada wicket wale ko — asal record se.</p></div>
  <div class="card"><h3>Team ke Khiladi (${t.players.length})</h3>
    ${t.players.map(pl => `<a class="searchresult" href="#/player/${esc(pl.id)}">${avatar(pl)}
      <span class="grow"><strong>${nameJersey(pl)}</strong>${captainMark(t.captainId, pl.id)} <span class="chip">${esc(pl.id)}</span><br>
      <span class="muted">${esc(pl.style)}${pl.city ? ' • ' + esc(pl.city) : ''}</span><br>
      <span class="muted">${pl.career.matches} match • ${pl.career.runs} run • ${pl.career.wickets} wicket • ${pl.career.motm} Man of the Match</span></span>
      <span class="go">›</span></a>`).join('') || '<p class="muted">Is team mein abhi koi khiladi nahi hai.</p>'}
  </div>
  <p class="muted center">Ye team sirf dekhne ke liye hai — badalna/mitana sirf team banane wala kar sakta hai.</p>`;
}

// ---------- Tournament ----------
async function viewTournaments() {
  const { tournaments } = await api('/api/tournaments');
  app.innerHTML = `<h2>🏆 Tournament</h2>
  ${me ? `<div class="card"><h3>Naya Tournament Banao</h3><form id="tform">
    <label>Tournament ka Naam</label><input name="name" required placeholder="Jaise: Gaya Premier League">
    <div class="row"><div><label>Gaon/Sheher</label><input name="city"></div>
    <div><label>Overs</label><input name="overs" type="number" value="10" min="1" max="50"></div></div>
    <label>Tournament Format</label>
    <select name="format">
      <option value="league">League + Semi-Final (sab team sabse khelegi, top 4 semi)</option>
      <option value="group">Group A/B + Semi-Final (har group ki top 2 semi mein)</option>
      <option value="playoff">Qualifier–Eliminator Playoff (IPL jaisa — top 4)</option>
    </select>
    <button class="btn">Tournament Banao</button></form></div>` : '<div class="card">Tournament banane ke liye <a href="#/login">login</a> karo.</div>'}
  ${tournaments.map(t => `<div class="card"><strong>${esc(t.name)}</strong> <span class="chip">${esc(t.status)}</span>
    <div class="muted">${esc(t.city)} • ${t.overs} over • ${formatLabelHi(t.format || 'league')}</div>
    <a class="btn ghost" href="#/tournament/${t.id}" style="margin-top:8px">Kholo</a></div>`).join('') || '<div class="card muted">Abhi koi tournament nahi hai.</div>'}`;
  const f = document.getElementById('tform');
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    try { const d = await post('/api/tournaments', Object.fromEntries(new FormData(e.target)));
      location.hash = '#/tournament/' + d.tournamentId; route(); } catch (err) { toast(err.message); }
  };
}
async function viewTournament(id) {
  const d = await api('/api/tournaments/' + id);
  const t = d.tournament;
  await loadMyTeams(); tourneyLogo = null;
  for (const team of d.teams) await loadNames(JSON.parse(team.player_ids));
  chosen.tourney = me ? [{ id: me.id, name: me.name }] : [];
  captainChoice.tourney = me ? me.id : null;
  app.innerHTML = `<div class="card"><h2>🏆 ${esc(t.name)}</h2>
    <p class="muted">${esc(t.city)} • ${t.overs} over • ${esc(t.status)} • <strong>${formatLabelHi(d.format || t.format || 'league')}</strong></p>
    ${t.mots_player_id ? `<p>🌟 <strong>Man of the Series: ${pname(t.mots_player_id)}</strong></p>` : ''}
    <div class="row"><a class="btn" href="#/new-match?t=${t.id}">Tournament Match Khelo</a>
    <button type="button" class="btn ghost" onclick="shareTournament('${t.id}')">↗ Link Share Karo</button>
    <button type="button" class="btn ghost" onclick="shareTournamentPoster('${t.id}')">🖼️ Tournament Poster</button>
    ${me && me.id === t.creator_id && t.status !== 'complete' ? `<button class="btn ok" onclick="finishTournament('${t.id}')">Tournament Khatam Karo (Man of the Series)</button>` : ''}</div></div>
  ${(d.format || t.format) === 'group' && d.groupTables ? ['A', 'B'].map(grp => `
  <div class="card"><h3>Points Table — Group ${grp}</h3><table>
    <tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr>
    ${d.groupTables[grp].map(r => `<tr><td>${teamLogo(r.logoId, 'small')} ${esc(r.team)}</td><td>${r.played}</td><td>${r.won}</td><td>${r.lost}</td><td>${r.tied}</td><td><strong>${r.points}</strong></td><td>${r.nrr}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Is group mein abhi team nahi hai</td></tr>'}</table>
    <p class="muted">Har group ki upar wali 2 team Semi-Final khelegi: A1 vs B2 aur B1 vs A2.</p></div>`).join('')
  : `<div class="card"><h3>Points Table</h3><table>
    <tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr>
    ${d.pointsTable.map(r => `<tr><td>${teamLogo(r.logoId, 'small')} ${esc(r.team)}</td><td>${r.played}</td><td>${r.won}</td><td>${r.lost}</td><td>${r.tied}</td><td><strong>${r.points}</strong></td><td>${r.nrr}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Team judne par table banegi</td></tr>'}</table>
    <p class="muted">${(d.format || t.format) === 'playoff'
      ? 'Upar wali 4 team playoff khelegi: Qualifier 1 (1 vs 2), Eliminator (3 vs 4), phir Qualifier 2 aur Final.'
      : 'Upar wali 4 team Semi-Final khelegi, jeetne wale Final.'}</p></div>`}
  ${tournamentMvpHtml(d)}
  ${fixturesHtml(d, t)}
  <div class="card">${bestPlayersHtml(d.leaderboard || [])}
    <p class="muted" style="margin:8px 0 0">Orange Cap sabse zyada run wale ko, Purple Cap sabse zyada wicket wale ko — is tournament ke asal record se.</p></div>
  <div class="card"><h3>Teams</h3>
    ${d.teams.map(team => { const approvals = JSON.parse(team.approvals || '{}');
      const canChangeCap = me && (me.id === (team.created_by || team.captain_id) || me.id === team.captain_id);
      return `<div style="padding:10px 0;border-bottom:1px solid var(--border)"><span>${teamLogo(team.logo_id)} <strong>${esc(team.team_name)}</strong> <span class="chip">${team.status === 'approved' ? '✓ Pakki Team' : 'Approval Baaki'}</span>${(d.format || t.format) === 'group' ? ` <span class="chip">${team.group_name ? 'Group ' + team.group_name : 'Group tay nahi'}</span>` : ''}</span>
      ${(d.format || t.format) === 'group' && me && me.id === t.creator_id && !(d.fixtures || []).length ? `<span class="row" style="margin:6px 0"><button type="button" class="btn ghost" onclick="setTeamGroup('${t.id}','${team.id}','A')">Group A mein rakho</button><button type="button" class="btn ghost" onclick="setTeamGroup('${t.id}','${team.id}','B')">Group B mein rakho</button></span>` : ''}
      <div class="muted">👑 Captain: <strong>${pname(team.captain_id)}</strong>${captainBadge}</div>
      ${canChangeCap ? `<div class="row" style="margin:6px 0"><select id="tcap-${team.id}" style="margin:0">${JSON.parse(team.player_ids).map(pid => `<option value="${pid}"${pid === team.captain_id ? ' selected' : ''}>${esc((playerInfo[pid] || {}).name || pid)}</option>`).join('')}</select>
      <button class="btn ghost" style="flex:0" onclick="changeTournamentCaptain('${t.id}','${team.id}')">Captain Badlo</button></div>` : ''}
      ${JSON.parse(team.player_ids).map(pid => {
        const info = (team.approvalInfo || {})[pid];
        const canPinHere = !!(me && (me.id === team.captain_id || me.id === (team.created_by || team.captain_id) || me.id === t.creator_id));
        return `<div class="switch approverow"><span class="playerline">${pavatar(pid)}<span>${pname(pid)}${captainMark(team.captain_id, pid)}</span></span>
        ${approvals[pid] ? `<span class="approvedbox"><span style="color:var(--ok);font-weight:800">✓ Approved</span>${info ? `<br><span class="muted">${approvalMethodText(info.method)}</span>` : ''}</span>`
          : `<span class="approvebox">
             ${me && me.id === pid ? `<button class="btn ok" onclick="approveTeamSelf('${t.id}','${team.id}')">✓ Ek Tap Approve</button>` : ''}
             <span class="approveway"><span class="approvewaylabel">📧 Email OTP se</span>
             <span class="row" style="flex:0"><input id="totp-${team.id}-${pid}" placeholder="OTP" inputmode="numeric" maxlength="6" style="width:90px;margin:0">
             <button class="btn" onclick="approveTeamOtp('${t.id}','${team.id}','${pid}')">Approve</button></span>
             ${me && (me.id === team.captain_id || me.id === (team.created_by || team.captain_id) || me.id === pid) ? `<button class="btn ghost" style="margin-top:6px" onclick="resendTeamOtp('${t.id}','${team.id}','${pid}')">OTP Dobara Bhejo</button>` : ''}</span>
             <span class="approveway"><span class="approvewaylabel">🔐 PIN se (ground par, phone na ho to)</span>
             ${(team.pinSet || {})[pid]
               ? (canPinHere ? `<span class="row" style="flex:0"><input id="tpin-${team.id}-${pid}" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="PIN" style="width:90px;margin:0" autocomplete="off">
                  <button class="btn ok" onclick="approveTeamPin('${t.id}','${team.id}','${pid}')">PIN Se Approve</button></span>
                  <label class="groundphotolabel">📷 Ground photo (chaaho to)<input id="tpinphoto-${team.id}-${pid}" type="file" accept="image/*" capture="environment"></label>
                  <span class="muted">Khiladi khud apna PIN dale, kisi ko bataye nahi.</span>`
                 : '<span class="muted">PIN approval captain ke phone se hoga.</span>')
               : '<span class="muted">Is khiladi ka PIN set nahi hai — pehle apne account ki profile se PIN set karo, tab tak Email OTP use karo.</span>'}
             </span>
             </span>`}</div>`; }).join('')}</div>`; }).join('') || '<p class="muted">Abhi koi team nahi judi.</p>'}
    ${me ? `<hr><h3>Apni Team Jodo</h3>${savedTeamSelect('savedTourney', 'useSavedTeamTourney()')}
      <div class="center" id="logoTprev"></div>
      <label>Team ka Naam</label><input id="teamname" placeholder="Jaise: Gaya Strikers">
      ${(d.format || t.format) === 'group' ? `<label>Group Chuno</label>
      <select id="teamgroup"><option value="">Fixtures ke samay apne aap baant hoga</option>
      <option value="A">Group A</option><option value="B">Group B</option></select>` : ''}
      ${playerPicker('tourney', 'Team ke Khiladi')}
      <p class="muted">Har khiladi ke email par OTP jayega, approve karne par hi team pakki hogi.</p>
      <button class="btn" onclick="joinTeam('${t.id}')">Team Jodo, OTP Bhejo</button>` : '<p>Team jodne ke liye <a href="#/login">login</a> karo.</p>'}
  </div>
  <h3>Tournament ke Match</h3>${d.matches.map(matchCard).join('') || '<div class="card muted">Abhi koi match nahi hua.</div>'}`;
  if (me) { renderChosen('tourney'); consumePendingPick('tourney'); }
}
function useSavedTeamTourney() {
  const team = myTeams.find(t => t.id === document.getElementById('savedTourney').value);
  if (!team) { tourneyLogo = null; document.getElementById('logoTprev').innerHTML = ''; return; }
  document.getElementById('teamname').value = team.name;
  chosen.tourney = team.players.map(pl => ({ id: pl.id, name: pl.name }));
  captainChoice.tourney = team.captainId || null;
  tourneyLogo = teamLogoRef(team);
  document.getElementById('logoTprev').innerHTML = teamLogo(team) + `<div class="muted">${esc(team.name)}</div>`;
  renderChosen('tourney');
  toast(team.name + ' ke khiladi aa gaye');
}
async function approveTeamOtp(tournamentId, teamId, pid) {
  try { await post(`/api/tournaments/${tournamentId}/approve-team`,
    { teamId, playerId: pid, code: document.getElementById(`totp-${teamId}-${pid}`).value });
    toast('Approve ho gaya'); updateBellBadge(); viewTournament(tournamentId); }
  catch (e) { toast(e.message); }
}
async function approveTeamPin(tournamentId, teamId, pid) {
  const pinInput = document.getElementById(`tpin-${teamId}-${pid}`);
  const pin = pinInput.value.trim();
  if (!/^\d{4}$/.test(pin)) { toast('PIN sirf 4 ank ka dalo'); pinInput.focus(); return; }
  try {
    const body = { teamId, playerId: pid, pin };
    const fileInput = document.getElementById(`tpinphoto-${teamId}-${pid}`);
    if (fileInput && fileInput.files[0]) {
      const data = await openCropper(fileInput.files[0]);
      if (data) body.photo = data;
    }
    const d = await post(`/api/tournaments/${tournamentId}/approve-team-pin`, body);
    pinInput.value = '';
    toast(d.message || 'PIN se approve ho gaya'); updateBellBadge(); viewTournament(tournamentId);
  } catch (e) { pinInput.value = ''; toast(e.message); }
}
async function joinTeam(tid) {
  try {
    await post(`/api/tournaments/${tid}/teams`, { teamName: document.getElementById('teamname').value, playerIds: chosen.tourney.map(p => p.id), captainId: captainOf('tourney'), logoId: tourneyLogo,
      groupName: document.getElementById('teamgroup')?.value || null });
    toast('Team jud gayi, khiladiyon ko OTP gaya hai'); viewTournament(tid);
  } catch (e) { toast(e.message); }
}
async function changeTournamentCaptain(tid, teamId) {
  try {
    await post(`/api/tournaments/${tid}/captain`,
      { teamId, captainId: document.getElementById('tcap-' + teamId).value });
    toast('Captain badal gaya'); viewTournament(tid);
  } catch (e) { toast(e.message); }
}
// Fixtures + Semi/Final bracket
function fixturesHtml(d, t) {
  const fx = d.fixtures || [];
  const isCreator = me && me.id === t.creator_id;
  const format = d.format || t.format || 'league';
  const row = f => `<div class="switch"><span>${teamLogo(f.teamA?.logoId, 'small')} <strong>${esc(f.teamA?.name || '?')}</strong>
      <span class="muted">vs</span> ${teamLogo(f.teamB?.logoId, 'small')} <strong>${esc(f.teamB?.name || '?')}</strong>
      <span class="chip">${f.group ? 'Group ' + f.group + ' • ' : ''}${stageLabelHi(f.stage)}</span><br>
      <span class="muted">${f.result ? esc(f.result) : f.matchStatus === 'live' ? 'Match live hai' : f.matchId ? 'Match bana hai, approval/shuruaat baaki' : 'Match baaki hai'}</span></span>
    <span style="flex:0">${f.matchId
      ? `<a class="btn ghost" href="#/match/${f.matchId}">${f.matchStatus === 'live' ? 'Live Dekho' : 'Match Kholo'}</a>`
      : isCreator ? `<a class="btn" href="#/new-match?t=${t.id}&fx=${f.id}">Match Khelo</a>` : ''}</span></div>`;
  const firstStage = format === 'group' ? 'group' : 'league';
  const first = fx.filter(f => f.stage === firstStage);
  const bracket = fx.filter(f => f.stage !== firstStage);
  const bracketBtnLabel = format === 'playoff'
    ? (!bracket.length ? 'Playoff Banao (Qualifier 1 + Eliminator)'
      : bracket.some(f => f.stage === 'qualifier2') ? 'Final Banao'
      : 'Qualifier 2 Banao')
    : (bracket.some(f => f.stage === 'semi') && !bracket.some(f => f.stage === 'final')
      ? 'Final Banao (Semi Jeetne Walon Se)'
      : format === 'group' ? 'Semi-Final Banao (A1 vs B2, B1 vs A2)' : 'Semi-Final Banao (Top 4 Se)');
  return `<div class="card"><h3>📅 Fixtures — ${formatLabelHi(format)}</h3>
    ${first.length ? (format === 'group'
        ? ['A', 'B'].map(grp => `<h4 style="margin:10px 0 4px">Group ${grp} ke Match</h4>${first.filter(f => f.group === grp).map(row).join('') || '<p class="muted">Is group ke match nahi bane.</p>'}`).join('')
        : first.map(row).join(''))
      : `<p class="muted">Abhi fixtures nahi bane hain. Team pakki (approved) ho jayein to ek tap mein saare match ki list ban jayegi — ${format === 'group' ? 'har group ke andar har team har team se khelegi' : 'har team har team se khelegi'}.</p>`}
    ${isCreator && !first.length ? `<button class="btn" style="width:100%" onclick="makeFixtures('${t.id}')">Fixtures Banao (Apne Aap)</button>` : ''}
    ${bracket.length ? `<h3 style="margin-top:14px">🏆 ${format === 'playoff' ? 'Playoff / Final' : 'Semi-Final / Final'}</h3>${bracket.map(row).join('')}` : ''}
    ${isCreator && first.length && !bracket.some(f => f.stage === 'final') ? `<button class="btn ok" style="width:100%;margin-top:10px" onclick="makeBracket('${t.id}')">${bracketBtnLabel}</button>` : ''}
  </div>`;
}
async function setTeamGroup(tid, teamId, groupName) {
  try { const d = await post(`/api/tournaments/${tid}/group`, { teamId, groupName }); toast(d.message); viewTournament(tid); }
  catch (e) { toast(e.message); }
}
async function makeFixtures(id) {
  try { const d = await post(`/api/tournaments/${id}/fixtures`, {}); toast(d.message); viewTournament(id); }
  catch (e) { toast(e.message); }
}
async function makeBracket(id) {
  try { const d = await post(`/api/tournaments/${id}/bracket`, {}); toast(d.message); viewTournament(id); }
  catch (e) { toast(e.message); }
}
async function finishTournament(id) {
  try { const d = await post(`/api/tournaments/${id}/finish`, {});
    toast(d.motsPlayerId ? 'Man of the Series tay ho gaya!' : 'Tournament khatam'); viewTournament(id); }
  catch (e) { toast(e.message); }
}

