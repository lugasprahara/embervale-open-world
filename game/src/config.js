// EMBERVALE — world data: places, people, roads and landmarks.
// Coordinates are world units in a 3400 x 2600 vale. The Hollow Coast
// (sea) lies west, Brindleford village sits centre, the Emberwood fills
// the north-east, the Ashfen marsh the south-east, and the Stonefall
// highlands rise along the eastern edge.

export const VIEW = { w: 1280, h: 720 };

// The shoreline: sea is everything west of this wavy line. shoreX(y)
// gives the water's edge at a given latitude.
export function shoreX(y) {
  return 430 + Math.sin(y * 0.0016) * 90 + Math.sin(y * 0.0042 + 1.7) * 38;
}

export function isWater(x, y) {
  if (x < shoreX(y)) return true;
  // The Ashfen mere, a still black pond in the marsh.
  const dx = (x - 2520) / 238, dy = (y - 2140) / 148;
  if (dx * dx + dy * dy < 1) return true;
  // The millpond north of the village.
  const mx = (x - 1330) / 152, my = (y - 760) / 92;
  if (mx * mx + my * my < 1) return true;
  return false;
}

export function isSand(x, y) {
  return x >= shoreX(y) && x < shoreX(y) + 95;
}

// Which biome paints the ground under a point; drives colour, props
// and wildlife. Order matters: water and sand first, then the rest.
export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (isSand(x, y)) return 'sand';
  if (x > 2620) return 'highland';
  if (y > 1820 && x > 1980) return 'marsh';
  if (y < 1080 && x > 1780) return 'forest';
  if (x > 2050 && y < 1500) return 'forest';
  if (Math.hypot(x - 1520, y - 1300) < 430) return 'village';
  return 'meadow';
}

export const LANDMARKS = [
  { id: 'lighthouse', name: 'Hollow Coast Lighthouse', x: 560, y: 430, kind: 'lighthouse', blurb: 'Its great lamp sweeps the shipping lane. Keeperless these ten years, yet it never quite goes dark.' },
  { id: 'lantern-north', name: 'North Lantern', x: 560, y: 620, kind: 'coastlantern', blurb: 'One of three stone lanterns that guard the lane.' },
  { id: 'lantern-mid', name: 'Middle Lantern', x: 600, y: 1300, kind: 'coastlantern', blurb: 'The middle lantern, closest to the dock road.' },
  { id: 'lantern-south', name: 'South Lantern', x: 570, y: 1980, kind: 'coastlantern', blurb: 'The southernmost lantern, where the coast bends away.' },
  { id: 'dock', name: 'Ferryman\u2019s Dock', x: 640, y: 1520, kind: 'dock', blurb: 'Old Tam\u2019s jetty. A rowboat bobs here, free for any keeper with business on the water.' },
  { id: 'village', name: 'Brindleford', x: 1520, y: 1300, kind: 'village', blurb: 'Eight roofs, one well, and every road in the vale.' },
  { id: 'windmill', name: 'Brindleford Windmill', x: 1420, y: 620, kind: 'windmill', blurb: 'Miller Cobb grinds oats and gossip in equal measure.' },
  { id: 'stones', name: 'The Standing Stones', x: 2380, y: 560, kind: 'stones', blurb: 'Seven grey teeth in the Emberwood clearing. Older than the village, older than the road.' },
  { id: 'shrine', name: 'Shrine of Tides', x: 1560, y: 2050, kind: 'shrine', blurb: 'Leave an offering, mend your hearts, wake here when the wisps win.' },
  { id: 'watchtower', name: 'Ruined Watchtower', x: 2920, y: 1780, kind: 'watchtower', blurb: 'A broken tooth of the old border watch. Its beacon has not burned in a generation.' },
  { id: 'bridge', name: 'Fenbridge', x: 2160, y: 1900, kind: 'bridge', blurb: 'A plank bridge over the mere\u2019s outflow, on the marsh road.' },
  { id: 'stable', name: 'Brindleford Stable', x: 1760, y: 1420, kind: 'stable', blurb: 'Home of Biscuit, the moor-pony. She will carry any keeper who asks politely (E).' },
  { id: 'workbench', name: 'Smith\u2019s Workbench', x: 1660, y: 1180, kind: 'workbench', blurb: 'Craft lanterns, boots and charms here (Tab, then 1\u20135).' },
  { id: 'orchard', name: 'Miller\u2019s Orchard', x: 1180, y: 560, kind: 'orchard', blurb: 'Apple trees in crooked rows. Help yourself; Cobb insists.' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Roads: polylines of waypoints. Drawn as worn sandy tracks and used
// for the map route, lamp placement and NPC strolls.
export const ROADS = [
  // Coast road, north lantern to south lantern along the shore.
  [[560, 620], [590, 900], [600, 1300], [620, 1520], [590, 1750], [570, 1980]],
  // Dock road into the village.
  [[640, 1520], [900, 1460], [1180, 1380], [1520, 1300]],
  // Village to windmill and orchard.
  [[1520, 1300], [1480, 1000], [1420, 620], [1280, 580], [1180, 560]],
  // Village to standing stones through the Emberwood.
  [[1520, 1300], [1780, 1120], [2050, 860], [2380, 560]],
  // Village south to the shrine.
  [[1520, 1300], [1540, 1660], [1560, 2050], [1580, 2320]],
  // Marsh road: village, fenbridge, mere, up to the watchtower.
  [[1520, 1300], [1860, 1560], [2160, 1900], [2520, 1980], [2780, 1900], [2920, 1780]],
  // Highland track: stones down to the watchtower.
  [[2380, 560], [2720, 820], [2920, 1200], [2920, 1780]],
  // Lighthouse spur.
  [[560, 620], [560, 430]],
  // Stable lane.
  [[1520, 1300], [1660, 1360], [1760, 1420]],
];

export const HOUSES = [
  { x: 1380, y: 1160, w: 118, h: 92, roof: '#a8523c', wall: '#e8dcc4', name: 'Maren\u2019s Cottage' },
  { x: 1640, y: 1100, w: 132, h: 100, roof: '#7a4a63', wall: '#efe3cb', name: 'The Smithy' },
  { x: 1330, y: 1400, w: 110, h: 88, roof: '#5d7a52', wall: '#e3d5b8', name: 'Wren\u2019s Herb House' },
  { x: 1620, y: 1460, w: 124, h: 96, roof: '#b06a35', wall: '#f0e6d0', name: 'The Lantern Inn' },
  { x: 1460, y: 1020, w: 104, h: 84, roof: '#8a5a44', wall: '#e9dcbf', name: 'Petra\u2019s Masonry' },
  { x: 1240, y: 1240, w: 108, h: 86, roof: '#6b7f8e', wall: '#e6dbc2', name: 'Old Tam\u2019s Town House' },
  { x: 1800, y: 1240, w: 116, h: 90, roof: '#9c4f4f', wall: '#eee1c8', name: 'Cobb\u2019s Town House' },
  { x: 1480, y: 1560, w: 112, h: 88, roof: '#77683f', wall: '#e8dcc0', name: 'The Schoolhouse' },
];

export const NPCS = [
  {
    id: 'maren', name: 'Elder Maren', role: 'Village Elder', x: 1520, y: 1240,
    cloak: '#6d4a7a', skin: '#e8b98d', hat: 'bun',
    lines: [
      'Keeper. You came. The coast lanterns have gone out, one by one, and the ships are feeling their way in the dark.',
      'Ember shards still glow where the old lighthouse glass fell — along the shore, in the Emberwood, on the Stonefall scree. Gather six.',
      'Then feed one to each coast lantern: north, middle and south. Press E beside a lantern to light it.',
      'After that, the Shrine of Tides will want its toll of herbs, and the old beacon its fire. One thing at a time, keeper.',
    ],
    later: ['The lanterns remember you, keeper. So will the ships.', 'Biscuit the pony is at the stable, if your legs tire. She likes apples and short journeys.'],
  },
  {
    id: 'wren', name: 'Sister Wren', role: 'Healer', x: 1400, y: 1470, task: 'herbs-healer',
    cloak: '#4a7a5c', skin: '#d99e73', hat: 'hood',
    lines: [
      'Mind the marsh water, love — it bites worse than the wisps.',
      'Fen herbs, five of them, and I can brew tonic for the whole village. They grow thick in the Ashfen, south-east.',
      'Eat an apple (Q) when a wisp singes you. Simple medicine, honestly come by.',
    ],
    later: ['Tonic\u2019s brewing. The village thanks you, keeper.'],
  },
  {
    id: 'bram', name: 'Bram the Smith', role: 'Smith', x: 1680, y: 1220, task: 'wood-smith',
    cloak: '#7a4632', skin: '#c98a5e', hat: 'cap',
    lines: [
      'Workbench is yours whenever, keeper. Tab shows what you can craft — lanterns, boots, a satchel, a heart charm.',
      'I\u2019m short of driftwood for the forge. Eight pieces from the shore and I\u2019ll pay fair coin.',
      'A brighter lantern is worth more than a sword out here. The wisps know it too.',
    ],
    later: ['Forge is roaring again. Fine timber, that.'],
  },
  {
    id: 'tam', name: 'Old Tam', role: 'Ferryman', x: 700, y: 1480, task: 'fish-ferryman',
    cloak: '#3f5a6e', skin: '#e0aa7e', hat: 'wide',
    lines: [
      'Boat\u2019s yours, keeper. Row with WASD once you\u2019re aboard; E to step ashore. Mind she only floats on water, mind.',
      'Fish off the dock end with E while you stand there — silver dace, three for my supper, and coin for you.',
      'Saw the middle lantern die myself. Just… sighed out, like a tired man.',
    ],
    later: ['Best dace in years. You\u2019ve a ferryman\u2019s luck.'],
  },
  {
    id: 'cobb', name: 'Miller Cobb', role: 'Miller', x: 1460, y: 700,
    cloak: '#8a6d3b', skin: '#eec39a', hat: 'cap',
    lines: [
      'Windmill\u2019s turning, orchard\u2019s heavy, and not a ship lost this week. Could be worse.',
      'Take apples from my trees, keeper — E under a tree. An apple a day keeps the wisps away. Well. Mends you after.',
      'Standing stones are north-east through the Emberwood. Deer graze there at dawn. Quiet place. Old place.',
    ],
    later: ['Flour\u2019s ground, gossip\u2019s fresh. Come by anytime.'],
  },
  {
    id: 'petra', name: 'Petra Mason', role: 'Mason', x: 1520, y: 1080, task: 'stones-mason',
    cloak: '#5c5c6e', skin: '#b97f56', hat: 'bun',
    lines: [
      'Every lantern in the vale, my grandmother dressed the stone. I keep them standing.',
      'Flint from the Stonefall scree — six good pieces and I\u2019ll pay. The highlands are east, past the Emberwood.',
      'The watchtower beacon? Stone\u2019s sound. It only wants a keeper stubborn enough to light it.',
    ],
    later: ['Good flint. The lanterns will outlive us both now.'],
  },
  {
    id: 'pip', name: 'Pip', role: 'Stablehand', x: 1740, y: 1480,
    cloak: '#a85d3c', skin: '#f0c8a0', hat: 'cap',
    lines: [
      'That\u2019s Biscuit! She\u2019s a moor-pony, fastest legs in the vale. Press E beside her to ride, E again to hop off.',
      'Shift makes her gallop, but she tires — watch the green bar. Same as you, really.',
      'I counted the fireflies last night. Got to ninety before the fog came. The Ashfen glows with them.',
    ],
    later: ['Biscuit says hi. In pony. Probably.'],
  },
  {
    id: 'sella', name: 'Sella', role: 'Lighthouse Keeper\u2019s Daughter', x: 620, y: 520,
    cloak: '#44607a', skin: '#e8b98d', hat: 'hood',
    lines: [
      'Father kept the great lamp forty years. It still turns, even now. Some lights don\u2019t ask permission.',
      'The north lantern is just south of here, keeper. Shard in, flame up — E does it, if you\u2019re carrying ember glass.',
      'At night the wisps come off the water. Space flares your lantern and sends them spinning.',
    ],
    later: ['The lane is lit again. Father would have rung the bell for that.'],
  },
];

// Gatherable nodes, placed by hand so every biome pays its way: shards
// on shore/forest/scree, herbs in the marsh, driftwood on the sand,
// flint in the highlands, apples in the orchard. They regrow over time.
export const NODES = [
  // Ember shards — the quest resource (14 in the world, 6 needed first).
  ...[[700, 900], [660, 1150], [720, 1700], [680, 2150], [760, 760],
    [2050, 700], [2250, 950], [1950, 1150], [2450, 800],
    [2750, 600], [2880, 1050], [2700, 1450], [3000, 1500], [1080, 1900]]
    .map(([x, y], i) => ({ id: `shard${i}`, item: 'shard', x, y })),
  // Fen herbs — marsh and mere edges.
  ...[[2280, 2050], [2400, 2280], [2680, 2050], [2850, 2280], [2200, 2320],
    [2980, 2050], [1560, 1950], [1460, 2180], [1660, 2220], [2350, 1900]]
    .map(([x, y], i) => ({ id: `herb${i}`, item: 'herb', x, y })),
  // Driftwood — along the sand.
  ...[[640, 820], [620, 1080], [660, 1380], [640, 1820], [700, 2050],
    [620, 2320], [760, 560], [900, 1560]]
    .map(([x, y], i) => ({ id: `wood${i}`, item: 'wood', x, y })),
  // Flint — Stonefall scree.
  ...[[2760, 480], [2950, 760], [2820, 1250], [3050, 1150], [2780, 1620],
    [3080, 1980], [2900, 2250], [2680, 950]]
    .map(([x, y], i) => ({ id: `stone${i}`, item: 'stone', x, y })),
  // Apples — the orchard.
  ...[[1120, 520], [1180, 600], [1240, 530], [1150, 660], [1220, 640]]
    .map(([x, y], i) => ({ id: `apple${i}`, item: 'apple', x, y })),
];

export const PONY_HOME = { x: 1760, y: 1500 };
export const BOAT_HOME = { x: 560, y: 1540 };
export const PLAYER_START = { x: 1520, y: 1360 };
export const SHRINE = { x: 1560, y: 2050 };

export const CONTROLS = [
  ['W A S D / Arrows', 'Walk (and row, and ride)'],
  ['Shift', 'Sprint / gallop (drains stamina)'],
  ['E', 'Talk, gather, light, mount, board, fish'],
  ['Space', 'Lantern flare — repels ash-wisps'],
  ['Q', 'Eat an apple (+1 heart)'],
  ['Tab / I', 'Satchel, quests & crafting'],
  ['M', 'Vale map'],
  ['H', 'Help'],
  ['P / Esc', 'Pause'],
  ['N', 'Sound on/off'],
  ['Mouse', 'Click buttons; aim your lantern glow'],
];

export const TITLE_LINES = [
  'The coast lanterns have gone out, one by one.',
  'Ships feel their way through the Hollow Coast in the dark,',
  'and the ash-wisps are gathering where the light used to be.',
  'You are the new keeper. Relight the vale.',
];
