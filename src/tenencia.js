// Tenencia: frente nuevo hacia Ongolmo, donde queda en libertad el jugador detenido. Emblema propio, no el institucional.
import * as THREE from 'three';
import { heightAt, terrainAt, addDeck, addSegment, paintSurface, SURF } from './world.js';
import { inside, flag, flagTexture } from './landmarks.js';
import { site } from './heritage.js';
import { addLight } from './lights.js';
import { shrub, LOTS } from './barrio.js';
import { Pieza, eje } from './andalican.js';
import { frente, cierra, SUELO } from './fachadas.js';

const S = site(249.6, -782.9, -2.984), p = (a, b) => S.p(a, b); // b hacia la calle
/** Dónde aparece el detenido: frente a la puerta, mirando a la calle */
export const TENENCIA = { x: p(0, 4.3)[0], z: p(0, 4.3)[1], h: -2.984 };

export function prepareTenencia() { const Q = [p(-2.2, 0), p(2.2, 0), p(2.2, 11.5), p(-2.2, 11.5)]; paintSurface(q => inside(Q, q[0], q[1]), Q, SURF.path); const X = Q.map(q => q[0]), Z = Q.map(q => q[1]); addDeck({ box: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], surf: SURF.path, f: (x, z) => inside(Q, x, z) ? terrainAt(x, z) + .07 : null }); LOTS.push([...p(-10.5, 3), S.h + Math.PI / 2, 'policia']); }

export function buildTenencia(group, night) {
  const z = new Pieza(eje(S)); z.group = group; z.night = night; const { b, f } = z, V = 0x2f6a45, B = 0xf0efe8, ft = flagTexture();
  const w = x => [['w', x, 1.1, 1.8, 1.4, V, 1], ['w', x, 4.2, 1.8, 1.4, V]];
  const a = frente(z, p(0, 0), S.h, 33.4, { H: 7.1, dp: 1.5, col: B, te: null, k: 5, low: V, it: [['b', 0, 0, 33.4, .85, V, .07], ['b', 0, 3.15, 33.4, .3, V, .1, .1], ['b', 0, 6.8, 33.6, .35, V, .15, .2], ...[-14.6, -11, -7.4, 7.4, 11, 14.6].flatMap(w), ['w', -3.4, 4.2, 1.4, 1.4, V], ['w', 3.4, 4.2, 1.4, 1.4, V], ['b', -2.5, 0, 1.6, 3.4, V, .1, .1], ['b', 2.5, 0, 1.6, 3.4, V, .1, .1], ['v', 0, 3.2, 2.8, 0xe9ece8, .12], ['c', 0, 3.2, 7, 2, B, .9], ['s', 0, 'tenencia', 3.65, 6.4, .69, 2.05], ['s', 0, 'estrella', 5.35, 1.9, 1.9, .2]] });
  for (const x of [-3, 3]) a.b.mat(5).box(x, -.4, 1.9, .3, 3.9, .3, B).mat(0);
  // antejardín: camino, cierre bajo y bandera
  const y = (x, q) => heightAt(x, q), n = 12, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) for (const s of [-2.15, -1.1, 0, 1.1, 2.15]) { const [x, q] = p(s, i / n * 10.6); pos.push(x, y(x, q) + .005, q); uv.push(s / 2.4, i * .9 / 2.4); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const k = i * 5 + j; ix.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; if (N.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); } const m = new THREE.Mesh(g, SUELO().gris); m.receiveShadow = true; group.add(m);
  for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) z.muro(p(s * (2.8 + k * 5.2), 5.6), p(s * (8 + k * 5.2), 5.6), .95, B, 5, { cap: V }); for (let k = 0; k < 11; k++) { const [x, q] = p(s * (4 + k * .75), .9); shrub(f, x, y(x, q) + .25, q, .5, .45, 50, [0x4f6a35, 0x5f7d3e]); } const [x, q] = p(s * 2.6, 5.6), h = y(x, q); b.frame(x, h, q, S.h).mat(5).box(0, -.3, 0, .5, 1.8, .5, V).mat(0).box(0, 1.5, 0, .3, .3, .3, 0xfff3da); addLight(x, h + 2, q, 0xffe6bc, 26, 0); addSegment(x - .1, q, x + .1, q, h - 1, h + 1.5, .24); }
  const [x, q] = p(6.2, 3.4), h = y(x, q); b.frame(x, h, q).cyl(0, -.2, 0, .3, .4, 0xb0aca2, .3, 12).cyl(0, 0, 0, .06, 8.4, 0xf0f0ec, .035, 9); flag(group, x, h + 7.4, q, ft, 2); addSegment(x - .1, q, x + .1, q, h - 1, h + 5, .2);
  cierra(z);
}
