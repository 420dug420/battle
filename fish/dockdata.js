/* ============================================================
   THE DOCKS: where the game starts. No DOM, no drawing. World x in metres, like the sea: the land ends at `edge`, a pier runs out to `end`,
   and a boat that has been bought is tied at `moor` beside it. The camp's tents (from the mercenary game) stand on the shore.
   The player's z here is the world x; y is up from the pier deck, which is `h` metres above the sea.
   Numbers are PLACEHOLDER tuning.
   ============================================================ */
export const DOCK = { moor: 10, edge: -10, end: 28, h: 1.5, left: -66, startX: -4, boatPrice: 500 };

/* kind 'camp' opens that menu of the mercenary game (game/runui.js) over the dock; the others are handled by the dock page */
export const STATIONS = [
  { id: 'book', x: -60, n: 'Book of Swords', kind: 'camp', hint: 'the log of every fighter' },
  { id: 'stats', x: -53, n: 'Trainer', kind: 'camp', hint: 'spend attribute points' },
  { id: 'shop', x: -46, n: 'Smith', kind: 'camp', hint: 'weapons, armor, upgrades, skills' },
  { id: 'style', x: -39, n: 'Weapon rack', kind: 'camp', hint: 'attack styles, combo chain, skills' },
  { id: 'hire', x: -32, n: 'Hire board', kind: 'camp', hint: 'hire fighters' },
  { id: 'cart', x: -24, n: 'Mission cart', kind: 'camp', hint: 'pick a map and fight for gold', r: 3 },
  { id: 'yard', x: -14.5, n: 'Boatyard', kind: 'yard', hint: 'buy a boat' },
  { id: 'market', x: -4, n: 'Fish market', kind: 'market', hint: 'sell the catch, buy bait' },
  { id: 'gang', x: DOCK.moor, n: 'Gangway', kind: 'board', hint: 'board your boat' },
];

export const dockCol = () => ({
  solids: [{ z0: DOCK.left - 8, z1: DOCK.left, y1: 99 }],
  plats: [{ z0: DOCK.left, z1: DOCK.end + .3, y: 0 }],
  ladders: [], halfLen: 400, walk0: DOCK.left, walk1: DOCK.end, hang: 0, roofY: 0, board: { z: DOCK.end },
});

/* the station you could use from x, or null */
export function stationNear(x) {
  let best = null, bd = 1e9; for (const s of STATIONS) { const d = Math.abs(x - s.x); if (d <= (s.r || 2.2) && d < bd) { best = s; bd = d; } } return best;
}
/* the boat lies beside the pier: its centre is the mooring when tied up */
export const atMoor = (boatX, vx) => Math.abs(boatX - DOCK.moor) < 3.2 && Math.abs(vx || 0) < 1.3;
