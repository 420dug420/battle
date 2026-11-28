/* Procedural sound effects (Web Audio, no files): whooshes, meaty hits, steel clangs, blocks, hurt grunts, kills and a level-up chime.
   The game never tells us about sounds directly; app.js watches what happens on screen (new floating texts, swings starting,
   fighters getting hurt or dying) and calls play(). That way a party guest hears the same fight as the host. M toggles sound. */
let ac = null, master = null, noiseBuf = null, muted = false;
try { muted = localStorage.getItem('pw_mute') === '1'; } catch (e) { }
function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.55;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; master.connect(comp); comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
export function unlock() { const a = ctx(); if (a && a.state === 'suspended') a.resume(); }
export function toggleMute() { muted = !muted; try { localStorage.setItem('pw_mute', muted ? '1' : '0'); } catch (e) { } if (master) master.gain.value = muted ? 0 : 0.55; return muted; }
export const isMuted = () => muted;

function noise(t0, dur, f0, f1, q, vol, type = 'bandpass') {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.02);
}
function tone(t0, dur, f0, f1, vol, type = 'sine') {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
const last = {};
export function play(name, k = 1) {
  if (muted) return; const a = ctx(); if (!a || a.state !== 'running') return;
  const t = a.currentTime; if (last[name] && t - last[name] < 0.035) return; last[name] = t;   // a crowd hitting at once doesn't stack into noise
  const v = Math.min(1.4, k), j = 0.92 + Math.random() * 0.16;
  switch (name) {
    case 'swing': noise(t, 0.16, 900 * j, 2600 * j, 1.2, 0.18 * v); break;
    case 'heavyswing': noise(t, 0.26, 500 * j, 1800 * j, 1, 0.24 * v); break;
    case 'hit': noise(t, 0.09, 1800 * j, 300, 0.8, 0.5 * v, 'lowpass'); tone(t, 0.12, 150 * j, 55, 0.55 * v); break;
    case 'crit': noise(t, 0.14, 2400 * j, 260, 0.7, 0.6 * v, 'lowpass'); tone(t, 0.2, 120 * j, 40, 0.7 * v); tone(t, 0.08, 1400 * j, 900, 0.12 * v, 'square'); break;
    case 'clang': tone(t, 0.45, 1650 * j, 1500, 0.16, 'triangle'); tone(t, 0.35, 2470 * j, 2300, 0.1, 'triangle'); tone(t, 0.25, 3300 * j, 3100, 0.06); noise(t, 0.05, 5000, 2000, 2, 0.3); break;
    case 'parry': tone(t, 0.6, 1980 * j, 1900, 0.18, 'triangle'); tone(t, 0.5, 2960 * j, 2900, 0.12, 'triangle'); noise(t, 0.06, 6000, 2500, 2, 0.35); tone(t + 0.05, 0.3, 990, 990, 0.06); break;
    case 'block': noise(t, 0.08, 700 * j, 200, 1, 0.45, 'lowpass'); tone(t, 0.1, 210 * j, 120, 0.3, 'square'); break;
    case 'hurt': noise(t, 0.12, 1200 * j, 250, 0.9, 0.55, 'lowpass'); tone(t, 0.18, 110 * j, 50, 0.6); break;
    case 'kill': noise(t, 0.35, 600 * j, 80, 0.7, 0.4, 'lowpass'); tone(t, 0.4, 90 * j, 35, 0.5); break;
    case 'break': noise(t, 0.3, 3500 * j, 600, 1.5, 0.4); tone(t, 0.25, 700, 300, 0.12, 'square'); break;
    case 'level': [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.09, 0.35, f, f, 0.12, 'triangle')); break;
    case 'step': noise(t, 0.05, 400 * j, 150, 1, 0.06, 'lowpass'); break;
  }
}
