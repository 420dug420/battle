/* ============================================================
   FISH 3D: fish and pot critters for the boat game, built with the mercenaries' kit (lofted rings, painted textures,
   the lit low-poly material) and drawn by the same renderer at the same scale (54 px per metre).
   Fish space: z forward (nose at +z), y up, x to the left. 1 unit = 1 m.
   A creature = an archetype (body plan) + a species entry (size, palette, pattern, options) + a biome tint + a size rank.
   Parts are built once; each frame their vertices are bent along the spine (fish) or swung and waved (legs, tentacles).
   ============================================================ */
import { HT } from '../rig/humantest.js';
import M3 from '../rig/model3d.js';
import { FISH, CRITTERS } from './species.js';
const { Mesh, Group, Vector3, litMaterial, paintTexture, loftGeometry } = HT;
const Q4 = new Group().quaternion.constructor;

/* ---------- colour ---------- */
const h2r = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const r2h = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function toHsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function fromHsl([h, s, l]) { const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  if (!s) return [l * 255, l * 255, l * 255]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255]; }
const mix = (a, b, k) => { const A = h2r(a), B = h2r(b); return r2h(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); };
const shade = (a, k) => mix(a, k > 0 ? '#ffffff' : '#000000', Math.abs(k));

/* ---------- biomes and size ranks ---------- */
export const BIOMES = {
  shallows: { name: 'Sunlit Shallows', s: 1.25, l: 1.08, mix: ['#e8c060', .08] },
  kelp: { name: 'Kelp Forest', s: .9, l: .95, mix: ['#4a6a2a', .14] },
  open: { name: 'Open Sea', s: 1, l: 1, mix: ['#2a5a9a', .16] },
  abyss: { name: 'The Deep', s: .5, l: .58, mix: ['#0a0e18', .3], glow: '#7af0e0' },
  wreck: { name: 'Drowned Wreck', s: .55, l: .8, mix: ['#6a5a7a', .3], glow: '#c8f070' },
};
export const RANKS = [
  { k: 'tiny', n: 'Tiny', size: .35, value: .2 }, { k: 'small', n: 'Small', size: .65, value: .5 }, { k: 'normal', n: 'Normal', size: 1, value: 1 },
  { k: 'large', n: 'Large', size: 1.8, value: 3 }, { k: 'lunker', n: 'Lunker', size: 5, value: 15 },
];
export const rankOf = k => RANKS.find(r => r.k === k) || RANKS[2];
export function tint(hex, biome) {
  const B = BIOMES[biome]; if (!B) return hex;
  const [h, s, l] = toHsl(h2r(hex)); let c = r2h(...fromHsl([h, Math.min(1, s * B.s), Math.min(.95, l * B.l)]));
  return B.mix ? mix(c, B.mix[0], B.mix[1]) : c;
}

/* ---------- materials ---------- */
const MATS = {};
const mat = (key, w, h, paint) => MATS[key] || (MATS[key] = litMaterial(paintTexture(w, h, paint), {}));
const flat = col => mat('c' + col, 8, 8, T => T.fill(col));
/* skin: u runs round the body (0 and 1 on the back, .5 under the belly), v from tail (0) to nose (1) */
function skin(key, pal, pattern, glow, scars) {
  return mat('s|' + key + '|' + [pal.back, pal.side, pal.belly, pal.accent, pattern, glow, scars].join('|'), 128, 64, T => {
    T.fill(pal.side); T.rect(.36, 0, .64, 1, pal.belly); T.rect(.3, 0, .36, 1, mix(pal.side, pal.belly, .5)); T.rect(.64, 0, .7, 1, mix(pal.side, pal.belly, .5));
    T.rect(0, 0, .14, 1, pal.back); T.rect(.86, 0, 1, 1, pal.back); T.rect(.14, 0, .2, 1, mix(pal.back, pal.side, .5)); T.rect(.8, 0, .86, 1, mix(pal.back, pal.side, .5));
    const A = pal.accent;
    if (pattern === 'spots') T.speckle(160, [A, pal.back], .012, .028, 1);
    if (pattern === 'bars') for (let v = .15; v < .85; v += .11) { T.rect(0, v, .3, v + .05, A); T.rect(.7, v, 1, v + .05, A); }
    if (pattern === 'stripe') { T.rect(.22, 0, .26, 1, A); T.rect(.74, 0, .78, 1, A); }
    if (pattern === 'stripes') for (const u of [.08, .16, .24]) { T.rect(u, 0, u + .025, 1, A); T.rect(1 - u - .025, 0, 1 - u, 1, A); }
    if (pattern === 'mottle') for (let i = 0; i < 40; i++) { const u = Math.random(), v = Math.random(); if (u > .32 && u < .68) continue; T.ell(u, v, .02 + Math.random() * .04, .03 + Math.random() * .05, A); }
    if (pattern === 'bands') for (let v = .12; v < .9; v += .2) T.rect(0, v, 1, v + .07, A);
    if (pattern === 'tiger') for (let v = .1; v < .95; v += .09) { T.line([[0, v], [.3, v + .06]], A, 3); T.line([[1, v], [.7, v + .06]], A, 3); }
    if (pattern === 'scales') { for (let u = 0; u < 1; u += .05) T.line([[u, 0], [u, 1]], shade(pal.side, -.25), .6); for (let v = 0; v < 1; v += .06) T.line([[0, v], [1, v]], shade(pal.side, -.25), .6); }
    if (pattern === 'pleats') for (let u = .36; u < .64; u += .018) T.line([[u, .55], [u, 1]], shade(pal.belly, -.3), .8);   // throat grooves on the front half of the belly
    T.speckle(600, ['#000', '#fff'], .015, .07, 1.1);
    if (glow) for (let v = .15; v < .9; v += .06) { T.ell(.42, v, .012, .02, glow); T.ell(.58, v, .012, .02, glow); }
    if (scars) for (let i = 0; i < 9; i++) { const u = .1 + Math.random() * .8, v = .2 + Math.random() * .6; T.line([[u, v], [u + .06, v + .1]], '#e8dcd0', 1.4); }
  });
}

/* ---------- lofts ---------- */
function along(rings, segs, m) {               // rings: [z, halfWidth, halfHeight, yCentre, xCentre, squareness]
  const r = rings.map(([z, w, h, yc, xc, n]) => ({ y: z, rx: Math.max(w, 1e-4), rz: Math.max(h, 1e-4), cz: -(yc || 0), cx: xc || 0, n: n || 2 }));
  return new Mesh(loftGeometry(r, segs || 14, { sub: 1, rotX: Math.PI / 2 }), m);
}
function upright(rings, segs, m) {             // rings: [y, rx, rz, x, z]
  const r = rings.map(([y, rx, rz, x, z]) => ({ y, rx: Math.max(rx, 1e-4), rz: Math.max(rz, 1e-4), cx: x || 0, cz: z || 0 }));
  return new Mesh(loftGeometry(r, segs || 6, { sub: 0 }), m);
}
const UP = new Vector3(0, 1, 0);
function tubeAB(a, b, r0, r1, m, segs) {        // a tapered tube from point a to point b
  const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), L = d.length() || 1e-3;
  const mesh = upright([[0, r0, r0], [L * .5, (r0 + r1) / 2, (r0 + r1) / 2], [L, r1, r1]], segs || 5, m);
  mesh.quaternion.copy(new Q4().setFromUnitVectors(UP, d.normalize())); mesh.position.copy(A); return mesh;
}

/* ---------- builder ---------- */
function Builder(sp, L, look) {
  const g = new Group(), parts = [];
  let topAt = () => 0, botAt = () => 0, halfW = () => 0, hinge = null;
  const add = (mesh, opt) => { g.add(mesh); mesh.updateMatrix(); mesh.geometry.applyMatrix4(mesh.matrix); mesh.position.set(0, 0, 0); mesh.quaternion.set(0, 0, 0, 1); mesh.scale.set(1, 1, 1);
    parts.push(Object.assign({ mesh, base: Float32Array.from(mesh.geometry.attributes.position.array) }, opt || {})); return mesh; };
  const P = look.pal, C = look.col;
  const f = {
    L, P, C, look,
    prof(list, m) {                              // list from the nose: [t, w, h, yc] as fractions of L
      const rings = list.map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0), 0, r[4]]).reverse();
      add(along(rings, 16, m || look.skin));
      const R = rings.slice().sort((a, b) => a[0] - b[0]);
      const lerp = (z, k) => { if (z <= R[0][0]) return R[0][k]; for (let i = 1; i < R.length; i++) if (z <= R[i][0]) { const t = (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return R[i - 1][k] + (R[i][k] - R[i - 1][k]) * t; } return R[R.length - 1][k]; };
      topAt = z => lerp(z, 2) + lerp(z, 3); botAt = z => lerp(z, 3) - lerp(z, 2); halfW = z => lerp(z, 1);
    },
    Z: t => L * (.5 - t), top: z => topAt(z), bot: z => botAt(z), wid: z => halfW(z),
    plates(list, m) { add(along(list.map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0), 0, 3.2]).reverse(), 8, m)); },
    eye(t, yf, rf, iris) {                       // t from nose, y and radius as fractions of L
      const z = f.Z(t), y = L * yf, r = L * rf, inset = r * .45;
      for (const sd of [1, -1]) { const x = sd * (halfW(z) - inset);
        add(along([[z - r, r * .15, r * .15, y, x], [z - r * .7, r * .7, r * .7, y, x], [z, r, r, y, x], [z + r * .7, r * .7, r * .7, y, x], [z + r, r * .15, r * .15, y, x]], 10, flat(look.eyeWhite || '#e8e2c8')));
        add(along([[z - r * .62, .001, r * .2, y, x + sd * r * .82], [z, .001, r * .64, y, x + sd * r * .92], [z + r * .62, .001, r * .2, y, x + sd * r * .82]], 8, flat(iris || look.iris)));
        add(along([[z - r * .3, .001, r * .1, y, x + sd * r * .96], [z, .001, r * .34, y, x + sd * r], [z + r * .3, .001, r * .1, y, x + sd * r * .96]], 6, flat('#050505'))); }
    },
    jaw(t0, t1, wf, hf, o) {                     // lower jaw from t0 (front) back to the hinge at t1
      o = o || {}; const z0 = f.Z(t0), z1 = f.Z(t1), w = L * wf, h = L * hf, yb = botAt((z0 + z1) / 2) + (o.drop || 0) * L;
      hinge = { z: z1, y: botAt(z1) + h * .4 + (o.drop || 0) * L };
      add(along([[z1, w * .9, h * .5, yb + h * .4], [(z0 + z1) / 2, w * .85, h * .55, yb + h * .3], [z0 - w * .1, w * .3, h * .3, yb + h * .4]], 10, o.plate || look.skin), { jaw: true });
      add(along([[z1, w * .7, h * .25, yb + h * .72], [z0, w * .2, h * .1, yb + h * .72]], 8, flat(look.mouth || '#6a2a2a')), { jaw: true });
      const lip = () => yb + h * .95;
      if (o.fangs) for (let i = 0; i < o.fangs; i++) { const u = i / Math.max(1, o.fangs - 1), zz = z0 - (z0 - z1) * u * .85, x = (i % 2 ? 1 : -1) * w * .5, ln = L * o.fangLen * (i < 2 ? 1.25 : .75 - u * .2), bw = ln * .12;
        const top = upright([[-ln, .0015, .0015, x, zz], [0, bw, bw, x, zz]], 5, flat(look.tooth)); top.geometry.translate(0, lip() + h * .25, 0); add(top);
        const bot = upright([[0, bw, bw, -x * .9, zz - w * .2], [ln * .8, .0015, .0015, -x * .9, zz - w * .2]], 5, flat(look.tooth)); bot.geometry.translate(0, lip() - h * .2, 0); add(bot, { jaw: true }); }
      if (o.tusks) for (const sd of [1, -1]) { const zz = z0 - w * .2, ln = L * o.tusks, bw = ln * .14;   // two great fangs at the front of the lower jaw
        const tk = upright([[0, bw, bw, sd * w * .45, zz], [ln * .6, bw * .6, bw * .6, sd * w * .42, zz + ln * .05], [ln, .002, .002, sd * w * .38, zz + ln * .12]], 6, flat(look.tooth)); tk.geometry.translate(0, lip() - h * .1, 0); add(tk, { jaw: true }); }
      if (o.blades) for (const sd of [1, -1]) {
        add(along([[z0 + w * .1, L * .004, h * .05, yb + h * .6, sd * w * .7], [z0 - w * .1, L * .006, h * .5, yb + h * 1.1, sd * w * .95], [z1 + w * .6, L * .007, h * .3, yb + h * .9, sd * w * 1.05]], 6, flat(look.tooth)), { jaw: true });
        add(along([[z0 + w * .1, L * .004, h * .05, yb + h * 1.7, sd * w * .7], [z0 - w * .1, L * .006, h * .5, yb + h * 1.2, sd * w * .95], [z1 + w * .6, L * .007, h * .3, yb + h * 1.4, sd * w * 1.05]], 6, flat(look.tooth))); }
    },
    sucker(t, rf) { const z = f.Z(t), r = L * rf, cy = (topAt(z) + botAt(z)) / 2; add(along([[z - r * .3, r * .9, r * .9, cy], [z, r, r, cy], [z + r * .05, r * .3, r * .3, cy]], 12, flat(look.mouth || '#6a2a2a')));
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, x = Math.cos(a) * r * .65, y = cy + Math.sin(a) * r * .65; add(tubeAB([x, y, z], [x * .8, y + (cy - y) * .2, z + r * .3], r * .08, .001, flat(look.tooth))); } },
    fin(tf, tb, hf, hb, o) {                     // a thin fin; h > 0 rises from the back, h < 0 hangs from the belly
      o = o || {}; const zf = f.Z(tf), zb = f.Z(tb), up = hf > 0, th = L * .006, rings = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8, z = zf + (zb - zf) * u, h = L * Math.abs(hf + (hb - hf) * u) * Math.sin(Math.PI * Math.min(1, u * 1.1 + .06)) * (o.spiny ? (1 - .3 * (i % 2)) : 1);
        rings.push([z, th, Math.max(h / 2, .001), (up ? topAt(z) : botAt(z)) + (up ? 1 : -1) * (h / 2 - L * .004)]); }
      add(along(rings, 6, flat(o.col || C.fin)), o.ribbon ? { ribbon: true } : null);
    },
    pecs(t, xf, yf, lf, col) { const z = f.Z(t), ln = L * lf; for (const sd of [1, -1]) { const m = along([[z + ln * .2, .002, .004, 0], [z, ln * .35, ln * .05, 0], [z - ln * .7, ln * .25, .003, 0]], 6, flat(col || C.fin));
      m.position.set(sd * (L * xf + ln * .3), L * yf, 0); m.rotation.z = sd * .5; add(m); } },
    spike(t, hf, col, ang) {                     // a spine on the back (ang 0) or round the body (ang in radians, 0 = up)
      const z = f.Z(t), h = L * hf, a = ang || 0, cy = (topAt(z) + botAt(z)) / 2, ry = (topAt(z) - botAt(z)) / 2, rx = halfW(z);
      const bx = Math.sin(a) * rx * .95, by = cy + Math.cos(a) * ry * .95, tip = [bx + Math.sin(a) * h, by + Math.cos(a) * h, z - h * .3];
      add(tubeAB([bx, by, z], tip, h * .18, .002, flat(col || C.fin)));
    },
    barbels(t, n, lf, col) { const z = f.Z(t); for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1, yy = botAt(z) + L * .01 * (i >> 1), x = sd * halfW(z) * .8;
      add(tubeAB([x, yy, z], [x * 1.8, yy - L * lf * .4, z - L * lf * .9], L * .006, L * .0015, flat(col || C.fin)), { ribbon: true }); } },
    lure(t, lf, glowCol) { const z = f.Z(t), a = [0, topAt(z), z], m = [0, topAt(z) + L * lf * .7, z + L * lf * .3], e = [0, topAt(z) + L * lf * .55, z + L * lf * .7];
      add(tubeAB(a, m, L * .008, L * .005, flat(C.fin))); add(tubeAB(m, e, L * .005, L * .003, flat(C.fin)));
      const r = L * .025; add(along([[e[2] - r, r * .2, r * .2, e[1] - r], [e[2], r, r, e[1] - r], [e[2] + r, r * .2, r * .2, e[1] - r]], 8, flat(glowCol || '#d8ffe0'))); },
    finlets(t0, t1, n, col) { for (let i = 0; i < n; i++) { const tt = t0 + (t1 - t0) * i / (n - 1); f.fin(tt, tt + .02, .02, .01, { col }); f.fin(tt, tt + .02, -.018, -.01, { col }); } },
    tail(t, hf, lf, fork, o) {                   // two lobes swept back
      o = o || {}; const z = f.Z(t), h = L * hf, ln = L * lf;
      for (const sd of [1, -1]) { const big = o.shark && sd > 0 ? 1.4 * (o.up || 1) : o.shark ? .7 : 1, lnS = ln * (sd > 0 ? (o.upLen || 1) : 1), rings = [];
        for (let i = 0; i <= 6; i++) { const u = i / 6; rings.push([z - lnS * u * (1 + fork * u), L * .004 * (1 - u * .7), Math.max(.001, h * .18 * (1 - u) * big + .001), sd * h * big * Math.pow(u, .8) * .95 + (o.lift || 0) * L]); }
        add(along(rings, 6, flat(o.col || C.fin))); }
    },
    fluke(t, span, lf) {                         // whale flukes: two horizontal lobes
      const z = f.Z(t), h = L * span, ln = L * lf;
      for (const sd of [1, -1]) { const rings = []; for (let i = 0; i <= 6; i++) { const u = i / 6; rings.push([z - ln * u * (1 + .4 * u), Math.max(.001, h * .2 * (1 - u) + .001), L * .006 * (1 - u * .6), 0, sd * h * Math.pow(u, .7)]); } add(along(rings, 6, flat(C.fin))); }
    },
    lobes(t, xf, yf, lf, col) {                  // lobe fins: a fleshy stalk with a fin on the end (Rhizodus, coelacanths)
      const z = f.Z(t), ln = L * lf; for (const sd of [1, -1]) {
        const a = [sd * L * xf, L * yf, z], b = [sd * (L * xf + ln * .35), L * yf - ln * .3, z - ln * .35];
        add(tubeAB(a, b, ln * .16, ln * .1, look.skin));
        const m = along([[b[2] + ln * .05, .004, ln * .1, b[1], b[0]], [b[2] - ln * .3, .004, ln * .3, b[1] - ln * .15, b[0] + sd * ln * .1], [b[2] - ln * .75, .003, .002, b[1] - ln * .3, b[0] + sd * ln * .15]], 6, flat(col || C.fin)); add(m); }
    },
    paddle(t, hf, lf) { const z = f.Z(t), h = L * hf; add(along([[z, L * .006, h, 0], [z - L * lf * .5, L * .006, h * .9, 0], [z - L * lf, L * .004, h * .4, 0]], 8, flat(C.fin))); },
    /* critters: coordinates are fractions of L */
    shell(list, m) { add(along(list.map(r => [L * r[0], L * r[1], L * r[2], L * (r[3] || 0), 0, r[4] || 2.6]), 14, m || look.skin)); },
    leg(pts, r, o) { o = o || {}; for (let i = 0; i < pts.length - 1; i++) add(tubeAB(pts[i].map(v => v * L), pts[i + 1].map(v => v * L), L * r * (1 - i * .25), L * r * (.8 - i * .25), flat(o.col || C.fin)), { swing: Object.assign({ pivot: pts[0].map(v => v * L) }, o) }); },
    tentacle(base, dir, lf, rf, o) { o = o || {}; const n = 6, pts = []; for (let i = 0; i <= n; i++) pts.push([base[0] + dir[0] * lf * i / n, base[1] + dir[1] * lf * i / n, base[2] + dir[2] * lf * i / n]);
      for (let i = 0; i < n; i++) add(tubeAB(pts[i].map(v => v * L), pts[i + 1].map(v => v * L), L * rf * (1 - i / n) + .001, L * rf * (1 - (i + 1) / n) + .001, flat(o.col || C.fin)), { wave: Object.assign({ pivot: base.map(v => v * L) }, o) }); },
    ball(x, y, z, rf, col, opt) { const r = L * rf; add(along([[z * L - r, r * .2, r * .2, y * L, x * L], [z * L - r * .6, r * .8, r * .8, y * L, x * L], [z * L, r, r, y * L, x * L], [z * L + r * .6, r * .8, r * .8, y * L, x * L], [z * L + r, r * .2, r * .2, y * L, x * L]], 10, flat(col)), opt); },
  };
  return { f, g, parts, hingeRef: () => hinge };
}

/* ---------- archetypes (body plans). p = the species' options ---------- */
const prof = (f, list, k) => f.prof(list.map(r => [r[0], r[1] * (k.w || 1), r[2] * (k.h || 1), (r[3] || 0) * (k.h || 1)]));
export const ARCH = {
  fusi(f, p) { prof(f, [[0, .006, .01], [.08, .03, .05, .004], [.25, .045, .075, .006], [.5, .042, .07, .004], [.72, .028, .045], [.85, .013, .022], [.92, .01, .018]], p);
    const hh = p.h || 1; f.jaw(.01, .07, .02, .012 * hh); f.eye(.07, .012 * hh, .03 * (p.eye || 1));
    if (p.dorsals === 3) { f.fin(.28, .38, .05 * hh, .04 * hh); f.fin(.42, .55, .045 * hh, .035 * hh); f.fin(.58, .7, .035 * hh, .03 * hh); f.barbels(.03, 1, .04); }
    else { f.fin(.38, .58, .07 * hh, .04 * hh, { spiny: p.spiny }); if (!p.noAdipose) f.fin(.74, .8, .03 * hh, .02 * hh); }
    f.fin(.66, .78, -.045 * hh, -.03 * hh); f.pecs(.2, .024, -.03 * hh, .09); f.tail(.9, .1 * hh, .09, p.fork == null ? .2 : p.fork);
    if (p.finlets) f.finlets(.76, .86, 4); },
  deep(f, p) { prof(f, [[0, .01, .02, -.01], [.1, .05, .1], [.28, .07, .15, .01], [.5, .065, .14, .01], [.72, .04, .08], [.84, .02, .04], [.9, .016, .034]], p);
    const hh = p.h || 1, mo = p.mouth || 1; f.jaw(-.02, p.bigMouth ? .2 : .14, .06 * mo, .04 * hh * mo, { fangs: p.fangs, fangLen: .05 });
    f.eye(.1, .03 * hh, .045 * (p.eye || 1)); f.fin(.22, .44, .14 * hh, .11 * hh, { spiny: true }); f.fin(.46, .74, .14 * hh, .1 * hh);
    f.fin(.58, .78, -.12 * hh, -.08 * hh); f.pecs(.2, .05, -.02, .1); f.tail(.9, .12 * hh, .11, p.fork == null ? .05 : p.fork);
    if (p.head) f.plates([[0, .03, .04, -.01], [.05, .07, .11], [.16, .08, .15, .01], [.2, .07, .14, .01]], f.look.plate); },
  tuna(f, p) { prof(f, [[0, .01, .012], [.1, .05, .06], [.3, .08, .1, .005], [.55, .07, .085], [.75, .035, .04], [.86, .012, .014], [.9, .01, .012]], p);
    f.jaw(0, .08, .03, .02); f.eye(.08, .02, .025); f.fin(.3, .42, .09, .03, { spiny: true }); f.fin(.48, .6, .1 * (p.sail || 1), .04); f.fin(.52, .62, -.09 * (p.sail || 1), -.03);
    f.finlets(.65, .84, 6); f.pecs(.2, .05, -.01, .14 * (p.pec || 1)); f.tail(.9, .2, .1, .6); },
  bill(f, p) { prof(f, [[0, .002, .002, .01], [.18, .006, .008, .01], [.25, .022, .03], [.33, .05, .07, .004], [.5, .06, .085, .006], [.68, .045, .06], [.82, .018, .025], [.88, .012, .018]], p);
    f.jaw(.23, .27, .02, .012); f.eye(.255, .006, .022); f.fin(.34, .62, .2 * (p.sail || 1), .1 * (p.sail || 1), { spiny: true });
    f.fin(.58, .7, -.05, -.05); f.pecs(.35, .02, -.05, .16); f.tail(.86, .2, .1, .55); },
  eel(f, p) { prof(f, [[0, .012, .014], [.05, .028, .032], [.15, .036, .042], [.5, .036, .04], [.8, .026, .03], [.95, .01, .016], [1, .002, .004]], p);
    f.jaw(.005, .06, .022, .014, { fangs: p.fangs, fangLen: .02 }); f.eye(.04, .014, .012 * (p.eye || 1));
    f.fin(p.crestAt || .2, 1, .03 * (p.crest || 1), .02, { ribbon: true, col: p.crestCol }); f.fin(.45, 1, -.02, -.015, { ribbon: true }); if (!p.noPecs) f.pecs(.12, .03, -.005, .04);
    if (p.frills) for (let i = 0; i < 6; i++) f.spike(.08 + i * .012, .03, p.crestCol || f.C.fin, Math.PI * (.5 + (i % 2))); },
  shark(f, p) { const bl = p.blunt || 1;
    prof(f, [[0, .006 * bl * bl, .008 * bl, .006], [.06, .04 * bl, .045 * bl, .004], [.2, .07, .075], [.4, .075, .08], [.65, .045, .05], [.82, .018, .02], [.88, .012, .014]], p);
    const jw = p.jaw || 1; f.jaw(.08 * (p.mega ? .6 : 1), .18 + (p.mega ? .04 : 0), .045 * jw, .025 * jw, { drop: -.025, fangs: p.teeth || 6, fangLen: .015 * (p.teethLen || 1) });
    f.eye(.1, .015, .016 * (p.eye || 1), p.iris);
    f.fin((p.dorsalAt || .32), (p.dorsalAt || .32) + .18, .14 * (p.dorsal || 1), .02); f.fin(.68, .74, .04, .01); f.fin(.62, .7, -.035, -.01); f.pecs(.28, .06, -.05, .2 * (p.pec || 1));
    f.tail(.86, .22 * (p.tailH || 1), .12 * (p.tailLen || 1), p.round ? 0 : .3, { shark: !p.round, lift: .01, upLen: p.thresher || 1 });
    if (p.hammer) f.plates([[-.01, .03, .01, .01], [.01, .16, .012, .01], [.04, .17, .012, .01], [.06, .03, .02, .01]], f.look.skin);
    if (p.goblin) f.plates([[-.12, .004, .002, .02], [-.06, .02, .008, .016], [.02, .03, .015, .01]], f.look.skin);
    if (p.barbels) f.barbels(.02, 2, .06);
    if (p.gills) for (let i = 0; i < p.gills; i++) f.fin(.16 + i * .018, .165 + i * .018, .001, .001); },
  whale(f, p) { prof(f, [[0, .04, .025, -.012], [.05, .075, .055, -.004], [.2, .095, .08], [.45, .085, .075], [.7, .05, .045], [.85, .02, .02], [.93, .012, .012]], p);
    f.jaw(-.005, .23, .085, .055, { drop: .01 }); f.eye(.23, -.012, .008, p.iris);
    f.pecs(.3, .07, -.05, .16); f.fin(.74, .79, .025, .015); f.fluke(.92, .14, .07);
    if (p.barnacles) for (let i = 0; i < 14; i++) f.spike(.04 + (i % 7) * .05, .006, '#d8d0c0', (i * 1.9) % (Math.PI * 2)); },
  lobefin(f, p) { prof(f, [[0, .018, .016, -.004], [.05, .045, .035], [.16, .07, .06], [.3, .08, .07], [.55, .07, .062], [.75, .045, .045], [.88, .02, .025], [.95, .01, .015]], p);
    f.jaw(0, .2, .055, .022, { fangs: 12, fangLen: .016, tusks: .07 }); f.eye(.12, .03, .012, p.iris);
    f.lobes(.22, .06, -.045, .14); f.lobes(.52, .05, -.05, .1);
    f.fin(.62, .7, .07, .04); f.fin(.76, .84, .06, .03); f.fin(.68, .78, -.05, -.03); f.tail(.94, .07, .06, 0); },
  puff(f, p) { prof(f, [[0, .025, .025], [.1, .12, .12], [.35, .2, .19], [.6, .16, .15], [.8, .06, .06], [.88, .03, .03]], p);
    f.jaw(-.01, .05, .03, .02); f.eye(.12, .06, .045); f.fin(.68, .8, .06, .03); f.fin(.68, .8, -.06, -.03); f.pecs(.25, .15, .0, .07); f.tail(.86, .08, .06, 0);
    for (let i = 0; i < 26; i++) { const t = .15 + (i % 6) * .1, a = (i * 2.4) % (Math.PI * 2); f.spike(t, .05 * (p.spikes || 1), f.P.back, a); } },
  angler(f, p) { prof(f, [[0, .08, .06, -.01], [.12, .18, .14], [.35, .17, .15], [.6, .08, .08], [.8, .04, .04], [.88, .02, .03]], p);
    f.jaw(-.03, .3, .16, .07 * (p.mouth || 1), { fangs: 9, fangLen: .07 }); f.eye(.18, .1, .025); f.lure(.12, .3 * (p.lure || 1), f.look.glow || '#d8ffe0');
    f.fin(.6, .75, .06, .03); f.fin(.6, .75, -.06, -.03); f.pecs(.4, .15, -.05, .12); f.tail(.86, .1, .08, 0); },
  cat(f, p) { prof(f, [[0, .03, .015, -.01], [.08, .08, .05], [.3, .09, .07], [.55, .06, .06], [.8, .03, .035], [.9, .015, .02]], p);
    f.jaw(-.01, .12, .07, .025); f.eye(.08, .03, .014); f.barbels(.03, 6, .14 * (p.barb || 1)); f.fin(.25, .35, .1, .05, { spiny: true }); f.fin(.5, .88, -.04, -.03); f.fin(.7, .8, .03, .02); f.pecs(.18, .08, -.04, .12); f.tail(.9, .08, .07, .1); },
  cuda(f, p) { const sn = p.snout || 0; prof(f, [[0, .004, .006], [.06 + sn, .015, .02], [.18 + sn * .5, .03, .04], [.4, .035, .045], [.62, .03, .04], [.82, .015, .02], [.9, .01, .014]], p);
    f.jaw(.005, .12 + sn, .015, .012, { fangs: 8, fangLen: .015 }); f.eye(.12 + sn * .8, .014, .022); f.fin(.3, .38, .05, .02, { spiny: true }); f.fin(.64, .74, .05, .03); f.fin(.62, .72, -.045, -.03); f.pecs(.25, .03, -.02, .08); f.tail(.9, .11, .08, .4); },
  tall(f, p) { const hh = p.h || 1; prof(f, [[0, .01, .03], [.1, .03, .2 * hh], [.35, .035, .3 * hh], [.6, .03, .25 * hh], [.8, .015, .08 * hh], [.88, .01, .05 * hh]], { w: p.w });
    f.jaw(0, .06, .015, .02); f.eye(.12, .04 * hh, .05 * (p.eye || 1));
    if (p.mola) { f.fin(.55, .8, .4, .05); f.fin(.55, .8, -.4, -.05); f.paddle(.86, .22, .08); } else { f.fin(.3, .7, .1, .05); f.fin(.4, .75, -.1, -.05); f.tail(.88, .12, .08, .1); }
    f.pecs(.25, .03, 0, .07); },
  fang(f, p) { prof(f, [[0, .01, .03, -.01], [.1, .07, .1], [.24, .08, .11], [.45, .06, .08, .004], [.7, .035, .045], [.86, .016, .022], [.92, .012, .018]], p);
    f.jaw(0, .2, .08, .045, { fangs: 7, fangLen: .07 * (p.fangs || 1) }); f.eye(.14, .04, .06 * (p.eye || 1));
    for (let i = 0; i < 5; i++) f.spike(.3 + i * .1, .03, f.C.fin); f.fin(.7, .82, -.05, -.06); f.pecs(.28, .06, -.05, .08); f.tail(.92, .09, .08, .2);
    if (p.lure) f.barbels(.06, 1, .3, f.look.glow || '#d8ffe0'); },
  lamprey(f, p) { prof(f, [[0, .03, .03], [.05, .032, .034], [.15, .034, .038], [.5, .034, .036], [.8, .025, .028], [.95, .01, .014], [1, .002, .004]], p);
    f.sucker(.0, .03); f.eye(.08, .016, .01); f.fin(.6, 1, .025, .02, { ribbon: true }); f.fin(.75, 1, -.02, -.015, { ribbon: true }); },
  armored(f, p) { prof(f, [[0, .03, .04, -.02], [.06, .08, .09], [.2, .1, .12, .01], [.4, .095, .11, .01], [.6, .07, .08], [.78, .035, .04], [.88, .02, .028]], p);
    f.plates([[0, .035, .045, -.015], [.03, .082, .085], [.12, .105, .125, .01], [.2, .104, .126, .012], [.23, .09, .11, .012]], f.look.plate);
    f.jaw(0, .17, .085, .05, { blades: true, plate: f.look.plate }); f.eye(.08, .055, .025, '#d8c040');
    f.fin(.38, .6, .16, .1, { spiny: true }); f.fin(.58, .78, -.06, -.06); f.pecs(.22, .07, -.07, .14); f.tail(.88, .2, .12, .45, { shark: true });
    if (p.scutes) for (let i = 0; i < 8; i++) f.spike(.25 + i * .07, .015, f.P.belly); },
  /* pot critters. coords are fractions of L with z forward, y up; legs swing, tentacles wave */
  crab(f, p) { const sq = p.spider ? .6 : 1; f.shell([[-.2 * sq, .05, .02, .05], [-.12, .22 * sq, .1, .07], [.05, .25 * sq, .12, .08], [.18 * sq, .2 * sq, .08, .07], [.24 * sq, .05, .02, .06]]);
    const legs = p.spider ? [-.08, 0, .08, .14] : [-.12, -.04, .04, .1], reach = p.spider ? 1.8 : 1;
    legs.forEach((z, i) => { for (const sd of [1, -1]) f.leg([[sd * .2 * sq, .06, z], [sd * .38 * reach, .14, z - .04], [sd * .5 * reach, -.02, z - .08]], .025, { amp: .45, phase: i * 1.3 + (sd > 0 ? 0 : Math.PI), axis: [0, 0, 1] }); });
    for (const sd of [1, -1]) { f.leg([[sd * .16, .07, .16], [sd * .26, .1, .3], [sd * .2, .12, .42]], .04, { amp: .25, phase: sd, axis: [0, 1, 0] }); f.ball(sd * .19, .13, .45, .07 * (p.claw || 1), f.C.fin, { swing: { pivot: [sd * .2 * f.L, .12 * f.L, .42 * f.L], amp: .3, phase: sd * 2, axis: [0, 1, 0] } }); }
    const es = p.eyes || 2; for (let i = 0; i < es; i++) { const x = (i - (es - 1) / 2) * .05; f.leg([[x, .14, .18], [x * 1.2, .22 + (i % 2) * .05, .22]], .01, { amp: .2, phase: i, axis: [1, 0, 0] }); f.ball(x * 1.2, .24 + (i % 2) * .05, .22, .022 * (p.eyeSize || 1), f.look.eyeCol || '#101010'); }
    if (p.shell) f.shell([[-.3, .04, .04, .2], [-.15, .2, .2, .22], [.05, .22, .2, .22], [.15, .1, .1, .2]], f.look.shellMat); },
  lobster(f, p) { f.shell([[-.55, .02, .015, .05], [-.45, .08, .04, .05], [-.2, .1, .06, .06], [0, .11, .08, .07], [.2, .08, .07, .07], [.3, .03, .03, .06]]);
    [-.05, .03, .1, .16].forEach((z, i) => { for (const sd of [1, -1]) f.leg([[sd * .08, .04, z], [sd * .22, .08, z - .03], [sd * .3, -.03, z - .06]], .015, { amp: .4, phase: i * 1.3 + (sd > 0 ? 0 : 3), axis: [0, 0, 1] }); });
    for (const sd of [1, -1]) { f.leg([[sd * .07, .06, .22], [sd * .16, .07, .38], [sd * .14, .08, .5]], .03, { amp: .2, phase: sd, axis: [0, 1, 0] }); f.ball(sd * .14, .08, .58, .07, f.C.fin, { swing: { pivot: [sd * .14 * f.L, .08 * f.L, .5 * f.L], amp: .25, phase: sd * 2, axis: [0, 1, 0] } });
      f.tentacle([sd * .03, .08, .3], [sd * .3, .4, .9], .9, .006, { amp: .25, phase: sd * 1.5, k: 3 }); }
    for (const sd of [1, -1]) f.ball(sd * .04, .1, .3, .02, '#101010'); },
  shrimp(f, p) { f.shell([[-.45, .01, .01, .08], [-.35, .05, .06, .1], [-.1, .07, .09, .12], [.15, .07, .08, .12], [.3, .03, .03, .11], [.42, .005, .005, .1]]);
    [-.1, -.02, .06, .14, .2].forEach((z, i) => { for (const sd of [1, -1]) f.leg([[sd * .04, .05, z], [sd * .08, -.05, z - .02]], .006, { amp: .5, phase: i * .9 + (sd > 0 ? 0 : 3), axis: [1, 0, 0] }); });
    for (const sd of [1, -1]) f.tentacle([sd * .02, .14, .35], [sd * .15, .3, .9], 1.1, .004, { amp: .3, phase: sd, k: 4 });
    for (const sd of [1, -1]) f.ball(sd * .03, .15, .3, .02, '#101010'); },
  isopod(f, p) { const segs = 9; f.shell(Array.from({ length: segs }, (_, i) => { const t = i / (segs - 1); return [-.4 + t * .8, .02 + .2 * Math.sin(Math.PI * (t * .9 + .05)), .02 + .1 * Math.sin(Math.PI * (t * .9 + .05)) * (i % 2 ? .9 : 1), .1, 2.2]; }));
    for (let i = 0; i < 7; i++) for (const sd of [1, -1]) f.leg([[sd * .14, .06, -.25 + i * .07], [sd * .24, -.02, -.27 + i * .07]], .012, { amp: .5, phase: i * .8 + (sd > 0 ? 0 : 3), axis: [0, 0, 1] });
    for (const sd of [1, -1]) { f.ball(sd * .09, .13, .36, .035, f.look.eyeCol || '#2a2a2a'); f.tentacle([sd * .05, .1, .4], [sd * .3, .1, .9], .5, .008, { amp: .2, phase: sd, k: 2 }); } },
  squid(f, p) { f.shell([[-.5, .005, .005, .05, 0, 2], [-.4, .06, .06, .05, 0, 2], [-.1, .1, .1, .05, 0, 2], [.15, .09, .09, .05, 0, 2], [.25, .07, .07, .05, 0, 2]]);
    for (const sd of [1, -1]) f.ball(sd * .07, .08, .2, .035, f.look.eyeCol || '#1a1a1a');
    f.shell([[-.5, .14, .004, .05, 0, 2], [-.4, .16, .004, .05, 0, 2], [-.3, .04, .004, .05, 0, 2]], undefined);
    const n = p.arms || 8; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; f.tentacle([Math.cos(a) * .05, .05 + Math.sin(a) * .05, .25], [Math.cos(a) * .12, Math.sin(a) * .12, 1], (i < 2 ? .7 : .4) * (p.arm || 1), .02, { amp: .35, phase: i * .7, k: 3 }); } },
  octo(f, p) { f.shell([[-.25, .02, .02, .25, 0, 2], [-.2, .12, .14, .25, 0, 2], [0, .16, .16, .22, 0, 2], [.12, .13, .12, .18, 0, 2], [.2, .06, .05, .15, 0, 2]]);
    for (const sd of [1, -1]) f.ball(sd * .1, .2, .16, .035, f.look.eyeCol || '#e0c060');
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; f.tentacle([Math.cos(a) * .08, .1, .1 + Math.sin(a) * .06], [Math.cos(a) * .8, -.6, Math.sin(a) * .6 + .1], .55, .035, { amp: .4, phase: i * .8, k: 3 }); } },
  worm(f, p) { prof(f, [[0, .06, .06], [.1, .08, .08], [.5, .07, .07], [.9, .05, .05], [1, .01, .01]], p); f.sucker(0, .07);
    for (let i = 0; i < 12; i++) f.spike(.1 + i * .07, .03, f.C.fin, (i * 1.7) % (Math.PI * 2)); },
  blob(f, p) { f.shell([[-.3, .02, .02, .2, 0, 2], [-.22, .2, .18, .2, 0, 2], [0, .26, .24, .22, 0, 2], [.18, .2, .2, .22, 0, 2], [.26, .06, .08, .2, 0, 2]]);
    for (let i = 0; i < 9; i++) { const x = -.1 + (i % 3) * .1, y = .27 + Math.floor(i / 3) * .05; f.ball(x, y, .2 + (i % 2) * .03, .025 + (i % 3) * .008, '#e8e2c8'); f.ball(x, y, .228 + (i % 2) * .03, .011, '#101010'); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; f.tentacle([Math.cos(a) * .15, .05, Math.sin(a) * .15], [Math.cos(a) * .5, -.7, Math.sin(a) * .5], .35, .03, { amp: .5, phase: i, k: 2 }); }
    for (let i = 0; i < 7; i++) f.leg([[-.12 + i * .04, .17, .28], [-.12 + i * .04, .1, .3]], .012, { amp: .1, phase: i, axis: [1, 0, 0], col: '#e0d8c0' }); },
};

/* ---------- make a creature: species id, biome, rank ---------- */
function lookFor(sp, biome, rank) {
  const P0 = sp.pal, B = BIOMES[biome] || {}, t = c => tint(c, biome);
  const pal = { back: t(P0[0]), side: t(P0[1]), belly: t(P0[2]), accent: t(P0[4] || P0[0]) };
  const glow = sp.glow ? (B.glow || sp.glow) : null;
  const look = { pal, col: { fin: t(P0[3] || P0[0]) }, iris: t(sp.iris || '#c8a040'), tooth: sp.tooth || '#e8e2d0', mouth: sp.mouth || '#6a2a2a', glow, eyeCol: sp.eyeCol, eyeWhite: sp.eyeWhite };
  look.skin = skin(sp.id + biome, pal, sp.pattern || 'plain', glow, rank === 'lunker');
  look.plate = mat('plate' + biome + sp.id, 64, 64, T => { T.fill(t(sp.plate || '#5a6074')); T.speckle(700, [t('#2a2e3a'), t('#8a90a0')], .03, .1, 1.4); T.rect(0, .45, 1, .55, t('#3a3e4a')); });
  look.shellMat = mat('skullshell', 64, 64, T => { T.fill('#d8d0b8'); T.speckle(300, ['#8a8070', '#f0e8d8'], .02, .06, 1.2); T.ell(.3, .5, .08, .1, '#1a1410'); T.ell(.7, .5, .08, .1, '#1a1410'); });
  return look;
}
export function makeCreature(id, opt) {
  opt = opt || {}; const sp = FISH[id] || CRITTERS[id]; if (!sp) throw new Error('no species ' + id);
  const biome = opt.biome || sp.biomes[0], rank = rankOf(opt.rank || 'normal'), L = sp.len;      // built at normal size; the rank scales it when drawn
  const look = lookFor(sp, biome, rank.k), B = Builder(sp, L, look);
  ARCH[sp.arch](B.f, sp.p || {});
  const hinge = B.hingeRef() || { z: L * .4, y: 0 };
  const root = new Group(); root.add(B.g); root.visible = false; HT.scene.add(root);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of B.parts) for (let i = 0; i < p.base.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.base[i + k]); mx[k] = Math.max(mx[k], p.base[i + k]); }
  const critter = !!CRITTERS[id], R = new Q4(), V = new Vector3(), AX = new Vector3();
  const eel = sp.arch === 'eel' || sp.arch === 'lamprey' || sp.arch === 'worm';
  const c = { id, sp, biome, rank, critter, root, len: L * rank.size, bounds: { mn, mx },
    value: Math.max(1, Math.round((sp.value || 1) * rank.value)),
    name: (rank.k === 'normal' ? '' : rank.n + ' ') + sp.name,
    pose({ t = 0, swim = 1, thrash = 0, jaw = 0, curl = 0, walk = 1 } = {}) {
      const ph = t * Math.PI * 2 * (sp.speed || 1) * (1 + thrash * 1.5), ja = jaw * (sp.monster ? .9 : .7), cj = Math.cos(ja), sj = Math.sin(ja);
      for (const p of B.parts) {
        const a = p.mesh.geometry.attributes.position, b = p.base;
        if (p.swing) { AX.set(...(p.swing.axis || [0, 0, 1])); R.setFromAxisAngle(AX, Math.sin(ph * 1.6 + (p.swing.phase || 0)) * (p.swing.amp || .3) * walk); }
        for (let i = 0; i < a.count; i++) {
          let x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
          if (p.jaw) { const dz = z - hinge.z, dy = y - hinge.y; z = hinge.z + dz * cj + dy * sj; y = hinge.y - dz * sj + dy * cj; }
          if (p.swing) { const pv = p.swing.pivot; V.set(x - pv[0], y - pv[1], z - pv[2]).applyQuaternion(R); x = V.x + pv[0]; y = V.y + pv[1]; z = V.z + pv[2]; }
          if (p.wave) { const pv = p.wave.pivot, d = Math.hypot(x - pv[0], y - pv[1], z - pv[2]) / L, w = (p.wave.amp || .3) * walk; x += Math.sin(ph * 1.2 - d * (p.wave.k || 3) + (p.wave.phase || 0)) * d * L * w; y += Math.cos(ph - d * 2 + (p.wave.phase || 0)) * d * L * w * .4; }
          if (p.ribbon) x += Math.sin(ph * 2 - z / L * 12) * L * .01;
          if (!critter) {
            const s = Math.max(0, ((eel ? L * .45 : L * .3) - z) / L), env = eel ? s * 1.1 : s * s * 2.2;
            const sw = Math.sin(ph - s * (eel ? 10 : 7)) * env * L * (eel ? .12 : .2) * swim; if (sp.vswim) y += sw * .6; else x += sw;
            y += (Math.sin(ph * 1.3 - s * 6) * thrash * .3 + curl) * env * L * .35;
          }
          a.setXYZ(i, x, y, z);
        }
        a.needsUpdate = true; p.mesh.geometry.computeBoundingSphere();
      }
      return c;
    },
    dispose() { HT.scene.remove(root); },
  };
  return c.pose();
}
export const makeFish = makeCreature;

/* ---------- drawing at the mercenaries' scale (54 px per metre) ---------- */
export const PXU = 54;
/* how critters face the side-view camera: crabs walk sideways, so they show their front; all are tipped to show their backs */
const VIEW = { def: { yaw: 0, tilt: .35 }, crab: { yaw: Math.PI / 2, tilt: .45 }, octo: { yaw: Math.PI / 2, tilt: .3 }, blob: { yaw: Math.PI / 2, tilt: .25 } };
export function renderFish(c, opt) {
  opt = opt || {}; const sc = (opt.scale || 1) * c.rank.size, b = c.bounds;
  const ext = Math.max(b.mx[2] - b.mn[2], b.mx[0] - b.mn[0]) * 1.15, ht = Math.max(b.mx[1] - b.mn[1], b.mx[0] - b.mn[0]) * 1.2 + ext * .3;
  const W = Math.max(16, Math.ceil(ext * sc * PXU + 12)), H = Math.max(16, Math.ceil(ht * sc * PXU + 12));
  const r = HT.renderer, cam = HT.camera, prevW = M3.SZ;
  const V0 = c.critter ? (VIEW[c.sp.arch] || VIEW.def) : { yaw: 0, tilt: 0 };
  c.root.scale.setScalar(sc); c.root.rotation.order = 'ZYX'; c.root.rotation.set(opt.pitch || 0, (opt.yaw || 0) + V0.yaw, (opt.roll || 0) + V0.tilt);
  const cx = (b.mn[0] + b.mx[0]) / 2, cy = (b.mn[1] + b.mx[1]) / 2, cz = (b.mn[2] + b.mx[2]) / 2;
  c.root.position.set(0, 0, 0); c.root.updateMatrixWorld(true);
  const ctr = new Vector3(cx, cy, cz).applyMatrix4(c.root.matrixWorld); c.root.position.set(-ctr.x, -ctr.y, -ctr.z); c.root.updateMatrixWorld(true);
  const hidden = []; for (const ch of HT.scene.children) if (ch !== c.root && ch.visible && ch !== HT.world && (ch.isGroup || ch.isMesh)) { hidden.push(ch); ch.visible = false; }
  c.root.visible = true;
  r.setSize(W, H, false); HT.uniforms.uRes.value.set(W, H);
  const sP = cam.position.clone(), sQ = cam.quaternion.clone(), sM = cam.projectionMatrix.clone();
  cam.position.set(-6, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  cam.projectionMatrix.makeOrthographic(-W / PXU / 2, W / PXU / 2, H / PXU / 2, -H / PXU / 2, -100, 100); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  r.render(HT.scene, cam);
  const out = opt.into || document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(r.domElement, 0, 0);
  c.root.visible = false; for (const ch of hidden) ch.visible = true;
  cam.position.copy(sP); cam.quaternion.copy(sQ); cam.updateMatrixWorld(true); cam.projectionMatrix.copy(sM); cam.projectionMatrixInverse.copy(sM).invert();
  r.setSize(prevW, prevW, false); HT.uniforms.uRes.value.set(prevW, prevW);
  return out;
}
export { M3, FISH, CRITTERS };
