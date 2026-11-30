/* ============================================================
   FISH 3D: fish bodies for the boat game, built with the same kit as the mercenaries
   (lofted rings, painted textures, the lit low-poly material) and drawn by the same renderer and camera,
   so fish and people match. Fish space: z forward (nose at +z), y up, x to the fish's left. 1 unit ~ 1 m (a person is ~1.8).
   Every part is built once; each frame its vertices are bent along the spine (swim, thrash) and the jaw is swung open.
   ============================================================ */
import { HT } from '../rig/humantest.js';
import M3 from '../rig/model3d.js';
const { Mesh, Group, litMaterial, paintTexture, loftGeometry } = HT;

const MATS = {};
const mat = (key, w, h, paint) => MATS[key] || (MATS[key] = litMaterial(paintTexture(w, h, paint), {}));
const flat = col => mat('c' + col, 8, 8, T => T.fill(col));

/* a lofted part along z (rings: [z, halfWidth, halfHeight, yCentre, xCentre, squareness]); built along loft-y, turned so loft-y is +z and loft-z is -y */
function along(rings, segs, m) {
  const r = rings.map(([z, w, h, yc, xc, n]) => ({ y: z, rx: Math.max(w, 1e-4), rz: Math.max(h, 1e-4), cz: -(yc || 0), cx: xc || 0, n: n || 2 }));
  return new Mesh(loftGeometry(r, segs || 14, { sub: 1, rotX: Math.PI / 2 }), m);
}
/* a lofted part standing up (rings: [y, rx, rz, x, z]): teeth, spikes */
function upright(rings, segs, m) {
  const r = rings.map(([y, rx, rz, x, z]) => ({ y, rx: Math.max(rx, 1e-4), rz: Math.max(rz, 1e-4), cx: x || 0, cz: z || 0 }));
  return new Mesh(loftGeometry(r, segs || 6, { sub: 0 }), m);
}
/* skin: u runs round the body (0 and 1 on the back, .5 under the belly), v from tail (0) to nose (1) */
const skin = (key, back, side, belly, extra) => mat(key, 128, 64, T => {
  T.fill(side); T.rect(.34, 0, .66, 1, belly); T.rect(0, 0, .14, 1, back); T.rect(.86, 0, 1, 1, back);
  T.rect(.14, 0, .2, 1, back); T.rect(.8, 0, .86, 1, back);
  T.speckle(700, ['#000', '#fff'], .02, .08, 1.2); if (extra) extra(T);
});

/* ---------- the species. len: nose to tail tip in metres. build(f) adds parts; parts flagged jaw swing open ---------- */
export const SPECIES = {
  trout: { name: 'Sea trout', len: 0.62, swim: 1.0, build(f) {
    const L = this.len, s = skin('trout', '#3d5a4a', '#a8a890', '#e8e4d8', T => { T.speckle(140, ['#1a1a14', '#c84a3a'], .015, .03, 1); T.rect(.22, 0, .26, 1, '#c87a7a'); T.rect(.74, 0, .78, 1, '#c87a7a'); });
    f.body([[0, .005, .006, .002], [.12, .022, .036, .004], [.3, .038, .062, .006], [.55, .036, .058, .004], [.75, .026, .04], [.86, .013, .022], [.92, .01, .018]].map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0)]).reverse(), s);
    f.jaw(L * .5, L * .44, L * .02, L * .012, '#d8d0c0');
    f.eye(L * .43, L * .012, L * .032, L * .014, '#c8a040');
    f.fin('dorsal', L * .1, L * -.08, L * .06, L * .1, '#4a5a4a'); f.fin('adipose', L * -.25, L * -.3, L * .035, L * .03, '#4a5a4a');
    f.fin('anal', L * -.2, L * -.32, -L * .04, -L * .07, '#9a8a70'); f.pecs(L * .3, L * .024, -L * .03, L * .09, '#9a8a70');
    f.tail(L * -.42, L * .1, L * .09, '#4a5a4a', .2);
  } },
  bass: { name: 'Black bass', len: 0.55, swim: .9, build(f) {
    const L = this.len, s = skin('bass', '#2e4a26', '#6a8a3a', '#e0dcb0', T => { for (let v = .2; v < .9; v += .13) T.rect(.2, v, .3, v + .07, '#1e3a1a'); for (let v = .2; v < .9; v += .13) T.rect(.7, v, .8, v + .07, '#1e3a1a'); });
    f.body([[0, .008, .02, -.01], [.1, .05, .09, 0], [.28, .07, .15, .01], [.5, .065, .14, .01], [.72, .04, .08], [.84, .02, .04], [.9, .016, .034]].map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0)]).reverse(), s);
    f.jaw(L * .52, L * .36, L * .06, L * .04, '#e8e0c8', { mouth: '#7a3a3a' });
    f.eye(L * .4, L * .03, L * .045, L * .022, '#a87a2a');
    f.fin('dorsal', L * .18, L * -.04, L * .14, L * .11, '#2e4a26', true); f.fin('dorsal', L * -.04, L * -.24, L * .14, L * .1, '#3a5a2a');
    f.fin('anal', L * -.1, L * -.28, -L * .12, -L * .08, '#6a7a3a'); f.pecs(L * .3, L * .05, -L * .02, L * .1, '#6a7a3a');
    f.tail(L * -.4, L * .12, L * .11, '#2e4a26', .05);
  } },
  marlin: { name: 'Blue marlin', len: 3.2, swim: .8, build(f) {
    const L = this.len, s = skin('marlin', '#1a2a4a', '#6a8ab0', '#d8dce0', T => { for (let v = .25; v < .8; v += .06) { T.rect(.18, v, .24, v + .02, '#8ab0e0'); T.rect(.76, v, .82, v + .02, '#8ab0e0'); } });
    f.body([[0, .002, .002, .01], [.18, .006, .008, .01], [.25, .022, .03, 0], [.33, .05, .07, .004], [.5, .06, .085, .006], [.68, .045, .06], [.82, .018, .025], [.88, .012, .018]].map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0)]).reverse(), s);
    f.jaw(L * .27, L * .23, L * .02, L * .012, '#c8ccd0');
    f.eye(L * .245, L * .006, L * .022, L * .012, '#2a3a5a');
    f.fin('dorsal', L * .16, L * -.12, L * .2, L * .1, '#22304a', true);
    f.fin('anal', L * -.08, L * -.2, -L * .05, -L * .05, '#5a7aa0'); f.pecs(L * .15, L * .02, -L * .05, L * .16, '#3a4a6a');
    f.tail(L * -.36, L * .2, L * .1, '#1a2a4a', .55);
  } },
  fangjaw: { name: 'Fangjaw', len: 0.8, swim: 1.2, build(f) {
    const L = this.len, s = skin('fang', '#0e1418', '#2a3a44', '#5a6a70', T => { for (let v = .3; v < .85; v += .07) T.line([[.1, v], [.9, v + .03]], '#1a2228', 1); T.speckle(60, ['#8ad8e0'], .01, .02, 1); });
    f.body([[0, .01, .03, -.01], [.1, .07, .1, 0], [.24, .08, .11, 0], [.45, .06, .08, .004], [.7, .035, .045], [.86, .016, .022], [.92, .012, .018]].map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0)]).reverse(), s);
    f.jaw(L * .5, L * .3, L * .08, L * .045, '#d8e0d0', { mouth: '#3a1a1e', fangs: 7, fangLen: L * .07 });
    f.eye(L * .36, L * .04, L * .06, L * .03, '#9ab0b8');
    for (let i = 0; i < 5; i++) f.spike(L * (.2 - i * .1), L * (.1 - i * .014), L * .03, '#1a2228');
    f.fin('anal', L * -.2, L * -.32, -L * .05, -L * .06, '#2a3a44'); f.pecs(L * .22, L * .06, -L * .05, L * .08, '#2a3a44');
    f.tail(L * -.42, L * .09, L * .08, '#1a2228', .2);
  } },
  ironmaw: { name: 'Ironmaw (MONSTER)', len: 7.5, swim: .6, monster: true, build(f) {
    const L = this.len, s = skin('iron', '#1e2638', '#3a4a66', '#8a8a90', T => { T.speckle(1200, ['#10141e', '#5a6a8a'], .02, .06, 1.4); });
    const plate = mat('ironplate', 64, 64, T => { T.fill('#5a6074'); T.speckle(700, ['#2a2e3a', '#8a90a0'], .03, .1, 1.4); T.rect(0, .45, 1, .55, '#3a3e4a'); T.line([[0, .3], [1, .35]], '#0e121a', 2); T.line([[0, .7], [1, .66]], '#0e121a', 2); T.line([[.5, 0], [.45, 1]], '#0e121a', 2); });
    f.body([[0, .03, .04, -.02], [.06, .08, .09, 0], [.2, .1, .12, .01], [.4, .095, .11, .01], [.6, .07, .08], [.78, .035, .04], [.88, .02, .028]].map(r => [L * (.5 - r[0]), L * r[1], L * r[2], L * (r[3] || 0)]).reverse(), s);
    f.armor([[.5, .035, .045, -.015], [.47, .082, .085, .0], [.38, .105, .125, .01], [.3, .104, .126, .012], [.27, .09, .11, .012]].map(r => [L * r[0], L * r[1], L * r[2], L * r[3], 0, 3.2]), plate);
    f.jaw(L * .5, L * .33, L * .085, L * .05, '#b8b4a0', { mouth: '#6a2228', blades: true, plate });
    f.eye(L * .42, L * .055, L * .025, L * .015, '#d8c040');
    f.fin('dorsal', L * .02, L * -.16, L * .16, L * .1, '#1e2638', true);
    f.fin('anal', L * -.18, L * -.3, -L * .06, -L * .06, '#2a3448'); f.pecs(L * .22, L * .07, -L * .07, L * .14, '#4a5468');
    f.tail(L * -.38, L * .2, L * .12, '#1e2638', .45, true);
  } },
};

/* ---------- builder: collects parts in fish space, then bends them every frame ---------- */
function Builder(sp) {
  const g = new Group(), parts = [];
  let topAt = z => 0, halfW = z => 0;
  const add = (mesh, opt) => { g.add(mesh); mesh.updateMatrix(); const geo = mesh.geometry; geo.applyMatrix4(mesh.matrix); mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.scale.set(1, 1, 1);
    parts.push({ mesh, base: Float32Array.from(geo.attributes.position.array), jaw: !!(opt && opt.jaw) }); return mesh; };
  const addGroup = (grp, opt) => { grp.updateMatrixWorld(true); for (const m of [...grp.children]) { const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); const n = new Mesh(geo, m.material); add(n, opt); } };
  let jawHinge = null;
  const f = {
    body(rings, m) {                                    // rings: [z, halfWidth, halfHeight, yCentre]
      add(along(rings, 16, m));
      const R = rings.slice().sort((a, b) => a[0] - b[0]);
      const lerp = (z, k) => { if (z <= R[0][0]) return R[0][k]; for (let i = 1; i < R.length; i++) if (z <= R[i][0]) { const t = (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return R[i - 1][k] + (R[i][k] - R[i - 1][k]) * t; } return R[R.length - 1][k]; };
      topAt = z => lerp(z, 2) + lerp(z, 3); halfW = z => lerp(z, 1); f.botAt = z => lerp(z, 3) - lerp(z, 2);
    },
    armor(rings, m) { add(along(rings, 8, m)); },
    eye(z, y, r, inset, iris) {                         // a ball on each side, with an iris and pupil facing out
      for (const sd of [1, -1]) { const x = sd * (halfW(z) - inset);
        add(along([[z - r, r * .15, r * .15, y, x], [z - r * .7, r * .7, r * .7, y, x], [z, r, r, y, x], [z + r * .7, r * .7, r * .7, y, x], [z + r, r * .15, r * .15, y, x]], 10, flat('#e8e2c8')));
        add(along([[z - r * .62, .001, r * .2, y, x + sd * r * .82], [z, .001, r * .64, y, x + sd * r * .92], [z + r * .62, .001, r * .2, y, x + sd * r * .82]], 8, flat(iris)));
        add(along([[z - r * .3, .001, r * .1, y, x + sd * r * .96], [z, .001, r * .34, y, x + sd * r], [z + r * .3, .001, r * .1, y, x + sd * r * .96]], 6, flat('#050505'))); }
    },
    jaw(z0, z1, w, h, tooth, o) {                       // lower jaw from the nose (z0) back to the hinge (z1)
      o = o || {}; jawHinge = { z: z1, y: f.botAt ? f.botAt(z1) + h * .4 : -h };
      const yb = f.botAt ? f.botAt((z0 + z1) / 2) : -h;
      add(along([[z1, w * .9, h * .5, yb + h * .4], [(z0 + z1) / 2, w * .85, h * .55, yb + h * .3], [z0 - w * .1, w * .3, h * .3, yb + h * .4]], 10, o.plate || flat(o.mouth ? '#c8c0b0' : tooth)), { jaw: true });
      if (o.mouth) add(along([[z1, w * .7, h * .25, yb + h * .7], [z0, w * .2, h * .1, yb + h * .7]], 8, flat(o.mouth)), { jaw: true });
      if (o.fangs) { const lip = z => (f.botAt ? f.botAt(z) : -h) + h * .95;
        for (let i = 0; i < o.fangs; i++) { const t = i / (o.fangs - 1), zz = z0 - (z0 - z1) * t * .85, x = (i % 2 ? 1 : -1) * w * .5, ln = o.fangLen * (i < 2 ? 1.25 : .75 - t * .2), bw = ln * .12;
          const top = upright([[-ln, .0015, .0015, x, zz], [0, bw, bw, x, zz]], 5, flat(tooth)); top.geometry.translate(0, lip(zz) + h * .25, 0); add(top);
          const bot = upright([[0, bw, bw, -x * .9, zz - w * .2], [ln * .8, .0015, .0015, -x * .9, zz - w * .2]], 5, flat(tooth)); bot.geometry.translate(0, lip(zz) - h * .2, 0); add(bot, { jaw: true }); } }
      if (o.blades) { const aw = w * 1.15;
        for (const sd of [1, -1]) {
          add(along([[z0 + w * .12, .006 * sp.len, h * .05, yb + h * .55, sd * aw * .55], [z0 - w * .05, .007 * sp.len, h * .45, yb + h * 1.05, sd * aw * .8], [z1 + w * .4, .008 * sp.len, h * .35, yb + h * .8, sd * aw]], 6, flat(tooth)), { jaw: true });
          add(along([[z0 + w * .1, .006 * sp.len, h * .05, yb + h * 1.6, sd * aw * .55], [z0 - w * .05, .007 * sp.len, h * .45, yb + h * 1.15, sd * aw * .8], [z1 + w * .4, .008 * sp.len, h * .3, yb + h * 1.3, sd * aw]], 6, flat(tooth))); } }
    },
    fin(kind, zf, zb, hf, hb, col, spiny) {           // a thin fin from zf (front) to zb (back); h > 0 sticks up from the back, h < 0 down from the belly
      const up = hf > 0, base = z => up ? topAt(z) : f.botAt(z), t = .006 * sp.len;
      const rings = []; for (let i = 0; i <= 6; i++) { const u = i / 6, z = zf + (zb - zf) * u, h = Math.abs(hf + (hb - hf) * u) * Math.sin(Math.PI * Math.min(1, u * 1.15 + .05)) * (spiny ? (1 - .25 * ((i % 2))) : 1);
        rings.push([z, t, Math.max(h / 2, .002), base(z) + (up ? 1 : -1) * (h / 2 - .004 * sp.len)]); }
      add(along(rings, 6, flat(col)));
    },
    pecs(z, x, y, ln, col) { for (const sd of [1, -1]) { const m = along([[z + ln * .2, .002, .004], [z, ln * .35, ln * .05], [z - ln * .7, ln * .25, .003]].map(r => [r[0], r[1], r[2], 0]), 6, flat(col));
      m.position.set(sd * (x + ln * .3), y, 0); m.rotation.z = sd * .5; add(m); } },
    spike(z, y, h, col) { add(upright([[0, h * .25, h * .25, 0, z], [h, .002, .002, 0, z - h * .4]], 5, flat(col))); const p = parts[parts.length - 1]; const a = p.mesh.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + topAt(z) - h * .1); p.base = Float32Array.from(a.array); },
    tail(z, h, ln, col, fork, shark) {                 // two lobes swept back from the end of the body
      for (const sd of [1, -1]) { const big = shark && sd > 0 ? 1.35 : 1, rings = [];
        for (let i = 0; i <= 6; i++) { const u = i / 6; rings.push([z - ln * u * (1 + fork * u), .004 * sp.len * (1 - u * .7), Math.max(.002, h * .18 * (1 - u) * big + .002), sd * h * big * Math.pow(u, .8) * .95]); }
        add(along(rings, 6, flat(col))); }
    },
  };
  function wrap(e) { const w = new Group(); w.add(e); return w; }
  sp.build.call(sp, f);
  return { g, parts, hinge: jawHinge || { z: sp.len * .4, y: 0 } };
}

/* ---------- a fish you can pose: swim phase, how hard it bends, thrash (vertical), jaw open, roll ---------- */
export function makeFish(key) {
  const sp = SPECIES[key], B = Builder(sp), root = new Group(); root.add(B.g); root.visible = false; HT.scene.add(root);
  const L = sp.len, zTail = -L * .5;
  const fish = { key, sp, root, g: B.g,
    pose({ t = 0, swim = 1, thrash = 0, jaw = 0, curl = 0 } = {}) {
      const ph = t * Math.PI * 2 * sp.swim * (1 + thrash * 1.5), H = B.hinge, ja = jaw * (sp.monster ? 0.9 : 0.7);
      const cj = Math.cos(ja), sj = Math.sin(ja);
      for (const p of B.parts) {
        const a = p.mesh.geometry.attributes.position, b = p.base;
        for (let i = 0; i < a.count; i++) {
          let x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
          if (p.jaw) { const dz = z - H.z, dy = y - H.y; z = H.z + dz * cj + dy * sj; y = H.y - dz * sj + dy * cj; }
          const s = Math.max(0, (L * .3 - z) / L);                     // 0 near the head, grows toward the tail
          const env = s * s * 2.2;
          x += Math.sin(ph - s * 7) * env * L * .22 * swim;           // side to side
          y += (Math.sin(ph * 1.3 - s * 6) * thrash * .3 + curl) * env * L * .35;   // vertical thrash, or a curl (on deck, flopping)
          a.setXYZ(i, x, y, z);
        }
        a.needsUpdate = true; p.mesh.geometry.computeBoundingSphere();
      }
      return fish;
    },
  };
  return fish.pose();
}

/* ---------- drawing: render the fish at the mercenaries' scale (54 px per metre) into its own canvas ---------- */
const PXU = 54;
export function renderFish(fish, opt) {
  opt = opt || {}; const sc = opt.scale || 1, L = fish.sp.len * sc;
  const W = Math.max(32, Math.ceil(L * PXU * 1.25 + 16)), H = Math.max(32, Math.ceil(L * PXU * .7 + 24));
  const r = HT.renderer, cam = HT.camera, prevW = M3.SZ;
  fish.root.scale.setScalar(sc); fish.root.rotation.set(opt.pitch || 0, opt.yaw == null ? 0 : opt.yaw, opt.roll || 0); fish.root.position.set(0, 0, 0);
  for (const ch of HT.scene.children) if (ch.userData && ch.userData.wasVis === undefined && ch !== fish.root && ch.isGroup && ch.visible && ch !== HT.world) { ch.userData.wasVis = true; ch.visible = false; }
  fish.root.visible = true;
  r.setSize(W, H, false); HT.uniforms.uRes.value.set(W, H);
  const saveP = cam.position.clone(), saveQ = cam.quaternion.clone(), saveM = cam.projectionMatrix.clone();
  cam.position.set(-6, 0, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  cam.projectionMatrix.makeOrthographic(-W / PXU / 2, W / PXU / 2, H / PXU / 2, -H / PXU / 2, 0.1, 30); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  r.render(HT.scene, cam);
  const out = opt.into || document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(r.domElement, 0, 0);
  fish.root.visible = false;
  for (const ch of HT.scene.children) if (ch.userData && ch.userData.wasVis) { ch.visible = true; delete ch.userData.wasVis; }
  cam.position.copy(saveP); cam.quaternion.copy(saveQ); cam.updateMatrixWorld(true); cam.projectionMatrix.copy(saveM); cam.projectionMatrixInverse.copy(saveM).invert();
  r.setSize(prevW, prevW, false); HT.uniforms.uRes.value.set(prevW, prevW);
  return out;
}
export { M3 };
