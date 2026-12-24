// EMBERVALE — rendering. Everything is drawn in code on a 2D canvas:
// layered trees, roofed houses, a turning windmill, a sweeping
// lighthouse beam, cloaked villagers, wildlife, weather and night.
// No images, no fonts, no network — the vale is painted fresh each frame.

import { VIEW, HOUSES, LANDMARKS, shoreX } from './config.js';
import { WORLD, daylight, clamp } from './logic.js';
import { GROUND_SCALE, hash2 } from './world.js';

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function shadow(g, x, y, rx, ry, alpha = 0.22) {
  g.fillStyle = `rgba(25,40,20,${alpha})`;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
}

function blob(g, x, y, r, colour) {
  g.fillStyle = colour;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

// ---- props ---------------------------------------------------------------

function drawTree(g, p, t, palette) {
  const s = p.s;
  const sway = Math.sin(t * 0.9 + p.sway) * 2.2;
  shadow(g, p.x + 8 * s, p.y + 4, 30 * s, 10 * s);
  // Trunk with a root flare and a branch or two.
  g.strokeStyle = '#6b4a30';
  g.lineCap = 'round';
  g.lineWidth = 9 * s;
  g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + sway * 0.4, p.y - 34 * s); g.stroke();
  g.lineWidth = 5 * s;
  g.beginPath(); g.moveTo(p.x, p.y - 22 * s); g.lineTo(p.x - 16 * s + sway * 0.5, p.y - 40 * s); g.stroke();
  g.beginPath(); g.moveTo(p.x, p.y - 26 * s); g.lineTo(p.x + 17 * s + sway * 0.5, p.y - 44 * s); g.stroke();
  // Canopy: dark underlayer, mid blobs, lit crowns offset to the sun.
  const cx = p.x + sway, cy = p.y - 62 * s;
  blob(g, cx, cy + 8 * s, 36 * s, palette[0]);
  blob(g, cx - 24 * s, cy + 14 * s, 26 * s, palette[0]);
  blob(g, cx + 25 * s, cy + 13 * s, 27 * s, palette[0]);
  blob(g, cx - 14 * s, cy - 4 * s, 28 * s, palette[1]);
  blob(g, cx + 16 * s, cy - 2 * s, 27 * s, palette[1]);
  blob(g, cx, cy - 16 * s, 26 * s, palette[1]);
  blob(g, cx - 10 * s, cy - 18 * s, 18 * s, palette[2]);
  blob(g, cx + 12 * s, cy - 12 * s, 15 * s, palette[2]);
  blob(g, cx - 20 * s, cy + 2 * s, 12 * s, palette[2]);
  // Fruit / blossom flecks on some trees.
  if (p.v > 0.72) {
    g.fillStyle = p.kind === 'appletree' ? '#e5534b' : '#f2d38a';
    for (let i = 0; i < 7; i++) {
      const a = hash2(p.x + i * 13, p.y) * Math.PI * 2;
      const r = (12 + hash2(p.y, p.x + i * 7) * 24) * s;
      g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 3.2 * s, 0, Math.PI * 2); g.fill();
    }
  }
}

function drawPine(g, p, t) {
  const s = p.s;
  const sway = Math.sin(t * 0.8 + p.sway) * 1.6;
  shadow(g, p.x + 7 * s, p.y + 3, 24 * s, 8 * s);
  g.strokeStyle = '#5a3d28'; g.lineWidth = 7 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + sway * 0.3, p.y - 26 * s); g.stroke();
  const tiers = [[44, -18, '#33523a'], [36, -46, '#3d6345'], [27, -72, '#497550'], [17, -96, '#56855e']];
  for (const [w, dy, colour] of tiers) {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(p.x - w * s + sway, p.y + dy * s);
    g.lineTo(p.x + sway, p.y + (dy - 34) * s);
    g.lineTo(p.x + w * s + sway, p.y + dy * s);
    g.quadraticCurveTo(p.x + sway, p.y + (dy + 10) * s, p.x - w * s + sway, p.y + dy * s);
    g.fill();
  }
}

function drawProp(g, p, t, S) {
  const s = p.s;
  switch (p.kind) {
    case 'oak': drawTree(g, p, t, ['#3f6b35', '#548547', '#74a95c']); break;
    case 'birch': drawTree(g, p, t, ['#6d9455', '#87b06a', '#a9c985']); break;
    case 'willow': drawTree(g, p, t, ['#4d7a4a', '#65955e', '#8ab87c']); break;
    case 'appletree': drawTree(g, p, t, ['#47743c', '#5f9250', '#82b468']); break;
    case 'pine': drawPine(g, p, t); break;
    case 'rock': case 'boulder': {
      const r = (p.kind === 'boulder' ? 30 : 17) * s;
      shadow(g, p.x + 4, p.y + 3, r, r * 0.34);
      g.fillStyle = '#8d949c';
      g.beginPath();
      g.moveTo(p.x - r, p.y);
      g.lineTo(p.x - r * 0.55, p.y - r * 0.85);
      g.lineTo(p.x + r * 0.25, p.y - r * 1.1);
      g.lineTo(p.x + r, p.y - r * 0.35);
      g.lineTo(p.x + r * 0.8, p.y);
      g.closePath(); g.fill();
      g.fillStyle = '#aab1ba';
      g.beginPath();
      g.moveTo(p.x - r * 0.55, p.y - r * 0.85);
      g.lineTo(p.x + r * 0.25, p.y - r * 1.1);
      g.lineTo(p.x + r * 0.35, p.y - r * 0.4);
      g.lineTo(p.x - r * 0.2, p.y - r * 0.35);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(110,150,90,0.7)';
      g.beginPath(); g.ellipse(p.x - r * 0.3, p.y - r * 0.75, r * 0.32, r * 0.16, -0.4, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'flowers': {
      const cols = ['#f2e38a', '#e88bb0', '#ffffff', '#b49ae0', '#f2997a'];
      for (let i = 0; i < 9; i++) {
        const fx = p.x + (hash2(p.x + i, p.y) - 0.5) * 44;
        const fy = p.y + (hash2(p.y, p.x + i) - 0.5) * 26;
        g.strokeStyle = 'rgba(70,120,60,0.8)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - 7); g.stroke();
        blob(g, fx, fy - 9, 3.4, cols[Math.floor(hash2(i, p.x) * cols.length)]);
        blob(g, fx, fy - 9, 1.4, '#fff6d8');
      }
      break;
    }
    case 'grass': {
      g.strokeStyle = p.v > 0.5 ? 'rgba(90,140,65,0.85)' : 'rgba(120,165,80,0.85)';
      g.lineWidth = 2; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const gx = p.x + (hash2(p.x + i * 3, p.y) - 0.5) * 30;
        const bend = Math.sin(t * 1.6 + p.sway + i) * 3;
        g.beginPath();
        g.moveTo(gx, p.y);
        g.quadraticCurveTo(gx + bend * 0.4, p.y - 8, gx + bend, p.y - 13 - hash2(i, p.y) * 6);
        g.stroke();
      }
      break;
    }
    case 'reeds': {
      g.strokeStyle = '#5f7d4a'; g.lineWidth = 2.4; g.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const rx = p.x + (hash2(p.x + i, p.y) - 0.5) * 36;
        const hgt = 30 + hash2(i, p.x) * 22;
        const bend = Math.sin(t * 1.3 + p.sway + i * 0.7) * 4;
        g.beginPath(); g.moveTo(rx, p.y);
        g.quadraticCurveTo(rx + bend * 0.3, p.y - hgt * 0.6, rx + bend, p.y - hgt); g.stroke();
        if (i % 3 === 0) {
          g.fillStyle = '#7a5230';
          roundRect(g, rx + bend - 2.5, p.y - hgt - 8, 5, 13, 2.5); g.fill();
        }
      }
      break;
    }
    case 'mushrooms': {
      for (let i = 0; i < 4; i++) {
        const mx = p.x + (hash2(p.x + i, p.y) - 0.5) * 34;
        const my = p.y + (hash2(p.y + i, p.x) - 0.5) * 16;
        g.fillStyle = '#efe3cc';
        g.fillRect(mx - 2, my - 7, 4, 7);
        g.fillStyle = i % 2 ? '#c2543c' : '#d98a4a';
        g.beginPath(); g.arc(mx, my - 7, 7, Math.PI, 0); g.fill();
        blob(g, mx - 2, my - 10, 1.6, '#fff2dc');
      }
      break;
    }
    case 'shells': {
      g.fillStyle = 'rgba(255,240,225,0.9)';
      for (let i = 0; i < 5; i++) {
        const sx = p.x + (hash2(p.x + i, p.y) - 0.5) * 40;
        const sy = p.y + (hash2(p.y, p.x + i) - 0.5) * 20;
        g.beginPath(); g.arc(sx, sy, 3.5, Math.PI, 0); g.fill();
      }
      break;
    }
    case 'stump': {
      shadow(g, p.x + 3, p.y + 2, 15 * s, 5 * s);
      g.fillStyle = '#7a5638';
      roundRect(g, p.x - 13 * s, p.y - 14 * s, 26 * s, 14 * s, 4); g.fill();
      g.fillStyle = '#c9a26e';
      g.beginPath(); g.ellipse(p.x, p.y - 14 * s, 13 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#a37f4e'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(p.x, p.y - 14 * s, 8 * s, 3 * s, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(p.x, p.y - 14 * s, 3.5 * s, 1.5 * s, 0, 0, Math.PI * 2); g.stroke();
      break;
    }
    case 'fence': {
      g.save();
      g.translate(p.x, p.y); g.rotate(p.ang || 0);
      g.fillStyle = '#8a6844';
      g.fillRect(-17, -16, 34, 4);
      g.fillRect(-17, -8, 34, 4);
      g.fillStyle = '#75552f';
      roundRect(g, -3, -22, 6, 22, 2); g.fill();
      g.restore();
      break;
    }
    case 'lamp': {
      shadow(g, p.x + 3, p.y + 2, 10, 4);
      g.strokeStyle = '#4a3a2c'; g.lineWidth = 4.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - 52); g.stroke();
      g.beginPath(); g.moveTo(p.x, p.y - 52); g.lineTo(p.x + 10, p.y - 52); g.stroke();
      const lit = daylight(S.time) < 0.62;
      g.fillStyle = '#3a2e22';
      roundRect(g, p.x + 3, p.y - 54, 14, 19, 3); g.fill();
      g.fillStyle = lit ? '#ffd98a' : '#c8d4d8';
      roundRect(g, p.x + 6, p.y - 51, 8, 13, 2); g.fill();
      if (lit) S._lights.push({ x: p.x + 10, y: p.y - 44, r: 105, a: 0.85 });
      break;
    }
    case 'sign': {
      shadow(g, p.x + 3, p.y + 2, 12, 4);
      g.fillStyle = '#6b4a30';
      g.fillRect(p.x - 3, p.y - 40, 6, 40);
      g.fillStyle = '#9a7448';
      roundRect(g, p.x - 34, p.y - 58, 68, 20, 4); g.fill();
      g.strokeStyle = '#75552f'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fff3d8';
      g.font = 'bold 11px Georgia, serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(p.text, p.x, p.y - 47);
      break;
    }
    default: break;
  }
}

// ---- buildings & landmarks ----------------------------------------------

function drawHouse(g, h, t, S) {
  const x = h.x - h.w / 2, y = h.y - h.h / 2;
  const lit = daylight(S.time) < 0.62;
  shadow(g, h.x + 10, h.y + h.h / 2 + 4, h.w * 0.58, 16, 0.26);
  // Stone footing, plaster walls, timber framing.
  g.fillStyle = '#9a958c';
  roundRect(g, x - 3, y + h.h - 12, h.w + 6, 14, 4); g.fill();
  g.fillStyle = h.wall;
  roundRect(g, x, y, h.w, h.h, 5); g.fill();
  g.strokeStyle = 'rgba(110,80,55,0.55)'; g.lineWidth = 4;
  g.strokeRect(x + 3, y + 3, h.w - 6, h.h - 6);
  g.beginPath();
  g.moveTo(x + h.w / 3, y + 4); g.lineTo(x + h.w / 3, y + h.h - 4);
  g.moveTo(x + (2 * h.w) / 3, y + 4); g.lineTo(x + (2 * h.w) / 3, y + h.h - 4);
  g.stroke();
  // Roof: two slabs meeting at a ridge, with shingle rows.
  const roofH = h.h * 0.62;
  g.fillStyle = h.roof;
  g.beginPath();
  g.moveTo(x - 14, y + 14);
  g.lineTo(h.x, y - roofH);
  g.lineTo(x + h.w + 14, y + 14);
  g.closePath(); g.fill();
  // Sunlit left slope, shaded right slope.
  g.fillStyle = 'rgba(255,240,210,0.16)';
  g.beginPath();
  g.moveTo(x - 14, y + 14); g.lineTo(h.x, y - roofH); g.lineTo(h.x, y + 14);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(40,20,10,0.18)';
  g.beginPath();
  g.moveTo(h.x, y - roofH); g.lineTo(x + h.w + 14, y + 14); g.lineTo(h.x, y + 14);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(60,38,24,0.85)';
  g.fillRect(x - 14, y + 11, h.w + 28, 5);
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const t2 = i / 4;
    g.beginPath();
    g.moveTo(x - 14 + (h.x - x + 14) * t2, y + 8 - (roofH + 8) * t2 + 6);
    g.lineTo(x + h.w + 14 - (x + h.w + 14 - h.x) * t2, y + 8 - (roofH + 8) * t2 + 6);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.20)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x - 12, y + 6); g.lineTo(h.x, y - roofH + 2); g.stroke();
  // Chimney with drifting smoke.
  const chx = x + h.w * 0.74, chy = y - roofH * 0.55;
  g.fillStyle = '#8d7d72';
  g.fillRect(chx - 8, chy - 26, 16, 30);
  g.fillStyle = '#6e6058'; g.fillRect(chx - 10, chy - 30, 20, 6);
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.22 + i * 0.25 + hash2(h.x, i)) % 1;
    g.fillStyle = `rgba(240,242,245,${0.34 * (1 - ph)})`;
    g.beginPath();
    g.arc(chx + ph * 26 + Math.sin(t + i) * 3, chy - 36 - ph * 52, 6 + ph * 13, 0, Math.PI * 2);
    g.fill();
  }
  // Door, step, and windows that glow after dusk.
  g.fillStyle = '#6b4a30';
  roundRect(g, h.x - 13, y + h.h - 44, 26, 44, 9); g.fill();
  g.fillStyle = '#8a6844';
  roundRect(g, h.x - 10, y + h.h - 41, 20, 38, 7); g.fill();
  blob(g, h.x + 6, y + h.h - 22, 2.6, '#ffd94d');
  g.fillStyle = '#b8ab90';
  roundRect(g, h.x - 18, y + h.h - 3, 36, 7, 3); g.fill();
  for (const wx of [x + 16, x + h.w - 38]) {
    g.fillStyle = '#5a4632';
    roundRect(g, wx - 2, y + 26, 26, 30, 3); g.fill();
    g.fillStyle = lit ? '#ffd98a' : '#a9c8d4';
    roundRect(g, wx + 1, y + 29, 20, 24, 2); g.fill();
    g.strokeStyle = '#5a4632'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(wx + 11, y + 29); g.lineTo(wx + 11, y + 53);
    g.moveTo(wx + 1, y + 41); g.lineTo(wx + 21, y + 41);
    g.stroke();
    // Flower box.
    g.fillStyle = '#7a5638'; g.fillRect(wx - 2, y + 56, 26, 6);
    for (let i = 0; i < 4; i++) blob(g, wx + 3 + i * 6, y + 54, 3, ['#e88bb0', '#f2e38a', '#e5534b', '#ffffff'][i]);
    if (lit) S._lights.push({ x: wx + 11, y: y + 41, r: 62, a: 0.55 });
  }
  // Name board over the door.
  g.fillStyle = 'rgba(74,52,34,0.9)';
  roundRect(g, h.x - 42, y + h.h - 62, 84, 15, 4); g.fill();
  g.fillStyle = '#ffeecb';
  g.font = 'bold 10px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(h.name, h.x, y + h.h - 54);
}

function drawWell(g, x, y, t) {
  shadow(g, x + 4, y + 6, 34, 11);
  g.fillStyle = '#8d949c';
  g.beginPath(); g.ellipse(x, y, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3d6d85';
  g.beginPath(); g.ellipse(x, y - 3, 22, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(200,235,250,0.7)';
  g.beginPath(); g.ellipse(x - 6 + Math.sin(t * 2) * 3, y - 6, 9, 3.5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#6b4a30'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 28, y); g.lineTo(x - 28, y - 46); g.stroke();
  g.beginPath(); g.moveTo(x + 28, y); g.lineTo(x + 28, y - 46); g.stroke();
  g.fillStyle = '#a8523c';
  g.beginPath();
  g.moveTo(x - 38, y - 44); g.lineTo(x, y - 70); g.lineTo(x + 38, y - 44);
  g.lineTo(x + 30, y - 38); g.lineTo(x, y - 60); g.lineTo(x - 30, y - 38);
  g.closePath(); g.fill();
  g.strokeStyle = '#8a6844'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x, y - 46); g.lineTo(x, y - 24); g.stroke();
  g.fillStyle = '#75552f';
  roundRect(g, x - 8, y - 24, 16, 13, 3); g.fill();
}

function drawLandmark(g, l, t, S) {
  const lit = daylight(S.time) < 0.62;
  switch (l.kind) {
    case 'lighthouse': {
      shadow(g, l.x + 14, l.y + 8, 52, 16, 0.28);
      // Rocky plinth, striped tower, gallery, lamp room, cap.
      g.fillStyle = '#7d858e';
      g.beginPath(); g.ellipse(l.x, l.y + 6, 56, 20, 0, 0, Math.PI * 2); g.fill();
      const tw = 62, th = 210;
      for (let i = 0; i < 5; i++) {
        const yy = l.y - (th / 5) * i;
        const wTop = tw * (1 - (i + 1) * 0.055), wBot = tw * (1 - i * 0.055);
        g.fillStyle = i % 2 ? '#c2543c' : '#f2ead8';
        g.beginPath();
        g.moveTo(l.x - wBot / 2, yy); g.lineTo(l.x - wTop / 2, yy - th / 5);
        g.lineTo(l.x + wTop / 2, yy - th / 5); g.lineTo(l.x + wBot / 2, yy);
        g.closePath(); g.fill();
      }
      g.fillStyle = '#5a4632';
      roundRect(g, l.x - 11, l.y - 40, 22, 40, 9); g.fill();
      for (const wy of [-90, -150]) {
        g.fillStyle = lit ? '#ffd98a' : '#7fa8b8';
        roundRect(g, l.x - 7, l.y + wy, 14, 18, 3); g.fill();
      }
      const gy = l.y - th;
      g.fillStyle = '#4a3a2c';
      roundRect(g, l.x - 34, gy - 8, 68, 10, 3); g.fill();
      g.strokeStyle = '#4a3a2c'; g.lineWidth = 2.5;
      for (let i = -3; i <= 3; i++) {
        g.beginPath(); g.moveTo(l.x + i * 10, gy - 8); g.lineTo(l.x + i * 10, gy - 22); g.stroke();
      }
      g.beginPath(); g.moveTo(l.x - 34, gy - 22); g.lineTo(l.x + 34, gy - 22); g.stroke();
      g.fillStyle = lit ? '#ffe9a8' : '#bcd6de';
      roundRect(g, l.x - 19, gy - 52, 38, 32, 4); g.fill();
      g.strokeStyle = '#4a3a2c'; g.lineWidth = 3; g.stroke();
      blob(g, l.x, gy - 36, 10, lit ? '#fff6d0' : '#e8f2f4');
      g.fillStyle = '#8a3b2e';
      g.beginPath();
      g.moveTo(l.x - 26, gy - 52); g.lineTo(l.x, gy - 82); g.lineTo(l.x + 26, gy - 52);
      g.closePath(); g.fill();
      if (lit) {
        S._lights.push({ x: l.x, y: gy - 36, r: 190, a: 1 });
        // The great beam, sweeping the sea.
        const ang = t * 0.35;
        for (const dir of [ang, ang + Math.PI]) {
          const grad = g.createRadialGradient(l.x, gy - 36, 10, l.x, gy - 36, 620);
          grad.addColorStop(0, 'rgba(255,240,190,0.30)');
          grad.addColorStop(1, 'rgba(255,240,190,0)');
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(l.x, gy - 36);
          g.arc(l.x, gy - 36, 620, dir - 0.09, dir + 0.09);
          g.closePath(); g.fill();
        }
      }
      break;
    }
    case 'coastlantern': {
      const isLit = S.quest.lanternsLit.includes(l.id);
      shadow(g, l.x + 6, l.y + 4, 30, 10);
      g.fillStyle = '#8d949c';
      roundRect(g, l.x - 20, l.y - 14, 40, 16, 4); g.fill();
      g.fillStyle = '#7d858e';
      g.beginPath();
      g.moveTo(l.x - 13, l.y - 12); g.lineTo(l.x - 9, l.y - 78);
      g.lineTo(l.x + 9, l.y - 78); g.lineTo(l.x + 13, l.y - 12);
      g.closePath(); g.fill();
      g.fillStyle = '#98a0a8';
      g.beginPath();
      g.moveTo(l.x - 13, l.y - 12); g.lineTo(l.x - 9, l.y - 78);
      g.lineTo(l.x, l.y - 78); g.lineTo(l.x, l.y - 12);
      g.closePath(); g.fill();
      // Lantern cage.
      g.fillStyle = '#3a2e22';
      roundRect(g, l.x - 17, l.y - 118, 34, 42, 4); g.fill();
      const flicker = 0.9 + Math.sin(t * 7 + l.x) * 0.1;
      g.fillStyle = isLit ? `rgba(255,${205 + Math.floor(20 * flicker)},120,1)` : '#5d6a72';
      roundRect(g, l.x - 12, l.y - 112, 24, 30, 3); g.fill();
      if (isLit) {
        blob(g, l.x, l.y - 97, 8, '#fff3c8');
        S._lights.push({ x: l.x, y: l.y - 97, r: 230, a: 1 });
      }
      g.strokeStyle = '#3a2e22'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(l.x, l.y - 112); g.lineTo(l.x, l.y - 82); g.stroke();
      g.fillStyle = '#4a3a2c';
      g.beginPath();
      g.moveTo(l.x - 22, l.y - 118); g.lineTo(l.x, l.y - 140); g.lineTo(l.x + 22, l.y - 118);
      g.closePath(); g.fill();
      // Hanging sign naming the lantern.
      g.fillStyle = 'rgba(74,52,34,0.92)';
      roundRect(g, l.x - 44, l.y + 8, 88, 16, 4); g.fill();
      g.fillStyle = isLit ? '#ffd98a' : '#e8dcc4';
      g.font = 'bold 10.5px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(l.name + (isLit ? ' ✦' : ''), l.x, l.y + 16);
      break;
    }
    case 'windmill': {
      shadow(g, l.x + 12, l.y + 8, 56, 17, 0.28);
      g.fillStyle = '#e6dbc2';
      g.beginPath();
      g.moveTo(l.x - 44, l.y); g.lineTo(l.x - 30, l.y - 150);
      g.lineTo(l.x + 30, l.y - 150); g.lineTo(l.x + 44, l.y);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(160,140,105,0.35)';
      g.beginPath();
      g.moveTo(l.x, l.y); g.lineTo(l.x, l.y - 150);
      g.lineTo(l.x + 30, l.y - 150); g.lineTo(l.x + 44, l.y);
      g.closePath(); g.fill();
      g.fillStyle = '#8a5a44';
      g.beginPath();
      g.moveTo(l.x - 38, l.y - 148); g.lineTo(l.x, l.y - 196); g.lineTo(l.x + 38, l.y - 148);
      g.closePath(); g.fill();
      g.fillStyle = '#6b4a30';
      roundRect(g, l.x - 12, l.y - 42, 24, 42, 9); g.fill();
      for (const wy of [-78, -118]) {
        g.fillStyle = lit ? '#ffd98a' : '#a9c8d4';
        roundRect(g, l.x - 8, l.y + wy, 16, 20, 3); g.fill();
        g.strokeStyle = '#5a4632'; g.lineWidth = 2; g.stroke();
      }
      if (lit) S._lights.push({ x: l.x, y: l.y - 90, r: 80, a: 0.6 });
      // Four lattice sails, turning with the weather.
      const hubY = l.y - 162;
      const speed = S.weather === 'rain' ? 0.9 : S.weather === 'breeze' ? 0.65 : 0.4;
      g.save();
      g.translate(l.x, hubY); g.rotate(t * speed);
      for (let i = 0; i < 4; i++) {
        g.save(); g.rotate((i * Math.PI) / 2);
        g.strokeStyle = '#6b4a30'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -118); g.stroke();
        g.fillStyle = 'rgba(245,238,220,0.92)';
        g.beginPath();
        g.moveTo(3, -34); g.lineTo(30, -44); g.lineTo(30, -112); g.lineTo(3, -112);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(140,115,80,0.7)'; g.lineWidth = 1.8;
        for (let r2 = 0; r2 < 4; r2++) {
          g.beginPath(); g.moveTo(3, -48 - r2 * 17); g.lineTo(30, -54 - r2 * 17); g.stroke();
        }
        g.restore();
      }
      g.restore();
      blob(g, l.x, hubY, 9, '#5a4632');
      blob(g, l.x, hubY, 4, '#c9a26e');
      // Sacks and barrels at the foot.
      for (let i = 0; i < 3; i++) {
        g.fillStyle = '#c9b183';
        g.beginPath(); g.ellipse(l.x - 58 + i * 20, l.y - 6, 11, 13, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#a98f5f'; g.fillRect(l.x - 62 + i * 20, l.y - 20, 8, 5);
      }
      break;
    }
    case 'stones': {
      shadow(g, l.x, l.y + 10, 120, 26, 0.2);
      // A worn circle in the grass.
      g.strokeStyle = 'rgba(190,170,120,0.55)'; g.lineWidth = 9;
      g.beginPath(); g.ellipse(l.x, l.y, 104, 62, 0, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        const sx = l.x + Math.cos(a) * 104, sy = l.y + Math.sin(a) * 62;
        const hgt = 62 + hash2(i, 7) * 46;
        const lean = (hash2(7, i) - 0.5) * 0.16;
        shadow(g, sx + 6, sy + 3, 20, 7);
        g.save(); g.translate(sx, sy); g.rotate(lean);
        g.fillStyle = '#8d949c';
        roundRect(g, -14, -hgt, 28, hgt, 7); g.fill();
        g.fillStyle = '#a7aeb6';
        roundRect(g, -14, -hgt, 12, hgt, 6); g.fill();
        g.fillStyle = 'rgba(110,150,90,0.75)';
        g.beginPath(); g.ellipse(-4, -hgt + 8, 9, 5, -0.3, 0, Math.PI * 2); g.fill();
        // Carved spiral, faint with age.
        g.strokeStyle = 'rgba(70,78,86,0.65)'; g.lineWidth = 2;
        g.beginPath(); g.arc(2, -hgt * 0.55, 7, 0, Math.PI * 1.7); g.stroke();
        g.beginPath(); g.arc(2, -hgt * 0.55, 3.5, 0, Math.PI * 1.7); g.stroke();
        g.restore();
      }
      // The fallen eighth stone, mossy.
      g.save(); g.translate(l.x + 30, l.y + 34); g.rotate(0.5);
      g.fillStyle = '#848b93'; roundRect(g, -34, -11, 68, 22, 8); g.fill();
      g.fillStyle = 'rgba(110,150,90,0.8)';
      g.beginPath(); g.ellipse(-8, -8, 18, 6, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      break;
    }
    case 'shrine': {
      shadow(g, l.x + 8, l.y + 8, 64, 18, 0.26);
      g.fillStyle = '#cbb27e';
      g.beginPath(); g.ellipse(l.x, l.y + 14, 84, 40, 0, 0, Math.PI * 2); g.fill();
      // Two pillars, a lintel, hanging bells and ribbons.
      for (const dx of [-44, 44]) {
        g.fillStyle = '#98a0a8';
        roundRect(g, l.x + dx - 11, l.y - 96, 22, 104, 5); g.fill();
        g.fillStyle = '#aeb6be';
        roundRect(g, l.x + dx - 11, l.y - 96, 9, 104, 4); g.fill();
        g.fillStyle = '#7d858e';
        roundRect(g, l.x + dx - 15, l.y - 8, 30, 12, 3); g.fill();
      }
      g.fillStyle = '#8d949c';
      roundRect(g, l.x - 66, l.y - 118, 132, 24, 6); g.fill();
      g.fillStyle = 'rgba(110,150,90,0.8)';
      g.beginPath(); g.ellipse(l.x - 30, l.y - 118, 26, 6, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 5; i++) {
        const bx = l.x - 44 + i * 22;
        const swing = Math.sin(t * 1.8 + i * 1.3) * 4;
        g.strokeStyle = '#6b5a44'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx, l.y - 94); g.lineTo(bx + swing, l.y - 72); g.stroke();
        g.fillStyle = '#d9a441';
        g.beginPath(); g.arc(bx + swing, l.y - 68, 6, Math.PI, 0); g.fill();
        g.fillRect(bx + swing - 7, l.y - 68, 14, 3);
        g.fillStyle = ['#c2543c', '#4a7a9e', '#e8b84b', '#7a9e4a', '#9e4a7a'][i];
        g.beginPath();
        g.moveTo(bx + swing - 3, l.y - 64);
        g.lineTo(bx + swing + 3, l.y - 64);
        g.lineTo(bx + swing + Math.sin(t * 3 + i) * 5, l.y - 40);
        g.closePath(); g.fill();
      }
      // Offering bowl with a gentle glow.
      g.fillStyle = '#7d858e';
      g.beginPath(); g.ellipse(l.x, l.y - 16, 30, 12, 0, 0, Math.PI); g.fill();
      g.fillRect(l.x - 6, l.y - 16, 12, 18);
      const glow = 0.65 + Math.sin(t * 2.4) * 0.2;
      blob(g, l.x, l.y - 20, 9, `rgba(255,220,150,${glow})`);
      S._lights.push({ x: l.x, y: l.y - 24, r: 120, a: 0.7 });
      break;
    }
    case 'watchtower': {
      shadow(g, l.x + 16, l.y + 10, 78, 20, 0.3);
      // Broken round tower: stone courses, arrow slits, fallen rubble.
      const tw = 108, th = 215;
      g.fillStyle = '#8d8a82';
      g.beginPath();
      g.moveTo(l.x - tw / 2, l.y);
      g.lineTo(l.x - tw / 2 + 12, l.y - th);
      g.lineTo(l.x - 8, l.y - th - 26);
      g.lineTo(l.x + 26, l.y - th + 6);
      g.lineTo(l.x + tw / 2 - 16, l.y - th + 34);
      g.lineTo(l.x + tw / 2, l.y);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(90,88,80,0.45)';
      g.beginPath();
      g.moveTo(l.x + 8, l.y); g.lineTo(l.x + 26, l.y - th + 6);
      g.lineTo(l.x + tw / 2 - 16, l.y - th + 34); g.lineTo(l.x + tw / 2, l.y);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(70,68,60,0.5)'; g.lineWidth = 2;
      for (let i = 1; i < 7; i++) {
        const yy = l.y - i * 30;
        g.beginPath(); g.moveTo(l.x - tw / 2 + 8, yy); g.lineTo(l.x + tw / 2 - 8, yy - 6); g.stroke();
      }
      for (let i = 0; i < 26; i++) {
        const bx = l.x - tw / 2 + 10 + hash2(i, 3) * (tw - 20);
        const by = l.y - 14 - hash2(3, i) * (th - 40);
        g.strokeRect(bx, by, 15, 9);
      }
      g.fillStyle = '#2e2a26';
      for (const [wx, wy] of [[-24, -150], [18, -110], [-6, -196]]) {
        roundRect(g, l.x + wx - 4, l.y + wy, 8, 26, 4); g.fill();
      }
      g.fillStyle = '#3a342c';
      roundRect(g, l.x - 15, l.y - 52, 30, 52, 13); g.fill();
      // Ivy.
      g.fillStyle = 'rgba(85,125,70,0.85)';
      for (let i = 0; i < 12; i++) {
        blob(g, l.x - tw / 2 + 8 + hash2(i, 9) * 30, l.y - 20 - i * 13, 9 - i * 0.4, 'rgba(85,125,70,0.8)');
      }
      // Rubble.
      for (let i = 0; i < 7; i++) {
        const rx = l.x - 80 + hash2(i, 5) * 170, ry = l.y + 8 + hash2(5, i) * 22;
        g.fillStyle = '#96928a';
        g.beginPath();
        g.moveTo(rx - 14, ry); g.lineTo(rx - 4, ry - 12); g.lineTo(rx + 12, ry - 6); g.lineTo(rx + 14, ry);
        g.closePath(); g.fill();
      }
      // Beacon brazier on the broken crown.
      const bx = l.x + 4, by = l.y - th - 22;
      g.strokeStyle = '#4a3a2c'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx - 16, by + 16); g.lineTo(bx - 6, by); g.stroke();
      g.beginPath(); g.moveTo(bx + 16, by + 16); g.lineTo(bx + 6, by); g.stroke();
      g.fillStyle = '#3a2e22';
      g.beginPath(); g.ellipse(bx, by, 24, 9, 0, 0, Math.PI); g.fill();
      if (S.beaconLit) {
        for (let i = 0; i < 5; i++) {
          const fh = 34 + Math.sin(t * 9 + i * 2.1) * 9;
          g.fillStyle = ['rgba(255,140,50,0.85)', 'rgba(255,190,80,0.9)', 'rgba(255,230,160,0.95)'][i % 3];
          g.beginPath();
          g.moveTo(bx - 14 + i * 7, by - 2);
          g.quadraticCurveTo(bx - 10 + i * 7 + Math.sin(t * 6 + i) * 4, by - fh * 0.6, bx - 8 + i * 6, by - fh);
          g.quadraticCurveTo(bx - 2 + i * 6, by - fh * 0.5, bx - 4 + i * 7, by - 2);
          g.closePath(); g.fill();
        }
        S._lights.push({ x: bx, y: by - 24, r: 300, a: 1 });
      } else {
        g.fillStyle = '#5a4632';
        for (let i = 0; i < 4; i++) {
          g.save(); g.translate(bx - 12 + i * 8, by - 4); g.rotate((i - 1.5) * 0.35);
          g.fillRect(-3, -16, 6, 18); g.restore();
        }
      }
      break;
    }
    case 'dock': {
      // Plank jetty reaching into the water, posts, crates, coiled rope.
      g.fillStyle = '#8a6844';
      g.save();
      g.translate(l.x, l.y); g.rotate(0.06);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = i % 2 ? '#96754e' : '#84643f';
        g.fillRect(-150 + i * 24, -26, 22, 52);
      }
      g.fillStyle = '#6b4a30';
      g.fillRect(-152, -30, 220, 7); g.fillRect(-152, 23, 220, 7);
      for (const px of [-140, -70, 0, 58]) {
        g.fillStyle = '#5a3d28';
        roundRect(g, px, -38, 10, 16, 3); g.fill();
        roundRect(g, px, 24, 10, 16, 3); g.fill();
      }
      g.restore();
      for (let i = 0; i < 3; i++) {
        g.fillStyle = '#a98f5f';
        roundRect(g, l.x + 78 + (i % 2) * 30, l.y - 34 + Math.floor(i / 2) * 30, 28, 28, 3); g.fill();
        g.strokeStyle = '#7a6440'; g.lineWidth = 2.5; g.stroke();
        g.beginPath();
        g.moveTo(l.x + 78 + (i % 2) * 30, l.y - 34 + Math.floor(i / 2) * 30);
        g.lineTo(l.x + 106 + (i % 2) * 30, l.y - 6 + Math.floor(i / 2) * 30);
        g.stroke();
      }
      g.strokeStyle = '#c9b183'; g.lineWidth = 4;
      g.beginPath(); g.arc(l.x + 40, l.y + 34, 13, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(l.x + 40, l.y + 34, 8, 0, Math.PI * 2); g.stroke();
      break;
    }
    case 'bridge': {
      g.save(); g.translate(l.x, l.y); g.rotate(-0.32);
      for (let i = 0; i < 11; i++) {
        const bx = -110 + i * 22;
        const arc = Math.sin((i / 10) * Math.PI) * -14;
        g.fillStyle = i % 2 ? '#96754e' : '#84643f';
        g.fillRect(bx, -24 + arc, 20, 48);
      }
      g.strokeStyle = '#6b4a30'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-118, -30); g.quadraticCurveTo(0, -58, 118, -30); g.stroke();
      g.beginPath(); g.moveTo(-118, 30); g.quadraticCurveTo(0, 2, 118, 30); g.stroke();
      for (let i = 0; i <= 5; i++) {
        const bx = -110 + i * 44;
        const arc = Math.sin((i / 5) * Math.PI) * -14;
        g.beginPath(); g.moveTo(bx, -26 + arc); g.lineTo(bx, -42 + arc); g.stroke();
        g.beginPath(); g.moveTo(bx, 26 + arc); g.lineTo(bx, 10 + arc); g.stroke();
      }
      g.restore();
      break;
    }
    case 'stable': {
      shadow(g, l.x + 10, l.y + 6, 84, 20, 0.28);
      g.fillStyle = '#a98f5f';
      roundRect(g, l.x - 78, l.y - 84, 156, 92, 6); g.fill();
      g.strokeStyle = 'rgba(110,80,55,0.6)'; g.lineWidth = 3;
      for (let i = 1; i < 6; i++) {
        g.beginPath(); g.moveTo(l.x - 78 + i * 26, l.y - 84); g.lineTo(l.x - 78 + i * 26, l.y + 8); g.stroke();
      }
      // Open stalls with hay.
      for (const dx of [-48, 6]) {
        g.fillStyle = '#4a3826';
        roundRect(g, l.x + dx, l.y - 62, 46, 70, 4); g.fill();
        g.fillStyle = '#e3c878';
        g.beginPath(); g.ellipse(l.x + dx + 23, l.y - 2, 22, 9, 0, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#7a4a35';
      g.beginPath();
      g.moveTo(l.x - 92, l.y - 80); g.lineTo(l.x, l.y - 138); g.lineTo(l.x + 92, l.y - 80);
      g.lineTo(l.x + 80, l.y - 68); g.lineTo(l.x, l.y - 122); g.lineTo(l.x - 80, l.y - 68);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(74,52,34,0.92)';
      roundRect(g, l.x - 52, l.y - 112, 104, 18, 4); g.fill();
      g.fillStyle = '#ffeecb';
      g.font = 'bold 12px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('BRINDLEFORD STABLE', l.x, l.y - 102);
      // Hay bales.
      for (let i = 0; i < 2; i++) {
        g.fillStyle = '#e3c878';
        g.beginPath(); g.arc(l.x + 96, l.y - 12 - i * 4, 17, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#b89a4e'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(l.x + 96, l.y - 12 - i * 4, 11, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(l.x + 96, l.y - 12 - i * 4, 5, 0, Math.PI * 2); g.stroke();
      }
      break;
    }
    case 'workbench': {
      shadow(g, l.x + 6, l.y + 6, 52, 14);
      g.fillStyle = '#7a5638';
      roundRect(g, l.x - 48, l.y - 30, 96, 14, 4); g.fill();
      g.fillStyle = '#5f4128';
      g.fillRect(l.x - 42, l.y - 16, 9, 22); g.fillRect(l.x + 33, l.y - 16, 9, 22);
      // Anvil, tools, a lantern under repair, glowing forge coals.
      g.fillStyle = '#5c6068';
      g.beginPath();
      g.moveTo(l.x - 30, l.y - 30); g.lineTo(l.x - 6, l.y - 30);
      g.lineTo(l.x - 12, l.y - 42); g.lineTo(l.x - 36, l.y - 44);
      g.closePath(); g.fill();
      g.fillRect(l.x - 24, l.y - 30, 10, 6);
      g.strokeStyle = '#8a6844'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(l.x + 8, l.y - 32); g.lineTo(l.x + 26, l.y - 44); g.stroke();
      g.fillStyle = '#5c6068'; roundRect(g, l.x + 22, l.y - 52, 14, 9, 2); g.fill();
      g.fillStyle = '#3a2e22'; roundRect(g, l.x + 34, l.y - 52, 13, 20, 3); g.fill();
      g.fillStyle = '#ffd98a'; roundRect(g, l.x + 37, l.y - 49, 7, 14, 2); g.fill();
      S._lights.push({ x: l.x + 40, y: l.y - 42, r: 70, a: 0.7 });
      g.fillStyle = '#6e6058';
      roundRect(g, l.x - 74, l.y - 34, 34, 40, 5); g.fill();
      const coal = 0.75 + Math.sin(t * 5.3) * 0.25;
      blob(g, l.x - 57, l.y - 32, 11, `rgba(255,${120 + Math.floor(60 * coal)},50,0.95)`);
      blob(g, l.x - 57, l.y - 34, 6, 'rgba(255,220,140,0.95)');
      S._lights.push({ x: l.x - 57, y: l.y - 34, r: 90, a: 0.8 });
      break;
    }
    default: break;
  }
}

// ---- people & creatures --------------------------------------------------

// A cloaked figure, drawn facing `dir` (radians) with a walk cycle.
// Used for the keeper (with lantern) and every villager.
export function drawFigure(g, x, y, opts) {
  const { cloak, skin, hat, dir = Math.PI / 2, walk = 0, moving = false, scale = 1, lantern = false, t = 0 } = opts;
  const s = scale;
  const bob = moving ? Math.abs(Math.sin(walk)) * 3.2 * s : Math.sin(t * 1.7 + x * 0.01) * 0.8;
  const swing = moving ? Math.sin(walk) * 9 * s : 0;
  const faceX = Math.cos(dir), faceY = Math.sin(dir);
  shadow(g, x + 3 * s, y + 3, 15 * s, 5.5 * s, 0.26);
  // Boots stepping out from under the cloak hem.
  g.fillStyle = '#4a3826';
  const perpX = -faceY, perpY = faceX;
  for (const side of [-1, 1]) {
    const step = side * swing;
    g.beginPath();
    g.ellipse(
      x + perpX * 6 * s * side + faceX * step * 0.7,
      y - 2 + perpY * 6 * s * side + faceY * step * 0.7,
      5.5 * s, 4 * s, dir, 0, Math.PI * 2,
    );
    g.fill();
  }
  // Cloak: a bell shape that sways against the stride.
  const sway = moving ? Math.sin(walk) * 2.4 * s : 0;
  g.fillStyle = cloak;
  g.beginPath();
  g.moveTo(x - 15 * s + sway * 0.4, y - 4);
  g.quadraticCurveTo(x - 16 * s, y - 34 * s - bob, x - 8 * s, y - 44 * s - bob);
  g.quadraticCurveTo(x, y - 50 * s - bob, x + 8 * s, y - 44 * s - bob);
  g.quadraticCurveTo(x + 16 * s, y - 34 * s - bob, x + 15 * s + sway * 0.4, y - 4);
  g.quadraticCurveTo(x, y + 2, x - 15 * s + sway * 0.4, y - 4);
  g.closePath(); g.fill();
  // Cloak shading + clasp + belt.
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.beginPath();
  g.moveTo(x + 3 * s, y - 46 * s - bob);
  g.quadraticCurveTo(x + 16 * s, y - 34 * s - bob, x + 15 * s, y - 4);
  g.quadraticCurveTo(x + 8 * s, y, x + 3 * s, y - 4);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,235,190,0.75)'; g.lineWidth = 2 * s;
  g.beginPath(); g.moveTo(x - 12 * s, y - 8); g.quadraticCurveTo(x, y - 3, x + 12 * s, y - 8); g.stroke();
  g.fillStyle = '#5a4632';
  g.fillRect(x - 11 * s, y - 26 * s - bob, 22 * s, 4.5 * s);
  blob(g, x, y - 42 * s - bob, 3.2 * s, '#ffd94d');
  // Arms: one swings, the lantern arm reaches forward.
  g.strokeStyle = cloak; g.lineCap = 'round'; g.lineWidth = 7 * s;
  const armSwing = moving ? Math.sin(walk) * 7 * s : 0;
  g.beginPath();
  g.moveTo(x - perpX * 11 * s, y - 40 * s - bob);
  g.lineTo(x - perpX * 15 * s - faceX * armSwing, y - 20 * s - bob - faceY * armSwing);
  g.stroke();
  if (!lantern) {
    g.beginPath();
    g.moveTo(x + perpX * 11 * s, y - 40 * s - bob);
    g.lineTo(x + perpX * 15 * s + faceX * armSwing, y - 20 * s - bob + faceY * armSwing);
    g.stroke();
    blob(g, x + perpX * 15 * s + faceX * armSwing, y - 19 * s - bob + faceY * armSwing, 3.6 * s, skin);
  }
  blob(g, x - perpX * 15 * s - faceX * armSwing, y - 19 * s - bob - faceY * armSwing, 3.6 * s, skin);
  // Head, hair/hat, face hinted toward travel direction.
  const hy = y - 54 * s - bob;
  blob(g, x, hy, 10.5 * s, skin);
  if (hat === 'hood') {
    g.fillStyle = cloak;
    g.beginPath(); g.arc(x - faceX * 2 * s, hy - 1 * s, 12.5 * s, Math.PI * 0.95, Math.PI * 2.05); g.fill();
    g.beginPath();
    g.moveTo(x - 12 * s, hy - 2 * s); g.lineTo(x - 15 * s, hy + 12 * s); g.lineTo(x - 6 * s, hy + 6 * s);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(x + 12 * s, hy - 2 * s); g.lineTo(x + 15 * s, hy + 12 * s); g.lineTo(x + 6 * s, hy + 6 * s);
    g.closePath(); g.fill();
  } else if (hat === 'bun') {
    g.fillStyle = '#8a8d90';
    g.beginPath(); g.arc(x, hy - 3 * s, 10.5 * s, Math.PI, 0); g.fill();
    blob(g, x, hy - 13 * s, 5 * s, '#8a8d90');
  } else if (hat === 'wide') {
    g.fillStyle = '#c9a86e';
    g.beginPath(); g.ellipse(x, hy - 5 * s, 17 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x, hy - 5 * s, 9 * s, Math.PI, 0); g.fill();
  } else if (hat === 'cap') {
    g.fillStyle = '#6b4a30';
    g.beginPath(); g.arc(x, hy - 3 * s, 10.5 * s, Math.PI, 0); g.fill();
    g.beginPath(); g.ellipse(x + faceX * 10 * s, hy - 4 * s + faceY * 3 * s, 7 * s, 3 * s, dir, 0, Math.PI * 2); g.fill();
  } else {
    g.fillStyle = '#5a4632';
    g.beginPath(); g.arc(x, hy - 3 * s, 10.5 * s, Math.PI * 1.05, Math.PI * 1.95); g.fill();
  }
  if (faceY > -0.4) {
    g.fillStyle = '#33261c';
    blob(g, x + faceX * 4 * s - perpX * 3.6 * s, hy + 1 * s + faceY * 2 * s - perpY * 3.6 * s, 1.5 * s, '#33261c');
    blob(g, x + faceX * 4 * s + perpX * 3.6 * s, hy + 1 * s + faceY * 2 * s + perpY * 3.6 * s, 1.5 * s, '#33261c');
    g.strokeStyle = 'rgba(120,70,50,0.8)'; g.lineWidth = 1.4 * s;
    g.beginPath(); g.arc(x + faceX * 4 * s, hy + 4 * s, 3 * s, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  }
  // The keeper's lantern, swinging from the forward hand.
  if (lantern) {
    const hx = x + perpX * 14 * s + faceX * 12 * s;
    const hyy = y - 26 * s - bob + faceY * 8 * s;
    g.strokeStyle = cloak; g.lineWidth = 7 * s;
    g.beginPath(); g.moveTo(x + perpX * 11 * s, y - 40 * s - bob); g.lineTo(hx, hyy); g.stroke();
    blob(g, hx, hyy, 3.6 * s, skin);
    const swingL = Math.sin(walk * 0.9 + 0.6) * (moving ? 4 : 1.2);
    const lx = hx + swingL, ly = hyy + 13 * s;
    g.strokeStyle = '#3a2e22'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(hx, hyy); g.lineTo(lx, ly - 8 * s); g.stroke();
    g.fillStyle = '#3a2e22';
    roundRect(g, lx - 7 * s, ly - 8 * s, 14 * s, 18 * s, 3); g.fill();
    const flicker = 0.9 + Math.sin(t * 9) * 0.1;
    g.fillStyle = `rgba(255,${200 + Math.floor(30 * flicker)},110,1)`;
    roundRect(g, lx - 4.5 * s, ly - 5 * s, 9 * s, 12 * s, 2); g.fill();
    blob(g, lx, ly + 1 * s, 3 * s, '#fff3c8');
    return { lanternX: lx, lanternY: ly };
  }
  return {};
}

export function drawPony(g, pony, t, rider) {
  const { x, y, dir, walk, moving } = pony;
  const fx = Math.cos(dir), fy = Math.sin(dir);
  const px = -fy, py = fx;
  const bob = moving ? Math.abs(Math.sin(walk)) * 3 : Math.sin(t * 1.4) * 0.7;
  shadow(g, x + 5, y + 6, 40, 13, 0.28);
  // Legs with a trot cycle.
  g.strokeStyle = '#8a6a4e'; g.lineWidth = 7; g.lineCap = 'round';
  const legAt = (along, side, phase) => {
    const lift = moving ? Math.max(0, Math.sin(walk + phase)) * 9 : 0;
    const reach = moving ? Math.cos(walk + phase) * 11 : 0;
    const hx = x + fx * along + px * side;
    const hy = y - 26 - bob + fy * along + py * side;
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + fx * reach * 0.5, hy + 16 - lift * 0.5);
    g.lineTo(hx + fx * reach, y + 2 - lift + fy * along * 0.4);
    g.stroke();
    blob(g, hx + fx * reach, y + 3 - lift + fy * along * 0.4, 4, '#4a3826');
  };
  legAt(24, -11, 0); legAt(24, 11, Math.PI);
  legAt(-24, -11, Math.PI); legAt(-24, 11, 0);
  // Tail, flowing against travel.
  g.strokeStyle = '#5a4632'; g.lineWidth = 8;
  g.beginPath();
  g.moveTo(x - fx * 38, y - 40 - bob - fy * 38 * 0.3);
  g.quadraticCurveTo(
    x - fx * 56 + Math.sin(t * 3.2) * 5, y - 26 - bob,
    x - fx * 52 + Math.sin(t * 3.2 + 1) * 7, y - 4,
  );
  g.stroke();
  // Body: barrel, chest, rump, dappled coat.
  g.fillStyle = '#a67c52';
  g.beginPath();
  g.ellipse(x, y - 38 - bob, 42, 23, Math.atan2(fy, fx) * 0.35, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#b58a5e';
  g.beginPath(); g.ellipse(x - fx * 4, y - 46 - bob, 34, 16, Math.atan2(fy, fx) * 0.35, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(240,225,200,0.5)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.ellipse(x - 24 + i * 12, y - 42 - bob + (i % 2) * 7, 7, 5, 0.4, 0, Math.PI * 2);
    g.fill();
  }
  // Neck and head reaching forward; ears, eye, muzzle, forelock.
  const neckX = x + fx * 38, neckY = y - 52 - bob + fy * 12;
  g.strokeStyle = '#a67c52'; g.lineWidth = 21;
  g.beginPath(); g.moveTo(x + fx * 26, y - 44 - bob); g.lineTo(neckX, neckY); g.stroke();
  const headX = neckX + fx * 22, headY = neckY - 8 + fy * 8;
  g.fillStyle = '#b58a5e';
  g.beginPath(); g.ellipse(headX, headY, 19, 11, Math.atan2(fy, fx), 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c9a26e';
  g.beginPath(); g.ellipse(headX + fx * 14, headY + fy * 10 + 2, 9, 7, Math.atan2(fy, fx), 0, Math.PI * 2); g.fill();
  blob(g, headX + fx * 18 - px * 3, headY + fy * 12 - py * 3 + 2, 2, '#5a4632');
  blob(g, headX + fx * 18 + px * 3, headY + fy * 12 + py * 3 + 2, 2, '#5a4632');
  blob(g, headX - fx * 2 - px * 6, headY - 4 - py * 6, 2.6, '#33261c');
  blob(g, headX - fx * 2 + px * 6, headY - 4 + py * 6, 2.6, '#33261c');
  // Mane along the neck crest.
  g.strokeStyle = '#5a4632'; g.lineWidth = 9;
  g.beginPath();
  g.moveTo(x + fx * 18 - px * 4, y - 62 - bob);
  g.quadraticCurveTo(neckX - px * 6, neckY - 14, headX - fx * 8, headY - 12);
  g.stroke();
  for (const side of [-1, 1]) {
    g.fillStyle = '#a67c52';
    g.beginPath();
    const ex = headX - fx * 10 + px * 7 * side, ey = headY - 10 + py * 7 * side;
    g.moveTo(ex - 4, ey + 4); g.lineTo(ex + fx * 2, ey - 11); g.lineTo(ex + 6, ey + 3);
    g.closePath(); g.fill();
  }
  // Saddle blanket, saddle, and a name tag for Biscuit.
  g.fillStyle = '#7a4a63';
  roundRect(g, x - 20, y - 62 - bob, 40, 20, 5); g.fill();
  g.fillStyle = '#e8b84b';
  g.fillRect(x - 20, y - 46 - bob, 40, 4);
  g.fillStyle = '#6b4a30';
  g.beginPath(); g.ellipse(x, y - 62 - bob, 17, 9, 0, 0, Math.PI * 2); g.fill();
  if (rider) {
    drawFigure(g, x, y - 46 - bob, { ...rider, scale: 0.96 });
  }
  // Bridle reins toward the rider's hands.
  g.strokeStyle = 'rgba(74,56,38,0.8)'; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(headX + fx * 8, headY + 4); g.lineTo(x + fx * 10, y - 66 - bob); g.stroke();
}

export function drawBoat(g, boat, t, rider) {
  const { x, y, dir, rowing } = boat;
  const bob = Math.sin(t * 1.8 + x * 0.01) * 2.4;
  g.save();
  g.translate(x, y + bob);
  g.rotate(dir);
  // Wake rings.
  g.strokeStyle = 'rgba(230,250,255,0.35)'; g.lineWidth = 2.5;
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.5 + i * 0.5) % 1;
    g.beginPath(); g.ellipse(0, 0, 44 + ph * 26, 20 + ph * 13, 0, 0, Math.PI * 2); g.stroke();
  }
  // Hull: pointed bow, planked sides, bench seats.
  g.fillStyle = '#7a5638';
  g.beginPath();
  g.moveTo(52, 0);
  g.quadraticCurveTo(30, -21, -38, -19);
  g.quadraticCurveTo(-52, -10, -52, 0);
  g.quadraticCurveTo(-52, 10, -38, 19);
  g.quadraticCurveTo(30, 21, 52, 0);
  g.closePath(); g.fill();
  g.fillStyle = '#96754e';
  g.beginPath();
  g.moveTo(44, 0);
  g.quadraticCurveTo(24, -15, -34, -13);
  g.quadraticCurveTo(-44, -7, -44, 0);
  g.quadraticCurveTo(-44, 7, -34, 13);
  g.quadraticCurveTo(24, 15, 44, 0);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(90,64,40,0.6)'; g.lineWidth = 2;
  for (const yy of [-9, 0, 9]) {
    g.beginPath(); g.moveTo(-42, yy); g.quadraticCurveTo(0, yy * 1.25, 42, yy * 0.3); g.stroke();
  }
  g.fillStyle = '#a98f5f';
  g.fillRect(-8, -15, 13, 30);
  g.fillRect(-34, -13, 10, 26);
  // Oars dipping in turn while rowing.
  const dip = rowing ? Math.sin(t * 4.6) : 0.25;
  for (const side of [-1, 1]) {
    g.strokeStyle = '#8a6844'; g.lineWidth = 4.5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-2, side * 12);
    g.lineTo(-16 - dip * 12, side * (40 + dip * 5));
    g.stroke();
    g.fillStyle = '#a98f5f';
    g.beginPath();
    g.ellipse(-19 - dip * 13, side * (45 + dip * 5), 11, 4.5, side * 0.7, 0, Math.PI * 2);
    g.fill();
  }
  // A lantern on the bow post.
  g.strokeStyle = '#5a4632'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(40, 0); g.lineTo(46, -20); g.stroke();
  g.fillStyle = '#3a2e22'; roundRect(g, 40, -34, 13, 17, 3); g.fill();
  g.fillStyle = '#ffd98a'; roundRect(g, 43, -31, 7, 11, 2); g.fill();
  g.restore();
  if (rider) drawFigure(g, x - Math.cos(dir) * 2, y - 14 + bob, { ...rider, scale: 0.94 });
}

function drawAnimal(g, a, t) {
  const fx = Math.cos(a.dir), fy = Math.sin(a.dir);
  const px = -fy, py = fx;
  const bob = a.moving ? Math.abs(Math.sin(a.walk)) * 2.4 : 0;
  if (a.kind === 'deer') {
    shadow(g, a.x + 4, a.y + 4, 30, 9, 0.24);
    g.strokeStyle = '#9a7350'; g.lineWidth = 5.5; g.lineCap = 'round';
    for (const [along, side, ph] of [[16, -8, 0], [16, 8, Math.PI], [-16, -8, Math.PI], [-16, 8, 0]]) {
      const lift = a.moving ? Math.max(0, Math.sin(a.walk + ph)) * 7 : 0;
      const hx = a.x + fx * along + px * side, hy = a.y - 24 - bob + fy * along + py * side;
      g.beginPath(); g.moveTo(hx, hy);
      g.lineTo(hx + fx * (a.moving ? Math.cos(a.walk + ph) * 8 : 0), a.y + 2 - lift);
      g.stroke();
    }
    g.fillStyle = '#b0825a';
    g.beginPath(); g.ellipse(a.x, a.y - 32 - bob, 30, 16, Math.atan2(fy, fx) * 0.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(245,235,215,0.75)';
    for (let i = 0; i < 4; i++) blob(g, a.x - 14 + i * 9, a.y - 36 - bob + (i % 2) * 6, 3.4, 'rgba(245,235,215,0.8)');
    const neckX = a.x + fx * 26, neckY = a.y - 46 - bob + fy * 8;
    g.strokeStyle = '#b0825a'; g.lineWidth = 13;
    g.beginPath(); g.moveTo(a.x + fx * 18, a.y - 38 - bob); g.lineTo(neckX, neckY); g.stroke();
    const headX = neckX + fx * 13, headY = neckY - 6 + fy * 5;
    g.fillStyle = '#bd8f64';
    g.beginPath(); g.ellipse(headX, headY, 13, 8, Math.atan2(fy, fx), 0, Math.PI * 2); g.fill();
    blob(g, headX + fx * 11, headY + fy * 7 + 1, 3.4, '#5a4632');
    blob(g, headX - px * 5, headY - 3 - py * 5, 2.2, '#33261c');
    blob(g, headX + px * 5, headY - 3 + py * 5, 2.2, '#33261c');
    if (a.antlers) {
      g.strokeStyle = '#8a7358'; g.lineWidth = 3;
      for (const side of [-1, 1]) {
        const bx = headX - fx * 4 + px * 5 * side, by = headY - 8 + py * 5 * side;
        g.beginPath(); g.moveTo(bx, by);
        g.quadraticCurveTo(bx + px * 8 * side, by - 16, bx + px * 13 * side - fx * 6, by - 26);
        g.stroke();
        g.beginPath(); g.moveTo(bx + px * 6 * side, by - 12); g.lineTo(bx + px * 12 * side + fx * 5, by - 20); g.stroke();
      }
    }
    g.fillStyle = '#f2ead8';
    g.beginPath(); g.ellipse(a.x - fx * 29, a.y - 36 - bob, 7, 6, 0, 0, Math.PI * 2); g.fill();
  } else if (a.kind === 'fox') {
    shadow(g, a.x + 3, a.y + 3, 20, 6.5, 0.24);
    g.strokeStyle = '#a85d2e'; g.lineWidth = 4.5; g.lineCap = 'round';
    for (const [along, side, ph] of [[11, -6, 0], [11, 6, Math.PI], [-11, -6, Math.PI], [-11, 6, 0]]) {
      const lift = a.moving ? Math.max(0, Math.sin(a.walk + ph)) * 5 : 0;
      const hx = a.x + fx * along + px * side, hy = a.y - 15 - bob + fy * along + py * side;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, a.y + 1 - lift); g.stroke();
    }
    // Brush tail with a white tip.
    g.strokeStyle = '#c46a32'; g.lineWidth = 11;
    g.beginPath();
    g.moveTo(a.x - fx * 18, a.y - 20 - bob);
    g.quadraticCurveTo(a.x - fx * 34, a.y - 16 - bob + Math.sin(t * 3 + a.x) * 3, a.x - fx * 42, a.y - 8);
    g.stroke();
    blob(g, a.x - fx * 42, a.y - 8, 6, '#f5efe2');
    g.fillStyle = '#c46a32';
    g.beginPath(); g.ellipse(a.x, a.y - 21 - bob, 21, 11.5, Math.atan2(fy, fx) * 0.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8d9c2';
    g.beginPath(); g.ellipse(a.x + fx * 4, a.y - 15 - bob, 13, 6, Math.atan2(fy, fx) * 0.35, 0, Math.PI * 2); g.fill();
    const headX = a.x + fx * 24, headY = a.y - 28 - bob + fy * 7;
    g.fillStyle = '#cf7438';
    g.beginPath(); g.ellipse(headX, headY, 11, 8, Math.atan2(fy, fx), 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.moveTo(headX + fx * 6 - px * 5, headY - py * 5);
    g.lineTo(headX + fx * 17, headY + fy * 11 + 2);
    g.lineTo(headX + fx * 6 + px * 5, headY + py * 5);
    g.closePath(); g.fill();
    blob(g, headX + fx * 16, headY + fy * 10 + 2, 2.4, '#33261c');
    for (const side of [-1, 1]) {
      g.fillStyle = '#a85d2e';
      const ex = headX - fx * 4 + px * 6 * side, ey = headY - 7 + py * 6 * side;
      g.beginPath(); g.moveTo(ex - 4, ey + 3); g.lineTo(ex, ey - 10); g.lineTo(ex + 5, ey + 3);
      g.closePath(); g.fill();
    }
    blob(g, headX - px * 4, headY - 2 - py * 4, 1.9, '#33261c');
    blob(g, headX + px * 4, headY - 2 + py * 4, 1.9, '#33261c');
  } else if (a.kind === 'sheep') {
    shadow(g, a.x + 3, a.y + 3, 22, 7.5, 0.24);
    g.strokeStyle = '#6e6058'; g.lineWidth = 4.5; g.lineCap = 'round';
    for (const [along, side] of [[12, -7], [12, 7], [-12, -7], [-12, 7]]) {
      const hx = a.x + fx * along + px * side, hy = a.y - 14 + fy * along + py * side;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, a.y + 1); g.stroke();
    }
    g.fillStyle = '#f0ead9';
    for (let i = 0; i < 7; i++) {
      blob(g, a.x - 16 + i * 5.5, a.y - 26 - bob + (i % 2) * 5, 11, i % 2 ? '#e6dec8' : '#f4efe0');
    }
    const headX = a.x + fx * 24, headY = a.y - 26 - bob + fy * 6 + (a.graze ? 9 : 0);
    g.fillStyle = '#5c5248';
    g.beginPath(); g.ellipse(headX, headY, 9, 7, Math.atan2(fy, fx), 0, Math.PI * 2); g.fill();
    blob(g, headX - px * 4, headY - 2 - py * 4, 1.8, '#fff');
    blob(g, headX + px * 4, headY - 2 + py * 4, 1.8, '#fff');
  } else if (a.kind === 'bird') {
    const flap = Math.sin(t * 11 + a.x * 0.05) * 0.75;
    shadow(g, a.x, a.y + 46, 13, 4, 0.16);
    g.save(); g.translate(a.x, a.y); g.rotate(a.dir);
    g.fillStyle = a.colour || '#5d7a9e';
    for (const side of [-1, 1]) {
      g.save(); g.rotate(side * flap * 0.8);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-4, side * 17, -13, side * 24);
      g.quadraticCurveTo(-2, side * 10, 5, side * 3);
      g.closePath(); g.fill();
      g.restore();
    }
    g.beginPath(); g.ellipse(0, 0, 12, 6.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2ead8';
    g.beginPath(); g.ellipse(2, 1.5, 8, 4, 0, 0, Math.PI * 2); g.fill();
    blob(g, 11, -1, 4.6, a.colour || '#5d7a9e');
    g.fillStyle = '#e8a83c';
    g.beginPath(); g.moveTo(15, -2); g.lineTo(21, 0); g.lineTo(15, 2); g.closePath(); g.fill();
    blob(g, 12, -2, 1.3, '#222');
    g.fillStyle = a.colour || '#5d7a9e';
    g.beginPath(); g.moveTo(-11, -3); g.lineTo(-20, -6); g.lineTo(-19, 2); g.lineTo(-11, 3); g.closePath(); g.fill();
    g.restore();
  }
}

function drawNode(g, node, t, S) {
  const bob = Math.sin(t * 2.6 + node.x * 0.05) * 2.5;
  const pulse = 0.7 + Math.sin(t * 3.4 + node.y * 0.05) * 0.3;
  if (node.item === 'shard') {
    shadow(g, node.x, node.y + 3, 13, 4.5, 0.2);
    const grad = g.createRadialGradient(node.x, node.y - 12 + bob, 2, node.x, node.y - 12 + bob, 30);
    grad.addColorStop(0, `rgba(255,180,80,${0.5 * pulse})`);
    grad.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(node.x, node.y - 12 + bob, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff9a3c';
    g.beginPath();
    g.moveTo(node.x, node.y - 30 + bob);
    g.lineTo(node.x + 9, node.y - 12 + bob);
    g.lineTo(node.x + 3, node.y + 2 + bob);
    g.lineTo(node.x - 7, node.y - 4 + bob);
    g.lineTo(node.x - 10, node.y - 16 + bob);
    g.closePath(); g.fill();
    g.fillStyle = '#ffd98a';
    g.beginPath();
    g.moveTo(node.x, node.y - 30 + bob);
    g.lineTo(node.x + 4, node.y - 14 + bob);
    g.lineTo(node.x - 3, node.y - 6 + bob);
    g.lineTo(node.x - 7, node.y - 16 + bob);
    g.closePath(); g.fill();
    S._lights.push({ x: node.x, y: node.y - 14 + bob, r: 56, a: 0.55 * pulse });
  } else if (node.item === 'herb') {
    g.strokeStyle = '#4d8a4a'; g.lineWidth = 2.6; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI - Math.PI * 0.05;
      const lx = node.x + Math.cos(a + Math.PI) * 13;
      g.beginPath(); g.moveTo(node.x, node.y);
      g.quadraticCurveTo(node.x + (lx - node.x) * 0.4, node.y - 14, lx, node.y - 20 - (i % 3) * 5 + bob * 0.4);
      g.stroke();
      blob(g, lx, node.y - 21 - (i % 3) * 5 + bob * 0.4, 4.6, i % 2 ? '#6db56a' : '#8fd67f');
    }
    blob(g, node.x, node.y - 26 + bob * 0.4, 4, '#c9a0e0');
  } else if (node.item === 'wood') {
    shadow(g, node.x + 3, node.y + 3, 26, 7, 0.22);
    g.save(); g.translate(node.x, node.y); g.rotate(hash2(node.x, node.y) * 1.2 - 0.6);
    g.fillStyle = '#b8a88e';
    roundRect(g, -27, -7, 54, 14, 7); g.fill();
    g.strokeStyle = 'rgba(120,100,75,0.7)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-22, -2); g.lineTo(22, -3); g.stroke();
    g.beginPath(); g.moveTo(-20, 3); g.lineTo(20, 2); g.stroke();
    g.fillStyle = '#d8c8a8';
    g.beginPath(); g.ellipse(27, 0, 5, 7, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (node.item === 'stone') {
    shadow(g, node.x + 3, node.y + 3, 17, 6, 0.22);
    for (let i = 0; i < 3; i++) {
      const sx = node.x - 11 + i * 11, sy = node.y - (i === 1 ? 7 : 0);
      g.fillStyle = ['#8d949c', '#a7aeb6', '#7d858e'][i];
      g.beginPath();
      g.moveTo(sx - 9, sy); g.lineTo(sx - 3, sy - 13); g.lineTo(sx + 7, sy - 10); g.lineTo(sx + 9, sy);
      g.closePath(); g.fill();
    }
    if (pulse > 0.92) blob(g, node.x + 2, node.y - 15, 2.2, '#ffffff');
  } else if (node.item === 'apple') {
    shadow(g, node.x, node.y + 2, 12, 4, 0.2);
    for (let i = 0; i < 3; i++) {
      const ax = node.x - 10 + i * 10, ay = node.y - 5 + (i % 2) * 4 + bob * 0.3;
      blob(g, ax, ay, 6.5, '#d94a42');
      blob(g, ax - 2, ay - 2.5, 2, 'rgba(255,255,255,0.65)');
      g.strokeStyle = '#5a4632'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(ax, ay - 6); g.lineTo(ax + 2, ay - 10); g.stroke();
      blob(g, ax + 5, ay - 9, 3, '#6db56a');
    }
  }
}

export function drawWisp(g, w, t, S) {
  const flicker = 0.85 + Math.sin(t * 8 + w.seed * 9) * 0.15;
  const r = 17 * flicker;
  const grad = g.createRadialGradient(w.x, w.y, 2, w.x, w.y, r * 2.6);
  grad.addColorStop(0, 'rgba(190,150,255,0.85)');
  grad.addColorStop(0.45, 'rgba(130,90,220,0.4)');
  grad.addColorStop(1, 'rgba(90,60,180,0)');
  g.fillStyle = grad;
  g.beginPath(); g.arc(w.x, w.y, r * 2.6, 0, Math.PI * 2); g.fill();
  // Smoky body with a trailing tail and two ember eyes.
  g.fillStyle = 'rgba(70,50,110,0.88)';
  g.beginPath();
  g.arc(w.x, w.y, r, Math.PI * 0.9, Math.PI * 2.1);
  for (let i = 0; i <= 4; i++) {
    const tx = w.x - r + (i / 4) * r * 2;
    const ty = w.y + r * 0.7 + Math.sin(t * 6 + w.seed * 7 + i * 1.6) * 5 + r * 0.5;
    g.lineTo(tx, ty);
  }
  g.closePath(); g.fill();
  const look = Math.atan2(S.y - w.y, S.x - w.x);
  const ex = Math.cos(look) * 4, ey = Math.sin(look) * 3;
  blob(g, w.x - 6 + ex, w.y - 3 + ey, 3, '#ffb347');
  blob(g, w.x + 6 + ex, w.y - 3 + ey, 3, '#ffb347');
  if (w.stun > 0) {
    g.fillStyle = '#ffe9a8';
    g.font = 'bold 15px Georgia, serif'; g.textAlign = 'center';
    g.fillText('✦ ✦', w.x, w.y - r - 12 + Math.sin(t * 5) * 2);
  }
  S._lights.push({ x: w.x, y: w.y, r: 90, a: 0.5, violet: true });
}

// ---- the frame -----------------------------------------------------------

// Draw the living vale for one frame. `cam` is the world-space top-left
// of the view. Collects light sources into S._lights (world space) for
// the atmosphere pass that follows.
export function drawWorld(g, S, cam) {
  const t = S.elapsed;
  S._lights = [];
  g.save();
  g.translate(-cam.x, -cam.y);
  // Ground (pre-rendered at half scale).
  g.drawImage(
    S.ground,
    cam.x * GROUND_SCALE, cam.y * GROUND_SCALE, VIEW.w * GROUND_SCALE, VIEW.h * GROUND_SCALE,
    cam.x, cam.y, VIEW.w, VIEW.h,
  );
  drawWaterLife(g, S, cam, t);

  const inView = (x, y, pad = 160) =>
    x > cam.x - pad && x < cam.x + VIEW.w + pad && y > cam.y - pad && y < cam.y + VIEW.h + pad;

  // Everything with a foot on the ground, painted back to front.
  const drawables = [];
  for (const p of S.props) {
    if (inView(p.x, p.y, 130)) drawables.push({ y: p.y, draw: () => drawProp(g, p, t, S) });
  }
  for (const h of HOUSES) {
    if (inView(h.x, h.y, 220)) drawables.push({ y: h.y + h.h / 2, draw: () => drawHouse(g, h, t, S) });
  }
  if (inView(1520, 1300, 160)) drawables.push({ y: 1312, draw: () => drawWell(g, 1520, 1300, t) });
  for (const l of LANDMARKS) {
    if (l.kind === 'village' || l.kind === 'orchard') continue;
    if (inView(l.x, l.y, 340)) drawables.push({ y: l.y + 6, draw: () => drawLandmark(g, l, t, S) });
  }
  for (const node of S.nodes) {
    if (node.ready && inView(node.x, node.y, 90)) {
      drawables.push({ y: node.y + 2, draw: () => drawNode(g, node, t, S) });
    }
  }
  for (const a of S.wildlife) {
    if (a.kind !== 'bird' && inView(a.x, a.y, 120)) {
      drawables.push({ y: a.y, draw: () => drawAnimal(g, a, t) });
    }
  }
  for (const npc of S.npcs) {
    if (!inView(npc.x, npc.y, 120)) continue;
    drawables.push({
      y: npc.y,
      draw: () => {
        if (npc.task && !S.quest.sideDone.includes(npc.task)) {
          const bob = Math.sin(t * 2.6 + npc.x) * 3;
          blob(g, npc.x, npc.y - 86 + bob, 11, 'rgba(255,248,225,0.95)');
          g.strokeStyle = '#c9a26e'; g.lineWidth = 2; g.stroke();
          g.fillStyle = '#a86a1e';
          g.font = 'bold 15px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('!', npc.x, npc.y - 85 + bob);
        }
        drawFigure(g, npc.x, npc.y, {
          cloak: npc.cloak, skin: npc.skin, hat: npc.hat, dir: npc.dir,
          walk: npc.walk, moving: npc.moving, t,
        });
        // Name plate.
        g.font = 'bold 12px Georgia, serif';
        const w = g.measureText(npc.name).width + 16;
        g.fillStyle = 'rgba(38,30,22,0.62)';
        roundRect(g, npc.x - w / 2, npc.y + 8, w, 17, 8); g.fill();
        g.fillStyle = '#fff3d8'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(npc.name, npc.x, npc.y + 17);
      },
    });
  }
  // Pony and boat, with or without the keeper aboard.
  const keeperFigure = {
    cloak: '#3f6d8e', skin: '#eec39a', hat: 'hood',
    dir: S.dir, walk: S.walk, moving: S.moving, lantern: true, t,
  };
  if (inView(S.pony.x, S.pony.y, 160)) {
    drawables.push({
      y: S.pony.y + 4,
      draw: () => drawPony(g, S.pony, t, S.mounted ? keeperFigure : null),
    });
  }
  if (inView(S.boat.x, S.boat.y, 160)) {
    drawables.push({
      y: S.boat.y + 4,
      draw: () => drawBoat(g, S.boat, t, S.inBoat ? keeperFigure : null),
    });
  }
  if (!S.mounted && !S.inBoat) {
    drawables.push({
      y: S.y,
      draw: () => {
        const r = drawFigure(g, S.x, S.y, keeperFigure);
        if (r.lanternX) S._lights.push({ x: r.lanternX, y: r.lanternY, r: S.lanternRadius, a: 1 });
      },
    });
  } else {
    S._lights.push({ x: S.x, y: S.y - 30, r: S.lanternRadius, a: 1 });
  }
  for (const w of S.wisps) {
    if (inView(w.x, w.y, 120)) drawables.push({ y: w.y + 30, draw: () => drawWisp(g, w, t, S) });
  }

  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Birds fly above everything.
  for (const a of S.wildlife) {
    if (a.kind === 'bird' && inView(a.x, a.y, 140)) drawAnimal(g, a, t);
  }
  drawParticles(g, S);
  // Objective beacon: a soft pillar of light at the current target,
  // visible when it is on screen, so the route reads at a glance.
  if (S.objective && inView(S.objective.x, S.objective.y, 60) && S.mode === 'play') {
    const pulse = 0.5 + Math.sin(t * 3) * 0.22;
    const grad = g.createLinearGradient(0, S.objective.y - 190, 0, S.objective.y);
    grad.addColorStop(0, 'rgba(255,220,130,0)');
    grad.addColorStop(1, `rgba(255,220,130,${0.34 * pulse + 0.18})`);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(S.objective.x - 15, S.objective.y);
    g.lineTo(S.objective.x - 6, S.objective.y - 190);
    g.lineTo(S.objective.x + 6, S.objective.y - 190);
    g.lineTo(S.objective.x + 15, S.objective.y);
    g.closePath(); g.fill();
    g.strokeStyle = `rgba(255,225,150,${pulse})`; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(S.objective.x, S.objective.y, 24 + Math.sin(t * 3) * 5, 9, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff3c8';
    g.font = 'bold 17px Georgia, serif'; g.textAlign = 'center';
    g.fillText('✦', S.objective.x, S.objective.y - 196 + Math.sin(t * 2.4) * 5);
  }
  g.restore();
}

// Animated water: drifting sparkle strokes, shore foam breathing,
// fish shadows cruising the shallows and the mere.
function drawWaterLife(g, S, cam, t) {
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const wx = cam.x + hash2(i * 7, Math.floor(t * 0.14) + i) * VIEW.w;
    const wy = cam.y + hash2(Math.floor(t * 0.14) + i, i * 11) * VIEW.h;
    // Only sparkle where there is actually water: west of the shore or
    // on the two ponds.
    const onSea = wx < shoreX(wy) - 8;
    const onMere = ((wx - 2520) / 228) ** 2 + ((wy - 2140) / 138) ** 2 < 1;
    const onMill = ((wx - 1330) / 142) ** 2 + ((wy - 760) / 82) ** 2 < 1;
    if (!onSea && !onMere && !onMill) continue;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.7 + i * 2.3));
    g.strokeStyle = `rgba(225,248,255,${tw})`;
    g.lineWidth = 2.4;
    const len = 13 + hash2(i, 3) * 20;
    g.beginPath();
    g.moveTo(wx - len / 2, wy);
    g.quadraticCurveTo(wx, wy - 3, wx + len / 2, wy);
    g.stroke();
  }
  // Foam breathing along the visible shore.
  g.strokeStyle = 'rgba(255,255,250,0.5)';
  g.lineWidth = 3.5;
  g.beginPath();
  for (let y = Math.max(0, cam.y - 20); y < Math.min(WORLD.h, cam.y + VIEW.h + 20); y += 26) {
    const x = shoreX(y) + 6 + Math.sin(t * 1.5 + y * 0.02) * 5;
    if (y <= Math.max(0, cam.y - 20) + 1) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  // Fish shadows.
  for (const f of S.fish) {
    if (f.x < cam.x - 60 || f.x > cam.x + VIEW.w + 60 || f.y < cam.y - 60 || f.y > cam.y + VIEW.h + 60) continue;
    g.save(); g.translate(f.x, f.y); g.rotate(f.dir);
    g.fillStyle = 'rgba(30,70,90,0.4)';
    g.beginPath(); g.ellipse(0, 0, 15, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-14, 0); g.lineTo(-22, -6); g.lineTo(-22, 6); g.closePath(); g.fill();
    if (Math.sin(t * 2 + f.seed * 8) > 0.93) {
      g.strokeStyle = 'rgba(235,250,255,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.arc(10, 0, 7, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }
}

function drawParticles(g, S) {
  for (const p of S.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'leaf') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillStyle = `rgba(${p.colour},${0.85 * a})`;
      g.beginPath(); g.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    } else if (p.kind === 'ember') {
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9);
      grad.addColorStop(0, `rgba(255,220,150,${a})`);
      grad.addColorStop(1, 'rgba(255,140,50,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.fill();
    } else if (p.kind === 'splash') {
      g.strokeStyle = `rgba(230,250,255,${0.7 * a})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(p.x, p.y, 5 + (1 - a) * 15, 2.5 + (1 - a) * 6, 0, 0, Math.PI * 2); g.stroke();
    } else if (p.kind === 'sparkle') {
      g.fillStyle = `rgba(255,243,200,${a})`;
      g.font = '13px Georgia, serif'; g.textAlign = 'center';
      g.fillText('✦', p.x, p.y);
    } else if (p.kind === 'firefly') {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(S.elapsed * 2.2 + p.seed * 9));
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 11);
      grad.addColorStop(0, `rgba(220,255,160,${0.9 * tw * a})`);
      grad.addColorStop(1, 'rgba(180,240,120,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(p.x, p.y, 11, 0, Math.PI * 2); g.fill();
      blob(g, p.x, p.y, 1.8, `rgba(250,255,210,${tw})`);
    }
  }
  // Floating pickup text.
  g.textAlign = 'center';
  for (const f of S.floaters) {
    const a = clamp(f.life / 1.4, 0, 1);
    g.font = 'bold 16px Georgia, serif';
    g.fillStyle = `rgba(40,30,18,${0.55 * a})`;
    g.fillText(f.text, f.x + 1.5, f.y + 1.5);
    g.fillStyle = f.colour;
    g.globalAlpha = a;
    g.fillText(f.text, f.x, f.y);
    g.globalAlpha = 1;
  }
}

// ---- atmosphere: sky tint, night, weather --------------------------------

let overlayCanvas = null;

export function drawAtmosphere(g, S, cam, createCanvas) {
  const day = daylight(S.time);
  const t = S.elapsed;
  // Dawn/dusk warmth, then the night itself with lamp-light cut out.
  const dusk = clamp(1 - Math.abs(day - 0.5) * 3.2, 0, 1);
  if (dusk > 0.03) {
    g.fillStyle = `rgba(255,140,70,${0.13 * dusk})`;
    g.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  const night = clamp((0.62 - day) / 0.62, 0, 1);
  if (night > 0.02) {
    if (!overlayCanvas) overlayCanvas = createCanvas(VIEW.w, VIEW.h);
    const o = overlayCanvas.getContext('2d');
    o.clearRect(0, 0, VIEW.w, VIEW.h);
    o.fillStyle = `rgba(16,22,52,${0.62 * night})`;
    o.fillRect(0, 0, VIEW.w, VIEW.h);
    o.globalCompositeOperation = 'destination-out';
    for (const light of S._lights) {
      const sx = light.x - cam.x, sy = light.y - cam.y;
      if (sx < -light.r || sx > VIEW.w + light.r || sy < -light.r || sy > VIEW.h + light.r) continue;
      const grad = o.createRadialGradient(sx, sy, 4, sx, sy, light.r);
      grad.addColorStop(0, `rgba(0,0,0,${0.92 * light.a})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${0.55 * light.a})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      o.fillStyle = grad;
      o.beginPath(); o.arc(sx, sy, light.r, 0, Math.PI * 2); o.fill();
    }
    o.globalCompositeOperation = 'source-over';
    g.drawImage(overlayCanvas, 0, 0);
    // Warm halos where the light was cut, violet for wisps.
    g.globalCompositeOperation = 'lighter';
    for (const light of S._lights) {
      const sx = light.x - cam.x, sy = light.y - cam.y;
      if (sx < -light.r || sx > VIEW.w + light.r || sy < -light.r || sy > VIEW.h + light.r) continue;
      const grad = g.createRadialGradient(sx, sy, 2, sx, sy, light.r * 0.75);
      if (light.violet) {
        grad.addColorStop(0, `rgba(150,110,255,${0.16 * night})`);
        grad.addColorStop(1, 'rgba(150,110,255,0)');
      } else {
        grad.addColorStop(0, `rgba(255,190,100,${0.20 * night * light.a})`);
        grad.addColorStop(1, 'rgba(255,190,100,0)');
      }
      g.fillStyle = grad;
      g.beginPath(); g.arc(sx, sy, light.r * 0.75, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // Stars in the deep night, brightest away from the lamps.
    if (night > 0.55) {
      for (let i = 0; i < 130; i++) {
        const sx = hash2(i * 13, 7) * VIEW.w;
        const sy = hash2(7, i * 17) * VIEW.h * 0.75;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.4 + i * 2.7));
        g.fillStyle = `rgba(240,246,255,${(night - 0.5) * tw})`;
        g.beginPath(); g.arc(sx, sy, hash2(i, 3) * 1.5 + 0.5, 0, Math.PI * 2); g.fill();
      }
    }
  }
  // Weather on top of everything.
  if (S.weather === 'rain') {
    g.fillStyle = 'rgba(90,110,140,0.14)';
    g.fillRect(0, 0, VIEW.w, VIEW.h);
    g.strokeStyle = 'rgba(205,228,250,0.55)';
    g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 150; i++) {
      const rx = ((hash2(i, 21) * (VIEW.w + 200) + t * 260) % (VIEW.w + 200)) - 100;
      const ry = (hash2(21, i) * VIEW.h + t * 640) % VIEW.h;
      g.moveTo(rx, ry);
      g.lineTo(rx - 5, ry + 17);
    }
    g.stroke();
    // Rain rings on the ground.
    g.strokeStyle = 'rgba(220,240,255,0.35)';
    for (let i = 0; i < 36; i++) {
      const ph = (t * 1.6 + hash2(i, 31)) % 1;
      const rx = hash2(i * 3, 31) * VIEW.w, ry = hash2(31, i * 3) * VIEW.h;
      g.beginPath(); g.ellipse(rx, ry, 3 + ph * 10, 1.6 + ph * 4.5, 0, 0, Math.PI * 2); g.stroke();
    }
  } else if (S.weather === 'fog') {
    for (let i = 0; i < 7; i++) {
      const fx = ((hash2(i, 41) * (VIEW.w + 700) + t * (14 + i * 3)) % (VIEW.w + 700)) - 350;
      const fy = hash2(41, i) * VIEW.h;
      const grad = g.createRadialGradient(fx, fy, 20, fx, fy, 330);
      grad.addColorStop(0, 'rgba(232,238,240,0.30)');
      grad.addColorStop(1, 'rgba(232,238,240,0)');
      g.fillStyle = grad;
      g.beginPath(); g.ellipse(fx, fy, 340, 130, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(225,233,236,0.13)';
    g.fillRect(0, 0, VIEW.w, VIEW.h);
  } else if (S.weather === 'breeze') {
    // Petals and seeds on the wind.
    for (let i = 0; i < 26; i++) {
      const px2 = ((hash2(i, 51) * (VIEW.w + 160) + t * (60 + hash2(i, 5) * 50)) % (VIEW.w + 160)) - 80;
      const py2 = hash2(51, i) * VIEW.h + Math.sin(t * 2 + i * 2.2) * 22;
      g.fillStyle = 'rgba(255,246,225,0.8)';
      g.beginPath(); g.ellipse(px2, py2, 4.5, 2.6, t * 2 + i, 0, Math.PI * 2); g.fill();
    }
  }
  // Lantern flare shockwave.
  if (S.flareFx > 0) {
    const ph = 1 - S.flareFx / 0.45;
    const sx = S.x - cam.x, sy = S.y - 30 - cam.y;
    g.strokeStyle = `rgba(255,225,160,${0.75 * (1 - ph)})`;
    g.lineWidth = 7 * (1 - ph) + 2;
    g.beginPath(); g.arc(sx, sy, 30 + ph * 185, 0, Math.PI * 2); g.stroke();
    const grad = g.createRadialGradient(sx, sy, 4, sx, sy, 200);
    grad.addColorStop(0, `rgba(255,235,180,${0.4 * (1 - ph)})`);
    grad.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(sx, sy, 200, 0, Math.PI * 2); g.fill();
  }
  // Hurt vignette.
  if (S.hurtFx > 0) {
    const grad = g.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.32, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.78);
    grad.addColorStop(0, 'rgba(190,40,40,0)');
    grad.addColorStop(1, `rgba(190,40,40,${0.42 * S.hurtFx})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}
