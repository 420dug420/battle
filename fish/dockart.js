/* ============================================================
   THE DOCKS, DRAWN (browser only). A shore with the camp's tents and station props from the mercenary game, a pier into the harbour,
   a fish market and a boatyard. The camp art is 640x360 pixel art, so it is drawn at 2x here (a person is about 92 px tall in this view).
   buildLand() paints the shore once; drawDock() adds the stations, the pier and the lamps each frame.
   ============================================================ */
import { drawStation, STATION_TOP, tent, pavilion, crate, barrel, lantern, pine, rock, stump, fern, box, ell, shadow, RECT as R, OUTLINE as OUT } from '../game/camp.js';
import { DOCK, STATIONS } from './dockdata.js';

const PXU = 54, LAND_X0 = -72, LAND_W = Math.round((DOCK.edge + 0.6 - LAND_X0) * PXU), LAND_H = 640, GY = 460, FONT = '11px "Pixelify Sans", monospace';
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const px = xm => (xm - LAND_X0) * PXU;
let land = null;

function scaled(c, x, base, k, fn) { c.save(); c.translate(Math.round(x), Math.round(base)); c.scale(k, k); fn(c); c.restore(); }

function buildLand() {
  const cv = document.createElement('canvas'); cv.width = LAND_W; cv.height = LAND_H; const c = cv.getContext('2d'), rnd = rng(77);
  /* two ranks of wooded hills behind the camp */
  const hill = (col, base, amp, f1, f2) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, GY); for (let x = 0; x <= LAND_W; x += 12) c.lineTo(x, base - amp * (.55 + .3 * Math.sin(x / f1) + .15 * Math.sin(x / f2 + 1.3))); c.lineTo(LAND_W, GY); c.closePath(); c.fill(); };
  hill('#27373a', GY - 150, 190, 420, 130);
  for (let x = 10; x < LAND_W; x += 34 + rnd() * 30) pine(c, x, GY - 210 + Math.sin(x / 420) * 40 + rnd() * 20, 70 + rnd() * 50, '#1f2f33', '#2c4246');
  c.fillStyle = 'rgba(120,150,160,.16)'; c.fillRect(0, GY - 150, LAND_W, 70);
  hill('#1b2e26', GY - 70, 140, 300, 90);
  for (let x = 20; x < LAND_W; x += 40 + rnd() * 34) pine(c, x, GY - 110 + Math.sin(x / 300) * 28 + rnd() * 14, 95 + rnd() * 70, '#15261e', '#21382c');
  c.fillStyle = 'rgba(120,150,150,.1)'; c.fillRect(0, GY - 80, LAND_W, 60);
  /* the tents: the camp's, at twice their size, behind the stations */
  const flags = [], base = GY - 12;
  scaled(c, px(-56), base, 2, k => pavilion(k, flags, 0, 0, 84, 66, '#4a3a5a', '#7a7262', '#6a2a2a', '#7a2a2a'));
  scaled(c, px(-47.5), base + 6, 2, k => tent(k, flags, 0, 0, 70, 54, '#6a604a', '#544a38', '#3a3226', '#2a5a3a'));
  scaled(c, px(-36), base, 2, k => pavilion(k, flags, 0, 0, 80, 62, '#5a2c26', '#7a7262', '#8a7a3a', '#4a3a5a'));
  scaled(c, px(-28.5), base + 6, 2, k => tent(k, flags, 0, 0, 74, 56, '#34465a', '#5a6068', '#22303e', '#8a7a3a'));
  scaled(c, px(-21), base - 4, 2, k => pavilion(k, flags, 0, 0, 96, 72, '#6a2a2a', '#8a7a5a', '#c8a84a', '#c8a84a'));
  /* odds and ends of a working quay */
  for (const [fn, xm, ...a] of [[crate, -63, 12], [crate, -62, 9], [barrel, -50.4], [barrel, -49.4], [crate, -43, 12], [barrel, -41.2], [crate, -31, 11], [barrel, -26.6], [crate, -17.5, 12], [crate, -16.5, 9], [barrel, -11.5]])
    scaled(c, px(xm), GY, 2, k => fn(k, 0, -(fn === barrel ? 11 : a[0]), a[0]));
  scaled(c, px(-64.5), GY, 2, k => stump(k, 0, 0, 16)); scaled(c, px(-37.8), GY, 2, k => rock(k, 0, 0, 20, 10)); scaled(c, px(-12), GY, 2, k => rock(k, 0, 0, 14, 8));
  for (let i = 0; i < 14; i++) scaled(c, px(-65 + rnd() * 54), GY + 2, 2, k => fern(k, 0, 0, 1 + rnd()));
  /* the ground: grass over trodden earth, and the stone face where the land meets the harbour */
  const gr = c.createLinearGradient(0, GY, 0, LAND_H); gr.addColorStop(0, '#463a2c'); gr.addColorStop(1, '#241c14'); c.fillStyle = gr; c.fillRect(0, GY, LAND_W, LAND_H - GY);
  c.fillStyle = '#4f7a3c'; c.fillRect(0, GY, LAND_W, 4); c.fillStyle = '#3a5c2e'; c.fillRect(0, GY + 4, LAND_W, 4); c.fillStyle = '#6a5640'; c.fillRect(0, GY + 8, LAND_W, 10);
  for (let i = 0; i < 1400; i++) { c.fillStyle = ['#2c2418', '#5a4a38', '#6a5a46', '#3a3024'][Math.floor(rnd() * 4)]; c.fillRect(Math.floor(rnd() * LAND_W), GY + 8 + Math.floor(rnd() * (LAND_H - GY - 8)), 1 + Math.floor(rnd() * 3), 1 + (rnd() < .3 ? 1 : 0)); }
  for (let i = 0; i < 200; i++) { c.fillStyle = rnd() < .5 ? '#5e9048' : '#3a6a30'; const x = Math.floor(rnd() * LAND_W); c.fillRect(x, GY - 2 - Math.floor(rnd() * 3), 1, 3); }
  const wall = LAND_W - 18; c.fillStyle = '#4a4c52'; c.fillRect(wall, GY, 18, LAND_H - GY);
  for (let y = GY; y < LAND_H; y += 16) for (let k = 0; k < 2; k++) { c.fillStyle = (y / 16 + k) % 2 ? '#5a5c62' : '#3e4046'; c.fillRect(wall + k * 9 + ((y / 16) % 2 ? 4 : 0), y + 1, 8, 14); }
  c.fillStyle = '#6a6c72'; c.fillRect(wall, GY, 18, 3);
  return cv;
}

/* ---------- props the dock adds to the camp's ---------- */
function market(c, t) {                                           // a fish stall: striped awning, counter, a scale, silvery catch
  shadow(c, 0, 1, 46);
  for (const p of [-37, 35]) { R(c, OUT, p - 1, -66, 5, 67); R(c, '#6a4a2e', p, -65, 3, 65); }
  box(c, -34, -22, 68, 20, '#7a5a3a'); R(c, '#9a7448', -33, -21, 66, 2); R(c, '#4a3220', -33, -7, 66, 1);
  for (let x = -42; x < 42; x++) { const sc = ((x + 400) % 8) < 4 ? 3 : 0, col = Math.floor((x + 400) / 8) % 2 ? '#d8d0bc' : '#b0382e'; R(c, OUT, x, -75, 1, 14 + sc + 2); R(c, col, x, -74, 1, 12 + sc); if (x >= 0) R(c, 'rgba(0,0,0,.18)', x, -74, 1, 12 + sc); }
  for (const [x, y, w] of [[-26, -24, 7], [-12, -23, 8], [4, -24, 7], [18, -23, 6]]) { ell(c, x, y, w, 2.5, '#8aa0b0'); R(c, '#c8d8e0', x - w + 2, y - 2, w, 1); R(c, '#e0e8ec', x + w - 3, y - 1, 1, 1); R(c, '#2a3238', x - w + 1, y - 1, 1, 1); }
  for (const x of [-20, 22]) { R(c, '#5a5a62', x, -61, 1, 8 + Math.round(Math.sin(t * 1.3 + x) * .6)); R(c, '#8aa0b0', x - 2, -53, 5, 11); R(c, '#c8d8e0', x - 1, -52, 2, 8); }
  R(c, OUT, -3, -62, 1, 12); R(c, '#c8a84a', -8, -50, 11, 1); R(c, '#c8a84a', -9, -50, 1, 3); R(c, '#c8a84a', 2, -50, 1, 3);   // balance scale
  box(c, -30, -34, 8, 12, '#8a6040'); box(c, 24, -34, 9, 12, '#8a6040');
}
function yard(c, t, owned) {                                       // a boat on the slip, a mast and a sign post
  shadow(c, 0, 1, 50);
  for (const p of [-30, -8, 14, 30]) { R(c, OUT, p - 2, -9, 7, 10); R(c, '#6a4a2e', p - 1, -8, 5, 8); }
  c.fillStyle = OUT; c.beginPath(); c.moveTo(-41, -31); c.lineTo(31, -31); c.quadraticCurveTo(48, -28, 50, -19); c.lineTo(40, -9); c.lineTo(-33, -9); c.quadraticCurveTo(-42, -16, -41, -31); c.fill();
  c.fillStyle = '#5a3c26'; c.beginPath(); c.moveTo(-39, -30); c.lineTo(30, -30); c.quadraticCurveTo(46, -27, 48, -19); c.lineTo(39, -10); c.lineTo(-32, -10); c.quadraticCurveTo(-40, -16, -39, -30); c.fill();
  R(c, '#8a2a2a', -39, -26, 85, 3); R(c, '#7a5a3a', -38, -30, 68, 2); for (let y = -22; y < -11; y += 4) R(c, '#3a281a', -35, y, 78 - Math.abs(y + 16) * 2, 1);
  box(c, -22, -48, 26, 17, '#8a6c48'); R(c, '#2a3a4a', -19, -45, 8, 7); R(c, '#2a3a4a', -8, -45, 8, 7); R(c, OUT, 12, -66, 3, 36); R(c, '#6a4a2e', 12, -65, 1, 34); R(c, '#d8d0b8', 15, -63, 12, 20); R(c, '#bdb49c', 15, -52, 12, 1);
  R(c, OUT, 44, -18, 1, 1);
}
function gang(c, t) {                                              // two iron bollards and a lantern post at the gangway
  for (const x of [-26, 26]) { R(c, OUT, x - 4, -14, 9, 15); R(c, '#3a3a42', x - 3, -13, 7, 13); R(c, '#5a5a64', x - 3, -13, 7, 2); R(c, '#2a2a32', x - 5, -3, 11, 3); }
  R(c, OUT, -1, -62, 4, 63); R(c, '#4a4a54', 0, -61, 2, 61); lantern(c, 2, -62);
}

/* ---------- each frame ---------- */
export function drawDock(g, o) {
  if (!land) land = buildLand();
  const { sx, groundY, t, near, night, VW } = o, lx = sx(LAND_X0); g.filter = 'brightness(' + (1 + .6 * (o.day == null ? 0 : o.day)).toFixed(2) + ') saturate(1.15)';      // the camp's art is drawn for night: lift it by day
  if (lx + LAND_W > -80 && lx < VW + 80) { g.drawImage(land, Math.round(lx), Math.round(groundY - GY)); g.fillStyle = '#241c14'; g.fillRect(Math.round(lx), Math.round(groundY - GY + LAND_H - 1), LAND_W, 1600); }
  g.save(); g.font = FONT; g.textAlign = 'center';
  for (const s of STATIONS) {
    const x = sx(s.x); if (x < -200 || x > VW + 200) continue; const nr = near === s.id;
    g.save(); g.translate(Math.round(x), Math.round(groundY)); g.scale(2, 2);
    if (s.kind === 'camp') drawStation(g, s.id, 0, 0, nr, t); else if (s.kind === 'market') market(g, t); else if (s.kind === 'yard') yard(g, t, o.owned); else gang(g, t);
    if (nr && s.kind !== 'camp') { g.strokeStyle = 'rgba(255,220,140,.95)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.ellipse(0, 6, 36, 8, 0, 0, 7); g.stroke(); }
    g.restore();
    if (s.kind !== 'board' || o.owned) { const top = (s.kind === 'camp' ? STATION_TOP[s.id] || 70 : s.kind === 'market' ? 76 : s.kind === 'yard' ? 66 : 62) * 2 + 12, label = s.kind === 'yard' && !o.owned ? s.n + ' · boat ' + DOCK.boatPrice + ' G' : s.kind === 'board' ? 'Your boat' : s.n;
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(label, Math.round(x) + 1, Math.round(groundY - top) + 1); g.fillStyle = nr ? '#ffe27a' : '#e8e4d0'; g.fillText(label, Math.round(x), Math.round(groundY - top)); }
  }
  g.restore(); g.filter = 'none';
  /* the pier: deck, planks, piles into the water, braces, bollards */
  const x0 = sx(DOCK.edge), x1 = sx(DOCK.end + .3), dy = groundY, sea = groundY + DOCK.h * PXU;
  if (x1 > -20 && x0 < VW + 20) {
    g.strokeStyle = '#2e2218'; g.lineWidth = 4; for (let xm = DOCK.edge + 2; xm < DOCK.end; xm += 4) { const a = sx(xm), b = sx(xm + 4); g.beginPath(); g.moveTo(a, dy + 24); g.lineTo(b, sea + 30); g.moveTo(b, dy + 24); g.lineTo(a, sea + 30); g.stroke(); }
    for (let xm = DOCK.edge + 2; xm <= DOCK.end; xm += 4) { const x = Math.round(sx(xm)); g.fillStyle = '#1a120c'; g.fillRect(x - 6, dy + 10, 12, sea + 80 - dy); g.fillStyle = '#4a3424'; g.fillRect(x - 5, dy + 10, 10, sea + 80 - dy); g.fillStyle = '#6a4c34'; g.fillRect(x - 5, dy + 10, 3, sea + 80 - dy); g.fillStyle = 'rgba(20,50,60,.35)'; g.fillRect(x - 6, sea - 14, 12, 94); }
    g.fillStyle = '#1a120c'; g.fillRect(x0, dy - 1, x1 - x0, 18); g.fillStyle = '#7a5a3a'; g.fillRect(x0, dy, x1 - x0, 6); g.fillStyle = '#9a7448'; g.fillRect(x0, dy, x1 - x0, 2); g.fillStyle = '#5a4028'; g.fillRect(x0, dy + 6, x1 - x0, 9); g.fillStyle = '#3a281a';
    for (let xm = DOCK.edge; xm < DOCK.end + .3; xm += .55) g.fillRect(Math.round(sx(xm)), dy, 1, 6);
    g.fillStyle = '#2e2218'; for (let xm = DOCK.edge + .5; xm < DOCK.end; xm += 2.2) g.fillRect(Math.round(sx(xm)), dy + 6, 2, 9);
    for (const xm of [DOCK.moor - 7, DOCK.moor + 7]) { const x = Math.round(sx(xm)); g.fillStyle = '#1a1a20'; g.fillRect(x - 5, dy - 12, 11, 13); g.fillStyle = '#4a4a54'; g.fillRect(x - 4, dy - 11, 9, 11); g.fillStyle = '#6a6a76'; g.fillRect(x - 4, dy - 11, 9, 2); }
    const ex = Math.round(sx(DOCK.end)); for (const xx of [ex - 2, ex - 130]) { g.fillStyle = '#1a120c'; g.fillRect(xx - 3, dy - 52, 7, 54); g.fillStyle = '#6a4a2e'; g.fillRect(xx - 2, dy - 51, 5, 52); } g.strokeStyle = '#d8c8a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(ex - 128, dy - 44); g.quadraticCurveTo(ex - 66, dy - 30, ex - 2, dy - 44); g.stroke();
    g.font = FONT; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText('PIER END · FISH HERE', ex - 65 + 1, dy - 62 + 1); g.fillStyle = '#e8e4d0'; g.fillText('PIER END · FISH HERE', ex - 65, dy - 62);
    for (const xm of [DOCK.edge + 1.5, DOCK.end - 4.5]) { const x = Math.round(sx(xm)); g.fillStyle = '#1a1a20'; g.fillRect(x - 2, dy - 96, 5, 96); g.fillStyle = '#4a4a54'; g.fillRect(x - 1, dy - 95, 3, 95); g.fillStyle = '#ffd86a'; g.fillRect(x + 2, dy - 96, 9, 11); g.fillStyle = '#fff2b0'; g.fillRect(x + 4, dy - 94, 4, 6);
      if (night > .05) { g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(x + 6, dy - 90, 2, x + 6, dy - 90, 150); gl.addColorStop(0, 'rgba(255,200,110,' + (.45 * night) + ')'); gl.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gl; g.fillRect(x - 150, dy - 240, 310, 300); g.restore(); } }
  }
}
