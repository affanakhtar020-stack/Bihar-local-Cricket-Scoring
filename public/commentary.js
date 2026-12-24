// Bolti commentary — Affan Ansari + Mohammad Nafees ki do awaaz wali
// professional commentary. app.js se pehle load hoti hai; khiladi ke naam,
// score aur toast app.js se aate hain (function call ke samay milte hain).
// ---------- Bolti commentary (speaking commentary) ----------
// "Commentary Suno" dabane par har nayi ball awaaz mein bolti hai — khiladi ka
// naam lekar tareef, bowler/batter par charcha, pitch aur match ki haalat.
// Beech mein khaali samay ho to haalat par chhoti charcha regular hoti rehti hai.
// Awaaz server se natural Hindi mein ban kar aati hai; na mile to phone ki awaaz.
// Niyam: pehle wahi baat jo abhi-abhi hua (taaza ball/haalat), phir baaki
// charcha. Ek hi jumla baar-baar nahi — har haalat ke bahut saare jumle hain
// aur shuffle-bag se aate hain, matlab poora bag khatam hue bina koi jumla
// dobara nahi aayega. Sahi pal par (chauka, chhakka, wicket, milestone, jeet
// ke paas) beech-beech mein cricket ki chhoti shayari bhi aati hai.
const speechComm = { on: false, matchId: null, match: null, lastCount: 0,
  lastAt: 0, fillerIdx: 0, timer: null, pending: 0, speakingKind: '',
  lastLine: '', announced: {}, speaker: -1, speakerName: '', generation: 0,
  lastScoreIdx: -99, lastSpeaker: -1 };
// Do tay commentator: Affan ball-by-ball ki taaza khabar aur radio tasveer
// dete hain, Nafees usi haalat par expert analysis/discussion karte hain.
// Over badalne par mukhya awaaz bhi badalti hai, jaise asal broadcast mein hota hai.
const COMMENTATORS = [
  { name: 'Affan Ansari', short: 'Affan', pitch: 0.92, rate: 0.98 },
  { name: 'Mohammad Nafees', short: 'Nafees', pitch: 0.82, rate: 0.99 },
];
const plainName = id => (playerInfo[id] || {}).name || id;
// Shuffle-bag picker: har category ke jumle bina dohraaye aate hain; bag
// khatam ho to naya bag banta hai aur pehla jumla pichhle se alag hota hai.
const speechBags = {};
function pickFresh(key, arr) {
  if (!arr.length) return '';
  let bag = speechBags[key];
  if (!bag || !bag.length) {
    bag = arr.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    // Naya bag pichhle 3 jumlon se shuru na ho — woh bag ke aakhir mein rakho
    // (pop peeche se hota hai), taaki koi jumla jaldi dohra na lage
    const recent = speechBags[key + ':recent'] || [];
    bag.sort((a, b) => (recent.includes(a) ? 0 : 1) - (recent.includes(b) ? 0 : 1));
    speechBags[key] = bag;
  }
  const idx = bag.pop();
  speechBags[key + ':recent'] = [...(speechBags[key + ':recent'] || []), idx].slice(-3);
  return arr[idx];
}
// ---------- Commentary XML ----------
// Saare jumle commentary.xml se aate hain — har haalat ki alag category,
// har category mein kai original Roman Hindi jumle. {S} {B} jaise nishaan
// asal khiladi ke naam aur asal score se yahin badal jate hain, isliye
// number hamesha asal ball se mel khate hain. XML load hone tak commentary
// shuru nahi hoti (toggleSpeechCommentary iska intezaar karta hai).
const COMM = { loaded: false, cats: {}, headlines: [] };
speechComm.ctx = {};
function setCommCtx(ctx) { Object.assign(speechComm.ctx, ctx || {}); }
function commPick(key, ctx) {
  if (ctx) setCommCtx(ctx);
  const arr = COMM.cats[key] || [];
  if (!arr.length) return '';
  return pickFresh(key, arr).replace(/\{(\w+)\}/g, (whole, name) => {
    const v = speechComm.ctx[name];
    return v === undefined || v === null ? '' : String(v);
  }).replace(/\s+/g, ' ').trim();
}
const commReady = (async () => {
  try {
    const res = await fetch('/commentary.xml?v=20261225-32-captain');
    if (!res.ok) throw new Error('commentary.xml nahi mili');
    const doc = new DOMParser().parseFromString(await res.text(), 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('commentary.xml kharab hai');
    doc.querySelectorAll('category').forEach(cat => {
      const id = cat.getAttribute('id');
      const lines = [...cat.querySelectorAll('line')];
      if (id === 'headline') {
        COMM.headlines = lines.map(l => ({ text: l.textContent.trim(),
          energy: l.getAttribute('energy') || 'normal' }));
        HEADLINE_LINES = COMM.headlines;
      } else COMM.cats[id] = lines.map(l => l.textContent.trim()).filter(Boolean);
    });
    COMM.loaded = Object.keys(COMM.cats).length > 0;
  } catch { COMM.loaded = false; }
  return COMM.loaded;
})();
let lastShayariIdx = -99;
function shayariLine(kind, idx, force) {
  // Shayari har ball par nahi — sahi pal par aur beech mein gap ke saath,
  // taaki woh khaas lage, aadat na bane. Bade pal (hat-trick, shatak, jeet)
  // par gap ki shart nahi hai.
  if (idx < lastShayariIdx) lastShayariIdx = -99; // naya match / undo
  if (!force && idx - lastShayariIdx < 10) return '';
  lastShayariIdx = idx;
  const line = commPick('shayari-' + kind); return line ? ' ' + line : '';
}
function pickSpeechVoices() {
  const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  // Female awaaz bilkul nahi chunni hai. Phone mein Hindi mardana awaaz na ho
  // to Indian English / English mardana awaaz Roman Hindi bolegi; pitch aur
  // raftaar alag rakhne se dono commentator saaf alag sunenge.
  const female = /female|woman|zira|samantha|karen|moira|tessa|fiona|serena|allison|ava|susan|catherine|linda|veena|lekha|priya|neerja|kalpana|heera|kajal|divya|ananya|isha|meera|pooja|shreya/i;
  const male = /male|man|rishi|daniel|alex|fred|david|george|james|ravi|arjun|rohit|rahul|amit|karan|kabir|aditya|madhur|hemant|prabhat/i;
  const score = v => (/^hi([-_]|$)/i.test(v.lang) || /hindi/i.test(v.name) ? 60 : 0)
    + (/^en[-_]IN/i.test(v.lang) ? 42 : /^en/i.test(v.lang) ? 24 : 0)
    + (male.test(v.name) ? 35 : 0) + (v.default ? 4 : 0) + (v.localService ? 2 : 0);
  const ranked = voices.filter(v => !female.test(v.name)).sort((a, b) => score(b) - score(a));
  const first = ranked[0] || null;
  const second = ranked.find(v => first && (v.voiceURI !== first.voiceURI || v.name !== first.name)) || first;
  return [first, second];
}
function pickSpeechVoice() { return pickSpeechVoices()[0]; }
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => pickSpeechVoices();
function updateSpeechWho(who) {
  speechComm.speaker = who;
  speechComm.speakerName = who >= 0 ? COMMENTATORS[who].name : '';
  const box = document.getElementById('speechwho');
  if (box) box.hidden = !speechComm.on;
  COMMENTATORS.forEach((person, i) => {
    const el = document.getElementById('speechwho-' + i);
    if (el) el.classList.toggle('active', i === who);
  });
  const text = document.getElementById('speechwhotext');
  if (text) text.textContent = who >= 0 ? `${COMMENTATORS[who].name} bol rahe hain` : 'Commentary taiyaar hai';
}
// Awaaz server se natural Hindi mein ban kar aati hai (Affan = bhaari
// dumdaar awaaz, Nafees = alag josh bhari awaaz). Line (queue) isliye hai
// taaki har line sahi kram mein bole, atak na jaye — agli line ki awaaz
// pehle se ban kar taiyaar rehti hai. Server awaaz na mile to phone ki
// awaaz par gir jati hai, commentary rukti nahi.
speechComm.queue = [];
speechComm.playing = null;
speechComm.audioEl = null;
speechComm.ttsActive = 0;
speechComm.ttsWaiters = [];
function ttsGate(priority) {
  return new Promise(resolve => {
    const run = () => { speechComm.ttsActive++; resolve(); };
    if (speechComm.ttsActive < 6) run();
    else if (priority) speechComm.ttsWaiters.unshift(run);
    else speechComm.ttsWaiters.push(run);
  });
}
function ttsRelease() {
  speechComm.ttsActive = Math.max(0, speechComm.ttsActive - 1);
  const next = speechComm.ttsWaiters.shift();
  if (next) next();
}
async function fetchSegmentAudio(segment) {
  await ttsGate(!!segment.headline);
  try {
    return await fetch('/api/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: segment.text, who: segment.who, energy: segment.energy || '' }),
    }).then(async res => {
      if (!res.ok) throw new Error('awaaz nahi bani');
      const blob = await res.blob();
      if (!blob.size) throw new Error('awaaz khaali hai');
      return URL.createObjectURL(blob);
    });
  } finally { ttsRelease(); }
}
// Turant khabar wali chhoti line (CHAUKA! WICKET! Wide!) ki awaaz pehle se
// bana kar rakho — score dalte hi ye line bina intezaar bolegi, prediction
// aur poori charcha uske peeche flow mein aayegi. Dono awaazon ke liye.
let HEADLINE_LINES = []; // commentary.xml ke headline category se bharta hai
speechComm.headlineAudio = {};
function headlineAudioPromise(segment) {
  const key = segment.who + '|' + (segment.energy || '') + '|' + segment.text;
  if (!speechComm.headlineAudio[key]) {
    speechComm.headlineAudio[key] = fetchSegmentAudio(segment).then(url => {
      const audio = new Audio(url);
      audio.preload = 'auto'; audio.volume = 1;
      try { audio.load(); } catch { /* play par load ho jayega */ }
      return { url, audio };
    });
    speechComm.headlineAudio[key].catch(() => { delete speechComm.headlineAudio[key]; });
  }
  return speechComm.headlineAudio[key];
}
function prewarmHeadlines() {
  for (const who of [0, 1])
    for (const line of HEADLINE_LINES)
      headlineAudioPromise({ who, text: line.text, energy: line.energy });
}
function speakFallback(segment, done) {
  segment.started = true;
  if (!('speechSynthesis' in window)) return done();
  const who = segment.who === 1 ? 1 : 0;
  const person = COMMENTATORS[who];
  const voice = pickSpeechVoices()[who];
  const u = new SpeechSynthesisUtterance(segment.text);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'hi-IN';
  const energy = segment.energy === 'high' ? 1 : segment.energy === 'medium' ? 0.5 : 0;
  u.volume = 1;
  u.pitch = Math.min(1.05, person.pitch + energy * 0.1);
  // Raftaar natural rakho — train jaisi tez kabhi nahi, josh mein bhi halki si hi badhe
  u.rate = Math.min(1.02, person.rate + energy * 0.02);
  u.onend = u.onerror = done;
  speechSynthesis.speak(u);
}
function pumpSpeechQueue() {
  if (speechComm.playing || !speechComm.queue.length) return;
  // Nayi ball ki khabar 1-2 second ke natural gap ke baad shuru ho —
  // chalti baat thodi poori ho jaye, phir prediction aaye
  const waitMs = (speechComm.queue[0].notBefore || 0) - Date.now();
  if (waitMs > 0) {
    clearTimeout(speechComm.pumpTimer);
    speechComm.pumpTimer = setTimeout(pumpSpeechQueue, waitMs);
    return;
  }
  const item = speechComm.queue.shift();
  speechComm.playing = item;
  speechComm.speakingKind = item.kind;
  updateSpeechWho(item.who);
  // Pakka niyam (Affu, 24 Dec sham): chalti line kabhi beech mein nahi
  // kategi. Nayi ball aa jaye to woh line mein lag jayegi — 2-3 second
  // late chalega, lekin baat poori hokar hi agli baat shuru hogi.
  // Sirf ek suraksha hai: awaaz atak jaye (onended kabhi aaye hi nahi)
  // to bahut lambi khamoshi ke baad hi aage badho, taaki commentary
  // hamesha ke liye ruke nahi. Samay line ki lambai se kahin zyada rakha
  // hai, isliye aam bolti line isse kabhi nahi kategi.
  const watchdogMs = Math.min(60000, Math.max(15000, item.text.length * 220 + 10000));
  item.watchdog = setTimeout(() => {
    if (speechComm.playing !== item) return;
    if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* atki awaaz chhodi */ } }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    finish();
  }, watchdogMs);
  const finish = () => {
    if (speechComm.playing !== item) return;
    clearTimeout(item.watchdog);
    speechComm.playing = null;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    speechComm.lastAt = Date.now();
    if (!speechComm.queue.length) { updateSpeechWho(-1); prepareFillerPrefetch(); }
    // Asal baat-cheet jaisa saans ka gap — bolne wala badle to thoda zyada,
    // wahi bolta rahe to thoda kam. Train jaisi raftaar nahi hogi aur
    // awaazein ek dusre par nahi chadhengi.
    const next = speechComm.queue[0];
    const gap = next ? (next.segGroup !== undefined && next.segGroup === item.segGroup && next.kind === item.kind ? 100 : next.who !== item.who ? 320 : 180) : 0;
    setTimeout(pumpSpeechQueue, gap);
  };
  let audioSettled = false;
  if (item.headline) {
    // Khabar ki awaaz pehle se taiyaar hoti hai; kabhi banne mein der ho
    // jaye to khabar roko mat — phone ki mardana awaaz se turant bolo,
    // taaki click ke 2-3 second ke andar khabar sunai de.
    setTimeout(() => {
      if (!audioSettled && speechComm.playing === item && speechComm.on
          && !item.cancelled && item.generation === speechComm.generation) {
        audioSettled = true;
        speakFallback(item, finish);
      }
    }, 900);
  }
  item.audioPromise.then(({ url, audio }) => {
    if (audioSettled) { if (!item.cached) URL.revokeObjectURL(url); return; }
    audioSettled = true;
    if (!speechComm.on || item.cancelled || item.generation !== speechComm.generation) {
      if (!item.cached) URL.revokeObjectURL(url);
      return finish();
    }
    speechComm.audioEl = audio; item.started = true;
    try { audio.playbackRate = 1; } catch { /* asal raftaar hi chalegi */ }
    if (item.energy === 'high') crowdSwell();
    if (item.cached) { try { audio.currentTime = 0; } catch { /* shuru se chalegi */ } }
    audio.onended = () => { if (!item.cached) URL.revokeObjectURL(url); finish(); };
    audio.onerror = () => { if (!item.cached) URL.revokeObjectURL(url); speakFallback(item, finish); };
    audio.play().catch(() => speakFallback(item, finish));
  }).catch(() => {
    if (audioSettled) return;
    audioSettled = true;
    if (!speechComm.on || item.cancelled || item.generation !== speechComm.generation) return finish();
    speakFallback(item, finish);
  });
}
// Khaali samay wali agli charcha ki awaaz pehle se bana kar rakho — chuppi
// ka samay poora hote hi commentary turant shuru hogi, awaaz banne ka
// intezaar nahi karna padega. Score badal jaye to purani taiyaari phenk do.
speechComm.prefetch = null;
function fillerFingerprint(m) {
  const inn = m.state.innings[m.state.current];
  return [m.id, (m.state.commentary || []).length, inn.runs, inn.wickets,
    inn.legalBalls, inn.strikerId, inn.bowlerId].join('|');
}
function discardFillerPrefetch() {
  const pf = speechComm.prefetch;
  speechComm.prefetch = null;
  if (pf) for (const item of pf.items)
    item.audioPromise.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});
}
function prepareFillerPrefetch() {
  const m = speechComm.match;
  if (!speechComm.on || !m || m.status !== 'live' || speechComm.queue.length) return;
  const fp = fillerFingerprint(m);
  if (speechComm.prefetch && speechComm.prefetch.fp === fp) return;
  discardFillerPrefetch();
  const segments = expandSegments(situationSpeechSegments(m, speechComm.fillerIdx));
  if (!segments.length) return;
  const items = segments.map(segment => {
    const item = { who: segment.who === 1 ? 1 : 0, text: String(segment.text),
      energy: segment.energy || '', kind: 'filler', segGroup: segment.segGroup, generation: speechComm.generation };
    item.audioPromise = fetchSegmentAudio(item).then(url => {
      const audio = new Audio(url);
      audio.preload = 'auto'; audio.volume = 1;
      try { audio.load(); } catch { /* play par load ho jayega */ }
      return { url, audio };
    });
    item.audioPromise.catch(() => { /* fallback pump mein hoga */ });
    return item;
  });
  speechComm.prefetch = { fp, items };
}
function dropQueuedItem(item) {
  item.cancelled = true;
  speechComm.pending = Math.max(0, speechComm.pending - 1);
  if (!item.cached && item.audioPromise)
    item.audioPromise.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});
}
function cancelSpeechKind(kind) {
  if (kind === 'filler') discardFillerPrefetch();
  // Sirf line mein lagi (abhi na boli gayi) baat hat-ti hai. Jo line bol
  // rahi hai woh kabhi beech mein nahi kategi — woh poori hogi, tabhi
  // agli baat shuru hogi. Yehi Affu ka pakka niyam hai.
  speechComm.queue = speechComm.queue.filter(item => {
    if (item.kind !== kind) return true;
    dropQueuedItem(item);
    return false;
  });
}
// Nayi ball aane par chalti baat bilkul nahi kategi. Nayi ball ki khabar
// line mein lag jayegi — 2-3 second late chalega, lekin jo baat chal
// rahi hai woh poori hokar hi naye run/ball ki baat par jayenge, bilkul
// asal commentary jaisa. Beech mein kai ball aa jayein to har ball ki
// khabar aur asal baat (essential line) kram se poori boli jayegi; sirf
// purani optional charcha (prediction, expert raay, focus, hook) backlog
// badhne par chhoti kar di jati hai taaki commentary taaza haalat par
// jaldi aa jaye. Boli ja rahi line par iska koi asar nahi padta.
function compressSpeechBacklog() {
  const queued = speechComm.queue;
  const ballItems = queued.filter(x => x.kind === 'ball');
  if (ballItems.length <= 7) return;
  const ballIds = [...new Set(ballItems.map(x => x.ballIdx).filter(x => x !== undefined))];
  const latestBall = ballIds.length ? Math.max(...ballIds) : undefined;
  // Pehla kadam: taaza ball se pehle wali ballon ki optional charcha hatao,
  // unki khabar aur asal baat rehne do — koi ball chhoote nahi.
  speechComm.queue = queued.filter(item => {
    const puraniOptional = item.kind === 'ball' && !item.essential
      && item.ballIdx !== undefined && latestBall !== undefined && item.ballIdx < latestBall;
    if (puraniOptional) { dropQueuedItem(item); return false; }
    return true;
  });
  // Phir bhi line bahut lambi ho (tez-tez bahut ball tap ho gayi hon) to
  // sabse purani ballon ki sirf chhoti khabar rakho, lambi charcha chhod
  // do — run/wicket ki khabar phir bhi milegi aur taaza haalat jaldi aayegi.
  let guard = 0;
  while (speechComm.queue.filter(x => x.kind === 'ball').length > 10 && guard++ < 40) {
    const idx = speechComm.queue.findIndex(x => x.kind === 'ball' && !x.headline
      && x.ballIdx !== undefined && latestBall !== undefined && x.ballIdx < latestBall - 1);
    if (idx < 0) break;
    dropQueuedItem(speechComm.queue[idx]);
    speechComm.queue.splice(idx, 1);
  }
}
function prepareQueueForBall() {
  discardFillerPrefetch();
  const playing = speechComm.playing;
  if (playing && !playing.started && !playing.headline) {
    playing.cancelled = true;
    clearTimeout(playing.watchdog);
    speechComm.playing = null;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    if (!playing.cached && playing.audioPromise)
      playing.audioPromise.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});
  }
  // Nayi ball ki khabar sabse upar: line mein lagi purani saari charcha
  // (khaali-samay wali bhi, pichhli ball ki bachi hui bhi) chhod do.
  // Sirf pehle se line mein lagi khabar (headline) rehti hai taaki tez-tez
  // ball par koi run/wicket ki khabar chhoote nahi. Jo tukda bol raha
  // hai woh katega nahi — woh 2-3 second ka chhota tukda hai, poora
  // hote hi nayi khabar turant bolegi. Koi extra intezaar nahi.
  speechComm.queue = speechComm.queue.filter(item => {
    if (item.headline) return true;
    dropQueuedItem(item);
    return false;
  });
  return 0;
}
// Background mein maidan ka halka shor-gul — jaise asal match mein darshakon
// ki awaaz peeche rehti hai, taaki sunne mein bore na lage. Ye awaaz phone
// ke andar hi banti hai (koi file ya paid service nahi), bahut halki rakhi
// hai taaki commentator ki baat saaf sunai de aur shor us par haavi na ho.
// Chauka/chhakka/wicket par shor halka sa badh jata hai, phir wapas normal.
// Commentary band karne par ye shor bhi band ho jata hai.
speechComm.crowd = null;
function startCrowdNoise() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!speechComm.crowd) {
      const ctx = new AC();
      const len = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { // bhari, naram shor (brown noise)
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer; source.loop = true;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass'; lowpass.frequency.value = 420;
      const murmur = ctx.createBiquadFilter();
      murmur.type = 'bandpass'; murmur.frequency.value = 900; murmur.Q.value = 0.6;
      const murmurGain = ctx.createGain(); murmurGain.gain.value = 0.35;
      const master = ctx.createGain(); master.gain.value = 0;
      source.connect(lowpass); lowpass.connect(master);
      source.connect(murmur); murmur.connect(murmurGain); murmurGain.connect(master);
      master.connect(ctx.destination);
      // Shor dheere-dheere ghatta-badhta rahe, jaise bheed ki lehar
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.006;
      lfo.connect(lfoGain); lfoGain.connect(master.gain);
      source.start(); lfo.start();
      speechComm.crowd = { ctx, master, base: 0.022 };
    }
    const { ctx, master, base } = speechComm.crowd;
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(base, ctx.currentTime, 0.8);
  } catch { /* shor na bane to commentary waise hi chalegi */ }
}
function crowdSwell() {
  try {
    if (!speechComm.crowd || !speechComm.on) return;
    const { ctx, master, base } = speechComm.crowd;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(0.055, t, 0.25);
    master.gain.setTargetAtTime(base, t + 1.6, 0.9);
  } catch { /* ignore */ }
}
function stopCrowdNoise() {
  try {
    if (!speechComm.crowd) return;
    const { ctx, master } = speechComm.crowd;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    setTimeout(() => { try { ctx.suspend(); } catch { /* band hai */ } }, 900);
  } catch { /* ignore */ }
}

// Har line chhote tukdon mein todo (lagbhag 2-3 second ka ek tukda).
// Affu ka pakka niyam (24 Dec raat): ball click hote hi 2-3 second ke
// andar nayi khabar bolni shuru ho jaye, aur chalti baat beech mein kate
// bhi nahi. Isiliye koi bhi line lambi nahi boli jati — chal raha chhota
// tukda poora hote hi nayi khabar aa jati hai, purani bachi charcha
// chhod di jati hai. Taaza khabar hamesha sabse upar.
const CHUNK_MAX = 28;
function chunkText(text) {
  const sentences = String(text).match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [String(text)];
  const chunks = [];
  for (const raw of sentences) {
    let rest = raw.trim();
    while (rest.length > CHUNK_MAX) {
      let cut = -1;
      for (const sep of [', ', ' — ', ' - ', ' ']) {
        const i = rest.lastIndexOf(sep, CHUNK_MAX);
        if (i >= 14) { cut = i + (sep === ' ' ? 0 : sep.length - 1); break; }
      }
      if (cut < 14) cut = rest.lastIndexOf(' ', CHUNK_MAX);
      if (cut < 10) cut = CHUNK_MAX;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
  }
  // Bahut chhota tukda agle se jod do, taaki awaaz tukdon mein na lage
  const merged = [];
  for (const c of chunks) {
    const last = merged[merged.length - 1];
    if (last && last.length < 14 && last.length + 1 + c.length <= CHUNK_MAX)
      merged[merged.length - 1] = last + ' ' + c;
    else merged.push(c);
  }
  return merged.filter(Boolean);
}
function expandSegments(segments) {
  const out = [];
  (segments || []).forEach((segment, segIdx) => {
    if (!segment || !segment.text || !String(segment.text).trim()) return;
    if (segment.headline) { out.push({ ...segment, segGroup: segIdx }); return; }
    for (const text of chunkText(segment.text))
      out.push({ ...segment, text, segGroup: segIdx });
  });
  return out;
}

function speakSegments(segments, kind = 'ball', opts = {}) {
  const clean = expandSegments(segments);
  if (!speechComm.on || !clean.length) return;
  const joined = clean.map(x => `${x.who}:${x.text}`).join('|');
  if (kind !== 'ball' && joined === speechComm.lastLine) return;
  // Nayi ball ki baat line mein lagegi — chalti line poori hogi, tabhi
  // nayi khabar shuru hogi, beech mein awaaz kabhi nahi kategi. Sirf
  // na boli gayi khaali-samay charcha hat-ti hai aur backlog badhne par
  // purani optional charcha chhoti hoti hai (prepareQueueForBall).
  let notBefore = 0;
  if (kind === 'ball' && !opts.keepPlaying) notBefore = prepareQueueForBall();
  speechComm.lastAt = Date.now(); speechComm.lastLine = joined;
  clean.forEach((segment, segIdx) => {
    if (segment.headline) {
      const bi = segment.ballIdx !== undefined ? segment.ballIdx : opts.ballIdx;
      if (bi !== undefined) speechComm.latestHeadlineIdx = Math.max(speechComm.latestHeadlineIdx ?? -1, bi);
    }
    const item = {
      who: segment.who === 1 ? 1 : 0,
      text: String(segment.text),
      energy: segment.energy || '',
      kind,
      cached: !!segment.headline,
      headline: !!segment.headline,
      // Khabar aur ball ki asal baat essential hai — backlog mein bhi
      // poori boli jayegi. Prediction/expert/focus optional hai.
      essential: segment.essential !== undefined ? !!segment.essential : kind === 'ball',
      ballIdx: segment.ballIdx !== undefined ? segment.ballIdx : opts.ballIdx,
      generation: speechComm.generation,
      segGroup: segment.segGroup,
      notBefore: segIdx === 0 ? notBefore : 0,
    };
    // Turant khabar wali line ki awaaz pehle se taiyaar hai — bina intezaar
    // bolegi. Baaki line ki awaaz abhi se banne bhej do taaki baari aane
    // par taiyaar mile; Audio bhi pehle se load karke rakho.
    if (item.cached) { item.audioPromise = headlineAudioPromise(item); }
    else item.audioPromise = fetchSegmentAudio(item).then(url => {
      const audio = new Audio(url);
      audio.preload = 'auto'; audio.volume = 1;
      try { audio.load(); } catch { /* play par load ho jayega */ }
      return { url, audio };
    });
    item.audioPromise.catch(() => { /* fallback pump mein hoga */ });
    speechComm.queue.push(item);
    speechComm.pending++;
  });
  pumpSpeechQueue();
}
function speakLine(text, kind = 'ball', who = 0) {
  speakSegments([{ who, text }], kind);
}
function stopSpeechCommentary(silent) {
  speechComm.on = false; speechComm.pending = 0; speechComm.speakingKind = '';
  speechComm.generation++; speechComm.speaker = -1; speechComm.speakerName = '';
  // Band karna sirf user ke kehne par hota hai — yahi ek jagah hai jahan
  // chalti awaaz rukti hai. Nayi ball par kabhi nahi rukti.
  if (speechComm.playing) clearTimeout(speechComm.playing.watchdog);
  speechComm.queue = []; speechComm.playing = null; discardFillerPrefetch();
  speechComm.instantQueue = 0;
  clearTimeout(speechComm.pumpTimer);
  stopCrowdNoise();
  clearInterval(speechComm.timer); speechComm.timer = null;
  if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* ruk chuki */ } speechComm.audioEl = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  updateSpeechWho(-1);
  const btn = document.getElementById('speechbtn');
  if (btn) { btn.textContent = '🔊 Commentary Suno'; btn.classList.remove('on'); }
  if (!silent) toast('Bolti commentary band ho gayi');
}
async function toggleSpeechCommentary(matchId) {
  if (speechComm.on && speechComm.matchId === matchId) return stopSpeechCommentary(false);
  // Commentary ke jumle commentary.xml se aate hain — load hone tak ruko
  // (zyada se zyada 3 second), taaki pehli line khaali na jaye
  await Promise.race([commReady, new Promise(r => setTimeout(r, 3000))]);
  stopSpeechCommentary(true);
  speechComm.on = true; speechComm.matchId = matchId;
  speechComm.announced = {}; speechComm.lastScoreIdx = -99;
  lastShayariIdx = -99;
  const m = speechComm.match;
  speechComm.lastCount = m && m.id === matchId ? (m.state.commentary || []).length : 0;
  const btn = document.getElementById('speechbtn');
  if (btn) { btn.textContent = '🔇 Commentary Band Karo'; btn.classList.add('on'); }
  // Shuruaat ki professional line — match ki haalat ke saath
  if (m && m.id === matchId) speakSegments(welcomeSpeechSegments(m), 'ball', { keepPlaying: true });
  else speakSegments([
    { who: 0, text: commPick('welcome-aam') },
    { who: 1, text: commPick('welcome-aam-nafees') },
  ], 'ball', { keepPlaying: true });
  startCrowdNoise();
  prewarmHeadlines();
  clearInterval(speechComm.timer);
  speechComm.timer = setInterval(speechFillerTick, 2000);
  toast('Affan aur Nafees ki commentary chalu hai — har ball par bolegi');
}
function welcomeSpeechSegments(m) {
  const st = m.state, inn = st.innings[st.current];
  const batTeam = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  if (m.status === 'complete') return resultSpeechSegments(m);
  const score = `${batTeam} ka score ${inn.runs} run, ${inn.wickets} wicket par, ${overs(inn.legalBalls)} over mein hai.`;
  const crease = inn.needBatsman
    ? `Naya batsman crease par aane wala hai, gendbaazi kar rahe hain ${plainName(inn.bowlerId)}.`
    : `Crease par hain ${plainName(inn.strikerId)} aur ${plainName(inn.nonStrikerId)}, gendbaazi kar rahe hain ${plainName(inn.bowlerId)}.`;
  setCommCtx({ batTeam, innRuns: inn.runs, target: st.target, teamA: m.config.teamA,
    teamB: m.config.teamB, score, crease });
  if (m.status === 'innings_break') return [
    { who: 0, text: commPick('innings-break-welcome') },
    { who: 1, text: commPick('innings-break-nafees') },
  ];
  const segs = [
    { who: 0, text: commPick('welcome-shuruaat') },
    { who: 0, text: commPick('welcome-affan') },
    { who: 1, text: commPick('welcome-nafees') },
  ];
  // Dono team ke captain ka naam swagat mein — toss wali pehchan saaf rahe
  if (m.config.teamACaptain && m.config.teamBCaptain)
    segs.push({ who: 1, text: `Dono team ke captain hain, ${m.config.teamA} ke ${plainName(m.config.teamACaptain)} aur ${m.config.teamB} ke ${plainName(m.config.teamBCaptain)}.` });
  return segs;
}
function welcomeSpeechLine(m) {
  return welcomeSpeechSegments(m).map(x => `${COMMENTATORS[x.who].name}: ${x.text}`).join(' ');
}
function resultSpeechSegments(m) {
  const motm = m.state.motm ? ` Man of the Match rahe ${plainName(m.state.motm.playerId)}, ${m.state.motm.reason}.` : '';
  setCommCtx({ result: m.result || '', motm,
    shayari: shayariLine('jeet', Number.MAX_SAFE_INTEGER, true) });
  return [
    { who: 0, text: commPick('result') },
    { who: 1, text: commPick('result-nafees') },
  ];
}
function resultSpeechLine(m) {
  return resultSpeechSegments(m).map(x => `${COMMENTATORS[x.who].name}: ${x.text}`).join(' ');
}
// Har render par nayi ball pakdo aur bolo; undo ho to sudhaar ki khabar do
function syncSpeechCommentary(m) {
  speechComm.match = m;
  if (!speechComm.on || speechComm.matchId !== m.id) return;
  const list = m.state.commentary || [];
  if (list.length < speechComm.lastCount) {
    speechComm.lastCount = list.length;
    setCommCtx({ innRuns: m.state.innings[m.state.current].runs });
    speakSegments([
      { who: 0, text: commPick('undo-sudhaar') },
      { who: 1, text: commPick('undo-nafees') },
    ], 'ball');
  } else if (list.length > speechComm.lastCount) {
    const fresh = list.slice(speechComm.lastCount);
    speechComm.lastCount = list.length;
    // Har nayi ball ki charcha usi ball ke record se bolo — koi ball chhodo mat,
    // warna chauke ki jagah agli ball ki baat sunai degi
    fresh.forEach((c, i) => {
      const ballIdx = speechComm.lastCount - fresh.length + i;
      let segs = ballSpeechSegments(m, c, ballIdx);
      // Score dalte hi turant khabar line mein lag chuki thi to use dohrao
      // mat — prediction aur charcha usi ke peeche flow mein jod do.
      // Tez-tez kai ball tap hui hon to har ball ki khabar ek baar hi
      // boli jayegi, dohra khabar nahi aayegi.
      if ((speechComm.instantQueue || 0) > 0
          && Date.now() - (speechComm.instantAt || 0) < 60000) {
        speechComm.instantQueue--;
        segs = segs.filter(x => !x.headline);
        // Isse nayi ball ki khabar pehle hi line mein lag chuki ho to ye
        // purani charcha chhod do — taaza khabar ke baad purani baat nahi
        if (ballIdx >= (speechComm.latestHeadlineIdx ?? -1))
          speakSegments(segs, 'ball', { keepPlaying: true, ballIdx });
      } else speakSegments(segs, 'ball', { ballIdx });
    });
  }
  if (m.status === 'innings_break' && !speechComm.announced.break) {
    speechComm.announced.break = true;
    const inn = m.state.innings[0];
    setCommCtx({ innRuns: inn.runs, wicketsDown: inn.wickets, target: m.state.target });
    speakSegments([
      { who: 0, text: commPick('innings-break') },
      { who: 1, text: commPick('innings-break-jawab') },
    ], 'ball');
  }
  if (m.status === 'complete' && !speechComm.announced.complete) {
    speechComm.announced.complete = true;
    speakSegments(resultSpeechSegments(m), 'ball');
  }
  if (m.status === 'band' || m.status === 'cancelled') stopSpeechCommentary(true);
}
// Beech ke khaali samay mein regular charcha — pehle taaza haalat jo abhi-abhi
// hua, phir pitch, batter, bowler aur match ki surat-e-haal par charcha
function speechFillerTick() {
  if (!speechComm.on || !speechComm.match) return;
  if ('speechSynthesis' in window && speechSynthesis.paused) speechSynthesis.resume();
  const m = speechComm.match;
  if (m.status !== 'live' || speechComm.pending > 0) return;
  if (Date.now() - speechComm.lastAt < 9000) { prepareFillerPrefetch(); return; }
  const pf = speechComm.prefetch;
  if (pf && pf.fp === fillerFingerprint(m)) {
    speechComm.prefetch = null;
    speechComm.fillerIdx++;
    speechComm.lastAt = Date.now();
    speechComm.lastLine = pf.items.map(x => `${x.who}:${x.text}`).join('|');
    for (const item of pf.items) {
      item.generation = speechComm.generation;
      speechComm.queue.push(item);
      speechComm.pending++;
    }
    pumpSpeechQueue();
    return;
  }
  discardFillerPrefetch();
  speakSegments(situationSpeechSegments(m, speechComm.fillerIdx++), 'filler');
}
function pitchReading(m, inn) {
  const rr = inn.legalBalls ? inn.runs / (inn.legalBalls / 6) : 0;
  const bounds = Object.values(inn.batting).reduce((s, b) => s + b.fours + b.sixes, 0);
  setCommCtx({ rr: rr.toFixed(1), bounds });
  if (inn.legalBalls >= 12 && rr >= 9)
    return commPick('pitch-bat');
  if (inn.legalBalls >= 12 && (rr <= 6 || inn.wickets >= 3))
    return commPick('pitch-bowl');
  return commPick('pitch-barabar');
}
// Pichhli ball par abhi-abhi kya hua — khaali samay ki charcha yahin se shuru
// hogi, taaki sunne wale ko pehle taaza baat mile, purani charcha baad mein.
function lastBallSummary(m, withScore = true) {
  const list = m.state.commentary || [];
  const c = list[list.length - 1];
  if (!c) return commPick('lastball-shuruaat');
  setCommCtx({ striker: plainName(c.strikerId), bowlerName: plainName(c.bowlerId),
    outName: plainName(c.outId || c.strikerId), runs: c.runs, teamRuns: c.teamRuns,
    teamScore: c.teamScore, wicketsDown: c.wicketsDown, legalOvers: overs(c.legalBalls),
    byeNaam: c.type === 'bye' ? 'Bye' : 'Leg Bye' });
  setCommCtx({ scorePart: withScore ? ' ' + commPick('lastball-score') : '' });
  if (c.type === 'wicket') return commPick('lastball-wicket');
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 6) return commPick('lastball-chhakka');
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 4) return commPick('lastball-chauka');
  if (c.type === 'wide') return commPick('lastball-wide');
  if (c.type === 'noball') return commPick('lastball-noball');
  if (c.type === 'bye' || c.type === 'legbye') return commPick('lastball-bye');
  if (c.type === 'run' && c.runs === 0) return commPick('lastball-dot');
  return commPick('lastball-run');
}
function situationSpeechLine(m, idx) {
  const st = m.state, inn = st.innings[st.current];
  const batTeam = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const s = inn.batting[inn.strikerId] || { runs: 0, balls: 0, fours: 0, sixes: 0 };
  const ns = inn.batting[inn.nonStrikerId] || { runs: 0, balls: 0 };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, runs: 0, wickets: 0 };
  const rr = inn.legalBalls ? (inn.runs / (inn.legalBalls / 6)) : 0;
  const ballsLeft = m.config.overs * 6 - inn.legalBalls;
  setCommCtx({ batTeam, striker: plainName(inn.strikerId), nonStriker: plainName(inn.nonStrikerId),
    bowlerName: plainName(inn.bowlerId), sRuns: s.runs, sBalls: s.balls, sFours: s.fours,
    sSixes: s.sixes, nsRuns: ns.runs, bwRuns: bw.runs, bwWickets: bw.wickets,
    bwOvers: overs(bw.balls), rr: rr.toFixed(1), ballsLeft, innRuns: inn.runs,
    innWickets: inn.wickets, innOvers: overs(inn.legalBalls),
    sauDoor: 100 - s.runs, pachaasDoor: 50 - s.runs,
    needInn: st.target ? st.target - inn.runs : 0,
    chahiyeRate: ballsLeft && st.target ? ((st.target - inn.runs) / (ballsLeft / 6)).toFixed(1) : '0',
    andaazScore: Math.round(rr * m.config.overs),
    wicketsLeftInn: m.config.playersPerTeam - 1 - inn.wickets,
    partnershipRunsInn: inn.partnership.runs, partnershipBalls: inn.partnership.balls,
    partnershipHaal: inn.partnership.runs >= 50
      ? 'Ye jodi match ko apni mutthi mein kar rahi hai.'
      : 'Ek badi partnership yahan match ka rukh badal sakti hai.',
    bowlerHaal: bw.wickets >= 2
      ? 'Aaj ye bowler poori lay mein hai, batsman ko sambhal kar khelna hoga.'
      : 'Bowler ek aur wicket ki talaash mein hai, yahi pal match palat sakta hai.' });
  const khaas = () => {
    const hist = (m.state.commentary || []).map(commKind).filter(x => x.bowlerId === inn.bowlerId);
    if (hist.length >= 3 && hist.slice(-3).every(isBowlerWicket))
      return commPick('filler-hattrick-ho');
    if (hist.length >= 2 && isBowlerWicket(hist[hist.length - 1]) && isBowlerWicket(hist[hist.length - 2]))
      return commPick('suspense-hattrick-ball');
    if (!inn.needBatsman && s.runs >= 90 && s.runs < 100)
      return commPick('filler-100paas');
    if (!inn.needBatsman && s.runs >= 40 && s.runs < 50)
      return commPick('filler-50paas');
    if (bw.wickets === 4) return commPick('tail-chaar-wicket', { B: plainName(inn.bowlerId) });
    if (inn.partnership.runs >= 50)
      return commPick('filler-partnership50');
    if (st.current === 1 && st.target && ballsLeft <= 6 && ballsLeft > 0)
      return commPick('suspense-aakhri-over');
    return pitchReading(m, inn);
  };
  const topics = [
    khaas,
    () => inn.needBatsman ? commPick('filler-naya-batsman')
      : commPick('filler-batsman'),
    () => inn.needBowler
      ? commPick('filler-naya-bowler')
      : commPick('filler-bowler'),
    () => st.current === 1 && st.target
      ? commPick('filler-chase')
      : inn.legalBalls >= 12
        ? commPick('filler-andaza')
        : commPick('filler-shuruaat'),
    () => inn.partnership.balls > 1 ? commPick('filler-partnership')
      : commPick('focus-jodi'),
    () => commPick('filler-score'),
    // Khaali samay ki baatein — pitch, khiladi ki kahani, purana match,
    // halki-phulki baat, field aur darshak. Shayari yahi aati hai.
    () => commPick(['khaali-pitch', 'khaali-kahani', 'khaali-purana-match',
      'khaali-halki-baat', 'khaali-field', 'khaali-darshak'][idx % 6]),
    () => commPick(['khoobi-charcha', 'khoobi-saaf-bhasha', 'khoobi-takneek',
      'khoobi-kahani', 'khoobi-josh-hook'][idx % 5]),
  ];
  // Sirf topic wali charcha — taaza haalat (summary) situationSpeechSegments
  // pehle alag se rakhta hai, taaki ek hi baat do baar na bole
  return topics[idx % topics.length]();
}

// Khaali samay ki professional discussion: pehla commentator taaza haalat
// rakh kar dusre se sawaal karta hai, dusra pitch/khiladi/match par jawab deta
// hai. Baari har baar badalti hai, number hamesha taaza score se aate hain.
function situationSpeechSegments(m, idx) {
  // Khaali samay ki charcha ka pattern bhi ghumta rahega: kabhi sawaal-jawaab,
  // kabhi seedhi charcha aur dusre ki chhoti raay, kabhi shayari se shuruaat.
  // Score har baar nahi — kabhi-kabhi, taaki sunne wale ko pata bhi chale
  // aur baat dohraayi bhi na lage.
  const first = idx % 2, second = 1 - first;
  const withScore = idx % 3 === 0;
  const summary = lastBallSummary(m, withScore);
  const topic = situationSpeechLine(m, idx);
  setCommCtx({ summary, topic, topicLower: topic.charAt(0).toLowerCase() + topic.slice(1),
    other: COMMENTATORS[second].short, main: COMMENTATORS[first].short });
  // Ball se pehle suspense — khaas haalat ho to agli ball ko sawal banao:
  // hat-trick ki ball, milestone ke paas, aakhri over, jeet ke paas
  const inn = m.state.innings[m.state.current];
  const hist = (m.state.commentary || []).map(commKind).filter(x => x.bowlerId === inn.bowlerId);
  const strikerRuns = (inn.batting[inn.strikerId] || {}).runs || 0;
  const ballsLeft = m.config.overs * 6 - inn.legalBalls;
  const need = m.state.current === 1 && m.state.target ? m.state.target - inn.runs : null;
  let suspense = '';
  if (hist.length >= 2 && isBowlerWicket(hist[hist.length - 1]) && isBowlerWicket(hist[hist.length - 2]))
    suspense = commPick('suspense-hattrick-ball', { bowlerName: plainName(inn.bowlerId) });
  else if (!inn.needBatsman && ((strikerRuns >= 40 && strikerRuns < 50) || (strikerRuns >= 90 && strikerRuns < 100)))
    suspense = commPick('suspense-milestone');
  else if (need !== null && need > 0 && ballsLeft <= 6 && ballsLeft > 0)
    suspense = commPick('suspense-aakhri-over');
  else if (need !== null && need > 0 && need <= 12)
    suspense = commPick('suspense-jeet');
  else if (idx % 4 === 3)
    suspense = commPick('suspense-ball-pehle');
  if (suspense && idx % 2 === 0) return [
    { who: first, text: `${summary} ${suspense}`, energy: 'medium' },
    { who: second, text: topic },
  ];
  const pattern = pickFresh('filler-pattern', ['qa', 'qa', 'direct', 'shayari', 'direct']);
  if (pattern === 'shayari') {
    const sh = shayariLine('aam', idx + 1000, false).trim();
    if (sh) return [
      { who: 1, text: sh, energy: 'medium' },
      { who: 0, text: commPick('filler-shayari-jawab') },
      { who: 1, text: topic },
    ];
  }
  if (pattern === 'direct') {
    return [
      { who: first, text: `${summary} ${topic}` },
      { who: second, text: commPick('filler-direct-raay') },
    ];
  }
  const ask = commPick('discussion-ask', { other: COMMENTATORS[second].short });
  const answer = commPick('discussion-answer', { other: COMMENTATORS[first].short });
  const segs = [{ who: first, text: ask }, { who: second, text: answer }];
  if (second === 1 && Math.random() < 0.35)
    segs[1].text += ' ' + commPick('nafees-muhavara');
  return segs;
}

// Khaas haalatein pehchano: hat-trick, lagatar boundary/dot, milestone ke paas
function commKind(c) {
  if (c.type) return c;
  const t = c.text || '';
  return { ...c, type: /WICKET/.test(t) ? 'wicket' : /Wide/.test(t) ? 'wide' : /No Ball/.test(t) ? 'noball' : 'run',
    runs: /CHHAKKA/.test(t) ? 6 : /CHAUKA/.test(t) ? 4 : /dot ball/.test(t) ? 0 : 1, kind: '' };
}
const isBoundary = c => (c.type === 'run' || c.type === 'noball') && (c.runs === 4 || c.runs === 6);
const isBowlerWicket = c => c.type === 'wicket' && c.kind !== 'runout';
const isDot = c => c.type === 'run' && c.runs === 0;
function streakBefore(history, test) {
  let n = 0;
  for (let i = history.length - 1; i >= 0; i--) { if (test(commKind(history[i]))) n++; else break; }
  return n;
}
// Ek ball ki professional line — pehle taaza ball ki baat naam ke saath, phir
// khaas haalat, sahi pal par shayari, aur aakhir mein radio wali poori tasveer
function ballSpeechLine(m, c, idx) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const bat = { runs: c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0,
    balls: c.strikerBalls ?? (inn.batting[c.strikerId] || {}).balls ?? 0 };
  const bw = { runs: c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0,
    wickets: c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0 };
  setCommCtx({ S, B, runs: c.runs, teamRuns: c.teamRuns, teamScore: c.teamScore,
    wicketsDown: c.wicketsDown, overRuns: c.overRuns, partnershipRuns: c.partnershipRuns || 0,
    batRuns: bat.runs, batBalls: bat.balls, bowlerRuns: bw.runs, bowlerWickets: bw.wickets,
    sauDoor: 100 - bat.runs, pachaasDoor: 50 - bat.runs,
    byeNaam: c.type === 'bye' ? 'Bye' : 'Leg Bye',
    boundaryNaam: c.runs === 6 ? 'CHHAKKA' : 'CHAUKA',
    boundaryNaamChhota: c.runs === 6 ? 'chhakka' : 'chauka',
    strikeHaal: (c.runs % 2 === 1) !== !!c.overEnd ? 'badal gayi hai' : 'wahi rahegi',
    fhLine: '' });
  let line = '';
  if (c.type === 'run' && c.runs === 4) line = commPick('chauka');
  else if (c.type === 'run' && c.runs === 6) line = commPick('chhakka');
  else if (c.type === 'wicket') {
    const O = plainName(c.outId || c.strikerId), F = c.fielderId ? plainName(c.fielderId) : '';
    // Out hue khiladi ke apne run bolo — run-out mein non-striker out ho to
    // striker ke number uske naam par mat lagao
    const outRuns = c.outRuns ?? (inn.batting[c.outId || c.strikerId] || {}).runs ?? bat.runs;
    const how = c.kind === 'bowled' ? `${B} ne unhe bowled kar diya`
      : c.kind === 'caught' ? (F ? `${F} ne catch pakda, bowler ${B}` : `${B} ki ball par catch out hue`)
      : c.kind === 'stumped' ? (F ? `keeper ${F} ne stump kiya, bowler ${B}` : `${B} ki ball par stump out hue`)
      : c.kind === 'lbw' ? `${B} ki ball par LBW out hue`
      : c.kind === 'hitwicket' ? `hit wicket out hue`
      : c.kind === 'runout' ? (F ? `${F} ki shandaar fielding se run out hue` : 'run out ka shikaar bane')
      : `${B} ne ye badi safalta dilayi`;
    setCommCtx({ O, how, outRuns });
    line = commPick('wicket');
    if (c.runs > 0) line += ` Out hone se pehle is ball par ${c.runs} run bane the.`;
  }
  else if (c.type === 'run' && c.runs === 0) line = commPick('dot');
  else if (c.type === 'wide') line = c.teamRuns === 0 ? commPick('wide0') : c.runs > 0 ? commPick('wide-run') : commPick('wide1');
  else if (c.type === 'noball') {
    // Free Hit sirf tab bolo jab match ke niyam mein Free Hit hai
    const fh = m.config.rules && m.config.rules.freeHit;
    const fhLine = fh ? ' Agli ball Free Hit hogi!' : '';
    setCommCtx({ fhLine });
    line = c.runs >= 4 ? commPick('noball-boundary') : c.runs > 0 ? commPick('noball-run') : commPick('noball0');
  }
  else if (c.type === 'bye' || c.type === 'legbye') line = commPick('bye');
  else if (c.type === 'run') line = commPick('run');
  else line = (c.text || '').replace(/BLCS-[A-Z0-9]+/g, id => plainName(id));
  // Khaas haalat / milestone / over khatam — sabse badi baat pehle bolo
  const history = (m.state.commentary || []).slice(0, Math.max(0, idx));
  const bowlerBalls = history.map(commKind).filter(x => x.bowlerId === c.bowlerId);
  const hatTrickChanceWas = bowlerBalls.length >= 2 &&
    isBowlerWicket(bowlerBalls[bowlerBalls.length - 1]) && isBowlerWicket(bowlerBalls[bowlerBalls.length - 2]);
  const boundaryStreak = isBoundary(c) ? streakBefore(history, x => isBoundary(x)) + 1 : 0;
  const chaukaStreak = c.runs === 4 && isBoundary(c)
    ? streakBefore(history, x => isBoundary(x) && x.runs === 4) + 1 : 0;
  const chhakkaStreak = c.runs === 6 && isBoundary(c)
    ? streakBefore(history, x => isBoundary(x) && x.runs === 6) + 1 : 0;
  setCommCtx({ boundaryStreak, dotStreak: isDot(c) ? streakBefore(history, x => isDot(x)) + 1 : 0 });
  const dotStreak = isDot(c) ? streakBefore(history, x => isDot(x)) + 1 : 0;
  const batRunsBefore = bat.runs - (c.type === 'run' || c.type === 'noball' ? c.runs : 0);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const shatakPoora = (c.type === 'run' || c.type === 'noball') && bat.runs >= 100 && batRunsBefore < 100;
  const ardhaPoora = (c.type === 'run' || c.type === 'noball') && bat.runs >= 50 && batRunsBefore < 50;
  let tail = '';
  if (hatTrickChanceWas && isBowlerWicket(c))
    tail = commPick('tail-hattrick');
  else if (isBowlerWicket(c) && bowlerBalls.length >= 1 && isBowlerWicket(bowlerBalls[bowlerBalls.length - 1]))
    tail = commPick('tail-hattrick-mauka');
  else if (hatTrickChanceWas)
    tail = commPick('tail-hattrick-chooka');
  else if (shatakPoora)
    tail = commPick('tail-shatak');
  else if (ardhaPoora)
    tail = commPick('tail-ardha');
  else if (chaukaStreak >= 3)
    tail = commPick('hattrick-chauka');
  else if (chhakkaStreak >= 3)
    tail = commPick('hattrick-chhakka');
  else if (boundaryStreak >= 3)
    tail = commPick('tail-boundary3');
  else if (chaukaStreak === 2)
    tail = commPick('chauka-lagatar2');
  else if (chhakkaStreak === 2)
    tail = commPick('chhakka-lagatar2');
  else if (boundaryStreak === 2)
    tail = commPick('tail-boundary2');
  else if (dotStreak >= 4)
    tail = commPick('tail-dot4');
  else if (dotStreak === 3)
    tail = commPick('tail-dot3');
  else if (bat.runs >= 90 && bat.runs < 100 && c.type !== 'wicket')
    tail = commPick('tail-100paas');
  else if (bat.runs >= 40 && bat.runs < 50 && c.type !== 'wicket')
    tail = commPick('tail-50paas');
  else if (bw.wickets >= 5 && c.type === 'wicket')
    tail = commPick('tail-paanch-wicket');
  else if (bw.wickets === 4)
    tail = commPick('tail-chaar-wicket');
  else if (bw.wickets === 2 && c.type === 'wicket')
    tail = commPick('tail-do-wicket');
  else if ((c.partnershipRuns || 0) >= 100)
    tail = commPick('tail-partnership100');
  else if ((c.partnershipRuns || 0) >= 50 && idx % 2 === 1)
    tail = commPick('tail-partnership50');
  // Milestone ke paas wali baat dabne mat do — boundary/dot ki charcha ke saath
  // 50/100 ke paas hona bhi bolo, dono baatein asal score se hain
  if (c.type !== 'wicket' && !/ardhashatak|shatak/i.test(tail)) {
    if (bat.runs >= 90 && bat.runs < 100)
      tail += ' ' + commPick('tail-100paas');
    else if (bat.runs >= 40 && bat.runs < 50)
      tail += ' ' + commPick('tail-50paas');
  }
  if (tail) line += ' ' + tail;
  // Shayari sahi pal par — bade pal par pakki, aam boundary/wicket par
  // kabhi-kabhi, aur beech mein gap ke saath taaki khaas lage
  if (hatTrickChanceWas && isBowlerWicket(c)) line += shayariLine('hattrick', idx, true);
  else if (shatakPoora || ardhaPoora) line += shayariLine('milestone', idx, true);
  else if (need !== null && need > 0 && need <= 6 && ballsLeft > 0 && ballsLeft <= 12)
    line += shayariLine('jeetPaas', idx, false);
  else if (boundaryStreak >= 2 && c.runs === 6) line += shayariLine('chhakka', idx, false);
  else if (boundaryStreak >= 2 && c.runs === 4) line += shayariLine('chauka', idx, false);
  else if (c.type === 'run' && c.runs === 6 && Math.random() < 0.35) line += shayariLine('chhakka', idx, false);
  else if (c.type === 'run' && c.runs === 4 && Math.random() < 0.3) line += shayariLine('chauka', idx, false);
  else if (c.type === 'wicket' && Math.random() < 0.35) line += shayariLine('wicket', idx, false);
  if (c.overEnd && c.overRuns !== null && c.overRuns !== undefined)
    line += ' ' + commPick('over-end');
  // Score ki poori tasveer ab har ball par nahi boli jati — director
  // (ballSpeechSegments) tay karta hai kab score bolna hai, kab sirf ball
  // ki charcha, kab khiladi/pitch/shayari. Sunne wale ko score ka pata
  // sahi pal par milta rahega, har baar dohra kar bore nahi karega.
  return line;
}
// ---------- Commentary director ----------
// Har ball par ek hi pattern nahi chalega. Director tay karta hai is ball
// par kya bolna hai: kabhi sirf ball ki charcha, kabhi khiladi ki baat,
// kabhi bowler, kabhi partnership, kabhi pichhli ball se jod, kabhi pitch,
// kabhi shayari — aur score ki tasveer sahi pal par (over khatam, wicket,
// milestone, chase ka romanch, ya kuch ball se score na bola gaya ho).
// Number hamesha is ball ke asal record se aate hain.
function scorePictureLine(m, c, style) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const batRuns = c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0;
  const bwRuns = c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0;
  const bwWkts = c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0;
  const bowlerOvers = overs(c.bowlerBalls ?? (inn.bowling[c.bowlerId] || {}).balls ?? 0);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const inningsOver = c.legalBalls >= m.config.overs * 6
    || c.wicketsDown >= m.config.playersPerTeam - 1 || (need !== null && need <= 0);
  const partnerId = c.partnerId || null;
  const P = partnerId ? plainName(partnerId) : '';
  const partnerRuns = c.partnerRuns ?? (partnerId ? (inn.batting[partnerId] || {}).runs : null);
  setCommCtx({ S, B, P, partnerRuns, batRuns, bowlerRuns: bwRuns, bowlerWickets: bwWkts,
    bowlerOvers, teamScore: c.teamScore, wicketsDown: c.wicketsDown,
    legalOvers: overs(c.legalBalls), need, ballsLeft });
  let line = '';
  if (style === 'short') {
    line = commPick('score-short');
  } else {
    line = commPick('score-full');
    if (c.type === 'wicket') {
      const outIsStriker = (c.outId || c.strikerId) === c.strikerId;
      const survivorName = outIsStriker ? P : S;
      const survivorRuns = outIsStriker ? partnerRuns : batRuns;
      if (!inningsOver && survivorName)
        line += ' ' + commPick('score-survivor', { survivorName, survivorRuns });
    } else if (P && partnerRuns !== null && partnerRuns !== undefined && style === 'full') {
      line += commPick('score-crease');
    }
    if (style === 'full' && Math.random() < 0.6)
      line += ' ' + commPick(c.overEnd && !inningsOver ? 'score-bowler-over' : 'score-bowler');
  }
  if (need !== null && need > 0 && ballsLeft > 0)
    line += ballsLeft <= 6 ? ' ' + commPick('aakhri-over') : ' ' + commPick('score-need');
  else if (c.innings === 0 && ballsLeft <= 6 && ballsLeft > 0 && !inningsOver && style !== 'short')
    line += ' ' + commPick('innings-aakhri-ball');
  return line;
}
// Ball ke alawa kisi ek topic par chhoti charcha — focus ghumta rehta hai
function focusLine(m, c, idx, focus) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const batRuns = c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0;
  const batBalls = c.strikerBalls ?? (inn.batting[c.strikerId] || {}).balls ?? 0;
  const bwRuns = c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0;
  const bwWkts = c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0;
  const bowlerOvers = overs(c.bowlerBalls ?? (inn.bowling[c.bowlerId] || {}).balls ?? 0);
  const history = (m.state.commentary || []).slice(0, Math.max(0, idx)).map(commKind);
  const prev = history[history.length - 1];
  const rr = c.legalBalls ? (c.teamScore / (c.legalBalls / 6)).toFixed(1) : '0.0';
  setCommCtx({ S, B, batRuns, batBalls, bwRuns, bwWkts, bowlerOvers, rr,
    partnershipRuns: c.partnershipRuns || 0,
    bowlerHaal: bwWkts >= 2 ? 'Aaj ye bowler poori lay mein hai.'
      : 'Ek wicket aur mil jaye to unka hausla aasmaan chhooyega.' });
  if (focus === 'batsman') return commPick('focus-batsman');
  if (focus === 'bowler') return commPick('focus-bowler');
  if (focus === 'partnership') {
    if ((c.partnershipRuns || 0) >= 20) return commPick('focus-partnership');
    return commPick('focus-jodi');
  }
  if (focus === 'prevball' && prev) {
    if (isDot(prev) && (c.type === 'run' && c.runs > 0)) return commPick('focus-prev-dot');
    if (isBoundary(prev) && isDot(c)) return commPick('focus-prev-boundary');
    if (prev.type === 'wicket') return commPick('focus-prev-wicket');
    if (prev.type === 'wide' || prev.type === 'noball') return commPick('focus-prev-extra');
    return commPick('focus-prev-aam');
  }
  if (focus === 'pitch') {
    const bounds = history.concat([commKind(c)]).filter(x => isBoundary(x)).length;
    setCommCtx({ bounds });
    if (c.legalBalls >= 12 && Number(rr) >= 9) return commPick('focus-pitch-bat');
    if (c.legalBalls >= 12 && (Number(rr) <= 6 || c.wicketsDown >= 3)) return commPick('focus-pitch-bowl');
    return commPick('focus-pitch-barabar');
  }
  if (focus === 'situation') {
    const ballsLeft = m.config.overs * 6 - c.legalBalls;
    const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
    setCommCtx({ need, ballsLeft });
    if (need !== null && need > 0) return commPick('focus-chase');
    return commPick('focus-situation');
  }
  if (focus === 'shayari') return shayariLine('aam', idx, false).trim()
    || commPick('focus-mahaul');
  return '';
}

// Dusre commentator ki expert raay — hamesha usi ball aur taaza score par.
// Mukhya commentator pehle ball ki khabar aur radio tasveer deta hai, phir
// dusra usi haalat par analysis karke discussion ko aage badhata hai.
function expertBallLine(m, c, idx, mainWho) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const batRuns = c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0;
  const bowlerRuns = c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0;
  const bowlerWickets = c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0;
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const rr = c.legalBalls ? (c.teamScore / (c.legalBalls / 6)).toFixed(1) : '0.0';
  const main = COMMENTATORS[mainWho].short;
  setCommCtx({ S, B, main, batRuns, bowlerRuns, bowlerWickets, rr, need, ballsLeft,
    partnershipRuns: c.partnershipRuns || 0 });
  let line = '';
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 6) line = commPick('expert-chhakka');
  else if ((c.type === 'run' || c.type === 'noball') && c.runs === 4) line = commPick('expert-chauka');
  else if (c.type === 'wicket') {
    const O = plainName(c.outId || c.strikerId);
    line = commPick('expert-wicket');
  }
  else if (c.type === 'run' && c.runs === 0) line = commPick('expert-dot');
  else if (c.type === 'wide' || c.type === 'noball') line = commPick('expert-extra');
  else if (c.type === 'bye' || c.type === 'legbye') line = commPick('expert-bye');
  else line = commPick('expert-run');
  if (need !== null && need > 0 && ballsLeft > 0 && ballsLeft <= 18)
    line += ' ' + commPick('expert-chase-note');
  // Takneeki samajh wali baat kabhi-kabhi — aasaan shabdon mein
  if (Math.random() < 0.3) line += ' ' + commPick('expert-takneek');
  // Nafees ka andaaz: kabhi-kabhi muhavara, bade commentator wali shaan ke
  // saath — har baar nahi, sahi pal par, taaki khaas lage
  const expertWho = 1 - mainWho;
  if (expertWho === 1 && Math.random() < 0.4)
    line += ' ' + commPick('nafees-muhavara');
  return line;
}
// Score prediction — score dalte hi, usi pehli line ke saath, chhoti si
// prediction turant bole. Number hamesha is ball ke asal record se:
// pehli innings mein run rate + bache over + wicket dekh kar andaaz score,
// dusri innings mein jeet ke liye chahiye run, bachi ball aur chahiye
// raftaar. Line chhoti hai taaki awaaz jaldi bane aur baat jald shuru ho.
function predictionLine(m, c) {
  const totalBalls = m.config.overs * 6;
  const ballsLeft = totalBalls - c.legalBalls;
  const wicketsLeft = Math.max(0, m.config.playersPerTeam - 1 - c.wicketsDown);
  if (ballsLeft <= 0 || wicketsLeft <= 0) return '';
  if (c.innings === 1 && m.state.target) {
    const need = m.state.target - c.teamScore;
    if (need <= 0) return '';
    const rrr = (need / (ballsLeft / 6)).toFixed(1);
    const haal = Number(rrr) <= 6 ? 'batting team aage hai'
      : Number(rrr) <= 9 ? 'match barabari par hai'
      : Number(rrr) <= 12 ? 'dabav batting team par hai'
      : 'jeet mushkil lag rahi hai';
    setCommCtx({ need, ballsLeft, rrr, haal });
    // Jeet ke paas / haar ke paas — wahi baat seedha bolo
    if (need <= 12 && ballsLeft <= 18 && Math.random() < 0.6) return commPick('jeet-paas');
    if (Number(rrr) > 12 && Math.random() < 0.6) return commPick('haar-paas');
    return commPick('prediction-chase');
  }
  if (!c.legalBalls) return '';
  const rr = c.teamScore / (c.legalBalls / 6);
  // Wicket zyada gire hon to aage ki raftaar thodi kam rakho, aakhri overon
  // mein wicket bache hon to raftaar thodi badh sakti hai — andaaz asal
  // haalat ke hisaab se, badha-chadha kar nahi
  const wicketFactor = 0.75 + 0.25 * (wicketsLeft / Math.max(1, m.config.playersPerTeam - 1));
  const lateBoost = ballsLeft <= 18 && wicketsLeft >= 4 ? 1.12 : 1;
  // Shuruaat ki kuch ball par run rate aasmaan par hota hai (pehli ball
  // chauka = 24 ki raftaar) — andaaz tab aam raftaar se mila kar rakho,
  // 3 over ke baad asal raftaar hi poori chalegi. Galat bada number na bole.
  const bharosa = Math.min(1, c.legalBalls / 18);
  const effRr = rr * bharosa + 8 * (1 - bharosa);
  const projected = Math.max(c.teamScore,
    Math.round((c.teamScore + effRr * wicketFactor * lateBoost * (ballsLeft / 6)) / 5) * 5);
  setCommCtx({ projected, teamScore: c.teamScore, wicketsDown: c.wicketsDown, ballsLeft });
  return commPick('prediction-first');
}
// Ball par kya aaya — ekdum chhoti turant khabar. Yehi line HEADLINE_LINES
// mein pehle se taiyaar awaaz ke saath hai, isliye turant bolegi.
function instantHeadline(c) {
  const line = text => HEADLINE_LINES.find(x => x.text === text) || { text, energy: 'normal' };
  if (c.type === 'noball' && c.runs === 6) return line('No Ball aur CHHAKKA!');
  if (c.type === 'noball' && c.runs === 4) return line('No Ball aur CHAUKA!');
  if (c.type === 'noball') return line('No Ball!');
  if (c.type === 'wicket') return line(c.kind === 'runout' ? 'RUN OUT! Wicket gira!' : 'WICKET! Batsman out!');
  if (c.type === 'wide') return line('Wide ball!');
  if (c.type === 'bye') return line('Bye ke run.');
  if (c.type === 'legbye') return line('Leg Bye ke run.');
  if (c.type === 'run' && c.runs === 6) return line('CHHAKKA! Chhah run!');
  if (c.type === 'run' && c.runs === 4) return line('CHAUKA! Chaar run!');
  if (c.type === 'run' && c.runs === 0) return line('Dot ball.');
  if (c.type === 'run' && c.runs === 1) return line('Ek run.');
  if (c.type === 'run' && c.runs === 2) return line('Do run.');
  if (c.type === 'run' && c.runs === 3) return line('Teen run.');
  return null;
}
function ballSpeechSegments(m, c, idx) {
  // Director: har ball ka pattern alag. Bade pal (boundary, wicket,
  // milestone) par josh + score + expert charcha; aam ball par kabhi sirf
  // ball ki baat, kabhi khiladi/bowler/partnership/pitch/shayari, score
  // sirf sahi pal par. Har over mein mukhya awaaz badalti hai.
  const overNo = parseInt(String(c.ball || '0').split('.')[0], 10) || 0;
  const mainWho = overNo % 2, expertWho = 1 - mainWho;
  setCommCtx({ main: COMMENTATORS[mainWho].short });
  const event = ballSpeechLine(m, c, idx);
  const exciting = isBoundary(c) || c.type === 'wicket' ||
    /HAT-TRICK|SHATAK|ardhashatak poora|Sau run poore|Pachaas run poore/i.test(event);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const chaseTense = need !== null && need > 0 && (ballsLeft <= 18 || need <= 15);
  if (idx < speechComm.lastScoreIdx) speechComm.lastScoreIdx = -99; // undo / naya match
  const sinceScore = idx - speechComm.lastScoreIdx;
  // Prediction score dalte hi turant shuru ho — ball ki line ke theek
  // baad, dusre commentator ki chhoti si line mein. Dono line ki awaaz
  // ek saath banti hai, isliye ball ki baat bina deri shuru hogi aur
  // prediction uske theek peeche, bina gap ke aa jayegi. Isi liye aage
  // score ki tasveer dohraane ki zaroorat kam ho gayi hai.
  const prediction = predictionLine(m, c);
  if (prediction) speechComm.lastScoreIdx = idx;
  // Sabse pehle turant khabar — kya aaya hai: chauka, chhakka, out, wide,
  // jo bhi ho. Is line ki awaaz pehle se taiyaar rehti hai, isliye score
  // lagte hi bina intezaar bolegi. Uske theek peeche prediction, phir
  // poori charcha flow mein.
  const headline = instantHeadline(c);
  const eventText = headline
    ? event.replace(/^(CHAUKA|CHHAKKA|WICKET|OUT|Dot ball|Wide ball|Wide|No Ball)[!.]\s*/i, '')
        .replace(/^./, ch => ch.toUpperCase())
    : event;
  const segments = [];
  // Khabar aur ball ki asal baat essential hai — tez-tez ball aa jayein
  // to bhi ye dono kram se poori boli jayengi, kabhi kategi nahi.
  // Prediction, expert raay, focus aur hook optional hain — backlog
  // badhne par purani ball ki ye charcha chhoti ho sakti hai.
  if (headline) segments.push({ who: mainWho, text: headline.text, energy: headline.energy, headline: true, essential: true });
  if (prediction) segments.push({ who: expertWho, text: prediction, energy: 'medium', essential: false });
  segments.push({ who: mainWho, text: eventText, energy: exciting ? 'high' : 'normal', essential: true });
  const sayScore = style => {
    segments.push({ who: 1 - segments[segments.length - 1].who,
      text: scorePictureLine(m, c, style), energy: chaseTense ? 'medium' : 'normal', essential: false });
    speechComm.lastScoreIdx = idx;
  };
  const sayExpert = () => segments.push({ who: expertWho,
    text: expertBallLine(m, c, idx, mainWho), energy: exciting ? 'medium' : 'normal', essential: false });
  if (exciting) {
    // Bada pal: josh + prediction pehli line mein ho gaya, ab expert ki
    // charcha. Wicket par kabhi-kabhi poori tasveer bhi, taaki naya
    // batsman aur bacha hua khiladi sunne wale ko pata chale.
    if (c.type === 'wicket' && Math.random() < 0.5) sayScore('full');
    else sayExpert();
  } else if (c.overEnd) {
    // Over khatam: prediction pehli line mein aa gaya, expert kabhi-kabhi
    if (Math.random() < 0.6) sayExpert();
    else sayScore('short');
  } else if (chaseTense) {
    // Chase ka romanch: jeet ka hisaab prediction mein turant aa gaya,
    // beech mein expert ya focus charcha
    if (Math.random() < 0.55) sayExpert();
    else {
      const f = focusLine(m, c, idx, pickFresh('focus-bag', ['batsman', 'bowler', 'prevball', 'situation']));
      if (f) segments.push({ who: expertWho, text: f, energy: 'medium', essential: false });
    }
  } else {
    // Aam ball: prediction pehli line mein aa gaya, focus kabhi-kabhi
    // ghumta rahega — khiladi, bowler, partnership, pichhli ball, pitch,
    // shayari. Har ball lambi charcha nahi, flow tez rahega.
    const focus = pickFresh('focus-bag', ['batsman', 'bowler', 'partnership',
      'prevball', 'pitch', 'shayari', 'none', 'none', 'none']);
    if (focus !== 'none') {
      const f = focusLine(m, c, idx, focus);
      if (f) segments.push({ who: Math.random() < 0.7 ? expertWho : mainWho, text: f, energy: 'normal', essential: false });
      else if (Math.random() < 0.5) sayExpert();
    } else if (Math.random() < 0.35) {
      sayExpert();
    }
    // Kabhi-kabhi sawaal-jawaab wala andaaz: expert poochhe, mukhya jawab de
    if (segments.length === 1 && Math.random() < 0.3) {
      const q = commPick('ball-ask');
      const a = focusLine(m, c, idx, pickFresh('focus-bag2', ['situation', 'pitch', 'batsman', 'bowler']))
        || scorePictureLine(m, c, 'short');
      segments.push({ who: expertWho, text: q, energy: 'normal', essential: false });
      segments.push({ who: mainWho, text: a, energy: 'normal', essential: false });
      if (/^Score|^Scoreboard|^Team |^Haalat|^Poori tasveer/.test(a)) speechComm.lastScoreIdx = idx;
    }
  }
  // Hook line: over khatam hone par agle over ki hook, wicket ke baad naye
  // khiladi ki hook — sunne wala agle pal se juda rahe
  const inningsOver = c.legalBalls >= m.config.overs * 6
    || c.wicketsDown >= m.config.playersPerTeam - 1
    || (need !== null && need <= 0);
  if (!inningsOver && c.overEnd && Math.random() < 0.7)
    segments.push({ who: expertWho, text: commPick('hook-over-shuruaat'), energy: 'medium', essential: false });
  else if (!inningsOver && c.type === 'wicket' && Math.random() < 0.7)
    segments.push({ who: expertWho, text: commPick('hook-naya-khiladi'), energy: 'medium', essential: false });
  return segments.filter(x => x.text && x.text.trim());
}

