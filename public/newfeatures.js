// Bihar Local Cricket Scoring — 26 Dec 2026 ke naye feature (Affu ka order)
// 1 WhatsApp score share, 3 Digital card, 7 Hafta best khiladi,
// 8 Match photo gallery, 9 Khiladi tulna, 10 Ghoshna poster.
// Design purana wala hi: gehra navy + peela, sab chhota, akshar normal.

const stageLabelHi = s => ({ league: 'League', group: 'Group Match', semi: 'Semi-Final',
  qualifier1: 'Qualifier 1', eliminator: 'Eliminator', qualifier2: 'Qualifier 2', final: '🏆 Final' })[s] || s;
const formatLabelHi = f => ({ league: 'League + Semi-Final', group: 'Group A/B + Semi-Final',
  playoff: 'Qualifier–Eliminator Playoff (IPL jaisa)' })[f] || 'League + Semi-Final';
const matchTypeLabelHi = cfg => cfg.matchType === 'pair' ? `Pair Cricket (har jodi ${cfg.overs} over, out par 5 run kate)`
  : cfg.matchType === 'test' ? `Test Match (2 innings, ek innings ${cfg.overs} over ki hadd, follow-on ${cfg.followOnLead || 200} run par)`
  : cfg.matchType === 'hundred' ? 'The Hundred (100 ball)'
  : cfg.matchType === 'box' ? 'Box Cricket' : 'Limited Overs';

// ---------- 1. WhatsApp par score share (ek tap) ----------
function scoreShareText(m) {
  const cfg = m.config;
  const lines = [`🏏 ${cfg.teamA} vs ${cfg.teamB} — Bihar Local Cricket Scoring`];
  if (m.state) {
    for (const inn of m.state.innings) {
      if ((inn.phase || 'main') !== 'main') continue;
      const team = inn.battingTeam === 'A' ? cfg.teamA : cfg.teamB;
      lines.push(`${team}: ${inn.runs}/${inn.wickets} (${overs(inn.legalBalls)} over)${inn.declared ? ' declare' : ''}`);
    }
    const cur = m.state.innings[m.state.current];
    if (m.status === 'live' && cur) {
      lines.push(`🔴 LIVE — ${cur.battingTeam === 'A' ? cfg.teamA : cfg.teamB} batting kar rahi hai`);
      if (m.state.target && (cfg.matchType === 'test' ? m.state.current === 3 : m.state.current === 1))
        lines.push(`🎯 Target: ${m.state.target} run`);
    }
  }
  if (m.result) lines.push(`🏆 ${m.result}`);
  lines.push(`Live score yahan dekho: ${location.origin}${location.pathname}#/match/${m.id}`);
  return lines.join('\n');
}
async function whatsappShareMatch(matchId) {
  try {
    let m = (typeof lastMatchView !== 'undefined' && lastMatchView && lastMatchView.id === matchId) ? lastMatchView : null;
    if (!m) m = (await api('/api/matches/' + matchId)).match;
    const text = scoreShareText(m);
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  } catch (e) { toast('Share nahi ho paya: ' + e.message); }
}

// ---------- 3. Khiladi ka digital card ----------
function loadImg(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
async function shareDigitalCard(playerId) {
  try {
    toast('Digital card ban raha hai…');
    const d = await api('/api/players/' + playerId);
    const blob = await makeDigitalCard(d);
    const file = new File([blob], 'bihar-cricket-player-card.png', { type: 'image/png' });
    const text = `🏏 ${d.player.name}${d.player.jerseyNumber ? ' #' + d.player.jerseyNumber : ''} — Bihar Local Cricket Scoring\n${location.origin}${location.pathname}#/player/${playerId}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Khiladi Digital Card', text });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'bihar-cricket-player-card.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
      toast('Card download ho gaya — WhatsApp par photo ke saath bhej do');
    }
  } catch (e) { if (e.name !== 'AbortError') toast('Card nahi bana: ' + e.message); }
}
async function makeDigitalCard(d) {
  const p = d.player, c = d.career || {};
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0D1B36'); grad.addColorStop(1, '#070D1B');
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#FFCC25'; x.lineWidth = 10; x.strokeRect(28, 28, W - 56, H - 56);
  x.textAlign = 'center';
  x.fillStyle = '#FFCC25'; x.font = '900 50px Arial';
  x.fillText('BIHAR LOCAL CRICKET', W / 2, 120);
  x.fillStyle = '#A8B6D0'; x.font = '700 36px Arial';
  x.fillText('KHILADI DIGITAL CARD', W / 2, 175);
  // Photo gol ghare mein
  const cx = W / 2, cy = 420, r = 170;
  x.beginPath(); x.arc(cx, cy, r + 10, 0, Math.PI * 2);
  x.fillStyle = '#FFCC25'; x.fill();
  const photo = p.hasPhoto ? await loadImg('/api/players/' + p.id + '/photo') : null;
  x.save();
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
  if (photo) x.drawImage(photo, cx - r, cy - r, r * 2, r * 2);
  else {
    x.fillStyle = '#172743'; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    x.fillStyle = '#FFCC25'; x.font = '900 200px Arial';
    x.fillText((p.name || '?').trim()[0].toUpperCase(), cx, cy + 72);
  }
  x.restore();
  if (p.jerseyNumber) {
    x.beginPath(); x.arc(cx + r - 30, cy + r - 30, 62, 0, Math.PI * 2);
    x.fillStyle = '#FFCC25'; x.fill();
    x.strokeStyle = '#0D1B36'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#141414'; x.font = '900 52px Arial';
    x.fillText('#' + p.jerseyNumber, cx + r - 30, cy + r - 12);
  }
  x.fillStyle = '#F4F7FF'; x.font = '900 68px Arial';
  x.fillText(p.name, W / 2, 700);
  x.fillStyle = '#A8B6D0'; x.font = '600 36px Arial';
  const sub = [p.role, p.city, 'Player ID: ' + p.id].filter(Boolean).join(' • ');
  x.fillText(sub, W / 2, 758);
  if (d.blcAward) {
    x.fillStyle = '#FFCC25'; x.font = '900 44px Arial';
    x.fillText('🏆 BLC Award — Number 1 Player', W / 2, 830);
  } else if (d.rank) {
    x.fillStyle = '#FFCC25'; x.font = '800 40px Arial';
    x.fillText(`⭐ Top Ranking: Rank ${d.rank} (${d.points} points)`, W / 2, 830);
  }
  // Career record dabbe
  const stats = [
    ['Match', c.matches || 0], ['Run', c.runs || 0], ['Wicket', c.wickets || 0],
    ['Average', c.average ?? 0], ['Strike Rate', c.strikeRate ?? 0], ['Man of Match', c.motm || 0],
    ['Chauke (4)', c.fours || 0], ['Chhakke (6)', c.sixes || 0], ['Best Score', c.best || 0],
  ];
  const bw = 300, bh = 118, gap = 24, x0 = (W - bw * 3 - gap * 2) / 2, y0 = 890;
  stats.forEach(([label, val], i) => {
    const bx = x0 + (i % 3) * (bw + gap), by = y0 + Math.floor(i / 3) * (bh + gap);
    x.fillStyle = '#131F3A';
    x.beginPath(); x.roundRect(bx, by, bw, bh, 20); x.fill();
    x.strokeStyle = 'rgba(255,204,37,.45)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#FFCC25'; x.font = '900 52px Arial';
    x.fillText(String(val), bx + bw / 2, by + 58);
    x.fillStyle = '#A8B6D0'; x.font = '600 28px Arial';
    x.fillText(label, bx + bw / 2, by + 98);
  });
  x.fillStyle = '#A8B6D0'; x.font = '600 32px Arial';
  x.fillText('Founder & Owner: Affan Ansari, Gaya (Bihar)', W / 2, H - 100);
  x.fillStyle = '#FFCC25'; x.font = '700 30px Arial';
  x.fillText('bihar-local-cricket-scoring.affanakhtar020.workers.dev', W / 2, H - 52);
  return new Promise(resolve => cv.toBlob(resolve, 'image/png'));
}

// ---------- 7. Har hafte ka best khiladi (homepage) ----------
async function loadWeeklyBest() {
  const box = document.getElementById('homeweekly');
  if (!box) return;
  try {
    const d = await api('/api/weekly-best');
    const w = d.weeklyBest;
    if (!w) {
      box.innerHTML = `<section class="hp-livecard"><div class="hp-livehead"><span>🌟</span><h2>Is Hafte Ka Best Khiladi</h2></div>
        <div class="hp-nomatch">Pichhle 7 din mein koi match khatam nahi hua. Match khelo — sabse achha pradarshan karne wala khiladi yahan photo ke saath dikhega!</div></section>`;
      return;
    }
    box.innerHTML = `<section class="hp-livecard"><div class="hp-livehead"><span>🌟</span><h2>Is Hafte Ka Best Khiladi</h2>
      <a class="hp-viewall" href="#/top-ranking">Poori Ranking ›</a></div>
      <a class="weeklybest" href="#/player/${esc(w.id)}">${avatar(w, 'big')}
        <span class="grow"><strong>${esc(w.name)}${w.jerseyNumber ? ` <span class="jersey">#${w.jerseyNumber}</span>` : ''}</strong>${blcBadge(w.id)}<br>
        <span class="muted">Pichhle 7 din: ${w.matches} match • ${w.runs} run • ${w.wickets} wicket${w.motm ? ` • ${w.motm} Man of the Match` : ''}</span></span>
        <span class="weeklypts">${w.points}<small>points</small></span></a>
      ${(d.top5 || []).length > 1 ? `<div class="weeklytop">${d.top5.slice(1).map((r, i) =>
        `<a href="#/player/${esc(r.id)}">${i + 2}. ${esc(r.name)} <span class="muted">${r.points} pts</span></a>`).join('')}</div>` : ''}
      </section>`;
  } catch { box.innerHTML = ''; }
}

// ---------- 8. Match photo gallery ----------
async function loadGallery(matchId) {
  const box = document.getElementById('matchgallery');
  if (!box) return;
  try {
    const d = await api(`/api/matches/${matchId}/photos`);
    box.innerHTML = `<div class="card"><h3>📷 Match Photo Gallery (${d.photos.length})</h3>
      ${d.photos.length ? `<div class="gallerygrid">${d.photos.map(ph => `
        <figure class="galleryitem"><a href="/api/match-photos/${esc(ph.id)}" target="_blank" rel="noopener">
          <img src="/api/match-photos/${esc(ph.id)}" alt="" loading="lazy"></a>
          <figcaption>${ph.caption ? esc(ph.caption) + '<br>' : ''}<span class="muted">${esc(ph.uploaderName)}</span>
          ${ph.canDelete ? `<button type="button" class="gallerydel" onclick="deleteGalleryPhoto('${matchId}','${ph.id}')">Hatao</button>` : ''}
          </figcaption></figure>`).join('')}</div>`
        : '<p class="muted">Abhi koi photo nahi hai. Match ki photo yahan judengi.</p>'}
      ${d.canUpload ? `<label class="btn ghost" style="display:block;text-align:center;margin-top:10px">📷 Photo Dalo
        <input type="file" accept="image/*" hidden onchange="uploadGalleryPhoto('${matchId}', this)"></label>
        <p class="muted" style="margin:6px 0 0">Photo match banane wala, scorer, captain ya match ke khiladi dal sakte hain. Ek match mein zyada se zyada 30 photo.</p>`
        : me ? '<p class="muted" style="margin:8px 0 0">Photo sirf match ke khiladi, captain, scorer ya match banane wala dal sakta hai.</p>'
        : '<p class="muted" style="margin:8px 0 0">Photo dalne ke liye <a href="#/login">login</a> karo aur match ke khiladi bano.</p>'}
      </div>`;
  } catch { box.innerHTML = ''; }
}
async function uploadGalleryPhoto(matchId, input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    toast('Photo ja rahi hai…');
    const photo = await compressPhoto(file);
    const caption = prompt('Photo ke neeche kuch likhna hai? (khaali chhod sakte ho)', '') || '';
    const d = await post(`/api/matches/${matchId}/photos`, { photo, caption });
    toast(d.message);
    loadGallery(matchId);
  } catch (e) { toast(e.message); }
  input.value = '';
}
async function deleteGalleryPhoto(matchId, photoId) {
  if (!confirm('Ye photo hata dein?')) return;
  try {
    const d = await post(`/api/matches/${matchId}/photos/${photoId}/delete`, {});
    toast(d.message);
    loadGallery(matchId);
  } catch (e) { toast(e.message); }
}

// ---------- 9. Khiladi ki tulna ----------
const compareState = { a: null, b: null };
async function viewCompare(aId, bId) {
  if (aId) compareState.a = aId;
  if (bId) compareState.b = bId;
  app.innerHTML = `<h2>⚖️ Khiladi Ki Tulna</h2>
    <p class="muted">Do khiladi chuno, dono ka asal career record aamne-saamne dikhega.</p>
    <div class="comparepick">
      <div class="card"><h3>Khiladi 1</h3>
        <input id="cmp-a-q" placeholder="Naam ya Player ID likho" autocomplete="off">
        <div id="cmp-a-results"></div><div id="cmp-a-chosen"></div></div>
      <div class="card"><h3>Khiladi 2</h3>
        <input id="cmp-b-q" placeholder="Naam ya Player ID likho" autocomplete="off">
        <div id="cmp-b-results"></div><div id="cmp-b-chosen"></div></div>
    </div>
    <div id="cmpresult"></div>`;
  for (const side of ['a', 'b']) {
    const input = document.getElementById(`cmp-${side}-q`);
    const results = document.getElementById(`cmp-${side}-results`);
    let seq = 0;
    input.addEventListener('input', async () => {
      const q = input.value.trim();
      if (q.length < 2) { results.innerHTML = ''; return; }
      const my = ++seq;
      try {
        const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
        if (my !== seq) return;
        results.innerHTML = players.map(p => `<button type="button" class="searchresult" style="width:100%;text-align:left"
          onclick="pickCompare('${side}','${esc(p.id)}')">${avatar(p)}
          <span class="grow"><strong>${esc(p.name)}</strong> <span class="chip">${esc(p.id)}</span></span></button>`).join('')
          || '<p class="muted">Koi khiladi nahi mila.</p>';
      } catch { results.innerHTML = '<p class="muted">Search nahi ho paya.</p>'; }
    });
  }
  renderCompare();
}
function pickCompare(side, id) {
  compareState[side] = id;
  document.getElementById(`cmp-${side}-results`).innerHTML = '';
  document.getElementById(`cmp-${side}-q`).value = '';
  renderCompare();
}
async function renderCompare() {
  const box = document.getElementById('cmpresult');
  if (!box) return;
  for (const side of ['a', 'b']) {
    const chosen = document.getElementById(`cmp-${side}-chosen`);
    if (chosen && compareState[side]) {
      try {
        const d = await api('/api/players/' + compareState[side]);
        chosen.innerHTML = `<div class="playerline" style="margin-top:8px">${avatar(d.player)}
          <span><strong>${nameJersey(d.player)}</strong><br><span class="muted">${esc(d.player.id)}${d.rank ? ` • Rank ${d.rank}` : ''}</span></span></div>`;
      } catch { chosen.innerHTML = ''; }
    }
  }
  if (!compareState.a || !compareState.b) {
    box.innerHTML = '<div class="card muted">Dono khiladi chun lo, tulna yahan dikhegi.</div>';
    return;
  }
  if (compareState.a === compareState.b) {
    box.innerHTML = '<div class="card muted">Ek hi khiladi dono taraf hai — dusra khiladi chuno.</div>';
    return;
  }
  try {
    const [da, db] = await Promise.all([
      api('/api/players/' + compareState.a), api('/api/players/' + compareState.b)]);
    const ca = da.career || {}, cb = db.career || {};
    const rows = [
      ['Match', ca.matches, cb.matches], ['Run', ca.runs, cb.runs],
      ['Batting Average', ca.average, cb.average], ['Strike Rate', ca.strikeRate, cb.strikeRate],
      ['Chauke (4)', ca.fours, cb.fours], ['Chhakke (6)', ca.sixes, cb.sixes],
      ['Best Score', ca.best, cb.best], ['50 / 100', `${ca.fifties || 0} / ${ca.hundreds || 0}`, `${cb.fifties || 0} / ${cb.hundreds || 0}`],
      ['Wicket', ca.wickets, cb.wickets], ['Man of the Match', ca.motm, cb.motm],
      ['Ranking Points', da.points, db.points],
    ];
    const win = (va, vb) => {
      const na = parseFloat(va) || 0, nb = parseFloat(vb) || 0;
      return na > nb ? 'a' : nb > na ? 'b' : '';
    };
    box.innerHTML = `<div class="card"><table class="comparetable">
      <tr><th><a href="#/player/${esc(da.player.id)}">${avatar(da.player)}<br>${esc(da.player.name)}</a></th>
      <th></th>
      <th><a href="#/player/${esc(db.player.id)}">${avatar(db.player)}<br>${esc(db.player.name)}</a></th></tr>
      ${rows.map(([label, va, vb]) => { const w = win(va, vb); return `<tr>
        <td class="${w === 'a' ? 'cmpwin' : ''}">${va ?? 0}${w === 'a' ? ' ✓' : ''}</td>
        <td class="muted">${label}</td>
        <td class="${w === 'b' ? 'cmpwin' : ''}">${vb ?? 0}${w === 'b' ? ' ✓' : ''}</td></tr>`; }).join('')}
      </table>
      <p class="muted" style="margin:8px 0 0">✓ nishaan us khiladi par hai jo us cheez mein aage hai. Record asal matchon se hai.</p>
      <div class="row" style="margin-top:10px">
        <button type="button" class="btn ghost" onclick="shareDigitalCard('${esc(da.player.id)}')">🪪 ${esc(da.player.name)} ka Card</button>
        <button type="button" class="btn ghost" onclick="shareDigitalCard('${esc(db.player.id)}')">🪪 ${esc(db.player.name)} ka Card</button>
      </div></div>`;
  } catch (e) { box.innerHTML = `<div class="card muted">Tulna nahi ho payi: ${esc(e.message)}</div>`; }
}

// ---------- 10. Aane wale match ki ghoshna poster ----------
const announcementCache = {};
async function shareAnnouncementPoster(id) {
  try {
    toast('Ghoshna poster ban raha hai…');
    let a = announcementCache[id];
    if (!a) {
      const d = await api('/api/announcements');
      for (const ann of d.announcements) announcementCache[ann.id] = ann;
      a = announcementCache[id];
    }
    if (!a) throw new Error('Ghoshna nahi mili');
    const blob = await makeAnnouncementPoster(a);
    const file = new File([blob], 'bihar-cricket-match-poster.png', { type: 'image/png' });
    const when = a.matchDateTime ? formatMatchDateTime(a.matchDateTime) : '';
    const text = `🏏 Aane wala match: ${a.teamA} vs ${a.teamB}` +
      (when ? `\n📅 ${when}` : '') + (a.venue ? `\n📍 ${a.venue}` : '') +
      `\nLive score yahi milega: ${location.origin}${location.pathname}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Aane Wala Match', text });
    } else {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob); link.download = 'bihar-cricket-match-poster.png'; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
      toast('Poster download ho gaya — WhatsApp par photo ke saath bhej do');
    }
  } catch (e) { if (e.name !== 'AbortError') toast('Poster nahi bana: ' + e.message); }
}
async function makeAnnouncementPoster(a) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0D1B36'); grad.addColorStop(1, '#070D1B');
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#FFCC25'; x.lineWidth = 10; x.strokeRect(28, 28, W - 56, H - 56);
  x.textAlign = 'center';
  x.fillStyle = '#FFCC25'; x.font = '900 54px Arial';
  x.fillText('BIHAR LOCAL', W / 2, 130);
  x.fillStyle = '#F4F7FF'; x.font = '900 64px Arial';
  x.fillText('CRICKET SCORING', W / 2, 205);
  x.fillStyle = '#20C987'; x.font = '900 66px Arial';
  x.fillText('📣 AANE WALA MATCH', W / 2, 330);
  const teamBlock = (name, cy) => {
    x.beginPath(); x.arc(W / 2, cy, 74, 0, Math.PI * 2);
    x.fillStyle = '#172743'; x.fill();
    x.strokeStyle = '#FFCC25'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#FFCC25'; x.font = '900 64px Arial';
    x.fillText((name || '?').trim()[0].toUpperCase(), W / 2, cy + 24);
    x.fillStyle = '#F4F7FF'; x.font = '800 58px Arial';
    x.fillText(name, W / 2, cy + 155);
  };
  teamBlock(a.teamA, 460);
  x.fillStyle = '#A8B6D0'; x.font = '900 46px Arial';
  x.fillText('— VS —', W / 2, 720);
  teamBlock(a.teamB, 820);
  let y = 1060;
  const when = a.matchDateTime ? formatMatchDateTime(a.matchDateTime) : '';
  x.fillStyle = '#FFCC25'; x.font = '800 44px Arial';
  if (when) { x.fillText('📅 ' + when, W / 2, y); y += 62; }
  x.fillStyle = '#F4F7FF'; x.font = '700 40px Arial';
  if (a.venue) { x.fillText('📍 ' + a.venue, W / 2, y); y += 58; }
  x.fillStyle = '#A8B6D0'; x.font = '600 36px Arial';
  x.fillText(`${a.overs} Over ka Match • Live Score Website Par`, W / 2, y);
  x.fillStyle = '#A8B6D0'; x.font = '600 32px Arial';
  x.fillText('Founder & Owner: Affan Ansari, Gaya (Bihar)', W / 2, H - 100);
  x.fillStyle = '#FFCC25'; x.font = '700 30px Arial';
  x.fillText('bihar-local-cricket-scoring.affanakhtar020.workers.dev', W / 2, H - 52);
  return new Promise(resolve => cv.toBlob(resolve, 'image/png'));
}
