// Música grabada: elige el tema según lo que pasa en el juego y lo mezcla sin cortes. Los archivos salen de tools/musica.py
const T = { menu: ['Atacama Dusk', 219.4], cumbia_1: ['Fiesta Callejera', 200.1], cumbia_2: ['Puerto Misterio', 195], synth_1: ['Desert Dusk Drive', 206.6], synth_2: ['Relentless Drive', 189.3], andina_1: ['Desert Whispers', 167.6], andina_2: ['Fiesta del Sol', 214.3], bahia_brava: ['Puerto Querido', 207.5] };
const RADIO = [null, ['cumbia_1', 'bahia_brava', 'cumbia_2'], ['synth_1', 'synth_2'], ['andina_1', 'andina_2']], NIVEL = { menu: .8, radio: .75, persecucion: .7, sigilo: .85, carrera: .7, final: .85 };
const CRUCE = 2.2, inicio = RADIO.map(() => Math.random() * 600), urls = {}; // cada radio va por su propio reloj, como si siguiera al aire
const MUDO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
let C, bus, G, platos = [], corte, i = 0, tema = null, lista = [], pos = 0, pega = 0, cierre = false, vol = .7; export const musica = { get tema() { return tema; }, get suena() { return platos[i]?.n; }, get corte() { return corte?.n; }, platos };

/** En el .html de doble clic las canciones van adentro; en línea se bajan recién cuando suenan */
function url(n) { if (urls[n]) return urls[n]; const e = document.getElementById('musica-' + n); if (!e) return urls[n] = `musica/${n}.m4a`; const s = atob(e.textContent), b = new Uint8Array(s.length); for (let k = 0; k < b.length; k++) b[k] = s.charCodeAt(k); e.remove(); return urls[n] = URL.createObjectURL(new Blob([b], { type: 'audio/mp4' })); }
const va = (p, v, k = .5) => { p.v = v; p.g.gain.setTargetAtTime(v, C.currentTime, k); };
function pon(p, n, v, desde = 0, k = .5) { clearTimeout(p.fin); p.n = n; p.v = v; p.g.gain.cancelScheduledValues(C.currentTime); p.g.gain.setValueAtTime(0, C.currentTime); p.g.gain.setTargetAtTime(v, C.currentTime, k); p.e.src = url(n); if (desde > 1) p.e.addEventListener('loadedmetadata', () => { if (p.n === n) p.e.currentTime = Math.min(desde, p.e.duration - 5); }, { once: true }); p.e.play().catch(() => { }); }
function calla(p, k = .4) { if (!p.n) return; p.n = null; va(p, 0, k); clearTimeout(p.fin); p.fin = setTimeout(() => p.e.pause(), k * 5000); }

/** ctx y salida los da audio.js, dentro de un toque o tecla: así el celular autoriza cada reproductor */
export function despertar(ctx, salida) { C = ctx; bus = C.createGain(); bus.gain.value = vol; bus.connect(salida); const uno = () => { const e = new Audio(), g = C.createGain(); g.gain.value = 0; C.createMediaElementSource(e).connect(g).connect(bus); e.src = MUDO; e.play().catch(() => { }); return { e, g, n: null, v: 0 }; }; platos.push(uno(), uno()); corte = uno(); corte.e.addEventListener('ended', () => { corte.n = null; }); setInterval(pulso, 100);
  document.addEventListener('visibilitychange', () => { const q = [...platos, corte].filter(p => p.n); if (document.hidden) { q.forEach(p => p.e.pause()); C.suspend(); } else { C.resume(); q.forEach(p => p.e.play().catch(() => { })); } }); }
export const conMusica = g => { G = g; };
export function volMusica(v) { vol = v; if (bus) bus.gain.setTargetAtTime(v, C.currentTime, .05); }
/** Corte breve de victoria o derrota. Devuelve false si la música está apagada */
export function cortar(n) { if (!C || !vol) return false; if (corte.n === n && C.currentTime - corte.t < 4) return true; pon(corte, n, .95, 0, .01); corte.t = C.currentTime; if (n === 'mision_cumplida' && G.story.done === G.story.list.length && G.story.cur === G.story.list.length - 1) cierre = true; return true; }
function alAire(s) { const L = RADIO[s], total = L.reduce((a, n) => a + T[n][1], 0); let t = (performance.now() / 1000 + inicio[s]) % total, k = 0; while (t > T[L[k]][1]) t -= T[L[k++]][1]; return { k, t }; }
export const titulo = s => s ? T[RADIO[s][alAire(s).k]][0] : '';

function elegir(est) {
  if (G.state === 'title') return 'menu'; if (G.state === 'failed') return null; const s = G.story, m = s.run ? s.cur : -1, a = G.car?.type;
  if (!G.over && (G.stars || (m === 4 && a === 'camion'))) { pega = 30; return 'persecucion'; } if (tema === 'persecucion' && !G.over && pega-- > 0) return tema; // unos segundos más, para que no parpadee
  if (m === 3 && a) return 'carrera'; if (m === 5) return 'sigilo'; if (cierre) return 'final'; return G.car && est.station ? 'radio' + est.station : null;
}
let est = { station: 0 }; export const conRadio = a => { est = a; };
function pulso() {
  if (!G?.story || document.hidden || C.state !== 'running') return;
  if (corte.n === 'detenido' && G.state !== 'failed' && C.currentTime - corte.t > 6) calla(corte, .5);
  const q = elegir(est); if (q !== tema) { tema = q; calla(platos[i]); if (q) { const r = q.startsWith('radio') ? +q[5] : 0, x = r ? alAire(r) : { k: 0, t: 0 }; lista = r ? RADIO[r] : [q === 'final' ? 'bahia_brava' : q]; pos = x.k; i = 1 - i; pon(platos[i], lista[pos], 0, x.t, .25); } }
  const p = platos[i]; if (!tema || !p.n) return;
  const base = NIVEL[tema.startsWith('radio') ? 'radio' : tema], quieto = G.state === 'pause' || G.hud.mapOpen, v = corte.n ? 0 : base * (quieto ? .35 : G.state === 'play' && G.hud.talking ? .45 : 1); if (Math.abs(v - p.v) > .01) va(p, v, .3);
  if (p.e.duration > 10 && p.e.duration - p.e.currentTime < CRUCE || p.e.ended) { if (tema === 'final') { cierre = false; return; } calla(p, .7); pos = (pos + 1) % lista.length; i = 1 - i; pon(platos[i], lista[pos], v, 0, .5); } // sigue o vuelve a empezar, cruzado
}
