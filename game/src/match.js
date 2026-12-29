// Match rules: ends, hammer, free-guard zone, hog line and scoring.
// A complete curling match — 4 ends, 8 stones a side per end, the team
// without the hammer throws first, only the closest team scores, a blank
// end keeps the hammer, and a tie after 4 ends goes to an extra end.
import { SHEET, MATCH, ICE_CONDITIONS, otherTeam } from './config.js';
import { makeStone, stepStones, allStopped, distToButton, inHouse, inFreeGuardZone } from './physics.js';
import { makeRng } from './random.js';

export function createMatch(seed) {
  const rng = makeRng(seed);
  const iceOrder = ICE_CONDITIONS.map((_, i) => i);
  for (let i = iceOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [iceOrder[i], iceOrder[j]] = [iceOrder[j], iceOrder[i]];
  }
  const m = {
    seed, rng, end: 1, extraEnd: false,
    scores: { you: 0, ai: 0 }, endScores: [],
    hammer: 'you', throwIndex: 0, stones: [], nextStoneId: 1,
    phase: 'aim', // aim | slide | endBanner | matchEnd
    iceOrder, surge: { you: 1, ai: 1 }, surgeArmed: false,
    message: 'End 1 — you hold the hammer. Draw to the button.',
    feed: [], aiIntent: '', winner: null, lastGrade: '',
    snapshot: null, thrownId: -1, call: 'draw',
  };
  return m;
}
export function iceOf(m) { return ICE_CONDITIONS[m.iceOrder[(m.end - 1) % ICE_CONDITIONS.length]]; }
export function currentTeam(m) {
  const first = otherTeam(m.hammer);
  return m.throwIndex % 2 === 0 ? first : m.hammer;
}
export function stonesLeft(m, team) {
  let thrown = 0;
  for (let i = 0; i < m.throwIndex; i++) {
    const first = otherTeam(m.hammer);
    if ((i % 2 === 0 ? first : m.hammer) === team) thrown++;
  }
  return MATCH.stonesPerEnd - thrown;
}
export function liveStones(m) { return m.stones.filter((s) => !s.removed); }

// Which stones count right now: the closest team's stones that sit nearer
// the button than every opposing stone (and inside the house).
export function countingStones(m) {
  const inPlay = liveStones(m).filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!inPlay.length) return { team: null, stones: [] };
  const team = inPlay[0].team;
  const bestOther = inPlay.find((s) => s.team !== team);
  const limit = bestOther ? distToButton(bestOther) : Infinity;
  return { team, stones: inPlay.filter((s) => s.team === team && distToButton(s) < limit) };
}
export function scoreEnd(m) {
  const c = countingStones(m);
  return c.team ? { team: c.team, points: c.stones.length } : { team: null, points: 0 };
}

export function throwStone(m, angle, speed, curl, call) {
  const team = currentTeam(m);
  m.snapshot = m.stones.map((s) => ({ id: s.id, x: s.x, y: s.y, removed: s.removed }));
  const stone = makeStone(m.nextStoneId++, team, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;
  stone.thrownAt = m.throwIndex;
  m.stones.push(stone);
  m.thrownId = stone.id;
  m.call = call;
  m.lastGrade = '';
  m.phase = 'slide';
  return stone;
}

// Advance the slide; returns events (hits, outs) for sound and feedback.
// When everything stops, settle the shot: hog line, free-guard rule, grade.
export function advanceSlide(m, dt, sweeping, surgeOn) {
  const events = [];
  const strength = sweeping ? (surgeOn ? 1.7 : 1) : 0;
  stepStones(m.stones, dt, iceOf(m), sweeping ? { stoneId: m.thrownId, strength } : null, events);
  if (allStopped(m.stones)) settleShot(m, events);
  return events;
}

function settleShot(m, events) {
  const thrown = m.stones.find((s) => s.id === m.thrownId);
  const team = thrown.team;
  // Hog line: a stone that never crossed and touched nothing is removed.
  if (thrown && !thrown.removed && thrown.x < SHEET.hogX && !thrown.hitSomething) {
    thrown.removed = true;
    m.lastGrade = 'HOGGED — never crossed the hog line, stone removed';
    events.push({ type: 'hogged', stone: thrown });
  }
  // Free-guard zone: among the first four stones, an opposing guard in the
  // zone may not be removed — restore it and take the thrown stone away.
  if (m.throwIndex < MATCH.freeGuardStones && m.snapshot) {
    for (const snap of m.snapshot) {
      const s = m.stones.find((q) => q.id === snap.id);
      if (!s || s.team === team || snap.removed) continue;
      const wasGuard = snap.x >= SHEET.hogX && snap.x < SHEET.teeX - SHEET.houseR;
      if (wasGuard && s.removed) {
        s.x = snap.x; s.y = snap.y; s.vx = 0; s.vy = 0; s.removed = false;
        if (thrown) thrown.removed = true;
        m.lastGrade = 'FREE GUARD — protected guard restored, thrown stone removed';
        events.push({ type: 'freeGuard', stone: s });
      }
    }
  }
  if (!m.lastGrade || events.length === 0) m.lastGrade = gradeShot(m, thrown);
  const c = countingStones(m);
  m.feed.unshift(`${team === 'you' ? 'YOU' : 'MIRA'} ${m.call.toUpperCase()}: ${m.lastGrade}`);
  m.feed = m.feed.slice(0, 3);
  m.message = c.team
    ? `${c.team === 'you' ? 'You count' : 'Mira counts'} ${c.stones.length} — closest stone ${distToButton(c.stones[0]).toFixed(2)} m from the button.`
    : 'House empty — nobody counts yet.';
  m.throwIndex++;
  m.snapshot = null;
  if (m.throwIndex >= MATCH.stonesPerEnd * 2) finishEnd(m, events);
  else m.phase = 'aim';
}

function gradeShot(m, thrown) {
  if (!thrown || thrown.removed) return 'stone out of play';
  const d = distToButton(thrown);
  if (m.call === 'takeout') return thrown.hitSomething ? 'contact made — house rearranged' : 'whiffed past everything';
  if (m.call === 'guard') return inFreeGuardZone(thrown) ? 'guard posted in front of the house' : `guard settled ${d.toFixed(1)} m out`;
  if (d < 0.45) return 'ON THE BUTTON — beautiful draw';
  if (inHouse(thrown)) return `draw in the house, ${d.toFixed(2)} m from the button`;
  return `draw finished ${d.toFixed(1)} m from the button`;
}

function finishEnd(m, events) {
  const result = scoreEnd(m);
  if (result.team) {
    m.scores[result.team] += result.points;
    m.hammer = otherTeam(result.team); // scoring team gives up the hammer
  } // blank end: hammer stays where it is
  m.endScores.push({ end: m.end, team: result.team, points: result.points });
  m.message = result.team
    ? `End ${m.end}: ${result.team === 'you' ? 'you score' : 'Mira scores'} ${result.points}.`
    : `End ${m.end} blanked — hammer stays with ${m.hammer === 'you' ? 'you' : 'Mira'}.`;
  events.push({ type: 'endScored', result });
  const decided = m.end >= MATCH.ends && m.scores.you !== m.scores.ai;
  if (decided) {
    m.phase = 'matchEnd';
    m.winner = m.scores.you > m.scores.ai ? 'you' : 'ai';
  } else {
    m.phase = 'endBanner';
    if (m.end >= MATCH.ends) m.extraEnd = true;
  }
}

export function nextEnd(m) {
  m.end++;
  m.throwIndex = 0;
  m.stones = [];
  m.phase = 'aim';
  m.lastGrade = '';
  m.message = m.extraEnd
    ? `Extra end — tied ${m.scores.you}–${m.scores.ai}. ${m.hammer === 'you' ? 'You hold' : 'Mira holds'} the hammer.`
    : `End ${m.end} on ${iceOf(m).name}: ${iceOf(m).note}.`;
}
