// Qué tan rápido es el equipo: se mide la tarjeta gráfica al partir y según eso se arma la ciudad completa, ligera o mínima
const Q = new URLSearchParams(location.search), UA = navigator.userAgent, mm = q => matchMedia(q).matches, CLAVE = 'bahia-brava-graficos';
/** ?movil y ?pc fuerzan uno u otro modo, para pruebas */
export const MOVIL = Q.has('movil') || !Q.has('pc') && (/Android|iPhone|iPad|iPod/i.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1 || mm('(pointer: coarse)') && !mm('(any-pointer: fine)'));
const lee = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } }, guarda = o => { try { localStorage.setItem(CLAVE, JSON.stringify({ ...lee(), ...o })); } catch { } };

/** Milisegundos que tarda la tarjeta en pintar un megapíxel de ruido, con su nombre */
function medir() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('webgl2', { powerPreference: 'high-performance', antialias: false, depth: false }); if (!g) return { ms: 999, gpu: '' };
  const d = g.getExtension('WEBGL_debug_renderer_info'), gpu = String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ''), p = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }'], [g.FRAGMENT_SHADER, `#version 300 es
    precision highp float; uniform float k; out vec4 o; float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
    void main(){ float s = 0.; for (int i = 0; i < 48; i++) s += h(gl_FragCoord.xy * .37 + float(i) * 3.1 + k); o = vec4(s / 48.); }`]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); g.attachShader(p, q); }
  g.linkProgram(p); g.useProgram(p); g.viewport(0, 0, 512, 512); const u = g.getUniformLocation(p, 'k'), b = new Uint8Array(4), pinta = n => { const t = performance.now(); for (let i = 0; i < n; i++) { g.uniform1f(u, i); g.drawArrays(g.TRIANGLES, 0, 3); } g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); return performance.now() - t; };
  pinta(1); let n = 4, t = pinta(n); while (t < 22 && n < 4096) { n *= 2; t = pinta(n); } if (t < 150) for (let i = 0; i < 4; i++) t = Math.min(t, pinta(n)); // la tarjeta parte dormida: vale la mejor pasada
  g.getExtension('WEBGL_lose_context')?.loseContext(); return { ms: +(t / n * 4).toFixed(3), gpu };
}
const SIN = /SwiftShader|llvmpipe|Basic Render|Software/i, m = medir(), L = lee();
/** completo desde aquí hacia abajo; mínimo desde aquí hacia arriba (ms por megapíxel) */
export const CORTES = [.2, .65];
const BUENA = /RTX|GTX 1[06]\d\d|Radeon RX|Arc\(TM\) [AB]\d|Apple M\d/i; // tarjetas que corren la versión completa aunque la medición salga baja
const auto = SIN.test(m.gpu) ? 0 : Math.min(MOVIL ? 1 : 2, m.ms < CORTES[0] || BUENA.test(m.gpu) && m.ms < .6 ? 2 : m.ms < CORTES[1] ? 1 : 0), pedido = Q.has('nivel') ? +Q.get('nivel') : { baja: 0, media: 1, alta: MOVIL ? 1 : 2 }[L.elige];
export const equipo = {
  ...m, auto, elige: L.elige || 'auto', software: SIN.test(m.gpu), nombre: (/ANGLE \([^,]*, (.*?)(?: \(0x| Direct3D| OpenGL|, )/.exec(m.gpu)?.[1] || m.gpu).replace(/^ANGLE Metal Renderer: /, '').slice(0, 48),
  /** 2 completo, 1 ligero, 0 mínimo */
  nivel: pedido ?? Math.min(auto, L.tope ?? 2),
  elegir(q) { this.elige = q; guarda({ elige: q === 'auto' ? undefined : q, tope: undefined }); },
  /** El juego siguió lento en lo más bajo de este nivel: la próxima vez parte uno más abajo */
  baja() { if (this.elige !== 'auto' || this.nivel < 1 || Q.has('nivel')) return false; guarda({ tope: this.nivel - 1 }); return true; },
};
/** Ciudad recortada: menos caras, sombras chicas y menos gente */
export const LIGERO = equipo.nivel < 2;
/** Además, sin relieve calculado ni efectos de imagen */
export const MINIMO = equipo.nivel < 1;
