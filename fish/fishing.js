/* ============================================================
   FISHING: everything that happens in the water. No DOM, no drawing; deterministic from a seed.
   - Life: the sea around every point we care about (the boat, each pot, the lure) is populated on demand: fish that swim, crawlers on the seabed
   - bait decides who comes: worm, shrimp, cut bait, chum, a lure, or a live fish
   - POTS (crab boxes): tie it, bait it, heave it, it sinks and soaks (anything that swims by may go in), then haul it up by cranking
   - ROD: cast (hold to charge), the lure sinks and is jigged, a bite must be struck, then the fight: a tension meter. Snap the line and that fish flees the area
   - MONSTER: a low chance while fighting that something takes your hooked fish as bait. It pulls the boat; harpoons wear it down while the angler reels
   - the hold, freshness, selling at the quay, buying bait
   Numbers are PLACEHOLDER tuning.
   ============================================================ */
import { FISH, CRITTERS } from './species.js';
import { seabed, regionAt } from './ocean.js';
import { makeRng } from '../game/sim.js';

/* keep in step with RANKS in fish3d.js (this file stays free of the renderer so tests can run in node) */
export const RANK_TABLE = [{ k: 'tiny', size: .35, value: .2, w: .12 }, { k: 'small', size: .65, value: .5, w: .26 }, { k: 'normal', size: 1, value: 1, w: .44 }, { k: 'large', size: 1.8, value: 3, w: .15 }, { k: 'lunker', size: 5, value: 15, w: .03 }];
export const rankOf = k => RANK_TABLE.find(r => r.k === k) || RANK_TABLE[2];
const RARITY_W = { common: 10, uncommon: 4, rare: 1.2, legend: .3, monster: 0 };
const bio = b => b === 'harbour' ? 'shallows' : b;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEPTH = { shallows: [1, 30], kelp: [5, 90], open: [12, 260], abyss: [90, 900], wreck: [25, 420] };      // where fish are met while fishing (the species table's own depths are for realism; these are for play)

/* ---------- bait ---------- */
export const BAITS = {
  worm: { n: 'Worm', cost: 1, buy: 6, r: 10, def: .08, t: { fusi: .9, deep: .9, tall: .8, puff: .8, cat: .8, eel: .35, cuda: .3, tuna: .12, armored: .3, crab: .9, lobster: .5, shrimp: .6, isopod: .4, squid: .3, octo: .5, worm: .6, blob: .4 } },
  shrimp: { n: 'Shrimp', cost: 2, buy: 4, r: 11, def: .08, t: { fusi: 1, deep: .8, tall: 1, puff: .6, cat: .5, cuda: .6, tuna: .5, eel: .4, fang: .3, crab: .6, lobster: .8, squid: .9, octo: .8, shrimp: .3, worm: .3 } },
  cut: { n: 'Cut bait', cost: 4, buy: 3, r: 15, def: .06, t: { tuna: 1, bill: .8, cuda: 1, shark: 1, eel: .9, cat: .7, fang: .8, lamprey: .8, armored: .5, angler: .4, lobefin: .6, fusi: .3, deep: .3, crab: 1, lobster: 1, isopod: 1, octo: .6, squid: .5, worm: 1, blob: .7 } },
  chum: { n: 'Chum', cost: 6, buy: 2, r: 20, def: .5, t: { shark: 1, lamprey: 1, tuna: .9, bill: .7, cuda: .9, eel: .8, fang: .8, armored: .7, lobefin: .7, crab: .9, isopod: 1, worm: 1, lobster: .8 } },
  lure: { n: 'Lure', cost: 0, buy: 0, r: 12, def: .05, moving: true, t: { tuna: .8, bill: .6, cuda: .8, shark: .5, fang: .8, angler: 1, eel: .4, fusi: .25, deep: .3, lobefin: .5 } },
  live: { n: 'Live fish', cost: 0, buy: 0, r: 16, def: .05, t: { tuna: 1, bill: 1, shark: 1.2, cuda: 1, eel: 1, fang: 1, angler: 1, lobefin: 1, armored: .8, lamprey: .6 } },
};
export const BAIT_KEYS = Object.keys(BAITS);
export function appeal(bait, sp) { const B = BAITS[bait]; if (!B) return .3; const a = B.t[sp.arch]; return a == null ? B.def : a; }

/* ---------- the sea's inhabitants ---------- */
const pickWeighted = (rng, list, wf) => { const tot = list.reduce((a, s) => a + wf(s), 0); let r = rng() * tot; for (const s of list) { r -= wf(s); if (r <= 0) return s; } return list[list.length - 1]; };
const SPECIES = Object.values(FISH), CRIT = Object.values(CRITTERS), MONSTERS = SPECIES.filter(s => s.monster);
export const sizeOf = f => f.sp.len * f.rank.size;
export class Life {
  constructor(rng) { this.rng = rng; this.fish = []; this.crawl = []; this.nid = 1; this.spooked = []; this.target = 58; this.crawlTarget = 36; }
  pickRank() { return rankOf(pickWeighted(this.rng, RANK_TABLE, r => r.w).k); }
  make(x, critter) {
    const rng = this.rng, biome = bio(regionAt(x).biome), pool = (critter ? CRIT : SPECIES).filter(s => !s.monster && s.biomes.includes(biome));
    if (!pool.length) return null; const sp = pickWeighted(rng, pool, s => RARITY_W[s.rarity] || 1);
    let rank = this.pickRank(); if (sp.len > 2) rank = rankOf(rng() < .85 ? 'normal' : rng() < .5 ? 'small' : 'large'); if (sp.len * rank.size > 9) rank = rankOf('normal');       // big species are never lunkers
    const sb = seabed(x), D = DEPTH[biome] || [1, 20];
    let lo = Math.max(.8, Math.min(D[0], sb - 1.5)), hi = Math.max(lo + .3, Math.min(D[1], sb - .6)), d = lo + rng() * (hi - lo);
    if (critter) d = sb - .15;
    return { n: this.nid++, sp, rank, biome, x, d, td: d, dir: rng() < .5 ? -1 : 1, ph: rng() * 6, st: 'swim', tgt: null, cd: 0, t: 0, crit: !!critter, len: sp.len * rank.size };
  }
  /* foci: x positions that must have a living sea around them. attractors: [{ id, x, d, bait, r, moving, nib: [] }] (filled in with the creatures that reached them) */
  step(dt, foci, atts) {
    const rng = this.rng; for (const a of atts || []) a.nib = [];
    this.spooked = this.spooked.filter(s => (s.t -= dt) > 0);
    const all = [this.fish, this.crawl];
    for (const list of all) for (const f of list) {
      f.ph += dt; f.t += dt; f.cd = Math.max(0, f.cd - dt);
      if (f.st === 'flee') { f.x += f.dir * 5.5 * dt; f.d += (f.td - f.d) * dt; if (f.t > 5) f.dead = true; continue; }
      if (f.st !== 'swim') continue;
      const spd = f.crit ? (f.sp.arch === 'squid' || f.sp.arch === 'shrimp' ? .9 : f.tgt ? .7 : .22) : .5 + Math.min(3, f.len) * .7;
      let best = null, bv = 0; f.tgt = null; if (f.crit) f.tmp = true;
      for (const a of atts || []) { if (a.rod && f.crit) continue; const dx = a.x - f.x, dd = a.d - f.d, dist = Math.hypot(dx, dd * 1.4); if (dist > a.r) continue; const ap = (a.bait ? appeal(a.bait, f.sp) : .3) * (a.moving ? 1 : .75) * (1 - dist / a.r * .55); if (ap > bv && ap > .14) { bv = ap; best = a; } }
      f.tgt = best ? best.id : null;
      if (best) {
        const dx = best.x - f.x, dd = best.d - f.d; f.dir = dx < 0 ? -1 : 1; f.x += clamp(dx, -spd * 1.5 * dt, spd * 1.5 * dt); if (!f.crit || f.sp.arch === 'squid' || f.sp.arch === 'shrimp') f.d += clamp(dd, -spd * dt, spd * dt);
        if (Math.hypot(dx, dd) < .9 + f.len * .15) best.nib.push(f);
      } else {
        f.x += f.dir * spd * dt * (f.crit ? .4 : 1); if (!f.crit) f.d += clamp(f.td - f.d, -.4 * dt, .4 * dt);
        if (rng() < dt * .06) { f.dir = -f.dir; if (rng() < .5 && !f.crit) { const sb = seabed(f.x), D = DEPTH[f.biome] || [1, 20]; f.td = clamp(D[0] + rng() * (D[1] - D[0]), .8, sb - .7); } }
        if (f.crit) f.d = seabed(f.x) - .15 + (f.sp.arch === 'squid' || f.sp.arch === 'shrimp' ? -1.5 : 0);
      }
    }
    /* populate: every focus keeps its surroundings alive (fish spawn at the edges once the window is full) */
    for (const fx of foci) for (const [list, crit, target] of [[this.fish, false, this.target], [this.crawl, true, this.crawlTarget]]) {
      let n = 0; for (const f of list) if (Math.abs(f.x - fx) < 130 && !f.dead) n++;
      for (let i = 0; i < Math.min(target - n, n < target * .5 ? 12 : 2); i++) {
        const edge = n >= target * .5, x = clamp(fx + (edge ? (rng() < .5 ? -1 : 1) * (95 + rng() * 35) : (rng() * 2 - 1) * 130), 6, 2390);
        if (this.spooked.some(s => Math.abs(s.x - x) < 30)) continue; const f = this.make(x, crit); if (f) list.push(f);
      }
    }
    for (const list of all) for (let i = list.length - 1; i >= 0; i--) { const f = list[i]; if (f.dead || (f.st === 'swim' && !foci.some(fx => Math.abs(f.x - fx) < 175)) || f.x < 2 || f.x > 2398) list.splice(i, 1); }
  }
  spook(x) { this.spooked.push({ x, t: 45 }); }
  remove(f) { f.dead = true; this.fish = this.fish.filter(q => q !== f); this.crawl = this.crawl.filter(q => q !== f); }
}

/* ---------- the catch ---------- */
export const spoilTime = S => 180 * (S.fresh || 1);                             // seconds until a catch is worth its minimum
export const freshness = (item, t, S) => S.live ? 1 : clamp(1 - (t - item.t0) / spoilTime(S), .3, 1);
export const itemValue = (item, t, S) => Math.round(item.value * freshness(item, t, S) * (S.live && item.rarity !== 'common' ? 1.25 : 1));
const BIG_LEN = 1;                                                  // metres: at this size and over a catch is hung on the rigging
const mkItem = (f, t, extra) => Object.assign({ id: f.sp.id, name: (f.rank.k === 'normal' ? '' : f.rank.k[0].toUpperCase() + f.rank.k.slice(1) + ' ') + f.sp.name, rank: f.rank.k, biome: f.biome, len: +(f.sp.len * f.rank.size).toFixed(2), value: Math.max(1, Math.round(f.sp.value * f.rank.value)), rarity: f.sp.rarity, t0: t, crit: !!f.crit }, extra || {});

/* ---------- the angler, the pots, the monster ---------- */
export class Fishing {
  constructor(ocean, boat, seed) {
    this.O = ocean; this.B = boat; this.rng = makeRng((seed >>> 0) || 1); this.life = new Life(this.rng); this.t = 0; this.gold = 600;
    this.baits = { worm: 6, shrimp: 3, cut: 2, chum: 0 }; this.catch = []; this.mounts = []; this.msgs = []; this.pots = []; this.nid = 1; this.mg = null; this.monster = null; this.carcass = null; this.fx = []; this.harp = []; this.harpStuck = 0; this.harpCd = 0; this.mateCd = 3;
    this.rod = { rodA: 0, air: 0, jit: 0, t: 0, jt: 0, wrong: 0, st: 'stowed', bait: 'worm', charge: 0, castU: 0, lure: { x: 0, d: 0 }, castT: 0, from: { x: 0, h: 2 }, face: 1, line: 0, bite: null, fish: null, T: 0, D: 0, dive: 0, mode: 'pull', modeT: 0, dir: 1, stam: 1, strain: 0, slack: 0, alongside: 0, hookT: 0, att: null, lost: 0, throwT: 0 };
    this.stats = { caught: 0, fled: 0, monsters: 0, earned: 0 };
  }
  say(text, k) { this.msgs.push({ text, k: k || '', t: this.t }); if (this.msgs.length > 40) this.msgs.shift(); }
  get S() { return this.B.stats; }
  /* ---------- hold, selling, buying ---------- */
  hold() { return this.catch.length; }
  addCatch(item) {
    const S = this.S;
    if (this.catch.length < S.cargo) { this.catch.push(item); this.say(item.name + ' (' + item.len + ' m) into the hold', 'good'); return true; }
    let worst = null; for (const c of this.catch) if (!worst || c.value < worst.value) worst = c;
    if (worst && item.value > worst.value) { this.catch.splice(this.catch.indexOf(worst), 1, item); this.say('Hold full: ' + worst.name + ' thrown back for ' + item.name, 'warn'); return true; }
    this.say('Hold full: ' + item.name + ' thrown back', 'warn'); return false;
  }
  atQuay() { return !!this.atDock || (this.B.x < 34 && Math.abs(this.B.vx) < 1.6); }       // on the docks you are always at the market
  sell() {
    if (!this.atQuay()) { this.say('Bring the boat alongside the quay to sell', 'warn'); return 0; }
    const all = this.catch.concat(this.mounts); let g = 0, n = all.length; for (const c of all) g += itemValue(c, this.t, this.S); this.catch = []; this.mounts = [];
    if (this.carcass) { g += this.carcass.value; this.say('Trophy: ' + this.carcass.name + ' hauled up the slip, +' + this.carcass.value + ' G', 'good'); this.carcass = null; this.B.carry = 0; n++; }
    this.gold += g; this.stats.earned += g; if (n) this.say('Sold ' + n + ' for ' + g + ' G', 'good'); else this.say('Nothing to sell', 'warn'); return g;
  }
  buy(kind, n) {
    const B = BAITS[kind]; if (!B || !B.buy) return false; if (!this.atQuay()) { this.say('Bait is sold at the quay', 'warn'); return false; }
    const cost = B.cost * B.buy; if (this.gold < cost) { this.say('Not enough gold', 'warn'); return false; } this.gold -= cost; this.baits[kind] = (this.baits[kind] || 0) + B.buy; this.say('Bought ' + B.buy + ' ' + B.n.toLowerCase() + ' for ' + cost + ' G'); return true;
  }
  baitList() { return BAIT_KEYS.filter(k => k === 'lure' || (k === 'live' ? this.catch.some(c => !c.crit && c.len <= .9) : this.baits[k] > 0)); }
  useBait(k) {
    if (k === 'lure') return true;
    if (k === 'live') { const i = this.catch.findIndex(c => !c.crit && c.len <= .9); if (i < 0) return false; this.rod.liveName = this.catch[i].name; this.catch.splice(i, 1); return true; }
    if (!(this.baits[k] > 0)) return false; this.baits[k]--; return true;
  }
  /* ---------- the main step ---------- */
  step(dt, ctx, inp) {
    this.t += dt; this.harpCd = Math.max(0, this.harpCd - dt); inp = inp || {}; this.ctx = ctx;
    this.stepMini(dt, inp);
    this.stepRod(dt, ctx, inp);
    this.stepMonster(dt, ctx, inp);
    this.stepHarpoons(dt, ctx);
    /* the sea: everything alive near the boat, every pot and the lure */
    const foci = [this.B.x], atts = [];
    for (const p of this.pots) if (p.st === 'soak' || p.st === 'sinking') { foci.push(p.x); atts.push(p.att = { id: 'pot' + p.id, x: p.x, d: p.d, bait: p.baitLeft > 0 ? p.bait : null, r: p.baitLeft > 0 ? BAITS[p.bait].r * 1.15 : 3, moving: false, pot: p, nib: [] }); }
    const R = this.rod; if (R.st === 'wait' || R.st === 'bite') { foci.push(R.lure.x); atts.push(R.att = { id: 'rod', x: R.lure.x, d: R.lure.d, bait: R.bait, r: BAITS[R.bait].r, moving: !!R.moving || R.bait === 'lure' && R.jig, rod: true, nib: [] }); } else R.att = null;
    if (R.fish && R.fish.x != null) foci.push(R.fish.x);
    this.life.step(dt, foci, atts);
    this.stepPotsCatch(dt, atts); this.stepRodBite(dt, atts);
    for (const f of this.fx) f.t -= dt; this.fx = this.fx.filter(f => f.t > 0);
    this.B.tow = this.towAccel();
  }
  /* ---------- POTS ---------- */
  freePots() { return this.S.pots - this.pots.length - (this.mg && this.mg.pot && !this.pots.includes(this.mg.pot) ? 1 : 0); }
  potStation() {                                                                  // E at the pot stack: start a new pot
    if (this.mg) return false; if (this.freePots() <= 0) { this.say('Every pot is already out', 'warn'); return false; }
    const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD']; this.mg = { k: 'tie', pot: { id: this.nid++, st: 'new', bait: null, baitLeft: 0, items: [], x: 0, d: 0, soak: 0, knot: 1 }, seq: Array.from({ length: 5 }, () => keys[Math.floor(this.rng() * 4)]), i: 0, miss: 0, t: 0 };
    this.say('Tie the rope: follow the arrows'); return true;
  }
  winchStation() {                                                                // E at the winch: haul the nearest pot
    if (this.mg) return false; const near = this.pots.filter(p => p.st === 'soak' || p.st === 'sinking').sort((a, b) => Math.abs(a.x - this.B.x) - Math.abs(b.x - this.B.x))[0];
    if (!near) { this.say('No pots out', 'warn'); return false; } if (Math.abs(near.x - this.B.x) > 16) { this.say('Drive up to the buoy first (' + Math.round(Math.abs(near.x - this.B.x)) + ' m away)', 'warn'); return false; }
    near.st = 'rising'; this.mg = { k: 'haul', pot: near, prog: 0, last: null, lastT: 0, T: .2, combo: 0, d0: near.d, idle: 0 }; this.say('Crank with A and D, one after the other'); return true;
  }
  mgCancel() { const m = this.mg; if (!m) return; if (m.k === 'haul') { m.pot.st = 'soak'; } this.mg = null; }
  /* key presses (edges) while a mini game is up. Returns true if the key was used */
  mgKey(code) {
    const m = this.mg; if (!m) return false;
    if (code === 'Escape') { this.mgCancel(); return true; }
    if (m.k === 'tie') { const want = m.seq[m.i], arrows = { ArrowUp: 'KeyW', ArrowLeft: 'KeyA', ArrowDown: 'KeyS', ArrowRight: 'KeyD' }, c = arrows[code] || code; if (!['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(c)) return false;
      if (c === want) { m.i++; if (m.i >= m.seq.length) { m.pot.knot = clamp(1 - m.miss * .15, .4, 1); this.mg = { k: 'bait', pot: m.pot, pick: null, fill: 0, choices: ['none'].concat(this.baitList().filter(b => b !== 'lure' && b !== 'live')) }; this.say(m.miss ? 'Tied, a bit clumsy' : 'A good knot'); } } else { m.miss++; m.i = Math.max(0, m.i - 1); }
      return true; }
    if (m.k === 'bait') { const n = /^Digit(\d)$/.exec(code); if (n) { const c = m.choices[+n[1] - 1]; if (c) { m.pick = c; m.fill = c === 'none' ? 1 : 0; if (c === 'none') this.finishBait(); } return true; } return false; }
    if (m.k === 'heave') { if (code !== 'KeyE' && code !== 'Space') return false; const q = m.pos, perfect = Math.abs(q - .72) < .12; const dist = 3 + q * 10; this.launchPot(m.pot, dist, perfect); return true; }
    if (m.k === 'haul') { if (code !== 'KeyA' && code !== 'KeyD') return false; this.crank(m, code); return true; }
    return false;
  }
  mgHold(held) { const m = this.mg; if (m && m.k === 'bait' && m.pick && m.pick !== 'none') { m.holding = held.has('KeyE'); } }
  finishBait() { const m = this.mg; if (m.pick !== 'none') { if (!this.useBait(m.pick)) { this.say('Out of ' + m.pick, 'warn'); this.mg = { k: 'bait', pot: m.pot, pick: null, fill: 0, choices: m.choices }; return; } m.pot.bait = m.pick; m.pot.baitLeft = 1; } this.mg = { k: 'heave', pot: m.pot, pos: 0, dir: 1 }; this.say('Heave: press E when the marker is in the green'); }
  launchPot(p, dist, perfect) {
    const face = this.ctx ? this.ctx.face || 1 : 1; p.x = clamp(this.B.x + (this.ctx ? this.ctx.tip.x - this.B.x : 0) + face * dist, 4, 2390); p.d = 0; p.st = 'sinking'; p.max = Math.min(this.S.potDepth, seabed(p.x) - .35); p.perfect = perfect; this.pots.push(p); this.mg = null; this.fx.push({ k: 'splash', x: p.x, t: .8 });
    this.say(perfect ? 'Clean throw' : 'It lands in a heap', ''); if (seabed(p.x) > this.S.potDepth) this.say('The rope reaches ' + this.S.potDepth + ' m: the pot will hang mid-water', 'warn');
  }
  crank(m, code) {
    const dt = this.t - m.lastT; m.lastT = this.t; const ok = m.last && m.last !== code && dt > .13 && dt < .95 || !m.last;
    if (ok) { m.combo++; m.prog += .03 * this.S.haul * (1 + Math.min(m.combo, 12) * .05); m.T = Math.max(0, m.T - .035); } else { m.combo = 0; m.T += m.last === code ? .1 : .13; this.say(m.last === code ? 'Alternate hands' : 'Steady, not frantic'); }
    m.last = code; m.idle = 0;
  }
  stepMini(dt, inp) {
    const m = this.mg; if (!m) return;
    if (m.k === 'tie') m.t += dt;
    else if (m.k === 'bait') { if (m.pick && m.pick !== 'none') { m.fill = clamp(m.fill + (m.holding ? dt / 1.1 : -dt * .4), 0, 1); if (m.fill >= 1) this.finishBait(); } }
    else if (m.k === 'heave') { m.pos += m.dir * dt * 1.5; if (m.pos > 1) { m.pos = 1; m.dir = -1; } if (m.pos < 0) { m.pos = 0; m.dir = 1; } }
    else if (m.k === 'haul') {
      const p = m.pot; m.idle += dt; if (m.idle > .9) { m.prog = Math.max(0, m.prog - dt * .1); m.T = Math.max(0, m.T - dt * .05); m.combo = 0; }
      const off = Math.abs(p.x - this.B.x); m.T += (this.O.amp * .015 + (off > 16 ? .45 : 0) + this.B.knots * .03) * dt;
      p.d = m.d0 * (1 - clamp(m.prog, 0, 1));
      if (m.T >= 1 + .1 * (p.knot - .6)) { this.say('The rope parts! The pot is gone', 'bad'); this.pots = this.pots.filter(q => q !== p); this.mg = null; return; }
      if (m.prog >= 1) { this.pots = this.pots.filter(q => q !== p); this.mg = null; this.landPot(p); }
    }
  }
  landPot(p) {
    let n = 0; for (const c of p.items) { if (this.addCatch(mkItem({ sp: c.sp, rank: rankOf(c.rank), biome: c.biome, crit: c.crit }, this.t))) n++; }
    this.say(p.items.length ? 'Pot hauled: ' + p.items.length + ' creature' + (p.items.length > 1 ? 's' : '') : 'The pot comes up empty', p.items.length ? 'good' : 'warn');
  }
  stepPotsCatch(dt, atts) {
    for (const p of this.pots) {
      if (p.st === 'sinking') { p.d = Math.min(p.max, p.d + 2.6 * dt); if (p.d >= p.max - .01) { p.st = 'soak'; this.say('Pot is down at ' + Math.round(p.d) + ' m'); } }
      if (p.st === 'soak') { p.soak += dt; if (this.O.amp > 3 && this.rng() < dt * .004 * (1.3 - p.knot)) { p.lost = true; this.say('A buoy tore loose in the storm: a pot is gone', 'bad'); } }
    }
    this.pots = this.pots.filter(p => !p.lost);
    for (const a of atts) if (a.pot && a.pot.st === 'soak') {
      const p = a.pot; for (const f of a.nib) {
        if (f.st !== 'swim' || f.cd > 0 || p.items.length >= 6) continue; f.cd = 1.2; const size = f.len;
        if (size <= (f.crit ? 1.2 : .9) && this.rng() < .55 * (a.bait ? appeal(a.bait, f.sp) : .3) + .08) { p.items.push({ sp: f.sp, rank: f.rank.k, biome: f.biome, crit: f.crit }); this.life.remove(f); if (a.bait) p.baitLeft = Math.max(0, p.baitLeft - .22); this.fx.push({ k: 'bubble', x: p.x, d: p.d, t: .6 }); }
      }
    }
  }
  /* ---------- ROD ---------- */
  equip() { const R = this.rod; if (R.st === 'stowed') { R.st = 'ready'; return true; } if (R.st === 'ready') { R.st = 'stowed'; return true; } return false; }
  pickBait(k) { const R = this.rod; if (R.st !== 'ready') return false; if (!this.baitList().includes(k)) return false; R.bait = k; this.say('Bait: ' + BAITS[k].n.toLowerCase()); return true; }
  cycleBait(dir) { const R = this.rod; if (R.st !== 'ready') return; const l = this.baitList(); R.bait = l[(Math.max(0, l.indexOf(R.bait)) + (dir || 1) + l.length) % l.length]; }
  stepRod(dt, ctx, inp) {
    const R = this.rod, tip = ctx.tip; R.from = tip; R.face = ctx.face || R.face;
    if (R.st === 'stowed') { R.castU = 0; return; }
    if (R.st === 'ready') { R.castU = 0; R.moving = false; if (inp.charge && !this.mg) { if (R.bait !== 'lure' && R.bait !== 'live' && !(this.baits[R.bait] > 0)) { const l = this.baitList(); R.bait = l[0] || 'lure'; } if (!this.useBait(R.bait)) { R.bait = 'lure'; } R.st = 'charging'; R.charge = 0; R.chargeT = 0; } return; }
    if (R.st === 'charging') { R.chargeT += dt; R.charge = Math.min(1, R.chargeT / 1.1); R.castU = .4 * Math.min(1, R.chargeT / .35);
      if (!inp.charge) { const dist = 5 + R.charge * 30, tx = clamp(tip.x + R.face * dist, 3, 2395); R.target = { x: tx, d: 0 }; R.st = 'casting'; R.castDur = .55 + Math.abs(tx - tip.x) / 60; R.castT = R.castDur; R.castU = .4; R.cast0 = { x: tip.x, h: tip.h }; R.lure = { x: tip.x, d: -Math.max(0, tip.h) }; this.say(''); } return; }
    if (R.st === 'casting') { R.castT -= dt; const k = 1 - Math.max(0, R.castT) / R.castDur, dist = Math.abs(R.target.x - R.cast0.x); R.castU = Math.min(1, .4 + k * .6); R.lure = { x: R.cast0.x + (R.target.x - R.cast0.x) * (1 - (1 - k) * (1 - k)), d: -((1 - k) * Math.max(0, R.cast0.h) + Math.sin(k * Math.PI) * (1 + dist * .05)) };   // flies in an arc from the rod tip, fast off the rod and slowing, and d is minus its height above the sea
      if (R.castT <= 0) { R.lure = { x: R.target.x, d: 0 }; R.st = 'wait'; R.jig = false; R.lim = 45; this.fx.push({ k: 'splash', x: R.lure.x, t: .8 }); R.waitT = 0; } return; }
    if (R.st === 'wait') {
      R.waitT += dt; R.castU = 0; const L = R.lure, sb = seabed(L.x), reeling = !!inp.reel; R.moving = reeling; R.jig = reeling;
      if (reeling) { const dx = tip.x - L.x; L.x += Math.sign(dx) * Math.min(Math.abs(dx), 3 * dt); L.d = Math.max(0, L.d - 2.6 * dt); R.lim = Math.max(.5, L.d); if (Math.abs(dx) < 2.2 && L.d < 1.2) { R.st = 'ready'; if (R.bait !== 'lure') this.say('Reeled in. The bait is still on'); R.keepBait = true; if (R.bait !== 'lure') this.baits[R.bait] = (this.baits[R.bait] || 0) + (R.bait === 'live' ? 0 : 1); return; } }
      else { R.lim = clamp((R.lim == null ? 45 : R.lim) + (inp.down ? 22 * dt : 0), 4, Math.min(sb - .4, 900)); L.d = Math.min(R.lim, L.d + (inp.down ? 4 : 2) * dt); }
      return; }
    if (R.st === 'bite') { R.bite.t -= dt; if (inp.hook) this.setHook(); else if (R.bite.t <= 0) { const f = R.bite.f; this.say(R.bait === 'lure' ? 'Too slow: it let go' : 'It took the bait and let go', 'warn'); f.st = 'swim'; f.cd = 4; R.bite = null; R.st = 'wait'; R.waitT = 0; } return; }
    if (R.st === 'fight') { this.fight(dt, ctx, inp); return; }
    if (R.st === 'alongside') { R.alongside -= dt; if (R.alongside <= 0) { this.say('It was too heavy: it slid off the hook', 'bad'); this.flee(R.fish); this.clearRod(); } return; }
    if (R.st === 'landed') { R.landT -= dt; if (R.landT <= 0) { this.stowHeld(); R.st = 'ready'; } }
  }
  stepRodBite(dt, atts) {
    const R = this.rod; if (R.st !== 'wait' || !R.att) return;
    for (const f of R.att.nib) { if (f.cd > 0 || f.st !== 'swim') continue; f.cd = .9; const ap = appeal(R.bait, f.sp);
      if (this.rng() < ap * .75 * (R.bait === 'lure' ? (R.jig ? 1 : .35) : 1)) { f.st = 'bite'; R.bite = { f, t: 1 }; R.st = 'bite'; this.say('BITE! Strike with SPACE', 'bite'); return; }
      else if (R.bait !== 'lure' && this.rng() < .08) { this.say('Something picked the bait off', 'warn'); R.st = 'ready'; return; } }
  }
  setHook() {
    const R = this.rod, f = R.bite.f; R.bite = null; R.fish = f; f.st = 'hooked'; f.hookX = f.x; R.st = 'fight'; R.dir = Math.sign(R.lure.x - R.from.x) || R.face; R.D = clamp(Math.abs(R.lure.x - R.from.x), 7, 60); R.T = .15; R.stam = 1; R.mode = 'pull'; R.modeT = 1.5; R.dive = .2; R.air = 0; R.jit = 0; R.rodA = 0; R.liveBait = R.bait === 'live';
    f.sp.monster ? 0 : this.say(this.stats.caught + this.stats.fled < 2 ? 'Hooked. Hold W to lift the rod and SPACE to reel. Drop the rod with S when it leaps or thrashes, and do not reel while it runs' : 'Hooked: ' + f.sp.name.toLowerCase(), 'bite');
  }
  clearRod() { const R = this.rod; R.st = 'ready'; R.fish = null; R.bite = null; R.T = 0; R.att = null; R.lost = 0; }
  flee(f) { if (!f) return; this.life.spook(f.x); f.st = 'flee'; f.t = 0; f.dir = -f.dir; f.td = f.d; if (!this.life.fish.includes(f) && !this.life.crawl.includes(f)) this.life.fish.push(f); this.stats.fled++; }
  /* the fight. One meter: line tension T, 0 to 1, and the line parts at 1.
     W lifts the rod and S drops its tip (R.rodA, -1..1). Lift it against a fish that pulls, runs or dives. Drop it when the fish leaps at the surface or goes wild.
     Doing the wrong one makes tension climb. Reeling (Space) while it runs makes tension climb. Reeling at any other time is fine, and while you reel
     tension slowly drains, far more slowly the bigger the fish. Under 5 m it is caught. */
  fight(dt, ctx, inp) {
    const R = this.rod, f = R.fish, mon = this.monster && this.monster.f === f ? this.monster : null, size = mon ? Math.min(9, f.len * .55) : Math.min(5.5, f.len);
    const LS = 1 + .12 * (this.S.rods - 1);
    R.t = (R.t || 0) + dt; R.jt = (R.jt || 0) + dt;
    const want = (inp.up ? 1 : 0) - (inp.down ? 1 : 0), a0 = R.rodA || 0; R.rodA = clamp(want ? a0 + (want - a0) * Math.min(1, dt * 5) : a0 - a0 * Math.min(1, dt * 2.2), -1, 1);
    R.modeT -= dt; if (R.modeT <= 0 && !(mon && mon.intro > 0)) {
      const low = R.stam < .35, wts = low ? [.55, .2, .1, .08, .07] : mon ? [.26, .27, .14, .17, .16] : [.3, .27, .15, .15, .13], names = ['pull', 'run', 'dive', 'jump', 'erratic'];
      let r = this.rng(), k = 0; while (k < 4 && r > wts[k]) { r -= wts[k]; k++; } let m = names[k]; if (m === R.mode && m !== 'pull') m = 'pull';
      R.mode = m; R.jt = 0; R.modeT = { pull: 1.3 + this.rng() * 1.4, run: 1.4 + this.rng() * 1.2, dive: 1.3 + this.rng() * 1.3, jump: 1.5 + this.rng() * .8, erratic: 1.6 + this.rng() }[m]; }
    if (mon && mon.intro > 0) { mon.intro -= dt; R.mode = 'run'; R.modeT = .4; }
    const down = R.mode === 'jump' || R.mode === 'erratic', a = R.rodA, s = down ? clamp((-a + .2) / .6, 0, 1) : clamp((a + .2) / .6, 0, 1), w = 1 - s;
    const reel = inp.reel && !(R.throwT > 0) ? 1 : 0, power = mon ? 1.8 : .75 + size * .2;
    let dT = w * .2 * power * (R.mode === 'erratic' ? 1.5 : R.mode === 'jump' ? 1.35 : 1) / LS; if (reel && R.mode === 'run') dT += .3 * power / LS;
    const decay = reel && R.mode !== 'run' && w < .35 ? .12 * (1 + .1 * (this.S.rods - 1)) / (1 + .5 * Math.pow(size, 1.2) * (mon ? 1.6 : 1)) : 0;
    R.T = clamp(R.T + (dT - decay) * dt, 0, 1.2); R.pull = power * (R.mode === 'pull' ? .3 : .8); R.wrong = w;
    const spd = { pull: .2, run: 3.4, dive: 1.5, jump: .5, erratic: 1.1 }[R.mode] * (.5 + size * .3) * (.45 + .55 * R.stam) * (mon ? 1.1 : 1), away = R.mode === 'pull' ? 0 : spd;
    const reelPow = reel ? (2 + .3 * this.S.haul) * (.5 + .5 * s) * (1 + (1 - R.stam) * .7) / (1 + size * .1) * (R.mode === 'run' ? .25 : 1) : 0;
    R.D = clamp(R.D + (away - reelPow) * dt, mon ? 6 : 0, 300);
    R.stam = clamp(R.stam - (.02 + (reel && w < .4 ? .05 : 0)) / (.45 + size * .3) * (mon ? .5 : 1) * 1.7 * dt + (R.mode === 'pull' ? .004 * dt : 0), 0, 1);
    if (mon && reel && w < .4) mon.hp -= mon.maxHp * .008 * dt;
    const sb = seabed(R.from.x + R.dir * R.D * .8), tgt = { pull: .15 + Math.min(.4, size * .06), run: .12, dive: .95, jump: .03, erratic: .1 }[R.mode];
    R.dive += (tgt - R.dive) * Math.min(1, dt * (down ? 4 : 1.5));
    R.air += ((R.mode === 'jump' ? Math.abs(Math.sin(R.jt * Math.PI / .8)) * (.7 + size * .45) : 0) - R.air) * Math.min(1, dt * 14);
    R.jit += ((R.mode === 'erratic' ? Math.sin(R.t * 11) * .9 + Math.sin(R.t * 17.3) * .5 : 0) - R.jit) * Math.min(1, dt * 10);
    f.x = R.from.x + R.dir * (R.D * Math.cos(R.dive) + R.jit); f.d = clamp(R.D * Math.sin(R.dive) + .3 + (R.mode === 'erratic' ? Math.sin(R.t * 13) * .35 : 0), .3, sb - .5); f.air = R.air; f.dir = R.dir; f.ph += dt * (R.mode === 'erratic' ? 2.2 : 1);   // one continuous position: it never changes sides
    if (!mon && !f.sp.monster) this.rollMonster(dt, f);
    if (R.T >= 1 || R.D >= 296) { this.snap(); return; }
    if (mon && mon.hp <= 0) { this.monsterDies(); return; }
    if (!mon && R.D < 5) this.landFish(f);
  }
  snap() {
    const R = this.rod, f = R.fish, mon = this.monster; this.say('THE LINE SNAPS', 'bad');
    if (mon && mon.f === f) this.monsterEscape(); else this.flee(f);
    R.bait = R.bait === 'live' ? 'lure' : R.bait; this.clearRod(); this.B.tow = 0;
  }
  landFish(f) {
    const R = this.rod, it = mkItem(f, this.t), big = it.len >= BIG_LEN; this.stats.caught++; this.life.remove(f); R.fish = null; R.T = 0; R.air = 0; R.st = 'landed'; R.landed = f; this.fx.push({ k: 'splash', x: f.x, t: .8 });
    if (big && this.hasBoat !== false && this.mounts.length < this.S.mounts) { this.mounts.push(it); R.landKind = 'mount'; R.landT = 1; R.holdItem = null; this.say(it.name + ' (' + it.len + ' m) hooked onto the rigging', 'good'); }
    else { R.landKind = 'arms'; R.landT = big ? 1.4 : 2.2; R.holdItem = it; this.say(it.name + ' (' + it.len + ' m) in your arms', 'good'); }
  }
  /* big fish hang from the rigging mounts; small ones are carried overhead, then go in the hold */
  stowHeld() { const R = this.rod; if (R.holdItem) { this.addCatch(R.holdItem); R.holdItem = null; } }
  /* ---------- MONSTER ---------- */
  monsterRate(f) {
    const R = this.rod, b = regionAt(R.from.x).biome, night = this.O.light() < .3, rr = { harbour: 0, shallows: .002, kelp: .004, open: .007, wreck: .012, abyss: .018 }[b] || 0;
    return rr * (f.len > 1.2 ? 1.8 : 1) * (R.liveBait ? 3 : 1) * (night ? 1.6 : 1) * (this.O.amp > 2 ? 1.3 : 1);
  }
  rollMonster(dt, f) { if (this.monster || this.carcass || this.noMonsters) return; if (this.rng() < this.monsterRate(f) * dt) this.spawnMonster(f); }
  pickMonster(x) { const b = bio(regionAt(x).biome), pool = MONSTERS.filter(m => m.biomes.includes(b)); const list = pool.length ? pool : MONSTERS; return list[Math.floor(this.rng() * list.length)]; }
  spawnMonster(f, spId) {
    const R = this.rod, sp = spId ? FISH[spId] : this.pickMonster(R.from.x), eaten = f; if (!sp || !R.fish) return false;
    const m = { f: { sp, rank: rankOf('normal'), biome: bio(regionAt(R.from.x).biome), x: eaten.x, d: eaten.d, dir: R.dir, ph: 0, st: 'hooked', len: sp.len, n: this.nid++ }, sp, hp: 450 + sp.len * 110, maxHp: 450 + sp.len * 110, intro: 2.6, stuck: 0, thrash: 0, from: eaten };
    this.monster = m; R.fish = m.f; R.D = Math.max(R.D, 16); R.stam = 1; R.T = Math.max(R.T, .4); R.dive = .5; R.liveBait = false; this.stats.monsters++;
    this.say('Something took your ' + eaten.sp.name.toLowerCase() + ' as bait...', 'bad'); this.say('MONSTER: ' + sp.name.toUpperCase() + '. It is pulling the boat. Harpoon it (H) while you fight it', 'bad');
    return true;
  }
  towAccel() { const m = this.monster; if (!m || this.rod.st !== 'fight') return 0; const R = this.rod, F = R.pull || 0; return R.dir * (R.mode === 'pull' ? .15 : .55 + F * .9) * (.4 + .6 * clamp(m.hp / m.maxHp, 0, 1)) * (1 - m.stuck * .06); }
  stepMonster(dt, ctx, inp) {
    const m = this.monster; if (!m) return; const R = this.rod;
    if (R.st === 'fight' && R.D < 10 + m.sp.len * .35 && (R.mode === 'erratic' || R.mode === 'run' || R.mode === 'jump')) { m.thrash += dt; if (m.thrash > 2.4) { m.thrash = 0; const d = Math.min(14, 4 + m.sp.len * .8); this.B.hp = Math.max(0, this.B.hp - d * (1 - this.S.armor)); this.say(m.sp.name + ' slams the hull: -' + Math.round(d), 'bad'); this.fx.push({ k: 'slam', t: .5 }); } }
    /* the mate throws a harpoon every few seconds while it is in reach */
    if (R.st === 'fight' && this.S.harpoons > 0) { this.mateCd -= dt; if (this.mateCd <= 0) { this.mateCd = this.S.gun ? 2.2 : 4.6; this.throwHarpoon('mate', ctx); } }
    if (R.st === 'fight' && R.throwT > 0) R.throwT -= dt;
    m.hp -= m.maxHp * .004 * m.stuck * dt;                                                          // stuck harpoons bleed it
  }
  monsterEscape() { const m = this.monster; this.say(m.sp.name + ' swims off with your line and ' + m.stuck + ' harpoon' + (m.stuck === 1 ? '' : 's') + ' in it', 'bad'); this.harpStuck = 0; this.monster = null; this.B.tow = 0; this.harp = []; }
  monsterDies() {
    const m = this.monster; this.say(m.sp.name.toUpperCase() + ' IS DEAD. Lash it alongside and tow it to the quay', 'good'); this.carcass = { sp: m.sp, name: m.sp.name, value: Math.round(m.sp.value * 2.2), len: m.sp.len }; this.B.carry = .9;
    this.monster = null; this.harpStuck = 0; this.harp = []; this.clearRod(); this.B.tow = 0;
  }
  /* ---------- HARPOONS ---------- */
  harpCap() { return this.S.harpoons + (this.S.gun ? 3 : 0); }
  canHarpoon() { const tgt = this.harpTarget(); return !!tgt && this.harpStuck < this.harpCap() && this.harpCd <= 0 && this.S.harpoons > 0; }
  harpTarget() {
    const R = this.rod; if (this.monster && R.fish === this.monster.f) { const f = R.fish; return { x: f.x, d: f.d, mon: true, f }; }
    if (R.st === 'alongside' && R.fish) return { x: R.fish.x, d: R.fish.d, f: R.fish }; return null;
  }
  throwHarpoon(by, ctx) {
    const tgt = this.harpTarget(); if (!tgt || this.S.harpoons <= 0 || this.harpStuck + this.harp.filter(h => !h.done).length >= this.harpCap()) return false; if (by === 'player' && this.harpCd > 0) return false;
    const from = (ctx || this.ctx).tip, dx = tgt.x - from.x; if (Math.abs(dx) > 60 || tgt.d > 30) { if (by === 'player') this.say(tgt.d > 30 ? 'It is too deep for a harpoon' : 'Out of range', 'warn'); return false; }
    this.harpCd = by === 'player' ? (this.S.gun ? 1.2 : 2.4) : 0; this.harpStuck += 0; this.harp.push({ x: from.x, h: from.h, tx: tgt.x, td: tgt.d, t: 0, T: .3 + Math.abs(dx) / 120, by, mon: tgt.mon, f: tgt.f, hit: this.rng() < (.72 + (this.S.gun ? .15 : 0) + (by === 'player' ? .08 : 0)) });
    if (by === 'player') this.rod.throwT = .7; return true;
  }
  stepHarpoons(dt, ctx) {
    for (const h of this.harp) { h.t += dt; if (h.t >= h.T && !h.done) { h.done = true; const m = this.monster;
      if (h.hit && (h.mon ? m && m.f === h.f : this.rod.st === 'alongside' && this.rod.fish === h.f)) {
        if (h.mon) { m.hp -= m.maxHp * (this.S.gun ? .11 : .08) * (.85 + this.rng() * .3); m.stuck++; this.harpStuck++; this.say('Harpoon strikes (' + Math.max(0, Math.round(m.hp / m.maxHp * 100)) + '%)', 'good'); this.fx.push({ k: 'hit', x: h.tx, d: h.td, t: .6 }); }
        else { this.say('Harpooned. Gaff it aboard', 'good'); this.landFish(h.f); this.rod.fish = null; this.rod.st = 'landed'; this.rod.landT = .9; }
      } else { this.say('The harpoon misses', 'warn'); this.fx.push({ k: 'splash', x: h.tx, t: .6 }); } } }
    this.harp = this.harp.filter(h => !h.done || h.t < h.T + .5);
  }
  dropRod() { const R = this.rod; if (R.st === 'fight') this.snap(); else if (R.st !== 'stowed') { if (R.fish) this.flee(R.fish); this.clearRod(); R.st = 'stowed'; } }
  summonMonster(id) {
    const R = this.rod; if (this.monster || this.carcass) return false; const x = R.from.x + (R.face || 1) * 22, f = { sp: SPECIES.find(s => !s.monster && s.rarity === 'common'), rank: rankOf('normal'), biome: bio(regionAt(x).biome), x, d: 6, dir: R.face || 1, ph: 0, st: 'hooked', len: .5, n: this.nid++ };
    R.st = 'fight'; R.fish = f; R.D = 22; R.dir = f.dir; R.stam = 1; R.T = .3; R.mode = 'pull'; R.modeT = 1; R.dive = .2; R.air = 0; R.jit = 0; return this.spawnMonster(f, id || 'ironmaw');
  }
  /* test and debug helpers */
  forceMonster(id) { const R = this.rod; if (!R.fish) return false; return this.spawnMonster(R.fish, id || 'ironmaw'); }
}
