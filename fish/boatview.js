// Boat and ocean test page: drive the modular boat on a live side-view sea; swap upgrades; force weather and time.
import { SLOTS, SLOT_KEYS, newBoat, tierOf, upgradeCost } from './boatdata.js';
import { buildBoat, renderBoat, PXU, M3 } from './boat3d.js';
import { Ocean, Boat, SEA, REGIONS, seabed, regionAt } from './ocean.js';
const W = 960, H = 540, Y0 = 300, HOR = 232;                                // stage size, mean sea level row, horizon row
const cv = document.getElementById('stage'), g = cv.getContext('2d'); cv.width = W; cv.height = H; g.imageSmoothingEnabled = false;
const dark = document.createElement('canvas'); dark.width = W; dark.height = H; const dg = dark.getContext('2d');
const build = newBoat(), O = new Ocean(7), B = new Boat(build);
let model = null, pic = null, picF = null, speed = 1, keys = {}, msgs = [];
function refit() { if (model) model.dispose(); model = buildBoat(build); pic = renderBoat(model, { layer: 'back' }); picF = renderBoat(model, { layer: 'front' }); B.refit(build);
  P.z = Math.max(model.info.walk.z0, Math.min(model.info.walk.z1, P.z)); panel(); }
/* the player: walks the deck in boat space (z metres from midships); E at the helm takes the wheel, E at the pump works it */
const P = { z: -2, face: 1, walkT: 0, mode: 'walk', moving: false };
let camX = 20, camV = 0, shake = 0, lastHp = 0;
const wake = [], smoke = [];
/* ---------- colours ---------- */
const mixc = (a, b, k) => { const p = s => s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : s.match(/[\d.]+/g).slice(0, 3).map(Number); const A = p(a), C = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (C[i] - v) * k)).join(',') + ')'; };
const BIOWATER = { harbour: '#2a4a50', shallows: '#2a6a70', kelp: '#24503a', open: '#1a3a5a', wreck: '#2a3a3a', abyss: '#0a1420' };
/* ---------- figures ---------- */
function figure(wkind, t, o) { try { const rig = M3.pose('p', Object.assign({ t, x: 0, y: 0, facing: 1, two: wkind !== 'dagger', wkind, tier: 'leather', pHead: 'leathercap', pBody: 'jerkin' }, o || {})); if (!rig) return null;
  const c = M3.render(rig), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k; } catch (e) { return null; } }
function drawFig(f, z, flip) { if (!f) return; g.save(); g.translate(Math.round(z * PXU), 0); if (flip) g.scale(-1, 1); g.drawImage(f, -Math.round(M3.ox), -Math.round(M3.oy)); g.restore(); }
const crewPic = document.createElement('canvas'); crewPic.width = crewPic.height = 200;
/* ---------- draw ---------- */
function depthY(d, ys) { return (ys || Y0) + 34 + 200 * Math.log10(1 + d / 3) / Math.log10(1 + 2000 / 3); }   // compressed depth scale under the surface
function draw() {
  const YS = Y0 + B.heave * PXU * .85, HZ = HOR + B.heave * PXU * .3;
  const L = O.light(), st = SEA[O.sea], sx = x => W * .5 + (x - camX) * PXU, wx = px => camX + (px - W * .5) / PXU, sh = shake > 0 ? (Math.random() - .5) * shake * 10 : 0;
  g.save(); g.translate(sh, sh * .6);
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
  for (let i = -2; i < 8; i++) { const ix = Math.floor(camX * .08 / 260) * 260 + i * 260 + 37 * (i % 3), px = W * .5 + (ix - camX * .08) * 1.0, w = 90 + (Math.abs(i * 53) % 120), h = 12 + (Math.abs(i * 31) % 30);   // far islands drift slowly past
    g.fillStyle = mixc('#05080c', '#3a4a50', day * (1 - storm * .6)); g.beginPath(); g.moveTo(px, HZ + 2); g.quadraticCurveTo(px + w * .3, HZ - h, px + w * .55, HZ - h * .7); g.quadraticCurveTo(px + w * .8, HZ - h * .4, px + w, HZ + 2); g.fill(); }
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
  /* boat: back layer, then the crew, then the near rail and hull side in front of them */
  const pitch = B.pitch, deckY = YS - (B.heave - model.info.water) * PXU, bx0 = sx(B.x);
  g.save(); g.translate(bx0, deckY); g.rotate(-pitch); g.drawImage(pic.canvas, -Math.round(pic.ox), -Math.round(pic.oy));
  for (const p of smoke) { g.fillStyle = 'rgba(40,40,40,' + p.a + ')'; g.beginPath(); g.arc(p.z * PXU, -p.y * PXU, p.r, 0, 7); g.fill(); }
  const mate = model.info.crew.find(q => q.n === 'stern'); if (mate) drawFig(figure('rod', O.t), mate.z, false);
  const atHelm = P.mode === 'helm', pf = figure(atHelm ? 'dagger' : 'dagger', O.t, P.moving ? { moving: true, walkT: P.walkT } : {});
  drawFig(pf, atHelm ? model.info.helm.z - .1 : P.z, !atHelm && P.face < 0);
  g.drawImage(picF.canvas, -Math.round(picF.ox), -Math.round(picF.oy));
  g.restore();
  /* wake and spray on the surface */
  for (const p of wake) { const y = YS - O.height(p.x) * PXU; g.fillStyle = 'rgba(235,245,248,' + p.a + ')'; g.fillRect(sx(p.x) - p.r / 2, y - 2 - p.h, p.r, 3); }
  /* the water in front: tints everything below the surface line */
  { const col = mixc('#03060a', BIOWATER[reg.biome], day * .8 + .1); g.fillStyle = col; g.globalAlpha = .78; g.beginPath();
    for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x)) * PXU; x ? g.lineTo(x, y) : g.moveTo(x, y); } for (let x = W; x >= 0; x -= 4) g.lineTo(x, YS - O.height(wx(x)) * PXU + 110); g.fill(); g.globalAlpha = 1; }
  g.strokeStyle = 'rgba(220,235,240,' + (.35 + storm * .4) + ')'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x)) * PXU; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  for (let m = Math.ceil(wx(0) / 50) * 50; m < wx(W); m += 50) { if (m <= 0) continue; const y = YS - O.height(m) * PXU, x = sx(m);
    g.fillStyle = '#c84a2a'; g.fillRect(x - 5, y - 18, 10, 18); g.fillStyle = '#e8e0d0'; g.fillRect(x - 5, y - 12, 10, 4); g.fillStyle = 'rgba(232,228,208,.8)'; g.font = '10px Pixelify Sans, monospace'; g.fillText(m + ' m', x - 12, y - 24); }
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
  if (O.flash > 0) { g.fillStyle = 'rgba(230,236,255,' + O.flash * .5 + ')'; g.fillRect(-20, -20, W + 40, H + 40); }
  g.restore();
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
  g.fillText(P.mode === 'helm' ? 'At the helm: A/D throttle · S all stop · E leave' : 'A/D walk · E use (helm, pump)', 16, 150);
  /* engine telegraph */
  const tx = 860, ty = 90, tr = 52; g.fillStyle = 'rgba(6,12,14,.75)'; g.beginPath(); g.arc(tx, ty, tr + 8, Math.PI, 0); g.fill(); g.strokeStyle = '#c8a040'; g.lineWidth = 2; g.beginPath(); g.arc(tx, ty, tr, Math.PI, 0); g.stroke();
  g.fillStyle = '#9ab0b0'; g.font = '10px Pixelify Sans, monospace'; g.fillText('ASTERN', tx - tr - 4, ty + 12); g.fillText('AHEAD', tx + tr - 26, ty + 12); g.fillText('STOP', tx - 11, ty - tr - 10);
  const an = Math.PI * (1.5 + B.throttle * .5); g.strokeStyle = '#ffd27a'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(an) * (tr - 6), ty + Math.sin(an) * (tr - 6)); g.stroke();
  g.fillStyle = '#e8e4d0'; g.font = '16px Pixelify Sans, monospace'; g.textAlign = 'center'; g.fillText(B.knots.toFixed(1) + ' kn', tx, ty + 26); g.textAlign = 'left';
  const near = nearby(); if (near) { g.font = '14px Pixelify Sans, monospace'; const t = near === 'helm' ? (P.mode === 'helm' ? '' : 'E · take the helm') : 'E (hold) · pump the bilge'; if (t) { g.fillStyle = 'rgba(6,12,14,.8)'; g.fillRect(W / 2 - 90, H - 70, 180, 24); g.fillStyle = '#ffd27a'; g.textAlign = 'center'; g.fillText(t, W / 2, H - 53); g.textAlign = 'left'; } }
  msgs = msgs.concat(B.log.splice(0)).slice(-4); g.font = '12px Pixelify Sans, monospace'; msgs.forEach((m, i) => { g.fillStyle = 'rgba(255,210,122,' + (.5 + i * .15) + ')'; g.fillText(m, 14, 176 + i * 15); });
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
function nearby() { if (!model) return null; if (Math.abs(P.z - model.info.helm.z) < .8 || P.mode === 'helm') return 'helm'; if (Math.abs(P.z - model.info.pump.z) < .8) return 'pump'; return null; }
function effects(dt) {
  const L = model.info.len, sp = Math.abs(B.vx);
  if (sp > .25 || O.amp > 1) for (let i = 0; i < Math.ceil((sp * 3 + O.amp) * dt * 20); i++) wake.push({ x: B.x - Math.sign(B.vx || 1) * L * .5 + (Math.random() - .5), v: -B.vx * .2, a: .8, r: 3 + Math.random() * 5, h: 0 });
  if (sp > 1.2) for (let i = 0; i < Math.ceil(sp * dt * 12); i++) wake.push({ x: B.x + Math.sign(B.vx) * L * .5 + (Math.random() - .5) * .5, v: B.vx * .6, a: .9, r: 2 + Math.random() * 3, h: Math.random() * 14 * Math.min(1, sp / 4) });   // bow wave
  for (const p of wake) { p.x += p.v * dt; p.a -= dt * .35; p.h = Math.max(0, p.h - dt * 30); } while (wake.length && wake[0].a <= 0) wake.shift(); if (wake.length > 600) wake.splice(0, wake.length - 600);
  if (Math.random() < dt * (2 + Math.abs(B.throttle) * 14)) smoke.push({ z: model.info.stack.z, y: model.info.stack.y + .2, r: 3, a: .5 });
  for (const p of smoke) { p.y += dt * .8; p.z -= dt * (B.vx * .8 + O.windDir * O.wind * .08 + .3); p.r += dt * 6; p.a -= dt * .18; } while (smoke.length && smoke[0].a <= 0) smoke.shift();
  if (B.hp < lastHp - 1) shake = Math.min(1.5, shake + (lastHp - B.hp) * .08); lastHp = B.hp; shake = Math.max(0, shake - dt * 2);
}
addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && nearby() === 'helm') { P.mode = P.mode === 'helm' ? 'walk' : 'helm'; if (P.mode === 'helm') P.z = model.info.helm.z; } keys[e.code] = true; }); addEventListener('keyup', e => { keys[e.code] = false; });
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000) * speed; last = now;
  const R = keys.KeyD || keys.ArrowRight, Lf = keys.KeyA || keys.ArrowLeft;
  if (P.mode === 'helm') { if (R) B.throttle = Math.min(1, B.throttle + dt * .6); if (Lf) B.throttle = Math.max(-1, B.throttle - dt * .6); if (keys.KeyS || keys.Space) B.throttle = 0; P.moving = false; }
  else { const v = (R ? 1 : 0) - (Lf ? 1 : 0); P.moving = !!v; if (v) { P.face = v; P.z = Math.max(model.info.walk.z0, Math.min(model.info.walk.z1, P.z + v * 2.4 * dt)); P.walkT += dt * 2.2; }
    if (keys.KeyE && nearby() === 'pump') B.pump(dt * 1.5); }
  O.step(dt, B.x); B.step(dt, O); effects(dt);
  const target = B.x + (P.mode === 'helm' ? B.vx * 1.2 + 2 : P.z * Math.cos(B.pitch)); camV += ((target - camX) * 3 - camV * 2.2) * dt; camX += camV * dt;   // the camera trails a little, so speed shows
  draw(); requestAnimationFrame(loop);
}
window.PWB = { O, B, P, build, refit, get pic() { return pic; }, get model() { return model; }, set(o) { if (o.helm != null) { P.mode = o.helm ? 'helm' : 'walk'; P.z = model.info.helm.z; } if (o.pz != null) { P.z = o.pz; P.mode = 'walk'; } if (o.sea) O.setSea(o.sea); if (o.tod != null) O.tod = o.tod; if (o.x != null) { B.place(o.x); camX = o.x; camV = 0; } if (o.build) { Object.assign(build, o.build); refit(); } if (o.thr != null) B.throttle = o.thr; if (o.amp != null) O.amp = o.amp; } };
refit(); requestAnimationFrame(loop);
