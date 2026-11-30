// Boat and ocean tests (no DOM): upgrades, weather, waves, boat physics.
import { SLOTS, SLOT_KEYS, newBoat, boatStats, upgradeCost } from './boatdata.js';
import { Ocean, Boat, SEA, seabed, regionAt, WORLD_END } from './ocean.js';
import { FISH, CRITTERS } from './species.js';
let fails = 0; const assert = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
{ const b = newBoat(), s0 = boatStats(b); assert(s0.len === 14 && s0.pots === 2 && !s0.radio, 'starts as the old crabber');
  for (const k of SLOT_KEYS) assert(SLOTS[k].tiers.length === 3 && SLOTS[k].tiers[0].cost === 0, k + ': three tiers, first is free');
  const top = Object.fromEntries(SLOT_KEYS.map(k => [k, 2])), s2 = boatStats(top);
  assert(s2.hp > s0.hp * 3 && s2.speed > s0.speed && s2.stability > s0.stability && s2.cargo > s0.cargo && s2.pots === 6 && s2.sonar && s2.gun, 'upgrades add up');
  assert(upgradeCost(b, 'hull') === 900 && upgradeCost(top, 'hull') === null, 'upgrade costs'); console.log('PASS boat upgrades'); }
{ const O = new Ocean(3); let seen = new Set(); for (let i = 0; i < 60 * 60 * 40; i++) { O.step(1 / 6, 0); seen.add(O.sea); }
  assert(seen.size >= 4, 'weather moves through several sea states: ' + [...seen]); assert(O.tod >= 0 && O.tod < 1, 'time of day wraps');
  const a = new Ocean(9), b = new Ocean(9); for (let i = 0; i < 500; i++) { a.step(.1, 0); b.step(.1, 0); } assert(a.height(123) === b.height(123) && a.sea === b.sea, 'same seed, same sea');
  O.setSea('calm'); O.amp = SEA.calm.amp; let mx = 0; for (let x = 0; x < 300; x++) mx = Math.max(mx, Math.abs(O.height(x))); assert(mx < .6, 'calm sea stays low');
  O.amp = SEA.tempest.amp; mx = 0; for (let x = 0; x < 300; x++) mx = Math.max(mx, Math.abs(O.height(x))); assert(mx > 4, 'a tempest throws big seas');
  assert(regionAt(100).biome === 'shallows' && regionAt(2000).biome === 'abyss' && seabed(2000) > seabed(300) && seabed(400) > 70, 'regions and depth out from port'); console.log('PASS ocean'); }
{ const O = new Ocean(5), B = new Boat(newBoat()); B.throttle = 1; for (let i = 0; i < 60 * 30; i++) { O.step(1 / 60, B.x); B.step(1 / 60, O); }
  assert(B.x > 60 && Math.abs(B.vx - B.stats.speed) < .8 && B.fuel < B.stats.fuel, 'full throttle: moves, reaches about top speed, burns fuel');
  B.fuel = 0; const v0 = B.vx; for (let i = 0; i < 60 * 20; i++) { O.step(1 / 60, B.x); B.step(1 / 60, O); } assert(B.vx < v0 * .5, 'out of fuel: drifts to a stop');
  const run = build => { const O2 = new Ocean(11), b2 = new Boat(build); O2.setSea('tempest'); O2.amp = SEA.tempest.amp; b2.place(700); for (let i = 0; i < 60 * 60; i++) { O2.step(1 / 60, b2.x); b2.step(1 / 60, O2); } return b2; };
  const old = run(newBoat()), steel = run(Object.fromEntries(SLOT_KEYS.map(k => [k, 2])));
  assert(old.bilge > steel.bilge && old.hp / old.stats.hp <= steel.hp / steel.stats.hp + 1e-9, 'a tempest is worse for the old crabber than the steel trawler');
  console.log('PASS boat physics (tempest: crabber bilge ' + old.bilge.toFixed(2) + ', trawler ' + steel.bilge.toFixed(2) + ')'); }
{ const ids = Object.keys(FISH); assert(ids.length >= 50 && Object.keys(CRITTERS).length >= 10, 'species counts');
  for (const s of [...Object.values(FISH), ...Object.values(CRITTERS)]) assert(s.len > 0 && s.value > 0 && s.biomes.length && s.pal.length >= 4, 'species data ' + s.id);
  console.log('PASS species data'); }
if (fails) { console.log(fails + ' FAILED'); process.exit(1); } else console.log('ALL FISH TESTS PASSED');
