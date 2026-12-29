// Vehículos: formas, física de manejo, choques y dibujo por lotes
import * as THREE from 'three';
import { Builder } from './geo.js';
import { heightAt, surfaceAt, SURF, collide, clamp, lerp, X0, Z0, W, D } from './world.js';
import { hitLamps } from './props.js';

const PAINT = [0xf2f2ef, 0xd6d8da, 0x8e969c, 0x25282c, 0xa3221f, 0x1f4f86, 0x2c6b4f, 0xc9922e, 0x7a5a3c, 0x5f7f98];
const wheelR = .33;
// lo: perfil de la carrocería; gl: vidrios; rf: techo. Todo en [z, y]
export const TYPES = {
  sedan: { name: 'Pampino', L: 4.5, W: 1.8, wb: 2.6, r: .33, mass: 1.2, vmax: 44, acc: 8.5, grip: 7.5, paint: PAINT,
    lo: [[-2.18, .3], [-2.25, .72], [-2.12, .95], [-1.6, .98], [1, .94], [2.02, .8], [2.24, .62], [2.2, .3]], gl: [[-1.72, .94], [-1.08, 1.38], [.2, 1.4], [1.08, .92]], rf: [[-1.16, 1.33], [-1.02, 1.44], [.14, 1.46], [.34, 1.35]] },
  hatch: { name: 'Chinita 1.2', L: 3.8, W: 1.68, wb: 2.4, r: .31, mass: 1, vmax: 38, acc: 7.6, grip: 7.6, paint: PAINT,
    lo: [[-1.85, .3], [-1.9, .75], [-1.8, 1], [.85, .96], [1.7, .82], [1.9, .6], [1.86, .3]], gl: [[-1.78, .96], [-1.42, 1.46], [.1, 1.49], [.95, .94]], rf: [[-1.5, 1.42], [-1.36, 1.54], [.02, 1.55], [.24, 1.43]] },
  deportivo: { name: 'Cóndor GT', L: 4.4, W: 1.9, wb: 2.6, r: .35, mass: 1.2, vmax: 62, acc: 13.5, grip: 9.5, paint: [0xd12a1c, 0xf0b412, 0x14161a, 0x1a6fd0, 0xf5f5f5],
    lo: [[-2.1, .24], [-2.2, .7], [-2.1, .92], [-1.2, .92], [.8, .8], [1.9, .62], [2.2, .46], [2.15, .22]], gl: [[-1.7, .9], [-.75, 1.2], [.1, 1.2], [1.0, .78]], rf: [[-.86, 1.14], [-.7, 1.24], [.02, 1.25], [.2, 1.15]] },
  camioneta: { name: 'Minera 4x4', L: 5.3, W: 1.95, wb: 3.1, r: .4, mass: 1.9, vmax: 42, acc: 8, grip: 7, offroad: 1, paint: [0xf4f4f0, 0xf4f4f0, 0xb3241e, 0x9aa1a6, 0x26292d],
    lo: [[-2.6, .5], [-2.62, 1.12], [1.05, 1.14], [2.3, 1.04], [2.6, .82], [2.6, .46]], gl: [[-.72, 1.1], [-.6, 1.72], [.55, 1.74], [1.2, 1.1]], rf: [[-.7, 1.67], [-.6, 1.82], [.5, 1.83], [.68, 1.69]], bed: 1, pertiga: 1 },
  suv: { name: 'Altiplano', L: 4.75, W: 1.95, wb: 2.8, r: .39, mass: 1.7, vmax: 47, acc: 9, grip: 7.4, offroad: 1, paint: PAINT,
    lo: [[-2.3, .42], [-2.36, 1.08], [1, 1.08], [2.1, .98], [2.36, .76], [2.34, .42]], gl: [[-2.24, 1.06], [-2.02, 1.68], [.3, 1.7], [1.15, 1.06]], rf: [[-2.1, 1.63], [-1.98, 1.78], [.24, 1.79], [.46, 1.65]] },
  colectivo: { name: 'Colectivo Línea 7', L: 4.5, W: 1.8, wb: 2.6, r: .33, mass: 1.2, vmax: 45, acc: 9, grip: 7.8, paint: [0x15171a], roof: 0xf2c012, taxi: 1 },
  policia: { name: 'Patrulla', L: 4.75, W: 1.95, wb: 2.8, r: .38, mass: 1.9, vmax: 54, acc: 12, grip: 9, offroad: 1, paint: [0xf4f4f2], police: 1 },
  micro: { name: 'Micro La Portuaria', L: 8.4, W: 2.4, wb: 4.9, r: .46, mass: 4, vmax: 30, acc: 5, grip: 6, paint: [0xe9e4d6, 0xd9772b, 0x2f77a8], bus: 1,
    lo: [[-4.15, .4], [-4.18, 1.3], [4.1, 1.3], [4.2, .4]], gl: [[-4.1, 1.28], [-4.08, 2.35], [3.95, 2.35], [4.12, 1.28]], rf: [[-4.15, 2.3], [-4.1, 2.75], [3.8, 2.78], [4.02, 2.3]] },
  camion: { name: 'Tolva Salitrera', L: 8.2, W: 2.5, wb: 5, r: .52, mass: 5.5, vmax: 32, acc: 5.2, grip: 6, paint: [0xd8a11e, 0xc23b22, 0xf0f0ec, 0x2b5d8c], truck: 1,
    lo: [[1.9, .55], [1.9, 1.7], [4, 1.68], [4.1, .55]], gl: [[1.95, 1.66], [2, 2.65], [3.6, 2.65], [4, 1.66]], rf: [[1.88, 2.6], [1.92, 2.82], [3.55, 2.82], [3.68, 2.6]] },
};
for (const [a, b] of [['colectivo', 'sedan'], ['policia', 'suv']]) for (const k of ['lo', 'gl', 'rf']) TYPES[a][k] = TYPES[b][k];

function buildType(t) {
  const P = new Builder(), X = new Builder(), H = new Builder(), T = new Builder(), w = t.W, L2 = t.L / 2;
  P.side(t.lo, w, 0xffffff, .09); (t.roof ? X : P).side(t.rf, w * .82, t.roof || 0xffffff, .05);
  X.side(t.gl, w * .86, 0x11181e, .07);
  for (const s of [-1, 1]) for (const z of [1, -1]) { // pasarruedas
    const g = new THREE.CylinderGeometry(t.r * 1.22, t.r * 1.22, .05, 18).rotateZ(Math.PI / 2); X.geo(g, 0x0b0c0e, new THREE.Matrix4().makeTranslation(s * (w / 2 - .01), t.r + .02, z * t.wb / 2));
  }
  const pil = (z, y0, y1, dz) => { for (const s of [-1, 1]) (t.roof ? X : P).box(s * w * .432, y0, z, .05, y1 - y0, .09, t.roof ? 0x15171a : 0xffffff, 0, dz); };
  const gy0 = t.gl[0][1], gy1 = t.gl[1][1]; if (!t.bus && !t.truck) pil((t.gl[1][0] + t.gl[2][0]) / 2, gy0, gy1, 0); else if (t.bus) for (let z = -3; z <= 3; z += 1.5) pil(z, gy0, gy1, 0);
  const front = t.lo[t.lo.length - 1][0], ly = t.truck ? .95 : t.lo[t.lo.length - 2][1] + (t.bus ? -.3 : .02), by = t.lo[1][1] - (t.bus ? .35 : .16);
  X.box(0, t.lo[0][1] - .02, front - .02, w * .98, .22, .16, 0x1a1c1e).box(0, t.lo[0][1] - .02, -L2 + .1, w * .98, .22, .16, 0x1a1c1e);
  X.box(0, ly - .1, front + .035, w * .4, .15, .05, 0x101214).box(0, t.lo[0][1] + .24, -L2 + .035, .4, .13, .06, 0xf2f2ea).box(0, t.lo[0][1] + .05, front + .075, .4, .12, .03, 0xf2f2ea);
  for (const s of [-1, 1]) {
    H.box(s * w * .36, ly - .1, front + .02, w * .19, .15, .09, 0xfff6dc); T.box(s * w * .4, by - .1, -L2 + .06, w * .13, .22, .1, 0xffffff);
    X.box(s * (w / 2 + .09), gy0 + .02, t.gl[3][0] - .28, .16, .13, .1, 0x15171a);
    if (!t.bus && !t.truck) for (const z of [.12, -.85]) X.box(s * (w / 2 + .005), gy0 - .16, z, .02, .035, .16, 0x4a4e52);
  }
  if (t.bed) { X.box(0, 1.1, -1.68, w * .84, .05, 1.72, 0x15171a); for (const s of [-1, 1]) X.box(s * w * .4, 1.12, -.82, .07, .62, .07, 0x24272a); X.box(0, 1.7, -.82, w * .86, .07, .07, 0x24272a); for (const s of [-1, 1]) P.box(s * w * .455, 1.1, -1.68, .12, .16, 1.8, 0xffffff); P.box(0, 1.1, -2.52, w * .92, .16, .1, 0xffffff); }
  if (t.pertiga) X.cyl(-w * .4, 1.1, -2.4, .018, 2.6, 0xd8d8d8, .014, 5).box(-w * .4, 3.35, -2.6, .02, .26, .4, 0xff5a1a).box(0, .74, .1, w + .02, .12, 2.6, 0xc8d62a);
  if (t.taxi) X.box(0, 1.46, -.4, .7, .2, .24, 0xf6f2e2).box(0, 1.5, -.27, .5, .1, .02, 0x15171a);
  if (t.police) { X.box(0, .72, -.05, w + .02, .26, 3.4, 0x1c5a43).box(0, 1.79, -.7, 1.2, .1, .3, 0x202428); }
  if (t.bus) { P.box(0, 2.78, -1, 1.4, .18, 2.4, 0xffffff); X.box(0, .85, 0, w + .02, .16, 8, 0x20425c); H.box(0, 2.42, 4.02, 1.5, .22, .06, 0xffb040); }
  if (t.truck) { X.box(0, .62, -.8, 1, .3, 6.4, 0x1b1d1f).side([[-4.1, 1.05], [-4.2, 2.55], [1.6, 2.75], [1.5, 1.05]], w, 0x8d8a82, .05).box(0, 2.4, -1.3, w * .86, .3, 5.2, 0xe6dfcf); for (const s of [-1, 1]) for (let z = -3.6; z < 1.4; z += 1) X.box(s * (w / 2 + .03), 1.1, z, .07, 1.45, .1, 0x6e6b64); }
  return [P, X, H, T].map(b => b.build());
}
const wheelGeo = (() => { const b = new Builder(), g = new THREE.CylinderGeometry(1, 1, .62, 18).rotateZ(Math.PI / 2), rim = new THREE.CylinderGeometry(.6, .6, .66, 10).rotateZ(Math.PI / 2); b.geo(g, 0x131416).geo(rim, 0xa9adb0); for (let k = 0; k < 5; k++) b.box(0, -.06, 0, .68, .12, 1.1, 0x606468, 0, k * Math.PI / 5); return b.build(); })();

const CAP = 72, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
export class VehicleRenderer {
  constructor(scene) {
    this.types = {}; const im = (g, m, sh) => { const q = new THREE.InstancedMesh(g, m, CAP); q.frustumCulled = false; q.count = 0; q.castShadow = !!sh; scene.add(q); return q; };
    const paint = new THREE.MeshStandardMaterial({ roughness: .28, metalness: .25, vertexColors: true }), det = new THREE.MeshStandardMaterial({ roughness: .45, metalness: .1, vertexColors: true });
    this.shiny = [paint, det];
    this.headMat = new THREE.MeshBasicMaterial({ vertexColors: true }); const tail = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const [k, t] of Object.entries(TYPES)) { const [a, b, c, d] = buildType(t); this.types[k] = { n: 0, m: [im(a, paint, 1), im(b, det, 1), im(c, this.headMat), im(d, tail)] }; this.types[k].m[0].setColorAt(0, col); this.types[k].m[3].setColorAt(0, col); }
    this.wheels = im(wheelGeo, det, 1); this.wheels.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 6 * 16), 16);
    const bg = new THREE.BoxGeometry(.5, .13, .32); this.beacon = im(bg, new THREE.MeshBasicMaterial()); this.beacon.setColorAt(0, col);
    const cg = document.createElement('canvas'); cg.width = 64; cg.height = 128; const x = cg.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128); x.filter = 'blur(6px)'; const lg = x.createLinearGradient(0, 128, 0, 0); lg.addColorStop(0, '#fff'); lg.addColorStop(1, '#000'); x.fillStyle = lg; x.beginPath(); x.moveTo(24, 122); x.lineTo(40, 122); x.lineTo(58, 8); x.lineTo(6, 8); x.fill();
    this.beamMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cg), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -60, side: THREE.DoubleSide, color: 0xffe6b8 });
    this.beams = im(new THREE.PlaneGeometry(6, 15).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 9), this.beamMat); this.beams.renderOrder = 3;
  }
  update(list, night, time) {
    for (const t of Object.values(this.types)) t.n = 0; let w = 0, bc = 0, bm = 0;
    for (const v of list) {
      const T = this.types[v.type]; if (T.n >= CAP) continue; const i = T.n++;
      E.set(v.pitch + v.dynPitch, v.h, v.roll + v.dynRoll); Q.setFromEuler(E); M.compose(P3.set(v.x, v.y, v.z), Q, S1);
      for (const m of T.m) m.setMatrixAt(i, M);
      T.m[0].setColorAt(i, col.set(v.dead ? 0x15120f : v.color)); T.m[3].setColorAt(i, col.setRGB(v.dead ? .02 : v.braking ? 1.6 : night > .3 ? .6 : .32, .01, .01));
      const on = !v.dead && v.driver;
      for (let k = 0; k < 4; k++) { const f = k < 2 ? 1 : -1, s = k % 2 ? 1 : -1; E.set(v.spin, f > 0 ? v.steerA : 0, 0); M2.compose(P3.set(s * (v.t.W / 2 - .08), v.t.r - v.susp, f * v.t.wb / 2), Q.setFromEuler(E), new THREE.Vector3(.38, v.t.r, v.t.r)); M2.premultiply(M); this.wheels.setMatrixAt(w++, M2); }
      if (v.t.police) for (const s of [-1, 1]) { M2.makeTranslation(s * .33, 1.95, -.7).premultiply(M); this.beacon.setMatrixAt(bc, M2); const f = v.siren && Math.sin(time * 14 + s * 1.57) > 0; this.beacon.setColorAt(bc++, s > 0 ? col.setRGB(f ? 5 : .25, .02, .02) : col.setRGB(.02, .06, f ? 6 : .3)); }
      if (on && night > .05) { M2.makeTranslation(0, .1, v.t.L / 2 - 1.2).premultiply(M); this.beams.setMatrixAt(bm++, M2); }
    }
    for (const t of Object.values(this.types)) for (const m of t.m) { m.count = t.n; m.visible = t.n > 0; if (t.n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    this.wheels.count = w; this.wheels.instanceMatrix.needsUpdate = true; this.beacon.count = bc; this.beacon.instanceMatrix.needsUpdate = true; this.beacon.instanceColor.needsUpdate = true;
    this.beams.count = bm; this.beams.visible = bm > 0; this.beams.instanceMatrix.needsUpdate = true; this.beamMat.opacity = night * .75; this.headMat.color.setScalar(.75 + night * 3);
  }
}

export class Vehicle {
  constructor(type, x, z, h, color) {
    this.type = type; this.t = TYPES[type]; this.x = x; this.z = z; this.h = h; this.color = color ?? this.t.paint[Math.floor(Math.random() * this.t.paint.length)];
    this.y = heightAt(x, z); this.vx = this.vz = this.vy = 0; this.pitch = this.roll = this.dynPitch = this.dynRoll = 0; this.steerA = 0; this.spin = 0; this.susp = 0;
    this.throttle = 0; this.steer = 0; this.hand = false; this.hp = 100; this.driver = null; this.braking = false; this.air = false; this.skid = 0; this.impact = 0; this.stuck = 0; this.rev = 0; this.wet = 0; this.sleep = false;
  }
  get speed() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }
  step(dt) {
    const t = this.t; let fx = Math.sin(this.h), fz = Math.cos(this.h), vf = this.vx * fx + this.vz * fz, vl = this.vx * fz - this.vz * fx; // vl > 0: hacia la izquierda
    if (!this.throttle && !this.driver && Math.abs(vf) + Math.abs(vl) < .15 && !this.air) { this.vx = this.vz = 0; this.braking = false; this.steerA *= .95; if (this.settled) return; this.settled = true; } else this.settled = false;
    const surf = surfaceAt(this.x, this.z), off = surf < SURF.walk && !t.offroad, th = this.dead ? 0 : this.throttle;
    if (!this.air) {
      this.braking = false;
      if (th && Math.sign(th) !== Math.sign(vf) && Math.abs(vf) > .8) { vf += th * 17 * dt; this.braking = true; }
      else if (th > 0) vf += th * t.acc * Math.max(0, 1 - (vf / (t.vmax * (off ? .62 : 1))) ** 2) * dt;
      else if (th < 0) vf += th * t.acc * .7 * Math.max(0, 1 + vf / 11) * dt;
      vf -= vf * (off ? .32 : .09) * dt; if (!th) vf -= clamp(vf, -1, 1) * 1.6 * dt;
      if (this.hand || !this.driver) { vf -= clamp(vf, -1, 1) * (this.hand ? 7 : 4) * dt; this.braking = this.hand; }
      const max = lerp(.62, .1, clamp(Math.abs(vf) / 42, 0, 1)); this.steerA += clamp(this.steer * max - this.steerA, -3.2 * dt, 3.2 * dt);
      let yaw = vf * Math.tan(this.steerA) / t.wb; const g = t.grip * (this.gripK ?? 1) * (off ? .7 : 1), lim = g * 1.5 / Math.max(4, Math.abs(vf)); if (!this.hand) yaw = clamp(yaw, -lim, lim); else yaw *= 1.55;
      this.h += yaw * dt; const keep = Math.exp(-(this.hand ? 1.3 : g * (Math.abs(vl) > 5 ? .45 : .9)) * dt);
      const nfx = Math.sin(this.h), nfz = Math.cos(this.h), px = this.vx, pz = this.vz; this.vx = fx * vf + fz * vl; this.vz = fz * vf - fx * vl;
      vf = this.vx * nfx + this.vz * nfz; vl = (this.vx * nfz - this.vz * nfx) * keep; fx = nfx; fz = nfz;
      vf -= 9.8 * Math.sin(-this.pitch) * dt * .55; this.vx = fx * vf + fz * vl; this.vz = fz * vf - fx * vl;
      const af = ((this.vx - px) * fx + (this.vz - pz) * fz) / dt; this.skid = Math.abs(vl) > 2.6 || (this.hand && Math.abs(vf) > 4) ? clamp(Math.abs(vl) / 6 + .2, 0, 1) : 0;
      this.dynPitch = lerp(this.dynPitch, clamp(-af * .0045, -.05, .05), 1 - Math.exp(-7 * dt)); this.dynRoll = lerp(this.dynRoll, clamp(-yaw * vf * .006, -.08, .08), 1 - Math.exp(-7 * dt));
    } else this.skid = 0;
    this.spin += vf / t.r * dt;
    const sx = this.x, sz = this.z; let hit = false;
    this.x = clamp(this.x + this.vx * dt, X0 + 12, X0 + W - 12); this.z = clamp(this.z + this.vz * dt, Z0 + 12, Z0 + D - 12);
    // muros
    for (const o of [.36, 0, -.36]) {
      const ox = fx * o * t.L, oz = fz * o * t.L, c = collide(this.x + ox, this.z + oz, t.W * .52, this.y + .3); if (!c.hit) continue; hit = true;
      this.x = c.x - ox; this.z = c.z - oz; const vn = this.vx * c.nx + this.vz * c.nz;
      if (vn < 0) { this.vx -= c.nx * vn * 1.28; this.vz -= c.nz * vn * 1.28; this.vx *= .97; this.vz *= .97; this.h += clamp((fx * c.nz - fz * c.nx) * -o * vn * .02, -.05, .05); if (vn < -3) this.hurt(-vn); }
    }
    if (hit) { const real = Math.hypot(this.x - sx, this.z - sz) / dt + 1, s = Math.hypot(this.vx, this.vz); if (s > real) { this.vx *= real / s; this.vz *= real / s; } } // trabado contra un muro: la rapidez es la real
    if (Math.abs(vf) > 5 && hitLamps(this, vf)) { this.vx *= .82; this.vz *= .82; this.hurt(4.5); }
    // terreno
    const a = t.wb / 2, b = t.W / 2, yF = heightAt(this.x + fx * a, this.z + fz * a), yB = heightAt(this.x - fx * a, this.z - fz * a), yL = heightAt(this.x + fz * b, this.z - fx * b), yR = heightAt(this.x - fz * b, this.z + fx * b), g = (yF + yB) / 2;
    const sea = surf === SURF.sea; if (sea) { this.wet += dt; this.y = Math.max(this.y - dt * 1.1, -2.6); this.vx *= Math.exp(-2.2 * dt); this.vz *= Math.exp(-2.2 * dt); if (this.wet > .8) this.throttle = 0; if (this.wet > 2) this.dead = true; return; }
    this.wet = 0; const rate = (g - (this.lastG ?? g)) / dt; this.lastG = g; this.vy -= 22 * dt; this.y += this.vy * dt;
    if (this.y <= g + .02) { if (this.air && this.vy < -7) this.hurt(-this.vy * .8); this.y = g; this.vy = clamp(rate, -9, 9); this.air = false; } else if (this.y > g + .14) this.air = true;
    const k = 1 - Math.exp(-(this.air ? 1.2 : 14) * dt); if (!this.air) { this.pitch = lerp(this.pitch, -Math.atan2(yF - yB, t.wb), k); this.roll = lerp(this.roll, Math.atan2(yL - yR, t.W), k); }
  }
  hurt(v) { this.impact = Math.max(this.impact, v); if (this.onImpact) this.onImpact(v); if (v > 5) this.hp -= (v - 4.5) * .95 * (this.hurtK ?? 1) / Math.sqrt(this.t.mass); }
}
/** Choque entre dos vehículos, con tres círculos cada uno. */
export function collideVehicles(a, b) {
  const R = (a.t.L + b.t.L) / 2, dx0 = b.x - a.x, dz0 = b.z - a.z; if (dx0 * dx0 + dz0 * dz0 > R * R || Math.abs(a.y - b.y) > 2.2) return 0;
  const afx = Math.sin(a.h), afz = Math.cos(a.h), bfx = Math.sin(b.h), bfz = Math.cos(b.h); let deep = 0, nx = 0, nz = 0, ao = 0, bo = 0; const r = (a.t.W + b.t.W) * .52;
  for (const i of [.34, .11, -.11, -.34]) for (const j of [.34, .11, -.11, -.34]) { const dx = b.x + bfx * j * b.t.L - a.x - afx * i * a.t.L, dz = b.z + bfz * j * b.t.L - a.z - afz * i * a.t.L, d = Math.hypot(dx, dz) || .01; if (r - d > deep) { deep = r - d; nx = dx / d; nz = dz / d; ao = i * a.t.L; bo = j * b.t.L; } }
  if (!deep) return 0;
  const ma = a.t.mass, mb = b.t.mass, s = ma + mb; a.x -= nx * deep * mb / s; a.z -= nz * deep * mb / s; b.x += nx * deep * ma / s; b.z += nz * deep * ma / s; a.settled = b.settled = false;
  const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rel >= 0) return 0; const J = -1.25 * rel * ma * mb / s;
  a.vx -= nx * J / ma; a.vz -= nz * J / ma; b.vx += nx * J / mb; b.vz += nz * J / mb;
  // giro: torque de la normal aplicada fuera del centro
  a.h += clamp((afz * nx - afx * nz) * -ao * J / ma * .028, -.12, .12); b.h += clamp((bfz * nx - bfx * nz) * bo * J / mb * .028, -.12, .12);
  if (rel < -2.5) { a.hurt(-rel * mb / s * 1.5); b.hurt(-rel * ma / s * 1.5); } return -rel;
}
