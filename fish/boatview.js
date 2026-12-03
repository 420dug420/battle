// Horror fishing on a boat: walk, climb and jump about the boat, drive it, set crab pots, cast a rod, fight monsters. Side view, 960 x 540.
import { SLOTS, SLOT_KEYS, newBoat, tierOf, upgradeCost } from './boatdata.js';
import { buildBoat, renderBoat, PXU, M3 } from './boat3d.js';
import { Ocean, Boat, SEA, REGIONS, seabed, regionAt } from './ocean.js';
import { Fishing, BAITS, itemValue, freshness, rankOf } from './fishing.js';
import { FISH, CRITTERS } from './species.js';
import { newPlayer, stepPlayer, nearLadder } from './player.js';
import { makeCreature, renderFish } from './fish3d.js';
import * as art from './seaart.js';
import { DOCK, STATIONS, dockCol, stationNear, atMoor } from './dockdata.js';
import { drawDock } from './dockart.js';
import BUILTIN_ANIMS from '../game/anims.json';
import { initDiscord, inDiscord } from '../game/discord.js';
const DISCORD_CLIENT_ID = typeof __DISCORD_CLIENT_ID__ === 'string' ? __DISCORD_CLIENT_ID__ : '';
const { mixc, rgba, hash, BIOWATER } = art;
const W = 960, H = 540, Y0 = 300, HOR = 232, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cv = document.getElementById('stage'), g = cv.getContext('2d'); cv.width = W; cv.height = H; g.imageSmoothingEnabled = false;
const dark = document.createElement('canvas'); dark.width = W; dark.height = H; const dg = dark.getContext('2d');
const bloomC = document.createElement('canvas'); bloomC.width = 240; bloomC.height = 135; const bg2 = bloomC.getContext('2d');
const pcam = document.createElement('canvas'); pcam.width = 250; pcam.height = 160; const pg = pcam.getContext('2d');
const build = newBoat(), O = new Ocean(7), B = new Boat(build), F = new Fishing(O, B, 4242);
let model = null, pic = null, picF = null, speed = 1, keys = {}, pressed = {}, free = false, camOn = true, camIdx = 0;
const P = newPlayer(-2); P.use = null;
let loc = 'dock', owned = false, swimT = 0;                    // where you are (the docks, or on your boat at sea) and whether the boat has been bought
const DCOL = dockCol(), ysNow = () => loc === 'dock' ? Y0 : Y0 + B.heave * PXU * .85, anchorX = () => loc === 'dock' ? P.z : B.x + P.z * Math.cos(B.pitch);
const arena = { frame: null, ready: false, failed: !window.__ARENA_HTML, shown: false, needCreate: false, last: 0, carry: 0, discord: null, dpending: inDiscord(), dsent: false, cloudDone: false, extraKey: '' };
for (const x of BUILTIN_ANIMS) if ((x.type || 'attack') !== 'attack' && x.keys && x.keys.length) M3.registerAnim({ id: x.id, type: x.type, two: x.load ? x.load === '2' : !!x.two, contact: x.contact, loop: x.loop, len: x.len, end: x.end, keys: x.keys });   // animations made in the Animator replace the built-in poses
let camYv = 0, zoom = 1, VW = 960, camX = 20, camV = 0, camY = 0, shake = 0, lastHp = 0, dread = 0, flashMsg = null, tension = 0;
const wake = [], smoke = [], splashes = [], bubbles = [];
function refit() { if (model) model.dispose(); model = buildBoat(build); pic = renderBoat(model, { layer: 'back' }); picF = renderBoat(model, { layer: 'front' }); B.refit(build);
  if (loc === 'sea') P.z = clamp(P.z, model.info.walk.z0, model.info.walk.z1); panel(); }

/* ---------- people ---------- */
function figure(wkind, t, o) { try { const rig = M3.pose('p', Object.assign({ t, x: 0, y: 0, facing: 1, two: wkind !== 'dagger', wkind, tier: 'leather', pHead: 'leathercap', pBody: 'jerkin' }, o || {})); if (!rig) return null;
  const c = M3.render(rig), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k; } catch (e) { return null; } }
function drawFig(f, x, y, flip) { if (!f) return; g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.drawImage(f, -Math.round(M3.ox), -Math.round(M3.oy)); g.restore(); }
/* which pose the player is in, from what they are doing */
function playerPose() {
  const R = F.rod, m = F.mg, t = O.t; let wk = 'dagger', two = false, st = null, moving = P.moving, walkT = P.walkT;
  if (R.st !== 'stowed') { wk = 'rod'; two = true; }
  if (P.mode === 'swim') { wk = 'dagger'; two = false; st = { kind: 'swim', u: P.swimT }; moving = false; }
  else if (P.mode === 'climb') { st = { kind: 'climb', u: P.climbT * .55 }; moving = false; }
  else if (!P.ground) { st = { kind: 'jump', u: clamp(P.air / .75, 0, .99) }; moving = false; }
  else if (P.mode === 'helm') moving = false;
  else if (m) { moving = false; if (m.k === 'haul') st = { kind: 'haul', u: t * 1.1 + m.combo * .1 }; else if (m.k === 'heave') st = { kind: 'cast', u: .2 + m.pos * .2 }; else { st = { kind: 'picklock', u: t }; wk = 'dagger'; two = false; } }
  else if (R.throwT > 0) { wk = 'harpoon'; two = true; st = { kind: 'harpoon', u: clamp(1 - R.throwT / .7, 0, 1) }; moving = false; }
  else if (R.st === 'charging' || R.st === 'casting') { st = { kind: 'cast', u: R.castU }; moving = false; }
  else if (R.st === 'landed') { moving = false; if (R.landKind === 'arms') { wk = 'dagger'; two = true; st = { kind: 'catchup', u: t }; } else st = { kind: 'haul', u: t * 1.4 }; }
  else if (R.st === 'fight' || R.st === 'bite' || R.st === 'alongside') { moving = false; st = { kind: R.st === 'fight' && keys.Space ? 'reel' : 'brace', u: t, rod: R.st === 'fight' ? Math.round(R.rodA * 4) / 4 : 0 }; }
  return { wk, two, st, moving, walkT };
}
let figCache = { key: '', c: null, n: 0 };
function playerFigure(pp) {
  const key = pp.wk + (pp.st ? pp.st.kind + Math.floor(pp.st.u * 30) + (pp.st.rod || 0) : '') + (pp.moving ? Math.floor(P.walkT * 8) : '') + (pp.st ? '' : Math.floor(O.t * 3));   // redraw only when the picture would change
  if (figCache.key === key && figCache.c) return figCache.c; figCache = { key, c: figure(pp.wk, O.t, { two: pp.two, st: pp.st, moving: pp.moving, walkT: pp.walkT }) }; return figCache.c;
}

/* ---------- fish sprites: rendered on demand, a few a frame, cached ---------- */
const CRE = {}, SPR = {}; let budget = 3; const NF = 8;
const SPRW = 16;                                                   // metres of body a sprite is rendered at; bigger beasts are drawn scaled up from that
function spriteFrame(f, kind, frame) {
  const key = f.sp.id + '|' + f.biome + '|' + f.rank.k + '|' + kind + frame; if (SPR[key]) return SPR[key]; if (budget <= 0) return null; budget--;
  const ck = f.sp.id + '|' + f.biome + '|' + f.rank.k; let c = CRE[ck]; if (!c) { try { c = CRE[ck] = makeCreature(f.sp.id, { biome: f.biome, rank: f.rank.k }); } catch (e) { return SPR[key] = { c: null }; } budget--; }
  try { const ws = Math.min(1, SPRW / (f.sp.len * f.rank.size)); c.pose(kind === 'thrash' ? { t: frame / NF, swim: 1.3, thrash: 1, jaw: .5 } : { t: frame / NF, swim: 1, walk: 1, jaw: f.sp.monster ? .2 : 0 }); return SPR[key] = { c: renderFish(c, { scale: ws }), k: 1 / ws }; } catch (e) { return SPR[key] = { c: null }; }
}
function drawFish(f, x, y, o) {
  o = o || {}; const fr = Math.floor(((f.ph * (f.crit ? .8 : 1.1 * (f.sp.speed || 1))) % 1 + 1) % 1 * NF), spr = spriteFrame(f, o.thrash ? 'thrash' : 'swim', fr), sc = o.scale || 1;
  g.save(); g.translate(Math.round(x), Math.round(y)); if (o.rot) g.rotate(o.rot); if ((f.dir || 1) < 0) g.scale(-1, 1); if (o.flipY) g.scale(1, -1); g.globalAlpha = o.alpha == null ? 1 : o.alpha;
  if (spr && spr.c) { g.scale(sc * spr.k, sc * spr.k); g.imageSmoothingEnabled = zoom < 1 || spr.k > 1.01; g.drawImage(spr.c, -spr.c.width / 2, -spr.c.height / 2); g.imageSmoothingEnabled = false; } else { const L = f.len * PXU * .5 * sc; g.fillStyle = 'rgba(20,30,40,.5)'; g.beginPath(); g.ellipse(0, 0, Math.max(3, L), Math.max(2, L * .3), 0, 0, TAU); g.fill(); }
  g.restore();
}
const fishFog = (d, day) => clamp(Math.exp(-d / (30 + day * 70)) + .1, .1, 1);

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (!e.repeat) { if (!(F.mg && F.mgKey(e.code))) pressed[e.code] = true; }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { keys = {}; });

/* ---------- the world's coordinates for the player's hands and the rod tip ---------- */
function deckH() { return B.heave - model.info.water; }
function toWorld(z, y) { const c = Math.cos(B.pitch), s = Math.sin(B.pitch); return { x: B.x + z * c - y * s, h: deckH() + z * s + y * c }; }
/* where the lure is, in world pixels before the camera: on the wave when near the surface, in the still water below, in flight above the sea while it is being cast */
function lureY() { const L = R_().lure, ys = ysNow(), surf = ys - O.height(L.x) * PXU; if (F.rod.st === 'casting') return surf + L.d * PXU; const d = Math.max(0, L.d), a = surf + 34 * Math.pow(d, .72) + 8, b = art.depthY(ys, d); return a + (b - a) * clamp(d / 8, 0, 1); }
const R_ = () => F.rod;
function tipPos() { return loc === 'dock' ? { x: P.z + P.face * 2.05, h: DOCK.h + P.y + 2.05 } : toWorld(P.z + P.face * 2.05, P.y + 2.05); }
function nearStation() {
  if (loc === 'dock') { const s = stationNear(P.z); return s ? [s.id, 0, 99, s] : null; }
  const i = model.info, out = []; out.push(['helm', Math.abs(P.z - i.helm.z), 1.0]); out.push(['pump', Math.abs(P.z - i.pump.z), 1.0]); if (i.pots.length) out.push(['pots', Math.abs(P.z - i.pots[0].z), 1.7]);
  out.push(['winch', Math.abs(P.z - i.winch.z), 1.3]); if (F.atQuay() && (F.catch.length || F.carcass)) out.push(['sell', 0, 99]);
  return out.filter(o => o[1] < o[2]).sort((a, b) => a[1] - b[1])[0];
}
/* ---------- the camp's menus and the missions: the mercenary game runs in a frame over this page (game/app.js, window.PWAPI) ---------- */
function mountArena() {
  if (arena.frame || !window.__ARENA_HTML) return; const box = document.getElementById('stagebox'); if (!box) return;
  const f = document.createElement('iframe'); f.dataset.pwEmbed = '1'; f.title = 'Camp'; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;display:none'; f.srcdoc = window.__ARENA_HTML; box.appendChild(f); arena.frame = f;
}
function api() { try { const a = arena.frame && arena.frame.contentWindow && arena.frame.contentWindow.PWAPI; return a && a.ready ? a : null; } catch (e) { arena.failed = true; return null; } }
function openCamp(id) {
  const a = api(); if (!a) { F.say(arena.failed ? 'The camp is not available on this page' : 'The camp is still loading', 'warn'); return; }
  keys = {}; pressed = {}; arena.frame.style.display = 'block'; arena.shown = true; arena.needCreate = !a.state().created; a.open(id); a.panelOnly(true); a.focus(); arena.id = id;
}
function discordSync(a) {
  if (arena.discord && !arena.dsent) { arena.dsent = true; try { a.setDiscord(arena.discord); } catch (e) { } }      // signed in here (this is the page Discord loaded); the camp frame gets the sign-in
  if (!arena.cloudDone && (!arena.discord || arena.dsent)) {                                                       // under Discord the server's save is the truth: take the fishing part of it once it has loaded
    const c = arena.discord ? a.cloud() : 'none';
    if (c === 'done' || c === 'failed' || (c === 'none' && (!arena.discord || !arena.discord.token))) { arena.cloudDone = true; if (c === 'done') { const x = a.getExtra('fish'); if (x) { loadGame(x, true); F.say('Save loaded from the server', 'good'); } } }
  }
}
function arenaTick() {                                          // gold is one pot: the camp's profile holds it, fishing reads and writes it
  const a = api(); if (!a) return;
  if (!arena.ready) { arena.ready = true; F.gold = a.gold() + arena.carry; if (arena.carry) a.setGold(F.gold); arena.last = F.gold; }
  else if (F.gold !== arena.last) { a.setGold(F.gold); arena.last = F.gold; } else { const g0 = a.gold(); if (g0 !== arena.last) { F.gold = g0; arena.last = g0; } }
  if (!arena.dpending) discordSync(a);                           // (inside Discord the sign-in may still be going on: the server's save is not known yet)
  if (!arena.shown) return;
  const s = a.state(); a.panelOnly(s.phase === 'camp');
  if (s.phase === 'camp' && !s.modal) {                         // a menu was closed, or the mission is over: back to the dock
    if (arena.needCreate && s.created) { arena.needCreate = false; a.open(arena.id); return; }       // the character was just made: now open what was asked for
    arena.frame.style.display = 'none'; arena.shown = false; keys = {}; pressed = {}; try { window.focus(); document.getElementById('stage').focus(); } catch (e) { }
  }
}
function buyBoat() {
  if (owned) { F.say('Your boat is tied up beside the pier', 'good'); return; }
  if (F.gold < DOCK.boatPrice) { F.say('A boat costs ' + DOCK.boatPrice + ' G. Fish off the pier end or take a mission at the cart', 'warn'); return; }
  F.gold -= DOCK.boatPrice; owned = true; B.place(DOCK.moor); F.say('Bought a boat. It is tied up beside the pier: walk to the gangway', 'good'); saveGame();
}
function board() {
  if (!owned) { F.say('No boat yet. The boatyard sells one', 'warn'); return; }
  loc = 'sea'; P.z = model.info.walk.z0 + 1.2; P.y = 0; P.vz = P.vy = 0; P.ground = true; P.mode = 'walk'; camX = anchorX(); camV = 0; camY = 0; F.say('Aboard. E at the helm to sail, A/D for throttle', 'good');
}
function disembark() {
  loc = 'dock'; B.x = DOCK.moor; B.vx = 0; B.throttle = 0; P.z = DOCK.moor - 2.6; P.y = 0; P.vz = P.vy = 0; P.ground = true; P.mode = 'walk'; P.face = -1; camX = anchorX(); camV = 0; camY = 0; F.say('Tied up. The market buys fish; the cart pays for fighting', 'good');
}
function dockUse(s) {
  const R = F.rod; if (R.st !== 'stowed' && R.st !== 'ready') return;
  if (s.kind === 'camp') openCamp(s.id);
  else if (s.kind === 'market') { if (!F.catch.length && !F.mounts.length) F.say('Nothing to sell yet. Catch something off the pier end', 'warn'); else F.sell(); }
  else if (s.kind === 'yard') buyBoat();
  else if (s.kind === 'board') board();
}
const dockHint = s => s.kind === 'camp' ? 'E: ' + s.n + ' (' + s.hint + ')' : s.kind === 'market' ? 'E: sell the catch (' + (F.catch.length + F.mounts.length) + ' fish) · bait on the right' : s.kind === 'yard' ? (owned ? 'Your boat is tied up beside the pier' : 'E: buy a boat (' + DOCK.boatPrice + ' G)') : owned ? 'E: board your boat' : 'No boat yet: see the boatyard';

/* ---------- update ---------- */
function update(dt) {
  arenaTick(); const info = model.info, col = loc === 'dock' ? DCOL : info.col, R = F.rod; F.atDock = loc === 'dock'; F.noMonsters = loc === 'dock'; F.hasBoat = owned;
  const left = keys.KeyA || keys.ArrowLeft, right = keys.KeyD || keys.ArrowRight, up = keys.KeyW || keys.ArrowUp, dn = keys.KeyS || keys.ArrowDown, dir = (right ? 1 : 0) - (left ? 1 : 0);
  const fighting = R.st === 'fight' || R.st === 'bite' || R.st === 'alongside', casting = R.st === 'charging' || R.st === 'casting', busy = !!F.mg;
  if (pressed.KeyC) camOn = !camOn; if (pressed.BracketRight) camIdx++; if (pressed.BracketLeft) camIdx--;
  if (P.mode === 'swim' && R.st !== 'stowed') F.dropRod();
  if (P.mode === 'helm') { if (right) B.throttle = Math.min(1, B.throttle + dt * .6); if (left) B.throttle = Math.max(-1, B.throttle - dt * .6); if (keys.KeyS || pressed.Space) B.throttle = 0; P.moving = false; if (pressed.KeyE) P.mode = 'walk'; P.z = info.helm.z; P.y = 0; P.ground = true; }
  else {
    const st = nearStation();
    if (pressed.KeyE && !busy && P.mode === 'walk' && P.ground && st) {
      if (loc === 'dock') dockUse(st[3]); else if (st[0] === 'helm') { P.mode = 'helm'; P.z = info.helm.z; P.face = 1; } else if (st[0] === 'pots') F.potStation(); else if (st[0] === 'winch') F.winchStation(); else if (st[0] === 'sell') F.sell(); }
    if (keys.KeyE && st && st[0] === 'pump' && !busy) B.pump(dt * 1.5);
    if (pressed.KeyG && loc === 'sea' && P.mode === 'walk' && P.ground && !busy && atMoor(B.x, B.vx) && (R.st === 'stowed' || R.st === 'ready')) disembark();       // tied up beside the pier: step ashore
    if (F.mg) F.mgHold(new Set(Object.keys(keys).filter(k => keys[k])));
    const inp = { dir: busy || fighting || casting ? 0 : dir, run: !!(keys.ShiftLeft || keys.ShiftRight), jump: !!(pressed.Space && !busy && !fighting && R.st !== 'wait'), up: !!up && !busy && !fighting, down: !!dn };
    if (inp.dir === 0 && (busy || fighting || casting) && dir) P.face = dir;
    const wasMode = P.mode; stepPlayer(P, inp, dt, col, { pitch: loc === 'dock' ? 0 : B.pitch, amp: O.amp, boatX: loc === 'dock' ? 0 : B.x });
    if (P.mode === 'swim' && wasMode !== 'swim') { splashes.push({ x: P.wx, t: 1, big: 1 }); F.say(loc === 'dock' ? 'In the harbour: a dockhand will haul you out' : 'Overboard! Swim to the boat and press W', 'warn'); }
    if (P.splash > .9 && P.mode === 'walk') splashes.push({ x: (loc === 'dock' ? 0 : B.x) + P.z, t: .8 });
    if (loc === 'dock') { if (P.mode === 'swim') { swimT += dt; if (swimT > 1.8) { P.mode = 'walk'; P.z = DOCK.end - 1.5; P.y = 0; P.vz = P.vy = 0; P.ground = true; swimT = 0; F.say('A dockhand hauls you back onto the pier'); } } else swimT = 0; }
  }
  /* the rod and the pots */
  if (P.mode === 'walk' || P.mode === 'helm') {
    if (pressed.KeyR && !busy && P.mode === 'walk' && P.ground && !fighting) F.equip();
    if (pressed.KeyQ) F.cycleBait(1); if (pressed.KeyZ) F.cycleBait(-1);
    if (pressed.KeyH) F.throwHarpoon('player', { tip: tipPos() });
  }
  const tp = P.mode === 'swim' ? { x: P.wx, h: 0 } : tipPos();
  F.step(dt, { tip: tp, face: P.face }, { charge: !!keys.KeyF && !busy && P.mode === 'walk' && P.ground, hook: !!pressed.Space, reel: !!keys.Space, lean: dir, down: !!dn, up: !!keys.KeyW && P.mode === 'walk' });
  pressed = {};
  /* feel of the sea */
  const L = info.len, sp = Math.abs(B.vx);
  if (sp > .25 || O.amp > 1) for (let i = 0; i < Math.ceil((sp * 3 + O.amp) * dt * 20); i++) wake.push({ x: B.x - Math.sign(B.vx || 1) * L * .5 + (Math.random() - .5), v: -B.vx * .2, a: .8, r: 3 + Math.random() * 5, h: 0 });
  if (sp > 1.2) for (let i = 0; i < Math.ceil(sp * dt * 12); i++) wake.push({ x: B.x + Math.sign(B.vx) * L * .5 + (Math.random() - .5) * .5, v: B.vx * .6, a: .9, r: 2 + Math.random() * 3, h: Math.random() * 14 * Math.min(1, sp / 4) });
  for (const p of wake) { p.x += p.v * dt; p.a -= dt * .35; p.h = Math.max(0, p.h - dt * 30); } while (wake.length && wake[0].a <= 0) wake.shift(); if (wake.length > 600) wake.splice(0, wake.length - 600);
  if (Math.random() < dt * (2 + Math.abs(B.throttle) * 14)) smoke.push({ z: info.stack.z, y: info.stack.y + .2, r: 3, a: .5 });
  for (const p of smoke) { p.y += dt * .8; p.z -= dt * (B.vx * .8 + O.windDir * O.wind * .08 + .3); p.r += dt * 6; p.a -= dt * .18; } while (smoke.length && smoke[0].a <= 0) smoke.shift();
  for (const f of F.fx) if (f.k === 'splash' && f.t > .79) splashes.push({ x: f.x, t: .9 }); for (const f of F.fx) if (f.k === 'slam') shake = Math.max(shake, 1);
  for (const s of splashes) s.t -= dt; while (splashes.length && splashes[0].t <= 0) splashes.shift();
  if (B.hp < lastHp - 1) shake = Math.min(1.5, shake + (lastHp - B.hp) * .08); lastHp = B.hp; shake = Math.max(0, shake - dt * 2);
  O.step(dt, B.x); B.step(dt, O); if (loc === 'dock') { B.x = DOCK.moor; B.vx = 0; B.throttle = 0; }
  /* camera: the boat, or wherever the line is */
  let tx = loc === 'dock' ? P.z + P.face * 1.2 : B.x + (P.mode === 'helm' ? B.vx * 1.2 + 2 : P.z * Math.cos(B.pitch)), ty = 0, lureCam = false;
  if (P.mode === 'swim') tx = P.wx;
  else if (R.st === 'wait' || R.st === 'casting' || R.st === 'bite') { tx = R.lure.x; ty = R.lure.d; lureCam = true; }                                  // the camera sits on the lure from the cast to the bite
  else if (R.st === 'charging') tx = anchorX() + R.face * R.charge * 9;                                                                  // and leans toward where the cast will land
  else if (R.st === 'fight' && R.fish) { const k = clamp(R.D / 12, 0, 1); tx = R.fish.x * k + anchorX() * (1 - k); ty = R.fish.d * k; }   // far away the fish is the picture, alongside both are in frame
  const ck = lureCam ? (R.st === 'casting' ? 140 : 26) : R.st === 'charging' ? 8 : 3; camV += ((tx - camX) * ck - camV * 2 * Math.sqrt(ck)) * dt; camX += camV * dt; if (loc === 'dock') camX = Math.max(camX, DOCK.left - 3 + VW / PXU / 2);      // critically damped: stiff on the lure, loose on the boat const mz = F.monster || F.carcass ? (F.monster ? F.monster.sp : F.carcass.sp) : null, zt = mz && R.st !== 'ready' ? clamp(640 / (mz.len * PXU), .26, 1) : 1; zoom += (zt - zoom) * Math.min(1, dt * 1.4); VW = W / zoom;
  const fishing = R.st === 'wait' || R.st === 'casting' || R.st === 'bite' || R.st === 'fight', wantY = P.mode === 'swim' ? Math.max(0, art.depthY(0, ty) - 170) : fishing ? art.depthY(0, ty) - 30 / zoom : 0;
  if (lureCam) { const ly = lureY(), tgt = Math.max(-30, ly - 270 / zoom); camYv += ((tgt - camY) * 30 - camYv * 11) * dt; camY += camYv * dt; } else { camYv = 0; camY += (wantY - camY) * Math.min(1, dt * 2.4); }
  const mon = F.monster; dread += ((mon ? 1 : (regionAt(B.x).biome === 'abyss' ? .25 : 0) + (O.light() < .25 ? .1 : 0)) - dread) * Math.min(1, dt * 1.2);
}

/* ---------- draw ---------- */
const sx = x => VW * .5 + (x - camX) * PXU, wx = px => camX + (px - VW * .5) / PXU;      // VW is the view width in world drawing: wider than the screen while zoomed out
function drawRope(x0, y0, x1, y1, sag, col, w) { g.strokeStyle = col; g.lineWidth = w || 1; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); g.stroke(); }
function drawPotShape(x, y, s, items) { g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(20,28,30,.7)'; g.fillRect(-20, -22, 40, 22); g.strokeStyle = '#98a4a0'; g.lineWidth = 1; g.beginPath(); for (let i = -20; i <= 20; i += 5) { g.moveTo(i, -22); g.lineTo(i, 0); } for (let j = -22; j <= 0; j += 5) { g.moveTo(-20, j); g.lineTo(20, j); } g.stroke();
  g.strokeStyle = '#d8e0dc'; g.lineWidth = 2; g.strokeRect(-20, -22, 40, 22); g.beginPath(); g.moveTo(-8, -22); g.lineTo(-3, -30); g.lineTo(3, -30); g.lineTo(8, -22); g.stroke();
  if (items) { let k = 0; for (const it of items) { g.fillStyle = it.crit ? '#c8603a' : '#9ab0b8'; g.beginPath(); g.ellipse(-14 + (k % 4) * 9, -6 - Math.floor(k / 4) * 8, 4, 2.5, 0, 0, TAU); g.fill(); k++; } } g.restore(); }
function scene() {
  const L = O.light(), storm = Math.min(1, O.amp / 3), YS = ysNow(), HZ = HOR + (loc === 'dock' ? 0 : B.heave * PXU * .3);
  return { g, W: VW, H, HZ, YS, camX, camY, PXU, t: O.t, O, day: L, storm, tod: O.tod, sx, wx, depthY: art.depthY, reg: regionAt(camX), regionAt, seabed, fogA: O.fog, deep: clamp(seabed(camX) / 600, 0, 1), sunPos: null };
}
function draw() {
  const S = scene(), { YS, HZ, day, storm } = S, sh = shake > 0 ? (Math.random() - .5) * shake * 10 : 0, R = F.rod, info = model.info;
  g.save(); g.translate(sh, sh * .6);
  g.save(); g.translate(W / 2, YS); g.scale(zoom, zoom); g.translate(-VW / 2, -YS);                       // zoom out for the big ones
  g.save(); g.translate(0, -camY * .3); art.sky(S); art.horizon(S); g.restore();
  g.save(); g.translate(0, -camY);
  art.underwater(S, B.x);
  const dY = d => art.depthY(YS, d);
  /* creatures: crawlers first, then fish; the deeper, the darker */
  for (const f of F.life.crawl) { const x = sx(f.x); if (x < -60 || x > VW + 60) continue; drawFish(f, x, dY(f.d) - 3, { alpha: fishFog(f.d, day), scale: 1 }); }
  for (const f of F.life.fish) { const x = sx(f.x); if (x < -150 || x > VW + 150) continue; const hh = f.st === 'bite' ? Math.sin(O.t * 40) * 2 : 0; drawFish(f, x, dY(f.d) + hh, { alpha: fishFog(f.d, day) * (f.st === 'flee' ? .7 : 1), thrash: f.st === 'bite' });
    if (f.sp.glow || (f.biome === 'abyss' && f.sp.rarity !== 'common')) { const gr = g.createRadialGradient(x, dY(f.d), 1, x, dY(f.d), 22 + f.len * 12); gr.addColorStop(0, 'rgba(120,255,230,.22)'); gr.addColorStop(1, 'rgba(120,255,230,0)'); g.fillStyle = gr; g.fillRect(x - 60, dY(f.d) - 60, 120, 120); } }
  /* pots and buoys */
  for (const p of F.pots) { const x = sx(p.x), sy = YS - O.height(p.x) * PXU, py = dY(p.d); drawRope(x, sy, x, py - 22, 4, 'rgba(210,190,140,.6)', 1); drawPotShape(x, py, 1, p.items);
    g.fillStyle = '#d8442a'; g.fillRect(x - 5, sy - 9, 10, 9); g.fillStyle = '#ece4d0'; g.fillRect(x - 5, sy - 6, 10, 3); g.fillStyle = '#ffd27a'; g.font = '10px Pixelify Sans, monospace'; g.fillText('P' + p.id, x - 7, sy - 14); }
  /* the lure, the line, the hooked fish, a monster */
  const pb = playerPose(), tip = P.mode === 'swim' ? null : tipPos();
  const deckY = YS - (B.heave - info.water) * PXU, bx0 = sx(B.x);
  const wpt = (z, y) => { const c = Math.cos(B.pitch), s = Math.sin(B.pitch); return { x: bx0 + (z * c - y * s) * PXU, y: deckY - (z * s + y * c) * PXU }; };
  const tipS = tip ? { x: sx(tip.x), y: YS - tip.h * PXU } : null;
  const sag = (ax, ay, bx, by, k) => { const m = Math.hypot(bx - ax, by - ay); return [(ax + bx) / 2, (ay + by) / 2 + Math.min(70, m * k)]; };      // a line hangs: control point below the middle, in proportion to its length
  const lineBlock = () => {                                       // the line, the lure and the hooked fish: before the boat at sea, in front of the pier on the docks
  if (R.st === 'wait' || R.st === 'bite' || R.st === 'casting') { const lx = sx(R.lure.x), ly = lureY(), surf = YS - O.height(R.lure.x) * PXU, flying = R.st === 'casting';
    if (tipS) { const ex = flying ? lx : lx, ey = flying ? ly : Math.min(ly, surf); g.strokeStyle = 'rgba(232,238,242,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tipS.x, tipS.y);
      const c = sag(tipS.x, tipS.y, ex, ey, flying ? .03 : .06); g.quadraticCurveTo(c[0], c[1], ex, ey); if (!flying && ly > surf + 1) g.lineTo(lx, ly); g.stroke(); }
    if (flying) { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(lx, ly, 3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(lx - 1, ly - 3, 2, 2); }
    else { g.fillStyle = R.bait === 'lure' ? '#ffd24a' : '#d86a5a'; g.fillRect(lx - 2, ly - 2, 5, 5); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(lx, ly - 2, 1, 2); g.fillStyle = '#e8e0d0'; g.fillRect(lx - 2, surf - 5, 5, 5); g.fillStyle = '#c84a2a'; g.fillRect(lx - 2, surf - 5, 5, 2); } }
  if (R.st === 'fight' && R.fish) { const f = R.fish, fxp = sx(f.x), fyp = dY(f.d); const mon = F.monster; let a = 0;
    if (tipS) { const slack = (1 - R.T) * 30, col = R.T > .85 ? '#ff5a4a' : R.T > .7 ? '#ffc04a' : '#e8f0f4'; g.strokeStyle = col; g.lineWidth = 1 + R.T; g.beginPath(); g.moveTo(tipS.x, tipS.y); const c = sag(tipS.x, tipS.y, fxp, fyp, .02 + (1 - R.T) * .1); g.quadraticCurveTo(c[0], c[1], fxp, fyp); g.stroke(); }
    if (mon && mon.intro > 0) { a = clamp(1 - mon.intro / 2.6, 0, 1); const gr = g.createRadialGradient(fxp, fyp + 80, 10, fxp, fyp + 80, 260); gr.addColorStop(0, 'rgba(0,0,0,' + (.7 * (1 - a)) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(fxp - 300, fyp - 200, 600, 520); }
    drawFish(f, fxp, fyp - (f.air || 0) * PXU + (mon && mon.intro > 0 ? (1 - a) * 90 : 0), { thrash: true, alpha: mon && mon.intro > 0 ? .25 + a * .75 : 1, scale: 1, rot: (f.dir < 0 ? -1 : 1) * (R.mode === 'erratic' ? Math.sin(O.t * 14) * .6 : R.mode === 'jump' ? -Math.cos(R.jt * Math.PI / .8) * .7 : Math.sin(R.dive) * .4) });
    if (mon) { const Lm = mon.sp.len * PXU; g.save(); g.strokeStyle = 'rgba(190,225,235,.28)'; g.lineWidth = 1.2; for (let k = 0; k < 34; k++) { const h1 = art.hash(k * 3.1), h2 = art.hash(k * 7.7), by = fyp + Lm * .12 - ((O.t * (30 + h1 * 60) + h2 * 600) % 620), bxp = fxp + (h1 - .5) * Lm * .9 + Math.sin(O.t * 2 + k) * 6; g.beginPath(); g.arc(bxp, by, 1.5 + h2 * 4, 0, TAU); g.stroke(); } g.restore();
      const gl = g.createRadialGradient(fxp, fyp, Lm * .1, fxp, fyp, Lm * .75); gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,6,10,.35)'); g.fillStyle = gl; g.fillRect(fxp - Lm, fyp - Lm * .8, Lm * 2, Lm * 1.6); }
    if (mon) for (let k = 0; k < mon.stuck; k++) { g.strokeStyle = '#d8c8a0'; g.lineWidth = 1; g.beginPath(); g.moveTo(fxp + f.dir * (10 + k * 24), fyp - 14 + k * 8); g.lineTo(bx0 + info.len * PXU * .4, deckY - 60); g.stroke(); g.fillStyle = '#c8c8c0'; g.fillRect(fxp + f.dir * (10 + k * 24) - 2, fyp - 18 + k * 8, 5, 8); } }
  if (R.st === 'alongside' && R.fish) drawFish(R.fish, sx(R.fish.x), dY(R.fish.d), { thrash: true, scale: 1 });
  for (const h of F.harp) { const k = clamp(h.t / h.T, 0, 1), x0 = sx(h.x), y0 = YS - h.h * PXU, x1 = sx(h.tx), y1 = dY(h.td), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 50; if (h.done) continue;
    g.strokeStyle = '#d8c8a0'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); g.save(); g.translate(x, y); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.fillStyle = '#6a4a2a'; g.fillRect(-18, -1, 30, 2); g.fillStyle = '#d8d8d0'; g.beginPath(); g.moveTo(12, -3); g.lineTo(20, 0); g.lineTo(12, 3); g.fill(); g.restore(); }
  };
  if (loc === 'sea') lineBlock();
  /* boat */
  const pitch = B.pitch;
  if (owned) { g.save(); g.translate(bx0, deckY); g.rotate(-pitch);
  g.drawImage(pic.canvas, -Math.round(pic.ox), -Math.round(pic.oy));
  F.mounts.forEach((it, i) => { const m = info.mounts[i]; if (!m) return; const sp = FISH[it.id] || CRITTERS[it.id]; if (!sp) return; const ff = { sp, rank: rankOf(it.rank), biome: it.biome, ph: 0, dir: 1, len: it.len, crit: it.crit }, sc = Math.min(1, 2.7 / it.len), Lp = it.len * PXU * sc, sw = Math.sin(O.t * 1.4 + i * 1.7) * .05 + Math.sin(O.t * .6 + i) * .02 + B.pitch * .2;
    const hx = m.z * PXU, hy = -m.y * PXU; g.strokeStyle = 'rgba(220,220,210,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.sin(sw) * 6, hy + 8); g.stroke(); drawFish(ff, hx + Math.sin(sw) * (Lp / 2 + 8), hy + 8 + Math.cos(sw) * Lp / 2, { rot: -Math.PI / 2 + sw, scale: sc }); });   // the big ones hang from the rigging by the mouth
  const night = clamp(1 - day * 1.8, 0, 1); if (night > .05) for (const w of info.windows) { g.fillStyle = 'rgba(255,205,110,' + (.55 + Math.sin(O.t * 3 + w.z0) * .05) * night + ')'; g.fillRect(w.z0 * PXU, -w.y1 * PXU, (w.z1 - w.z0) * PXU, (w.y1 - w.y0) * PXU); }
  for (const p of smoke) { g.fillStyle = 'rgba(40,40,44,' + p.a + ')'; g.beginPath(); g.arc(p.z * PXU, -p.y * PXU, p.r, 0, TAU); g.fill(); }
  const mate = info.crew.find(q => q.n === 'stern' || q.n === 'bow'); if (mate && !(P.mode === 'walk' && Math.abs(P.z - mate.z) < .5)) drawFig(figure(F.monster && S && F.S.harpoons ? 'harpoon' : 'rod', O.t, F.monster ? { st: { kind: 'brace', u: O.t }, two: true } : {}), mate.z * PXU, 0, false);
  if (loc === 'sea' && P.mode !== 'swim') { const atHelm = P.mode === 'helm', f = playerFigure(pb); drawFig(f, (atHelm ? info.helm.z - .1 : P.z) * PXU, -P.y * PXU - (P.lastLand > 0 ? P.lastLand * 3 : 0), !atHelm && P.face < 0); P.lastLand = Math.max(0, P.lastLand - .1); }
  if (R.st === 'landed' && R.landKind === 'arms' && R.landed && P.mode !== 'swim') { const lf = R.landed; drawFish({ sp: lf.sp, rank: lf.rank, biome: lf.biome, ph: O.t * .6, dir: P.face, len: lf.len, crit: lf.crit }, P.z * PXU + P.face * 3, -(P.y + 2.0) * PXU, { thrash: true, scale: Math.min(1, 1.1 / lf.len) }); }   // a small one held up in both arms
  g.drawImage(picF.canvas, -Math.round(picF.ox), -Math.round(picF.oy));
  g.restore();
  }
  /* the shore, the tents and the pier: in front of a moored boat, and in front of the near water too */
  if (loc === 'dock') art.surface(S);
  { const dn = loc === 'dock' ? nearStation() : null; drawDock(g, { sx, groundY: YS - DOCK.h * PXU, t: O.t, near: dn && dn[0], owned, day, night: clamp(1 - day * 1.8, 0, 1), VW }); }
  if (loc === 'dock') { if (P.mode !== 'swim') { const f = playerFigure(pb); drawFig(f, sx(P.z), YS - DOCK.h * PXU - P.y * PXU - (P.lastLand > 0 ? P.lastLand * 3 : 0), P.face < 0); P.lastLand = Math.max(0, P.lastLand - .1); } lineBlock(); }
  if (P.mode === 'swim') { const sy = YS - O.height(P.wx) * PXU, f = playerFigure(pb); drawFig(f, sx(P.wx), sy + 40 + Math.sin(O.t * 3) * 2, P.face < 0); }
  if (F.carcass) { const c = F.carcass; drawFish({ sp: c.sp, biome: 'open', rank: { k: 'normal', size: 1 }, ph: 0, dir: -1, len: c.len }, bx0 - info.len * PXU * .15, YS - O.height(B.x) * PXU + 12, { flipY: true, alpha: .95 }); g.strokeStyle = '#d8c8a0'; g.beginPath(); g.moveTo(bx0 - 40, deckY - 10); g.lineTo(bx0 - 40, YS + 2); g.stroke(); }
  for (const p of wake) { const y = YS - O.height(p.x) * PXU; g.fillStyle = 'rgba(235,245,248,' + p.a + ')'; g.fillRect(sx(p.x) - p.r / 2, y - 2 - p.h, p.r, 3); }
  if (loc !== 'dock') art.surface(S);
  for (const s of splashes) { const x = sx(s.x), y = YS - O.height(s.x) * PXU, k = 1 - s.t; g.strokeStyle = 'rgba(235,245,248,' + s.t * .8 + ')'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 4 + k * 26, 1.5 + k * 5, 0, 0, TAU); g.stroke(); if (s.big || s.t > .5) for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(235,245,248,' + s.t + ')'; g.fillRect(x + (i - 3) * 4 * (1 + k), y - Math.sin(k * 3 + i) * 22 * s.t, 2, 3); } }
  for (let m = Math.ceil(wx(0) / 50) * 50; m < wx(VW); m += 50) { if (m <= 0) continue; const y = YS - O.height(m) * PXU, x = sx(m); g.fillStyle = '#c84a2a'; g.fillRect(x - 5, y - 18, 10, 18); g.fillStyle = '#e8e0d0'; g.fillRect(x - 5, y - 12, 10, 4); g.fillStyle = 'rgba(232,228,208,.8)'; g.font = '10px Pixelify Sans, monospace'; g.fillText(m + ' m', x - 12, y - 24); }
  if (B.wash > 0) { g.fillStyle = 'rgba(230,240,245,' + Math.min(.8, B.wash) + ')'; for (let i = 0; i < 20; i++) g.fillRect(bx0 + (Math.random() - .5) * info.len * PXU, deckY - Math.random() * 40, 3, 3); }
  g.restore();                       // end of world translate
  g.restore();                       // end of zoom
  const SS = Object.assign({}, S, { W }), tf = (x, y) => ({ x: (x - VW / 2) * zoom + W / 2, y: (y - YS) * zoom + YS });
  art.weather(SS, bx0);
  /* the dark, and the boat's lights cutting it */
  const cp = Math.cos(-pitch), sp2 = Math.sin(-pitch), St = B.stats;
  dg.clearRect(0, 0, W, H); dg.globalCompositeOperation = 'source-over'; dg.fillStyle = 'rgba(2,4,10,' + Math.max(0, .92 - day) + ')'; dg.fillRect(0, 0, W, H); dg.globalCompositeOperation = 'destination-out';
  for (const l of owned ? info.lights : []) { const q = tf(bx0 + (l.z * PXU) * cp - (-l.y * PXU) * sp2, deckY - camY + (l.z * PXU) * sp2 + (-l.y * PXU) * cp), lx = q.x, ly = q.y, r = St.light * PXU * .6 * zoom; const gr = dg.createRadialGradient(lx, ly, 4, lx, ly, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.fillRect(lx - r, ly - r, r * 2, r * 2); }
  if (owned && St.beam && info.beam) { const l = info.beam, q = tf(bx0 + l.z * PXU * cp + l.y * PXU * sp2, deckY - camY + l.z * PXU * sp2 - l.y * PXU * cp), lx = q.x, ly = q.y; dg.fillStyle = 'rgba(0,0,0,.9)'; dg.beginPath(); dg.moveTo(lx, ly); dg.lineTo(lx + 600, ly + 40 + Math.sin(O.t) * 30); dg.lineTo(lx + 600, ly + 170 + Math.sin(O.t) * 30); dg.fill(); }
  for (const xm of [DOCK.edge + 1.5, DOCK.end - 4.5]) { const q = tf(sx(xm) + 6, YS - DOCK.h * PXU - 90 - camY), r = 210 * zoom, gr = dg.createRadialGradient(q.x, q.y, 4, q.x, q.y, r); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = gr; dg.fillRect(q.x - r, q.y - r, r * 2, r * 2); }   // the pier lamps
  dg.globalCompositeOperation = 'source-over'; g.drawImage(dark, 0, 0);
  S.deep = clamp(S.deep + camY / 900, 0, 1); art.grade(SS, dread);
  try { bg2.filter = 'brightness(.85) contrast(2.3) blur(2px)'; bg2.clearRect(0, 0, 240, 135); bg2.drawImage(cv, 0, 0, 240, 135); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45 + dread * .15; g.imageSmoothingEnabled = true; g.drawImage(bloomC, 0, 0, W, H); g.restore(); } catch (e) { }   // bloom: bright things glow (skipped where canvas filters are missing)
  g.restore();
  hud(S);
}

/* ---------- interface ---------- */
const INK = '#e8e4d0', DIM = '#8aa0a2', AMB = '#ffd27a', RED = '#e8574a', GRN = '#7ad07a', PANEL = 'rgba(6,12,14,.78)', EDGE = '#3c5a5e';
const font = (n, b) => g.font = (b ? 'bold ' : '') + n + 'px Pixelify Sans, monospace';
function plate(x, y, w, h, edge) { g.fillStyle = PANEL; g.fillRect(x, y, w, h); g.strokeStyle = edge || EDGE; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1); g.fillStyle = edge || EDGE; for (const [cx, cy] of [[x, y], [x + w - 3, y], [x, y + h - 3], [x + w - 3, y + h - 3]]) g.fillRect(cx, cy, 3, 3); }
function meter(x, y, w, h, v, col, label) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * clamp(v, 0, 1), h); g.strokeStyle = 'rgba(255,255,255,.18)'; g.strokeRect(x + .5, y + .5, w - 1, h - 1); if (label) { g.fillStyle = INK; font(10); g.fillText(label, x + w + 6, y + h - 1); } }
function text(s, x, y, col, sz, al, b) { font(sz || 12, b); g.textAlign = al || 'left'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(s, x + 1, y + 1); g.fillStyle = col || INK; g.fillText(s, x, y); g.textAlign = 'left'; }
function dockHud(hh, mm) {
  plate(8, 8, 296, 74); font(13);
  text(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + '  ' + SEA[O.sea].n + '  wind ' + Math.round(O.wind) + ' kn', 16, 26, INK, 13);
  text(owned ? 'The docks · your boat is tied up beside the pier' : 'The docks · no boat yet: ' + DOCK.boatPrice + ' G at the boatyard', 16, 44, DIM, 11);
  text('A/D walk · Shift run · Space jump · E use · R rod, hold F to cast', 16, 62, DIM, 10);
}
function hud(S) {
  const St = B.stats, hh = Math.floor(O.tod * 24), mm = Math.floor((O.tod * 24 % 1) * 60), Fc = O.forecast(), reg = regionAt(B.x), R = F.rod;
  if (R.st !== 'fight' && loc === 'dock') dockHud(hh, mm); else if (R.st !== 'fight') { plate(8, 8, 296, 150); font(13);
  text(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + '  ' + SEA[O.sea].n + '  wind ' + Math.round(O.wind) + ' kn', 16, 26, INK, 13);
  text(St.radio ? 'Radio: ' + SEA[Fc.next].n + ' in ' + Math.ceil(Fc.inS / 60) + ' min' : 'No radio: watch the sky', 16, 44, DIM, 12);
  text(reg.n + ' · ' + Math.round(seabed(B.x)) + ' m deep · ' + Math.round(B.x) + ' m out', 16, 62, INK, 12);
  text('Speed ' + B.knots.toFixed(1) + ' kn · throttle ' + Math.round(B.throttle * 100) + '%', 16, 80, INK, 12);
  meter(16, 92, 150, 8, B.fuel / St.fuel, '#c8a040', 'Fuel ' + Math.round(B.fuel)); meter(16, 108, 150, 8, B.hp / St.hp, '#c84a3a', 'Hull ' + Math.round(B.hp) + '/' + St.hp); meter(16, 124, 150, 8, B.bilge, '#4a8ac8', B.swamped ? 'SWAMPED' : 'Bilge');
  text(P.mode === 'helm' ? 'At the helm: A/D throttle · S stop · E leave' : 'A/D walk · Shift run · Space jump · W ladder · E use · R rod', 16, 150, DIM, 10); }
  plate(W - 150, 8, 142, 44); text(F.gold + ' G', W - 140, 28, AMB, 15, 'left', true); text('Hold ' + F.hold() + '/' + St.cargo + (owned ? ' · Mounts ' + F.mounts.length + '/' + St.mounts : '') + (F.carcass ? ' + trophy' : ''), W - 140, 44, DIM, 11);
  /* telegraph */
  if (R.st !== 'fight') {
  const tx = W - 80, ty = 112, tr = 38; g.fillStyle = PANEL; g.beginPath(); g.arc(tx, ty, tr + 8, Math.PI, 0); g.fill(); g.strokeStyle = '#c8a040'; g.lineWidth = 2; g.beginPath(); g.arc(tx, ty, tr, Math.PI, 0); g.stroke();
  const an = Math.PI * (1.5 + B.throttle * .5); g.strokeStyle = AMB; g.lineWidth = 3; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(an) * (tr - 5), ty + Math.sin(an) * (tr - 5)); g.stroke(); text(B.knots.toFixed(1) + ' kn', tx, ty + 18, INK, 13, 'center'); text('ASTERN', tx - tr - 2, ty + 4, DIM, 8); text('AHEAD', tx + tr - 20, ty + 4, DIM, 8);
  }
  /* messages */
  const ms = F.msgs.filter(m => m.text && F.t - m.t < 9).slice(-5); ms.forEach((m, i) => { const a = clamp(1 - (F.t - m.t - 6) / 3, 0, 1); text(m.text, 14, 176 + i * 15, m.k === 'bad' ? RED : m.k === 'good' ? GRN : m.k === 'warn' ? AMB : m.k === 'bite' ? '#fff' : AMB, 12); });
  /* prompt */
  const st = nearStation(); let hint = '';
  if (P.mode === 'swim') hint = loc === 'dock' ? 'A dockhand will haul you out' : 'W: climb aboard · A/D swim · S dive'; else if (P.mode === 'climb') hint = 'W/S climb · Space let go'; else if (!F.mg && P.mode === 'walk') { const l = loc === 'dock' ? null : nearLadder(model.info.col, P);
    hint = l ? 'W: climb the ladder' : st ? loc === 'dock' ? dockHint(st[3]) : ({ helm: 'E: take the helm', pump: 'Hold E: pump the bilge', pots: F.freePots() > 0 ? 'E: set a crab pot (' + F.freePots() + ' left)' : 'All pots are out', winch: F.pots.length ? 'E: haul the nearest pot' : 'Pot hauler', sell: 'E: sell the catch' })[st[0]] : '';
    if (!hint && R.st === 'stowed') hint = 'R: take the rod'; else if (!hint && R.st === 'ready') hint = 'Hold F: cast · Q: bait (' + BAITS[R.bait].n + ') · R: stow'; }
  if (!hint && loc === 'sea' && P.mode === 'walk' && !F.mg && atMoor(B.x, B.vx) && (R.st === 'stowed' || R.st === 'ready')) hint = 'G: tie up and step onto the pier';
  if (hint && R.st !== 'wait' && R.st !== 'charging' && R.st !== 'fight' && R.st !== 'bite' && R.st !== 'alongside' && !F.mg) { font(13); const w = g.measureText(hint).width + 20; plate(W / 2 - w / 2, H - 72, w, 24); text(hint, W / 2, H - 55, AMB, 13, 'center'); }
  /* rod HUD */
  if (R.st === 'charging') { meter(W / 2 - 80, H - 112, 160, 10, R.charge, mixc('#4a9a6a', '#e8c04a', R.charge), null); text('CAST  ' + Math.round(5 + R.charge * 30) + ' m', W / 2, H - 118, INK, 12, 'center'); }
  if (R.st === 'wait') { font(12); const t = 'Line out · hold Space to reel in · hold S to sink deeper · lure at ' + Math.round(R.lure.d) + ' m'; const w = g.measureText(t).width + 20; plate(W / 2 - w / 2, H - 96, w, 22); text(t, W / 2, H - 81, INK, 12, 'center'); }
  if (R.st === 'bite') { const a = .5 + .5 * Math.sin(O.t * 22); g.fillStyle = 'rgba(255,255,255,' + a * .15 + ')'; g.fillRect(0, 0, W, H); text('BITE!  SPACE', W / 2, 120, '#fff', 30, 'center', true); }
  if (R.st === 'fight') fightHud(); if (R.st === 'alongside') text(R.fish.sp.name.toUpperCase() + ' ALONGSIDE: HARPOON IT (H) ' + Math.ceil(R.alongside) + 's', W / 2, H - 80, AMB, 14, 'center', true);
  if (F.mg) miniHud(F.mg);
  /* pot cam */
  if (camOn && F.pots.length) { camIdx = ((camIdx % F.pots.length) + F.pots.length) % F.pots.length; drawPotCam(F.pots[camIdx], S); g.drawImage(pcam, 8, H - 168); g.strokeStyle = EDGE; g.strokeRect(8.5, H - 167.5, 250, 160); }
  else if (F.pots.length) text('C: pot cam', 14, H - 12, DIM, 10);
  /* map strip */
  if (R.st !== 'fight') {
  const mx = 300, mw = 560, my = H - 14; g.fillStyle = PANEL; g.fillRect(mx - 4, my - 12, mw + 8, 22);
  for (const r of REGIONS) { g.fillStyle = BIOWATER[r.biome]; g.fillRect(mx + r.x0 / 2400 * mw, my - 6, (r.x1 - r.x0) / 2400 * mw, 8); }
  for (const p of F.pots) { g.fillStyle = '#d8442a'; g.fillRect(mx + p.x / 2400 * mw - 1, my - 9, 3, 12); } g.fillStyle = AMB; g.fillRect(mx + B.x / 2400 * mw - 1, my - 10, 3, 16);
  }
  if (F.monster) { const pulse = .5 + .5 * Math.sin(O.t * 7); plate(W / 2 - 180, 12, 360, 30, RED); text(F.monster.sp.name.toUpperCase(), W / 2, 32, RED, 16, 'center', true);  }
}
function fightHud() {
  /* the only meter on screen in a fight: line tension. Full is a snapped line. Nothing else tells you what the fish is doing: watch it. */
  const R = F.rod, w = 360, x = W / 2 - w / 2, y = H - 54, T = clamp(R.T, 0, 1);
  plate(x - 12, y - 24, w + 24, 50); text('LINE TENSION', x, y - 8, DIM, 10);
  g.fillStyle = '#10181c'; g.fillRect(x, y, w, 14); const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#2f8a54'); gr.addColorStop(.55, '#c8b040'); gr.addColorStop(.8, '#d8702a'); gr.addColorStop(1, '#e03a2a');
  g.save(); g.beginPath(); g.rect(x, y, w * T, 14); g.clip(); g.fillStyle = gr; g.fillRect(x, y, w, 14); g.restore();
  if (T > .8) { g.fillStyle = 'rgba(255,60,40,' + (.2 + .2 * Math.sin(O.t * 20)) + ')'; g.fillRect(x, y, w, 14); }
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.strokeRect(x + .5, y + .5, w - 1, 13);
}
function miniHud(m) {
  const cx = W / 2, cy = H / 2 - 40; plate(cx - 190, cy - 70, 380, 150, AMB);
  if (m.k === 'tie') { text('TIE THE ROPE', cx, cy - 46, AMB, 15, 'center', true); const gl = { KeyW: '▲', KeyA: '◀', KeyS: '▼', KeyD: '▶' }; m.seq.forEach((k, i) => { g.fillStyle = i < m.i ? '#2f6a44' : i === m.i ? '#8a6a2a' : '#1a2a2e'; g.fillRect(cx - 130 + i * 56, cy - 24, 48, 48); g.strokeStyle = i === m.i ? AMB : EDGE; g.strokeRect(cx - 130 + i * 56 + .5, cy - 24 + .5, 47, 47); text(gl[k], cx - 106 + i * 56, cy + 10, i <= m.i ? '#fff' : DIM, 26, 'center', true); }); text('W A S D  (or arrows) · misses ' + m.miss, cx, cy + 62, DIM, 11, 'center'); }
  if (m.k === 'bait') { text('BAIT THE POT', cx, cy - 46, AMB, 15, 'center', true); m.choices.forEach((c, i) => { const on = m.pick === c, n = c === 'none' ? '' : F.baits[c]; text((i + 1) + '  ' + (c === 'none' ? 'No bait' : BAITS[c].n) + (n !== '' ? ' ×' + n : ''), cx - 160 + (i % 3) * 112, cy - 18 + Math.floor(i / 3) * 20, on ? AMB : INK, 12); });
    if (m.pick && m.pick !== 'none') { meter(cx - 120, cy + 34, 240, 12, m.fill, '#c8a040', null); text('Hold E to stuff the bait', cx, cy + 62, DIM, 11, 'center'); } else text('Press a number', cx, cy + 62, DIM, 11, 'center'); }
  if (m.k === 'heave') { text('HEAVE', cx, cy - 46, AMB, 15, 'center', true); const x = cx - 150, w = 300; g.fillStyle = '#1a2a2e'; g.fillRect(x, cy - 8, w, 22); g.fillStyle = '#2f6a44'; g.fillRect(x + .6 * w, cy - 8, .24 * w, 22); g.fillStyle = INK; g.fillRect(x + m.pos * w - 2, cy - 14, 4, 34); text('E when the marker is in the green', cx, cy + 48, DIM, 11, 'center'); }
  if (m.k === 'haul') { text('HAUL THE POT  ' + Math.round(m.pot.d) + ' m', cx, cy - 46, AMB, 15, 'center', true); meter(cx - 150, cy - 24, 300, 14, m.prog, '#4a9a6a', null); const zT = m.T; g.fillStyle = '#1a2a2e'; g.fillRect(cx - 150, cy + 6, 300, 12); g.fillStyle = zT > .8 ? RED : zT > .55 ? AMB : '#4a8ac8'; g.fillRect(cx - 150, cy + 6, 300 * clamp(zT, 0, 1), 12); text('rope tension', cx - 150, cy + 32, DIM, 10);
    for (const [k, gl, dx] of [['KeyA', '◀ A', -50], ['KeyD', 'D ▶', 50]]) { g.fillStyle = m.last === k ? '#8a6a2a' : '#1a2a2e'; g.fillRect(cx + dx - 30, cy + 40, 60, 28); g.strokeStyle = EDGE; g.strokeRect(cx + dx - 30 + .5, cy + 40.5, 59, 27); text(gl, cx + dx, cy + 60, INK, 14, 'center', true); } text(m.combo > 2 ? 'x' + m.combo : '', cx + 120, cy + 60, AMB, 14, 'center', true); }
}
/* the crab cam: a flickering feed from the pot, with its own surroundings */
function drawPotCam(p, S) {
  const w = 250, h = 160, d = p.d, sb = seabed(p.x), day = S.day; pg.save(); pg.clearRect(0, 0, w, h); pg.imageSmoothingEnabled = false;
  const reg = regionAt(p.x), top = mixc('#05080c', BIOWATER[reg.biome], clamp(day * (1 - d / 120), .06, .9)), gr = pg.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, '#010203'); pg.fillStyle = gr; pg.fillRect(0, 0, w, h);
  const sc = 3.2, cxp = w / 2, cyp = h * .72, wy = x => cxp + (x - p.x) * PXU * sc * .5, wd = dd => cyp + (dd - d) * 14;
  const seaY = wd(sb); if (seaY < h + 20) { pg.fillStyle = reg.biome === 'abyss' ? '#0a0c10' : '#3a3022'; pg.fillRect(0, seaY, w, h - seaY + 10); pg.fillStyle = 'rgba(0,0,0,.4)'; pg.fillRect(0, seaY, w, 3); for (let i = 0; i < 24; i++) { pg.fillStyle = 'rgba(0,0,0,.25)'; pg.fillRect(hash(i + p.id) * w, seaY + 4 + hash(i) * 16, 4, 2); } }
  for (const f of F.life.crawl.concat(F.life.fish)) { if (Math.abs(f.x - p.x) > 20 || Math.abs(f.d - d) > 8) continue; const key = f.sp.id + '|' + f.biome + '|' + f.rank.k + '|swim' + Math.floor(((f.ph % 1) + 1) % 1 * NF); const spr = spriteFrame(f, 'swim', Math.floor(((f.ph % 1) + 1) % 1 * NF)); if (!spr || !spr.c) continue;
    pg.save(); pg.translate(wy(f.x), wd(f.d) - (f.crit ? 4 : 0)); if ((f.dir || 1) < 0) pg.scale(-1, 1); pg.drawImage(spr.c, -spr.c.width * sc / 2 * .8, -spr.c.height * sc / 2 * .8, spr.c.width * sc * .8, spr.c.height * sc * .8); pg.restore(); }
  /* the pot itself, in wire, with whatever is inside it */
  pg.save(); pg.translate(cxp, cyp); pg.scale(2.1, 2.1); pg.fillStyle = 'rgba(20,28,30,.55)'; pg.fillRect(-20, -22, 40, 22); pg.strokeStyle = '#a8b4b0'; pg.lineWidth = .8; pg.beginPath(); for (let i = -20; i <= 20; i += 5) { pg.moveTo(i, -22); pg.lineTo(i, 0); } for (let j = -22; j <= 0; j += 5) { pg.moveTo(-20, j); pg.lineTo(20, j); } pg.stroke(); pg.lineWidth = 1.4; pg.strokeRect(-20, -22, 40, 22);
  p.items.forEach((it, k) => { pg.fillStyle = it.crit ? '#c8603a' : '#9ab0b8'; pg.beginPath(); pg.ellipse(-14 + (k % 4) * 9, -6 - Math.floor(k / 4) * 8, 4, 2.6, 0, 0, TAU); pg.fill(); }); if (p.baitLeft > 0) { pg.fillStyle = '#d88a6a'; pg.fillRect(-3, -4, 6, 3); } pg.restore();
  /* the feed: scanlines, noise, vignette, REC */
  pg.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 3) pg.fillRect(0, y, w, 1); for (let i = 0; i < 40; i++) { pg.fillStyle = 'rgba(180,220,200,' + Math.random() * .08 + ')'; pg.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 1); }
  pg.fillStyle = 'rgba(40,255,160,.07)'; pg.fillRect(0, 0, w, h); const vg = pg.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 150); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.65)'); pg.fillStyle = vg; pg.fillRect(0, 0, w, h);
  pg.font = '11px Pixelify Sans, monospace'; pg.fillStyle = '#9af0c0'; pg.fillText('POT ' + p.id + '  ' + Math.round(d) + ' m  ' + p.items.length + '/6', 8, 16); if (Math.floor(O.t * 1.5) % 2) { pg.fillStyle = '#ff4a3a'; pg.beginPath(); pg.arc(w - 16, 13, 4, 0, TAU); pg.fill(); } pg.fillStyle = '#6a9a88'; pg.fillText('[ ] switch · C hide' + (p.st === 'sinking' ? '  · sinking' : ''), 8, h - 8);
  pg.restore();
}

/* ---------- side panel ---------- */
function panel() {
  const S = B.stats, el = document.getElementById('panel'), go = document.getElementById('gold');
  el.innerHTML = '<h2>Boat</h2><div class="st">' + [['Length', S.len + ' m'], ['Top speed', (S.speed * 1.944).toFixed(1) + ' kn'], ['Hull', S.hp], ['Stability', S.stability], ['Hold', S.cargo], ['Pots', S.pots + ' to ' + S.potDepth + ' m'], ['Rods', S.rods], ['Harpoons', S.harpoons + (S.gun ? ' + gun' : '')], ['Light', S.light + ' m'], ['Sonar', S.sonar ? 'yes' : 'no'], ['Radio', S.radio ? 'yes' : 'no'], ['Fresh', '×' + S.fresh]].map(([a, b]) => '<span>' + a + '</span><b>' + b + '</b>').join('') + '</div>' +
    SLOT_KEYS.map(k => '<div class="slot"><div class="sn">' + SLOTS[k].n + '</div>' + SLOTS[k].tiers.map((t, i) => '<button data-k="' + k + '" data-i="' + i + '" class="' + (build[k] === i ? 'on' : '') + (i > build[k] + 1 && !free ? ' lock' : '') + '" title="' + t.d + '">' + t.n + '<small>' + (t.cost ? t.cost + ' G' : 'start') + '</small></button>').join('') + '</div>').join('');
  for (const b of el.querySelectorAll('button[data-k]')) b.onclick = () => { const k = b.dataset.k, i = +b.dataset.i, t = SLOTS[k].tiers[i]; if (i === build[k]) return;
    if (!free && i > build[k]) { if (i > build[k] + 1) { F.say('Buy the tier before it first', 'warn'); return; } if (F.gold < t.cost) { F.say('Not enough gold for ' + t.n, 'warn'); return; } F.gold -= t.cost; } build[k] = i; refit(); };
  const sh = document.getElementById('shop'); sh.innerHTML = Object.entries(BAITS).filter(([k, b]) => b.buy).map(([k, b]) => '<button data-b="' + k + '">' + b.n + ' ×' + b.buy + '<small>' + b.cost * b.buy + ' G · have ' + (F.baits[k] || 0) + '</small></button>').join('') + '<div class="note">Sold at the fish market, and at the quay (within 34 m of port, stopped).</div>';
  for (const b of sh.querySelectorAll('button[data-b]')) b.onclick = () => { F.buy(b.dataset.b, 1); panel(); };
  if (go) go.textContent = F.gold + ' G';
}
setInterval(() => { const go = document.getElementById('gold'); if (go) go.textContent = F.gold + ' G'; }, 500);
document.getElementById('sea').innerHTML = Object.entries(SEA).map(([k, s]) => '<button data-sea="' + k + '">' + s.n + '</button>').join('');
for (const b of document.querySelectorAll('[data-sea]')) b.onclick = () => O.setSea(b.dataset.sea);
document.getElementById('tod').oninput = e => O.tod = +e.target.value / 24;
document.getElementById('spd').onchange = e => speed = +e.target.value;
document.getElementById('free').onchange = e => { free = e.target.checked; panel(); };
document.getElementById('sumon').onclick = () => { if (P.mode === 'swim' || loc === 'dock') return; if (F.rod.st === 'stowed') F.equip(); F.summonMonster('ironmaw'); };
document.getElementById('sumon2').onclick = () => { if (P.mode === 'swim' || loc === 'dock') return; if (F.rod.st === 'stowed') F.equip(); F.summonMonster('megalodon'); };
document.getElementById('goto').onchange = e => { const x = +e.target.value; if (x >= 0) { B.place(x); camX = x; camV = 0; } };
document.getElementById('gold1').onclick = () => { F.gold += 1000; panel(); };
let last = performance.now(), acc = 0;
function loop(now) { const dt = clamp((now - last) / 1000, 0, .05) * speed; last = now; budget = 3; update(dt); try { draw(); } catch (e) { console.error(e); } requestAnimationFrame(loop); }
window.PWB = { loadGame, get info() { return model.info; }, lureScr: () => [480 + (F.rod.lure.x - camX) * PXU, lureY() - camY], O, B, P, F, SPR, CRE, build, refit, press(c) { pressed[c] = true; }, hold(c, v) { keys[c] = v !== false; }, get pic() { return pic; }, get model() { return model; }, get cam() { return { camX, camY }; }, get loc() { return loc; }, get owned() { return owned; }, arena, board, disembark, buyBoat, openCamp,
  set(o) { if (o.helm != null) { P.mode = o.helm ? 'helm' : 'walk'; P.z = model.info.helm.z; } if (o.pz != null) { P.z = o.pz; P.y = o.py || 0; P.mode = 'walk'; P.ground = !o.py; } if (o.sea) O.setSea(o.sea); if (o.tod != null) O.tod = o.tod; if (o.loc) { loc = o.loc; if (loc === 'dock') B.place(DOCK.moor); camX = anchorX(); camV = 0; camY = 0; } if (o.owned != null) owned = !!o.owned; if (o.x != null) { B.place(o.x); camX = o.x; camV = 0; camY = 0; }
    if (o.build) { Object.assign(build, o.build); refit(); } if (o.thr != null) B.throttle = o.thr; if (o.amp != null) O.amp = o.amp; if (o.swim) { P.mode = 'swim'; P.wx = B.x + o.swim; P.wd = .3; } if (o.gold != null) F.gold = o.gold; } };
/* ---------- progress: kept in this browser (localStorage), written every few seconds and when the page is hidden ---------- */
const SAVE_KEY = 'horror-fishing-save-v1';
let noSave = false;
function saveGame() {
  if (noSave || (!arena.ready && !arena.failed)) return;
  const o = { v: 2, owned, loc, pz: P.z, gold: F.gold, baits: F.baits, stats: F.stats, catch: F.catch, mounts: F.mounts, t: F.t, build, x: B.x, fuel: B.fuel, hp: B.hp, tod: O.tod };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { }
  if (arena.discord && arena.cloudDone) {                        // under Discord the fishing rides in the camp's server save (no gold: that is the camp's)
    const c = { v: 2, owned, baits: F.baits, stats: F.stats, catch: F.catch, mounts: F.mounts, build }, k = JSON.stringify(c), a = api();
    if (a && k !== arena.extraKey) { arena.extraKey = k; try { a.setExtra('fish', c); } catch (e) { } }
  }
}
function loadGame(obj, fromServer) { try { const s = obj || JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!s || (s.v !== 1 && s.v !== 2)) return false;
    if (s.build) for (const k of SLOT_KEYS) if (Number.isInteger(s.build[k]) && s.build[k] >= 0 && s.build[k] < SLOTS[k].tiers.length) build[k] = s.build[k];
    if (Number.isFinite(s.gold) && !fromServer) F.gold = Math.max(0, s.gold); if (s.baits && typeof s.baits === 'object') for (const k of Object.keys(F.baits)) if (Number.isFinite(s.baits[k])) F.baits[k] = Math.max(0, Math.floor(s.baits[k]));
    for (const k of Object.keys(F.stats)) if (Number.isFinite((s.stats || {})[k])) F.stats[k] = s.stats[k]; if (Array.isArray(s.catch)) F.catch = s.catch.filter(c => c && FISH[c.id] || c && CRITTERS[c.id]).slice(0, 60); if (Array.isArray(s.mounts)) F.mounts = s.mounts.filter(c => c && (FISH[c.id] || CRITTERS[c.id])).slice(0, 8);
    if (Number.isFinite(s.t)) F.t = s.t; if (Number.isFinite(s.x)) B.place(clamp(s.x, 4, 2390)); if (Number.isFinite(s.tod)) O.tod = s.tod;
    if (s.v === 2) { owned = !!s.owned; loc = owned && s.loc === 'sea' ? 'sea' : 'dock'; } else { owned = true; loc = 'sea'; arena.carry = Math.max(0, Math.floor(s.gold) || 0); }       // a save from before the docks has a boat already, and its gold goes into the shared pot
    if (loc === 'dock') { B.place(DOCK.moor); P.z = Number.isFinite(s.pz) ? clamp(s.pz, DOCK.left + 1, DOCK.end - 1) : DOCK.startX; camX = P.z; }
    return s; } catch (e) { return false; } }
const saved = loadGame();
if (!saved) { F.gold = 0; O.tod = .42; P.z = DOCK.startX; camX = P.z; B.place(DOCK.moor); F.say('The docks. Fish off the pier end, take missions at the cart, buy a boat at the boatyard', 'good'); }
refit(); if (saved) { B.fuel = clamp(+saved.fuel || B.stats.fuel, 0, B.stats.fuel); B.hp = clamp(+saved.hp || B.stats.hp, 1, B.stats.hp); F.say('Welcome back. Progress was kept', 'good'); }
setTimeout(mountArena, 1200);
initDiscord({ clientId: DISCORD_CLIENT_ID, onError: m => { F.say('Discord: ' + m, 'warn'); } }).then(d => { arena.dpending = false; if (d) { arena.discord = d; F.say('Discord: signed in as ' + d.name, 'good'); } });
setInterval(saveGame, 5000); const saveAll = () => { saveGame(); if (arena.discord && arena.cloudDone) { const x = api(); if (x) try { x.saveNow(); } catch (e) { } } };       // leaving: push the server save now
addEventListener('pagehide', saveAll); document.addEventListener('visibilitychange', () => { if (document.hidden) saveAll(); });
{ const ng = document.getElementById('newgame'); let armed = 0; if (ng) ng.onclick = () => { if (!armed) { armed = 1; ng.textContent = 'Really erase? click again'; setTimeout(() => { armed = 0; ng.textContent = 'New game'; }, 4000); return; } try { localStorage.removeItem(SAVE_KEY); } catch (e) { } try { const a = api(); if (a && arena.discord) { a.setExtra('fish', null); a.saveNow(); } } catch (e) { } noSave = true; location.reload(); }; }
requestAnimationFrame(loop);
