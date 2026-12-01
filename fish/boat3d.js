/* ============================================================
   BOAT 3D: the modular boat, built from the mercenaries' kit (boxes, lofts, painted textures, the lit material)
   and drawn by the same renderer at 54 px per metre. Boat space: z forward (bow at +z), y up (deck at y = 0), x to port.
   The camera looks from -x, so the starboard (-x) side faces the player.
   ============================================================ */
import { HT } from '../rig/humantest.js';
import M3 from '../rig/model3d.js';
import { SLOTS, tierOf, boatStats } from './boatdata.js';
const { Mesh, Group, Vector3, BoxGeometry, litMaterial, paintTexture, loftGeometry } = HT;
const Q4 = new Group().quaternion.constructor, UP = new Vector3(0, 1, 0);

const MATS = {};
const mat = (key, w, h, paint) => MATS[key] || (MATS[key] = litMaterial(paintTexture(w, h, paint), {}));
const flat = c => mat('c' + c, 8, 8, T => T.fill(c));
const TX = {
  plank: (paint, low) => mat('plank' + paint + low, 128, 64, T => {           // hull: u round the hull (0/1 at the rail, .5 the keel), v stern to bow
    T.fill('#5a4430'); for (let u = .1; u < .9; u += .035) T.line([[u, 0], [u, 1]], '#3a2a1c', 1);
    T.rect(0, 0, .09, 1, paint); T.rect(.91, 0, 1, 1, paint); T.rect(.09, 0, .1, 1, '#d8d0b8'); T.rect(.9, 0, .91, 1, '#d8d0b8');
    T.rect(.3, 0, .7, 1, low); T.rect(.29, 0, .3, 1, '#e0dccc'); T.rect(.7, 0, .71, 1, '#e0dccc');
    T.speckle(900, ['#000', '#2a1a10', '#8a7a60'], .02, .08, 1.3);
    for (let i = 0; i < 14; i++) { const v = Math.random(), u = Math.random() < .5 ? .06 + Math.random() * .2 : .74 + Math.random() * .2; T.line([[u, v], [u + (u < .5 ? .1 : -.1), v + .01]], '#6a3a1a', 1.6); }   // rust weeping down from fittings
    for (let v = .02; v < 1; v += .14) T.line([[0, v], [1, v]], '#3a2a1c', .6);
    for (let i = 0; i < 70; i++) { const v = Math.random(), u = Math.random() < .5 ? .26 + Math.random() * .05 : .69 + Math.random() * .05; T.line([[u, v], [u + (Math.random() - .5) * .02, v + .03 + Math.random() * .04]], Math.random() < .5 ? '#2a4a22' : '#3a5a2a', 1.4); }   // weed
    for (let i = 0; i < 160; i++) { const v = Math.random(), u = Math.random() < .5 ? .3 + Math.random() * .12 : .58 + Math.random() * .12; T.ell(u, v, .004 + Math.random() * .004, .006, Math.random() < .6 ? '#b8b0a0' : '#8a8478'); }   // barnacles
    for (let i = 0; i < 26; i++) { const v = Math.random(), u = .1 + Math.random() * .8; T.line([[u, v], [u + (Math.random() - .5) * .04, v + .02]], '#2a1a10', 2.2); }   // knots and checks in the timber
  }),
  banded: () => mat('banded', 128, 64, T => {
    T.fill('#5a4430'); for (let u = .1; u < .9; u += .035) T.line([[u, 0], [u, 1]], '#3a2a1c', 1);
    T.rect(0, 0, .09, 1, '#2a4a58'); T.rect(.91, 0, 1, 1, '#2a4a58'); T.rect(.3, 0, .7, 1, '#5a2a1e'); T.rect(.29, 0, .3, 1, '#e0dccc'); T.rect(.7, 0, .71, 1, '#e0dccc');
    for (let v = .08; v < 1; v += .12) { T.rect(0, v, 1, v + .025, '#3a3a3a'); for (let u = .05; u < 1; u += .08) T.ell(u, v + .012, .006, .01, '#8a8a8a'); }
    T.speckle(800, ['#000', '#2a1a10', '#8a7a60'], .02, .08, 1.3);
  }),
  steel: () => mat('steel', 128, 64, T => {
    T.fill('#3a4a56'); T.rect(.3, 0, .7, 1, '#6a2420'); T.rect(.28, 0, .3, 1, '#d8d8d0'); T.rect(.7, 0, .72, 1, '#d8d8d0'); T.rect(0, 0, .04, 1, '#c8c8c0'); T.rect(.96, 0, 1, 1, '#c8c8c0');
    for (let v = .05; v < 1; v += .1) T.line([[0, v], [1, v]], '#2a343c', .8); for (let u = .1; u < .3; u += .06) T.line([[u, 0], [u, 1]], '#2a343c', .6); for (let u = .72; u < .9; u += .06) T.line([[u, 0], [u, 1]], '#2a343c', .6);
    for (let i = 0; i < 18; i++) { const v = Math.random(), u = Math.random() < .5 ? .05 + Math.random() * .2 : .75 + Math.random() * .2; T.line([[u, v], [u + (u < .5 ? .12 : -.12), v + .015]], '#7a4020', 2); }
    T.speckle(700, ['#000', '#5a6a76'], .02, .07, 1.2);
  }),
  cabin: (base, trim) => mat('cab' + base, 64, 64, T => {
    T.fill(base); T.speckle(500, ['#8a8070', '#f0ece0', '#6a5a40'], .02, .08, 1.3);
    T.rect(.08, .5, .42, .82, '#1a2430'); T.rect(.58, .5, .92, .82, '#1a2430'); T.rect(.1, .52, .2, .8, '#3a5060');
    T.rect(0, 0, 1, .06, trim); T.rect(0, .94, 1, 1, trim); for (let i = 0; i < 6; i++) T.line([[Math.random(), .2 + Math.random() * .3], [Math.random(), .1]], '#7a5a30', 1.2);
  }),
  wood: mat('deckwood', 32, 32, T => { T.fill('#6a5038'); for (let u = 0; u < 1; u += .125) T.line([[u, 0], [u, 1]], '#3a2a1c', 1); T.speckle(200, ['#000', '#8a7050'], .02, .08, 1.2); }),
  wire: mat('potwire', 32, 32, T => { T.fill('#1c2224'); for (let i = 0; i <= 8; i++) { T.line([[i / 8, 0], [i / 8, 1]], '#8a9294', 1); T.line([[0, i / 8], [1, i / 8]], '#8a9294', 1); } }),
  iron: mat('ironplate', 32, 32, T => { T.fill('#3a3a3c'); T.speckle(300, ['#1a1a1a', '#6a4a30', '#5a5a5c'], .03, .1, 1.3); for (const p of [[.1, .1], [.9, .1], [.1, .9], [.9, .9]]) T.ell(p[0], p[1], .05, .05, '#7a7a7a'); }),
};

/* ---------- primitives (each adds to group g) ---------- */
function box(g, w, h, d, m, x, y, z, rx, ry, rz) { const b = new Mesh(new BoxGeometry(w, h, d), typeof m === 'string' ? flat(m) : m); b.position.set(x, y, z); b.rotation.set(rx || 0, ry || 0, rz || 0); g.add(b); return b; }
function tube(g, a, b, r0, r1, m, segs) {
  const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), L = d.length() || 1e-3;
  const mesh = new Mesh(loftGeometry([{ y: 0, rx: r0, rz: r0 }, { y: L, rx: r1, rz: r1 }], segs || 6, { sub: 0 }), typeof m === 'string' ? flat(m) : m);
  mesh.quaternion.copy(new Q4().setFromUnitVectors(UP, d.normalize())); mesh.position.copy(A); g.add(mesh); return mesh;
}
function ball(g, r, m, x, y, z) { const rings = [-1, -.7, 0, .7, 1].map(t => ({ y: t * r, rx: Math.sqrt(1 - t * t) * r + .002, rz: Math.sqrt(1 - t * t) * r + .002 })); const b = new Mesh(loftGeometry(rings, 10, { sub: 0 }), typeof m === 'string' ? flat(m) : m); b.position.set(x, y, z); g.add(b); return b; }
function hullLoft(g, H, m) {
  const fr = [-.5, -.46, -.3, 0, .25, .38, .46, .5], wd = [.82, .94, 1, 1, .92, .66, .3, .04], ta = [0, 0, 0, .02, .1, .25, .4, .5], ba = [.4, .22, .02, 0, .02, .15, .4, .72];
  const rings = fr.map((f, i) => { const top = H.top + ta[i] * H.bowRise, bot = H.bot + ba[i] * (H.top - H.bot); return { y: f * H.len, rx: H.B * wd[i] + .001, rz: (top - bot) / 2, cz: -(top + bot) / 2, n: H.n || 2.6 }; });
  const mesh = new Mesh(loftGeometry(rings, 18, { sub: 1, rotX: Math.PI / 2 }), m); g.add(mesh);
  return z => { const f = z / H.len; for (let i = 1; i < fr.length; i++) if (f <= fr[i]) { const t = (f - fr[i - 1]) / (fr[i] - fr[i - 1]); return { w: H.B * (wd[i - 1] + (wd[i] - wd[i - 1]) * t), top: H.top + (ta[i - 1] + (ta[i] - ta[i - 1]) * t) * H.bowRise }; } return { w: .05, top: H.top + .5 * H.bowRise }; };
}


const TAU = Math.PI * 2;
/* a flat ring of short tubes (rope coil, life ring) in the plane through centre c with the given axis: 'x' (faces the camera), 'y' (lies flat) */
function ring(g, c, r, axis, col, th, n, col2) { for (let i = 0; i < (n || 12); i++) { const a0 = i / (n || 12) * TAU, a1 = (i + 1) / (n || 12) * TAU, P = a => axis === 'x' ? [c[0], c[1] + Math.sin(a) * r, c[2] + Math.cos(a) * r] : [c[0] + Math.sin(a) * r, c[1], c[2] + Math.cos(a) * r];
  tube(g, P(a0), P(a1), th, th, col2 && i % 3 === 0 ? col2 : col, 5); } }
function barrel(g, x, z, h, r, col, band) { const m = new Mesh(loftGeometry([{ y: 0, rx: r * .92, rz: r * .92 }, { y: h * .5, rx: r, rz: r }, { y: h, rx: r * .92, rz: r * .92 }], 10, { sub: 0 }), flat(col)); m.position.set(x, 0, z); g.add(m);
  for (const f of [.2, .8]) { const b = new Mesh(loftGeometry([{ y: 0, rx: r * (f < .5 ? .96 : .96) + .02, rz: r * .96 + .02 }, { y: .05, rx: r * .96 + .02, rz: r * .96 + .02 }], 10, { sub: 0 }), flat(band)); b.position.set(x, h * f, z); g.add(b); } }
function ladderOn(g, x, z, y0, y1, col) { for (const dz of [-.18, .18]) tube(g, [x, y0, z + dz], [x, y1, z + dz], .022, .022, col, 5); for (let y = y0 + .2; y < y1 - .05; y += .3) tube(g, [x, y, z - .18], [x, y, z + .18], .018, .018, col, 5); }

/* ---------- the boat ---------- */
const HULLS = {
  crabber: { len: 14, B: 2.4, top: .7, bot: -1.5, bowRise: 1.2, water: -.6, tex: () => TX.plank('#3a6a6a', '#5a2a1e'), rail: '#4a3828' },
  banded: { len: 17, B: 2.7, top: .8, bot: -1.7, bowRise: 1.4, water: -.7, tex: () => TX.banded(), rail: '#3a3a3a' },
  trawler: { len: 21, B: 3.1, top: 1.1, bot: -2.1, bowRise: 1.7, water: -.85, tex: () => TX.steel(), rail: '#c8c8c0' },
};
export function buildBoat(b) {
  const g = new Group(), hk = tierOf(b, 'hull').k, H = HULLS[hk], L = H.len, Z = f => f * L, near = -1;     // near side (-x) faces the camera
  const at = hullLoft(g, H, H.tex());
  const info = { len: L, water: H.water, deck: 0, crew: [], lights: [], rods: [], winch: null, pots: [], harpoonGun: null };
  /* deck, rails, fenders, buoys */
  box(g, H.B * 1.8, .06, L * .82, TX.wood, 0, .02, Z(-.04));
  for (const sd of [1, -1]) { for (let i = 0; i < 9; i++) { const z = Z(-.44 + i * .1), a = at(z); box(g, .06, .08, L * .1 + .02, H.rail, sd * a.w * .97, a.top + .02, z); } }
  if (hk === 'trawler') for (let i = 0; i < 12; i++) { const z = Z(-.44 + i * .075), a = at(z); tube(g, [near * a.w * .95, a.top, z], [near * a.w * .95, a.top + .8, z], .025, .025, '#c8c8c0'); if (i < 11) tube(g, [near * a.w * .95, a.top + .8, z], [near * a.w * .95, a.top + .8, z + L * .075], .02, .02, '#c8c8c0'); }
  for (const z of [-.25, .05]) { const a = at(Z(z)); box(g, .12, .3, .5, '#1a1a1a', near * (a.w + .05), a.top - .35, Z(z)); }     // old tyres as fenders
  ball(g, .17, '#d86a2a', near * (at(Z(-.38)).w + .1), at(Z(-.38)).top - .1, Z(-.38));
  /* wheelhouse */
  const cab = tierOf(b, 'cabin').k, cz = Z(.13), cw = H.B * .95;
  const cl = L * (cab === 'shack' ? .2 : cab === 'cabin' ? .24 : .28), ch = cab === 'shack' ? 2.2 : 2.4, base = hk === 'trawler' ? '#c8ccd0' : '#c8bea6';
  box(g, cw, ch, cl, TX.cabin(base, '#3a6a6a'), 0, ch / 2, cz); box(g, cw + .2, .1, cl + .3, '#3a3a3a', 0, ch + .05, cz);
  box(g, .04, .9, .5, '#2a2a2a', near * (cw / 2 + .01), .9, cz - cl * .3);                                                      // door
  let roof = ch + .1;
  if (cab === 'bridge') { box(g, cw * .9, 1.3, cl * .7, TX.cabin(base, '#3a6a6a'), 0, roof + .65, cz + cl * .1); box(g, cw + .1, .08, cl * .8, '#3a3a3a', 0, roof + 1.34, cz + cl * .1);
    box(g, .08, .08, 1.4, '#2a2a2a', 0, roof + 1.6, cz + cl * .1); tube(g, [0, roof + 1.38, cz + cl * .1], [0, roof + 1.6, cz + cl * .1], .04, .04, '#2a2a2a'); roof += 1.38;
    ball(g, .35, '#c8c8c0', 0, H.bot + .05, Z(.2)); }                                                                          // sonar dome under the keel
  if (cab !== 'shack') { tube(g, [cw * .3, roof, cz - cl * .3], [cw * .3, roof + 2.2, cz - cl * .3], .025, .01, '#d8d8d8'); box(g, .3, .04, .04, '#d8d8d8', cw * .3, roof + 2, cz - cl * .3); }   // radio whip
  /* outside helm on the aft corner of the wheelhouse: a pedestal and a wheel facing the camera (drawn in front of whoever steers) */
  const hz = cz - cl / 2 - .45, hx = near * (cw / 2 + .5);
  box(g, .35, 1, .35, '#4a3828', hx, .5, hz); box(g, .4, .12, .4, '#3a2a1c', hx, 1.02, hz);
  const wheel = []; const wc = [hx - .25, 1.15, hz], wr = .38;
  for (let i = 0; i < 8; i++) { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; wheel.push(tube(g, [wc[0], wc[1] + Math.sin(a0) * wr, wc[2] + Math.cos(a0) * wr], [wc[0], wc[1] + Math.sin(a1) * wr, wc[2] + Math.cos(a1) * wr], .035, .035, '#6a4a2a'));
    if (i % 2 === 0) wheel.push(tube(g, wc, [wc[0], wc[1] + Math.sin(a0) * wr * 1.25, wc[2] + Math.cos(a0) * wr * 1.25], .025, .02, '#6a4a2a')); }
  for (const m of wheel) m.userData.front = true;
  info.helm = { z: hz, wheel: wc };
  /* bilge pump on the after deck */
  const pz = Z(-.2); box(g, .25, .7, .25, '#3a4a3a', near * (H.B * .55), .35, pz); tube(g, [near * H.B * .55, .7, pz], [near * H.B * .55, 1.1, pz + .5], .03, .03, '#6a6a6a'); info.pump = { z: pz };
  info.walk = { z0: Z(-.45), z1: Z(.4) };
  /* engine stacks */
  const ek = tierOf(b, 'engine').k, ez = cz - cl / 2 - .25;
  if (ek === 'old') tube(g, [0, .1, ez], [0, ch + .6, ez], .05, .05, '#2a2a2a');
  else for (const x of ek === 'twin' ? [-.35, .35] : [0]) { tube(g, [x, .1, ez], [x, ch + 1, ez], .12, .1, '#3a3a3a'); box(g, .26, .2, .26, '#111111', x, ch + 1, ez); box(g, .27, .12, .27, '#a02a20', x, ch + .7, ez); }
  info.stack = { z: ez, y: ek === 'old' ? ch + .6 : ch + 1.1 };
  /* mast, boom, lantern */
  const mz = ez - .8, mh = hk === 'trawler' ? 8 : 6.5;
  tube(g, [0, 0, mz], [0, mh, mz], .09, .06, '#5a4430'); tube(g, [0, mh * .55, mz], [near * .2, mh * .35, mz - L * .32], .05, .04, '#5a4430');
  tube(g, [0, mh, mz], [0, .55, Z(.47)], .008, .008, '#3a3a3a'); tube(g, [0, mh, mz], [0, .55, Z(-.48)], .008, .008, '#3a3a3a');                     // stays
  /* pot hauler */
  const wk = tierOf(b, 'winch').k, wz = Z(-.08), wa = at(wz), wx = near * (wa.w - .3);
  if (wk === 'hand') { box(g, .4, .35, .5, '#5a5a50', wx, .25, wz); tube(g, [wx - .05, .1, wz], [wx - .05, 1.6, wz], .04, .04, '#6a6a6a'); tube(g, [wx - .05, 1.6, wz], [near * (wa.w + .4), 1.6, wz], .035, .035, '#6a6a6a'); ball(g, .08, '#3a3a3a', near * (wa.w + .4), 1.5, wz); }
  if (wk === 'power') { box(g, .5, .45, .7, '#2a5a8a', wx, .3, wz); box(g, .3, .3, .3, '#c8a040', wx, .6, wz + .2); tube(g, [wx, .1, wz], [wx, 2.1, wz], .06, .05, '#6a6a6a'); tube(g, [wx, 2.1, wz], [near * (wa.w + .7), 2.1, wz], .05, .05, '#6a6a6a'); ball(g, .1, '#3a3a3a', near * (wa.w + .7), 2, wz); }
  if (wk === 'crane') { box(g, .7, .5, .7, '#c8a020', wx, .25, wz); tube(g, [wx, .4, wz], [wx, 3.2, wz], .14, .1, '#c8a020'); tube(g, [wx, 3, wz], [near * (wa.w + 1.6), 4.2, wz - .5], .09, .06, '#c8a020'); tube(g, [wx, 1.2, wz], [near * (wa.w + .8), 3.6, wz - .3], .05, .04, '#5a5a5a'); ball(g, .14, '#2a2a2a', near * (wa.w + 1.6), 3.9, wz - .5); }
  info.winch = { z: wz, x: near * (wa.w + (wk === 'crane' ? 1.6 : wk === 'power' ? .7 : .4)), y: wk === 'crane' ? 3.9 : wk === 'power' ? 2 : 1.5 };
  info.crew.push({ z: wz - .4, y: 0, n: 'winch' });
  /* crab pots, stacked on the after deck */
  const np = tierOf(b, 'pots').pots, pz0 = Z(-.42);
  for (let i = 0; i < np; i++) { const col = i % 3, row = Math.floor(i / 3), x = (col - 1) * .85 * (H.B / 1.4), z = pz0, y = .3 + row * .58;
    box(g, .75, .55, .8, TX.wire, x, y, z); info.pots.push({ x, z }); }
  /* fish hold */
  /* fish mounts: a spar on posts along the near side with a hook for each mount; the view hangs the catch from them */
  { const nm = tierOf(b, 'rack').mounts, rz0 = Z(-.3), rz1 = Z(.34), rx = near * (cw / 2 + .38), ry = 3.2; info.mounts = [];
    tube(g, [rx, ry, rz0 - .25], [rx, ry, rz1 + .25], .04, .04, '#4a3a2a'); for (const z of [rz0 - .2, rz1 + .2]) tube(g, [rx, .05, z], [rx, ry, z], .055, .055, '#4a3a2a');
    if (nm >= 8) { tube(g, [rx, ry - .45, rz0 - .2], [rx, ry, rz0 + 1], .03, .03, '#4a3a2a'); tube(g, [rx, ry - .45, rz1 + .2], [rx, ry, rz1 - 1], .03, .03, '#4a3a2a'); }
    for (let i = 0; i < nm; i++) { const z = rz0 + (rz1 - rz0) * (nm === 1 ? .5 : i / (nm - 1)); tube(g, [rx, ry, z], [rx, ry - .22, z], .014, .014, '#a8a8a8'); info.mounts.push({ z, y: ry - .22 }); } }
  const hd = tierOf(b, 'hold').k, hz2 = Z(-.18);
  if (hd === 'crate') { box(g, .6, .35, .5, '#8a6a40', .3, .2, hz2); box(g, .6, .35, .5, '#7a5a38', .3, .55, hz2 + .05); }
  if (hd === 'ice') box(g, 1.2, .2, 1, '#5a5a5a', 0, .12, hz2);
  if (hd === 'live') { box(g, 1.3, .7, 1.1, '#3a6a8a', 0, .35, hz2); box(g, 1.32, .08, 1.12, '#2a2a2a', 0, .72, hz2); }
  /* rods in holders on the stern rail */
  const nr = tierOf(b, 'rods').rods;
  for (let i = 0; i < nr; i++) { const z = Z(-.46) + (i % 2) * .4, sd = i < 2 ? near : 1, a = at(z), x = sd * (a.w - .1) * (i < 2 ? 1 : .6), tip = [x + sd * .6, a.top + 2.6, z - 1.2];
    tube(g, [x, a.top - .3, z], [x, a.top + .2, z - .1], .03, .03, '#3a3a3a'); tube(g, [x, a.top, z], tip, .02, .006, '#2a3038'); info.rods.push({ x, y: a.top, z, tip }); }
  info.crew.push({ z: Z(-.36), y: 0, n: 'stern' });
  /* harpoons */
  const hp = tierOf(b, 'harpoon').k;
  if (hp !== 'none') for (let i = 0; i < 3; i++) tube(g, [near * (cw / 2 + .06), .2, cz - cl * .1 + i * .25], [near * (cw / 2 + .06), 2, cz - cl * .1 + i * .25 + .3], .025, .02, '#5a4028');
  if (hp === 'gun') { const gz = Z(.42), a = at(gz); tube(g, [0, a.top - .2, gz], [0, a.top + .5, gz], .1, .08, '#3a3a3a'); box(g, .2, .2, 1.3, '#4a4a4a', 0, a.top + .6, gz + .2, -.15); box(g, .08, .08, .35, '#c8c8c0', 0, a.top + .7, gz + .95, -.15);
    info.harpoonGun = { z: gz, y: a.top + .6 }; info.crew.push({ z: gz - .5, y: 0, n: 'gun' }); }
  else info.crew.push({ z: Z(.36), y: 0, n: 'bow' });
  /* lights */
  const lk = tierOf(b, 'lights').k; ball(g, .14, '#ffd27a', 0, mh + .1, mz); info.lights.push({ y: mh + .1, z: mz, r: 5 });
  if (lk !== 'lantern') for (const z of [cz - cl / 2, cz + cl / 2]) { box(g, .25, .2, .2, '#e8e0c0', near * cw * .35, roof + .15, z); info.lights.push({ y: roof + .15, z, r: 6 }); }
  if (lk === 'search') { tube(g, [0, roof, cz + cl * .3], [0, roof + .3, cz + cl * .3], .06, .06, '#2a2a2a'); box(g, .4, .4, .5, '#3a3a3a', 0, roof + .45, cz + cl * .3); box(g, .36, .36, .04, '#fff8d0', 0, roof + .45, cz + cl * .3 + .26); info.beam = { y: roof + .45, z: cz + cl * .3 + .3 }; }
  /* plating and ram */
  const ak = tierOf(b, 'armor').k;
  if (ak !== 'none') for (const sd of [1, -1]) for (let i = 0; i < 7; i++) { const z = Z(-.38 + i * .11), a = at(z); box(g, .04, .5, L * .1, TX.iron, sd * (a.w + .02), H.water - .05, z); }
  if (ak === 'ram') { const rz = Z(.5); const ram = new Mesh(loftGeometry([{ y: 0, rx: .25, rz: .3 }, { y: 1.1, rx: .02, rz: .05 }], 6, { sub: 0, rotX: Math.PI / 2 }), TX.iron); ram.position.set(0, H.water + .1, rz - .3); g.add(ram); }

  /* ---------- collision layout (read by player.js) and the climbing gear ---------- */
  const z0w = info.walk.z0, z1w = info.walk.z1, rt = z => at(z).top, roofY = ch + .1, y2 = cab === 'bridge' ? roofY + 1.38 : null;
  const solids = [{ z0: -L, z1: z0w, y1: rt(z0w) }, { z0: z1w, z1: L, y1: rt(z1w) }], plats = [{ z0: z0w, z1: z1w, y: 0 }, { z0: -L * .5, z1: z0w + .22, y: rt(z0w) }, { z0: z1w - .22, z1: L * .5, y: rt(z1w) },
    { z0: cz - cl / 2 - .15, z1: cz + cl / 2 + .15, y: roofY }];
  const rows = Math.ceil(np / 3); for (let r = 0; r < rows; r++) { const top = .3 + r * .58 + .275, a = { z0: pz0 - .4, z1: pz0 + .4 }; if (r === 0) solids.push({ z0: a.z0, z1: a.z1, y1: top }); plats.push({ z0: a.z0, z1: a.z1, y: top }); }
  const lz1 = cz + cl / 2 - .32, ladders = [{ z: lz1, y0: 0, y1: roofY, out: -1 }];
  ladderOn(g, near * (cw / 2 + .04), lz1, 0, roofY, '#7a6a50');
  if (y2) { const bz0 = cz + cl * .1 - cl * .35, bz1 = cz + cl * .1 + cl * .35, lz2 = bz0 + .55; plats.push({ z0: bz0, z1: bz1, y: y2 }); ladders.push({ z: lz2, y0: roofY, y1: y2, out: 1 }); ladderOn(g, near * (cw * .45 + .04), lz2, roofY, y2, '#7a6a50'); }
  info.windows = [{ z0: cz - cl / 2 + cl * .08, z1: cz - cl / 2 + cl * .42, y0: ch * .5, y1: ch * .82 }, { z0: cz - cl / 2 + cl * .58, z1: cz - cl / 2 + cl * .92, y0: ch * .5, y1: ch * .82 }];
  const bz = -L / 2 - .12;                                                                                                          // boarding ladder hanging off the stern
  for (const dx of [-.3, .3]) tube(g, [dx, rt(-L * .48) + .1, bz], [dx, H.water - 1.2, bz - .05], .02, .02, '#8a7a5a', 5);
  for (let y = H.water - 1; y < rt(-L * .48); y += .3) tube(g, [-.3, y, bz - .02], [.3, y, bz - .02], .018, .018, '#8a7a5a', 5);
  info.col = { solids, plats, ladders, halfLen: L / 2, walk0: z0w, walk1: z1w, hang: rt(0), board: { z: -L / 2 + .5 }, roofY, roof2: y2 };
  /* deck dressing: life ring on the wheelhouse wall, coils of rope, barrels, a bow anchor, bollards, a vent, nav light, a tattered flag */
  ring(g, [near * (cw / 2 + .05), 1.55, cz - cl * .05], .27, 'x', '#e8e0d0', .05, 12, '#c83a2a');
  ring(g, [near * 1.55, .06, Z(-.3)], .3, 'y', '#a89868', .035, 12); ring(g, [near * 1.55, .12, Z(-.3)], .22, 'y', '#a89868', .035, 12); ring(g, [near * 1.6, .06, Z(.22)], .26, 'y', '#a89868', .03, 12);
  barrel(g, near * 1.7, Z(.3), .8, .3, '#4a3a2a', '#2a2a2a'); barrel(g, near * 1.4, Z(.33), .7, .26, '#3a4a5a', '#2a2a2a');
  { const az = Z(.43), a = at(az), ax = near * (a.w * .98); tube(g, [ax, a.top - .1, az], [ax, a.top - .9, az], .035, .035, '#2a2a2a', 5); tube(g, [ax, a.top - .9, az - .3], [ax, a.top - .9, az + .3], .035, .035, '#2a2a2a', 5);
    tube(g, [ax, a.top - .9, az - .3], [ax, a.top - .6, az - .38], .03, .03, '#2a2a2a', 5); tube(g, [ax, a.top - .9, az + .3], [ax, a.top - .6, az + .38], .03, .03, '#2a2a2a', 5); ring(g, [ax, a.top - .02, az], .09, 'x', '#2a2a2a', .018, 8); }
  for (const z of [Z(-.46), Z(.44)]) { const a = at(z); tube(g, [near * a.w * .9, a.top, z], [near * a.w * .9, a.top + .2, z], .06, .07, '#2a2a2a', 6); }
  tube(g, [near * .9, 0, Z(.22)], [near * .9, .55, Z(.22)], .07, .07, '#5a5a50', 6); box(g, .28, .12, .22, '#5a5a50', near * .9, .62, Z(.22));
  box(g, .1, .1, .1, '#2ac84a', near * (cw / 2 + .05), ch * .9, cz + cl / 2 - .1); info.lights.push({ y: ch * .9, z: cz + cl / 2 - .1, r: 2.2 });
  box(g, .02, .38, .8, '#14100c', 0, mh - .28, mz - .5, 0, 0, .06); box(g, .021, .2, .3, '#a02a20', 0, mh - .2, mz - .3);
  /* bounds */
  g.updateMatrixWorld(true); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], v = new Vector3();
  g.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); mn[0] = Math.min(mn[0], v.x); mn[1] = Math.min(mn[1], v.y); mn[2] = Math.min(mn[2], v.z); mx[0] = Math.max(mx[0], v.x); mx[1] = Math.max(mx[1], v.y); mx[2] = Math.max(mx[2], v.z); } });
  /* split into what stands behind the crew (back) and what stands between them and the camera (front): the near bulwark and hull side, rails, fenders, the wheel */
  const back = new Group(), front = new Group(), lay = { back: [], front: [] };
  g.traverse(o => { if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, out = { back: [[], [], []], front: [[], [], []] };
    for (let t = 0; t < P.count; t += 3) {
      const x = (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3, z = (P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2)) / 3;
      const k = o.userData.front || x < -at(z).w * .8 ? 'front' : 'back', A = out[k];
      for (let j = t; j < t + 3; j++) { A[0].push(P.getX(j), P.getY(j), P.getZ(j)); A[1].push(N.getX(j), N.getY(j), N.getZ(j)); A[2].push(U ? U.getX(j) : 0, U ? U.getY(j) : 0); }
    }
    for (const k of ['back', 'front']) { const A = out[k]; if (!A[0].length) continue; const ng = new geo.constructor(), AC = P.constructor;
      ng.setAttribute('position', new AC(new Float32Array(A[0]), 3)); ng.setAttribute('normal', new AC(new Float32Array(A[1]), 3)); ng.setAttribute('uv', new AC(new Float32Array(A[2]), 2)); ng.computeBoundingSphere();
      (k === 'back' ? back : front).add(new Mesh(ng, o.material)); }
  });
  const root = new Group(); root.add(back); root.add(front); root.visible = false; HT.scene.add(root);
  return { root, back, front, info, bounds: { mn, mx }, stats: boatStats(b), dispose() { HT.scene.remove(root); } };
}

/* ---------- drawing at 54 px per metre. Returns the canvas and where boat-space (z, y) = (0, 0) lands in it ---------- */
export const PXU = 54;
export function renderBoat(B, opt) {
  opt = opt || {}; const b = B.bounds, pad = 8, s = opt.scale || 1;
  const W = Math.ceil((b.mx[2] - b.mn[2]) * PXU * s + pad * 2), H = Math.ceil((b.mx[1] - b.mn[1]) * PXU * s + pad * 2);
  const r = HT.renderer, cam = HT.camera, prevW = M3.SZ, cz = (b.mn[2] + b.mx[2]) / 2, cy = (b.mn[1] + b.mx[1]) / 2;
  B.root.scale.setScalar(s); B.root.rotation.set(0, opt.yaw || 0, 0); B.root.position.set(0, -cy * s, -cz * s); B.root.updateMatrixWorld(true);
  const hidden = []; for (const ch of HT.scene.children) if (ch !== B.root && ch.visible && ch !== HT.world && (ch.isGroup || ch.isMesh)) { hidden.push(ch); ch.visible = false; }
  B.root.visible = true; B.back.visible = opt.layer !== 'front'; B.front.visible = opt.layer !== 'back'; r.setSize(W, H, false); HT.uniforms.uRes.value.set(W, H);
  const sP = cam.position.clone(), sQ = cam.quaternion.clone(), sM = cam.projectionMatrix.clone();
  cam.position.set(-6, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  cam.projectionMatrix.makeOrthographic(-W / PXU / 2, W / PXU / 2, H / PXU / 2, -H / PXU / 2, -100, 100); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  r.render(HT.scene, cam);
  const out = opt.into || document.createElement('canvas'); out.width = W; out.height = H; const gx = out.getContext('2d'); gx.clearRect(0, 0, W, H); gx.drawImage(r.domElement, 0, 0);
  B.root.visible = false; for (const ch of hidden) ch.visible = true;
  cam.position.copy(sP); cam.quaternion.copy(sQ); cam.updateMatrixWorld(true); cam.projectionMatrix.copy(sM); cam.projectionMatrixInverse.copy(sM).invert();
  r.setSize(prevW, prevW, false); HT.uniforms.uRes.value.set(prevW, prevW);
  return { canvas: out, ox: W / 2 - cz * PXU * s, oy: H / 2 + cy * PXU * s };   // pixel of boat z=0 (x axis on screen) and deck y=0
}
export { M3 };
