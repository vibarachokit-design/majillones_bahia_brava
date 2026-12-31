// Objetos de calle, caleta y puerto (modelos de Quaternius, CC0). Los livianos salen volando si los choca un auto.
import { LIGERO, MINIMO } from './movil.js';
const LEJO = MINIMO ? .6 : 1; // hasta dónde se ven los objetos sueltos
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { world, graph, heightAt, terrainAt, surfaceAt, SURF, collide, addSegment, nearestEdge, shoreDist, clamp } from './world.js';
import { rng, Builder } from './geo.js';
import { abrir, geometria, pintar } from './gente.js';
import { props } from './props.js';

// mayor medida en metros, si es sólido (no se mueve) y desde qué distancia se dibuja
const TIPO = {
  bolsas: [.95, 0, 90], contenedor_basura: [2.1, 1, 160], basurero: [1.12, 0, 110], tarro: [.95, 0, 90], banca: [1.75, 1, 120], grifo: [.85, 1, 90], pallet: [1.25, 0, 100], gas: [.72, 0, 80], tambor: [.9, 0, 110], cajas: [1.05, 0, 80], cono: [.72, 0, 110], barrera: [1.6, 0, 130], neumaticos: [1.05, 1, 110],
  puesto: [3.2, 1, 170], balde_pescado: [.48, 0, 70], cana: [2.3, 0, 60], bote: [4.6, 1, 220], salvavidas: [5.2, 1, 220], balsa: [2.6, 1, 150], cont_verde: [6.06, 1, 420], cont_rojo: [6.06, 1, 420], cont_azul: [2.9, 1, 300], mesa: [1.8, 1, 110], cajon: [.75, 0, 100], atun: [1.15, 0, 70],
  lancha: [8.6, 1, 420], juegos: [9.6, 1, 260], carro: [2.94, 1, 200], quitasol_r: [2.4, 0, 230], quitasol_a: [2.4, 0, 230], reposera_r: [.95, 0, 130], reposera_a: [.95, 0, 130], mesita: [.94, 0, 90], toalla: [1.8, 0, 110], salvavida_aro: [.75, 0, 90], flotador: [1.05, 0, 100], pelota: [.24, 0, 60], caja_pesca: [.56, 0, 60], balde_metal: [.3, 0, 60], balde_blanco: [.42, 0, 60], chinguillo: [.95, 0, 70],
};
const M = {}, lista = [], sueltos = new Set(), O = new THREE.Object3D(); O.rotation.order = 'YXZ'; let hecho = false; export const objetos = { lista, M };
const R = rng(2207);

export async function cargarObjetos(scene) {
  try {
    const A = await abrir('objetos'), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
    for (const t of A.cab.tipos) { const d = TIPO[t.nombre]; if (!d) continue; const g = geometria(A, t), k = d[0] / Math.max(...t.e); g.setAttribute('color', pintar(A, t, t.mats)); g.scale(k, k, k); g.computeBoundingBox(); M[t.nombre] = { g, mat, w: t.e[0] * k, h: t.e[1] * k, d: t.e[2] * k, solido: d[1], ve: d[2], cerca: [] }; }
    await cargarCosas(); prepararSuelo(); repartir(); repartirCosas(); for (const [n, m] of Object.entries(M)) { m.n = lista.filter(o => o.n === n).length; if (!m.n) continue; if (LIGERO) { const kc = (m.partes || [m]).reduce((s, p) => s + (p.g.index?.count ?? p.g.attributes.position.count) / 3, 0); m.ve = Math.min(m.ve, m.h > 2 ? 110 : 60, kc > 1500 ? 28 + m.h * 14 : 999); } m.mallas = (m.partes || [m]).map(p => { const k = new THREE.InstancedMesh(p.g, p.mat, m.n); k.count = 0; k.frustumCulled = false; k.receiveShadow = true; k.castShadow = !LIGERO || m.h > .8; scene.add(k); return k; }); m.mesh = m.mallas[0]; for (const k of m.mallas) k.instanceMatrix = m.mesh.instanceMatrix; } hecho = true;
  } catch (e) { console.warn('Sin objetos de calle:', e); }
}
// Altura del suelo que se ve: heightAt redondea a 1 m y en las veredas inclinadas se nota en los objetos chicos
const GR = 8, malla = new Map();
function prepararSuelo() {
  for (const n of ['base', 'land', 'paths', 'walks']) { const g = world.meshes[n]?.geometry; if (!g) continue; const p = g.attributes.position, ix = g.index?.array, N = ix ? ix.length : p.count;
    for (let t = 0; t < N; t += 3) { const q = [0, 1, 2].map(k => ix ? ix[t + k] : t + k), X = q.map(v => p.getX(v)), Y = q.map(v => p.getY(v)), Z = q.map(v => p.getZ(v)), T = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]; if (Math.max(...Y) < 0) continue;
      for (let i = Math.floor(Math.min(...X) / GR); i <= Math.floor(Math.max(...X) / GR); i++) for (let j = Math.floor(Math.min(...Z) / GR); j <= Math.floor(Math.max(...Z) / GR); j++) { const k = i * 4096 + j; let L = malla.get(k); if (!L) malla.set(k, L = []); L.push(T); } } }
}
export function piso(x, z) {
  const h = heightAt(x, z); if (Math.abs(h - terrainAt(x, z)) > .02) return h; let y = -9; // plataformas y muelles ya son exactos
  for (const T of malla.get(Math.floor(x / GR) * 4096 + Math.floor(z / GR)) || []) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = T, D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; y = Math.max(y, u * ay + v * by + (1 - u - v) * cy); }
  return y < h - .3 ? h + .07 : y - h < 1 ? y : h; // en la plaza el piso nuevo va 7 cm sobre el terreno y tapa la malla original
}
const EVITAR = []; export const evitar = (x, z, r) => EVITAR.push([x, z, r]);
/** Pone un objeto si el lugar está libre. sobre: altura extra (algo encima de una mesa) */
function pon(n, x, z, h = 0, { r = null, suelo = null, sobre = 0, fuerza = false, min = 1 } = {}) {
  const m = M[n]; if (!m) return null; const rad = r ?? Math.max(m.w, m.d) / 2, s = surfaceAt(x, z); let y = piso(x, z);
  if (!fuerza) { if (s === SURF.road || s === SURF.sea || y < min || (suelo && !suelo.includes(s)) || collide(x, z, rad + .12, y + .4).hit) return null; for (const a of [0, 1.57, 3.14, 4.71]) { const px = x + Math.sin(a) * rad, pz = z + Math.cos(a) * rad; if (surfaceAt(px, pz) === SURF.road || Math.abs(heightAt(px, pz) - y) > .35 + rad * .12) return null; }
    if (EVITAR.some(e => Math.hypot(e[0] - x, e[1] - z) < e[2] + rad) || lista.some(o => Math.abs(o.x - x) < 9 && Math.hypot(o.x - x, o.z - z) < rad + o.rad + .1) || props.lamps.some(l => Math.abs(l.x - x) < 9 && Math.hypot(l.x - x, l.z - z) < rad + .3)) return null; }
  let rx = 0, rz = 0; // los grandes siguen la pendiente
  if (m.solido && !sobre && n !== 'grifo') { const c = Math.cos(h), q = Math.sin(h), a = m.w * .4, b = m.d * .4, H = (u, v) => piso(x + u * c + v * q, z - u * q + v * c), w1 = H(a, 0), w0 = H(-a, 0), d1 = H(0, b), d0 = H(0, -b); if (/bot|salva|balsa|puesto|cont_|mesa/.test(n)) { rx = -Math.atan2(d1 - d0, 2 * b); rz = Math.atan2(w1 - w0, 2 * a); y = (w0 + w1 + d0 + d1) / 4; } else y = Math.min(y, w0, w1, d0, d1) + .01; }
  const o = { n, m, x, y: y + sobre, z, h, rad, rx, rz }; o.casa = { x, y: o.y, z, h }; lista.push(o);
  if (m.solido) { const c = Math.cos(h), q = Math.sin(h), a = (m.base?.[0] ?? m.w) / 2, b = (m.base?.[1] ?? m.d) / 2, u0 = m.base?.[2] ?? 0, v0 = m.base?.[3] ?? 0, P = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + (u + u0) * c + (v + v0) * q, z - (u + u0) * q + (v + v0) * c]); for (let i = 0; i < 4; i++) addSegment(...P[i], ...P[(i + 1) % 4], y - .5, y + m.h); }
  return o;
}
/** Busca un hueco cerca en espiral */
function cerca(n, x, z, h, op = {}, max = 26) { for (let k = 0; k < 70; k++) { const a = k * 2.4 + R(), r = Math.sqrt(k / 70) * max, o = pon(n, x + Math.sin(a) * r, z + Math.cos(a) * r, typeof h === 'function' ? h() : h, op); if (o) return o; } return null; }
const lugar = n => world.data.places.find(p => p.name.startsWith(n)), giro = () => R() * 6.28, borde = p => { const q = nearestEdge(p.x, p.z), e = q.e, s = Math.sign((p.x - q.x) * -e.dz + (p.z - q.z) * e.dx) || 1; return { e, s, t: q.t, h: Math.atan2(e.dx, e.dz) }; };
/** Punto en la vereda: distancia t por la calle, lado s, separación o desde la solera */
const vereda = (e, s, t, o) => [e.a.x + e.dx * t - e.dz * s * (e.width / 2 + o), e.a.z + e.dz * t + e.dx * s * (e.width / 2 + o)];
function repartir() {
  // calles del pueblo: basura, balones de gas, cajas, grifos
  for (const e of graph.edges) {
    if (e.len < 24 || !['residential', 'tertiary', 'secondary', 'living_street', 'unclassified'].includes(e.cls)) continue; const h = Math.atan2(e.dx, e.dz), cx = (e.a.x + e.b.x) / 2, cz = (e.a.z + e.b.z) / 2; if (cx < -1250 || cx > 1000 || cz > 0) continue;
    for (let t = 9 + R() * 22; t < e.len - 8; t += 24 + R() * 38) { const s = R() < .5 ? 1 : -1, u = R(), P = o => vereda(e, s, t, o), q = h + s * Math.PI / 2;
      if (u < .24) pon('basurero', ...P(1.9), q + Math.PI); else if (u < .4) { if (pon('bolsas', ...P(1.8), giro()) && R() < .5) pon('basurero', ...vereda(e, s, t + 1.4, 1.9), q + Math.PI); } else if (u < .5) pon('tarro', ...P(1.7), giro()); else if (u < .6) { for (let k = 0, n = 1 + R() * 3; k < n; k++) pon('gas', ...vereda(e, s, t + k * .48, 2.1), giro()); } else if (u < .68) { if (pon('cajas', ...P(1.9), giro())) pon('cajas', ...vereda(e, s, t + .8, 2), giro()); } else if (u < .74) pon('grifo', ...P(.45), q); else if (u < .79) pon('contenedor_basura', ...P(2.3), q); else if (u < .83) pon('banca', ...P(2), q + Math.PI); else if (u < .86) pon('neumaticos', ...P(2.45), giro()); }
  }
  // locales: una banca y un basurero a la entrada
  for (const p of world.data.places) if (/restaurant|bakery|pharmacy|bank|hospital|townhall|school|sports|theatre|police|general/.test(p.kind)) { const b = borde(p); for (const [n, d, o, g] of [['banca', 4, 2, 0], ['tarro', 5.6, 1.7, 0], ['banca', -5, 2, 0]]) pon(n, ...vereda(b.e, b.s, clamp(b.t + d, 3, b.e.len - 3), o), b.h + b.s * Math.PI / 2 + Math.PI + g); }
  // caleta y muelles
  const caleta = lugar('Muelle Pesquero'), cal = (x, z) => { for (const [n, k] of [['puesto', 3], ['mesa', 2], ['balde_pescado', 7], ['cajon', 7], ['tambor', 3], ['pallet', 2], ['basurero', 1]]) for (let i = 0; i < k; i++) { const o = cerca(n, x, z, giro, {}, 24); if (o && n === 'mesa') for (const d of [-.42, .42]) pon('atun', o.x + Math.cos(o.h) * d * .9, o.z - Math.sin(o.h) * d * .9, o.h + Math.PI / 2, { sobre: o.m.h, fuerza: true }); if (o && n === 'cajon' && R() < .5) pon('cajon', o.x, o.z, o.h + .3, { sobre: o.m.h, fuerza: true }); } };
  if (caleta) { const b = borde(caleta); cal(...vereda(b.e, b.s, b.t, 9)); }
  // botes varados y balsas en la arena
  const arena = { suelo: [SURF.sand] }; for (const [x, z, n] of [[-439, -1047, 5], [-250, -1070, 5], [-768, -1000, 3], [420, -1150, 3]]) for (let i = 0; i < n; i++) cerca(['bote', 'bote', 'salvavidas', 'balsa'][Math.floor(R() * 4)], x, z, giro, arena, 75);
  for (const n of ['Muelle Fiscal', 'Muelle Corpesca', 'Muelle Pesquero']) { const p = lugar(n); if (p) for (let i = 0; i < 4; i++) { const o = cerca('balde_pescado', p.x, p.z, giro, { min: 2 }, 30); if (o && Math.abs(piso(o.x + .5, o.z) - o.y) < .1) pon('cana', o.x + .5, o.z, o.h, { fuerza: true }); } }
  // puerto, pesqueras y ferrocarril: contenedores en filas, pallets y tambores
  for (const [n, filas] of [['Corpesca', 3], ['Pesquera Guanaye', 3], ['Pesquera Loa', 2], ['Planta Prillex', 2], ['Ferrocarril de Antofagasta', 3], ['FCAB', 3], ['AC Industriales', 2]]) { const p = lugar(n); if (!p) continue; const h = borde(p).h;
    for (let f = 0; f < filas; f++) { const c = () => 'cont_' + ['verde', 'rojo'][Math.floor(R() * 2)], a = cerca(c(), p.x, p.z, h, { r: 3.3 }, 60); if (!a) continue; const la = a.m.w < a.m.d, ux = la ? Math.cos(h) : Math.sin(h), uz = la ? -Math.sin(h) : Math.cos(h), paso = Math.min(a.m.w, a.m.d) + .35;
      for (const k of [1, 2, -1]) { const b = pon(c(), a.x + ux * paso * k, a.z + uz * paso * k, h, { r: 1.2, }); if (b && k === 1 && Math.abs(b.y - a.y) < .15) pon(c(), a.x, a.z, h, { sobre: a.m.h, fuerza: true }); }
      for (const [q, k] of [['cont_azul', 1], ['pallet', 2], ['tambor', 3], ['cajon', 1]]) for (let i = 0; i < k; i++) cerca(q, a.x, a.z, giro, {}, 14); } }
  // taller: neumáticos, tambores y cajas; y un par de arreglos en la vereda
  for (const [n, k] of [['neumaticos', 3], ['tambor', 3], ['cajas', 2], ['pallet', 1]]) for (let i = 0; i < k; i++) cerca(n, -40, -748, giro, {}, 16);
  for (const [x, z] of [[-300, -905], [150, -850], [-640, -930], [345, -640], [-130, -700]]) { const q = nearestEdge(x, z), e = q.e, h = Math.atan2(e.dx, e.dz), t = clamp(q.t, 8, Math.max(8, e.len - 8)); pon('barrera', ...vereda(e, 1, t - 3, .55), h + Math.PI / 2, { r: .2 }); pon('barrera', ...vereda(e, 1, t + 3, .55), h + Math.PI / 2, { r: .2 }); for (const d of [-2, -.7, .7, 2]) pon('cono', ...vereda(e, 1, t + d, .5), giro()); }
}
/** Objetos con textura de Sketchfab (tools/sketchfab.py cosas); las piezas de un mismo objeto comparten sus posiciones */
async function cargarCosas() {
  try {
    const tag = document.getElementById('bb-model-cosas'), L = new GLTFLoader(); let r; if (tag) { const s = atob(tag.textContent.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); tag.remove(); r = await L.parseAsync(u.buffer, ''); } else r = await L.loadAsync('/sketchfab/cosas.glb');
    r.scene.updateMatrixWorld(true); r.scene.traverse(o => { if (!o.isMesh) return; const n = o.userData.name || o.name, d = TIPO[n]; if (!d) return; const a = o.geometry.attributes.position, P = new Float32Array(a.count * 3), v = new THREE.Vector3(), g = o.geometry.clone(); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.computeBoundingBox(); if (/toalla|quitasol/.test(n)) o.material.side = THREE.DoubleSide; (M[n] ??= { partes: [], solido: d[1], ve: d[2], cerca: [] }).partes.push({ g, mat: o.material }); });
    if (M.carro) { // mueble con ruedas para que el mesón quede a la altura de la cintura
      const b = new THREE.Box3(), v = new THREE.Vector3(), e = .9, y0 = .62; for (const p of M.carro.partes) { p.g.scale(e, e, e); const a = p.g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < .25) b.expandByPoint(v.fromBufferAttribute(a, i)); p.g.translate(0, y0, 0); p.g.computeBoundingBox(); }
      const [cx, cz, w, d] = [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, b.max.x - b.min.x, b.max.z - b.min.z], B = new Builder(), lar = w > d, k = new THREE.CylinderGeometry(.2, .2, .08, 14).rotateZ(Math.PI / 2); if (!lar) k.rotateY(0); else k.rotateY(Math.PI / 2);
      B.box(cx, .2, cz, w - .06, y0 - .19, d - .06, 0xa8211a).box(cx, .16, cz, w, .06, d, 0x3a3d40).box(cx, y0 - .05, cz, w + .02, .05, d + .02, 0xd8d8d4); for (const s of [-1, 1]) for (const q of [-.32, .32]) B.geo(k, 0x1c1d1f, new THREE.Matrix4().makeTranslation(...(lar ? [cx + q * w, .2, cz + s * d / 2] : [cx + s * w / 2, .2, cz + q * d])));
      M.carro.partes.push({ g: B.build(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }) }); for (const p of M.carro.partes) p.g.computeBoundingBox(); M.carro.base = [w + .1, d + .1, cx, cz]; }
    for (const m of Object.values(M)) if (m.partes) { const b = m.partes.reduce((b, p) => b.union(p.g.boundingBox), new THREE.Box3()), s = b.getSize(new THREE.Vector3()); Object.assign(m, { w: s.x, h: s.y, d: s.z }); }
  } catch (e) { console.warn('Sin objetos con textura:', e); }
}
function repartirCosas() {
  // playa: quitasoles con reposeras, mesa y toallas mirando al mar
  const arena = { suelo: [SURF.sand], min: .62 }, orilla = (x, y = .6) => { let z = -850; while (z > -1500 && surfaceAt(x, z) !== SURF.sea && heightAt(x, z) > y) z--; return z; };
  for (const [x0, n] of [[-490, 9], [-810, 6], [500, 4]]) for (let i = 0; i < n; i++) { const c = i % 2 ? 'r' : 'a', q = cerca('quitasol_' + c, x0 + i * 13 + R() * 4, orilla(x0 + i * 13) + 7 + R() * 8, giro, arena, 7); if (!q) continue; const h = Math.PI + (R() - .5) * .5, P = (u, v) => [q.x + Math.cos(h) * u + Math.sin(h) * v, q.z - Math.sin(h) * u + Math.cos(h) * v], k = { fuerza: true };
    pon('reposera_' + c, ...P(-.75, .1), h, k); if (R() < .75) pon('reposera_' + c, ...P(.75, .1), h, k); pon('mesita', ...P(0, .15), h, k); if (R() < .6) pon('toalla', ...P(2.2, .4), h + Math.PI / 2, { ...arena, r: .5 }); if (R() < .5) pon('pelota', ...P(-1.8, 1.2), 0, { ...arena, r: .2 }); if (R() < .4) pon('flotador', ...P(1.9, 1.6), giro(), { ...arena, r: .4 }); }
  // carros de completos y juegos infantiles
  for (const [x, z] of [[-110, -812], [-411, -1000], [-215, -1040], [150, -400]]) { const b = nearestEdge(x, z), h = Math.atan2(b.e.dx, b.e.dz); cerca('carro', x, z, h, { r: 1.7 }, 45); }
  for (const [x, z] of [[-430, -985], [-540, -945], [345, -630], [-734, -770]]) cerca('juegos', x, z, giro, { r: 5 }, 60);
  // lanchas: a flote junto a los muelles y una varada
  for (const [x, z, h] of [[-212, -1138, .4], [-236, -1163, 2.6], [-350, -1150, 1.2], [48, -1235, 1.9]]) { const a = pon('lancha', x, z, h, { fuerza: true }); if (a) { a.flota = true; a.rx = a.rz = 0; a.y = -.4; } }
  cerca('lancha', -205, orilla(-205) + 10, 1.4, { ...arena, r: 4 }, 30);
  // cosas de pesca al lado de quienes pescan en la orilla
  for (const x of [-345, -190, -640, 330]) { const z = orilla(x, .4) + .8; for (const [n, u, v] of [['caja_pesca', 1.1, .2], ['balde_blanco', -.9, .3], ['balde_metal', -1.3, .7], ['chinguillo', 1.7, .5]]) pon(n, x + u, z + v, giro(), { fuerza: true }); }
  for (const n of ['Muelle Fiscal', 'Muelle Corpesca']) { const p = lugar(n); if (p) for (const q of ['salvavida_aro', 'caja_pesca', 'balde_blanco']) cerca(q, p.x, p.z, giro, { min: 2 }, 24); }
}
const alto = o => o.tirado ? Math.min(o.m.w, o.m.d) / 2 : 0;
/** Autos y jugador mueven los objetos livianos; los lejanos no se dibujan */
export function moverObjetos(dt, G, cam) {
  if (!hecho) return; const f = cam.position, near = objetos.cerca ??= [];
  if (G.state === 'play' && dt > 0) {
    for (const v of G.vehicles) { const s = Math.hypot(v.vx, v.vz); if (s < 1.2 || Math.hypot(v.x - f.x, v.z - f.z) > 90) continue; const fx = Math.sin(v.h), fz = Math.cos(v.h);
      for (const o of near) { if (o.m.solido || Math.abs(o.x - v.x) > 9) continue; const dx = o.x - v.x, dz = o.z - v.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx; if (Math.abs(a) > v.t.L / 2 + o.rad * .8 || Math.abs(b) > v.t.W / 2 + o.rad * .8 || o.y > v.y + 1.4 || (o.golpe > 0)) continue;
        const l = Math.sign(b) || 1, k = .75 + Math.random() * .4; Object.assign(o, { vx: v.vx * k + fz * l * s * .22, vz: v.vz * k - fx * l * s * .22, vy: 1.2 + Math.min(6, s * .22), wx: s * .5 + 2, wh: (Math.random() - .5) * 8, golpe: .35, vuela: true, tirado: s > 3 || o.tirado }); sueltos.add(o); G.sfx('swing', o.x, o.z, clamp(s / 14, .2, 1)); } }
    const p = G.player; if (!G.car && p.gait > .5) for (const o of near) { if (o.m.solido || o.golpe > 0) continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), q = Math.min(.55, o.rad * .8) + .25; if (d < q && d > .01 && Math.abs(o.y - p.y) < .6) { o.x += dx / d * (q - d); o.z += dz / d * (q - d); o.y = piso(o.x, o.z) + alto(o); o.movido = true; } }
    for (const o of sueltos) { o.golpe -= dt; o.movido = true; o.vy -= 15 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt; const c = collide(o.x, o.z, Math.min(.4, o.rad), o.y + .3); if (c.hit) { o.x = c.x; o.z = c.z; const n = o.vx * c.nx + o.vz * c.nz; if (n < 0) { o.vx -= 1.4 * n * c.nx; o.vz -= 1.4 * n * c.nz; } }
      if (o.tirado) o.rx += o.wx * dt; o.h += o.wh * dt; const g = piso(o.x, o.z) + alto(o); if (o.y <= g) { o.y = g; o.vy = o.vy < -2 ? -o.vy * .32 : 0; const k = Math.exp(-5 * dt); o.vx *= k; o.vz *= k; o.wh *= k; if (o.tirado) { const m = Math.round((o.rx - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; o.rx += (m - o.rx) * Math.min(1, 9 * dt); o.wx *= k; } if (Math.hypot(o.vx, o.vz) < .15 && !o.vy) sueltos.delete(o); } }
  }
  objetos.t = (objetos.t || 0) - 1; objetos.reloj = (objetos.reloj || 0) + dt; const lan = M.lancha?.cerca.some(o => o.flota); if (objetos.t > 0 && !sueltos.size && !(G.player.gait > .5) && !lan) return;
  if (objetos.t <= 0) { objetos.t = 20; near.length = 0; for (const m of Object.values(M)) m.cerca.length = 0; for (const o of lista) { const d = Math.hypot(o.x - f.x, o.z - f.z); if (d < o.m.ve * LEJO) { o.m.cerca.push(o); if (d < 100) near.push(o); } else if (o.movido && d > 220) { Object.assign(o, o.casa, { rx: 0, tirado: false, movido: false }); sueltos.delete(o); } } } else if (!near.length && !lan) return;
  for (const m of Object.values(M)) { if (!m.mesh) continue; for (const k of m.mallas) { k.count = m.cerca.length; k.visible = m.cerca.length > 0; } m.cerca.forEach((o, i) => { O.position.set(o.x, o.y, o.z); O.rotation.set(o.rx, o.h, o.rz); if (o.flota) { const w = objetos.reloj + o.x; O.position.y += Math.sin(w * .9) * .1; O.rotation.x += Math.sin(w * .7) * .025; O.rotation.z += Math.sin(w * 1.1) * .045; } if (o.tirado) { O.translateY(-o.m.h / 2); } O.updateMatrix(); m.mesh.setMatrixAt(i, O.matrix); }); m.mesh.instanceMatrix.needsUpdate = true; }
}
