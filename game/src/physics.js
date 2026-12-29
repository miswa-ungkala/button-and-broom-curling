// Stone physics: sliding friction, late curl, sweeping, and collisions.
// Pure and deterministic — fixed-step integration, no clock, no DOM — so the
// headless test can play whole matches and the ghost line matches the shot.
import { SHEET } from './config.js';

export function makeStone(id, team, x, y) {
  return { id, team, x, y, vx: 0, vy: 0, spin: 0, removed: false, hitSomething: false, thrownAt: -1 };
}
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function distToButton(s) { return Math.hypot(s.x - SHEET.teeX, s.y); }
export function inHouse(s) { return !s.removed && distToButton(s) <= SHEET.houseR + SHEET.stoneR * 0.4; }
export function inFreeGuardZone(s) {
  return !s.removed && s.x >= SHEET.hogX && s.x < SHEET.teeX - SHEET.houseR && !inHouse(s);
}
export function allStopped(stones) {
  return stones.every((s) => s.removed || stoneSpeed(s) < 0.02);
}

// Advance every live stone by dt. `sweep` = { stoneId, strength } — sweeping
// the thrown stone melts a film of water: less friction, straighter line.
export function stepStones(stones, dt, ice, sweep, events) {
  for (const s of stones) {
    if (s.removed) continue;
    const speed = stoneSpeed(s);
    if (speed < 0.02) { s.vx = 0; s.vy = 0; continue; }
    const swept = sweep && sweep.stoneId === s.id;
    const friction = ice.friction * (swept ? 1 - 0.34 * sweep.strength : 1);
    // Curl grows as the stone slows: the famous late bend of a curling stone.
    const curlAccel = s.spin * 0.16 * ice.curl * (swept ? 1 - 0.55 * sweep.strength : 1)
      * (0.35 + 0.85 * Math.max(0, 1 - speed / 15));
    const ux = s.vx / speed, uy = s.vy / speed;
    s.vx += (-ux * friction - uy * curlAccel) * dt;
    s.vy += (-uy * friction + ux * curlAccel) * dt;
    if (stoneSpeed(s) < friction * dt * 0.9) { s.vx = 0; s.vy = 0; continue; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR || s.x > SHEET.backX + SHEET.stoneR || s.x < -1) {
      s.removed = true; s.vx = 0; s.vy = 0;
      if (events) events.push({ type: 'out', stone: s });
    }
  }
  // Equal-mass stone collisions: exchange the normal velocity component,
  // with a whisper of energy loss so takeouts feel granite-heavy.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = SHEET.stoneR * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.96;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.hitSomething = true; b.hitSomething = true;
        if (events && -rel > 0.6) events.push({ type: 'hit', a, b, strength: -rel });
      }
    }
  }
}

// Ghost line for the aim: simulate the release with no sweeping and no
// collisions, returning path points and where the stone would come to rest.
export function predictPath(angle, speed, curl, ice) {
  const ghost = makeStone(-1, 'you', SHEET.hackX, 0);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = curl;
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 120;
  for (let t = 0; t < 14 && stoneSpeed(ghost) >= 0.02 && !ghost.removed; t += dt) {
    stepStones([ghost], dt, ice, null, null);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 0.55) {
      points.push({ x: ghost.x, y: ghost.y });
    }
  }
  return { points, rest: { x: ghost.x, y: ghost.y }, hogged: ghost.x < SHEET.hogX, out: ghost.removed };
}
