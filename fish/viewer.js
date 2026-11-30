// Fish library: every species and pot critter, by biome and size rank, drawn by the mercenaries' renderer.
import { FISH, CRITTERS, BIOMES, RANKS, makeCreature, renderFish, M3, PXU } from './fish3d.js';
const $ = s => document.querySelector(s);
const cache = {};
const get = (id, biome, rank) => { const k = id + '|' + biome + '|' + rank; return cache[k] || (cache[k] = makeCreature(id, { biome, rank })); };
let tab = 'fish', biome = 'all', sel = 'seatrout', selBiome = 'kelp', mode = 'swim', yaw = 0;
const pool = () => tab === 'critters' ? CRITTERS : FISH;
const RAR = { common: '#a8b0a8', uncommon: '#6aa8ff', rare: '#ffd24a', legend: '#ff8a3a', monster: '#ff5a5a' };
function fit(c, w, h) { const b = c.bounds, L = Math.max(b.mx[2] - b.mn[2], b.mx[0] - b.mn[0]), H = b.mx[1] - b.mn[1]; return Math.min(w / (L * PXU * c.rank.size * 1.2), h / (H * PXU * c.rank.size * 1.6 + 1)); }
function grid() {
  const P = pool(), list = Object.values(P).filter(s => biome === 'all' || s.biomes.includes(biome));
  $('#count').textContent = list.length + ' of ' + Object.keys(P).length + (tab === 'fish' ? ' fish' : ' critters');
  $('#grid').innerHTML = list.map(s => '<button class="tile' + (s.id === sel ? ' on' : '') + '" data-id="' + s.id + '"><canvas></canvas><b>' + s.name + '</b><small style="color:' + RAR[s.rarity] + '">' + s.rarity + '</small><small>' + s.len + ' m · ' + s.value + ' G · ' + s.biomes.map(b => BIOMES[b].name).join(', ') + '</small></button>').join('');
  for (const el of document.querySelectorAll('.tile')) {
    const s = P[el.dataset.id], b = biome === 'all' ? s.biomes[0] : biome, c = get(s.id, b, 'normal');
    c.pose({ t: .2, swim: .5, walk: .6, jaw: s.monster ? .3 : 0 }); renderFish(c, { scale: fit(c, 150, 70), into: el.querySelector('canvas') });
    el.onclick = () => { sel = s.id; selBiome = b; grid(); detail(); };
  }
}
let ranksDrawn = '';
function detail() {
  const s = pool()[sel] || FISH[sel] || CRITTERS[sel]; if (!s) return;
  if (!s.biomes.includes(selBiome)) selBiome = s.biomes[0];
  $('#dname').textContent = s.name; $('#dinfo').innerHTML = '<span style="color:' + RAR[s.rarity] + '">' + s.rarity + '</span> · ' + s.len + ' m at Normal · ' + s.value + ' G at Normal · ' + s.arch + ' body';
  $('#dbiomes').innerHTML = s.biomes.map(b => '<button class="' + (b === selBiome ? 'on' : '') + '" data-b="' + b + '">' + BIOMES[b].name + '</button>').join('');
  for (const el of $('#dbiomes').children) el.onclick = () => { selBiome = el.dataset.b; detail(); };
  const key = s.id + '|' + selBiome; if (ranksDrawn === key) return; ranksDrawn = key;
  const man = figure('longsword', false, .4);
  $('#ranks').innerHTML = RANKS.map(r => '<div class="rk"><div class="cv"></div><b>' + r.n + '</b><small>' + (s.len * r.size).toFixed(2) + ' m · ' + Math.max(1, Math.round(s.value * r.value)) + ' G</small></div>').join('') + '<div class="rk"><div class="cv"></div><b>Mercenary</b><small>1.8 m</small></div>';
  const cells = document.querySelectorAll('#ranks .cv');
  RANKS.forEach((r, i) => { const c = get(s.id, selBiome, r.k); c.pose({ t: .2, swim: .4, walk: .5 }); const cv = renderFish(c, {}); cv.style.width = cv.width * 2 + 'px'; cv.style.height = cv.height * 2 + 'px'; cells[i].appendChild(cv); });
  if (man) { man.style.width = man.width * 2 + 'px'; man.style.height = man.height * 2 + 'px'; cells[RANKS.length].appendChild(man); }
}
function figure(wkind, two, t) {
  try { const rig = M3.pose('p', { t, x: 0, y: 0, facing: 1, two, wkind, tier: 'leather', pHead: 'leathercap', pBody: 'jerkin' }); if (!rig) return null;
    const c = M3.render(rig), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; } catch (e) { console.warn(e); return null; }
}
const live = $('#live');
function frame(ms) {
  const t = ms / 1000;
  if (tab === 'gear') {
    for (const [id, wk] of [['#rod', 'rod'], ['#harpoon', 'harpoon']]) { const cv = figure(wk, true, t), el = $(id); if (cv) { el.width = cv.width; el.height = cv.height; el.getContext('2d').drawImage(cv, 0, 0); } }
  } else {
    const s = FISH[sel] || CRITTERS[sel], c = get(sel, selBiome, 'normal'), q = { t, swim: 1, thrash: 0, jaw: s.monster ? .25 + .1 * Math.sin(t * 1.5) : 0, curl: 0, walk: 1 }; let pitch = 0;
    if (mode === 'hooked') { q.thrash = 1; q.swim = .6; q.jaw = .5 + .5 * Math.sin(t * 9); q.walk = 2; }
    if (mode === 'bite') { q.swim = .3; q.jaw = Math.max(0, Math.sin(t * 2.4)); }
    if (mode === 'deck') { q.swim = .15; q.curl = Math.sin(t * 7) * .5 * (Math.sin(t * 1.3) > 0 ? 1 : .2); q.jaw = .3 + .3 * Math.sin(t * 3); q.walk = .3; }
    if (mode === 'hang') { q.swim = .25; q.thrash = .3; q.jaw = .6; pitch = c.critter ? 0 : -Math.PI / 2; }
    c.pose(q); renderFish(c, { yaw, pitch, scale: fit(c, 330, 150), into: live }); live.style.width = live.width * 2 + 'px'; live.style.height = live.height * 2 + 'px';
  }
  requestAnimationFrame(frame);
}
$('#biome').innerHTML = '<option value="all">All biomes (home colours)</option>' + Object.entries(BIOMES).map(([k, b]) => '<option value="' + k + '">' + b.name + '</option>').join('');
$('#biome').onchange = e => { biome = e.target.value; if (biome !== 'all') selBiome = biome; grid(); detail(); };
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  $('#lib').style.display = tab === 'gear' ? 'none' : ''; $('#gear').style.display = tab === 'gear' ? '' : 'none';
  if (tab !== 'gear') { const P = pool(); if (!P[sel]) { sel = Object.keys(P)[0]; selBiome = P[sel].biomes[0]; ranksDrawn = ''; } grid(); detail(); } };
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => { mode = b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b)); };
$('#yaw').oninput = e => yaw = +e.target.value * Math.PI / 180;
window.PWF = { set: o => { if (o.tab) document.querySelector('[data-tab="' + o.tab + '"]').click(); if (o.sel) { sel = o.sel; selBiome = (FISH[sel] || CRITTERS[sel]).biomes[0]; ranksDrawn = ''; grid(); detail(); } if (o.mode) mode = o.mode; if (o.biome) { $('#biome').value = o.biome; $('#biome').onchange({ target: { value: o.biome } }); } } };
grid(); detail(); requestAnimationFrame(frame);
