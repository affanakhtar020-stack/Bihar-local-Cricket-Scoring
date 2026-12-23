// Bihar Local Cricket Scoring — frontend (Roman Hindi + simple English)
const app = document.getElementById('app');
let me = null, pollTimer = null, scoreSmall = false;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block'; setTimeout(() => t.style.display = 'none', 3600); }
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'content-type': 'application/json' }, ...opts });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Kuch galat ho gaya');
  return d;
}
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });
// DP (profile photo) — na ho to naam ke pehle akshar wala gol design
const avatar = (player, cls = '') => player && player.hasPhoto
  ? `<img class="avatar ${cls}" src="/api/players/${player.id}/photo" alt="" onerror="this.outerHTML='<span class=\'avatar ${cls} initial\'>${esc((player.name || '?')[0].toUpperCase())}</span>'">`
  : `<span class="avatar ${cls} initial">${esc(((player && player.name) || '?')[0].toUpperCase())}</span>`;
const nameJersey = player => esc(player.name) + (player.jerseyNumber ? ` <span class="jersey">#${player.jerseyNumber}</span>` : '');
// Photo ko browser mein chhota karo (512px, JPEG) taaki lagbhag 200KB ke andar rahe
function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('DP sirf photo honi chahiye'));
    const img = new Image();
    img.onload = () => {
      let size = 512, quality = 0.82, out = '';
      for (let i = 0; i < 6; i++) {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL('image/jpeg', quality);
        if (out.length <= 270000) break;
        size = Math.round(size * 0.75); quality = Math.max(0.5, quality - 0.1);
      }
      URL.revokeObjectURL(img.src);
      if (out.length > 280000) reject(new Error('DP bahut badi hai, chhoti photo chuno'));
      else resolve(out);
    };
    img.onerror = () => reject(new Error('Photo khul nahi rahi, dusri photo chuno'));
    img.src = URL.createObjectURL(file);
  });
}
function nav() {
  const links = [['#/','🏠','Home'],['#/live','🔴','Live'],['#/tournament','🏆','Tournament'],['#/players','👤','Khiladi'],
    me ? ['#/profile','⭐','Meri Profile'] : ['#/login','🔑','Login']];
  const cur = location.hash || '#/';
  const item = ([h,ic,t]) =>
    `<a href="${h}" class="${cur.startsWith(h) && h !== '#/' || cur === h ? 'active' : ''}"><span class="ic">${ic}</span><span class="lbl">${t}</span></a>`;
  const searchItem = `<button type="button" class="navsearch" aria-label="Player search karo" onclick="openPlayerSearch()">` +
    `<span class="ic"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg></span>` +
    `<span class="lbl">Search</span></button>`;
  document.getElementById('bottomnav').innerHTML =
    links.slice(0, 4).map(item).join('') + searchItem + item(links[4]);
  document.getElementById('topnav').innerHTML = me
    ? `<span class="muted">${esc(me.name)} (${esc(me.id)})</span><button onclick="logout()">Logout</button>`
    : `<a href="#/login">Login</a><a href="#/register">Account Banao</a>`;
}
async function logout() { await post('/api/logout', {}); me = null; nav(); location.hash = '#/'; route(); }
const overs = b => `${Math.floor(b/6)}.${b%6}`;
function scoreLine(m) {
  if (!m.state) return '<span class="muted">Approval baaki hai</span>';
  const inn = m.state.innings[m.state.current];
  const team = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  return `<strong>${esc(team)} ${inn.runs}/${inn.wickets}</strong> <span class="muted">(${overs(inn.legalBalls)}/${m.config.overs} over)</span>` +
    (m.state.target && m.state.current === 1 ? ` <span class="muted">Target ${m.state.target}</span>` : '');
}
function matchCard(m) {
  return `<div class="card"><div class="row"><div><strong>${esc(m.config.teamA)} vs ${esc(m.config.teamB)}</strong>
    <div>${scoreLine(m)}</div><div class="muted">${esc(m.result || '')}</div></div>
    <div style="flex:0">${m.status === 'live' ? '<span class="livebadge">LIVE</span>' : `<span class="chip">${esc(m.status)}</span>`}
    <div style="margin-top:8px"><a class="btn ghost" href="#/match/${m.id}">Live Dekho</a></div></div></div></div>`;
}

async function viewHome() {
  const { matches } = await api('/api/matches');
  app.innerHTML = `
  <div class="card hero"><div style="font-size:44px">🏏</div>
    <h1>Bihar Local Cricket Scoring</h1>
    <p>Bol kar score karo, live link WhatsApp par bhej do, dost ghar baithe live dekhein.<br>
    Founder &amp; Owner: <strong>Affan Ansari</strong>, Gaya (Bihar) • Sab kuch <strong>FREE</strong></p>
    ${me ? '' : '<a class="btn" href="#/register">Free Account Banao</a>'}</div>
  <div id="homestats"></div>
  <div class="grid2">
    <a class="bigchoice" href="#/new-match"><div class="ic">⚡</div><h2>Normal Match</h2><p>Ek aam match ke liye — team banao, khelo, live score karo</p></a>
    <a class="bigchoice" href="#/tournament"><div class="ic">🏆</div><h2>Tournament</h2><p>Tournament banao, team jodo, points table aur knockout</p></a>
  </div>
  <h2>Live aur haal ke match</h2>
  ${matches.length ? matches.map(matchCard).join('') : '<div class="card muted">Abhi koi match nahi hai. Pehla match aap shuru karo!</div>'}`;
  // Live ginati — asal database se. API fail ho to patti chhup jaye, error na dikhe.
  try {
    const s = await api('/api/stats');
    const box = document.getElementById('homestats');
    if (box) box.innerHTML = `<div class="homestats">
      <div class="hstat gold"><b>${Number(s.players) || 0}</b><span>Players Jud Chuke Hain</span></div>
      <div class="hstat"><b>${Number(s.matches) || 0}</b><span>Matches</span></div>
      <div class="hstat"><b>${Number(s.tournaments) || 0}</b><span>Tournaments</span></div>
    </div>`;
  } catch { /* stats na aaye to kuch mat dikhao */ }
}
async function viewLive() {
  const { matches } = await api('/api/matches');
  app.innerHTML = `<h2>Live Match</h2>` + (matches.filter(m => m.status === 'live').map(matchCard).join('') ||
    '<div class="card muted">Abhi koi match live nahi hai.</div>') +
    `<h2>Ho chuke match</h2>` + matches.filter(m => m.status !== 'live').map(matchCard).join('');
}

function authForm(isRegister) {
  app.innerHTML = `<div class="card" style="max-width:520px;margin:auto">
  <h2>${isRegister ? 'Account Banao — Player ID milegi' : 'Login Karo'}</h2>
  <form id="authform">
  ${isRegister ? `<label>Poora Naam</label><input name="name" required>
  <label>Gaon / Sheher</label><input name="city" placeholder="Jaise: Gaya">
  <div class="row"><div><label>Batting Hand</label><select name="battingHand"><option>Right</option><option>Left</option></select></div>
  <div><label>Role</label><select name="role"><option>Batsman</option><option>Bowler</option><option>All-rounder</option><option>Wicket-keeper</option></select></div></div>
  <div class="row"><div><label>Bowling Hand</label><select name="bowlingHand"><option>Right</option><option>Left</option></select></div>
  <div><label>Bowling Style</label><select name="bowlingStyle"><option>None</option><option>Fast</option><option>Medium</option><option>Spin</option><option>Off-Spin</option><option>Leg-Spin</option></select></div></div>
  <label>Batting Position</label><select name="battingPosition"><option>Opener</option><option>Middle Order</option><option>Finisher</option><option>Tail Ender</option></select>
  <label>Jersey Number (1-999, chaaho to)</label><input name="jerseyNumber" type="number" min="1" max="999" placeholder="Jaise: 18">
  <label>DP — Profile Photo (chaaho to)</label><input id="dpfile" type="file" accept="image/*">
  <div id="dppreview"></div>` : ''}
  <label>Email (Gmail)</label><input name="email" type="email" required>
  <label>Password</label><input name="password" type="password" required minlength="6">
  <button class="btn" style="width:100%">${isRegister ? 'Email par Code Bhejo' : 'Login'}</button></form>
  <div id="codebox"></div>
  <p class="muted">${isRegister ? 'Code aapke email par jayega. Code dalne par hi account khulega.' : 'Account nahi hai? <a href="#/register">Account banao</a>'}</p></div>`;
  const dpInput = document.getElementById('dpfile');
  if (dpInput) dpInput.onchange = async () => {
    try { const data = await compressPhoto(dpInput.files[0]);
      document.getElementById('dppreview').innerHTML = `<img class="avatar big" src="${data}" alt="">`; }
    catch (err) { toast(err.message); }
  };
  document.getElementById('authform').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      if (!isRegister) { me = (await post('/api/login', fd)).user; nav(); location.hash = '#/'; route(); return; }
      const dpFile = document.getElementById('dpfile')?.files?.[0];
      if (dpFile) fd.photo = await compressPhoto(dpFile);
      await post('/api/register', fd);
      document.getElementById('codebox').innerHTML = `<hr><label>Email par aaya 6-ank ka code dalo</label>
        <input id="otpcode" inputmode="numeric" maxlength="6" placeholder="123456">
        <button class="btn ok" style="width:100%" id="verifybtn">Code Daal Kar Account Kholo</button>`;
      document.getElementById('verifybtn').onclick = async () => {
        try {
          me = (await post('/api/register/verify', { email: fd.email, code: document.getElementById('otpcode').value })).user;
          nav(); toast(`Account ban gaya! Aapki Player ID: ${me.id}`); location.hash = '#/profile'; route();
        } catch (err) { toast(err.message); }
      };
    } catch (err) { toast(err.message); }
  };
}

// ---------- Public player search (naam ya Player ID se) ----------
function playerResultCard(p) {
  const c = p.careerSummary || {};
  return `<a class="searchresult" href="#/player/${esc(p.id)}" onclick="closePlayerSearch()">${avatar(p)}
    <span class="grow"><strong>${nameJersey(p)}</strong> <span class="chip">${esc(p.id)}</span><br>
    <span class="muted">${esc(p.style)}${p.city ? ' • ' + esc(p.city) : ''}</span><br>
    <span class="muted">Match ${c.matches || 0} • Run ${c.runs || 0} • Wicket ${c.wickets || 0} • Man of the Match ${c.motm || 0}</span></span>
    <span class="go">›</span></a>`;
}
let searchSeq = 0;
function wirePlayerSearch(input, box) {
  let timer = null;
  input.oninput = () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) { box.innerHTML = '<p class="muted">Player ka naam ya Player ID likho, profile yahin aa jayegi.</p>'; return; }
    timer = setTimeout(async () => {
      const seq = ++searchSeq;
      try {
        const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
        if (seq !== searchSeq) return;
        box.innerHTML = players.length ? players.map(playerResultCard).join('')
          : '<p class="muted">Is naam/ID ka koi player nahi mila</p>';
      } catch { if (seq === searchSeq) box.innerHTML = '<p class="muted">Search nahi ho paya, phir try karo.</p>'; }
    }, 220);
  };
}
function openPlayerSearch() {
  const sheet = document.getElementById('searchsheet');
  sheet.hidden = false;
  const input = document.getElementById('globalsearch');
  wirePlayerSearch(input, document.getElementById('globalsearchresults'));
  setTimeout(() => input.focus(), 60);
}
function closePlayerSearch() { document.getElementById('searchsheet').hidden = true; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePlayerSearch(); });

async function viewPlayers() {
  app.innerHTML = `<div class="card"><h2>Khiladi Dhundho</h2>
    <input id="q" type="search" autocomplete="off" placeholder="Naam ya Player ID likho (jaise BLCS-XXXX)">
    <div id="results"><p class="muted">Player ka naam ya Player ID likho, profile yahin aa jayegi.</p></div></div>`;
  wirePlayerSearch(document.getElementById('q'), document.getElementById('results'));
}
async function viewPlayer(id) {
  const { player, career } = await api('/api/players/' + id);
  const stats = [['Match', career.matches], ['Run', career.runs], ['Chauke (4s)', career.fours], ['Chhakke (6s)', career.sixes],
    ['Shatak', career.hundreds || 0], ['Ardhashatak', career.fifties || 0], ['Sabse Bada Score', career.best],
    ['Strike Rate', career.strikeRate], ['Average', career.average], ['Wicket', career.wickets],
    ['Man of the Match', career.motm], ['Man of the Series', career.mots]];
  const isMe = me && me.id === player.id;
  app.innerHTML = `<div class="card center">${avatar(player, 'big')}
    <h2>${nameJersey(player)}</h2><span class="chip">${esc(player.id)}</span>
    <p class="muted">${esc(player.style)} • ${esc(player.battingPosition)}${player.city ? ' • ' + esc(player.city) : ''}</p>
    <p class="muted">Batting: ${esc(player.battingHand)}-hand • Bowling: ${esc(player.bowlingHand)}-arm ${esc(player.bowlingStyle)} • Role: ${esc(player.role)}</p></div>
    ${isMe ? `<div class="card"><h3>DP aur Jersey Number Badlo</h3>
      <label>Jersey Number (1-999)</label><input id="editjersey" type="number" min="1" max="999" value="${player.jerseyNumber ?? ''}" placeholder="Jaise: 18">
      <label>DP — Nayi Profile Photo</label><input id="editdp" type="file" accept="image/*">
      <div class="row"><button class="btn" onclick="saveProfile()">Save Karo</button>
      ${player.hasPhoto ? '<button class="btn ghost" onclick="removeDp()">DP Hatao</button>' : ''}</div></div>` : ''}
    <div class="card"><h3>Career Record</h3><div class="statgrid">
    ${stats.map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('')}</div></div>`;
}

async function saveProfile() {
  try {
    const body = { jerseyNumber: document.getElementById('editjersey').value };
    const f = document.getElementById('editdp').files[0];
    if (f) body.photo = await compressPhoto(f);
    me = (await post('/api/me/profile', body)).user;
    playerInfo[me.id] = me; nav(); toast('DP / jersey save ho gaya'); viewPlayer(me.id);
  } catch (e) { toast(e.message); }
}
async function removeDp() {
  try { me = (await post('/api/me/profile', { photo: null })).user;
    playerInfo[me.id] = me; toast('DP hata di gayi'); viewPlayer(me.id); }
  catch (e) { toast(e.message); }
}

// ---------- Match banana ----------
function playerPicker(id, label) {
  return `<label>${label} — Player ID se khiladi jodo</label>
  <div class="row"><input id="${id}-search" placeholder="Naam ya Player ID dhundho"><button type="button" class="btn ghost" style="flex:0" onclick="searchPick('${id}')">Dhundho</button></div>
  <div id="${id}-results"></div><div id="${id}-chosen"></div>`;
}
const chosen = { teamA: [], teamB: [], tourney: [] };
async function searchPick(id) {
  const q = document.getElementById(id + '-search').value;
  const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
  document.getElementById(id + '-results').innerHTML = players.map(p =>
    `<div class="switch"><span class="playerline">${avatar(p)}<span>${nameJersey(p)} <span class="chip">${esc(p.id)}</span> <span class="muted">${esc(p.style)}</span></span></span>
     <button type="button" class="btn ghost" onclick="pickPlayer('${id}','${p.id}','${esc(p.name)}')">Add Karo</button></div>`).join('')
    || '<p class="muted">Nahi mila. Bina Player ID koi add nahi hoga — pehle uska account banwao.</p>';
}
function pickPlayer(id, pid, name) {
  if (!chosen[id].some(p => p.id === pid)) chosen[id].push({ id: pid, name });
  renderChosen(id);
}
function renderChosen(id) {
  document.getElementById(id + '-chosen').innerHTML = chosen[id].map((p, i) =>
    `<span class="chip">${i + 1}. ${esc(p.name)} (${esc(p.id)}) <a href="javascript:void(0)" onclick="chosen['${id}'].splice(${i},1);renderChosen('${id}')">✕</a></span>`).join('');
}
async function viewNewMatch(tournamentId = null) {
  if (!me) { app.innerHTML = '<div class="card">Match karwane ke liye pehle <a href="#/login">login</a> karo. Account nahi hai to <a href="#/register">free account banao</a>.</div>'; return; }
  chosen.teamA = [{ id: me.id, name: me.name }]; chosen.teamB = [];
  app.innerHTML = `<div class="card"><h2>${tournamentId ? 'Tournament Match' : 'Normal Match'} Banao</h2>
  <form id="matchform">
  <div class="row"><div><label>Team A ka Naam</label><input name="teamA" required placeholder="Jaise: Gaya Strikers"></div>
  <div><label>Team B ka Naam</label><input name="teamB" required placeholder="Jaise: Sherghati Kings"></div></div>
  <div class="row"><div><label>Overs</label><input name="overs" type="number" value="10" min="1" max="50"></div>
  <div><label>Ek Team mein Khiladi</label><input name="playersPerTeam" type="number" value="11" min="2" max="11"></div>
  <div><label>Ball</label><select name="ball"><option>Tennis</option><option>Leather</option></select></div></div>
  <h3>Match ke Apne Rules</h3>
  <div class="switch"><span>Bye ka run hai?</span><input type="checkbox" name="bye" checked></div>
  <div class="switch"><span>No-Ball par 1 run hai?</span><input type="checkbox" name="noBallRun" checked></div>
  <div class="switch"><span>Free Hit hai?</span><input type="checkbox" name="freeHit" checked></div>
  <div class="switch"><span>Wide par 1 run hai?</span><input type="checkbox" name="wideRun" checked></div>
  ${playerPicker('teamA', 'Team A ke Khiladi')}
  ${playerPicker('teamB', 'Team B ke Khiladi')}
  <p class="muted">Match banate hi har khiladi ke email par OTP jayega. Woh approve karega tabhi add hoga — bina ijazat kisi ki profile kharab nahi hogi.</p>
  <button class="btn" style="width:100%">Match Banao, OTP Bhejo</button></form></div>`;
  renderChosen('teamA');
  document.getElementById('matchform').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const config = { teamA: fd.get('teamA'), teamB: fd.get('teamB'), overs: +fd.get('overs'),
      playersPerTeam: +fd.get('playersPerTeam'), ball: fd.get('ball'),
      teamAPlayers: chosen.teamA.map(p => p.id), teamBPlayers: chosen.teamB.map(p => p.id),
      rules: { bye: !!fd.get('bye'), noBallRun: !!fd.get('noBallRun'), freeHit: !!fd.get('freeHit'), wideRun: !!fd.get('wideRun') } };
    try {
      const d = await post('/api/matches', { config, tournamentId });
      toast(d.message); location.hash = '#/match/' + d.matchId; route();
    } catch (err) { toast(err.message); }
  };
}

// ---------- Match screen (live + scoring) ----------
let playerInfo = {};
async function loadNames(ids) {
  for (const id of ids) if (!playerInfo[id]) {
    try { playerInfo[id] = (await api('/api/players/' + id)).player; }
    catch { playerInfo[id] = { id, name: id }; }
  }
}
const pname = id => playerInfo[id] ? nameJersey(playerInfo[id]) : esc(id);
const pavatar = (id, cls = 'small') => avatar(playerInfo[id] || { id, name: id }, cls);
async function viewMatch(id) {
  const { match: m } = await api('/api/matches/' + id);
  await loadNames([...m.config.teamAPlayers, ...m.config.teamBPlayers]);
  const isCreator = me && me.id === m.creatorId;
  if (m.status === 'pending_approval') {
    const all = [...m.config.teamAPlayers, ...m.config.teamBPlayers];
    app.innerHTML = `<div class="card"><h2>${esc(m.config.teamA)} vs ${esc(m.config.teamB)}</h2>
    <p>Har khiladi ko apne email par aaya OTP dal kar approve karna hai. Sab approve karein tab match shuru hoga.</p>
    ${all.map(pid => `<div class="switch"><span class="playerline">${pavatar(pid)}<span>${pname(pid)} <span class="chip">${esc(pid)}</span></span></span>
      ${m.approvals[pid] ? '<span style="color:var(--ok);font-weight:800">✓ Approved</span>'
        : `<span class="row" style="flex:0"><input id="otp-${pid}" placeholder="OTP" maxlength="6" style="width:90px;margin:0">
           <button class="btn" onclick="approvePlayer('${m.id}','${pid}')">Approve</button></span>`}</div>`).join('')}
    ${isCreator ? `<hr><h3>Match Shuru Karo</h3>
      <label>Pehle batting kaun karega?</label><select id="batfirst"><option value="A">${esc(m.config.teamA)}</option><option value="B">${esc(m.config.teamB)}</option></select>
      <label>Opener 1 (Striker)</label><select id="op1"></select>
      <label>Opener 2</label><select id="op2"></select>
      <label>Pehla Bowler</label><select id="fb"></select>
      <button class="btn ok" style="width:100%" onclick="startMatch('${m.id}')">▶ Match Shuru Karo</button>` : ''}
    </div>`;
    if (isCreator) fillStartSelects(m);
    return;
  }
  renderMatch(m, isCreator);
  clearInterval(pollTimer);
  if (m.status === 'live' || m.status === 'innings_break')
    pollTimer = setInterval(async () => {
      if (!location.hash.startsWith('#/match/' + id)) return clearInterval(pollTimer);
      const fresh = (await api('/api/matches/' + id)).match;
      if (fresh.updatedAt !== m.updatedAt) viewMatch(id);
    }, 3000);
}
function fillStartSelects(m) {
  const fill = (el, ids) => document.getElementById(el).innerHTML = ids.map(pid => `<option value="${pid}">${pname(pid)}</option>`).join('');
  const update = () => {
    const first = document.getElementById('batfirst').value;
    fill('op1', first === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers);
    fill('op2', first === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers);
    fill('fb', first === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers);
    document.getElementById('op2').selectedIndex = 1;
  };
  document.getElementById('batfirst').onchange = update; update();
}
async function approvePlayer(matchId, pid) {
  try { await post(`/api/matches/${matchId}/approve`, { playerId: pid, code: document.getElementById('otp-' + pid).value });
    toast('Approve ho gaya'); viewMatch(matchId); } catch (e) { toast(e.message); }
}
async function startMatch(id) {
  try {
    await post(`/api/matches/${id}/start`, { battingFirst: document.getElementById('batfirst').value,
      openers: [document.getElementById('op1').value, document.getElementById('op2').value],
      firstBowler: document.getElementById('fb').value });
    viewMatch(id);
  } catch (e) { toast(e.message); }
}
function ballChip(b) {
  const cls = b === 'W' ? 'wicket' : (b === '4' || b === '6') ? 'boundary' : /[A-Za-z]/.test(b) ? 'extra' : '';
  return `<span class="ball ${cls}">${esc(b)}</span>`;
}
function renderMatch(m, isCreator) {
  const st = m.state, inn = st.innings[st.current];
  const teamName = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const batRow = pid => { const b = inn.batting[pid] || { runs: 0, balls: 0 };
    return `<div class="${pid === inn.strikerId ? 'striker' : ''}">${pavatar(pid)} ${pid === inn.strikerId ? '🏏 ' : ''}${pname(pid)}<br><strong>${b.runs}</strong> <span class="muted">(${b.balls})</span></div>`; };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, maidens: 0, runs: 0, wickets: 0 };
  const needRun = st.current === 1 && st.target ? st.target - inn.runs : null;
  const ballsLeft = m.config.overs * 6 - inn.legalBalls;
  app.innerHTML = `<div class="scoring">
  <div class="scorehead">
    <button class="roundbtn" onclick="location.hash='#/'">‹</button>
    <strong>${esc(teamName)}</strong>
    <span><button class="roundbtn" title="Live link share karo" onclick="shareMatch()">↗</button>
    <button class="roundbtn" title="Score chhota-bada" onclick="scoreSmall=!scoreSmall;viewMatch('${m.id}')">⚙</button></span>
  </div>
  <div class="center" style="margin-top:10px">
    ${m.status === 'live' ? '<span class="livebadge">LIVE</span>' : ''}
    <div class="scorebig ${scoreSmall ? 'small' : ''}">${inn.runs}/${inn.wickets} <span class="muted" style="font-size:.45em">(${overs(inn.legalBalls)}/${m.config.overs})</span></div>
    <div class="muted">${esc(m.config.teamA)} vs ${esc(m.config.teamB)}${inn.freeHit ? ' • <strong style="color:var(--warn)">FREE HIT</strong>' : ''}
    ${needRun !== null && st.status === 'live' ? ` • Jeetne ke liye ${needRun} run, ${ballsLeft} ball baaki` : ''}</div>
    ${m.result ? `<h3 style="color:var(--ok)">${esc(m.result)}</h3>` : ''}
    ${st.motm ? `<div class="card" style="border-color:var(--warn)"><div style="font-size:34px">🏆</div>
      <strong>Man of the Match: ${pname(st.motm.playerId)}</strong><div class="muted">${esc(st.motm.reason)}</div></div>` : ''}
  </div>
  <div class="batsmen">${batRow(inn.strikerId)}${batRow(inn.nonStrikerId)}</div>
  <div class="bowlerline"><span>${pavatar(inn.bowlerId)} ⚾ ${pname(inn.bowlerId)}</span><strong>${overs(bw.balls)}-${bw.maidens}-${bw.runs}-${bw.wickets}</strong></div>
  <div class="center">${(inn.overBalls.length ? inn.overBalls : inn.lastOverBalls).map(ballChip).join('') || '<span class="muted">Over shuru hone wala hai</span>'}</div>
  ${isCreator && st.status === 'live' ? scoringPad(m, inn) : ''}
  ${isCreator && st.status === 'innings_break' ? secondInningsForm(m) : ''}
  ${scorecardHtml(m)}
  </div>`;
}
function scoringPad(m, inn) {
  if (inn.needBatsman) {
    const team = inn.battingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    const avail = team.filter(pid => !inn.batting[pid] || (!inn.batting[pid].out && pid !== inn.nonStrikerId));
    return `<div class="card"><h3>Wicket gira! Naya batsman chuno</h3>
      ${avail.map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${m.id}',{type:'new_batsman',playerId:'${pid}'})">${pname(pid)}</button>`).join('')}</div>`;
  }
  if (inn.needBowler) {
    const team = inn.bowlingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    return `<div class="card"><h3>Over khatam! Naya bowler chuno</h3>
      ${team.filter(pid => pid !== inn.prevBowlerId).map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${m.id}',{type:'new_bowler',playerId:'${pid}'})">${pname(pid)}</button>`).join('')}</div>`;
  }
  const r = m.config.rules;
  return `<div class="pad">
    <button onclick="sendBall('${m.id}',{type:'run',runs:0})">0</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:1})">1</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:2})">2</button>
    <button class="undo" onclick="undoBall('${m.id}')">UNDO</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:3})">3</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:4})">4<small>FOUR</small></button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:6})">6<small>SIX</small></button>
    <button class="out" onclick="wicketMenu('${m.id}')">OUT</button>
    <button class="extra" onclick="sendBall('${m.id}',{type:'wide',runs:0})">Wide</button>
    <button class="extra" onclick="sendBall('${m.id}',{type:'noball',runs:0})">No Ball</button>
    ${r.bye ? `<button class="extra" onclick="sendBall('${m.id}',{type:'bye',runs:1})">Bye 1</button>` : '<button class="extra" disabled>Bye nahi hai</button>'}
    <button class="extra" onclick="sendBall('${m.id}',{type:'legbye',runs:1})">Leg Bye 1</button>
    <button class="mic" style="grid-column:span 4" onclick="voiceScore('${m.id}')">🎤 Bol Ke Score Karo — "chauka", "chhakka", "wicket", "wide"</button>
  </div><div id="wicketbox"></div>`;
}
function wicketMenu(id) {
  document.getElementById('wicketbox').innerHTML = `<div class="card"><h3>Out kaise hua?</h3>
  ${['bowled','caught','lbw','runout','stumped','hitwicket'].map(k =>
    `<button class="btn danger" style="margin:4px" onclick="sendBall('${id}',{type:'wicket',kind:'${k}'})">${k}</button>`).join('')}</div>`;
}
function secondInningsForm(m) {
  const first = m.state.innings[0];
  const batTeam = first.bowlingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const bowlTeam = first.bowlingTeam === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const opts = ids => ids.map(pid => `<option value="${pid}">${pname(pid)}</option>`).join('');
  return `<div class="card"><h3>Pehli innings khatam — Target ${m.state.target}</h3>
    <label>Opener 1</label><select id="s-op1">${opts(batTeam)}</select>
    <label>Opener 2</label><select id="s-op2">${opts(batTeam)}</select>
    <label>Pehla Bowler</label><select id="s-fb">${opts(bowlTeam)}</select>
    <button class="btn ok" style="width:100%" onclick="startSecond('${m.id}')">Dusri Innings Shuru Karo</button></div>`;
}
async function startSecond(id) {
  try { await post(`/api/matches/${id}/second-innings`, { openers: [document.getElementById('s-op1').value, document.getElementById('s-op2').value], firstBowler: document.getElementById('s-fb').value }); viewMatch(id); }
  catch (e) { toast(e.message); }
}
async function sendBall(id, event) {
  try { await post(`/api/matches/${id}/ball`, { event }); viewMatch(id); } catch (e) { toast(e.message); }
}
async function undoBall(id) {
  try { await post(`/api/matches/${id}/undo`, {}); viewMatch(id); } catch (e) { toast(e.message); }
}
function shareMatch() {
  const link = location.href;
  if (navigator.share) navigator.share({ title: 'Live Cricket Score', text: 'Live score dekho:', url: link });
  else { navigator.clipboard?.writeText(link); toast('Live link copy ho gaya, WhatsApp par bhej do'); }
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
function scorecardHtml(m) {
  return m.state.innings.map((inn, i) => `<div class="card"><h3>${i === 0 ? 'Pehli' : 'Dusri'} Innings — ${esc(inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB)} ${inn.runs}/${inn.wickets} (${overs(inn.legalBalls)} over)</h3>
  <table><tr><th>Batsman</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>
  ${Object.entries(inn.batting).map(([pid, b]) => `<tr><td>${pavatar(pid)} ${pname(pid)}${b.out ? ' <span class="muted">out</span>' : ' *'}</td><td>${b.runs}</td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${b.balls ? (b.runs / b.balls * 100).toFixed(0) : 0}</td></tr>`).join('')}</table>
  <table style="margin-top:8px"><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th></tr>
  ${Object.entries(inn.bowling).map(([pid, bw]) => `<tr><td>${pavatar(pid)} ${pname(pid)}</td><td>${overs(bw.balls)}</td><td>${bw.maidens}</td><td>${bw.runs}</td><td>${bw.wickets}</td></tr>`).join('')}</table>
  <p class="muted">Extras: Wide ${inn.extras.wide}, No Ball ${inn.extras.noball}, Bye ${inn.extras.bye}, Leg Bye ${inn.extras.legbye}</p></div>`).join('');
}

// ---------- Tournament ----------
async function viewTournaments() {
  const { tournaments } = await api('/api/tournaments');
  app.innerHTML = `<h2>🏆 Tournament</h2>
  ${me ? `<div class="card"><h3>Naya Tournament Banao</h3><form id="tform">
    <label>Tournament ka Naam</label><input name="name" required placeholder="Jaise: Gaya Premier League">
    <div class="row"><div><label>Gaon/Sheher</label><input name="city"></div>
    <div><label>Overs</label><input name="overs" type="number" value="10" min="1" max="50"></div></div>
    <button class="btn">Tournament Banao</button></form></div>` : '<div class="card">Tournament banane ke liye <a href="#/login">login</a> karo.</div>'}
  ${tournaments.map(t => `<div class="card"><strong>${esc(t.name)}</strong> <span class="chip">${esc(t.status)}</span>
    <div class="muted">${esc(t.city)} • ${t.overs} over</div>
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
  for (const team of d.teams) await loadNames(JSON.parse(team.player_ids));
  chosen.tourney = me ? [{ id: me.id, name: me.name }] : [];
  app.innerHTML = `<div class="card"><h2>🏆 ${esc(t.name)}</h2>
    <p class="muted">${esc(t.city)} • ${t.overs} over • ${esc(t.status)}</p>
    ${t.mots_player_id ? `<p>🌟 <strong>Man of the Series: ${pname(t.mots_player_id)}</strong></p>` : ''}
    <div class="row"><a class="btn" href="#/new-match?t=${t.id}">Tournament Match Khelo</a>
    ${me && me.id === t.creator_id && t.status !== 'complete' ? `<button class="btn ok" onclick="finishTournament('${t.id}')">Tournament Khatam Karo (Man of the Series)</button>` : ''}</div></div>
  <div class="card"><h3>Points Table</h3><table>
    <tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr>
    ${d.pointsTable.map(r => `<tr><td>${esc(r.team)}</td><td>${r.played}</td><td>${r.won}</td><td>${r.lost}</td><td>${r.tied}</td><td><strong>${r.points}</strong></td><td>${r.nrr}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Team judne par table banegi</td></tr>'}</table>
    <p class="muted">Upar wali 4 team Semi-Final khelegi, jeetne wale Final. Match banate waqt stage chuno.</p></div>
  <div class="card"><h3>Teams</h3>
    ${d.teams.map(team => `<div class="switch"><span><strong>${esc(team.team_name)}</strong> <span class="chip">${esc(team.status)}</span><br>
      <span class="muted">${JSON.parse(team.player_ids).map(pid => pavatar(pid) + ' ' + pname(pid)).join(' &nbsp; ')}</span></span></div>`).join('') || '<p class="muted">Abhi koi team nahi judi.</p>'}
    ${me ? `<hr><h3>Apni Team Jodo</h3><label>Team ka Naam</label><input id="teamname" placeholder="Jaise: Gaya Strikers">
      ${playerPicker('tourney', 'Team ke Khiladi')}
      <p class="muted">Har khiladi ke email par OTP jayega, approve karne par hi team pakki hogi.</p>
      <button class="btn" onclick="joinTeam('${t.id}')">Team Jodo, OTP Bhejo</button>` : '<p>Team jodne ke liye <a href="#/login">login</a> karo.</p>'}
  </div>
  <h3>Tournament ke Match</h3>${d.matches.map(matchCard).join('') || '<div class="card muted">Abhi koi match nahi hua.</div>'}`;
  if (me) renderChosen('tourney');
}
async function joinTeam(tid) {
  try {
    await post(`/api/tournaments/${tid}/teams`, { teamName: document.getElementById('teamname').value, playerIds: chosen.tourney.map(p => p.id) });
    toast('Team jud gayi, khiladiyon ko OTP gaya hai'); viewTournament(tid);
  } catch (e) { toast(e.message); }
}
async function finishTournament(id) {
  try { const d = await post(`/api/tournaments/${id}/finish`, {});
    toast(d.motsPlayerId ? 'Man of the Series tay ho gaya!' : 'Tournament khatam'); viewTournament(id); }
  catch (e) { toast(e.message); }
}

// ---------- Router ----------
async function route() {
  clearInterval(pollTimer);
  const hash = location.hash || '#/';
  const [pathPart, query] = hash.slice(2).split('?');
  const parts = pathPart.split('/').filter(Boolean);
  nav();
  closePlayerSearch();
  try {
    if (!parts.length) return viewHome();
    if (parts[0] === 'live') return viewLive();
    if (parts[0] === 'login') return authForm(false);
    if (parts[0] === 'register') return authForm(true);
    if (parts[0] === 'players') return viewPlayers();
    if (parts[0] === 'player') return viewPlayer(parts[1]);
    if (parts[0] === 'profile') return me ? viewPlayer(me.id) : authForm(false);
    if (parts[0] === 'new-match') return viewNewMatch(new URLSearchParams(query || '').get('t'));
    if (parts[0] === 'match') return viewMatch(parts[1]);
    if (parts[0] === 'tournament' && !parts[1]) return viewTournaments();
    if (parts[0] === 'tournament') return viewTournament(parts[1]);
    return viewHome();
  } catch (e) { app.innerHTML = `<div class="card">⚠️ ${esc(e.message)}</div>`; }
}
window.addEventListener('hashchange', route);
(async () => { me = (await api('/api/me').catch(() => ({}))).user || null; route(); })();
