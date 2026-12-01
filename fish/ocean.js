/* ============================================================
   OCEAN: the sea, the sky and the boat on it. No DOM, no drawing; deterministic from a seed.
   The world is a line out from port: x in metres (0 = the harbour wall). Side view: waves move along x.
   - waves: four travelling sines whose size follows the sea state
   - weather: a Markov chain of sea states, with a forecast the radio can read
   - day and night: one day = DAY seconds
   - seabed and biomes by distance from port
   - boat: throttle, drag, wind and current, heave and pitch on the waves, deck wash, bilge, slams, fuel, lightning
   Numbers are PLACEHOLDER tuning.
   ============================================================ */
import { boatStats } from './boatdata.js';
import { makeRng } from '../game/sim.js';

export const DAY = 720;                                                     // seconds per in-game day
export const SEA = {
  calm: { n: 'Calm', amp: .25, wind: 2, rain: 0, fog: .05, bolt: 0 },
  breezy: { n: 'Breezy', amp: .6, wind: 7, rain: 0, fog: 0, bolt: 0 },
  rough: { n: 'Rough', amp: 1.3, wind: 14, rain: .3, fog: .1, bolt: 0 },
  storm: { n: 'Storm', amp: 2.6, wind: 24, rain: .8, fog: .2, bolt: .08 },
  tempest: { n: 'Tempest', amp: 4.2, wind: 34, rain: 1, fog: .3, bolt: .25 },
  fog: { n: 'Fog bank', amp: .3, wind: 1, rain: 0, fog: .85, bolt: 0 },
};
const NEXT = { calm: { calm: 3, breezy: 3, fog: 1 }, breezy: { calm: 2, breezy: 2, rough: 2, fog: .5 }, rough: { breezy: 2, rough: 1.5, storm: 1.5 },
  storm: { rough: 2, storm: 1, tempest: .6 }, tempest: { storm: 2, tempest: .3 }, fog: { calm: 2, fog: 1, breezy: 1 } };
/* the line out from port */
export const REGIONS = [                                                   // the seabed drops away fast: deep water is a short run from port
  { x0: 0, x1: 40, biome: 'harbour', n: 'Harbour', d0: 5, d1: 14 },
  { x0: 40, x1: 140, biome: 'shallows', n: 'Sunlit Shallows', d0: 14, d1: 55 },
  { x0: 140, x1: 380, biome: 'kelp', n: 'Kelp Forest', d0: 55, d1: 190 },
  { x0: 380, x1: 900, biome: 'open', n: 'Open Sea', d0: 190, d1: 900 },
  { x0: 900, x1: 1200, biome: 'wreck', n: 'Drowned Wreck', d0: 700, d1: 820 },
  { x0: 1200, x1: 2400, biome: 'abyss', n: 'The Deep', d0: 1200, d1: 5000 },
];
export const WORLD_END = 2400;
export const regionAt = x => REGIONS.find(r => x >= r.x0 && x < r.x1) || REGIONS[REGIONS.length - 1];
export function seabed(x) {                                                 // depth in metres below the surface
  const r = regionAt(Math.max(0, Math.min(WORLD_END - 1, x))), u = (x - r.x0) / (r.x1 - r.x0), s = u * u * (3 - 2 * u);
  return r.d0 + (r.d1 - r.d0) * s + Math.sin(x * .05) * Math.min(3, r.d0 * .1) + Math.sin(x * .013 + 1) * Math.min(8, r.d0 * .15);
}

export class Ocean {
  constructor(seed) {
    this.rng = makeRng((seed >>> 0) || 1); this.t = 0; this.tod = .3;      // 0 midnight, .25 dawn, .5 noon, .75 dusk
    this.sea = 'calm'; this.amp = SEA.calm.amp; this.wind = SEA.calm.wind; this.rain = 0; this.fog = SEA.calm.fog; this.windDir = 1;
    this.next = 'breezy'; this.change = 120; this.flash = 0; this.bolts = []; this.events = [];
    const R = this.rng; this.waves = [0, 1, 2, 3].map(i => { const k = [.08, .14, .23, .41][i]; return { k, w: Math.sqrt(9.81 * k), ph: R() * 6.28, a: [1, .5, .28, .12][i] }; });
  }
  height(x) { let h = 0; for (const W of this.waves) h += W.a * Math.sin(W.k * x - this.windDir * W.w * this.t + W.ph); return h * this.amp; }
  slope(x) { return (this.height(x + .5) - this.height(x - .5)); }
  light() { const d = Math.cos((this.tod - .5) * Math.PI * 2); return Math.max(.08, Math.min(1, .55 + d * .6)) * (1 - this.fog * .3) * (1 - this.rain * .25); }
  setSea(k) { if (!SEA[k]) return; this.sea = k; this.change = 90 + this.rng() * 90; this.next = this.pickNext(k); }
  pickNext(k) { const w = NEXT[k], tot = Object.values(w).reduce((a, b) => a + b, 0); let r = this.rng() * tot; for (const [n, v] of Object.entries(w)) { r -= v; if (r <= 0) return n; } return k; }
  forecast() { return { next: this.next, inS: Math.max(0, Math.round(this.change)) }; }
  step(dt, focusX) {
    this.t += dt; this.tod = (this.tod + dt / DAY) % 1; this.events.length = 0;
    this.change -= dt; if (this.change <= 0) { this.sea = this.next; this.change = 90 + this.rng() * 90; this.next = this.pickNext(this.sea); this.events.push({ t: 'weather', sea: this.sea }); }
    const S = SEA[this.sea], k = Math.min(1, dt / 20);                    // the sea takes ~20 s to build or settle
    this.amp += (S.amp - this.amp) * k; this.wind += (S.wind - this.wind) * k; this.rain += (S.rain - this.rain) * k; this.fog += (S.fog - this.fog) * k;
    this.flash = Math.max(0, this.flash - dt * 3);
    if (S.bolt && this.rng() < S.bolt * dt) { const x = (focusX || 0) + (this.rng() - .5) * 120; this.bolts.push({ x, t: .35 }); this.flash = 1; this.events.push({ t: 'bolt', x }); }
    for (const b of this.bolts) b.t -= dt; this.bolts = this.bolts.filter(b => b.t > 0);
  }
}

export class Boat {
  constructor(build) { this.build = build; this.stats = boatStats(build); this.x = 20; this.vx = 0; this.throttle = 0; this.fuel = this.stats.fuel; this.hp = this.stats.hp;
    this.tow = 0; this.carry = 0; this.bilge = 0; this.heave = 0; this.pitch = 0; this.vh = 0; this.vp = 0; this.wash = 0; this.swamped = false; this.log = []; }
  place(x) { this.x = x; this.vx = 0; this.vh = this.vp = 0; this.heave = this.pitch = 0; this.slamCd = 2; }
  refit(build) { const f = this.fuel / this.stats.fuel, h = this.hp / this.stats.hp; this.build = build; this.stats = boatStats(build); this.fuel = this.stats.fuel * f; this.hp = this.stats.hp * h; }
  step(dt, O) {
    const S = this.stats, L = S.len, R = O.rng;
    /* drive */
    const can = this.fuel > 0 && !this.swamped, thr = can ? this.throttle : 0;
    const drag = S.accel / (S.speed * S.speed);                         // top speed where thrust = drag
    const wind = O.windDir * O.wind * .0025, cur = Math.sin(this.x * .002 + O.t * .01) * .008;      // a calm boat drifts a little, a gale pushes it
    this.vx += (thr * S.accel * (thr < 0 ? .5 : 1) - drag * (1 + this.carry) * this.vx * Math.abs(this.vx) + wind + cur + this.tow) * dt;   // tow: a monster pulling the line; carry: a carcass lashed alongside drags
    this.x += this.vx * dt; if (this.x < 4) { this.x = 4; this.vx = Math.max(0, this.vx); } if (this.x > WORLD_END - 5) { this.x = WORLD_END - 5; this.vx = Math.min(0, this.vx); }
    this.fuel = Math.max(0, this.fuel - Math.abs(thr) * S.fuelUse * dt * .05);
    /* ride the waves: heave and pitch spring toward the water under the bow and stern; heavier, steadier hulls lag and soften */
    const hs = O.height(this.x - L * .4), hb = O.height(this.x + L * .4), hc = O.height(this.x), tH = (hs + hb + hc * 2) / 4, tP = Math.atan2(hb - hs, L * .8) / Math.sqrt(S.stability);
    const kk = 30 / S.stability, cc = 8 / Math.sqrt(S.stability);
    this.vh += ((tH - this.heave) * kk - this.vh * cc) * dt; this.heave += this.vh * dt;
    const prevVp = this.vp; this.vp += ((tP - this.pitch) * kk - this.vp * cc) * dt; this.pitch = Math.max(-.55, Math.min(.55, this.pitch + this.vp * dt));
    /* green water over the rail when the bow digs in or the sea runs higher than the freeboard */
    const over = Math.max(0, Math.abs(this.pitch) - .12 * S.stability) * 6 + Math.max(0, O.amp - 1.6 * S.stability) * .25;
    this.wash = over; if (over > 0) { this.bilge += over * dt * .015; if (R() < over * dt * .5) this.log.push('Water over the rail.'); }
    this.bilge = Math.max(0, this.bilge - dt * .004);                    // the old hand pump, slowly
    if (this.bilge >= 1 && !this.swamped) { this.swamped = true; this.log.push('Swamped. The engine is under water.'); }
    if (this.swamped && this.bilge < .6) this.swamped = false;
    /* slamming into steep seas hurts the hull; plating absorbs some */
    const slam = Math.abs(this.vp - prevVp) / Math.max(dt, 1e-3);
    this.slamCd = Math.max(0, (this.slamCd || 0) - dt);
    if (slam > 2.2 && this.slamCd <= 0) { const d = Math.min(25, (slam - 2.2) * .8) * (1 - S.armor); this.hp = Math.max(0, this.hp - d); this.slamCd = .8; if (d > 2) this.log.push('The hull slams: -' + Math.round(d)); }
    for (const e of O.events) if (e.t === 'bolt' && Math.abs(e.x - this.x) < L * .6 && R() < .35) { const d = 12 * (1 - S.armor * .5); this.hp = Math.max(0, this.hp - d); this.log.push('Lightning hits the mast: -' + Math.round(d)); }
  }
  pump(dt) { this.bilge = Math.max(0, this.bilge - dt * .05); }           // a crew member on the pump
  get knots() { return Math.abs(this.vx) * 1.944; }
}
