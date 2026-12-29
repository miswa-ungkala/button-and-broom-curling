// BUTTON & BROOM — Aurora Curling: sheet geometry, teams and ice conditions.
// World units are metres-ish, exaggerated so stones read at screenshot size.
// The sheet runs left (hack) to right (house), seen from directly above.
export const SHEET = {
  length: 38, halfWidth: 6.5,
  hackX: 2.2, hogX: 29.6, teeX: 34, backX: 36.4,
  houseR: 2.0, ring8R: 1.34, ring4R: 0.68, buttonR: 0.2,
  stoneR: 0.34,
};
export const TEAMS = {
  you: { id: 'you', name: 'YOU', skip: 'Your skip', main: '#d92b3a', dark: '#8f1420', light: '#ff8a94' },
  ai: { id: 'ai', name: 'MIRA', skip: 'Mira the Ice-Reader', main: '#f2a007', dark: '#9a6400', light: '#ffd166' },
};
export const MATCH = { ends: 4, stonesPerEnd: 8, freeGuardStones: 4 };
export const SHOT_SPEED = { min: 8.0, max: 18.6, guard: 12.15, draw: 12.85, takeout: 16.4 };
// One ice condition per end: friction (deceleration) and curl strength.
// The condition is announced before the end so both skips plan around it.
export const ICE_CONDITIONS = [
  { id: 'true', name: 'TRUE ICE', friction: 2.6, curl: 1.0, note: 'honest weight, honest curl' },
  { id: 'frost', name: 'FROST BLOOM', friction: 2.85, curl: 1.35, note: 'grabby frost: curl +35%, weight dies late' },
  { id: 'glass', name: 'AURORA GLASS', friction: 2.3, curl: 0.7, note: 'slick glass: stones run long, curl -30%' },
  { id: 'pebble', name: 'FRESH PEBBLE', friction: 2.72, curl: 1.15, note: 'new pebble: lively curl, check your weight' },
];
export const CALLS = {
  guard: { id: 'guard', label: 'GUARD', speed: SHOT_SPEED.guard, blurb: 'front of house' },
  draw: { id: 'draw', label: 'DRAW', speed: SHOT_SPEED.draw, blurb: 'to the button' },
  takeout: { id: 'takeout', label: 'TAKEOUT', speed: SHOT_SPEED.takeout, blurb: 'blast counter out' },
};
export function otherTeam(team) { return team === 'you' ? 'ai' : 'you'; }
export function speedForPower(power) { return SHOT_SPEED.min + power * (SHOT_SPEED.max - SHOT_SPEED.min); }
export function powerForSpeed(speed) { return (speed - SHOT_SPEED.min) / (SHOT_SPEED.max - SHOT_SPEED.min); }
