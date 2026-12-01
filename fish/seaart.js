/* ============================================================
   SEA ART: the sky, the sea and what lives under it, drawn on a 2D canvas. No game logic.
   Everything takes a scene object S = { g, W, H, YS (surface row), HZ (horizon row), camX, camY, PXU, t, O (ocean), day, storm, tod, sx, wx, depthY, reg, seabed }.
   Underwater rows use depthY(d) = YS + 14 + 34 * d^.72 so a few metres are legible and depth is felt.
   ============================================================ */
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pc = s => s[0] === '#' ? (s.length === 4 ? [1, 2, 3].map(i => parseInt(s[i] + s[i], 16)) : [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))) : s.match(/[\d.]+/g).slice(0, 3).map(Number);
export const mixc = (a, b, k) => { const A = pc(a), C = pc(b); k = clamp(k, 0, 1); return 'rgb(' + A.map((v, i) => Math.round(v + (C[i] - v) * k)).join(',') + ')'; };
export const rgba = (c, a) => { const v = pc(c); return 'rgba(' + v.join(',') + ',' + a + ')'; };
export const BIOWATER = { harbour: '#2f5a58', shallows: '#2a7a7c', kelp: '#27603f', open: '#1d4a78', wreck: '#2e4a46', abyss: '#0b1a2e' };
export const depthY = (YS, d) => YS + 14 + 34 * Math.pow(Math.max(0, d), .72);        // 10 m is 180 px, 100 m is 940 px, so depth is felt

/* ---------- sky ---------- */
export function sky(S) {
  const { g, W, HZ, t, day, storm, tod, O } = S, dusk = Math.max(0, 1 - Math.abs(Math.abs(tod - .5) - .25) / .075) * (1 - storm * .7);
  const top = mixc(mixc('#03050b', '#2f5f96', day), '#14181c', storm * .75), mid = mixc(mixc('#080c18', '#6a9ac4', day), '#2a3034', storm * .7), hor = mixc(mixc('#10161e', '#b8d0dc', day), '#3a4044', storm * .7);
  const gr = g.createLinearGradient(0, 0, 0, HZ); gr.addColorStop(0, top); gr.addColorStop(.55, mid); gr.addColorStop(1, mixc(hor, '#f09a58', dusk * .85)); g.fillStyle = gr; g.fillRect(0, 0, W, HZ + 2);
  if (dusk > 0) { const rg = g.createRadialGradient(W * (tod < .5 ? .15 : .85), HZ, 10, W * (tod < .5 ? .15 : .85), HZ, W * .7); rg.addColorStop(0, 'rgba(255,150,80,' + dusk * .45 + ')'); rg.addColorStop(.5, 'rgba(180,70,90,' + dusk * .15 + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, HZ); }
  const night = clamp(1 - day * 2.4, 0, 1) * (1 - storm * .85);
  if (night > .02) for (let i = 0; i < 150; i++) { const x = hash(i) * W, y = hash(i + 99) * HZ * .85, tw = .5 + .5 * Math.sin(t * (1 + hash(i + 5) * 3) + i); g.fillStyle = 'rgba(235,240,255,' + night * (.25 + .6 * tw * hash(i + 7)) + ')'; g.fillRect(x | 0, y | 0, hash(i + 3) < .12 ? 2 : 1, hash(i + 3) < .12 ? 2 : 1); }
  const ang = tod * TAU, hx = -Math.cos(ang - Math.PI / 2), up = Math.sin(ang - Math.PI / 2);   // the sun is up by day (noon is tod .5), the moon by night; it rises on the left
  const sun = { x: W * .5 + hx * W * .42, y: HZ + 10 - Math.max(-.2, up) * (HZ - 40) }, moon = { x: W * .5 - hx * W * .42, y: HZ + 10 - Math.max(-.2, -up) * (HZ - 50) };
  if (up > -.15) { const a = (1 - storm * .9) * clamp(up * 4 + .6, 0, 1), rg = g.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 130); rg.addColorStop(0, 'rgba(255,236,190,' + a * .9 + ')'); rg.addColorStop(.25, 'rgba(255,200,130,' + a * .3 + ')'); rg.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = rg; g.fillRect(sun.x - 130, sun.y - 130, 260, 260); g.fillStyle = 'rgba(255,246,214,' + a + ')'; g.beginPath(); g.arc(sun.x, sun.y, 17, 0, TAU); g.fill(); }
  if (up < .15) { const a = (1 - storm * .85) * clamp(-up * 4 + .6, 0, 1), rg = g.createRadialGradient(moon.x, moon.y, 3, moon.x, moon.y, 90); rg.addColorStop(0, 'rgba(200,215,240,' + a * .5 + ')'); rg.addColorStop(1, 'rgba(200,215,240,0)'); g.fillStyle = rg; g.fillRect(moon.x - 90, moon.y - 90, 180, 180);
    g.fillStyle = 'rgba(226,230,214,' + a + ')'; g.beginPath(); g.arc(moon.x, moon.y, 14, 0, TAU); g.fill(); g.fillStyle = 'rgba(150,160,150,' + a * .5 + ')'; for (const [dx, dy, r] of [[-4, -3, 3.2], [4, 3, 2.4], [2, -6, 1.8], [-5, 5, 1.6]]) { g.beginPath(); g.arc(moon.x + dx, moon.y + dy, r, 0, TAU); g.fill(); } }
  S.sunPos = up > -.1 ? sun : null;
  /* clouds: three lit layers, heavier and lower in a storm */
  for (let L = 0; L < 3; L++) for (let i = 0; i < 6; i++) {
    const sp = (4 + O.wind * .5) * (.35 + L * .25), cx = ((hash(i + L * 17) * (W + 400) - t * sp - S.camX * (.2 + L * .1) * S.PXU * .12) % (W + 400) + W + 400) % (W + 400) - 200, cy = 24 + L * 34 + hash(i + L * 9) * 40 + storm * 30 * (L + 1) * .5;
    const cw = 80 + hash(i * 3 + L) * 90, ch = 10 + storm * 18 + L * 3, lit = mixc(mixc('#1a1e28', '#f4f4f0', day), '#4a5058', storm), shade = mixc(mixc('#0c0f16', '#9aa6b4', day), '#1a1e22', storm);
    g.globalAlpha = (.28 + L * .1 + storm * .45) * (1 - S.fogA * .4); for (let k = 0; k < 5; k++) { const px = cx + (k - 2) * cw * .22, ph = ch * (1 - Math.abs(k - 2) * .22); g.fillStyle = shade; g.beginPath(); g.ellipse(px, cy + ph * .22, cw * .26, ph, 0, 0, TAU); g.fill(); g.fillStyle = lit; g.beginPath(); g.ellipse(px, cy - ph * .1, cw * .24, ph * .7, 0, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  if (day > .5 && storm < .3) for (let i = 0; i < 3; i++) { const bx = ((hash(i + 40) * W - t * (14 + i * 6)) % (W + 80) + W + 80) % (W + 80) - 40, by = 70 + hash(i + 50) * 60 + Math.sin(t * .7 + i) * 8, fl = Math.sin(t * 7 + i * 2) * 3;
    g.strokeStyle = 'rgba(40,40,50,.8)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(bx - 7, by - fl); g.quadraticCurveTo(bx - 3, by - 3, bx, by); g.quadraticCurveTo(bx + 3, by - 3, bx + 7, by - fl); g.stroke(); }
}

/* ---------- far sea, islands, the harbour and its lighthouse ---------- */
export function horizon(S) {
  const { g, W, H, HZ, YS, camX, t, day, storm, O, sx } = S, cam = camX * S.PXU;
  g.fillStyle = mixc(mixc('#04070c', '#4a7a94', day), '#2a3034', storm * .7); g.fillRect(0, HZ, W, YS - HZ + 60);
  const hg = g.createLinearGradient(0, HZ - 6, 0, HZ + 40); hg.addColorStop(0, 'rgba(210,224,230,' + (.25 * day + .05) + ')'); hg.addColorStop(1, 'rgba(210,224,230,0)'); g.fillStyle = hg; g.fillRect(0, HZ - 6, W, 46);
  for (let r = 0; r < 4; r++) for (let x = 0; x < W; x += 5) { const h = O.height(S.wx(x) * (.25 + r * .12) + 400 + r * 90) * (3 + r * 2) * (.6 + storm); g.fillStyle = 'rgba(220,235,240,' + (.04 + day * .06 + storm * .04) + ')'; g.fillRect(x, HZ + 8 + r * 9 + h, 4, 1); }
  for (let i = -2; i < 8; i++) {     // islands: layered, with trees, drifting slowly (parallax .08)
    const base = Math.floor(camX * .08 / 300) * 300 + i * 300 + 53 * (i % 3), px = W * .5 + (base - camX * .08) * 1, w = 100 + (Math.abs(i * 53) % 130), h = 14 + (Math.abs(i * 31) % 34);
    const col = mixc(mixc('#04070b', '#35484c', day * (1 - storm * .5)), '#1a2024', storm * .5); g.fillStyle = col; g.beginPath(); g.moveTo(px, HZ + 3); g.quadraticCurveTo(px + w * .3, HZ - h, px + w * .55, HZ - h * .72); g.quadraticCurveTo(px + w * .8, HZ - h * .42, px + w, HZ + 3); g.fill();
    g.fillStyle = col; for (let k = 0; k < w / 7; k++) { const tx = px + 8 + k * 7, hh = h * (.4 + Math.sin(k * .9) * .2); const ty = HZ - hh * .8 + (Math.abs(Math.sin(k * 1.7)) * 3); g.fillRect(tx, ty - 5, 2, 6); g.beginPath(); g.moveTo(tx - 3, ty); g.lineTo(tx + 1, ty - 9); g.lineTo(tx + 5, ty); g.fill(); } }
  /* the harbour: breakwater, quay, lighthouse with a turning beam, a moored hulk */
  const q = sx(0); if (q > -400) {
    const yq = YS - 46, wd = mixc(mixc('#0c0a08', '#3a2c20', day), '#1c1814', storm * .5);
    g.fillStyle = mixc(mixc('#06080a', '#6a6a68', day), '#2a2c2e', storm * .5); g.beginPath(); g.moveTo(q - 160, YS + 6); g.lineTo(q - 150, yq + 6); g.lineTo(q - 20, yq - 4); g.lineTo(q + 6, yq + 6); g.lineTo(q + 8, YS + 10); g.fill();    // breakwater
    g.fillStyle = wd; g.fillRect(q - 140, yq - 8, 138, 8); for (let x = -136; x < 0; x += 10) g.fillRect(q + x, yq, 4, 60);                                                                                        // quay boards and piles
    const lx = q - 100; g.fillStyle = mixc(mixc('#0a0c0e', '#d8d8d0', day), '#4a4c4e', storm * .5); g.beginPath(); g.moveTo(lx - 12, yq - 8); g.lineTo(lx - 7, yq - 118); g.lineTo(lx + 7, yq - 118); g.lineTo(lx + 12, yq - 8); g.fill();   // lighthouse
    g.fillStyle = '#9a2a22'; for (let k = 0; k < 3; k++) g.fillRect(lx - 11 + k * 1.2, yq - 100 + k * 34, 22 - k * 2.4, 12); g.fillStyle = '#1a1c20'; g.fillRect(lx - 10, yq - 128, 20, 10); g.fillStyle = '#ffe6a0'; g.fillRect(lx - 6, yq - 126, 12, 6);
    const nightv = clamp(1 - day * 1.8, 0, 1); if (nightv > .05 || storm > .4) { const a = Math.max(nightv, storm * .7), ang = t * .9, bl = 300 + Math.sin(ang) * 60; g.save(); g.globalCompositeOperation = 'lighter'; const bg = g.createLinearGradient(lx, 0, lx + Math.cos(ang) * bl, 0); const dirx = Math.cos(ang), spread = 14 + Math.abs(Math.sin(ang)) * 10; g.fillStyle = 'rgba(255,230,160,' + a * .13 * Math.abs(dirx) + ')'; g.beginPath(); g.moveTo(lx, yq - 123); g.lineTo(lx + dirx * 420, yq - 123 - spread); g.lineTo(lx + dirx * 420, yq - 123 + spread); g.fill(); g.restore(); }
    for (let k = 0; k < 4; k++) { const hx = q - 150 + k * 30; g.fillStyle = mixc('#06080a', '#4a3a30', day); g.fillRect(hx - 40, yq - 30 - k % 2 * 8, 22, 22 + k % 2 * 8); g.fillStyle = nightv > .1 ? '#ffd27a' : '#2a3a44'; g.fillRect(hx - 34, yq - 22 - k % 2 * 8, 4, 5); }
  }
}

/* ---------- the volume of water: gradient, region tint, seabed and what's on it, light shafts, drifting particles ---------- */
export function underwater(S, boatX) {
  const { g, W, H, YS, camX, camY, t, day, storm, O, depthY: dY, wx } = S, bottom = H + camY + 40;
  const reg = S.reg, surf = mixc('#0b1418', BIOWATER[reg.biome], day * .9 + .1), deep = mixc('#010204', BIOWATER[reg.biome], .08 + day * .06);
  const gr = g.createLinearGradient(0, YS - 20, 0, dY(YS, 500)); gr.addColorStop(0, surf); gr.addColorStop(.05, mixc(surf, deep, .3)); gr.addColorStop(.14, mixc(surf, deep, .66)); gr.addColorStop(.3, mixc(surf, deep, .92)); gr.addColorStop(1, deep);
  g.fillStyle = gr; g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x)) * S.PXU; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineTo(W, bottom); g.lineTo(0, bottom); g.fill();
  /* far ridges: two dim layers that slide slower than the seabed, so the water has depth */
  for (const [p, hmax, mixk] of [[.5, 210, .55], [.75, 120, .38]]) {
    const wd = mixc(deep, BIOWATER[reg.biome], .1 + day * .1), col = mixc(wd, '#000000', mixk); g.fillStyle = col; g.beginPath(); g.moveTo(0, bottom);
    for (let x = 0; x <= W + 8; x += 8) { const X = camX + (x - W * .5) / (S.PXU * p), sb = S.seabed(X * p + camX * (1 - p)), n = Math.sin(X * .031) * .5 + Math.sin(X * .0077 + 2) * .8 + Math.sin(X * .11) * .15 + .9; g.lineTo(x, dY(YS, sb) - hmax * clamp(n * .55, .05, 1) * (1 - (S.seabed(camX) > 600 ? .4 : 0)) - 24); }
    g.lineTo(W + 8, bottom); g.fill(); }
  /* region tint, seabed */
  const sbs = []; for (let x = 0; x <= W + 4; x += 4) { const X = wx(x), r = S.regionAt(X), sb = S.seabed(X); sbs.push(dY(YS, sb)); g.fillStyle = rgba(BIOWATER[r.biome], .1 + day * .08); g.fillRect(x, YS - O.height(X) * S.PXU, 4, Math.min(bottom - YS, 700)); }
  for (let x = 0, i = 0; x <= W; x += 4, i++) { const X = wx(x), r = S.regionAt(X), y = sbs[i], depthFade = clamp(1 - S.seabed(X) / 320, .12, 1) * day;
    const sand = r.biome === 'abyss' ? '#0a0c10' : r.biome === 'wreck' ? '#2a2a28' : mixc('#140e08', r.biome === 'kelp' ? '#5a4a30' : '#9a8a60', depthFade * .8 + .12);
    g.fillStyle = sand; g.fillRect(x, y, 4, bottom - y); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y, 4, 2); g.fillStyle = rgba(BIOWATER[r.biome], .25); g.fillRect(x, y - 3, 4, 3);
    if (hash(Math.floor(X * .5) + 1) < .12) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 2 + hash(i) * 14, 3, 2); } }
  /* seabed things, by world cell */
  for (let c = Math.floor(wx(-40) / 3); c < wx(W + 40) / 3; c++) {
    const X = c * 3 + hash(c) * 2, r = S.regionAt(X), h1 = hash(c * 7.3), sb = S.seabed(X), y = dY(YS, sb), x = S.sx(X); if (x < -80 || x > W + 80) continue; const lt = clamp(day * (1 - sb / 420), .1, 1);
    if (r.biome === 'kelp' && h1 < .5) { const hh = 40 + hash(c + 4) * 60 + S.PXU * .0; g.strokeStyle = mixc('#06100a', '#3f7a2e', lt); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let k = 1; k <= 9; k++) g.lineTo(x + Math.sin(t * .9 + c + k * .5) * (2 + k * 1.5) + O.amp * 3 * Math.sin(t * 1.3 + k), y - k * hh / 9); g.stroke(); g.fillStyle = mixc('#0a1a0a', '#5a9a3a', lt); for (let k = 2; k < 9; k += 2) { const kx = x + Math.sin(t * .9 + c + k * .5) * (2 + k * 1.5), ky = y - k * hh / 9; g.beginPath(); g.ellipse(kx + 4, ky, 5, 2, .4, 0, TAU); g.fill(); } }
    else if (r.biome === 'shallows' && h1 < .45) { const col = ['#d8506a', '#e89a3a', '#8a5ad0', '#3ac0a0'][Math.floor(hash(c + 8) * 4)]; g.fillStyle = mixc('#0a0a08', col, lt); for (let k = 0; k < 4; k++) { const a = -1.2 + k * .8; g.fillRect(x + Math.cos(a) * 6 - 1, y - 2 - Math.sin(Math.abs(a)) * 10 - hash(c + k) * 6, 3, 10 + hash(c + k) * 6); } g.beginPath(); g.ellipse(x, y, 8, 3, 0, 0, TAU); g.fill(); }
    else if (r.biome === 'abyss') { if (h1 < .1) { g.fillStyle = '#05060a'; g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x - 4, y - 18); g.lineTo(x + 4, y - 18); g.lineTo(x + 10, y); g.fill(); const gl = .5 + .5 * Math.sin(t * 2 + c); const rg = g.createRadialGradient(x, y - 22, 2, x, y - 22, 40); rg.addColorStop(0, 'rgba(255,120,60,' + .35 * gl + ')'); rg.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = rg; g.fillRect(x - 40, y - 62, 80, 80); }
      else if (h1 > .93) { g.strokeStyle = '#1a1a1e'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 6; k++) { g.moveTo(x, y - 4); g.quadraticCurveTo(x + 12 + k * 3, y - 18 - k * 3, x + 6 + k * 8, y - 6); } g.stroke(); }   // ribs of something very large
      if (h1 > .35 && h1 < .38) { const bl = Math.sin(t * .6 + c) > .7 ? 0 : 1; g.fillStyle = 'rgba(240,220,80,' + .8 * bl + ')'; g.fillRect(x, y - 10, 3, 2); g.fillRect(x + 8, y - 10, 3, 2); } }                                           // two eyes that blink in the dark
    else if (r.biome === 'wreck' && h1 < .18) { g.fillStyle = '#16120e'; g.fillRect(x, y - 8 - hash(c + 2) * 14, 8 + hash(c) * 20, 8 + hash(c + 2) * 14); g.fillStyle = '#2a2018'; g.fillRect(x, y - 8 - hash(c + 2) * 14, 8 + hash(c) * 20, 2); }
    if (h1 > .6 && h1 < .72) { g.fillStyle = mixc('#08080a', '#6a6860', lt); g.beginPath(); g.ellipse(x, y + 1, 5 + hash(c + 1) * 8, 3 + hash(c + 2) * 5, 0, Math.PI, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 3, y - 1, 8, 2); }
  }
  /* the sunken ship: a hull in ribs across the wreck region */
  { const wxs = S.sx(1010), wy = dY(YS, S.seabed(1010)); if (wxs > -300 && wxs < W + 300) { const lt = clamp(day * .5, .14, .6); g.fillStyle = mixc('#06070a', '#3a3a34', lt); g.beginPath(); g.moveTo(wxs - 150, wy); g.quadraticCurveTo(wxs - 120, wy - 60, wxs - 70, wy - 70); g.lineTo(wxs + 110, wy - 40); g.lineTo(wxs + 150, wy); g.fill();
      g.strokeStyle = mixc('#06070a', '#5a5040', lt); g.lineWidth = 4; for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(wxs + k * 20, wy - 2); g.lineTo(wxs + k * 20 + 6, wy - 62 + Math.abs(k) * 4); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(wxs + 20, wy - 60); g.lineTo(wxs + 60, wy - 150); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(wxs + 40, wy - 110); g.lineTo(wxs + 110, wy - 100); g.stroke(); } }
  /* light shafts, caustics, marine snow, bubbles */
  if (day > .15 && storm < .8) { g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const x = ((i * 137 + t * 6 + camX * 2) % (W + 200)) - 100, w = 18 + hash(i) * 30, a = .045 * day * (1 - storm); const lg = g.createLinearGradient(x, YS, x - 90, YS + 340); lg.addColorStop(0, 'rgba(180,230,230,' + a + ')'); lg.addColorStop(1, 'rgba(180,230,230,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(x, YS - 10); g.lineTo(x + w, YS - 10); g.lineTo(x + w - 120, YS + 340); g.lineTo(x - 90, YS + 340); g.fill(); } g.restore(); }
  for (let i = 0; i < 70; i++) { const px = (hash(i) * W * 1.6 + t * (3 + hash(i + 2) * 8) - camX * S.PXU * (.3 + hash(i + 5) * .5)) % (W + 40), py = YS + 30 + (hash(i + 9) * (bottom - YS) * .9 + Math.sin(t * .5 + i) * 6 + t * 2 * hash(i + 4)) % (bottom - YS - 40); const px2 = ((px % (W + 40)) + W + 40) % (W + 40) - 20; const dd = (py - YS) / 220; g.fillStyle = 'rgba(200,220,220,' + (.16 * (1 - clamp(dd, 0, .8))) + ')'; g.fillRect(px2 | 0, py | 0, 1, 1); }
  /* caustics on the shallow seabed, and slow fog bands through the water column */
  if (day > .2 && storm < .85) { g.save(); g.globalCompositeOperation = 'lighter'; g.lineWidth = 1.3;
    for (let x = -10; x <= W + 10; x += 10) { const X = wx(x), sb = S.seabed(X); if (sb > 70) continue; const y = dY(YS, sb), a = .09 * day * (1 - storm) * (1 - sb / 70); g.strokeStyle = 'rgba(190,255,235,' + a + ')'; g.beginPath(); for (let k = 0; k < 5; k++) { const yy = y - 6 + k * 5, ph = t * .9 + X * .5 + k * 1.7; g.moveTo(x, yy); g.quadraticCurveTo(x + 5 + Math.sin(ph) * 3, yy + 2 + Math.cos(ph * 1.3) * 2, x + 10, yy + Math.sin(ph * .7) * 2); } g.stroke(); }
    g.restore(); }
  for (let b = 0; b < 3; b++) { const y = YS + 220 + b * 520 + Math.sin(t * .08 + b * 2) * 40, hh = 260, gr2 = g.createLinearGradient(0, y - hh, 0, y + hh); gr2.addColorStop(0, 'rgba(0,0,0,0)'); gr2.addColorStop(.5, rgba(BIOWATER[reg.biome], .07 + day * .05)); gr2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr2; g.fillRect(0, y - hh, W, hh * 2); }
}

/* ---------- the front of the water (over the boat's lower hull): tint, surface lines, glitter, foam ---------- */
export function surface(S, wash) {
  const { g, W, YS, t, day, storm, O, wx } = S, reg = S.reg, col = mixc('#03060a', BIOWATER[reg.biome], day * .75 + .12);
  const gr = g.createLinearGradient(0, YS - 8, 0, YS + 110); gr.addColorStop(0, rgba(col, .74)); gr.addColorStop(1, rgba(col, .88)); g.fillStyle = gr; g.beginPath();
  for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x)) * S.PXU; x ? g.lineTo(x, y) : g.moveTo(x, y); } for (let x = W; x >= 0; x -= 4) g.lineTo(x, YS - O.height(wx(x)) * S.PXU + 110); g.fill();
  for (const [off, a, w] of [[0, .55 + storm * .3, 2], [3, .18, 1], [7, .08, 1]]) { g.strokeStyle = 'rgba(225,240,244,' + a * (.4 + day * .6) + ')'; g.lineWidth = w; g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = YS - O.height(wx(x) - off * .12) * S.PXU + off; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  if (S.sunPos && storm < .6) { g.fillStyle = 'rgba(255,240,200,' + .5 * (1 - storm) * day + ')'; for (let i = 0; i < 46; i++) { const x = S.sunPos.x + (hash(i) - .5) * 90 * (1 + i / 46) + Math.sin(t * 2 + i) * 5, y = YS - O.height(wx(x)) * S.PXU + 1 + i * .8; if (hash(i + Math.floor(t * 3)) < .5) g.fillRect(x, y, 5 + hash(i + 3) * 6, 1); } }
  for (let x = 0; x < W; x += 6) { const X = wx(x), sl = O.slope(X) * O.amp, y = YS - O.height(X) * S.PXU; if (O.amp > .9 && sl > .35) { g.fillStyle = 'rgba(245,250,252,' + clamp((sl - .3) * 1.4, 0, .85) + ')'; g.fillRect(x, y - 3 - (sl > .6 ? 2 : 0), 6, 3); if (sl > .6) g.fillRect(x + 1, y - 6, 3, 2); } }
}

/* ---------- weather over everything ---------- */
export function weather(S, boatScreenX) {
  const { g, W, H, YS, t, O, day, storm } = S; S.fogA = O.fog;
  if (O.rain > .02) { g.strokeStyle = 'rgba(190,210,220,' + (.18 + O.rain * .25) + ')'; g.lineWidth = 1; g.beginPath(); const n = Math.floor(O.rain * 320), sl = -O.windDir * O.wind * .45; for (let i = 0; i < n; i++) { const x = ((i * 97.3 + t * 80 * O.windDir) % (W + 60) + W + 60) % (W + 60) - 30, y = (i * 53.7 + t * 950) % (H + 20) - 10; g.moveTo(x, y); g.lineTo(x + sl * .05, y + 16); } g.stroke();
    g.strokeStyle = 'rgba(210,225,232,' + O.rain * .3 + ')'; for (let i = 0; i < O.rain * 40; i++) { const x = (i * 83.1 + t * 140) % W, ph = (t * 3 + i * .37) % 1, y = YS - O.height(S.wx(x)) * S.PXU; g.beginPath(); g.ellipse(x, y, 2 + ph * 6, 1 + ph * 1.2, 0, 0, TAU); g.globalAlpha = 1 - ph; g.stroke(); g.globalAlpha = 1; } }
  if (O.fog > .05) for (let k = 0; k < 3; k++) { const y = S.HZ - 30 + k * 70; const fg = g.createLinearGradient(0, y - 60, 0, y + 90); fg.addColorStop(0, 'rgba(160,170,176,0)'); fg.addColorStop(.5, 'rgba(160,170,176,' + O.fog * (.28 + k * .12) + ')'); fg.addColorStop(1, 'rgba(160,170,176,0)'); g.fillStyle = fg; g.fillRect(0, y - 60, W, 150); }
  for (const b of O.bolts) { const X = S.sx(b.x); g.save(); g.strokeStyle = '#f4f8ff'; g.shadowColor = '#a8c4ff'; g.shadowBlur = 18; g.lineWidth = 3; g.beginPath(); let y = 0, x = X + (hash(Math.floor(t * 20)) - .5) * 40; g.moveTo(x, y); let k = 0; while (y < YS) { y += 26; x += (hash(Math.floor(t * 20) + k++) - .5) * 44; g.lineTo(x, y); } g.stroke(); g.restore(); }
  if (O.flash > 0) { g.fillStyle = 'rgba(225,232,255,' + O.flash * .45 + ')'; g.fillRect(-20, -20, W + 40, H + 40); }
}

/* ---------- the last pass: time-of-day grade, vignette and grain; the horror of it creeps in at depth and with a monster near ---------- */
let grain = null;
export function grade(S, dread) {
  const { g, W, H, tod, day, storm, t } = S; g.save();
  const dusk = Math.max(0, 1 - Math.abs(Math.abs(tod - .5) - .25) / .08) * (1 - storm * .6);
  if (dusk > .02) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,130,70,' + dusk * .35 + ')'; g.fillRect(0, 0, W, H); }
  g.globalCompositeOperation = 'multiply'; const nt = clamp(1 - day * 2, 0, 1); if (nt > 0) { g.fillStyle = 'rgba(70,90,150,' + nt * .35 + ')'; g.fillRect(0, 0, W, H); }
  g.globalCompositeOperation = 'source-over';
  const v = .35 + storm * .2 + dread * .35 + S.deep * .25, vg = g.createRadialGradient(W / 2, H * .5, H * .3, W / 2, H * .5, W * .68); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + clamp(v, 0, .85) + ')'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (dread > .02) { const hb = .5 + .5 * Math.sin(t * 6.5); g.fillStyle = 'rgba(90,0,10,' + dread * .12 * hb + ')'; g.fillRect(0, 0, W, H); }
  if (!grain) { grain = document.createElement('canvas'); grain.width = grain.height = 128; const gg = grain.getContext('2d'), id = gg.createImageData(128, 128); for (let i = 0; i < id.data.length; i += 4) { const v2 = hash(i) * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v2; id.data[i + 3] = 255; } gg.putImageData(id, 0, 0); }
  g.globalAlpha = .045 + dread * .05; g.globalCompositeOperation = 'overlay'; const gx = Math.floor(hash(Math.floor(t * 18)) * 128), gy = Math.floor(hash(Math.floor(t * 18) + 3) * 128); for (let x = -gx; x < W; x += 128) for (let y = -gy; y < H; y += 128) g.drawImage(grain, x, y);
  g.restore();
}
