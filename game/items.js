/* ============================================================
   PROJECT WAR · ITEMS  (no DOM, no drawing)
   Rolled gear: a base (weapon kind, armor tier, shield kind, or an accessory's trait), a rarity, and random bonus stats.
   Accessories (two slots) each carry one unique trait the sim or the run reads (double jump, triple throw damage ...).
   Drops come from chests and from elites and bosses; every player rolls their own. Numbers are PLACEHOLDER tuning.
   ============================================================ */
import { CFG } from './sim.js';

export const RARITY = [
  { k: 'common', n: 'Common', col: '#c8c2b4', mods: 0, w: 55, sell: 4 },
  { k: 'magic', n: 'Magic', col: '#6aa8ff', mods: 1, w: 28, sell: 10 },
  { k: 'rare', n: 'Rare', col: '#ffd24a', mods: 2, w: 12, sell: 25 },
  { k: 'epic', n: 'Epic', col: '#c27aff', mods: 3, w: 4, sell: 60 },
  { k: 'legendary', n: 'Legendary', col: '#ff8a3a', mods: 3, w: 1, sell: 150, boost: 1.5 },
];
export const rarityOf = k => RARITY.find(r => r.k === k) || RARITY[0];

/* bonus stats: lo..hi per roll, grown a little with the depth it dropped at (ilvl) */
export const MODS = {
  dmg: { n: 'damage', lo: 3, hi: 7, pct: true, pre: 'Keen', suf: 'of Ruin' },
  hp: { n: 'max HP', lo: 3, hi: 7, pre: 'Stout', suf: 'of the Ox' },
  sta: { n: 'stamina', lo: 5, hi: 12, pre: 'Tireless', suf: 'of the Mule' },
  spd: { n: 'move speed', lo: 2, hi: 5, pct: true, pre: 'Swift', suf: 'of the Hare' },
  regen: { n: 'stamina regen', lo: 5, hi: 12, pct: true, pre: 'Breathing', suf: 'of the Wind' },
  armor: { n: 'armor', lo: 1, hi: 3, pct: true, pre: 'Riveted', suf: 'of the Turtle' },
  gold: { n: 'gold found', lo: 4, hi: 10, pct: true, pre: 'Gilded', suf: 'of Greed' },
  xp: { n: 'XP gained', lo: 4, hi: 10, pct: true, pre: 'Wise', suf: 'of the Owl' },
};
const SLOT_MODS = { weapon: ['dmg', 'spd', 'regen', 'gold', 'xp'], armor: ['hp', 'armor', 'sta', 'regen'], shield: ['hp', 'armor', 'sta'], acc: Object.keys(MODS) };
const ilvlK = ilvl => 1 + Math.min(40, Math.max(0, ilvl | 0)) * 0.025;
const modCap = k => Math.ceil(MODS[k].hi * ilvlK(40) * 1.5);

/* accessories: one trait each. sim: read by the combat sim (p.traits); run: read by the run layer */
export const TRAITS = {
  doublejump: { n: "Cricket's Garter", d: 'Jump again in mid-air.', in: 'sim' },
  throw3: { n: "Ogre's Knuckle", d: 'Throws hit for triple damage.', in: 'sim' },
  leech: { n: 'Leech Tooth', d: 'Each kill heals 2 HP.', in: 'sim' },
  thorns: { n: 'Hedgehog Brooch', d: 'Enemies that hit you take 3 damage.', in: 'sim' },
  deadman: { n: "Dead Man's Ring", d: 'Once per run, a killing blow leaves you at 1 HP.', in: 'sim' },
  bloodpact: { n: 'Blood Pact Locket', d: '+40% damage while under 30% HP.', in: 'sim' },
  juggler: { n: "Juggler's Bell", d: 'Enemies in the air take 50% more damage.', in: 'sim' },
  freedash: { n: 'Wind Anklet', d: 'Dashing costs no stamina.', in: 'sim' },
  gambler: { n: "Gambler's Die", d: 'Kill gold comes in as nothing or double, at random.', in: 'run' },
  magpie: { n: 'Magpie Feather', d: 'Better odds of finding rare loot.', in: 'run' },
};
export const SIM_TRAITS = Object.keys(TRAITS).filter(k => TRAITS[k].in === 'sim');

export const SLOTS = ['weapon', 'armor', 'shield', 'acc1', 'acc2'];
export const slotKind = s => s === 'acc1' || s === 'acc2' ? 'acc' : s;
const SHIELD_N = { buckler: 'Buckler', heater: 'Heater shield', kite: 'Kite shield' };
const WEAPON_BASES = ['longsword', 'axe', 'mace', 'spear', 'greatsword'];
/* deeper waves open the better bases, so a lucky early drop can't skip the Smith */
const ARMOR_AT = { leather: 0, mail: 5, plate: 10 }, SHIELD_AT = { buckler: 0, heater: 5, kite: 10 };
const LEGEND = ['Gravewake', 'Mournhew', 'the Black Oath', 'Widowmaker', 'Saint Ash', 'the Last Lantern', 'Hollowcrown', 'Crowfeast'];

export function baseLabel(it) {
  if (it.slot === 'weapon') return (CFG.weapons[it.base] || { label: it.base }).label;
  if (it.slot === 'armor') return (CFG.tiers[it.base] || { label: it.base }).label;
  if (it.slot === 'shield') return SHIELD_N[it.base] || it.base;
  return (TRAITS[it.base] || { n: it.base }).n;
}
export function itemName(it) {
  const b = baseLabel(it), m = it.mods || [];
  if (it.rarity === 'legendary') return it.legend ? it.legend + ' (' + b + ')' : b;
  if (!m.length) return b;
  return (MODS[m[0].k] ? MODS[m[0].k].pre + ' ' : '') + b + (m[1] && MODS[m[1].k] ? ' ' + MODS[m[1].k].suf : '');
}
export const modText = m => '+' + m.v + (MODS[m.k].pct ? '% ' : ' ') + MODS[m.k].n;
export function itemLines(it) {
  const out = [];
  if (it.slot === 'acc' && TRAITS[it.base]) out.push(TRAITS[it.base].d);
  if (it.slot === 'weapon' && CFG.weapons[it.base]) { const c = CFG.weaponClasses[CFG.weapons[it.base].cls]; out.push((c.twoHanded ? '2H' : '1H') + ' · dmg ' + c.dmg + ' · reach ' + c.reach); }
  if (it.slot === 'armor' && CFG.tiers[it.base]) out.push(Math.round(CFG.tiers[it.base].pct * 100) + '% off hits · durability ' + CFG.tiers[it.base].dur);
  for (const m of it.mods || []) if (MODS[m.k]) out.push(modText(m));
  return out;
}
export const sellValue = it => Math.round(rarityOf(it.rarity).sell * (1 + 0.04 * Math.min(40, it.ilvl || 0)));

function pickW(rng, list) { let t = 0; for (const x of list) t += x.w; let r = rng() * t; for (const x of list) { r -= x.w; if (r <= 0) return x; } return list[list.length - 1]; }
/* one roll. ilvl: the wave it dropped at. luck: 0..1 shifts the odds toward rarer (Magpie Feather, bosses). slot: force a kind */
export function rollItem(rng, ilvl, opt) {
  opt = opt || {}; const luck = opt.luck || 0, lv = Math.max(1, ilvl | 0);
  const slot = opt.slot || pickW(rng, [{ k: 'weapon', w: 30 }, { k: 'armor', w: 25 }, { k: 'shield', w: 15 }, { k: 'acc', w: 18 }]).k;
  const up = 1 + lv * 0.04 + luck * 2;
  const rar = pickW(rng, RARITY.map((r, i) => ({ r, w: i === 0 ? r.w : r.w * up }))).r;
  let base;
  if (slot === 'weapon') base = WEAPON_BASES[Math.floor(rng() * WEAPON_BASES.length)];
  else if (slot === 'armor') { const ok = Object.keys(ARMOR_AT).filter(k => lv >= ARMOR_AT[k]); base = ok[Math.floor(rng() * ok.length)]; }
  else if (slot === 'shield') { const ok = Object.keys(SHIELD_AT).filter(k => lv >= SHIELD_AT[k]); base = ok[Math.floor(rng() * ok.length)]; }
  else { const ks = Object.keys(TRAITS); base = ks[Math.floor(rng() * ks.length)]; }
  const pool = SLOT_MODS[slot].slice(), mods = [], boost = rar.boost || 1;
  for (let i = 0; i < rar.mods && pool.length; i++) {
    const k = pool.splice(Math.floor(rng() * pool.length), 1)[0], M = MODS[k];
    mods.push({ k, v: Math.max(1, Math.round((M.lo + rng() * (M.hi - M.lo)) * ilvlK(lv) * boost)) });
  }
  const it = { slot, base, rarity: rar.k, ilvl: lv, mods };
  if (rar.k === 'legendary') it.legend = LEGEND[Math.floor(rng() * LEGEND.length)];
  return it;
}

/* an item from the network or an old save: keep only what is valid, bounded; null if it isn't an item */
export function cleanItem(o) {
  if (!o || typeof o !== 'object') return null;
  const slot = ['weapon', 'armor', 'shield', 'acc'].includes(o.slot) ? o.slot : null; if (!slot) return null;
  const okBase = slot === 'weapon' ? WEAPON_BASES.includes(o.base) : slot === 'armor' ? o.base in ARMOR_AT : slot === 'shield' ? o.base in SHIELD_AT : o.base in TRAITS;
  if (!okBase) return null;
  const rar = rarityOf(o.rarity), seen = new Set(), mods = [];
  for (const m of (Array.isArray(o.mods) ? o.mods : []).slice(0, rar.mods)) {
    if (!m || !MODS[m.k] || seen.has(m.k) || !SLOT_MODS[slot].includes(m.k)) continue; seen.add(m.k);
    const v = Math.floor(+m.v); if (!(v >= 1)) continue; mods.push({ k: m.k, v: Math.min(modCap(m.k), v) });
  }
  const it = { slot, base: o.base, rarity: rar.k, ilvl: Math.max(1, Math.min(500, Math.floor(+o.ilvl) || 1)), mods };
  if (o.iid != null) it.iid = Math.max(0, Math.floor(+o.iid) || 0);
  if (rar.k === 'legendary' && LEGEND.includes(o.legend)) it.legend = o.legend;
  return it;
}

/* what a set of equipped items adds up to */
export function sumItems(items) {
  const s = { dmg: 0, hp: 0, sta: 0, spd: 0, regen: 0, armor: 0, gold: 0, xp: 0, traits: [] };
  for (const it of items) {
    for (const m of it.mods || []) if (m.k in s) s[m.k] += m.v;
    if (it.slot === 'acc' && TRAITS[it.base] && !s.traits.includes(it.base)) s.traits.push(it.base);
  }
  return s;
}
