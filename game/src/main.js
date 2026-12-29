// BUTTON & BROOM — Aurora Curling: game loop and turn flow.
// You throw, then Mira the Ice-Reader answers; sweep your stone home,
// protect your counters, and take the hammer into the final end.
import { SHEET, CALLS, SHOT_SPEED, powerForSpeed, speedForPower } from './config.js';
import { createMatch, currentTeam, throwStone, advanceSlide, nextEnd, iceOf } from './match.js';
import { chooseAiShot } from './ai-skip.js';
import { drawGame, buttonAt, px, py, VIEW } from './render.js';
import { attachInput } from './input.js';
import { RinkAudio } from './audio.js';
import { stagedShot } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261229);
const audio = new RinkAudio();

let match, ui, aiTimer = 0, mouseHeld = false, keys = new Set();
function freshUi() {
  return {
    angle: 0.01, power: powerForSpeed(SHOT_SPEED.draw), curl: 1, call: 'draw',
    sweeping: false, sweepHeat: 0, surgeOn: false, trail: [], time: 0,
    paused: false, help: false, muted: false, fast: false, aiPlan: null, ghost: null,
  };
}
if (params.get('shot')) {
  ({ match, ui } = stagedShot(params.get('shot'), seed));
} else {
  match = createMatch(seed);
  ui = freshUi();
}
function announce() { status.textContent = `${match.message} Score you ${match.scores.you}, Mira ${match.scores.ai}.`; }
announce();

function resize() {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  canvas.width = Math.round(VIEW.w * scale * devicePixelRatio);
  canvas.height = Math.round(VIEW.h * scale * devicePixelRatio);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
  canvas.style.left = `${(innerWidth - VIEW.w * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - VIEW.h * scale) / 2}px`;
}
addEventListener('resize', resize);
resize();

function setCall(call) {
  ui.call = call;
  // Call weights adapt to this end's ice so GUARD/DRAW mean the same shot
  // on glass as on frost; the player still fine-tunes with W/S and sweep.
  ui.power = powerForSpeed(CALLS[call].speed * Math.sqrt(iceOf(match).friction / 2.6));
}
function deliver() {
  if (match.phase !== 'aim' || currentTeam(match) !== 'you') return;
  audio.ensure(); audio.release();
  ui.trail = []; ui.sweepHeat = 0;
  ui.surgeOn = match.surgeArmed && match.surge.you > 0;
  if (ui.surgeOn) { match.surge.you--; match.surgeArmed = false; }
  throwStone(match, ui.angle, speedForPower(ui.power), ui.curl, ui.call);
  announce();
}
function aiThrow() {
  const plan = ui.aiPlan || chooseAiShot(match);
  match.aiIntent = plan.intent;
  ui.trail = []; ui.sweepHeat = 0;
  ui.surgeOn = plan.surge && match.surge.ai > 0;
  if (ui.surgeOn) match.surge.ai--;
  throwStone(match, plan.angle, plan.speed, plan.curl, plan.call);
  ui.aiPlan = null;
  announce();
}

attachInput(canvas, {
  onAim(p) {
    if (match.phase !== 'aim' || currentTeam(match) !== 'you') return;
    // Aim from the hack toward the mouse, clamped to a curling line.
    const dx = p.x - px(SHEET.hackX), dy = py(0) - p.y;
    if (dx > 60) ui.angle = clamp(Math.atan2(dy, dx), -0.075, 0.075);
  },
  onPress(p) {
    audio.ensure();
    const button = buttonAt(p.x, p.y);
    if (button) {
      if (CALLS[button.id]) setCall(button.id);
      else if (button.id === 'curl') ui.curl *= -1;
      else if (button.id === 'surge') match.surgeArmed = !match.surgeArmed && match.surge.you > 0;
      else if (button.id === 'deliver') deliver();
      return;
    }
    mouseHeld = true;
    if (match.phase === 'endBanner') { nextEnd(match); announce(); }
  },
  onRelease() { mouseHeld = false; },
  onWheel(dir) { ui.power = clamp(ui.power - dir * 0.012, 0, 1); },
  onKeys(held) { keys = held; },
  onKey(code) {
    audio.ensure();
    if (code === 'Digit1') setCall('guard');
    else if (code === 'Digit2') setCall('draw');
    else if (code === 'Digit3') setCall('takeout');
    else if (code === 'KeyQ') ui.curl *= -1;
    else if (code === 'KeyE') match.surgeArmed = !match.surgeArmed && match.surge.you > 0;
    else if (code === 'Enter') {
      if (match.phase === 'endBanner') { nextEnd(match); announce(); }
      else deliver();
    } else if (code === 'KeyP') ui.paused = !ui.paused;
    else if (code === 'KeyF') ui.fast = !ui.fast;
    else if (code === 'KeyH') ui.help = !ui.help;
    else if (code === 'KeyM') ui.muted = audio.toggleMute();
    else if (code === 'KeyR') { match = createMatch(seed + Math.floor(ui.time)); ui = { ...freshUi(), time: ui.time }; aiTimer = 0; announce(); }
  },
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (params.get('shot')) { drawScaled(); return; } // frozen screenshot state
  if (!ui.paused && !ui.help) step(dt * (ui.fast ? 2 : 1));
  drawScaled();
}
function drawScaled() {
  ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
  drawGame(ctx, match, ui);
}
function step(dt) {
  ui.time += dt;
  if (match.phase === 'aim') {
    if (keys.has('ArrowLeft') || keys.has('KeyA')) ui.angle = clamp(ui.angle + dt * 0.02, -0.075, 0.075);
    if (keys.has('ArrowRight') || keys.has('KeyD')) ui.angle = clamp(ui.angle - dt * 0.02, -0.075, 0.075);
    if (keys.has('KeyW') || keys.has('ArrowUp')) ui.power = clamp(ui.power + dt * 0.16, 0, 1);
    if (keys.has('KeyS') || keys.has('ArrowDown')) ui.power = clamp(ui.power - dt * 0.16, 0, 1);
    if (currentTeam(match) === 'ai') {
      if (!ui.aiPlan) { ui.aiPlan = chooseAiShot(match); match.aiIntent = ui.aiPlan.intent; aiTimer = 1.15; }
      aiTimer -= dt;
      if (aiTimer <= 0) aiThrow();
    }
  } else if (match.phase === 'slide') {
    const thrown = match.stones.find((s) => s.id === match.thrownId);
    const playerStone = thrown && thrown.team === 'you';
    ui.sweeping = playerStone ? (keys.has('Space') || mouseHeld) : match.call !== 'takeout';
    ui.sweepHeat = clamp(ui.sweepHeat + (ui.sweeping ? dt * 0.55 : -dt * 0.8), 0, 1);
    if (ui.sweeping && thrown && !thrown.removed) {
      ui.trail.push({ x: thrown.x + 0.9, y: thrown.y });
      if (ui.trail.length > 90) ui.trail.shift();
      if (Math.floor(ui.time * 6) !== Math.floor((ui.time - dt) * 6)) audio.sweepTick();
    }
    // Fixed substeps keep collisions stable at takeout weight.
    const sub = 4;
    for (let i = 0; i < sub && match.phase === 'slide'; i++) {
      const events = advanceSlide(match, dt / sub, ui.sweeping, ui.surgeOn);
      for (const e of events) {
        if (e.type === 'hit') audio.click(e.strength);
        if (e.type === 'endScored') audio.score(e.result.team === 'you');
      }
      if (events.length) announce();
    }
    if (match.phase !== 'slide') { ui.sweeping = false; ui.surgeOn = false; }
  }
}
requestAnimationFrame(frame);
