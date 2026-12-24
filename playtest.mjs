// EMBERVALE headless playtest: exercises the pure game logic the browser
// game runs on — quest chain end to end, lanterns, shrine, side tasks,
// crafting, inventory, day cycle, weather, stamina, flare and hazards.
// Run: node playtest.mjs   (exits non-zero on any failure)

import {
  newInventory, newQuestState, currentStage, stageProgress, addItem,
  checkQuestAdvance, advanceQuest, relightLantern, shrineOffering,
  deliverSideTask, craftUpgrade, applyUpgradeEffects, advanceClock,
  daylight, phaseName, formatClock, weatherAt, staminaTick, flare,
  hurt, eatApple, bearingTo, compassWord, canAfford, payCost,
} from './game/src/logic.js';
import { biomeAt, isWater, shoreX, LANDMARKS, NPCS, NODES, ROADS } from './game/src/config.js';
import { generateProps, collide, roadDistance } from './game/src/world.js';

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed += 1; console.log(`  ok   ${name}`); }
  else { failed += 1; console.log(`  FAIL ${name} ${detail}`); }
}
function freshState() {
  const s = {
    x: 1520, y: 1360, hearts: 5, maxHearts: 5, stamina: 100, maxStamina: 100,
    invulnerable: 0, flareCooldown: 0, lanternRadius: 175, runSpeed: 248,
    inv: newInventory(), upgrades: [], quest: newQuestState(),
  };
  applyUpgradeEffects(s);
  return s;
}

console.log('EMBERVALE playtest\n\nQuest chain, start to beacon:');
const s = freshState();
check('starts at Elder Maren stage', currentStage(s.quest).id === 'meet-maren');
check('counted progress is null for talk stage', stageProgress(s) === null);
const adv1 = advanceQuest(s);
check('talking to Maren advances to gathering', adv1.to === 'gather-shards');
check('gather progress starts 0/6', stageProgress(s).have === 0);
for (let i = 0; i < 5; i++) { addItem(s.inv, 'shard'); checkQuestAdvance(s); }
check('five shards do not advance', currentStage(s.quest).id === 'gather-shards');
addItem(s.inv, 'shard');
const adv2 = checkQuestAdvance(s);
check('sixth shard advances to relighting', adv2 && adv2.to === 'relight-lanterns');
check('gather reward paid in coins', s.inv.coin === 22, `coin=${s.inv.coin}`);

const early = relightLantern(freshState(), 'lantern-north');
check('lantern refuses before its stage', !early.ok);
const lit1 = relightLantern(s, 'lantern-north');
check('north lantern lights, spends a shard', lit1.ok && s.inv.shard === 5);
check('re-lighting the same lantern is refused', !relightLantern(s, 'lantern-north').ok);
relightLantern(s, 'lantern-mid');
const lit3 = relightLantern(s, 'lantern-south');
check('third lantern advances to the shrine', lit3.advanced && lit3.advanced.to === 'shrine-offering');
check('relight reward paid', s.inv.coin === 52, `coin=${s.inv.coin}`);

addItem(s.inv, 'herb', 2);
check('shrine refuses a short offering', !shrineOffering(s).ok);
addItem(s.inv, 'herb', 1);
check('carrying herbs does not auto-advance', checkQuestAdvance(s) === null
  && currentStage(s.quest).id === 'shrine-offering');
const offering = shrineOffering(s);
check('offering advances to the beacon', offering.ok && offering.advanced.to === 'light-beacon');
check('herbs were handed over', s.inv.herb === 0);
const finale = advanceQuest(s);
check('beacon completes the chain', finale.to === 'complete');
check('chain cannot advance past the end', advanceQuest(s) === null);
check('final reward paid', s.inv.coin === 52 + 15 + 60, `coin=${s.inv.coin}`);

console.log('\nSide tasks & inventory:');
const s2 = freshState();
check('side task refuses short delivery', !deliverSideTask(s2, 'herbs-healer').ok);
addItem(s2.inv, 'herb', 7);
const delivered = deliverSideTask(s2, 'herbs-healer');
check('herbs delivered for 18 coins', delivered.ok && s2.inv.coin === 30 && s2.inv.herb === 2);
check('side task cannot be delivered twice', !deliverSideTask(s2, 'herbs-healer').ok);
check('canAfford / payCost agree', canAfford(s2.inv, { herb: 2 }) && payCost(s2.inv, { herb: 2 }) && s2.inv.herb === 0);
check('payCost refuses when short', !payCost(s2.inv, { shard: 1 }));
let threw = false;
try { addItem(s2.inv, 'dragon'); } catch { threw = true; }
check('unknown items are rejected', threw);

console.log('\nCrafting & upgrades:');
const s3 = freshState();
check('crafting refuses without materials', !craftUpgrade(s3, 'boots').ok);
check('tier-2 lantern needs tier-1 first', /Brighter/.test(craftUpgrade(s3, 'lantern3').reason));
addItem(s3.inv, 'shard', 9); addItem(s3.inv, 'stone', 6);
check('brighter lantern crafts', craftUpgrade(s3, 'lantern2').ok);
check('lantern radius grows', s3.lanternRadius === 250);
check('beacon lantern crafts after it', craftUpgrade(s3, 'lantern3').ok && s3.lanternRadius === 330);
check('double-crafting refused', !craftUpgrade(s3, 'lantern3').ok);
addItem(s3.inv, 'wood', 7); addItem(s3.inv, 'herb', 5);
check('swift boots craft and speed up', craftUpgrade(s3, 'boots').ok && s3.runSpeed === 292);
check('deep satchel raises stamina cap', craftUpgrade(s3, 'satchel').ok && s3.maxStamina === 160);
addItem(s3.inv, 'shard', 4); addItem(s3.inv, 'herb', 4);
check('heart charm adds a heart', craftUpgrade(s3, 'heart').ok && s3.maxHearts === 6);

console.log('\nDay cycle & weather:');
check('clock advances a full day in 480s', Math.abs(advanceClock(6, 480) - 6) < 0.001);
check('clock wraps past midnight', Math.abs(advanceClock(23, 40) - 1) < 0.001);
check('noon is full daylight', daylight(12) > 0.95);
check('midnight is dark', daylight(0) < 0.2);
check('dawn is between', daylight(6.5) > 0.35 && daylight(6.5) < 0.75);
check('phases read sensibly', phaseName(7) === 'Morning' && phaseName(18.5) === 'Dusk' && phaseName(23) === 'Night');
check('clock formats', formatClock(9.5) === '09:30' && formatClock(21.05) === '21:03');
const weathers = new Set(Array.from({ length: 40 }, (_, i) => weatherAt(i * 75, 3)));
check('weather rotates through kinds', weathers.size >= 3, [...weathers].join(','));
check('weather is deterministic', weatherAt(500, 3) === weatherAt(500, 3));

console.log('\nStamina, flare, hazards:');
const s4 = freshState();
check('sprinting is faster and drains', staminaTick(s4, 1, true, true) === 1.55 && s4.stamina === 74);
s4.stamina = 0;
check('empty stamina means no sprint', staminaTick(s4, 0.1, true, true) === 1);
staminaTick(s4, 1, false, false);
check('resting refills stamina', s4.stamina > 15);
const wisps = [{ x: s4.x + 60, y: s4.y, stun: 0 }, { x: s4.x + 600, y: s4.y, stun: 0 }];
const fl = flare(s4, wisps);
check('flare repels only nearby wisps', fl.ok && fl.repelled === 1 && wisps[0].stun > 0 && wisps[0].x > s4.x + 60);
check('flare has a cooldown', !flare(s4, wisps).ok);
check('wisp hit costs a heart', hurt(s4).hurt && s4.hearts === 4);
check('invulnerability blocks the next hit', !hurt(s4).hurt && s4.hearts === 4);
s4.invulnerable = 0; s4.hearts = 1;
check('last heart means the shrine', hurt(s4).dead === true);
s4.hearts = 3;
check('apple mends a heart', eatApple(s4).ok && s4.hearts === 4 && s4.inv.apple === 1);
s4.hearts = s4.maxHearts;
check('apple refused at full hearts', !eatApple(s4).ok);
check('compass words', compassWord(bearingTo(0, 0, 10, 0)) === 'east'
  && compassWord(bearingTo(0, 0, 0, -10)) === 'north'
  && compassWord(bearingTo(0, 0, -10, 10)) === 'south-west');

console.log('\nWorld data sanity:');
check('sea is west of the shore', isWater(120, 1300) && !isWater(shoreX(1300) + 160, 1300));
check('village biome at Brindleford', biomeAt(1520, 1300) === 'village');
check('forest in the north-east', biomeAt(2400, 500) === 'forest');
check('marsh in the south-east', biomeAt(2600, 2350) === 'marsh');
check('highlands on the east edge', biomeAt(3050, 900) === 'highland');
check('14 landmarks placed', LANDMARKS.length === 14);
check('8 named villagers', NPCS.length === 8 && NPCS.every((n) => n.lines.length >= 3));
check('enough shards exist for quest + crafting',
  NODES.filter((n) => n.item === 'shard').length >= 12);
check('every road has at least two points', ROADS.every((r) => r.length >= 2));
const props = generateProps();
check('vale is densely dressed', props.length > 1500, `props=${props.length}`);
check('props keep off the roads', props.filter((p) => p.kind === 'oak')
  .every((p) => roadDistance(p.x, p.y) > 40));
check('generation is deterministic', generateProps().length === props.length
  && generateProps()[10].x === props[10].x);
const blocked = collide(props, 120, 1300, 13, false);
check('keeper cannot walk into the sea', !isWater(blocked.x, blocked.y));
const inHouse = collide(props, 1380, 1160, 13, false);
check('keeper is pushed out of houses', Math.abs(inHouse.x - 1380) > 40 || Math.abs(inHouse.y - 1160) > 30);
const boatPos = collide(props, 300, 1500, 13, true);
check('boat floats on the sea', isWater(boatPos.x, boatPos.y));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
