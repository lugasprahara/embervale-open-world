// EMBERVALE — interface: HUD, minimap, vale map, satchel & crafting,
// dialogue, title and help. Parchment panels, lantern-gold trim, and
// every system the brief asks for visible at a glance.

import { VIEW, LANDMARKS, ROADS, CONTROLS, TITLE_LINES, shoreX } from './config.js';
import {
  WORLD, ITEMS, UPGRADES, SIDE_TASKS, currentStage, stageProgress,
  formatClock, phaseName, daylight, clamp, bearingTo, compassWord,
} from './logic.js';
import { roundRect } from './render.js';

const INK = '#3a2c1e';
const PARCH = 'rgba(250,241,220,0.94)';
const TRIM = '#b98a4a';

export function panel(g, x, y, w, h, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(40,28,16,0.35)';
  roundRect(g, x + 4, y + 6, w, h, 14); g.fill();
  g.fillStyle = PARCH;
  roundRect(g, x, y, w, h, 14); g.fill();
  g.strokeStyle = TRIM; g.lineWidth = 2.5; g.stroke();
  g.strokeStyle = 'rgba(185,138,74,0.45)'; g.lineWidth = 1.2;
  roundRect(g, x + 6, y + 6, w - 12, h - 12, 10); g.stroke();
  g.restore();
}

function text(g, str, x, y, size = 15, colour = INK, align = 'left', bold = false, italic = false) {
  g.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  g.fillStyle = colour;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

function wrap(g, str, x, y, maxWidth, lineHeight, size = 15, colour = INK, italic = false) {
  g.font = `${italic ? 'italic ' : ''}${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxWidth && line) {
      text(g, line, x, yy, size, colour, 'left', false, italic);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) text(g, line, x, yy, size, colour, 'left', false, italic);
  return yy + lineHeight;
}

function heart(g, x, y, s, filled) {
  g.fillStyle = filled ? '#e5534b' : 'rgba(120,100,90,0.4)';
  g.beginPath();
  g.moveTo(x, y + s * 0.85);
  g.bezierCurveTo(x - s * 1.25, y - s * 0.1, x - s * 0.62, y - s * 1.05, x, y - s * 0.38);
  g.bezierCurveTo(x + s * 0.62, y - s * 1.05, x + s * 1.25, y - s * 0.1, x, y + s * 0.85);
  g.fill();
  if (filled) {
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.ellipse(x - s * 0.38, y - s * 0.42, s * 0.24, s * 0.15, -0.6, 0, Math.PI * 2); g.fill();
  }
}

// ---- HUD -----------------------------------------------------------------

export function drawHUD(g, S) {
  const t = S.elapsed;
  // Hearts, stamina, coins — top left on a soft dark ribbon.
  g.fillStyle = 'rgba(32,24,16,0.55)';
  roundRect(g, 14, 12, 252, 74, 13); g.fill();
  g.strokeStyle = 'rgba(220,180,110,0.5)'; g.lineWidth = 1.6; g.stroke();
  for (let i = 0; i < S.maxHearts; i++) {
    const pulse = i === Math.ceil(S.hearts) - 1 && S.hearts <= 2 ? 1 + Math.sin(t * 6) * 0.12 : 1;
    heart(g, 40 + i * 30, 34, 11 * pulse, i < S.hearts);
  }
  // Stamina bar.
  g.fillStyle = 'rgba(255,250,235,0.25)';
  roundRect(g, 26, 56, 150, 11, 5.5); g.fill();
  const stamFrac = clamp(S.stamina / S.maxStamina, 0, 1);
  g.fillStyle = stamFrac > 0.28 ? '#8fd67f' : '#e8a83c';
  if (stamFrac > 0.01) { roundRect(g, 26, 56, 150 * stamFrac, 11, 5.5); g.fill(); }
  text(g, 'stamina', 101, 62, 10, 'rgba(255,246,225,0.9)', 'center', true);
  // Coins and flare readiness.
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.arc(202, 61, 9, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9a227'; g.lineWidth = 2; g.stroke();
  text(g, '✦', 202, 62, 10, '#a86a1e', 'center', true);
  text(g, String(S.inv.coin), 218, 62, 16, '#ffeecb', 'left', true);
  if (S.flareCooldown > 0) {
    text(g, `flare ${S.flareCooldown.toFixed(1)}s`, 218, 34, 12, 'rgba(255,220,170,0.85)', 'left');
  } else {
    text(g, 'flare ready ✦', 218, 34, 12, '#ffd98a', 'left', true);
  }

  drawQuestTracker(g, S);
  drawClock(g, S);
  drawMinimap(g, S);
  drawHotbar(g, S);
  drawObjectiveArrow(g, S);

  // Interaction prompt, bottom centre.
  if (S.prompt && S.mode === 'play' && !S.dialogue) {
    g.font = 'bold 16px Georgia, serif';
    const w = g.measureText(S.prompt).width + 64;
    g.fillStyle = 'rgba(32,24,16,0.72)';
    roundRect(g, VIEW.w / 2 - w / 2, VIEW.h - 96, w, 36, 18); g.fill();
    g.strokeStyle = 'rgba(255,217,138,0.8)'; g.lineWidth = 1.8; g.stroke();
    g.fillStyle = '#ffd98a';
    roundRect(g, VIEW.w / 2 - w / 2 + 10, VIEW.h - 90, 24, 24, 6); g.fill();
    text(g, 'E', VIEW.w / 2 - w / 2 + 22, VIEW.h - 77, 15, INK, 'center', true);
    text(g, S.prompt, VIEW.w / 2 + 14, VIEW.h - 77, 16, '#fff3d8', 'center');
  }
  // Toasts (quest updates, pickups of note).
  let ty = 104;
  for (const toast of S.toasts) {
    const a = clamp(toast.life / 0.6, 0, 1) * clamp((4.6 - toast.life) / 0.4 + 1, 0, 1);
    g.save(); g.globalAlpha = Math.min(1, a);
    g.font = 'bold 16px Georgia, serif';
    const w = Math.min(560, g.measureText(toast.text).width + 44);
    panel(g, VIEW.w / 2 - w / 2, ty, w, toast.sub ? 58 : 40);
    text(g, toast.text, VIEW.w / 2, ty + 20, 16, INK, 'center', true);
    if (toast.sub) text(g, toast.sub, VIEW.w / 2, ty + 42, 13.5, '#7a5c34', 'center', false, true);
    g.restore();
    ty += toast.sub ? 68 : 50;
  }
  // Sound + mode hints, bottom right corner.
  text(g, S.muted ? '♪ off (N)' : '♪ on (N)', VIEW.w - 16, VIEW.h - 16, 12.5,
    'rgba(255,243,216,0.85)', 'right');
}

function drawQuestTracker(g, S) {
  const stage = currentStage(S.quest);
  const prog = stageProgress(S);
  const x = 14, y = 96, w = 330;
  const h = prog ? 104 : 88;
  g.fillStyle = 'rgba(32,24,16,0.55)';
  roundRect(g, x, y, w, h, 13); g.fill();
  g.strokeStyle = 'rgba(220,180,110,0.5)'; g.lineWidth = 1.6; g.stroke();
  text(g, '✦ ' + stage.title.toUpperCase(), x + 16, y + 20, 13, '#ffd98a', 'left', true);
  wrap(g, stage.objective, x + 16, y + 42, w - 32, 19, 15.5, '#fff6e2');
  if (prog) {
    const bw = w - 32;
    g.fillStyle = 'rgba(255,250,235,0.22)';
    roundRect(g, x + 16, y + h - 30, bw, 13, 6.5); g.fill();
    g.fillStyle = '#ffb347';
    if (prog.have > 0) { roundRect(g, x + 16, y + h - 30, bw * (prog.have / prog.goal), 13, 6.5); g.fill(); }
    text(g, `${prog.have} / ${prog.goal}`, x + w / 2, y + h - 23, 12, '#3a2c1e', 'center', true);
  }
  // Side tasks still open, one quiet line each.
  const open = SIDE_TASKS.filter((task) => !S.quest.sideDone.includes(task.id));
  let sy = y + h + 18;
  for (const task of open.slice(0, 2)) {
    const label = `· ${task.title}: ${Math.min(S.inv[task.item] || 0, task.goal)}/${task.goal} ${ITEMS[task.item].name.toLowerCase()}s`;
    g.font = '12.5px Georgia, serif';
    g.fillStyle = 'rgba(32,24,16,0.5)';
    roundRect(g, x + 2, sy - 10, g.measureText(label).width + 14, 20, 9); g.fill();
    text(g, label, x + 9, sy, 12.5, 'rgba(255,243,216,0.92)');
    sy += 23;
  }
}

function drawClock(g, S) {
  const cx = VIEW.w - 208, cy = 52, r = 38;
  g.fillStyle = 'rgba(32,24,16,0.55)';
  g.beginPath(); g.arc(cx, cy, r + 8, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(220,180,110,0.55)'; g.lineWidth = 1.8; g.stroke();
  // Sky disc: gradient by daylight, sun and moon on their arcs.
  const day = daylight(S.time);
  const sky = g.createLinearGradient(0, cy - r, 0, cy + r);
  sky.addColorStop(0, day > 0.6 ? '#7ec3e8' : day > 0.35 ? '#e8a86e' : '#232c52');
  sky.addColorStop(1, day > 0.6 ? '#d8f0f8' : day > 0.35 ? '#f2d8a8' : '#3a4470');
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = sky; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  const sunAng = ((S.time - 6) / 12) * Math.PI;
  const sunX = cx - Math.cos(sunAng) * r * 0.72;
  const sunY = cy + 8 - Math.sin(sunAng) * r * 0.78;
  if (S.time > 5 && S.time < 20) {
    const glow = g.createRadialGradient(sunX, sunY, 1, sunX, sunY, 17);
    glow.addColorStop(0, 'rgba(255,240,180,0.95)');
    glow.addColorStop(1, 'rgba(255,200,100,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(sunX, sunY, 17, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd94d';
    g.beginPath(); g.arc(sunX, sunY, 7.5, 0, Math.PI * 2); g.fill();
  }
  const moonAng = (((S.time + 12) % 24) - 6) / 12 * Math.PI;
  const moonX = cx - Math.cos(moonAng) * r * 0.72;
  const moonY = cy + 8 - Math.sin(moonAng) * r * 0.78;
  if (day < 0.55) {
    g.fillStyle = '#f2f0e2';
    g.beginPath(); g.arc(moonX, moonY, 6.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = day > 0.35 ? '#e8a86e' : '#2c3560';
    g.beginPath(); g.arc(moonX + 3.5, moonY - 2, 5.5, 0, Math.PI * 2); g.fill();
  }
  // Hills silhouette.
  g.fillStyle = 'rgba(50,80,50,0.85)';
  g.beginPath();
  g.moveTo(cx - r, cy + r);
  g.quadraticCurveTo(cx - r * 0.4, cy + r * 0.42, cx, cy + r * 0.66);
  g.quadraticCurveTo(cx + r * 0.5, cy + r * 0.4, cx + r, cy + r * 0.72);
  g.lineTo(cx + r, cy + r);
  g.closePath(); g.fill();
  g.restore();
  text(g, formatClock(S.time), cx, cy + r + 22, 16, '#fff3d8', 'center', true);
  text(g, `${phaseName(S.time)} · ${S.weather}`, cx, cy + r + 42, 12.5, 'rgba(255,243,216,0.85)', 'center');
}

export function drawMinimap(g, S) {
  const w = 196, h = 150, x = VIEW.w - w - 14, y = 148;
  g.fillStyle = 'rgba(32,24,16,0.6)';
  roundRect(g, x - 5, y - 5, w + 10, h + 10, 13); g.fill();
  g.strokeStyle = 'rgba(220,180,110,0.6)'; g.lineWidth = 1.8; g.stroke();
  g.save();
  roundRect(g, x, y, w, h, 9); g.clip();
  // A window of the real ground around the keeper.
  const span = 1150;
  const sx = clamp(S.x - span / 2, 0, WORLD.w - span);
  const sy = clamp(S.y - span * (h / w) / 2, 0, WORLD.h - span * (h / w));
  g.drawImage(S.ground, sx * 0.5, sy * 0.5, span * 0.5, span * (h / w) * 0.5, x, y, w, h);
  const toMap = (wx, wy) => [x + ((wx - sx) / span) * w, y + ((wy - sy) / (span * (h / w))) * h];
  // Route line to the objective.
  if (S.objective) {
    const [ox, oy] = toMap(S.objective.x, S.objective.y);
    const [px, py] = toMap(S.x, S.y);
    g.strokeStyle = 'rgba(255,217,138,0.95)';
    g.lineWidth = 2.4; g.setLineDash([6, 5]);
    g.lineDashOffset = -S.elapsed * 22;
    g.beginPath(); g.moveTo(px, py); g.lineTo(ox, oy); g.stroke();
    g.setLineDash([]);
    const pulse = 1 + Math.sin(S.elapsed * 4) * 0.25;
    g.fillStyle = '#ffd94d';
    g.beginPath(); g.arc(clamp(ox, x + 9, x + w - 9), clamp(oy, y + 9, y + h - 9), 5.5 * pulse, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#a86a1e'; g.lineWidth = 1.8; g.stroke();
  }
  // Landmarks in range, NPCs as friendly dots.
  for (const l of LANDMARKS) {
    const [lx, ly] = toMap(l.x, l.y);
    if (lx < x + 4 || lx > x + w - 4 || ly < y + 4 || ly > y + h - 4) continue;
    g.fillStyle = '#fff3d8';
    g.beginPath(); g.arc(lx, ly, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(90,64,40,0.9)'; g.lineWidth = 1.2; g.stroke();
  }
  for (const npc of S.npcs) {
    const [nx, ny] = toMap(npc.x, npc.y);
    if (nx < x + 4 || nx > x + w - 4 || ny < y + 4 || ny > y + h - 4) continue;
    g.fillStyle = '#8fd67f';
    g.beginPath(); g.arc(nx, ny, 3.2, 0, Math.PI * 2); g.fill();
  }
  // Keeper arrow.
  const [px, py] = toMap(S.x, S.y);
  g.save(); g.translate(px, py); g.rotate(S.dir);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#3a2c1e'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath();
  g.fill(); g.stroke();
  g.restore();
  g.restore();
  text(g, 'M — vale map', x + w / 2, y + h + 16, 11.5, 'rgba(255,243,216,0.8)', 'center');
  // Compass rose.
  text(g, 'N', x + w - 12, y + 13, 13, '#fff3d8', 'center', true);
  g.fillStyle = '#ffd98a';
  g.beginPath(); g.moveTo(x + w - 12, y + 20); g.lineTo(x + w - 16, y + 30); g.lineTo(x + w - 8, y + 30);
  g.closePath(); g.fill();
}

function drawHotbar(g, S) {
  const items = ['shard', 'herb', 'wood', 'stone', 'apple', 'fish'];
  const slot = 54, gap = 8;
  const total = items.length * slot + (items.length - 1) * gap;
  const x0 = VIEW.w / 2 - total / 2, y = VIEW.h - 48;
  items.forEach((item, i) => {
    const x = x0 + i * (slot + gap);
    g.fillStyle = 'rgba(32,24,16,0.62)';
    roundRect(g, x, y, slot, 40, 10); g.fill();
    g.strokeStyle = 'rgba(220,180,110,0.5)'; g.lineWidth = 1.5; g.stroke();
    text(g, ITEMS[item].icon, x + 16, y + 20, 17, ITEMS[item].colour, 'center', true);
    text(g, String(S.inv[item] || 0), x + 38, y + 20, 16, '#fff3d8', 'center', true);
  });
  text(g, 'Tab — satchel & crafting', VIEW.w / 2, y - 12, 11.5, 'rgba(255,243,216,0.75)', 'center');
}

function drawObjectiveArrow(g, S) {
  if (!S.objective || S.mode !== 'play' || S.dialogue) return;
  const dx = S.objective.x - S.x, dy = S.objective.y - S.y;
  const d = Math.hypot(dx, dy);
  if (d < 520) return; // the light pillar covers it from here
  const ang = bearingTo(S.x, S.y, S.objective.x, S.objective.y);
  // Pin the arrow to an ellipse around the screen centre.
  const ex = clamp(VIEW.w / 2 + Math.cos(ang) * (VIEW.w / 2 - 92), 84, VIEW.w - 84);
  const ey = clamp(VIEW.h / 2 + Math.sin(ang) * (VIEW.h / 2 - 92), 316, VIEW.h - 150);
  g.save(); g.translate(ex, ey);
  g.fillStyle = 'rgba(32,24,16,0.66)';
  g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,217,138,0.85)'; g.lineWidth = 2; g.stroke();
  g.rotate(ang);
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.moveTo(17, 0); g.lineTo(-9, -10); g.lineTo(-4, 0); g.lineTo(-9, 10); g.closePath(); g.fill();
  g.restore();
  text(g, `${Math.round(d / 10)}m ${compassWord(ang)}`, ex, ey + 44, 12.5, '#fff3d8', 'center', true);
  text(g, S.objective.label, ex, ey - 44, 12.5, '#ffd98a', 'center', true);
}

// ---- full vale map ---------------------------------------------------------

export function drawFullMap(g, S) {
  g.fillStyle = 'rgba(18,24,20,0.72)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const mx = 120, my = 44, mw = VIEW.w - 240, mh = VIEW.h - 110;
  panel(g, mx - 18, my - 18, mw + 36, mh + 62);
  text(g, 'THE VALE OF EMBERVALE', VIEW.w / 2, my - 2, 21, INK, 'center', true);
  const toMap = (wx, wy) => [mx + (wx / WORLD.w) * mw, my + 16 + (wy / WORLD.h) * (mh - 16)];
  g.save();
  roundRect(g, mx, my + 16, mw, mh - 16, 10); g.clip();
  g.drawImage(S.ground, 0, 0, WORLD.w * 0.5, WORLD.h * 0.5, mx, my + 16, mw, mh - 16);
  // Undiscovered country stays under a soft shroud.
  const cellW = mw / 17, cellH = (mh - 16) / 13;
  for (let cy = 0; cy < 13; cy++) {
    for (let cx = 0; cx < 17; cx++) {
      if (S.discovered.has(`${cx},${cy}`)) continue;
      g.fillStyle = 'rgba(52,58,66,0.55)';
      g.fillRect(mx + cx * cellW, my + 16 + cy * cellH, cellW + 1, cellH + 1);
    }
  }
  // Roads drawn bold, then the dashed quest route.
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const road of ROADS) {
    g.strokeStyle = 'rgba(255,244,214,0.85)'; g.lineWidth = 3.4;
    g.beginPath();
    road.forEach(([wx, wy], i) => {
      const [px, py] = toMap(wx, wy);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.stroke();
  }
  if (S.objective) {
    const [px, py] = toMap(S.x, S.y);
    const [ox, oy] = toMap(S.objective.x, S.objective.y);
    g.strokeStyle = '#e8a83c'; g.lineWidth = 3.4;
    g.setLineDash([9, 7]); g.lineDashOffset = -S.elapsed * 26;
    g.beginPath(); g.moveTo(px, py); g.lineTo(ox, oy); g.stroke();
    g.setLineDash([]);
    const pulse = 1 + Math.sin(S.elapsed * 4) * 0.3;
    g.fillStyle = '#ffd94d';
    g.beginPath(); g.arc(ox, oy, 8 * pulse, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#a86a1e'; g.lineWidth = 2.4; g.stroke();
    text(g, '✦', ox, oy + 1, 12, '#7a4a10', 'center', true);
  }
  // Landmark pins with names.
  const icons = {
    lighthouse: '♜', coastlantern: '✦', windmill: '✿', stones: '♟', shrine: '♱',
    watchtower: '♜', dock: '⚓', village: '⌂', bridge: '≈', stable: '♞',
    workbench: '⚒', orchard: '❀',
  };
  for (const l of LANDMARKS) {
    const [lx, ly] = toMap(l.x, l.y);
    const isLit = l.kind === 'coastlantern' && S.quest.lanternsLit.includes(l.id);
    g.fillStyle = isLit ? '#ffb347' : 'rgba(255,248,230,0.95)';
    g.beginPath(); g.arc(lx, ly, 10.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8a6844'; g.lineWidth = 1.8; g.stroke();
    text(g, icons[l.kind] || '·', lx, ly + 1, 12, '#6b4a1e', 'center', true);
    g.font = 'bold 11.5px Georgia, serif';
    const label = l.name.replace('Hollow Coast ', '').replace('Brindleford ', '');
    const lw = g.measureText(label).width + 10;
    // A few crowded pins carry their labels above or aside instead.
    const labelAt = {
      workbench: [lx + 34, ly - 14], village: [lx - 6, ly + 20],
      stable: [lx + 16, ly + 20], windmill: [lx + 20, ly + 20],
      orchard: [lx - 22, ly + 20],
    }[l.id] || [lx, ly + 20];
    g.fillStyle = 'rgba(250,241,220,0.88)';
    roundRect(g, labelAt[0] - lw / 2, labelAt[1] - 8, lw, 16, 8); g.fill();
    text(g, label, labelAt[0], labelAt[1], 11.5, INK, 'center', true);
  }
  // Region names in the old style.
  const regions = [
    [250, 1150, 'THE HOLLOW COAST', -Math.PI / 2], [2250, 420, 'THE EMBERWOOD', 0],
    [2550, 2420, 'THE ASHFEN', 0], [3020, 700, 'STONEFALL', Math.PI / 2],
    [1050, 1750, 'THE LOW MEADOWS', 0],
  ];
  for (const [wx, wy, name, rot] of regions) {
    const [rx, ry] = toMap(wx, wy);
    g.save(); g.translate(rx, ry); g.rotate(rot);
    text(g, name, 0, 0, 15, 'rgba(74,56,34,0.75)', 'center', true);
    g.restore();
  }
  // Keeper marker.
  const [px, py] = toMap(S.x, S.y);
  g.fillStyle = '#3f6d8e';
  g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.stroke();
  text(g, 'YOU', px, py - 18, 11, '#fff', 'center', true);
  g.restore();
  const stage = currentStage(S.quest);
  text(g, `Quest: ${stage.objective}   ·   M / Esc to close`, VIEW.w / 2, my + mh + 26, 14.5, INK, 'center');
  // Compass.
  text(g, 'N', mx + mw - 18, my + 42, 17, INK, 'center', true);
  g.fillStyle = '#a86a1e';
  g.beginPath();
  g.moveTo(mx + mw - 18, my + 52); g.lineTo(mx + mw - 24, my + 68); g.lineTo(mx + mw - 12, my + 68);
  g.closePath(); g.fill();
}

// ---- satchel, quests & crafting -------------------------------------------

export function drawSatchel(g, S) {
  g.fillStyle = 'rgba(18,24,20,0.66)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 150, y = 56, w = VIEW.w - 300, h = VIEW.h - 112;
  panel(g, x, y, w, h);
  text(g, 'THE KEEPER\u2019S SATCHEL', x + w / 2, y + 32, 22, INK, 'center', true);
  const nearBench = S.nearBench;
  text(g, nearBench
    ? 'At the workbench — press 1–5 to craft, Tab to close'
    : 'Crafting needs Bram\u2019s workbench in Brindleford (or the shrine) · Tab to close',
  x + w / 2, y + 58, 13.5, '#7a5c34', 'center', false, true);

  // Left column: goods.
  text(g, 'GOODS', x + 42, y + 92, 15, '#a86a1e', 'left', true);
  let iy = y + 122;
  for (const [id, item] of Object.entries(ITEMS)) {
    g.fillStyle = 'rgba(255,252,242,0.75)';
    roundRect(g, x + 34, iy - 17, 330, 36, 9); g.fill();
    g.strokeStyle = 'rgba(185,138,74,0.4)'; g.lineWidth = 1.2; g.stroke();
    text(g, item.icon, x + 58, iy, 19, item.colour, 'center', true);
    text(g, item.name, x + 82, iy - 6, 15, INK, 'left', true);
    text(g, item.blurb, x + 82, iy + 11, 11, '#8a7355', 'left', false, true);
    text(g, `× ${S.inv[id] || 0}`, x + 348, iy, 18, INK, 'right', true);
    iy += 44;
  }
  // Quests under the goods.
  const stage = currentStage(S.quest);
  const prog = stageProgress(S);
  text(g, 'QUEST', x + 42, iy + 8, 15, '#a86a1e', 'left', true);
  text(g, stage.title, x + 42, iy + 32, 16.5, INK, 'left', true);
  wrap(g, stage.objective + (prog ? `  (${prog.have}/${prog.goal})` : ''), x + 42, iy + 54, 330, 19, 14.5);
  let qy = iy + 96;
  for (const task of SIDE_TASKS) {
    const done = S.quest.sideDone.includes(task.id);
    text(g, done ? '✓' : '·', x + 46, qy, 14, done ? '#5d9e4a' : '#a86a1e', 'center', true);
    text(g, `${task.title} — ${Math.min(S.inv[task.item] || 0, task.goal)}/${task.goal} for ${task.giver} (${task.reward} coins)`,
      x + 62, qy, 12.5, done ? '#8a7355' : INK);
    qy += 21;
  }

  // Right column: upgrades.
  const ux = x + 400;
  text(g, 'CRAFTING', ux + 8, y + 92, 15, '#a86a1e', 'left', true);
  let uy = y + 122;
  UPGRADES.forEach((up, i) => {
    const owned = S.upgrades.includes(up.id);
    const locked = up.requires && !S.upgrades.includes(up.requires);
    const afford = Object.entries(up.cost).every(([item, n]) => (S.inv[item] || 0) >= n);
    g.fillStyle = owned ? 'rgba(220,240,205,0.85)' : afford && nearBench ? 'rgba(255,246,220,0.95)' : 'rgba(255,252,242,0.6)';
    roundRect(g, ux, uy - 20, w - 434, 78, 11); g.fill();
    g.strokeStyle = owned ? '#7ab56a' : afford && nearBench ? '#e8a83c' : 'rgba(185,138,74,0.4)';
    g.lineWidth = owned || (afford && nearBench) ? 2.4 : 1.2;
    g.stroke();
    // Key chip.
    g.fillStyle = owned ? '#7ab56a' : '#3a2c1e';
    roundRect(g, ux + 12, uy - 8, 26, 26, 7); g.fill();
    text(g, owned ? '✓' : String(i + 1), ux + 25, uy + 5, 15, '#fff6e2', 'center', true);
    text(g, up.name, ux + 50, uy - 4, 17, INK, 'left', true);
    const cost = Object.entries(up.cost)
      .map(([item, n]) => `${n} ${ITEMS[item].name}${(S.inv[item] || 0) >= n ? '' : ` (have ${S.inv[item] || 0})`}`)
      .join(' · ');
    text(g, owned ? 'Crafted and in use.' : locked ? `Needs ${UPGRADES.find((u) => u.id === up.requires).name} first.` : cost,
      ux + 50, uy + 17, 12.5, owned ? '#5d9e4a' : afford ? '#7a5c34' : '#b0553c');
    wrap(g, up.blurb, ux + 50, uy + 36, w - 500, 16, 12.5, '#6e5a40', true);
    uy += 90;
  });
  if (S.craftMessage) {
    text(g, S.craftMessage, ux + (w - 434) / 2, uy + 6, 15, '#a86a1e', 'center', true);
  }
}

// ---- dialogue --------------------------------------------------------------

export function drawDialogue(g, S) {
  const d = S.dialogue;
  if (!d) return;
  const w = 760, h = 168;
  const x = VIEW.w / 2 - w / 2, y = VIEW.h - h - 66;
  panel(g, x, y, w, h);
  // Portrait medallion.
  g.fillStyle = d.npc.cloak;
  g.beginPath(); g.arc(x + 62, y + 62, 42, 0, Math.PI * 2); g.fill();
  g.strokeStyle = TRIM; g.lineWidth = 3; g.stroke();
  g.fillStyle = d.npc.skin;
  g.beginPath(); g.arc(x + 62, y + 54, 21, 0, Math.PI * 2); g.fill();
  if (d.npc.hat === 'hood') {
    g.fillStyle = d.npc.cloak;
    g.beginPath(); g.arc(x + 62, y + 50, 25, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  } else if (d.npc.hat === 'bun') {
    g.fillStyle = '#8a8d90';
    g.beginPath(); g.arc(x + 62, y + 48, 21, Math.PI, 0); g.fill();
    g.beginPath(); g.arc(x + 62, y + 28, 9, 0, Math.PI * 2); g.fill();
  } else if (d.npc.hat === 'wide') {
    g.fillStyle = '#c9a86e';
    g.beginPath(); g.ellipse(x + 62, y + 44, 32, 8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + 62, y + 44, 17, Math.PI, 0); g.fill();
  } else {
    g.fillStyle = '#6b4a30';
    g.beginPath(); g.arc(x + 62, y + 48, 21, Math.PI, 0); g.fill();
  }
  g.fillStyle = '#33261c';
  g.beginPath(); g.arc(x + 55, y + 56, 2.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x + 69, y + 56, 2.4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(120,70,50,0.9)'; g.lineWidth = 2;
  g.beginPath(); g.arc(x + 62, y + 62, 6, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  g.fillStyle = d.npc.cloak;
  g.beginPath(); g.ellipse(x + 62, y + 96, 30, 16, 0, Math.PI, 0); g.fill();
  text(g, d.npc.name, x + 62, y + 128, 14.5, INK, 'center', true);
  text(g, d.npc.role, x + 62, y + 148, 11.5, '#8a7355', 'center', false, true);
  // The line itself, typed out.
  const shown = d.line.slice(0, Math.floor(d.chars));
  wrap(g, shown, x + 128, y + 44, w - 164, 25, 18.5);
  const done = d.chars >= d.line.length;
  const hint = d.index + 1 < d.lines.length ? 'E — next' : 'E — farewell';
  if (done) {
    const bob = Math.sin(S.elapsed * 4) * 2.5;
    text(g, `${hint}  ${d.index + 1}/${d.lines.length}`, x + w - 26, y + h - 24 + bob, 13.5, '#a86a1e', 'right', true);
  }
}

// ---- title, help, pause, victory ------------------------------------------

export const MENU_ITEMS = ['New Journey', 'Continue', 'How to Play'];

export function drawTitle(g, S) {
  const t = S.elapsed;
  // A gentle darkening at the edges so the title sits on the vale.
  const grad = g.createLinearGradient(0, 0, VIEW.w * 0.72, 0);
  grad.addColorStop(0, 'rgba(20,26,34,0.78)');
  grad.addColorStop(0.62, 'rgba(20,26,34,0.42)');
  grad.addColorStop(1, 'rgba(20,26,34,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 84;
  // Lantern sigil.
  const lx = x + 34, ly = 118 + Math.sin(t * 1.6) * 4;
  const glow = g.createRadialGradient(lx, ly, 2, lx, ly, 74);
  glow.addColorStop(0, 'rgba(255,205,120,0.75)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(lx, ly, 74, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#e8c98a'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(lx, ly - 46); g.lineTo(lx, ly - 30); g.stroke();
  g.fillStyle = '#2e2418';
  roundRect(g, lx - 19, ly - 30, 38, 52, 6); g.fill();
  g.strokeStyle = '#e8c98a'; g.lineWidth = 2.4; g.stroke();
  const flicker = 0.9 + Math.sin(t * 8) * 0.1;
  g.fillStyle = `rgba(255,${205 + Math.floor(25 * flicker)},120,1)`;
  roundRect(g, lx - 12, ly - 22, 24, 36, 4); g.fill();
  g.fillStyle = '#fff6d8';
  g.beginPath(); g.ellipse(lx, ly - 2, 6, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2e2418';
  g.beginPath(); g.moveTo(lx - 24, ly - 30); g.lineTo(lx, ly - 48); g.lineTo(lx + 24, ly - 30); g.closePath(); g.fill();
  g.strokeStyle = '#e8c98a'; g.stroke();

  text(g, 'EMBERVALE', x, 196, 76, '#fff3d8', 'left', true);
  text(g, 'Lanterns of the Hollow Coast', x + 4, 240, 27, '#ffd98a', 'left', false, true);
  g.strokeStyle = 'rgba(255,217,138,0.7)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x + 4, 262); g.lineTo(x + 430, 262); g.stroke();
  let ly2 = 292;
  for (const line of TITLE_LINES) {
    text(g, line, x + 4, ly2, 16.5, 'rgba(255,246,226,0.92)');
    ly2 += 25;
  }
  // Menu.
  let my = 424;
  MENU_ITEMS.forEach((item, i) => {
    const selected = S.menuIndex === i;
    const disabled = item === 'Continue' && !S.hasSave;
    if (selected) {
      g.fillStyle = 'rgba(255,217,138,0.18)';
      roundRect(g, x - 14, my - 24, 330, 48, 12); g.fill();
      g.strokeStyle = 'rgba(255,217,138,0.85)'; g.lineWidth = 2; g.stroke();
      text(g, '✦', x + 6, my, 19, '#ffd94d', 'center', true);
    }
    text(g, item, x + 30, my, 25,
      disabled ? 'rgba(200,190,170,0.45)' : selected ? '#fff6e2' : 'rgba(255,243,216,0.8)',
      'left', selected);
    if (disabled) text(g, '(no saved journey yet)', x + 190, my + 1, 13, 'rgba(200,190,170,0.5)', 'left', false, true);
    my += 58;
  });
  text(g, 'W/S or ↑/↓ to choose · Enter to begin · click works too', x + 4, my + 14, 13.5,
    'rgba(255,243,216,0.7)', 'left', false, true);
  text(g, 'An open-world lantern-keeping tale · WASD walk · E talk & gather · M map · Tab satchel',
    x + 4, VIEW.h - 30, 13.5, 'rgba(255,243,216,0.75)');
}

export function drawHelp(g, S) {
  g.fillStyle = 'rgba(18,24,20,0.7)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 720, h = 560;
  const x = VIEW.w / 2 - w / 2, y = VIEW.h / 2 - h / 2;
  panel(g, x, y, w, h);
  text(g, 'HOW TO KEEP THE LIGHT', x + w / 2, y + 40, 24, INK, 'center', true);
  let cy = y + 82;
  const intro = 'You are the keeper of Embervale. Relight the three coast lanterns, '
    + 'make your offering at the Shrine of Tides, and fire the beacon on the ruined watchtower. '
    + 'Ride Biscuit the moor-pony, row Old Tam\u2019s boat, gather, craft, and mind the ash-wisps after dark.';
  cy = wrap(g, intro, x + 48, cy, w - 96, 23, 15.5) + 12;
  for (const [key, what] of CONTROLS) {
    g.fillStyle = '#3a2c1e';
    roundRect(g, x + 48, cy - 13, 168, 27, 8); g.fill();
    text(g, key, x + 132, cy, 13.5, '#ffeecb', 'center', true);
    text(g, what, x + 236, cy, 15.5, INK);
    cy += 36;
  }
  text(g, 'H or Esc to close', x + w / 2, y + h - 28, 14, '#7a5c34', 'center', false, true);
}

export function drawPause(g, S) {
  g.fillStyle = 'rgba(18,24,20,0.62)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 460, h = 300;
  const x = VIEW.w / 2 - w / 2, y = VIEW.h / 2 - h / 2;
  panel(g, x, y, w, h);
  text(g, 'PAUSED', x + w / 2, y + 52, 32, INK, 'center', true);
  text(g, 'The lantern waits, patient as ever.', x + w / 2, y + 90, 15, '#7a5c34', 'center', false, true);
  const stage = currentStage(S.quest);
  text(g, stage.title, x + w / 2, y + 132, 17, INK, 'center', true);
  wrap(g, stage.objective, x + 60, y + 158, w - 120, 21, 14.5);
  text(g, 'P / Esc — resume      H — help', x + w / 2, y + h - 62, 15.5, INK, 'center');
  text(g, 'Your journey saves itself as you roam.', x + w / 2, y + h - 34, 13, '#8a7355', 'center', false, true);
}

export function drawVictory(g, S) {
  g.fillStyle = 'rgba(24,20,34,0.55)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 680, h = 380;
  const x = VIEW.w / 2 - w / 2, y = VIEW.h / 2 - h / 2;
  panel(g, x, y, w, h);
  text(g, '✦', x + w / 2, y + 58, 40, '#e8a83c', 'center', true);
  text(g, 'THE VALE IS LIT', x + w / 2, y + 112, 38, INK, 'center', true);
  const lines = [
    'Three lanterns burn along the Hollow Coast, the shrine bells',
    'answer the beacon fire, and the ships pass safely in the night.',
    'Brindleford will sing of the keeper who relit the vale.',
  ];
  let ly = y + 156;
  for (const line of lines) { text(g, line, x + w / 2, ly, 16.5, INK, 'center'); ly += 26; }
  const mins = Math.floor(S.playSeconds / 60);
  const secs = Math.floor(S.playSeconds % 60);
  text(g, `Journey time ${mins}m ${String(secs).padStart(2, '0')}s · ${S.inv.coin} coins · `
    + `${S.quest.sideDone.length}/${SIDE_TASKS.length} side tasks · ${S.upgrades.length} upgrades crafted`,
  x + w / 2, ly + 18, 14.5, '#7a5c34', 'center');
  text(g, 'Enter — keep roaming the lit vale', x + w / 2, y + h - 40, 16, INK, 'center', true);
}
