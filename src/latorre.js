// Avenida Almirante Latorre desde Las Heras hasta Pasaje Iquique, según fotos a nivel de calle
import * as THREE from 'three';
import { heightAt, terrainAt, addSegment, SURF } from './world.js';
import { flag, flagTexture } from './landmarks.js';
import { fanPalm, phoenix, shrub, R, LOTS, link } from './barrio.js';
import { Cuadra, curb, copa } from './bulevar.js';
import { Pieza } from './andalican.js';
import { frente, cierra, SUELO, mix, clamp, PI } from './fachadas.js';

const YE = 0xe0a92c, HO = 0xd3cfc4, LAD = 0x9a4b3a, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
let ft; const FT = () => ft ??= flagTexture();

// s crece al poniente desde Las Heras; t negativo = norte, positivo = sur
class Av extends Cuadra {
  constructor(w, e, s0, s1, m0, m1, E1, fondo) { super([-174.5, -853, -1.4145], w, e, s0, s1, m0, m1, 1.1, 24); this.E1 = E1; this.fondo = fondo; }
  ys(t, s) { return super.ys(t, s) - .06; }
  out(t, s) { const d = super.out(t, s); return d > this.fondo(t > 0 ? 1 : -1, s) ? -1 : d; }
}
const B1 = new Av([[-175, -857], [-331, -831]], [[-174, -849], [-327, -824]], 7, 125.5, 8.5, 149.5, 120.5, () => 14);
const B2 = new Av([[-346, -829], [-458, -811]], [[-346, -821], [-463, -803]], 208, 284, 183, 285, 284, (q, s) => q > 0 && s < 214 ? 5 : 14);
const B3 = new Av([[-464, -810], [-583, -792]], [[-463, -803], [-582, -784]], 298, 406, 299, 405, 406, (q, s) => q < 0 && s < 336 ? 2.3 : 14);
const B4 = new Av([[-583, -792], [-650, -782]], [[-582, -784], [-648, -774]], 420, 474, 420, 473, 449, (q, s) => q > 0 ? mix(19.5, 9, clamp((s - 420) / 29, 0, 1)) : 14);
const BS = [B1, B2, B3, B4];
/** Bandejones de la avenida: los postes de relleno y los autos del tránsito los respetan */
export const enLatorre = (x, z) => x < -168 && x > -660 && z < -755 && z > -880 && (([t, s]) => s > 2 && s < 478 && t > -15 && t < 15)(B1.inv(x, z));

export function prepareLatorre(trees) {
  for (const b of BS) b.measure();
  for (let i = trees.length - 1; i >= 0; i--) { const [t, s] = B1.inv(...trees[i]); if (s > 4 && s < 476 && Math.abs(t) < 30 && !(s > 290 && s < 336 && t < -11)) trees.splice(i, 1); }
  for (const [b, q, s] of [[B1, 1, 30], [B1, 1, 37], [B1, 1, 52], [B1, 1, 66], [B1, 1, 73], [B1, 1, 90], [B1, 1, 97], [B1, 1, 111], [B1, -1, 34], [B1, -1, 41], [B1, -1, 56], [B1, -1, 88], [B1, -1, 95], [B1, -1, 103], [B2, 1, 226], [B2, 1, 262], [B2, 1, 270], [B2, -1, 232], [B2, -1, 239], [B2, -1, 246], [B3, 1, 322], [B3, 1, 358], [B3, -1, 346], [B3, -1, 379], [B3, -1, 386], [B4, -1, 452]]) LOTS.push([...b.p(q < 0 ? b.tw(s) - 2.6 : b.te(s) + 2.6, s), b.h + (q < 0 ? 0 : PI)]);
}

/** Aceras de baldosa roja, patio de tierra y soleras blancas; amarillas en las esquinas */
function aceras(z, B, group) {
  const { b } = z, G = SUELO();
  for (const q of [-1, 1]) {
    const o = s => q > 0 ? B.oE(s) : B.oW(s), end = q > 0 ? B.E1 : B.s1, S = B.range(B.s0, end, 2), Y = (t, s) => B.ys(t, s) + .012, rb = (d0, d1, m, nu, r, SS = S) => group.add(B.ribbon(s => o(s) + q * (q > 0 ? d0 : Math.min(d1, B.fondo(q, s))), s => o(s) + q * (q > 0 ? Math.min(d1, B.fondo(q, s)) : d0), SS, Y, m, r, nu));
    rb(0, 2.25, G.rojo, 2, 2.4); rb(2.25, 24, G.tierra, 9, 4); for (const [a, e] of [[B.s0, B.s0 + 5], [end - 5, end]]) if (B.fondo(q, (a + e) / 2) > 5) rb(2.25, 5, G.gris, 2, 3, B.range(a, e, 2));
    for (let i = 0; i + 1 < S.length; i++) { const at = s => { const [x, w] = B.p(o(s), s); return [x, B.ys(o(s) + q * .05, s), w]; }; curb(b, at(S[i]), at(S[i + 1]), S[i] < B.s0 + 7 || S[i] > end - 9 ? YE : HO, .22); }
  }
}
/** Macetero redondo de ladrillo con árbol chico */
function macetero(z, t, s, r = .78, H = 1.9, cols = [0x4f6a35, 0x5f7d3e, 0x3f5a2c]) { const { b, S, f } = z, [x, w] = S.p(t, s), y = S.at(s, t); b.frame(x, y, w).mat(5); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; for (const [h, o] of [[0, 0], [.17, .12], [.34, 0]]) b.box(Math.cos(a + o) * r, h - .1, Math.sin(a + o) * r, .16, .16, r * .44, k % 3 ? LAD : 0x86402f, -a - o); } b.mat(0).cyl(0, -.1, 0, r - .06, .42, 0x5a4634, r - .06, 14); if (H) { f.tube([x, y + .3, w], [x + .06, y + H * .62, w + .04], .06, .04, 0x5f4a38, 6); shrub(f, x + .05, y + H * .82, w, H * .42, H * .5, 230, cols); } shrub(f, x, y + .38, w, r * .8, .2, 26, [0x6d8a44, 0x7f9a4a]); addSegment(x - .1, w, x + .1, w, y - 1, y + 1.5, r); }
/** Estacas con malla naranja a los dos lados del jardín */
function malla(z, B, s0, s1, dens = 1.7) { const { b } = z, O = 0xe5713f; for (const q of [-1, 1]) { const at = s => (q < 0 ? B.mW(s) + .22 : B.mE(s) - .22), n = Math.round((s1 - s0) / dens); for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); z.S.fr(b, at(s), s).mat(4).box(0, -.1, 0, .055, .95 + (i * 7 % 3) * .06, .055, 0x9a6a42, 0, (R() - .5) * .16, (R() - .5) * .16).mat(0); if (i < n) { const e = mix(s0, s1, (i + 1) / n); z.S.fr(b, at((s + e) / 2), s, e); for (let k = 0; k < 6; k++) b.box(0, .12 + k * .13, 0, .01, .016, e - s, O); for (let k = 0; k < 9; k++) b.box(0, .12, ((k + .5) / 9 - .5) * (e - s), .01, .66, .014, O); } } } }
/** Jardín del bandejón entre dos puntos */
function jardin(z, B, group, s0, s1, suelo, cols, dens = 2.4, h = .2) { const G = SUELO(), S = B.range(s0, s1, 1.5); group.add(B.ribbon(s => B.mW(s) + .2, s => B.mE(s) - .2, S, (t, s) => B.ym(t, s) + .03, G[suelo], 3, 3)); if (cols) { const n = (s1 - s0) * 1.8 * dens; for (let k = 0; k < n; k++) { const s = mix(s0, s1, R()), t = mix(B.mW(s) + .35, B.mE(s) - .35, R()), [x, w] = B.p(t, s); shrub(z.f, x, B.ym(t, s) + .05, w, .34, h, 13, k % 3 ? [0x6d7f3f, 0x7f9a4a, 0x596d34] : cols, k % 3 ? null : cols); } } }
function bandejon(z, B, group) {
  const G = SUELO(), T = B.tips(2), mid = s => (B.mW(s) + B.mE(s)) / 2, hw = s => (B.mE(s) - B.mW(s)) / 2 * Math.max(0, B.round(s)); group.add(B.ribbon(s => mid(s) - hw(s), s => mid(s) + hw(s), T, (t, s) => B.ym(t, s) + .012, G.verde, 2.4, 3));
  for (const q of [-1, 1]) for (let i = 0; i + 1 < T.length; i++) { const at = s => { const t = mid(s) + q * hw(s), [x, w] = B.p(t, s); return [x, B.ym(t, s), w]; }; curb(z.b, at(T[i]), at(T[i + 1]), HO, .18); }
  return mid;
}
/** Poste de hormigón con dos luminarias; la base va pintada de negro y amarillo si está en la punta */
function electrico(z, x, w, B, franja) { const a = B.h + PI / 2, P = z.hormigon(x, w, a, { H: 9, dir: a }), { b } = z, y = heightAt(x, w); b.frame(x, y, w, a + PI).box(0, 8.9, .8, .06, .06, 1.8, 0xc3c7c6, 0, -.5).box(0, 9.34, 1.85, .24, .1, .7, 0xdedbd0, 0, -.1); b.frame(x, y, w, a).mat(4).box(0, 7.6, 0, 1.9, .11, .1, 0x5a4632).mat(0); if (franja) for (let k = 0; k < 4; k++) b.cyl(0, .1 + k * .26, 0, .22, .26, k % 2 ? 0x1b1b1b : 0xe9b52c, .22, 10); return P; }
const cebra = (z, B, s0, s1) => { const y = (x, q) => heightAt(x, q); for (const [a, e] of [[B.oW(s0) + .4, B.mW(s0) - .1], [B.mE(s0) + .1, B.oE(s0) - .4]]) for (let i = 0; i < 7; i++) z.fl.floor('blanco', B, mix(a, e, (i + .2) / 7), mix(a, e, (i + .75) / 7), s0, s1, y); };
const casaA = (z, B, q, d, s, w, o) => { const t = q > 0 ? B.oE(s) + d : B.oW(s) - d; return frente(z, B.p(t, s), B.h - q * PI / 2, w, o); };

// colores de las fotos
const NAR = 0xd9622b, VER = 0x2f7a3c, NEG = 0x26282b, BLA = 0xf1efe8, GRI = 0x9da1a4, CEL = 0x2fa8c4, MAD = 0x9a5a30, LIM = 0xa9d454, TEJ = 0x9c5140, ROJ = 0xb5302f, CRE = 0xe6dcc3;

function cuadra1(group, night) {
  const N = new Pieza(B1.side(-1)), S = new Pieza(B1.side(1)), M = new Pieza(B1.side(0)); for (const z of [N, S, M]) { z.group = group; z.night = night; }
  aceras(N, B1, group); const mid = bandejon(M, B1, group), n = (d, s, w, o) => casaA(N, B1, -1, d, s, w, o), u = (d, s, w, o) => casaA(S, B1, 1, d, s, w, o);
  // --- norte: supermercado naranjo de la esquina ---
  { const arco = x => [['b', x, 0, 3.5, 3.1, VER], ['g', x, 2.7, 2.8, NAR], ['s', x, 'canasto', 1.75, 1.6, 1.6, .22], ['t', x, 3.65, 3.7, .9, 0xe9ece4, 0x9fb5a4]];
    const a = n(2.35, 17.2, 17, { H: 4, dp: 12, col: NAR, te: 'z', tc: 0x6a7a4a, k: 4, gap: .3, low: VER, rise: .5, it: [['b', 0, 3.75, 17.2, .3, 0x7a8a4a, .1, .1], ['b', 0, 0, 17.1, .35, VER], ...arco(4.6), ...arco(-3.4), ['w', .7, 1.4, 1.1, 1.1, VER, 1]], lado: { 1: [['b', 0, 0, 12, .35, VER], ...arco(-1.5), ['b', 0, 3.75, 12, .3, 0x7a8a4a, .1, .1]] } });
    for (const [x, zz] of [[7.6, -.6], [3.2, -.6]]) { a.b.cyl(x, 4, zz, .035, 3.4, 0xd9dcdc, .025, 6); const p = a.S.p(x, zz); flag(group, p[0], a.S.F + 7, p[1], FT(), 2.3); } }
  n(2.6, 29.4, 7, { H: 5.6, dp: 9, col: 0x3a3b3e, it: [['v', -1.4, 3, 2.2, 0x1d1f22], ['p', 1.9, 1.1, 2.2, 0x1d1f22, 0x4a4d50], ['s', 0, 'telas', 3.1, 5.4, .8], ['w', -1.7, 3.9, 1.3, 1.1], ['w', 1.7, 3.9, 1.3, 1.1]] });
  n(2.4, 36.4, 6.6, { H: 6.4, dp: 9, col: 0x9d8168, it: [['x', 0, 'piedra', 0, 6.6, 6.4], ['b', .2, 0, 5.9, 2.5, 0x4a3a30, .07], ['s', -.4, 'afiches', 1.15, 3.6, 2.1, .2], ['p', 2.2, .9, 2.1, 0x2a2018, 0x3a2a20], ['t', 0, 3.2, 6.4, 1.3, 0x7a6a66, 0x8a7a74, .5], ['s', 0, 'pancho', 3.75, 3.8, .95, .16], ['w', -1.5, 4.4, 1.3, 1.2, 0x5a4a40], ['w', 1.5, 4.4, 1.3, 1.2, 0x5a4a40]] });
  n(2.5, 43, 6.2, { H: 3.7, dp: 9, col: 0xd9cdb6, it: [['x', -2.5, 'piedra', 0, 1.1, 3.2], ['x', 2.5, 'piedra', 0, 1.1, 3.2], ['r', 0, 3.4, 2.5, 0x3a3c3e], ['s', 0, 'ropa', 1.3, 3.1, 2.2, .2], ['b', 0, 3.4, 6.3, .3, 0xefe8d6, .12, .16], ['t', 0, 2.95, 3.6, .7, 0x5a4a34, 0x6a583e]] });
  n(2.5, 49, 5.2, { H: 3.4, dp: 9, col: BLA, it: [['p', -1.5, 1, 2.15, 0x2a5a9a, 0x2f6ab4], ['w', 1, 1, 1.6, 1.2, 0x8a8f92, 1], ['s', .6, 'minim', 2.75, 3, .55]] });
  { // supermercado bajo el bloque gris de cuatro pisos
    const G = 0xb9bcc2; n(4.3, 62.4, 20.6, { H: 12.4, dp: 11, col: G, k: 5, it: [-8, -4.4, 1.6, 5.2, 8.6].flatMap(x => [4.6, 7.2, 9.8].map(y => ['w', x, y, x % 3 ? 1.9 : 1.2, 1.35, 0xdfe2e4])).concat([['b', -1.6, 3.6, 1.5, 8.6, 0x9a9da3, .5, 1], ['b', -1.6, 4.4, .8, 7, 0x5f666c, 1.02, .05]]), lado: { 3: [['w', 0, 5, 1.2, 1.2], ['w', 0, 8, 1.2, 1.2]] } });
    n(2.35, 62.4, 20.8, { H: 3.9, dp: 2, col: 0xd9dbd8, it: [['b', 0, 0, 20, 2.75, 0x4a4d50, .07], ['s', -7.4, 'afiches', 1.3, 3.2, 2.3, .2], ['s', -3.4, 'afiches', 1.3, 3.2, 2.3, .22], ['s', .4, 'afiches', 1.3, 3.2, 2.3, .2], ['r', 4.1, 2.6, 2.5, 0x8f9599], ['s', 7.7, 'afiches', 1.3, 3.4, 2.3, .2], ['t', -5, 3, 9, 1.5, 0xf0efe9, 0xd8dbd8], ['t', 5, 3, 9, 1.5, 0xf0efe9, 0xd8dbd8], ['s', 0, 'mercado', 3.5, 12.5, 1.15, .2], ['b', 0, 2.95, 20.9, 1.1, 0x3b9458, .1, .1]] }); }
  { const a = n(2.4, 77.6, 9, { H: 12.6, dp: 11, col: 0x6f6a62, k: 5, it: [['b', 0, 0, 9, 3.3, 0x3a3f44, .06], ['g', -2.2, 3.8, 2.8, 0x8a4a2c], ['v', 2.3, 3.6, 2.6, 0x23282c]], lado: { 1: [['x', 0, 'ladrillo', 4, 9.6, 8.4]] } }); const g = a.f[0]; g.glass(0, 3.4, 9, 9.1, 0x46606f, .12, .12); for (let i = 0; i <= 6; i++) g.put(-4.5 + i * 1.5, 3.4, .05, 9.1, 0x9fb0b8, .2, .03); for (let i = 0; i <= 6; i++) g.put(0, 3.4 + i * 1.5, 9, .05, 0x9fb0b8, .2, .03); }
  n(2.5, 86.2, 7.2, { H: 3.3, dp: 9, col: 0x6fa05a, it: [['r', -1.7, 3, 2.5, 0x3f7a48], ['r', 1.8, 3, 2.5, 0x3f7a48], ['b', 0, 2.9, 7.3, .5, 0x8fb86a]] });
  n(2.6, 94.2, 8, { H: 3.4, dp: 9, col: 0xcfc6b4, it: [['r', -2.2, 2.7, 2.4], ['v', 1, 2, 1.5], ['p', 3, .95, 2.1], ['s', .6, 'barberia', 2.95, 2, .8], ['A', 2, 5, 5]] });
  n(2.5, 102, 7, { H: 3.6, dp: 9, col: 0xe2ddd2, te: 'z', tc: 0xb9b5aa, it: [['g', -1.6, 2.6, 2.3, 0x8a2f2a], ['w', 1.7, 1, 1.5, 1.2, 0x7a2a26, 1], ['t', 1.2, 2.75, 3.4, 1.1, ROJ, 0xa82a2a]] });
  n(2.6, 109, 6.4, { H: 3.2, dp: 9, col: 0x8f9aa0, it: [['p', -1.8, 1, 2.1], ['w', 1, 1, 2, 1.2, 0xe9e4d8, 1], ['T', -1.5, 3]] });
  { const a = n(3.4, 118.8, 12.4, { H: 5, dp: 12, col: 0xdcb9a6, te: 'p', it: [['b', 0, 4.7, 12.6, .7, 0xe9cdbb, .1, .1], ['s', 0, 'cuartel', 4.35, 10.6, .66, .14], ['r', -3.6, 3.7, 3.4, 0xb23a34], ['r', .8, 3.7, 3.4, 0xb23a34], ['w', 4.7, 1.1, 1.6, 1.5, 0xf0e4da, 1]] }); }
  for (const [x, hh] of [[70.5, 15], [73, 13]]) { const [px, pz] = B1.p(-32, x + 34), y = heightAt(px, pz); N.b.frame(px, y, pz); for (let k = 0; k < 3; k++) { const a = k * 2.094; N.b.cyl(Math.cos(a) * .3, 0, Math.sin(a) * .3, .035, hh + 8, 0xb8bcbd, .03, 5); } for (let k = 0; k < hh + 8; k += .8) N.b.box(0, k, 0, .62, .03, .03, 0xb8bcbd, k).box(0, k + .4, 0, .03, .03, .62, 0xb8bcbd, k); addSegment(px - .2, pz, px + .2, pz, y - 1, y + 9, .4); }

  // --- sur ---
  { // edificio público de piedra clara con gran alero de madera
    const a = u(5.2, 17, 16, { H: 3.5, dp: 9, col: 0xd8cfbd, k: 5, it: [['x', -5.6, 'piedra', 0, 4.4, 3.3], ['v', -.6, 4, 2.4, 0x5a3a2a], ['p', 3, 1.2, 2.3, 0x5a3a2a, 0x6a452e], ['v', 6, 2.4, 1.5, 0x5a3a2a, .9]], lado: { 3: [['v', 0, 5, 2, 0x5a3a2a, .5]] } }), b = a.b; b.mat(4); for (let k = 0; k < 40; k++) b.box(-9 + k * .46, 3.62, -3.2, .16, .22, 12.4, k % 2 ? 0x7a4a30 : 0x6a3f28); b.box(0, 3.5, 2.95, 18.4, .42, .2, 0x7a4a30).box(0, 3.5, -9.3, 18.4, .42, .2, 0x7a4a30); for (const x of [-8.6, -3, 3, 8.6]) b.box(x, -.3, 2.6, .26, 3.8, .26, 0x6a3f28); b.mat(0); S.b.mat(0); const [X, Z] = B1.p(B1.oE(9.6) + 4.2, 9.6); const y = heightAt(X, Z); S.b.frame(X, y, Z, B1.h).box(0, 0, 0, 1.9, 2.5, 1.9, 0x2f7f4c).box(0, 2.5, 0, 2.3, .12, 2.3, 0xe9e9e2).box(0, 1, -.96, 1.5, 1.1, .04, 0x1d2a22); addSegment(X - .5, Z, X + .5, Z, y - 1, y + 2.5, .9); }
  u(2.6, 28.2, 5.6, { H: 3.9, dp: 9, col: 0x1f2022, it: [['r', 1.2, 2.6, 2.5, 0x6a6d70], ['s', -1.3, 'fruteria', 3.15, 2.6, .7], ['p', -1.6, 1, 2.1, 0x3a3a3a, 0x5a3a26]] });
  u(2.6, 33.7, 5, { H: 3.3, dp: 8, col: 0x7fd0cf, it: [['v', -.9, 2.4, 1.9, 0xe9efee], ['p', 1.5, .95, 2.1, 0xe9efee, 0x3a8a8c], ['s', 0, 'dental', 2.8, 2.8, .8]] });
  u(2.5, 42.4, 12, { H: 4.1, dp: 10, col: 0xcf3340, te: 'z', tc: 0xb9b5aa, it: [['r', -3.6, 3.4, 2.7, 0xd9d6cf], ['v', .6, 3, 1.8, 0x7a1f28], ['s', .4, 'taller', 3.25, 3.4, 1.25], ['p', 3, 1, 2.1, 0x7a1f28, 0x8a2530], ['w', 4.9, 1.2, 1.2, 1, 0x7a1f28, 1]] });
  u(2.6, 52.6, 7.8, { H: 3.3, dp: 9, col: 0xd9c9ac, it: [['r', -2, 2.9, 2.4, 0xcfd2d0], ['r', 1.6, 2.9, 2.4, 0xcfd2d0], ['b', 0, 2.8, 7.9, .3, 0xefe4cc]] });
  { // pilares de piedra, alero de tejas y balcón con buganvilias
    const a = u(2.7, 60.6, 7.6, { H: 6, dp: 9, col: 0xd9b483, te: 'z', tc: 0x8a4a34, rise: .8, it: [['x', -3.3, 'piedra', 0, .9, 2.5], ['x', 0, 'piedra', 0, .9, 2.5], ['x', 3.3, 'piedra', 0, .9, 2.5], ['b', -1.65, 0, 2.3, 2.4, 0x3a2a20], ['b', 1.65, 0, 2.3, 2.4, 0x3a2a20], ['w', -1.65, .8, 2, 1.4, 0x5a3a26, 1], ['w', 1.65, .8, 2, 1.4, 0x5a3a26, 1], ['t', 0, 2.95, 7.8, .9, TEJ, 0xa84a34, .35], ['l', 0, 3.2, 7.4, 1.1, 0x7a4a2c, 0x7a4a2c], ['w', -1.8, 3.6, 1.5, 1.6, 0x7a4a2c], ['p', 1.6, .1, .1]] });
    for (let k = 0; k < 26; k++) { const p = a.S.p(-3.6 + R() * 3.6, .9 + R() * .5); shrub(S.f, p[0], a.S.F + 2.6 + R() * 2.4, p[1], .5, .45, 34, [0xb8265a, 0xd0406f, 0x4f6a35, 0xa81f4c]); } }
  u(2.6, 68.6, 7.8, { H: 3.4, dp: 9, col: 0xa39a90, it: [['x', -2.6, 'ladrillo', 0, 2.4, 2.4], ['w', -2.6, .9, 1.3, 1.2, 0xe9e4d8, 1], ['g', 1.6, 3.6, 2.5, 0x9a5428], ['D', -2, 2, 1]] });
  { const a = u(2.5, 77.4, 9.4, { H: 6, dp: 9, col: BLA, te: 'z', tc: 0xa9aba9, k: 4, gap: .22, it: [['b', 0, 0, 9.4, .5, 0x8a4a26], ['p', -3.4, 1.1, 2.2, 0x7a2420, 0x6a201c], ['w', -1.4, .9, 1.4, 1.2, 0x3a2a20, 1], ['s', -2.5, 'rincon', 2.85, 2.6, 1.05], ['p', 2.2, 1, 2.1, 0xb8622c, 0x8a4a26], ['w', 3.7, 1, 1, 1.1, 0xb8622c, 1], ['w', -2.6, 3.6, 1.3, 1.6, 0xb8622c], ['w', 0, 3.6, 1.3, 1.6, 0xb8622c], ['w', 2.8, 3.6, 1.3, 1.6, 0xb8622c], ['D', -3.8, 1, 1], ['D', 1.4, 1, 2]] }); for (const x of [-1, 3.6]) { a.b.cyl(x, 6, -.4, .03, 2.6, 0x9a9e9f, .02, 5); const p = a.S.p(x, -.4); flag(group, p[0], a.S.F + 8.3, p[1], FT(), 1.7); } }
  u(2.5, 85, 5.2, { H: 3.2, dp: 8, col: 0xd9647a, it: [['p', -1, 1.4, 2.2, 0xe98a9a, 0xb03a52], ['w', 1.3, 1, 1.1, 1.1, 0xf0d6da, 1]] });
  u(2.5, 91.4, 7, { H: 3.8, dp: 9, col: 0xb9682f, k: 4, gap: .2, it: [['v', -1.5, 2.6, 1.7, 0x5a3218], ['p', 1.6, 1, 2.1, 0x5a3218, 0x7a4422], ['s', 0, 'regalos', 3.05, 3.6, 1.2]] });
  u(2.5, 99.2, 7.6, { H: 5.9, dp: 9, col: 0xe59a4e, te: 'z', tc: 0x9a9d9c, it: [['r', -1.8, 3, 2.4, 0xd9d4c4], ['p', 1.7, 1, 2.1], ['t', 0, 2.9, 7.4, 1.3, 0xe9e4d4, 0xd98a4a], ['l', 0, 3.15, 7, 1.1, 0x7a4a2c, 0x8a5a34], ['p', -1, .1, .1], ['w', -2, 3.4, 1.4, 1.6, 0x7a4a2c], ['w', 1.6, 3.4, 1.4, 1.6, 0x7a4a2c]] });
  { const a = u(2.6, 107.2, 7.8, { H: 6.2, dp: 10, col: 0x9a9c9e, te: null, it: [['w', -1.9, 1, 1.6, 1.1, 0xe9e9e4, 1], ['p', 1.2, 1, 2.1, 0xe9e9e4, 0x3a3c3e], ['s', 1.6, 'barberia', 2.75, 2.5, 1], ['l', 0, 3.3, 7.6, 1.5, 0xd9dcda, 0xe4e1d8], ['v', 0, 7, 2, 0x4a4d50, 3.5]] }); a.b.mat(4).box(0, 6.15, -4, 9, .18, 12.4, 0xc9b89a, 0, .05).box(0, 6.4, 2.3, 9, .25, .12, 0x8a5a34).mat(0); for (let k = 0; k < 5; k++) { const p = a.S.p(-3 + k * 1.5, 1.35); shrub(S.f, p[0], a.S.F + 4.2, p[1], .2, .22, 22, [0x5f8a3e, 0xb8362f]); } }
  u(2.5, 114, 4.8, { H: 3, dp: 7, col: 0xe2b548, it: [['g', -.6, 2.6, 2.4, 0x8a4a26], ['p', 1.6, .9, 2.1]] });
  S.gate(B1.oE(118) + 2.5, 116.8, 120.4, 2, 0xb98a56, 0x7a4a2c);

  // --- bandejón ---
  for (const [a, e, c, m] of [[10, 13.5, [0xf4f2f4, 0xe9e4ee], 0], [15.5, 27, [0xf4f2f4, 0x8a4f9a], 1], [31.5, 43, [0xb58ac0, 0xf4f2f4], 1], [47.5, 59, [0xf0f0f0, 0xe9d9e9], 1], [64, 76, [0xf4f2f4, 0xc05a8a], 0], [80, 93, [0x9a5aa8, 0xf4f2f4], 1], [97, 110, [0xb58ac0, 0xe9c04a], 1], [114, 126, [0xf4f2f4, 0xb04a8a], 1], [130, 143, [0xc9603a, 0xf4f2f4], 0]]) { jardin(M, B1, group, a, e, 'tierra', c, 1.6); if (m) malla(M, B1, a, e); }
  for (const [s, H] of [[14.5, 2.2], [29.2, 1.6], [45.3, 2.3], [61.4, 0], [78, 2], [95, 1.9], [112, 2.1], [128, 0]]) macetero(M, mid(s), s, .8, H);
  for (const s of [12, 38, 66, 94, 122]) M.luz(mid(s) + .4, s, B1.h, { H: 9.6, L: 1.4, two: true }); for (const s of [104, 136]) { const [x, w] = B1.p(mid(s), s); phoenix(M.f, x, w, 1.6, .62); } { const [x, w] = B1.p(mid(140), 140); phoenix(M.f, x, w, 3, .9); }
  M.senal('lomo', mid(106.5), 106.5, B1.h + PI, { y: 2.3, w: 1 }); M.senal('treinta', B1.oW(9.6) - .5, 9.6, B1.h + PI, { y: 2.4, w: .6, h: .9 });
  { const [x, w] = B1.p(mid(147), 147), y = heightAt(x, w); M.b.frame(x, y, w, B1.h).box(0, -.3, 0, .34, 5.4, .34, 0x2a2d30).box(0, 5, 0, 4.1, 3.2, .4, 0x1b1d1f); for (const q of [-1, 1]) M.sg.sign('led', x + Math.sin(B1.h) * q * .22, y + 6.6, w + Math.cos(B1.h) * q * .22, 3.8, 2.9, B1.h + (q < 0 ? PI : 0)); addSegment(x - .1, w, x + .1, w, y - 1, y + 8, .3); }
  cebra(M, B1, 3.2, 5.8); N.calle(B1.oW(9) - .9, 8.6, 'latorre', 'heras'); S.calle(B1.oE(9) + .9, 8.6, 'latorre', 'heras');
  const y = (x, q) => heightAt(x, q); { const s0 = 78, s1 = 86, o = B1.oW(82); M.fl.floor('azul', B1, o + .3, o + 2.3, s0, s1, y); for (const s of [s0, 82, s1]) M.fl.floor('blanco', B1, o + .3, o + 2.4, s - .06, s + .06, y); } for (let s = 22; s < 122; s += 6.4) for (const [o, q] of [[B1.oW(s), 1], [B1.oE(s), -1]]) M.fl.floor('blanco', B1, o + q * .3, o + q * 1.3, s, s + .1, y);
  for (const z of [N, S, M]) cierra(z);
}

function cuadra2(group, night) {
  const N = new Pieza(B2.side(-1)), S = new Pieza(B2.side(1)), M = new Pieza(B2.side(0)); for (const z of [N, S, M]) { z.group = group; z.night = night; }
  aceras(N, B2, group); const mid = bandejon(M, B2, group), n = (d, s, w, o) => casaA(N, B2, -1, d, s, w, o), u = (d, s, w, o) => casaA(S, B2, 1, d, s, w, o);
  n(2.5, 213, 8, { H: 3.4, dp: 9, col: 0xb4a894, it: [['r', -2, 3, 2.4], ['w', 1, 1, 1.4, 1.1, 0xe9e4d8, 1], ['p', 3, .95, 2.1]] });
  n(2.5, 221.2, 7.8, { H: 3.2, dp: 9, col: 0xc98a5a, te: 'z', it: [['p', -2.4, 1, 2.1], ['w', 0, 1, 1.5, 1.1, 0xf0e8da, 1], ['g', 2.6, 2.2, 2.2, 0x6a3f28]] });
  n(2.5, 228.6, 6.4, { H: 3, dp: 8, col: 0x86c02e, it: [['w', -1.6, .9, 1.7, 1.2, 0xe9f0d8, 1], ['p', .6, 1, 2.1, 0xe9f0d8, 0x9a5a30], ['w', 2.2, 1, .9, 1, 0xe9f0d8, 1]] });
  n(2.5, 234.6, 5, { H: 3, dp: 8, col: BLA, it: [['g', 1, 1.5, 2.1, 0x9a5a34], ['w', -1.2, 1, 1.2, 1, 0x8a8f92, 1]] });
  { const a = n(2.6, 243.4, 11.4, { H: 6.2, dp: 11, col: 0xa8927a, it: [['x', 2.6, 'ladrillo', 3.2, 5.8, 2.9], ['b', 0, 0, 11.4, 2.9, 0x3fb8b8], ['g', -3.4, 3, 2.3, 0x23282b], ['p', .2, 1, 2.1, 0xe9efee, 0x4a3a30], ['g', 3.4, 3.2, 2.3, 0x5a4a40], ['w', -3.4, 3.9, 2.2, 1.2], ['w', -.4, 3.9, 1.2, 1.2], ['b', 0, 2.9, 11.6, .18, 0xefece2, .3, .5]] }); for (const x of [-5.4, -2, 2, 5.4]) for (const q of [-.4, -10]) a.b.box(x, 6.2, q, .09, 2.3, .09, 0x6a5a4a); a.b.box(0, 8.4, -.4, 11, .05, .05, 0x6a5a4a); }
  n(2.5, 253.6, 8, { H: 3.3, dp: 9, col: 0xcfc3ac, te: 'g', tc: TEJ, it: [['w', -2.2, 1, 1.5, 1.1, 0x6a4632, 1], ['p', 0, 1, 2.1], ['w', 2.2, 1, 1.5, 1.1, 0x6a4632, 1]] });
  n(2.5, 262.6, 8.6, { H: 3.1, dp: 9, col: 0xb9b4a8, it: [['x', 0, 'ladrillo', .6, 7.2, 2.2], ['g', -2, 3.2, 2.3, 0x3a3c3e], ['p', 1.7, 1, 2.1]] });
  n(2.6, 275.6, 14, { H: 3.1, dp: 10, col: 0x35b3ad, te: 'z', tc: 0x9a8a78, k: 1, low: 0x7a8a86, it: [['w', -4.6, 1, 1.9, 1.15, 0xe9efe9, 1], ['p', -1, 1, 2.1, 0x7a3a2c, 0x7a3a2c], ['w', 3, 1, 1.4, 1.1, 0xe9efe9, 1]] });
  // sur
  S.gate(B2.oE(212) + 2.4, 209.4, 215.6, 2.2, 0x8a4a2c, 0x5a3218); u(2.5, 220.6, 8.6, { H: 3, dp: 8, col: 0xe2d6bc, it: [['b', 0, 0, 8.6, .9, 0xb9a88a], ['w', -2, 1.1, 1.5, 1, 0x7a4a34, 1], ['p', .4, 1, 2.1], ['w', 2.6, 1.1, 1.3, 1, 0x7a4a34, 1]] });
  u(2.5, 229.4, 8.4, { H: 2.9, dp: 8, col: 0xc0705a, it: [['b', 0, .05, 8.2, .08, 0x9a5442], ['w', -1.8, 1, 1.5, 1, 0x5a3228, 1], ['p', 1.8, 1, 2.1, 0x5a3228, 0x5a3228]] });
  u(2.5, 236.6, 5.4, { H: 2.9, dp: 7, col: MAD, k: 4, te: 'p', it: [['g', 0, 4.8, 2.6, 0xb8683a]] });
  u(2.5, 246, 12.6, { H: 3.1, dp: 9, col: 0x9aa1a6, it: [['b', 0, 2.9, 12.8, .25, 0xc9cdce, .1, .12], ['p', 4.6, 1, 2.1, 0xc9cdce, 0x4a4f54], ['g', -3.8, 3.2, 2.4, 0x6a7075]] });
  u(2.5, 256, 7, { H: 3, dp: 9, col: BLA, it: [['r', -1.4, 2.8, 2.3, 0xe4e4de], ['p', 1.6, .95, 2.1, 0x8a4a26, MAD]] });
  u(2.5, 263.8, 8.2, { H: 3, dp: 9, col: 0x2f86c4, te: 'z', tc: 0x9a9d9c, low: 0xdfe6ea, it: [['b', -2.8, 0, 2.5, 2.9, 0xf1efe8], ['w', -2.8, 1, 1.1, 1.1, 0x8a3a2c, 1], ['w', 1, 1, 2, 1.2, 0xb8622c, 1], ['b', 0, 0, 8.2, .8, 0x7fb0d0, .05, .03]] });
  u(2.5, 271.6, 7, { H: 3, dp: 9, col: 0x3fb8cc, te: 'z', tc: 0xb08a6a, it: [['p', -2.2, 1, 2.1, 0xe08a3a, 0xc06a2c], ['w', .6, .9, 2.2, 1.3, 0xc06a2c, 1]] });
  u(2.6, 279.2, 7.6, { H: 5.8, dp: 10, col: 0xe5a45a, te: 'h', tc: TEJ, it: [['b', 0, 0, 7.6, 2.8, 0xd9c9ac], ['g', -1.8, 2.6, 2.3, 0x8a4a2c], ['p', 1.4, 1, 2.1], ['w', -1.8, 3.7, 1.5, 1.2, 0x7a3a2c], ['w', 1.6, 3.7, 1.5, 1.2, 0x7a3a2c]], lado: { 1: [['w', -1, 3.7, 1.4, 1.2, 0x7a3a2c], ['w', 2, 1.1, 1.2, 1, 0x7a3a2c, 1]] } });
  // bandejón: alfombra magenta, estacas y postes de hormigón
  const MG = [0xc93aa0, 0xd958b4, 0xb02c8c, 0xe07cc4]; jardin(M, B2, group, 186, 206, 'tierra', [0xe9c04a, 0xf4f2f4], 1.6); for (const [a, e] of [[208, 219], [222.5, 236], [239.5, 252], [255.5, 268], [271, 282]]) { jardin(M, B2, group, a, e, 'tierra', MG, 5, .16); for (const q of [-1, 1]) for (let s = a; s <= e + .1; s += (e - a) / 6) M.S.fr(M.b, q < 0 ? B2.mW(s) + .2 : B2.mE(s) - .2, s).mat(4).box(0, -.1, 0, .08, .75, .08, 0x5a3a28).mat(0); }
  for (const [s, H] of [[207, 1.7], [220.8, 2], [237.8, 1.4], [253.8, 2.1], [269.6, 1.6]]) macetero(M, mid(s), s, .8, H);
  const pts = [190, 217, 245, 272].map((s, i) => electrico(M, ...B2.p(mid(s), s), B2, i === 3)); for (let i = 0; i < 3; i++) link(pts[i], pts[i + 1], .7); // acometidas a las casas
  acometidas(M, B2, pts, [217, 245, 272]); cebra(M, B2, 286.2, 288.6); N.calle(B2.oW(282) - .9, 282.6, 'latorre', 'pinto'); S.calle(B2.oE(282) + .9, 282.6, 'latorre', 'pinto'); M.senal('peaton', mid(283.4), 283.2, B2.h + PI, { y: 2.6, w: .95 });
  B2.fin = pts[3]; for (const z of [N, S, M]) cierra(z);
}
/** Cables finos desde cada poste hasta los frentes de las casas */
function acometidas(z, B, pts, ss) { pts.slice(-ss.length).forEach((P, i) => { for (const q of [-1, 1]) for (const d of [-9, -3, 5, 11]) { const s = ss[i] + d; if (s < B.s0 + 2 || s > (q > 0 ? B.E1 : B.s1) - 2) continue; const [x, w] = B.p(q > 0 ? B.oE(s) + 2.6 : B.oW(s) - 2.6, s); link([P[3]], [[x, heightAt(x, w) + 3.1, w]], .35); } }); }

function cuadra3(group, night) {
  const N = new Pieza(B3.side(-1)), S = new Pieza(B3.side(1)), M = new Pieza(B3.side(0)); for (const z of [N, S, M]) { z.group = group; z.night = night; }
  aceras(N, B3, group); const mid = bandejon(M, B3, group), n = (d, s, w, o) => casaA(N, B3, -1, d, s, w, o), u = (d, s, w, o) => casaA(S, B3, 1, d, s, w, o);
  // norte: cierro municipal rojo, muro blanco, casas bajas de tejas
  { const t = B3.oW(340) - 2.4; N.gate(t, 335.4, 339, 2.1, 0x7a2426, 0x5a1a1c); N.wall(t, 339, 350, 1.9, 0xe9e6dd, 5, { cap: [0xd4d0c4] }); }
  { const a = n(5.2, 343.4, 12.6, { H: 3, dp: 8, col: 0x8a2f2c, te: 'h', tc: 0x9c968c, rise: .9, it: [['w', -3, 1, 1.5, 1.1, 0xf0ece2, 1], ['p', 0, 1, 2.1], ['w', 3.4, 1, 1.5, 1.1, 0xf0ece2, 1]] }); }
  n(2.5, 354, 7.4, { H: 3, dp: 9, col: 0xb23a34, te: 'z', it: [['b', 0, 0, 7.4, .9, 0xe9e4d8], ['p', -2, 1, 2.1, 0xf0ece2, 0xe9e4d8], ['w', 1.2, 1.1, 1.9, 1.1, 0xf0ece2, 1]] });
  n(2.5, 361.4, 7, { H: 3, dp: 9, col: 0x8f7a66, k: 4, gap: .24, te: 'z', it: [['g', -1.5, 2.8, 2.3, 0x7a5a42], ['p', 1.8, 1, 2.1]] });
  n(2.5, 369.4, 8.6, { H: 3, dp: 9, col: 0xb9d0a0, te: 'z', tc: 0x8f7a64, it: [['b', 0, 0, 8.6, 1, 0xa8442e], ['w', -2.6, 1.1, 1.4, 1, 0x4a5a4a, 1], ['p', -.6, 1, 2.1, 0x4a5a4a, 0x3f4a42], ['w', 1.4, 1.1, 1.6, 1, 0x4a5a4a, 1]] });
  N.gate(B3.oW(376) - 2.5, 374.4, 378.4, 2.3, 0xb5672f, 0x6a3a1c); 
  { const a = n(2.6, 384, 10.6, { H: 6.1, dp: 11, col: BLA, it: [['g', -3.2, 3, 2.3, 0xe4e2da], ['p', .2, 1, 2.1, 0xd8d6ce, 0x6a4632], ['w', 3, 1, 1.5, 1.1, 0x8a8f92, 1], ['w', -3.4, 3.8, 1.5, 1.2, 0x4a4d50], ['w', .4, 3.8, 1.5, 1.2, 0x4a4d50]] }); a.b.mat(5).box(1.4, 6.2, -6.6, 7.4, 2.6, 8, 0xe9e6de).box(1.4, 8.8, -6.6, 7.8, .16, 8.4, 0xcfcac0).mat(0).box(1.4, 7, -2.56, 1.6, 1.1, .06, 0x3a4a54); for (const x of [-4.8, -2.6]) a.b.box(x, 6.2, -1, .06, 1.6, .06, 0x5a4a3a); }
  n(2.5, 393.6, 7.8, { H: 3.1, dp: 9, col: 0xe5ded0, te: 'z', it: [['p', -2.4, 1, 2.1], ['b', .8, .7, 2.6, 1.9, 0xb23a34, .1, .03], ['w', .8, .9, 2.2, 1.5, 0xb23a34, 1]] });
  n(2.6, 401.6, 7.4, { H: 5.8, dp: 10, col: 0xe9e4d6, te: 'z', tc: 0x8a5a4a, it: [['r', -1.4, 3, 2.3, 0xd9d6cc], ['p', 1.8, 1, 2.1], ['w', -1.6, 3.6, 1.7, 1.2, 0x5a3a2a], ['w', 1.6, 3.6, 1.3, 1.2, 0x5a3a2a]], lado: { 3: [['w', 0, 3.6, 1.5, 1.2, 0x5a3a2a], ['w', 1, 1.1, 1.3, 1, 0x5a3a2a, 1]] } });
  // sur
  u(2.4, 304, 9, { H: 3.3, dp: 10, col: 0xf3f1ea, low: 0xd9d4c8, it: [['p', -3, 1.1, 2.2, 0x9a5a30, 0xb87038], ['w', 0, 1, 1.4, 1.1, 0x9a5a30, 1], ['w', 2.8, 1, 1.4, 1.1, 0x9a5a30, 1], ['b', 0, 3.2, 9.1, .3, 0xb23f2c, .1, .1]], lado: { 3: [['w', -2, 1, 1.4, 1.1, 0x9a5a30, 1], ['w', 2, 1, 1.4, 1.1, 0x9a5a30, 1]] } });
  u(2.4, 314.6, 11.4, { H: 3, dp: 9, col: LIM, te: 'z', tc: 0xb8522f, rise: .35, low: 0xa8522f, it: [['b', -1.6, 0, 8, .95, 0xc2622f], ['M', -5, 0, 1.2, 2.8, 0x8a3a30], ['w', -2.6, 1.1, 1.7, 1.2, 0x7a8a4a, 1], ['p', -.6, .95, 2.1, 0xb23028, ROJ], ['w', 1.6, 1.1, .9, 1, 0x7a8a4a, 1], ['p', 3.4, .95, 2.1, 0xb23028, 0xa8552c], ['w', 4.7, 1.1, .9, 1, 0x7a8a4a, 1], ['b', 0, 2.85, 11.6, .2, 0xc2622f, .12, .1]] });
  u(2.4, 323.4, 5.4, { H: 2.6, dp: 6, col: 0x8a3f36, k: 2, it: [['M', 0, 0, 5.2, 2.5, 0x93463c]] });
  u(2.4, 329.6, 6, { H: 2.9, dp: 8, col: 0xe9c43e, te: 'z', it: [['b', 1.6, 0, 2.8, 2.7, 0xe0559a], ['g', -1.4, 2.4, 2.2, 0x9a6a30], ['p', 1.6, 1, 2.1, 0xf3f0e6, 0xb03a7a]] });
  { const a = u(2.5, 337.4, 9, { H: 5.9, dp: 10, col: 0xe9e4da, te: 'h', tc: TEJ, it: [['b', 0, 0, 9, 2.7, 0xf1efe8], ['g', -2.6, 2.8, 2.3, 0x8a5a38], ['p', .2, 1, 2.1], ['w', 2.6, 1, 1.5, 1.1, 0x6a4632, 1], ['l', 0, 3.1, 8.6, 1, 0x7a4a2c, 0x8a5a34], ['w', -2.4, 3.5, 1.6, 1.5, 0x7a4a2c], ['w', 1.8, 3.5, 1.6, 1.5, 0x7a4a2c]] }); a.b.mat(4).box(1, 6.4, -5, 5.5, 2.2, 5.4, 0xb58a64).mat(2).box(1, 8.6, -5, 6.3, .14, 6.2, TEJ, 0, .1).mat(0).box(1, 7, -2.27, 2, .9, .05, 0x3a4a54); for (const x of [-3.4, 3]) { a.b.cyl(x, 5.9, 0, .03, 1.7, 0x9a9e9f, .02, 5); const p = a.S.p(x, 0); flag(group, p[0], a.S.F + 7.3, p[1], FT(), 1.3); } }
  u(2.4, 345.6, 6.6, { H: 2.9, dp: 8, col: 0xd9b48a, te: 'z', it: [['w', -1.6, 1, 1.5, 1.1, 0xf0ece2, 1], ['p', 1.2, 1, 2.1]] }); S.gate(B3.oE(351) + 2.4, 349.2, 352.4, 2.4, 0x8a4a2c, 0x5a3218);
  { // café con segundo piso de tablas en zigzag
    const a = u(2.4, 357.4, 9.4, { H: 6, dp: 9, col: 0xf0eee6, te: 'z', tc: 0x4a4a48, rise: .4, it: [['b', 0, 2.95, 9.4, 3, 0x3a3028, .05], ['s', -2.4, 'zigzag', 4.4, 4.5, 2.7, .14], ['s', 2.4, 'zigzag', 4.4, 4.5, 2.7, .14], ['b', -3.1, 4.9, 2.6, 1, 0x2a2320, .17, .04], ['t', -2.4, 3, 4.4, 1.2, 0xf3f1ea, 0xf3f1ea, .3], ['t', 2.4, 3, 4.4, 1.2, 0xf3f1ea, 0xf3f1ea, .3], ['s', -2.4, 'brisa', 2.62, 1.6, .24, 1.3], ['s', 2.4, 'brisa', 2.62, 1.6, .24, 1.3], ['p', -3.9, 1, 2.2, 0xb8622c, 0xb8682f], ['v', -.8, 2.4, 2, 0x3a3028, .3], ['v', 2.8, 2.4, 2, 0x3a3028, .3]] }); a.b.mat(4).box(2.6, 0, 1, 3.6, .8, .16, 0x5a3a28).mat(0); for (const x of [1.2, 4]) { const p = a.S.p(x, 1.2); shrub(S.f, p[0], a.S.F + .9, p[1], .4, .6, 60, [0x4f7a3a, 0x3f6a30]); } }
  { // quiosco rojo con bandera
    const a = u(2.4, 365.2, 5.4, { H: 2.8, dp: 4, col: 0xd23a30, it: [['b', 0, 0, 5.4, .9, 0xf0ece2], ['v', -.8, 3, 1.3, 0xf0ece2, 1], ['s', 1.8, 'afiches', 1.6, 1.4, 1.2, .16], ['t', 0, 2.8, 5.2, .9, 0x2f8a5a, 0xf0ece2]] }); a.b.cyl(-1.8, 2.8, -.6, .03, 3.2, 0x9a9e9f, .02, 5); const p = a.S.p(-1.8, -.6); flag(group, p[0], a.S.F + 5.6, p[1], FT(), 1.4); }
  { const t = B3.oE(374) + 2.4; S.wall(t, 368.2, 381, 2.2, 0xf1eee6, 5, { cap: [0xb5553c, 4] }); for (let k = 0; k < 34; k++) { const s = mix(369, 380.4, R()), [x, w] = B3.p(t + .3 - R() * .5, s); shrub(S.f, x, B3.y(t, s) + 2.2 + R() * .9, w, .6, .5, 44, [0xc03a5a, 0xd0506f, 0xb02a4c, 0x4f6a35]); } }
  u(5.4, 375, 10, { H: 3.2, dp: 7, col: 0xe4d2b4, te: 'g', tc: 0x8a8478, it: [['w', -2, 1, 1.5, 1.1], ['w', 2, 1, 1.5, 1.1]] });
  u(2.4, 386, 9, { H: 3.1, dp: 9, col: 0xc9a274, k: 4, gap: .2, te: 'z', it: [['w', -2.8, 1, 1.5, 1.1, 0xf0ece2, 1], ['p', -.4, 1, 2.1, 0xf0ece2, 0x4a6a4a], ['w', 2.2, 1, 1.7, 1.1, 0xf0ece2, 1]] });
  u(2.4, 394.4, 7, { H: 3, dp: 9, col: 0xb9c4c8, it: [['g', -1.4, 2.8, 2.2, 0x6a7580], ['w', 1.7, 1, 1.4, 1.1, 0xf0ece2, 1]] });
  u(2.4, 401.8, 7.2, { H: 3.2, dp: 10, col: 0xe2b78a, te: 'z', it: [['p', -2.2, 1, 2.1], ['w', .8, 1, 2, 1.1, 0x7a4a34, 1]], lado: { 1: [['w', -1, 1, 1.5, 1.1, 0x7a4a34, 1]] } });
  // bandejón: pasto artificial, maceteros con arbolitos recortados y postes
  jardin(M, B3, group, 300.5, 403.5, 'pasto', null); for (let k = 0; k < 11; k++) { const s = 304 + k * 9.6; if (k % 3 === 1) { const [x, w] = B3.p(mid(s), s), y = heightAt(x, w); macetero(M, mid(s), s, .74, 0); M.f.tube([x, y + .3, w], [x, y + 1.2, w], .05, .04, 0x5f4a38, 5); shrub(M.f, x, y + 1.6, w, .55, .55, 260, [0x3f5f2c, 0x4f7236, 0x35521f]); } else macetero(M, mid(s), s, .78, k % 2 ? 2.4 : 1.7, [0x5f7a45, 0x7a8f5c, 0x4c6636]); }
  const pts = [309, 337, 365, 398].map((s, i) => electrico(M, ...B3.p(mid(s) + .1, s), B3, i === 0 || i === 3)); link(B2.fin, pts[0], .8); for (let i = 0; i < 3; i++) link(pts[i], pts[i + 1], .7); acometidas(M, B3, pts, [309, 337, 365, 398]); B3.fin = pts[3];
  cebra(M, B3, 293.6, 296.2); cebra(M, B3, 407, 409.6); N.calle(B3.oW(404) - .9, 404.6, 'latorre', 'varas'); S.calle(B3.oE(300) + .9, 299.6, 'latorre', 'pinto'); M.senal('peaton', mid(403.6), 403.8, B3.h + PI, { y: 2.6, w: .95 });
  const y = (x, q) => heightAt(x, q); for (let s = 306; s < 402; s += 6) { M.fl.floor('blanco', B3, B3.oE(s) - 2.4, B3.oE(s) - .3, s, s + .1, y); M.fl.floor('blanco', B3, B3.oE(s) - 2.5, B3.oE(s) - 2.3, s, s + .9, y); }
  for (const z of [N, S, M]) cierra(z);
}

/** Pérgola de madera con bancas */
export function pergola(z, x, w, a, L, W, col = 0x9a5f38, H = 2.5) { const { b } = z, y = heightAt(x, w), n = Math.max(1, Math.round(L / 2.6)); b.frame(x, y, w, a).mat(4); for (let i = 0; i <= n; i++) for (const q of [-1, 1]) { const u = (i / n - .5) * L; b.box(q * W / 2, -.4, u, .13, H + .4, .13, col); addSegment(x + Math.cos(a) * q * W / 2 + Math.sin(a) * u - .03, w - Math.sin(a) * q * W / 2 + Math.cos(a) * u, x + Math.cos(a) * q * W / 2 + Math.sin(a) * u + .03, w - Math.sin(a) * q * W / 2 + Math.cos(a) * u, y - 1, y + H, .09); } for (const q of [-1, 1]) b.box(q * W / 2, H, 0, .1, .2, L + .7, col); const m = Math.round(L / .42); for (let i = 0; i <= m; i++) b.box(0, H + .2, (i / m - .5) * (L + .4), W + .9, .12, .06, i % 2 ? col : 0x86502e); b.mat(0); }
/** Pino de Norfolk: pisos de ramas horizontales */
export function norfolk(f, x, z, H = 10) { const y = heightAt(x, z), n = Math.round(H * 1.25); f.tube([x, y - .3, z], [x, y + H, z], .2, .03, 0x5a4a3c, 7); for (let k = 0; k < n; k++) { const u = k / n, h = y + H * (.14 + u * .84), r = H * .2 * (1 - u * .86), m = 7; for (let i = 0; i < m; i++) { const a = i / m * 6.283 + k * .5, c = Math.cos(a), s = Math.sin(a), e = [x + c * r, h + r * .18, z + s * r]; f.tube([x, h, z], e, .035, .015, 0x4a4a34, 4); for (let j = 1; j < 9; j++) { const v = j / 8, X = x + c * r * v, Z = z + s * r * v, Y = h + r * .18 * v, w = .34 * (1.15 - v * .5); f.tri([X - s * w, Y + .02, Z + c * w], [X + s * w, Y + .02, Z - c * w], [X + c * .3, Y + .14, Z + s * .3], [0x35502f, 0x3f5f38, 0x2c4428][(j + i) % 3], .5); } } } addSegment(x - .1, z, x + .1, z, y - 1, y + 4, .25); }

function cuadra4(group, night) {
  const N = new Pieza(B4.side(-1)), S = new Pieza(B4.side(1)), M = new Pieza(B4.side(0)); for (const z of [N, S, M]) { z.group = group; z.night = night; }
  aceras(N, B4, group); const G = SUELO(), mid = bandejon(M, B4, group), n = (d, s, w, o) => casaA(N, B4, -1, d, s, w, o);
  const V = 0x6f3f34; n(2.4, 427.6, 13, { H: 5.7, dp: 11, col: 0xefebe2, te: 'z', tc: 0x7a3f34, it: [['b', 0, 2.75, 13.1, .16, V, .3, .5], ...[-6.3, -3.4, -.4, 2.6, 5.4].map(x => ['b', x, 3, .16, 2.5, V, .1, .05]), ['b', 0, 5.4, 13, .2, V, .1, .06], ['w', -1.9, 3.6, 1.6, 1.3, 0x5a6a74], ['w', 1.1, 3.6, 1.6, 1.3, 0x5a6a74], ['v', 4, 2.5, 1.7, 0x5a6a74, 3.5], ['w', -4.6, 1, 1.3, 1.1, V, 1], ['r', 1, 3, 2.3, 0x7a4a40], ['p', 4.6, 1.1, 2.2, 0x3a2a26, 0x3a2420]], lado: { 1: [['r', -2, 3.6, 2.4, 0x7a4a40], ['p', 2.4, 1.1, 2.2, 0x3a2a26, 0x3a2420], ['v', 0, 5, 1.5, 0x5a7a94, 3.6], ['b', 0, 2.75, 11, .16, V, .3, .5]] } });
  n(2.4, 441.6, 14.4, { H: 5.4, dp: 10, col: 0xcfc8bc, te: 'z', tc: 0x6a4a40, it: [['b', 0, 2.8, 14.4, 2.5, 0x6a3f34], ...[-5.4, -2.2, 1, 4.2].map(x => ['v', x, 2.7, 1.3, 0x3a2a26, 3.6]), ['w', -4.8, 1, 1.3, 1.2, 0x8a8f92, 1], ['p', -1, 1, 2.1, 0x4a3a34, 0x3a3230], ['g', 3.6, 3, 2.3, 0x5a463e], ['t', 0, 2.95, 14, .6, 0x7a3a34, 0x8a443c, .25]] });
  n(2.5, 453.8, 9.2, { H: 5.6, dp: 10, col: 0xf1efe8, te: 'h', tc: TEJ, it: [['r', -2.4, 3, 2.3, 0xd9d6cc], ['p', .6, 1, 2.1], ['w', 3, 1, 1.4, 1.1, 0x4a4d50, 1], ['l', 0, 3.1, 8.8, 1.1, 0x2a2d30, 0xe9e6de], ['w', -2.2, 3.5, 1.5, 1.5, 0x4a3a30], ['w', 1.8, 3.5, 1.5, 1.5, 0x4a3a30], ['D', -3, 1, 1]] });
  { const a = n(2.6, 465.2, 12.4, { H: 3.3, dp: 11, col: 0xf1efe8, te: 'h', tc: TEJ, it: [-4.4, -1.4, 4.2].map(x => ['w', x, .9, 1.3, 1.5, 0x4a3a30, 1]).concat([['p', 1.4, 1.1, 2.2]]), lado: { 3: [-3, 0, 3].map(x => ['w', x, .9, 1.2, 1.5, 0x4a3a30, 1]) } }); for (const x of [-4.4, -1.4, 4.2]) a.f[0].put(x, 2.4, .9, .28, 0xf1efe8, .14, .04); }
  // --- plaza triangular del sur ---
  const p = (d, s) => B4.p(B4.oE(s) + d, s), Y = (t, s) => B4.ys(t, s) + .03, pl = (d0, d1, s0, s1, m, r = 3) => group.add(B4.ribbon(s => B4.oE(s) + d0, s => B4.oE(s) + Math.max(d0, Math.min(d1, B4.fondo(1, s) - .8)), B4.range(s0, s1, 1.5), Y, m, r, Math.ceil(d1 - d0)));
  pl(3, 17, 423, 446, G.pasto, 3); pl(7.6, 10, 423, 446, G.rosa, 2); pl(3.2, 17, 432.4, 435, G.rosa, 2); pl(11.4, 17, 424, 431.6, G.arena, 3);
  { const T = B4.oE(434) + 2.9; for (const [a, e] of [[422.6, 431.8], [435.6, 446.6]]) S.wall(T, a, e, .42, 0x8a7a68, 5, { cap: [0xb9ad9a, 5] }); for (const [a, e] of [[423, 431.6], [436, 446]]) for (let k = 0; k < (e - a) * 3; k++) { const s = mix(a, e, R()), [x, w] = B4.p(T + .5 + R() * .7, s); shrub(S.f, x, heightAt(x, w), w, .3, .35, 22, [0x5f7a3c, 0x7f9a4a], [0xe9e4f0, 0xc05a9a, 0xe9b52c]); } }
  { const [x, w] = p(6, 426.6); pergola(S, x, w, B4.h, 6.4, 2.6); const [q, r] = p(5.6, 441); pergola(S, q, r, B4.h, 7, 3, 0x7a3f34);  }
  { // juegos infantiles
    const [x, w] = p(14, 428.4), y = heightAt(x, w), b = S.b; b.frame(x, y, w, B4.h); for (const q of [-.7, .7]) for (const u of [-.7, .7]) b.box(q, -.2, u, .1, 3, .1, 0x2f6fc4); b.box(0, 1.3, 0, 1.5, .09, 1.5, 0xe0a92c).geo(new THREE.ConeGeometry(1.25, .8, 4).rotateY(.785), 0xd23a30, new THREE.Matrix4().makeTranslation(0, 3.2, 0)).box(0, .62, 1.9, .55, .06, 2.7, 0xe0a92c, 0, .5); for (const q of [-.3, .3]) b.box(q, .72, 1.9, .05, .2, 2.7, 0xd23a30, 0, .5); for (let k = 0; k < 5; k++) b.box(-.95 - k * .02, .2 + k * .25, 0, .05, .05, .6, 0x2f8a4c); addSegment(x - .4, w, x + .4, w, y - 1, y + 3, .7);
    for (const q of [-1, 1]) for (const u of [-.6, .6]) b.box(q * 1.7 - 1, -.2, -3 + u * .8, .08, 2.6, .08, 0x2f8a4c, 0, -u * .3); b.box(-1, 2.3, -3, 3.6, .08, .08, 0x2f8a4c); for (const q of [-.8, .8]) { for (const u of [-.2, .2]) b.box(q - 1 + u, .55, -3, .02, 1.75, .02, 0x9a9e9f); b.box(q - 1, .5, -3, .5, .05, .22, 0x1d1d1f); } }
  for (const [d, s, H, r] of [[4.6, 431, 3.6, 2.3], [11.8, 422.8, 3.8, 2.2], [9.4, 446, 3.4, 2]]) copa(S.f, ...p(d, s), H, r); norfolk(S.f, ...p(11, 438), 11); phoenix(S.f, ...p(5, 436), 3.4, .85); fanPalm(S.f, ...p(4.4, 447), 6.4, 1.6); S.luz(B4.oE(429) + 10.6, 429, B4.h, { H: 8.6, L: 1.3, two: true }); for (const [d, s, q] of [[7, 430, 1], [10.6, 438, -1], [7, 441, 1]]) S.banca(B4.oE(s) + d, s, q, 0x8a5a34);
  { const [x, w] = p(8.8, 433.7), y = heightAt(x, w); S.b.frame(x, y, w).cyl(0, -.1, 0, 1.1, .5, 0xb9b0a0, 1, 14).cyl(0, .4, 0, .3, 1.5, 0xf0ede4, .22, 10); addSegment(x - .1, w, x + .1, w, y - 1, y + 1.8, 1); } S.basureros(B4.oE(436) + 7, 435.8, PI / 2);
  // muro de murales junto al desierto
  { const A = [-594, -751.6], C = [-694, -769.6], h = Math.atan2(C[0] - A[0], C[1] - A[1]), L = Math.hypot(C[0] - A[0], C[1] - A[1]), nor = h - PI / 2, m = 14, cells = ['mural1', 'mural2', 'mural3']; let k = 0; for (let i = 0; i < m; i++) { const P = [0, 1].map(e => [mix(A[0], C[0], (i + e) / m), mix(A[1], C[1], (i + e) / m)]), s0 = B4.inv(...P[0])[1]; const cx = (P[0][0] + P[1][0]) / 2, cz = (P[0][1] + P[1][1]) / 2; if ([.1, .3, .5, .7, .9].some(e => [0, 2, 4].some(j => { const x = mix(P[0][0], P[1][0], e) + Math.sin(nor) * j, z = mix(P[0][1], P[1][1], e) + Math.cos(nor) * j; return j < 1 && surfRoad(x, z); }))) continue; S.muro(P[0], P[1], 2.1, [0x2f6fb4, 0x3a4f8a, 0xd98a5a][k % 3], 5, { cap: 0xb9b3a6 }); const y = Math.max(heightAt(...P[0]), heightAt(...P[1])) - .05; for (const q of [-1, 1]) S.sg.sign(cells[k % 3], cx + Math.sin(nor) * q * .13, y + 1.05, cz + Math.cos(nor) * q * .13, L / m - .1, 1.75, nor + (q < 0 ? PI : 0)); k++; } }
  // bandejón
  jardin(M, B4, group, 421.4, 471.4, 'pasto', null); for (const [s, H] of [[427, 1.5], [433.6, 2.6], [441, 1.6], [449, 2.5], [458, 1.7], [467, 2.3]]) macetero(M, mid(s), s, .78, H, [0x5a6a3a, 0x74804a, 0x4a5a30]);
  const pts = [423.4, 445, 469].map((s, i) => electrico(M, ...B4.p(mid(s), s), B4, i !== 1)); link(B3.fin, pts[0], .8); for (let i = 0; i < 2; i++) link(pts[i], pts[i + 1], .7); acometidas(M, B4, pts, [423, 445, 469].map(s => s)); B4.fin = pts[2];
  { const s = 421.6, t = mid(s); M.senal('peaton', t - .2, s, B4.h, { y: 2.9, w: 1 }); M.senal('flecha', t - .2, s + .02, B4.h, { y: 2.05, w: .7, h: .42 }); } cebra(M, B4, 416.4, 419); cebra(M, B4, 474.6, 477); N.calle(B4.oW(471) - .9, 472, 'latorre', 'iquique'); N.calle(B4.oW(423) - .9, 422, 'latorre', 'varas');
  for (const z of [N, S, M]) cierra(z);
}
let sr; const surfRoad = (x, z) => sr(x, z) === SURF.road;
export function buildLatorre(group, night, surf) { sr = surf; cuadra1(group, night); cuadra2(group, night); cuadra3(group, night); cuadra4(group, night); }
