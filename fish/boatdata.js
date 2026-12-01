/* ============================================================
   BOAT DATA: the modular boat's slots, each with tiers. No DOM, no drawing.
   Every boat starts as an old wooden crabber (tier 0 in every slot). Stats add up; costs are gold for the upgrade.
   Numbers are PLACEHOLDER tuning.
   ============================================================ */
export const SLOTS = {
  hull: { n: 'Hull', tiers: [
    { k: 'crabber', n: 'Old crabber', d: 'Fourteen metres of tired timber. Leaks a little.', cost: 0, len: 14, hp: 100, cargo: 6, stability: 1, mass: 1 },
    { k: 'banded', n: 'Iron-banded hull', d: 'Re-planked and strapped with iron. Longer, steadier.', cost: 900, len: 17, hp: 180, cargo: 10, stability: 1.3, mass: 1.25 },
    { k: 'trawler', n: 'Steel trawler', d: 'A riveted steel hull. Shrugs off storms.', cost: 4200, len: 21, hp: 320, cargo: 16, stability: 1.7, mass: 1.7 } ] },
  engine: { n: 'Engine', tiers: [
    { k: 'old', n: 'Coughing inboard', d: 'Starts on the third try.', cost: 0, power: 1, fuelUse: 1, fuel: 60 },
    { k: 'diesel', n: 'Rebuilt diesel', d: 'More push, bigger tank.', cost: 700, power: 1.6, fuelUse: 1.2, fuel: 100 },
    { k: 'twin', n: 'Twin diesels', d: 'Two stacks. Outruns most things.', cost: 3000, power: 2.5, fuelUse: 1.7, fuel: 160 } ] },
  cabin: { n: 'Wheelhouse', tiers: [
    { k: 'shack', n: 'Plank wheelhouse', d: 'A roof over the wheel.', cost: 0, sonar: 0, radio: 0 },
    { k: 'cabin', n: 'Cabin with radio', d: 'Storm warnings come early.', cost: 600, sonar: 0, radio: 1 },
    { k: 'bridge', n: 'Bridge with sonar', d: 'Sees schools and shapes below.', cost: 2600, sonar: 1, radio: 1 } ] },
  winch: { n: 'Pot hauler', tiers: [
    { k: 'hand', n: 'Hand winch', d: 'Crank it yourself.', cost: 0, haul: 1, potDepth: 40 },
    { k: 'power', n: 'Powered hauler', d: 'A motor on the drum.', cost: 500, haul: 1.8, potDepth: 120 },
    { k: 'crane', n: 'Hydraulic crane', d: 'Hauls deep and heavy.', cost: 2200, haul: 2.8, potDepth: 400 } ] },
  pots: { n: 'Crab pots', tiers: [
    { k: 'p2', n: 'Two pots', d: 'Wire and hope.', cost: 0, pots: 2 },
    { k: 'p4', n: 'Four pots', d: '', cost: 400, pots: 4 },
    { k: 'p6', n: 'Six pots', d: '', cost: 1400, pots: 6 } ] },
  harpoon: { n: 'Harpoons', tiers: [
    { k: 'none', n: 'None', d: 'Nothing to fight back with.', cost: 0, harpoons: 0, gun: 0 },
    { k: 'rack', n: 'Harpoon rack', d: 'Three hand harpoons on the cabin wall.', cost: 350, harpoons: 3, gun: 0 },
    { k: 'gun', n: 'Bow harpoon gun', d: 'A swivel gun on the bow, plus the rack.', cost: 2800, harpoons: 3, gun: 1 } ] },
  lights: { n: 'Lights', tiers: [
    { k: 'lantern', n: 'Mast lantern', d: 'A small warm circle.', cost: 0, light: 5 },
    { k: 'flood', n: 'Deck floodlights', d: 'Light the whole deck.', cost: 450, light: 9 },
    { k: 'search', n: 'Searchlight', d: 'Floods plus a beam you can aim into the dark.', cost: 1600, light: 14, beam: 1 } ] },
  rods: { n: 'Rod holders', tiers: [
    { k: 'r1', n: 'One rod holder', d: '', cost: 0, rods: 1 },
    { k: 'r2', n: 'Two rod holders', d: '', cost: 250, rods: 2 },
    { k: 'r4', n: 'Four rod holders', d: '', cost: 900, rods: 4 } ] },
  hold: { n: 'Fish hold', tiers: [
    { k: 'crate', n: 'Fish crates', d: 'Catch spoils in a few hours.', cost: 0, cargo: 0, fresh: 1 },
    { k: 'ice', n: 'Ice hold', d: 'Keeps the catch fresh three times longer.', cost: 800, cargo: 4, fresh: 3 },
    { k: 'live', n: 'Live well', d: 'Keeps fish alive. Rare catches sell for more.', cost: 3200, cargo: 6, fresh: 6, live: 1 } ] },
  rack: { n: 'Fish mounts', tiers: [
    { k: 'spar', n: 'Rigging spar', d: 'Three hooks on the rigging for the big ones.', cost: 0, mounts: 3 },
    { k: 'rack', n: 'Long spar', d: 'Five hooks. A bigger catch hangs where everyone can see it.', cost: 700, mounts: 5 },
    { k: 'gantry', n: 'Gantry', d: 'Eight hooks on a proper gantry.', cost: 2400, mounts: 8 } ] },
  armor: { n: 'Plating', tiers: [
    { k: 'none', n: 'Bare timber', d: '', cost: 0, armor: 0 },
    { k: 'plates', n: 'Bolted plates', d: 'Iron sheets over the waterline.', cost: 1200, armor: .25 },
    { k: 'ram', n: 'Plates and ram', d: 'An iron prow. Things that bite the hull regret it.', cost: 3600, armor: .4, ram: 1 } ] },
};
export const SLOT_KEYS = Object.keys(SLOTS);
export const newBoat = () => Object.fromEntries(SLOT_KEYS.map(k => [k, 0]));       // tier index per slot; all 0 = the old crabber
export const tierOf = (b, k) => SLOTS[k].tiers[Math.max(0, Math.min(SLOTS[k].tiers.length - 1, b[k] | 0))];
export function boatStats(b) {
  const T = k => tierOf(b, k), h = T('hull'), e = T('engine');
  const mass = h.mass * (1 + .1 * (b.armor | 0));
  return {
    len: h.len, hp: Math.round(h.hp * (1 + T('armor').armor)), armor: T('armor').armor, cargo: h.cargo + T('hold').cargo,
    speed: +(4.2 * Math.sqrt(e.power / mass) * (h.len / 14) ** .25).toFixed(2),      // top speed, m/s
    accel: +(1.6 * e.power / mass).toFixed(2), fuel: e.fuel, fuelUse: e.fuelUse,
    stability: +(h.stability * (1 + .08 * (b.armor | 0))).toFixed(2),
    pots: T('pots').pots, potDepth: T('winch').potDepth, haul: T('winch').haul, rods: T('rods').rods, mounts: T('rack').mounts,
    harpoons: T('harpoon').harpoons, gun: T('harpoon').gun, light: T('lights').light, beam: T('lights').beam || 0,
    sonar: T('cabin').sonar, radio: T('cabin').radio, fresh: T('hold').fresh, live: T('hold').live || 0, ram: T('armor').ram || 0,
  };
}
export const upgradeCost = (b, k) => { const t = SLOTS[k].tiers[(b[k] | 0) + 1]; return t ? t.cost : null; };
