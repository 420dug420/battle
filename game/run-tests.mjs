// Run layer tests: profile, attributes, leveling, shop, hire board, waves, the run loop, multi-clash.
import assert from 'node:assert';
import { CFG, Sim, applyCmd } from './sim.js';
import * as R from './run.js';
const run = (s, secs) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) s.step(1 / 60); };
const mkRun = (seed = 4) => { const sim = new Sim(CFG, seed), p = R.newProfile('Test'), r = new R.Run(sim, p, seed); return { sim, p, r }; };
const tick = (r, dt = 1 / 60) => { r.sim.step(dt); r.update(dt); };
const go = (r, map) => { r.sim.players[0].x = R.RUNCFG.cart.x; return r.depart(map); };
const killAll = r => { for (const e of r.sim.enemies) if (e.state === 'alive') r.sim.applyHit(e, 999, { kind: 'light', mult: 1, pierce: 0 }); };

// 1. leveling
{
  const p = R.newProfile(); assert.strictEqual(p.level, 1);
  const up = R.addXp(p, R.xpNeed(1) + 1); assert.strictEqual(up, 1); assert.strictEqual(p.level, 2); assert.strictEqual(p.points, R.RUNCFG.pointsPerLevel, 'a level gives attribute points');
  assert(R.xpNeed(5) > R.xpNeed(2), 'later levels cost more');
  assert(R.spendPoint(p, 'str') && p.attrs.str === 6 && p.points === R.RUNCFG.pointsPerLevel - 1); p.points = 0; assert(!R.spendPoint(p, 'str'), 'no points, no spend');
  console.log('PASS leveling: xp, points, spend');
}
// 2. attributes change what the fighter can do
{
  const p = R.newProfile(), base = R.derive(p); assert.strictEqual(base.maxHp, CFG.player.hp); assert.strictEqual(base.dmgMult, 1); assert.strictEqual(base.hireCap, 1);
  for (const a of ['str', 'agi', 'con', 'ldr', 'chr']) p.attrs[a] = 11;
  const d = R.derive(p); assert(d.dmgMult > 1.3 && d.spdMult > 1.1 && d.regenMult > 1.2, 'STR and AGI raise damage, speed and regen'); assert(d.maxHp > base.maxHp && d.staminaMax > base.staminaMax, 'CON raises HP and stamina');
  assert.strictEqual(d.hireCap, 3, 'LDR 11 opens three hireling slots'); assert(d.hireStrength > 1 && d.hireDiscount > 0.1, 'LDR strengthens, CHR discounts');
  p.attrs.dex = 15; assert.strictEqual(R.derive(p).dex, 15);
  // it reaches the sim: a STR build hits harder, a DEX build swings faster, a CON build has more HP
  const { sim, p: q, r } = mkRun(); const w0 = sim.weaponInfo(); q.attrs.str = 15; q.attrs.dex = 12; q.attrs.con = 10; r.enterCamp(); const w1 = sim.weaponInfo();
  assert(w1.dmg > w0.dmg, 'STR shows in weapon damage'); assert(w1.interval < w0.interval, 'DEX shows in swing time'); assert.strictEqual(sim.player.maxHp, 30 + 4 * 5, 'CON shows in max HP');
  // use-growth
  const g = R.newProfile(); let grew = false; for (let i = 0; i < 60; i++) grew = R.trainFromUse(g, 'heavy') || grew; assert(grew && g.grown.str === 1, 'sixty heavy hits grow STR by one'); assert.strictEqual(R.attr(g, 'str'), 6);
  for (let i = 0; i < 1000; i++) R.trainFromUse(g, 'heavy'); assert.strictEqual(g.grown.str, R.RUNCFG.use.cap, 'use-growth is capped');
  console.log('PASS attributes: derived stats, reach the sim, use-growth');
}
// 3. shop, skills, hire board
{
  const p = R.newProfile(); p.gold = 100;
  assert(!R.buy(p, 'weapon', 'greatsword').ok && p.gold === 100, 'cannot afford'); p.gold = 500;
  assert(R.buy(p, 'weapon', 'greatsword').ok && p.gold === 380 && R.equipWeapon(p, 'greatsword') && p.weapon === 'greatsword'); assert(!R.buy(p, 'weapon', 'greatsword').ok, 'no double buys');
  assert(!R.equipWeapon(p, 'spear'), 'cannot equip what you do not own');
  assert(R.buy(p, 'skill', 'riposte').ok && R.buy(p, 'skill', 'shove').ok);
  assert(R.toggleSkill(p, 'riposte').ok && !R.toggleSkill(p, 'shove').ok, 'one skill slot to start');
  p.gold = 999; assert(R.buy(p, 'upgrade', 'slots').ok && R.toggleSkill(p, 'shove').ok && p.skills.length === 2, 'a slot upgrade opens another');
  const p0 = p.gold; R.buy(p, 'upgrade', 'hp'); const c1 = p0 - p.gold; const p1 = p.gold; R.buy(p, 'upgrade', 'hp'); assert(p1 - p.gold > c1, 'upgrades cost more each rank');
  // hire board
  const h = R.newProfile(); h.gold = 1000; const rec = R.recruits(h, 9); assert.strictEqual(rec.length, 4); assert.deepStrictEqual(rec, R.recruits(h, 9), 'the board is stable'); 
  assert(R.hire(h, rec[0]).ok && h.hirelings.length === 1); assert(!R.hire(h, rec[1]).ok, 'LDR 5 allows one hireling'); h.attrs.ldr = 11; assert(R.hire(h, rec[1]).ok && R.hire(h, rec[2]).ok && !R.hire(h, rec[3]).ok, 'cap is three');
  h.attrs.chr = 15; assert(R.recruits(h, 9)[0].fee < rec[0].fee, 'CHR makes hirelings cheaper'); R.dismiss(h, 1); assert.strictEqual(h.hirelings.length, 2);
  assert(R.fromJSON(R.toJSON(h)).hirelings.length === 2, 'the profile saves and loads');
  console.log('PASS shop, skills, hire board');
}
// 4. waves
{
  const a = R.wavePlan(1), b = R.wavePlan(6); assert(b.length > a.length, 'bigger waves'); assert(a.every(k => k === 'fodder'), 'wave 1 is fodder');
  for (let n = 1; n <= 5; n++) assert.strictEqual(R.wavePlan(n).length, n, 'waves 1 to 5 are 1 to 5 fighters');
  assert(!R.wavePlan(5).includes('tank') && !R.wavePlan(5).includes('elite'), 'no tanks or elites in the tutorial'); assert(R.wavePlan(6).includes('tank'), 'tanks from wave 6'); assert(!R.wavePlan(9).includes('elite') && R.wavePlan(10).includes('elite'), 'elites from wave 10');
  assert.strictEqual(R.wavePlan(10).filter(k => k === 'elite').length, 1); assert.strictEqual(R.wavePlan(10)[R.wavePlan(10).length - 1], 'elite', 'elites arrive last');
  console.log('PASS waves: growth and mix');
}
// 5. a run: waves, rewards, the exit vote, camp again
{
  const { sim, p, r } = mkRun(); p.hirelings.push({ hid: 1, name: 'Bram', tier: 'leather', weapon: 'longsword', hp: 18, level: 1, xp: 0 }); p.nextHid = 2;
  assert.strictEqual(r.phase, 'camp'); assert(sim.enemies.some(e => e.dummy), 'a practice dummy stands in camp');
  assert(go(r), 'depart'); assert.strictEqual(r.phase, 'wave'); assert.strictEqual(sim.allies.length, 1, 'the hireling comes along'); assert.strictEqual(p.runs, 1);
  applyCmd(sim, { t: 'set', inv: true });
  let guard = 0; while (r.phase !== 'vote' && guard++ < 60 * 400) { killAll(r); tick(r); }
  assert.strictEqual(r.phase, 'vote', 'a vote opens after wave 5'); assert.strictEqual(r.wave, 5);
  assert(r.gold > 0 && p.xp + (p.level - 1) > 0 && p.level > 1, 'kills paid gold and xp, and the character levelled'); assert(p.hirelings[0].xp > 0 || p.hirelings[0].level > 1, 'the hireling earned xp');
  const g0 = p.gold, pay = r.leavePay(); assert(pay >= r.gold); assert(r.vote(true)); assert.strictEqual(p.gold, g0 + pay, 'leaving banks the gold'); assert.strictEqual(r.phase, 'left'); assert.strictEqual(p.best, 5);
  r.returnToCamp(); assert.strictEqual(r.phase, 'camp'); assert.strictEqual(sim.allies.length, 0);
  // the second trip: press on past the vote
  go(r); applyCmd(sim, { t: 'set', inv: true }); guard = 0; while (r.phase !== 'vote' && guard++ < 60 * 400) { killAll(r); tick(r); } assert(r.vote(false)); assert.strictEqual(r.phase, 'between'); guard = 0; while (r.wave < 6 && guard++ < 600) tick(r); assert.strictEqual(r.wave, 6, 'wave 6 follows');
  console.log('PASS run: waves, gold, xp, hirelings, exit vote, back to camp');
}
// 6. dying loses the run's gold and nothing else
{
  const { sim, p, r } = mkRun(); p.gold = 77; p.owned.weapons.push('axe'); go(r); r.gold = 50; const lvl = p.level;
  applyCmd(sim, { t: 'set', hp: 0 }); tick(r); assert.strictEqual(r.phase, 'dead'); assert.strictEqual(r.result.lost, 50, 'the run gold is reported lost'); assert.strictEqual(r.gold, 0);
  assert.strictEqual(p.gold, 77, 'banked gold is safe'); assert(p.owned.weapons.includes('axe'), 'gear is safe'); assert(p.level >= lvl);
  r.returnToCamp(); assert.strictEqual(r.phase, 'camp'); assert.strictEqual(sim.player.hp, sim.player.maxHp, 'back in camp, healed');
  // a real death: an enemy swing finishes you and the player stays down
  const m = mkRun(); go(m.r); applyCmd(m.sim, { t: 'set', hp: 1, inv: false }); const e = m.sim.spawn({ kind: 'soldier', ai: 'advance' }); e.x = m.sim.player.x + 20; e.y = m.sim.player.y; m.sim.enemyHitsPlayer(e);
  assert(m.sim.player.hp <= 0, 'the player is down and not restored in a run'); tick(m.r); assert.strictEqual(m.r.phase, 'dead');
  console.log('PASS death: run gold lost, the rest kept');
}
// 7. style rank rewards variety and breaks on a hit
{
  const { sim, p, r } = mkRun(); go(r); applyCmd(sim, { t: 'set', inv: true });
  const feed = f => { sim.feed.push(f); r.update(0.001); };
  for (const m of ['light', 'heavy', 'dash', 'jump', 'light', 'heavy', 'dash', 'jump', 'counter', 'light']) feed({ t: 'hit', move: m }); const t1 = r.tier; assert(t1 >= 2, 'varied moves raise the rank (' + r.rankName + ')');
  const before = r.rank.score; for (let i = 0; i < 4; i++) feed({ t: 'hit', move: 'light' }); assert(r.rank.score < before, 'repeating one move lowers it');
  feed({ t: 'hurt', dmg: 1 }); assert.strictEqual(r.tier, 0, 'a hit on you breaks it'); 
  const g0 = r.gold; for (const m of ['light', 'heavy', 'dash', 'jump', 'light', 'heavy', 'dash', 'jump']) feed({ t: 'hit', move: m }); feed({ t: 'kill', kind: 'fodder' }); assert(r.gold - g0 >= 1);
  assert(sim.player.dmgMult > R.derive(p).dmgMult, 'a high rank gives the small damage bonus');
  console.log('PASS style rank');
}
// 8. multi-clash
{
  const setup = multi => {
    const s = new Sim(CFG, 6); applyCmd(s, { t: 'manual', on: true }); applyCmd(s, { t: 'set', inv: true, skills: { multi } }); const w = s.weaponInfo(); const sw = s.startSwing('light', w);
    sw.t = sw.hitAt * 0.8; const es = [];
    for (let i = 0; i < 3; i++) { const e = s.spawn({ kind: 'soldier', ai: 'advance' }); e.x = s.player.x + 20 + i * 6; e.y = s.player.y; e.atk = { t: 0.4, hit: false }; es.push(e); }
    s.checkClash(); return { s, es };
  };
  let { es } = setup(false); assert.strictEqual(es.filter(e => e.clashT > 0).length, 1, 'by default one swing clashes with one');
  ({ es } = setup(true)); assert.strictEqual(es.filter(e => e.clashT > 0).length, 3, 'multi-clash takes all three'); assert(es.every(e => e.freeze > 0 && e.kvx > 0), 'each bounces and freezes');
  console.log('PASS multi-clash');
}
// 8b. styles and the combo chain
{
  const p = R.newProfile(); const all = [{ id: 'cut', hands: 0 }, { id: 'chop', hands: 0 }, { id: 'attack2', hands: 0 }, { id: 'lunge', hands: 2 }, { id: 'c_a', hands: 1 }, { id: 'c_b', hands: 2 }];
  assert.deepStrictEqual(R.chainFor(p, all, 1), ['cut', 'chop'], 'a new profile has a two-hit chain');
  assert(!R.setChain(p, 2, 'cut').ok, 'a third slot is locked'); p.gold = 5000; assert(!R.buy(p, 'chainslot', 'x').ok, 'slot 4 needs level 12'); assert(!R.buy(p, 'upgrade', 'chain').ok, 'not sold at the Smith'); p.level = 3; assert.strictEqual(R.derive(p).chainSlots, 3, 'slot 3 is free at level 3'); p.gold = 4400;
  { const t = R.newProfile(); t.gold = 1e6; t.level = 99; for (let i = 0; i < 6; i++) R.buy(t, 'chainslot', 'x'); assert.strictEqual(R.derive(t).chainSlots, 5, 'five slots at most'); }
  assert(!R.setChain(p, 2, 'attack2').ok, 'cannot slot an unlearned style'); assert(R.learnStyle(p, 'attack2', all).ok && p.gold === 4360, 'learning costs gold'); assert(R.setChain(p, 2, 'attack2').ok);
  assert.deepStrictEqual(R.chainFor(p, all, 1), ['cut', 'chop', 'attack2']); assert(R.learnStyle(p, 'c_b', all).ok); R.setChain(p, 0, 'c_b');
  assert.deepStrictEqual(R.chainFor(p, all, 1), ['chop', 'attack2'], 'a two-handed style is skipped with a one-handed weapon'); assert.deepStrictEqual(R.chainFor(p, all, 2), ['c_b', 'chop', 'attack2']);
  assert(R.setRole(p, 'heavy', 'attack2').ok && p.styles.roles.heavy === 'attack2' && !R.setRole(p, 'jump', 'lunge').ok, 'role attacks need a learned style');
  const q = R.fromJSON(R.toJSON(p)); assert.deepStrictEqual(q.styles, p.styles, 'styles survive a save'); const old = JSON.parse(R.toJSON(R.newProfile())); delete old.styles; old.upgrades = { hp: 1 }; assert(R.fromJSON(JSON.stringify(old)).styles.chain.length === 2 && R.fromJSON(JSON.stringify(old)).upgrades.chain === 0, 'old saves load');
  // the chain plays in the sim
  const s = new Sim(CFG, 6); applyCmd(s, { t: 'manual', on: true }); applyCmd(s, { t: 'set', chainStyles: [{ style: 'cut', move: null }, { style: 'chop', move: null }] });
  const a = s.startSwing('light', s.weaponInfo()); const b0 = a.style; s.player.chain = 1; const b = s.startSwing('light', s.weaponInfo()); assert(b0 === 'cut' && b.style === 'chop', 'light swings follow the chain order');
  console.log('PASS styles and chain');
}
// 10. a party: everyone at the cart, join in progress, shared vote, downed fighters
{
  const { sim, p, r } = mkRun(5); const bob = R.newProfile('Bob'); const mb = r.addMember('bob', R.buildOf(bob), null);
  assert.strictEqual(r.members.length, 2); assert.strictEqual(sim.players.length, 2);
  const cart = R.RUNCFG.cart.x;
  sim.players[0].x = cart; r.readyUp(r.me.pid); assert.strictEqual(r.phase, 'camp', 'one at the cart is not enough');
  assert(!r.readyUp('bob'), 'a player away from the cart cannot ready up'); sim.players[1].x = cart + 10; assert(r.readyUp('bob') && r.phase === 'wave', 'both ready at the cart: the run starts');
  assert(sim.players.every(q => !q.inv), 'both can be hurt in a run');
  // walking away takes the ready back
  const t = mkRun(6); t.r.addMember('bob', R.buildOf(R.newProfile('Bob'))); t.sim.players[0].x = cart; t.sim.players[1].x = cart; t.r.readyUp(t.r.me.pid); t.sim.players[0].x = 100; tick(t.r); assert(!t.r.me.ready, 'walking away unreadies');
  // kills are paid to the one who made them
  const g0 = r.me.gold, b0 = mb.gold; sim.feed.push({ t: 'kill', kind: 'soldier', pid: 'bob' }); tick(r); assert(mb.gold > b0 && r.me.gold === g0 && mb.kills === 1, 'the kill pays the striker only');
  // join in progress
  const cara = r.addMember('cara', R.buildOf(R.newProfile('Cara'))); assert(cara && sim.players.length === 3 && !sim.players[2].inv && sim.players[2].hp > 0, 'a late joiner enters the fight'); assert.strictEqual(r.phase, 'wave');
  // one downed does not end the run; all downed does
  sim.players[1].hp = 0; tick(r); assert(mb.down && r.phase === 'wave', 'one down, the run goes on');
  sim.players[0].hp = 0; sim.players[2].hp = 0; tick(r); assert.strictEqual(r.phase, 'dead', 'everyone down ends it'); assert(mb.result.kind === 'dead' && r.me.result.kind === 'dead');
  // after the result, everyone goes back to camp (all acknowledge)
  r.ack('bob'); r.ack('cara'); assert.strictEqual(r.phase, 'dead'); r.ack(r.me.pid); assert.strictEqual(r.phase, 'camp', 'all acknowledged: back to camp');
  // a downed player is revived when the wave is cleared
  const u = mkRun(8); u.r.addMember('bob', R.buildOf(R.newProfile('Bob'))); u.sim.players[0].x = cart; u.sim.players[1].x = cart; u.r.readyUp(u.r.me.pid); u.r.readyUp('bob'); applyCmd(u.sim, { t: 'set', inv: true, p: 0 });
  u.sim.players[1].hp = 0; let guard = 0; while (u.r.phase === 'wave' && guard++ < 60 * 100) { killAll(u.r); tick(u.r); } assert.notStrictEqual(u.r.phase, 'dead'); assert(u.sim.players[1].hp > 0 && !u.r.members[1].down, 'revived when the wave is cleared');
  // the exit vote: a tie stays, a majority leaves; silence counts as staying
  const v = mkRun(9); v.r.addMember('bob', R.buildOf(R.newProfile('Bob'))); v.r.addMember('cara', R.buildOf(R.newProfile('Cara')));
  const toVote = () => { v.r.phase = 'vote'; v.r.wave = 5; v.r.voteAt = v.sim.t + 25; for (const m of v.r.members) { m.vote = null; m.gold = 40; } };
  toVote(); v.r.castVote('bob', true); assert.strictEqual(v.r.phase, 'vote', 'waits for everyone'); v.r.castVote('cara', false); v.r.castVote(v.r.me.pid, false); assert.strictEqual(v.r.phase, 'between', '1 leave vs 2 stay: press on');
  toVote(); v.r.castVote('bob', true); v.r.castVote('cara', true); assert.strictEqual(v.r.phase, 'vote'); v.r.castVote(v.r.me.pid, false); assert.strictEqual(v.r.phase, 'left', '2 leave vs 1 stay: everyone leaves'); assert.strictEqual(v.r.members[1].result.gold, 40); assert.strictEqual(v.r.p.gold, R.RUNCFG.startGold + 40);
  toVote(); v.r.castVote(v.r.me.pid, true); v.sim.t += 30; v.r.update(1 / 60); assert.strictEqual(v.r.phase, 'between', 'the timer runs out: silence counts as staying');
  // a remote member's browser applies the reward the host sends
  const rp = R.newProfile('Bob'); const out = R.applyRemoteResult(rp, { kind: 'left', wave: 5, gold: 30, xp: R.xpNeed(1) + 1, uses: { heavy: 60 }, hireXp: 0 }); assert(out.levels === 1 && rp.gold === R.RUNCFG.startGold + 30 && rp.grown.str === 1, 'rewards land on the guest profile');
  // leaving the party mid-vote lets the rest decide
  const w = mkRun(10); w.r.addMember('bob', R.buildOf(R.newProfile('Bob'))); w.r.phase = 'vote'; w.r.wave = 5; w.r.voteAt = w.sim.t + 25; w.r.members.forEach(m => m.vote = null); w.r.castVote(w.r.me.pid, true); w.r.removeMember('bob'); assert.strictEqual(w.r.phase, 'left', 'the rest decide when someone leaves');
  console.log('PASS party: cart ready, join in progress, credit, downed, vote');
}
// 9. determinism
{
  const goRun = () => { const { sim, r } = mkRun(11); go(r); applyCmd(sim, { t: 'set', inv: true }); for (let i = 0; i < 900; i++) { if (i % 20 === 0) killAll(r); tick(r); } const o = sim.saveState(); delete o.events; return JSON.stringify([o, r.wave, r.gold, r.p.xp, r.queue.length]); };
  assert.strictEqual(goRun(), goRun(), 'the same seed gives the same run'); console.log('PASS run determinism');
}
// battlefield: a wider field and camera pulled back, battle lines from the far side, a knight at 5, the general at 10
{
  const s = new Sim(CFG, 8), r = new R.Run(s, R.newProfile('B'), 9, 'h');
  s.players[0].x = R.RUNCFG.cart.x; r.readyUp('h', 'battlefield'); r.update(0.01);
  assert(r.phase === 'wave' && s.bounds.right > CFG.arena.right && s.view && s.view.z < 1, 'battlefield widens the field and zooms out');
  assert(s.enemies.length >= 8 && s.enemies.every(e => e.x > 500 && e.form), 'the line forms on the far side');
  const f0 = s.formX; for (let i = 0; i < 120; i++) { s.players[0].hp = 999; s.step(1 / 60); r.update(1 / 60); } assert(s.formX < f0, 'the line advances');
  assert(R.battlePlan(5).extra.includes('knight') && R.battlePlan(10).extra.includes('general') && !R.battlePlan(4).extra.includes('knight'), 'knight at 5, general at 10');
  r.die(); r.ack('h'); r.returnToCamp(); assert(s.bounds.right === CFG.arena.right && !s.view, 'camp is back to normal');
  console.log('PASS battlefield: wide field, battle line, bosses');
}
// items: rolled gear, the bag, accessory traits, loot per player, kept on leaving, lost on dying
{
  const IT = await import('./items.js'), { makeRng } = await import('./sim.js');
  const rng = makeRng(5), all = []; for (let i = 0; i < 400; i++) all.push(IT.rollItem(rng, 1 + (i % 30)));
  assert(all.every(it => IT.cleanItem(it) && it.mods.length === IT.rarityOf(it.rarity).mods), 'every roll is a valid item with its rarity\'s mod count');
  assert(new Set(all.map(it => it.rarity)).size >= 4 && new Set(all.map(it => it.slot)).size === 4, 'rolls cover rarities and slots');
  assert(!all.some(it => it.slot === 'armor' && it.base === 'plate' && it.ilvl < 10), 'no plate before wave 10');
  assert(IT.cleanItem({ slot: 'weapon', base: 'nuke' }) === null && IT.cleanItem({ slot: 'acc', base: 'leech', rarity: 'magic', mods: [{ k: 'dmg', v: 9999 }] }).mods[0].v < 100, 'junk is refused, huge numbers are capped');
  const p = R.newProfile('I'), d0 = R.derive(p);
  R.addItem(p, { slot: 'weapon', base: 'axe', rarity: 'rare', ilvl: 4, mods: [{ k: 'dmg', v: 10 }, { k: 'gold', v: 8 }] });
  R.addItem(p, { slot: 'acc', base: 'doublejump', rarity: 'magic', ilvl: 4, mods: [{ k: 'hp', v: 5 }] });
  R.addItem(p, { slot: 'acc', base: 'freedash', rarity: 'common', ilvl: 4, mods: [] });
  const [w, a1, a2] = p.items; assert(R.equipItem(p, w.iid).ok && p.weapon === 'axe', 'equipping a weapon item wields its base');
  R.equipItem(p, a1.iid); R.equipItem(p, a2.iid); assert(p.eqi.acc1 === a1.iid && p.eqi.acc2 === a2.iid, 'two accessory slots');
  const d1 = R.derive(p); assert(Math.abs(d1.dmgMult - d0.dmgMult * 1.1) < 1e-9 && d1.maxHp === d0.maxHp + 5 && d1.goldF > 1 && d1.traits.includes('doublejump'), 'mods and traits count');
  R.equipWeapon(p, 'longsword'); assert(R.derive(p).dmgMult === d0.dmgMult, 'a shop weapon in hand turns the weapon item off');
  const g0 = p.gold; assert(R.sellItem(p, a2.iid).ok && p.gold > g0 && p.eqi.acc2 === null, 'selling takes it off and pays');
  const back = R.fromJSON(R.toJSON(p)); assert(back.items.length === 2 && back.eqi.acc1 === a1.iid, 'items survive a save');
  // traits reach the sim: double jump, free dash, dead man's ring
  { const { sim, p: q, r } = mkRun(); R.addItem(q, { slot: 'acc', base: 'doublejump', rarity: 'common', ilvl: 1, mods: [] }); R.addItem(q, { slot: 'acc', base: 'deadman', rarity: 'common', ilvl: 1, mods: [] });
    R.equipItem(q, q.items[0].iid); R.equipItem(q, q.items[1].iid); go(r); const pl = sim.players[0]; assert(pl.traits.doublejump && pl.traits.deadman, 'traits on the fighter');
    applyCmd(sim, { t: 'input', jump: true }); sim.step(1 / 60); applyCmd(sim, { t: 'input', jump: false }); run(sim, 0.12); const z1 = pl.vz; applyCmd(sim, { t: 'input', jump: true }); sim.step(1 / 60); assert(pl.air && pl.vz > z1 + 40 && pl.dj, 'a second jump in the air');
    run(sim, 1); pl.hp = 1; pl.inv = false; const e = sim.enemies.find(x => x.state === 'alive') || sim.spawn({ kind: 'fodder' }); sim.enemyHitsPlayer(e, false); assert(pl.hp === 1 && pl.dmUsed, 'dead man\'s ring denies one death'); sim.enemyHitsPlayer(e, false); assert(pl.hp <= 0, 'only once'); }
  // loot: chests give every player an item; leaving keeps it, dying loses it
  { const { sim, p: q, r } = mkRun(6); go(r); sim.feed.push({ t: 'chest', gold: 5 }); r.update(1 / 60); assert(r.me.loot.length === 1, 'a chest gives an item');
    sim.feed.push({ t: 'kill', kind: 'general', pid: null }); r.update(1 / 60); assert(r.me.loot.length === 2, 'the general always drops');
    r.wave = 5; r.phase = 'vote'; r.vote(true); assert(q.items.length === 2 && r.result.loot.length === 2, 'leaving puts the loot in the bag');
    r.ack(r.me.pid); go(r); sim.feed.push({ t: 'chest', gold: 5 }); r.update(1 / 60); r.die(); assert(q.items.length === 2 && r.result.lostItems === 1, 'dying loses the run\'s loot'); }
  // a guest's loot comes in the result, cleaned
  { const g = R.newProfile('G'); R.applyRemoteResult(g, { kind: 'left', wave: 5, gold: 10, xp: 5, loot: [{ slot: 'shield', base: 'buckler', rarity: 'magic', ilvl: 5, mods: [{ k: 'hp', v: 4 }] }, { slot: 'bad' }] }); assert(g.items.length === 1 && g.items[0].iid, 'a guest gets their loot; junk dropped'); }
  console.log('PASS items: rolls, bag, accessories, traits, loot');
}
console.log('ALL RUN TESTS PASSED');
