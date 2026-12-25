// Bihar Local Cricket Scoring — naya match banane wala flow (25 Dec 2026)
// Affu ke demo design jaisa: Team Chuno -> Team List -> Match Setting ->
// Squad -> Captain/WK/12th Man -> Toss (BLC sunehra sikka) -> Let's Play.
// Pakke niyam same: bina Player ID koi add nahi, Gmail OTP approval,
// captain C badge, toss ke teen raaste, rules toggles.
let mf = null, mfAllTeams = [], mfMembersOpen = null, mfSearchResults = [];
const MF_KEY = 'blcs-matchflow-draft';
const mfNormPlayer = p => ({ id: p.id, name: p.name, hasPhoto: !!p.hasPhoto,
  jerseyNumber: p.jerseyNumber ?? null, role: p.role || '', style: p.style || '',
  city: p.city || '', lastPlayedAt: p.lastPlayedAt || null });
function mfDefault() {
  return { step: 'teams', side: 'A', tab: 'mine', search: '', roleTab: 'captain',
    teams: { A: null, B: null }, pool: { A: [], B: [] }, squad: { A: [], B: [] },
    captain: { A: null, B: null }, wk: { A: null, B: null }, twelfth: { A: null, B: null },
    setting: { matchType: 'limited', overs: 10, playersPerTeam: 11, oversPerBowler: 3, followOnLead: 200,
      powerplayOvers: 0, city: '', venue: '', matchDateTime: localDateTimeValue(),
      ball: 'Tennis', pitchType: 'Cement', wagonWheel: true,
      rules: { bye: true, noBallRun: true, freeHit: true, wideRun: true },
      officials: { umpires: '', scorers: '', liveStreamer: '', others: '' } },
    toss: { mode: 'website', winner: null, decision: 'bat', callingTeam: 'A',
      call: 'heads', coinResult: null, battingFirst: 'A' },
    tournamentId: null, fixtureId: null, scheduled: false, newTeam: { name: '', city: '', logoId: 'logo-01' } };
}
function mfSave() { try { sessionStorage.setItem(MF_KEY, JSON.stringify(mf)); } catch {} }
function mfLoad() { try { return JSON.parse(sessionStorage.getItem(MF_KEY)); } catch { return null; } }
function mfClearDraft() { try { sessionStorage.removeItem(MF_KEY); } catch {} mf = mfDefault(); mfRender(); toast('Purana draft saaf — naya match shuru karo'); }
const mfTeamName = side => mf.teams[side]?.name || ('Team ' + side);
const mfLogo = (side, cls = 'big') => mf.teams[side]
  ? teamLogo({ id: mf.teams[side].id, logoId: mf.teams[side].logoId, hasLogoPhoto: mf.teams[side].hasLogoPhoto }, cls)
  : `<span class="mf-plus ${cls}">+</span>`;
const mfPlayer = (side, pid) => mf.pool[side].find(p => p.id === pid) || { id: pid, name: pid };
function mfHead(title, sub) {
  const steps = ['teams', 'setting', 'squad', 'roles', 'toss'];
  const idx = Math.max(0, steps.indexOf(mf.step === 'teamlist' ? 'teams' : mf.step));
  return `<div class="mf-head"><img src="/logo.png" alt="Bihar Local Cricket logo">
    <div><strong>Bihar Local Cricket Scoring</strong><small>Founder &amp; Owner: Affan Ansari</small></div></div>
  <h2 class="mf-title">${title}</h2><p class="mf-sub">${sub}</p>
  <div class="mf-progress">${steps.map((s, i) => `<span class="${i <= idx ? 'on' : ''}"></span>`).join('')}</div>`;
}
function mfVs() { return `<span class="mf-vs"><i>VS</i></span>`; }
function mfRender() {
  mfSave(); window.scrollTo(0, 0);
  if (mf.step === 'teams') return mfViewTeams();
  if (mf.step === 'teamlist') return mfViewTeamList();
  if (mf.step === 'setting') return mfViewSetting();
  if (mf.step === 'squad') return mfViewSquad();
  if (mf.step === 'roles') return mfViewRoles();
  if (mf.step === 'toss') return mfViewToss();
}
function mfGo(step, side) { if (side) mf.side = side; mf.step = step; mfSearchResults = []; mfRender(); }

// ---------- 1. Team chunna ----------
function mfViewTeams() {
  const slot = side => `<div class="mf-slot">
    <button type="button" class="mf-circle" onclick="mfGo('teamlist','${side}')" aria-label="Team ${side} chuno">
      ${mf.teams[side] ? mfLogo(side, 'mfbig') : '<span class="mf-plus">+</span>'}</button>
    ${mf.teams[side] ? `<div class="mf-slotname">${esc(mf.teams[side].name)}${mf.teams[side].city ? `<small>${esc(mf.teams[side].city)}</small>` : ''}</div>` : ''}
    <button type="button" class="mf-yellowbtn" onclick="mfGo('teamlist','${side}')">${mf.teams[side] ? 'Team ' + side + ' Badlo' : 'Team ' + side + ' Chuno'}</button>
  </div>`;
  app.innerHTML = `<div class="mf-wrap">${mfHead('Match Banao — Team Chuno', 'Pehle dono team chuno, phir match ki setting')}
  ${slot('A')}<div class="mf-vsrow"><span></span>${mfVs()}<span></span></div>${slot('B')}
  <p class="mf-note">Team chunte hi yahan team ka logo aur naam aa jayega. Bina Player ID koi khiladi add nahi hoga.</p>
  ${mf.teams.A && mf.teams.B ? `<button type="button" class="mf-next" onclick="mfGo('setting')">Aage Badho — Match Ki Setting →</button>` : ''}
  <button type="button" class="mf-linkbtn" onclick="mfClearDraft()">Purana draft saaf karke naya match shuru karo</button></div>`;
}

// ---------- 2. Team list ----------
function mfTeamCard(t) {
  const mine = t.ownerId === me.id;
  const cap = t.captain || (t.players || []).find(p => p.id === t.captainId);
  const open = mfMembersOpen === t.id;
  return `<div class="mf-teamcard">
    ${teamLogo(t, 'big')}
    <div class="grow"><strong>${esc(t.name)}</strong>
      <div class="muted">${esc(t.city || 'Sheher nahi likha')} • ${mine ? 'Meri Team' : 'Dusri Team'}</div>
      <div class="muted">Captain: ${cap ? esc(cap.name) : '—'}${cap ? blcBadge(cap.id) : ''}${captainBadge} • ${(t.players || []).length} khiladi</div>
      ${open ? `<div class="mf-members">${(t.players || []).map(p =>
        `<span>${avatar(p, 'small')} ${nameJersey(p)}${captainMark(t.captainId, p.id)}</span>`).join('') || '<span class="muted">Khiladi nahi hain</span>'}</div>` : ''}
    </div>
    <div class="mf-teamacts">
      <button type="button" class="btn ghost" onclick="mfMembersOpen=mfMembersOpen==='${t.id}'?null:'${t.id}';mfRender()">Members</button>
      <button type="button" class="btn" onclick="mfPickTeam('${t.id}')">Chuno</button>
    </div></div>`;
}
function mfViewTeamList() {
  const q = mf.search.trim().toLowerCase();
  let list = mfAllTeams.filter(t => mf.tab === 'mine' ? t.ownerId === me.id : t.ownerId !== me.id);
  if (q) list = list.filter(t => t.name.toLowerCase().includes(q) || (t.city || '').toLowerCase().includes(q));
  const tab = (key, label) => `<button type="button" class="mf-tab ${mf.tab === key ? 'on' : ''}" onclick="mf.tab='${key}';mfRender()">${label}</button>`;
  app.innerHTML = `<div class="mf-wrap">${mfHead('Team ' + mf.side + ' Chuno', 'Save ki hui team chuno ya nayi team banao')}
  <div class="mf-tabs">${tab('mine', 'Meri Team')}${tab('others', 'Dusri Team')}${tab('new', 'Nayi Team')}</div>
  ${mf.tab === 'new' ? mfNewTeamHtml() : `
  <input class="mf-search" type="search" placeholder="Team ka naam ya sheher dhundho" value="${esc(mf.search)}"
    oninput="mf.search=this.value;mfRender();const el=document.querySelector('.mf-search');el.focus();el.setSelectionRange(el.value.length,el.value.length)">
  ${list.length ? list.map(mfTeamCard).join('')
    : `<div class="card center"><p class="muted">${mf.tab === 'mine'
      ? 'Save ki hui team nahi hai. "Nayi Team" tab se yahin team banao, ya Meri Team page par team save karo.'
      : 'Abhi dusri team nahi mili. "Nayi Team" tab se opponent ki team yahin bana lo.'}</p>
      <button type="button" class="btn" onclick="mf.tab='new';mfRender()">➕ Nayi Team Banao</button></div>`}`}
  <button type="button" class="mf-back" onclick="mfGo('teams')">← Wapas</button></div>`;
}
function mfNewTeamHtml() {
  const nt = mf.newTeam;
  const pool = mf.pool[mf.side];
  return `<div class="card">
  <label>Team ka Naam *</label><input id="mf-newname" maxlength="40" placeholder="Jaise: Gaya Striker" value="${esc(nt.name)}">
  <label>Gaon / Sheher</label><input id="mf-newcity" maxlength="40" placeholder="Jaise: Gaya" value="${esc(nt.city)}">
  <label>Team Logo Chuno</label>
  <div class="mf-logopick">${TEAM_LOGOS.map(l =>
    `<button type="button" class="${nt.logoId === l.id ? 'on' : ''}" title="${esc(l.name)}" onclick="mf.newTeam.logoId='${l.id}';mfKeepNewTeam();mfRender()">${teamLogo(l.id)}</button>`).join('')}</div>
  <p class="muted" style="font-size:12px">Ye team sirf is match ke liye banegi. Khiladi Player ID se hi judenge — agle step mein squad chunoge.</p>
  <button type="button" class="mf-next" onclick="mfCreateNewTeam()">Team Banao aur Chuno →</button></div>`;
}
function mfKeepNewTeam() {
  mf.newTeam.name = document.getElementById('mf-newname')?.value || mf.newTeam.name;
  mf.newTeam.city = document.getElementById('mf-newcity')?.value || mf.newTeam.city;
}
function mfSetTeam(side, team, players) {
  mf.teams[side] = team;
  mf.pool[side] = players.map(mfNormPlayer);
  const capFirst = [...mf.pool[side]].sort((a, b) =>
    (b.id === team.captainId) - (a.id === team.captainId));
  mf.squad[side] = capFirst.slice(0, mf.setting.playersPerTeam).map(p => p.id);
  mf.captain[side] = mf.squad[side].includes(team.captainId) ? team.captainId : (mf.squad[side][0] || null);
  mf.wk[side] = mf.squad[side].find(pid => /wicket/i.test(mfPlayer(side, pid).role || '')) || null;
  mf.twelfth[side] = mf.pool[side].find(p => !mf.squad[side].includes(p.id))?.id || null;
}
function mfPickTeam(teamId) {
  const t = mfAllTeams.find(x => x.id === teamId);
  if (!t) return toast('Team nahi mili');
  const other = mf.side === 'A' ? 'B' : 'A';
  if (mf.teams[other]?.id === t.id) return toast('Ye team dusri taraf pehle se chuni hai — alag team chuno');
  mfSetTeam(mf.side, { id: t.id, name: t.name, city: t.city || '', logoId: t.logoId,
    hasLogoPhoto: !!t.hasLogoPhoto, captainId: t.captainId }, t.players || []);
  toast(t.name + ' Team ' + mf.side + ' mein aa gayi');
  mfGo(mf.teams.A && mf.teams.B ? 'setting' : 'teams');
}
function mfCreateNewTeam() {
  mfKeepNewTeam();
  const name = mf.newTeam.name.trim();
  if (name.length < 2) return toast('Team ka naam likho (kam se kam 2 akshar)');
  const other = mf.side === 'A' ? 'B' : 'A';
  if (mf.teams[other]?.name.toLowerCase() === name.toLowerCase())
    return toast('Dono team ka naam ek jaisa nahi ho sakta');
  const startPool = mf.side === 'A' ? [{ id: me.id, name: me.name, hasPhoto: me.hasPhoto, jerseyNumber: me.jerseyNumber, role: me.role }] : [];
  mfSetTeam(mf.side, { id: null, name, city: mf.newTeam.city.trim(), logoId: mf.newTeam.logoId,
    hasLogoPhoto: false, captainId: startPool[0]?.id || null }, startPool);
  mf.newTeam = { name: '', city: '', logoId: 'logo-01' };
  toast(name + ' ban gayi — squad agle step mein chunoge');
  mfGo(mf.teams.A && mf.teams.B ? 'setting' : 'teams');
}

// ---------- 3. Match setting ----------
const MF_TYPES = [
  ['limited', 'Limited Overs', ''],
  ['box', 'Box Cricket', '6 over, 6 khiladi pehle se set'],
  ['hundred', 'The Hundred', '100 ball ki innings'],
  ['pair', 'Pair Cricket', 'Jodi batting — har jodi tay overs, out par 5 run kate, khiladi crease par rehta hai'],
  ['test', 'Test Match', 'Dono team ki 2-2 innings, declare aur follow-on ke saath'],
];
function mfSetType(type) {
  mfKeepSetting();
  mf.setting.matchType = type;
  if (type === 'box') { mf.setting.overs = 6; mf.setting.playersPerTeam = 6; mf.setting.oversPerBowler = 2; }
  if (type === 'hundred') { mf.setting.overs = 17; mf.setting.playersPerTeam = 11; mf.setting.oversPerBowler = 4; }
  if (type === 'limited' && mf.setting.overs === 17) mf.setting.overs = 10;
  if (type === 'pair') { mf.setting.overs = 2; mf.setting.playersPerTeam = 8; mf.setting.oversPerBowler = 0; mf.setting.powerplayOvers = 0; }
  if (type === 'test') { mf.setting.overs = 40; mf.setting.playersPerTeam = 11; mf.setting.oversPerBowler = 0; mf.setting.powerplayOvers = 0; }
  mfRender();
}
function mfKeepSetting() {
  const g = id => document.getElementById(id);
  if (!g('mf-overs')) return;
  const s = mf.setting;
  const maxOvers = s.matchType === 'test' ? 200 : s.matchType === 'pair' ? 10 : 50;
  s.overs = Math.max(1, Math.min(maxOvers, +g('mf-overs').value || 10));
  s.playersPerTeam = Math.max(2, Math.min(15, +g('mf-players').value || 11));
  if (g('mf-followon')) s.followOnLead = Math.max(1, Math.min(500, +g('mf-followon').value || 200));
  s.oversPerBowler = +g('mf-opb').value || 0;
  s.powerplayOvers = +g('mf-pp').value || 0;
  s.city = g('mf-city').value.trim(); s.venue = g('mf-venue').value.trim();
  s.matchDateTime = g('mf-datetime').value;
  s.officials = { umpires: g('mf-off-umpires').value.trim(), scorers: g('mf-off-scorers').value.trim(),
    liveStreamer: g('mf-off-streamer').value.trim(), others: g('mf-off-others').value.trim() };
  for (const k of ['bye', 'noBallRun', 'freeHit', 'wideRun']) s.rules[k] = g('mf-rule-' + k).checked;
  s.wagonWheel = g('mf-wagon').checked;
}
const mfPill = (on, label, onclick, dot) =>
  `<button type="button" class="mf-pill ${on ? 'on' : ''}" onclick="${onclick}">${dot ? `<span class="mf-dot" style="background:${dot}"></span>` : ''}${label}</button>`;
function mfViewSetting() {
  const s = mf.setting;
  const teamBox = side => `<div class="mf-setteam">${mfLogo(side, 'mfbig')}
    <strong>${esc(mfTeamName(side))}</strong>
    <small>${mf.squad[side].length}/${s.playersPerTeam} khiladi squad mein</small>
    <button type="button" class="mf-yellowbtn small" onclick="mfKeepSetting();mfGo('squad','${side}')">Select Squad</button></div>`;
  const rule = (k, label) => `<label class="mf-rule"><span>${label}</span>
    <input type="checkbox" id="mf-rule-${k}" ${s.rules[k] ? 'checked' : ''}><span class="mf-tick">✓</span></label>`;
  app.innerHTML = `<div class="mf-wrap">${mfHead('Match Ki Setting', 'Setting tay karo, dono team ka squad chuno')}
  <div class="mf-setteams">${teamBox('A')}${mfVs()}${teamBox('B')}</div>
  <div class="card mf-setcard">
    <h3>Match Type</h3>
    <div class="mf-pills">${MF_TYPES.map(([k, label]) => mfPill(s.matchType === k, label, `mfSetType('${k}')`)).join('')}</div>
    <p class="muted" style="font-size:12px;margin:4px 0 0">${MF_TYPES.find(t => t[0] === s.matchType)[2] || 'Apne hisaab se overs rakho'}.</p>
    ${s.matchType === 'pair' ? '<p class="muted" style="font-size:12px;margin:4px 0 0">Pair niyam: ek team mein khiladi jod sankhya (4, 6, 8, 10, 12, 14) rakho, dono team mein poore khiladi chahiye. Overs ka matlab hai har jodi ke overs. Out hone par 5 run katega, khiladi crease par rahega aur chhor badal jayega. Dusri team bhi poore overs khelegi.</p>' : ''}
    ${s.matchType === 'test' ? '<p class="muted" style="font-size:12px;margin:4px 0 0">Test niyam: dono team 2-2 innings khelegi. Overs ka matlab hai ek innings ki overs hadd — hadd khatam aur match adhoora ho to Draw. Declare kabhi bhi ho sakta hai.</p>' : ''}
    <div class="mf-grid3">
      <div><label>${s.matchType === 'pair' ? 'Har Jodi Ke Overs*' : s.matchType === 'test' ? 'Ek Innings Ki Overs Hadd*' : 'No. of Overs*'}</label><input id="mf-overs" type="number" min="1" max="${s.matchType === 'test' ? 200 : s.matchType === 'pair' ? 10 : 50}" value="${s.matchType === 'hundred' ? 17 : s.overs}" ${s.matchType === 'hundred' ? 'disabled' : ''}>
      ${s.matchType === 'hundred' ? '<small class="muted">100 ball pakki</small>' : ''}</div>
      <div><label>Ek Team Mein Khiladi</label><input id="mf-players" type="number" min="2" max="15" step="${s.matchType === 'pair' ? 2 : 1}" value="${s.playersPerTeam}"></div>
      ${s.matchType === 'test' ? `<div><label>Follow-On Hadd (run)</label><input id="mf-followon" type="number" min="1" max="500" value="${s.followOnLead || 200}">
      <small class="muted">Itni badhat par follow-on milega</small></div>` : ''}
      <div><label>Overs Per Bowler</label><select id="mf-opb">
        <option value="0" ${!s.oversPerBowler ? 'selected' : ''}>Koi hadd nahi</option>
        ${[1,2,3,4,5,6,8,10].map(n => `<option value="${n}" ${s.oversPerBowler === n ? 'selected' : ''}>${n} over tak</option>`).join('')}</select></div>
      <div><label>Powerplay</label><select id="mf-pp">
        <option value="0" ${!s.powerplayOvers ? 'selected' : ''}>Off</option>
        ${[1,2,3,4,5,6].map(n => `<option value="${n}" ${s.powerplayOvers === n ? 'selected' : ''}>Pehle ${n} over</option>`).join('')}</select></div>
      <div><label>City / Town*</label><input id="mf-city" maxlength="40" placeholder="Jaise: Gaya" value="${esc(s.city)}"></div>
      <div><label>Ground*</label><input id="mf-venue" maxlength="80" placeholder="Jaise: Morhar Ground" value="${esc(s.venue)}"></div>
    </div>
    <label>Date and Time</label><input id="mf-datetime" type="datetime-local" value="${esc(s.matchDateTime)}">
    <h3>Ball Type</h3>
    <div class="mf-pills">${[['Tennis', '#8BD450'], ['Leather', '#E63946'], ['Other', '#FF8A1E']]
      .map(([b, dot]) => mfPill(s.ball === b, b, `mfKeepSetting();mf.setting.ball='${b}';mfRender()`, dot)).join('')}</div>
    <h3>Pitch Type</h3>
    <div class="mf-pills">${['Rough', 'Cement', 'Turf', 'Astroturf', 'Matting']
      .map(p => mfPill(s.pitchType === p, p.toUpperCase(), `mfKeepSetting();mf.setting.pitchType='${p}';mfRender()`)).join('')}</div>
    <h3>Match Ke Apne Rules</h3>
    ${rule('bye', 'Bye ka run hai?')}${rule('noBallRun', 'No-Ball par 1 run hai?')}
    ${rule('freeHit', 'Free Hit hai?')}${rule('wideRun', 'Wide par 1 run hai?')}
    <label class="mf-rule"><span>Wagon Wheel (chauka/chhakka ki disha)</span>
      <input type="checkbox" id="mf-wagon" ${s.wagonWheel ? 'checked' : ''}><span class="mf-tick">✓</span></label>
    <h3>Match Officials (naam chaaho to)</h3>
    <div class="mf-grid2">
      <div><label>Umpires</label><input id="mf-off-umpires" maxlength="80" placeholder="Umpire ka naam" value="${esc(s.officials.umpires)}"></div>
      <div><label>Scorers</label><input id="mf-off-scorers" maxlength="80" placeholder="Scorer ka naam" value="${esc(s.officials.scorers)}"></div>
      <div><label>Live Streamer</label><input id="mf-off-streamer" maxlength="80" placeholder="Live karne wale ka naam" value="${esc(s.officials.liveStreamer)}"></div>
      <div><label>Others</label><input id="mf-off-others" maxlength="80" placeholder="Aur koi naam" value="${esc(s.officials.others)}"></div>
    </div>
    <p class="mf-note">Match banate hi har khiladi ke email par OTP approval jayega — woh approve karega tabhi add hoga.</p>
  </div>
  <div class="mf-bottombar">
    <button type="button" class="mf-schedule" onclick="mfSchedule()">Schedule Match</button>
    <button type="button" class="mf-nextbar" onclick="mfToToss()">Next (Toss) →</button>
  </div>
  <button type="button" class="mf-back" onclick="mfKeepSetting();mfGo('teams')">← Team Badlo</button></div>`;
}
function mfValidateSquads() {
  const s = mf.setting;
  for (const side of ['A', 'B']) {
    if (!mf.teams[side]) return 'Team ' + side + ' pehle chuno';
    if (mf.squad[side].length < 2) return mfTeamName(side) + ' ke squad mein kam se kam 2 khiladi chuno (Select Squad)';
    if (mf.squad[side].length > s.playersPerTeam)
      return mfTeamName(side) + ' ke squad mein ' + mf.squad[side].length + ' khiladi hain, setting mein ek team mein ' + s.playersPerTeam + ' rakhe hain — squad kam karo ya khiladi badhao';
    if (!mf.squad[side].includes(mf.captain[side])) mf.captain[side] = mf.squad[side][0];
    if (mf.wk[side] && !mf.squad[side].includes(mf.wk[side])) mf.wk[side] = null;
    if (mf.twelfth[side] && mf.squad[side].includes(mf.twelfth[side])) mf.twelfth[side] = null;
  }
  const all = [...mf.squad.A, ...mf.squad.B, mf.twelfth.A, mf.twelfth.B].filter(Boolean);
  if (new Set(all).size !== all.length) return 'Ek khiladi dono team (ya 12th Man) mein nahi ho sakta — squad check karo';
  if (!s.city) return 'City / Town likho';
  if (!s.venue) return 'Ground ka naam likho';
  if (s.matchType === 'pair') {
    if (s.playersPerTeam % 2 !== 0 || s.playersPerTeam < 4 || s.playersPerTeam > 14)
      return 'Pair Cricket mein ek team mein khiladi jod sankhya (4, 6, 8, 10, 12 ya 14) rakho';
    for (const side of ['A', 'B'])
      if (mf.squad[side].length !== s.playersPerTeam)
        return 'Pair Cricket mein ' + mfTeamName(side) + ' mein poore ' + s.playersPerTeam + ' khiladi chahiye (abhi ' + mf.squad[side].length + ' hain) — har jodi ke 2 khiladi pakke hone chahiye';
  }
  if (s.oversPerBowler > s.overs && !['hundred', 'pair'].includes(s.matchType)) return 'Overs Per Bowler kul overs se zyada nahi ho sakta';
  if (s.powerplayOvers > s.overs && s.matchType !== 'pair') return 'Powerplay kul overs se zyada nahi ho sakta';
  return null;
}
async function mfSchedule() {
  mfKeepSetting();
  const err = mfValidateSquads();
  if (err) return toast(err);
  try {
    const d = await post('/api/announcements', { teamA: mfTeamName('A'), teamB: mfTeamName('B'),
      venue: mf.setting.venue, matchDateTime: mf.setting.matchDateTime,
      overs: mf.setting.matchType === 'hundred' ? 17 : mf.setting.overs,
      note: mf.setting.city + ' mein match hai — sab aana!' });
    mf.scheduled = true; mfSave();
    toast('Schedule ho gaya! ' + d.message + ' Ab Next (Toss) dabao.');
  } catch (e) { toast(e.message); }
}
function mfToToss() {
  mfKeepSetting();
  const err = mfValidateSquads();
  if (err) return toast(err);
  mfGo('toss');
}

// ---------- 4. Squad chunna ----------
const mfLastPlayed = p => p.lastPlayedAt
  ? 'Pichhla match khela tha — ' + new Date(p.lastPlayedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Abhi tak match nahi khela';
function mfPlayerRow(side, p, selected, onclick, badge) {
  return `<button type="button" class="mf-player ${selected ? 'on' : ''}" onclick="${onclick}">
    ${avatar(p)}<span class="grow"><strong>${nameJersey(p)}${badge || ''}</strong>
    <small>${esc(p.id)}${p.role ? ' • ' + esc(p.role) : ''}</small>
    <small class="mf-last">${mfLastPlayed(p)}</small></span>
    <span class="mf-check">${selected ? '✓' : ''}</span></button>`;
}
async function mfSearchPlayers(side, q) {
  if (!q.trim()) { mfSearchResults = []; return mfRender(); }
  try {
    const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
    mfSearchResults = players.map(mfNormPlayer);
  } catch { mfSearchResults = []; }
  mfRender();
  const el = document.querySelector('.mf-search');
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}
function mfAddToPool(side, pid) {
  const p = mfSearchResults.find(x => x.id === pid);
  if (!p) return;
  if (!mf.pool[side].some(x => x.id === pid)) mf.pool[side].push(p);
  if (mf.step === 'squad' && !mf.squad[side].includes(pid)) mf.squad[side].push(pid);
  mfSearchResults = []; mfRender();
  toast(p.name + ' jud gaya');
}
function mfToggleSquad(side, pid) {
  const i = mf.squad[side].indexOf(pid);
  if (i >= 0) mf.squad[side].splice(i, 1); else mf.squad[side].push(pid);
  mfRender();
}
function mfViewSquad() {
  const side = mf.side, s = mf.setting;
  const inPool = new Set(mf.pool[side].map(p => p.id));
  const fresh = mfSearchResults.filter(p => !inPool.has(p.id));
  app.innerHTML = `<div class="mf-wrap">${mfHead(esc(mfTeamName(side)) + ' — Squad Chuno',
    mf.squad[side].length + '/' + s.playersPerTeam + ' khiladi chune gaye • tick wala khelega')}
  <input class="mf-search" type="search" placeholder="Naam ya Player ID dhundho — naya khiladi jodo"
    oninput="clearTimeout(window._mfst);window._mfst=setTimeout(()=>mfSearchPlayers('${side}',this.value),350)">
  ${fresh.length ? `<p class="mf-note">Search se mile — tap karke squad mein jodo:</p>` +
    fresh.map(p => mfPlayerRow(side, p, false, `mfAddToPool('${side}','${p.id}')`)).join('') : ''}
  ${mf.pool[side].length ? mf.pool[side].map(p =>
    mfPlayerRow(side, p, mf.squad[side].includes(p.id), `mfToggleSquad('${side}','${p.id}')`,
      captainMark(mf.captain[side], p.id))).join('')
    : '<div class="card center"><p class="muted">Abhi khiladi nahi hain. Upar search karke Player ID se jodo, ya naya player banao.</p></div>'}
  <button type="button" class="btn ghost newplayerbtn" onclick="mfSave();openPlayerBanao('mf${side}')">➕ Naya Player Banao — yahin se Player ID milegi</button>
  <div class="mf-bottombar">
    <button type="button" class="mf-schedule" onclick="mfGo('setting')">← Setting</button>
    <button type="button" class="mf-nextbar" onclick="mfSquadNext()">Next →</button>
  </div></div>`;
}
function mfSquadNext() {
  const side = mf.side;
  if (mf.squad[side].length < 2) return toast('Squad mein kam se kam 2 khiladi chuno');
  if (mf.squad[side].length > mf.setting.playersPerTeam)
    return toast('Squad mein ' + mf.squad[side].length + ' khiladi hain — setting ke hisaab se ' + mf.setting.playersPerTeam + ' tak rakho');
  if (!mf.squad[side].includes(mf.captain[side])) mf.captain[side] = mf.squad[side][0];
  mf.roleTab = 'captain'; mfGo('roles');
}

// ---------- 5. Captain / WK / 12th Man ----------
function mfViewRoles() {
  const side = mf.side;
  const tab = (k, label) => `<button type="button" class="mf-tab ${mf.roleTab === k ? 'on' : ''}" onclick="mf.roleTab='${k}';mfSearchResults=[];mfRender()">${label}</button>`;
  let body = '';
  if (mf.roleTab === 'captain' || mf.roleTab === 'wk') {
    const key = mf.roleTab === 'captain' ? 'captain' : 'wk';
    body = `<p class="mf-note">${key === 'captain'
      ? 'Captain chuno — naam ke saath sunehra C badge lagega.'
      : 'Wicket Keeper chuno — naam ke saath WK badge lagega. Chaaho to koi na chuno.'}</p>` +
      mf.squad[side].map(pid => { const p = mfPlayer(side, pid);
        return mfPlayerRow(side, p, mf[key][side] === pid,
          `mf.${key}['${side}']=mf.${key}['${side}']==='${pid}'&&'${key}'==='wk'?null:'${pid}';mfRender()`,
          key === 'captain' ? captainMark(pid, pid) : ''); }).join('');
  } else {
    const reserve = mf.pool[side].filter(p => !mf.squad[side].includes(p.id));
    const inPool = new Set(mf.pool[side].map(p => p.id));
    const fresh = mfSearchResults.filter(p => !inPool.has(p.id));
    body = `<p class="mf-note">12th Man squad se bahar ka khiladi hoga. Use bhi email OTP approval jayega, aur zaroorat par substitute fielder ban sakta hai.</p>
    <input class="mf-search" type="search" placeholder="Naam ya Player ID dhundho"
      oninput="clearTimeout(window._mfst);window._mfst=setTimeout(()=>mfSearchPlayers('${side}',this.value),350)">
    ${fresh.map(p => mfPlayerRow(side, p, false, `mfAddToPool('${side}','${p.id}')`)).join('')}
    ${reserve.length ? reserve.map(p => mfPlayerRow(side, p, mf.twelfth[side] === p.id,
      `mf.twelfth['${side}']=mf.twelfth['${side}']==='${p.id}'?null:'${p.id}';mfRender()`)).join('')
      : '<div class="card center"><p class="muted">Squad se bahar koi khiladi nahi hai. Upar search karke jodo, ya 12th Man khaali chhod do.</p></div>'}
    <button type="button" class="btn ghost newplayerbtn" onclick="mfSave();openPlayerBanao('mf${side}')">➕ Naya Player Banao</button>`;
  }
  app.innerHTML = `<div class="mf-wrap">${mfHead(esc(mfTeamName(side)) + ' — Captain, WK, 12th Man', 'Teenon tab mein se chuno, phir Done dabao')}
  <div class="mf-tabs">${tab('captain', 'Captain')}${tab('wk', 'Wicket Keeper')}${tab('twelfth', '12th Man')}</div>
  ${body}
  <div class="mf-bottombar">
    <button type="button" class="mf-schedule" onclick="mfGo('squad')">← Squad</button>
    <button type="button" class="mf-nextbar" onclick="mfRolesDone()">Done ✓</button>
  </div></div>`;
}
function mfRolesDone() {
  const side = mf.side;
  if (!mf.squad[side].includes(mf.captain[side])) mf.captain[side] = mf.squad[side][0];
  toast(mfTeamName(side) + ' ka squad tay — Captain: ' + mfPlayer(side, mf.captain[side]).name);
  mfGo('setting');
}

// ---------- 6. Toss ----------
function mfFlipCoin() {
  const coin = document.getElementById('mf-coin');
  coin.classList.remove('flipping'); void coin.offsetWidth; coin.classList.add('flipping');
  setTimeout(() => {
    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    mf.toss.coinResult = result;
    mf.toss.winner = mf.toss.call === result ? mf.toss.callingTeam
      : (mf.toss.callingTeam === 'A' ? 'B' : 'A');
    mfRender();
    toast('Coin: ' + (result === 'heads' ? 'Heads' : 'Tails') + ' — ' + mfTeamName(mf.toss.winner) + ' toss jeeta!');
  }, 900);
}
function mfViewToss() {
  const t = mf.toss;
  const tab = (k, label) => `<button type="button" class="mf-tab ${t.mode === k ? 'on' : ''}" onclick="mf.toss.mode='${k}';mfRender()">${label}</button>`;
  const teamCards = (selected, key) => `<div class="mf-twocards">${['A', 'B'].map(side =>
    `<button type="button" class="mf-pickcard ${selected === side ? 'on' : ''}" onclick="mf.toss.${key}='${side}';mfRender()">
      ${mfLogo(side, 'mfmid')}<strong>${esc(mfTeamName(side))}</strong>
      ${selected === side ? '<span class="mf-cardtick">✓</span>' : ''}</button>`).join('')}</div>`;
  const decisionCards = `<h3 class="mf-q">Toss jeetne wala kya karega?</h3>
    <div class="mf-twocards">
      <button type="button" class="mf-pickcard ${t.decision === 'bat' ? 'on' : ''}" onclick="mf.toss.decision='bat';mfRender()">
        <span class="mf-baticon">🏏</span><strong>Bat</strong>${t.decision === 'bat' ? '<span class="mf-cardtick">✓</span>' : ''}</button>
      <button type="button" class="mf-pickcard ${t.decision === 'bowl' ? 'on' : ''}" onclick="mf.toss.decision='bowl';mfRender()">
        <span class="mf-baticon">⚾</span><strong>Bowl</strong>${t.decision === 'bowl' ? '<span class="mf-cardtick">✓</span>' : ''}</button>
    </div>`;
  let body = '';
  if (t.mode === 'website') {
    body = `<div class="mf-grid2">
      <div><label>Coin kaun mangega?</label><select onchange="mf.toss.callingTeam=this.value;mfSave()">
        <option value="A" ${t.callingTeam === 'A' ? 'selected' : ''}>${esc(mfTeamName('A'))}</option>
        <option value="B" ${t.callingTeam === 'B' ? 'selected' : ''}>${esc(mfTeamName('B'))}</option></select></div>
      <div><label>Heads ya Tails?</label><select onchange="mf.toss.call=this.value;mfSave()">
        <option value="heads" ${t.call === 'heads' ? 'selected' : ''}>Heads</option>
        <option value="tails" ${t.call === 'tails' ? 'selected' : ''}>Tails</option></select></div></div>
    <p class="mf-q center">Sikke par tap karo, sikka ghumega</p>
    <button type="button" id="mf-coin" class="mf-coin" onclick="mfFlipCoin()" aria-label="Coin toss karo">
      <img src="/logo.png" alt="BLC logo"></button>
    <p class="mf-note center">BLC ka apna sunehra sikka${t.coinResult
      ? ' • Coin: <strong>' + (t.coinResult === 'heads' ? 'Heads' : 'Tails') + '</strong>' : ''}</p>
    <h3 class="mf-q">Kaun toss jeeta?</h3>
    ${teamCards(t.winner, 'winner')}
    ${decisionCards}`;
  } else if (t.mode === 'outside') {
    body = `<p class="mf-note">Maidan mein toss ho gaya hai? Yahan sirf uska result dal do.</p>
    <h3 class="mf-q">Kaun toss jeeta?</h3>
    ${teamCards(t.winner, 'winner')}
    ${decisionCards}`;
  } else {
    body = `<p class="mf-note">Toss nahi karna hai? Koi baat nahi — seedha pehle batting karne wali team chuno.</p>
    <h3 class="mf-q">Pehle batting kaun karega?</h3>
    ${teamCards(t.battingFirst, 'battingFirst')}`;
  }
  app.innerHTML = `<div class="mf-wrap">${mfHead('Toss', esc(mfTeamName('A')) + ' vs ' + esc(mfTeamName('B')))}
  <div class="mf-tabs">${tab('website', '🪙 Website Coin')}${tab('outside', '🏏 Bahar Toss')}${tab('skip', '⏭️ Toss Skip')}</div>
  ${body}
  <p class="mf-note">Let's Play dabate hi match banega aur har khiladi ke email par OTP approval jayega. Sab approve karein tab innings shuru hogi.</p>
  <div class="mf-bottombar">
    <button type="button" class="mf-schedule" onclick="mfGo('setting')">← Setting</button>
    <button type="button" class="mf-nextbar" id="mf-letsplay" onclick="mfCreateMatch()">Let's Play ▶</button>
  </div></div>`;
}
async function mfCreateMatch() {
  const err = mfValidateSquads();
  if (err) return toast(err);
  const t = mf.toss, s = mf.setting;
  let toss;
  if (t.mode === 'skip') toss = { mode: 'skip', battingFirst: t.battingFirst };
  else {
    if (!t.winner) return toast(t.mode === 'website'
      ? 'Pehle sikke par tap karke toss karo, ya jeetne wali team chuno'
      : 'Bahar hue toss mein jeetne wali team chuno');
    toss = { mode: t.mode, winner: t.winner, decision: t.decision };
    if (t.mode === 'website' && t.coinResult)
      Object.assign(toss, { callingTeam: t.callingTeam, call: t.call, coinResult: t.coinResult });
  }
  const logoRef = side => mf.teams[side].hasLogoPhoto && mf.teams[side].id
    ? 'photo:' + mf.teams[side].id : mf.teams[side].logoId;
  const config = { teamA: mfTeamName('A'), teamB: mfTeamName('B'),
    matchType: s.matchType, overs: s.matchType === 'hundred' ? 17 : s.overs, followOnLead: s.followOnLead || 200,
    playersPerTeam: s.playersPerTeam, oversPerBowler: s.oversPerBowler,
    powerplayOvers: s.powerplayOvers, city: s.city, venue: s.venue,
    matchDateTime: s.matchDateTime, ball: s.ball, pitchType: s.pitchType,
    wagonWheel: s.wagonWheel, officials: s.officials, scheduled: mf.scheduled, toss,
    teamAPlayers: mf.squad.A, teamBPlayers: mf.squad.B,
    teamACaptain: mf.captain.A, teamBCaptain: mf.captain.B,
    teamAWicketKeeper: mf.wk.A, teamBWicketKeeper: mf.wk.B,
    teamA12thMan: mf.twelfth.A, teamB12thMan: mf.twelfth.B,
    teamALogo: logoRef('A'), teamBLogo: logoRef('B'), rules: s.rules };
  const btn = document.getElementById('mf-letsplay');
  if (btn) { btn.disabled = true; btn.textContent = 'Match ban raha hai…'; }
  try {
    const d = await post('/api/matches', { config, tournamentId: mf.tournamentId, fixtureId: mf.fixtureId });
    try { sessionStorage.removeItem(MF_KEY); } catch {}
    toast(d.message);
    location.hash = '#/match/' + d.matchId; route();
  } catch (e) {
    toast(e.message);
    if (btn) { btn.disabled = false; btn.textContent = "Let's Play ▶"; }
  }
}

// ---------- Naya flow shuru (viewNewMatch yahi bulata hai) ----------
async function mfStart(tournamentId, fixtureId) {
  await loadMyTeams();
  try { mfAllTeams = (await api('/api/teams')).teams || []; }
  catch { mfAllTeams = myTeams; }
  const draft = mfLoad();
  mf = draft && draft.setting ? draft : mfDefault();
  // Player Banao se wapas aaye ho to naya khiladi sahi squad mein jodo
  let pend = null;
  try { pend = JSON.parse(sessionStorage.getItem('blcs-pending-pick')); } catch {}
  if (pend && (pend.pick === 'mfA' || pend.pick === 'mfB') && pend.player) {
    const side = pend.pick === 'mfA' ? 'A' : 'B';
    try { sessionStorage.removeItem('blcs-pending-pick'); } catch {}
    if (!mf.pool[side].some(p => p.id === pend.player.id)) mf.pool[side].push(mfNormPlayer(pend.player));
    if (mf.step === 'squad' && !mf.squad[side].includes(pend.player.id)) mf.squad[side].push(pend.player.id);
    mf.side = side;
    toast(pend.player.name + ' (' + pend.player.id + ') jud gaya');
  }
  if (tournamentId && fixtureId && mf.fixtureId !== fixtureId) {
    mf = mfDefault(); mf.tournamentId = tournamentId; mf.fixtureId = fixtureId;
    try {
      const d = await api('/api/tournaments/' + tournamentId);
      const fixture = (d.fixtures || []).find(f => f.id === fixtureId);
      if (fixture && fixture.teamA && fixture.teamB) {
        await loadNames([...fixture.teamA.playerIds, ...fixture.teamB.playerIds]);
        for (const [side, ft] of [['A', fixture.teamA], ['B', fixture.teamB]]) {
          mfSetTeam(side, { id: ft.id, name: ft.name, city: '', logoId: ft.logoId,
            hasLogoPhoto: false, captainId: ft.captainId },
            ft.playerIds.map(pid => playerInfo[pid] || { id: pid, name: pid }));
        }
        mf.setting.playersPerTeam = Math.max(mf.squad.A.length, mf.squad.B.length, 2);
        mf.step = 'setting';
        toast('Fixture ki dono team aa gayi — setting karke toss karo');
      }
    } catch { /* fixture na mile to aam flow */ }
  } else if (tournamentId) { mf.tournamentId = tournamentId; mf.fixtureId = fixtureId; }
  mfRender();
}

// ---------- 7. Innings shuru — Striker / Non-Striker / Bowler bade card ----------
const innPick = {};
function inningsPickerHtml(prefix, batIds, bowlIds, batName, bowlName) {
  const cur = innPick[prefix] || (innPick[prefix] = {
    op1: batIds[0], op2: batIds[1] || batIds[0], fb: bowlIds[0], open: null });
  if (!batIds.includes(cur.op1)) cur.op1 = batIds[0];
  if (!batIds.includes(cur.op2) || cur.op2 === cur.op1) cur.op2 = batIds.find(id => id !== cur.op1) || batIds[0];
  if (!bowlIds.includes(cur.fb)) cur.fb = bowlIds[0];
  const card = (key, label, ids, teamLabel) => {
    const pid = cur[key], p = playerInfo[pid] || { id: pid, name: pid };
    const open = cur.open === key;
    return `<div class="mf-inncard ${open ? 'open' : ''}">
      <button type="button" class="mf-innhead" onclick="innPick['${prefix}'].open=innPick['${prefix}'].open==='${key}'?null:'${key}';route()">
        ${avatar(p)}<span class="grow"><small>${label} • ${esc(teamLabel)}</small>
        <strong>${nameJersey(p)}</strong></span><span class="mf-innarrow">${open ? '▲' : '▼'}</span></button>
      ${open ? `<div class="mf-innlist">${ids.map(id => { const pl = playerInfo[id] || { id, name: id };
        return `<button type="button" class="mf-player ${cur[key] === id ? 'on' : ''}"
          onclick="innPick['${prefix}'].${key}='${id}';innPick['${prefix}'].open=null;route()">
          ${avatar(pl, 'small')}<span class="grow"><strong>${nameJersey(pl)}</strong><small>${esc(id)}</small></span>
          <span class="mf-check">${cur[key] === id ? '✓' : ''}</span></button>`; }).join('')}</div>` : ''}
    </div>`;
  };
  return `<div class="mf-innings">
    ${card('op1', 'Striker', batIds, batName)}
    ${card('op2', 'Non-Striker', batIds, batName)}
    ${card('fb', 'Bowler', bowlIds, bowlName)}
    <input type="hidden" id="${prefix}op1" value="${esc(cur.op1)}">
    <input type="hidden" id="${prefix}op2" value="${esc(cur.op2)}">
    <input type="hidden" id="${prefix}fb" value="${esc(cur.fb)}">
  </div>`;
}
function matchRulesHtml(m) {
  const c = m.config, r = c.rules || {};
  const yn = v => v ? 'Hai' : 'Nahi hai';
  const off = c.officials || {};
  const rows = [
    ['Match Type', matchTypeLabelHi(c)],
    ['Overs', c.matchType === 'hundred' ? '100 ball' : c.matchType === 'pair' ? 'Har jodi ' + c.overs + ' over' : c.matchType === 'test' ? 'Ek innings ' + c.overs + ' over ki hadd' : c.overs + ' over'],
    ['Ek Bowler Ke Overs', c.oversPerBowler ? c.oversPerBowler + ' over tak' : 'Koi hadd nahi'],
    ['Powerplay', c.powerplayOvers ? 'Pehle ' + c.powerplayOvers + ' over' : 'Off'],
    ['Ball / Pitch', (c.ball || 'Tennis') + ' / ' + (c.pitchType || '—')],
    ['Bye', yn(r.bye)], ['No-Ball Run', yn(r.noBallRun)],
    ['Free Hit', yn(r.freeHit)], ['Wide Run', yn(r.wideRun)],
    ['Wagon Wheel', c.wagonWheel === false ? 'Off' : 'On'],
    ['Sheher / Ground', [c.city, c.venue].filter(Boolean).join(' • ') || '—'],
    ['Umpires', off.umpires || '—'], ['Scorers', off.scorers || '—'],
    ['Live Streamer', off.liveStreamer || '—'], ['Others', off.others || '—'],
  ];
  return `<div class="mf-rulesbox">${rows.map(([k, v]) =>
    `<div><span>${k}</span><strong>${esc(v)}</strong></div>`).join('')}</div>`;
}
