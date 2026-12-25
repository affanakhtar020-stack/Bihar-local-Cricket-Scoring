// Bihar Local Cricket Scoring — naye sudhaar (24 Dec 2026)
// Retired hurt/out, substitute fielder, Wagon Wheel, Worm graph, MVP points,
// badges, baarish target, follow, match ghoshna, tournament poster, data backup.
// Design niyam: sab chhota, ek screen mein fit, akshar normal, sirf heading bold.

// ---------- Wagon Wheel ----------
// 8 disha: 0 Third Man, 1 Point, 2 Cover, 3 Long Off, 4 Long On, 5 Mid Wicket, 6 Square Leg, 7 Fine Leg
const WAGON_ZONES = ['Third Man', 'Point', 'Cover', 'Long Off', 'Long On', 'Mid Wicket', 'Square Leg', 'Fine Leg'];
function wagonMenu(id, runs, wagonOn = true) {
  if (!wagonOn) return sendBall(id, { type: 'run', runs });
  const box = document.getElementById('wicketbox');
  if (!box) return sendBall(id, { type: 'run', runs });
  box.innerHTML = `<div class="card"><h3>${runs === 4 ? 'CHAUKA' : 'CHHAKKA'} kahan gaya? (Wagon Wheel)</h3>
    <div class="wagonpick">${WAGON_ZONES.map((z, i) =>
      `<button type="button" class="btn ghost" onclick="sendBall('${id}',{type:'run',runs:${runs},zone:${i}})">${z}</button>`).join('')}</div>
    <button type="button" class="btn" style="width:100%;margin-top:8px" onclick="sendBall('${id}',{type:'run',runs:${runs}})">Pata Nahi — Seedha Score Karo</button></div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function wagonWheelSvg(wagon) {
  const cx = 90, cy = 90, R = 78;
  const entries = Object.entries(wagon || {}).filter(([, z]) => z.runs > 0);
  if (!entries.length) return '';
  const max = Math.max(...entries.map(([, z]) => z.runs), 4);
  const lines = entries.map(([zone, z]) => {
    const ang = (Number(zone) / 8) * Math.PI * 2 - Math.PI / 2 + Math.PI / 8;
    const len = 24 + (z.runs / max) * (R - 24);
    const x2 = cx + Math.cos(ang) * len, y2 = cy + Math.sin(ang) * len;
    const lx = cx + Math.cos(ang) * (R + 2), ly = cy + Math.sin(ang) * (R + 2);
    const color = z.runs >= 12 ? '#FF5364' : z.runs >= 6 ? '#FF8A1E' : '#20C987';
    return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3.5" fill="${color}"/>
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#A8B6D0" font-size="9" text-anchor="middle">${z.runs}</text>`;
  }).join('');
  const spokes = WAGON_ZONES.map((_, i) => {
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
    return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(ang) * R).toFixed(1)}" y2="${(cy + Math.sin(ang) * R).toFixed(1)}" stroke="#263A5B" stroke-width="1"/>`;
  }).join('');
  return `<svg viewBox="0 0 180 180" class="wagonsvg" role="img" aria-label="Wagon Wheel graph">
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="#0E2A1A" stroke="#20C987" stroke-width="1.5"/>
    <circle cx="${cx}" cy="${cy}" r="${R * 0.55}" fill="none" stroke="#263A5B" stroke-dasharray="3 4"/>
    ${spokes}<rect x="${cx - 4}" y="${cy - 16}" width="8" height="32" rx="2" fill="#C9A227"/>${lines}</svg>`;
}
function wagonHtml(m) {
  const blocks = [];
  m.state.innings.forEach((inn) => {
    if (inn.phase === 'super') return;
    for (const [pid, b] of Object.entries(inn.batting)) {
      const total = Object.values(b.wagon || {}).reduce((n, z) => n + z.runs, 0);
      if (!total) continue;
      const zones = Object.entries(b.wagon).filter(([, z]) => z.runs > 0)
        .map(([zone, z]) => `${WAGON_ZONES[zone]}: ${z.runs} run`).join(' • ');
      blocks.push(`<div class="wagonrow">${wagonWheelSvg(b.wagon)}
        <div class="grow"><strong>${pnameCap(m, pid)}</strong> <span class="muted">${b.runs} run (${b.balls} ball)</span>
        <div class="muted" style="font-size:12px">${esc(zones)}</div></div></div>`);
    }
  });
  return blocks.length ? `<div class="card"><h3>🎡 Wagon Wheel — Run Kahan-Kahan Bane</h3>${blocks.join('')}
    <p class="muted" style="font-size:12px;margin:6px 0 0">Chauka/chhakka par disha chuni gayi ho tabhi line banti hai.</p></div>` : '';
}

// ---------- Worm Graph (dono team ki run line) ----------
function wormHtml(m) {
  const series = m.state.innings.filter(inn => inn.phase !== 'super').map(inn => {
    const per = [...(inn.overRunsList || [])];
    if (inn.legalBalls % 6 !== 0 && !inn.complete) per.push(inn.currentOverRuns || 0);
    const cum = [0]; let t = 0;
    for (const r of per) { t += r; cum.push(t); }
    return { name: inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB, cum };
  }).filter(s => s.cum.length > 1);
  if (!series.length) return '';
  const W = 320, H = 150, padL = 30, padB = 18, padT = 10, padR = 8;
  const maxOver = Math.max(...series.map(s => s.cum.length - 1), 1);
  const maxRun = Math.max(...series.flatMap(s => s.cum), 10);
  const X = o => padL + (o / maxOver) * (W - padL - padR);
  const Y = r => H - padB - (r / maxRun) * (H - padB - padT);
  const colors = ['#FFCC25', '#4DA3FF'];
  const lines = series.map((s, i) => {
    const pts = s.cum.map((r, o) => `${X(o).toFixed(1)},${Y(r).toFixed(1)}`).join(' ');
    const last = s.cum[s.cum.length - 1];
    return `<polyline points="${pts}" fill="none" stroke="${colors[i]}" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${X(s.cum.length - 1).toFixed(1)}" cy="${Y(last).toFixed(1)}" r="3.5" fill="${colors[i]}"/>`;
  }).join('');
  const grid = [0, 0.5, 1].map(f => {
    const r = Math.round(maxRun * f);
    return `<line x1="${padL}" y1="${Y(r)}" x2="${W - padR}" y2="${Y(r)}" stroke="#263A5B" stroke-dasharray="3 4"/>
      <text x="${padL - 4}" y="${Y(r) + 3}" fill="#A8B6D0" font-size="9" text-anchor="end">${r}</text>`;
  }).join('');
  return `<div class="card"><h3>🐛 Worm Graph — Kaun Aage, Kaun Peeche</h3>
    <svg viewBox="0 0 ${W} ${H}" class="wormsvg" role="img" aria-label="Worm graph">${grid}${lines}
    <text x="${padL}" y="${H - 4}" fill="#A8B6D0" font-size="9">Over 0</text>
    <text x="${W - padR}" y="${H - 4}" fill="#A8B6D0" font-size="9" text-anchor="end">Over ${maxOver}</text></svg>
    <div class="muted" style="font-size:12px">${series.map((s, i) =>
      `<span style="color:${colors[i]}">●</span> ${esc(s.name)} — ${s.cum[s.cum.length - 1]} run`).join(' &nbsp; ')}</div></div>`;
}

// ---------- MVP Points ----------
function mvpHtml(m) {
  const list = (m.mvp || []).filter(x => x.points > 0);
  if (!list.length) return '';
  return `<div class="card"><h3>🏅 MVP Points — Match Ka Sabse Bada Khiladi</h3>
    ${list.map((x, i) => `<div class="rankrow"><span class="ranknum">${i + 1}</span>${pavatar(x.playerId)}
      <span class="grow"><a href="#/player/${x.playerId}">${pname(x.playerId)}</a>${matchCaptainMark(m, x.playerId)}<br>
      <span class="muted" style="font-size:12px">${esc((x.reasons || []).join(' + '))}</span></span>
      <strong style="color:var(--yellow)">${x.points} pts</strong></div>`).join('')}
    <p class="muted" style="font-size:12px;margin:6px 0 0">Run, wicket, chauka-chhakka, catch aur jeet — sabse points bante hain. Har ball par badalta hai.</p></div>`;
}
function tournamentMvpHtml(d) {
  const list = (d.mvp || []).filter(x => x.points > 0);
  if (!list.length) return '';
  return `<div class="card"><h3>🏅 Tournament MVP Points</h3>
    ${list.map((x, i) => `<div class="rankrow"><span class="ranknum">${i + 1}</span>
      ${avatar({ id: x.playerId, name: x.name, hasPhoto: x.hasPhoto }, 'small')}
      <span class="grow"><a href="#/player/${x.playerId}">${esc(x.name)}${x.jerseyNumber ? ` <span class="jersey">#${x.jerseyNumber}</span>` : ''}</a></span>
      <strong style="color:var(--yellow)">${x.points} pts</strong></div>`).join('')}
    <p class="muted" style="font-size:12px;margin:6px 0 0">Har match ke points jod kar — Man of the Series isi se tay hota hai.</p></div>`;
}

// ---------- Retired Hurt / Out + Baarish ----------
function retiredMenu(id) {
  const inn = speechComm.match && speechComm.match.id === id
    ? speechComm.match.state.innings[speechComm.match.state.current] : null;
  const box = document.getElementById('wicketbox');
  if (!box) return;
  const who = inn ? [inn.strikerId, inn.nonStrikerId] : [];
  box.innerHTML = `<div class="card"><h3>🏥 Retired — Kaun Bahar Jayega?</h3>
    ${who.map(pid => `<div style="margin:6px 0"><strong>${pname(pid)}</strong><br>
      <button type="button" class="btn ghost" style="margin:4px" onclick="retiredSend('${id}','${pid}','hurt')">🤕 Retired Hurt (chot — wapas aa sakta hai)</button>
      <button type="button" class="btn danger" style="margin:4px" onclick="retiredSend('${id}','${pid}','out')">Retired Out (wicket gina jayega)</button></div>`).join('')
      || '<p class="muted">Match dobara kholo, phir try karo.</p>'}</div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function retiredSend(id, playerId, kind) {
  if (kind === 'out' && !confirm('Retired Out pakka? Ye wicket gina jayega aur khiladi wapas nahi aa sakega.')) return;
  sendBall(id, { type: 'retired', playerId, kind });
}
async function rainMenu(id) {
  try {
    const { match: m } = await api('/api/matches/' + id);
    const inn = m.state.innings[m.state.current];
    const cur = inn.maxBalls ? inn.maxBalls / 6 : m.config.overs;
    const ans = prompt(`🌧️ Baarish aa gayi?\nAb match kul kitne over ka hoga? (abhi ${cur} over hai)\n` +
      (m.state.current === 1
        ? 'Dusri innings hai — saada hisaab se naya target apne aap ban jayega (official DLS nahi).'
        : 'Dusri innings bhi utne hi over ki hogi aur target saada hisaab se banega.'), String(Math.max(1, cur - 2)));
    if (ans === null) return;
    const newOvers = Math.round(Number(ans));
    if (!newOvers || newOvers < 1) { toast('Sahi overs likho'); return; }
    let msg = `Match ${newOvers} over ka ho jayega. Pakka?`;
    if (m.state.current === 1) {
      const first = m.state.innings[0];
      const target = Math.floor(first.runs * newOvers / m.config.overs) + 1;
      msg = `Match ${newOvers} over ka hoga.\nSaada hisaab se naya target: ${target} run\n(official DLS nahi hai)\nPakka kar dein?`;
    }
    if (!confirm(msg)) return;
    sendBall(id, { type: 'rain', newOvers });
  } catch (e) { toast(e.message); }
}

// ---------- Substitute Fielder ----------
function substituteFielder(kind) {
  const name = prompt('Substitute fielder ka naam likho\n(jo khiladi team ke bahar se fielding kar raha hai)');
  if (!name || !name.trim()) return;
  sendBall(wicketState.id, { type: 'wicket', kind, fielderName: name.trim().slice(0, 40) });
}
function substituteRunout(runs) {
  const name = prompt('Substitute fielder ka naam likho\n(jisne run out kiya)');
  if (!name || !name.trim()) return;
  sendBall(wicketState.id, { type: 'wicket', kind: 'runout', runs,
    outPlayerId: wicketState.outPlayerId, fielderName: name.trim().slice(0, 40) });
}

// ---------- Follow ----------
async function toggleFollow(targetType, targetId) {
  if (!me) { toast('Follow karne ke liye pehle login karo'); location.hash = '#/login'; route(); return; }
  try {
    const d = await post('/api/follow', { targetType, targetId });
    toast(d.message);
    route();
  } catch (e) { toast(e.message); }
}
function followBtn(targetType, targetId, following, followers) {
  return `<button type="button" class="btn ${following ? 'ghost' : ''}" style="flex:0"
    onclick="toggleFollow('${targetType}','${targetId}')">${following ? '✓ Following' : '➕ Follow Karo'}</button>
    <span class="muted" style="font-size:12px">${followers || 0} follower</span>`;
}

// ---------- Badges ----------
function badgesHtml(career) {
  const list = career.badges || [];
  if (!list.length) return `<div class="card"><h3>🏅 Badges</h3>
    <p class="muted" style="margin:0">Abhi koi badge nahi — pehla match khelo, 50 run ya hat-trick par yahan nishaan milega.</p></div>`;
  return `<div class="card"><h3>🏅 Badges</h3><div class="badgerow">
    ${list.map(b => `<span class="badgechip"><span class="badgeic">${b.icon}</span>${esc(b.label)}${b.count > 1 ? ` <b>×${b.count}</b>` : ''}</span>`).join('')}
    </div></div>`;
}

// ---------- Aane Wale Match ki Ghoshna ----------
function announcementCard(a) {
  announcementCache[a.id] = a;
  const when = a.matchDateTime ? formatMatchDateTime(a.matchDateTime) : '';
  const shareText = `🏏 Aane wala match: ${a.teamA} vs ${a.teamB}` +
    (when ? `\n📅 ${when}` : '') + (a.venue ? `\n📍 ${a.venue}` : '') +
    `\nLive score yahi milega: ${location.origin}${location.pathname}`;
  return `<div class="card anncard">
    <div class="row"><div class="grow"><strong>${esc(a.teamA)} vs ${esc(a.teamB)}</strong>
    <div class="muted" style="font-size:12px">${when ? '📅 ' + esc(when) + ' • ' : ''}${a.overs} over${a.venue ? ' • 📍 ' + esc(a.venue) : ''}</div>
    ${a.note ? `<div style="font-size:13px">${esc(a.note)}</div>` : ''}
    <div class="muted" style="font-size:12px">Ghoshna: ${esc(a.creatorName || '')}</div></div>
    <div style="flex:0;text-align:right">
      <button type="button" class="btn" onclick="shareAnnouncementPoster('${a.id}')">🖼️ Poster WhatsApp Par Bhejo</button>
      <br><button type="button" class="btn ghost" style="margin-top:6px" onclick="shareAnnouncement(this)" data-text="${esc(shareText)}">↗ Sirf Text Share</button>
      ${me && (me.id === a.creatorId || me.isAdmin) ? `<br><button type="button" class="btn danger" style="margin-top:6px" onclick="deleteAnnouncement('${a.id}')">Hatao</button>` : ''}
    </div></div></div>`;
}
function shareAnnouncement(btn) {
  const text = btn.dataset.text;
  if (navigator.share) navigator.share({ title: 'Aane Wala Match', text }).catch(() => {});
  else { navigator.clipboard?.writeText(text); toast('Ghoshna copy ho gayi, WhatsApp par bhej do'); }
}
async function deleteAnnouncement(id) {
  if (!confirm('Ye ghoshna hata dein?')) return;
  try { const d = await post(`/api/announcements/${id}/delete`, {}); toast(d.message); route(); }
  catch (e) { toast(e.message); }
}
async function announcementsHtml() {
  try {
    const { announcements } = await api('/api/announcements');
    const nowStr = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const upcoming = announcements.filter(a => !a.matchDateTime || a.matchDateTime >= nowStr.slice(0, 10));
    if (!upcoming.length && !me) return '';
    return `<section class="hp-livecard"><div class="hp-livehead"><span>📣</span><h2>Aane Wale Match</h2>
      ${me ? '<a class="hp-viewall" href="#/announce">+ Ghoshna Karo</a>' : ''}</div>
      ${upcoming.length ? upcoming.slice(0, 5).map(announcementCard).join('')
        : '<div class="hp-nomatch">Abhi koi match ghoshit nahi hai. Apne match ki ghoshna karo, sabko pehle se pata chalega!</div>'}
      </section>`;
  } catch { return ''; }
}
function viewAnnounce() {
  if (!me) { app.innerHTML = '<div class="card">Match ki ghoshna karne ke liye pehle <a href="#/login">login</a> karo.</div>'; return; }
  app.innerHTML = `<div class="card"><h2>📣 Match Ki Ghoshna Karo</h2>
    <p class="muted">Ground, tareekh aur samay pehle se sabko dikhega — log match dekhne aa sakenge aur follow karne walon ko ghanti mein khabar milegi.</p>
    <form id="annform">
      <div class="row"><div><label>Team 1 ka Naam</label><input name="teamA" required maxlength="40" placeholder="Jaise: Gaya Strikers"></div>
      <div><label>Team 2 ka Naam</label><input name="teamB" required maxlength="40" placeholder="Jaise: Morhar Club"></div></div>
      <label>Ground / Jagah</label><input name="venue" maxlength="80" placeholder="Jaise: Gandhi Maidan, Gaya">
      <div class="row"><div><label>Tareekh aur Samay</label><input name="matchDateTime" type="datetime-local" value="${localDateTimeValue()}"></div>
      <div><label>Overs</label><input name="overs" type="number" value="10" min="1" max="50"></div></div>
      <label>Chhoti si baat (chaaho to)</label><input name="note" maxlength="140" placeholder="Jaise: Jeetne wale ko trophy milegi!">
      <button class="btn" style="width:100%">📣 Ghoshna Karo</button>
    </form></div>`;
  document.getElementById('annform').onsubmit = async e => {
    e.preventDefault();
    try {
      const d = await post('/api/announcements', Object.fromEntries(new FormData(e.target)));
      toast(d.message); location.hash = '#/'; route();
    } catch (err) { toast(err.message); }
  };
}

// ---------- Tournament Poster + Share ----------
function shareTournament(id) {
  const link = `${location.origin}${location.pathname}#/tournament/${id}`;
  if (navigator.share) navigator.share({ title: 'Tournament — Bihar Local Cricket Scoring', text: 'Tournament ka live score, points table aur fixtures yahan dekho:', url: link }).catch(() => {});
  else { navigator.clipboard?.writeText(link); toast('Tournament link copy ho gaya, WhatsApp par bhej do'); }
}
async function shareTournamentPoster(id) {
  try {
    toast('Tournament poster ban raha hai…');
    const d = await api('/api/tournaments/' + id);
    const blob = await makeTournamentPoster(d);
    const file = new File([blob], 'bihar-cricket-tournament.png', { type: 'image/png' });
    const link = `${location.origin}${location.pathname}#/tournament/${id}`;
    const text = `🏆 ${d.tournament.name} — live score aur points table yahan:\n${link}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: d.tournament.name, text });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'bihar-cricket-tournament.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      navigator.clipboard?.writeText(link);
      toast('Poster download ho gaya aur link copy ho gaya — WhatsApp par dono bhej do');
    }
  } catch (e) { if (e.name !== 'AbortError') toast('Poster nahi bana: ' + e.message); }
}
async function makeTournamentPoster(d) {
  const t = d.tournament;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0D1B36'); grad.addColorStop(1, '#070D1B');
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#FFCC25'; x.lineWidth = 10; x.strokeRect(28, 28, W - 56, H - 56);
  x.textAlign = 'center';
  // BLC logo
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = '/logo.png'; });
    x.drawImage(img, W / 2 - 90, 56, 180, 180);
  } catch { /* logo na aaye to poster phir bhi banega */ }
  x.fillStyle = '#FFCC25'; x.font = '900 46px Arial';
  x.fillText('BIHAR LOCAL CRICKET SCORING', W / 2, 292);
  x.fillStyle = '#F4F7FF'; x.font = '900 72px Arial';
  const name = t.name.length > 24 ? t.name.slice(0, 24) + '…' : t.name;
  x.fillText('🏆 ' + name, W / 2, 392);
  x.fillStyle = '#A8B6D0'; x.font = '600 38px Arial';
  x.fillText(`${t.city ? t.city + ' • ' : ''}${t.overs} over • ${d.teams.length} team`, W / 2, 452);
  let y = 540;
  x.fillStyle = '#FFCC25'; x.font = '800 42px Arial';
  x.fillText('POINTS TABLE', W / 2, y); y += 56;
  x.font = '600 38px Arial';
  const table = (d.pointsTable || []).slice(0, 6);
  if (table.length) {
    for (const [i, r] of table.entries()) {
      x.fillStyle = i === 0 ? '#20C987' : '#F4F7FF';
      x.fillText(`${i + 1}. ${r.team} — ${r.points} pts (${r.won} jeet)`, W / 2, y);
      y += 54;
    }
  } else {
    x.fillStyle = '#F4F7FF';
    x.fillText('Team jud rahi hain — apni team jodo!', W / 2, y); y += 54;
  }
  const top = (d.mvp || [])[0];
  if (top && top.points > 0) {
    y += 20;
    x.fillStyle = '#FFB547'; x.font = '800 44px Arial';
    x.fillText(`🏅 MVP: ${top.name} — ${top.points} pts`, W / 2, y); y += 60;
  }
  x.fillStyle = '#A8B6D0'; x.font = '600 36px Arial';
  x.fillText('Live score • Points table • Fixtures — sab FREE', W / 2, H - 170);
  x.fillText('Founder & Owner: Affan Ansari, Gaya (Bihar)', W / 2, H - 112);
  x.fillStyle = '#FFCC25'; x.font = '700 32px Arial';
  x.fillText('bihar-local-cricket-scoring.affanakhtar020.workers.dev', W / 2, H - 58);
  return new Promise(resolve => c.toBlob(resolve, 'image/png'));
}

// ---------- Data Backup ----------
function downloadBackup() {
  toast('Tumhara data taiyaar ho raha hai…');
  const a = document.createElement('a');
  a.href = '/api/my/export';
  a.download = '';
  document.body.appendChild(a); a.click(); a.remove();
}
