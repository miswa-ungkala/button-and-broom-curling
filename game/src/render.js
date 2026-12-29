// Rendering: the whole match on one 1280x800 frame — sheet from above,
// house and both teams' stones, brush trail, score, hammer, end, weight
// and sweep meters, Mira's intent and the objective, grouped and readable.
import { SHEET, TEAMS, MATCH, CALLS, SHOT_SPEED, powerForSpeed } from './config.js';
import { countingStones, currentTeam, iceOf, stonesLeft } from './match.js';
import { distToButton, predictPath, stoneSpeed } from './physics.js';
import { readPlayer } from './ai-skip.js';

export const VIEW = { w: 1280, h: 800, sheetX: 28, sheetY: 330, scale: 1224 / SHEET.length };
export function px(wx) { return VIEW.sheetX + wx * VIEW.scale; }
export function py(wy) { return VIEW.sheetY - wy * VIEW.scale; }
export const BUTTONS = [
  { id: 'guard', x: 44, y: 626, w: 104, h: 46, label: '1 GUARD' },
  { id: 'draw', x: 158, y: 626, w: 104, h: 46, label: '2 DRAW' },
  { id: 'takeout', x: 272, y: 626, w: 116, h: 46, label: '3 TAKEOUT' },
  { id: 'curl', x: 44, y: 684, w: 158, h: 42, label: 'Q/E CURL' },
  { id: 'surge', x: 212, y: 684, w: 176, h: 42, label: 'E? SURGE' },
  { id: 'deliver', x: 690, y: 726, w: 170, h: 50, label: 'DELIVER ⏎' },
];
export function buttonAt(x, y) {
  return BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

const INK = '#0b2e3a', PAPER = '#eaf6f8', TEAL = '#0e4a5a', GOLD = '#ffd166';
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(7,42,54,0.92)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,230,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}

export function drawGame(ctx, m, ui) {
  ctx.fillStyle = '#06222b'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawAurora(ctx, ui.time);
  drawTopBar(ctx, m, ui);
  drawSheet(ctx, m, ui);
  drawBottomPanels(ctx, m, ui);
  if (m.phase === 'endBanner' || m.phase === 'matchEnd') drawBanner(ctx, m);
  if (ui.help) drawHelp(ctx);
  if (ui.paused) { panel(ctx, 520, 300, 240, 64); text(ctx, 'PAUSED — P to resume', 640, 332, 22, PAPER, 'center'); }
}

function drawAurora(ctx, time) {
  const bands = [['rgba(64,224,170,0.20)', 26, 0], ['rgba(90,160,255,0.16)', 44, 2.1], ['rgba(190,110,255,0.12)', 62, 4.2]];
  for (const [color, base, phase] of bands) {
    ctx.beginPath(); ctx.moveTo(0, base + 30);
    for (let x = 0; x <= VIEW.w; x += 32) ctx.lineTo(x, base + Math.sin(x / 190 + phase + time * 0.25) * 14);
    ctx.lineTo(VIEW.w, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  }
}

function drawTopBar(ctx, m, ui) {
  text(ctx, 'BUTTON & BROOM', 30, 30, 30, PAPER);
  text(ctx, 'AURORA CURLING · 4 ENDS · 8 STONES', 30, 62, 15, '#9fd8e2');
  // Score, end and hammer — the three numbers that decide the match.
  panel(ctx, 408, 10, 464, 82);
  text(ctx, 'YOU', 478, 34, 20, TEAMS.you.light, 'center');
  text(ctx, 'MIRA', 802, 34, 20, TEAMS.ai.light, 'center');
  text(ctx, `${m.scores.you} — ${m.scores.ai}`, 640, 58, 44, '#ffffff', 'center', 900);
  text(ctx, m.extraEnd ? 'EXTRA END' : `END ${Math.min(m.end, MATCH.ends)} / ${MATCH.ends}`, 640, 24, 16, GOLD, 'center');
  const hammerX = m.hammer === 'you' ? 478 : 802;
  text(ctx, '🔨 HAMMER', hammerX, 56, 14, GOLD, 'center');
  // Stones remaining as pips, filled = still to throw.
  for (const team of ['you', 'ai']) {
    const left = stonesLeft(m, team);
    const x0 = team === 'you' ? 424 : 742;
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.beginPath(); ctx.arc(x0 + i * 15, 76, 5.5, 0, 7);
      ctx.fillStyle = i < left ? TEAMS[team].main : 'rgba(255,255,255,0.18)'; ctx.fill();
    }
  }
  const ice = iceOf(m);
  text(ctx, `ICE: ${ice.name}`, 1250, 28, 20, '#b8f1ff', 'right');
  text(ctx, ice.note, 1250, 54, 15, '#9fd8e2', 'right', 600);
  text(ctx, `AURORA SURGE  YOU ${'◆'.repeat(m.surge.you)}${'◇'.repeat(1 - m.surge.you)}   MIRA ${'◆'.repeat(m.surge.ai)}${'◇'.repeat(1 - m.surge.ai)}`,
    1250, 78, 15, GOLD, 'right');
  if (ui.fast) text(ctx, '2× SPEED (F)', 30, 88, 14, GOLD);
}

function drawSheet(ctx, m, ui) {
  const top = py(SHEET.halfWidth), bottom = py(-SHEET.halfWidth);
  // Boards, then ice.
  rr(ctx, 16, top - 16, 1248, bottom - top + 32, 18); ctx.fillStyle = '#0a3d4d'; ctx.fill();
  const grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, '#dff2f7'); grad.addColorStop(0.5, '#f4fbfd'); grad.addColorStop(1, '#d3eaf2');
  ctx.fillStyle = grad; ctx.fillRect(px(0), top, SHEET.length * VIEW.scale, bottom - top);
  // Pebbled ice speckle (deterministic hash, no stored texture).
  ctx.fillStyle = 'rgba(120,180,200,0.20)';
  for (let i = 0; i < 420; i++) {
    const hx = Math.sin(i * 127.1) * 43758.5, hy = Math.sin(i * 311.7) * 12543.8;
    ctx.fillRect(px((hx - Math.floor(hx)) * SHEET.length), top + (hy - Math.floor(hy)) * (bottom - top), 2.4, 2.4);
  }
  // Lines: centre, hog, tee, back; hack at the left.
  ctx.strokeStyle = 'rgba(30,90,120,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px(0), VIEW.sheetY); ctx.lineTo(px(SHEET.length), VIEW.sheetY); ctx.stroke();
  ctx.fillStyle = 'rgba(20,90,120,0.10)';
  ctx.font = '900 44px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('A U R O R A   R I N K', px(14), py(3.4));
  for (const wx of [10, 18, 26]) {
    ctx.strokeStyle = 'rgba(30,90,120,0.25)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(px(wx), top + 8); ctx.lineTo(px(wx), bottom - 8); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, `${wx} m`, px(wx), bottom - 16, 12, 'rgba(51,86,107,0.7)', 'center');
  }
  const line = (wx, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(px(wx), top); ctx.lineTo(px(wx), bottom); ctx.stroke(); };
  line(SHEET.hogX, '#d92b3a', 5); line(SHEET.backX, '#33566b', 4);
  text(ctx, 'HOG LINE', px(SHEET.hogX), top + 14, 13, '#d92b3a', 'center');
  text(ctx, 'BACK LINE', px(SHEET.backX), top + 14, 13, '#33566b', 'center');
  ctx.fillStyle = '#33566b'; ctx.fillRect(px(SHEET.hackX) - 16, VIEW.sheetY - 14, 10, 28);
  text(ctx, 'HACK', px(SHEET.hackX), VIEW.sheetY + 34, 13, '#33566b', 'center');
  // Free-guard zone shading between hog line and house.
  ctx.fillStyle = 'rgba(255,209,102,0.20)';
  ctx.fillRect(px(SHEET.hogX), top, px(SHEET.teeX - SHEET.houseR) - px(SHEET.hogX), bottom - top);
  text(ctx, 'FREE-GUARD ZONE', (px(SHEET.hogX) + px(SHEET.teeX - SHEET.houseR)) / 2, bottom - 14, 12, '#8a6a10', 'center');
  drawHouse(ctx);
  drawBrushTrail(ctx, ui);
  if (m.phase === 'aim') drawAim(ctx, m, ui);
  const counting = countingStones(m);
  for (const s of m.stones) if (!s.removed) drawStone(ctx, s, counting.stones.includes(s));
  if (m.phase === 'aim' && currentTeam(m) === 'you') {
    drawStone(ctx, { x: SHEET.hackX, y: 0, team: 'you', id: 0 }, false);
  }
  drawSweepers(ctx, m, ui);
  // Counting badge beside the house.
  if (counting.team) {
    const label = `${counting.team === 'you' ? 'YOU' : 'MIRA'} COUNT ${counting.stones.length}`;
    panel(ctx, px(SHEET.teeX) - 92, bottom - 64, 184, 38, counting.team === 'you' ? 'rgba(143,20,32,0.92)' : 'rgba(154,100,0,0.92)');
    text(ctx, label, px(SHEET.teeX), bottom - 45, 19, '#fff', 'center', 900);
  }
  text(ctx, m.message, 640, bottom + 30, 18, PAPER, 'center', 700);
}

function drawHouse(ctx) {
  const cx = px(SHEET.teeX), cy = VIEW.sheetY, s = VIEW.scale;
  const ring = (r, color) => { ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, 7); ctx.fillStyle = color; ctx.fill(); };
  ring(SHEET.houseR, '#2b6cb0'); ring(SHEET.ring8R, '#ffffff'); ring(SHEET.ring4R, '#d92b3a'); ring(SHEET.buttonR, '#ffffff');
  ctx.strokeStyle = 'rgba(20,60,90,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - SHEET.houseR * s, cy); ctx.lineTo(cx + SHEET.houseR * s, cy);
  ctx.moveTo(cx, cy - SHEET.houseR * s); ctx.lineTo(cx, cy + SHEET.houseR * s); ctx.stroke();
  text(ctx, 'BUTTON', cx, cy + SHEET.houseR * s + 16, 13, '#33566b', 'center');
}

function drawStone(ctx, s, counting) {
  const x = px(s.x), y = py(s.y), r = SHEET.stoneR * VIEW.scale * 1.28, team = TEAMS[s.team];
  ctx.beginPath(); ctx.ellipse(x + 3, y + 5, r, r * 0.82, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,50,70,0.28)'; ctx.fill();
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r);
  grad.addColorStop(0, '#fdfdfd'); grad.addColorStop(0.65, '#c9d4da'); grad.addColorStop(1, '#8fa3ad');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#5d7482'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 7); ctx.fillStyle = team.main; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.30, 0, 7); ctx.fillStyle = team.dark; ctx.fill();
  ctx.strokeStyle = team.light; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - r * 0.42, y); ctx.lineTo(x + r * 0.42, y); ctx.stroke();
  if (counting) {
    ctx.setLineDash([6, 5]); ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBrushTrail(ctx, ui) {
  if (!ui.trail || ui.trail.length < 2) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 1; i < ui.trail.length; i++) {
    const a = ui.trail[i - 1], b = ui.trail[i];
    ctx.strokeStyle = `rgba(38,190,170,${0.16 + 0.55 * (i / ui.trail.length)})`;
    ctx.lineWidth = 19;
    ctx.beginPath(); ctx.moveTo(px(a.x), py(a.y)); ctx.lineTo(px(b.x), py(b.y)); ctx.stroke();
  }
}

function drawAim(ctx, m, ui) {
  const plan = currentTeam(m) === 'ai' && ui.aiPlan ? ui.aiPlan : ui;
  const speed = plan.speed ?? (SHOT_SPEED.min + ui.power * (SHOT_SPEED.max - SHOT_SPEED.min));
  const ghost = predictPath(plan.angle ?? ui.angle, speed, plan.curl ?? ui.curl, iceOf(m));
  ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(11,46,58,0.75)'; ctx.lineWidth = 3.5;
  ctx.beginPath();
  ghost.points.forEach((p, i) => (i ? ctx.lineTo(px(p.x), py(p.y)) : ctx.moveTo(px(p.x), py(p.y))));
  ctx.stroke(); ctx.setLineDash([]);
  const rx = px(ghost.rest.x), ry = py(ghost.rest.y);
  ctx.strokeStyle = ghost.hogged ? '#d92b3a' : '#0e7a5f'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(rx, ry, SHEET.stoneR * VIEW.scale, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(rx - 8, ry); ctx.lineTo(rx + 8, ry); ctx.moveTo(rx, ry - 8); ctx.lineTo(rx, ry + 8); ctx.stroke();
  ui.ghost = ghost;
}

function drawSweepers(ctx, m, ui) {
  const stone = m.stones.find((s) => s.id === m.thrownId);
  if (!stone || stone.removed || stoneSpeed(stone) < 0.4 || m.phase !== 'slide') return;
  const team = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const bx = stone.x + 1.05, by = stone.y + side * 0.95;
    const scrub = ui.sweeping ? Math.sin(ui.time * 22 + side) * 0.28 : 0;
    // Brush head scrubbing the ice ahead of the stone.
    ctx.save(); ctx.translate(px(bx + scrub * 0.4), py(by - side * 0.42)); ctx.rotate(side * 0.5);
    ctx.fillStyle = ui.sweeping ? '#12b886' : '#7a8b94'; ctx.fillRect(-15, -4, 30, 8); ctx.restore();
    ctx.strokeStyle = '#5d7482'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px(bx), py(by)); ctx.lineTo(px(bx + scrub * 0.4), py(by - side * 0.42)); ctx.stroke();
    // Sweeper from above: shoulders in team colours, head, sliding foot.
    ctx.beginPath(); ctx.arc(px(bx), py(by), 10.5, 0, 7); ctx.fillStyle = team.main; ctx.fill();
    ctx.beginPath(); ctx.arc(px(bx + 0.12), py(by), 6.5, 0, 7); ctx.fillStyle = '#f2c9a0'; ctx.fill();
  }
  if (ui.sweeping) text(ctx, ui.surgeOn ? 'AURORA SURGE SWEEP!' : 'SWEEP! SWEEP!', px(stone.x), py(stone.y) - 46, 19, '#0e7a5f', 'center', 900);
}

function drawBottomPanels(ctx, m, ui) {
  // Left: shot call, curl, surge, objective.
  panel(ctx, 28, 590, 376, 196);
  text(ctx, 'SHOT CALL', 44, 608, 16, '#9fd8e2');
  for (const b of BUTTONS.slice(0, 3)) {
    const active = ui.call === b.id && currentTeam(m) === 'you';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = active ? TEAMS.you.main : 'rgba(255,255,255,0.10)'; ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + 17, 17, '#fff', 'center', 900);
    text(ctx, CALLS[b.id].blurb, b.x + b.w / 2, b.y + 36, 11.5, active ? '#ffd9dd' : '#9fd8e2', 'center', 600);
  }
  const curlB = BUTTONS[3], surgeB = BUTTONS[4];
  rr(ctx, curlB.x, curlB.y, curlB.w, curlB.h, 10); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
  text(ctx, `CURL ${ui.curl > 0 ? '↖ IN-TURN' : '↙ OUT-TURN'} (Q)`, curlB.x + curlB.w / 2, curlB.y + 21, 16, PAPER, 'center');
  rr(ctx, surgeB.x, surgeB.y, surgeB.w, surgeB.h, 10);
  ctx.fillStyle = m.surgeArmed ? '#12b886' : 'rgba(255,255,255,0.10)'; ctx.fill();
  text(ctx, `AURORA SURGE ×${m.surge.you} (E)`, surgeB.x + surgeB.w / 2, surgeB.y + 21, 16, m.surgeArmed ? '#04241c' : PAPER, 'center', 900);
  text(ctx, 'OBJECTIVE: closest stone scores. Win in 4 ends.', 44, 752, 14.5, GOLD, 'left', 700);
  text(ctx, 'Guards protected for the first 4 stones each end.', 44, 772, 13.5, '#9fd8e2', 'left', 600);
  // Centre: weight meter with call zones, ghost readout, sweep meter.
  panel(ctx, 416, 590, 456, 196);
  const speed = SHOT_SPEED.min + ui.power * (SHOT_SPEED.max - SHOT_SPEED.min);
  text(ctx, 'WEIGHT (W/S or wheel)', 432, 608, 16, '#9fd8e2');
  text(ctx, `${speed.toFixed(1)} m/s`, 856, 608, 20, '#fff', 'right', 900);
  const barX = 432, barW = 424, barY = 624;
  const zones = [[SHOT_SPEED.min, 12.5, '#3a86c8', 'GUARD'], [12.5, 14.6, '#12b886', 'DRAW'], [14.6, SHOT_SPEED.max, '#e8590c', 'TAKEOUT']];
  for (const [lo, hi, color, label] of zones) {
    const x = barX + powerForSpeed(lo) * barW, w = (powerForSpeed(hi) - powerForSpeed(lo)) * barW;
    ctx.fillStyle = color; ctx.fillRect(x, barY, w, 26);
    text(ctx, label, x + w / 2, barY + 13, 13, '#fff', 'center', 900);
  }
  const markerX = barX + ui.power * barW;
  ctx.fillStyle = '#fff'; ctx.beginPath();
  ctx.moveTo(markerX, barY + 30); ctx.lineTo(markerX - 8, barY + 42); ctx.lineTo(markerX + 8, barY + 42); ctx.closePath(); ctx.fill();
  ctx.fillRect(markerX - 2, barY, 4, 26);
  const ghost = ui.ghost;
  const restText = m.phase !== 'aim' ? 'stone away — hold SPACE to sweep it home'
    : ghost ? (ghost.hogged ? 'GHOST REST: short of the hog line — HOGGED'
      : `GHOST REST: ${Math.hypot(ghost.rest.x - SHEET.teeX, ghost.rest.y).toFixed(2)} m from the button (no sweep)`)
    : '';
  text(ctx, restText, 432, 672, 15.5, GOLD, 'left', 700);
  text(ctx, 'SWEEP', 432, 700, 15, '#9fd8e2');
  rr(ctx, 500, 690, 200, 20, 8); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  if (ui.sweepHeat > 0) { rr(ctx, 500, 690, 200 * Math.min(1, ui.sweepHeat), 20, 8); ctx.fillStyle = '#12b886'; ctx.fill(); }
  text(ctx, ui.sweeping ? 'BRUSHES DOWN!' : 'hold SPACE to sweep', 712, 700, 13.5, '#9fd8e2', 'left', 600);
  const deliver = BUTTONS[5];
  rr(ctx, deliver.x, deliver.y, deliver.w, deliver.h, 12);
  ctx.fillStyle = m.phase === 'aim' && currentTeam(m) === 'you' ? TEAMS.you.main : 'rgba(255,255,255,0.12)'; ctx.fill();
  text(ctx, 'DELIVER ⏎', deliver.x + deliver.w / 2, deliver.y + 25, 20, '#fff', 'center', 900);
  text(ctx, 'mouse aim · ←/→ fine aim', 432, 752, 14, '#9fd8e2', 'left', 600);
  text(ctx, 'P pause · F 2× · H help · M mute · R restart', 432, 772, 14, '#9fd8e2', 'left', 600);
  // Right: Mira's intent, her read on you, and the shot feed.
  panel(ctx, 884, 590, 368, 196);
  text(ctx, 'MIRA THE ICE-READER', 900, 608, 16, TEAMS.ai.light);
  wrapText(ctx, m.aiIntent || 'Mira is studying the house…', 900, 634, 336, 16.5, '#fff');
  text(ctx, readPlayer(m), 900, 684, 13.5, GOLD, 'left', 700);
  m.feed.forEach((line, i) => text(ctx, `· ${line.length > 47 ? line.slice(0, 46) + '…' : line}`, 900, 712 + i * 22, 13, '#cfe9ef', 'left', 600));
  if (ui.muted) text(ctx, 'MUTED (M)', 1236, 608, 13, '#9fd8e2', 'right');
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(`${line} ${w}`).width > maxW && line) { text(ctx, line, x, yy, size, color); yy += size + 5; line = w; }
    else line = line ? `${line} ${w}` : w;
  }
  if (line) text(ctx, line, x, yy, size, color);
}

function drawBanner(ctx, m) {
  panel(ctx, 340, 196, 600, 300, 'rgba(6,34,43,0.94)');
  const title = m.phase === 'matchEnd'
    ? (m.winner === 'you' ? '🏆 YOU WIN THE AURORA CUP' : 'MIRA TAKES THE AURORA CUP')
    : m.message;
  text(ctx, title, 640, 244, m.phase === 'matchEnd' ? 34 : 26, '#fff', 'center', 900);
  text(ctx, `FINAL  YOU ${m.scores.you} — ${m.scores.ai} MIRA`, 640, 292, 26, GOLD, 'center', 900);
  // End-by-end scoreboard in the sport's own spirit.
  const x0 = 640 - (m.endScores.length * 92) / 2;
  m.endScores.forEach((e, i) => {
    const x = x0 + i * 92;
    panel(ctx, x, 322, 82, 86, 'rgba(255,255,255,0.08)');
    text(ctx, `END ${e.end}`, x + 41, 342, 14, '#9fd8e2', 'center');
    text(ctx, e.team ? String(e.points) : '0', x + 41, 374, 34, e.team === 'you' ? TEAMS.you.light : e.team === 'ai' ? TEAMS.ai.light : '#9fd8e2', 'center', 900);
    text(ctx, e.team === 'you' ? 'YOU' : e.team === 'ai' ? 'MIRA' : 'BLANK', x + 41, 396, 13, PAPER, 'center');
  });
  text(ctx, m.phase === 'matchEnd' ? 'Press R for a rematch on fresh ice' : 'Press ENTER for the next end',
    640, 452, 19, PAPER, 'center');
}

function drawHelp(ctx) {
  panel(ctx, 290, 120, 700, 470, 'rgba(6,34,43,0.96)');
  text(ctx, 'HOW TO PLAY — BUTTON & BROOM', 640, 158, 26, '#fff', 'center', 900);
  const lines = [
    'Mouse aims · ←/→ fine aim · W/S or wheel sets weight · Q flips curl',
    '1/2/3 call Guard / Draw / Takeout · ENTER or click DELIVER to throw',
    'While your stone slides, HOLD SPACE (or mouse) to sweep: it runs',
    'farther and straighter. E arms your once-a-match Aurora Surge sweep.',
    '',
    'Only the team with the stone closest to the button scores — one',
    'point for every stone nearer than the opponent\u2019s best. The hammer',
    'throws last; scoring hands the hammer over, a blank end keeps it.',
    'First 4 stones: guards in the gold zone cannot be removed.',
    'A stone stopping short of the hog line is removed. 4 ends; a tie',
    'goes to an extra end. Ice changes every end — read the top right.',
    '',
    'Mira announces every call and reads your habits. Plan against her.',
    'P pause · F double speed · M mute · R restart · H close help',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 198 + i * 26, 17, i < 4 ? GOLD : PAPER, 'center', 600));
}
