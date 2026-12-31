// Acceso Sur: letrero de bienvenida y Cristo de metal, según capturas a nivel de calle.
// En la realidad quedan fuera del mapa (el letrero 330 m al sur; el Cristo, en el cruce con la carretera): aquí van en la misma ruta.
import * as THREE from 'three';
import { Builder } from './geo.js';
import { heightAt, terrainAt, addSegment, addDeck, SURF, world } from './world.js';
import { landMat } from './landmarks.js';
import { site } from './heritage.js';
import { addLight } from './lights.js';
import { Leaves, phoenix, shrub, R } from './barrio.js';

export const LETRERO = site(550, 554, -.12), CRISTO = site(411, 53, -.72);
const TAU = Math.PI * 2, M4 = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

// ---------- montículo del Cristo ----------
const RM = 6.4, HM = 1.45, lift = d => { const u = Math.max(0, Math.min(1, (RM - d) / (RM - 1.9))); return u * u * (3 - 2 * u) * HM; };
const loma = (x, z) => { const u = x - CRISTO.x, v = z - CRISTO.z, a = Math.atan2(v, u), d = Math.hypot(u, v) * (1 + .07 * Math.sin(a * 3 + 1) + .04 * Math.sin(a * 7)); return d < RM ? terrainAt(x, z) + lift(d) + .02 : null; };
const libre = (S, r) => t => Math.hypot(t[0] - S.x, t[1] - S.z) > r;
export function prepareAcceso(trees) {
  addDeck({ box: [CRISTO.x - 8, CRISTO.z - 8, CRISTO.x + 8, CRISTO.z + 8], surf: SURF.sand, f: loma });
  for (let i = trees.length - 1; i >= 0; i--) if (!libre(LETRERO, 16)(trees[i]) || !libre(CRISTO, 14)(trees[i])) trees.splice(i, 1);
}

// ---------- letras recortadas en plancha: contorno y huecos en una celda de 1 × 1,4 ----------
const T = .28, H = 1.4, GL = {
  I: [T, [[0, 0], [T, 0], [T, H], [0, H]]],
  L: [.86, [[0, 0], [.86, 0], [.86, T], [T, T], [T, H], [0, H]]],
  E: [.9, [[0, 0], [.9, 0], [.9, T], [T, T], [T, .57], [.78, .57], [.78, .84], [T, .84], [T, H - T], [.9, H - T], [.9, H], [0, H]]],
  J: [.86, [[.16, 0], [.7, 0], [.86, .16], [.86, H], [.86 - T, H], [.86 - T, T], [T, T], [T, .5], [0, .5], [0, .16]]],
  N: [1, [[0, 0], [T, 0], [T, .86], [1 - T, 0], [1, 0], [1, H], [1 - T, H], [1 - T, .54], [T, H], [0, H]]],
  V: [1.02, [[.36, 0], [.66, 0], [1.02, H], [.72, H], [.51, .5], [.3, H], [0, H]]],
  M: [1.24, [[0, 0], [T, 0], [T, .84], [.62, .34], [1.24 - T, .84], [1.24 - T, 0], [1.24, 0], [1.24, H], [1.24 - T, H], [.62, .8], [T, H], [0, H]]],
  O: [1, [[.27, 0], [.73, 0], [1, .27], [1, H - .27], [.73, H], [.27, H], [0, H - .27], [0, .27]], [[T, T], [T, H - T], [1 - T, H - T], [1 - T, T]]],
  D: [1, [[0, 0], [.78, 0], [1, .22], [1, H - .22], [.78, H], [0, H]], [[T, T], [T, H - T], [.66, H - T], [1 - T, H - .36], [1 - T, .36], [.66, T]]],
  B: [.96, [[0, 0], [.82, 0], [.96, .15], [.96, .58], [.84, .71], [.94, .84], [.94, H - .14], [.8, H], [0, H]], [[T, .25], [T, .58], [.68, .58], [.68, .25]], [[T, .84], [T, H - .25], [.66, H - .25], [.66, .84]]],
  S: [1, [[0, 0], [.84, 0], [1, .16], [1, .69], [.84, .84], [T, .84], [T, H - T], [1, H - T], [1, H], [.16, H], [0, H - .16], [0, .72], [.16, .57], [1 - T, .57], [1 - T, T], [0, T]]],
};
/** Palabra centrada en x, con cada letra de su color */
function palabra(b, txt, cols, y, h, W) {
  const k = h / H, gap = .13, adv = [...txt].reduce((a, c) => a + GL[c][0] + gap, -gap), sx = W / adv; let x = -W / 2;
  [...txt].forEach((c, i) => {
    const [w, out, ...holes] = GL[c], s = new THREE.Shape(out.map(q => new THREE.Vector2(q[0] * sx, q[1] * k))); s.holes = holes.map(o => new THREE.Path(o.map(q => new THREE.Vector2(q[0] * sx, q[1] * k))));
    const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1, curveSegments: 1 }); b.geo(g, cols[i], M4(x, y, -.05)); x += (w + gap) * sx;
  });
}
/** Quitasol de plancha: abanico de gajos de dos colores, mango y borde */
function quitasol(b, x, y, r, lean, A, B) {
  const n = 6, a0 = Math.PI * .1, a1 = Math.PI * .9, P = k => { const a = a0 + (a1 - a0) * k / n; return [Math.cos(a) * r, Math.sin(a) * r * 1.05]; };
  const m0 = b.m.clone(); b.m.multiply(M4(x, y, 0, 0, 0, lean)); b.box(0, -.95, 0, .07, 1.2, .06, 0xd99a3a);
  for (let k = 0; k < n; k++) { const s = new THREE.Shape([[0, 0], P(k), P(k + 1)].map(q => new THREE.Vector2(...q))); b.geo(new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false }), k % 2 ? A : B, M4(0, 0, -.035)); }
  b.m.copy(m0);
}
/** Hoja de palmera de plancha doblada hacia un lado */
function hoja(b, x, y, L, up, drop, col, side) {
  const N = 9, c = u => [x + side * L * u, y + up * Math.sin(u * 2.2) - drop * u * u], top = [], bot = []; for (let i = 0; i <= N; i++) { const u = i / N, [p, q] = c(u), w = .19 * Math.sin(Math.min(1, u * .9 + .12) * Math.PI) + .015; top.push(new THREE.Vector2(p, q + w)); bot.push(new THREE.Vector2(p, q - w * .7)); }
  b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([...top, ...bot.reverse()]), { depth: .05, bevelEnabled: false }), col, M4(0, 0, side * .03 - .16));
}
const muro = (S, a, c, y, h, th) => addSegment(...S.p(...a), ...S.p(...c), y - 1, y + h, th);

function letrero(b, f) {
  const S = LETRERO, y = Math.max(...[-4.5, 0, 4.5].map(t => terrainAt(...S.p(t, 0)))); b.frame(S.x, y, S.z, S.h);
  const Z = 0x2f7fa8, N = 0x274a66, K = 0x8d9698, am = 0xe5a63a, W = 9.2;
  b.mat(5).box(0, -.5, 0, W + .7, .62, .75, 0xb9aa92).mat(0);
  palabra(b, 'MEJILLONES', [0x48a8df, 0x47b4d2, 0x479eb6, 0xd64e5a, 0x4dbaa3, 0xffd24d, 0x48a3e2, 0xa96dcb, 0xff555c, 0x3fa581], .16, 1.28, W);
  palabra(b, 'BIENVENIDOS', [0x48a8df, 0x5ab4ea, 0xffc15a, 0x5d98c7, 0xff565d, 0x4db4d2, 0x5b95bf, 0x48a8df, 0x5d98c7, 0x5389b8, 0x4d81ad], 2.3, .98, 6.7);
  // bastidor de tubo, con estrellas y pelota entre las dos palabras
  for (const x of [-4.3, -2.2, 0, 2.2, 4.3]) b.box(x, 0, -.13, .07, Math.abs(x) > 4 ? 2.6 : 3.1, .07, K); for (const h of [.75, 1.62, 2.12, 2.85]) b.box(0, h, -.13, h > 2.5 ? 7 : W - .4, .06, .05, K);
  const star = (x, h, r, c) => { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * TAU / 10, q = k % 2 ? r * .45 : r; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } b.geo(new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }), c, M4(x, h, -.03)); };
  star(-3.35, 1.88, .19, am); star(.95, 1.86, .18, am); star(2.55, 1.88, .19, am); for (let k = 0; k < 6; k++) { const s = new THREE.Shape([[0, 0], ...[0, 1, 2].map(j => { const a = (k + j / 2) * TAU / 6; return [Math.cos(a) * .24, Math.sin(a) * .24]; })].map(q => new THREE.Vector2(...q))); b.geo(new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }), [0xf0ece0, 0xc9373d, 0xf0ece0, 0x2b7cab, 0xf0ece0, am][k], M4(-1.55, 1.87, -.03)); }
  quitasol(b, -4.05, 2.55, .82, .32, am, Z); quitasol(b, 4.05, 2.55, .82, -.32, 0xf1ede2, N);
  // palmera de plancha detrás
  for (let k = 0; k < 7; k++) { b.box(-.55 + k * .05, .3 + k * .5, -.24, .25 - k * .012, .54, .08, k % 2 ? 0x4b4038 : 0x5c4c40, 0, 0, -.1); if (k < 6) b.box(.3 - k * .02, .3 + k * .48, -.24, .2 - k * .01, .52, .08, k % 2 ? 0x5c4c40 : 0x4b4038, 0, 0, .05); }
  for (const [L, up, d, s, c] of [[1.75, .75, .75, -1, 0x2f8f88], [1.55, .3, .95, -1, 0x277a78], [1.7, .85, .55, 1, 0x35a095], [1.5, .3, .9, 1, 0x2b827c], [1, 1.05, .2, -1, 0x35a095]]) hoja(b, -.2, 3.75, L, up, d, c, s);
  muro(S, [-W / 2, 0], [W / 2, 0], y, 3.2, .35);
  for (const t of [-2.6, 2.6]) { const [x, z] = S.p(t, 3.2); b.frame(x, heightAt(x, z), z, S.h).box(0, 0, 0, .34, .14, .2, 0x3b4044).box(0, .12, -.02, .3, .2, .08, 0x55595c, 0, .5); addLight(x, heightAt(x, z) + .7, z, 0xffe0b0, 13, 0); } // focos a ras de suelo
  for (const [t, s] of [[-7.6, .5], [8, .2]]) phoenix(f, ...S.p(t, s), .95, .92);
  for (let k = 0; k < 9; k++) { const [x, z] = S.p((R() - .5) * 24, -1.5 - R() * 5); shrub(f, x, heightAt(x, z), z, .3 + R() * .25, .4, 40, [0x8b7d54, 0x9a8a5c, 0x6f6a45]); }
}

// ---------- Cristo: contornos de tubo soldado ----------
function cristo(b, f) {
  const S = CRISTO, [x0, z0] = [S.x, S.z], y = loma(x0, z0); b.frame(x0, y, z0, S.h); const G = 0xc3c6c4;
  const tubo = (P, r = .072, closed = false, n = 0) => { const c = new THREE.CatmullRomCurve3(P.map(q => new THREE.Vector3(q[0], q[1] + .95, q[2] ?? 0)), closed, 'catmullrom', .5); b.geo(new THREE.TubeGeometry(c, n || P.length * 7, r, 6, closed), G); };
  const recto = P => { for (let i = 1; i < P.length; i++) { const [a, c] = [P[i - 1], P[i]], L = Math.hypot(c[0] - a[0], c[1] - a[1]); b.box((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + .95 - .075, 0, L + .15, .15, .15, G, 0, 0, Math.atan2(c[1] - a[1], c[0] - a[0])); } };
  // peana encalada y gruta
  b.mat(5).box(0, -.5, 0, 1.35, 1.12, 1.1, 0xe9e6de).box(0, .6, 0, 1.15, .36, .9, 0xf1eee6).box(0, -.45, 0, 2.1, .62, 1.9, 0xcfc8ba).mat(0);
  b.geo(new THREE.CylinderGeometry(.34, .34, .62, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), 0xf4f2ec, M4(1.02, .5, .35)).box(1.02, .16, .35, .68, .36, .62, 0xf4f2ec).box(1.02, .3, .665, .42, .34, .02, 0x39332c);
  // cruz
  for (const q of [-1, 1]) recto([[q * .42, 4.86], [q * 2.5, 4.86], [q * 2.5, 4.22], [q * 1.02, 4.22]]); recto([[-.35, 4.92], [-.35, 5.75], [.35, 5.75], [.35, 4.92]]);
  tubo(Array.from({ length: 14 }, (_, k) => [Math.cos(k / 14 * TAU) * .5, 4.6 + Math.sin(k / 14 * TAU) * .5]), .072, true, 40);
  // cabeza inclinada y cabello
  tubo([[-.2, 4.8], [0, 4.92], [.2, 4.8], [.24, 4.55], [.12, 4.28], [0, 4.08], [-.12, 4.22], [-.24, 4.5]], .06, true, 44); tubo([[-.16, 4.72], [.02, 4.78], [.12, 4.62], [.08, 4.45], [.14, 4.3]], .045);
  // brazos, torso y piernas
  for (const q of [-1, 1]) { tubo([[q * .46, 4.5], [q * .95, 4.6], [q * 1.45, 4.66], [q * 1.88, 4.74], [q * 2.1, 4.66], [q * 2.06, 4.54], [q * 1.8, 4.5], [q * 1.35, 4.38], [q * .9, 4.1], [q * .56, 3.76], [q * .42, 3.4], [q * .36, 3.08], [q * .44, 2.7], [q * .5, 2.3], [q * .42, 1.6], [q * .36, .8], [q * .3, 0]]); tubo([[q * .02, 2.62], [q * .12, 2.2], [q * .1, 1.4], [q * .06, 0]], .06); }
  tubo([[-.5, 3.68], [-.2, 3.62], [0, 3.7], [.2, 3.62], [.5, 3.68]], .06); tubo([[-.36, 3.12], [0, 3.04], [.36, 3.12]], .06); tubo([[-.46, 2.42], [-.1, 2.72], [.12, 2.7], [.48, 2.34]], .06);
  // flores que deja la gente
  const F = [0xd8463c, 0xe88a2e, 0xf2d04a, 0x7a3f9a, 0x3f63b8, 0xf0ece4, 0xe58bb0, 0xb02a4a, 0x4a7a3a, 0x3b6b33], ico = new THREE.IcosahedronGeometry(1, 0);
  for (let k = 0; k < 230; k++) { const h = Math.pow(R(), .85) * 2.35, q = R() < .5 ? -1 : 1, r = .07 + R() * .07, w = .23 + .1 * Math.min(1, h); b.geo(ico, h < .7 && R() < .6 ? F[5] : F[R() * F.length | 0], M4(q * w + (R() - .5) * .3, h + 1, (R() - .5) * .34, R() * 6, R() * 6).multiply(new THREE.Matrix4().makeScale(r, r * .75, r))); }
  for (const [a, c] of [[[-.7, -.6], [.7, -.6]], [[-.7, .6], [1.4, .6]]]) muro(S, a, c, y, 5, .25);
  // escalera de tablas apoyada en la loma
  { const A = [.9, 1.7], C = [2.5, 6], n = 8, at = u => { const [x, z] = S.p(A[0] + (C[0] - A[0]) * u, A[1] + (C[1] - A[1]) * u); return [x, heightAt(x, z) + .1, z]; }, d = [C[0] - A[0], C[1] - A[1]], l = Math.hypot(...d), side = (p, q) => { const [i, j] = S.p(-d[1] / l * q, d[0] / l * q); return [p[0] + i - S.x, p[1], p[2] + j - S.z]; };
    for (let k = 0; k <= n; k++) { const p = at(k / n), a = side(p, -.38), c = side(p, .38); f.tube(a, c, .055, .055, 0x8a7358, 5); if (k) { const o = at((k - 1) / n); for (const q of [-.42, .42]) f.tube(side(o, q), side(p, q), .06, .06, 0x6f5a43, 5); } } }
  // cactus, matas, piedras y cerco de estacas
  const cactus = (t, s, n, h) => { const [x, z] = S.p(t, s), g = heightAt(x, z); for (let k = 0; k < n; k++) { const a = k * 2.4, q = k ? .22 + R() * .25 : 0; f.tube([x + Math.cos(a) * q, g - .1, z + Math.sin(a) * q], [x + Math.cos(a) * q * 1.3, g + h * (.55 + R() * .45), z + Math.sin(a) * q * 1.3], .1, .075, [0x5f7a45, 0x6f8a50, 0x54703e][k % 3], 7); } };
  cactus(-6.6, 1.5, 6, 1.5); cactus(-7.6, -2.5, 5, 1.2); cactus(3.1, -1.6, 4, .8); cactus(7.4, -1, 5, 1.3); cactus(-3.2, -6.6, 6, 1.7);
  for (const [t, s, r] of [[1.2, 6.6, .6], [4.6, 5.4, .75], [-3.6, 5.8, .55], [6.6, 2.4, .7], [-8.4, 4, .8], [9, -3.4, .7], [-5.4, -4.6, .6], [.4, -6.9, .7], [11, 3, .6]]) { const [x, z] = S.p(t, s); shrub(f, x, heightAt(x, z), z, r, r * 1.05, 150, [0x7f8a48, 0x93994f, 0x6c7440, 0xa59a5a]); }
  for (let k = 0; k < 26; k++) { const a = R() * TAU, d = 4 + R() * 7, [x, z] = S.p(Math.cos(a) * d, Math.sin(a) * d), r = .08 + R() * .16; b.frame(x, heightAt(x, z) + r * .2, z, R() * 6).geo(ico, k % 2 ? 0x9a8468 : 0x86725a, M4(0, 0, 0, R() * 6, R() * 6).multiply(new THREE.Matrix4().makeScale(r * 1.3, r * .8, r))); }
  let last = null; for (let k = 0; k <= 12; k++) { const [x, z] = S.p(-15 + k * 2.6, -8.6 - Math.sin(k * .5) * .5), g = heightAt(x, z), p = [x, g + 1.15, z]; f.tube([x, g - .3, z], [x + (R() - .5) * .08, g + 1.25, z], .06, .05, 0x6a543e, 5); addSegment(x - .05, z, x + .05, z, g - 1, g + 1.2, .06); if (last) for (const q of [0, .38, .76]) f.tube([last[0], last[1] - q, last[2]], [p[0], p[1] - q, p[2]], .009, .009, 0x77726a, 3); last = p; }
}

/** Luminaria solar: poste gris, panel inclinado al norte y brazo hacia la calzada (rumbo a) */
function solar(b, hd, x, z, a, k) {
  const y = heightAt(x, z), H = 7.6, C = 0x8f9496, L = 1.9; b.frame(x, y, z, a).cyl(0, -.3, 0, .1, H * .55 + .3, C, .1, 9).cyl(0, H * .55, 0, .075, H * .45, C, .065, 8).box(0, H - .55, L / 2, .05, .05, L, C, 0, -.06).box(0, H - .47, L + .2, .2, .09, .5, 0x4a4f52, 0, -.06);
  hd.frame(x, y, z, a).box(0, H - .5, L + .2, .15, .03, .4, 0xffffff, 0, -.06);
  b.frame(x, y, z, 0).box(0, H + .1, 0, 1.75, .05, 1.05, 0x1c2a44, 0, -.42).box(0, H + .06, 0, 1.82, .04, 1.12, 0xaeb3b5, 0, -.42).box(0, H - .1, 0, .3, .2, .3, C); for (const q of [-.58, 0, .58]) b.box(q, H + .13, 0, .015, .03, 1.03, 0x8fa0b8, 0, -.42);
  addLight(x + Math.sin(a) * L, y + H - .7, z + Math.cos(a) * L, 0xffe2b0, 58, 1); addSegment(x - .05, z, x + .05, z, y - 1, y + 7, .12);
  if (k) { const g = [x - Math.sin(a) * .75, z - Math.cos(a) * .75]; b.mat(5).frame(g[0], heightAt(...g), g[1], a).side([[-.42, -.2], [-.3, .85], [.3, .85], [.42, -.2]], .85, 0xddd8cc, .03).mat(0); addSegment(g[0] - .2, g[1], g[0] + .2, g[1], y - 1, y + 1, .35); }
}

export function buildAcceso(headMat) {
  const group = new THREE.Group(), b = new Builder(), hd = new Builder(), f = new Leaves(); letrero(b, f); cristo(b, f);
  // luminarias por el borde de la curva, y una en el letrero
  for (const [x, z, a, k] of [[389.5, 60, -1.5, 1], [391.5, 39, -1.9, 0], [403, 28.5, -2.6, 0], [421, 24.5, -2.9, 0]]) solar(b, hd, x, z, a, k);
  solar(b, hd, ...LETRERO.p(-10.6, 3.4), LETRERO.h + 1.9, 0);
  const m = new THREE.Mesh(b.build(), landMat), h = new THREE.Mesh(hd.build(), headMat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = h.matrixAutoUpdate = false; group.add(m, h, f.mesh());
  { // loma con la misma arena del entorno
    const P = [], ix = [], nr = 16, na = 48; for (let i = 0; i <= nr; i++) for (let k = 0; k <= na; k++) { const a = k / na * TAU, r = i / nr * (RM + .9), x = CRISTO.x + Math.cos(a) * r, z = CRISTO.z + Math.sin(a) * r; P.push(x, i === nr ? terrainAt(x, z) - .12 : loma(x, z) ?? terrainAt(x, z) + .015, z); if (i && k) { const o = i * (na + 1) + k; ix.push(o - na - 2, o - na - 1, o - 1, o - na - 1, o, o - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); { // color de la arena más cercana
      const q = world.meshes.base.geometry.attributes, c = q.color, C = new Float32Array(P.length / 3 * c.itemSize).fill(1); let bi = 0, bd = 1e9; for (let i = 0; i < q.position.count; i++) { const d = Math.hypot(q.position.getX(i) - CRISTO.x, q.position.getZ(i) - CRISTO.z); if (d < bd) { bd = d; bi = i; } }
      for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) C[i * c.itemSize + k] = [c.getX(bi), c.getY(bi), c.getZ(bi)][k]; g.setAttribute('color', new THREE.BufferAttribute(C, c.itemSize)); }
    g.setIndex(ix); g.computeVertexNormals(); const l = new THREE.Mesh(g, world.meshes.base.material); l.receiveShadow = l.castShadow = true; l.matrixAutoUpdate = false; group.add(l);
  }
  world.data.places.push({ name: 'Letrero de bienvenida', kind: 'attraction', x: LETRERO.x, z: LETRERO.z }, { name: 'Cristo del cruce', kind: 'attraction', x: CRISTO.x, z: CRISTO.z });
  return group;
}
