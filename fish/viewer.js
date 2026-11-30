// Fish viewer: every species drawn by the mercenaries' renderer, animated, with a mercenary for scale.
import { SPECIES, makeFish, renderFish, M3 } from './fish3d.js';
const fishes = {}, cards = document.getElementById('cards');
let mode = 'swim', yaw = 0, zoom = 2, close = false;
const man = t => { try { const rig = M3.pose('p', { t, x: 0, y: 0, facing: 1, weapon: 'longsword', tier: 'leather', pHead: 'leathercap', pBody: 'jerkin' }); if (!rig) return null; const c = M3.render(rig), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; } catch (e) { console.warn(e); return null; } };
for (const k of Object.keys(SPECIES)) {
  fishes[k] = makeFish(k);
  const c = document.createElement('div'); c.className = 'card';
  c.innerHTML = '<div class="nm">' + SPECIES[k].name + '</div><div class="sz">' + SPECIES[k].len.toFixed(2) + ' m</div><div class="row"><canvas class="f"></canvas><canvas class="m"></canvas></div>';
  cards.appendChild(c); fishes[k].card = c;
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b)); });
document.getElementById('yaw').oninput = e => yaw = +e.target.value * Math.PI / 180;
document.getElementById('close').onchange = e => close = e.target.checked;
document.getElementById('zoom').oninput = e => zoom = +e.target.value;
const tmp = document.createElement('canvas');
function frame(ms) {
  const t = ms / 1000, mcv = man(t);
  for (const k in fishes) {
    const F = fishes[k], q = { t, swim: 1, thrash: 0, jaw: F.sp.monster ? .25 + .1 * Math.sin(t * 1.5) : 0, curl: 0 }; let pitch = 0, roll = 0;
    if (mode === 'hooked') { q.thrash = 1; q.swim = .6; q.jaw = .5 + .5 * Math.sin(t * 9); }
    if (mode === 'bite') { q.swim = .3; q.jaw = Math.max(0, Math.sin(t * 2.4)); }
    if (mode === 'deck') { q.swim = .15; q.curl = Math.sin(t * 7) * .5 * (Math.sin(t * 1.3) > 0 ? 1 : .2); q.jaw = .3 + .3 * Math.sin(t * 3); }
    if (mode === 'hang') { q.swim = .25; q.thrash = .3; q.jaw = .6; pitch = -Math.PI / 2; }
    F.pose(q); renderFish(F, { yaw: yaw, pitch, roll, into: tmp, scale: close ? 300 / (F.sp.len * 54) : 1 });
    const cv = F.card.querySelector('canvas.f'); cv.width = tmp.width; cv.height = tmp.height; cv.style.width = tmp.width * zoom + 'px'; cv.style.height = tmp.height * zoom + 'px';
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(tmp, 0, 0);
    const mc = F.card.querySelector('canvas.m');
    if (mcv && !close) { mc.style.display = ''; mc.width = mcv.width; mc.height = mcv.height; mc.style.width = mcv.width * zoom + 'px'; mc.style.height = mcv.height * zoom + 'px'; mc.getContext('2d').drawImage(mcv, 0, 0); } else mc.style.display = 'none';
  }
  requestAnimationFrame(frame);
}
window.PWF = { fishes, SPECIES, renderFish, M3, set: (m, y, c) => { mode = m; if (y != null) yaw = y; if (c != null) close = c; } };
requestAnimationFrame(frame);
