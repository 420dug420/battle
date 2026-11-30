// Boat and ocean test page: drive the modular boat on a live side-view sea; swap upgrades; force weather and time.
import { SLOTS, SLOT_KEYS, newBoat, tierOf, upgradeCost } from './boatdata.js';
import { buildBoat, renderBoat, PXU, M3 } from './boat3d.js';
import { Ocean, Boat, SEA, REGIONS, seabed, regionAt } from './ocean.js';
const W = 960, H = 540, Y0 = 300, HOR = 232;                                // stage size, mean sea level row, horizon row
const cv = document.getElementById('stage'), g = cv.getContext('2d'); cv.width = W; cv.height = H; g.imageSmoothingEnabled = false;
const dark = document.createElement('canvas'); dark.width = W; dark.height = H; const dg = dark.getContext('2d');
const build = newBoat(), O = new Ocean(7), B = new Boat(build);
let model = null, pic = null, speed = 1, keys = {}, msgs = [];
function refit() { if (model) model.dispose(); model = buildBoat(build); pic = renderBoat(model); B.refit(build); panel(); }
/* ---------- colours ---------- */
const mixc = (a, b, k) => { const p = s => s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : s.match(/[\d.]+/g).slice(0, 3).map(Number); const A = p(a), C = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (C[i] - v) * k)).join(',') + ')'; };
const BIOWATER = { harbour: '#2a4a50', shallows: '#2a6a70', kelp: '#24503a', open: '#1a3a5a', wreck: '#2a3a3a', abyss: '#0a1420' };
/* ---------- figures ---------- */
function figure(wkind, t) { try { const rig = M3.pose('p', { t, x: 0, y: 0, facing: 1, two: true, wkind, tier: 'leather', pHead: 'leathercap', pBody: 'jerkin' }); return rig ? M3.render(rig) : null; } catch (e) { return null; } }
const crewPic = document.createElement('canvas'); crewPic.width = crewPic.height = 200;
/* ---------- draw ---------- */
function depthY(d, ys) { return (ys || Y0) + 34 + 200 * Math.log10(1 + d / 3) / Math.log10(1 + 2000 / 3); }   // compressed depth scale under the surface
function draw() {
  const YS = Y0 + B.heave * PXU * .85, HZ = HOR + B.heave * PXU * .3;
  const L = O.light(), st = SEA[O.sea], camX = B.x, sx = x => W * .45 + (x - camX) * PXU, wx = px => camX + (px - W * .45) / PXU;
  const storm = Math.min(1, O.amp / 3), day = L;
  const top = mixc(mixc('#05070c', '#3a5a80', day), '#1a2024', storm * .7), bot = mixc(mixc('#10141c', '#9ab0c0', day), '#3a4248', storm * .7);
  const sky = g.createLinearGradient(0, 0, 0, HZ); sky.addColorStop(0, top); sky.addColorStop(1, bot); g.fillStyle = sky; g.fillRect(0, 0, W, HZ);
  const ang = O.tod * Math.PI * 2, sun = Math.sin(ang - Math.PI / 2) * -1;   // sun up by day, moon by night
  const bx = W * .5 + Math.cos(ang - Math.PI / 2) * W * .42, by = HZ - Math.max(0, Math.sin(ang - Math.PI / 2) * -1) * 170 - 10;
  g.fillStyle = sun > 0 ? 'rgba(255,230,170,' + (1 - storm) + ')' : 'rgba(210,214,200,' + (.7 - storm * .6) + ')'; g.beginPath(); g.arc(sun > 0 ? bx : W - bx, sun > 0 ? by : HZ - Math.max(0, -Math.sin(ang - Math.PI / 2)) * 170 - 10, 18, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) { const cx = ((i * 211 - O.t * (4 + O.wind * .6) * (1 + i % 3) * .3) % (W + 300) + W + 300) % (W + 300) - 150, cy = 30 + (i * 37) % 120;
    g.fillStyle = mixc(mixc('#1a1e24', '#c8ccd0', day), '#2a2e32', storm) ; g.globalAlpha = .35 + storm * .5; const cw = 70 + (i % 4) * 25, chh = 10 + storm * 14; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx + k * cw * .45, cy - (k % 2) * chh * .5, cw * .45, chh, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
  /* far sea */
  g.fillStyle = mixc('#060a10', '#2a4a5a', day * (1 - storm * .5)); g.fillRect(0, HZ, W, YS - HZ + 40);
  for (let x = 0; x < W; x += 6) { const h = O.height(wx(x) * .3 + 500) * 6; g.fillStyle = 'rgba(200,220,230,' + (.05 + day * .08) + ')'; g.fillRect(x, HZ + 14 + h, 4, 1); }
  /* harbour pier near x = 0 */
  if (sx(0) > -200) { g.fillStyle = '#2a2018'; g.fillRect(sx(-30), YS - 40, sx(4) - sx(-30), 10); for (let x = -28; x < 4; x += 4) g.fillRect(sx(x), YS - 32, 6, 80); g.fillStyle = '#3a3a3a'; g.fillRect(sx(-12), YS - 140, 26, 100); g.fillStyle = '#ffd27a'; g.fillRect(sx(-12) + 6, YS - 150, 14, 10); }
  /* underwater cross-section */
  const reg = regionAt(B.x);
  for (let x = 0; x < W; x += 4) { const X = wx(x), r = regionAt(X), wy = YS - O.height(X) * PXU, sb = depthY(seabed(X), YS);
    g.fillStyle = mixc('#020406', BIOWATER[r.biome], day * .9 + .1); g.fillRect(x, wy, 4, sb - wy);
    g.fillStyle = r.biome === 'abyss' ? '#050608' : mixc('#0a0806', '#4a3a28', day * .7); g.fillRect(x, sb, 4, H - sb);
    if (r.biome === 'kelp' && (Math.floor(X) % 9) === 0) { g.fillStyle = mixc('#0a1a08', '#3a6a2a', day); for (let k = 0; k < 6; k++) g.fillRect(x + Math.sin(O.t + k * .7 + X) * 2 * k, sb - k * 14, 3, 14); }
    if (r.biome === 'wreck' && (Math.floor(X / 4) % 40) === 0) { g.fillStyle = '#14100c'; g.fillRect(x, sb - 30, 70, 30); g.fillRect(x + 20, sb - 60, 6, 30); }
  }
  g.fillStyle = 'rgba(200,220,230,.55)'; g.font = '11px Pixelify Sans, monospace';
  for (const d of [10, 50, 200, 1000]) { const y = depthY(d, YS); if (y < H - 6) g.fillText(d + ' m', W - 50, y); }
  /* boat */
  const pitch = B.pitch, deckY = YS - (B.heave - model.info.water) * PXU, bx0 = W * .45;
  g.save(); g.translate(bx0, deckY); g.rotate(-pitch); g.drawImage(pic.canvas, -Math.round(pic.ox), -Math.round(pic.oy));
  /* crew on deck */
  const crew = [['stern', 'rod'], [model.info.harpoonGun ? 'gun' : 'bow', 'harpoon']];
  for (const [n, wk] of crew) { const c = model.info.crew.find(q => q.n === n); if (!c) continue; const f = figure(wk, O.t + (n === 'stern' ? 0 : 1)); if (!f) continue;
    g.drawImage(f, Math.round(c.z * PXU - M3.ox), Math.round(-c.y * PXU - M3.oy)); }
  g.restore();
  /* the water in front: tints everything below the surface line */
  { const col = mixc('#03060a', BIOWATER[reg.biome], day * .8 + .1); g.fillStyle = col; g.globalAlpha = .78; g.beginPath();
    for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x)) * PXU; x ? g.lineTo(x, y) : g.moveTo(x, y); } for (let x = W; x >= 0; x -= 4) g.lineTo(x, YS - O.height(wx(x)) * PXU + 110); g.fill(); g.globalAlpha = 1; }
  g.strokeStyle = 'rgba(220,235,240,' + (.35 + storm * .4) + ')'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x)) * PXU; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  if (O.amp > 1) for (let x = 0; x < W; x += 8) if (O.slope(wx(x)) * O.amp > .5) { g.fillStyle = 'rgba(240,248,250,.7)'; g.fillRect(x, YS - O.height(wx(x)) * PXU - 3, 6, 3); }   // whitecaps
  if (B.wash > 0) { g.fillStyle = 'rgba(230,240,245,' + Math.min(.8, B.wash) + ')'; for (let i = 0; i < 20; i++) g.fillRect(bx0 + (Math.random() - .5) * model.info.len * PXU, deckY - Math.random() * 40, 3, 3); }
  /* rain, fog, darkness with the boat's lights, lightning */
  if (O.rain > .02) { g.strokeStyle = 'rgba(180,200,210,.35)'; g.lineWidth = 1; g.beginPath(); const n = Math.floor(O.rain * 300); for (let i = 0; i < n; i++) { const x = (i * 97 + O.t * 600) % W, y = (i * 53 + O.t * 900) % H; g.moveTo(x, y); g.lineTo(x - O.windDir * O.wind * .4, y + 14); } g.stroke(); }
  if (O.fog > .05) { g.fillStyle = 'rgba(150,160,165,' + O.fog * .7 + ')'; g.fillRect(0, 0, W, H); }
  dg.clearRect(0, 0, W, H); dg.globalCompositeOperation = 'source-over'; dg.fillStyle = 'rgba(2,4,10,' + Math.max(0, .92 - L) + ')'; dg.fillRect(0, 0, W, H); dg.globalCompositeOperation = 'destination-out';
  const S = B.stats, cp = Math.cos(-pitch), sp = Math.sin(-pitch);
  for (const l of model.info.lights) { const lx = bx0 + (l.z * PXU) * cp - (-l.y * PXU) * sp, ly = deckY + (l.z * PXU) * sp + (-l.y * PXU) * cp, r = S.light * PXU * .6;
    const gr = dg.createRadialGradient(lx, ly, 4, lx, ly, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.fillRect(lx - r, ly - r, r * 2, r * 2); }
  if (S.beam && model.info.beam) { const l = model.info.beam, lx = bx0 + l.z * PXU * cp + l.y * PXU * sp, ly = deckY + l.z * PXU * sp - l.y * PXU * cp; dg.fillStyle = 'rgba(0,0,0,.9)'; dg.beginPath(); dg.moveTo(lx, ly); dg.lineTo(lx + 600, ly + 40 + Math.sin(O.t) * 30); dg.lineTo(lx + 600, ly + 170 + Math.sin(O.t) * 30); dg.fill(); }
  dg.globalCompositeOperation = 'source-over'; g.drawImage(dark, 0, 0);
  for (const b of O.bolts) { const X = sx(b.x); g.strokeStyle = '#f0f4ff'; g.lineWidth = 3; g.beginPath(); let y = 0, x = X + (Math.random() - .5) * 40; g.moveTo(x, y); while (y < YS) { y += 30; x += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
  if (O.flash > 0) { g.fillStyle = 'rgba(230,236,255,' + O.flash * .5 + ')'; g.fillRect(0, 0, W, H); }
  hud(reg);
}
function bar(x, y, w, v, col, label) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, y, w, 8); g.fillStyle = col; g.fillRect(x, y, w * Math.max(0, Math.min(1, v)), 8); g.fillStyle = '#e8e4d0'; g.fillText(label, x + w + 6, y + 8); }
function hud(reg) {
  const S = B.stats, hh = Math.floor(O.tod * 24), mm = Math.floor((O.tod * 24 % 1) * 60), F = O.forecast();
  g.fillStyle = 'rgba(6,12,14,.72)'; g.fillRect(8, 8, 300, 150); g.strokeStyle = '#3c5a5e'; g.strokeRect(8, 8, 300, 150);
  g.fillStyle = '#e8e4d0'; g.font = '13px Pixelify Sans, monospace';
  g.fillText(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + '  ' + SEA[O.sea].n + '  wind ' + Math.round(O.wind) + ' kn', 16, 26);
  g.fillText(S.radio ? 'Radio: ' + SEA[F.next].n + ' in ' + Math.ceil(F.inS / 60) + ' min' : 'No radio: watch the sky', 16, 44);
  g.fillText(reg.n + ' · depth ' + Math.round(seabed(B.x)) + ' m · ' + Math.round(B.x) + ' m out', 16, 62);
  g.fillText('Speed ' + B.knots.toFixed(1) + ' kn · throttle ' + Math.round(B.throttle * 100) + '%', 16, 80);
  g.font = '11px Pixelify Sans, monospace';
  bar(16, 92, 150, B.fuel / S.fuel, '#c8a040', 'Fuel ' + Math.round(B.fuel)); bar(16, 108, 150, B.hp / S.hp, '#c84a3a', 'Hull ' + Math.round(B.hp) + '/' + S.hp); bar(16, 124, 150, B.bilge, '#4a8ac8', B.swamped ? 'SWAMPED' : 'Bilge');
  g.fillText('A/D throttle · S stop · hold P to pump', 16, 150);
  msgs = msgs.concat(B.log.splice(0)).slice(-4); g.textAlign = 'right'; msgs.forEach((m, i) => { g.fillStyle = 'rgba(255,210,122,' + (.5 + i * .15) + ')'; g.fillText(m, W - 12, 24 + i * 16); }); g.textAlign = 'left';
  /* map strip */
  const mx = 330, mw = 600, my = H - 18; g.fillStyle = 'rgba(6,12,14,.7)'; g.fillRect(mx - 4, my - 14, mw + 8, 26);
  for (const r of REGIONS) { g.fillStyle = BIOWATER[r.biome]; g.fillRect(mx + r.x0 / 4000 * mw, my - 6, (r.x1 - r.x0) / 4000 * mw, 8); }
  g.fillStyle = '#ffd27a'; g.fillRect(mx + B.x / 4000 * mw - 1, my - 10, 3, 16);
}
/* ---------- upgrades panel ---------- */
function panel() {
  const S = B.stats, el = document.getElementById('panel');
  el.innerHTML = '<h2>Boat</h2><div class="st">' + [['Length', S.len + ' m'], ['Top speed', (S.speed * 1.944).toFixed(1) + ' kn'], ['Hull', S.hp], ['Stability', S.stability], ['Cargo', S.cargo], ['Pots', S.pots + ' to ' + S.potDepth + ' m'], ['Rods', S.rods], ['Harpoons', S.harpoons + (S.gun ? ' + gun' : '')], ['Light', S.light + ' m'], ['Sonar', S.sonar ? 'yes' : 'no'], ['Radio', S.radio ? 'yes' : 'no'], ['Fresh', '×' + S.fresh]].map(([a, b]) => '<span>' + a + '</span><b>' + b + '</b>').join('') + '</div>' +
    SLOT_KEYS.map(k => '<div class="slot"><div class="sn">' + SLOTS[k].n + '</div>' + SLOTS[k].tiers.map((t, i) => '<button data-k="' + k + '" data-i="' + i + '" class="' + (build[k] === i ? 'on' : '') + '" title="' + t.d + '">' + t.n + '<small>' + (t.cost ? t.cost + ' G' : 'start') + '</small></button>').join('') + '</div>').join('');
  for (const b of el.querySelectorAll('button[data-k]')) b.onclick = () => { build[b.dataset.k] = +b.dataset.i; refit(); };
}
document.getElementById('sea').innerHTML = Object.entries(SEA).map(([k, s]) => '<button data-sea="' + k + '">' + s.n + '</button>').join('');
for (const b of document.querySelectorAll('[data-sea]')) b.onclick = () => O.setSea(b.dataset.sea);
document.getElementById('tod').oninput = e => O.tod = +e.target.value / 24;
document.getElementById('spd').onchange = e => speed = +e.target.value;
addEventListener('keydown', e => { keys[e.code] = true; }); addEventListener('keyup', e => { keys[e.code] = false; });
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000) * speed; last = now;
  if (keys.KeyD || keys.ArrowRight) B.throttle = Math.min(1, B.throttle + dt * .6); if (keys.KeyA || keys.ArrowLeft) B.throttle = Math.max(-1, B.throttle - dt * .6);
  if (keys.KeyS || keys.Space) B.throttle = 0; if (keys.KeyP) B.pump(dt);
  O.step(dt, B.x); B.step(dt, O); draw(); requestAnimationFrame(loop);
}
window.PWB = { O, B, build, refit, set(o) { if (o.sea) O.setSea(o.sea); if (o.tod != null) O.tod = o.tod; if (o.x != null) B.place(o.x); if (o.build) { Object.assign(build, o.build); refit(); } if (o.thr != null) B.throttle = o.thr; if (o.amp != null) O.amp = o.amp; } };
refit(); requestAnimationFrame(loop);
