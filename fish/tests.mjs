// Boat and ocean tests (no DOM): upgrades, weather, waves, boat physics.
import { SLOTS, SLOT_KEYS, newBoat, boatStats, upgradeCost } from './boatdata.js';
import { Ocean, Boat, SEA, seabed, regionAt, WORLD_END } from './ocean.js';
import { FISH, CRITTERS } from './species.js';
import { newPlayer, stepPlayer, nearLadder, JUMP } from './player.js';
import { DOCK, STATIONS, dockCol, stationNear, atMoor } from './dockdata.js';
import { Fishing, Life, appeal, BAITS, rankOf, itemValue } from './fishing.js';
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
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

/* ---------- the person on the boat (a layout shaped like info.col: deck, a crate stack, a cabin with a ladder and a roof) ---------- */
{ const col = { halfLen: 7, solids: [{ z0: -5.6, z1: -4.4, y1: 1 }, { z0: -7.4, z1: -7, y1: 1 }], plats: [{ z0: -7.4, z1: 7.4, y: 0 }, { z0: -5.6, z1: -4.4, y: 1 }, { z0: 1, z1: 3, y: 2.3 }], ladders: [{ z: 3.2, y0: 0, y1: 2.3, out: -1 }], board: { z: -7 } };
  const run = (P, inp, secs, env) => { for (let i = 0; i < secs * 60; i++) { stepPlayer(P, typeof inp === 'function' ? inp(i) : inp, 1 / 60, col, env || { boatX: 100 }); } return P; };
  let P = newPlayer(0); run(P, { dir: 1 }, 1); assert(P.z > 1.5 && P.ground && P.y === 0, 'walks along the deck');
  P = newPlayer(0); run(P, i => ({ jump: i === 0 }), .25); assert(P.y > .5 && !P.ground, 'jump leaves the deck'); run(P, {}, 1); assert(P.ground && P.y === 0, 'and lands again');
  P = newPlayer(-3.5); run(P, { dir: -1 }, 1); assert(P.z > -4.4 + .2 || P.y >= 1, 'a crate stack blocks the way unless you climb it');
  P = newPlayer(-3.5); run(P, i => ({ dir: -1, jump: i === 12 }), .9); assert(P.y >= 1 - 1e-6 && P.ground && P.z < -4.4, 'jump onto the crates: standing on top (y ' + P.y.toFixed(2) + ', z ' + P.z.toFixed(2) + ')');
  P = newPlayer(3.2); assert(nearLadder(col, P), 'ladder is found'); run(P, { up: true }, 2); assert(P.mode === 'walk' && Math.abs(P.y - 2.3) < .01 && P.ground, 'climbs the ladder and steps onto the roof');
  P = newPlayer(2); P.y = 2.3; P.ground = true; run(P, { dir: 1 }, 1.5); assert(P.y === 0 || P.mode === 'swim' || P.y < 2.3, 'walking off the roof drops you');
  P = newPlayer(-6); run(P, i => ({ dir: -1, jump: i === 0 }), 2.2); assert(P.mode === 'swim', 'going over the stern puts you in the water (mode ' + P.mode + ')');
  run(P, { up: true, dir: 0 }, 3); assert(P.mode === 'walk', 'W at the stern gets you back aboard (mode ' + P.mode + ')');
  console.log('PASS player: walk, jump, crates, ladder, roof, overboard, board'); }

/* ---------- fishing: the sea's life, pots, the rod, the monster ---------- */
{ const O = new Ocean(7), ba = newBoat(); ba.harpoon = 2; const B = new Boat(ba); B.place(100); const F = new Fishing(O, B, 5); F.equip(); const ctx = { tip: { x: 100, h: 2.5 }, face: 1 };
  assert(F.gold === 600 && F.rod.st === 'ready', 'start gold, rod ready after equip');
  const wc = Object.keys(BAITS).length; assert(wc >= 6 && BAITS.worm && BAITS.chum && BAITS.live, 'baits table');
  assert(appeal(BAITS.worm, FISH.mullet || Object.values(FISH)[0]) >= 0, 'appeal is a number');
  const L = new Life(mulberry(3)); for (let i = 0; i < 600; i++) L.step(1 / 10, [700], []); assert(L.fish.length >= 10 && L.crawl.length >= 5, 'the sea fills up around the boat: ' + L.fish.length + ' fish, ' + L.crawl.length + ' crawlers');
  /* rod: a bot casts, hooks and fights; something is caught or the line parts, and the state returns to ready */
  const bot = (R, inp) => { const low = R.mode === 'jump' || R.mode === 'erratic'; inp.down = low; inp.up = !low; inp.reel = R.mode !== 'run'; };   // lower the rod when it leaps or thrashes, lift it otherwise, never reel while it runs
  let fought = false, outcomes = 0, arcMax = 0, xs = [], prevX = null;
  for (let i = 0; i < 60 * 900 && outcomes < 2; i++) { const R = F.rod, inp = {}; if (R.st === 'ready') inp.charge = true; if (R.st === 'charging') inp.charge = R.chargeT < .7; if (R.st === 'bite') inp.hook = true; if (R.st === 'fight') { fought = true; bot(R, inp); } if (R.st === 'casting') { arcMax = Math.max(arcMax, -R.lure.d); xs.push(prevX == null || R.lure.x >= prevX - 1e-9 ? 1 : 0); prevX = R.lure.x; } else prevX = null; const was = R.st; F.step(1 / 60, ctx, inp); if (was === 'fight' && F.rod.st !== 'fight') outcomes++; }
  assert(arcMax > 1.2 && xs.length > 10 && xs.every(v => v === 1), 'a cast flies in an arc above the sea and moves outward (peak ' + arcMax.toFixed(1) + ' m)'); assert(fought, 'a bite turned into a fight'); assert(F.stats.caught >= 1 || F.msgs.some(m => /SNAPS/.test(m.text)), 'the fight ends in a catch or a lost fish');
    for (let i = 0; i < 60 * 900 && F.rod.st !== 'fight'; i++) { const R = F.rod, inp = {}; if (R.st === 'ready') inp.charge = true; if (R.st === 'charging') inp.charge = R.chargeT < .7; if (R.st === 'bite') inp.hook = true; F.step(1 / 60, ctx, inp); }
  if (F.rod.st === 'fight') {
    const R = F.rod, side0 = Math.sign(R.fish.x - R.from.x); let flips = 0, tMax = 0, rise = true;
    R.T = 0; R.mode = 'pull'; R.mt = 99; R.fish.stam = 1; const T0 = R.T; for (let i = 0; i < 60; i++) F.step(1 / 60, ctx, { down: true }); assert(R.T > T0 + .05, 'holding the rod down in a pull raises the line tension (' + R.T.toFixed(2) + ')');
    R.T = 0; R.mode = 'run'; R.mt = 99; for (let i = 0; i < 40; i++) F.step(1 / 60, ctx, { up: true, reel: true }); const Tr = R.T; R.T = 0; R.mode = 'run'; R.mt = 99; for (let i = 0; i < 40; i++) F.step(1 / 60, ctx, { up: true }); assert(Tr > R.T + .1, 'reeling while it runs raises tension more than not reeling (' + Tr.toFixed(2) + ' vs ' + R.T.toFixed(2) + ')');
    R.T = .6; R.mode = 'pull'; R.mt = 99; const Ts = R.T; for (let i = 0; i < 90; i++) { R.mt = 99; F.step(1 / 60, ctx, { up: true, reel: true }); } assert(R.T < Ts, 'reeling with the rod up in a pull lets the tension fall (' + R.T.toFixed(2) + ')');
    for (let i = 0; i < 60 * 40 && F.rod.st === 'fight'; i++) { const inp = {}; bot(F.rod, inp); F.step(1 / 60, ctx, inp); if (F.rod.fish) { const sd = Math.sign(F.rod.fish.x - F.rod.from.x); if (sd && sd !== side0) flips++; } }
    assert(flips === 0, 'the fish never swaps sides of the boat during a fight');
  }
/* the docks: no boat means no mounts and no monsters; at the market you are always at the quay */
  {
    const mk = (len) => ({ sp: Object.assign({}, Object.values(FISH)[0], { len }), rank: rankOf('normal'), biome: 'open', x: 100, d: 3, ph: 0, dir: 1, crit: false, len });
    F.mounts = []; F.hasBoat = false; F.landFish(mk(2.2)); assert(F.mounts.length === 0 && F.rod.landKind === 'arms', 'without a boat a big fish is carried, not mounted'); F.rod.landT = 0; F.step(1 / 60, ctx, {}); F.hasBoat = true;
    F.monster = null; F.carcass = null; F.noMonsters = true; F.rollMonster(1e6, mk(2)); assert(!F.monster, 'no monsters take a fish while you are on the docks'); F.noMonsters = false;
    B.place(900); B.vx = 0; F.atDock = false; assert(!F.atQuay(), 'far out at sea you are not at the quay'); F.atDock = true; assert(F.atQuay(), 'on the docks you are always at the market'); F.atDock = false; B.place(100);
  }
  assert(new Set(STATIONS.map(s => s.id)).size === STATIONS.length && STATIONS.every(s => s.x > DOCK.left + 2 && s.x < DOCK.end), 'dock stations are unique and stand on the dock');
  assert(['book', 'stats', 'shop', 'style', 'hire', 'cart'].every(id => STATIONS.find(s => s.id === id && s.kind === 'camp')) && STATIONS.some(s => s.kind === 'market') && STATIONS.some(s => s.kind === 'yard') && STATIONS.some(s => s.kind === 'board' && s.x === DOCK.moor), 'the camp stations, the market, the boatyard and the gangway are all on the dock');
  assert(stationNear(-24).id === 'cart' && stationNear(-4).id === 'market' && stationNear(0.5) === null && stationNear(20) === null, 'the nearest station is found, open dock gives none');
  assert(atMoor(DOCK.moor + 1, 0.2) && !atMoor(DOCK.moor + 6, 0) && !atMoor(DOCK.moor, 3), 'a boat is moored when beside the pier and slow');
  {
    const P2 = newPlayer(DOCK.startX), col = dockCol(); for (let i = 0; i < 60 * 12; i++) stepPlayer(P2, { dir: 1, run: true }, 1 / 60, col, { boatX: 0 });
    assert(P2.mode === 'walk' || P2.z > DOCK.end, 'running right along the pier ends on the deck or in the sea past the end'); const P3 = newPlayer(DOCK.left + 3); for (let i = 0; i < 60 * 8; i++) stepPlayer(P3, { dir: -1, run: true }, 1 / 60, col, { boatX: 0 });
    assert(P3.z >= DOCK.left - .3 && P3.mode === 'walk' && P3.y === 0, 'the land ends at a wall at the left edge of the quay');
  }
  const g0 = F.gold; if (F.hold.length) { B.place(10); B.vx = 0; assert(F.sell() >= 0 && F.gold >= g0, 'selling at the quay pays'); B.place(100); }
  /* monster: force one on a hooked fish, harpoon and reel it dead, tow the carcass to the quay */
  for (let i = 0; i < 60 * 900 && F.rod.st !== 'fight'; i++) { const R = F.rod, inp = {}; if (R.st === 'ready') inp.charge = true; if (R.st === 'charging') inp.charge = R.chargeT < .7; if (R.st === 'bite') inp.hook = true; F.step(1 / 60, ctx, inp); }
  assert(F.rod.st === 'fight' && F.forceMonster('ironmaw') && F.monster && F.monster.hp > 400, 'a monster takes the hooked fish');
  let n = 0, thrown = 0; for (let i = 0; i < 60 * 300 && F.monster; i++) { const R = F.rod, inp = {}; if (R.st === 'fight') { bot(R, inp); if (i % 90 === 0 && F.throwHarpoon('player', ctx)) thrown++; } F.step(1 / 60, ctx, inp); B.vx = 0; n++; }
  assert(F.stats && (F.carcass || !F.monster), 'the monster fight resolves (' + (n / 60).toFixed(0) + ' s, ' + thrown + ' harpoons)');
  assert(F.harpStuck <= F.harpCap(), 'never more harpoons stuck than the cap');
  if (F.carcass) { assert(B.carry > 0, 'a towed carcass slows the boat'); B.place(10); B.vx = 0; const g1 = F.gold; F.sell(); assert(F.gold > g1 && !F.carcass, 'the trophy sells at the quay'); }
  assert(rankOf('normal').size === 1 && itemValue({ value: 100, rarity: 'common', t0: 0 }, 0, { fresh: 1 }) === 100 && itemValue({ value: 100, rarity: 'common', t0: 0 }, 1e6, { fresh: 1 }) === 30, 'a catch is worth full price fresh and loses value as it spoils, down to 30%');
  console.log('PASS fishing: life, rod fight, monster, harpoons, carcass, sell'); }
if (fails) { console.log(fails + ' FAILED'); process.exit(1); } else console.log('ALL FISH TESTS PASSED');
