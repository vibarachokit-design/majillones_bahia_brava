// Constructor de piezas simples con color por vértice, unidas en una sola malla
import * as THREE from 'three';
const tc = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.s = []; this.k = 0; this.m = new THREE.Matrix4(); }
  /** Material de lo que sigue: 0 liso, 1 estuco, 2 zinc, 3 vidrio, 4 madera, 5 hormigón, 6 goma */
  mat(k) { this.k = k; return this; }
  frame(x, y, z, h = 0) { this.m.makeRotationY(h).setPosition(x, y, z); return this; }
  geo(g, color, local) {
    const M = local ? new THREE.Matrix4().multiplyMatrices(this.m, local) : this.m; nm.getNormalMatrix(M); tc.set(color);
    const o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal;
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(M); n.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(tc.r, tc.g, tc.b); this.s.push(this.k, v.y - this.m.elements[13]); }
    if (g.index) for (const k of g.index.array) this.i.push(k + o); else for (let k = 0; k < P.count; k++) this.i.push(k + o);
    return this;
  }
  /** Caja centrada en x,z con base en y */
  box(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) {
    const L = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y + h / 2, z);
    L.multiply(new THREE.Matrix4().makeScale(w, h, d)); return this.geo(BOX, color, L);
  }
  cyl(x, y, z, r, h, color, r2 = r, seg = 10) { return this.geo(new THREE.CylinderGeometry(r2, r, h, seg), color, new THREE.Matrix4().makeTranslation(x, y + h / 2, z)); }
  poly(pts, color) { // cara plana (en sentido antihorario visto desde afuera)
    const g = new THREE.BufferGeometry(), a = []; for (let k = 1; k < pts.length - 1; k++) a.push(...pts[0], ...pts[k], ...pts[k + 1]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return this.geo(g, color);
  }
  /** Perfil lateral [z, y] extruido a lo ancho, con bordes redondeados */
  side(prof, width, color, bevel = .06, y = 0) {
    const s = new THREE.Shape(prof.map(q => new THREE.Vector2(q[0], q[1] + y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 });
    g.translate(0, 0, -(width - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); return this.geo(g, color);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('sf', new THREE.Float32BufferAttribute(this.s, 2)); g.setIndex(this.i); return g;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** Números al azar repetibles */
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
