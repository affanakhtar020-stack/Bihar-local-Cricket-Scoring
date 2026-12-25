import { test } from 'node:test';
import assert from 'node:assert';
import { replay } from '../src/engine.js';

const cfg = { teamA: 'Gaya', teamB: 'Sherghati', overs: 2, playersPerTeam: 3,
  teamAPlayers: ['a1', 'a2', 'a3'], teamBPlayers: ['b1', 'b2', 'b3'],
  battingFirst: 'A', openers: ['a1', 'a2'], firstBowler: 'b1',
  rules: { bye: true, noBallRun: true, freeHit: true, wideRun: true } };
const run = runs => ({ type: 'run', runs });

test('score, strike change, over change', () => {
  const s = replay(cfg, [run(4), run(1), run(6), run(0), run(2), run(1)]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 14); assert.equal(inn.legalBalls, 6);
  assert.equal(inn.needBowler, true);
  assert.equal(inn.batting.a1.runs, 5); assert.equal(inn.batting.a2.runs, 9); assert.equal(inn.batting.a1.fours, 1); assert.equal(inn.batting.a2.sixes, 1);
});

test('wide aur no-ball legal ball nahi, free hit par bowled nahi', () => {
  const s = replay(cfg, [{ type: 'wide', runs: 0 }, { type: 'noball', runs: 2 }]);
  assert.equal(s.innings[0].runs, 4); assert.equal(s.innings[0].legalBalls, 0);
  assert.equal(s.innings[0].freeHit, true);
  assert.throws(() => replay(cfg, [{ type: 'noball', runs: 0 }, { type: 'wicket', kind: 'bowled' }]), /Free Hit/);
});

test('bye band ho to bye event rukta hai', () => {
  const c2 = { ...cfg, rules: { ...cfg.rules, bye: false } };
  assert.throws(() => replay(c2, [{ type: 'bye', runs: 1 }]), /Bye/);
});

test('poora match: target, jeet, Man of the Match', () => {
  const events = [
    run(6), run(6), run(4), run(1), run(1), run(0),           // over 1: 18
    { type: 'new_bowler', playerId: 'b2' },
    run(6), run(4), run(2), run(1), run(0), run(0),           // over 2: 13 => 31
    { type: 'start_second_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    { type: 'wicket', kind: 'bowled' },
    { type: 'new_batsman', playerId: 'b3' },
    run(1), run(1), run(0), run(0), run(0),                   // over 1: 2/1
    { type: 'new_bowler', playerId: 'a2' },
    run(2), run(0), run(0), run(0), run(0), run(0),           // over 2: 4/1
  ];
  const s = replay(cfg, events);
  assert.equal(s.status, 'complete');
  assert.equal(s.winner, 'A');
  assert.match(s.result, /27 run se jeeta/);
  assert.ok(s.motm.playerId);
});

test('chase jeet wicket se', () => {
  const c1 = { ...cfg, overs: 1 };
  const events = [run(1), run(0), run(0), run(0), run(0), run(0),
    { type: 'start_second_innings', openers: ['b1', 'b2'], firstBowler: 'a1' }, run(2)];
  const s = replay(c1, events);
  assert.equal(s.status, 'complete'); assert.equal(s.winner, 'B');
  assert.match(s.result, /wicket se jeeta/);
});

test('undo replay se sahi rehta hai (aakhri event hatao)', () => {
  const events = [run(4), run(6)];
  const s = replay(cfg, events.slice(0, -1));
  assert.equal(s.innings[0].runs, 4);
});

test('wide ke saath bhaag kar run, no-ball par bat run, bye 2', () => {
  const s = replay(cfg, [
    { type: 'wide', runs: 2 },      // wide 1 + bhaag kar 2 = 3, strike badli
    { type: 'noball', runs: 4 },    // no-ball 1 + chauka = 5
    { type: 'bye', runs: 2 },
    { type: 'legbye', runs: 3 },
  ]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 3 + 5 + 2 + 3);
  assert.equal(inn.legalBalls, 2);
  assert.equal(inn.extras.wide, 3); assert.equal(inn.extras.noball, 1);
  assert.equal(inn.extras.bye, 2); assert.equal(inn.extras.legbye, 3);
  // wide+2: 2 baar cross, strike wahi — chauka a1 ka
  assert.equal(inn.batting.a1.runs, 4); assert.equal(inn.batting.a1.fours, 1);
  assert.deepEqual(inn.overBalls, ['Wd+2', 'Nb+4', '2B', '3Lb']);
});

test('run out: non-striker out, run bane, fielder naam', () => {
  const s = replay(cfg, [
    { type: 'run', runs: 1 },  // a2 striker
    { type: 'wicket', kind: 'runout', runs: 1, outPlayerId: 'a1', fielderId: 'b2' },
  ]);
  const inn = s.innings[0];
  assert.equal(inn.runs, 2); assert.equal(inn.wickets, 1);
  assert.equal(inn.batting.a1.out, true);
  assert.equal(inn.batting.a1.howOut, 'run out (b2)');
  assert.equal(inn.bowling.b1.wickets, 0); // runout ka wicket bowler ko nahi
  assert.equal(inn.needBatsman, true);
  // 1 run complete, ends badle: out a1 ab striker end par hai
  assert.equal(inn.needBatsmanEnd, 'striker');
  const s2 = replay(cfg, [
    { type: 'run', runs: 1 },
    { type: 'wicket', kind: 'runout', runs: 1, outPlayerId: 'a1', fielderId: 'b2' },
    { type: 'new_batsman', playerId: 'a3' },
  ]);
  assert.equal(s2.innings[0].strikerId, 'a3');
  assert.equal(s2.innings[0].nonStrikerId, 'a2');
});

test('caught: catch lene wale ka naam scorecard mein', () => {
  const s = replay(cfg, [{ type: 'wicket', kind: 'caught', fielderId: 'b3' }]);
  const inn = s.innings[0];
  assert.equal(inn.batting.a1.howOut, 'c b3 b b1');
  assert.equal(inn.batting.a1.fielderId, 'b3');
  assert.equal(inn.bowling.b1.wickets, 1);
  const s2 = replay(cfg, [{ type: 'wicket', kind: 'stumped', fielderId: 'b2' }]);
  assert.equal(s2.innings[0].batting.a1.howOut, 'st b2 b b1');
});

test('commentary aur over-wise graph ka hisaab', () => {
  const s = replay(cfg, [run(4), run(6), { type: 'wide', runs: 0 }, run(1), run(0), run(2), run(1)]);
  const inn = s.innings[0];
  assert.equal(inn.overRunsList[0], 4 + 6 + 1 + 1 + 0 + 2 + 1); // over 1 kul 15
  assert.equal(s.commentary.length, 7);
  assert.match(s.commentary[0].text, /CHAUKA/);
  assert.match(s.commentary[1].text, /CHHAKKA/);
  assert.equal(s.commentary[0].ball, '0.1');
  assert.equal(s.commentary[6].score, '15/0');
  assert.equal(inn.partnership.runs, 15);
});

test('tie par Super Over, dusri innings wali team pehle batting, winner sahi', () => {
  const c1 = { ...cfg, overs: 1 };
  const tie = [run(1), run(0), run(0), run(0), run(0), run(0),
    { type: 'start_second_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    run(1), run(0), run(0), run(0), run(0), run(0)];
  let s = replay(c1, tie);
  assert.equal(s.status, 'super_over');
  assert.equal(s.winner, null);
  const events = [...tie,
    { type: 'start_super_over', openers: ['b1', 'b2'], firstBowler: 'a1' },
    run(4), run(1), run(0), run(0), run(0), run(0), // B Super Over: 5
    { type: 'start_super_over', openers: ['a1', 'a2'], firstBowler: 'b1' },
    run(6)]; // A target 6 turant chase
  s = replay(c1, events);
  assert.equal(s.status, 'complete');
  assert.equal(s.winner, 'A');
  assert.match(s.result, /Super Over mein jeeta/);
  assert.equal(s.innings.length, 4);
  assert.equal(s.innings[2].phase, 'super');
  // Super Over ke run Man of the Match points mein nahi judte (asal match record saaf rahe)
  assert.ok(s.motm);
});

test('Super Over mein 2 wicket girte hi innings khatam, tie dobara ho to ek aur Super Over', () => {
  const c1 = { ...cfg, overs: 1 };
  const tie = [run(0), run(0), run(0), run(0), run(0), run(0),
    { type: 'start_second_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    run(0), run(0), run(0), run(0), run(0), run(0)];
  const events = [...tie,
    { type: 'start_super_over', openers: ['b1', 'b2'], firstBowler: 'a1' },
    { type: 'wicket', kind: 'bowled' },
    { type: 'new_batsman', playerId: 'b3' },
    { type: 'wicket', kind: 'bowled' }];
  let s = replay(c1, events);
  assert.equal(s.status, 'super_over_break');
  assert.equal(s.superTarget, 1);
  s = replay(c1, [...events,
    { type: 'start_super_over', openers: ['a1', 'a2'], firstBowler: 'b1' },
    { type: 'wicket', kind: 'bowled' },
    { type: 'new_batsman', playerId: 'a3' },
    { type: 'wicket', kind: 'bowled' }]);
  assert.equal(s.status, 'super_over');
  assert.equal(s.superRound, 2);
});

test('retired hurt wapas aa sakta hai, retired out wicket gina jata hai', () => {
  const s = replay(cfg, [run(4),
    { type: 'retired', playerId: 'a1', kind: 'hurt' },
    { type: 'new_batsman', playerId: 'a3' },
    { type: 'wicket', kind: 'bowled' },
    { type: 'new_batsman', playerId: 'a1' }, run(2)]);
  const inn = s.innings[0];
  assert.equal(inn.wickets, 1);
  assert.equal(inn.batting.a1.runs, 6);
  assert.equal(inn.batting.a1.retiredHurt, false);
  const s2 = replay(cfg, [{ type: 'retired', playerId: 'a2', kind: 'out' },
    { type: 'new_batsman', playerId: 'a3' }]);
  assert.equal(s2.innings[0].wickets, 1);
  assert.equal(s2.innings[0].batting.a2.howOut, 'retired out');
});

test('substitute fielder ka naam scorecard mein', () => {
  const s = replay(cfg, [{ type: 'wicket', kind: 'caught', fielderName: 'Raju Sub' }]);
  assert.equal(s.innings[0].batting.a1.howOut, 'c sub (Raju Sub) b b1');
});

test('wagon wheel zone record', () => {
  const s = replay(cfg, [{ type: 'run', runs: 4, zone: 2 }, { type: 'run', runs: 6, zone: 2 }, { type: 'run', runs: 1, zone: 5 }]);
  // chauka+chhakka a1 ke zone 2 mein, 1 run ke baad strike a2 par gaya tha? run sequence: 4,6 same striker, 1 same
  assert.equal(s.innings[0].batting.a1.wagon[2].runs, 10);
  assert.equal(s.innings[0].batting.a1.wagon[5].runs, 1);
});

test('baarish: overs kam aur dusri innings naya target', () => {
  const c = { ...cfg, overs: 10 };
  const s = replay(c, [{ type: 'rain', newOvers: 5 },
    run(6), run(6), run(6), run(6), run(6), run(0),
    { type: 'new_bowler', playerId: 'b2' },
    ...Array(24).fill(run(0)).flatMap((r, i) => i % 6 === 5 && i < 23 ? [r, { type: 'new_bowler', playerId: i % 12 === 5 ? 'b1' : 'b2' }] : [r])]);
  assert.equal(s.status, 'innings_break');
  assert.equal(s.target, 16); // 30 run x 5/10 + 1
  const s2 = replay(c, [
    ...Array(60).fill(run(1)).flatMap((r, i) => i % 6 === 5 && i < 59 ? [r, { type: 'new_bowler', playerId: i % 12 === 5 ? 'b2' : 'b1' }] : [r]),
    { type: 'start_second_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    { type: 'rain', newOvers: 5 }]);
  assert.equal(s2.target, 31); // 60 x 5/10 + 1
});

test('The Hundred: 100 ball ki innings, overs per bowler hadd', () => {
  const c = { ...cfg, overs: 17, matchType: 'hundred', maxBallsPerInnings: 100, oversPerBowler: 1 };
  const ev = [run(1), run(0), run(0), run(0), run(0), run(0),
    { type: 'new_bowler', playerId: 'b2' }, run(0), run(0), run(0), run(0), run(0), run(0)];
  const s = replay(c, ev);
  assert.equal(s.innings[0].legalBalls, 12);
  assert.equal(s.innings[0].needBowler, true);
  // b1 ka 1 over poora — dobara nahi daal sakta
  assert.throws(() => replay(c, [...ev, { type: 'new_bowler', playerId: 'b1' }]), /over poore/);
  // baarish Hundred mein nahi
  assert.throws(() => replay(c, [{ type: 'rain', newOvers: 10 }]), /100 ball/);
});

// ---------- Pair Cricket ----------
const pairCfg = { teamA: 'Gaya', teamB: 'Sherghati', overs: 1, playersPerTeam: 4, matchType: 'pair',
  teamAPlayers: ['a1', 'a2', 'a3', 'a4'], teamBPlayers: ['b1', 'b2', 'b3', 'b4'],
  battingFirst: 'A', openers: ['a1', 'a2'], firstBowler: 'b1',
  rules: { bye: true, noBallRun: true, freeHit: true, wideRun: true } };

test('Pair: out par 5 run kate, khiladi crease par, chhor badle', () => {
  const s = replay(pairCfg, [run(4), { type: 'wicket', kind: 'bowled' }]);
  const inn = s.innings[0];
  assert.equal(inn.runs, -1); // 4 - 5
  assert.equal(inn.wickets, 1);
  assert.equal(inn.needBatsman, false);
  assert.equal(inn.batting.a1.out, false);
  assert.equal(inn.batting.a1.dismissals, 1);
  assert.equal(inn.strikerId, 'a2'); // chhor badal gaya
});

test('Pair: jodi ke overs poore to nayi jodi, dusri innings poore overs', () => {
  const events = [
    run(1), run(1), run(1), run(1), run(1), run(1), // jodi 1: 6 run, 1 over
    { type: 'new_pair', playerIds: ['a3', 'a4'] },
    { type: 'new_bowler', playerId: 'b2' },
    run(2), run(2), run(2), run(2), run(2), run(2), // jodi 2: 12 run => kul 18
    { type: 'start_second_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    run(4), run(4), run(4), run(4), run(4), run(0), // 20 run — target paar lekin match khatam nahi
  ];
  const mid = replay(pairCfg, events);
  assert.equal(mid.status, 'live'); // Pair mein poore overs khelne hain
  const s = replay(pairCfg, [...events,
    { type: 'new_pair', playerIds: ['b3', 'b4'] },
    { type: 'new_bowler', playerId: 'a2' },
    { type: 'wicket', kind: 'bowled' }, { type: 'wicket', kind: 'bowled' },
    { type: 'wicket', kind: 'bowled' }, run(0), run(0), run(0)]); // 20-15=5
  assert.equal(s.status, 'complete');
  assert.equal(s.winner, 'A');
  assert.match(s.result, /Pair Cricket mein 13 run se jeeta/);
});

// ---------- Test Match ----------
const testCfg = { teamA: 'Gaya', teamB: 'Sherghati', overs: 2, playersPerTeam: 3, matchType: 'test', followOnLead: 10,
  teamAPlayers: ['a1', 'a2', 'a3'], teamBPlayers: ['b1', 'b2', 'b3'],
  battingFirst: 'A', openers: ['a1', 'a2'], firstBowler: 'b1',
  rules: { bye: true, noBallRun: true, freeHit: true, wideRun: true } };
const sixes = n => Array.from({ length: n }, () => run(6));
const dots = n => Array.from({ length: n }, () => run(0));

test('Test: follow-on, innings jeet', () => {
  const events = [
    ...sixes(6), { type: 'new_bowler', playerId: 'b2' }, ...sixes(6), // A: 72
    { type: 'start_next_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    ...dots(6), { type: 'new_bowler', playerId: 'a2' }, ...dots(6), // B: 0, badhat 72 >= 10
  ];
  const mid = replay(testCfg, events);
  assert.equal(mid.followOnAvailable, true);
  const s = replay(testCfg, [...events,
    { type: 'start_next_innings', openers: ['b1', 'b2'], firstBowler: 'a1', followOn: true },
    ...dots(6), { type: 'new_bowler', playerId: 'a2' }, ...dots(6)]); // B kul 0 < 72
  assert.equal(s.status, 'complete');
  assert.equal(s.winner, 'A');
  assert.match(s.result, /innings aur 72 run se jeeta/);
});

test('Test: declare, chauthi innings target aur jeet', () => {
  const events = [
    ...sixes(6), { type: 'declare' }, // A 36 declare (1 over mein)
    { type: 'start_next_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    ...sixes(6), { type: 'new_bowler', playerId: 'a2' }, ...dots(6), // B 36
    { type: 'start_next_innings', openers: ['a1', 'a2'], firstBowler: 'b1' },
    run(4), run(4), run(4), run(4), run(4), run(0), { type: 'declare' }, // A +20, kul 56, target 21
    { type: 'start_next_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    ...sixes(4), // 24 >= 21 jeet
  ];
  const s = replay(testCfg, events);
  assert.equal(s.status, 'complete');
  assert.equal(s.winner, 'B');
  assert.match(s.result, /wicket se jeeta/);
});

test('Test: overs hadd khatam aur peeche to Draw, tie alag', () => {
  const events = [
    ...sixes(6), { type: 'new_bowler', playerId: 'b2' }, ...sixes(6), // A 72
    { type: 'start_next_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    ...sixes(6), { type: 'new_bowler', playerId: 'a2' }, ...sixes(6), // B 72
    { type: 'start_next_innings', openers: ['a1', 'a2'], firstBowler: 'b1' },
    ...sixes(6), { type: 'declare' }, // A kul 108, target 37
    { type: 'start_next_innings', openers: ['b1', 'b2'], firstBowler: 'a1' },
    ...dots(6), { type: 'new_bowler', playerId: 'a2' }, ...dots(6), // B 0, hadd khatam
  ];
  const s = replay(testCfg, events);
  assert.equal(s.status, 'complete');
  assert.equal(s.draw, true);
  assert.match(s.result, /Draw/);
});
