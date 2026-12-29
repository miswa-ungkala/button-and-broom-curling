// Mira the Ice-Reader: the opposing skip. She reads the house, announces
// her intent before every stone (so the player can plan against it), and
// remembers how the player's draws have been finishing.
import { SHEET, SHOT_SPEED } from './config.js';
import { distToButton, inHouse, inFreeGuardZone, predictPath } from './physics.js';
import { countingStones, currentTeam, iceOf, stonesLeft } from './match.js';
import { gauss, clamp } from './random.js';

// Aim a draw/guard so the ghost path rests near (tx, ty): search a small
// fan of angles and weights against the same physics the stone will use.
export function solveDraw(ice, tx, ty, baseSpeed) {
  let best = null;
  for (const curl of [1, -1]) {
    for (let ai = -6; ai <= 6; ai++) {
      for (let si = -7; si <= 7; si++) {
        const angle = ai * 0.005;
        const speed = baseSpeed * Math.sqrt(ice.friction / 2.6) + si * 0.09;
        const rest = predictPath(angle, speed, curl, ice).rest;
        const err = Math.hypot(rest.x - tx, rest.y - ty);
        if (!best || err < best.err) best = { angle, speed, curl, err };
      }
    }
  }
  return best;
}

export function readPlayer(m) {
  const draws = m.feed.filter((f) => f.startsWith('YOU DRAW')).length;
  const takeouts = m.feed.filter((f) => f.startsWith('YOU TAKEOUT')).length;
  if (takeouts >= 2) return 'READS YOU: you keep hitting — she hides behind guards';
  if (draws >= 2) return 'READS YOU: draw after draw — she guards the button';
  return 'READS YOU: watching your weight and your curl';
}

// Choose Mira's shot. Returns { angle, speed, curl, call, intent, surge }.
export function chooseAiShot(m) {
  const ice = iceOf(m);
  const counting = countingStones(m);
  const mine = m.stones.filter((s) => !s.removed && s.team === 'ai');
  const theirs = m.stones.filter((s) => !s.removed && s.team === 'you');
  const lastStone = stonesLeft(m, 'ai') === 1 && currentTeam(m) === 'ai';
  const behind = m.scores.ai < m.scores.you;
  let plan;
  const exposedCounter = counting.team === 'you' && counting.stones.length
    ? counting.stones[0] : null;
  const guardInWay = theirs.some((s) => inFreeGuardZone(s) && Math.abs(s.y) < 1.1);
  if (exposedCounter && !guardInWay && m.throwIndex >= 4
    && (counting.stones.length >= 2 || stonesLeft(m, 'ai') <= 2)) {
    // Takeout: aim straight at the counting stone, firm weight.
    const t = exposedCounter;
    const angle = Math.atan2(t.y, t.x - SHEET.hackX);
    plan = { angle, speed: SHOT_SPEED.takeout, curl: t.y >= 0 ? -1 : 1, call: 'takeout',
      intent: `MIRA CALLS TAKEOUT — blast your counter ${distToButton(t).toFixed(2)} m off the button` };
  } else if (counting.team === 'ai' && counting.stones.length >= 1 && !lastStone && m.throwIndex >= 2) {
    const t = counting.stones[0];
    const solved = solveDraw(ice, SHEET.teeX - 2.9, clamp(t.y * 0.7, -1.2, 1.2), SHOT_SPEED.guard);
    plan = { ...solved, call: 'guard',
      intent: `MIRA CALLS GUARD — she counts ${counting.stones.length}, now she walls it off` };
  } else if (lastStone && counting.team === 'you') {
    const t = counting.stones[0];
    const angle = Math.atan2(t.y, t.x - SHEET.hackX);
    plan = { angle, speed: SHOT_SPEED.takeout + 0.5, curl: t.y >= 0 ? -1 : 1, call: 'takeout',
      intent: 'MIRA, LAST STONE: hit and stick, or the end is yours' };
  } else {
    const offset = mine.some((s) => inHouse(s) && Math.abs(s.y) < 0.6) ? 0.85 : 0;
    const solved = solveDraw(ice, SHEET.teeX + 0.15, offset, SHOT_SPEED.draw);
    plan = { ...solved, call: 'draw',
      intent: lastStone ? 'MIRA, LAST STONE: draw to the button for the end'
        : 'MIRA CALLS DRAW — creeping to the button' };
  }
  // Release error: Mira is good, not perfect. Takeouts wobble more.
  const wobble = plan.call === 'takeout' ? 1.5 : 1;
  plan.angle += gauss(m.rng) * 0.0038 * wobble;
  plan.speed += gauss(m.rng) * 0.16 * wobble;
  plan.surge = lastStone && behind && m.surge.ai > 0;
  if (plan.surge) plan.intent += ' · AURORA SURGE armed';
  return plan;
}
