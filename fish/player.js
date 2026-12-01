/* ============================================================
   PLAYER: moving a person around a boat. No DOM, no drawing. Boat space: z along the boat (bow +), y up from the deck.
   Walk, run, jump, stand on anything with a top (pots, crates, the end rails, the wheelhouse roof), climb ladders, go over the rail
   into the sea, swim, and haul yourself back aboard. The boat gives the layout (info.col, built in boat3d.js):
     solids  { z0, z1, y1 }   things you can't walk through below y1 (stacked pots, the stern and bow rails); their tops are platforms
     plats   { z0, z1, y }    one-way platforms you can land on from above (deck, roof, tops of solids)
     ladders { z, y0, y1, out } a ladder you climb with W / S; out is which way you step off at the top (+1 / -1)
   Numbers are PLACEHOLDER tuning.
   ============================================================ */
export const GRAV = 16, JUMP = 6.4, WALK = 2.6, RUN = 3.9, CLIMB = 1.7, SWIM = 1.7;

export const newPlayer = z => ({ z: z == null ? -2 : z, y: 0, vz: 0, vy: 0, face: 1, walkT: 0, climbT: 0, swimT: 0, mode: 'walk', moving: false, ground: true, ladder: null, wx: 0, wd: 0, wvx: 0, wvd: 0, over: 0, splash: 0, air: 0, lastLand: 0, use: null });

const within = (z, a, b) => z >= a && z <= b;
export function support(col, z, yPrev) {                       // the highest platform under z that you were above (or level with) a moment ago
  let best = -Infinity; for (const p of col.plats) if (within(z, p.z0, p.z1) && p.y <= yPrev + .14 && p.y > best) best = p.y; return best;
}
export function nearLadder(col, P) { for (const l of col.ladders) if (Math.abs(P.z - l.z) < .55 && P.y >= l.y0 - .2 && P.y <= l.y1 + .05) return l; return null; }

/* inp: { dir -1..1, run, jump (edge), up, down, climbAboard (W while swimming) }; env: { pitch, amp, wave (surface height at the swimmer, m), boatX, len } */
export function stepPlayer(P, inp, dt, col, env) {
  env = env || {}; if (inp.dir == null) inp = Object.assign({ dir: 0 }, inp); P.splash = Math.max(0, P.splash - dt * 2); P.moving = false;
  if (P.mode === 'swim') return swim(P, inp, dt, col, env);
  if (P.mode === 'climb') {
    const l = P.ladder, dy = ((inp.up ? 1 : 0) - (inp.down ? 1 : 0)) * CLIMB * dt; P.y += dy; P.climbT += Math.abs(dy) * 1.6; P.z = l.z; P.moving = !!dy;
    if (inp.jump) { P.mode = 'walk'; P.ladder = null; P.vy = 3.4; P.vz = -P.face * 2.2; P.ground = false; return P; }
    if (P.y >= l.y1) { P.y = l.y1; P.z = l.z + l.out * .42; P.mode = 'walk'; P.ladder = null; P.ground = true; P.vy = 0; P.vz = 0; }
    else if (P.y <= l.y0) { P.y = l.y0; P.mode = 'walk'; P.ladder = null; P.ground = true; P.vy = 0; }
    return P;
  }
  const ground = P.ground, target = inp.dir * (inp.run ? RUN : WALK), acc = ground ? 20 : 6;
  P.vz += Math.max(-acc * dt, Math.min(acc * dt, target - P.vz));
  if (ground && !inp.dir) P.vz *= Math.max(0, 1 - 9 * dt);
  if (ground && env.pitch) P.vz -= Math.sin(env.pitch) * 9.8 * .45 * dt;                 // a heaving deck tips you downhill
  if (inp.dir) P.face = inp.dir;
  let nz = P.z + P.vz * dt;
  for (const s of col.solids) if (P.y < s.y1 - .12) {                                   // walls and stacks you have not climbed onto
    const inside = z => z > s.z0 - .22 && z < s.z1 + .22;
    if (inside(nz) && !inside(P.z)) { nz = P.z; P.vz = 0; } else if (inside(P.z) && inside(nz) && P.y < s.y1 - .35) { const mid = (s.z0 + s.z1) / 2; nz = P.z + (P.z < mid ? -1 : 1) * dt * 1.5; }   // pushed out if inside
  }
  P.z = nz; P.moving = ground && Math.abs(P.vz) > .3; if (P.moving) P.walkT += Math.abs(P.vz) * dt * .9;
  if (ground && (inp.up || inp.down)) { const l = nearLadder(col, P), top = l && P.y >= l.y1 - .05; if (l && (inp.up ? !top : top)) { P.mode = 'climb'; P.ladder = l; P.z = l.z; P.vz = 0; P.vy = 0; return P; } }   // W goes up from the foot, S goes down from the top
  if (inp.jump && ground) { P.vy = JUMP; P.ground = false; }
  const y0 = P.y; P.vy -= GRAV * dt; P.y += P.vy * dt;
  const sup = support(col, P.z, y0);
  if (P.vy <= 0 && P.y <= sup + 1e-4 && sup > -Infinity) { if (!P.ground && P.vy < -4) P.lastLand = Math.min(1, -P.vy / 9); P.y = sup; P.vy = 0; P.ground = true; }
  else if (P.y > sup + .02) P.ground = false;
  P.air = P.ground ? 0 : P.air + dt;
  if (!P.ground && P.y < -1.4 && support(col, P.z, P.y + 2) === -Infinity) goOver(P, env);   // nothing under you: into the sea
  if (Math.abs(P.z) > col.halfLen + .6) goOver(P, env);
  return P;
}
function goOver(P, env) { P.mode = 'swim'; P.wx = (env.boatX || 0) + P.z; P.wd = Math.max(0, -P.y - 1); P.wvx = P.vz * .6; P.wvd = Math.max(0, -P.vy) * .35; P.over = 0; P.splash = 1; P.ladder = null; P.vy = 0; P.vz = 0; P.y = 0; P.ground = false; }
function swim(P, inp, dt, col, env) {
  P.over += dt; P.swimT += dt;
  P.wvx += (inp.dir * SWIM - P.wvx) * Math.min(1, dt * 3); P.wx += P.wvx * dt; if (inp.dir) P.face = inp.dir; P.moving = !!inp.dir;
  const floatD = .35 + (inp.down ? 1.2 : 0); P.wvd += (((inp.down ? 1.6 : 0) - P.wd * 1.5) - P.wvd * 2.2) * dt * 1.2; P.wd = Math.max(0, P.wd + P.wvd * dt);
  const rel = P.wx - (env.boatX || 0);
  P.z = Math.max(-col.halfLen, Math.min(col.halfLen, rel));
  if (inp.up && Math.abs(rel) < col.halfLen + 3 && P.wd < 1.6) {                       // pull yourself over the side: the nearest stretch of rail
    const ls = col.board; P.mode = 'walk'; const atLadder = Math.abs(rel - ls.z) < 3.4; P.z = atLadder ? ls.z + .6 : Math.max(col.walk0 + .3, Math.min(col.walk1 - .3, rel)); P.y = atLadder ? 0 : col.hang; P.vy = atLadder ? 0 : 2; P.ground = false; P.wd = 0; P.over = 0; P.splash = 1; return P;
  }
  if (P.over > 12) { P.mode = 'walk'; P.z = col.board.z + .8; P.y = 0; P.vy = 0; P.vz = 0; P.ground = true; P.over = 0; P.rescued = (P.rescued || 0) + 1; }          // the crew haul you in
  return P;
}
