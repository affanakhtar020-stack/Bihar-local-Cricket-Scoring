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
  { name: 'Affan Ansari', short: 'Affan', pitch: 0.92, rate: 1.02 },
  { name: 'Mohammad Nafees', short: 'Nafees', pitch: 0.82, rate: 1.03 },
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
// Cricket ki chhoti shayari — sahi pal par, har ball par nahi. Shayari aam
// baat hai, score ka number ismein nahi hota, isliye asal ball se takraati nahi.
const SHAYARI = {
  chauka: [
    'Shayari suniye — bat ne kaha ball se, tu seema ke paar ja, maidan mein goonj uthi, wah kya shot dikha!',
    'Arz hai — chauka laga to mahaul bana, bowler ke chehre par sawaal bana, batsman ne aaj phir kamaal kiya, har dil mein uska naam bana!',
    'Suniye — ball gayi seema paar, taaliyon ki bauchhaar, aisa shot roz nahi milta, ye pal hai yaadgaar!',
    'Arz kiya hai — cover se nikli ball aise, jaise teer kamaan se, fielder dekhta reh gaya, chauka mila shaan se!',
    'Shayari hai — chaar run mile to score badha, batsman ka hausla aur chadha, bowler soch mein pad gaya, ab kya chaal chale zara!',
  ],
  chhakka: [
    'Shayari suniye — ball udi aasmaan ki ore, darshak khade ho gaye shor mein, chhakka laga to maza aa gaya, cricket hai isi zor mein!',
    'Arz hai — bat ghuma aur ball gayi door, maidan mein mach gaya shor, aisa chhakka jo dekhe, woh bhoole na is daur ko!',
    'Suniye — chhakka matlab elaan hai, batsman aaj toofaan hai, bowler ke paas jawaab nahi, ye uski pehchaan hai!',
    'Arz kiya hai — hawa mein ball, nazar usi par, seema ke paar giri jaakar, chhakke ne badal diya mahaul, taaliyan goonji baar-baar!',
    'Shayari hai — lamba shot, bada inaam, chhakke se goonja khiladi ka naam, aaj ki raat usi ke naam, cricket ka yahi hai kaam!',
  ],
  wicket: [
    'Shayari suniye — wicket gira to sannata chhaya, batsman pavilion ko aaya, bowler ne aaj kamaal dikhaya, match ne naya mod paaya!',
    'Arz hai — ek ball ne badal di kahani, batsman ki khatam hui rawaani, bowler ki khushi ka thikana nahi, ye hai cricket ki meherbaani!',
    'Suniye — stump uda ya catch hua, wicket gira to shor hua, jo kal tak hero tha, aaj wohi majboor hua!',
    'Arz kiya hai — gend ne dhokha diya aise, batsman samajh na paaya, ek pal mein khel palat gaya, bowler muskuraya!',
  ],
  milestone: [
    'Shayari suniye — mehnat rang laayi hai, paari ne shaan badhaayi hai, taaliyon se goonj utha maidan, khiladi ne pehchaan banaayi hai!',
    'Arz hai — run bane to naam bana, har shot se kaam bana, aisi paari roz nahi hoti, aaj ka din inaam bana!',
    'Suniye — sabr se khela, samajh se badha, har ball par hausla chadha, milestone tak pahunch gaya khiladi, maidan taaliyon se gadha!',
  ],
  hattrick: [
    'Shayari suniye — teen ball, teen wicket, itihaas ban gaya, bowler ka naam sunahra ho gaya, aisa pal roz nahi aata, maidan jashn mein kho gaya!',
    'Arz hai — hat-trick ka matlab hai kamaal, bowler ne kar diya dhamaal, teen batsman ek saath gire, ye hai gendbaazi ka jalaal!',
  ],
  jeetPaas: [
    'Shayari suniye — jeet paas hai, dil tez dhadak raha hai, har ball par saans atak raha hai, jo shaant raha wahi jeetega, maidan yehi keh raha hai!',
    'Arz hai — manzil dikh rahi hai saamne, bas kuch kadam baaki hain, hausla rakho, khel sambhalo, jeet ki ghadiyaan baaki hain!',
  ],
  jeet: [
    'Shayari suniye — jeet mili to jashn hua, mehnat ka phal mila, jo ladte rahe aakhir tak, unhi ka sitara khila!',
    'Arz hai — match khatam, kahani tamam, jeetne walon ke naam salaam, haarne walon ne bhi dil jeeta, cricket ka yahi hai paigaam!',
  ],
};

// Aam pal ki shayari aur Nafees ke muhavare — bade commentator wala andaaz:
// shayari, muhavara aur josh bhari charcha. Ye aam baatein hain, score ka
// number inmein nahi hota, isliye asal ball se kabhi takraati nahi.
SHAYARI.aam = [
  'Arz hai — cricket ka khel hai nirala, kabhi dhoop kabhi ujala, jo aakhir tak ladta raha, usi ka hua bolbala!',
  'Suniye — ball aur bat ki ye kahani, kabhi raja kabhi raani, ek pal mein palte baazi, yehi hai cricket ki rawaani!',
  'Shayari hai — hausla rakho, khel bada hai, har khiladi yahan khada hai, jo dabav mein muskuraya, wahi sabse bada hai!',
  'Arz kiya hai — maidan mein jo jama raha, wahi aakhir mein kama raha, waqt sabka aata hai doston, bas sabr se kaam raha!',
];
const NAFEES_MUHAVARE = [
  'Guru, cricket mein ek ball hi raja ko rank aur rank ko raja bana deti hai!',
  'Guru, ye khel dil walon ka hai, jo dil se khela wahi maidan jeeta!',
  'Guru, dabav mein jo muskuraye, wahi asal khiladi kehlaye!',
  'Guru, pitch par sher wahi, jo sahi waqt par dahaade!',
  'Guru, cricket mein sabr ka phal meetha hota hai, aur jaldbazi ka kadwa!',
  'Guru, mauka baar-baar nahi aata, jo aaya use lapakna padta hai!',
  'Guru, ye maidan hai, yahan kismat bhi mehnat walon ka saath deti hai!',
  'Guru, bat bolta hai to bowler ke paseene chhoot-te hain, aur ball bolti hai to batsman ke!',
];
let lastShayariIdx = -99;
function shayariLine(kind, idx, force) {
  // Shayari har ball par nahi — sahi pal par aur beech mein gap ke saath,
  // taaki woh khaas lage, aadat na bane. Bade pal (hat-trick, shatak, jeet)
  // par gap ki shart nahi hai.
  if (idx < lastShayariIdx) lastShayariIdx = -99; // naya match / undo
  if (!force && idx - lastShayariIdx < 10) return '';
  lastShayariIdx = idx;
  return ' ' + pickFresh('shayari-' + kind, SHAYARI[kind] || []);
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
function fetchSegmentAudio(segment) {
  return fetch('/api/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: segment.text, who: segment.who, energy: segment.energy || '' }),
  }).then(async res => {
    if (!res.ok) throw new Error('awaaz nahi bani');
    const blob = await res.blob();
    if (!blob.size) throw new Error('awaaz khaali hai');
    return URL.createObjectURL(blob);
  });
}
// Turant khabar wali chhoti line (CHAUKA! WICKET! Wide!) ki awaaz pehle se
// bana kar rakho — score dalte hi ye line bina intezaar bolegi, prediction
// aur poori charcha uske peeche flow mein aayegi. Dono awaazon ke liye.
const HEADLINE_LINES = [
  { text: 'CHAUKA! Chaar run!', energy: 'high' },
  { text: 'CHHAKKA! Chhah run!', energy: 'high' },
  { text: 'WICKET! Batsman out!', energy: 'high' },
  { text: 'RUN OUT! Wicket gira!', energy: 'high' },
  { text: 'Dot ball.', energy: 'normal' },
  { text: 'Ek run.', energy: 'normal' },
  { text: 'Do run.', energy: 'normal' },
  { text: 'Teen run.', energy: 'normal' },
  { text: 'Wide ball!', energy: 'medium' },
  { text: 'No Ball!', energy: 'medium' },
  { text: 'No Ball aur CHAUKA!', energy: 'high' },
  { text: 'No Ball aur CHHAKKA!', energy: 'high' },
  { text: 'Bye ke run.', energy: 'normal' },
  { text: 'Leg Bye ke run.', energy: 'normal' },
];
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
  if (!('speechSynthesis' in window)) return done();
  const who = segment.who === 1 ? 1 : 0;
  const person = COMMENTATORS[who];
  const voice = pickSpeechVoices()[who];
  const u = new SpeechSynthesisUtterance(segment.text);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'hi-IN';
  const energy = segment.energy === 'high' ? 1 : segment.energy === 'medium' ? 0.5 : 0;
  u.volume = 1;
  u.pitch = Math.min(1.08, person.pitch + energy * 0.13);
  u.rate = Math.min(1.08, person.rate + energy * 0.04);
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
  const finish = () => {
    if (speechComm.playing !== item) return;
    speechComm.playing = null;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    speechComm.lastAt = Date.now();
    if (!speechComm.queue.length) { updateSpeechWho(-1); prepareFillerPrefetch(); }
    // Bolne wala badle to halki si saans ka gap — asal baat-cheet jaisa lage,
    // awaazein ek dusre par chadhein nahi aur shabd saaf sunai dein
    const next = speechComm.queue[0];
    const gap = next && next.who !== item.who ? 40 : 10;
    setTimeout(pumpSpeechQueue, gap);
  };
  item.audioPromise.then(({ url, audio }) => {
    if (!speechComm.on || item.cancelled || item.generation !== speechComm.generation) {
      if (!item.cached) URL.revokeObjectURL(url);
      return finish();
    }
    speechComm.audioEl = audio;
    if (item.energy === 'high') crowdSwell();
    if (item.cached) { try { audio.currentTime = 0; } catch { /* shuru se chalegi */ } }
    audio.onended = () => { if (!item.cached) URL.revokeObjectURL(url); finish(); };
    audio.onerror = () => { if (!item.cached) URL.revokeObjectURL(url); speakFallback(item, finish); };
    audio.play().catch(() => speakFallback(item, finish));
  }).catch(() => {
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
  const segments = situationSpeechSegments(m, speechComm.fillerIdx)
    .filter(x => x && x.text && String(x.text).trim());
  if (!segments.length) return;
  const items = segments.map(segment => {
    const item = { who: segment.who === 1 ? 1 : 0, text: String(segment.text),
      energy: segment.energy || '', kind: 'filler', generation: speechComm.generation };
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
function cancelSpeechKind(kind) {
  if (kind === 'filler') discardFillerPrefetch();
  // Beech wali discussion (filler) kaato — ball ki charcha kabhi nahi kat-ti
  speechComm.queue = speechComm.queue.filter(item => {
    if (item.kind !== kind) return true;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    return false;
  });
  if (speechComm.playing && speechComm.playing.kind === kind) {
    const item = speechComm.playing;
    speechComm.playing = null;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* ruk chuki */ } }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    void item;
  }
}
// Nayi ball aane par itni jaldi bhi nahi ki chalti baat beech mein kat
// jaye — commentator apni baat thodi poori kar le, 1-2 second ka natural
// gap aaye, phir nayi ball ki khabar aur prediction shuru ho. Line mein
// lagi purani (abhi na boli gayi) charcha phenk di jati hai taaki purani
// baat nayi ball ke baad na bole; bolti hui line ko zyada se zyada 1.4
// second aur bolne do, phir use mod par rok kar nayi khabar chalao.
function gracefulTransitionForBall() {
  discardFillerPrefetch();
  for (const item of speechComm.queue) {
    item.cancelled = true;
    if (!item.cached)
      item.audioPromise.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});
  }
  speechComm.queue = [];
  speechComm.pending = speechComm.playing ? 1 : 0;
  clearTimeout(speechComm.transitionTimer);
  if (speechComm.playing) {
    const current = speechComm.playing;
    speechComm.transitionTimer = setTimeout(() => {
      if (speechComm.playing !== current) return; // baat khud poori ho gayi
      current.cancelled = true;
      speechComm.playing = null;
      speechComm.pending = Math.max(0, speechComm.pending - 1);
      speechComm.lastAt = Date.now();
      if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* ruk chuki */ } }
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      pumpSpeechQueue();
    }, 1400);
    return Date.now() + 1300; // khabar kam se kam 1.3 second baad
  }
  // Abhi chuppi hai — haal hi mein baat hui ho to 1.2 second ka gap,
  // lambi chuppi ke baad zyada intezaar nahi
  return Date.now() + (Date.now() - speechComm.lastAt < 4000 ? 1200 : 400);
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
function speakSegments(segments, kind = 'ball', opts = {}) {
  const clean = (segments || []).filter(x => x && x.text && String(x.text).trim());
  if (!speechComm.on || !clean.length) return;
  const joined = clean.map(x => `${x.who}:${x.text}`).join('|');
  if (kind !== 'ball' && joined === speechComm.lastLine) return;
  // Nayi ball aane par chalti baat thodi poori hone do, 1-2 second ke gap
  // ke baad nayi khabar aur prediction shuru ho. Sirf tab ye gap mat lagao
  // jab ye usi ball ki baaki charcha ho jiski khabar pehle hi bol di gayi
  // hai (opts.keepPlaying) — woh khabar ke peeche flow mein aayegi.
  let notBefore = 0;
  if (kind === 'ball' && !opts.keepPlaying) notBefore = gracefulTransitionForBall();
  speechComm.lastAt = Date.now(); speechComm.lastLine = joined;
  clean.forEach((segment, segIdx) => {
    const item = {
      who: segment.who === 1 ? 1 : 0,
      text: String(segment.text),
      energy: segment.energy || '',
      kind,
      cached: !!segment.headline,
      generation: speechComm.generation,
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
  speechComm.queue = []; speechComm.playing = null; discardFillerPrefetch();
  clearTimeout(speechComm.transitionTimer); clearTimeout(speechComm.pumpTimer);
  stopCrowdNoise();
  clearInterval(speechComm.timer); speechComm.timer = null;
  if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* ruk chuki */ } speechComm.audioEl = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  updateSpeechWho(-1);
  const btn = document.getElementById('speechbtn');
  if (btn) { btn.textContent = '🔊 Commentary Suno'; btn.classList.remove('on'); }
  if (!silent) toast('Bolti commentary band ho gayi');
}
function toggleSpeechCommentary(matchId) {
  if (speechComm.on && speechComm.matchId === matchId) return stopSpeechCommentary(false);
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
    { who: 0, text: 'Doston, bolti commentary mein aapka swagat hai. Main hoon Affan Ansari, aur mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, ab is charcha par hum dono milkar discuss karte hain.' },
    { who: 1, text: 'Dhanyavaad Affan. Har ball ki taaza khabar, khiladiyon par charcha aur pitch ka analysis hum dono milkar aap tak pahunchayenge.' },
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
  if (m.status === 'innings_break') return [
    { who: 0, text: `Doston, pehli innings khatam ho gayi hai. ${batTeam} ne ${inn.runs} run banaye, target ${st.target} run ka hai. Mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, ab is charcha par hum dono milkar discuss karte hain.` },
    { who: 1, text: `Dhanyavaad Affan. Pitch aur target dono ko dekhte hue dusri innings mein har over ahem hoga. Shuruaat mein wicket bachana aur run rate par nazar rakhna, yahi jeet ki kunji hogi.` },
  ];
  return [
    { who: 0, text: 'Doston, Bihar Local Cricket Scoring ki bolti commentary mein aapka swagat hai. Main hoon Affan Ansari, aur mere saath hain Mohammad Nafees.' },
    { who: 0, text: pickFresh('welcome-armaan', [
      `Doston, Bihar Local Cricket Scoring ki bolti commentary mein aapka swagat hai. Main hoon Affan Ansari, aur mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, ab is charcha par hum dono milkar discuss karte hain. ${m.config.teamA} aur ${m.config.teamB} ke beech mukabla chal raha hai.${score}`,
      `Namaskar doston, cricket ka romanch jaari hai. Main Affan Ansari, mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, aaiye is match ki har baat par hum dono milkar discuss karte hain. ${m.config.teamA} banaam ${m.config.teamB}.${score}`,
      `Swagat hai aap sabka is shandaar mukable mein. Affan Ansari aapke saath hai, aur expert charcha ke liye Mohammad Nafees bhi jud gaye hain. Nafees, swagat hai aapka, ab khiladiyon aur pitch par hum dono milkar discuss karte hain.${score}`,
    ]) },
    { who: 1, text: pickFresh('welcome-vikram', [
      `Dhanyavaad Affan. ${crease} Pitch ka mizaaj aur dono teamon ki chaal par meri nazar rahegi, har ball ke baad hum haalat ko samjhenge.`,
      `Shukriya Affan, yahan hona khushi ki baat hai. ${crease} Ab dekhna hoga kaun si team dabav ko behtar sambhalti hai.`,
      `Dhanyavaad Affan. ${crease} Khiladiyon ki form aur pitch ki haalat hi is mukable ki disha tay karegi.`,
    ]) },
  ];
}
function welcomeSpeechLine(m) {
  return welcomeSpeechSegments(m).map(x => `${COMMENTATORS[x.who].name}: ${x.text}`).join(' ');
}
function resultSpeechSegments(m) {
  const motm = m.state.motm ? ` Man of the Match rahe ${plainName(m.state.motm.playerId)}, ${m.state.motm.reason}.` : '';
  return [
    { who: 0, text: `Match khatam ho gaya hai. ${m.result || ''}.${motm}` },
    { who: 1, text: `Bilkul Affan, ye mukabla yaadgaar raha. Dono teamon ne dil se khela, aur aakhir mein behtar khelne wali team jeet gayi.` +
      shayariLine('jeet', Number.MAX_SAFE_INTEGER, true) +
      ` Bihar Local Cricket Scoring par match sunne ke liye aap sabka dhanyavaad.` },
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
    speakSegments([
      { who: 0, text: `Pichli ball sudhar di gayi hai. Score ab ${m.state.innings[m.state.current].runs} run hai.` },
      { who: 1, text: `Bilkul Affan, sudhra hua score hi asal hai. Ab aage ki har charcha isi taaza haalat par hogi.` },
    ], 'ball');
  } else if (list.length > speechComm.lastCount) {
    const fresh = list.slice(speechComm.lastCount);
    speechComm.lastCount = list.length;
    // Har nayi ball ki charcha usi ball ke record se bolo — koi ball chhodo mat,
    // warna chauke ki jagah agli ball ki baat sunai degi
    fresh.forEach((c, i) => {
      let segs = ballSpeechSegments(m, c, speechComm.lastCount - fresh.length + i);
      // Score dalte hi turant khabar pehle hi bol di gayi thi to use dohrao
      // mat — prediction aur charcha usi ke peeche flow mein jod do
      if (i === 0 && speechComm.instantCount === speechComm.lastCount - fresh.length
          && Date.now() - (speechComm.instantAt || 0) < 30000) {
        speechComm.instantCount = -1;
        segs = segs.filter(x => !x.headline);
        speakSegments(segs, 'ball', { keepPlaying: true });
      } else speakSegments(segs, 'ball');
    });
  }
  if (m.status === 'innings_break' && !speechComm.announced.break) {
    speechComm.announced.break = true;
    const inn = m.state.innings[0];
    speakSegments([
      { who: 0, text: `Pehli innings khatam! Score ${inn.runs} run, ${inn.wickets} wicket. Jeet ke liye target ${m.state.target} run ka hai. Nafees, is target par aapki raay kya hai?` },
      { who: 1, text: `Affan, target aasaan nahi hai. Pitch ko samajhna, shuruaat mein wicket bachana aur beech ke overon mein run rate sambhalna hoga. Dusri innings jald shuru hogi.` },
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
  if (inn.legalBalls >= 12 && rr >= 9)
    return pickFresh('pitch-bat', [
      `Pitch bilkul batting ke paksh mein lag rahi hai, run rate ${rr.toFixed(1)} ka hai aur ab tak ${bounds} boundary lag chuki hain. Bowleron ko line-length par khaas dhyaan dena hoga.`,
      `Pitch par ball bat par khoob aa rahi hai, ${bounds} boundary is baat ka saboot hain. Bowleron ke liye ye pariksha ki ghadi hai, ek galat ball aur seema paar.`,
      `Batting wali pitch hai doston, run rate ${rr.toFixed(1)} chal raha hai. Captain ko field sajane mein samajhdari dikhani hogi.`,
    ]);
  if (inn.legalBalls >= 12 && (rr <= 6 || inn.wickets >= 3))
    return pickFresh('pitch-bowl', [
      `Pitch par bowleron ko madad mil rahi hai. Run banana aasaan nahi hai, batsman ko sabr se khelna hoga, ek galti aur wicket ja sakta hai.`,
      `Pitch thodi do-raah wali lag rahi hai, ball ruk kar aa rahi hai. Batsman ko pair chala kar khelna hoga, hawa mein shot khelna khatarnaak ho sakta hai.`,
      `Gendbaazon ka palda bhaari hai is pitch par. Run ke liye mehnat karni pad rahi hai, yahi woh samay hai jahan sabr hi sabse bada hathiyaar hai.`,
    ]);
  return pickFresh('pitch-barabar', [
    `Pitch abhi barabar ka khel dikha rahi hai, jo team dabav mein shaant rahegi wahi aage niklegi.`,
    `Pitch par na batsman ko khaas fayda hai, na bowler ko. Ye mukabla hausle aur samajhdari ka hai.`,
    `Pitch ka mizaaj abhi saaf nahi hua hai doston, agle kuch over tasveer saaf kar denge.`,
  ]);
}
// Pichhli ball par abhi-abhi kya hua — khaali samay ki charcha yahin se shuru
// hogi, taaki sunne wale ko pehle taaza baat mile, purani charcha baad mein.
function lastBallSummary(m, withScore = true) {
  const list = m.state.commentary || [];
  const c = list[list.length - 1];
  if (!c) return 'Abhi match ki shuruaat hai, pehli ball ka intezaar hai.';
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const score = withScore ? ` Score ${c.teamScore} run, ${c.wicketsDown} wicket par, ${overs(c.legalBalls)} over mein hai.` : '';
  if (c.type === 'wicket')
    return `Taaza haalat ye hai ki pichhli ball par ${plainName(c.outId || c.strikerId)} out hue, ${B} ne ye safalta dilayi.${score}`;
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 6)
    return `Taaza haalat ye hai ki pichhli ball par ${S} ne chhakka jada tha, mahaul abhi tak garam hai.${score}`;
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 4)
    return `Taaza haalat ye hai ki pichhli ball par ${S} ne chauka maara tha.${score}`;
  if (c.type === 'wide') return `Taaza haalat ye hai ki pichhli ball wide gayi thi, ${B} ko line sudharni hogi.${score}`;
  if (c.type === 'noball') return `Taaza haalat ye hai ki pichhli ball No Ball thi, is ball par kul ${c.teamRuns} run bane the.${score}`;
  if (c.type === 'bye' || c.type === 'legbye')
    return `Taaza haalat ye hai ki pichhli ball par ${c.type === 'bye' ? 'Bye' : 'Leg Bye'} ke ${c.runs} run bane the.${score}`;
  if (c.type === 'run' && c.runs === 0)
    return `Taaza haalat ye hai ki pichhli ball dot gayi, ${B} ne ${S} ko baandh kar rakha hai.${score}`;
  return `Taaza haalat ye hai ki pichhli ball par ${S} ne ${c.runs} run liya tha.${score}`;
}
function situationSpeechLine(m, idx) {
  const st = m.state, inn = st.innings[st.current];
  const batTeam = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const s = inn.batting[inn.strikerId] || { runs: 0, balls: 0, fours: 0, sixes: 0 };
  const ns = inn.batting[inn.nonStrikerId] || { runs: 0, balls: 0 };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, runs: 0, wickets: 0 };
  const rr = inn.legalBalls ? (inn.runs / (inn.legalBalls / 6)) : 0;
  const ballsLeft = m.config.overs * 6 - inn.legalBalls;
  const khaas = () => {
    const hist = (m.state.commentary || []).map(commKind).filter(x => x.bowlerId === inn.bowlerId);
    if (hist.length >= 3 && hist.slice(-3).every(isBowlerWicket))
      return pickFresh('filler-hattrick-ho', [
        `${plainName(inn.bowlerId)} ne hat-trick le li hai! Lagatar teen wicket, ye gendbaazi aaj ki sabse badi baat hai.`,
        `Hat-trick wale bowler ${plainName(inn.bowlerId)} aaj ke hero hain. Teen ball, teen wicket, aisa pal roz nahi aata.`,
      ]);
    if (hist.length >= 2 && isBowlerWicket(hist[hist.length - 1]) && isBowlerWicket(hist[hist.length - 2]))
      return inn.needBowler
        ? `Dhyaan dijiye, ${plainName(inn.bowlerId)} ke paas HAT-TRICK ka mauka bana hua hai! Jab woh apna agla over daalne aayenge, pehli ball itihaas bana sakti hai.`
        : `Dhyaan dijiye, ${plainName(inn.bowlerId)} ke paas HAT-TRICK ka mauka hai! Agli ball match ka sabse bada pal ho sakti hai.`;
    if (!inn.needBatsman && s.runs >= 90 && s.runs < 100)
      return pickFresh('filler-100paas', [
        `${plainName(inn.strikerId)} shatak se sirf ${100 - s.runs} run door hain. Har ball par nazar unhi par hai.`,
        `Sau run ka sapna paas hai, ${plainName(inn.strikerId)} ko sirf ${100 - s.runs} run aur chahiye. Maidan mein unke naam ki goonj hai.`,
      ]);
    if (!inn.needBatsman && s.runs >= 40 && s.runs < 50)
      return pickFresh('filler-50paas', [
        `${plainName(inn.strikerId)} ardhashatak ke paas hain, ${50 - s.runs} run aur chahiye. Ye paari team ke liye bahut keemti hai.`,
        `Pachaas run nazdeek hai, ${plainName(inn.strikerId)} ${s.runs} run par khel rahe hain. Ek achha shot aur ardhashatak poora.`,
      ]);
    if (bw.wickets === 4) return `${plainName(inn.bowlerId)} chaar wicket le chuke hain, paanch wicket ka haul unse sirf ek wicket door hai!`;
    if (inn.partnership.runs >= 50)
      return pickFresh('filler-partnership50', [
        `Dono batsman ke beech ${inn.partnership.runs} run ki shandaar partnership ho chuki hai. Ye jodi match jeeta sakti hai.`,
        `${inn.partnership.runs} run ki partnership jam chuki hai doston. Bowling team ko ye jodi todne ke liye kuch khaas karna hoga.`,
      ]);
    if (st.current === 1 && st.target && ballsLeft <= 6 && ballsLeft > 0)
      return `Aakhri over ka samay hai, jeet ke liye ${st.target - inn.runs} run chahiye aur ${ballsLeft} ball baaki hain. Jo shaant rahega wahi jeetega.`;
    return pitchReading(m, inn);
  };
  const topics = [
    khaas,
    () => inn.needBatsman ? pickFresh('filler-naya-batsman', [
        `Wicket girne ke baad naya batsman aayega. ${plainName(inn.nonStrikerId)} ${ns.runs} run par crease par tike hue hain, un par ab badi zimmedari hai.`,
        `Naya batsman crease ki ore badhega. ${plainName(inn.nonStrikerId)} ${ns.runs} run par hain, unhe paari sambhalni hogi aur naye saathi ko samay dena hoga.`,
      ])
      : pickFresh('filler-batsman', [
        `Crease par ${plainName(inn.strikerId)} ${s.runs} run par khel rahe hain, ${s.balls} ball mein, jismein ${s.fours} chauke aur ${s.sixes} chhakke shamil hain. Dusre chhor par ${plainName(inn.nonStrikerId)} ${ns.runs} run par unka saath de rahe hain.`,
        `${plainName(inn.strikerId)} ki paari ${s.runs} run tak pahunch chuki hai, ${s.balls} ball kheli hain. Saathi ${plainName(inn.nonStrikerId)} ${ns.runs} run par hain. Dono ki samajhdaari hi is samay team ki taakat hai.`,
        `Batting ki baat karein to ${plainName(inn.strikerId)} ${s.runs} run par jame hue hain, ${s.fours} chauke aur ${s.sixes} chhakke unke bat se nikle hain. ${plainName(inn.nonStrikerId)} dusre chhor se ${ns.runs} run par saath nibha rahe hain.`,
      ]),
    () => inn.needBowler
      ? pickFresh('filler-naya-bowler', [
        `Pichhla over ${plainName(inn.bowlerId)} ne dala, unke figures hain ${overs(bw.balls)} over mein ${bw.runs} run dekar ${bw.wickets} wicket. Ab naya bowler aayega, dekhte hain captain kise ball dete hain.`,
        `Over badalne wala hai. ${plainName(inn.bowlerId)} ne ${overs(bw.balls)} over mein ${bw.wickets} wicket liye, ${bw.runs} run diye. Captain ki agli chaal par sabki nazar hai.`,
      ])
      : pickFresh('filler-bowler', [
        `Gendbaazi ki baat karein to ${plainName(inn.bowlerId)} ne ${overs(bw.balls)} over mein ${bw.runs} run dekar ${bw.wickets} wicket liye hain. ${bw.wickets >= 2 ? 'Aaj ye bowler poori lay mein hai, batsman ko sambhal kar khelna hoga.' : 'Bowler ek aur wicket ki talaash mein hai, yahi pal match palat sakta hai.'}`,
        `${plainName(inn.bowlerId)} ke figures hain ${overs(bw.balls)} over, ${bw.runs} run, ${bw.wickets} wicket. ${bw.wickets >= 2 ? 'Lay pakad chuke hain ye bowler, batsman ke liye har ball pariksha hai.' : 'Ek wicket aur mil jaye to bowler ka hausla aasmaan chhooyega.'}`,
      ]),
    () => st.current === 1 && st.target
      ? pickFresh('filler-chase', [
        `Match ki haalat saaf hai, ${batTeam} ko jeet ke liye ${st.target - inn.runs} run chahiye aur ${ballsLeft} ball baaki hain. Chahiye run rate ${ballsLeft ? ((st.target - inn.runs) / (ballsLeft / 6)).toFixed(1) : '0'} ka hai, har ball keemti hai.`,
        `Jeet ka hisaab ye hai doston, ${st.target - inn.runs} run chahiye, ${ballsLeft} ball haath mein hain. Har dot ball dabav badhayegi, har boundary raah aasaan karegi.`,
      ])
      : inn.legalBalls >= 12
        ? pickFresh('filler-andaza', [
          `Is raftaar se ${batTeam} ka score ${Math.round(rr * m.config.overs)} run ke aas-paas ja sakta hai. ${ballsLeft} ball baaki hain aur ${m.config.playersPerTeam - 1 - inn.wickets} wicket haath mein hain.`,
          `Run rate ${rr.toFixed(1)} chal raha hai. ${ballsLeft} ball baaki hain, wicket ${m.config.playersPerTeam - 1 - inn.wickets} haath mein hain. Aakhri overon mein raftaar badhi to score bada ho sakta hai.`,
        ])
        : pickFresh('filler-shuruaat', [
          `Abhi innings ki shuruaat hai, score ${inn.runs} run hai ${inn.wickets} wicket par. ${ballsLeft} ball baaki hain aur ${m.config.playersPerTeam - 1 - inn.wickets} wicket haath mein hain, yahan ek badi partnership match bana sakti hai.`,
          `Shuruaati over chal rahe hain, ${batTeam} ka score ${inn.runs} run hai. Pitch ko samajhna aur wicket bacha kar khelna is samay sabse badi samajhdari hai.`,
        ]),
    () => inn.partnership.balls > 1 ? pickFresh('filler-partnership', [
        `Dono batsman ke beech ${inn.partnership.runs} run ki partnership ho chuki hai, ${inn.partnership.balls} ball mein. ${inn.partnership.runs >= 50 ? 'Ye jodi match ko apni mutthi mein kar rahi hai.' : 'Ek badi partnership yahan match ka rukh badal sakti hai.'}`,
        `Partnership ${inn.partnership.runs} run ki ho gayi hai, ${inn.partnership.balls} ball mein. ${inn.partnership.runs >= 50 ? 'Bowling team ke chehre par chinta saaf hai.' : 'Jodi jamti ja rahi hai, yahi team ke liye achhi khabar hai.'}`,
      ])
      : `Nayi jodi crease par hai. Yahan ek achhi partnership match ka rukh badal sakti hai.`,
    () => pickFresh('filler-score', [
      `Score hai ${inn.runs} run, ${inn.wickets} wicket par, ${overs(inn.legalBalls)} over mein. Run rate ${rr.toFixed(1)} ka chal raha hai. Dekhte hain agla over kis ke naam rehta hai.`,
      `Surat-e-haal ye hai doston, ${batTeam} ${inn.runs} run par hai, ${inn.wickets} wicket gir chuke hain, ${overs(inn.legalBalls)} over ho gaye hain. Agla over match ki disha tay karega.`,
    ]),
  ];
  // Pehle taaza haalat, phir ghumti hui charcha — sunne wale ko pehle wahi
  // baat mile jo abhi-abhi hui hai
  return lastBallSummary(m) + ' ' + topics[idx % topics.length]();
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
  const full = situationSpeechLine(m, idx);
  const topic = full.startsWith(lastBallSummary(m, true))
    ? full.slice(lastBallSummary(m, true).length).trim()
    : full.startsWith(summary) ? full.slice(summary.length).trim() : full;
  const pattern = pickFresh('filler-pattern', ['qa', 'qa', 'direct', 'shayari', 'direct']);
  if (pattern === 'shayari') {
    const sh = shayariLine('aam', idx + 1000, false).trim();
    if (sh) return [
      { who: 1, text: sh, energy: 'medium' },
      { who: 0, text: pickFresh('filler-shayari-jawab', [
        `Wah Nafees, kya baat kahi hai. ${summary}`,
        `Kya kehne Nafees! ${summary}`,
        `Bahut khoob Nafees. ${summary}`,
      ]) },
      { who: 1, text: topic },
    ];
  }
  if (pattern === 'direct') {
    return [
      { who: first, text: `${summary} ${topic}` },
      { who: second, text: pickFresh('filler-direct-raay-' + second, [
        `Bilkul sahi kaha ${COMMENTATORS[first].short}. Agla over hi asal pariksha hoga.`,
        `Main is baat se poori tarah sehmat hoon ${COMMENTATORS[first].short}. Jo dabav mein shaant raha, wahi aage niklega.`,
        `Sahi pakde hain ${COMMENTATORS[first].short}. Yahi chhoti-chhoti baatein bada match jeetati hain.`,
        `Kya baat hai ${COMMENTATORS[first].short}, aapne to match ki nabz pakad li hai.`,
      ]) },
    ];
  }
  const ask = pickFresh('discussion-ask-' + first, [
    `${COMMENTATORS[second].short}, taaza haalat par aapki raay kya hai? ${summary}`,
    `${COMMENTATORS[second].short}, match yahan se kis ore ja raha hai? ${summary}`,
    `${COMMENTATORS[second].short}, pitch aur khiladiyon ko dekhte hue aap kya kahenge? ${summary}`,
    `${COMMENTATORS[second].short}, is samay sabse badi baat kya hai? ${summary}`,
    `${COMMENTATORS[second].short}, guru, aapki nazar mein agla mod kab aayega? ${summary}`,
  ]);
  const answer = pickFresh('discussion-answer-' + second, [
    `Bilkul ${COMMENTATORS[first].short}, ${topic.charAt(0).toLowerCase()}${topic.slice(1)}`,
    `Dekhiye ${COMMENTATORS[first].short}, ${topic.charAt(0).toLowerCase()}${topic.slice(1)}`,
    `Sahi kaha ${COMMENTATORS[first].short}. ${topic}`,
    `${COMMENTATORS[first].short}, meri nazar mein baat saaf hai. ${topic}`,
  ]);
  const segs = [{ who: first, text: ask }, { who: second, text: answer }];
  if (second === 1 && Math.random() < 0.35)
    segs[1].text += ' ' + pickFresh('nafees-muhavara', NAFEES_MUHAVARE);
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
  let line = '';
  if (c.type === 'run' && c.runs === 4) line = pickFresh('chauka', [
    `CHAUKA! ${S} ne kamaal ka shot khela, ball boundary ke bahar! ${B} ke paas koi jawaab nahi tha.`,
    `Shandaar chauka! ${S} ki timing dekhne layak thi, fielder sirf dekhta reh gaya.`,
    `CHAUKA! ${S} ne gap dhoondha aur ball ko seema rekha ke paar bheja. Kya baat hai!`,
    `Behtareen chauka ${S} ka, chaar run! Bowler ${B} par dabav badh gaya hai.`,
    `Chauka lag gaya doston! ${S} ne ball ko aise bheja ki fielder ke paas mauka hi nahi tha.`,
    `Kya placement hai ${S} ki! Ball do fielders ke beech se nikli aur seema paar, chauka aur chaar run pakke.`,
    `CHAUKA! ${B} ki ball par ${S} ka jawab, bat se nikli ball seedha boundary tak. Taaliyan goonj uthi hain.`,
    `Aankhon ko sukoon dene wala shot ${S} ka, chauka! Timing aur jagah dono ekdam sahi theen.`,
    `Chauka, chaar run! ${S} ne mauka dekha aur ball ko khaali jagah mein dhakel diya. Bowler soch mein pad gaya hai.`,
    `CHAUKA! ${S} aaj poori lay mein hain, ball bat se lagte hi seema ki ore daud gayi.`,
    `Chauka! ${S} ne ball ko raasta dikhaya, fielder peeche reh gaya. Ye shot dekh kar maidan jhoom utha hai.`,
    `CHAUKA doston! ${B} ki ek galti aur ${S} ne sazaa de di. Chaar run aur dabav bowler par.`,
    `Kya baat hai ${S} ki! Halke haathon se chauka, jaise ball ko seema tak chhod aaye hon.`,
    `Chauka lag gaya! ${S} ki aankh ball par jami thi, shot ekdam saaf tha. ${B} ko ab kuch naya karna hoga.`,
  ]);
  else if (c.type === 'run' && c.runs === 6) line = pickFresh('chhakka', [
    `CHHAKKA! ${S} ne lamba chhakka jada, ball hawa mein aur seedha boundary ke paar!`,
    `Kya shot hai! ${S} ne ${B} ko chhakka maara, darshak khade ho gaye hain!`,
    `CHHAKKA! ${S} ki taakat ka pradarshan, ball bahut door gayi hai.`,
    `Uda diya! ${S} ne chhakka lagaya, bowler ${B} hairan pareshan hai.`,
    `Chhakka lag gaya doston! ${S} ne ball ko aasmaan ki sair kara di, fielder sirf upar dekhta reh gaya.`,
    `Kya zor hai ${S} ke bat mein! Ball seema ke bahut bahar, chhakka aur chhah run pakke.`,
    `CHHAKKA! ${B} ne ball daali aur ${S} ne use darshakon ke beech bhej diya. Mahaul garam ho gaya hai.`,
    `Lamba, bahut lamba chhakka ${S} ka! Ye shot aaj ke match ki sabse badi baaton mein gina jayega.`,
    `Chhakka, chhah run! ${S} ne bina dare bada shot khela aur ball boundary ke paar ja giri. Captain ko field badalna hoga.`,
    `CHHAKKA! ${S} ka bat ghuma aur ball hawa se baatein karti hui seema paar. Kya nazara tha doston!`,
    `Chhakka! ${S} ne ball ko seema ke bahut bahar bheja. Ye taakat bhi hai aur timing bhi.`,
    `CHHAKKA doston! ${B} ki ball aur ${S} ka jawab aasmaan mein. Darshak khade hokar taaliyan baja rahe hain.`,
    `Kya lamba chhakka hai ${S} ka! Ball dikhi hi nahi, seedha bahar. Bowler ke chehre par hairaani hai.`,
    `Chhakka, chhah run! ${S} ne maidan ke sabse lambe hisse ki ore ball bheji. Kya shot tha ye!`,
  ]);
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
    line = pickFresh('wicket', [
      `WICKET! ${O} out ho gaye! ${how}. Match mein naya mod aa gaya hai.`,
      `OUT! ${O} ko pavilion lautna hoga, ${how}. ${B} ki team mein khushi ki lehar hai.`,
      `WICKET! Bada wicket gira! ${O} ${outRuns} run bana kar out hue, ${how}. Ab naye batsman par zimmedari hogi.`,
      `WICKET mil gaya doston! ${O} ki paari khatam, ${how}. Bowling team ka hausla badh gaya hai.`,
      `WICKET! ${O} out! ${how}. ${outRuns} run par unki paari ruki, ab crease par naya chehra aayega.`,
      `OUT ho gaye ${O}! ${how}. Ek pal mein match ka mahaul badal gaya hai.`,
      `WICKET! ${how}, aur ${O} ko maidan chhodna hoga. Ye woh pal hai jahan se match palat sakta hai.`,
      `WICKET! ${O} ki paari par viraam laga, ${how}. ${B} aur unki team jashn mana rahi hai.`,
    ]);
    if (c.runs > 0) line += ` Out hone se pehle is ball par ${c.runs} run bane the.`;
  }
  else if (c.type === 'run' && c.runs === 0) line = pickFresh('dot', [
    `Dot ball. ${B} ki achhi gend, ${S} ne roka. Dabav badh raha hai.`,
    `${B} ne ${S} ko baandh kar rakha hai, koi run nahi. Bowler ki jeet is ball par.`,
    `Koi run nahi. ${S} savdhaani se khel rahe hain, ${B} line par atke hue hain.`,
    `Dot ball! ${S} shot khelne ki koshish mein the, lekin ${B} ne mauka nahi diya.`,
    `Ek aur dot ball. ${B} ki kasawat dekhne layak hai, ${S} ko run ka raasta nahi mil raha.`,
    `Ball roki ${S} ne, run koi nahi. Bowler ${B} muskurate hue wapas ja rahe hain.`,
    `Dot ball doston. ${S} ne izzat di is ball ko, ${B} ne sahi jagah par ball daali thi.`,
    `Koi run nahi bana. ${B} ki line-length ekdam sahi hai, batsman par dabav saaf hai.`,
    `${S} ne defend kiya, dot ball. Yahi woh pal hai jahan sabr ki pariksha hoti hai.`,
    `Dot ball! ${B} ne ${S} ko khulne nahi diya. Agli ball par batsman kuch karne ki koshish karega.`,
    `Koi run nahi. ${B} ne ball sahi jagah rakhi, ${S} ko sirf rokna pada.`,
    `Dot ball doston. Batsman raasta dhoondh raha hai, bowler raasta band kiye khada hai.`,
    `${S} ne ball ko izzat di, run koi nahi. ${B} ki ye kasawat hi unki pehchaan hai.`,
    `Ek aur dot ball. Scoreboard ruka hai aur dabav batsman ke kandhon par badh raha hai.`,
  ]);
  else if (c.type === 'wide') line = c.teamRuns === 0 ? pickFresh('wide0', [
    `Wide ball! ${B} line se bhatke, lekin is match ke niyam se wide ka run nahi mila. Bowler ko disha sudharni hogi.`,
    `Wide! Keeper ke paas se nikli ball, run koi nahi juda. ${B} ko line par dhyaan dena hoga.`,
    `Wide de di gayi hai doston, ${B} ki ball seema rekha se bahar gayi, lekin niyam se run nahi mila.`,
  ]) : c.runs > 0 ? pickFresh('wide-run', [
    `Wide ball! ${B} line se bhatke, bhaag kar ${c.runs} run aur bane, kul ${c.teamRuns} run mile. Bowler ko disha sudharni hogi.`,
    `Wide! Keeper ke paas se nikli ball, daud kar kul ${c.teamRuns} run jud gaye. ${B} par dabav hai.`,
    `Wide par daud lag gayi doston, kul ${c.teamRuns} run jud gaye. Fielding team ko chaukanna rehna hoga.`,
  ]) : pickFresh('wide1', [
    `Wide ball! ${B} line se bhatke, ${c.teamRuns} run muft mein mila. Bowler ko disha sudharni hogi.`,
    `Wide! Keeper ke paas se nikli ball, ${c.teamRuns} run jud gaya. ${B} par dabav hai.`,
    `Wide de di gayi hai, ${c.teamRuns} run bina bat lage jud gaya. ${B} ko line pakadni hogi.`,
  ]);
  else if (c.type === 'noball') {
    // Free Hit sirf tab bolo jab match ke niyam mein Free Hit hai
    const fh = m.config.rules && m.config.rules.freeHit;
    const fhLine = fh ? ' Agli ball Free Hit hogi!' : '';
    line = c.runs >= 4 ? pickFresh('noball-boundary', [
      `No Ball aur ${c.runs === 6 ? 'CHHAKKA' : 'CHAUKA'}! ${S} ne ${c.runs === 6 ? 'chhakka' : 'chauka'} maara, kul ${c.teamRuns} run bane.${fhLine}`,
      `No Ball par ${S} ka ${c.runs === 6 ? 'CHHAKKA' : 'CHAUKA'}! ${c.teamRuns} run ek ball mein bane.${fh ? ' Ab Free Hit ka mauka milega.' : ''}`,
      `No Ball ka poora fayda uthaya ${S} ne, ${c.runs === 6 ? 'chhakka' : 'chauka'} jada aur kul ${c.teamRuns} run bane.${fhLine}`,
    ]) : c.runs > 0 ? pickFresh('noball-run', [
      `No Ball! ${S} ne bat se ${c.runs} run liya, kul ${c.teamRuns} run bane.${fhLine}`,
      `No Ball de di gayi hai, ${S} ne ${c.runs} run daud kar liya, kul ${c.teamRuns} run.${fh ? ' Free Hit par batsman bina dare shot khel sakta hai.' : ''}`,
      `No Ball par ${c.runs} run aur bane, kul ${c.teamRuns} run jud gaye.${fhLine}`,
    ]) : pickFresh('noball0', [
      `No Ball! ${B} ka pair crease se aage nikla.${fh ? ` Agli ball Free Hit hogi, ${S} ke paas bada shot khelne ka sunahra mauka hai.` : ' Bowler ko pair par dhyaan dena hoga.'}`,
      `No Ball de di gayi hai, kul ${c.teamRuns} run bane.${fh ? ' Free Hit par batsman bina dare shot khel sakta hai.' : ''}`,
      `No Ball doston, ${B} ne crease ki rekha paar ki.${fh ? ' Ab Free Hit par nazar rahegi sabki.' : ' Aisi galti mehngi pad sakti hai.'}`,
    ]);
  }
  else if (c.type === 'bye' || c.type === 'legbye') line = pickFresh('bye', [
    `${c.type === 'bye' ? 'Bye' : 'Leg Bye'} ke ${c.runs} run. Ball keeper ke paas se nikli, batsman ne daud kar run poora kiya.`,
    `${c.runs} ${c.type === 'bye' ? 'Bye' : 'Leg Bye'} run mile. Fielding team ko chaukanna rehna hoga, ye chhote run match mein bade saabit hote hain.`,
    `${c.type === 'bye' ? 'Bye' : 'Leg Bye'} ke ${c.runs} run jud gaye doston. Bina bat lage run banna bowling team ko khalta hai.`,
  ]);
  else if (c.type === 'run') line = pickFresh('run', [
    // Over ki aakhri ball par chhor bhi badalta hai, isliye strike ka hisaab dono se lagao
    `${S} ne ${c.runs} run liya. Score aage badh raha hai, strike ${(c.runs % 2 === 1) !== !!c.overEnd ? 'badal gayi hai' : 'wahi rahegi'}.`,
    `Achhi daud dono batsman ke beech, ${c.runs} run poora. ${S} ab ${bat.runs} run par pahunch gaye hain.`,
    `${B} ki ball par ${S} ne gap mein khela, ${c.runs} run mile. Partnership mazboot ho rahi hai.`,
    `${c.runs} run liye ${S} ne, samajhdari se khel rahe hain. Scoreboard chalta rehna chahiye, yahi achhi batting hai.`,
    `Gap mein dhakela ${S} ne, ${c.runs} run aaram se poore. Fielding team par dabav bana hua hai.`,
    `${S} ne ${c.runs} run daud kar liye, ab woh ${bat.runs} run par hain. Paari aaram se aage badh rahi hai.`,
    `Achha placement ${S} ka, ${c.runs} run mile. ${B} ko field mein badlaav sochna hoga.`,
    `${c.runs} run jud gaye. Dono batsman ke beech taal-mel dekhne layak hai, daud mein koi hichak nahi.`,
    `${S} ne naram haathon se khela, ${c.runs} run aaram se ban gaya. Yahi samajhdari paari banati hai.`,
    `Daud lag gayi, ${c.runs} run poora. ${S} strike par nazar rakhe hue hain, khel unke hisaab se chal raha hai.`,
    `${c.runs} run aur jud gaye doston. Chhote-chhote run hi bade score ki neev rakhte hain.`,
    `Gap dhoondha ${S} ne, ${c.runs} run mile. ${B} field sajane mein lage hain, lekin run ruk nahi rahe.`,
  ]);
  else line = (c.text || '').replace(/BLCS-[A-Z0-9]+/g, id => plainName(id));
  // Khaas haalat / milestone / over khatam — sabse badi baat pehle bolo
  const history = (m.state.commentary || []).slice(0, Math.max(0, idx));
  const bowlerBalls = history.map(commKind).filter(x => x.bowlerId === c.bowlerId);
  const hatTrickChanceWas = bowlerBalls.length >= 2 &&
    isBowlerWicket(bowlerBalls[bowlerBalls.length - 1]) && isBowlerWicket(bowlerBalls[bowlerBalls.length - 2]);
  const boundaryStreak = isBoundary(c) ? streakBefore(history, x => isBoundary(x)) + 1 : 0;
  const dotStreak = isDot(c) ? streakBefore(history, x => isDot(x)) + 1 : 0;
  const batRunsBefore = bat.runs - (c.type === 'run' || c.type === 'noball' ? c.runs : 0);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const shatakPoora = (c.type === 'run' || c.type === 'noball') && bat.runs >= 100 && batRunsBefore < 100;
  const ardhaPoora = (c.type === 'run' || c.type === 'noball') && bat.runs >= 50 && batRunsBefore < 50;
  let tail = '';
  if (hatTrickChanceWas && isBowlerWicket(c))
    tail = pickFresh('tail-hattrick', [
      ` HAT-TRICK! ${B} ne lagatar teen ball par teen wicket le liye! Kya gendbaazi hai, ye pal hamesha yaad rahega!`,
      ` HAT-TRICK ho gayi doston! ${B} ne teen ball mein teen batsman pavilion bhej diye. Maidan mein jashn ka mahaul hai!`,
    ]);
  else if (isBowlerWicket(c) && bowlerBalls.length >= 1 && isBowlerWicket(bowlerBalls[bowlerBalls.length - 1]))
    tail = pickFresh('tail-hattrick-mauka', [
      ` Aur suniye, ${B} ke paas ab HAT-TRICK ka mauka hai! Agli ball par ek aur wicket aur itihaas ban jayega. Poora maidan saans roke khada hai.`,
      ` Dhyaan dijiye doston, ${B} hat-trick ke darwaze par khade hain! Agli ball match ki sabse badi ball ho sakti hai.`,
    ]);
  else if (hatTrickChanceWas)
    tail = pickFresh('tail-hattrick-chooka', [
      ` ${B} ka hat-trick ka mauka chook gaya, lekin dabav ab bhi poora bana hua hai.`,
      ` Hat-trick nahi ho paayi, ${B} thode nirash zaroor honge, lekin unki gendbaazi aaj kamaal ki hai.`,
    ]);
  else if (shatakPoora)
    tail = pickFresh('tail-shatak', [
      ` Aur isi ke saath ${S} ka SHATAK poora! Kya paari kheli hai is khiladi ne!`,
      ` Sau run poore doston! ${S} ne shatak jada hai, maidan taaliyon se goonj utha hai!`,
    ]);
  else if (ardhaPoora)
    tail = pickFresh('tail-ardha', [
      ` Isi ke saath ${S} ka ardhashatak poora ho gaya, ${bat.balls} ball mein. Taaliyon ke haqdaar hain ye.`,
      ` Pachaas run poore! ${S} ne ${bat.balls} ball mein ardhashatak jada hai, paari ab aur badi ho sakti hai.`,
    ]);
  else if (boundaryStreak >= 3)
    tail = pickFresh('tail-boundary3', [
      ` Lagatar ${boundaryStreak} boundary! ${S} poori aag mein hain, bowler ke paas koi jawaab nahi hai. Ye toofani batting hai!`,
      ` ${boundaryStreak} boundary lagatar doston! ${S} ne bowler ki dhajjiyan uda di hain, captain pareshan hai.`,
    ]);
  else if (boundaryStreak === 2)
    tail = pickFresh('tail-boundary2', [
      ` Lagatar dusri boundary! ${S} ne lay pakad li hai, ${B} ko kuch naya sochna hoga warna over mehenga padega.`,
      ` Dusri boundary lagatar! ${S} ka bat bol raha hai, ${B} par dabav har ball ke saath badh raha hai.`,
    ]);
  else if (dotStreak >= 4)
    tail = pickFresh('tail-dot4', [
      ` Lagatar ${dotStreak} dot ball! Dabav charam par hai, batsman ko ab bada shot khelna hi hoga, aur wahi galti ka mauka hai.`,
      ` ${dotStreak} ball se koi run nahi doston! Bowler ne kas rakha hai, batsman ki saansein phool rahi hongi.`,
    ]);
  else if (dotStreak === 3)
    tail = pickFresh('tail-dot3', [
      ` Lagatar teesri dot ball. ${B} ne kas kar rakha hai, ${S} par dabav saaf dikhai de raha hai.`,
      ` Teesri dot ball lagatar! Run rate ruk gaya hai, ${S} ko raasta nikaalna hoga.`,
    ]);
  else if (bat.runs >= 90 && bat.runs < 100 && c.type !== 'wicket')
    tail = pickFresh('tail-100paas', [
      ` ${S} shatak se sirf ${100 - bat.runs} run door hain! Poora maidan unke sau run ka intezaar kar raha hai.`,
      ` Sau run paas hai doston, ${S} ko sirf ${100 - bat.runs} run aur chahiye. Har ball par dil dhadak raha hai.`,
    ]);
  else if (bat.runs >= 40 && bat.runs < 50 && c.type !== 'wicket')
    tail = pickFresh('tail-50paas', [
      ` ${S} ardhashatak ke bahut paas hain, sirf ${50 - bat.runs} run aur chahiye. Samajhdari se khelein to paari badi hogi.`,
      ` Pachaas run nazdeek hai, ${S} ko ${50 - bat.runs} run aur chahiye. Ye paari team ke liye sone jaisi hai.`,
    ]);
  else if (bw.wickets === 4)
    tail = ` ${B} chaar wicket le chuke hain, paanch wicket ke haul se sirf ek kadam door hain!`;
  else if (bw.wickets === 2 && c.type === 'wicket')
    tail = ` ${B} ke do wicket ho gaye, teesra wicket unhe match ka hero bana sakta hai.`;
  else if ((c.partnershipRuns || 0) >= 100)
    tail = pickFresh('tail-partnership100', [
      ` Aur ye partnership sau run ke paar pahunch gayi hai! Dono batsman ne match ko apni mutthi mein kar liya hai, kya jodi jami hai!`,
      ` Sau run ki partnership doston! Ye jodi aaj todna mushkil lag raha hai.`,
    ]);
  else if ((c.partnershipRuns || 0) >= 50 && idx % 2 === 1)
    tail = pickFresh('tail-partnership50', [
      ` Dono ke beech ${c.partnershipRuns} run ki mazboot partnership ho chuki hai. Bowling team ko ye jodi todni hi hogi.`,
      ` Partnership ${c.partnershipRuns} run ki ho gayi hai. Captain ko naya bowler ya nayi chaal sochni hogi.`,
    ]);
  // Milestone ke paas wali baat dabne mat do — boundary/dot ki charcha ke saath
  // 50/100 ke paas hona bhi bolo, dono baatein asal score se hain
  if (c.type !== 'wicket' && !/ardhashatak|shatak/i.test(tail)) {
    if (bat.runs >= 90 && bat.runs < 100)
      tail += ` ${S} shatak se sirf ${100 - bat.runs} run door hain!`;
    else if (bat.runs >= 40 && bat.runs < 50)
      tail += ` ${S} ardhashatak ke paas hain, sirf ${50 - bat.runs} run aur chahiye.`;
  }
  line += tail;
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
    line += pickFresh('over-end', [
      ` Over khatam, is over mein ${c.overRuns} run bane.`,
      ` Over poora hua doston, is over se ${c.overRuns} run aaye.`,
      ` Over ki aakhri ball ho gayi, is over mein kul ${c.overRuns} run bane.`,
    ]);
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
  let line = '';
  if (style === 'short') {
    line = pickFresh('score-short', [
      `Score ${c.teamScore} run, ${c.wicketsDown} wicket par hai.`,
      `Scoreboard par ${c.teamScore} run, ${c.wicketsDown} wicket.`,
      `${c.teamScore} run ban gaye hain, ${c.wicketsDown} wicket gire hain, ${overs(c.legalBalls)} over ho gaye hain.`,
      `Haalat ye hai, ${c.teamScore} run ban gaye hain, ${c.wicketsDown} wicket gire hain.`,
      `${overs(c.legalBalls)} over ke baad score ${c.teamScore} run, ${c.wicketsDown} wicket par hai.`,
    ]);
  } else {
    line = pickFresh('score-full', [
      `Score ab ${c.teamScore} run, ${c.wicketsDown} wicket par, ${overs(c.legalBalls)} over mein.`,
      `Poori tasveer ye hai doston, score ${c.teamScore} run, ${c.wicketsDown} wicket gir chuke hain, ${overs(c.legalBalls)} over ho gaye hain.`,
      `Scoreboard bol raha hai, ${c.teamScore} run, ${c.wicketsDown} wicket, ${overs(c.legalBalls)} over.`,
    ]);
    if (c.type === 'wicket') {
      const outIsStriker = (c.outId || c.strikerId) === c.strikerId;
      const survivorName = outIsStriker ? P : S;
      const survivorRuns = outIsStriker ? partnerRuns : batRuns;
      if (!inningsOver && survivorName)
        line += ` ${survivorName} ${survivorRuns} run par crease par hain, naya batsman aayega.`;
    } else if (P && partnerRuns !== null && partnerRuns !== undefined && style === 'full') {
      line += pickFresh('score-crease', [
        ` ${S} ${batRuns} run par hain, dusre chhor par ${P} ${partnerRuns} run par.`,
        ` Crease par ${S} ${batRuns} run bana chuke hain, saathi ${P} ${partnerRuns} run par hain.`,
      ]);
    }
    if (style === 'full' && Math.random() < 0.6)
      line += c.overEnd && !inningsOver
        ? ` Pichhla over ${B} ne dala, unke figures hain ${bowlerOvers} over mein ${bwRuns} run dekar ${bwWkts} wicket, ab naya bowler aayega.`
        : ` Gendbaazi ${B} kar rahe hain, ${bowlerOvers} over mein ${bwRuns} run dekar ${bwWkts} wicket liye hain.`;
  }
  if (need !== null && need > 0 && ballsLeft > 0)
    line += ballsLeft <= 6
      ? ` Aakhri over chal raha hai! Jeet ke liye ${need} run chahiye, ${ballsLeft} ball baaki hain. Har ball par dil ki dhadkan badh rahi hai!`
      : pickFresh('score-need', [
        ` Jeet ke liye ${need} run chahiye, ${ballsLeft} ball baaki hain.`,
        ` Target se ${need} run door hai team, haath mein ${ballsLeft} ball hain.`,
        ` ${ballsLeft} ball mein ${need} run, yahi hai jeet ka hisaab.`,
      ]);
  else if (c.innings === 0 && ballsLeft <= 6 && ballsLeft > 0 && !inningsOver && style !== 'short')
    line += ` Innings ki aakhri ${ballsLeft} ball baaki hain, batsman bade shot ki koshish karega.`;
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
  if (focus === 'batsman') return pickFresh('focus-batsman', [
    `${S} ki paari ${batRuns} run tak pahunch gayi hai, ${batBalls} ball mein. Unke khel mein aaj thahraav bhi hai aur shot bhi.`,
    `${S} crease par jamte ja rahe hain, ${batRuns} run bana chuke hain. Ye paari team ke liye sone jaisi hai.`,
    `Batsman ki baat karein to ${S} ${batRuns} run par hain, ${batBalls} ball kheli hain. Nazar unki ball par jami hui hai.`,
    `${S} ka andaaz dekhiye, bina jaldbazi kiye ${batRuns} run bana liye hain. Yahi asal batting hai.`,
  ]);
  if (focus === 'bowler') return pickFresh('focus-bowler', [
    `${B} ke figures hain ${bowlerOvers} over mein ${bwRuns} run, ${bwWkts} wicket. ${bwWkts >= 2 ? 'Aaj ye bowler poori lay mein hai.' : 'Ek wicket aur mil jaye to unka hausla aasmaan chhooyega.'}`,
    `Bowler ${B} par nazar rakhiye, ${bwWkts} wicket le chuke hain, ${bwRuns} run diye hain. Har ball par woh kuch naya soch rahe hain.`,
    `${B} ki gendbaazi mein kasawat hai, ${bowlerOvers} over mein sirf ${bwRuns} run diye hain. Batsman ko har run ke liye mehnat karni pad rahi hai.`,
  ]);
  if (focus === 'partnership') {
    if ((c.partnershipRuns || 0) >= 20) return pickFresh('focus-partnership', [
      `Dono ke beech ${c.partnershipRuns} run ki partnership jam chuki hai. Ye jodi match ka rukh badal sakti hai.`,
      `Partnership ${c.partnershipRuns} run ki ho gayi hai doston. Bowling team ko ye jodi todni hi hogi.`,
      `${c.partnershipRuns} run ki saajhedaari, dono batsman ek dusre ko achhe se samajh rahe hain.`,
    ]);
    return pickFresh('focus-jodi', [
      `Nayi jodi crease par hai, yahan ek achhi partnership match bana sakti hai.`,
      `Dono batsman ko ab jodi jamani hogi, wicket bachana is samay sabse badi baat hai.`,
    ]);
  }
  if (focus === 'prevball' && prev) {
    if (isDot(prev) && (c.type === 'run' && c.runs > 0)) return pickFresh('focus-prev-dot', [
      `Pichhli ball par dabav tha, is baar ${S} ne raasta nikaal liya. Yahi samajhdari hai.`,
      `Dot ball ke baad run aaya, batsman ne dabav ko hara diya hai.`,
    ]);
    if (isBoundary(prev) && isDot(c)) return pickFresh('focus-prev-boundary', [
      `Boundary ke baad bowler ki wapsi, ${B} ne kas kar ball daali.`,
      `Pichhli ball par boundary lagi thi, is baar ${B} ne jawab diya. Yahi cricket hai.`,
    ]);
    if (prev.type === 'wicket') return pickFresh('focus-prev-wicket', [
      `Wicket ke baad sambhal kar khelna hi samajhdari hai, team wahi kar rahi hai.`,
      `Wicket girne ke baad paari ko sambhalna sabse badi pariksha hoti hai.`,
    ]);
    if (prev.type === 'wide' || prev.type === 'noball') return pickFresh('focus-prev-extra', [
      `Extra ball ke baad bowler ko line pakadni hogi, warna dabav badhta jayega.`,
      `Pichhli galti ke baad ${B} par sabki nazar hai, ek aur galti mehngi padegi.`,
    ]);
    return pickFresh('focus-prev-aam', [
      `Ball dar ball khel aage badh raha hai, har ball apni kahani keh rahi hai.`,
      `Match apni raftaar se chal raha hai, dono team mauke ki talaash mein hain.`,
    ]);
  }
  if (focus === 'pitch') {
    const bounds = history.concat([commKind(c)]).filter(x => isBoundary(x)).length;
    if (c.legalBalls >= 12 && Number(rr) >= 9) return pickFresh('focus-pitch-bat', [
      `Pitch batting ke paksh mein lag rahi hai, run rate ${rr} ka hai aur ab tak ${bounds} boundary lag chuki hain.`,
      `Pitch par ball bat par khoob aa rahi hai, ${bounds} boundary is baat ka saboot hain. Bowleron ke liye pariksha ki ghadi hai.`,
    ]);
    if (c.legalBalls >= 12 && (Number(rr) <= 6 || c.wicketsDown >= 3)) return pickFresh('focus-pitch-bowl', [
      `Pitch par bowleron ko madad mil rahi hai, run banana aasaan nahi hai. Sabr hi sabse bada hathiyaar hai yahan.`,
      `Pitch thodi do-raah wali lag rahi hai, ball ruk kar aa rahi hai. Hawa mein shot khelna khatarnaak ho sakta hai.`,
    ]);
    return pickFresh('focus-pitch-barabar', [
      `Pitch abhi barabar ka khel dikha rahi hai, jo dabav mein shaant raha wahi aage niklega.`,
      `Pitch ka mizaaj abhi saaf nahi hua hai doston, agle kuch over tasveer saaf kar denge.`,
      `Field ki sajawat dekhiye, captain har gap band karne ki koshish mein hai.`,
    ]);
  }
  if (focus === 'situation') {
    const ballsLeft = m.config.overs * 6 - c.legalBalls;
    const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
    if (need !== null && need > 0) return pickFresh('focus-chase', [
      `Jeet ka hisaab ye hai, ${need} run chahiye aur ${ballsLeft} ball haath mein hain. Har dot ball dabav badhayegi.`,
      `Target se ${need} run door, ${ballsLeft} ball baaki. Ek bada over aur match mutthi mein aa sakta hai.`,
    ]);
    return pickFresh('focus-situation', [
      `Run rate ${rr} chal raha hai, ${ballsLeft} ball baaki hain. Aakhri overon mein raftaar badhi to score bada ho sakta hai.`,
      `Match ki surat-e-haal ye hai, run rate ${rr} ka hai. Ek badi partnership ya do bade over, khel badal sakta hai.`,
      `Dono team barabari par khadi hain, agle kuch over match ki disha tay karenge.`,
    ]);
  }
  if (focus === 'shayari') return shayariLine('aam', idx, false).trim()
    || pickFresh('focus-mahaul', [
      `Maidan ka mahaul dekhne layak hai doston, har ball par taaliyan goonj rahi hain.`,
      `Darshakon ka josh badhta ja raha hai, yehi local cricket ki asal shaan hai.`,
    ]);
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
  let line = '';
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 6) line = pickFresh('expert-chhakka', [
    `${main}, ye sirf chhakka nahi tha, ye bowler par seedha hamla tha. ${B} ko ab line badalni hogi, warna ye over bahut mehenga padega.`,
    `Bilkul ${main}, is chhakka shot mein ${S} ne ball ki lambai pehle hi padh li thi. Pitch par shot khelna aasaan lag raha hai, captain ko boundary par suraksha badhani hogi.`,
    `${main}, is chhakka shot se mahaul badal gaya hai. ${B} ke figures ab ${bowlerRuns} run aur ${bowlerWickets} wicket hain, agali ball par dabav unhi par hoga.`,
  ]);
  else if ((c.type === 'run' || c.type === 'noball') && c.runs === 4) line = pickFresh('expert-chauka', [
    `${main}, timing aur placement dono kamaal ke the. Ye chauka batata hai ki pitch batting ke paksh mein hai aur ${S} poori lay mein hain.`,
    `Sahi kaha ${main}, ye chauka hai. ${B} ne thodi si jagah di aur ${S} ne turant sazaa di. Field mein badlaav ki zaroorat saaf dikh rahi hai.`,
    `${main}, ye chauka sirf chaar run nahi hai, ye bowler ke hausle par chot hai. Run rate ${rr} chal raha hai, captain ko field sajana hoga.`,
  ]);
  else if (c.type === 'wicket') {
    const O = plainName(c.outId || c.strikerId);
    line = pickFresh('expert-wicket', [
      `${main}, ye wicket match ka mod ho sakta hai. Naye batsman ko pitch samajhne ka samay chahiye hoga, yahi bowler ke liye mauka hai.`,
      `Bilkul ${main}, ${B} ne sahi samay par safalta dilayi. Unke ${bowlerWickets} wicket ho gaye hain. Ab batting team ko partnership banana hi hoga.`,
      `${main}, yahi woh pal hai jahan match palat sakta hai. Ek aur wicket gira to dabav dugna ho jayega, isliye agle kuch over bahut ahem hain.`,
    ]);
  }
  else if (c.type === 'run' && c.runs === 0) line = pickFresh('expert-dot', [
    `${main}, dot ball ka matlab hai dabav badha. Run rate ${rr} hai, ${S} ko strike ghumane ka raasta dhoondhna hoga, warna bada shot khelne ki majboori galti kara sakti hai.`,
    `Sahi baat ${main}. ${B} ne sahi jagah ball daali. Pitch par sabr hi sabse bada hathiyaar hai, ek galat shot aur wicket ja sakta hai.`,
    `${main}, bowler is samay haavi hai. Har dot ball batting team par bojh badha rahi hai, bada shot khelne ki majboori galti kara sakti hai.`,
  ]);
  else if (c.type === 'wide' || c.type === 'noball') line = pickFresh('expert-extra', [
    `${main}, extra run hamesha mehenga padta hai. ${B} ko apni line aur pair dono par kaabu paana hoga, warna batsman iska poora fayda uthayega.`,
    `Bilkul ${main}, aisi galti match mein bhaari pad sakti hai. Bowler ko shaant reh kar agli ball sahi jagah daalni hogi.`,
    `${main}, discipline yahan sabse badi baat hai. Ek extra ball matlab batsman ko ek aur mauka, aur is pitch par mauka mehenga padta hai.`,
  ]);
  else if (c.type === 'bye' || c.type === 'legbye') line = pickFresh('expert-bye', [
    `${main}, ye chhote run aakhir mein bade saabit hote hain. Fielding team ko keeper aur fielder dono ko chaukanna rehna hoga.`,
    `Sahi kaha ${main}. Bina bat lage run banna bowling team ko khalta hai, har run ki keemat hai is match mein.`,
  ]);
  else line = pickFresh('expert-run', [
    `${main}, strike ghumana is samay samajhdari hai. ${S} ${batRuns} run par hain, partnership ${c.partnershipRuns || 0} run ki ho chuki hai. Yahi jodi match ko aage le ja sakti hai.`,
    `Bilkul ${main}, scoreboard chalta rehna chahiye. Run rate ${rr} hai, aur dono batsman ke beech taal-mel achha dikh raha hai.`,
    `${main}, ye chhote run hi bade score ki neev hote hain. ${B} ko wicket ki talaash hai, lekin batsman abhi shaant khel rahe hain.`,
  ]);
  if (need !== null && need > 0 && ballsLeft > 0 && ballsLeft <= 18)
    line += ` Jeet ke liye ${need} run chahiye aur ${ballsLeft} ball baaki hain, isliye har ball ab final jaisi hai.`;
  // Nafees ka andaaz: kabhi-kabhi muhavara, bade commentator wali shaan ke
  // saath — har baar nahi, sahi pal par, taaki khaas lage
  const expertWho = 1 - mainWho;
  if (expertWho === 1 && Math.random() < 0.4)
    line += ' ' + pickFresh('nafees-muhavara', NAFEES_MUHAVARE);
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
    return pickFresh('prediction-chase', [
      `Prediction: ${need} run, ${ballsLeft} ball, ${rrr} ki raftaar chahiye. ${haal}.`,
      `Jeet ka hisaab: ${need} run, ${ballsLeft} ball. ${rrr} ki raftaar chahiye, ${haal}.`,
      `Prediction: ${ballsLeft} ball mein ${need} run. Is waqt ${haal}.`,
    ]);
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
  return pickFresh('prediction-first', [
    `Prediction: score ${projected} ke aas-paas ja sakta hai. Abhi ${c.teamScore} run, ${c.wicketsDown} wicket.`,
    `Mera andaaz: ${projected} run tak ja sakta hai score. ${ballsLeft} ball baaki hain.`,
    `Prediction: score ${projected} ke aas-paas ruk sakta hai, wicket bache rahe to.`,
  ]);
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
  if (headline) segments.push({ who: mainWho, text: headline.text, energy: headline.energy, headline: true });
  if (prediction) segments.push({ who: expertWho, text: prediction, energy: 'medium' });
  segments.push({ who: mainWho, text: eventText, energy: exciting ? 'high' : 'normal' });
  const sayScore = style => {
    segments.push({ who: 1 - segments[segments.length - 1].who,
      text: scorePictureLine(m, c, style), energy: chaseTense ? 'medium' : 'normal' });
    speechComm.lastScoreIdx = idx;
  };
  const sayExpert = () => segments.push({ who: expertWho,
    text: expertBallLine(m, c, idx, mainWho), energy: exciting ? 'medium' : 'normal' });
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
      if (f) segments.push({ who: expertWho, text: f, energy: 'medium' });
    }
  } else {
    // Aam ball: prediction pehli line mein aa gaya, focus kabhi-kabhi
    // ghumta rahega — khiladi, bowler, partnership, pichhli ball, pitch,
    // shayari. Har ball lambi charcha nahi, flow tez rahega.
    const focus = pickFresh('focus-bag', ['batsman', 'bowler', 'partnership',
      'prevball', 'pitch', 'shayari', 'none', 'none', 'none']);
    if (focus !== 'none') {
      const f = focusLine(m, c, idx, focus);
      if (f) segments.push({ who: Math.random() < 0.7 ? expertWho : mainWho, text: f, energy: 'normal' });
      else if (Math.random() < 0.5) sayExpert();
    } else if (Math.random() < 0.35) {
      sayExpert();
    }
    // Kabhi-kabhi sawaal-jawaab wala andaaz: expert poochhe, mukhya jawab de
    if (segments.length === 1 && Math.random() < 0.3) {
      const q = pickFresh('ball-ask', [
        `${COMMENTATORS[mainWho].short}, is samay match kis ore ja raha hai?`,
        `${COMMENTATORS[mainWho].short}, aapko kya lagta hai, agla over kiske naam rahega?`,
        `${COMMENTATORS[mainWho].short}, pitch par aapki nazar mein sabse badi baat kya hai?`,
      ]);
      const a = focusLine(m, c, idx, pickFresh('focus-bag2', ['situation', 'pitch', 'batsman', 'bowler']))
        || scorePictureLine(m, c, 'short');
      segments.push({ who: expertWho, text: q, energy: 'normal' });
      segments.push({ who: mainWho, text: a, energy: 'normal' });
      if (/^Score|^Scoreboard|^Team |^Haalat|^Poori tasveer/.test(a)) speechComm.lastScoreIdx = idx;
    }
  }
  return segments.filter(x => x.text && x.text.trim());
}

