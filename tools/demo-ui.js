// Demo match — nakli khiladi, asal engine + asal commentary.
// Score sirf is page ki memory mein hai, server par kuch save nahi hota.
const DEMO_TEAMS = {
  A: { name: 'Gaya Strikers', players: [
    ['A1', 'Arjun Kumar', 7], ['A2', 'Rohit Singh', 45], ['A3', 'Suraj Yadav', 3],
    ['A4', 'Vikash Kumar', 18], ['A5', 'Deepak Singh', 10], ['A6', 'Rahul Kumar', 1],
    ['A7', 'Amit Verma', 24], ['A8', 'Sonu Kumar', 9], ['A9', 'Pankaj Singh', 33],
    ['A10', 'Ravi Shankar', 5], ['A11', 'Kunal Kumar', 99]] },
  B: { name: 'Morhar Kings', players: [
    ['B1', 'Imran Khan', 11], ['B2', 'Salman Ansari', 17], ['B3', 'Asif Raza', 4],
    ['B4', 'Danish Ali', 21], ['B5', 'Faizan Ahmad', 8], ['B6', 'Shahid Khan', 27],
    ['B7', 'Nadeem Akhtar', 14], ['B8', 'Wasim Raja', 6], ['B9', 'Arman Ali', 19],
    ['B10', 'Sameer Khan', 2], ['B11', 'Javed Akhtar', 31]] },
};
for (const side of ['A', 'B'])
  for (const [id, name, jerseyNumber] of DEMO_TEAMS[side].players)
    playerInfo[id] = { id, name, jerseyNumber };

const demoCfg = {
  teamA: DEMO_TEAMS.A.name, teamB: DEMO_TEAMS.B.name,
  teamAPlayers: DEMO_TEAMS.A.players.map(p => p[0]),
  teamBPlayers: DEMO_TEAMS.B.players.map(p => p[0]),
  overs: 10, playersPerTeam: 11,
  rules: { bye: true, noBallRun: true, freeHit: true, wideRun: true },
  battingFirst: 'A', openers: ['A1', 'A2'], firstBowler: 'B8',
};
let demoEvents = [];
let demoMatch = null;
let spokenLog = [];

// Jo bola gaya woh screen par bhi dikhe, taaki bina awaaz ke bhi check ho sake
const _speakSegments = speakSegments;
speakSegments = function (segments, kind, opts) {
  const clean = (segments || []).filter(x => x && x.text && String(x.text).trim());
  if (speechComm.on && clean.length) {
    for (const s of clean) spokenLog.unshift({ who: s.who === 1 ? 1 : 0, text: s.text });
    spokenLog = spokenLog.slice(0, 30);
    drawSpokenLog();
  }
  return _speakSegments(segments, kind, opts);
};
function drawSpokenLog() {
  const box = document.getElementById('spokenlog');
  if (!box) return;
  box.innerHTML = spokenLog.length
    ? spokenLog.map(s => `<div class="row"><span class="who">🎙️ ${esc(COMMENTATORS[s.who].name)}:</span> ${esc(s.text)}</div>`).join('')
    : '<div class="row muted">Commentary Suno dabao, phir koi bhi button dabao — jo bola jayega woh yahan likha bhi aayega.</div>';
}

function newDemoMatch() {
  demoEvents = [];
  spokenLog = [];
  demoMatch = { id: 'demo-commentary', status: 'live', config: demoCfg,
    state: initState(demoCfg), result: '' };
  speechComm.match = demoMatch;
  speechComm.lastCount = 0;
  speechComm.announced = {};
  renderDemo();
}
function resetDemo() {
  const wasOn = speechComm.on;
  newDemoMatch();
  toast('Demo match naya shuru ho gaya');
  if (wasOn) speakSegments(welcomeSpeechSegments(demoMatch), 'ball');
}
function syncDemoStatus() {
  demoMatch.status = demoMatch.state.status;
  demoMatch.result = demoMatch.state.result || '';
}
function sendDemoBall(ev) {
  try { applyEvent(demoMatch.state, demoCfg, ev); }
  catch (e) { toast(e.message); return; }
  demoEvents.push(ev);
  syncDemoStatus();
  renderDemo();
  syncSpeechCommentary(demoMatch);
}
function undoDemo() {
  if (!demoEvents.length) return toast('Abhi koi ball nahi hui');
  demoEvents.pop();
  demoMatch.state = replay(demoCfg, demoEvents);
  syncDemoStatus();
  if (demoMatch.state.status !== 'complete') speechComm.announced.complete = false;
  if (demoMatch.state.current === 0) speechComm.announced.break = false;
  renderDemo();
  syncSpeechCommentary(demoMatch);
}
function startSecondDemo() {
  const ev = { type: 'start_second_innings', openers: ['B1', 'B2'], firstBowler: 'A8' };
  try { startSecondInnings(demoMatch.state, demoCfg, ev.openers, ev.firstBowler); }
  catch (e) { toast(e.message); return; }
  demoEvents.push(ev);
  syncDemoStatus();
  renderDemo();
  if (speechComm.on) speakSegments(welcomeSpeechSegments(demoMatch), 'ball');
  syncSpeechCommentary(demoMatch);
}

function ballChipDemo(b) {
  const cls = b === 'W' || /W$/.test(b) ? 'wicket'
    : (b === '4' || b === '6') ? 'boundary' : /[A-Za-z]/.test(b) ? 'extra' : '';
  return `<span class="ball ${cls}">${esc(b)}</span>`;
}
function padHtml(inn) {
  if (demoMatch.state.status === 'complete') {
    const motm = demoMatch.state.motm;
    return `<div class="card menu" style="text-align:center">
      <h3>🏆 ${esc(demoMatch.result)}</h3>
      ${motm ? `<p style="margin:4px 0">⭐ Man of the Match: <strong>${esc(plainName(motm.playerId))}</strong><br><span class="muted">${esc(motm.reason)}</span></p>` : ''}
      <button class="bigbtn" onclick="resetDemo()">🔄 Naya Demo Match Shuru Karo</button></div>`;
  }
  if (demoMatch.state.status === 'innings_break') {
    return `<div class="card menu" style="text-align:center">
      <h3>Pehli innings khatam — Target ${demoMatch.state.target} run</h3>
      <button class="bigbtn" onclick="startSecondDemo()">▶ Dusri Innings Shuru Karo</button>
      <p style="margin:8px 0 0"><button class="chipbtn" onclick="undoDemo()">UNDO</button>
      <button class="chipbtn" onclick="resetDemo()">🔄 Reset</button></p></div>`;
  }
  if (inn.needBatsman) {
    const team = inn.battingTeam === 'A' ? demoCfg.teamAPlayers : demoCfg.teamBPlayers;
    const alive = [inn.strikerId, inn.nonStrikerId].filter(pid => inn.batting[pid] && !inn.batting[pid].out);
    const avail = team.filter(pid => !alive.includes(pid) && !(inn.batting[pid] && inn.batting[pid].out));
    return `<div class="card menu"><h3>Wicket gira! Naya batsman chuno</h3>
      ${avail.map(pid => `<button class="chipbtn" onclick="sendDemoBall({type:'new_batsman',playerId:'${pid}'})">${esc(plainName(pid))}</button>`).join('')}
      <p style="margin:8px 0 0"><button class="chipbtn" onclick="undoDemo()">UNDO</button></p></div>`;
  }
  if (inn.needBowler) {
    const team = inn.bowlingTeam === 'A' ? demoCfg.teamAPlayers : demoCfg.teamBPlayers;
    return `<div class="card menu"><h3>Over khatam! Naya bowler chuno</h3>
      ${team.filter(pid => pid !== inn.prevBowlerId).map(pid => `<button class="chipbtn" onclick="sendDemoBall({type:'new_bowler',playerId:'${pid}'})">${esc(plainName(pid))}</button>`).join('')}
      <p style="margin:8px 0 0"><button class="chipbtn" onclick="undoDemo()">UNDO</button></p></div>`;
  }
  return `<div class="pad">
    <button onclick="sendDemoBall({type:'run',runs:0})">0</button>
    <button onclick="sendDemoBall({type:'run',runs:1})">1</button>
    <button onclick="sendDemoBall({type:'run',runs:2})">2</button>
    <button class="undo" onclick="undoDemo()">UNDO</button>
    <button onclick="sendDemoBall({type:'run',runs:3})">3</button>
    <button onclick="sendDemoBall({type:'run',runs:4})">4<small>FOUR</small></button>
    <button onclick="sendDemoBall({type:'run',runs:6})">6<small>SIX</small></button>
    <button class="out" onclick="wicketMenuDemo()">OUT</button>
    <button class="extra" onclick="extraMenuDemo('wide')">Wide</button>
    <button class="extra" onclick="extraMenuDemo('noball')">No Ball</button>
    <button class="extra" onclick="extraMenuDemo('bye')">Bye</button>
    <button class="extra" onclick="extraMenuDemo('legbye')">Leg Bye</button>
    <button class="runout" style="grid-column:span 2" onclick="wicketKindDemo('runout')">Run Out</button>
    <button class="reset" style="grid-column:span 2" onclick="resetDemo()">🔄 Demo Reset</button>
  </div><div id="wicketbox"></div>`;
}
function extraMenuDemo(type) {
  const box = document.getElementById('wicketbox');
  const btn = (label, runs) => `<button class="chipbtn" onclick="sendDemoBall({type:'${type}',runs:${runs}})">${label}</button>`;
  if (type === 'wide') box.innerHTML = `<div class="card menu"><h3>Wide — bhaag kar run bhi bane?</h3>
    ${btn('Sirf Wide', 0)}${btn('Wide + 1 bhaag kar', 1)}${btn('Wide + 2', 2)}${btn('Wide + 3', 3)}</div>`;
  else if (type === 'noball') box.innerHTML = `<div class="card menu"><h3>No Ball — bat se kitne run bane?</h3>
    ${btn('No Ball, 0 run', 0)}${btn('+ 1 run', 1)}${btn('+ 2 run', 2)}${btn('+ 3 run', 3)}${btn('+ 4 FOUR', 4)}${btn('+ 6 SIX', 6)}</div>`;
  else box.innerHTML = `<div class="card menu"><h3>${type === 'bye' ? 'Bye' : 'Leg Bye'} — kitne run?</h3>
    ${btn('1 run', 1)}${btn('2 run', 2)}${btn('3 run', 3)}${btn('4 run', 4)}</div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
let demoWicket = {};
function wicketMenuDemo() {
  const inn = demoMatch.state.innings[demoMatch.state.current];
  const kinds = [['bowled', 'Bowled'], ['caught', 'Caught'], ['lbw', 'LBW'],
    ['runout', 'Run Out'], ['stumped', 'Stumped'], ['hitwicket', 'Hit Wicket']];
  document.getElementById('wicketbox').innerHTML = `<div class="card menu"><h3>Out kaise hua?${inn.freeHit ? ' <span class="muted">(FREE HIT — sirf Run Out)</span>' : ''}</h3>
    ${kinds.map(([k, label]) => `<button class="chipbtn danger" onclick="wicketKindDemo('${k}')">${label}</button>`).join('')}</div>`;
  document.getElementById('wicketbox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function wicketKindDemo(kind) {
  const inn = demoMatch.state.innings[demoMatch.state.current];
  demoWicket = { kind };
  if (kind === 'bowled' || kind === 'lbw' || kind === 'hitwicket')
    return sendDemoBall({ type: 'wicket', kind });
  const bowlTeam = inn.bowlingTeam === 'A' ? demoCfg.teamAPlayers : demoCfg.teamBPlayers;
  const fielderBtns = bowlTeam.map(pid =>
    `<button class="chipbtn" onclick="sendDemoBall({type:'wicket',kind:'${kind}',fielderId:'${pid}'})">${esc(plainName(pid))}</button>`).join('');
  const box = document.getElementById('wicketbox');
  if (kind === 'caught') box.innerHTML = `<div class="card menu"><h3>Catch kisne liya?</h3>${fielderBtns}</div>`;
  else if (kind === 'stumped') box.innerHTML = `<div class="card menu"><h3>Stump kisne kiya (wicket-keeper)?</h3>${fielderBtns}</div>`;
  else box.innerHTML = `<div class="card menu"><h3>Run Out — kaun out hua?</h3>
    <button class="chipbtn danger" onclick="runoutWhoDemo('${inn.strikerId}')">Striker: ${esc(plainName(inn.strikerId))}</button>
    <button class="chipbtn danger" onclick="runoutWhoDemo('${inn.nonStrikerId}')">Non-Striker: ${esc(plainName(inn.nonStrikerId))}</button></div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function runoutWhoDemo(outPlayerId) {
  demoWicket.outPlayerId = outPlayerId;
  document.getElementById('wicketbox').innerHTML = `<div class="card menu"><h3>Run Out se pehle kitne run bane?</h3>
    ${[0, 1, 2, 3].map(n => `<button class="chipbtn" onclick="runoutRunsDemo(${n})">${n} run</button>`).join('')}</div>`;
}
function runoutRunsDemo(runs) {
  const inn = demoMatch.state.innings[demoMatch.state.current];
  const bowlTeam = inn.bowlingTeam === 'A' ? demoCfg.teamAPlayers : demoCfg.teamBPlayers;
  document.getElementById('wicketbox').innerHTML = `<div class="card menu"><h3>Run out kisne kiya?</h3>
    ${bowlTeam.map(pid => `<button class="chipbtn" onclick="sendDemoBall({type:'wicket',kind:'runout',runs:${runs},outPlayerId:'${demoWicket.outPlayerId}',fielderId:'${pid}'})">${esc(plainName(pid))}</button>`).join('')}
    <button class="chipbtn" onclick="sendDemoBall({type:'wicket',kind:'runout',runs:${runs},outPlayerId:'${demoWicket.outPlayerId}'})">Pata nahi / seedha throw</button></div>`;
}

function renderDemo() {
  const m = demoMatch, st = m.state, inn = st.innings[st.current];
  speechComm.match = m;
  const batTeam = inn.battingTeam === 'A' ? demoCfg.teamA : demoCfg.teamB;
  const batRow = pid => {
    const b = inn.batting[pid] || { runs: 0, balls: 0 };
    return `<div class="bat ${pid === inn.strikerId && !inn.needBatsman ? 'striker' : ''}">
      ${pid === inn.strikerId && !inn.needBatsman ? '🏏 ' : ''}${esc(plainName(pid))} <span class="muted">#${playerInfo[pid].jerseyNumber}</span><br>
      <b>${b.runs}</b> <span class="muted">(${b.balls} ball)</span></div>`;
  };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, maidens: 0, runs: 0, wickets: 0 };
  const needRun = st.current === 1 && st.target ? st.target - inn.runs : null;
  const ballsLeft = demoCfg.overs * 6 - inn.legalBalls;
  const commList = (st.commentary || []).slice(-25).reverse();
  const named = t => esc(t.replace(/\b[AB]\d{1,2}\b/g, id => plainName(id)));
  document.getElementById('app').innerHTML = `
  <div class="card">
    <div class="teams">${esc(demoCfg.teamA)} vs ${esc(demoCfg.teamB)} • ${demoCfg.overs} over • DEMO</div>
    <div class="scorebig">${st.status === 'live' ? '<span class="livebadge">LIVE</span> ' : ''}${inn.runs}/${inn.wickets}
      <small>(${overs(inn.legalBalls)}/${demoCfg.overs} over)</small></div>
    <div class="target">${esc(batTeam)} batting${inn.freeHit ? ' • FREE HIT' : ''}${
      needRun !== null && st.status === 'live' ? ` • Jeetne ke liye ${needRun} run, ${ballsLeft} ball baaki` : ''}</div>
    <div class="batsmen">${batRow(inn.strikerId)}${batRow(inn.nonStrikerId)}</div>
    <div class="bowlerline"><span>⚾ ${esc(plainName(inn.bowlerId))}</span>
      <strong>${overs(bw.balls)}-${bw.maidens}-${bw.runs}-${bw.wickets}</strong></div>
    <div class="overballs">${(inn.overBalls.length ? inn.overBalls : inn.lastOverBalls).map(ballChipDemo).join('')
      || '<span class="muted">Over shuru hone wala hai</span>'}</div>
  </div>
  <div class="card speechbar">
    <button id="speechbtn" class="speechbtn ${speechComm.on ? 'on' : ''}" onclick="toggleSpeechCommentary('demo-commentary')">${speechComm.on ? '🔇 Commentary Band Karo' : '🔊 Commentary Suno'}</button>
    <span class="muted" style="font-size:12px">🎙️ Affan Ansari + Mohammad Nafees</span>
    <span id="speechwho" class="speechwho" ${speechComm.on ? '' : 'hidden'}>
      <span id="speechwho-0" class="speechperson">🎙️ Affan Ansari</span>
      <span id="speechwho-1" class="speechperson">🎙️ Mohammad Nafees</span>
      <span id="speechwhotext" class="muted">${speechComm.speakerName ? esc(speechComm.speakerName) + ' bol rahe hain' : 'Commentary taiyaar hai'}</span>
    </span>
  </div>
  ${padHtml(inn)}
  <div class="card" style="margin-top:8px"><h3 class="sec">🎙️ Commentary mein kya bola gaya</h3>
    <div class="log" id="spokenlog"></div></div>
  <div class="card"><h3 class="sec">📝 Ball-by-Ball (likhi hui)</h3>
    <div class="log">${commList.length
      ? commList.map(c => `<div class="row"><span class="commball">${esc(c.ball)}</span>${named(c.text)}<span class="commscore">${esc(c.score)}</span></div>`).join('')
      : '<div class="row muted">Abhi koi ball nahi hui — upar koi button dabao.</div>'}</div></div>`;
  drawSpokenLog();
  if (speechComm.on) updateSpeechWho(speechComm.speaker);
}
newDemoMatch();
