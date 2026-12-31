// Desierto vivo: piedras y matas secas alrededor de la cámara, y polvo que flota a contraluz
import { LIGERO } from './movil.js';
import * as THREE from 'three';
import { heightAt, surfaceAt, SURF, collide, clamp } from './world.js';
import { sky } from './sky.js';

const C = 1.9, NG = LIGERO ? 40 : 76, FAR = C * NG / 2; // lado de celda, celdas por lado y alcance (m)
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), K = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const patch = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (p, q) => hash(i + p, j + q, 9); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v; };
let rocks, tufts, motes, ox = 1e9, oz = 1e9; const TONE = [0x8a7258, 0x75604b, 0x9c866a, 0x6a5a4c, 0xa8937a], DRY = [0x9a8a58, 0x857648, 0xb09c68, 0x6f6b45];

function rockGeo() { const g = new THREE.IcosahedronGeometry(1, LIGERO ? 0 : 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .78 + .4 * hash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k, y * k * .62, z * k * .85); } g.computeVertexNormals(); return g; }
function tuftGeo() { const V = [], N = []; for (let i = 0; i < 26; i++) { const a = hash(i, 1, 2) * 6.28, r = .12 + hash(i, 2, 2) * .5, h = .45 + hash(i, 3, 2) * .55, w = .022, c = Math.cos(a), s = Math.sin(a); V.push(-s * w, -.04, c * w, s * w, -.04, -c * w, c * r, h, s * r); for (let k = 0; k < 3; k++) N.push(c * .4, .9, s * .4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; }

export function initAmbiente(scene) {
  rocks = new THREE.InstancedMesh(rockGeo(), new THREE.MeshLambertMaterial({ flatShading: true }), NG * NG); tufts = new THREE.InstancedMesh(tuftGeo(), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), NG * NG);
  for (const m of [rocks, tufts]) { m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !LIGERO; m.setColorAt(0, K); for (let i = 0; i < NG * NG; i++) m.setMatrixAt(i, ZERO); scene.add(m); }
  // motas: una caja que se repite alrededor de la cámara; todo el movimiento va en el sombreador
  const n = 900, a = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n * 3; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  motes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, h: { value: 700 }, k: { value: 0 }, base: { value: 0 }, sun: { value: sky.sunDir }, c: { value: new THREE.Color() } },
    vertexShader: `uniform float t, h, k, base; uniform vec3 sun; varying float a; void main(){ vec3 B = vec3(34., 9., 34.), p = position * B + vec3(t * .9, sin(t * .5 + position.x * 40.) * .35, t * .35 + sin(t * .3 + position.y * 30.) * .5);
      vec3 o = vec3(cameraPosition.x, base + 3.8, cameraPosition.z); p = mod(p - o + B * .5, B) - B * .5; float e = smoothstep(17., 9., length(p.xz)); p += o; vec4 m = viewMatrix * vec4(p, 1.); vec3 d = normalize(p - cameraPosition);
      a = k * e * smoothstep(.6, 2.2, -m.z) * (.05 + pow(max(dot(d, normalize(sun)), 0.), 5.)) * (.5 + .5 * sin(t * 1.7 + position.z * 60.)); gl_Position = projectionMatrix * m; gl_PointSize = clamp((.012 + .02 * position.x) * h / max(-m.z, .5), 1., 7.); }`,
    fragmentShader: 'varying float a; uniform vec3 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || a < .004) discard; gl_FragColor = vec4(c * a * (1. - d * d), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  motes.frustumCulled = false; motes.renderOrder = 7; scene.add(motes); return [motes, rocks, tufts];
}
/** Con calidad baja no se dibuja nada de esto */
export const showAmbiente = v => { rocks.visible = tufts.visible = motes.visible = v; };

function slot(i, j) {
  const n = ((j % NG) + NG) % NG * NG + ((i % NG) + NG) % NG, x = (i + hash(i, j, 1)) * C, z = (j + hash(i, j, 2)) * C, r = hash(i, j, 3), den = patch(x * .035, z * .035); rocks.setMatrixAt(n, ZERO); tufts.setMatrixAt(n, ZERO);
  if (surfaceAt(x, z) !== SURF.sand || r > .16 + den * 1.05) return; const y = heightAt(x, z); if (y < .5 || collide(x, z, .35, y + .1).hit) return;
  // que no asome sobre una terraza ni en un escalón
  for (const [a, b] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) if (surfaceAt(x + a, z + b) !== SURF.sand || Math.abs(heightAt(x + a, z + b) - y) > .3) return;
  const q = hash(i, j, 4);
  if (y > 3 && hash(i, j, 5) < .16 && den > .4) { const s = .3 + q * .45; M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, q * 40, 0)), S.set(s, s * (.6 + q * .5), s)); tufts.setMatrixAt(n, M); tufts.setColorAt(n, K.set(DRY[Math.floor(q * 97) % 4])); return; }
  const s = .035 + .07 * q * q + .24 * q ** 10; M.compose(P.set(x, y + s * .15, z), Q.setFromEuler(E.set(q * 3, q * 50, q * 2)), S.set(s, s, s)); rocks.setMatrixAt(n, M); rocks.setColorAt(n, K.set(TONE[Math.floor(q * 83) % 5]).multiplyScalar(.85 + .3 * hash(i, j, 6)));
}
export function updateAmbiente(dt, cam, focusY, height, gold) {
  const u = motes.material.uniforms; u.t.value += dt; u.h.value = height * .9; u.base.value = focusY; u.k.value = clamp(.25 + gold * 1.5, 0, 1.6) * (1 - sky.night) * (1 - sky.rain) * (1 - sky.fog); u.c.value.setRGB(1, .72, .42).multiplyScalar(1.5); if (!rocks.visible) return;
  const i0 = Math.floor(cam.x / C) - NG / 2, j0 = Math.floor(cam.z / C) - NG / 2; if (i0 === ox && j0 === oz) return;
  const all = Math.abs(i0 - ox) >= NG || Math.abs(j0 - oz) >= NG; // solo se rehacen las celdas que entran
  for (let j = j0; j < j0 + NG; j++) for (let i = i0; i < i0 + NG; i++) if (all || i < ox || i >= ox + NG || j < oz || j >= oz + NG) slot(i, j);
  ox = i0; oz = j0; for (const m of [rocks, tufts]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}
