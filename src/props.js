// Casas de relleno, árboles, luminarias, letreros y botes
import * as THREE from 'three';
import { Builder, rng, pick } from './geo.js';
import { prepareLandmarks, buildLandmarks, updateLandmarks, townhallPlan } from './landmarks.js';
import { prepareHeritage, buildHeritage, heritagePlans } from './heritage.js';
import { world, graph, heightAt, surfaceAt, SURF, addSegment, collide, segs, nearestEdge, clamp, X0, Z0 } from './world.js';

const group = new THREE.Group();
const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
export const props = { group, lamps: [], houses: [] };
const nightMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffb060, emissiveIntensity: 0 });
const glowMat = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40 });
const headMat = new THREE.MeshBasicMaterial({ color: 0x888880 });

const WALLS = [0xd9c7a3, 0xe8dcc4, 0xc98f6b, 0x9fb8b5, 0xd8a24f, 0xb8664a, 0x8fa7bf, 0xcfd3cc, 0xe3b7a0, 0xa7b98a, 0xf0e6d2, 0x6f94a8, 0xc7b299];
const ROOFS = [0x8a8f92, 0x7b4a3a, 0x9c5a44, 0xa9adab, 0x5d6a70, 0x6e3b32];
const SHOPS = ['ALMACÉN DOÑA ELBA', 'BOTILLERÍA EL MORRO', 'PANADERÍA LA BAHÍA', 'COCINERÍA EL CALDILLO', 'FERRETERÍA PAMPA', 'PELUQUERÍA GLORIA', 'EMPANADAS LA TÍA', 'MINIMARKET ANGAMOS', 'REPUESTOS NORTE', 'CARNICERÍA EL HUASO', 'BAZAR CAMANCHACA', 'CAFÉ GAVIOTÍN'];

function signTexture(lines, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 54; do g.font = `800 ${s--}px "Arial Narrow", Arial, sans-serif`; while (g.measureText(lines).width > 480); g.fillText(lines, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function buildHouses() {
  const R = rng(1904), chunks = new Map(), taken = new Map(), shopSigns = SHOPS.map(() => []);
  const chunk = (x, z) => { const k = Math.floor(x / 280) + ',' + Math.floor(z / 280); if (!chunks.has(k)) chunks.set(k, { b: new Builder(), w: new Builder() }); return chunks.get(k); };
  const tkey = (x, z) => Math.floor(x / 14) + ',' + Math.floor(z / 14);
  const overlap = (p, q) => { // ejes separadores
    const dx = q.x - p.x, dz = q.z - p.z, half = (o, x, z) => Math.abs(o.ax * x + o.az * z) * o.w / 2 + Math.abs(-o.az * x + o.ax * z) * o.d / 2;
    for (const o of [p, q]) for (const [x, z] of [[o.ax, o.az], [-o.az, o.ax]]) if (Math.abs(dx * x + dz * z) > half(p, x, z) + half(q, x, z) + .2) return false;
    return true;
  };
  const free = (cx, cz, ax, az, w, d) => { // rectángulo con eje a (ancho) y perpendicular (fondo)
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const x = cx + ax * i * w / 4 - az * j * d / 4, z = cz + az * i * w / 4 + ax * j * d / 4;
      if (surfaceAt(x, z) !== SURF.sand || heightAt(x, z) < 4.5 || collide(x, z, 1.4, heightAt(x, z)).hit) return false;
    }
    const me = { x: cx, z: cz, ax, az, w, d };
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of taken.get(tkey(cx + i * 14, cz + j * 14)) || []) if (overlap(me, o)) return false;
    return true;
  };
  const lots = [];
  const paseo = (() => { const a = { x: -168, z: -853.2 }, b = { x: -58, z: -871.2 }, len = Math.hypot(b.x - a.x, b.z - a.z); return { a, b, len, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, width: 8, cls: 'tertiary', name: 'Paseo', side: -1 }; })(); // casas frente a la plaza
  for (const e of [...graph.edges, paseo]) {
    if (!['residential', 'living_street', 'tertiary', 'secondary', 'unclassified'].includes(e.cls)) continue;
    const mx = (e.a.x + e.b.x) / 2, mz = (e.a.z + e.b.z) / 2;
    if (mx < -1150 || mx > 960 || mz > 30 || (!e.name && e.cls !== 'residential')) continue;
    if ((e.cls === 'secondary' || e.cls === 'tertiary') && (mz > -560 || mx > 720)) continue;
    const main = e.cls === 'secondary' || e.cls === 'tertiary';
    for (const side of e.side ? [e.side] : [1, -1]) {
      const rx = -e.dz * side, rz = e.dx * side, h = Math.atan2(-rx, -rz);
      for (let s = 9; s < e.len - 7;) {
        const w = 7 + R() * 4.5, d = 7.5 + R() * 4, setback = main ? 2.9 : 3.6 + R() * 1.6;
        const at = s + w / 2; s += w + .35 + (R() < .2 ? 2 + R() * 4 : 0);
        if (at + w / 2 > e.len - 6) break;
        if (R() < .07) continue;
        const o = e.width / 2 + setback + d / 2, x = e.a.x + e.dx * at + rx * o, z = e.a.z + e.dz * at + rz * o;
        if (!free(x, z, e.dx, e.dz, w, d)) continue;
        const k = tkey(x, z); if (!taken.has(k)) taken.set(k, []); taken.get(k).push({ x, z, ax: e.dx, az: e.dz, w, d });
        lots.push([chunk(x, z), x, z, h, w, d, main, setback, R, shopSigns]);
      }
    }
  }
  for (const l of lots) house(...l); // al final, para que los muros nuevos no bloqueen a las casas vecinas
  for (const { b, w } of chunks.values()) {
    const m = new THREE.Mesh(b.build(), lambert), g = new THREE.Mesh(w.build(), nightMat);
    m.castShadow = m.receiveShadow = true; for (const q of [m, g]) { q.matrixAutoUpdate = false; group.add(q); }
  }
  const plane = new THREE.PlaneGeometry(1, 1);
  shopSigns.forEach((list, i) => {
    if (!list.length) return;
    const pal = [['#12324a', '#ffe9b0'], ['#8c1f1f', '#fff'], ['#f2c230', '#1b1b1b'], ['#1d5c3f', '#fff'], ['#f4f0e6', '#a3281d']][i % 5];
    const im = new THREE.InstancedMesh(plane, new THREE.MeshLambertMaterial({ map: signTexture(SHOPS[i], ...pal), emissive: 0xffffff, emissiveMap: signTexture(SHOPS[i], ...pal), emissiveIntensity: .12 }), list.length);
    list.forEach((mx, k) => im.setMatrixAt(k, mx)); group.add(im);
  });
}
function house(c, x, z, h, w, d, main, setback, R, signs) {
  const cs = Math.cos(h), sn = Math.sin(h), at = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  let lo = 1e9, hi = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const y = heightAt(...at(a * w / 2, b * d / 2)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  const two = R() < (main ? .5 : .28), H = two ? 5.5 : 2.75, y0 = hi + .12, b = c.b.frame(x, y0, z, h), g = c.w.frame(x, y0, z, h);
  const wall = pick(WALLS, R), trim = R() < .5 ? 0xf2ece0 : 0x4c4038, flat = R() < .55, roof = pick(ROOFS, R);
  b.box(0, lo - hi - .8, 0, w, H + hi - lo + .8, d, wall).box(0, lo - hi - .82, 0, w + .06, hi - lo + 1.15, d + .06, 0x7d7468);
  if (flat) { b.box(0, H, 0, w + .3, .16, d + .3, 0xb9b3a6); for (const q of [-1, 1]) b.box(q * (w / 2 - .06), H + .16, 0, .14, .35, d, wall); b.box(0, H + .16, d / 2 - .06, w, .45, .14, wall); }
  else { // techo de zinc a dos aguas
    const p = 1.15, e = .35, W2 = w / 2 + e, D2 = d / 2 + e, y = H - .05;
    b.poly([[-W2, y, D2], [W2, y, D2], [W2, y + p, 0], [-W2, y + p, 0]], roof).poly([[W2, y, -D2], [-W2, y, -D2], [-W2, y + p, 0], [W2, y + p, 0]], roof);
    b.poly([[w / 2, H - .1, d / 2], [w / 2, H - .1, -d / 2], [w / 2, y + p - .05, 0]], wall).poly([[-w / 2, H - .1, -d / 2], [-w / 2, H - .1, d / 2], [-w / 2, y + p - .05, 0]], wall);
    b.poly([[-W2, y, D2], [-W2, y + p, 0], [W2, y + p, 0], [W2, y, D2]], 0x4a4540).poly([[W2, y, -D2], [W2, y + p, 0], [-W2, y + p, 0], [-W2, y, -D2]], 0x4a4540);
  }
  const zf = d / 2, shop = main && R() < .42, doorX = (R() < .5 ? -1 : 1) * (w / 2 - 1.1);
  b.box(doorX, 0, zf + .02, .95, 2.05, .08, shop ? 0x3a4a52 : pick([0x5a3520, 0x7a2e22, 0x28465a, 0xe6e0d2], R));
  const win = (lx, ly, ww, hh, zz = zf) => { b.box(lx, ly - .06, zz, ww + .16, hh + .12, .07, trim); (R() < .55 ? g : b).box(lx, ly, zz + .03, ww, hh, .06, 0x27323a); };
  if (shop) { win(-doorX * .35, .7, w * .5, 1.45); b.box(0, 2.35, zf + .55, w * .96, .07, 1.2, pick([0xa8322a, 0x2c6a8a, 0xd8a838, 0x2f7a50], R), 0, .16);
    if (two || flat) { const [sx, sz] = at(0, zf + (two ? .1 : .12)), m = new THREE.Matrix4().makeRotationY(h); m.scale(new THREE.Vector3(Math.min(w * .9, 6), 1, 1)); m.setPosition(sx, y0 + (two ? 3.05 : 2.78), sz); if (!two) m.setPosition(sx, y0 + 2.95, sz); pick(signs, R).push(m); } }
  else win(-doorX * .45, .95, 1.5, 1.15);
  if (two) { win(-w * .24, 3.6, 1.2, 1.1); win(w * .24, 3.6, 1.2, 1.1); }
  win(0, two ? 3.6 : 1, 1, 1, -zf - .07);
  if (R() < .45) { const tx = (R() - .5) * w * .5, ty = flat ? H + .16 : H + .25, tz = -d * .25; b.box(tx, ty, tz, 1.1, .5, 1.1, 0x5f5a52).cyl(tx, ty + .5, tz, .55, 1.1, R() < .5 ? 0x20242a : 0x3c78a8, .5); } // estanque de agua
  // antejardín con reja
  if (!main && R() < .75) {
    const fz = zf + setback - 2.7; if (fz > zf + .7) {
      const col = pick([0x2b2b2b, 0xe8e2d4, 0x7a3b2c, 0x496b5a], R), half = w / 2, gate = doorX;
      b.box(0, lo - hi - .3, fz, w, .75, .14, wall);
      for (let q = -half; q <= half; q += .5) b.box(q, .3, fz, .05, .95, .05, col);
      b.box(0, 1.15, fz, w, .06, .07, col);
      const A = at(-half, fz), B = at(half, fz); addSegment(...A, ...B, y0 - 1, y0 + 1.25, .08);
    }
  }
  const P = [at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)];
  for (let k = 0; k < 4; k++) addSegment(...P[k], ...P[(k + 1) % 4], lo - 1, y0 + H + .4, .05);
  props.houses.push({ P });
}

function buildTrees() {
  const palm = new Builder(), bush = new Builder(), R = rng(7);
  for (let k = 0; k < 6; k++) palm.cyl(Math.sin(k * .35) * .08, k * .95, 0, .2 - k * .012, 1, k % 2 ? 0x7d6448 : 0x6b543c, .19 - k * .012, 7);
  for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, up = k % 2 ? .35 : -.1, L = 2.3; palm.m.makeRotationY(a).setPosition(Math.sin(2) * .08, 5.6, 0);
    const c = k % 2 ? 0x4f7a35 : 0x3f6a2c;
    palm.poly([[0, 0, -.12], [0, 0, .12], [L * .5, up + .35, .34], [L * .5, up + .35, -.34]], c).poly([[L * .5, up + .35, -.34], [L * .5, up + .35, .34], [L, up - .75, .05], [L, up - .75, -.05]], c); }
  bush.cyl(0, 0, 0, .16, 1.9, 0x6a5138, .11, 7);
  const ico = new THREE.IcosahedronGeometry(1, 1), cols = [0x5f7c3a, 0x6c8a44, 0x527034];
  for (let k = 0; k < 6; k++) { const a = k * 1.05; bush.frame(0, 0, 0).geo(ico, cols[k % 3], new THREE.Matrix4().makeScale(1.15 - k * .06, .85, 1.1).setPosition(Math.cos(a) * .9 * (k ? 1 : 0), 2.5 + (k % 3) * .45, Math.sin(a) * .9 * (k ? 1 : 0))); }
  const A = [], B = [];
  world.data.trees.forEach(([x, z, s]) => (R() < .45 ? A : B).push([x, z, s]));
  for (const [list, geo, base] of [[A, palm, 1.05], [B, bush, .95]]) {
    const im = new THREE.InstancedMesh(geo.build(), Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { defines: { HOJA: 1 } }), list.length), o = new THREE.Object3D();
    list.forEach(([x, z, s], i) => { o.position.set(x, heightAt(x, z) - .1, z); o.rotation.y = R() * 6.28; o.scale.setScalar(base * clamp(s || 1, .7, 1.5) * (.85 + R() * .35)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); addSegment(x - .1, z, x + .1, z, o.position.y - 1, o.position.y + 4, .15); });
    im.castShadow = im.receiveShadow = true; group.add(im);
  }
}

let poles, heads, pools; const O = new THREE.Object3D();
function buildLamps() {
  const L = props.lamps;
  for (const e of graph.edges) {
    if (['service', 'secondary_link', 'tertiary_link'].includes(e.cls) || e.len < 18) continue;
    const n = Math.max(1, Math.round(e.len / 38)), side = (e.a.id + e.b.id) % 2 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const s = (k + .5) / n * e.len, o = e.width / 2 + .7, x = e.a.x + e.dx * s - e.dz * side * o, z = e.a.z + e.dz * s + e.dx * side * o;
      if (surfaceAt(x, z) === SURF.road || surfaceAt(x, z) === SURF.sea || Math.abs(x) > 2250) continue;
      L.push({ x, z, y: heightAt(x, z), h: Math.atan2(e.dz * side, -e.dx * side), fall: 0, dir: 0, i: L.length });
    }
  }
  const p = new Builder(); p.cyl(0, -.3, 0, .1, 6.6, 0x8b8f92, .055, 6).box(0, 6.2, .75, .07, .07, 1.6, 0x8b8f92).box(0, 6.13, 1.5, .24, .12, .62, 0x5c6063);
  const hd = new THREE.BoxGeometry(.2, .04, .5).translate(0, 6.1, 1.5), pg = new THREE.CircleGeometry(6.5, 20).rotateX(-Math.PI / 2);
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.5, '#555'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowMat.map = new THREE.CanvasTexture(c);
  poles = new THREE.InstancedMesh(p.build(), lambert, L.length); heads = new THREE.InstancedMesh(hd, headMat, L.length); pools = new THREE.InstancedMesh(pg, glowMat, L.length); pools.renderOrder = 2;
  L.forEach(setLamp); poles.castShadow = true; group.add(poles, heads, pools);
}
const cellOf = new Map(), lk = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
function setLamp(l) {
  O.position.set(l.x, l.y, l.z); O.scale.setScalar(1); O.rotation.set(0, l.h, 0, 'YXZ');
  if (l.fall) { O.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(l.dir), 0, -Math.sin(l.dir)), l.fall * 1.5).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.h)); }
  O.updateMatrix(); poles.setMatrixAt(l.i, O.matrix); if (l.fall) O.scale.setScalar(0), O.updateMatrix(); heads.setMatrixAt(l.i, O.matrix);
  const px = l.x + Math.sin(l.h) * 1.8, pz = l.z + Math.cos(l.h) * 1.8; O.rotation.set(0, 0, 0); O.position.set(px, heightAt(px, pz) + .1, pz);
  // la mancha de luz sigue la pendiente
  const sx = (heightAt(px + 4, pz) - heightAt(px - 4, pz)) / 8, sz = (heightAt(px, pz + 4) - heightAt(px, pz - 4)) / 8; O.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 1, -sz).normalize());
  O.updateMatrix(); pools.setMatrixAt(l.i, O.matrix);
  poles.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
}
const falling = new Set();
/** Si un vehículo rápido toca un poste, lo bota. */
export function hitLamps(v, speed) {
  if (!cellOf.size) props.lamps.forEach(l => { const k = lk(l.x, l.z); if (!cellOf.has(k)) cellOf.set(k, []); cellOf.get(k).push(l); });
  const fx = Math.sin(v.h), fz = Math.cos(v.h); let hit = false;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of cellOf.get(lk(v.x + i * 20, v.z + j * 20)) || []) {
    if (l.fall) continue; const dx = l.x - v.x, dz = l.z - v.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx;
    if (Math.abs(a) < v.t.L / 2 + .15 && Math.abs(b) < v.t.W / 2 + .12) { l.fall = .05; l.dir = Math.atan2(v.vx, v.vz); falling.add(l); hit = true; }
  }
  return hit;
}

export const PLACE_SIGNS = [];
function buildSigns() {
  const want = { townhall: '#7a1f2b', hospital: '#b3261e', police: '#1f4d3a', fire_station: '#b3261e', museum: '#5a3d8a', school: '#1d4f8a', theatre: '#5a3d8a', sports_centre: '#1d6a4a', hotel: '#34495e', courthouse: '#3a3a3a', kindergarten: '#c77d1e', beach: '#0f7a94', place_of_worship: '#6b5b3a', camp_site: '#4a6a2a' };
  const extra = /Muelle|Ferrocarril de Anto|Pullman|Parque|Hotel Capi/; const used = [];
  used.push(world.data.places.find(p => p.kind === 'townhall')); // la Municipalidad ya tiene su letrero
  for (const p of world.data.places) {
    if (/^S\/E/.test(p.name)) continue; const bg = want[p.kind] || (extra.test(p.name) ? '#24506b' : null); if (!bg) continue;
    const q = nearestEdge(p.x, p.z); if (q.d > 260) continue; if (used.some(u => Math.hypot(u.x - p.x, u.z - p.z) < 30)) continue; used.push(p);
    const s = Math.sign((p.x - q.x) * -q.e.dz + (p.z - q.z) * q.e.dx) || 1, o = q.e.width / 2 + 1.7, t = clamp(q.t, 5, Math.max(5, q.e.len - 5));
    const x = q.e.a.x + q.e.dx * t - q.e.dz * s * o, z = q.e.a.z + q.e.dz * t + q.e.dx * s * o, y = heightAt(x, z), h = Math.atan2(q.e.dx, q.e.dz);
    const b = new Builder().frame(x, y, z, h); b.cyl(-1.35, 0, 0, .05, 3.2, 0x9aa0a4, .05, 6).cyl(1.35, 0, 0, .05, 3.2, 0x9aa0a4, .05, 6); group.add(new THREE.Mesh(b.build(), lambert));
    const tex = signTexture(p.name.replace(/ de Mejillones| Mejillones|"/g, ''), bg, '#fff'), m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .72), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .25, side: THREE.FrontSide }));
    m.position.set(x, y + 2.95, z); m.rotation.y = h; group.add(m); const m2 = m.clone(); m2.rotation.y = h + Math.PI; group.add(m2);
    PLACE_SIGNS.push(p);
  }
}

const boats = [];
function buildBoats() {
  const R = rng(33), small = (c) => { const b = new Builder(); b.side([[-3, .1], [-3.1, 1.1], [2.6, 1.25], [3.9, 1.6], [2.8, .1]], 2.3, c, .12).box(0, 1.05, -.2, 1.9, .1, 5, 0xc9b48c).box(0, 1.1, -1.5, 1.4, 1.5, 1.5, 0xf1ede2).box(0, 1.9, -.74, 1.2, .5, .05, 0x24323c).box(0, 2.6, -1.5, 1.6, .1, 1.8, c).cyl(0, 2.6, -1.6, .04, 1.8, 0x888888); return b.build(); };
  const geos = [0xc8442e, 0x2f6fa5, 0xe0b030, 0x2f8a63].map(small);
  const ship = (c) => { const b = new Builder(); b.side([[-80, 0], [-82, 11], [70, 11], [92, 15], [80, 0]], 27, c, .8).side([[-80, -2], [-80, .8], [81, .8], [80, -2]], 27.2, 0x8c2a22, .3).box(0, 11, -64, 24, 17, 14, 0xf2eee4).box(0, 28, -64, 26, 3.4, 9, 0xf2eee4).box(0, 28.8, -59.4, 24, 1.6, .2, 0x1c2830).box(0, 28, -70, 5, 9, 5, c); for (let k = 0; k < 5; k++) b.box(0, 11, -40 + k * 23, 20, 2, 17, 0x9a6a48); for (let k = 0; k < 4; k++) b.box(0, 11, -28 + k * 23, 2, 13, 2, 0xd8b040).box(5, 21, -28 + k * 23, 14, 1, 1, 0xd8b040); return b.build(); };
  const put = (g, x, z, h, a) => { const m = new THREE.Mesh(g, lambert); m.position.set(x, 0, z); m.rotation.y = h; m.castShadow = a < 1; group.add(m); boats.push({ m, a, p: R() * 6 }); };
  for (let k = 0; k < 26; k++) put(geos[k % 4], -430 + R() * 420, -1185 - R() * 130, R() * 6.28, .12);
  for (let k = 0; k < 7; k++) put(geos[k % 4], ...[[-315, -1126, 2.6], [-286, -1112, .5], [-282.5, -1114, .5], [-318, -1158, .1], [-262, -1134, 1.2], [-250, -1140, 2], [-268, -1152, .7]][k], .1); // amarrados junto al muelle
  put(ship(0x1f3f5c), 520, -2150, 1.2, 1); put(ship(0x2e5a48), -900, -2500, .7, 1); put(ship(0x5a2f2a), 1500, -2700, 1.9, 1);
}

export function buildProps() { prepareLandmarks(world.data.trees, props.lamps); prepareHeritage(world.data.trees); props.lamps.forEach((l, i) => { l.i = i; }); group.add(buildLandmarks(nightMat), buildHeritage(nightMat)); buildHouses(); props.houses.push({ P: townhallPlan() }, ...heritagePlans().map(P => ({ P }))); buildTrees(); buildLamps(); buildSigns(); buildBoats(); return group; }
let T = 0;
export function updateProps(dt, night) {
  T += dt; world.uNight.value = night; nightMat.emissiveIntensity = night * 1.1; glowMat.opacity = night * .5; pools.visible = night > .02;
  headMat.color.setRGB(.5 + night * 3.5, .5 + night * 2.4, .48 + night * 1.2);
  for (const l of falling) { l.fall = Math.min(1, l.fall * (1 + dt * 6) + dt * .4); setLamp(l); if (l.fall >= 1) falling.delete(l); }
  updateLandmarks(T);
  for (const b of boats) { b.m.position.y = Math.sin(T * .9 + b.p) * b.a - .15; b.m.rotation.z = Math.sin(T * .7 + b.p) * b.a * (b.a < 1 ? .35 : .006); b.m.rotation.x = Math.cos(T * .8 + b.p) * b.a * (b.a < 1 ? .2 : .003); }
}
