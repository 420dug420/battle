/* ============================================================
   PROJECT WAR · RUN LAYER  (no DOM, no drawing)
   The camp, the profile (gold, level, attributes, gear, skills, hirelings), the wave run, the exit vote every 5 waves,
   style rank. It sits on top of the combat sim: it reads what the sim reports (sim.feed) and steers it with commands.
   Every number marked PLACEHOLDER is a tuning guess, not design.
   ============================================================ */
import { CFG, applyCmd, hash32, makeRng } from './sim.js';
import { rollItem, cleanItem, sumItems, sellValue, itemName, rarityOf, slotKind, SLOTS, SIM_TRAITS } from './items.js';

export const ATTRS = ['str', 'dex', 'agi', 'int', 'con', 'wis', 'ldr', 'chr', 'san'];
// What each attribute does right now. STR to LDR are first guesses; INT and WIS are kept for magic; SAN is still the old placeholder.
export const ATTR_INFO = {
  str: { n: 'STR', d: 'More damage on every swing, throw and slam.' },
  dex: { n: 'DEX', d: 'Faster swings.' },
  agi: { n: 'AGI', d: 'Faster walking and dashing, quicker stamina regen.' },
  int: { n: 'INT', d: 'Kept for magic. No effect yet.' },
  con: { n: 'CON', d: 'More max HP and max stamina.' },
  wis: { n: 'WIS', d: 'Kept for magic. No effect yet.' },
  ldr: { n: 'LDR', d: 'More hireling slots and stronger hirelings.' },
  chr: { n: 'CHR', d: 'Cheaper hirelings.' },
  san: { n: 'SAN', d: 'Placeholder. No effect on you yet.' },
};

export const RUNCFG = {
  base: 5, pointsPerLevel: 1, startGold: 30, chainBase: 2,
  str: { dmg: 0.06 }, agi: { speed: 0.02, regen: 0.04 }, con: { hp: 4, stamina: 5 }, ldr: { perSlot: 3, strength: 0.03 }, chr: { discount: 0.02, maxDiscount: 0.5 },
  maxHirelings: 3,
  xp: { base: 20, growth: 1.35, kill: { fodder: 2, soldier: 4, tank: 9, elite: 25, knight: 45, general: 120 }, wave: 5 },
  chest: { every: 2, gold: 6, var: 0.4 },      // a locked chest is left on the field after every 2nd wave; Motley the thief opens it for about 6 x wave gold each
  gold: { kill: { fodder: 1, soldier: 2, tank: 5, elite: 14, knight: 30, general: 90 }, wave: 3, early: 1, earlyUntil: 5 },     // wave bonus is gold x wave number; the first 5 waves pay 1 x wave
  exitEvery: 5, deepBonus: 0.25,                       // leaving at wave 5, 10, 15 ... pays 1 + 0.25 per stage after the first
  waveHp: 0.06, between: 2.5, spawnGap: 0.45, maxAlive: 8, maxAlivePerWave: 1, healBetween: 0.25,
  use: { threshold: 60, cap: 5 },                      // each 60 uses of an attribute's kind of action grows it by 1, up to +5 (the hybrid growth)
  rank: { names: ['D', 'C', 'B', 'A', 'S'], at: [0, 20, 40, 65, 90], gain: 4, repeat: -6, decay: 6, idle: 3, goldMult: 0.1, dmgBonus: 0.05 },
  bag: 30,                                             // items carried; a drop into a full bag is sold at once
  loot: { chest: 1, kill: { tank: 0.06, elite: 0.3, knight: 0.6, general: 1 }, bossLuck: 0.5, magpie: 0.35 },   // drop chance per player; bosses roll luckier
  hire: { fee: { leather: 40, mail: 100, plate: 240 }, hp: { leather: 18, mail: 24, plate: 32 }, xpPerLevel: 5, levelBonus: 0.1 },
};

/* ---------- profile ---------- */
export function newProfile(name) {
  return {
    v: 1, created: false, look: null, model: null, bestRank: 0, firstSeen: 0, name: name || 'Baron', gold: RUNCFG.startGold, xp: 0, level: 1, points: 0,
    attrs: Object.fromEntries(ATTRS.map(a => [a, RUNCFG.base])), grown: { str: 0, dex: 0, agi: 0, con: 0 }, use: { str: 0, dex: 0, agi: 0, con: 0 },
    weapon: 'longsword', armor: 'leather', shield: null, actives: [null, null], owned: { weapons: ['longsword'], armor: ['leather'], shields: [], skills: [], actives: [] }, skills: [],
    items: [], eqi: { weapon: null, armor: null, shield: null, acc1: null, acc2: null }, nextIid: 1,
    upgrades: { hp: 0, stamina: 0, damage: 0, slots: 0, chain: 0 }, styles: { owned: ['cut', 'chop'], chain: ['cut', 'chop'], roles: { heavy: null, dash: null, counter: null, jump: null } }, hirelings: [], nextHid: 1, runs: 0, best: 0,
  };
}
export const toJSON = p => JSON.stringify(p);
/* what other players see in the Book of Swords: no inventory, gold or gear lists */
export function publicProfile(p) {
  const m = p.model || { look: p.look || null, tier: p.armor, weapon: p.weapon, shield: p.shield || null };
  return { name: p.name, level: p.level, model: m, attrs: Object.fromEntries(ATTRS.map(a => [a, attr(p, a)])), runs: p.runs || 0, best: p.best || 0, bestRank: p.bestRank || 0, weapon: p.weapon, firstSeen: p.firstSeen || 0 };
}
export function fromJSON(txt) {
  try {
    const o = JSON.parse(txt); if (!o || o.v !== 1) return null; const d = newProfile(), p = Object.assign(d, o); if (o.created == null) p.created = true; if (!p.owned.shields) p.owned.shields = []; if (!p.owned.actives) p.owned.actives = []; if (!Array.isArray(p.actives)) p.actives = [null, null]; p.upgrades.chain = Math.min(CHAIN_UNLOCKS.length, p.upgrades.chain || 0); if (p.shield === undefined) p.shield = null;      // saves from before character creation count as made
    p.upgrades = Object.assign({}, newProfile().upgrades, o.upgrades || {}); p.styles = Object.assign({}, newProfile().styles, o.styles || {}); p.styles.roles = Object.assign({}, newProfile().styles.roles, p.styles.roles || {});
    p.items = (Array.isArray(p.items) ? p.items : []).map(cleanItem).filter(Boolean).slice(0, RUNCFG.bag); p.items.forEach(it => { if (!it.iid) it.iid = 0; });
    p.nextIid = Math.max(p.nextIid | 0, 1, ...p.items.map(it => it.iid + 1)); p.items.forEach(it => { if (!it.iid) it.iid = p.nextIid++; });
    p.eqi = Object.assign({}, newProfile().eqi, o.eqi || {}); for (const k of SLOTS) if (!p.items.some(it => it.iid === p.eqi[k])) p.eqi[k] = null;
    return p;
  } catch (e) { return null; }
}

export const xpNeed = level => Math.round(RUNCFG.xp.base * Math.pow(RUNCFG.xp.growth, level - 1));
export function addXp(p, n) {                          // returns the number of levels gained
  p.xp += n; let up = 0;
  while (p.xp >= xpNeed(p.level)) { p.xp -= xpNeed(p.level); p.level++; p.points += RUNCFG.pointsPerLevel; up++; }
  return up;
}
export const attr = (p, a) => p.attrs[a] + (p.grown[a] || 0);
export function spendPoint(p, a) { if (p.points <= 0 || !(a in p.attrs)) return false; p.attrs[a]++; p.points--; return true; }

/* everything the sim needs to know about you, from the profile */
export function derive(p) {
  const R = RUNCFG, b = R.base, A = a => attr(p, a);
  const ldr = A('ldr'), chr = A('chr'), I = sumItems(equippedItems(p));
  return {
    dmgMult: (1 + R.str.dmg * (A('str') - b)) * (1 + 0.05 * p.upgrades.damage) * (1 + I.dmg / 100),
    armorAdd: I.armor / 100, goldF: 1 + I.gold / 100, xpF: 1 + I.xp / 100, traits: I.traits,
    dex: A('dex'),
    spdMult: (1 + R.agi.speed * (A('agi') - b)) * (1 + I.spd / 100), regenMult: (1 + R.agi.regen * (A('agi') - b)) * (1 + I.regen / 100),
    maxHp: CFG.player.hp + R.con.hp * (A('con') - b) + 4 * p.upgrades.hp + I.hp,
    staminaMax: CFG.stamina.max + R.con.stamina * (A('con') - b) + 10 * p.upgrades.stamina + I.sta,
    hireCap: Math.min(R.maxHirelings, 1 + Math.max(0, Math.floor((ldr - b) / R.ldr.perSlot))),
    hireStrength: 1 + R.ldr.strength * (ldr - b),
    hireDiscount: Math.min(R.chr.maxDiscount, Math.max(0, R.chr.discount * (chr - b))),
    skillSlots: 1 + p.upgrades.slots, chainSlots: RUNCFG.chainBase + (p.level >= CHAIN_FREE_AT ? 1 : 0) + Math.min(CHAIN_UNLOCKS.length, p.upgrades.chain || 0),
  };
}

/* use-growth: the action just taken trains one attribute a little */
export function trainFromUse(p, kind) {
  const a = ({ heavy: 'str', throw: 'str', slam: 'str', strike: 'str', light: 'dex', counter: 'dex', dash: 'agi', jump: 'agi', hurt: 'con' })[kind]; if (!a) return false;
  p.use[a]++;
  if (p.use[a] >= RUNCFG.use.threshold) { p.use[a] = 0; if ((p.grown[a] || 0) < RUNCFG.use.cap) { p.grown[a] = (p.grown[a] || 0) + 1; return a; } }
  return false;
}

/* ---------- shop ---------- */
export const WEAPON_PRICE = { longsword: 0, greatsword: 120, axe: 60, mace: 60, spear: 90 };
export const ARMOR_PRICE = { leather: 0, mail: 150, plate: 400 };
/* shields: held up with the block key (no parry with a shield); attacking with it raised is a shield slam. One-handed weapons only.
   cost: stamina per blocked hit (x the base); heavy: also stops heavy attacks (at double cost); spd: walking speed with it raised; slam/stun: the slam's damage and stagger */
/* active skills: bought at the Trainer, two can be equipped (E and R) */
export const ACTIVES = {
  charge: { n: 'Charge', price: 250, d: 'Rush forward, knocking down and hurting whoever is in the way. 8 s cooldown.' },
  secondwind: { n: 'Second wind', price: 200, d: 'Get your breath back: full stamina and a quarter of your health. 30 s cooldown.' },
  whirlwind: { n: 'Whirlwind', price: 300, d: 'Spin with the blade out, hitting everyone close on both sides twice. 10 s cooldown.' },
  hook: { n: 'Grapple hook', price: 350, d: 'Throw a spear on a rope; the first enemy in your lane is hauled to your feet, stunned. 9 s cooldown.' },
};
export const SHIELDS = {
  buckler: { n: 'Buckler', price: 80, cost: 0.8, heavy: false, spd: 0.7, slam: 3, stun: 0.5, d: 'Light. Blocks normal hits, not heavies. Quick on your feet.' },
  heater: { n: 'Heater shield', price: 220, cost: 0.6, heavy: true, spd: 0.55, slam: 4, stun: 0.7, d: 'Stops heavies too (at double stamina).' },
  kite: { n: 'Kite shield', price: 420, cost: 0.45, heavy: true, spd: 0.45, slam: 5, stun: 0.9, d: 'Cheapest blocks and the hardest slam. Slow with it raised.' },
};
export const SKILLS = {
  riposte: { n: 'Riposte', d: 'A clash makes no bounce; you counter-swing at once.', price: 100 },
  shove: { n: 'Shove', d: 'A clash shoves the enemy far and stuns it, so you can grab it.', price: 100 },
  multi: { n: 'Multi-clash', d: 'One swing can clash with up to four enemy swings at once.', price: 250 },
};
export const UPGRADES = { hp: { n: 'Toughness', d: '+4 max HP per rank.', base: 40, max: 10 }, stamina: { n: 'Endurance', d: '+10 max stamina per rank.', base: 40, max: 10 },
  damage: { n: 'Whetstone', d: '+5% damage per rank.', base: 60, max: 10 }, slots: { n: 'Skill slot', d: 'Equip one more skill.', base: 150, max: 2 },
  chain: { n: 'Combo slot', d: 'One more attack in your light-attack chain.', base: 0, max: 3, hidden: true } };     // bought at the Style station: see CHAIN_UNLOCKS
/* combo chain: 2 slots to start, a 3rd free at level 3, then 2 more bought at milestone levels (5 at most) */
export const CHAIN_FREE_AT = 3;
export const CHAIN_UNLOCKS = [{ level: 12, price: 1500 }, { level: 20, price: 3500 }];
export const nextChainUnlock = p => CHAIN_UNLOCKS[Math.min(CHAIN_UNLOCKS.length, p.upgrades.chain || 0)] || null;
export const upgradePrice = (p, k) => Math.round(UPGRADES[k].base * Math.pow(1.6, p.upgrades[k]));
function pay(p, n) { if (p.gold < n) return { ok: false, why: 'Not enough gold.' }; p.gold -= n; return { ok: true }; }
export function buy(p, kind, key) {
  if (kind === 'weapon') { if (p.owned.weapons.includes(key)) return { ok: false, why: 'Already owned.' }; const r = pay(p, WEAPON_PRICE[key]); if (r.ok) p.owned.weapons.push(key); return r; }
  if (kind === 'armor') { if (p.owned.armor.includes(key)) return { ok: false, why: 'Already owned.' }; const r = pay(p, ARMOR_PRICE[key]); if (r.ok) p.owned.armor.push(key); return r; }
  if (kind === 'active') { if (!ACTIVES[key]) return { ok: false, why: 'No such skill.' }; if (p.owned.actives.includes(key)) return { ok: false, why: 'Already learned.' }; const r = pay(p, ACTIVES[key].price); if (r.ok) { p.owned.actives.push(key); const i = p.actives.indexOf(null); if (i >= 0) p.actives[i] = key; } return r; }
  if (kind === 'shield') { if (!SHIELDS[key]) return { ok: false, why: 'No such shield.' }; if (p.owned.shields.includes(key)) return { ok: false, why: 'Already owned.' }; const r = pay(p, SHIELDS[key].price); if (r.ok) p.owned.shields.push(key); return r; }
  if (kind === 'skill') { if (p.owned.skills.includes(key)) return { ok: false, why: 'Already learned.' }; const r = pay(p, SKILLS[key].price); if (r.ok) p.owned.skills.push(key); return r; }
  if (kind === 'chainslot') { const u = nextChainUnlock(p); if (!u) return { ok: false, why: 'All combo slots you can buy are open.' }; if (p.level < u.level) return { ok: false, why: 'Reach level ' + u.level + ' first.' }; const r = pay(p, u.price); if (r.ok) p.upgrades.chain = (p.upgrades.chain || 0) + 1; return r; }
  if (kind === 'upgrade') { if (UPGRADES[key] && UPGRADES[key].hidden) return { ok: false, why: 'Not sold here.' }; if (p.upgrades[key] >= UPGRADES[key].max) return { ok: false, why: 'Maxed.' }; const r = pay(p, upgradePrice(p, key)); if (r.ok) p.upgrades[key]++; return r; }
  return { ok: false, why: 'Unknown item.' };
}
export const equipWeapon = (p, k) => p.owned.weapons.includes(k) ? (p.weapon = k, p.eqi.weapon = null, true) : false;
export const equipArmor = (p, k) => p.owned.armor.includes(k) ? (p.armor = k, p.eqi.armor = null, true) : false;
export function equipActive(p, slot, k) { slot = slot | 0; if (slot < 0 || slot > 1) return false; if (!k || k === 'none') { p.actives[slot] = null; return true; } if (!p.owned.actives.includes(k)) return false; const o = p.actives.indexOf(k); if (o >= 0) p.actives[o] = p.actives[slot]; p.actives[slot] = k; return true; }
export const equipShield = (p, k) => (!k || k === 'none') ? (p.shield = null, p.eqi.shield = null, true) : p.owned.shields.includes(k) ? (p.shield = k, p.eqi.shield = null, true) : false;

/* ---------- items: rolled gear in the bag (RUNCFG.bag at most) and the five item slots ---------- */
export const itemById = (p, iid) => (p.items || []).find(it => it.iid === iid) || null;
/* the items that count: a weapon, armor or shield item only while it is the one in hand (the base still matches) */
export function equippedItems(p) {
  const out = [], e = p.eqi || {};
  for (const s of SLOTS) {
    const it = e[s] != null && itemById(p, e[s]); if (!it) continue;
    if ((s === 'weapon' && p.weapon !== it.base) || (s === 'armor' && p.armor !== it.base) || (s === 'shield' && (p.shield !== it.base || twoHanded(p.weapon)))) continue;
    out.push(it);
  }
  return out;
}
export function addItem(p, it) {                     // into the bag; a full bag sells it on the spot. returns 'bag' or the gold it sold for
  if (p.items.length >= RUNCFG.bag) { const g = sellValue(it); p.gold += g; return g; }
  p.items.push(Object.assign({}, it, { iid: p.nextIid++ })); return 'bag';
}
export function equipItem(p, iid, slot) {
  const it = itemById(p, iid); if (!it) return { ok: false, why: 'No such item.' };
  if (it.slot === 'acc') { slot = slot === 'acc1' || slot === 'acc2' ? slot : (p.eqi.acc1 == null ? 'acc1' : p.eqi.acc2 == null ? 'acc2' : 'acc1'); const o = slot === 'acc1' ? 'acc2' : 'acc1'; if (p.eqi[o] === iid) p.eqi[o] = null; p.eqi[slot] = iid; return { ok: true }; }
  if (it.slot === 'weapon') { p.weapon = it.base; p.eqi.weapon = iid; return { ok: true }; }
  if (it.slot === 'armor') { p.armor = it.base; p.eqi.armor = iid; return { ok: true }; }
  if (it.slot === 'shield') { if (twoHanded(p.weapon)) return { ok: false, why: 'A two-handed weapon leaves no hand for a shield.' }; p.shield = it.base; p.eqi.shield = iid; return { ok: true }; }
  return { ok: false, why: 'Cannot equip that.' };
}
export function unequipSlot(p, slot) { if (!(slot in p.eqi)) return false; const it = itemById(p, p.eqi[slot]); p.eqi[slot] = null; if (it && slot === 'shield') p.shield = null; return true; }
export function sellItem(p, iid) {
  const it = itemById(p, iid); if (!it) return { ok: false, why: 'No such item.' };
  for (const s of SLOTS) if (p.eqi[s] === iid) unequipSlot(p, s);
  p.items = p.items.filter(x => x !== it); const g = sellValue(it); p.gold += g; return { ok: true, gold: g };
}
export const twoHanded = w => !!(CFG.weapons[w] && CFG.weaponClasses[CFG.weapons[w].cls].twoHanded);
/* ---------- styles: attack animations, the combo chain, and the heavy / dash / counter / jump attacks ---------- */
export const STYLE_PRICE = { cut: 0, chop: 0, attack2: 40, lunge: 60 }, STYLE_PRICE_CUSTOM = 80;          // PLACEHOLDER
export const stylePrice = id => id in STYLE_PRICE ? STYLE_PRICE[id] : STYLE_PRICE_CUSTOM;
export const ROLES = { heavy: 'Heavy attack (right click)', dash: 'Dash attack', counter: 'Counter (after a parry)', jump: 'Jump attack' };
export const styleFits = (st, hands) => !st.hands || st.hands === hands;
export function learnStyle(p, id, all) {
  if (p.styles.owned.includes(id)) return { ok: false, why: 'Already learned.' };
  if (!all.some(s => s.id === id)) return { ok: false, why: 'Unknown style.' };
  const r = pay(p, stylePrice(id)); if (r.ok) p.styles.owned.push(id); return r;
}
export function setChain(p, i, id) {
  const n = derive(p).chainSlots; if (i < 0 || i >= n) return { ok: false, why: 'That slot is locked.' };
  if (id && !p.styles.owned.includes(id)) return { ok: false, why: 'Not learned.' };
  while (p.styles.chain.length < n) p.styles.chain.push(null);
  p.styles.chain[i] = id || null; return { ok: true };
}
export function setRole(p, role, id) {
  if (!(role in ROLES)) return { ok: false, why: 'Unknown role.' };
  if (id && !p.styles.owned.includes(id)) return { ok: false, why: 'Not learned.' };
  p.styles.roles[role] = id || null; return { ok: true };
}
/* a build's styles turned into what plays: the chain that fits the weapon's hands (never empty) and the role attacks that fit */
export function resolveStyles(styles, all, hands) {
  const ok = id => { const st = id && all.find(x => x.id === id); return st && styleFits(st, hands) ? id : null; };
  const chain = (styles.chain || []).map(ok).filter(Boolean), roles = {};
  for (const r in ROLES) { const id = ok(styles.roles && styles.roles[r]); if (id) roles[r] = id; }
  return { chain: chain.length ? chain : ['cut'], roles };
}
export function chainFor(p, all, hands) {            // equipped chain ids that fit the weapon's hands, in order; never empty
  const out = [], n = derive(p).chainSlots;
  for (const id of p.styles.chain.slice(0, n)) { const st = all.find(s => s.id === id); if (st && p.styles.owned.includes(id) && styleFits(st, hands)) out.push(id); }
  return out.length ? out : ['cut'];
}
export function toggleSkill(p, k) {
  if (!p.owned.skills.includes(k)) return { ok: false, why: 'Not learned.' };
  if (p.skills.includes(k)) { p.skills = p.skills.filter(x => x !== k); return { ok: true }; }
  if (p.skills.length >= derive(p).skillSlots) return { ok: false, why: 'No free skill slot.' };
  p.skills.push(k); return { ok: true };
}

/* ---------- hire board: the same faces all week, a new batch after each run ---------- */
const NAMES = ['Aldric', 'Bram', 'Cedric', 'Dunstan', 'Edda', 'Fenn', 'Garrick', 'Hild', 'Ivo', 'Jorun', 'Kell', 'Lothar', 'Maren', 'Osk', 'Perrin', 'Rolf', 'Sigrid', 'Tam', 'Ulf', 'Wulf'];
const HIRE_WEAPONS = ['longsword', 'axe', 'mace', 'spear', 'greatsword'];
export function recruits(p, seed) {
  const r = makeRng(hash32(seed || 1, p.runs + 17)), d = derive(p), out = [];
  for (let i = 0; i < 4; i++) {
    const tier = i === 3 ? 'plate' : i === 2 ? 'mail' : 'leather', w = HIRE_WEAPONS[Math.floor(r() * HIRE_WEAPONS.length)];
    out.push({ rid: i, name: NAMES[Math.floor(r() * NAMES.length)], tier, weapon: w, hp: RUNCFG.hire.hp[tier], fee: Math.round(RUNCFG.hire.fee[tier] * (1 - d.hireDiscount)) });
  }
  return out;
}
export function hire(p, rec) {
  const d = derive(p);
  if (p.hirelings.length >= d.hireCap) return { ok: false, why: 'No free slot (LDR raises it).' };
  const r = pay(p, rec.fee); if (!r.ok) return r;
  p.hirelings.push({ hid: p.nextHid++, name: rec.name, tier: rec.tier, weapon: rec.weapon, hp: rec.hp, level: 1, xp: 0 }); return { ok: true };
}
export const dismiss = (p, hid) => { p.hirelings = p.hirelings.filter(h => h.hid !== hid); };
export function hirelingXp(h, n) { h.xp += n; let up = 0; while (h.xp >= RUNCFG.hire.xpPerLevel * h.level) { h.xp -= RUNCFG.hire.xpPerLevel * h.level; h.level++; up++; } return up; }
export const allySpec = (h, p) => { const d = derive(p), s = d.hireStrength * (1 + RUNCFG.hire.levelBonus * (h.level - 1)); return { hid: h.hid, name: h.name, tier: h.tier, weapon: h.weapon, hp: Math.round(h.hp * s), dmgMult: s }; };

/* ---------- waves ---------- */
export function wavePlan(n) {                          // the kinds of the n-th wave, in the order they arrive
  const total = n <= 5 ? n : 3 * n - 10, elites = n >= 10 ? Math.floor(n / 5) - 1 : 0, tanks = n >= 6 ? Math.floor(n / 3) - 1 : 0, soldiers = n >= 3 ? Math.floor(total * 0.25) : 0;      // waves 1 to 5 are 1 to 5 fighters: a tutorial
  const list = [];
  for (let i = 0; i < total; i++) list.push('fodder');
  for (let i = 0; i < soldiers; i++) list[Math.floor((i + 0.5) * total / (soldiers + 1))] = 'soldier';
  for (let i = 0; i < tanks; i++) list[Math.floor((i + 1) * total / (tanks + 1)) | 1] = 'tank';
  for (let i = 0; i < elites; i++) list.push('elite');   // elites arrive last
  return list;
}
export const MAPS = {
  fields: { n: 'Training Fields', d: 'Open ground outside the camp. A basic map.' },
  battlefield: { n: 'Battlefield', d: 'A pitched battle. The enemy comes from the far side in battle lines; an armored knight at wave 5, their general at wave 10. Hard: an attrition fight for you, your hirelings and your friends.',
    zoom: 0.8, side: 1, line: true },
};
/* battlefield waves: every wave is a battle line of low ranks, deeper each time; knights every 5th wave, the general every 10th */
export function battlePlan(n) {
  const line = Math.min(24, 6 + 2 * n), soldiers = Math.floor(line * Math.min(0.5, 0.15 + n * 0.03)), out = { line: [], extra: [] };
  for (let i = 0; i < line; i++) out.line.push(i % Math.max(2, Math.round(line / Math.max(1, soldiers))) === 0 && soldiers ? 'soldier' : 'fodder');
  if (n >= 4) for (let i = 0; i < Math.floor(n / 4); i++) out.extra.push('tank');
  if (n % 10 === 0) out.extra.push('elite', 'elite', 'general');
  else if (n % 5 === 0) out.extra.push('knight');
  return out;
}
export const stageOf = wave => Math.floor(wave / RUNCFG.exitEvery);

/* ---------- what the host needs to know about a member ---------- */
export function buildOf(p) {
  const d = derive(p);
  return { name: p.name, look: p.look || null, level: p.level, weapon: p.weapon, armor: p.armor, shield: p.shield || null, actives: (p.actives || [null, null]).slice(0, 2), skills: p.skills.slice(),
    d: { dex: d.dex, maxHp: d.maxHp, staminaMax: d.staminaMax, dmgMult: d.dmgMult, spdMult: d.spdMult, regenMult: d.regenMult, armorAdd: d.armorAdd, goldF: d.goldF, xpF: d.xpF }, traits: d.traits.slice(),
    styles: { chain: p.styles.chain.slice(0, d.chainSlots), roles: Object.assign({}, p.styles.roles) }, hirelings: p.hirelings.map(h => allySpec(h, p)) };
}
RUNCFG.cart = { x: 570, r: 46 };                    // standing here (within r) with the cart panel open is what "at the cart" means
RUNCFG.voteSecs = 25; RUNCFG.ackSecs = 15; RUNCFG.reviveHp = 0.4;

/* ---------- the run: one or more members share it. Member 0 is the local player (with a profile); others are remote (a build only) ---------- */
export class Run {
  constructor(sim, profile, seed, pid) {
    this.sim = sim; this.seed = seed || 1; this.rng = makeRng(hash32(this.seed, profile.runs + 3)); this.hooks = {};
    this.phase = 'camp'; this.wave = 0; this.timer = 0; this.queue = []; this.spawnT = 0; this.waveKills = 0; this.msgs = []; this.dummyT = 0; this.banner = null; this.members = []; this.voteAt = 0; this.ackAt = 0; this.map = 'fields';
    sim.players[0].pid = pid || 'host';
    this.me = this.addMember(pid || 'host', buildOf(profile), profile);
    this.enterCamp();
  }
  setPid(pid) {                                        // the relay names the host; every place the old name was used follows
    const old = this.me.pid; if (old === pid) return; this.me.pid = pid; const q = this.sim.players[0]; q.pid = pid;
    for (const a of this.sim.allies) if (a.owner === old) a.owner = pid;
  }
  /* the local member's numbers, under the old names */
  get p() { return this.me.p; }
  get gold() { return this.me.gold; } set gold(v) { this.me.gold = v; }
  get kills() { return this.me.kills; } set kills(v) { this.me.kills = v; }
  get xpGain() { return this.me.xpGain; } set xpGain(v) { this.me.xpGain = v; }
  get levelUps() { return this.me.levelUps; } set levelUps(v) { this.me.levelUps = v; }
  get rank() { return this.me.rank; }
  get result() { return this.me.result; } set result(v) { this.me.result = v; }
  say(t) { this.msgs.push({ t: this.sim.t, text: t }); if (this.msgs.length > 12) this.msgs.shift(); }
  tierOf(m) { const a = RUNCFG.rank.at; let t = 0; for (let i = 0; i < a.length; i++) if (m.rank.score >= a[i]) t = i; return t; }
  get tier() { return this.tierOf(this.me); }
  get rankName() { return RUNCFG.rank.names[this.tier]; }
  goldMult(m) { m = m || this.me; return (1 + RUNCFG.rank.goldMult * this.tierOf(m)) * ((m.build && m.build.d && m.build.d.goldF) || 1); }
  hasTrait(m, k) { return !!(m.build && Array.isArray(m.build.traits) && m.build.traits.includes(k)); }
  /* loot: every player rolls their own; elites and bosses may drop, chests always do */
  lootKill(f) { const L = RUNCFG.loot, ch = L.kill[f.kind] || 0; if (!ch) return; const boss = !!(CFG.kinds[f.kind] && CFG.kinds[f.kind].boss) || f.kind === 'general' || f.kind === 'knight'; for (const m of this.members) if (this.lootRng() < ch) this.giveLoot(m, boss ? L.bossLuck : 0); }
  giveLoot(m, luck) {
    if (!this.lootRng) this.lootRng = makeRng(hash32(this.seed, 999));
    const it = rollItem(this.lootRng, Math.max(1, this.wave), { luck: luck + (this.hasTrait(m, 'magpie') ? RUNCFG.loot.magpie : 0) }); if (!m.loot) m.loot = []; m.loot.push(it);
    const q = this.pl(m), R = rarityOf(it.rarity); if (q) { this.sim.text(q.x, q.y - 130, '\u25c6 ' + itemName(it), R.col, it.rarity === 'common' ? 9 : 11); if (it.rarity !== 'common') this.sim.burst(q.x, q.y - 60, 10, R.col, 110); }
    this.say(m.name + ' found ' + (it.rarity === 'common' ? '' : R.n + ' ') + itemName(it) + '.'); return it;
  }
  byPid(pid) { return this.members.find(m => m.pid === pid) || null; }
  idx(m) { return this.sim.players.findIndex(q => q.pid === m.pid); }
  pl(m) { return this.sim.players.find(q => q.pid === m.pid) || null; }
  atCart(m) { const q = this.pl(m || this.me); return !!q && Math.abs(q.x - RUNCFG.cart.x) <= RUNCFG.cart.r; }

  /* ---------- members ---------- */
  addMember(pid, build, profile) {
    let m = this.byPid(pid); if (m) { m.build = build; return m; }
    m = { pid, name: build.name, build, p: profile || null, gold: 0, kills: 0, xpGain: 0, levelUps: 0, uses: {}, hireXp: 0, rank: { score: 0, last: '', idle: 0, tier: 0 }, ready: false, vote: null, acked: false, result: null, down: false };
    this.members.push(m);
    if (!this.sim.players.some(q => q.pid === pid)) this.sim.addPlayer(pid, build.name);
    const q = this.pl(m); q.name = build.name; q.look = build.look || null;
    if (this.members.length > 1) this.say(build.name + ' joined.');
    if (this.phase === 'camp') { this.applyBuild(false, m); }
    else if (this.phase === 'dead' || this.phase === 'left') { m.result = { kind: 'wait' }; m.acked = true; this.applyBuild(false, m); }
    else {                                                                // join in progress: straight into the fight, at the current wave
      const lead = this.sim.players.find(o => o !== q && o.hp > 0) || this.sim.players[0];
      q.x = this.sim.clampX(lead.x - 36); q.y = this.sim.clampY(lead.y + 18); q.swing = null;
      this.applyBuild(true, m); this.spawnAlliesFor(m);
    }
    return m;
  }
  removeMember(pid) {
    const m = this.byPid(pid); if (!m || m === this.me) return false;
    this.members = this.members.filter(o => o !== m); this.sim.removePlayer(pid); this.sim.allies = this.sim.allies.filter(a => a.owner !== pid);
    this.say(m.name + ' left.');
    if (this.phase === 'camp') this.checkDepart(); else if (this.phase === 'vote') this.checkVote();
    return true;
  }
  setBuild(pid, build) { const m = this.byPid(pid); if (!m) return; m.build = build; m.name = build.name; if (this.phase === 'camp') this.applyBuild(false, m); else { const q = this.pl(m); if (q) { q.name = build.name; q.look = build.look || null; } } }

  /* put a member's build on their fighter */
  applyBuild(inRun, m) {
    m = m || this.me; if (m.p) m.build = buildOf(m.p);
    const b = m.build, d = b.d, sim = this.sim, tier = CFG.tiers[b.armor], bonus = inRun ? 1 + RUNCFG.rank.dmgBonus * this.tierOf(m) : 1, i = this.idx(m); if (i < 0) return;
    applyCmd(sim, { t: 'set', p: i, weapon: b.weapon, dex: d.dex, maxHp: d.maxHp, hp: d.maxHp, staminaMax: d.staminaMax, stamina: d.staminaMax, dmgMult: d.dmgMult * bonus, spdMult: d.spdMult, regenMult: d.regenMult,
      armorPct: Math.min(0.85, tier.pct + (d.armorAdd || 0)), dur: tier.dur, traits: Object.fromEntries((b.traits || []).filter(k => SIM_TRAITS.includes(k)).map(k => [k, true])), durMax: tier.dur, broken: false, inv: !inRun, actives: (b.actives || [null, null]).map(k => ACTIVES[k] ? k : null), shield: b.shield && SHIELDS[b.shield] && !twoHanded(b.weapon) ? Object.assign({ key: b.shield }, SHIELDS[b.shield]) : null, skills: { riposte: b.skills.includes('riposte'), shove: b.skills.includes('shove'), multi: b.skills.includes('multi') } });
    const q = sim.players[i]; q.name = b.name; q.look = b.look || null; q.armorKey = b.armor; q.roleStyles = Object.assign({}, b.styles.roles); m.down = false;
    if (this.hooks.build) this.hooks.build(m, i);                          // the page bakes the chain and attack moves it knows
  }
  applyMap(inRun) {                                                       // a map can widen the field and pull the camera back
    const sim = this.sim, M = MAPS[this.map] || {}, z = inRun ? (M.zoom || 1) : 1;
    sim.bounds = { left: CFG.arena.left, right: Math.round(CFG.W / z - (CFG.W - CFG.arena.right)) }; sim.formX = null; sim.holdLine = !!(inRun && M.line);
    sim.view = z < 1 ? { z, oy: Math.round(CFG.H - (CFG.band.bottom + 34) * z) } : null;
  }
  enterCamp() {
    const sim = this.sim; this.phase = 'camp'; this.applyMap(); this.phase = 'camp'; this.wave = 0; this.banner = null; this.queue = []; this.timer = 0; this.voteAt = 0; sim.mode = 'arena'; sim.manual = true;     // back in camp, nothing of the last run carries over: the next one starts at wave 1
    sim.clearEnemies(); sim.clearAllies(); sim.proj = []; sim.thief = null; sim.chests = [];
    this.members.forEach((m, k) => { const q = this.pl(m); q.x = 330 + k * 26; q.y = 282; q.swing = null; q.air = false; q.z = 0; q.grab = null; m.ready = false; m.vote = null; m.acked = false; m.result = null; this.applyBuild(false, m); });
    this.spawnDummy();
  }
  spawnDummy() {
    const e = this.sim.spawn({ kind: 'soldier', tier: 'leather', dur: 99, ai: 'stand' }); e.hp = e.maxHp = 60; e.x = 120; e.y = 282; e.face = 1; e.dummy = true; this.dummy = e; return e;
  }

  /* ---------- leaving camp: everyone stands at the cart and is ready ---------- */
  readyUp(pid, map) {
    const m = this.byPid(pid); if (!m || this.phase !== 'camp' || !this.atCart(m)) return false;
    m.ready = true; m.map = map || m.map || 'fields'; this.checkDepart(); return true;
  }
  unready(pid) { const m = this.byPid(pid); if (m) m.ready = false; }
  checkDepart() {
    if (this.phase !== 'camp' || !this.members.length) return false;
    if (!this.members.every(m => m.ready && this.atCart(m))) return false;
    this.launch(this.members[0].map || 'fields'); return true;
  }
  depart(map) { this.readyUp(this.me.pid, map); return this.phase === 'wave'; }          // alone, being ready is leaving
  launch(map) {
    const sim = this.sim; this.map = MAPS[map] ? map : 'fields'; this.wave = 0; this.applyMap(true);
    sim.clearEnemies(); sim.mode = 'run'; sim.manual = true; sim.proj = []; this.result = null;
    this.members.forEach((m, k) => {
      if (m.p) m.p.runs++; m.loot = []; m.gold = 0; m.kills = 0; m.xpGain = 0; m.levelUps = 0; m.uses = {}; m.hireXp = 0; m.rank = { score: 0, last: '', idle: 0, tier: 0 }; m.peak = 0; m.result = null; m.vote = null; m.ready = false; m.down = false;
      const q = this.pl(m); q.x = 170 - k * 26; q.y = 282; q.swing = null; q.grab = null; this.applyBuild(true, m);
    });
    this.lootRng = makeRng(hash32(this.seed, ((this.me.p && this.me.p.runs) || 0) + 101));
    this.spawnAllies(); this.say('The run begins.'); this.startWave(1);
  }
  spawnAllies() { this.sim.clearAllies(); this.members.forEach(m => this.spawnAlliesFor(m)); }
  spawnAlliesFor(m) {
    const sim = this.sim, q = this.pl(m); sim.allies = sim.allies.filter(a => a.owner !== m.pid);
    m.build.hirelings.forEach((h, i) => { const a = sim.spawnAlly(Object.assign({}, h, { index: i, owner: m.pid })); if (q) { a.x = sim.clampX(q.x - 34 - i * 30); } });
  }
  startWave(n) {
    if (!this.sim.thief) { const lead = this.pl(this.me) || this.sim.players[0]; this.sim.thief = { x: (lead ? lead.x : 300) - 40, y: lead ? lead.y + 8 : 290, face: 1, state: 'follow', t: 0, walkT: 0, moving: false, cower: false }; }   // Motley joins every run
    this.banner = { text: 'WAVE ' + n, at: this.sim.t }; this.wave = n; this.phase = 'wave'; this.queue = wavePlan(n); this.spawnT = 0.5; this.waveKills = 0;
    const M = MAPS[this.map] || {};
    if (M.line) {                                                    // the battle line forms up at the far edge all at once; the heavies follow behind it
      const B = battlePlan(n), sim = this.sim, rows = 4, F = CFG.form, cols = Math.ceil(B.line.length / rows);
      sim.formX = sim.bounds.right - 14 - (cols - 1) * F.gapX;
      B.line.forEach((kind, i) => { const col = Math.floor(i / rows), row = i % rows, e = this.spawnAt(kind, sim.formX + col * F.gapX + 30, CFG.band.top + 8 + row * (CFG.band.bottom - CFG.band.top - 16) / (rows - 1)); e.form = { col, y: e.y }; });
      this.queue = B.extra.slice(); this.spawnT = 3;
      if (n % 10 === 0) this.banner = { text: 'WAVE ' + n + ': THE GENERAL', at: sim.t }; else if (n % 5 === 0) this.banner = { text: 'WAVE ' + n + ': ARMORED KNIGHT', at: sim.t };
    }
    this.say('Wave ' + n + ': ' + this.queue.length + ' enemies.');
  }
  alive() { return this.sim.enemies.filter(e => e.state === 'alive').length; }

  /* call once per sim step, after sim.step() */
  update(dt) {
    const sim = this.sim, R = RUNCFG;
    const feed = sim.feed; sim.feed = [];
    if (this.phase === 'camp') {
      if (this.dummy && this.dummy.state !== 'alive') { this.dummyT += dt; if (this.dummyT > 1.5) { this.dummyT = 0; this.dummy = null; this.spawnDummy(); } }
      else if (this.dummy && this.dummy.hp < this.dummy.maxHp) this.dummy.hp = Math.min(this.dummy.maxHp, this.dummy.hp + 8 * dt);
      for (const m of this.members) if (m.ready && !this.atCart(m)) m.ready = false;       // walking away takes the ready back
      return;
    }
    for (const m of this.members) { const q = this.pl(m), t = this.tierOf(m); m.peak = Math.max(m.peak || 0, t); if (q) q.awe = t >= 4 ? 1 : t >= 3 ? 0.5 : 0; }   // a high style rank makes enemies balk
    for (const f of feed) {
      const who = f.pid != null ? [this.byPid(f.pid)].filter(Boolean) : (f.t === 'kill' ? this.members : [this.me]);
      if (f.t === 'chest') { for (const m of this.members) { m.gold += Math.round(f.gold * this.goldMult(m)); if (this.lootRng() < RUNCFG.loot.chest) this.giveLoot(m, 0); } continue; }   // everyone in the party gets the chest's gold and their own item
      if (f.t === 'kill') { for (const m of who) this.onKill(m, f, who.length); this.lootKill(f); }
      else if (f.t === 'hit') { for (const m of who) this.onHit(m, f.move); }
      else if (f.t === 'hurt') { for (const m of who) { m.rank.score = 0; m.rank.last = ''; this.train(m, 'hurt'); this.syncRank(m); } }
    }
    if (this.phase === 'wave' || this.phase === 'between') for (const m of this.members) { m.rank.idle += dt; if (m.rank.idle > R.rank.idle) { m.rank.score = Math.max(0, m.rank.score - R.rank.decay * dt); this.syncRank(m); } }
    if (this.phase === 'wave' || this.phase === 'between' || this.phase === 'vote') {
      for (const m of this.members) { const q = this.pl(m); if (q && q.hp <= 0 && !m.down) { m.down = true; this.say(m.name + ' is down.'); } }
      if (this.members.length && this.members.every(m => m.down)) { this.die(); return; }
    }
    if (this.phase === 'wave') {
      this.spawnT -= dt;
      const cap = Math.min(R.maxAlive + this.wave * R.maxAlivePerWave, 3 + 2 * (this.wave - 1)) + 4 * (this.members.length - 1);       // 3 at a time on wave 1, building to the full cap by wave 7
      if (this.queue.length && this.spawnT <= 0 && (this.alive() < cap || (MAPS[this.map] || {}).line)) { this.spawnOne(); this.spawnT = R.spawnGap; }
      if (!this.queue.length && this.alive() === 0) this.clearWave();
    } else if (this.phase === 'between') {
      this.timer -= dt; if (this.timer <= 0) this.startWave(this.wave + 1);
    } else if (this.phase === 'vote') {
      if (sim.t >= this.voteAt) this.resolveVote();
    } else if (this.phase === 'dead' || this.phase === 'left') {
      if (sim.t >= this.ackAt) this.enterCamp();
    }
  }
  spawnAt(kind, x, y) {
    const sim = this.sim, e = sim.spawn({ kind, ai: 'advance' }); e.x = sim.clampX(x); e.y = sim.clampY(y); e.face = -1;
    const k = 1 + R_HP() * (this.wave - 1) + 0.25 * (this.members.length - 1); e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * k)); return e;
  }
  spawnOne() {
    const sim = this.sim, kind = this.queue.shift(), M = MAPS[this.map] || {}, side = M.side || (this.rng() < 0.5 ? -1 : 1);
    const e = sim.spawn({ kind, ai: 'advance' });
    e.x = side > 0 ? sim.bounds.right - 8 : sim.bounds.left + 8; e.y = sim.clampY(CFG.band.top + this.rng() * (CFG.band.bottom - CFG.band.top)); e.face = -side; if (CFG.kinds[kind] && CFG.kinds[kind].boss) sim.text(e.x - 30, e.y - 130, CFG.kinds[kind].name.toUpperCase() + '!', '#ff9a6a', 12);
    const k = 1 + R_HP() * (this.wave - 1) + 0.25 * (this.members.length - 1); e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * k));
    return e;
  }
  train(m, kind) { if (m.p) return trainFromUse(m.p, kind); m.uses[kind] = (m.uses[kind] || 0) + 1; return false; }
  onKill(m, f, share) {
    const R = RUNCFG, k = f.kind; m.kills++;
    let gk = Math.max(1, Math.round((R.gold.kill[k] || 1) * this.goldMult(m) / share)); if (this.hasTrait(m, 'gambler')) gk = this.lootRng && this.lootRng() < 0.5 ? 0 : gk * 2;
    m.gold += gk; this.giveXp(m, Math.max(1, Math.round((R.xp.kill[k] || 1) / share)));
  }
  giveXp(m, n) {
    n = Math.max(1, Math.round(n * ((m.build && m.build.d && m.build.d.xpF) || 1))); m.xpGain += n; if (!m.p) return;
    const up = addXp(m.p, n); if (up) { m.levelUps += up; this.say(m.name + ' reached level ' + m.p.level + '.'); const q = this.pl(m); if (q) this.sim.levelFx(q); }
  }
  onHit(m, move) {
    const R = RUNCFG.rank, g = this.train(m, move);
    if (g && m === this.me) this.say(g.toUpperCase() + ' grew from use.');
    m.rank.idle = 0;
    if (m.rank.last && m.rank.last === move) m.rank.score = Math.max(0, m.rank.score + R.repeat); else m.rank.score = Math.min(100, m.rank.score + R.gain);
    m.rank.last = move; this.syncRank(m);
  }
  syncRank(m) {                                        // the small combat bonus follows the rank tier
    const t = this.tierOf(m); if (t === m.rank.tier) return; m.rank.tier = t;
    const i = this.idx(m); if (i >= 0) applyCmd(this.sim, { t: 'set', p: i, dmgMult: m.build.d.dmgMult * (1 + RUNCFG.rank.dmgBonus * t) });
  }
  clearWave() {
    const R = RUNCFG, sim = this.sim; this.say('Wave ' + this.wave + ' cleared.'); this.banner = { text: 'WAVE CLEARED', at: sim.t };
    for (const m of this.members) {
      m.gold += Math.round((this.wave <= R.gold.earlyUntil ? R.gold.early : R.gold.wave) * this.wave * this.goldMult(m)); this.giveXp(m, R.xp.wave * this.wave);
      if (m.p) { for (const h of m.p.hirelings) if (hirelingXp(h, 1)) this.say(h.name + ' reached level ' + h.level + '.'); } else m.hireXp++;
      const q = this.pl(m), i = this.idx(m);
      if (q.hp <= 0) {                                                             // a downed fighter is back on their feet; one carried off the field walks back in
        applyCmd(sim, { t: 'set', p: i, hp: Math.max(1, Math.round(q.maxHp * R.reviveHp)) });
        if (q.rescued) { const lead = sim.players.find(o => o !== q && o.hp > 0); q.x = sim.clampX((lead ? lead.x : 320) - 40); q.y = lead ? lead.y : 282; }
      }
      else applyCmd(sim, { t: 'set', p: i, hp: Math.min(q.maxHp, q.hp + Math.round(q.maxHp * R.healBetween)) });
      q.rescued = false; q.carried = false; q.carry = null; q.pend = null;
      applyCmd(sim, { t: 'set', p: i, stamina: q.staminaMax }); m.down = false;
    }
    this.spawnAllies();                                // fallen hirelings return, no penalty
    if (this.wave % R.chest.every === 0) {             // a locked chest left on the field for Motley to pick
      const B = sim.bounds, x = B.left + 80 + this.rng() * Math.max(40, B.right - B.left - 160), y = CFG.band.top + 10 + this.rng() * (CFG.band.bottom - CFG.band.top - 20);
      sim.addChest(x, y, Math.max(1, Math.round(R.chest.gold * this.wave * (1 - R.chest.var / 2 + this.rng() * R.chest.var)))); this.say('A chest! Motley is on it.');
    }
    if (this.wave % R.exitEvery === 0) { this.phase = 'vote'; this.voteAt = sim.t + R.voteSecs; for (const m of this.members) m.vote = null; this.say('Leave, or press on?'); }
    else { this.phase = 'between'; this.timer = R.between; }
  }
  leavePayOf(m) { return Math.round(m.gold * (1 + RUNCFG.deepBonus * (stageOf(this.wave) - 1))); }
  leavePay() { return this.leavePayOf(this.me); }
  /* the exit vote: leave if more vote to leave than to stay; silence counts as staying */
  castVote(pid, leave) { const m = this.byPid(pid); if (!m || this.phase !== 'vote') return false; m.vote = leave ? 'leave' : 'stay'; this.checkVote(); return true; }
  vote(leave) { return this.castVote(this.me.pid, leave); }
  checkVote() { if (this.phase === 'vote' && this.members.every(m => m.vote)) this.resolveVote(); }
  resolveVote() {
    if (this.phase !== 'vote') return;
    const leave = this.members.filter(m => m.vote === 'leave').length, stay = this.members.length - leave;
    if (leave > stay) {
      for (const m of this.members) { const g = this.leavePayOf(m); if (m.p) { m.p.gold += g; m.p.best = Math.max(m.p.best, this.wave); m.p.bestRank = Math.max(m.p.bestRank || 0, m.peak || 0); } const loot = m.loot || []; let sold = 0; if (m.p) for (const it of loot) { const r = addItem(m.p, it); if (r !== 'bag') sold += r; } m.result = { kind: 'left', wave: this.wave, gold: g, kills: m.kills, xp: m.xpGain, levels: m.levelUps, uses: m.uses, hireXp: m.hireXp, loot: loot.slice(), sold }; m.loot = []; m.acked = false; }
      this.phase = 'left'; this.ackAt = this.sim.t + RUNCFG.ackSecs;
    } else { this.say(this.members.length > 1 ? 'The party presses on.' : ''); this.phase = 'between'; this.timer = RUNCFG.between; }
  }
  die() {
    this.phase = 'dead'; this.ackAt = this.sim.t + RUNCFG.ackSecs;
    for (const m of this.members) { if (m.p) { m.p.best = Math.max(m.p.best, this.wave - 1); m.p.bestRank = Math.max(m.p.bestRank || 0, m.peak || 0); } m.result = { kind: 'dead', wave: this.wave, lost: m.gold, lostItems: (m.loot || []).length, kills: m.kills, xp: m.xpGain, levels: m.levelUps, uses: m.uses, hireXp: m.hireXp }; m.gold = 0; m.loot = []; m.acked = false; }   // the run's gold is gone; gear, levels and unlocks stay
  }
  ack(pid) { const m = this.byPid(pid); if (!m) return; m.acked = true; if (this.members.every(o => o.acked)) this.enterCamp(); }
  returnToCamp() { if (this.phase === 'dead' || this.phase === 'left') this.ack(this.me.pid); }
}
const R_HP = () => RUNCFG.waveHp;

/* what a remote member's browser does with the reward the host sends it when a run ends (and for the local run's growth is already applied) */
export function applyRemoteResult(p, r) {
  if (!r || r.kind === 'wait' || (r.kind !== 'left' && r.kind !== 'dead')) return { levels: 0 };
  const n = (v, hi) => Math.max(0, Math.min(hi, Math.floor(+v) || 0)), wave = n(r.wave, 500);      // the host's numbers are not trusted: each is held to what one run could earn
  r = { loot: r.loot, kind: r.kind, wave, xp: n(r.xp, 400 + 120 * wave), gold: n(r.gold, 60 + 60 * wave), hireXp: n(r.hireXp, 20 * wave + 20), uses: Object.fromEntries(['heavy', 'throw', 'slam', 'strike', 'light', 'counter', 'dash', 'jump', 'hurt'].map(k => [k, n(r.uses && r.uses[k], 1500)])) };
  let up = addXp(p, r.xp || 0);
  for (const k in (r.uses || {})) for (let i = 0; i < r.uses[k]; i++) trainFromUse(p, k);
  for (const h of p.hirelings) for (let i = 0; i < (r.hireXp || 0); i++) hirelingXp(h, 1);
  if (r.kind === 'left') { p.gold += r.gold; p.best = Math.max(p.best, r.wave); for (const it of (Array.isArray(r.loot) ? r.loot : []).slice(0, 6 + Math.ceil(wave / 2)).map(cleanItem).filter(Boolean)) addItem(p, it); } else p.best = Math.max(p.best, r.wave - 1);
  return { levels: up };
}
