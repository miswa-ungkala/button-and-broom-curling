// Staged screenshot states (?shot=cover|aim|takeout|end&seed=1): real match
// states built through the same rules code, frozen at the densest moment —
// the cover is mid-slide gameplay, never a title or menu screen.
import { SHEET, SHOT_SPEED, powerForSpeed } from './config.js';
import { createMatch } from './match.js';
import { makeStone } from './physics.js';
import { solveDraw } from './ai-skip.js';
import { iceOf } from './match.js';

function place(m, team, x, y) {
  const s = makeStone(m.nextStoneId++, team, x, y);
  m.stones.push(s);
  return s;
}
// A believable late-end house: counters, guards, stones on the wings.
function stockHouse(m) {
  place(m, 'you', SHEET.teeX - 0.35, 0.42);          // shot stone, on the button
  place(m, 'ai', SHEET.teeX + 0.55, -0.72);          // second shot
  place(m, 'you', SHEET.teeX - 1.15, -0.95);         // third, in the 8-foot
  place(m, 'ai', SHEET.teeX + 1.25, 0.95);
  place(m, 'you', SHEET.teeX - 2.85, 0.25);          // centre guard
  place(m, 'ai', SHEET.teeX - 3.3, -1.35);           // corner guard
  place(m, 'you', SHEET.teeX + 0.2, 1.85);
  place(m, 'ai', SHEET.teeX - 1.7, 1.55);
  place(m, 'you', SHEET.teeX + 1.8, -0.4);
  place(m, 'ai', SHEET.teeX - 0.9, -1.8);
  place(m, 'you', SHEET.teeX - 4.4, 2.6);            // wide guard
  place(m, 'ai', SHEET.teeX + 2.1, 1.5);
}

export function stagedShot(name, seed) {
  const m = createMatch(seed);
  const ui = {
    angle: -0.012, power: powerForSpeed(SHOT_SPEED.draw), curl: 1, call: 'draw',
    sweeping: false, sweepHeat: 0, surgeOn: false, trail: [], time: 2.4,
    paused: false, help: false, muted: false, fast: false, aiPlan: null, ghost: null,
  };
  if (name === 'cover') {
    m.end = 3; m.scores = { you: 4, ai: 4 }; m.hammer = 'you';
    m.endScores = [{ end: 1, team: 'you', points: 2 }, { end: 2, team: 'ai', points: 3 }];
    stockHouse(m);
    m.throwIndex = 13; // your last-but-one stone, sliding with brushes down
    const thrown = place(m, 'you', SHEET.teeX - 6.4, -0.55);
    thrown.vx = 5.2; thrown.vy = 0.35; thrown.spin = 1;
    m.thrownId = thrown.id; m.phase = 'slide'; m.call = 'draw';
    ui.sweeping = true; ui.sweepHeat = 0.72; ui.power = powerForSpeed(12.9);
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      ui.trail.push({ x: SHEET.hackX + 3 + t * (thrown.x - SHEET.hackX - 3), y: -1.15 + t * 0.6 + Math.sin(t * 9) * 0.06 });
    }
    m.aiIntent = 'MIRA CALLS TAKEOUT next — your counter sits 0.55 m off the button';
    m.feed = ['MIRA DRAW: draw in the house, 0.91 m from the button',
      'YOU DRAW: ON THE BUTTON — beautiful draw', 'MIRA GUARD: guard posted in front of the house'];
    m.message = 'You count 1 — closest stone 0.55 m from the button. Sweep it home!';
  } else if (name === 'aim') {
    m.end = 2; m.scores = { you: 2, ai: 3 }; m.hammer = 'ai';
    m.endScores = [{ end: 1, team: 'ai', points: 3 }];
    place(m, 'ai', SHEET.teeX - 0.5, -0.4);
    place(m, 'you', SHEET.teeX + 0.8, 0.9);
    place(m, 'ai', SHEET.teeX - 2.9, 0.5);
    place(m, 'you', SHEET.teeX - 1.4, -1.3);
    place(m, 'ai', SHEET.teeX + 1.5, -1.2);
    m.throwIndex = 6; m.phase = 'aim'; // hammer is Mira's, so you throw now
    ui.call = 'draw';
    const solved = solveDraw(iceOf(m), SHEET.teeX + 0.1, -0.15, SHOT_SPEED.draw);
    ui.angle = solved.angle; ui.curl = solved.curl; ui.power = powerForSpeed(solved.speed);
    m.aiIntent = 'MIRA CALLS GUARD — she counts 1, now she walls it off';
    m.feed = ['MIRA DRAW: draw in the house, 0.64 m from the button', 'YOU TAKEOUT: contact made — house rearranged'];
    m.message = 'Mira counts 1 — curl around her guard and take the button.';
  } else if (name === 'takeout') {
    m.end = 4; m.scores = { you: 5, ai: 4 }; m.hammer = 'ai';
    m.endScores = [{ end: 1, team: 'you', points: 2 }, { end: 2, team: 'ai', points: 3 }, { end: 3, team: 'you', points: 3 }];
    stockHouse(m);
    m.throwIndex = 15; // Mira's hammer stone, the last of the match
    const thrown = place(m, 'ai', SHEET.teeX - 3.6, 0.28);
    thrown.vx = 9.5; thrown.vy = -0.1; thrown.spin = -1;
    m.thrownId = thrown.id; m.phase = 'slide'; m.call = 'takeout';
    ui.call = 'takeout'; ui.power = powerForSpeed(SHOT_SPEED.takeout); ui.curl = -1;
    ui.sweepHeat = 0.3;
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      ui.trail.push({ x: SHEET.hackX + 4 + t * (thrown.x - SHEET.hackX - 4), y: 0.75 - t * 0.47 });
    }
    m.aiIntent = 'MIRA CALLS TAKEOUT — blast your counter 0.55 m off the button';
    m.feed = ['YOU DRAW: ON THE BUTTON — beautiful draw', 'MIRA GUARD: guard posted in front of the house'];
    m.message = 'Final end, you lead 5–4 — Mira is hitting your shot stone.';
  } else if (name === 'end') {
    m.end = 4; m.scores = { you: 7, ai: 5 }; m.hammer = 'ai';
    m.endScores = [{ end: 1, team: 'you', points: 2 }, { end: 2, team: 'ai', points: 3 },
      { end: 3, team: 'you', points: 3 }, { end: 4, team: 'you', points: 2 }];
    stockHouse(m);
    m.throwIndex = 16; m.phase = 'matchEnd'; m.winner = 'you';
    m.aiIntent = 'MIRA, LAST STONE: hit and stick, or the end is yours';
    m.feed = ['YOU DRAW: ON THE BUTTON — beautiful draw', 'MIRA TAKEOUT: contact made — house rearranged'];
    m.message = 'End 4: you score 2.';
  }
  return { match: m, ui };
}
