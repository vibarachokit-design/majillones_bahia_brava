// Edificios patrimoniales de Mejillones, hechos según fotos: Capitanía, Museo, Casona, Estación, Iglesia, locomotora y paseo Andalicán
import * as THREE from 'three';
import { Builder } from './geo.js';
import { heightAt, surfaceAt, addSegment, paintSurface, SURF } from './world.js';
import { canvasTex, flag, flagTexture, ground, noiseDots, inside, landMat as mat } from './landmarks.js';

/** Eje local de un sitio: +z sale de la fachada, +x va a la derecha de quien la mira */
export function site(x, z, h) { const c = Math.cos(h), s = Math.sin(h); return { x, z, h, p: (a, b) => [x + a * c + b * s, z - a * s + b * c], F: 0, lo: 0 }; } // function: barrio.js la usa antes de que este módulo termine de cargar
export const CAP = site(-504, -1014.6, 1.711), MUS = site(-487.6, -889.3, 1.6946), IGL = site(428.75, -935.7, -2.973), EST = site(-333.6, -700.6, 2.9687), CAS = site(-361.2, -802.6, -2.979), LOC = site(-333.9, -806, -2.991);
const PLAN = {
  CAP: [[17.1, -19.5], [9.3, -19.5], [9.3, -17.3], [0, -17.3], [0, -14], [-4.4, -14], [-4.4, -5.5], [0, -5.5], [0, 0], [12.2, 0], [12.2, -8.9], [17.1, -8.9]],
  MUS: [[0, 0], [6.7, 0], [6.7, -4.8], [17.7, -4.8], [17.7, 0], [24.3, 0], [24.3, -38.4], [0, -38.4]], COURT: [[6.7, -19], [17.7, -19], [17.7, -32.5], [6.7, -32.5]],
  IGL: [[-6.5, 0], [6.5, 0], [6.5, -36.3], [-6.5, -36.3]], CURA: [[6.5, -1], [22, -1], [22, -7], [6.5, -7]],
  EST: [[-18.9, 0], [18.9, 0], [18.9, -9], [-18.9, -9]],
  CAS1: [[-7.5, 1.2], [-7.5, 6.3], [0, 6.3], [2.6, 3.9], [2.6, 1.2]], CAS2: [[-5, -7.5], [-5, 1.2], [6.8, 1.2], [6.8, -7.5]],
};
const PASEO = { x: 340, z: -681, dx: .986, dz: -.166, len: 304 }, pa = (s, t = 0) => [PASEO.x + PASEO.dx * s - PASEO.dz * t, PASEO.z + PASEO.dz * s + PASEO.dx * t];
const items = [], runs = [];

export const PLAQUES = [
  [...CAP.p(2.4, 6), 'Capitanía de Puerto. Se levantó hacia 1910 frente a la bahía; su diseño se atribuye al arquitecto Leonello Botacci.'],
  [...MUS.p(12, 3.4), 'Museo Histórico Raúl Mavrakis. Edificio de Aduana de 1909, entero de pino oregón. Es museo desde 1997.'],
  [...IGL.p(0, 4.2), 'Iglesia Corazón de María. Es de 1907 y de pino oregón, obra de Onofre Montané.'],
  [...EST.p(3, 1.6), 'Estación de Ferrocarril, 1906. Repite el modelo que la empresa usó en sus estaciones de la pampa.'],
  [...CAS.p(4.4, 10.2), 'Casona de la ex Subdelegación, 1909. Abajo funcionaba el juzgado y arriba vivía el juez.'],
  [...LOC.p(3.4, 3), 'Locomotora del Ferrocarril de Antofagasta a Bolivia (FCAB), reconstruida en Mejillones en 1926.'],
  [-486, -813.2, 'Municipalidad. Fue la casa del Teniente de Aduana, del arquitecto Luis Jacob. Es sede de la alcaldía desde 1990.'],
  [-131, -853, 'Mejillones fue la frontera norte de Chile desde 1842, por el guano. El poblado nació tras otro hallazgo, en 1862.'],
  [-288.5, -1062, 'A 15 km al poniente está Punta Angamos. Allí fue capturado el monitor Huáscar el 8 de octubre de 1879.'],
].map(([x, z, t]) => ({ x, z, t, on: false }));

/** Muestra la placa cuando el jugador se acerca a pie, fuera de las misiones */
export function plaqueStep(G) { if (G.story.run) return; for (const p of PLAQUES) { const d = Math.hypot(p.x - G.focus.x, p.z - G.focus.z); if (d > 12) p.on = false; else if (d < 4.5 && !p.on && !G.car) { p.on = true; G.hud.help(p.t, 10); } } }

function level(S, plans, up) { let hi = -1e9, lo = 1e9; for (const P of plans) for (const q of P) { const y = heightAt(...S.p(...q)); hi = Math.max(hi, y); lo = Math.min(lo, y); } S.F = hi + up; S.lo = lo - S.F - .5; }
function solid(S, P, top) { P.forEach((a, i) => addSegment(...S.p(...a), ...S.p(...P[(i + 1) % P.length]), S.F + S.lo, S.F + top, .1)); }
const block = (S, x0, z0, x1, z1, top, th = .1) => addSegment(...S.p(x0, z0), ...S.p(x1, z1), S.F + S.lo, S.F + top, th);

export function prepareHeritage(trees, lamps) {
  level(CAP, [PLAN.CAP], .35); { const d = 5.2 - CAP.F; CAP.F += d; CAP.lo -= d; } // piso a la altura de la explanada
  solid(CAP, PLAN.CAP, 8); block(CAP, 8.2, 5, 9.2, 5, 1.8, .4);
  level(MUS, [PLAN.MUS], .3); solid(MUS, PLAN.MUS, 5); solid(MUS, PLAN.COURT, 5); block(MUS, 6.7, -.1, 11, -.1, 1); block(MUS, 13.2, -.1, 17.7, -.1, 1);
  level(IGL, [PLAN.IGL, PLAN.CURA], .3); solid(IGL, PLAN.IGL, 9); solid(IGL, PLAN.CURA, 4);
  level(EST, [PLAN.EST], .05); solid(EST, PLAN.EST, 5.2); for (let x = -17; x <= 18; x += 5) block(EST, x - .05, -12, x + .05, -12, 3);
  level(CAS, [PLAN.CAS1, PLAN.CAS2, [[9, 9], [-9, 9]]], .3); solid(CAS, PLAN.CAS1, 5); solid(CAS, PLAN.CAS2, 9);
  for (const [a, b, c, d] of CASFENCE) block(CAS, a, b, c, d, 1.4);
  for (const x of [-1.2, 1.2]) addSegment(...LOC.p(x, -4.6), ...LOC.p(x, 4.8), 8, 14.5, .25); for (const z of [-4.8, 5]) addSegment(...LOC.p(-1.2, z), ...LOC.p(1.2, z), 8, 14.5, .25);
  const pad = [LOC.p(-4, -13), LOC.p(4, -13), LOC.p(4, 11), LOC.p(-4, 11)]; paintSurface(p => inside(pad, p[0], p[1]), pad, SURF.path);
  trees.push([...MUS.p(15.4, -2.4), 1.2]);
  // paseo Andalicán: tramos del bandejón que no cruzan calles
  let from = null; for (let s = 0; s <= PASEO.len; s++) { const ok = [-3, 0, 3].every(q => surfaceAt(...pa(s + q)) !== SURF.road); if (ok && from === null) from = s; if ((!ok || s === PASEO.len) && from !== null) { if (s - from > 14) runs.push([from, s - 1]); from = null; } }
  let n = 0; for (const [a, b] of runs) { const P = [pa(a, -2.1), pa(b, -2.1), pa(b, 2.1), pa(a, 2.1)]; paintSurface(p => inside(P, p[0], p[1]), P, SURF.path);
    for (let s = a + 4; s < b - 3; s += 10) { const k = n++ % 4, kind = k % 2 ? 'palm' : k === 2 && n % 8 > 4 ? 'play' : 'bird'; items.push({ s, kind, n }); const [x, z] = pa(s); if (kind === 'bird') addSegment(x - .1, z, x + .1, z, heightAt(x, z) - 2, heightAt(x, z) + 1.6, .5); else if (kind === 'palm') trees.push([x, z, .85]); else addSegment(...pa(s - 1.4), ...pa(s + 1.4), heightAt(x, z) - 2, heightAt(x, z) + 1, .15); } }
}
const CASFENCE = [[-9, 9, 3.2, 9], [5.6, 9, 9, 9], [-9, 9, -9, -9]];

// ---------- piezas de arquitectura en ejes locales ----------
export class Arch {
  constructor(S, night) { this.S = S; this.b = new Builder().frame(S.x, S.F, S.z, S.h); this.g = new Builder().frame(S.x, S.F, S.z, S.h); this.night = night; }
  /** Muros de una planta; devuelve cada cara con funciones para colgarle cosas (off crece hacia la derecha vista desde afuera) */
  walls(P, y0, y1, col, { gap = .2, low = null, corner = null } = {}) {
    let A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); const sg = Math.sign(A), { b } = this, dark = new THREE.Color(col).multiplyScalar(.62).getHex();
    return P.map((p, i) => {
      const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / L * sg, nz = -(q[0] - p[0]) / L * sg, tx = nz, tz = -nx, cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2, ry = Math.atan2(-tz, tx);
      const put = (B, off, y, w, h, c, out = .06, t = .07) => B.box(cx + tx * off + nx * out, y, cz + tz * off + nz * out, w, h, t, c, ry), f = { L, put: (...a) => put(b, ...a), glass: (...a) => put(this.g, ...a) };
      put(b, 0, y0, L, y1 - y0, dark, -.03, .06); if (gap) for (let y = y0 + .02; y < y1 - .05; y += gap) put(b, 0, y, L, Math.min(gap * .87, y1 - y), col, .02, .05); else put(b, 0, y0, L, y1 - y0, col, .02, .05);
      if (low !== null && y0 <= 0) put(b, 0, this.S.lo, L + .06, -this.S.lo + .15, low, .05, .12);
      if (corner !== null) for (const s of [-1, 1]) put(b, s * (L / 2 - .08), y0, .2, y1 - y0, corner, .06, .08);
      return f;
    });
  }
  win(f, off, y, w, h, trim, { bars = 0, sill = true, glass = 0x33424c } = {}) {
    f.put(off, y - .1, w + .3, h + .24, trim, .06, .08); f.glass(off, y, w, h, glass, .1, .06); f.put(off, y, .06, h, trim, .14, .05); f.put(off, y + h * .62, w, .06, trim, .14, .05); if (sill) f.put(off, y - .16, w + .42, .1, trim, .12, .2);
    for (let k = 1; k < bars; k++) f.put(off - w / 2 + w * k / bars, y, .03, h, 0x26282a, .17, .03);
  }
  door(f, off, y, w, h, trim, col) { f.put(off, y, w + .34, h + .2, trim, .06, .09); f.put(off, y, w, h, col, .1, .07); f.put(off, y, .04, h, 0x241812, .14, .03); for (const q of [-1, 1]) for (const k of [.08, .52]) f.put(off + q * w / 4, y + h * k, w * .34, h * .36, new THREE.Color(col).multiplyScalar(.8).getHex(), .14, .03); }
  gable(x0, x1, z0, z1, y, rise, col, axis, e = .4, wall = null) { // axis: dirección de la cumbrera
    const b = this.b, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, X0 = x0 - e, X1 = x1 + e, Z0 = z0 - e, Z1 = z1 + e, t = y + rise, d = y - rise * e / ((axis === 'x' ? z1 - z0 : x1 - x0) / 2), c2 = new THREE.Color(col).multiplyScalar(.86).getHex();
    if (axis === 'x') { b.poly([[X0, d, Z1], [X1, d, Z1], [X1, t, mz], [X0, t, mz]], col).poly([[X1, d, Z0], [X0, d, Z0], [X0, t, mz], [X1, t, mz]], c2); if (wall !== null) for (const x of [x0, x1]) b.poly([[x, y, z0], [x, y, z1], [x, t - .06, mz]], wall); }
    else { b.poly([[X0, d, Z0], [X0, d, Z1], [mx, t, Z1], [mx, t, Z0]], col).poly([[X1, d, Z1], [X1, d, Z0], [mx, t, Z0], [mx, t, Z1]], c2); if (wall !== null) for (const z of [z0, z1]) b.poly([[x0, y, z], [x1, y, z], [mx, t - .06, z]], wall); }
  }
  hip(x0, x1, z0, z1, y, rise, col, e = .5) {
    x0 -= e; x1 += e; z0 -= e; z1 += e; const w = x1 - x0, d = z1 - z0, k = Math.min(w, d) / 2, A = w > d ? [x0 + k, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + k], B = w > d ? [x1 - k, (z0 + z1) / 2] : [(x0 + x1) / 2, z1 - k], t = y + rise, b = this.b, c2 = new THREE.Color(col).multiplyScalar(.86).getHex(), a = [A[0], t, A[1]], c = [B[0], t, B[1]];
    if (w > d) b.poly([[x0, y, z1], [x1, y, z1], c, a], col).poly([[x1, y, z0], [x0, y, z0], a, c], c2).poly([[x0, y, z0], [x0, y, z1], a], c2).poly([[x1, y, z1], [x1, y, z0], c], col);
    else b.poly([[x0, y, z0], [x0, y, z1], c, a], col).poly([[x1, y, z1], [x1, y, z0], a, c], c2).poly([[x0, y, z1], [x1, y, z1], c], col).poly([[x1, y, z0], [x0, y, z0], a], c2);
    b.box((x0 + x1) / 2, y - .1, (z0 + z1) / 2, w, .1, d, 0xefe9dc);
  }
  /** Borde de frontón: tablas inclinadas, crestería y remate */
  verge(xc, half, y, rise, z, col, { crest = true, lace = null, tip = true } = {}) {
    const b = this.b, L = Math.hypot(half, rise), a = Math.atan2(rise, half);
    for (const q of [-1, 1]) { b.box(xc + q * half / 2, y + rise / 2 - .16, z, L + .1, .28, .1, col, 0, 0, -q * a); if (crest) for (let k = 0; k < half * 2.4; k++) { const t = (k + .5) / (half * 2.4); b.box(xc + q * half * t, y + rise * (1 - t) + .1, z, .16, .2, .08, col, 0, 0, -q * a); } if (lace !== null) for (let k = 1; k < 3; k++) b.box(xc + q * half * k / 6, y + rise * .52, z - .02, .05, rise * (1 - k / 5) * .45, .05, lace); }
    if (lace !== null) b.box(xc, y + rise * .5, z, half * .95, .1, .08, col); if (tip) b.box(xc, y + rise * .55, z, .12, rise * .75, .12, col).cyl(xc, y + rise * 1.25, z, .07, .7, col, .01, 6);
  }
  rail(xa, za, xb, zb, y, h, col, step = .5, cross = false) { const b = this.b, L = Math.hypot(xb - xa, zb - za), ry = Math.atan2(-(zb - za), xb - xa), n = Math.max(1, Math.round(L / step)), at = t => [xa + (xb - xa) * t, za + (zb - za) * t]; for (const q of [.06, h - .07]) b.box((xa + xb) / 2, y + q, (za + zb) / 2, L, .07, .07, col, ry); for (let k = 0; k <= n; k++) { const [x, z] = at(k / n); b.box(x, y, z, .05, h, .05, col); if (cross && k < n) { const [u, w] = at((k + .5) / n), d = Math.atan2(h - .15, L / n), l = Math.hypot(h - .15, L / n); for (const q of [-1, 1]) b.box(u, y + h / 2 - .02, w, l, .04, .04, col, ry, 0, q * d); } } }
  done(group) { const m = new THREE.Mesh(this.b.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); if (this.g.p.length) { const q = new THREE.Mesh(this.g.build(), this.night); q.matrixAutoUpdate = false; group.add(q); } }
  sign(group, x, y, z, w, h, txt, bg, fg, font = '700 64px Arial', turn = 0) { const t = canvasTex(Math.round(128 * w / h), 128, (c, W = Math.round(128 * w / h)) => { c.fillStyle = bg; c.fillRect(0, 0, W, 128); c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(6, 6, W - 12, 116); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillText(txt, W / 2, 68, W - 28); }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t })), [X, Z] = this.S.p(x, z); m.position.set(X, this.S.F + y, Z); m.rotation.y = this.S.h + turn; group.add(m); }
}

/** Fachada sur de la Capitanía: segundo frontón, entramado y ventanas (foto desde Francisco Antonio Pinto) */
function southGable(a, group, night, W, R, T, E) {
  a.gable(-4.4, 5, -14, -5.5, E, 3, T, 'x', .75, W);
  const [x, z] = CAP.p(-4.4, -9.75), S = site(x, z, CAP.h - Math.PI / 2); S.F = CAP.F; S.lo = CAP.lo; const g = new Arch(S, night), b = g.b, f = g.walls([[-4.25, -.1], [4.25, -.1], [4.25, 0], [-4.25, 0]], 0, E, W, { gap: 0, low: 0x8d857a, corner: R }), q = f.find((_, i) => i === 2);
  g.verge(0, 4.95, E - .5, 3.5, .8, R, { lace: 0xf1ece2 }); b.geo(new THREE.CylinderGeometry(1.15, 1.15, .08, 22, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0x2b2320, new THREE.Matrix4().makeTranslation(0, E + .3, .06)).geo(new THREE.TorusGeometry(1.2, .08, 6, 20, Math.PI), R, new THREE.Matrix4().makeTranslation(0, E + .3, .08)).box(0, E + .22, .08, 2.7, .12, .1, R);
  for (const y of [3.85, 4.35, 6.75, 7.5]) q.put(0, y, 8.5, .14, R, .07); for (let k = -4; k < 5; k++) for (const s of [-1, 1]) q.put(k * .9, 7.08, 1.05, .06, R, .08); for (const u of [-2.6, 2.6, -1.35, 1.35]) q.put(u, 3.9, .13, 3.6, R, .08); for (const s of [-1, 1]) b.box(s * 3.35, 4.5, .08, .1, 2.6, .06, R, 0, 0, s * .32);
  for (const u of [-.65, .65]) g.win(q, u, 4.55, .95, 2, R); for (const u of [-2.4, 2.4]) g.win(q, u, .9, 1, 2, R); for (let k = 0; k < 9; k++) for (const u of [-4.1, 4.1]) q.put(u, .1 + k * .4, k % 2 ? .3 : .46, .36, R, .1);
  for (const s of [-1, 1]) for (const u of [1.4, 3.4]) b.box(s * u, E - .35 + (4.25 - u) * .62, .4, .12, .12, .85, 0xf1ece2, 0, -.5); g.done(group);
  // paño del cuerpo principal que da al sur
  const [x2, z2] = CAP.p(0, -2.75), S2 = site(x2, z2, CAP.h - Math.PI / 2); S2.F = CAP.F; S2.lo = CAP.lo; const m = new Arch(S2, night), n = m.walls([[-2.75, -.1], [2.75, -.1], [2.75, 0], [-2.75, 0]], 0, E, W, { gap: 0, corner: R })[2];
  for (const y of [3.85, 4.35, 6.75, 7.5]) n.put(0, y, 5.5, .14, R, .07); n.put(.7, 4.4, .12, 3.2, R, .07); m.win(n, -1.3, 4.6, 1, 1.9, R); m.win(n, -1.3, .9, 1.4, 1.8, R); m.done(group);
}
function capitania(group, night) {
  const a = new Arch(CAP, night), b = a.b, W = 0xf1ece2, R = 0xa3524e, T = 0xa89a8c, E = 7.7, f = a.walls(PLAN.CAP, 0, E, W, { gap: 0, low: 0x8d857a, corner: R }), front = f[8], wing = f[6];
  a.hip(0, 12.2, -17.3, 0, E, 2.8, T, .7); a.hip(9.3, 17.1, -19.5, -8.9, E, 2, T); southGable(a, group, night, W, R, T, E);
  // cuerpo saliente con frontón
  const bay = a.walls([[.1, -1], [.1, .75], [5.1, .75], [5.1, -1]], 0, E, W, { gap: 0, low: 0x8d857a, corner: R })[1]; a.gable(.1, 5.1, -8, .75, E, 2.7, T, 'z', .75, W); a.verge(2.6, 3.25, E - .8, 3.5, 1.5, R, { lace: 0xf1ece2 });
  b.geo(new THREE.CylinderGeometry(1, 1, .08, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0x2b2320, new THREE.Matrix4().makeTranslation(2.6, E + .35, .8));
  // entramado de madera del segundo piso
  const band = (q, x0, x1) => { for (const y of [3.85, 4.35, 6.75, 7.5]) q.put((x0 + x1) / 2, y, x1 - x0, .14, R, .07); for (let x = x0; x < x1 - .5; x += .85) for (const s of [-1, 1]) q.put(x + .42, 7.08, 1.05, .06, R, .08); };
  band(bay, -2.5, 2.5); band(front, -1, 6.1); for (const x of [-1.75, 1.75]) { bay.put(x, 3.9, .13, 3.7, R, .08); } for (const x of [.4, 2.1, 3.9, 5.6]) front.put(x, 3.9, .13, 3, R, .08);
  for (const s of [-1, 1]) { const m = 1.35; b.box(2.6 + s * 2.1, 5.5, .84, .1, 2.5, .06, R, 0, 0, s * .28); }
  a.win(bay, 0, 4.6, 1.5, 2, R); for (const x of [.1, 3]) { a.win(front, x + .1, 4.6, 1, 2, R); a.win(front, x + .1, .9, 1.1, 2.3, R); }
  const bal = (x, z, w) => { b.box(x, 4.3, z + .3, w, .12, .7, W); a.rail(x - w / 2, z + .62, x + w / 2, z + .62, 4.42, .8, R, .5, true); }; bal(2.6, .8, 1.9); bal(6.3, .05, 1.5); bal(9.2, .05, 1.5);
  a.door(bay, 0, .02, 1.8, 2.9, R, 0xe9e6dc); for (let k = 0; k < 9; k++) for (const x of [-2.45, 2.45, -1.25, 1.25]) bay.put(x, .1 + k * .4, k % 2 ? .3 : .44, .36, R, .1);
  b.box(2.6, 3.35, 1.15, 3, .75, .9, W); for (let k = 0; k < 4; k++) b.box(2.6, -.36 - k * .17, 1.4 + k * .35, 3.6, .3, .7 + k * .1, 0xb9b7b0);
  a.win(wing, 1.2, 4.4, .9, 1.9, R); a.win(wing, 1.2, .9, .9, 1.9, R); for (const y of [3.9, 6.6]) wing.put(0, y, wing.L, .14, R, .07);
  for (const k of [2, 4, 9, 11, 0]) { const q = f[k]; if (q.L < 3) continue; for (const y of [3.9, 6.75, 7.5]) q.put(0, y, q.L, .14, R, .07); const n = Math.max(1, Math.round(q.L / 3.2)); for (let i = 0; i < n; i++) { const o = (i + .5) / n * q.L - q.L / 2; a.win(q, o, 4.6, .95, 1.8, R); a.win(q, o, .9, .95, 1.9, R); } }
  // torre con campanil
  b.geo(new THREE.CylinderGeometry(2.05, 2.55, 9.4, 4).rotateY(Math.PI / 4), W, new THREE.Matrix4().makeTranslation(11.2, 4.7, -.9)); for (const [y, h] of [[1.2, .9], [4.6, .9]]) for (let k = 0; k < 3; k++) b.box(11 + (k % 2) * .4, y + k * .32, .72 - y * .07, .55, .3, .1, R); b.box(11.2, 7.1, .5, .7, .6, .1, R);
  b.box(11.2, 9.4, -.9, 3.9, .22, 3.9, W); a.rail(9.35, .95, 13.05, .95, 9.6, .8, R, .45, true); a.rail(9.35, -2.75, 13.05, -2.75, 9.6, .8, R, .45, true); a.rail(9.35, -2.75, 9.35, .95, 9.6, .8, R, .45, true); a.rail(13.05, -2.75, 13.05, .95, 9.6, .8, R, .45, true);
  for (const x of [10.1, 12.3]) for (const z of [-2, .2]) b.box(x, 9.6, z, .5, 2.7, .5, W); b.box(11.2, 12.1, -.9, 3.1, .75, 3.1, W).geo(new THREE.SphereGeometry(1.25, 18, 9, 0, 7, 0, 1.571), 0xf6f3ea, new THREE.Matrix4().makeTranslation(11.2, 12.85, -.9)).cyl(11.2, 14, -.9, .03, 1.4, 0xd0d0cc, .02, 5);
  // mirador, mástil y busto
  a.rail(4.2, -7.2, 8, -7.2, E + 2.7, .8, R, .45, true); a.rail(4.2, -10, 8, -10, E + 2.7, .8, R, .45, true); b.box(6.1, E + 2.55, -8.6, 4, .14, 3, W);
  const y5 = heightAt(...CAP.p(8.7, 5)) - CAP.F; b.box(8.7, y5 - .3, 5, 1.1, 1.8, .9, 0xeceae2).box(8.7, y5 + 1.5, 5, .7, .12, .6, 0xeceae2).cyl(8.7, y5 + 1.62, 5, .2, .34, 0x9a7b3c, .13, 8).geo(new THREE.SphereGeometry(.17, 10, 8), 0x9a7b3c, new THREE.Matrix4().makeTranslation(8.7, y5 + 2.1, 5)); a.sign(group, 8.7, y5 + 1, 5.47, .6, .26, 'PRAT', '#8a6a34', '#f3e2b4');
  const ym = heightAt(...CAP.p(7.2, 4.6)) - CAP.F; b.cyl(7.2, ym, 4.6, .05, 7.5, 0xf0f0ec, .035, 8).box(7.2, ym + 5.8, 4.6, 1.9, .06, .06, 0xf0f0ec); { const [x, z] = CAP.p(7.2, 4.6); flag(group, x, CAP.F + ym + 6.9, z, flagTexture(), 1.7); } a.done(group);
}

function museo(group, night) {
  const a = new Arch(MUS, night), b = a.b, W = 0xf0ece3, R = 0xb8525a, T = 0xd0a097, E = 4.2, f = a.walls(PLAN.MUS, 0, E, W, { low: 0x9a9084, corner: R }); a.walls(PLAN.COURT.slice().reverse(), 0, E, W, { corner: R });
  a.gable(0, 6.7, -38.4, 0, E, 2.1, T, 'z', .55, W); a.gable(17.7, 24.3, -38.4, 0, E, 2.1, T, 'z', .55, W); a.gable(6.2, 18.2, -19, -4.8, E, 2.1, T, 'x', .2); a.gable(6.2, 18.2, -38.4, -32.5, E, 1.5, T, 'x', .2);
  for (const x of [3.35, 21]) a.verge(x, 3.95, E - .35, 2.5, .6, R, { lace: 0xf6f3ea });
  for (const q of [f[0], f[4]]) { q.put(0, 2.95, q.L, .13, R); q.put(0, .35, q.L, .13, R); q.put(0, E - .1, q.L, .18, R); for (const x of [-1.5, 1.5]) q.put(x, 0, .14, E, R); } a.win(f[0], 0, .8, 1.2, 2.3, R, { bars: 6 }); a.door(f[4], 0, 0, 1.2, 2.7, R, 0x8e2a34);
  // corredor entre los dos pabellones
  const m = f[2]; a.door(m, 0, 0, 1.6, 2.7, R, 0x8e2a34); for (const x of [-3.6, 3.6]) a.win(m, x, .8, 1.3, 2, R); b.poly([[6.6, 3.95, -4.8], [17.8, 3.95, -4.8], [17.8, 3.3, -1.7], [6.6, 3.3, -1.7]], T).box(12.2, -.14, -3.2, 11, .14, 3.2, 0x8a5a48); for (const x of [6.9, 9, 11.1, 13.2, 15.3, 17.4]) { b.box(x, 0, -1.8, .13, 3.3, .13, R); for (const q of [-.25, .25]) if (x + q > 6.8 && x + q < 17.6) b.box(x + q, 2.98, -1.8, .5, .07, .07, R, 0, 0, Math.sign(q) * .75); } b.box(12.2, 3.15, -1.8, 11, .16, .12, R);
  // reja blanca con portón rojo
  const yf = heightAt(...MUS.p(12, 0)) - MUS.F; for (const [x0, x1] of [[6.8, 11], [13.2, 17.6]]) { for (let x = x0; x <= x1; x += .2) b.box(x, yf - .1, -.1, .11, 1.12, .04, 0xf7f4ec); for (const q of [.2, .75]) b.box((x0 + x1) / 2, yf + q, -.13, x1 - x0, .08, .05, 0xf7f4ec); } for (const x of [11, 13.2]) b.box(x, yf - .2, -.1, .22, 3, .22, R); b.box(12.1, yf + 2.6, -.1, 2.7, .16, .5, R); a.verge(12.1, 1.2, yf + 2.75, .6, -.1, R, { crest: false }); for (let k = 0; k < 7; k++) b.box(11.1, yf, -.3 - k * .14, .04, 1.7, .1, R);
  for (const k of [5, 6, 7]) { const q = f[k], n = Math.round(q.L / 4.4); for (const y of [.35, 2.95]) q.put(0, y, q.L, .13, R); for (let i = 0; i < n; i++) a.win(q, (i + .5) / n * q.L - q.L / 2, .85, 1.1, 2, R, { bars: 5 }); }
  { const y = heightAt(...MUS.p(9, .9)) - MUS.F; } b.cyl(9.6, yf, -1, .045, 6, 0xe4e4e0, .03, 6); a.sign(group, 12.2, 2.62, -1.7, 3.4, .5, 'MUSEO DE MEJILLONES', '#5a2d1c', '#f3dfb0', '700 58px Georgia'); a.done(group);
}

function iglesia(group, night) {
  const a = new Arch(IGL, night), b = a.b, C = 0xe9dfb4, G = 0x98a583, D = 0x7e4d3d, T = 0x6d7d6e, f = a.walls(PLAN.IGL, 0, 6.3, C, { low: 0x8f8877, corner: G });
  a.gable(-6.5, 6.5, -36.3, -.3, 6.3, 3.1, T, 'z', .3, C);
  const F = f[0], arch = (q, x, w, h, z = .1) => { q.put(x, 0, w + .5, h, G, z - .02, .1); q.put(x, 0, w, h, D, z + .03, .1); for (const s of [-1, 1]) for (const k of [.06, .5]) q.put(x + s * w / 4, h * k, w * .36, h * .36, 0x693c2f, z + .09, .04); };
  const top = (x, y, r, z) => { for (const [R, c, d] of [[r + .25, D, .1], [r, 0x2d3a40, .16]]) b.geo(new THREE.CylinderGeometry(R, R, .1, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), c, new THREE.Matrix4().makeTranslation(x, y, z + d)); };
  for (const x of [-4.6, 4.6]) { arch(F, x, 1.4, 3.1); top(x, 3.1, .7, .02); }
  // cornisas y balaustradas laterales
  for (const x of [-4.6, 4.6]) { b.box(x, 5.75, .15, 4.1, .3, .5, G).box(x, 6.3, 0, 4, .2, .4, C).box(x, 7.35, 0, 4.1, .2, .45, G); for (let k = 0; k < 9; k++) b.box(x - 1.7 + k * .42, 6.5, 0, .2, .85, .22, C); } for (const x of [-6.35, -2.75, 2.75, 6.35]) b.box(x, 0, .16, .5, 5.8, .3, G); for (const x of [-6.35, 6.35]) b.box(x, 5.8, .05, .6, 1.95, .5, C);
  // cuerpo central, rosetón y torre
  const M = a.walls([[-2.4, -2], [-2.4, .8], [2.4, .8], [2.4, -2]], 0, 9, C, { low: 0x8f8877, corner: G })[1]; arch(M, 0, 1.9, 3.3); top(0, 3.3, .95, .85); b.box(0, 4.65, .95, 3, .22, .4, D); a.verge(0, 1.6, 4.85, .55, 1, D, { crest: false, tip: false }); b.poly([[-1.5, 4.85, .97], [1.5, 4.85, .97], [0, 5.35, .97]], D);
  a.gable(-2.4, 2.4, -2.5, .8, 9, 1.5, G, 'z', .35, C); a.verge(0, 2.8, 8.75, 1.75, 1.15, G, { crest: false, tip: false }); b.box(0, 5.55, .9, 4.8, .22, .2, G);
  for (const [r, c, z] of [[1.02, D, .9], [.82, 0x2e4450, .95]]) b.geo(new THREE.CylinderGeometry(r, r, .1, 24).rotateX(Math.PI / 2), c, new THREE.Matrix4().makeTranslation(0, 7.1, z)); for (let k = 0; k < 4; k++) b.box(0, 7.07, 1.02, 1.6, .06, .05, D, 0, 0, k * Math.PI / 4);
  const tw = a.walls([[-1.25, -2.4], [-1.25, .1], [1.25, .1], [1.25, -2.4]], 10, 13.4, C, { corner: G }); for (const q of tw) { q.put(0, 10.7, 1.05, 2, D, .08); for (let k = 0; k < 6; k++) q.put(0, 10.8 + k * .3, .85, .18, 0xb9ac84, .13); } b.box(0, 13.4, -1.15, 3.1, .22, 3.1, G).geo(new THREE.ConeGeometry(1.95, 2.6, 4).rotateY(Math.PI / 4), T, new THREE.Matrix4().makeTranslation(0, 14.9, -1.15)).box(0, 16.1, -1.15, .1, 1.3, .1, 0xf4f1e6).box(0, 16.8, -1.15, .7, .1, .1, 0xf4f1e6);
  for (let k = 0; k < 3; k++) b.box(0, -.18 - k * .16, 1 + k * .4, 9 - k * .3, .18, 1.4 + k * .5, 0x9b9488);
  for (const k of [1, 3]) for (let i = 0; i < 7; i++) { a.win(f[k], (i + .5) / 7 * 36 - 18, 2.1, .9, 2.4, D); f[k].put((i + .02) / 7 * 36 - 17.6, 0, .3, 6.2, G, .07); }
  // casa parroquial
  const p = a.walls(PLAN.CURA, 0, 3.7, C, { low: 0x8f8877, corner: G }); a.gable(6.5, 22, -7, -1, 3.7, 1.1, T, 'x', .35, C); for (const x of [-6, -.6, 2, 4.6, 6.6]) a.win(p[0], x, .95, .8, 1.7, D); a.door(p[0], -3.4, 0, 1, 2.6, D, D); a.win(p[2], 0, .95, 1, 1.6, D); a.done(group);
}

function estacion(group, night) {
  const a = new Arch(EST, night), b = a.b, V = 0x9a9c84, V2 = 0x8b8e76, W = 0xf0eee6, H = 1.95, Y = 5.2, s = a.walls(PLAN.EST, H, Y, V, { gap: 0, corner: V2, k: 5 }), st = a.walls(PLAN.EST, 0, H, 0xe2ded2, { gap: 0, low: 0xb9b0a0, k: 5 });
  for (const q of s) { for (let x = -q.L / 2 + .1; x < q.L / 2; x += .3) q.put(x, H, .1, Y - H, V2, .06, .04); for (let k = 0; k < q.L / 2.2; k++) q.put(-q.L / 2 + 1 + k * 2.2, H + .05, .5, .12 + (k * 37 % 5) * .09, 0x8d6a48, .065, .035); } // zinc acanalado con óxido al pie
  // zócalo de mampostería encalada, con paños donde se ve el adobe
  for (const [q, n] of [[st[0], 190], [st[1], 44]]) for (let k = 0; k < n; k++) q.put(Math.sin(k * 7.7) * (q.L / 2 - .5), .05 + (k * .371 % 1.6), .22 + k % 4 * .09, .13 + k % 3 * .05, [0xeae7dc, 0xd0cabb, 0xf1eee4, 0xc4bcaa][k % 4], .055, .05);
  for (const [x, w] of [[-9.4, 3.4], [-4.8, 1.2], [15.6, 4.4]]) { st[0].put(x, 0, w, H - .12, 0x8a7356, .07, .06); for (let k = 0; k < w * 14; k++) st[0].put(x + Math.sin(k * 5.3) * (w / 2 - .15), .05 + (k * .29 % 1.6), .3, .2, [0x77624a, 0x9a8262, 0x6b5840][k % 3], .1, .06); } st[1].put(-3, 0, 2.6, H - .12, 0x8a7356, .07, .06);
  s[0].put(0, H - .06, 37.8, .14, W, .1, .14); s[0].put(0, Y - .2, 37.8, .2, 0xd9d6c8, .12, .12); s[1].put(0, H - .06, 9, .14, 0xd9d6c8, .1, .12);
  a.gable(-18.9, 18.9, -9, 0, Y, 1.55, 0xc98476, 'x', .35, V); for (const q of [-1, 1]) b.geo(new THREE.BoxGeometry(.12, .24, 4.95), W, new THREE.Matrix4().makeRotationX(q * Math.atan2(1.55, 4.5)).setPosition(19.28, Y + .72, -4.5 + q * 2.35)); for (const x of [-18.85, 18.85]) b.box(x, H, .06, .2, Y - H, .2, W);
  // ventanas angostas con barrotes
  for (const x of [-16.6, -12.6, -8.4, -6.2, -3.9, -1.7, .8, 9.2, 14.6]) a.win(s[0], x, 2.75, .85, 1.55, W, { bars: 5 });
  // puerta de tablas en el zócalo y letrero
  st[0].put(5.5, 0, 1.5, 2.1, 0x5a3a26, .08, .1); for (let k = 0; k < 6; k++) st[0].put(4.95 + k * .22, .04, .2, 2, [0x8a5636, 0x7d4c30, 0x935d3c][k % 3], .17, .04); for (const y of [.4, 1.5]) st[0].put(5.5, y, 1.3, .1, 0x6a4228, .21, .03); a.sign(group, 5.5, 2.32, .2, 1.3, .32, 'ESTACIÓN', '#e9e6da', '#22304a');
  // nombre de la estación bajo el alero y mástil inclinado
  a.sign(group, 11.4, 4.72, .16, 4.2, .52, 'MEJILLONES', '#9a9c84', '#f1e6c4', '900 66px Georgia'); b.geo(new THREE.CylinderGeometry(.3, .3, .08, 18).rotateX(Math.PI / 2), 0xe9dfb8, new THREE.Matrix4().makeTranslation(13.95, 4.72, .16)).geo(new THREE.CylinderGeometry(.2, .2, .1, 18).rotateX(Math.PI / 2), V2, new THREE.Matrix4().makeTranslation(13.95, 4.72, .17));
  b.geo(new THREE.CylinderGeometry(.045, .06, 4.6, 7), 0xe9e9e4, new THREE.Matrix4().makeRotationX(.42).setPosition(9.3, 5.1, 1.1)); { const [x, z] = EST.p(9.3, 2.05); flag(group, x, EST.F + 6.5, z, flagTexture(), 1.6); }
  // hastial poniente: puerta blanca, ventana tapiada, equipo de aire enjaulado y celosía
  { const q = s[1]; a.door(q, 0, H + .06, 1.15, 2.4, W, 0xe9e7df); q.put(2.7, H + .95, 1.25, 1.5, W, .1, .08); q.put(2.7, H + 1.03, 1.05, 1.34, 0xdedbd0, .16, .03); q.put(-2.5, H + 2.05, 1.3, .8, 0x6a6458, .5, .8); for (let k = 0; k < 6; k++) q.put(-3.05 + k * .22, H + 2, .03, .9, 0x3f3a34, .95, .03); q.put(-2.5, H + 2.95, 1.6, .06, 0x5f5a50, .5, 1.1); q.put(0, Y + .6, .8, .55, 0x55594a, .1, .05); for (let k = 0; k < 4; k++) q.put(0, Y + .66 + k * .13, .74, .05, 0x8a9272, .14, .03); }
  // anexo bajo del oriente
  b.mat(5).box(-20.9, -.6, -3.4, 4, H + .6, 6.4, 0xd6d0c2).box(-20.9, H, -3.4, 3.9, 2.35, 6.3, V).mat(0).box(-20.9, H + 2.35, -3.4, 4.4, .14, 6.8, 0x9a958a); for (let k = 0; k < 13; k++) b.box(-22.7 + k * .3, H, -.23, .1, 2.35, .04, V2); b.box(-20.9, H + .8, -.2, .9, 1.1, .08, W).box(-20.9, H + .88, -.17, .74, .94, .08, 0x39454c);
  // andén posterior con pilares blancos
  b.poly([[-18.9, 3.9, -9], [18.9, 3.9, -9], [18.9, 3.45, -12.3], [-18.9, 3.45, -12.3]], 0xb7b2a6).box(0, -.2, -10.7, 37.8, .22, 3.4, 0xa39b8b); for (let x = -17; x <= 18; x += 5) { b.box(x, 0, -12, .16, 3.5, .16, W); for (const q of [-.35, .35]) b.box(x + q, 3.1, -12, .75, .08, .08, W, 0, 0, Math.sign(q) * .7); } b.box(0, 3.3, -12, 37.8, .2, .12, W); for (let i = 0; i < 9; i++) { const x = -16 + i * 4; if (i % 3 === 1) a.door(st[2], x, 0, 1.2, 2.7, W, i === 4 ? 0x7a4a34 : 0xe4e6e4); else a.win(st[2], x, 1.2, 1, 1.7, W); }
  // ductos de ventilación con codo
  for (const [x, h] of [[1.6, 2.6], [10.2, .9]]) { b.box(x, Y + 1, -3.4, .62, h, .62, 0xc2a684); if (h > 1) b.box(x - .45, Y + 1 + h - .3, -3.4, 1.5, .62, .62, 0xc2a684).box(x - 1.05, Y + h - .05, -3.4, .62, .8, .62, 0xb39673); }
  a.done(group);
}

function casona(group, night) {
  const a = new Arch(CAS, night), b = a.b, V = 0x5db5a6, W = 0xe9e4d2, T = 0x8b6a52, f1 = a.walls(PLAN.CAS1, 0, 4.1, V, { gap: .34, low: 0x7f8a82, corner: W }), f2 = a.walls(PLAN.CAS2, 0, 7.9, V, { gap: .34, low: 0x7f8a82, corner: W });
  a.hip(-5, 6.8, -7.5, 1.2, 7.9, 2.1, T, .75); // techo alto
  const ap = [-3, 5.4, 2.2], ring = [[-8.1, 1.2], [-8.1, 6.95], [.25, 6.95], [3.25, 4.2], [3.25, 1.2]]; for (let i = 0; i < 4; i++) b.poly([[ring[i][0], 4.1, ring[i][1]], [ring[i + 1][0], 4.1, ring[i + 1][1]], ap], i % 2 ? T : 0x9a7a60);
  for (const [Q, y] of [[f1, 3.6], [f2, 7.35]]) for (const q of Q) { q.put(0, y, q.L, .5, W, .07); for (let x = -q.L / 2 + .3; x < q.L / 2; x += .75) q.put(x, y + .05, .13, .42, W, .3, .5); } // canes del alero
  const ped = (q, x, y, w) => { q.put(x, y, w + .5, .14, W, .16, .25); q.put(x, y + .14, w * .6, .16, W, .12, .12); };
  for (const [q, x] of [[f1[1], -2.3], [f1[1], 1.6], [f1[2], 0], [f1[0], 0]]) { const w = q === f1[2] ? 1.5 : 1; a.win(q, x, .9, w, 2, W); ped(q, x, 3.05, w); }
  const n = f2[1], w = f2[2]; for (const x of [-4, -1.2, 1.3, 4.6]) { a.win(n, x, 5, .8, 1.7, W); ped(n, x, 6.8, .8); } for (const x of [-3, 0, 3]) { a.win(w, x, 5, .85, 1.75, W); ped(w, x, 6.85, .85); a.win(w, x, .9, .85, 2, W); ped(w, x, 3.05, .85); } for (const x of [-3.4, 0, 3.4]) { a.win(f2[3], x, 5, .9, 1.7, W); a.win(f2[3], x, 1, .9, 1.9, W); a.win(f2[0], x, 5, .9, 1.7, W); }
  a.door(n, 3.6, .02, 1.3, 2.6, W, 0xd9d4c4); b.geo(new THREE.CylinderGeometry(.8, .8, .12, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), W, new THREE.Matrix4().makeTranslation(4.5, 2.75, 1.32)); a.gable(3.4, 5.6, 1.2, 2.5, 3.8, .7, T, 'z', .2, W); a.verge(4.5, 1.35, 3.7, .85, 2.75, W, { crest: false }); for (const x of [3.5, 5.5]) b.box(x, 0, 2.4, .16, 3.8, .16, W);
  b.box(4.5, -.2, 2, 2.4, .2, 1.8, 0xa9a294).box(7.2, 4.6, -4.3, .9, .12, 1.9, W); a.rail(7.6, -5.2, 7.6, -3.4, 4.72, .8, W, .3); a.rail(6.85, -5.2, 7.6, -5.2, 4.72, .8, W, .3); a.rail(6.85, -3.4, 7.6, -3.4, 4.72, .8, W, .3); b.cyl(3.1, 4.1, 1.7, .04, 6.5, 0xb9b4a8, .02, 6);
  for (const [xa, za, xb, zb] of CASFENCE) { const L = Math.hypot(xb - xa, zb - za), k = Math.max(1, Math.round(L / 3)), ry = Math.atan2(-(zb - za), xb - xa), at = t => [xa + (xb - xa) * t, za + (zb - za) * t], Yg = (x, z) => heightAt(...CAS.p(x, z)) - CAS.F;
    for (let i = 0; i <= k; i++) { const [x, z] = at(i / k), y = Yg(x, z); b.box(x, y - .4, z, .42, 2.1, .42, 0xe2cd92).box(x, y + 1.7, z, .52, .1, .52, 0xe2cd92); if (i < k) { const [u, v] = at((i + .5) / k), y2 = Yg(u, v), l = L / k; b.box(u, y2 - .5, v, l, 1.05, .24, 0xe2cd92, ry); for (const q of [.7, 1.45]) b.box(u, y2 + q, v, l, .05, .05, 0x5a2f2a, ry); for (let j = 1; j < l / .2; j++) { const [c, d] = at((i + j / Math.round(l / .2)) / k); b.box(c, y2 + .55, d, .035, 1.05, .035, 0x5a2f2a); } } } }
  a.done(group);
}

function locomotora(group) {
  const y = heightAt(LOC.x, LOC.z) + .12; LOC.F = y; const b = new Builder().frame(LOC.x, y, LOC.z, LOC.h), K = 0x3a3e42, K2 = 0x4a4f54, R = 0xa8302a, cylZ = (x, yy, z0, z1, r, c, s = 20) => b.geo(new THREE.CylinderGeometry(r, r, z1 - z0, s).rotateX(Math.PI / 2), c, new THREE.Matrix4().makeTranslation(x, yy, (z0 + z1) / 2));
  for (const x of [-.55, .55]) b.box(x, 0, 0, .09, .14, 11.5, 0x5e4a3c); for (let z = -5.4; z < 5.5; z += .8) b.box(0, -.08, z, 1.9, .1, .24, 0x4c3a2c);
  b.box(0, .72, .1, 1.1, .4, 9, K); cylZ(0, 2.05, -1.2, 3.9, .82, K, 24); cylZ(0, 2.05, 3.9, 4.05, .88, K2, 24); cylZ(0, 2.05, 4.05, 4.14, .62, K, 24); b.box(0, 2, 4.18, 1.1, .07, .05, K2).box(0, 2.35, 4.18, .8, .07, .05, K2); for (const z of [.2, 1.6, 3]) cylZ(0, 2.05, z, z + .08, .85, K2, 24);
  b.box(0, 1.3, 3.6, 1.3, .5, 1, K); b.cyl(0, 2.75, 3.4, .27, 1.15, K, .25, 14).cyl(0, 3.88, 3.4, .27, .24, R, .4, 14); b.cyl(0, 2.75, 2.2, .4, .75, K, .4, 14).cyl(0, 2.7, .95, .42, .6, 0x5b7a6c, .4, 16).geo(new THREE.SphereGeometry(.4, 14, 8), 0x5b7a6c, new THREE.Matrix4().makeTranslation(0, 3.3, .95)).cyl(0, 3.6, .95, .07, .5, 0x4a4f50, .07, 8);
  cylZ(0, 3.35, 3.75, 4.15, .4, K); cylZ(0, 3.35, 4.15, 4.2, .34, 0xe9e6da); b.box(0, 2.85, 3.9, .3, .3, .5, K);
  for (const s of [-1, 1]) { b.box(s * .98, 1.35, -.4, .5, 1.15, 5, K).box(s * 1.12, .55, 3.05, .42, .75, 1, K); cylZ(s * 1.16, .85, 2.5, 3.6, .3, K2); b.box(s * 1.22, .62, .5, .07, .1, 4.4, R).box(s * 1.24, .95, 1.4, .07, .1, 2.2, R, 0, .12).box(s * 1.2, 1.05, 1.9, .06, .7, .1, R, 0, .3); for (const z of [1.6, .4, -.8]) { b.geo(new THREE.CylinderGeometry(.5, .5, .12, 18).rotateZ(Math.PI / 2), K2, new THREE.Matrix4().makeTranslation(s * .62, .62, z)); b.box(s * 1.18, .55, z, .12, .22, .22, R); } for (const z of [3.9, -3, -4]) b.geo(new THREE.CylinderGeometry(.32, .32, .1, 14).rotateZ(Math.PI / 2), K2, new THREE.Matrix4().makeTranslation(s * .6, .44, z)); b.box(s * .5, .5, 4.75, .1, .7, .1, R); }
  b.box(0, .85, 4.85, 2.3, .4, .16, R).box(0, .9, 4.95, 1.5, .3, .1, K).box(0, .25, 5.2, 2.2, .08, .5, K2).box(0, .9, 5.1, .25, .25, .4, K);
  b.box(0, 1.25, -3.6, 2.35, 1.3, 2.4, K); for (const s of [-1, 1]) { for (const z of [-2.5, -4.7]) b.box(s * 1.12, 2.5, z, .12, 1.05, .22, K); b.box(s * 1.12, 2.5, -3.6, .1, .1, 2.2, K); } for (const z of [-2.45, -4.75]) { b.box(0, 2.5, z, 2.3, .25, .1, K).box(0, 3.3, z, 2.3, .3, .1, K); for (const x of [-1.1, 0, 1.1]) b.box(x, 2.5, z, .2, 1, .1, K); } b.box(0, 3.55, -3.6, 2.6, .1, 2.8, K2).box(0, 3.64, -3.6, 1.7, .08, 2.8, K2); b.box(0, .85, -4.95, 2.3, .4, .16, R);
  // escaños celestes y jardineras
  for (const [x, z] of [[-3.3, -4], [3.3, -5], [-3.3, 5]]) { const g = heightAt(...LOC.p(x, z)) - y; b.box(x, g - .2, z, .6, .7, 2, 0x7fb4d8).box(x, g + .5, z, .7, .07, 2.1, 0x9cc6e2); }
  const m = new THREE.Mesh(b.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
  const t = canvasTex(320, 80, c => { c.clearRect(0, 0, 320, 80); c.fillStyle = '#f2f0e6'; c.font = '700 62px Georgia'; c.textBaseline = 'middle'; [...'FCAB'].forEach((q, i) => c.fillText(q, 20 + i * 78, 42)); }); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .65), new THREE.MeshLambertMaterial({ map: t, alphaTest: .4 })), [x, z] = LOC.p(s * 1.245, -.6); q.position.set(x, y + 1.9, z); q.rotation.y = LOC.h + s * Math.PI / 2; group.add(q); }
  const tex = canvasTex(320, 960, c => { c.fillStyle = '#a8644c'; c.fillRect(0, 0, 320, 960); c.strokeStyle = 'rgba(60,25,15,.3)'; for (let k = 0; k < 960; k += 16) { c.beginPath(); c.moveTo(0, k); c.lineTo(320, k); c.stroke(); } for (let k = 0; k < 320; k += 16) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 960); c.stroke(); } c.fillStyle = '#8b9b86'; c.fillRect(80, 170, 160, 560); c.strokeStyle = 'rgba(40,60,45,.45)'; for (let j = 0; j < 36; j++) for (let i = 0; i < 9; i++) { const cx = 88 + i * 18 + (j % 2) * 9, cy = 178 + j * 15.6; if (cx > 236) continue; c.beginPath(); for (let k = 0; k < 7; k++) c.lineTo(cx + Math.sin(k * Math.PI / 3) * 10, cy + Math.cos(k * Math.PI / 3) * 10); c.stroke(); } c.strokeStyle = '#d9cdb8'; c.lineWidth = 6; c.strokeRect(80, 170, 160, 560); noiseDots(c, 320, 960, 900); });
}

/** Cóndores propios del juego sobre los pedestales amarillos del paseo */
function condor(b, k) {
  const N = 0x23252b, ball = (x, y, z, r, c, sx = 1, sy = 1, sz = 1) => b.geo(new THREE.SphereGeometry(r, 12, 9), c, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z));
  for (const x of [-.14, .14]) b.cyl(x, 0, 0, .05, .4, 0xd8a08a, .05, 7).box(x, 0, .08, .16, .06, .32, 0xd8a08a); ball(0, .75, 0, .36, N, 1, 1.25, .9); b.box(0, .34, -.34, .4, .08, .45, N, 0, .5); ball(0, 1.17, .04, .24, 0xf4f1ea, 1, .45, 1); ball(0, 1.42, .08, .17, 0xd98f7c); ball(0, 1.6, .1, .08, 0xb85a4c, .5, 1, 1.4); b.box(0, 1.36, .29, .09, .09, .2, 0xf0dca4, 0, .25); for (const x of [-.09, .09]) ball(x, 1.47, .2, .035, 0xffffff);
  const wing = (s, a, r) => { b.box(s * (.38 + Math.sin(a) * .28), .8 + (a > 1 ? .2 : 0) - Math.cos(a) * .25, r, .12, .75, .42, N, 0, 0, s * a).box(s * (.42 + Math.sin(a) * .5), .8 + (a > 1 ? .2 : 0) - Math.cos(a) * .5 + .05, r, .1, .2, .44, 0xf4f1ea, 0, 0, s * a); }, h = k % 6;
  wing(-1, h === 1 ? 2.4 : h === 4 ? 1.4 : .2, 0); wing(1, h === 4 ? 1.4 : .2, 0);
  if (h === 0) for (const s of [-1, 1]) b.box(s * .24, .75, .5, .5, .62, .03, 0xd9d9d2, s * .3); // lee el diario
  if (h === 2) b.box(.5, .5, .3, .04, 1.9, .04, 0x8a5a34, 0, .5).box(.5, 1, 1.05, .015, 1, .015, 0xffffff); // pesca
  if (h === 3) ball(.3, .16, .4, .16, 0xf4f4f0); if (h === 5) b.cyl(0, 1.52, .08, .2, .12, 0xf0c22e, .17, 12).box(0, 1.52, .22, .3, .03, .2, 0xf0c22e); // pelota y casco
}
function paseo(group) {
  const b = new Builder(), H = Math.atan2(-PASEO.dz, PASEO.dx), Y = 0xf0b81e, R = 0xc85a48;
  for (const [a, c] of runs) { const t = canvasTex(256, 256, g => { g.fillStyle = '#c49a5c'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(90,60,25,.35)'; for (let k = 0; k <= 256; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); } g.fillStyle = '#b9b7b0'; g.fillRect(48, 20, 170, 216); noiseDots(g, 256, 256, 300); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; group.add(ground([pa(a, -2.1), pa(c, -2.1), pa(c, 2.1), pa(a, 2.1)], new THREE.MeshLambertMaterial({ map: t }), .1, 4.2)); }
  items.forEach(({ s, kind, n }) => {
    const [x, z] = pa(s), y = heightAt(x, z), side = n % 8 < 4 ? 0 : Math.PI; b.frame(x, y, z, H + side);
    if (kind === 'bird') { b.box(0, -.4, 0, .8, 1.75, .8, Y).box(0, 1.35, 0, 1.25, .2, 1.25, Y); for (const q of [.45, .72, .99]) b.box(0, q, 0, .84, .07, .84, R); b.frame(x, y + 1.55, z, H + side); condor(b, n >> 1); }
    else if (kind === 'palm') { for (const q of [-1, 1]) b.box(0, -.5, q * 1.3, 3.6, .95, .18, R).box(q * 1.8, -.5, 0, .18, .95, 2.78, R); b.box(0, -.5, 0, 3.4, .85, 2.5, 0x8d7a60); for (const [u, v] of [[-1, .6], [1.1, -.5]]) b.cyl(u, .3, v, .28, .5, 0x55703a, .05, 7); }
    else { const G = 0x2f8f58; for (const u of [-1.2, .2]) for (const v of [-.35, .35]) b.box(u, 0, v, .07, 1.5, .07, G); b.box(-.5, 1.4, 0, 1.5, .08, .8, Y).box(1.05, .78, 0, 2.1, .06, .6, Y, 0, 0, -.72); for (let k = 0; k < 4; k++) b.box(-1.35, .25 + k * .33, 0, .06, .05, .7, G); }
  });
  const m = new THREE.Mesh(b.build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
}
function plaques(group) { const b = new Builder(); for (const p of PLAQUES) b.frame(p.x, heightAt(p.x, p.z), p.z, .4).box(0, -.2, 0, .1, 1.15, .1, 0x5a3d26).box(0, .92, .03, .8, .05, .5, 0x9a7434, 0, .6).box(0, .95, .03, .7, .05, .4, 0xc9a45a, 0, .6); const m = new THREE.Mesh(b.build(), mat); m.castShadow = true; group.add(m); }

export function buildHeritage(night) { const g = new THREE.Group(); capitania(g, night); museo(g, night); iglesia(g, night); estacion(g, night); casona(g, night); locomotora(g); paseo(g); plaques(g); return g; }
export const heritagePlans = () => [[CAP, PLAN.CAP], [MUS, PLAN.MUS], [IGL, PLAN.IGL], [IGL, PLAN.CURA], [EST, PLAN.EST], [CAS, PLAN.CAS1], [CAS, PLAN.CAS2]].map(([S, P]) => P.map(q => S.p(...q)));
