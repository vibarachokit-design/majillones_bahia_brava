// Controles táctiles: palanca a la izquierda, mirar deslizando y botones a la derecha
import { MOVIL } from './movil.js';
export const tacto = { on: false, x: 0, y: 0, gas: 0, freno: 0, corre: false };
const $ = s => document.querySelector(s), I = { golpe: '<path d="M7 11V7a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v7a7 7 0 0 1-7 7h-1c-4 0-7-4-7-8a2 2 0 0 1 3-2zm0 0v3m4-7v4m4-4v4"/>', salta: '<path d="M12 20V5m-7 7 7-7 7 7"/>', auto: '<path d="M4 16v-4l2-5h12l2 5v4zm0 0v2m16-2v2M4 12h16"/>', gas: '<path d="M12 20V5m-7 7 7-7 7 7"/>', freno: '<path d="M12 4v15m-7-7 7 7 7-7"/>', mano: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.5"/>', bocina: '<path d="M4 10v4h4l6 5V5l-6 5zm13-1a5 5 0 0 1 0 6"/>', radio: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M6 9 17 4M7 13h5"/><circle cx="16" cy="15" r="2"/>', gente: '<circle cx="12" cy="7" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>', cam: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>', mapa: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>', pausa: '<path d="M8 5v14M16 5v14"/>' };
const TEXTOS = [['(tecla E)', '(botón Subir)'], ['(E)', '(botón Bajar)'], ['Pulsa J para tomar pasajeros', 'toca «Pasajeros» para trabajar'], ['W y S aceleran y frenan · Espacio es el freno de mano · R cambia la radio', 'Acelera y frena con los botones de la derecha. Dobla con la palanca de la izquierda.'], ['Camina con W A S D y mira con el mouse. Con M abres el mapa.', 'Mueve la palanca izquierda para caminar; a fondo, corres. Desliza el dedo por la derecha para mirar.']];
/** Los avisos nombran teclas; con pantalla táctil nombran botones */
export const enTactil = t => tacto.on ? TEXTOS.reduce((s, [a, b]) => s.replace(a, b), t) : t;

export function initTactil(G, { keys, mouse, tecla }) {
  const e = document.createElement('div'); e.id = 'tactil';
  const b = (k, i, t, c = '') => `<button data-k="${k}" class="${c}" aria-label="${t}"><svg viewBox="0 0 24 24">${I[i]}</svg><span>${t}</span></button>`;
  e.innerHTML = `<div id="tmira"></div><div id="tpalanca"><i></i></div><div id="tarriba">${b('KeyC', 'cam', 'Cámara')}${b('KeyM', 'mapa', 'Mapa')}${b('KeyP', 'pausa', 'Pausa')}</div>
    <div class="tb pie">${b('golpe', 'golpe', 'Golpear', 'g')}${b('Space', 'salta', 'Saltar')}${b('KeyE', 'auto', 'Subir', 'sube')}</div>
    <div class="tb rueda">${b('gas', 'gas', 'Acelerar', 'g')}${b('freno', 'freno', 'Frenar', 'm')}${b('Space', 'mano', 'Freno mano')}${b('KeyE', 'auto', 'Bajar')}${b('KeyH', 'bocina', 'Bocina')}${b('KeyR', 'radio', 'Radio')}${b('KeyJ', 'gente', 'Pasajeros', 'turno')}</div>`;
  $('#hud').after(e); const P = $('#tpalanca'), bola = P.firstChild, mira = $('#tmira');
  // el nombre de la pantalla vive en body.className: la marca táctil va en <html> para que no se borre
  const marca = v => { tacto.on = v; document.documentElement.classList.toggle('tactil', v); }; if (MOVIL) marca(true);
  addEventListener('pointerdown', q => { if (q.pointerType === 'touch' && !tacto.on) marca(true); }, true); if (!MOVIL) addEventListener('keydown', () => { if (tacto.on) { marca(false); suelta(); } }, true);
  let dp = null, dm = null, c = [0, 0], u = [0, 0]; const R = 52;
  const suelta = () => { dp = dm = null; tacto.x = tacto.y = tacto.gas = tacto.freno = 0; tacto.corre = false; P.classList.remove('on'); bola.style.transform = ''; for (const k in keys) keys[k] = false; for (const q of e.querySelectorAll('.on')) q.classList.remove('on'); };
  const mueve = q => { let x = q.clientX - c[0], y = q.clientY - c[1]; const d = Math.hypot(x, y), k = d > R ? R / d : 1; x *= k; y *= k; bola.style.transform = `translate(${x}px,${y}px)`; const m = Math.min(1, d / R), v = m < .16 ? 0 : (m - .16) / .84 / (Math.hypot(x, y) || 1); tacto.x = x * v; tacto.y = -y * v; tacto.corre = m > .9; };
  mira.addEventListener('pointerdown', q => { q.preventDefault(); mira.setPointerCapture(q.pointerId); if (q.clientX < innerWidth * .45 && dp === null) { dp = q.pointerId; c = [Math.max(R + 14, q.clientX), Math.min(innerHeight - R - 10, q.clientY)]; P.style.left = c[0] + 'px'; P.style.top = c[1] + 'px'; P.classList.add('on'); mueve(q); } else if (dm === null) { dm = q.pointerId; u = [q.clientX, q.clientY]; } });
  mira.addEventListener('pointermove', q => { if (q.pointerId === dp) mueve(q); else if (q.pointerId === dm) { mouse.dx += (q.clientX - u[0]) * 2.6; mouse.dy += (q.clientY - u[1]) * 2; u = [q.clientX, q.clientY]; } });
  const fin = q => { if (q.pointerId === dp) { dp = null; tacto.x = tacto.y = 0; tacto.corre = false; P.classList.remove('on'); bola.style.transform = ''; P.style.left = P.style.top = ''; } else if (q.pointerId === dm) dm = null; }; mira.addEventListener('pointerup', fin); mira.addEventListener('pointercancel', fin);
  for (const q of e.querySelectorAll('button')) { const k = q.dataset.k; let id = null; const v = on => { q.classList.toggle('on', on); if (k === 'gas' || k === 'freno') tacto[k] = on ? 1 : 0; else if (k === 'Space' || k === 'KeyH') keys[k] = on; };
    q.addEventListener('pointerdown', w => { w.preventDefault(); id = w.pointerId; q.setPointerCapture(id); v(true); if (k === 'golpe') G.attack(); else if (!['gas', 'freno', 'Space', 'KeyH', 'KeyP', 'KeyM'].includes(k)) tecla(k); });
    for (const n of ['pointerup', 'pointercancel']) q.addEventListener(n, w => { if (w.pointerId !== id) return; id = null; v(false); if (n === 'pointerup' && (k === 'KeyP' || k === 'KeyM')) { suelta(); tecla(k); } }); }
  e.addEventListener('contextmenu', q => q.preventDefault()); document.addEventListener('gesturestart', q => q.preventDefault()); addEventListener('blur', suelta);
  let antes = null; const sube = e.querySelector('.sube'), turno = e.querySelector('.turno');
  return { suelta, cuadro() { const v = !!G.car; if (v !== antes) { antes = v; suelta(); e.classList.toggle('conduce', v); } const L = G.over || G.freeze; sube.hidden = !!(L || G.player.down > 0 || !G.nearCar()); turno.hidden = !(v && G.car.type === 'colectivo' && !G.story.run); if (!turno.hidden) turno.lastChild.textContent = G.job ? 'Terminar' : 'Pasajeros'; } };
}
/** Pantalla completa y horizontal, donde el teléfono lo permita */
export function pantallaCompleta() { if (!MOVIL || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch { } }
