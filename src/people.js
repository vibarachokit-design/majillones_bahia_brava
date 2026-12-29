// Personas: cuerpo articulado, animación por código y dibujo por lotes
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { heightAt, surfaceAt, SURF, collide, clamp, lerp, wrapAngle, X0, Z0, W, D } from './world.js';
import { pick } from './geo.js';
import { Builder } from './geo.js';
import { cloth } from './surface.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CAP = 64;
/** Cuerpo por secciones [y, radio x, radio z, corrimiento z], con superficie lisa */
const tube = (S, n = 18) => { const P = [], I = []; for (const [y, rx, rz = rx, oz = 0] of S) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(Math.sign(c) * Math.abs(c) ** .86 * rx, y, Math.sign(s) * Math.abs(s) ** .92 * rz + oz); }
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal, q = new THREE.Vector3(), r = new THREE.Vector3(); for (let j = 0; j < S.length; j++) { const u = j * (n + 1), w = u + n; q.fromBufferAttribute(N, u).add(r.fromBufferAttribute(N, w)).normalize(); N.setXYZ(u, q.x, q.y, q.z); N.setXYZ(w, q.x, q.y, q.z); } return g; };
const torso = tube([[.64, .004], [.632, .058, .056], [.6, .085, .072], [.575, .135, .088], [.545, .185, .102], [.5, .204, .114, .004], [.42, .2, .122, .01], [.32, .184, .118, .008], [.2, .168, .108], [.1, .164, .108], [.02, .168, .112], [-.015, .166, .11], [-.02, .1, .07]]);
const hips = tube([[.13, .145, .09], [.04, .15, .094], [-.03, .168, .12, -.006], [-.085, .15, .108], [-.12, .08, .07], [-.125, .004]]);
const armU = tube([[.045, .004], [.04, .03], [.02, .046, .052], [-.02, .056, .061], [-.1, .056, .06], [-.2, .05, .052], [-.27, .049, .05], [-.275, .03]], 14), armL = tube([[.03, .004], [.025, .026], [0, .039, .04], [-.07, .042, .042], [-.17, .034, .035], [-.27, .025, .029], [-.29, .004]], 14);
const legU = tube([[.05, .004], [.045, .05], [0, .086, .096], [-.12, .085, .092], [-.3, .068, .073], [-.42, .06, .063], [-.46, .05, .054], [-.47, .004]], 16), legL = tube([[.035, .004], [.03, .04], [0, .059, .061], [-.1, .059, .066, -.01], [-.24, .05, .055, -.006], [-.37, .052, .06], [-.405, .054, .064], [-.41, .03]], 16);
// Cabeza con mandíbula, nariz y orejas; la cara (ojos, cejas y boca) va aparte, con sus colores
const headG = (() => { const g = new THREE.SphereGeometry(.125, 22, 18).scale(.9, 1.15, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), k = clamp(-y / .14, 0, 1); p.setX(i, p.getX(i) * (1 - .26 * k * k)); if (z > 0) p.setZ(i, z * (1 - .05 * Math.exp(-((y - .025) ** 2) / .0006)) + .012 * k); } g.computeVertexNormals();
  const nose = new THREE.ConeGeometry(.018, .055, 7).rotateX(-.28).translate(0, -.008, .128), tip = new THREE.SphereGeometry(.0175, 8, 6).translate(0, -.03, .131), ear = s => new THREE.SphereGeometry(.03, 8, 8).scale(.35, 1.05, .7).translate(s * .112, -.005, -.005); return mergeGeometries([g, nose, tip, ear(1), ear(-1)].map(q => q.toNonIndexed())); })();
const faceG = (() => { const b = new Builder(), s = (x, y, z, r, c, sx = 1, sy = 1, sz = 1) => b.geo(new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz), c, new THREE.Matrix4().makeTranslation(x, y, z));
  for (const q of [-1, 1]) { s(q * .041, .02, .1015, .0165, 0xe9e4dc, 1.15, .72, .8); s(q * .041, .02, .1125, .0078, 0x24150c, 1, 1, .6); b.box(q * .042, .041, .1135, .04, .0075, .01, 0x1d140f, 0, 0, -q * .12); b.box(q * .042, .031, .113, .036, .004, .008, 0x2a1b14, 0, 0, -q * .1); }
  s(0, -.066, .1165, .024, 0x8a4a40, 1.05, .22, .42); b.box(0, -.0675, .1255, .04, .0025, .004, 0x4a211c); return b.build(); })();
const hairG = (() => { const g = new THREE.SphereGeometry(.134, 30, 16, 0, 6.2832, 0, 1.62).scale(.94, 1.13, 1.04).rotateX(-.47), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .035 * Math.sin(x * 95 + y * 40) * Math.sin(z * 80 - y * 55); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
const PARTS = { // geometría, cantidad por persona, color
  torso: [torso, 1, 'shirt'], hips: [hips, 1, 'pants'], head: [headG, 1, 'skin'], face: [faceG, 1, 'face'], collar: [new THREE.TorusGeometry(.07, .02, 6, 14).rotateX(1.35).translate(0, .585, .008), 1, 'shirt'], hand: [mergeGeometries([new RoundedBoxGeometry(.07, .1, .045, 2, .02).translate(0, -.315, .005), new THREE.CapsuleGeometry(.013, .035, 3, 6).rotateX(-.5).translate(0, -.3, .035)].map(q => q.index ? q.toNonIndexed() : q)), 2, 'skin'], neck: [new THREE.CylinderGeometry(.055, .065, .14, 8), 1, 'skin'],
  hair: [hairG, 1, 'hair'], brim: [new THREE.CylinderGeometry(.15, .15, .025, 14).scale(.85, 1, 1.1).translate(0, .06, .07), 1, 'cap'],
  braid: [new THREE.CapsuleGeometry(.032, .3, 3, 8).rotateX(.16).translate(.06, -.23, -.12), 1, 'braid'], beard: [new THREE.SphereGeometry(.122, 14, 6, 0, 6.29, 2.05, 1.1).scale(.92, 1.2, 1.08).translate(0, -.004, .01), 1, 'beard'],
  armU: [armU, 2, 'shirt'], armL: [armL, 2, 'skin'], legU: [legU, 2, 'pants'], legL: [legL, 2, 'pants'], shoe: [new RoundedBoxGeometry(.105, .09, .26, 2, .035).translate(0, -.42, .055), 2, 'shoes'],
};
const CLOTH = cloth(new THREE.MeshLambertMaterial()), SKINM = new THREE.MeshLambertMaterial();
const meshes = {}; const col = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function initPeople(scene) { for (const [k, [g, n]] of Object.entries(PARTS)) { const m = new THREE.InstancedMesh(g, k === 'face' ? new THREE.MeshLambertMaterial({ vertexColors: true }) : ['torso', 'hips', 'armU', 'legU', 'legL', 'collar'].includes(k) ? CLOTH : SKINM, CAP * n); m.frustumCulled = false; m.castShadow = true; m.setColorAt(0, col); scene.add(m); meshes[k] = m; } }

const SKIN = [0xc68e68, 0xb07a55, 0xd8a581, 0x9a6644, 0xe0b594], HAIR = [0x17120f, 0x2b1d14, 0x3d2a1c, 0x6b6560, 0x120f12], SHIRT = [0xc8442e, 0x2f6fa5, 0xe8e2d4, 0x3c3f45, 0xd8a838, 0x5f8a5a, 0x7a4a80, 0x9fb8c8, 0xe07a3a, 0x222831], PANTS = [0x2b3a52, 0x3c3a38, 0x6b5a44, 0x1d2026, 0x55606a];
const O = () => new THREE.Object3D();
export class Person {
  constructor(x, z, look = {}) {
    this.x = x; this.z = z; this.y = heightAt(x, z); this.h = Math.random() * 6.28; this.vx = this.vz = this.vy = 0; this.phase = Math.random() * 6; this.gait = 0; this.hp = 100; this.down = 0; this.punch = 0; this.swim = false; this.hidden = false; this.air = false; this.lean = 0;
    this.look = { skin: pick(SKIN), hair: pick(HAIR), shirt: pick(SHIRT), pants: pick(PANTS), shoes: pick([0x1a1a1a, 0xe8e8e8, 0x5a3a24]), cap: null, scale: .94 + Math.random() * .12, ...look };
    const r = this.root = O(), b = this.body = O(); r.add(b); b.position.y = .94; r.scale.setScalar(this.look.scale);
    const j = this.j = { spine: O(), head: O(), aL: O(), aR: O(), fL: O(), fR: O(), lL: O(), lR: O(), sL: O(), sR: O() };
    b.add(j.spine, j.lL, j.lR); j.spine.add(j.head, j.aL, j.aR); j.head.position.y = .76; j.aL.position.set(.214, .53, 0); j.aR.position.set(-.214, .53, 0); j.fL.position.y = j.fR.position.y = -.27; j.aL.add(j.fL); j.aR.add(j.fR);
    j.lL.position.set(.092, -.02, 0); j.lR.position.set(-.092, -.02, 0); j.sL.position.y = j.sR.position.y = -.43; j.lL.add(j.sL); j.lR.add(j.sR);
    j.neck = O(); j.neck.position.y = .62; j.spine.add(j.neck);
  }
  /** Mueve hacia (dx, dz) a una rapidez; resuelve muros, gravedad y agua. */
  move(dt, dx, dz, speed) {
    if (this.down > 0) { this.down -= dt; dx = dz = 0; speed = 0; }
    const len = Math.hypot(dx, dz), sea = surfaceAt(this.x, this.z) === SURF.sea && this.y < .6; this.swim = sea; if (sea) speed = Math.min(speed, 2.4);
    const tx = len ? dx / len * speed : 0, tz = len ? dz / len * speed : 0, k = 1 - Math.exp(-(this.air || this.down > 0 ? 1.5 : 11) * dt);
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    if (len && this.down <= 0) this.h += clamp(wrapAngle(Math.atan2(dx, dz) - this.h), -10 * dt, 10 * dt);
    this.x = clamp(this.x + this.vx * dt, X0 + 8, X0 + W - 8); this.z = clamp(this.z + this.vz * dt, Z0 + 8, Z0 + D - 8);
    const c = collide(this.x, this.z, .34, this.y + .35); if (c.hit) { this.x = c.x; this.z = c.z; const vn = this.vx * c.nx + this.vz * c.nz; if (vn < 0) { this.vx -= vn * c.nx; this.vz -= vn * c.nz; } }
    const g = sea ? -1.02 : heightAt(this.x, this.z); this.vy -= 20 * dt; this.y += this.vy * dt; if (this.y <= g || (!this.air && this.y < g + .3 && this.vy <= 0)) { this.y = sea ? lerp(this.y, g, .2) : g; this.vy = 0; this.air = false; } else this.air = true;
    this.gait = Math.hypot(this.vx, this.vz); this.phase += this.gait * dt * lerp(2.35, 1.5, clamp(this.gait / 7, 0, 1)); if (this.punch > 0) this.punch -= dt;
  }
  pose(dt, time) {
    const j = this.j, s = Math.sin(this.phase * 1.35), c = Math.cos(this.phase * 1.35), w = clamp(this.gait / 1.6, 0, 1), run = clamp((this.gait - 2.6) / 4, 0, 1), A = lerp(.5, .95, run) * w; let lie = 0;
    j.lL.rotation.set(-s * A, 0, 0); j.lR.rotation.set(s * A, 0, 0); j.sL.rotation.x = Math.max(0, c) * lerp(.7, 1.7, run) * w + .04; j.sR.rotation.x = Math.max(0, -c) * lerp(.7, 1.7, run) * w + .04;
    j.aL.rotation.set(s * A * .85, 0, .09 + run * .08); j.aR.rotation.set(-s * A * .85, 0, -.09 - run * .08); j.fL.rotation.x = j.fR.rotation.x = -.18 - run * 1.25 - w * .15;
    this.body.position.set(0, .94 + Math.abs(c) * .045 * w - .02 * w, 0); this.body.rotation.set(0, 0, 0); j.spine.rotation.set(run * .2 + Math.sin(time * 1.7 + this.x) * .012, s * .12 * w, 0); j.head.rotation.set(-run * .12, w ? 0 : Math.sin(time * .5 + this.z) * .35, 0);
    if (this.air && !this.swim) { j.lL.rotation.x = -.7; j.sL.rotation.x = .9; j.lR.rotation.x = .25; j.aL.rotation.z = .8; j.aR.rotation.z = -.8; }
    if (this.punch > 0) { const p = Math.sin(clamp(this.punch / .32, 0, 1) * Math.PI), a = this.alt ? j.aL : j.aR, f = this.alt ? j.fL : j.fR; a.rotation.x = -1.55 * p - .3; f.rotation.x = -1.6 * (1 - p); j.spine.rotation.y += (this.alt ? -.4 : .4) * p; (this.alt ? j.aR : j.aL).rotation.x = -.8; (this.alt ? j.fR : j.fL).rotation.x = -1.7; }
    if (this.handsUp) { j.aL.rotation.set(0, 0, 2.7); j.aR.rotation.set(0, 0, -2.7); j.fL.rotation.x = j.fR.rotation.x = -.3; }
    if (this.swim && this.down <= 0) { const q = time * 4; this.body.rotation.x = w ? 1.15 : .25; j.aL.rotation.set(-2.2 + Math.sin(q) * .9, 0, .4 + Math.cos(q) * .4); j.aR.rotation.set(-2.2 + Math.sin(q) * .9, 0, -.4 - Math.cos(q) * .4); j.lL.rotation.x = Math.sin(q * 1.6) * .4; j.lR.rotation.x = -Math.sin(q * 1.6) * .4; j.head.rotation.x = -.7 * w; }
    if (this.down > 0) lie = clamp(Math.min(this.downMax - this.down, this.down) * 4, 0, 1);
    if (lie) { this.body.rotation.x = -1.5 * lie; this.body.position.y = lerp(.94, .17, lie); j.aL.rotation.set(-.3, 0, 1.1); j.aR.rotation.set(-.2, 0, -1.4); j.lL.rotation.set(-.35, 0, .15); j.lR.rotation.set(.05, 0, -.2); j.sL.rotation.x = .6; j.spine.rotation.set(0, 0, 0); }
    this.root.position.set(this.x, this.y, this.z); this.root.rotation.set(0, this.h, 0); this.root.updateMatrixWorld(true);
  }
  knock(vx, vz, up, dmg) { this.vx = vx; this.vz = vz; this.vy = up; this.air = up > 1; this.hp -= dmg; this.down = this.downMax = this.hp <= 0 ? 14 : 2.6; }
}
export function drawPeople(list) {
  const n = Object.fromEntries(Object.keys(meshes).map(k => [k, 0]));
  const put = (k, o, c, hide) => { const m = meshes[k], i = n[k]++; m.setMatrixAt(i, hide ? ZERO : o.matrixWorld); m.setColorAt(i, col.set(c ?? 0)); };
  let q = 0; for (const p of list) {
    if (p.hidden || q++ >= CAP) continue; const j = p.j, L = p.look; put('torso', j.spine, L.shirt); put('hips', p.body, L.pants); put('head', j.head, L.skin); put('neck', j.neck, L.skin); put('face', j.head, 0xffffff); put('collar', j.spine, L.shirt); put('hair', j.head, L.cap ?? L.hair); put('brim', j.head, L.cap, L.cap == null); if (L.braid != null) put('braid', j.head, L.braid); if (L.beard != null) put('beard', j.head, L.beard);
    for (const s of ['L', 'R']) { put('armU', j['a' + s], L.shirt); put('armL', j['f' + s], L.sleeve ?? L.skin); put('hand', j['f' + s], L.skin); put('legU', j['l' + s], L.pants); put('legL', j['s' + s], L.pants); put('shoe', j['s' + s], L.shoes); }
  }
  for (const [k, m] of Object.entries(meshes)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}
