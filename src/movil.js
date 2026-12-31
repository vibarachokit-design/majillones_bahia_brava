// Recortes para que la ciudad quepa en un celular o en un computador sin tarjeta de video. Con el nivel completo nada de esto se activa.
import * as THREE from 'three';
import { MOVIL, LIGERO, MINIMO } from './equipo.js';
export { MOVIL, LIGERO, MINIMO };
export const SOMBRA = MINIMO ? { cerca: 1024, lejos: 1024, radio: 110 } : LIGERO ? { cerca: 1024, lejos: 2048, radio: 150 } : { cerca: 4096, lejos: 4096, radio: 330 };

const LEJOS = MINIMO ? 260 : 320, ARBOL = MINIMO ? [22, 150] : [48, 230], fijos = new Set(), mallas = [], bosques = []; let raices = [], px = 1e9, pz = 1e9;
const M = new THREE.Matrix4(), V = new THREE.Vector3();

/** Una de cada n caras: a la distancia un árbol se ve igual */
function rala(g, n) { const s = g.index ? g.toNonIndexed() : g, r = new THREE.BufferGeometry(), c = Math.floor(s.attributes.position.count / 3), k = Math.ceil(c / n); for (const [name, a] of Object.entries(s.attributes)) { const t = a.itemSize * 3, o = new a.array.constructor(k * t); for (let i = 0; i < k; i++) o.set(a.array.subarray(i * n * t, i * n * t + t), i * t); r.setAttribute(name, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); } return r; }
/** Normales de 12 a 4 bytes y colores de 12 a 8; la copia de la memoria se suelta al llegar a la tarjeta gráfica */
function comprimir(g) {
  const pasa = (name, T, paso, k) => { const a = g.attributes[name]; if (!(a?.array instanceof Float32Array) || a.itemSize !== 3 || a.usage !== THREE.StaticDrawUsage) return; const n = a.count, o = new T(n * paso); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const v = a.array[i * 3 + j]; if (v > 1.001 || v < -1.001) return; o[i * paso + j] = Math.round(v * k); } const b = new THREE.InterleavedBuffer(o, paso); b.onUpload(function () { this.array = null; }); g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, 3, 0, true)); };
  pasa('normal', Int8Array, 4, 127); pasa('color', Uint16Array, 4, 65535);
}
function achicar(t, max) { const i = t.image; if (!i || !(i instanceof ImageBitmap || i instanceof HTMLImageElement) || Math.max(i.width, i.height) <= max) return; const k = max / Math.max(i.width, i.height), c = document.createElement('canvas'); c.width = Math.max(1, i.width * k | 0); c.height = Math.max(1, i.height * k | 0); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; i.close?.(); }

/** Una malla que cubre media ciudad se parte en baldosas: así solo se dibujan las que están a la vista */
const LADO = 220;
function partir(o) {
  const g = o.geometry, ix = g.index?.array, P = g.attributes.position, n = (ix ? ix.length : P.count) / 3, p = o.position, q = o.rotation;
  if (o.isInstancedMesh || !o.isMesh || Array.isArray(o.material) || o.children.length || o.userData.base || n < 20000 || g.boundingSphere.radius < 120 || p.x || p.z || q.x || q.y || q.z || g.morphAttributes.position || Object.values(g.attributes).some(a => a.isInterleavedBufferAttribute)) return [o];
  const v = k => ix ? ix[k] : k, celdas = new Map(); for (let t = 0; t < n; t++) { const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2), k = Math.floor((P.getX(a) + P.getX(b) + P.getX(c)) / 3 / LADO) + ',' + Math.floor((P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3 / LADO); let l = celdas.get(k); if (!l) celdas.set(k, l = []); l.push(a, b, c); }
  if (celdas.size < 2) return [o]; const R = [];
  for (const l of celdas.values()) {
    const nuevo = new Map(), orden = [], I = l.map(a => { let k = nuevo.get(a); if (k === undefined) { nuevo.set(a, k = orden.length); orden.push(a); } return k; }), r = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize, d = new a.array.constructor(orden.length * s); orden.forEach((w, i) => { for (let j = 0; j < s; j++) d[i * s + j] = a.array[w * s + j]; }); r.setAttribute(name, new THREE.BufferAttribute(d, s, a.normalized)); }
    r.setIndex(ix ? new THREE.BufferAttribute(orden.length > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1) : null); r.computeBoundingSphere(); const m = new THREE.Mesh(r, o.material); m.name = o.name; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.position.copy(o.position); m.visible = o.visible; m.customDepthMaterial = o.customDepthMaterial; o.parent.add(m); m.updateMatrixWorld(true); R.push(m);
  }
  o.removeFromParent(); return R;
}
/** Se sube a la tarjeta solo la parte usada de cada grupo repetido, no toda su capacidad */
let grupos = [], vez = 0;
export function subidas(scene) {
  if (vez++ % 120 === 0) { grupos = []; scene.traverse(o => { if (o.isInstancedMesh) grupos.push(o); }); }
  for (const m of grupos) { const n = m.count, G = m.geometry.attributes; if (n >= m.instanceMatrix.count) continue; for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * a.itemSize); } for (const k in G) { const a = G[k]; if (a.isInstancedBufferAttribute && !a.isInterleavedBufferAttribute) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * a.itemSize); } } }
}

/** Se llama una vez, con la ciudad armada y antes del primer cuadro. raiz: grupos que no se mueven */
export function aligerar(scene, raiz) {
  if (!LIGERO) return; raices = raiz; const vistas = new Set();
  for (const r of raiz) { r.updateMatrixWorld(true); const L = []; r.traverse(o => { if (o.isMesh) L.push(o); });
    for (const z of L) { if (!z.isInstancedMesh && !z.geometry.boundingSphere) z.geometry.computeBoundingSphere(); for (const o of partir(z)) {
      if (o.castShadow) fijos.add(o); const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      if (o.userData.arbol) { const lod = new THREE.InstancedMesh(rala(g, 4), o.material, o.count); lod.castShadow = lod.receiveShadow = true; o.parent.add(lod); fijos.add(lod); lod.frustumCulled = o.frustumCulled = false; bosques.push({ cerca: o, lejos: lod, m: o.instanceMatrix.array.slice(), n: o.count }); }
      else if (!o.isInstancedMesh && o.visible && g.boundingSphere.radius < 420) mallas.push({ o, l: o.name === 'roads' ? 500 : LEJOS, r: g.boundingSphere.radius, c: g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld) });
      if (!o.isInstancedMesh && !o.userData.base && !vistas.has(g)) { vistas.add(g); comprimir(g); }
    } } }
  const tx = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m) { if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; for (const v of Object.values(m)) if (v?.isTexture && !tx.has(v)) { tx.add(v); achicar(v, MINIMO ? 512 : 1024); } } });
}
/** Oculta lo que queda lejos y reparte los árboles entre detallados y ralos */
export function recortar(f) {
  if (!LIGERO || Math.hypot(f.x - px, f.z - pz) < 10) return; px = f.x; pz = f.z;
  for (const { o, r, c, l } of mallas) o.visible = Math.hypot(c.x - px, c.z - pz) - r < l;
  for (const b of bosques) { let a = 0, l = 0; const A = b.cerca.instanceMatrix, L = b.lejos.instanceMatrix; for (let i = 0; i < b.n; i++) { const k = i * 16, d = Math.hypot(b.m[k + 12] - px, b.m[k + 14] - pz); if (d < ARBOL[0]) A.array.set(b.m.subarray(k, k + 16), a++ * 16); else if (d < ARBOL[1]) L.array.set(b.m.subarray(k, k + 16), l++ * 16); } b.cerca.count = a; b.lejos.count = l; b.cerca.visible = a > 0; b.lejos.visible = l > 0; A.needsUpdate = L.needsUpdate = true; }
}
/** Reparte quién proyecta sombra en este cuadro: lo fijo (de tarde en tarde) o lo que se mueve (siempre) */
const apagados = [];
export function turnoSombra(scene, general) {
  if (general) { const ve = o => { if (raices.includes(o)) return; if (o.isMesh && o.castShadow) { o.castShadow = false; apagados.push(o); } for (const h of o.children) ve(h); }; ve(scene); }
  for (const o of fijos) o.castShadow = general;
}
export function finSombra() { for (const o of apagados) o.castShadow = true; apagados.length = 0; }
/** Alto de visión que mantiene un ancho razonable con el teléfono de pie */
export const vision = (fov, aspecto) => aspecto >= 1 ? fov : Math.max(fov, Math.min(84, 2 * Math.atan(Math.tan(.40) / aspecto) * 180 / Math.PI));
