// EMBERVALE — Lanterns of the Hollow Coast
// An open-world lantern-keeping game in plain canvas. Roam a 3400x2600
// vale on foot, on Biscuit the moor-pony, or in Old Tam's rowboat;
// relight the coast lanterns, gather and craft, talk to the village,
// and keep the ash-wisps at bay with your lantern flare after dark.
// Static files only: no network, no assets, sound from oscillators.

import {
  VIEW, NPCS, NODES, LANDMARKS, PONY_HOME, BOAT_HOME, PLAYER_START,
  SHRINE, biomeAt, isWater, landmarkById,
} from './config.js';
import {
  WORLD, ITEMS, newInventory, newQuestState, currentStage, addItem,
  checkQuestAdvance, advanceQuest, relightLantern, shrineOffering,
  deliverSideTask, craftUpgrade, applyUpgradeEffects, advanceClock,
  daylight, weatherAt, staminaTick, flare, hurt, eatApple, clamp, dist,
} from './logic.js';
import { generateProps, paintGround, collide, rng } from './world.js';
import { drawWorld, drawAtmosphere } from './render.js';
import {
  drawHUD, drawFullMap, drawSatchel, drawDialogue, drawTitle,
  drawHelp, drawPause, drawVictory, MENU_ITEMS,
} from './ui.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const createCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};

// Fit the 1280x720 stage into the window, letterboxed on a deep green.
function fit() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

// ---- state ---------------------------------------------------------------

const S = {
  mode: 'title', // title | play | map | satchel | help | pause | victory
  menuIndex: 0,
  x: PLAYER_START.x, y: PLAYER_START.y, dir: Math.PI / 2,
  walk: 0, moving: false, sprinting: false,
  hearts: 5, maxHearts: 5, stamina: 100, maxStamina: 100,
  invulnerable: 0, flareCooldown: 0, flareFx: 0, hurtFx: 0,
  lanternRadius: 175, runSpeed: 248,
  inv: newInventory(), upgrades: [], quest: newQuestState(),
  time: 9.2, weather: 'clear', elapsed: 0, playSeconds: 0,
  mounted: false, inBoat: false, beaconLit: false,
  pony: { ...PONY_HOME, dir: -Math.PI / 2, walk: 0, moving: false },
  boat: { ...BOAT_HOME, dir: Math.PI, rowing: false },
  npcs: [], wildlife: [], wisps: [], fish: [], particles: [], floaters: [],
  nodes: [], props: [], ground: null, discovered: new Set(),
  dialogue: null, prompt: null, objective: null, toasts: [],
  nearBench: false, craftMessage: '', muted: false, hasSave: false,
  camX: 0, camY: 0, _lights: [], wispTimer: 0, particleTimer: 0,
  saveTimer: 0, titlePan: 0, fishing: 0,
};

function resetWorld() {
  S.props = generateProps();
  S.ground = paintGround(createCanvas);
  S.nodes = NODES.map((n) => ({ ...n, ready: true, regrow: 0 }));
  S.npcs = NPCS.map((n) => ({
    ...n, homeX: n.x, homeY: n.y, dir: Math.PI / 2, walk: 0,
    moving: false, wanderT: 2 + Math.random() * 5, tx: n.x, ty: n.y,
  }));
  spawnWildlife();
  S.fish = [];
  const rand = rng(4242);
  for (let i = 0; i < 16; i++) {
    const inMere = i > 10;
    S.fish.push({
      x: inMere ? 2350 + rand() * 340 : 180 + rand() * 260,
      y: inMere ? 2020 + rand() * 240 : 300 + rand() * 2000,
      dir: rand() * Math.PI * 2, seed: rand(), t: rand() * 6,
    });
  }
  markDiscovered();
}

function spawnWildlife() {
  const rand = rng(777);
  S.wildlife = [];
  const add = (kind, x, y, extra = {}) => S.wildlife.push({
    kind, x, y, homeX: x, homeY: y, dir: rand() * Math.PI * 2,
    walk: rand() * 6, moving: false, t: rand() * 5, graze: false, ...extra,
  });
  // Deer in the Emberwood clearing and the low meadows.
  add('deer', 2280, 700, { antlers: true }); add('deer', 2360, 780);
  add('deer', 2180, 640); add('deer', 1050, 1750, { antlers: true });
  add('deer', 980, 1850); add('deer', 2620, 1100);
  // Foxes along the meadow edges and the marsh road.
  add('fox', 1250, 950); add('fox', 1950, 1500); add('fox', 850, 1200);
  // Sheep by the stable paddock and the orchard.
  add('sheep', 1780, 1610); add('sheep', 1840, 1590); add('sheep', 1720, 1630);
  add('sheep', 1100, 720); add('sheep', 1160, 760);
  // Birds: gulls on the coast, songbirds inland.
  const birdColours = ['#e8ecec', '#5d7a9e', '#c46a32', '#7a9e5d', '#9e5d7a'];
  for (let i = 0; i < 9; i++) {
    add('bird', 500 + rand() * 2400, 300 + rand() * 1900, { colour: birdColours[i % birdColours.length] });
  }
}

function markDiscovered() {
  const cx = Math.floor(S.x / (WORLD.w / 17));
  const cy = Math.floor(S.y / (WORLD.h / 13));
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) S.discovered.add(`${cx + dx},${cy + dy}`);
  }
}

// ---- sound (WebAudio oscillators only) ------------------------------------

let audio = null;
function ensureAudio() {
  if (audio || S.muted) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
  } catch { audio = null; }
}
function tone(freq, dur = 0.16, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  if (!audio || S.muted) return;
  const t0 = audio.currentTime + when;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
const sfx = {
  pickup: () => { tone(880, 0.12, 'sine', 0.1); tone(1318, 0.18, 'sine', 0.09, 0.07); },
  talk: () => tone(520 + Math.random() * 120, 0.07, 'triangle', 0.06),
  quest: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, i * 0.11)),
  light: () => { tone(392, 0.5, 'sine', 0.12); tone(587, 0.6, 'sine', 0.1, 0.12); tone(784, 0.8, 'sine', 0.09, 0.24); },
  flare: () => tone(240, 0.4, 'sawtooth', 0.05, 0, 720),
  hurt: () => tone(180, 0.25, 'square', 0.07, 0, -90),
  craft: () => { tone(660, 0.14, 'triangle', 0.1); tone(990, 0.22, 'triangle', 0.1, 0.1); },
  splash: () => tone(300, 0.2, 'sine', 0.05, 0, -160),
  neigh: () => { tone(620, 0.3, 'sawtooth', 0.035, 0, -240); tone(540, 0.24, 'sawtooth', 0.03, 0.16, -180); },
  bell: () => { tone(1174, 1.1, 'sine', 0.1); tone(1760, 0.9, 'sine', 0.05, 0.02); },
  step: () => tone(90 + Math.random() * 30, 0.05, 'sine', 0.018),
};

// ---- toasts, floaters, particles -------------------------------------------

function toast(text, sub = null) {
  S.toasts.push({ text, sub, life: 4.6 });
  if (S.toasts.length > 3) S.toasts.shift();
}
function floater(x, y, text, colour = '#fff3d8') {
  S.floaters.push({ x, y, text, colour, life: 1.6 });
}
function burst(x, y, kind, n, colour = '120,170,90') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 22 + Math.random() * 66;
    S.particles.push({
      kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 34,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 5,
      life: 0.7 + Math.random() * 0.9, maxLife: 1.6, colour, seed: Math.random(),
    });
  }
}

// ---- quests & interactions -------------------------------------------------

function updateObjective() {
  const stage = currentStage(S.quest);
  let target = stage.target;
  if (stage.id === 'relight-lanterns') {
    const next = ['lantern-north', 'lantern-mid', 'lantern-south']
      .find((id) => !S.quest.lanternsLit.includes(id));
    if (next) {
      const l = landmarkById(next);
      target = { x: l.x, y: l.y, label: l.name };
    }
  }
  S.objective = target;
}

function onQuestAdvanced(result) {
  if (!result) return;
  sfx.quest();
  toast(`✦ ${result.title}`, result.objective + (result.reward ? `  ·  +${result.reward} coins` : ''));
  burst(S.x, S.y - 40, 'sparkle', 16);
  updateObjective();
  saveGame();
}

function nearestInteractable() {
  const near = (x, y, r) => dist(S.x, S.y, x, y) < r;
  if (S.mounted) return { kind: 'dismount', label: 'Hop off Biscuit' };
  if (S.inBoat) return { kind: 'disembark', label: 'Step ashore' };
  // Mount and boat win at close range, so Pip standing by the stable
  // never blocks a ride.
  if (near(S.pony.x, S.pony.y, 72)) return { kind: 'mount', label: 'Ride Biscuit the moor-pony' };
  if (near(S.boat.x, S.boat.y, 84)) return { kind: 'board', label: 'Board Old Tam\u2019s rowboat' };
  for (const npc of S.npcs) {
    if (near(npc.x, npc.y, 74)) return { kind: 'npc', npc, label: `Talk to ${npc.name}` };
  }
  for (const id of ['lantern-north', 'lantern-mid', 'lantern-south']) {
    const l = landmarkById(id);
    if (near(l.x, l.y, 92)) {
      return {
        kind: 'lantern', landmark: l,
        label: S.quest.lanternsLit.includes(id) ? `Admire the ${l.name}` : `Relight the ${l.name} (1 ember shard)`,
      };
    }
  }
  const tower = landmarkById('watchtower');
  if (near(tower.x, tower.y, 120)) {
    return { kind: 'beacon', label: S.beaconLit ? 'Warm your hands at the beacon' : 'Light the beacon of Stonefall' };
  }
  if (near(SHRINE.x, SHRINE.y, 105)) return { kind: 'shrine', label: 'Pray at the Shrine of Tides' };
  const bench = landmarkById('workbench');
  if (near(bench.x, bench.y, 100)) return { kind: 'bench', label: 'Use Bram\u2019s workbench (crafting)' };
  const dock = landmarkById('dock');
  if (near(dock.x - 90, dock.y, 84)) return { kind: 'fish', label: 'Fish for silver dace' };
  for (const node of S.nodes) {
    if (node.ready && near(node.x, node.y, 62)) {
      return { kind: 'node', node, label: `Gather ${ITEMS[node.item].name.toLowerCase()}` };
    }
  }
  return null;
}

function interact() {
  if (S.dialogue) { advanceDialogue(); return; }
  const it = nearestInteractable();
  if (!it) return;
  ensureAudio();
  switch (it.kind) {
    case 'npc': startDialogue(it.npc); break;
    case 'lantern': {
      const res = relightLantern(S, it.landmark.id);
      if (res.ok) {
        sfx.light();
        burst(it.landmark.x, it.landmark.y - 100, 'ember', 26);
        toast(`✦ ${it.landmark.name} relit (${res.lit}/3)`, 'The shipping lane grows safer.');
        if (res.advanced) onQuestAdvanced(res.advanced);
        updateObjective();
      } else toast(it.landmark.name, res.reason);
      break;
    }
    case 'beacon': {
      if (S.beaconLit) { toast('The beacon of Stonefall', 'It answers the lighthouse across the vale.'); break; }
      if (currentStage(S.quest).id !== 'light-beacon') {
        toast('The ruined watchtower', 'The brazier is laid and ready — but the coast lanterns and the shrine come first.');
        break;
      }
      S.beaconLit = true;
      sfx.light(); sfx.bell();
      burst(it.landmark?.x || 2920, 1780 - 230, 'ember', 40);
      const advanced = advanceQuest(S);
      onQuestAdvanced(advanced);
      S.mode = 'victory';
      saveGame();
      break;
    }
    case 'shrine': {
      const res = shrineOffering(S);
      S.hearts = S.maxHearts;
      sfx.bell();
      burst(SHRINE.x, SHRINE.y - 60, 'sparkle', 18);
      if (res.ok) {
        toast('✦ The shrine accepts your offering', 'Hearts mended. The beacon road is open.');
        onQuestAdvanced(res.advanced);
      } else toast('Shrine of Tides', `${res.reason} Hearts mended.`);
      break;
    }
    case 'bench': S.mode = 'satchel'; S.craftMessage = ''; break;
    case 'mount':
      S.mounted = true; S.x = S.pony.x; S.y = S.pony.y; S.dir = S.pony.dir;
      sfx.neigh();
      toast('Biscuit the moor-pony', 'WASD to ride · Shift to gallop · E to hop off');
      break;
    case 'dismount':
      S.mounted = false;
      S.x += Math.cos(S.dir + Math.PI / 2) * 44;
      S.y += Math.sin(S.dir + Math.PI / 2) * 44;
      break;
    case 'board':
      S.inBoat = true; S.x = S.boat.x; S.y = S.boat.y; S.dir = S.boat.dir;
      sfx.splash();
      toast('Old Tam\u2019s rowboat', 'WASD to row · E to step ashore near land');
      break;
    case 'disembark': {
      // Step to the nearest dry land within reach.
      let placed = false;
      for (let r = 46; r <= 130 && !placed; r += 14) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const nx = S.x + Math.cos(a) * r, ny = S.y + Math.sin(a) * r;
          if (!isWater(nx, ny)) { S.x = nx; S.y = ny; placed = true; break; }
        }
      }
      if (placed) { S.inBoat = false; sfx.splash(); }
      else toast('Too far from shore', 'Row closer to land before stepping ashore.');
      break;
    }
    case 'fish': {
      if (S.fishing > 0) break;
      S.fishing = 1.6;
      sfx.splash();
      burst(S.x - 40, S.y + 16, 'splash', 6);
      break;
    }
    case 'node': {
      const node = it.node;
      node.ready = false;
      node.regrow = 55 + Math.random() * 40;
      addItem(S.inv, node.item, 1);
      sfx.pickup();
      floater(node.x, node.y - 34, `+1 ${ITEMS[node.item].name}`, ITEMS[node.item].colour);
      burst(node.x, node.y - 14, node.item === 'shard' ? 'ember' : 'leaf', 9,
        node.item === 'herb' ? '110,190,110' : '200,170,110');
      onQuestAdvanced(checkQuestAdvance(S));
      break;
    }
    default: break;
  }
  updateObjective();
}

function startDialogue(npc) {
  npc.dir = Math.atan2(S.y - npc.y, S.x - npc.x);
  let lines = npc.lines;
  // Elder Maren advances the opening stage and then speaks as a friend.
  if (npc.id === 'maren') {
    if (currentStage(S.quest).id === 'meet-maren') {
      lines = npc.lines;
      S.pendingMarenAdvance = true;
    } else lines = npc.later;
  } else if (npc.task && S.quest.sideDone.includes(npc.task)) {
    lines = npc.later;
  }
  S.dialogue = { npc, lines, index: 0, line: lines[0], chars: 0 };
  sfx.talk();
}

function advanceDialogue() {
  const d = S.dialogue;
  if (d.chars < d.line.length) { d.chars = d.line.length; return; }
  d.index += 1;
  sfx.talk();
  if (d.index >= d.lines.length) {
    const npc = d.npc;
    S.dialogue = null;
    if (npc.id === 'maren' && S.pendingMarenAdvance) {
      S.pendingMarenAdvance = false;
      onQuestAdvanced(advanceQuest(S));
      onQuestAdvanced(checkQuestAdvance(S));
    }
    // Deliver a side task if the goods are in hand.
    if (npc.task && !S.quest.sideDone.includes(npc.task)) {
      const res = deliverSideTask(S, npc.task);
      if (res.ok) {
        sfx.quest();
        toast(`✓ ${res.title}`, `${npc.name} pays ${res.reward} coins. Thank you, keeper.`);
        burst(npc.x, npc.y - 50, 'sparkle', 14);
        saveGame();
      }
    }
    return;
  }
  d.line = d.lines[d.index];
  d.chars = 0;
}

// ---- input -----------------------------------------------------------------

const keys = new Set();
let mouse = { x: VIEW.w / 2, y: VIEW.h / 2 };

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
  if (e.repeat) return;
  keys.add(key);
  ensureAudio();
  if (audio && audio.state === 'suspended') audio.resume();

  if (S.mode === 'title') {
    if (key === 'w' || key === 'arrowup') { S.menuIndex = (S.menuIndex + MENU_ITEMS.length - 1) % MENU_ITEMS.length; sfx.talk(); }
    if (key === 's' || key === 'arrowdown') { S.menuIndex = (S.menuIndex + 1) % MENU_ITEMS.length; sfx.talk(); }
    if (key === 'enter' || key === ' ') chooseMenu();
    return;
  }
  if (key === 'n') { S.muted = !S.muted; if (!S.muted) ensureAudio(); return; }
  if (S.mode === 'victory') {
    if (key === 'enter' || key === 'e' || key === 'escape') S.mode = 'play';
    return;
  }
  if (key === 'm' && (S.mode === 'play' || S.mode === 'map')) {
    S.mode = S.mode === 'map' ? 'play' : 'map';
    return;
  }
  if ((key === 'tab' || key === 'i') && (S.mode === 'play' || S.mode === 'satchel')) {
    S.mode = S.mode === 'satchel' ? 'play' : 'satchel';
    S.craftMessage = '';
    return;
  }
  if (key === 'h' && (S.mode === 'play' || S.mode === 'help')) {
    S.mode = S.mode === 'help' ? 'play' : 'help';
    return;
  }
  if ((key === 'p' || key === 'escape')) {
    if (S.mode === 'play') S.mode = 'pause';
    else if (S.mode === 'pause' || S.mode === 'map' || S.mode === 'satchel' || S.mode === 'help') S.mode = 'play';
    return;
  }
  if (S.mode === 'satchel' && ['1', '2', '3', '4', '5'].includes(key)) {
    craftByIndex(Number(key) - 1);
    return;
  }
  if (S.mode !== 'play') return;
  if (key === 'e') interact();
  if (key === ' ') doFlare();
  if (key === 'q') {
    const res = eatApple(S);
    if (res.ok) { sfx.pickup(); floater(S.x, S.y - 70, '+1 heart', '#ff9a92'); }
    else toast('Orchard apple', res.reason);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse = {
    x: ((e.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((e.clientY - rect.top) / rect.height) * VIEW.h,
  };
});
canvas.addEventListener('click', () => {
  ensureAudio();
  if (audio && audio.state === 'suspended') audio.resume();
  if (S.mode === 'title') {
    MENU_ITEMS.forEach((item, i) => {
      const my = 424 + i * 58;
      if (mouse.x > 70 && mouse.x < 430 && Math.abs(mouse.y - my) < 26) {
        S.menuIndex = i;
        chooseMenu();
      }
    });
  } else if (S.mode === 'play' && S.dialogue) {
    advanceDialogue();
  }
});

function chooseMenu() {
  const item = MENU_ITEMS[S.menuIndex];
  if (item === 'How to Play') { S.mode = 'help'; S.helpFromTitle = true; return; }
  if (item === 'Continue') {
    if (!S.hasSave) { sfx.hurt(); return; }
    loadGame();
  } else {
    newJourney();
  }
  S.mode = 'play';
  toast('✦ The Darkening Coast', 'Speak with Elder Maren by the village well.');
  updateObjective();
}

function newJourney() {
  S.x = PLAYER_START.x; S.y = PLAYER_START.y; S.dir = -Math.PI / 2;
  S.hearts = 5; S.maxHearts = 5; S.stamina = 100; S.maxStamina = 100;
  S.inv = newInventory(); S.upgrades = []; S.quest = newQuestState();
  S.time = 9.2; S.playSeconds = 0; S.beaconLit = false;
  S.mounted = false; S.inBoat = false;
  S.pony = { ...PONY_HOME, dir: -Math.PI / 2, walk: 0, moving: false };
  S.boat = { ...BOAT_HOME, dir: Math.PI, rowing: false };
  S.wisps = []; S.dialogue = null; S.discovered = new Set();
  applyUpgradeEffects(S);
  resetWorld();
  updateObjective();
}

function craftByIndex(i) {
  const ids = ['lantern2', 'lantern3', 'boots', 'satchel', 'heart'];
  if (!S.nearBench) {
    S.craftMessage = 'Crafting needs the workbench in Brindleford (or the shrine).';
    sfx.hurt();
    return;
  }
  const res = craftUpgrade(S, ids[i]);
  S.craftMessage = res.reason;
  if (res.ok) {
    sfx.craft();
    if (ids[i] === 'heart') S.hearts = S.maxHearts;
    burst(S.x, S.y - 50, 'sparkle', 18);
    saveGame();
  } else sfx.hurt();
}

function doFlare() {
  if (S.dialogue) return;
  const res = flare(S, S.wisps, 200);
  if (!res.ok) return;
  S.flareFx = 0.45;
  sfx.flare();
  burst(S.x, S.y - 34, 'ember', 20);
  if (res.repelled > 0) floater(S.x, S.y - 84, `Flare! ${res.repelled} wisp${res.repelled > 1 ? 's' : ''} repelled`, '#ffd98a');
}

// ---- save / load -------------------------------------------------------------

const SAVE_KEY = 'embervale-save-v1';
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      x: S.x, y: S.y, dir: S.dir, hearts: S.hearts, inv: S.inv,
      upgrades: S.upgrades, quest: S.quest, time: S.time,
      playSeconds: S.playSeconds, beaconLit: S.beaconLit,
      pony: { x: S.pony.x, y: S.pony.y }, boat: { x: S.boat.x, y: S.boat.y },
      discovered: [...S.discovered],
    }));
    S.hasSave = true;
  } catch { /* private mode: the journey simply does not persist */ }
}
function loadGame() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!data) return false;
    Object.assign(S, {
      x: data.x, y: data.y, dir: data.dir, hearts: data.hearts,
      inv: { ...newInventory(), ...data.inv }, upgrades: data.upgrades || [],
      quest: { ...newQuestState(), ...data.quest }, time: data.time ?? 9.2,
      playSeconds: data.playSeconds || 0, beaconLit: !!data.beaconLit,
      discovered: new Set(data.discovered || []),
    });
    S.pony.x = data.pony?.x ?? PONY_HOME.x; S.pony.y = data.pony?.y ?? PONY_HOME.y;
    S.boat.x = data.boat?.x ?? BOAT_HOME.x; S.boat.y = data.boat?.y ?? BOAT_HOME.y;
    S.mounted = false; S.inBoat = false;
    applyUpgradeEffects(S);
    resetWorld();
    S.discovered = new Set(data.discovered || []);
    markDiscovered();
    updateObjective();
    return true;
  } catch { return false; }
}
try { S.hasSave = !!localStorage.getItem(SAVE_KEY); } catch { S.hasSave = false; }

// ---- update ------------------------------------------------------------------

function update(dt) {
  S.elapsed += dt;
  S.toasts = S.toasts.filter((t) => (t.life -= dt) > 0);
  S.floaters = S.floaters.filter((f) => { f.y -= 34 * dt; return (f.life -= dt) > 0; });
  updateParticles(dt);
  if (S.mode === 'title') {
    S.titlePan += dt;
    S.time = 7.4 + Math.sin(S.titlePan * 0.05) * 0.5; // held at golden dawn
    updateAmbient(dt, true);
    return;
  }
  if (S.mode !== 'play') {
    if (S.dialogue) S.dialogue.chars += dt * 72;
    return;
  }
  S.playSeconds += dt;
  S.time = advanceClock(S.time, dt);
  S.weather = weatherAt(S.playSeconds, 3);
  S.flareCooldown = Math.max(0, S.flareCooldown - dt);
  S.flareFx = Math.max(0, S.flareFx - dt);
  S.hurtFx = Math.max(0, S.hurtFx - dt * 1.6);
  S.invulnerable = Math.max(0, S.invulnerable - dt);
  if (S.dialogue) S.dialogue.chars += dt * 72;

  updatePlayer(dt);
  updateAmbient(dt, false);
  updateWisps(dt);

  for (const node of S.nodes) {
    if (!node.ready && (node.regrow -= dt) <= 0) node.ready = true;
  }
  if (S.fishing > 0) {
    S.fishing -= dt;
    if (S.fishing <= 0) {
      if (Math.random() < 0.78) {
        addItem(S.inv, 'fish', 1);
        sfx.pickup();
        floater(S.x - 40, S.y - 30, '+1 Silver Dace', '#9fd8e8');
        burst(S.x - 40, S.y + 14, 'splash', 10);
      } else {
        toast('The dace slip away…', 'Cast again with E at the dock end.');
        burst(S.x - 40, S.y + 14, 'splash', 5);
      }
    }
  }
  const bench = landmarkById('workbench');
  S.nearBench = dist(S.x, S.y, bench.x, bench.y) < 130 || dist(S.x, S.y, SHRINE.x, SHRINE.y) < 140;
  const it = S.dialogue ? null : nearestInteractable();
  S.prompt = it ? it.label : null;
  markDiscovered();
  S.saveTimer += dt;
  if (S.saveTimer > 12) { S.saveTimer = 0; saveGame(); }
}

function updatePlayer(dt) {
  let mx = 0, my = 0;
  if (!S.dialogue) {
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('w') || keys.has('arrowup')) my -= 1;
    if (keys.has('s') || keys.has('arrowdown')) my += 1;
  }
  const len = Math.hypot(mx, my);
  S.moving = len > 0;
  S.sprinting = keys.has('shift') && S.moving;
  if (!S.moving) {
    staminaTick(S, dt, false, false);
    S.pony.moving = false; S.boat.rowing = false;
    return;
  }
  mx /= len; my /= len;
  const targetDir = Math.atan2(my, mx);
  // Turn smoothly toward travel.
  let diff = targetDir - S.dir;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  S.dir += diff * Math.min(1, dt * 14);

  const sprintMult = staminaTick(S, dt, S.sprinting, true);
  let speed;
  if (S.mounted) speed = 330 * (S.sprinting ? sprintMult : 1);
  else if (S.inBoat) speed = 215;
  else speed = S.runSpeed * 0.72 * (S.sprinting ? sprintMult : 1);
  if (S.weather === 'rain' && !S.inBoat) speed *= 0.94;

  const nx = S.x + mx * speed * dt;
  const ny = S.y + my * speed * dt;
  const placed = collide(S.props, nx, ny, S.mounted ? 20 : 13, S.inBoat);
  const travelled = dist(S.x, S.y, placed.x, placed.y);
  S.x = placed.x; S.y = placed.y;
  S.walk += dt * (S.mounted ? 11 : S.sprinting ? 13 : 9.5) * clamp(travelled / (speed * dt || 1), 0, 1);

  if (S.mounted) {
    S.pony.x = S.x; S.pony.y = S.y; S.pony.dir = S.dir;
    S.pony.walk = S.walk; S.pony.moving = travelled > 0.4;
    if (travelled > 0 && Math.random() < dt * 7) {
      burst(S.x - mx * 26, S.y + 4, 'leaf', 1, '190,170,130');
    }
  }
  if (S.inBoat) {
    S.boat.x = S.x; S.boat.y = S.y; S.boat.dir = S.dir;
    S.boat.rowing = travelled > 0.4;
    if (travelled > 0 && Math.random() < dt * 6) {
      burst(S.x - mx * 40, S.y - my * 40, 'splash', 1);
    }
  }
  if (!S.mounted && !S.inBoat && travelled > 0 && Math.random() < dt * 2.2) sfx.step();
}

function updateAmbient(dt, titleMode) {
  const t = S.elapsed;
  // Villagers stroll near home, pausing to chat with the air.
  for (const npc of S.npcs) {
    if (S.dialogue && S.dialogue.npc === npc) { npc.moving = false; continue; }
    npc.wanderT -= dt;
    if (npc.wanderT <= 0) {
      npc.wanderT = 3 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      const r = 30 + Math.random() * 95;
      npc.tx = npc.homeX + Math.cos(a) * r;
      npc.ty = npc.homeY + Math.sin(a) * r;
    }
    const d = dist(npc.x, npc.y, npc.tx, npc.ty);
    if (d > 8) {
      const speed = 52;
      const nx = npc.x + ((npc.tx - npc.x) / d) * speed * dt;
      const ny = npc.y + ((npc.ty - npc.y) / d) * speed * dt;
      const placed = collide(S.props, nx, ny, 12, false);
      npc.moving = dist(npc.x, npc.y, placed.x, placed.y) > 0.2;
      npc.x = placed.x; npc.y = placed.y;
      npc.dir = Math.atan2(npc.ty - npc.y, npc.tx - npc.x);
      npc.walk += dt * 8;
    } else {
      npc.moving = false;
      if (!titleMode && dist(S.x, S.y, npc.x, npc.y) < 130) {
        npc.dir = Math.atan2(S.y - npc.y, S.x - npc.x);
      }
    }
  }
  // Wildlife: graze, wander, and keep a polite distance from keepers.
  for (const a of S.wildlife) {
    a.t -= dt;
    if (a.kind === 'bird') {
      a.moving = true;
      a.x += Math.cos(a.dir) * 118 * dt;
      a.y += Math.sin(a.dir) * 118 * dt;
      if (a.t <= 0) {
        a.t = 2.5 + Math.random() * 4;
        a.dir += (Math.random() - 0.5) * 1.7;
      }
      if (a.x < 120 || a.x > WORLD.w - 120) a.dir = Math.PI - a.dir;
      if (a.y < 120 || a.y > WORLD.h - 120) a.dir = -a.dir;
      a.x = clamp(a.x, 80, WORLD.w - 80);
      a.y = clamp(a.y, 80, WORLD.h - 80);
      continue;
    }
    const fleeD = dist(S.x, S.y, a.x, a.y);
    if (!titleMode && fleeD < 105 && a.kind !== 'sheep') {
      a.dir = Math.atan2(a.y - S.y, a.x - S.x);
      a.moving = true;
      const speed = a.kind === 'deer' ? 235 : 205;
      a.x += Math.cos(a.dir) * speed * dt;
      a.y += Math.sin(a.dir) * speed * dt;
      a.walk += dt * 15;
    } else if (a.t <= 0) {
      a.t = 2 + Math.random() * 5;
      a.moving = Math.random() < 0.55;
      a.graze = !a.moving && Math.random() < 0.7;
      const homeAng = Math.atan2(a.homeY - a.y, a.homeX - a.x);
      const homeD = dist(a.x, a.y, a.homeX, a.homeY);
      a.dir = homeD > 260 ? homeAng : Math.random() * Math.PI * 2;
    } else if (a.moving) {
      const speed = a.kind === 'sheep' ? 34 : 58;
      const nx = a.x + Math.cos(a.dir) * speed * dt;
      const ny = a.y + Math.sin(a.dir) * speed * dt;
      if (!isWater(nx, ny)) { a.x = nx; a.y = ny; }
      else a.dir += Math.PI * 0.8;
      a.walk += dt * 9;
    }
    a.x = clamp(a.x, 70, WORLD.w - 70);
    a.y = clamp(a.y, 70, WORLD.h - 70);
  }
  // Fish cruise their water.
  for (const f of S.fish) {
    f.t -= dt;
    if (f.t <= 0) { f.t = 2 + Math.random() * 4; f.dir += (Math.random() - 0.5) * 1.9; }
    const nx = f.x + Math.cos(f.dir) * 42 * dt;
    const ny = f.y + Math.sin(f.dir) * 42 * dt;
    if (isWater(nx, ny)) { f.x = nx; f.y = ny; } else f.dir += Math.PI;
  }
  // Ambient particles: leaves in the wood, embers at lit lanterns,
  // fireflies over the marsh after dusk.
  S.particleTimer -= dt;
  if (S.particleTimer <= 0) {
    S.particleTimer = 0.16;
    const cam = camera();
    const px = cam.x + Math.random() * VIEW.w;
    const py = cam.y + Math.random() * VIEW.h;
    const biome = biomeAt(px, py);
    if (biome === 'forest' || biome === 'village') {
      S.particles.push({
        kind: 'leaf', x: px, y: py - 60, vx: 14 + Math.random() * 22, vy: 26 + Math.random() * 20,
        rot: Math.random() * 3, vr: (Math.random() - 0.5) * 4,
        life: 2.6, maxLife: 2.6, colour: Math.random() > 0.4 ? '110,165,85' : '220,180,90', seed: Math.random(),
      });
    }
    if (daylight(S.time) < 0.45 && (biome === 'marsh' || biome === 'forest' || biome === 'meadow')) {
      S.particles.push({
        kind: 'firefly', x: px, y: py, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 18,
        rot: 0, vr: 0, life: 3.4, maxLife: 3.4, colour: '', seed: Math.random(),
      });
    }
    for (const id of S.quest.lanternsLit) {
      const l = landmarkById(id);
      if (Math.abs(l.x - px) < VIEW.w / 2 && Math.abs(l.y - py) < VIEW.h / 2 && Math.random() < 0.5) {
        S.particles.push({
          kind: 'ember', x: l.x + (Math.random() - 0.5) * 16, y: l.y - 104,
          vx: (Math.random() - 0.5) * 14, vy: -30 - Math.random() * 26,
          rot: 0, vr: 0, life: 1.5, maxLife: 1.5, colour: '', seed: Math.random(),
        });
      }
    }
  }
  if (S.particles.length > 420) S.particles.splice(0, S.particles.length - 420);
}

function updateParticles(dt) {
  S.particles = S.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'leaf') {
      p.x += Math.sin(S.elapsed * 3 + p.seed * 9) * 26 * dt;
      p.rot += p.vr * dt;
    }
    if (p.kind === 'firefly') {
      p.x += Math.sin(S.elapsed * 1.7 + p.seed * 12) * 30 * dt;
      p.y += Math.cos(S.elapsed * 1.3 + p.seed * 8) * 22 * dt;
    }
    if (p.kind === 'ember') p.vy -= 12 * dt;
    return p.life > 0;
  });
}

function updateWisps(dt) {
  const night = daylight(S.time) < 0.42;
  S.wispTimer -= dt;
  if (night && S.wispTimer <= 0 && S.wisps.length < 6) {
    S.wispTimer = 5.5;
    const a = Math.random() * Math.PI * 2;
    const wx = clamp(S.x + Math.cos(a) * 520, 90, WORLD.w - 90);
    const wy = clamp(S.y + Math.sin(a) * 420, 90, WORLD.h - 90);
    S.wisps.push({ x: wx, y: wy, seed: Math.random(), stun: 0, bob: Math.random() * 6 });
  }
  if (!night && S.wisps.length) {
    // Dawn dissolves them.
    for (const w of S.wisps) burst(w.x, w.y, 'sparkle', 5);
    S.wisps = [];
    return;
  }
  for (const w of S.wisps) {
    w.bob += dt * 2.4;
    w.stun = Math.max(0, w.stun - dt);
    const d = dist(S.x, S.y, w.x, w.y);
    if (w.stun <= 0) {
      const speed = d > 340 ? 118 : 82;
      const ang = Math.atan2(S.y - 30 - w.y, S.x - w.x) + Math.sin(S.elapsed * 1.8 + w.seed * 9) * 0.35;
      // Wisps shy away from a bright lantern's heart.
      const shy = d < S.lanternRadius * 0.42 ? -0.55 : 1;
      w.x += Math.cos(ang) * speed * shy * dt;
      w.y += Math.sin(ang) * speed * shy * dt;
    }
    w.y += Math.sin(w.bob) * 14 * dt;
    if (d < 42 && w.stun <= 0) {
      const res = hurt(S, 1);
      if (res.hurt) {
        S.hurtFx = 1;
        sfx.hurt();
        burst(S.x, S.y - 36, 'ember', 12);
        w.stun = 2.6;
        w.x += (w.x - S.x) * 1.6;
        w.y += (w.y - S.y) * 1.6;
        if (res.dead) {
          toast('The wisps overwhelm you…', 'You wake at the Shrine of Tides, hearts mended.');
          S.x = SHRINE.x; S.y = SHRINE.y + 90;
          S.hearts = S.maxHearts;
          S.mounted = false; S.inBoat = false;
          S.wisps = [];
          sfx.bell();
        } else {
          toast('An ash-wisp singes you!', 'Space flares your lantern to repel them. Q eats an apple.');
        }
      }
    }
  }
  // Wisps far behind are left to haunt their own hedgerows.
  S.wisps = S.wisps.filter((w) => dist(S.x, S.y, w.x, w.y) < 1150);
}

// ---- camera & frame ----------------------------------------------------------

function camera() {
  if (S.shotCam) return S.shotCam;
  let cx, cy;
  if (S.mode === 'title') {
    // A slow pan across Brindleford green at dawn, village to the right
    // of the title text.
    cx = 1180 + Math.sin(S.titlePan * 0.07) * 130;
    cy = 1010 + Math.cos(S.titlePan * 0.05) * 60;
  } else {
    cx = S.x - VIEW.w / 2 + Math.cos(S.dir) * 46;
    cy = S.y - VIEW.h / 2 + Math.sin(S.dir) * 30;
  }
  cx = clamp(cx, 0, WORLD.w - VIEW.w);
  cy = clamp(cy, 0, WORLD.h - VIEW.h);
  // Ease the camera so riding and rowing feel smooth.
  if (S.camInit) {
    S.camX += (cx - S.camX) * 0.16;
    S.camY += (cy - S.camY) * 0.16;
  } else {
    S.camX = cx; S.camY = cy; S.camInit = true;
  }
  return { x: Math.round(S.camX), y: Math.round(S.camY) };
}

function frame() {
  const cam = camera();
  drawWorld(g, S, cam);
  drawAtmosphere(g, S, cam, createCanvas);
  if (S.mode === 'title') {
    drawTitle(g, S);
  } else {
    drawHUD(g, S);
    if (S.dialogue) drawDialogue(g, S);
    if (S.mode === 'map') drawFullMap(g, S);
    if (S.mode === 'satchel') drawSatchel(g, S);
    if (S.mode === 'help') drawHelp(g, S);
    if (S.mode === 'pause') drawPause(g, S);
    if (S.mode === 'victory') drawVictory(g, S);
  }
}

let last = performance.now();
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  frame();
  requestAnimationFrame(loop);
}

// ---- screenshot staging ------------------------------------------------------
// ?shot=title|vale|quest|night stages a deterministic, rich scene so the
// entry screenshots show real systems: title over the village, riding
// Biscuit by day, relighting a coast lantern at dusk in dialogue, and
// the full vale map at night. Normal play is untouched.

function stageShot(name) {
  S.elapsed = 14.25;
  S.toasts = [];
  if (name === 'title') {
    S.mode = 'title';
    S.hasSave = false;
    S.time = 7.3;
    S.x = 1560; S.y = 1330; S.dir = -0.5;
    S.shotCam = { x: 1010, y: 940 };
    S.pony.x = 1740; S.pony.y = 1470; S.pony.dir = -2.2;
    return;
  }
  S.mode = 'play';
  if (name === 'vale') {
    // Mid-morning, mounted, quest under way, village alive around.
    S.time = 10.15; S.weather = 'breeze'; S.playSeconds = 380;
    S.quest.stage = 1;
    S.inv = { shard: 4, herb: 3, wood: 5, stone: 2, apple: 3, fish: 1, coin: 34 };
    S.hearts = 5; S.stamina = 82;
    S.x = 1615; S.y = 1345; S.dir = -0.42;
    S.mounted = true;
    S.pony.x = S.x; S.pony.y = S.y; S.pony.dir = S.dir; S.pony.walk = 2.2; S.pony.moving = true;
    S.walk = 2.2; S.moving = true;
    S.shotCam = { x: 1020, y: 940 };
    toast('✦ Coals of the Old Light', 'Gather ember shards — 4 of 6 found.');
    // A few leaves on the breeze for life.
    for (let i = 0; i < 14; i++) {
      S.particles.push({
        kind: 'leaf', x: 1150 + Math.random() * 1000, y: 980 + Math.random() * 560,
        vx: 30, vy: 24, rot: Math.random() * 3, vr: 2, life: 3, maxLife: 3,
        colour: i % 3 ? '110,165,85' : '220,180,90', seed: Math.random(),
      });
    }
  } else if (name === 'quest') {
    // Dusk at the Middle Lantern: north already lit, dialogue with Old
    // Tam, wisps gathering off the water, boat at the dock.
    S.time = 19.55; S.weather = 'clear'; S.playSeconds = 225;
    S.quest.stage = 2;
    S.quest.lanternsLit = ['lantern-north', 'lantern-mid'];
    S.inv = { shard: 2, herb: 4, wood: 6, stone: 3, apple: 2, fish: 2, coin: 47 };
    S.hearts = 4; S.stamina = 64;
    S.upgrades = ['lantern2'];
    applyUpgradeEffects(S);
    S.x = 548; S.y = 1372; S.dir = -1.15;
    S.shotCam = { x: 60, y: 920 };
    const tam = S.npcs.find((n) => n.id === 'tam');
    tam.x = 652; tam.y = 1446; tam.dir = Math.atan2(S.y - tam.y, S.x - tam.x);
    S.dialogue = {
      npc: tam, lines: tam.lines, index: 2, chars: 999,
      line: 'There she goes — second lantern lit! One more, keeper, down the south road. Mind the wisps coming off the water.',
    };
    S.wisps = [
      { x: 470, y: 1180, seed: 0.3, stun: 0, bob: 1.2 },
      { x: 880, y: 1150, seed: 0.7, stun: 0, bob: 3.4 },
      { x: 980, y: 1420, seed: 0.5, stun: 2.2, bob: 2.1 },
    ];
    for (let i = 0; i < 20; i++) {
      S.particles.push({
        kind: 'ember', x: 600 + (Math.random() - 0.5) * 90, y: 1210 + Math.random() * 90,
        vx: (Math.random() - 0.5) * 16, vy: -26, rot: 0, vr: 0,
        life: 1.8, maxLife: 1.8, colour: '', seed: Math.random(),
      });
      S.particles.push({
        kind: 'firefly', x: 300 + Math.random() * 900, y: 1020 + Math.random() * 560,
        vx: 6, vy: -4, rot: 0, vr: 0, life: 4, maxLife: 4, colour: '', seed: Math.random(),
      });
    }
  } else if (name === 'night') {
    // Night, full vale map open: route dashed to the shrine, lanterns
    // lit along the coast, the whole world named and discovered.
    S.time = 21.6; S.weather = 'clear'; S.playSeconds = 225;
    S.quest.stage = 3;
    S.quest.lanternsLit = ['lantern-north', 'lantern-mid', 'lantern-south'];
    S.inv = { shard: 3, herb: 3, wood: 8, stone: 5, apple: 4, fish: 3, coin: 86 };
    S.hearts = 5; S.stamina = 100;
    S.upgrades = ['lantern2', 'boots'];
    applyUpgradeEffects(S);
    S.x = 1520; S.y = 1330; S.dir = Math.PI / 2;
    S.mode = 'map';
    for (let cy = 0; cy < 13; cy++) {
      for (let cx = 0; cx < 17; cx++) S.discovered.add(`${cx},${cy}`);
    }
    S.shotCam = { x: 900, y: 980 };
    for (let i = 0; i < 16; i++) {
      S.particles.push({
        kind: 'firefly', x: 980 + Math.random() * 1100, y: 1020 + Math.random() * 600,
        vx: 5, vy: -3, rot: 0, vr: 0, life: 4, maxLife: 4, colour: '', seed: Math.random(),
      });
    }
  }
  updateObjective();
  const it = nearestInteractable();
  S.prompt = S.dialogue ? null : (it ? it.label : null);
}

// ---- boot ----------------------------------------------------------------------

resetWorld();
updateObjective();
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(loop);

// A tiny handle for headless checks; harmless in normal play.
window.__embervale = { S, stageShot, interact, newJourney };
