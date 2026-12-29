// Lugares reales rehechos: Muelle Artesanal (Fiscal), Plaza de Armas y Municipalidad.
// Las plantas salen de vistas aéreas de 2023; las fachadas, de fotos a nivel de calle.
import * as THREE from 'three';
import { Builder } from './geo.js';
import { world, heightAt, terrainAt, addSegment, addDeck, paintSurface, SURF } from './world.js';

import { pieces } from './surface.js';
export const landMat = pieces(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
const mat = landMat;
export const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

// ---------- ubicación ----------
// Muelle: s avanza mar adentro desde el final de Almirante Goñi, t va hacia el oriente
const M = { x: -290.9, z: -1068.2, dx: -.183, dz: -.983, top: 3.3, len: 78 };
const mp = (s, t) => [M.x + M.dx * s - M.dz * t, M.z + M.dz * s + M.dx * t];
const HEAD = { s0: 78, s1: 106, t0: -3, t1: 9 }, WING = { s0: 90, s1: 101, t0: -8, t1: -3 }, STAIR = { s0: 84, s1: 92, s2: 94, t0: 9, t1: 10.7 };
// Municipalidad: x local hacia el norte, z local hacia la calle Pinto
const C = { x: -488.5, z: -828.4, h: 1.741 }, cs = Math.cos(C.h), sn = Math.sin(C.h), mu = (x, z) => [C.x + x * cs + z * sn, C.z - x * sn + z * cs];
const YARD = [mu(-14.4, -8.5), mu(10.5, -8.5), mu(10.5, 14), mu(-14.4, 14)], GATE = -2.1;
let F = 0; // piso de la Municipalidad
// Plaza
const PLAZA = [[-168.5, -859], [-57, -877.2], [-51, -868], [-42.5, -806], [-94, -801], [-115.5, -805], [-121.5, -845], [-130, -847.5], [-141, -843.5], [-168.5, -848.5]];
const CHESS = [[-168.5, -859], [-59, -876.8], [-65, -860], [-89, -829.5], [-107, -838], [-112, -849], [-141, -852], [-168.5, -849]];
const GARDENS = [[[-64, -857], [-55, -860.5], [-51.5, -827], [-58, -823.5], [-77, -822], [-84, -832]], [[-117, -838], [-109.5, -836], [-105, -829], [-106, -818], [-114, -817]]];
const FOUNTAIN = [-107, -846], ARC = [-88.5, -825.7];
const SAILS = [mp(-40, -21), mp(-40, -8), mp(-10, -8), mp(-10, -21)];

/** Antes de levantar las casas: superficies, plataformas, muros y árboles nuevos. */
export function prepareLandmarks(trees, lamps) {
  // muelle
  const deck = (s0, s1, t0, t1, y0 = M.top, y1 = y0) => addDeck({ x: M.x, z: M.z, dx: M.dx, dz: M.dz, s0, s1, t0, t1, y0, y1, surf: SURF.walk });
  const wall = (s0, t0, s1, t1, top = M.top + 1) => addSegment(...mp(s0, t0), ...mp(s1, t1), -4, top, .08);
  deck(-1, 17, -2.4, 2.4, heightAt(...mp(-1, 0)) + .02, M.top); deck(17, 78, -2.4, 2.4); deck(HEAD.s0, HEAD.s1, HEAD.t0, HEAD.t1); deck(WING.s0, WING.s1, WING.t0, WING.t1);
  deck(STAIR.s0, STAIR.s1, STAIR.t0, STAIR.t1, -1.15, M.top); deck(STAIR.s1, STAIR.s2, STAIR.t0, STAIR.t1);
  wall(3, -2.4, 78, -2.4); wall(3, 2.4, 78, 2.4); wall(78, -2.4, 78, -3); wall(78, 2.4, 78, 9);
  wall(78, -3, 90, -3); wall(90, -3, 90, -8); wall(90, -8, 101, -8); wall(101, -8, 101, -3); wall(101, -3, 106, -3); wall(106, -3, 106, 9);
  wall(78, 9, 92, 9); wall(94, 9, 106, 9); wall(84, 10.7, 94, 10.7); wall(94, 9, 94, 10.7);
  wall(92.2, -7, 92.2, -4.2, M.top + 2.6); wall(97, -7, 97, -4.2, M.top + 2.6); wall(92.2, -7, 97, -7, M.top + 2.6); wall(92.2, -4.2, 97, -4.2, M.top + 2.6); // bodega
  for (const [s, t] of CRATES) wall(s - .5, t, s + .5, t, M.top + 1.1);
  wall(98.9, 6.5, 99.1, 6.5, M.top + 3);
  for (const s of [22, 40, 58, 76]) lamps.push(pierLamp(s, -2.1, 1)); lamps.push(pierLamp(104, 3, -1, true), pierLamp(80, 7, 1, true));
  paintSurface(p => inside(SAILS, p[0], p[1]), SAILS, SURF.path);
  for (const [x, z, i] of kiosks()) { const h = Math.atan2(M.dx, M.dz) + .785 + (i % 2) * Math.PI, c = Math.cos(h), n = Math.sin(h), at = (u, v) => [x + u * c + v * n, z - u * n + v * c], y = heightAt(x, z); for (const [p, q, r, t, up] of [[-1.7, -1.7, 1.75, -1.7, 3], [-1.7, -1.7, -1.7, .25, 3], [.1, 1.6, 1.7, 1.6, 1.2], [1.65, -.5, 1.65, 1.6, 1.2]]) addSegment(...at(p, q), ...at(r, t), y - 1, y + up, .1); }
  // plaza
  paintSurface(p => inside(PLAZA, p[0], p[1]), PLAZA, SURF.path);
  trees.push([-113, -835, 1.1], [-110, -828, .9], [-112, -821, 1.2], [-67, -851, 1], [-60, -848, 1.2], [-57, -838, 1], [-70, -838, .8], [-66, -827, 1.1], [-74, -828, .9], [-61, -856, .8], [-100, -811, .9], [-82, -812, .9]);
  for (const [x, z, h] of [[-150, -849.5, 3], [-124, -870, 0], [-96, -875, 0], [-68, -867, -2], [-101, -822, 1.2], [-76, -816, 3.1], [-54, -846, -1.6]]) lamps.push({ x, z, y: heightAt(x, z), h, fall: 0, dir: 0 });
  ring(...FOUNTAIN, 3.5, 12, 1.1); arc((a, b) => addSegment(...a, ...b, 8, heightAt(...ARC) + 3.6, .25), 5.6);
  for (const [x, z, h] of BENCHES) { const c = Math.cos(h) * .9, s = Math.sin(h) * .9; addSegment(x - c, z + s, x + c, z - s, 5, heightAt(x, z) + .85, .25); }
  // municipalidad
  F = -1e9; for (const p of [mu(-7.6, 7), mu(7.6, 7), mu(7.6, -7), mu(-7.6, -7)]) F = Math.max(F, heightAt(...p)); F += .75;
  paintSurface(p => inside(YARD, p[0], p[1]), YARD, SURF.path);
  const md = (x0, x1, z0, z1, y0, y1) => addDeck({ x: C.x, z: C.z, dx: sn, dz: cs, s0: z0, s1: z1, t0: -x1, t1: -x0, y0, y1, surf: SURF.path });
  md(-3, 4.2, 5.1, 7.9, F, F); md(-2.95, -1.25, 7.9, 10.1, F, heightAt(...mu(GATE, 10.1)));
  const mw = (x0, z0, x1, z1, top) => addSegment(...mu(x0, z0), ...mu(x1, z1), 6, top, .1), T = F + 7;
  mw(-7.65, -7.15, 7.65, -7.15, T); mw(7.65, -7.15, 7.65, 5.2, T); mw(7.65, 5.2, -2.65, 5.2, T); mw(-2.65, 5.2, -2.65, 7.15, T); mw(-2.65, 7.15, -7.65, 7.15, T); mw(-7.65, 7.15, -7.65, -7.15, T);
  mw(-1.25, 7.9, 4.2, 7.9, F + 1); mw(4.2, 5.2, 4.2, 7.9, F + 1); mw(-1.25, 7.9, -1.25, 10.1, F + .9); mw(-2.95, 7.2, -2.95, 10.1, F + .9);
  const y = F + .9; mw(-14.4, 14, GATE - .95, 14, y); mw(GATE + .95, 14, 10.5, 14, y); mw(-14.4, 14, -14.4, -8.5, y); mw(10.5, 14, 10.5, -8.5, y);
  trees.push([...mu(1.6, 10.8), .7], [...mu(9, 4), 1.35], [...mu(-11.5, 6), 1]);
}
const pierLamp = (s, t, face, side) => { const [x, z] = mp(s, t), h = side ? Math.atan2(M.dx * face, M.dz * face) : Math.atan2(-M.dz * face, M.dx * face); return { x, z, y: M.top, h, fall: 0, dir: 0 }; };
/** Centros de los módulos de artesanos, al costado del acceso al muelle */
const kiosks = () => { const o = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) o.push([...mp(-37 + i * 5, -18.8 + j * 4.3), o.length]); return o; };
const CRATES = [[82, -1.8], [83.4, -1.9], [88, 7.6], [98, -1.6], [103.5, 1.5], [104, 7.4]];
const BENCHES = [[-120, -855, .16], [-100, -858, .16], [-80, -868, .16], [-72, -845, -1.2], [-75, -833, -.8], [-103, -835, 1.6], [-96, -817, .1], [-84, -816, .1], [-145, -855.5, .16]];
function ring(x, z, r, n, up) { const y = heightAt(x, z); for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832; addSegment(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r, y - 2, y + up, .05); } }
/** Semicírculo abierto hacia el norte (el tablero de la plaza) */
function arc(fn, r, n = 8) { const P = []; for (let k = 0; k <= n; k++) { const a = -.15 + k / n * 3.44; P.push([ARC[0] + Math.cos(a) * r, ARC[1] + Math.sin(a) * r]); } for (let k = 0; k < n; k++) fn(P[k], P[k + 1], k); return P; }

// ---------- texturas ----------
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function flagTexture() {
  return canvasTex(192, 128, g => { g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 192, 64); g.fillStyle = '#c8202c'; g.fillRect(0, 64, 192, 64); g.fillStyle = '#1d3f8f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 7 : 18; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill(); });
}
const flags = [];
export function flag(group, x, y, z, tex, w = 1.8) {
  const g = new THREE.PlaneGeometry(w, w * .66, 10, 1).translate(w / 2, 0, 0), m = new THREE.Mesh(g, Object.assign(new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), { defines: { HOJA: 1 } }));
  m.position.set(x, y, z); m.castShadow = true; m.userData.base = g.attributes.position.array.slice(); m.userData.w = w; group.add(m); flags.push(m);
}

/** Suelo que sigue el terreno entre cuatro esquinas; uv de 0 a 1 (o repetido cada `rep` metros) */
export function ground(P, material, up, rep) {
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), w = len(P[0], P[1]), h = len(P[0], P[3]), nu = Math.ceil(w), nv = Math.ceil(h), pos = [], uvs = [], idx = [], mix = (a, b, t) => a + (b - a) * t;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, x = mix(mix(P[0][0], P[1][0], u), mix(P[3][0], P[2][0], u), v), z = mix(mix(P[0][1], P[1][1], u), mix(P[3][1], P[2][1], u), v); let y = terrainAt(x, z); for (const [q, r] of [[.8, 0], [-.8, 0], [0, .8], [0, -.8]]) y = Math.max(y, Math.min(y + .15, terrainAt(x + q, z + r))); pos.push(x, y + up, z); uvs.push(rep ? u * w / rep : u, rep ? v * h / rep : 1 - v); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]]; g.setIndex(idx); g.computeVertexNormals(); }
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 }); const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
}
export const noiseDots = (g, w, h, n) => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let k = 0; k < n; k++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.06)'; const q = 2 + r() * 9; g.fillRect(r() * w, r() * h, q, q); } };

// ---------- muelle ----------
function pier(group, night) {
  const b = new Builder(), H = Math.atan2(M.dx, M.dz), conc = 0x9d9a92, dark = 0x2c2f31, rail = 0xe0a51a;
  // en este marco: z local = s, x local = -t
  const fr = (s, t, y = 0) => b.frame(mp(s, t)[0], y, mp(s, t)[1], H), slab = (s0, s1, t0, t1, c = conc) => fr((s0 + s1) / 2, (t0 + t1) / 2).box(0, M.top - .45, 0, t1 - t0, .45, s1 - s0, c);
  const y0 = heightAt(...mp(-1, 0)), L = 18, tilt = Math.atan2(M.top - y0, L);
  fr(8, 0).box(0, (y0 + M.top) / 2 - .5, 0, 4.8, .48, Math.hypot(L, M.top - y0), conc, 0, -tilt);
  for (let s = 17; s < 78; s += 6.1) { slab(s, s + 6.06, -2.4, 2.4, s % 12 < 6 ? 0xa19e96 : 0x99968e); }
  slab(78, 106, -3, 9, 0x96938b); slab(90, 101, -8, -3, 0x8f8b82);
  for (const t of [-2.45, 2.45]) for (let s = 20; s < 78; s += 6.1) fr(s + 2.9, t).box(0, M.top - .75, 0, .25, .5, 6, dark);
  // pilotes y travesaños
  const pile = (s, t) => fr(s, t).cyl(0, -5, 0, .27, 5 + Math.min(M.top, y0 + (M.top - y0) * (s + 1) / 18) - .4, 0x26292b, .27, 10).cyl(0, -5, 0, .46, 5.6, 0x34373a, .46, 10);
  for (let s = 9; s < 78; s += 6.1) { for (const t of [-1.7, 1.7]) pile(s, t); fr(s, 0).box(0, M.top - (s < 16 ? 1.7 : 1), 0, 4.4, .5, .5, dark); if (s > 16) { for (const q of [-1, 1]) b.box(0, 1.5, 0, 3.9, .12, .12, dark, 0, 0, q * .45); for (const t of [-1.7, 1.7]) for (const q of [-1, 1]) if (s < 72) fr(s + 3.05, t).box(0, 1.5, 0, .11, .11, 6.2, dark, 0, q * .27); } }
  for (const t of [-2.55, 2.55]) for (let s = 18; s < 77.5; s += 2.3) fr(s + 1, t).box(0, M.top, 0, .34, .3, 1.6, 0xf1efe8); // bloques blancos del borde
  for (let s = 80; s <= 105; s += 6) for (let t = -2; t <= 8.2; t += 3.4) pile(s, t);
  for (const s of [91.5, 99.5]) for (const t of [-7.2, -4.5]) pile(s, t);
  for (let s = 80; s <= 105; s += 6) fr(s, 3).box(0, M.top - 1, 0, 11.6, .55, .5, dark);
  // barandas
  const fence = (s0, t0, s1, t1, yA = M.top, yB = yA) => {
    const [ax, az] = mp(s0, t0), [bx, bz] = mp(s1, t1), d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / 2)), h = Math.atan2(bx - ax, bz - az), tl = Math.atan2(yB - yA, d);
    for (let k = 0; k <= n; k++) { const q = k / n; b.frame(ax + (bx - ax) * q, yA + (yB - yA) * q, az + (bz - az) * q, h).box(0, 0, 0, .1, 1.02, .1, rail); }
    b.frame((ax + bx) / 2, (yA + yB) / 2, (az + bz) / 2, h); for (const y of [.36, .68, 1]) b.box(0, y, 0, .07, .07, Math.hypot(d, yB - yA), rail, 0, -tl);
  };
  const yr = s => y0 + (M.top - y0) * (s + 1) / 18;
  for (const t of [-2.3, 2.3]) { fence(3, t, 17, t, yr(3), M.top); fence(17, t, 78, t); }
  fence(78, -2.3, 78, -2.9); fence(78, 2.3, 78, 8.9); fence(78, -2.9, 90, -2.9); fence(90, -2.9, 90, -7.9); fence(90, -7.9, 101, -7.9); fence(101, -7.9, 101, -2.9); fence(101, -2.9, 106, -2.9); fence(106, -2.9, 106, 8.9); fence(78, 8.9, 92, 8.9); fence(94, 8.9, 106, 8.9);
  // escala desde el agua
  for (let k = 0; k < 16; k++) { const s = 84.25 + k * .5; fr(s, 9.85).box(0, -1.15 + (k + .5) * .278 - .12, 0, 1.65, .12, .5, 0x87837a); }
  slab(92, 94, 9, 10.7); fence(85, 10.6, 92, 10.6, -.6, M.top); fence(92, 10.6, 94, 10.6); fence(94, 9, 94, 10.6); for (const s of [85.5, 89.5, 93.4]) pile(s, 10.3);
  // neumáticos de defensa, bitas y faenas
  const tyre = new THREE.TorusGeometry(.42, .16, 6, 12);
  for (let s = 80; s < 106; s += 3.2) fr(s, -3.12).geo(tyre, 0x1d1d1f, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 1.9, 0));
  for (let t = -2; t < 9; t += 2.7) fr(106.15, t).geo(tyre, 0x1d1d1f, new THREE.Matrix4().makeTranslation(0, 1.9, 0));
  for (const [s, t] of [[80, -2.4], [87, -2.4], [104.6, -2.3], [105.2, 5], [97, 8.3], [82, 8.3]]) fr(s, t, M.top).cyl(0, 0, 0, .16, .4, 0x2a2c2e).cyl(0, .4, 0, .26, .12, 0x2a2c2e);
  CRATES.forEach(([s, t], i) => { for (let k = 0; k < 3; k++) fr(s, t, M.top).box(0, k * .34, 0, .75, .32, 1.05, [0x2f6fa5, 0xc8442e, 0xe0b030, 0x2f8a63][(i + k) % 4], k * .12); });
  fr(94.6, -5.6, M.top).box(0, 0, 0, 2.8, 2.35, 4.8, 0xd8d5cb).box(0, 2.35, 0, 3.3, .1, 5.4, 0x8a8f92, 0, 0, .06).box(-1.43, 0, .6, .06, 2, 1.1, 0x3c4a52).box(-1.43, 1, -1.3, .06, .8, 1.1, 0xe9e2d0);
  for (let k = 0; k < 7; k++) fr(86 + (k % 3) * 1.1, -1.4 + (k % 2) * .8, M.top).cyl(0, 0, 0, .55 - k * .03, .22 + (k % 3) * .12, [0x2c5f4a, 0x6b4a2c, 0x2d4d6b][k % 3], .3, 9); // redes
  fr(99, 6.5, M.top).cyl(0, 0, 0, .42, .7, 0xf0c312).box(0, .7, 0, .5, 2.4, .5, 0xf0c312).box(-1.5, 3.05, 0, 3.8, .32, .3, 0xf0c312, 0, 0, -.1).box(-.7, 1.9, 0, 1.9, .14, .14, 0x8b8f92, 0, 0, -.75).cyl(-3.2, 1.3, 0, .02, 2.1, 0x222222, .02, 4).box(-3.2, 1.1, 0, .2, .25, .2, 0x333333); // pescante
  // pelícanos sobre la baranda
  for (const [s, t, a] of [[30, 2.3, 1], [33, 2.3, 2], [51, -2.3, 4], [66, 2.3, .5], [105.9, 1, 3], [105.9, 3.4, 2.4], [96, 8.9, 1.2]]) { const [x, z] = mp(s, t); b.frame(x, M.top + 1.02, z, a).side([[-.42, .3], [-.2, .18], [.2, .2], [.28, .42], [-.1, .5]], .3, 0x6d6157, .06).cyl(0, 0, 0, .03, .2, 0x3a3530).box(0, .4, .26, .1, .42, .11, 0xe6dfcf, 0, .15).box(0, .78, .33, .13, .13, .17, 0xf0ead8).box(0, .7, .58, .07, .07, .42, 0xc79a56, 0, .35); }
  // armazón del muelle pesquero antiguo, sin cubierta
  const R = (s, t) => [-243 - .2 * s - -.98 * t, -1070 - .98 * s - .2 * t], hR = Math.atan2(-.2, -.98), rust = [0x5a3a2a, 0x6b4632, 0x4a342a];
  for (let s = 0; s <= 44; s += 4) { if (s === 36) continue; for (const t of [-1.7, 1.7]) { const [x, z] = R(s, t); b.frame(x, 0, z, hR).cyl(0, -5, 0, .17, 7.4 - (s > 36 ? 1.3 : 0), rust[(s / 4) % 3], .15, 6); addSegment(x - .1, z, x + .1, z, -4, 2.4, .15); }
    const [x, z] = R(s, 0); if (s < 40) b.frame(x, 0, z, hR).box(0, 2.2, 0, 3.8, .22, .22, rust[1]).box(0, .9, 0, 4, .1, .1, rust[2], 0, 0, .62).box(0, .9, 0, 4, .1, .1, rust[2], 0, 0, -.62); }
  for (const t of [-1.7, 1.7]) { const [x, z] = R(16, t); b.frame(x, 0, z, hR).box(0, 2.42, 0, .22, .24, 32, rust[0]); for (let s = 2; s < 32; s += 4) { const [u, w] = R(s, t); b.frame(u, 0, w, hR).box(0, 1.4, 0, .08, .08, 4.3, rust[2], 0, s % 8 < 4 ? .4 : -.4); } }
  // Pueblito de Artesanos: módulos de madera con techo blanco
  for (const [x, z, i] of kiosks()) { const y = heightAt(x, z), w1 = 0xb06a48, w2 = 0x9a563a, st = 0x6f777b; b.frame(x, y, z, H + .785 + (i % 2) * Math.PI);
    b.box(0, -.4, 0, 3.7, .46, 3.7, 0x2b2c2d).box(0, .06, -1.7, 3.5, 2.45, .08, 0xc58457).box(-1.7, .06, -.7, .08, 2.45, 1.9, 0xbb7a50).box(0, 2.5, 0, 4.2, .5, 4.2, w1).box(0, 3, 0, 4.24, .05, 4.24, 0xf4f1e8); for (const q of [2.62, 2.78]) b.box(0, q, 0, 4.23, .02, 4.23, w2);
    for (const [u, v] of [[-1.75, 1.75], [1.75, 1.75], [1.75, -1.75], [-1.75, -1.75], [0, 1.75]]) b.box(u, 0, v, .12, 2.5, .12, st); b.box(.9, .06, 1.6, 1.6, .6, .45, w2).box(.9, .66, 1.6, 1.6, .32, .4, 0x9fb7bd).box(1.6, .06, .4, .4, .6, 1.8, w2); for (let k = 0; k < 5; k++) b.box(-1.2 + k * .55, 1.2 + (k % 2) * .35, -1.6, .34, .3, .12, [0xd9b04a, 0x3c7f8a, 0xb83a2c, 0xe9e0cc, 0x5a7a3a][(k + i) % 5]); }
  const m = new THREE.Mesh(b.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
  group.add(ground(SAILS, new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, g => { g.fillStyle = '#b3a896'; g.fillRect(0, 0, 256, 256); noiseDots(g, 256, 256, 400); g.strokeStyle = 'rgba(70,55,40,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); }) }), .06, 2));
  group.children.at(-1).material.map.wrapS = group.children.at(-1).material.map.wrapT = THREE.RepeatWrapping;
}

// ---------- plaza ----------
let water;
function plaza(group, night) {
  // el pasto y los senderos del modelo original quedan debajo del piso nuevo
  for (const n of ['land', 'paths']) { const p = world.meshes[n].geometry.attributes.position; for (let i = 0; i < p.count; i++) if (inside(PLAZA, p.getX(i), p.getZ(i))) p.setY(i, p.getY(i) - .45); p.needsUpdate = true; }
  const X = -170, Z = -880, w = 130, h = 82, k = 15, px = ([x, z]) => [(x - X) * k, (z - Z) * k];
  const tex = canvasTex(w * k, h * k, g => {
    const path = P => { g.beginPath(); P.forEach(p => g.lineTo(...px(p))); g.closePath(); };
    g.fillStyle = '#c4ab97'; g.fillRect(0, 0, w * k, h * k);
    g.strokeStyle = 'rgba(80,55,40,.22)'; g.lineWidth = 1.5; const ux = .987, uz = -.163; // ejes de la calle
    const grid = (step) => { for (let q = -220; q < 220; q += step) for (const [a, c] of [[ux, uz], [-uz, ux]]) { const ox = -100 - c * q, oz = -840 + a * q; g.beginPath(); g.moveTo(...px([ox - a * 160, oz - c * 160])); g.lineTo(...px([ox + a * 160, oz + c * 160])); g.stroke(); } };
    grid(1.5);
    // paseo de arena hacia el sur
    g.fillStyle = '#d8bf98'; path([[-116, -816], [-94, -820], [-60, -821], [-60, -800], [-116, -800]]); g.fill();
    // tablero azul y blanco
    g.save(); path(CHESS); g.clip(); g.fillStyle = '#5f86ad'; g.fillRect(0, 0, w * k, h * k); const S = 7.3 / 2;
    for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) if (i % 2 === 0 && j % 2 === 0) { const cx = -89.5 + (ux * i - uz * j) * S, cz = -864.6 + (uz * i + ux * j) * S; { g.fillStyle = (i * 7 + j * 3) % 5 ? '#d9e8ee' : '#c6dbe6'; g.beginPath(); for (const [p, q] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) g.lineTo(...px([cx + (ux * p - uz * q) * S, cz + (uz * p + ux * q) * S])); g.fill(); } }
    g.strokeStyle = 'rgba(30,50,75,.2)'; grid(1.82); g.restore();
    g.strokeStyle = '#efe6d6'; g.lineWidth = .35 * k; path(CHESS); g.stroke();
    // jardines y senderos curvos
    for (const P of GARDENS) { g.fillStyle = '#5d7040'; path(P); g.fill(); g.strokeStyle = '#e4d9c6'; g.lineWidth = .4 * k; g.stroke(); }
    g.save(); path(GARDENS[0]); g.clip(); g.strokeStyle = '#bfb2a2'; for (const [r, q] of [[17, 2.6], [25.5, 1.8]]) { g.lineWidth = q * k; g.beginPath(); g.arc(...px([-84, -840]), r * k, -1.2, 1.6); g.stroke(); } g.restore();
    g.fillStyle = '#eee7da'; g.beginPath(); g.arc(...px(ARC), 6.6 * k, -.15, 3.29); g.fill(); g.fillStyle = '#d9c9b4'; g.beginPath(); g.arc(...px(FOUNTAIN), 4.6 * k, 0, 7); g.fill();
    noiseDots(g, w * k, h * k, 9000);
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; path(PLAZA); g.fill(); g.globalCompositeOperation = 'source-over';
  });
  group.add(ground([[X, Z], [X + w, Z], [X + w, Z + h], [X, Z + h]], new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5 }), .07));
  const b = new Builder(), white = 0xf1ece0;
  // pileta
  { const [x, z] = FOUNTAIN, y = heightAt(x, z); b.frame(x, y, z); const ringG = new THREE.LatheGeometry([[3.5, -.6], [3.5, .5], [3.62, .5], [3.62, .62], [3.1, .62], [3.1, .1]].map(p => new THREE.Vector2(...p)), 28); b.geo(ringG, 0x4c5a66).cyl(0, 0, 0, .55, 1.1, white, .4, 12).cyl(0, 1.1, 0, .35, .3, white, 1.5, 20).cyl(0, 1.4, 0, .22, .7, white, .16, 10).cyl(0, 2.1, 0, .2, .18, white, .7, 16);
    water = new THREE.Group(); const wm = new THREE.MeshLambertMaterial({ color: 0x4fa3bd, transparent: true, opacity: .85 }), jm = new THREE.MeshLambertMaterial({ color: 0xe8f6fa, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide });
    const disc = (r, h2) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), wm); m.position.y = h2; water.add(m); }; disc(3.12, .45); disc(1.4, 1.38);
    for (const [r0, r1, hh, yy] of [[.72, .95, .95, 1.4], [1.5, 1.8, 1, .42], [.05, .28, .8, 2.25]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, hh, 24, 1, true), jm); m.position.y = yy + hh / 2; m.userData.jet = true; water.add(m); }
    water.position.set(x, y, z); group.add(water); }
  // semicírculo de columnas al sur del tablero
  { const y = heightAt(...ARC), P = arc(() => { }, 5.6); P.forEach(([x, z]) => b.frame(x, y, z).box(0, -.4, 0, .8, .75, .8, 0xd8cdb9).cyl(0, .35, 0, .24, 2.75, white, .2, 10).box(0, 3.1, 0, .6, .16, .6, white));
    for (let i = 0; i < P.length - 1; i++) { const [x1, z1] = P[i], [x2, z2] = P[i + 1]; b.frame((x1 + x2) / 2, y, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1)).box(0, 3.26, 0, .55, .38, Math.hypot(x2 - x1, z2 - z1) + .3, white).box(0, -.3, 0, .45, .75, Math.hypot(x2 - x1, z2 - z1), 0xe2d8c6); }
    b.frame(ARC[0], y, ARC[1] + 2).box(0, -.3, 0, 1.6, .7, 1.6, 0xb9ab96).cyl(0, .4, 0, .06, 8.6, 0xd8dadb, .04, 8); addSegment(ARC[0] - .7, ARC[1] + 2, ARC[0] + .7, ARC[1] + 2, y - 1, y + 2, .6); flag(group, ARC[0], y + 8.2, ARC[1] + 2, flagTexture(), 2.6); }
  for (const [x, z, r] of BENCHES) { b.frame(x, heightAt(x, z), z, r).box(0, .42, 0, 1.8, .07, .5, 0x8a5a34).box(0, .55, -.24, 1.8, .42, .06, 0x8a5a34, 0, -.15); for (const q of [-.7, .7]) b.box(q, -.1, 0, .1, .55, .45, 0x33383b); }
  // toldo azul junto a Borgoño
  { const A = [-53.5, -859], B = [-48.8, -827], n = 7, hh = Math.atan2(B[0] - A[0], B[1] - A[1]), d = Math.hypot(B[0] - A[0], B[1] - A[1]) / n;
    for (let i = 0; i <= n; i++) { const x = A[0] + (B[0] - A[0]) * i / n, z = A[1] + (B[1] - A[1]) * i / n; b.frame(x, heightAt(x, z), z, hh); for (const q of [-1.35, 1.35]) b.cyl(q, -.3, 0, .06, 3.2, 0xdfe3e5, .06, 6); if (i < n) { b.frame(x + (B[0] - A[0]) / n / 2, heightAt(x, z), z + (B[1] - A[1]) / n / 2, hh); b.box(-.75, 2.95, 0, 1.6, .05, d - .12, 0x2f5fb0, 0, 0, .16).box(.75, 2.95, 0, 1.6, .05, d - .12, 0x3a6cc0, 0, 0, -.16); } } }
  const m = new THREE.Mesh(b.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
}

// ---------- municipalidad ----------
function townhall(group, night) {
  const b = new Builder(), g = new Builder(), W = 0xece7d8, R = 0xa07f5a, RF = 0xb97f6b, E = 7, y0 = F;
  b.frame(C.x, y0, C.z, C.h); g.frame(C.x, y0, C.z, C.h);
  const ground0 = Math.min(...[[-14, 14], [10, 14], [10, -8], [-14, -8]].map(p => heightAt(...mu(...p)))) - y0 - .4;
  /** Muro de tinglado entre dos puntos; nx, nz apunta hacia afuera */
  const wall = (x0, z0, x1, z1, nx, nz) => {
    const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = nz ? 0 : Math.PI / 2, at = (y, h, out, len, c, off = 0) => b.box(cx + nx * out + (nz ? off : 0), y, cz + nz * out + (nz ? 0 : off), len, h, .06, c, ry);
    at(0, E, -.03, L, 0xb3b0a6); for (let y = .04; y < E - .05; y += .218) at(y, .192, .02, L, W);
    at(ground0, -ground0, 0, L, 0x8c8378); at(-.12, .2, .06, L + .1, R); at(3.05, .14, .06, L, R); at(3.92, .14, .06, L, R); at(E - .32, .32, .06, L, R);
    for (const q of [-1, 1]) at(0, E, .06, .18, R, q * (L / 2 - .09));
    return { x0, z0, L, nx, nz, cx, cz, ry, at };
  };
  const win = (w, off, y, ww, hh, door) => {
    w.at(y - .1, hh + .22, .08, ww + .26, R, off); if (y > 3.5) for (const q of [-1, 1]) w.at(3.19, .73, .07, .12, R, off + q * (ww / 2 + .06));
    const o = .115, put = (B, yy, h, l, c, d, ex) => B.box(w.cx + w.nx * ex + (w.nz ? off + d : 0), yy, w.cz + w.nz * ex + (w.nz ? 0 : off + d), l, h, .05, c, w.ry);
    if (door) { put(b, y, hh * .8, ww, door === 1 ? 0xa06a34 : 0x7c2f20, 0, o); put(g, y + hh * .84, hh * .15, ww, 0xaeb6b2, 0, o); if (door === 1) for (const q of [-1, 1]) for (const k of [.1, .45]) put(b, y + hh * k, hh * .27, ww * .34, 0x855322, q * ww * .24, o + .02); return; }
    put(g, y, hh, ww, 0xcfcab8, 0, o); put(b, y, hh, .06, R, 0, o + .03); for (const k of [.36, .72]) put(b, y + hh * k, .06, ww, R, 0, o + .03);
  };
  // cuerpo con frontón (sur) y cuerpo largo (norte)
  const A = wall(-7.65, 7.15, -2.65, 7.15, 0, 1), Bf = wall(-2.65, 5.2, 7.65, 5.2, 0, 1), S = wall(-7.65, -7.15, -7.65, 7.15, -1, 0), N = wall(7.65, -7.15, 7.65, 5.2, 1, 0), K = wall(-7.65, -7.15, 7.65, -7.15, 0, -1); wall(-2.65, 5.2, -2.65, 7.15, 1, 0);
  win(A, 0, 4.1, 1.1, 2.3); win(A, -.1, .75, 1.6, 1.75);
  win(Bf, -3.55, 4.1, .85, 2.2); win(Bf, -1.9, 3.95, 1.35, 2.6, 1); win(Bf, -.25, 4.1, .85, 2.2); win(Bf, 2.95, 4.1, 1.3, 2.3); win(Bf, 3.3, .75, 1.3, 1.75);
  win(Bf, -1.9, .02, 1.5, 2.6, 2); for (const q of [-3.6, -.2]) { win(Bf, q, .3, .9, 2.2); }
  for (const q of [-4.6, 0, 4.6]) { win(S, q, 4.1, 1.1, 2.1); win(S, q, .75, 1.1, 1.7); win(K, q, 4.1, 1.1, 2.1); win(K, q, .75, 1.1, 1.7); } for (const q of [-3.4, 3.4]) { win(N, q, 4.1, 1.1, 2.1); win(N, q, .75, 1.1, 1.7); }
  // techos
  const ax = -5.15, aw = 3.15, ap = 2.05, zf = 8, zb = -7.8, bz = -.975, bd = 6.85, bp = 2.95, x1 = 8.4;
  b.poly([[ax + aw, E - .12, zf], [ax + aw, E - .12, zb], [ax, E + ap, zb], [ax, E + ap, zf]], RF).poly([[ax - aw, E - .12, zb], [ax - aw, E - .12, zf], [ax, E + ap, zf], [ax, E + ap, zb]], RF);
  b.poly([[ax, E - .12, bz + bd], [x1, E - .12, bz + bd], [x1, E + bp, bz], [ax, E + bp, bz]], 0xc08a76).poly([[x1, E - .12, bz - bd], [ax, E - .12, bz - bd], [ax, E + bp, bz], [x1, E + bp, bz]], 0xc08a76);
  b.poly([[7.65, E - .1, 5.2], [7.65, E - .1, -7.15], [7.65, E + bp - .15, bz]], W); b.poly([[ax, E - .12, bz - bd], [ax, E - .12, bz + bd], [ax, E + bp, bz]], RF);
  for (const z of [7.15, -7.15]) b.poly([[-7.65, E - .1, z], [-2.65, E - .1, z], [ax, E + ap - .2, z]], W);
  for (let k = 1; k < 7; k++) { const hw = 2.45 * (1 - k / 7.5); b.box(ax, E + k * .25 - .1, 7.17, hw * 2, .03, .03, 0xb3b0a6); }
  // aleros, encaje y tijeral del frontón
  const al = Math.atan2(ap + .12, aw), rl = Math.hypot(aw, ap + .12);
  for (const q of [-1, 1]) { b.box(ax + q * aw / 2, E + ap / 2 - .26, zf, rl + .1, .3, .09, R, 0, 0, -q * al); for (let k = 0; k < 8; k++) { const t = (k + .5) / 8; b.box(ax + q * aw * t, E + ap - (ap + .12) * t + .06, zf, .16, .24, .07, R, 0, 0, -q * al); } b.box(ax + q * 1.0, E + .72, zf - .02, 2.1, .12, .09, R, 0, 0, -q * .3); }
  b.box(ax, E + .55, zf, .13, 1.75, .13, R).box(ax, E + .02, zf - .4, 5.4, .14, .7, R);
  b.box((ax + aw + x1) / 2, E - .36, bz + bd, x1 - ax - aw, .28, .08, R); for (let x = -1.8; x < 8.3; x += .26) b.box(x, E - .52, bz + bd, .13, .2, .05, R);
  { const l2 = Math.hypot(bd, bp + .12), a2 = Math.atan2(bp + .12, bd); for (const q of [-1, 1]) b.box(x1, E + bp / 2 - .22, bz + q * bd / 2, .08, .28, l2, R, 0, q * a2); }
  // portal con balcón
  const px0 = -3, px1 = 4.2, pz = 7.9, pc = (px0 + px1) / 2; b.box(pc, -.2, (5.2 + pz) / 2, px1 - px0, .2, pz - 5.2, 0x7a5638); b.box(pc, ground0, pz - .1, px1 - px0, -ground0 - .2, .06, 0xd9d3c6);
  b.box(pc, 3.15, 6.65, px1 - px0 + .7, .16, 3.3, R).box(pc, 3.31, 6.6, px1 - px0 + .3, .14, 2.9, 0x7a4a22);
  for (const x of [-1.05, .75, 2.45, 4.0]) b.cyl(x, 0, pz - .15, .11, 2.85, R, .09, 10).box(x, 0, pz - .15, .3, .3, .3, R).cyl(x, 2.85, pz - .15, .1, .3, R, .24, 10); b.cyl(-2.85, 0, pz - .15, .11, 2.85, R, .09, 10).cyl(-2.85, 2.85, pz - .15, .1, .3, R, .24, 10);
  const cross = (xa, za, xb, zb2, y) => { const L = Math.hypot(xb - xa, zb2 - za), n = Math.max(1, Math.round(L / 1.1)), alongX = Math.abs(xb - xa) > .1, ry = alongX ? 0 : Math.PI / 2, d = Math.atan2(.7, L / n), dl = Math.hypot(.7, L / n);
    for (let k = 0; k <= n; k++) b.box(xa + (xb - xa) * k / n, y, za + (zb2 - za) * k / n, .09, .95, .09, R); for (const yy of [.08, .88]) b.box((xa + xb) / 2, y + yy, (za + zb2) / 2, L, .07, .07, R, ry);
    for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = xa + (xb - xa) * t, z = za + (zb2 - za) * t; for (const q of [-1, 1]) alongX ? b.box(x, y + .47, z, dl, .04, .04, 0xb8894a, 0, 0, q * d) : b.box(x, y + .47, z, .04, .04, dl, 0xb8894a, 0, q * d); } };
  cross(-2.5, 7.95, 4.3, 7.95, 3.45); cross(4.3, 5.4, 4.3, 7.95, 3.45); cross(-1.2, pz - .05, 4.1, pz - .05, 0); cross(4.15, 5.3, 4.15, pz, 0);
  { const yb = heightAt(...mu(GATE, 10.1)) - y0; for (let k = 0; k < 6; k++) b.box(GATE, yb * (k + .5) / 6 - .16, 7.9 + (k + .5) * .367, 1.7, .16, .37, 0x8a6a4c); for (const q of [-.85, .85]) { b.box(GATE + q, yb / 2 + .85, 9, .07, .07, 2.45, R, 0, Math.atan2(-yb, 2.2)); b.box(GATE + q, yb - .1, 10.05, .1, 1, .1, R); } }
  // reja: zócalo blanco, pilares con punta y barras ocre
  const fence = (xa, za, xb, zb2) => { const L = Math.hypot(xb - xa, zb2 - za), n = Math.max(1, Math.round(L / 4.4)), ry = Math.abs(xb - xa) > .1 ? 0 : Math.PI / 2, y = t => heightAt(...mu(xa + (xb - xa) * t, za + (zb2 - za) * t)) - y0;
    for (let k = 0; k <= n; k++) { const t = k / n, yy = y(t), x = xa + (xb - xa) * t, z = za + (zb2 - za) * t; b.box(x, yy - .4, z, .42, 2.2, .42, 0xf5efdd).geo(new THREE.ConeGeometry(.32, .26, 4).rotateY(Math.PI / 4), 0xf5efdd, new THREE.Matrix4().makeTranslation(x, yy + 1.93, z)); }
    for (let k = 0; k < n; k++) { const t = (k + .5) / n, yy = y(t), x = xa + (xb - xa) * t, z = za + (zb2 - za) * t, l = L / n; b.box(x, yy - .5, z, l, 1.25, .24, 0x855a45, ry); for (const q of [.9, 1.5]) b.box(x, yy + q, z, l, .05, .05, 0x84664a, ry); const m = Math.round(l / .2); for (let j = 1; j < m; j++) { const u = t + (j / m - .5) / n; b.box(xa + (xb - xa) * u, yy + .75, za + (zb2 - za) * u, .035, .95, .035, 0x84664a); } } };
  fence(-14.4, 14, GATE - 1.1, 14); fence(GATE + 1.1, 14, 10.5, 14); fence(-14.4, 14, -14.4, -8.5); fence(10.5, 14, 10.5, -8.5);
  { const yy = heightAt(...mu(GATE, 14)) - y0; for (let k = 0; k < 8; k++) b.box(GATE - .9, yy + .1, 13.9 - k * .2, .04, 1.55, .04, 0x6b3a20); b.box(GATE - .9, yy + 1.5, 13.2, .05, .06, 1.5, 0x6b3a20).box(GATE - .9, yy + .3, 13.2, .05, .06, 1.5, 0x6b3a20); }
  // araucaria del antejardín
  { const X = 5.6, Z = 10.4, yy = heightAt(...mu(X, Z)) - y0; b.cyl(X, yy - .2, Z, .16, 8.4, 0x5e4a38, .04, 8); for (let k = 0; k < 9; k++) { const r = 2.5 - k * .25, y = yy + 1.3 + k * .78; for (let j = 0; j < 7; j++) { const q = j / 7 * 6.283 + k * .5, c = Math.cos(q), d = Math.sin(q); b.box(X + c * r / 2, y, Z - d * r / 2, r, .09, .3, j % 2 ? 0x3f6640 : 0x4c7549, q, 0, .16).box(X + c * r * .8, y + .12, Z - d * r * .8, r * .4, .16, .55, 0x44703f, q, 0, .3); } } }
  // mástil y antenas
  { const yy = heightAt(...mu(-4.4, 9.6)) - y0; b.cyl(-4.4, yy, 9.6, .05, 6.6, 0xe4e4e0, .035, 8); const [fx, fz] = mu(-4.4, 9.6); flag(group, fx, y0 + yy + 6, fz, flagTexture(), 1.7); }
  b.cyl(ax, E + ap, zf - .3, .035, 3.2, 0xcfd2d3, .02, 5).cyl(x1 - .3, E + bp, bz, .035, 3, 0xcfd2d3, .02, 5).cyl(1.2, E + bp, bz, .04, 1.5, 0xcfd2d3, .03, 5).box(1.2, E + bp + 1.3, bz, 1.6, .03, .03, 0xcfd2d3); for (let k = 0; k < 6; k++) b.box(.5 + k * .28, E + bp + 1.3, bz, .02, .02, .7, 0xcfd2d3);
  const m = new THREE.Mesh(b.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); const gm = new THREE.Mesh(g.build(), night); gm.matrixAutoUpdate = false; group.add(gm);
  // letrero de madera bajo el balcón
  const st = canvasTex(384, 160, c => { c.fillStyle = '#5b3d1f'; c.fillRect(0, 0, 384, 160); c.strokeStyle = '#d9b45a'; c.lineWidth = 6; c.strokeRect(8, 8, 368, 144); c.fillStyle = '#f0dba0'; c.textAlign = 'center'; c.font = '700 34px Georgia, serif'; c.fillText('ILUSTRE', 192, 52); c.fillText('MUNICIPALIDAD', 192, 92); c.fillText('DE MEJILLONES', 192, 132); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .62), new THREE.MeshLambertMaterial({ map: st })), [sx, sz] = mu(-.4, 8.36); s.position.set(sx, y0 + 3.28, sz); s.rotation.y = C.h; group.add(s);
  // patio: sendero de pastelones y jardín
  group.add(ground(YARD, new THREE.MeshLambertMaterial({ map: canvasTex(512, 512, c => { c.fillStyle = '#b59f7e'; c.fillRect(0, 0, 512, 512); const q = (x, z) => [(x + 14.4) / 24.9 * 512, (z + 8.5) / 22.5 * 512]; c.fillStyle = '#6b7a45'; for (const [a, d, e, f] of [[-13.4, 10.2, -4, 13], [0, 10.4, 9.6, 13], [8.4, -7, 10, 10], [-13.4, -7, -10, 9]]) { const p = q(a, d), r = q(e, f); c.fillRect(p[0], p[1], r[0] - p[0], r[1] - p[1]); } c.fillStyle = '#cfc3ae'; { const p = q(GATE - 1, 9.8), r = q(GATE + 1, 14); c.fillRect(p[0], p[1], r[0] - p[0], r[1] - p[1]); } noiseDots(c, 512, 512, 900); }) }), .05));
}

export function buildLandmarks(night) {
  const group = new THREE.Group(); pier(group, night); plaza(group, night); townhall(group, night);
  return group;
}
export function updateLandmarks(t) {
  for (const f of flags) { const p = f.geometry.attributes.position, o = f.userData.base; for (let i = 0; i < p.count; i++) { const x = o[i * 3] / f.userData.w; p.setZ(i, Math.sin(x * 7 - t * 6) * .13 * x); p.setY(i, o[i * 3 + 1] - x * x * .12 + Math.sin(x * 5 - t * 5) * .03 * x); } p.needsUpdate = true; }
  if (water) for (const m of water.children) if (m.userData.jet) { const s = 1 + Math.sin(t * 13 + m.position.y) * .04; m.scale.set(s, 1, s); m.rotation.y = t * 1.5; }
}
export const townhallPlan = () => [mu(-7.65, -7.15), mu(7.65, -7.15), mu(7.65, 5.2), mu(-2.65, 5.2), mu(-2.65, 7.15), mu(-7.65, 7.15)];
