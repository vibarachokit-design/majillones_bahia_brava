// Sonido hecho por código: motor, sirena, mar, golpes. La música grabada va en musica.js
import { clamp, lerp } from './world.js';
import { despertar, cortar, titulo, conRadio } from './musica.js';
let C, master, noise, eng, skid, sea, siren, rainN, salida, on = false;
export const audio = { station: 1, stations: ['Radio apagada', 'Radio Camanchaca · cumbia', 'Pampa FM · sintetizadores', 'Radio Salitre · andina'], vol: .8 }; conRadio(audio);
export function initAudio() {
  if (C) { C.resume(); return; } C = new (window.AudioContext || window.webkitAudioContext)(); master = C.createGain(); master.gain.value = audio.vol; const cp = C.createDynamicsCompressor(); master.connect(cp).connect(C.destination);
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return { g: g.gain, f: b.frequency }; };
  skid = loop('bandpass', 1500, 3.5); sea = loop('lowpass', 480, .3); rainN = loop('highpass', 2600, .4);
  const g = C.createGain(); g.gain.value = 0; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const o = [1, .5, 1.505].map((m, i) => { const q = C.createOscillator(); q.type = i === 1 ? 'square' : 'sawtooth'; const gg = C.createGain(); gg.gain.value = [.5, .4, .16][i]; q.connect(gg).connect(lp); q.start(); return { q, m }; }); lp.connect(g).connect(master); eng = { g: g.gain, lp: lp.frequency, o };
  const so = C.createOscillator(), sg = C.createGain(), sf = C.createBiquadFilter(); so.type = 'square'; sf.type = 'lowpass'; sf.frequency.value = 1600; sg.gain.value = 0; so.connect(sf).connect(sg).connect(master); so.start(); siren = { f: so.frequency, g: sg.gain };
  salida = C.createGain(); salida.gain.value = audio.vol; salida.connect(C.destination); despertar(C, salida); on = true; // la música no pasa por el compresor, que la haría bombear
}
const env = (t, node, v, a, d) => { const g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); node.connect(g); return g; };
function nz(t, f, q, v, d, out = master, type = 'bandpass') { const s = C.createBufferSource(); s.buffer = noise; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); env(t, b, v, .003, d).connect(out); s.start(t, Math.random()); s.stop(t + d + .05); }
function tone(t, f, type, v, d, out = master, f2, a = .005, cut) { const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); let n = o; if (cut) { const b = C.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b); n = b; } env(t, n, v, a, d).connect(out); o.start(t); o.stop(t + d + a + .05); }
export function play(name, v = 1) {
  if (!on || v < .02) return; const t = C.currentTime;
  if (name === 'crash') { nz(t, 700, .6, .9 * v, .35); nz(t, 3200, 1, .4 * v, .5); tone(t, 95, 'triangle', .7 * v, .22, master, 40); }
  else if (name === 'thud') { nz(t, 260, .8, .9 * v, .16); tone(t, 85, 'sine', .8 * v, .18, master, 38); }
  else if (name === 'punch') { nz(t, 900, .8, .5 * v, .07); tone(t, 150, 'sine', .55 * v, .1, master, 55); }
  else if (name === 'swing') nz(t, 1300, 1.4, .13 * v, .12);
  else if (name === 'horn') { tone(t, 392, 'sawtooth', .16 * v, .45, master, 0, .02, 1800); tone(t, 494, 'sawtooth', .16 * v, .45, master, 0, .02, 1800); }
  else if (name === 'boom') { nz(t, 160, .4, 1.6 * v, 1.5, master, 'lowpass'); tone(t, 70, 'sine', 1.2 * v, 1.1, master, 24); nz(t, 1800, .5, .5 * v, .6); }
  else if (name === 'door') { nz(t, 420, 1, .5 * v, .09); tone(t, 120, 'sine', .4 * v, .09, master, 60); }
  else if (name === 'cash') [988, 1319, 1568].forEach((f, i) => tone(t + i * .07, f, 'triangle', .22 * v, .25));
  else if (name === 'pass' && cortar('mision_cumplida') || name === 'fail' && cortar('detenido')) return;
  else if (name === 'pass') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(t + i * .13, f, 'sawtooth', .14, .4, master, 0, .01, 2200); tone(t + i * .13, f / 2, 'triangle', .2, .4); });
  else if (name === 'fail') [392, 330, 262, 196].forEach((f, i) => tone(t + i * .2, f, 'sawtooth', .16, .5, master, 0, .01, 900));
  else if (name === 'check') { tone(t, 880, 'triangle', .28, .12); tone(t + .08, 1320, 'triangle', .28, .2); }
  else if (name === 'splash') nz(t, 900, .5, .7 * v, .7);
  else if (name === 'lobo') for (let i = 0; i < 4; i++) tone(t + i * .42, 190 + Math.random() * 40, 'sawtooth', .05 * v, .26, master, 130, .03, 900);
  else if (name === 'gull') for (let i = 0; i < 3 + Math.random() * 3; i++) tone(t + i * .23, 1500 + Math.random() * 300, 'sawtooth', .028 * v, .16, master, 950, .02, 3200);
  else if (name === 'step') nz(t, 380, .9, .07 * v, .05);
  else if (name === 'tick') tone(t, 660, 'square', .05, .05);
}
export function cycleRadio(inCar) { if (!inCar) return; audio.station = (audio.station + 1) % audio.stations.length; if (on) nz(C.currentTime, 2400, .5, .1, .35); return audio.stations[audio.station] + (audio.station ? ` ♪ ${titulo(audio.station)}` : ''); }
let gullT = 4, stepT = 0;
export function updateAudio(dt, s) {
  if (!on) return; const t = C.currentTime, set = (p, v, k = .06) => p.setTargetAtTime(v, t, k);
  if (s.car && !s.paused) { const r = Math.abs(s.speed) / s.vmax, gear = Math.min(4, Math.floor(r * 5.2)), lo = gear / 5.2, rpm = clamp((r - lo) * 5.2 * .75 + (gear ? .3 : .08) + (s.throttle ? .08 : 0), 0, 1.1), f = lerp(s.heavy ? 26 : 38, s.heavy ? 88 : 158, rpm); for (const o of eng.o) set(o.q.frequency, f * o.m, .04); set(eng.lp, 240 + rpm * 1100 + (s.throttle ? 500 : 0)); set(eng.g, .1 + rpm * .08 + (s.throttle ? .06 : 0)); set(skid.g, s.skid * .2); } else { set(eng.g, 0); set(skid.g, 0); }
  set(rainN.g, s.paused ? 0 : (s.rain || 0) * .05); set(sea.g, s.paused ? 0 : clamp(1 - s.seaDist / 260, 0, 1) * (.12 + .06 * Math.sin(t * .7)) + .012); set(siren.g, s.paused ? 0 : clamp(1 - s.sirenDist / 170, 0, 1) ** 1.6 * .075); set(siren.f, 640 + 330 * Math.sin(t * (Math.floor(t / 4) % 2 ? 2.2 : 9)), .02);
  if (!s.paused && s.seaDist < 220 && (gullT -= dt) < 0) { gullT = 4 + Math.random() * 9; if (!s.night) play('gull', 1 - s.seaDist / 260); }
  if (s.walk > .8 && (stepT -= dt * s.walk) < 0) { stepT = 1.5; play('step', 1); }
}
export const setVolume = v => { audio.vol = v; if (master) master.gain.value = salida.gain.value = v; };
