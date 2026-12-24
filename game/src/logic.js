// EMBERVALE — Lanterns of the Hollow Coast
// Pure game logic: quest chain, inventory, crafting, day cycle, weather.
// No DOM, no canvas: this module is exercised headlessly by playtest.mjs
// and imported by the browser game, so the rules the player sees are the
// exact rules the tests verify.

export const WORLD = { w: 3400, h: 2600 };

export const ITEMS = {
  shard: { name: 'Ember Shard', icon: '◆', colour: '#ffb347', blurb: 'A warm coal of old lighthouse glass. Lanterns drink its light.' },
  herb: { name: 'Fen Herb', icon: '❧', colour: '#7fd67f', blurb: 'Bitter leaves the healer brews into heart-tonic.' },
  wood: { name: 'Driftwood', icon: '▬', colour: '#c98d54', blurb: 'Salt-cured timber, good for repairs and benches.' },
  stone: { name: 'Flint Stone', icon: '●', colour: '#aab4c0', blurb: 'Knapped flint from the Stonefall scree.' },
  apple: { name: 'Orchard Apple', icon: '●', colour: '#e5534b', blurb: 'Eat with Q to mend a heart.' },
  fish: { name: 'Silver Dace', icon: '><>', colour: '#9fd8e8', blurb: 'Caught from the dock. The ferryman pays well.' },
  coin: { name: 'Vale Coin', icon: '◎', colour: '#ffd94d', blurb: 'Stamped with a lantern. Accepted everywhere in the vale.' },
};

export const UPGRADES = [
  {
    id: 'lantern2', name: 'Brighter Lantern', tier: 1,
    cost: { shard: 3, stone: 2 },
    blurb: 'Your lantern throws light half again as far. Wisps hate it.',
  },
  {
    id: 'lantern3', name: 'Beacon Lantern', tier: 2, requires: 'lantern2',
    cost: { shard: 6, stone: 4 },
    blurb: 'A small sun on a stick. Night roads feel like dusk.',
  },
  {
    id: 'boots', name: 'Swift Boots', tier: 1,
    cost: { wood: 4, herb: 2 },
    blurb: 'Hare-hide soles. You run noticeably faster.',
  },
  {
    id: 'satchel', name: 'Deep Satchel', tier: 1,
    cost: { wood: 3, herb: 3 },
    blurb: 'Carry your breath further: +60% sprint stamina.',
  },
  {
    id: 'heart', name: 'Heart Charm', tier: 1,
    cost: { shard: 4, herb: 4 },
    blurb: 'A carved rowan heart. +1 maximum heart, mended at once.',
  },
];

// The main quest chain. Each stage names its objective, where it happens,
// and what the tracker should say while it is active.
export const QUEST_STAGES = [
  {
    id: 'meet-maren', title: 'The Darkening Coast',
    objective: 'Speak with Elder Maren in Brindleford',
    detail: 'The coast lanterns have gone out one by one. Elder Maren keeps the village green — find her by the well.',
    target: { x: 1520, y: 1240, label: 'Elder Maren' },
  },
  {
    id: 'gather-shards', title: 'Coals of the Old Light',
    objective: 'Gather ember shards',
    detail: 'Ember shards glow where the old lighthouse glass fell: along the shore, in the Emberwood, and on the Stonefall scree.',
    goal: 6, counter: 'shard',
    target: { x: 700, y: 980, label: 'Ember shore' },
  },
  {
    id: 'relight-lanterns', title: 'Three Lanterns for the Hollow Coast',
    objective: 'Relight the three coast lanterns',
    detail: 'North, middle and south, the stone lanterns guard the shipping lane. Stand close and press E to feed each one a shard.',
    goal: 3, counter: 'lanterns',
    target: { x: 560, y: 620, label: 'North Lantern' },
  },
  {
    id: 'shrine-offering', title: 'An Offering at the Shrine',
    objective: 'Bring 3 fen herbs to the Shrine of Tides',
    detail: 'The shrine south of the village asks a small green toll before the beacon road opens. Herbs grow thick in the Ashfen.',
    goal: 3, counter: 'herb',
    target: { x: 1560, y: 2050, label: 'Shrine of Tides' },
  },
  {
    id: 'light-beacon', title: 'The Beacon of Stonefall',
    objective: 'Climb the ruined watchtower and light the beacon',
    detail: 'With the coast lit and the shrine appeased, one fire remains: the beacon atop the ruined watchtower in the highlands.',
    target: { x: 2920, y: 1780, label: 'Ruined Watchtower' },
  },
  {
    id: 'complete', title: 'Lanterns of the Hollow Coast',
    objective: 'The vale is lit — roam free, keeper',
    detail: 'Every lantern burns, the beacon answers the lighthouse, and ships pass the Hollow Coast safely again.',
    target: { x: 1520, y: 1240, label: 'Brindleford' },
  },
];

export const SIDE_TASKS = [
  { id: 'herbs-healer', title: 'Tonic for the Healer', item: 'herb', goal: 5, reward: 18, giver: 'Sister Wren', blurb: 'Bring 5 fen herbs to Sister Wren.' },
  { id: 'wood-smith', title: 'Timber for the Smith', item: 'wood', goal: 8, reward: 22, giver: 'Bram the Smith', blurb: 'Bring 8 driftwood to Bram the Smith.' },
  { id: 'fish-ferryman', title: 'Supper for the Ferryman', item: 'fish', goal: 3, reward: 20, giver: 'Old Tam', blurb: 'Catch 3 silver dace for Old Tam at the dock.' },
  { id: 'stones-mason', title: 'Flint for the Mason', item: 'stone', goal: 6, reward: 16, giver: 'Petra Mason', blurb: 'Bring 6 flint stones to Petra Mason.' },
];

export function newInventory() {
  return { shard: 0, herb: 0, wood: 0, stone: 0, apple: 2, fish: 0, coin: 12 };
}

export function addItem(inv, item, n = 1) {
  if (!(item in ITEMS)) throw new Error(`unknown item ${item}`);
  inv[item] = Math.max(0, (inv[item] || 0) + n);
  return inv[item];
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] || 0) >= n);
}

export function payCost(inv, cost) {
  if (!canAfford(inv, cost)) return false;
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
  return true;
}

// Craft an upgrade if the player can pay and prerequisites are met.
// Returns {ok, reason} so the UI can explain a refusal.
export function craftUpgrade(state, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up) return { ok: false, reason: 'No such upgrade.' };
  if (state.upgrades.includes(upgradeId)) return { ok: false, reason: 'Already crafted.' };
  if (up.requires && !state.upgrades.includes(up.requires)) {
    const need = UPGRADES.find((u) => u.id === up.requires);
    return { ok: false, reason: `Craft ${need.name} first.` };
  }
  if (!canAfford(state.inv, up.cost)) {
    const missing = Object.entries(up.cost)
      .filter(([item, n]) => (state.inv[item] || 0) < n)
      .map(([item, n]) => `${n - (state.inv[item] || 0)} more ${ITEMS[item].name}`)
      .join(', ');
    return { ok: false, reason: `Need ${missing}.` };
  }
  payCost(state.inv, up.cost);
  state.upgrades.push(upgradeId);
  applyUpgradeEffects(state);
  return { ok: true, reason: `${up.name} crafted!` };
}

export function applyUpgradeEffects(state) {
  state.lanternRadius = state.upgrades.includes('lantern3') ? 330
    : state.upgrades.includes('lantern2') ? 250 : 175;
  state.runSpeed = state.upgrades.includes('boots') ? 292 : 248;
  state.maxStamina = state.upgrades.includes('satchel') ? 160 : 100;
  state.maxHearts = state.upgrades.includes('heart') ? 6 : 5;
  if (state.hearts > state.maxHearts) state.hearts = state.maxHearts;
}

// ---- quest state machine -------------------------------------------------

export function newQuestState() {
  return { stage: 0, lanternsLit: [], sideDone: [], sideProgress: {} };
}

export function currentStage(quest) {
  return QUEST_STAGES[Math.min(quest.stage, QUEST_STAGES.length - 1)];
}

// How far along the current stage the player is, for the tracker "2 / 6".
export function stageProgress(state) {
  const stage = currentStage(state.quest);
  if (!stage.goal) return null;
  let have = 0;
  if (stage.counter === 'lanterns') have = state.quest.lanternsLit.length;
  else have = Math.min(state.inv[stage.counter] || 0, stage.goal);
  return { have, goal: stage.goal, done: have >= stage.goal };
}

// Advance the chain when a stage's condition is met. Event-driven stages
// (talk, beacon) advance through advanceQuest(); counted stages are
// checked here after any inventory change. Returns a message or null.
export function checkQuestAdvance(state) {
  const stage = currentStage(state.quest);
  const prog = stageProgress(state);
  if (!prog || !prog.done) return null;
  // The shrine stage completes by handing herbs over at the shrine, not
  // merely by carrying them, so it never auto-advances.
  if (stage.id === 'shrine-offering') return null;
  return advanceQuest(state);
}

export function advanceQuest(state) {
  const from = currentStage(state.quest);
  if (state.quest.stage >= QUEST_STAGES.length - 1) return null;
  state.quest.stage += 1;
  const to = currentStage(state.quest);
  const rewards = {
    'meet-maren': 0, 'gather-shards': 10, 'relight-lanterns': 30,
    'shrine-offering': 15, 'light-beacon': 60,
  };
  const reward = rewards[from.id] || 0;
  if (reward) addItem(state.inv, 'coin', reward);
  return { from: from.id, to: to.id, title: to.title, objective: to.objective, reward };
}

// Relight one coast lantern. Needs the relight stage (or later, for
// free-roam tidiness) and one ember shard to feed it.
export function relightLantern(state, lanternId) {
  if (state.quest.lanternsLit.includes(lanternId)) {
    return { ok: false, reason: 'This lantern already burns bright.' };
  }
  if (state.quest.stage < 2) {
    return { ok: false, reason: 'The lantern is cold. Elder Maren would know what it needs.' };
  }
  if ((state.inv.shard || 0) < 1) {
    return { ok: false, reason: 'It needs an ember shard to catch. Gather more along the shore.' };
  }
  state.inv.shard -= 1;
  state.quest.lanternsLit.push(lanternId);
  const advanced = checkQuestAdvance(state);
  return { ok: true, lit: state.quest.lanternsLit.length, advanced };
}

// Hand herbs over at the shrine; completes the offering stage.
export function shrineOffering(state) {
  const stage = currentStage(state.quest);
  if (stage.id !== 'shrine-offering') {
    return { ok: false, reason: 'The Shrine of Tides. Gulls nest in the offering bowl.' };
  }
  if ((state.inv.herb || 0) < 3) {
    return { ok: false, reason: `The bowl wants 3 fen herbs. You carry ${state.inv.herb || 0}.` };
  }
  state.inv.herb -= 3;
  const advanced = advanceQuest(state);
  return { ok: true, advanced };
}

// Side tasks complete by delivering the goods to their giver.
export function deliverSideTask(state, taskId) {
  const task = SIDE_TASKS.find((t) => t.id === taskId);
  if (!task) return { ok: false, reason: 'No such task.' };
  if (state.quest.sideDone.includes(taskId)) return { ok: false, reason: 'Already done — thank you again.' };
  if ((state.inv[task.item] || 0) < task.goal) {
    return { ok: false, reason: `Still need ${task.goal - (state.inv[task.item] || 0)} more ${ITEMS[task.item].name}.` };
  }
  state.inv[task.item] -= task.goal;
  addItem(state.inv, 'coin', task.reward);
  state.quest.sideDone.push(taskId);
  return { ok: true, reward: task.reward, title: task.title };
}

// ---- day cycle & weather -------------------------------------------------

// One full day lasts eight real minutes: slow enough to plan a journey,
// fast enough that a single sitting sees dawn, noon, dusk and night.
export const DAY_SECONDS = 480;

export function advanceClock(hours, dtSeconds) {
  const next = hours + (dtSeconds / DAY_SECONDS) * 24;
  return ((next % 24) + 24) % 24;
}

// 0 at deep night, 1 at full day. Smooth dawn/dusk ramps so the sky
// tint, lamp glow and wisp spawns all read from one number.
export function daylight(hours) {
  const sun = Math.sin(((hours - 6) / 12) * Math.PI); // peak at noon
  return clamp01(0.5 + sun * 0.85);
}

export function phaseName(hours) {
  if (hours < 4.5) return 'Deep Night';
  if (hours < 6.5) return 'Dawn';
  if (hours < 11) return 'Morning';
  if (hours < 14) return 'Midday';
  if (hours < 17.5) return 'Afternoon';
  if (hours < 19.5) return 'Dusk';
  if (hours < 22) return 'Nightfall';
  return 'Night';
}

export function formatClock(hours) {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const WEATHERS = ['clear', 'clear', 'breeze', 'rain', 'fog', 'clear'];

// Deterministic weather rotation: the vale's sky turns every ~75 seconds
// of play, seeded so a saved game resumes under the same sky.
export function weatherAt(elapsedSeconds, seed = 7) {
  const slot = Math.floor(elapsedSeconds / 75) + seed;
  return WEATHERS[((slot % WEATHERS.length) + WEATHERS.length) % WEATHERS.length];
}

// ---- movement & hazards --------------------------------------------------

export function clamp01(v) { return Math.max(0, Math.min(1, v)); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

// Sprinting drains stamina, walking and resting refill it. Returns the
// speed multiplier the player actually gets this tick.
export function staminaTick(state, dt, sprinting, moving) {
  if (sprinting && moving && state.stamina > 0) {
    state.stamina = Math.max(0, state.stamina - 26 * dt);
    return 1.55;
  }
  const refill = moving ? 9 : 20;
  state.stamina = Math.min(state.maxStamina, state.stamina + refill * dt);
  return 1;
}

// A lantern flare shoves wisps back and briefly stuns them; it costs a
// slice of stamina so it cannot be spammed forever.
export function flare(state, wisps, radius = 190) {
  if (state.flareCooldown > 0) return { ok: false, repelled: 0 };
  state.flareCooldown = 2.2;
  state.stamina = Math.max(0, state.stamina - 12);
  let repelled = 0;
  for (const w of wisps) {
    const d = dist(state.x, state.y, w.x, w.y);
    if (d < radius) {
      const push = 240 * (1 - d / radius) + 60;
      const ang = Math.atan2(w.y - state.y, w.x - state.x);
      w.x += Math.cos(ang) * push;
      w.y += Math.sin(ang) * push;
      w.stun = 3.5;
      repelled += 1;
    }
  }
  return { ok: true, repelled };
}

// Wisp contact costs a heart with brief invulnerability; at zero hearts
// the keeper wakes at the shrine (handled by the caller).
export function hurt(state, amount = 1) {
  if (state.invulnerable > 0) return { hurt: false, dead: false };
  state.hearts -= amount;
  state.invulnerable = 1.6;
  return { hurt: true, dead: state.hearts <= 0 };
}

export function eatApple(state) {
  if ((state.inv.apple || 0) < 1) return { ok: false, reason: 'No apples left. The orchard by the windmill is generous.' };
  if (state.hearts >= state.maxHearts) return { ok: false, reason: 'Already hale and hearty.' };
  state.inv.apple -= 1;
  state.hearts = Math.min(state.maxHearts, state.hearts + 1);
  return { ok: true, hearts: state.hearts };
}

// Compass bearing for the objective arrow, in radians (0 = east).
export function bearingTo(fromX, fromY, toX, toY) {
  return Math.atan2(toY - fromY, toX - fromX);
}

export function compassWord(radians) {
  const dirs = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const idx = ((Math.round(radians / (Math.PI / 4)) % 8) + 8) % 8;
  return dirs[idx];
}
