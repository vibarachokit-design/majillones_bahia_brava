// Animales y personas animadas de la bahía (Sketchfab, CC BY; autores en la portada). Los compacta tools/sketchfab_animados.py.
// Las poses vienen calculadas cuadro a cuadro en una textura: la tarjeta de video mueve todos los ejemplares de un tipo en un solo dibujo.
import { MINIMO } from './equipo.js';
import * as THREE from 'three';
import { world, heightAt, surfaceAt, SURF, collide, addSegment, nearestEdge, clamp, wrapAngle } from './world.js';
import { rng } from './geo.js';
import { abrir, geometria } from './gente.js';
import { objetos, piso } from './objetos.js';
import { splash, puff } from './fx.js';
const LEJO = MINIMO ? .6 : 1;

const VE = { lobo: 190, gaviota: 300, paloma: 75, gato: 85, delfin: 420, ballena: 900, pescador: 170, obreros: 150, oficinista_h: 150, oficinista_m: 150 };
const T = {}, vivos = [], O = new THREE.Object3D(), R = rng(4471), az = (a, b) => a + R() * (b - a); O.rotation.order = 'YXZ'; let listo = false, reloj = 0; export const fauna = { T, vivos };

const CAB = `attribute vec4 skinIndex, skinWeight; attribute vec3 cuadro; uniform highp sampler2D huesos;
mat4 hueso(float b, int f) { int x = int(b + .5) * 3; vec4 p = texelFetch(huesos, ivec2(x, f), 0), q = texelFetch(huesos, ivec2(x + 1, f), 0), r = texelFetch(huesos, ivec2(x + 2, f), 0); return mat4(p.x, q.x, r.x, 0., p.y, q.y, r.y, 0., p.z, q.z, r.z, 0., p.w, q.w, r.w, 1.); }
mat4 pose(int f) { return hueso(skinIndex.x, f) * skinWeight.x + hueso(skinIndex.y, f) * skinWeight.y + hueso(skinIndex.z, f) * skinWeight.z + hueso(skinIndex.w, f) * skinWeight.w; }\n`;
const animar = tex => s => {
  s.uniforms.huesos = { value: tex }; const calc = 'mat4 PS = pose(int(cuadro.x + .5)) * (1. - cuadro.z) + pose(int(cuadro.y + .5)) * cuadro.z;'; let v = CAB + s.vertexShader;
  v = v.replace('void main() {', 'void main() {\n' + calc).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mat3(PS) * normal);').replace('#include <begin_vertex>', 'vec3 transformed = (PS * vec4(position, 1.)).xyz;');
  s.vertexShader = v;
};
async function imagen(buf, o, n) { const b = await createImageBitmap(new Blob([new Uint8Array(buf, o, n)], { type: 'image/webp' }), { imageOrientation: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }

export async function cargarFauna(scene, G) {
  try {
    const A = await abrir('animados', 'sketchfab'), { buf, o } = A;
    for (const t of A.cab.tipos) {
      const g = geometria(A, t); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, o + t.C, t.n * 4), 4, true)); if (t.U != null) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o + t.U, t.n * 2), 2, true));
      const h = new THREE.DataTexture(new Float32Array(buf.slice(o + t.B, o + t.B + t.filas * t.h * 48)), t.h * 3, t.filas, THREE.RGBAFormat, THREE.FloatType); h.needsUpdate = true;
      const mar = /lobo|delfin|ballena/.test(t.nombre), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mar ? .38 : .85, map: t.T != null ? await imagen(buf, o + t.T, t.Tn) : null, side: /gaviota|oficinista|pescador/.test(t.nombre) ? THREE.DoubleSide : THREE.FrontSide }); mat.onBeforeCompile = animar(h); mat.customProgramCacheKey = () => 'fauna';
      const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = animar(h); dep.customProgramCacheKey = () => 'fauna-sombra';
      T[t.nombre] = { t, g, mat, dep, clips: t.clips, ve: VE[t.nombre], n: 0, L: [] };
    }
    poblar(G);
    for (const m of Object.values(T)) { if (!m.n) continue; m.mesh = new THREE.InstancedMesh(m.g, m.mat, m.n); m.cuadro = new THREE.InstancedBufferAttribute(new Float32Array(m.n * 3), 3); m.cuadro.setUsage(THREE.DynamicDrawUsage); m.g.setAttribute('cuadro', m.cuadro); m.mesh.customDepthMaterial = m.dep; m.mesh.castShadow = m.mesh.receiveShadow = true; m.mesh.frustumCulled = false; m.mesh.count = 0; scene.add(m.mesh); }
    listo = true;
  } catch (e) { console.warn('Sin fauna:', e); }
}
/** Suma un ejemplar; clip es el nombre de la animación y f su avance en segundos */
function nace(n, x, z, d = {}) { const m = T[n]; if (!m) return null; const clip = d.clip || Object.keys(m.clips)[0], p = { n, x, z, y: d.y ?? piso(x, z), h: az(0, 6.28), rx: 0, rz: 0, s: 1, clip, f: R() * m.clips[clip][2], v: 1, ...d }; m.n++; vivos.push(p); return p; }
const orilla = (x, y = .6) => { let z = -850; while (z > -1500 && surfaceAt(x, z) !== SURF.sea && heightAt(x, z) > y) z--; return z; }; // hasta donde moja la ola
const libre = (x, z, r = .5) => { const s = surfaceAt(x, z), y = heightAt(x, z); return s !== SURF.sea && s !== SURF.road && !collide(x, z, r, y + .3).hit && !objetos.lista.some(o => Math.abs(o.x - x) < 6 && Math.hypot(o.x - x, o.z - z) < o.rad + r); };
function hueco(x, z, r, max, ok = libre) { for (let k = 0; k < 90; k++) { const a = k * 2.4, d = Math.sqrt(k / 90) * max, p = [x + Math.sin(a) * d, z + Math.cos(a) * d]; if (ok(...p, r)) return p; } return null; }
const cerco = (x, z, r, y) => { for (let i = 0; i < 6; i++) { const a = i * 1.047, b = a + 1.047; addSegment(x + Math.sin(a) * r, z + Math.cos(a) * r, x + Math.sin(b) * r, z + Math.cos(b) * r, y - .3, y + 1.8); } };
const acera = (e, s, t, o) => [e.a.x + e.dx * t - e.dz * s * (e.width / 2 + o), e.a.z + e.dz * t + e.dx * s * (e.width / 2 + o)];
/** Tramo de vereda sin obstáculos cerca de un punto, para pasear de ida y vuelta */
function paseo(x, z, sep, r, min) {
  for (let k = 0; k < 40; k++) { const a = k * 2.4, d = Math.sqrt(k / 40) * 90, q = nearestEdge(x + Math.sin(a) * d, z + Math.cos(a) * d), e = q.e; if (!e || e.len < min) continue;
    for (const s of [1, -1]) { let ini = null, mejor = null; for (let t = 5; t <= e.len - 5; t++) { if (libre(...acera(e, s, t, sep), r)) { ini ??= t; if (!mejor || t - ini > mejor[1] - mejor[0]) mejor = [ini, t]; } else ini = null; } if (mejor && mejor[1] - mejor[0] >= min * .7) return [acera(e, s, mejor[0], sep), acera(e, s, mejor[1], sep)]; } }
  return null;
}
function poblar() {
  // gaviotas: vuelan en círculos sobre los muelles, la caleta y la costanera
  for (const [x, z, n, r, y] of [[-303, -1125, 6, 26, 9], [-245, -1085, 7, 22, 10], [82, -1200, 5, 30, 12], [-439, -1055, 5, 34, 10], [-768, -1012, 4, 36, 11], [516, -1205, 4, 38, 12], [-120, -1040, 3, 40, 16], [-560, -960, 3, 45, 18]]) for (let i = 0; i < n; i++) nace('gaviota', x, z, { que: 'vuela', cx: x + az(-12, 12), cz: z + az(-12, 12), r: r * az(.55, 1.3), alto: y + az(-3, 7), a: az(0, 6.28), sen: R() < .5 ? 1 : -1, vel: az(6, 9), s: az(.9, 1.15), v: az(.9, 1.1) });
  // palomas en la plaza y otros lugares donde se junta gente
  for (const [x, z, n] of [[-110, -838, 9], [-90, -822, 7], [-411, -990, 6], [-61, -869, 6], [-488, -842, 5]]) { const c = hueco(x, z, 1.4, 26); if (c) for (let i = 0; i < n; i++) { const p = hueco(c[0] + az(-2.6, 2.6), c[1] + az(-2.6, 2.6), .2, 2); if (p) nace('paloma', ...p, { que: 'pica', casa: p, s: az(.92, 1.1), v: az(.85, 1.15) }); } }
  // gatos por las veredas del pueblo y la caleta
  for (const [x, z] of [[-225, -829], [-250, -1050], [-40, -750], [150, -850], [-330, -900], [-520, -880], [-640, -920], [330, -660]]) { const p = paseo(x, z, 1.9, .22, 14); if (p) nace('gato', ...p[0], { que: 'pasea', ruta: p, paso: .62, rato: az(0, 6), s: az(.88, 1.1) }); }
  // oficinistas que caminan en pareja
  for (const [x, z] of [[-90, -889], [-480, -835], [130, -876], [-560, -900]]) { const p = paseo(x, z, 1.25, .4, 30); if (!p) continue; const a = nace('oficinista_h', ...p[0], { que: 'pasea', ruta: p, paso: 1.12, lado: .36, rato: 0, f: 0 }); nace('oficinista_m', ...p[0], { que: 'pasea', ruta: p, paso: 1.12, lado: -.36, rato: 0, f: .3, par: a }); }
  // obreros junto a los arreglos de vereda y en el puerto
  const obra = objetos.lista.filter(o => o.n === 'barrera'); for (let i = 0; i < obra.length; i += 2) { const a = obra[i], b = obra[i + 1] || a, p = hueco((a.x + b.x) / 2, (a.z + b.z) / 2, .55, 5, (x, z) => surfaceAt(x, z) !== SURF.road && surfaceAt(x, z) !== SURF.sea && !collide(x, z, .5, heightAt(x, z) + .3).hit && !objetos.lista.some(o => Math.hypot(o.x - x, o.z - z) < o.rad * .5 + .45)); if (p) { const w = nace('obreros', ...p, { que: 'fijo', h: Math.atan2((a.x + b.x) / 2 - p[0], (a.z + b.z) / 2 - p[1]) }); cerco(...p, .4, w.y); } }
  for (const [x, z] of [[108, -1084], [705, -1115]]) { const p = hueco(x, z, .8, 40); if (p) cerco(...p, .4, nace('obreros', ...p, { que: 'fijo' }).y); }
  // pescadores en la orilla: la lienza cae al agua unos 6 m más adelante
  for (const x of [-345, -190, -640, 330]) { const zp = orilla(x, .4), dx = orilla(x + 6, .4) - orilla(x - 6, .4); if (surfaceAt(x, zp) !== SURF.sand || collide(x, zp, .5, heightAt(x, zp) + .3).hit) continue; const p = nace('pescador', x, zp, { que: 'fijo', h: Math.PI + clamp(-Math.atan2(dx, 12), -.6, .6) }); cerco(x, zp, .35, p.y); }
  // lobos marinos: unos descansan en la arena de la caleta, otros nadan entre los muelles
  for (const [x, n] of [[-262, 5], [-228, 4], [60, 4], [690, 4]]) for (let i = 0; i < n; i++) { const px = x + az(-9, 9), z = orilla(px) + az(1.5, 6.5); if (surfaceAt(px, z) === SURF.sand && !collide(px, z, 1, heightAt(px, z) + .3).hit && !vivos.some(v => v.n === 'lobo' && Math.hypot(v.x - px, v.z - z) < 2.1)) { const p = nace('lobo', px, z, { que: 'echado', clip: 'quieto', rato: az(2, 12), s: az(.8, 1.2), v: az(.8, 1), rx: -.13 }); cerco(px, z, .6, p.y); p.y -= .3 * p.s; } }
  for (const [x, z, r] of [[-272, -1128, 13], [-272, -1128, 17], [-225, -1130, 10], [70, -1185, 14], [100, -1190, 11]]) nace('lobo', x, z, { que: 'nada', clip: 'nada', cx: x, cz: z, r, a: az(0, 6.28), sen: R() < .5 ? 1 : -1, vel: az(1.3, 2), s: az(.8, 1.1), v: 1.1 });
  // delfines que cruzan la bahía saltando y una ballena más afuera
  for (let i = 0; i < 6; i++) nace('delfin', 0, 0, { que: 'salta', cx: -270, cz: -1290, r: 95 + i % 3 * 4, a: i * .045, desf: i * .85 + R() * .5, s: az(.85, 1.1), v: 1.6 });
  nace('ballena', 0, 0, { que: 'ballena', cx: -150, cz: -1420, r: 70, a: 1, v: .8 });
}
/** Autos rápidos cerca: hacia dónde arrancar */
function susto(p, G, radio) { let sx = 0, sz = 0; for (const v of G.vehicles) { const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz), s = Math.hypot(v.vx, v.vz); if (s > 1.5 && d < radio + s * .6 && dx * v.vx + dz * v.vz > -s) { const l = Math.sign(dx * v.vz - dz * v.vx) || 1; sx += v.vz / s * l + dx / d * .5; sz -= v.vx / s * l - dz / d * .5; } } return sx || sz ? [sx, sz] : null; }
function avanza(p, dt, dx, dz, vel, giro = 6) { const l = Math.hypot(dx, dz) || 1; p.h += clamp(wrapAngle(Math.atan2(dx, dz) - p.h), -giro * dt, giro * dt); const x = p.x + dx / l * vel * dt, z = p.z + dz / l * vel * dt, c = collide(x, z, .22, p.y + .3); if (surfaceAt(c.hit ? c.x : x, c.hit ? c.z : z) === SURF.sea) return; p.x = c.hit ? c.x : x; p.z = c.hit ? c.z : z; p.y = piso(p.x, p.z); }
const HACE = {
  fijo() { },
  vuela(p, dt) { p.a += p.sen * p.vel / p.r * dt; p.x = p.cx + Math.sin(p.a) * p.r; p.z = p.cz + Math.cos(p.a) * p.r * .8; p.y = p.alto + Math.sin(reloj * .35 + p.r) * 1.6; p.h = Math.atan2(Math.cos(p.a) * p.sen, -Math.sin(p.a) * .8 * p.sen); p.rz = -p.sen * clamp(p.vel * p.vel / (p.r * 9.8), .08, .5); },
  pica(p, dt, G) { const J = G.focus, dx = p.x - J.x, dz = p.z - J.z, d = Math.hypot(dx, dz), s = susto(p, G, 3); if (s || d < 2.3) { avanza(p, dt, ...(s || [dx, dz]), s ? 4.5 : 1.7, 10); p.lejos = 3; } else if ((p.lejos = (p.lejos || 0) - dt) < 0) { const cx = p.casa[0] - p.x, cz = p.casa[1] - p.z; if (Math.hypot(cx, cz) > .3) avanza(p, dt, cx, cz, .5); } },
  pasea(p, dt, G) {
    const s = susto(p, G, 3.5); if (s) { avanza(p, dt, ...s, p.n === 'gato' ? 5.5 : 3.6, 9); p.v = p.n === 'gato' ? 4 : 2.6; return; }
    if (p.rato > 0) { p.rato -= dt; p.v = 0; return; } const [a, b] = p.vuelta ? [p.ruta[1], p.ruta[0]] : p.ruta, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, k = p.lado || 0; if (p.x === a[0] && p.z === a[1]) { p.x += uz * k; p.z -= ux * k; }
    const av = (p.x - a[0]) * ux + (p.z - a[1]) * uz, m = av + 2, J = G.focus, dj = Math.hypot(J.x - p.x, J.z - p.z); if (av > l - .6) { p.vuelta = !p.vuelta; p.rato = p.n === 'gato' ? az(3, 11) : 0; return; }
    if (dj < 1.1 && !G.car) { p.v = 0; return; } let vel = p.paso; if (p.par) { const q = p.par, aq = (q.x - a[0]) * ux + (q.z - a[1]) * uz; if (q.vuelta === p.vuelta) vel *= clamp(1 + (aq - av) * .6, .5, 1.6); } p.v = vel / p.paso; avanza(p, dt, a[0] + ux * m + uz * k - p.x, a[1] + uz * m - ux * k - p.z, vel, 3.5);
    if (p.n === 'gato' && R() < dt * .05) p.rato = az(2, 7); },
  echado(p, dt, G) { if ((p.rato -= dt) < 0) { p.clip = p.clip === 'quieto' ? 'ladra' : 'quieto'; p.f = 0; p.rato = p.clip === 'ladra' ? 3.6 : az(5, 16); if (p.clip === 'ladra') G.sfx('lobo', p.x, p.z, .8); } },
  nada(p, dt) { p.a += p.sen * p.vel / p.r * dt; p.x = p.cx + Math.sin(p.a) * p.r; p.z = p.cz + Math.cos(p.a) * p.r; p.h = p.a + p.sen * Math.PI / 2; p.y = -.72 * p.s + Math.sin(reloj * .8 + p.r) * .22; },
  salta(p, dt) { const T0 = 5.2, vel = 5.5; p.a += vel / p.r * dt; p.x = p.cx + Math.sin(p.a) * p.r; p.z = p.cz + Math.cos(p.a) * p.r * .5; const dx = Math.cos(p.a) * p.r, dz = -Math.sin(p.a) * p.r * .5; p.h = Math.atan2(dx, dz); const f = (reloj + p.desf) % T0 / T0, k = f / .3; let y = -1.5; if (k < 1) { y = -1.5 + Math.sin(k * Math.PI) * 3; p.rx = -Math.cos(k * Math.PI) * .75; } else p.rx *= .9; if (p.cerca && (p.y < -.1) !== (y < -.1)) splash(p.x, p.z, 7); p.y = y; },
  ballena(p, dt) { const T0 = 34; p.a += 1.6 / p.r * dt; p.x = p.cx + Math.sin(p.a) * p.r; p.z = p.cz + Math.cos(p.a) * p.r * .5; p.h = Math.atan2(Math.cos(p.a), -Math.sin(p.a) * .5); const f = reloj % T0 / T0, k = f / .5; p.y = k < 1 ? -5.5 + Math.sin(k * Math.PI) * 4.6 : -5.5; p.rx = k < 1 ? -Math.cos(k * Math.PI) * .22 : 0;
    if (p.cerca && k > .3 && k < .42 && dt > 0) for (let i = 0; i < 2; i++) puff(p.x + Math.sin(p.h) * 3.4, p.y + 1.6, p.z + Math.cos(p.h) * 3.4, { vx: az(-.7, .7), vy: az(5, 8), vz: az(-.7, .7), g: 5, r: .5, gr: 1.1, c: [.8, .88, .92], a: .4, life: 1.7 }); },
};
export function moverFauna(dt, G, cam) {
  if (!listo) return; reloj += dt; const c = cam.position; for (const m of Object.values(T)) m.L.length = 0;
  for (const p of vivos) { const m = T[p.n], d = Math.hypot(p.x - c.x, p.z - c.z), aire = /vuela|salta|ballena|nada/.test(p.que); p.cerca = d < m.ve * LEJO; if (!p.cerca && !aire) continue; if (dt > 0) { HACE[p.que](p, dt, G); const k = m.clips[p.clip]; p.f = (p.f + dt * p.v) % k[2]; } if (p.cerca) m.L.push(p); }
  for (const m of Object.values(T)) { if (!m.mesh) continue; m.mesh.count = m.L.length; m.mesh.visible = m.L.length > 0; if (!m.L.length) continue; const A = m.cuadro.array;
    m.L.forEach((p, i) => { const [f0, n, dur] = m.clips[p.clip], q = p.f / dur * n, a = Math.min(n - 1, Math.floor(q)); A[i * 3] = f0 + a; A[i * 3 + 1] = f0 + a + 1; A[i * 3 + 2] = q - a; O.position.set(p.x, p.y, p.z); O.rotation.set(p.rx, p.h, p.rz); O.scale.setScalar(p.s); O.updateMatrix(); m.mesh.setMatrixAt(i, O.matrix); }); m.cuadro.needsUpdate = true; m.mesh.instanceMatrix.needsUpdate = true; }
}
