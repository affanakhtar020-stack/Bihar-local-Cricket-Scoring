// Bihar Local Cricket Scoring — YouTube Live + patla scorecard + overlay panel
// ---------- YouTube Live + patla scorecard (demo photo jaisa) ----------
// Card bilkul demo jaisa: left batting team + dono batsman, beech score-over-target,
// right bowling team + bowler + is over ki balls gole mein, neeche peeli patti
// par BLC logo ke saath Bihar Local Cricket Scoring naam.
const streamPlainName = id => esc((playerInfo[id] || {}).name || id);
function streamBall(b) {
  const cls = b === 'W' ? 'w' : b === '4' ? 'four' : b === '6' ? 'six'
    : /[A-Za-z]/.test(b) ? 'extra' : b === '0' ? 'dot' : 'run';
  return `<span class="sc-ball ${cls}">${esc(b)}</span>`;
}
function streamCardHtml(m) {
  const st = m.state; if (!st) return '';
  const inn = st.innings[st.current];
  const batTeam = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const bowlTeam = inn.bowlingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const batLine = pid => {
    const b = inn.batting[pid] || { runs: 0, balls: 0 };
    const star = pid === inn.strikerId;
    return `<div class="sc-bat"><span class="sc-name">${streamPlainName(pid)}${star ? ' *' : ''}</span>
      <span class="sc-runs">${b.runs}${star ? '*' : ''}</span><span class="sc-balls">(${b.balls})</span></div>`;
  };
  const bw = inn.bowling[inn.bowlerId] || { runs: 0, wickets: 0 };
  const target = inn.phase === 'super'
    ? (inn.superPart === 2 ? st.superTarget : null)
    : (st.current === 1 ? st.target : null);
  const overText = inn.phase === 'super' ? `Super Over ${overs(inn.legalBalls)}` : `Over ${overs(inn.legalBalls)}`;
  const balls = (inn.overBalls.length ? inn.overBalls : inn.lastOverBalls) || [];
  const empties = Math.max(0, 6 - balls.length);
  return `<div class="streamcard" aria-label="Live scorecard">
    <div class="sc-left">
      <div class="sc-team sc-team-bat">${esc(batTeam)}</div>
      ${batLine(inn.strikerId)}${batLine(inn.nonStrikerId)}
    </div>
    <div class="sc-mid">
      <div class="sc-score">${inn.runs}-${inn.wickets}</div>
      <div class="sc-over">${overText}${target ? ` &nbsp;•&nbsp; Target ${target}` : ` &nbsp;•&nbsp; ${m.config.overs} Over Match`}</div>
    </div>
    <div class="sc-right">
      <div class="sc-team sc-team-bowl">${esc(bowlTeam)}</div>
      <div class="sc-bowler"><span class="sc-name">${streamPlainName(inn.bowlerId)}</span>
        <span class="sc-fig">${bw.wickets}-${bw.runs}</span></div>
      <div class="sc-overballs"><span class="sc-ballsrow">${balls.map(streamBall).join('')}${'<span class="sc-ball empty"></span>'.repeat(empties)}</span>
        <span class="sc-overlabel">Is over ki balls</span></div>
    </div>
    <div class="sc-strip"><span class="sc-brand"><img src="/logo.png" alt=""> Bihar Local Cricket Scoring</span>
      <span class="sc-owner">Owner: Affan Ansari</span></div>
  </div>`;
}
function youtubeBlockHtml(m) {
  if (!m.youtubeVideoId) return '';
  return `<section class="ytblock">
    <div class="ytframewrap">
      ${['live', 'innings_break', 'super_over', 'super_over_break'].includes(m.status) ? '<span class="ytlive">● LIVE</span>' : ''}
      <iframe id="yt-frame" data-vid="${esc(m.youtubeVideoId)}" title="YouTube Live Video"
        src="https://www.youtube-nocookie.com/embed/${esc(m.youtubeVideoId)}?rel=0&playsinline=1"
        allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    ${streamCardHtml(m)}
  </section>`;
}
function youtubePanel(m, canScore) {
  if (!canScore || m.status === 'cancelled') return '';
  const overlayUrl = location.origin + '/overlay/' + m.id;
  return `<section class="card ytpanel"><h3>📺 YouTube Live</h3>
    <p class="muted">Apne phone se YouTube par live karo aur us live ka link yahan lagao — match page par score ke saath live video dikhega, video ke neeche patla scorecard chipka rahega.</p>
    <label for="yt-url-input">YouTube live link</label>
    <div class="row"><input id="yt-url-input" inputmode="url" placeholder="https://www.youtube.com/live/..."
      value="${esc(m.youtubeUrl || '')}">
    <button type="button" class="btn" style="flex:0" onclick="saveYoutube('${m.id}')">${m.youtubeUrl ? 'Badlo' : 'Lagao'}</button></div>
    ${m.youtubeUrl ? `<button type="button" class="btn ghost" onclick="removeYoutube('${m.id}')">Live Link Hatao</button>` : ''}
    <p class="muted" style="margin-top:12px"><strong>Overlay link</strong> — live karne wala stream app (OBS aadi) mein browser source mein ye link lagaye, to YouTube video par bhi yehi patla scorecard dikhega. Score badalte hi card apne aap badlega.</p>
    <div class="row"><input id="overlay-url" readonly value="${esc(overlayUrl)}">
    <button type="button" class="btn ghost" style="flex:0" onclick="copyOverlayLink()">Link Copy Karo</button></div>
    <a class="btn ghost" href="${esc(overlayUrl)}" target="_blank" rel="noopener">Overlay Kholo</a>
  </section>`;
}
async function saveYoutube(matchId) {
  const url = document.getElementById('yt-url-input').value;
  try {
    const d = await post(`/api/matches/${matchId}/youtube`, { url });
    toast(d.message || 'YouTube live link lag gaya'); viewMatch(matchId);
  } catch (e) { toast(e.message); }
}
async function removeYoutube(matchId) {
  try {
    const d = await post(`/api/matches/${matchId}/youtube`, { url: '' });
    toast(d.message || 'Live link hata diya'); viewMatch(matchId);
  } catch (e) { toast(e.message); }
}
async function copyOverlayLink() {
  const el = document.getElementById('overlay-url');
  try { await navigator.clipboard.writeText(el.value); toast('Overlay link copy ho gaya'); }
  catch { el.select(); toast('Link chuna gaya hai — copy kar lo'); }
}


