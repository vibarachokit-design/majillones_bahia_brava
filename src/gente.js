// Peatones, personajes y perros con esqueleto (modelos de Quaternius, CC0), compactados por tools/quaternius.py
import { MINIMO } from './equipo.js';
import * as THREE from 'three';
import { clamp, lerp, wrapAngle, heightAt, collide, shoreDist, surfaceAt, SURF } from './world.js';
import { pick } from './geo.js';

const DOWN = MINIMO ? 95 : 170, PIEL = [0xc68e68, 0xb07a55, 0xd8a581, 0xa87450, 0xe0b594], PELO = [0x17120f, 0x2b1d14, 0x3d2a1c, 0x120f12, 0x4a3222];
const TELA = [0xc8442e, 0x2f6fa5, 0xe8e2d4, 0x3c3f45, 0xc99a34, 0x5f8a5a, 0x7a4a80, 0x9fb8c8, 0xb86434, 0x222831], PANT = [0x2b3a52, 0x3c3a38, 0x6b5a44, 0x1d2026, 0x55606a], ZAP = [0x1a1a1a, 0xd8d8d8, 0x5a3a24];
// qué color puede cambiar en cada modelo
const ROPA = {
  casual_h: { White: TELA, LightBlue: PANT, Red_Dark: ZAP }, casual_m: { White: TELA, Orange: PANT.concat(0x9c5a34) }, poleron: {}, vestido: { LimeGreen: [0x9a3040, 0x2f6fa5, 0x3c6a4a, 0x7a4a80, 0xd0a040, 0x27303c], Red: PELO },
  playa: { White: TELA, Red_Dark: [0xc8442e, 0x2f6fa5, 0x2f8a63, 0xe0b030] }, terno: { Suit: [0x1b1f28, 0x3a3f48, 0x4a4238, 0x24324a], Tie: [0x7a1f2b, 0x24506b, 0x2b2b2b] }, traje_m: {}, campo: { Red: TELA }, obrero: {}, obrera: {}, punk_h: {}, punk_m: {}, aventurera: {}, excursionista: {},
};
const TIPOS = {}, RIGS = []; let scene = null, FPS = 20, mat = null; export const gente = { listo: false, activos: 0 };

export async function abrir(nombre, carpeta = 'quaternius') { // de la etiqueta del .html empaquetado, o del servidor de desarrollo
  const tag = document.getElementById('bb-datos-' + nombre); let buf;
  if (tag) { const s = atob(tag.textContent.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); tag.remove(); buf = u.buffer; } else buf = await (await fetch('/' + carpeta + '/' + nombre + '.bin')).arrayBuffer();
  const n = new DataView(buf).getUint32(4, true); return { cab: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), buf, o: 8 + n };
}
/** Geometría compacta a BufferGeometry; la paleta se aplica aparte */
export function geometria({ buf, o }, t) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(buf, o + t.P, t.n * 4), P = new Float32Array(t.n * 3); for (let i = 0; i < t.n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = t.lo[k] + q[i * 4 + k] / 65535 * t.e[k];
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o + t.N, t.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(t.n > 65535 ? new Uint32Array(buf, o + t.I, t.i) : new Uint16Array(buf, o + t.I, t.i), 1));
  if (t.J != null) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + t.J, t.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + t.W, t.n * 4), 4, true)); }
  return g;
}
const C = new THREE.Color();
export function pintar(arch, t, colores) { const M = new Uint8Array(arch.buf, arch.o + t.M, t.n), c = new Float32Array(t.n * 3); for (let i = 0; i < t.n; i++) c.set(colores[M[i]], i * 3); return new THREE.BufferAttribute(c, 3); }

export async function cargarGente(sc) {
  scene = sc; try {
    const A = await abrir('gente'), { cab, buf, o } = A; FPS = cab.fps; mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84 });
    for (const r of cab.rigs) { const n = r.huesos.length; r.n = n; r.inversas = Array.from({ length: n }, (_, i) => new THREE.Matrix4().fromArray(new Float32Array(buf, o + r.inv, n * 16), i * 16)); r.pre4 = new THREE.Matrix4().fromArray(r.pre); r.cabeza = r.huesos.findIndex(h => /^head$/i.test(h[0]));
      for (const c of Object.values(r.clips)) { c.q = new Int16Array(buf, o + c.Q, c.k * n * 4); c.x = new Float32Array(buf, o + c.X, c.k * c.mueve.length * 3); } RIGS.push(r); }
    for (const t of cab.tipos) TIPOS[t.nombre] = { t, A, base: geometria(A, t), rig: RIGS[t.rig], var: new Map(), libres: [], todos: [], talla: t.clase === 'perro' ? .62 / t.alto[1] : 1 };
    gente.listo = true;
  } catch (e) { console.warn('Peatones simples de respaldo:', e); }
}
const hex = h => C.set(h).toArray();
function variante(T, look) { // geometría con los colores de esta persona; se comparte entre quienes se visten igual
  const k = look.colores ? JSON.stringify(look.colores) : 'v' + look.v; let g = T.var.get(k); if (g) return g; const ropa = ROPA[T.t.nombre] || {}, piel = PIEL[look.v % 5], pelo = PELO[look.v * 3 % 5];
  const cols = T.t.mats.map(([n, c]) => { const f = look.colores?.[n]; if (f != null) return hex(f); if (T.t.clase !== 'gente') return c; if (n === 'Skin') return hex(look.piel ?? piel); if (n === 'Skin_Darker') return hex(look.piel ?? piel).map(v => v * .8); if (/^Hair|^Eyebrows/.test(n)) return hex(look.pelo ?? pelo); const p = ropa[n]; return p ? hex(p[(look.v * 7 + n.length) % p.length]) : c; });
  g = new THREE.BufferGeometry(); for (const [a, b] of Object.entries(T.base.attributes)) g.setAttribute(a, b); g.setIndex(T.base.index); g.setAttribute('color', pintar(T.A, T.t, cols)); T.var.set(k, g); return g;
}
/** Un cuerpo en escena: malla, huesos y mezcla de animaciones */
class Cuerpo {
  constructor(T) {
    this.T = T; const r = T.rig; this.huesos = r.huesos.map(([n], i) => { const b = new THREE.Bone(); b.name = n; b.scale.fromArray(r.esc[i]); return b; }); const pre = new THREE.Group(); pre.matrixAutoUpdate = false; pre.matrix.copy(r.pre4);
    r.huesos.forEach(([, p], i) => (p < 0 ? pre : this.huesos[p]).add(this.huesos[i])); const m = this.m = new THREE.SkinnedMesh(T.base, mat); m.add(pre); m.bind(new THREE.Skeleton(this.huesos, r.inversas), new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.7); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
    this.q = new Float32Array(r.n * 4); this.x = new Float32Array(r.n * 3); this.reset();
  }
  reset() { this.fase = Math.random(); this.t = Math.random() * 9; this.w = { quieto: 1 }; this.golpe = 0; this.hp = null; this.salta = 0; this.y0 = 0; }
  suma(nombre, u, w) { // agrega un cuadro de animación con su peso
    const r = this.T.rig, c = r.clips[nombre], n = r.n, q = this.q, x = this.x; if (!c || w < .004) return 0; const f = clamp(u, 0, 1) * (c.k - 1), a = Math.min(Math.floor(f), c.k - 2), k = f - a, i0 = a * n * 4, i1 = i0 + n * 4;
    for (let h = 0; h < n * 4; h += 4) { const Q = c.q, s = (q[h] * Q[i0 + h] + q[h + 1] * Q[i0 + h + 1] + q[h + 2] * Q[i0 + h + 2] + q[h + 3] * Q[i0 + h + 3] < 0 ? -w : w) / 32767; for (let e = 0; e < 4; e++) q[h + e] += (Q[i0 + h + e] * (1 - k) + Q[i1 + h + e] * k) * s; }
    for (let h = 0; h < n; h++) { const F = c.fijo[h]; x[h * 3] += F[0] * w; x[h * 3 + 1] += F[1] * w; x[h * 3 + 2] += F[2] * w; } const M = c.mueve, m = M.length * 3; M.forEach((h, j) => { const F = c.fijo[h]; for (let e = 0; e < 3; e++) x[h * 3 + e] += (c.x[a * m + j * 3 + e] * (1 - k) + c.x[(a + 1) * m + j * 3 + e] * k - F[e]) * w; }); return w;
  }
  pose(p, dt) {
    const g = p.gait, perro = this.T.t.clase === 'perro', L = this.T.rig.clips, W = this.w, k = 1 - Math.exp(-9 * dt); this.t += dt; if (this.hp != null && p.hp < this.hp && p.down <= 0) this.golpe = .45; this.hp = p.hp; this.golpe = Math.max(0, this.golpe - dt);
    const and = clamp(g / (perro ? .5 : .7), 0, 1), corre = clamp((g - (perro ? 1.9 : 2.3)) / 1.6, 0, 1), paso = perro ? lerp(.85, 2.1, corre) : lerp(1.5, 3.1, corre); this.fase = (this.fase + g * dt / (paso * p.look.scale)) % 1;
    const quieto = p.gesto && L[p.gesto] ? p.gesto : 'quieto', meta = {}; if (p.down > 0) meta.cae = 1; else if (p.punch > 0) meta[p.alt ? 'puño_i' : 'puño_d'] = 1; else if (this.golpe > 0) meta.golpe = 1; else { meta[quieto] = 1 - and; meta.camina = and * (1 - corre); meta.corre = and * corre; }
    let s = 0; for (const n in meta) W[n] ??= 0; for (const n in W) { W[n] += ((meta[n] || 0) - W[n]) * (p.down > 0 || p.punch > 0 ? Math.min(1, k * 2.2) : k); if (W[n] < .004 && !meta[n]) delete W[n]; else s += W[n]; } this.q.fill(0); this.x.fill(0);
    for (const n in W) { const c = L[n]; if (!c) continue; let u; if (n === 'camina' || n === 'corre') u = this.fase; else if (n === 'cae') { const ya = (p.downMax || 0) - p.down; u = Math.min(ya / c.dur * 1.4, 1); if (p.hp > 0) u = Math.min(u, p.down / .9); if (p.down <= 0) u = 0; } else if (n.startsWith('puño')) u = 1 - clamp(p.punch / .32, 0, 1); else if (n === 'golpe') u = 1 - this.golpe / .45; else u = this.t / c.dur % 1; this.suma(n, u, W[n] / s); }
    for (let i = 0; i < this.huesos.length; i++) { const b = this.huesos[i]; b.quaternion.set(this.q[i * 4], this.q[i * 4 + 1], this.q[i * 4 + 2], this.q[i * 4 + 3]).normalize(); b.position.set(this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]); }
    if (p.gazeYaw || p.gazePitch) this.mira(p.gazeYaw, p.gazePitch); if (!perro) this.gestos(p, k);
  }
  // ---- lo que no traen los modelos: manos arriba, salto y nado, sobre la animación en curso ----
  gestos(p, k) {
    const o = this.o ??= { manos: 0, aire: 0, nada: 0 }, vivo = p.down <= 0; o.manos += ((p.handsUp && vivo ? 1 : 0) - o.manos) * k; o.nada += ((p.swim && vivo ? 1 : 0) - o.nada) * k; o.aire += ((p.air && !p.swim && vivo ? 1 : 0) - o.aire) * Math.min(1, k * 1.4);
    const t = this.t; for (const [l, s] of [['L', 1], ['R', -1]]) {
      if (o.manos > .01) { this.apunta('UpperArm.' + l, s * .8, .6, .1, o.manos); this.apunta('LowerArm.' + l, -s * .12, 1, .12, o.manos); }
      if (o.nada > .01) { const a = t * 4.2 + (s > 0 ? 0 : Math.PI), q = Math.sin(t * 8 + (s > 0 ? 0 : Math.PI)) * .28; this.apunta('UpperArm.' + l, s * .3, Math.cos(a), Math.sin(a), o.nada); this.apunta('LowerArm.' + l, s * .1, Math.cos(a + .35), Math.sin(a + .35), o.nada); this.pierna(l, [s * .07, -1, q], [s * .03, -1, q - .2], o.nada); }
      if (o.aire > .01) { this.apunta('UpperArm.' + l, s * .75, -.45, s * .35, o.aire * .8); this.apunta('LowerArm.' + l, s * .35, .1, .8, o.aire * .8); this.pierna(l, s > 0 ? [.08, -.62, .72] : [-.08, -1, -.12], s > 0 ? [.04, -.9, -.4] : [-.04, -.72, -.7], o.aire); }
    }
  }
  hueso(n) { const m = this.T.rig.porNombre ??= Object.fromEntries(this.T.rig.huesos.map(([q], i) => [q, i])); return m[n]; }
  /** Gira un hueso hasta que apunte hacia (x, y, z) en los ejes del cuerpo */
  apunta(n, x, y, z, w) {
    const r = this.T.rig, i = this.hueso(n), b = this.huesos[i]; r.preQ ??= new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(r.pre4)); const c = []; for (let h = r.huesos[i][1]; h >= 0; h = r.huesos[h][1]) c.unshift(this.huesos[h].quaternion); QP.copy(r.preQ); for (const q of c) QP.multiply(q);
    V1.set(0, 1, 0).applyQuaternion(b.quaternion).applyQuaternion(QP).normalize(); QG.setFromUnitVectors(V1, V2.set(x, y, z).normalize()); QI.identity().slerp(QG, w); b.quaternion.premultiply(QP).premultiply(QI).premultiply(QP.invert()).normalize();
  }
  mundo(i, M) { M.identity(); for (let h = i; h >= 0; h = this.T.rig.huesos[h][1]) { this.huesos[h].updateMatrix(); M.premultiply(this.huesos[h].matrix); } return M; }
  /** Muslo y canilla; el pie cuelga de otro hueso, así que se lleva a mano hasta el tobillo */
  pierna(l, A, B, w) { const c = this.hueso('LowerLeg.' + l), p = this.hueso('Foot.' + l), f = this.huesos[p], P = this.T.rig.huesos[p][1]; this.mundo(c, M1).invert().multiply(this.mundo(p, M2)); this.apunta('UpperLeg.' + l, ...A, w); this.apunta('LowerLeg.' + l, ...B, w); this.mundo(c, M2).multiply(M1); if (P >= 0) M2.premultiply(this.mundo(P, M1).invert()); M2.decompose(f.position, f.quaternion, V1); }
  mira(yaw, pitch) { // gira la cabeza en los ejes del cuerpo
    const r = this.T.rig, i = r.cabeza; if (i < 0) return; const c = []; for (let h = r.huesos[i][1]; h >= 0; h = r.huesos[h][1]) c.unshift(this.huesos[h].quaternion); r.preQ ??= new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(r.pre4)); QP.copy(r.preQ); for (const q of c) QP.multiply(q);
    QG.setFromEuler(E.set(pitch, yaw * .8, 0, 'YXZ')); this.huesos[i].quaternion.premultiply(QP).premultiply(QG).premultiply(QP.invert());
  }
}
/** Gorra de servicio: se mide la cabeza una vez y se cuelga de su hueso */
function ponerGorra(c, color) {
  if (c.gorra) { c.gorra.visible = !!color; if (!color) return; } else {
    const T = c.T, m = c.m, i = T.rig.cabeza, g = m.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, v = new THREE.Vector3(), b = new THREE.Box3(); const P = m.position.clone(), H = m.rotation.y, S = m.scale.x; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.updateMatrixWorld(true);
    for (let k = 0; k < J.count; k += 2) if (J.getX(k) === i && W.getX(k) > .6) b.expandByPoint(m.applyBoneTransform(k, v.fromBufferAttribute(g.attributes.position, k)));
    const o = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), r = Math.max(s.x, s.z) / 2, G = new THREE.Group(), n = new THREE.MeshStandardMaterial({ roughness: .9 }), copa = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.03, r * .42, 18), n), cinta = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, r * .3, 18), new THREE.MeshStandardMaterial({ color: 0x141a14, roughness: .6 })), visera = new THREE.Mesh(new THREE.CylinderGeometry(r * .95, r * .95, r * .06, 18, 1, false, -1.2, 2.4), new THREE.MeshStandardMaterial({ color: 0x101210, roughness: .25 }));
    copa.position.y = r * .3; visera.position.set(0, -r * .1, r * .38); visera.rotation.x = .22; G.add(copa, cinta, visera); G.traverse(q => { q.castShadow = true; }); G.position.set(o.x, b.max.y - r * .3, o.z); G.updateMatrix(); G.applyMatrix4(c.huesos[i].matrixWorld.clone().invert()); c.huesos[i].add(G); c.gorra = G; c.paño = n; m.position.copy(P); m.rotation.y = H; m.scale.setScalar(S);
  } c.paño.color.set(color);
}
const QI = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), QP = new THREE.Quaternion(), QG = new THREE.Quaternion(), E = new THREE.Euler(); let cuadro = 0;
export function dibujarGente(lista, dt, cam) {
  if (!gente.listo) return; cuadro++; let n = 0;
  for (const p of lista) {
    const T = TIPOS[p.look.modelo]; if (!T) continue; const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
    if (p.hidden || d > DOWN) { soltar(p); continue; } let c = p.cuerpo; if (!c) { c = p.cuerpo = T.libres.pop() || new Cuerpo(T); if (!T.todos.includes(c)) T.todos.push(c); c.reset(); c.m.geometry = variante(T, p.look); c.m.visible = true; }
    c.visto = cuadro; c.salta += dt; const cada = d < 30 ? 1 : d < 70 ? 2 : 4; if ((cuadro + (c.turno ??= n)) % cada === 0 || !c.puesto) { c.pose(p, Math.min(.2, c.salta)); c.salta = 0; c.puesto = true; }
    if (p.look.gorra || c.gorra) ponerGorra(c, p.look.gorra);
    const m = c.m; m.position.set(p.x, p.y + (p.swim ? .55 : 0), p.z); m.rotation.set(p.swim && p.down <= 0 ? 1.05 : 0, p.h, 0, 'YXZ'); m.scale.setScalar(p.look.scale); m.castShadow = d < 75; n++; c.dueño = p;
  }
  gente.activos = n; for (const T of Object.values(TIPOS)) for (const c of T.todos) if (c.dueño && c.visto !== cuadro) soltar(c.dueño);
}
/** Retratos de los protagonistas para elegir personaje: se dibujan una vez, al cargar */
export function retratos(renderer, looks, fondo) {
  if (!gente.listo) return []; const antes = scene, s = new THREE.Vector2(), pr = renderer.getPixelRatio(), W = 480, H = 600; renderer.getSize(s); scene = new THREE.Scene(); scene.background = fondo; scene.add(new THREE.HemisphereLight(0xffe2c8, 0x5a4a5c, 1.7)); const sol = new THREE.DirectionalLight(0xffc890, 3); sol.position.set(2.4, 2.6, 3); const luz = new THREE.DirectionalLight(0x7fb4e8, 1.6); luz.position.set(-3, 2, -2); scene.add(sol, luz);
  const cam = new THREE.PerspectiveCamera(25, W / H, .1, 20); cam.position.set(0, 1.3, 3.5); cam.lookAt(0, 1.08, 0); renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const L = looks.map((look, i) => { const c = new Cuerpo(TIPOS[look.modelo]); c.m.geometry = variante(c.T, look); c.m.rotation.y = [.32, -.2, -.36][i % 3]; c.m.scale.setScalar(look.scale); for (let k = 0; k < 4; k++) c.pose({ gait: 0, look, hp: 100, down: 0, punch: 0 }, .1); if (fondo?.isTexture) fondo.offset.x = i * .26; renderer.setRenderTarget(null); renderer.render(scene, cam); const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d').drawImage(renderer.domElement, 0, 0); scene.remove(c.m); c.m.skeleton.dispose(); return o; });
  renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y); scene = antes; return L;
}
export function soltar(p) { const c = p?.cuerpo; if (!c) return; p.cuerpo = null; c.m.visible = false; c.puesto = false; c.dueño = null; c.T.libres.push(c); }

// ---------- quién camina por dónde ----------
const conModelo = (modelo, extra = {}) => ({ modelo, v: Math.floor(Math.random() * 10), scale: (/(_m|vestido|obrera|aventurera)$/.test(modelo) ? .87 : .94) + Math.random() * .06, ...extra });
export function aspecto(x, z, noche = false) {
  const mar = surfaceAt(x, z) === SURF.sand || shoreDist(x, z) < 90, L = ['casual_h', 'casual_h', 'casual_m', 'casual_m', 'poleron', 'poleron', 'vestido', 'obrero', 'obrero', 'obrera', 'campo', ...(noche ? ['punk_h', 'punk_m', 'poleron'] : mar ? ['playa', 'playa', 'playa', 'excursionista', 'aventurera'] : ['terno', 'traje_m']), ...(Math.random() < .25 ? ['punk_h', 'punk_m', 'excursionista'] : [])];
  return conModelo(pick(L));
}
export const carabinero = () => conModelo('terno', { v: 0, colores: { Suit: 0x3d5a40, Tie: 0x22302a, White: 0xb9c4a8, Black: 0x141614 }, gorra: 0x4a6a4e });

// ---------- vecinos con nombre: esperan junto a su marca ----------
export function crearVecinos(G, Person) {
  const S = G.story.spots, V = [
    ['Tía Rosa', S.rosa, conModelo('vestido', { scale: .86, piel: 0xb98260, pelo: 0x8d8a86, colores: { Skin: 0xb98260, Brown: 0x8d8a86, LimeGreen: 0x7a2f45, Red: 0x9a9691 } })],
    ['El Chungungo', S.taller, conModelo('campo', { scale: .97, piel: 0xa87450, colores: { Skin: 0xa87450, LightBlue: 0x24405e, Red: 0x3c3f45 } })],
    ['Don Lalo', S.lalo, conModelo('excursionista', { scale: .95, piel: 0xb07a55, pelo: 0xb9b6b0, colores: { Skin: 0xb07a55, Hair: 0xb9b6b0, Eyebrows: 0x8f8c86 } })]];
  G.vecinos = V.map(([nombre, s, look]) => { let x = s.x, z = s.z; for (let k = 0; k < 40; k++) { const a = s.h + Math.PI / 2 + k * 2.4, r = 3.6 + k * .12, qx = s.x + Math.sin(a) * r, qz = s.z + Math.cos(a) * r, f = surfaceAt(qx, qz); if (f === SURF.road || f === SURF.sea || collide(qx, qz, .5, heightAt(qx, qz) + .4).hit) continue; x = qx; z = qz; break; } const p = new Person(x, z, look); Object.assign(p, { keep: true, npc: nombre, casa: { x, z, h: Math.atan2(s.x - x, s.z - z) } }); p.h = p.casa.h; G.people.push(p); return p; });
}
// ---------- perros del barrio: pasean, se echan a mirar y arrancan de los autos ----------
export function moverVecinos(G, dt, Person) {
  const J = G.player, f = G.focus;
  for (const p of G.vecinos || []) { if (p.hp < 100 && p.down <= 0) p.hp = 100; const c = p.casa, dx = c.x - p.x, dz = c.z - p.z, lejos = Math.hypot(dx, dz), d = Math.hypot(f.x - p.x, f.z - p.z); p.move(dt, dx, dz, lejos > .5 ? 1.5 : 0); if (lejos <= .5 && p.down <= 0) { const h = d < 16 ? Math.atan2(f.x - p.x, f.z - p.z) : c.h; p.h += clamp(wrapAngle(h - p.h), -3 * dt, 3 * dt); } p.gesto = d < 16 && d > 6 && Math.hypot(f.vx, f.vz) < 9 ? 'saluda' : null; }
  const D = G.perros ??= []; if (!gente.listo) return; G.perroT = (G.perroT || 0) - dt;
  if (G.perroT <= 0) { G.perroT = 1; for (const p of [...D]) if (Math.hypot(p.x - f.x, p.z - f.z) > 130) { soltar(p); D.splice(D.indexOf(p), 1); }
    if (D.length < 6 && G.city.local.length) { const q = G.city.spot(G.fresh ? 12 : 35, e => (e.width / 2 + 1.6) * (Math.random() < .5 ? 1 : -1), 95); if (q) { const n = pick(['husky', 'shiba']), p = new Person(q.x, q.z, { modelo: n, v: 0, scale: TIPOS[n].talla * (.85 + Math.random() * .25), colores: pick(PELAJE[n]) }); Object.assign(p, { perro: true, casa: { x: q.x, z: q.z }, meta: { x: q.x, z: q.z }, rato: 2 + Math.random() * 5 }); D.push(p); } } }
  for (const p of D) {
    let sx = 0, sz = 0; for (const v of G.vehicles) { const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz), s = Math.hypot(v.vx, v.vz); if (s > 2 && d < 4 + s * .7 && dx * v.vx + dz * v.vz > -s) { const l = Math.sign(dx * v.vz - dz * v.vx) || 1; sx += v.vz / s * l + dx / d * .4; sz -= v.vx / s * l - dz / d * .4; } } if (J.punch > 0 && !G.car && Math.hypot(J.x - p.x, J.z - p.z) < 5) { sx += p.x - J.x; sz += p.z - J.z; p.huye = 2; }
    if (sx || sz) { p.move(dt, sx, sz, 6.5); p.gesto = null; p.rato = 1; p.meta = { x: p.x, z: p.z }; continue; } if (p.huye > 0) { p.huye -= dt; p.move(dt, p.x - J.x, p.z - J.z, 5.5); continue; }
    const dj = Math.hypot(J.x - p.x, J.z - p.z), dx = p.meta.x - p.x, dz = p.meta.z - p.z, d = Math.hypot(dx, dz);
    if (!G.car && dj < 7 && dj > 1.6 && p.amigo) { p.move(dt, J.x - p.x, J.z - p.z, dj > 3.5 ? 3 : 1.4); p.gesto = null; continue; } // algunos te siguen un rato
    if (d > .6 && p.rato <= 0) { p.move(dt, dx, dz, 1.15); p.trabado = p.gait < .2 ? (p.trabado || 0) + dt : 0; if (p.trabado > 1.5) { p.meta = { x: p.x, z: p.z }; p.trabado = 0; } p.gesto = null; }
    else { p.move(dt, 0, 0, 0); if (p.rato <= 0) { p.rato = 3 + Math.random() * 9; p.gesto = pick(['mira', 'come', null]); p.amigo = Math.random() < .35; } if ((p.rato -= dt) <= 0) { const a = Math.random() * 6.28, r = 4 + Math.random() * 11, x = p.casa.x + Math.sin(a) * r, z = p.casa.z + Math.cos(a) * r, s = surfaceAt(x, z); if (s !== SURF.road && s !== SURF.sea) p.meta = { x, z }; } }
  }
}
const PELAJE = { husky: [null], shiba: [null] };
