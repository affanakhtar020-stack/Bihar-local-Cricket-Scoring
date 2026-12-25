// Bihar Local Cricket Scoring — scoring engine (pure, testable, server-authoritative)
// Event types: {type:'run',runs:0..7} {type:'wide',runs:extra bhaag kar liye}
// {type:'noball',runs:batRuns} {type:'bye'|'legbye',runs:1..4}
// {type:'wicket',kind,runs?,outPlayerId?,fielderId?} — runout mein kaun out (striker/non-striker),
//   kitne run bane, kisne catch/runout kiya (fielderId) scorecard mein dikhta hai
// {type:'new_batsman',playerId} {type:'new_bowler',playerId} {type:'start_innings',...} handled by config.
// {type:'retired',playerId,kind:'hurt'|'out'} — hurt wala baad mein wapas aa sakta hai, out wala wicket gina jayega.
// {type:'rain',newOvers} — baarish par overs kam, dusri innings mein saada hisaab se naya target.
// run/noball event mein zone:0..7 (Wagon Wheel ki disha) bhi aa sakta hai.
// wicket event mein fielderName (substitute fielder ka naam) bhi aa sakta hai.

export function newInnings(battingTeam, bowlingTeam, strikerId, nonStrikerId, bowlerId, opts = {}) {
  return {
    battingTeam, bowlingTeam, runs: 0, wickets: 0, legalBalls: 0,
    phase: opts.phase || 'main', superRound: opts.superRound || 0, superPart: opts.superPart || 0,
    maxBalls: opts.maxBalls || null, maxWickets: opts.maxWickets ?? null,
    strikerId, nonStrikerId, bowlerId, prevBowlerId: null,
    batting: {}, bowling: {}, extras: { wide: 0, noball: 0, bye: 0, legbye: 0 },
    fallOfWickets: [], overBalls: [], lastOverBalls: [], freeHit: false,
    needBatsman: false, needBatsmanEnd: 'striker', needBowler: false, complete: false, partnership: { runs: 0, balls: 0 },
    // Pair Cricket: jodi ka number, jodi kab shuru hui, agli jodi chahiye ya nahi
    pairIndex: 0, pairStartBall: 0, needPair: false, declared: false, followOn: false,
    overRunsList: [], currentOverRuns: 0,
  };
}
function bat(inn, id) { return inn.batting[id] ??= { runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: '', batting: true, retiredHurt: false, wagon: {} }; }
function bowl(inn, id) { return inn.bowling[id] ??= { balls: 0, maidens: 0, runs: 0, wickets: 0, overRuns: 0 }; }
export function oversText(legalBalls) { return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`; }

export function maxBallsFor(cfg) {
  if (cfg.matchType === 'hundred') return 100;
  if (cfg.matchType === 'pair') return (cfg.playersPerTeam / 2) * cfg.overs * 6; // overs = har jodi ke overs
  return cfg.overs * 6; // limited / box / test (test mein ek innings ki overs hadd)
}
export function initState(cfg) {
  const inn = newInnings(cfg.battingFirst, cfg.battingFirst === 'A' ? 'B' : 'A',
    cfg.openers[0], cfg.openers[1], cfg.firstBowler, { maxBalls: maxBallsFor(cfg) });
  bat(inn, cfg.openers[0]); bat(inn, cfg.openers[1]); bowl(inn, cfg.firstBowler);
  return { innings: [inn], current: 0, status: 'live', result: '', winner: null, motm: null, target: null, superTarget: null, superRound: 0, commentary: [],
    matchType: cfg.matchType || 'limited', draw: false, followOnTaken: false };
}

function cfgTypeOf(state) { return state.matchType || 'limited'; }
function swap(inn) { [inn.strikerId, inn.nonStrikerId] = [inn.nonStrikerId, inn.strikerId]; }
export function inningsTarget(state, inn = state.innings[state.current]) {
  if (!inn) return null;
  if (inn.phase === 'super') return inn.superPart === 2 ? state.superTarget : null;
  if (cfgTypeOf(state) === 'test') return state.current === 3 ? state.target : null;
  if (cfgTypeOf(state) === 'pair') return null; // Pair mein dusri team poore overs khelti hai
  return state.current === 1 ? state.target : null;
}
function commentaryText(ev, strikerId, bowlerId, inn, teamRuns, cfg) {
  const S = strikerId, B = bowlerId;
  if (ev.type === 'run') {
    if (ev.runs === 0) return `${B} ki ball, ${S} ne roka — dot ball.`;
    if (ev.runs === 4) return `CHAUKA! ${S} ne ${B} ko chauka maara!`;
    if (ev.runs === 6) return `CHHAKKA! ${S} ne ${B} ko lamba chhakka maara!`;
    return `${B} ki ball par ${S} ne ${ev.runs} run liya.`;
  }
  if (ev.type === 'wide') return ev.runs > 0
    ? `Wide ball! Bhaag kar ${ev.runs} run aur bane, kul ${teamRuns} run.`
    : teamRuns > 0 ? `Wide ball, ${teamRuns} run mila.`
    : `Wide ball! Is match ke niyam se wide ka run nahi mila.`;
  if (ev.type === 'noball') {
    const fh = cfg && cfg.rules && cfg.rules.freeHit ? ' Agli ball Free Hit hogi.' : '';
    return ev.runs === 4 ? `No Ball aur CHAUKA! ${S} ne chauka maara, kul ${teamRuns} run.${fh}`
      : ev.runs === 6 ? `No Ball aur CHHAKKA! ${S} ne chhakka maara, kul ${teamRuns} run.${fh}`
      : ev.runs > 0 ? `No Ball! ${S} ne bat se ${ev.runs} run liya, kul ${teamRuns} run.${fh}`
      : `No Ball!${fh || ' Bowler ko line sudharni hogi.'}`;
  }
  if (ev.type === 'bye') return `Bye ke ${ev.runs} run, ball keeper ke paas se nikli.`;
  if (ev.type === 'legbye') return `Leg Bye ke ${ev.runs} run.`;
  if (ev.type === 'wicket') {
    const outId = ev.kind === 'runout' && ev.outPlayerId ? ev.outPlayerId : S;
    const base =
      ev.kind === 'bowled' ? `WICKET! ${B} ne ${outId} ko bowled kar diya!` :
      ev.kind === 'caught' ? `WICKET! ${outId} catch out${ev.fielderId ? `, catch ${ev.fielderId} ne liya` : ev.fielderName ? `, catch substitute fielder ${ev.fielderName} ne liya` : ''}, bowler ${B}!` :
      ev.kind === 'lbw' ? `WICKET! ${outId} LBW out, bowler ${B}!` :
      ev.kind === 'stumped' ? `WICKET! ${outId} stump out${ev.fielderId ? `, keeper ${ev.fielderId}` : ev.fielderName ? `, keeper substitute ${ev.fielderName}` : ''}, bowler ${B}!` :
      ev.kind === 'hitwicket' ? `WICKET! ${outId} hit wicket out!` :
      `WICKET! ${outId} run out${ev.fielderId ? `, ${ev.fielderId} ne kiya` : ev.fielderName ? `, substitute fielder ${ev.fielderName} ne kiya` : ''}!`;
    const pairNote = cfg && cfg.matchType === 'pair' ? ' Pair Cricket mein out hone par 5 run kat gaye, khiladi crease par hi rahega.' : '';
    return (ev.runs > 0 ? base + ` Usse pehle ${ev.runs} run bane.` : base) + pairNote;
  }
  return '';
}
function label(ev) {
  if (ev.type === 'wide') return ev.runs > 0 ? `Wd+${ev.runs}` : 'Wd';
  if (ev.type === 'noball') return ev.runs > 0 ? `Nb+${ev.runs}` : 'Nb';
  if (ev.type === 'wicket') return ev.runs > 0 ? `${ev.runs}W` : 'W';
  if (ev.type === 'bye') return `${ev.runs}B`;
  if (ev.type === 'legbye') return `${ev.runs}Lb`;
  return String(ev.runs);
}

export function applyEvent(state, cfg, ev) {
  if (state.status === 'complete') throw new Error('Match khatam ho chuka hai');
  const inn = state.innings[state.current];
  const maxBalls = inn.maxBalls || cfg.maxBallsPerInnings || cfg.overs * 6;
  const teamSize = cfg.playersPerTeam;

  if (ev.type === 'new_pair') {
    if (cfg.matchType !== 'pair') throw new Error('Nayi jodi sirf Pair Cricket mein aati hai');
    if (!inn.needPair) throw new Error('Abhi nayi jodi nahi chahiye');
    const ids = ev.playerIds || [];
    const squad = inn.battingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
    if (!Array.isArray(ids) || ids.length !== 2 || ids[0] === ids[1] || !ids.every(id => squad.includes(id)))
      throw new Error('Batting team ki do alag khiladiyon ki jodi chuno');
    if (ids.some(id => inn.batting[id])) throw new Error('Ye khiladi pehle wali jodi mein khel chuka hai — nayi jodi mein naye khiladi chuno');
    inn.strikerId = ids[0]; inn.nonStrikerId = ids[1];
    bat(inn, ids[0]); bat(inn, ids[1]);
    inn.pairIndex++; inn.pairStartBall = inn.legalBalls; inn.needPair = false;
    inn.partnership = { runs: 0, balls: 0 };
    inn.needBowler = true; // nayi jodi ke saath naya over, naya bowler
    state.commentary.push({ innings: state.current, ball: oversText(inn.legalBalls),
      text: `Nayi jodi crease par aayi — jodi number ${inn.pairIndex + 1}.`,
      score: `${inn.runs}/${inn.wickets}`, type: 'new_pair', runs: 0, teamRuns: 0, kind: '',
      strikerId: inn.strikerId, bowlerId: inn.bowlerId, outId: null,
      legalBalls: inn.legalBalls, teamScore: inn.runs, wicketsDown: inn.wickets,
      phase: 'main', maxBalls, target: null });
    return state;
  }
  if (ev.type === 'declare') {
    if (cfg.matchType !== 'test') throw new Error('Declare sirf Test Match mein hota hai');
    if (inn.complete) throw new Error('Innings khatam hai');
    if (inn.legalBalls === 0) throw new Error('Pehle kuch ball kheli jayein, phir declare karo');
    inn.declared = true;
    state.commentary.push({ innings: state.current, ball: oversText(inn.legalBalls),
      text: `${inn.battingTeam === 'A' ? cfg.teamA : cfg.teamB} ne innings declare kar di — score ${inn.runs}/${inn.wickets}.`,
      score: `${inn.runs}/${inn.wickets}`, type: 'declare', runs: 0, teamRuns: 0, kind: '',
      strikerId: inn.strikerId, bowlerId: inn.bowlerId, outId: null,
      legalBalls: inn.legalBalls, teamScore: inn.runs, wicketsDown: inn.wickets,
      phase: 'main', maxBalls, target: inningsTarget(state, inn) });
    finishInnings(state, cfg);
    return state;
  }
  if (ev.type === 'new_batsman') {
    if (!inn.needBatsman) throw new Error('Abhi naya batsman nahi chahiye');
    if (inn.batting[ev.playerId]?.out) throw new Error('Ye khiladi out ho chuka hai');
    if (ev.playerId === inn.strikerId || ev.playerId === inn.nonStrikerId) {
      const crease = inn.batting[ev.playerId];
      if (!crease?.retiredHurt) throw new Error('Ye khiladi pehle se crease par hai');
    }
    // Naya batsman out hue khiladi ke end par aayega (runout non-striker ka bhi ho sakta hai)
    if (inn.needBatsmanEnd === 'nonStriker') inn.nonStrikerId = ev.playerId;
    else inn.strikerId = ev.playerId;
    const nb = bat(inn, ev.playerId);
    nb.retiredHurt = false; nb.batting = true; nb.howOut = '';
    inn.needBatsman = false;
    return state;
  }
  if (ev.type === 'new_bowler') {
    if (!inn.needBowler) throw new Error('Abhi naya bowler nahi chahiye');
    if (ev.playerId === inn.prevBowlerId) throw new Error('Ek bowler lagatar do over nahi daal sakta');
    if (inn.phase !== 'super' && cfg.oversPerBowler > 0
        && (inn.bowling[ev.playerId]?.balls || 0) >= cfg.oversPerBowler * 6)
      throw new Error(`Is bowler ke ${cfg.oversPerBowler} over poore ho gaye hain — dusra bowler chuno`);
    inn.bowlerId = ev.playerId; bowl(inn, ev.playerId); inn.needBowler = false;
    return state;
  }
  // Baarish — overs kam karo. Dusri innings mein saada hisaab:
  // naya target = pehli innings ke run x (naye overs / kul overs) + 1 (official DLS nahi)
  if (ev.type === 'rain') {
    if (inn.phase === 'super') throw new Error('Super Over mein baarish ka hisaab nahi lagega');
    if (cfg.matchType === 'hundred') throw new Error('The Hundred mein baarish par overs kam nahi hote — 100 ball pakki hai');
    if (cfg.matchType === 'pair' || cfg.matchType === 'test') throw new Error('Pair/Test match mein baarish par overs kam wala hisaab nahi lagega');
    const newOvers = Math.round(Number(ev.newOvers));
    if (!Number.isInteger(newOvers) || newOvers < 1 || newOvers >= cfg.overs)
      throw new Error(`Baarish ke baad overs 1 se ${cfg.overs - 1} ke beech rakho`);
    if (newOvers * 6 < inn.legalBalls) throw new Error('Itne over to ho chuke hain, isse zyada overs rakho');
    inn.maxBalls = newOvers * 6;
    state.rainOvers = newOvers;
    if (state.current === 1) {
      const first = state.innings[0];
      state.target = Math.floor(first.runs * newOvers / cfg.overs) + 1;
      state.rainTarget = state.target;
    }
    state.commentary.push({ innings: state.current,
      ball: `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}`,
      text: state.current === 1
        ? `Baarish ki wajah se match ${newOvers} over ka ho gaya — saada hisaab se naya target ${state.target} run hai.`
        : `Baarish ki wajah se match ${newOvers} over ka ho gaya hai.`,
      score: `${inn.runs}/${inn.wickets}`, type: 'rain', runs: 0, teamRuns: 0, kind: '',
      strikerId: inn.strikerId, bowlerId: inn.bowlerId, outId: null,
      legalBalls: inn.legalBalls, teamScore: inn.runs, wicketsDown: inn.wickets,
      phase: inn.phase || 'main', maxBalls: inn.maxBalls, target: inningsTarget(state, inn) });
    const chaseT = inningsTarget(state, inn);
    if (inn.legalBalls >= inn.maxBalls || (chaseT && inn.runs >= chaseT)) finishInnings(state, cfg);
    return state;
  }

  if (inn.needPair) throw new Error('Pehle nayi jodi chuno');
  if (inn.needBatsman) throw new Error('Pehle naya batsman chuno');
  if (inn.needBowler) throw new Error('Pehle naya bowler chuno');
  if (inn.complete) throw new Error('Innings khatam hai');

  // Retired Hurt / Retired Out — ball nahi gini jati, wicket sirf retired out par
  if (ev.type === 'retired') {
    if (inn.phase === 'super') throw new Error('Super Over mein retired nahi ho sakta');
    if (cfg.matchType === 'pair') throw new Error('Pair Cricket mein retired nahi hota — jodi apne overs poore khelegi');
    if (ev.playerId !== inn.strikerId && ev.playerId !== inn.nonStrikerId)
      throw new Error('Retired hone wala khiladi crease par nahi hai');
    const rb = bat(inn, ev.playerId);
    if (rb.out) throw new Error('Ye khiladi out ho chuka hai');
    const kind = ev.kind === 'out' ? 'out' : 'hurt';
    rb.batting = false;
    if (kind === 'out') {
      rb.out = true; rb.howOut = 'retired out'; inn.wickets++;
      inn.fallOfWickets.push({ wicket: inn.wickets, runs: inn.runs, playerId: ev.playerId, over: oversText(inn.legalBalls) });
    } else {
      rb.retiredHurt = true; rb.howOut = 'retired hurt';
    }
    inn.partnership = { runs: 0, balls: 0 };
    state.commentary.push({ innings: state.current,
      ball: `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}`,
      text: kind === 'out' ? `${ev.playerId} retired out ho gaya.` : `${ev.playerId} chot ki wajah se retired hurt — maidan chhod kar gaya, theek ho to wapas aa sakta hai.`,
      score: `${inn.runs}/${inn.wickets}`, type: 'retired', runs: 0, teamRuns: 0, kind,
      strikerId: inn.strikerId, bowlerId: inn.bowlerId, outId: kind === 'out' ? ev.playerId : null,
      legalBalls: inn.legalBalls, teamScore: inn.runs, wicketsDown: inn.wickets,
      phase: inn.phase || 'main', maxBalls, target: inningsTarget(state, inn) });
    const allOutR = inn.wickets >= (inn.maxWickets ?? (teamSize - 1));
    if (allOutR) { finishInnings(state, cfg); return state; }
    inn.needBatsman = true;
    inn.needBatsmanEnd = ev.playerId === inn.nonStrikerId ? 'nonStriker' : 'striker';
    return state;
  }

  const striker = bat(inn, inn.strikerId), bowler = bowl(inn, inn.bowlerId);
  const wasFreeHit = inn.freeHit;
  const ballStrikerId = inn.strikerId, ballBowlerId = inn.bowlerId, legalBefore = inn.legalBalls;
  let legal = true, teamRuns = 0, batRuns = 0, crossRuns = 0;

  if (ev.type === 'run') {
    batRuns = teamRuns = crossRuns = ev.runs;
    striker.balls++; bowler.balls++;
    if (ev.runs === 4) striker.fours++;
    if (ev.runs === 6) striker.sixes++;
  } else if (ev.type === 'wide') {
    legal = false;
    const wideRun = cfg.rules.wideRun ? 1 : 0;
    teamRuns = wideRun + (ev.runs || 0); crossRuns = ev.runs || 0;
    inn.extras.wide += teamRuns;
  } else if (ev.type === 'noball') {
    legal = false;
    const nbRun = cfg.rules.noBallRun ? 1 : 0;
    batRuns = ev.runs || 0; teamRuns = nbRun + batRuns; crossRuns = batRuns;
    inn.extras.noball += nbRun;
    striker.balls++;
    if (batRuns === 4) striker.fours++;
    if (batRuns === 6) striker.sixes++;
    if (cfg.rules.freeHit) inn.freeHit = true;
  } else if (ev.type === 'bye' || ev.type === 'legbye') {
    if (ev.type === 'bye' && !cfg.rules.bye) throw new Error('Is match mein Bye ka niyam nahi hai');
    teamRuns = crossRuns = ev.runs;
    inn.extras[ev.type] += ev.runs;
    striker.balls++; bowler.balls++;
  } else if (ev.type === 'wicket') {
    if (wasFreeHit && ev.kind !== 'runout') throw new Error('Free Hit par sirf Run Out ho sakta hai');
    batRuns = teamRuns = crossRuns = ev.runs || 0;
    striker.balls++; bowler.balls++;
    inn.wickets++;
    // Run out mein non-striker bhi out ho sakta hai; baaki wicket striker ke hote hain
    const outId = ev.kind === 'runout' && ev.outPlayerId ? ev.outPlayerId : inn.strikerId;
    if (outId !== inn.strikerId && outId !== inn.nonStrikerId) throw new Error('Out hone wala khiladi crease par nahi hai');
    const outBat = bat(inn, outId);
    if (cfg.matchType === 'pair') {
      // Pair Cricket ka pakka niyam: out hone par khiladi crease par rehta hai,
      // team ke 5 run kat jate hain, aur dono batter chhor badal lete hain.
      outBat.dismissals = (outBat.dismissals || 0) + 1;
      outBat.howOut = 'pair out (5 run kate)';
      inn.pairPenalty = (inn.pairPenalty || 0) + 5;
    } else {
      outBat.out = true; outBat.batting = false;
    }
    const fielder = ev.fielderId || null;
    const subName = !fielder && ev.fielderName ? String(ev.fielderName).slice(0, 40) : null;
    outBat.howOut =
      ev.kind === 'bowled' ? `b ${inn.bowlerId}` :
      ev.kind === 'caught' ? (fielder ? `c ${fielder} b ${inn.bowlerId}` : subName ? `c sub (${subName}) b ${inn.bowlerId}` : `c & b ${inn.bowlerId}`) :
      ev.kind === 'stumped' ? (fielder ? `st ${fielder} b ${inn.bowlerId}` : subName ? `st sub (${subName}) b ${inn.bowlerId}` : `st b ${inn.bowlerId}`) :
      ev.kind === 'lbw' ? `lbw b ${inn.bowlerId}` :
      ev.kind === 'hitwicket' ? `hit wicket b ${inn.bowlerId}` :
      ev.kind === 'runout' ? (fielder ? `run out (${fielder})` : subName ? `run out (sub ${subName})` : 'run out') : ev.kind;
    outBat.fielderId = fielder;
    if (subName) outBat.subFielder = subName;
    if (ev.kind !== 'runout') bowler.wickets++;
    inn.fallOfWickets.push({ wicket: inn.wickets, runs: inn.runs + teamRuns - (cfg.matchType === 'pair' ? 5 : 0), playerId: outId, over: oversText(inn.legalBalls + 1) });
    inn.partnership = { runs: 0, balls: 0 };
    inn._outId = outId;
  } else throw new Error('Galat event');

  striker.runs += batRuns;
  if (Number.isInteger(ev.zone) && ev.zone >= 0 && ev.zone <= 7 && batRuns > 0) {
    striker.wagon ??= {};
    const z = striker.wagon[ev.zone] ??= { runs: 0, balls: 0 };
    z.runs += batRuns; z.balls++;
  }
  inn.runs += teamRuns;
  if (cfg.matchType === 'pair' && ev.type === 'wicket') inn.runs -= 5; // Pair: har wicket par 5 run kate
  bowler.runs += (ev.type === 'bye' || ev.type === 'legbye') ? 0 : teamRuns;
  bowler.overRuns += (ev.type === 'bye' || ev.type === 'legbye') ? 0 : teamRuns;
  if (legal) { inn.legalBalls++; inn.partnership.balls++; }
  inn.partnership.runs += teamRuns;
  inn.overBalls.push(label(ev));
  if (ev.type !== 'noball' && legal) inn.freeHit = false;
  if (crossRuns % 2 === 1) swap(inn);

  const allOut = cfg.matchType === 'pair' ? false : inn.wickets >= (inn.maxWickets ?? (teamSize - 1));
  const oversDone = inn.legalBalls >= maxBalls;
  const chaseTarget = inningsTarget(state, inn);
  const chased = !!chaseTarget && inn.runs >= chaseTarget;

  if (ev.type === 'wicket' && cfg.matchType === 'pair' && !oversDone) {
    // Pair niyam: out ke baad batter chhor badalte hain (run ke cross ke upar ek aur badlav)
    // taaki dusra batter agli ball khele. Over ki aakhri ball ho to over badalne
    // wala swap hi kaam karega, isliye wahan alag se nahi badalte.
    if (!(legal && inn.legalBalls % 6 === 0)) swap(inn);
  }
  if (ev.type === 'wicket' && cfg.matchType !== 'pair' && !allOut && !oversDone && !chased) {
    inn.needBatsman = true;
    // Run ke baad out khiladi jis end par hai, naya batsman wahi aayega
    inn.needBatsmanEnd = inn._outId === inn.nonStrikerId ? 'nonStriker' : 'striker';
  }
  delete inn._outId;

  inn.currentOverRuns += teamRuns;
  // Ball-by-ball commentary (naam ID se hai, frontend naam laga deta hai).
  // Bolti commentary ke liye ball ki poori detail bhi rakho — frontend isi se
  // professional jumle banata hai (khiladi ka naam, tareef, bowler/batter charcha).
  const overEnd = legal && inn.legalBalls % 6 === 0;
  state.commentary.push({ innings: state.current,
    ball: `${Math.floor(legalBefore / 6)}.${legalBefore % 6 + 1}`,
    text: commentaryText(ev, ballStrikerId, ballBowlerId, inn, teamRuns, cfg),
    score: `${inn.runs}/${inn.wickets}`,
    type: ev.type, runs: ev.runs || 0, teamRuns, kind: ev.kind || '',
    strikerId: ballStrikerId, bowlerId: ballBowlerId,
    outId: ev.type === 'wicket' ? (ev.kind === 'runout' && ev.outPlayerId ? ev.outPlayerId : ballStrikerId) : null,
    // Out hue khiladi ke apne run/ball (run-out mein non-striker bhi ho sakta hai,
    // isliye striker ke number se alag rakho taaki commentary galat number na bole)
    outRuns: ev.type === 'wicket' ? (inn.batting[ev.kind === 'runout' && ev.outPlayerId ? ev.outPlayerId : ballStrikerId] || {}).runs ?? null : null,
    outBalls: ev.type === 'wicket' ? (inn.batting[ev.kind === 'runout' && ev.outPlayerId ? ev.outPlayerId : ballStrikerId] || {}).balls ?? null : null,
    fielderId: ev.fielderId || null, fielderName: ev.fielderName || null,
    zone: Number.isInteger(ev.zone) ? ev.zone : null, freeHit: wasFreeHit,
    overEnd, overRuns: overEnd ? inn.currentOverRuns : null,
    legalBalls: inn.legalBalls, teamScore: inn.runs, wicketsDown: inn.wickets,
    strikerRuns: striker.runs, strikerBalls: striker.balls,
    bowlerRuns: bowler.runs, bowlerWickets: bowler.wickets, bowlerBalls: bowler.balls,
    // Dusre chhor wala batsman bhi record mein rakho — radio commentary har ball
    // ke baad dono batsman ke run bolti hai, sunne wale ko score dekhna na pade
    partnerId: ballStrikerId === inn.strikerId ? inn.nonStrikerId : inn.strikerId,
    partnerRuns: (inn.batting[ballStrikerId === inn.strikerId ? inn.nonStrikerId : inn.strikerId] || {}).runs ?? null,
    partnerBalls: (inn.batting[ballStrikerId === inn.strikerId ? inn.nonStrikerId : inn.strikerId] || {}).balls ?? null,
    partnershipRuns: inn.partnership.runs,
    phase: inn.phase || 'main', superRound: inn.superRound || 0, superPart: inn.superPart || 0,
    maxBalls, target: chaseTarget });
  if (legal && inn.legalBalls % 6 === 0) {
    inn.overRunsList.push(inn.currentOverRuns);
    inn.currentOverRuns = 0;
  }
  if (legal && inn.legalBalls % 6 === 0 && !oversDone && !allOut && !chased) {
    if (bowler.overRuns === 0) bowler.maidens++;
    bowler.overRuns = 0;
    inn.lastOverBalls = inn.overBalls; inn.overBalls = [];
    inn.prevBowlerId = inn.bowlerId;
    swap(inn);
    if (inn.needBatsman) inn.needBatsmanEnd = inn.needBatsmanEnd === 'striker' ? 'nonStriker' : 'striker';
    // Pair: jodi ke overs poore hue to nayi jodi aayegi (bowler uske baad chunega)
    if (cfg.matchType === 'pair' && inn.legalBalls - inn.pairStartBall >= cfg.overs * 6) inn.needPair = true;
    else inn.needBowler = true;
  }

  if (allOut || oversDone || chased) finishInnings(state, cfg);
  return state;
}

function finishInnings(state, cfg) {
  const inn = state.innings[state.current];
  inn.complete = true; inn.needBatsman = false; inn.needBowler = false;
  const name = t => t === 'A' ? cfg.teamA : cfg.teamB;
  if (inn.phase === 'super') {
    if (inn.superPart === 1) {
      state.superTarget = inn.runs + 1;
      state.status = 'super_over_break';
      state.result = `Super Over mein ${name(inn.battingTeam)} ne ${inn.runs} run banaye — ${name(inn.bowlingTeam)} ko jeet ke liye ${state.superTarget} run chahiye`;
      return;
    }
    const firstSuper = state.innings[state.current - 1];
    if (inn.runs > firstSuper.runs) {
      state.winner = inn.battingTeam;
      state.result = `Match Tie ke baad ${name(inn.battingTeam)} Super Over mein jeeta`;
      state.status = 'complete';
    } else if (inn.runs < firstSuper.runs) {
      state.winner = firstSuper.battingTeam;
      state.result = `Match Tie ke baad ${name(firstSuper.battingTeam)} Super Over mein jeeta`;
      state.status = 'complete';
    } else {
      state.superRound = (state.superRound || inn.superRound || 1) + 1;
      state.superTarget = null;
      state.winner = null;
      state.status = 'super_over';
      state.result = `Super Over bhi Tie ho gaya — ek aur Super Over hoga`;
      return;
    }
    state.motm = pickMotm(state, cfg);
    return;
  }
  if (cfg.matchType === 'pair') {
    inn.needPair = false;
    if (state.current === 0) {
      state.status = 'innings_break';
      state.result = `${name(inn.battingTeam)} ka score ${inn.runs} run (${inn.wickets} wicket par 5-5 run kate) — ${name(inn.bowlingTeam)} ko jeet ke liye ${inn.runs + 1} run chahiye, lekin Pair niyam se poore overs khelne honge`;
    } else {
      const first = state.innings[0];
      if (inn.runs > first.runs) {
        state.winner = inn.battingTeam;
        state.result = `${name(inn.battingTeam)} Pair Cricket mein ${inn.runs - first.runs} run se jeeta`;
      } else if (inn.runs < first.runs) {
        state.winner = first.battingTeam;
        state.result = `${name(first.battingTeam)} Pair Cricket mein ${first.runs - inn.runs} run se jeeta`;
      } else {
        state.winner = 'tie'; state.draw = true;
        state.result = 'Pair Cricket match Tie ho gaya — dono team ke run barabar';
      }
      state.status = 'complete';
      state.motm = pickMotm(state, cfg);
    }
    return;
  }
  if (cfg.matchType === 'test') { finishTestInnings(state, cfg); return; }
  if (state.current === 0) {
    state.target = state.rainOvers
      ? Math.floor(inn.runs * state.rainOvers / cfg.overs) + 1
      : inn.runs + 1;
    state.status = 'innings_break';
  } else {
    const first = state.innings[0], second = state.innings[1];
    if (second.runs >= state.target) {
      const wktsLeft = cfg.playersPerTeam - 1 - second.wickets;
      state.result = `${name(second.battingTeam)} ${wktsLeft} wicket se jeeta`;
      state.winner = second.battingTeam;
      state.status = 'complete';
      state.motm = pickMotm(state, cfg);
    } else if (second.runs === first.runs) {
      state.result = 'Match Tie ho gaya — faisla Super Over se hoga';
      state.winner = null;
      state.superRound = 1;
      state.superTarget = null;
      state.status = 'super_over';
    } else {
      state.result = `${name(first.battingTeam)} ${first.runs - second.runs} run se jeeta`;
      state.winner = first.battingTeam;
      state.status = 'complete';
      state.motm = pickMotm(state, cfg);
    }
  }
}

function testTotals(state) {
  const totals = { A: 0, B: 0 };
  for (const inn of state.innings) if ((inn.phase || 'main') === 'main') totals[inn.battingTeam] += inn.runs;
  return totals;
}
function finishTestInnings(state, cfg) {
  const inn = state.innings[state.current];
  const name = t => t === 'A' ? cfg.teamA : cfg.teamB;
  const totals = testTotals(state);
  const idx = state.current; // 0,1,2,3
  const complete = (winner, result) => {
    state.winner = winner; state.result = result; state.status = 'complete';
    state.motm = pickMotm(state, cfg);
  };
  if (idx === 0) {
    state.status = 'innings_break';
    state.result = `${name(inn.battingTeam)} ki pehli innings ${inn.runs}/${inn.wickets}${inn.declared ? ' declare' : ''} — ab ${name(inn.bowlingTeam)} ki pehli innings`;
    return;
  }
  if (idx === 1) {
    const first = state.innings[0];
    const lead = first.runs - inn.runs; // pehle batting wali team ki badhat
    const followOnLead = cfg.followOnLead || 200;
    state.followOnAvailable = lead >= followOnLead;
    state.status = 'innings_break';
    state.result = state.followOnAvailable
      ? `${name(inn.battingTeam)} ${lead} run peeche hai — ${name(first.battingTeam)} follow-on de sakti hai (badhat ${lead}, follow-on hadd ${followOnLead})`
      : `${name(first.battingTeam)} ko ${Math.abs(lead)} run ki ${lead >= 0 ? 'badhat' : 'peeche'} hai — ab ${name(first.battingTeam)} ki dusri innings`;
    if (lead < 0) state.result = `${name(inn.battingTeam)} ko ${-lead} run ki badhat hai — ab ${name(first.battingTeam)} ki dusri innings`;
    return;
  }
  if (idx === 2) {
    // Teesri innings ke baad: agar batting team kul mein peeche/barabar aur all-out/declare
    // ho gayi aur follow-on wali haalat hai to innings se haar ho sakti hai.
    const other = inn.battingTeam === 'A' ? 'B' : 'A';
    if (totals[inn.battingTeam] < totals[other]) {
      complete(other, `${name(other)} Test Match innings aur ${totals[other] - totals[inn.battingTeam]} run se jeeta`);
      return;
    }
    if (totals[inn.battingTeam] === totals[other]) {
      // Barabar — dusri team ko 1 run chahiye, chauthi innings hogi
      state.target = 1;
      state.status = 'innings_break';
      state.result = `Score barabar hai — ${name(other)} ko jeet ke liye sirf 1 run chahiye`;
      return;
    }
    state.target = totals[inn.battingTeam] - totals[other] + 1;
    state.status = 'innings_break';
    state.result = `${name(other)} ko jeet ke liye ${state.target} run chahiye — chauthi innings shuru hogi`;
    return;
  }
  // Chauthi innings khatam (all-out / overs hadd / declare)
  const other = inn.battingTeam === 'A' ? 'B' : 'A';
  if (totals[inn.battingTeam] > totals[other]) {
    const wktsLeft = cfg.playersPerTeam - 1 - inn.wickets;
    complete(inn.battingTeam, `${name(inn.battingTeam)} Test Match ${wktsLeft} wicket se jeeta`);
  } else if (totals[inn.battingTeam] === totals[other]) {
    state.draw = true;
    complete('tie', 'Test Match Tie ho gaya — dono team ke kul run barabar');
  } else if (inn.wickets >= cfg.playersPerTeam - 1 || inn.declared) {
    complete(other, `${name(other)} Test Match ${totals[other] - totals[inn.battingTeam]} run se jeeta`);
  } else {
    state.draw = true;
    complete('tie', `Test Match Draw ho gaya — ${name(inn.battingTeam)} ${totals[other] - totals[inn.battingTeam] + 1} run peeche thi lekin overs ki hadd khatam ho gayi`);
  }
}

// Test: agli innings shuru karo. Follow-on sirf dusri innings ke baad, jab badhat
// hadd ke barabar/zyada ho aur pehle batting wali team follow-on chune.
export function startNextInnings(state, cfg, openers, firstBowler, opts = {}) {
  if (cfg.matchType !== 'test') throw new Error('Agli innings wala raasta sirf Test Match ke liye hai');
  if (state.status !== 'innings_break') throw new Error('Pichhli innings abhi khatam nahi hui');
  const prev = state.innings[state.current];
  let battingTeam;
  if (state.current === 1 && opts.followOn) {
    if (!state.followOnAvailable) throw new Error(`Follow-on nahi mil sakta — badhat ${cfg.followOnLead || 200} run se kam hai`);
    battingTeam = prev.battingTeam; // wahi team dobara batting (follow-on)
    state.followOnTaken = true;
  } else {
    battingTeam = prev.bowlingTeam;
  }
  const bowlingTeam = battingTeam === 'A' ? 'B' : 'A';
  const inn = newInnings(battingTeam, bowlingTeam, openers[0], openers[1], firstBowler,
    { maxBalls: maxBallsFor(cfg) });
  if (state.current === 1 && opts.followOn) inn.followOn = true;
  bat(inn, openers[0]); bat(inn, openers[1]); bowl(inn, firstBowler);
  state.innings.push(inn);
  state.current = state.innings.length - 1;
  state.status = 'live';
  state.followOnAvailable = false;
  const name = t => t === 'A' ? cfg.teamA : cfg.teamB;
  state.result = state.current === 3
    ? `${name(battingTeam)} ko jeet ke liye ${state.target} run chahiye`
    : `${name(battingTeam)} ki ${state.current === 1 ? 'pehli' : 'dusri'} innings${inn.followOn ? ' (follow-on)' : ''} shuru`;
  return state;
}

export function startSecondInnings(state, cfg, openers, firstBowler) {
  if (state.status !== 'innings_break') throw new Error('Pehli innings abhi khatam nahi hui');
  const first = state.innings[0];
  const inn = newInnings(first.bowlingTeam, first.battingTeam, openers[0], openers[1], firstBowler,
    state.rainOvers ? { maxBalls: state.rainOvers * 6 } : { maxBalls: maxBallsFor(cfg) });
  if (state.rainOvers) state.target = Math.floor(first.runs * state.rainOvers / cfg.overs) + 1;
  bat(inn, openers[0]); bat(inn, openers[1]); bowl(inn, firstBowler);
  state.innings.push(inn); state.current = 1; state.status = 'live';
  return state;
}

export function startSuperOver(state, cfg, openers, firstBowler) {
  if (state.status !== 'super_over' && state.status !== 'super_over_break')
    throw new Error('Abhi Super Over shuru nahi ho sakta');
  const prev = state.innings[state.current];
  let battingTeam, superPart;
  if (state.status === 'super_over_break') {
    battingTeam = prev.bowlingTeam;
    superPart = 2;
  } else {
    // Pehle Super Over mein dusri innings wali team pehle batting karti hai.
    // Dobara Super Over ho to pichhle Super Over mein dusri batting karne wali team pehle aati hai.
    battingTeam = prev.phase === 'super' ? prev.battingTeam : prev.battingTeam;
    superPart = 1;
    state.superRound = state.superRound || 1;
  }
  const bowlingTeam = battingTeam === 'A' ? 'B' : 'A';
  const inn = newInnings(battingTeam, bowlingTeam, openers[0], openers[1], firstBowler, {
    phase: 'super', superRound: state.superRound || 1, superPart,
    maxBalls: 6, maxWickets: Math.min(2, Math.max(1, cfg.playersPerTeam - 1)),
  });
  bat(inn, openers[0]); bat(inn, openers[1]); bowl(inn, firstBowler);
  state.innings.push(inn);
  state.current = state.innings.length - 1;
  state.status = 'live';
  state.result = superPart === 2
    ? `Super Over — jeet ke liye ${state.superTarget} run chahiye`
    : `Match Tie — Super Over ${state.superRound > 1 ? state.superRound + ' ' : ''}shuru`;
  return state;
}

// Man of the Match: run + wicket*25 + boundary bonus + strike-rate/economy asar + jeetne wali team bonus
export function playerPoints(state, cfg) {
  const pts = {};
  const add = (id, p, why) => { pts[id] ??= { playerId: id, points: 0, reasons: [] }; pts[id].points += p; if (why) pts[id].reasons.push(why); };
  state.innings.filter(inn => (inn.phase || 'main') === 'main').forEach(inn => {
    for (const [id, b] of Object.entries(inn.batting)) {
      if (b.balls === 0 && b.runs === 0) continue;
      const sr = b.balls ? b.runs / b.balls * 100 : 0;
      add(id, b.runs + b.fours * 1 + b.sixes * 2 + (sr >= 150 && b.runs >= 20 ? 10 : sr >= 120 && b.runs >= 20 ? 5 : 0),
        `${b.runs} run (${b.balls} ball, ${b.fours}x4, ${b.sixes}x6)`);
    }
    for (const [id, b] of Object.entries(inn.batting)) {
      if (b.fielderId && b.out) add(b.fielderId, 10, 'catch/run-out mein madad');
    }
    for (const [id, bw] of Object.entries(inn.bowling)) {
      if (bw.balls === 0) continue;
      const econ = bw.runs / (bw.balls / 6);
      add(id, bw.wickets * 25 + bw.maidens * 8 + (econ <= 6 && bw.balls >= 12 ? 8 : 0),
        `${bw.wickets} wicket, ${bw.runs} run diye (${oversText(bw.balls)} over)`);
    }
  });
  if (state.winner && state.winner !== 'tie') {
    const winPlayers = state.winner === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
    for (const id of winPlayers) if (pts[id]) pts[id].points += 5;
  }
  return Object.values(pts).sort((a, b) => b.points - a.points);
}
export function pickMotm(state, cfg) {
  const ranked = playerPoints(state, cfg);
  if (!ranked.length) return null;
  const top = ranked[0];
  return { playerId: top.playerId, points: Math.round(top.points), reason: top.reasons.join(' + ') };
}

export function replay(cfg, events) {
  const state = initState(cfg);
  for (const ev of events) {
    if (ev.type === 'start_second_innings') startSecondInnings(state, cfg, ev.openers, ev.firstBowler);
    else if (ev.type === 'start_next_innings') startNextInnings(state, cfg, ev.openers, ev.firstBowler, { followOn: !!ev.followOn });
    else if (ev.type === 'start_super_over') startSuperOver(state, cfg, ev.openers, ev.firstBowler);
    else applyEvent(state, cfg, ev);
  }
  return state;
}
