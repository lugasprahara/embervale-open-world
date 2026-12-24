// EMBERVALE — world generation: deterministic props, collision and the
// pre-rendered ground. Everything is seeded, so the vale is the same
// for every keeper and every screenshot, yet no two clearings match.

import { WORLD, clamp } from './logic.js';
import { biomeAt, isWater, shoreX, ROADS, HOUSES, LANDMARKS } from './config.js';

// Small fast seeded RNG (mulberry32) — same vale every load.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Distance from a point to the nearest road segment; props keep off the
// track so the route always reads clearly, on the ground and the map.
export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy || 1;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1);
      const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
      if (d < best) best = d;
    }
  }
  return best;
}

function clearOfBuildings(x, y, pad = 90) {
  for (const h of HOUSES) {
    if (Math.abs(x - h.x) < h.w / 2 + pad && Math.abs(y - h.y) < h.h / 2 + pad) return false;
  }
  for (const l of LANDMARKS) {
    if (Math.hypot(x - l.x, y - l.y) < pad) return false;
  }
  return true;
}

// Scatter the vale's dressing: trees by biome, rocks, flowers, grass,
// reeds, fences and road lamps. Each prop knows how to be drawn and
// whether it blocks the keeper's feet.
export function generateProps(seed = 20261224) {
  const rand = rng(seed);
  const props = [];
  const place = (kind, count, accept) => {
    let placed = 0, guard = count * 40;
    while (placed < count && guard-- > 0) {
      const x = 80 + rand() * (WORLD.w - 160);
      const y = 80 + rand() * (WORLD.h - 160);
      const biome = biomeAt(x, y);
      if (!accept(x, y, biome)) continue;
      props.push({ kind, x, y, s: 0.8 + rand() * 0.55, v: rand(), sway: rand() * Math.PI * 2 });
      placed += 1;
    }
  };
  const offRoad = (x, y, d = 46) => roadDistance(x, y) > d;

  place('oak', 210, (x, y, b) => (b === 'forest' || b === 'meadow') && offRoad(x, y) && clearOfBuildings(x, y));
  place('pine', 150, (x, y, b) => (b === 'highland' || b === 'forest') && offRoad(x, y) && clearOfBuildings(x, y));
  place('birch', 70, (x, y, b) => b === 'forest' && offRoad(x, y) && clearOfBuildings(x, y));
  place('willow', 34, (x, y, b) => (b === 'marsh' || Math.hypot(x - 1330, y - 760) < 330) && !isWater(x, y) && offRoad(x, y));
  place('appletree', 16, (x, y) => Math.hypot(x - 1180, y - 580) < 190 && offRoad(x, y, 30));
  place('rock', 130, (x, y, b) => b !== 'water' && b !== 'village' && offRoad(x, y, 34) && clearOfBuildings(x, y, 60));
  place('boulder', 42, (x, y, b) => b === 'highland' && offRoad(x, y, 40));
  place('flowers', 260, (x, y, b) => (b === 'meadow' || b === 'village' || b === 'forest') && offRoad(x, y, 26));
  place('grass', 420, (x, y, b) => b !== 'water' && b !== 'sand');
  place('reeds', 120, (x, y, b) => b === 'marsh' && !isWater(x, y));
  place('mushrooms', 60, (x, y, b) => b === 'forest' && offRoad(x, y, 30));
  place('shells', 50, (x, y, b) => b === 'sand');
  place('stump', 36, (x, y, b) => (b === 'forest' || b === 'meadow') && offRoad(x, y));

  // Lamps along every road, so the route glows at night.
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.floor(len / 300);
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
        const side = (s % 2 === 0 ? 1 : -1) * 34;
        const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        props.push({ kind: 'lamp', x: x + Math.cos(ang) * side, y: y + Math.sin(ang) * side, s: 1, v: rand(), sway: 0 });
      }
    }
  }
  // Village lamps around the green and the well.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    props.push({ kind: 'lamp', x: 1520 + Math.cos(a) * 150, y: 1300 + Math.sin(a) * 120, s: 1, v: rand(), sway: 0 });
  }
  // Fences: paddock by the stable, gardens by the houses.
  const fenceRun = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.floor(len / 34);
    for (let i = 0; i <= n; i++) {
      const t = n === 0 ? 0 : i / n;
      props.push({ kind: 'fence', x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, s: 1, v: rand(), sway: 0, ang: Math.atan2(y1 - y0, x1 - x0) });
    }
  };
  fenceRun(1660, 1560, 1880, 1560); fenceRun(1880, 1560, 1880, 1660);
  fenceRun(1880, 1660, 1660, 1660); fenceRun(1660, 1660, 1660, 1580);
  fenceRun(1280, 1080, 1460, 1080); fenceRun(1580, 980, 1740, 980);
  fenceRun(1240, 1500, 1420, 1500); fenceRun(1560, 1580, 1720, 1580);
  // Signposts where roads fork.
  const signs = [
    [1438, 1392, 'Brindleford'], [900, 1420, 'Dock →'], [2050, 860, 'Stones →'],
    [2160, 1960, 'Fenbridge'], [1560, 1900, 'Shrine ↓'], [600, 1240, 'Lanterns'],
  ];
  for (const [x, y, text] of signs) props.push({ kind: 'sign', x, y, s: 1, v: rand(), sway: 0, text });

  props.sort((a, b) => a.y - b.y);
  return props;
}

const SOLID = new Set(['oak', 'pine', 'birch', 'willow', 'appletree', 'rock', 'boulder', 'lamp', 'sign', 'stump']);
const SOLID_R = { oak: 16, pine: 14, birch: 11, willow: 15, appletree: 13, rock: 15, boulder: 26, lamp: 7, sign: 8, stump: 12 };

// Can the keeper stand here? Water needs the boat; houses, landmarks
// and solid props push back. Returns the corrected position so the
// player slides along walls instead of sticking to them.
export function collide(props, x, y, radius, inBoat) {
  let nx = clamp(x, 40, WORLD.w - 40);
  let ny = clamp(y, 40, WORLD.h - 40);
  if (!inBoat && isWater(nx, ny)) {
    // Try sliding along the shore before refusing the step entirely.
    if (!isWater(nx, y)) ny = y;
    else if (!isWater(x, ny)) nx = x;
    else if (!isWater(x, y)) { nx = x; ny = y; }
    else { nx = shoreX(ny) + 24; } // somehow already swimming: wash ashore
  }
  if (inBoat && !isWater(nx, ny) && Math.hypot(nx - x, ny - y) > 0) {
    // The boat grounds on anything that is not water or wet sand edge.
    if (nx > shoreX(ny) + 30) { nx = x; ny = y; }
  }
  for (const h of HOUSES) {
    const hw = h.w / 2 + radius - 6, hh = h.h / 2 + radius - 4;
    if (Math.abs(nx - h.x) < hw && Math.abs(ny - h.y) < hh) {
      const pushX = hw - Math.abs(nx - h.x), pushY = hh - Math.abs(ny - h.y);
      if (pushX < pushY) nx = h.x + Math.sign(nx - h.x || 1) * hw;
      else ny = h.y + Math.sign(ny - h.y || 1) * hh;
    }
  }
  for (const l of LANDMARKS) {
    const r = { lighthouse: 46, windmill: 44, watchtower: 52, shrine: 40, stones: 30, coastlantern: 20, workbench: 30, stable: 60 }[l.kind];
    if (!r) continue;
    const d = Math.hypot(nx - l.x, ny - l.y);
    if (d < r + radius && d > 0.01) {
      nx = l.x + ((nx - l.x) / d) * (r + radius);
      ny = l.y + ((ny - l.y) / d) * (r + radius);
    }
  }
  for (const p of props) {
    if (!SOLID.has(p.kind)) continue;
    const dx = nx - p.x, dy = ny - p.y;
    if (Math.abs(dx) > 60 || Math.abs(dy) > 60) continue;
    const r = (SOLID_R[p.kind] || 12) * p.s + radius - 4;
    const d = Math.hypot(dx, dy);
    if (d < r && d > 0.01) {
      nx = p.x + (dx / d) * r;
      ny = p.y + (dy / d) * r;
    }
  }
  return { x: nx, y: ny };
}

// ---- ground pre-render ---------------------------------------------------
// The whole vale's ground is painted once onto an offscreen canvas at
// half scale: biome washes, mottled patches, the sandy road network,
// village plaza, shore foam line and highland scree. Per-frame work is
// then a single drawImage plus the living things on top.

export const GROUND_SCALE = 0.5;

const BIOME_COLOURS = {
  meadow: '#79a854', forest: '#5d8a48', village: '#84b05c', marsh: '#6d8a58',
  highland: '#8a8f6a', sand: '#e3cd96', water: '#3d7d99',
};

export function paintGround(createCanvas) {
  const c = createCanvas(WORLD.w * GROUND_SCALE, WORLD.h * GROUND_SCALE);
  const g = c.getContext('2d');
  const rand = rng(987654);
  g.scale(GROUND_SCALE, GROUND_SCALE);

  // Base wash per biome, painted as overlapping soft blobs on a grid so
  // borders feather instead of stepping.
  g.fillStyle = BIOME_COLOURS.meadow;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  const cell = 90;
  for (let y = 0; y < WORLD.h + cell; y += cell) {
    for (let x = 0; x < WORLD.w + cell; x += cell) {
      const b = biomeAt(x, y);
      if (b === 'meadow') continue;
      g.fillStyle = BIOME_COLOURS[b];
      g.beginPath();
      g.arc(x + (hash2(x, y) - 0.5) * 40, y + (hash2(y, x) - 0.5) * 40, cell * 0.95, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Mottling: thousands of small translucent patches for texture.
  for (let i = 0; i < 5200; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    const b = biomeAt(x, y);
    if (b === 'water') continue;
    const light = rand() > 0.5;
    g.fillStyle = light ? 'rgba(255,246,200,0.07)' : 'rgba(30,60,25,0.08)';
    g.beginPath();
    g.ellipse(x, y, 14 + rand() * 46, 8 + rand() * 26, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // Highland scree speckle.
  for (let i = 0; i < 900; i++) {
    const x = 2620 + rand() * 740, y = rand() * WORLD.h;
    g.fillStyle = rand() > 0.5 ? 'rgba(200,205,190,0.25)' : 'rgba(90,95,80,0.25)';
    g.beginPath(); g.arc(x, y, 2 + rand() * 5, 0, Math.PI * 2); g.fill();
  }
  // Marsh pools and mud.
  for (let i = 0; i < 130; i++) {
    const x = 2000 + rand() * 1300, y = 1850 + rand() * 700;
    if (biomeAt(x, y) !== 'marsh') continue;
    g.fillStyle = rand() > 0.45 ? 'rgba(70,110,105,0.35)' : 'rgba(95,80,55,0.30)';
    g.beginPath();
    g.ellipse(x, y, 24 + rand() * 70, 12 + rand() * 34, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // Sea gradient + depth bands hugging the shore.
  const sea = g.createLinearGradient(0, 0, 620, 0);
  sea.addColorStop(0, '#2c5f7d'); sea.addColorStop(0.7, '#3d7d99'); sea.addColorStop(1, '#5fa3b5');
  g.fillStyle = sea;
  g.beginPath();
  g.moveTo(0, 0);
  for (let y = 0; y <= WORLD.h; y += 40) g.lineTo(shoreX(y), y);
  g.lineTo(0, WORLD.h); g.closePath(); g.fill();
  for (const [off, alpha] of [[-26, 0.20], [-70, 0.13], [-140, 0.08]]) {
    g.strokeStyle = `rgba(230,250,255,${alpha})`;
    g.lineWidth = 16;
    g.beginPath();
    for (let y = 0; y <= WORLD.h; y += 40) {
      const x = shoreX(y) + off;
      if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // Foam edge.
  g.strokeStyle = 'rgba(255,255,250,0.75)';
  g.lineWidth = 5;
  g.beginPath();
  for (let y = 0; y <= WORLD.h; y += 30) {
    const x = shoreX(y) + 3;
    if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  // Ponds.
  for (const [cx, cy, rx, ry] of [[2520, 2140, 238, 148], [1330, 760, 152, 92]]) {
    const grad = g.createRadialGradient(cx, cy, 20, cx, cy, rx);
    grad.addColorStop(0, '#4d8ba3'); grad.addColorStop(1, '#6fae9e');
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,250,0.5)'; g.lineWidth = 4; g.stroke();
  }
  // Roads: wide worn track, lighter centre, scattered stepping stones.
  for (const road of ROADS) {
    const trace = (width, style) => {
      g.strokeStyle = style; g.lineWidth = width;
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      road.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();
    };
    trace(52, 'rgba(168,132,84,0.55)');
    trace(40, '#c9a86e');
    trace(26, '#d8bc82');
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = 14; d < len; d += 34 + rand() * 30) {
        const t = d / len;
        const x = ax + (bx - ax) * t + (rand() - 0.5) * 22;
        const y = ay + (by - ay) * t + (rand() - 0.5) * 22;
        g.fillStyle = 'rgba(150,140,120,0.5)';
        g.beginPath(); g.ellipse(x, y, 5 + rand() * 6, 3 + rand() * 4, rand() * 3, 0, Math.PI * 2); g.fill();
      }
    }
  }
  // Village plaza around the well.
  g.fillStyle = '#cbb27e';
  g.beginPath(); g.ellipse(1520, 1300, 185, 145, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(140,110,70,0.5)'; g.lineWidth = 4; g.stroke();
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand());
    const x = 1520 + Math.cos(a) * r * 175, y = 1300 + Math.sin(a) * r * 135;
    g.fillStyle = 'rgba(160,145,115,0.55)';
    g.beginPath(); g.ellipse(x, y, 7 + rand() * 8, 5 + rand() * 5, rand() * 3, 0, Math.PI * 2); g.fill();
  }
  // World edge: a soft dark vignette so the vale feels bounded by wilds.
  const edge = g.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.42, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.62);
  edge.addColorStop(0, 'rgba(20,40,25,0)');
  edge.addColorStop(1, 'rgba(20,40,25,0.38)');
  g.fillStyle = edge;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  return c;
}
