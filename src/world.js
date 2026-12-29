// Mundo: carga el modelo de Mejillones y arma alturas, superficies, choques y red de calles
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// bloques genéricos que se reemplazan por edificios hechos a mano: Municipalidad, Capitanía, Museo e Iglesia
const REBUILT = [[-498.5, -839, -478.5, -817.5], [-527, -1032, -502, -1007], [-530, -915, -486, -883], [421, -938, 443, -897]];
const NO_FENCE = [[-507, -1026.8, -503, -1013], [-353, -705, -314, -696.5], [-493, -908, -487.5, -894]]; // Capitanía, Estación y Museo
export const X0 = -2299, Z0 = -1540, W = 4139, D = 2339; // límites del mapa (m), muestreo de 1 m
export const SURF = { sea: 0, sand: 1, land: 2, walk: 3, path: 4, road: 5 };
const height = new Float32Array(W * D).fill(-2);
const surf = new Uint8Array(W * D);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

// Plataformas sobre el terreno (muelle, portal): rectángulos orientados, con pendiente a lo largo de s
const decks = [], deckBox = [1e9, 1e9, -1e9, -1e9];
export function addDeck(d) {
  decks.push(d);
  for (const s of [d.s0, d.s1]) for (const t of [d.t0, d.t1]) { const x = d.x + d.dx * s - d.dz * t, z = d.z + d.dz * s + d.dx * t; d.box ??= [x, z, x, z]; for (const b of [d.box, deckBox]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } }
}
let deckY = 0;
function deckAt(x, z) {
  if (x < deckBox[0] || x > deckBox[2] || z < deckBox[1] || z > deckBox[3]) return null;
  let hit = null; deckY = -1e9;
  for (const d of decks) {
    if (x < d.box[0] || x > d.box[2] || z < d.box[1] || z > d.box[3]) continue;
    const u = x - d.x, v = z - d.z, s = u * d.dx + v * d.dz, t = v * d.dx - u * d.dz;
    if (s < d.s0 || s > d.s1 || t < d.t0 || t > d.t1) continue;
    const y = d.y0 + (d.y1 - d.y0) * (s - d.s0) / (d.s1 - d.s0); if (y > deckY) { deckY = y; hit = d; }
  }
  return hit;
}
/** Cambia el tipo de suelo dentro de una forma */
export function paintSurface(test, poly, id) {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) for (let z = Math.floor(Math.min(...zs)); z <= Math.max(...zs); z++) { const k = Math.round(z - Z0) * W + Math.round(x - X0); if (surf[k] !== SURF.road && test([x, z])) surf[k] = id; }
}

export function heightAt(x, z) {
  return deckAt(x, z) ? deckY : terrainAt(x, z);
}
export function terrainAt(x, z) {
  const u = clamp(x - X0, 0, W - 1.001), v = clamp(z - Z0, 0, D - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i;
  return (height[k] * (1 - a) + height[k + 1] * a) * (1 - b) + (height[k + W] * (1 - a) + height[k + W + 1] * a) * b;
}
export function surfaceAt(x, z) {
  const d = deckAt(x, z); if (d) return d.surf;
  const i = Math.round(clamp(x - X0, 0, W - 1)), j = Math.round(clamp(z - Z0, 0, D - 1));
  return surf[j * W + i];
}
// Profundidad del mar cada 5 m, según la orilla que se ve; de ahí salen el color, la espuma y las cáusticas
const SW = 828, SD = 160, SC = 5, shore = new Float32Array(SW * SD); // cubre la franja norte del mapa
export const seaDepth = { tex: null, box: new THREE.Vector4(X0 - SC / 2, Z0 - SC / 2, SW * SC, SD * SC) };
function bakeSea(geo) {
  const p = geo.attributes.position.array, ix = geo.index.array, y = new Float32Array(SW * SD).fill(-2.5);
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], g = q => [(p[q] - X0) / SC, (p[q + 2] - Z0) / SC], [ax, az] = g(a), [bx, bz] = g(b), [cx, cz] = g(c), det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (!det) continue;
    for (let j = Math.max(0, Math.ceil(Math.min(az, bz, cz))); j <= Math.min(SD - 1, Math.max(az, bz, cz)); j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= Math.min(SW - 1, Math.max(ax, bx, cx)); i++) { const u = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / det, v = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / det; if (u > -.001 && v > -.001 && u + v < 1.001) y[j * SW + i] = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1]; }
  }
  // distancia a la orilla: positiva mar adentro, negativa en tierra
  const dist = sea => { const d = new Float32Array(SW * SD); for (let k = 0; k < d.length; k++) d[k] = (y[k] < .12) === sea ? 1e4 : 0; const f = (k, q, c) => { if (d[q] + c < d[k]) d[k] = d[q] + c; };
    for (let j = 0; j < SD; j++) for (let i = 0; i < SW; i++) { const k = j * SW + i; if (i) f(k, k - 1, 5); if (j) { f(k, k - SW, 5); if (i) f(k, k - SW - 1, 7.07); if (i < SW - 1) f(k, k - SW + 1, 7.07); } }
    for (let j = SD - 1; j >= 0; j--) for (let i = SW - 1; i >= 0; i--) { const k = j * SW + i; if (i < SW - 1) f(k, k + 1, 5); if (j < SD - 1) { f(k, k + SW, 5); if (i) f(k, k + SW - 1, 7.07); if (i < SW - 1) f(k, k + SW + 1, 7.07); } } return d; };
  const o = dist(true), l = dist(false), D = new Uint16Array(SW * SD); for (let k = 0; k < D.length; k++) { shore[k] = o[k] || -l[k]; D[k] = THREE.DataUtils.toHalfFloat(Math.max(-9, .12 - y[k]) + Math.min(9, o[k] * .03)); }
  const t = seaDepth.tex = new THREE.DataTexture(D, SW, SD, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
}
/** Metros hasta la orilla: positivo sobre el mar, negativo en tierra */
export const shoreDist = (x, z) => shore[clamp(Math.round((z - Z0) / SC), 0, SD - 1) * SW + clamp(Math.round((x - X0) / SC), 0, SW - 1)];
export const isSea = (x, z) => surfaceAt(x, z) === SURF.sea;

function rasterize(geo, id) {
  const p = geo.attributes.position.array, idx = geo.index.array;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ax = p[a] - X0, az = p[a + 2] - Z0, bx = p[b] - X0, bz = p[b + 2] - Z0, cx = p[c] - X0, cz = p[c + 2] - Z0;
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 1e-4) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
    const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(D - 1, Math.floor(Math.max(az, bz, cz)));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det, w = 1 - u - v;
      if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue;
      const y = u * p[a + 1] + v * p[b + 1] + w * p[c + 1], k = z * W + x;
      if (y >= height[k]) { height[k] = y; surf[k] = id === SURF.sand && y < 0.12 ? SURF.sea : id; }
    }
  }
}

// ---------- choques: segmentos verticales en una grilla ----------
const CELL = 8, cells = new Map();
const cellKey = (i, j) => i * 4096 + j;
export const segs = [];
export function addSegment(x1, z1, x2, z2, bot, top, th = 0) {
  const s = { x1, z1, x2, z2, bot, top, th };
  segs.push(s);
  const i0 = Math.floor((Math.min(x1, x2) - X0 - 1) / CELL), i1 = Math.floor((Math.max(x1, x2) - X0 + 1) / CELL);
  const j0 = Math.floor((Math.min(z1, z2) - Z0 - 1) / CELL), j1 = Math.floor((Math.max(z1, z2) - Z0 + 1) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const k = cellKey(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s);
  }
}
const push = { hit: false, x: 0, z: 0, nx: 0, nz: 0 };
/** Saca un círculo de los muros. Devuelve la posición corregida y la normal. */
export function collide(x, z, r, y) {
  push.hit = false; push.x = x; push.z = z;
  const i0 = Math.floor((x - r - X0) / CELL), i1 = Math.floor((x + r - X0) / CELL), j0 = Math.floor((z - r - Z0) / CELL), j1 = Math.floor((z + r - Z0) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const list = cells.get(cellKey(i, j)); if (!list) continue;
    for (const s of list) {
      if (y > s.top - 0.25 || y < s.bot - 6) continue;
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz || 1e-6;
      const t = clamp(((push.x - s.x1) * dx + (push.z - s.z1) * dz) / L, 0, 1);
      const ex = push.x - s.x1 - dx * t, ez = push.z - s.z1 - dz * t, d = Math.hypot(ex, ez), R = r + s.th;
      if (d < R && d > 1e-5) { push.hit = true; push.nx = ex / d; push.nz = ez / d; push.x += push.nx * (R - d); push.z += push.nz * (R - d); }
    }
  }
  return push;
}
/** Fracción libre (0 a 1) de una línea en altura; sirve para la cámara y para la vista de la policía. */
export function rayFree(x0, y0, z0, x1, y1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 3) + 1; let best = 1;
  for (let k = 0; k <= n; k++) {
    const t = k / n; if (t > best + 0.2) break;
    const list = cells.get(cellKey(Math.floor((lerp(x0, x1, t) - X0) / CELL), Math.floor((lerp(z0, z1, t) - Z0) / CELL)));
    if (!list) continue;
    for (const s of list) {
      const rx = x1 - x0, rz = z1 - z0, sx = s.x2 - s.x1, sz = s.z2 - s.z1, den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-6) continue;
      const a = ((s.x1 - x0) * sz - (s.z1 - z0) * sx) / den, b = ((s.x1 - x0) * rz - (s.z1 - z0) * rx) / den;
      if (a < 0 || a > best || b < 0 || b > 1) continue;
      const y = lerp(y0, y1, a); if (y < s.top && y > s.bot - 3) best = a;
    }
  }
  return best;
}

// ---------- red de calles ----------
export const graph = { nodes: [], edges: [] };
function buildGraph(roads) {
  const raw = [];
  roads.forEach(r => { for (let i = 1; i < r.points.length; i++) { const [x1, z1] = r.points[i - 1], [x2, z2] = r.points[i]; raw.push({ x1, z1, x2, z2, r, cuts: [0, 1] }); } });
  // El modelo simplificó las líneas, así que los cruces se recalculan
  for (let i = 0; i < raw.length; i++) for (let j = i + 1; j < raw.length; j++) {
    const a = raw[i], b = raw[j], e = 2.5;
    if (Math.max(a.x1, a.x2) + e < Math.min(b.x1, b.x2) || Math.max(b.x1, b.x2) + e < Math.min(a.x1, a.x2) || Math.max(a.z1, a.z2) + e < Math.min(b.z1, b.z2) || Math.max(b.z1, b.z2) + e < Math.min(a.z1, a.z2)) continue;
    const ax = a.x2 - a.x1, az = a.z2 - a.z1, bx = b.x2 - b.x1, bz = b.z2 - b.z1, den = ax * bz - az * bx;
    if (Math.abs(den) > 1e-3) {
      const t = ((b.x1 - a.x1) * bz - (b.z1 - a.z1) * bx) / den, u = ((b.x1 - a.x1) * az - (b.z1 - a.z1) * ax) / den;
      const ta = e / Math.hypot(ax, az), tb = e / Math.hypot(bx, bz);
      if (t > -ta && t < 1 + ta && u > -tb && u < 1 + tb) { a.cuts.push(clamp(t, 0, 1)); b.cuts.push(clamp(u, 0, 1)); }
    }
  }
  const near = new Map(), N = graph.nodes;
  const node = (x, z) => {
    const i = Math.round(x / 4), j = Math.round(z / 4);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of near.get((i + a) + ',' + (j + b)) || []) if (Math.hypot(n.x - x, n.z - z) < 2.8) return n;
    const n = { id: N.length, x, z, out: [] }; N.push(n);
    const k = i + ',' + j; if (!near.has(k)) near.set(k, []); near.get(k).push(n); return n;
  };
  const seen = new Set();
  for (const s of raw) {
    s.cuts.sort((p, q) => p - q);
    let prev = node(s.x1, s.z1);
    for (const t of s.cuts.slice(1)) {
      const n = node(lerp(s.x1, s.x2, t), lerp(s.z1, s.z2, t)); if (n === prev) continue;
      const key = Math.min(n.id, prev.id) + '-' + Math.max(n.id, prev.id);
      if (!seen.has(key)) {
        seen.add(key);
        const len = Math.hypot(n.x - prev.x, n.z - prev.z);
        const e = { a: prev, b: n, len, dx: (n.x - prev.x) / len, dz: (n.z - prev.z) / len, width: s.r.width, name: s.r.name, cls: s.r.class, oneway: s.r.oneway, lanes: s.r.lanes };
        graph.edges.push(e); prev.out.push({ e, to: n, dir: 1 }); n.out.push({ e, to: prev, dir: -1 });
      }
      prev = n;
    }
  }
}
export function nearestEdge(x, z, filter) {
  let best = null, bd = 1e9, bt = 0;
  for (const e of graph.edges) {
    if (filter && !filter(e)) continue;
    const t = clamp((x - e.a.x) * e.dx + (z - e.a.z) * e.dz, 0, e.len), d = (x - e.a.x - e.dx * t) ** 2 + (z - e.a.z - e.dz * t) ** 2;
    if (d < bd) { bd = d; best = e; bt = t; }
  }
  return { e: best, t: bt, d: Math.sqrt(bd), x: best.a.x + best.dx * bt, z: best.a.z + best.dz * bt };
}
/** Distancia por calles desde un punto a todos los cruces (para el GPS y la policía). */
export function distanceField(x, z) {
  const dist = new Float64Array(graph.nodes.length).fill(1e9), hit = nearestEdge(x, z), heap = [];
  const add = (n, d) => { if (d >= dist[n.id]) return; dist[n.id] = d; let i = heap.push([d, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  add(hit.e.a, hit.t); add(hit.e.b, hit.e.len - hit.t);
  while (heap.length) {
    const [d, n] = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    if (d > dist[n.id]) continue;
    for (const o of n.out) add(o.to, d + o.e.len);
  }
  return { dist, hit };
}

// ---------- carga ----------
const LAYERS = { base: SURF.sand, land: SURF.land, walks: SURF.walk, kerbs: SURF.walk, paths: SURF.path, roads: SURF.road };
const OFFSET = { land: 0, paths: -1, walks: -1, kerbs: -2, roads: -3, markings: -6 };
export const world = { group: new THREE.Group(), meshes: {}, data: null, facade: null };

// Grano de arena, asfalto gastado y pastelones, calculados en el sombreador
const GROUND = { base: 1, land: 1, paths: 2, walks: 3, kerbs: 2, roads: 4 };
export function groundDetail(mat, kind) {
  mat.defines = { SUELO: 1 };
  mat.customProgramCacheKey = () => 'suelo' + kind;
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = `varying vec3 vW;
      float gh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + 1.), f.x), f.y); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vW.xz; float dist = length(cameraPosition - vW), nearK = exp(-dist * .03), big = gn(p * .045) * .6 + gn(p * .17) * .4, mid = gn(p * 1.1), fine = gn(p * 9.) * .5 + gn(p * 23.) * .5;
        ${kind === 1 ? 'diffuseColor.rgb *= 1. + (big - .5) * .34 + (mid - .5) * .2 * exp(-dist * .008) + (fine - .5) * .5 * nearK; float st = smoothstep(.86, .9, gn(p * 6.3)) * nearK; diffuseColor.rgb *= 1. - st * .3;'
        : kind === 4 ? 'diffuseColor.rgb = diffuseColor.rgb * (1.35 + (big - .5) * .9 + (fine - .5) * .9 * nearK) + vec3(.03, .02, .012) * smoothstep(.45, .9, big + mid * .15); float cr = abs(gn(p * .9) + gn(p * 4.) * .25 - .62); diffuseColor.rgb *= 1. - .28 * smoothstep(.01, .0, cr) * step(.5, gn(p * .13)) * exp(-dist * .03);'
        : kind === 3 ? 'vec2 g = abs(fract(p / 1.2) - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .22, .16), .45) * (1. + (big - .5) * .3 + (fine - .5) * .3 * nearK + (gh(floor(p / 1.2)) - .5) * .14) * (1. - .35 * smoothstep(.475, .5, max(g.x, g.y)) * exp(-dist * .02));'
        : 'diffuseColor.rgb *= 1. + (big - .5) * .3 + (fine - .5) * .35 * nearK;'} }`);
  };
}

export async function loadWorld(buffer, data) {
  world.data = data;
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  gltf.scene.updateMatrixWorld(true);
  const m = world.meshes;
  gltf.scene.traverse(o => { if (o.isMesh) m[o.name] = o; });
  // veredas y soleras un poco más abajo, para que no tapen la calzada en las pendientes
  for (const [k, d] of [['walks', .16], ['kerbs', .08]]) { const p = m[k].geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - d); }
  for (const [k, id] of Object.entries(LAYERS)) rasterize(m[k].geometry, id);
  buildGraph(data.roads);
  // el fondo marino pintado baja, para dejar lugar al mar animado
  const by = m.base.geometry.attributes.position; for (let i = 0; i < by.count; i++) if (by.getY(i) < 0.02) by.setY(i, -2.5);
  bakeSea(m.base.geometry);

  for (const k of ['walls', 'roofs', 'details']) {
    const g = m[k].geometry, p = g.attributes.position, ix = g.index.array, keep = [], inb = v => REBUILT.some(([a, b, c, d]) => p.getX(v) > a && p.getX(v) < c && p.getZ(v) > b && p.getZ(v) < d);
    for (let t = 0; t < ix.length; t += 3) if (!(inb(ix[t]) && inb(ix[t + 1]) && inb(ix[t + 2]))) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    g.setIndex(keep);
  }

  // muros de edificios
  const wp = m.walls.geometry.attributes.position, wi = m.walls.geometry.index.array, edges = new Map();
  for (let t = 0; t < wi.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = wi[t + k], b = wi[t + (k + 1) % 3];
    const x1 = wp.getX(a), z1 = wp.getZ(a), x2 = wp.getX(b), z2 = wp.getZ(b), y = Math.max(wp.getY(a), wp.getY(b));
    if (Math.abs(wp.getY(a) - wp.getY(b)) > 0.02 || Math.hypot(x2 - x1, z2 - z1) < 0.1) continue;
    const p = x1.toFixed(1) + z1.toFixed(1), q = x2.toFixed(1) + z2.toFixed(1), key = p < q ? p + q : q + p, e = edges.get(key);
    if (e) { e.top = Math.max(e.top, y); e.bot = Math.min(e.bot, y); } else edges.set(key, { x1, z1, x2, z2, top: y, bot: y });
  }
  for (const e of edges.values()) if (e.top - e.bot > 0.5) addSegment(e.x1, e.z1, e.x2, e.z2, e.bot, e.top, 0.1);

  // cierres perimetrales: 30 índices por panel; se quitan los que cortan una calle
  const bg = m.barriers.geometry, bp = bg.attributes.position, bi = bg.index.array, keep = [];
  for (let t = 0; t + 30 <= bi.length; t += 30) {
    const a = bi[t], b = bi[t + 1];
    const x1 = bp.getX(a), z1 = bp.getZ(a), x2 = bp.getX(b), z2 = bp.getZ(b), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    if (NO_FENCE.some(([a, b, c, d]) => mx > a && mx < c && mz > b && mz < d)) continue;
    if (surfaceAt(mx, mz) === SURF.road || surfaceAt(x1, z1) === SURF.road || surfaceAt(x2, z2) === SURF.road) continue;
    for (let k = 0; k < 30; k++) keep.push(bi[t + k]);
    addSegment(x1, z1, x2, z2, bp.getY(bi[t + 2]), bp.getY(a), 0.12);
  }
  bg.setIndex(keep);

  // materiales con luz real en vez de los planos del archivo
  const facade = m.walls.material.map; facade.anisotropy = 4;
  const uNight = { value: 0 }; world.uNight = uNight;
  for (const [name, mesh] of Object.entries(m)) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (name in OFFSET) { mat.polygonOffset = true; mat.polygonOffsetFactor = OFFSET[name]; mat.polygonOffsetUnits = OFFSET[name] * 4; }
    if (GROUND[name]) groundDetail(mat, GROUND[name]);
    if (name === 'walls') {
      mat.map = facade; mat.side = THREE.DoubleSide;
      mat.onBeforeCompile = s => {
        s.uniforms.uNight = uNight;
        s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `
          vec2 cellId = floor(vMapUv); float rnd = fract(sin(dot(cellId, vec2(12.99, 78.23)) + floor(vColor.r * 97.0)) * 43758.5);
          float glass = step(texture2D(map, vMapUv).r, 0.12) * step(0.55, rnd);
          totalEmissiveRadiance += glass * uNight * mix(vec3(1.0, .62, .25), vec3(.75, .85, 1.0), step(.9, rnd)) * .9;`);
      };
    }
    mesh.material = mat;
    mesh.receiveShadow = !['lamps'].includes(name);
    mesh.castShadow = ['walls', 'roofs', 'barriers', 'trees', 'details', 'lamps'].includes(name);
    mesh.matrixAutoUpdate = false;
    if (name !== 'shadows' && name !== 'trees') world.group.add(mesh); // las sombras pintadas se reemplazan por sombras del sol
  }
  m.roofs.material.side = THREE.DoubleSide;
  world.group.add(buildOutskirts(m.base.geometry));
  return world;
}

// Pampa y cerros fuera del mapa, para que el horizonte no termine en un borde
function buildOutskirts(base) {
  const bp = base.attributes.position, bc = base.attributes.color, hc = new Map();
  for (let i = 0; i < bp.count; i++) hc.set(Math.round((bp.getX(i) + 2299.3) / 30) + ',' + Math.round((bp.getZ(i) + 1540.1) / 30), i);
  const steps = []; for (let s = 0, d = 60; s < 9000; d *= 1.22) { s += d; steps.push(s); }
  const axis = (o, n) => [...steps.map(s => o - s).reverse(), ...Array.from({ length: n }, (_, i) => o + i * 30), ...steps.map(s => o + (n - 1) * 30 + s)];
  const xs = axis(-2299.3, 139), zs = axis(-1540.1, 79), k = steps.length, nx = xs.length, pos = [], col = [], idx = [];
  const noise = (x, z) => Math.sin(x * .0011 + 1.3) * Math.cos(z * .0013) + .5 * Math.sin(x * .0031 + z * .0021) + .25 * Math.sin(x * .0073 - z * .0061);
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < nx; i++) {
    const ci = clamp(i - k, 0, 138), cj = clamp(j - k, 0, 78), v = hc.get(ci + ',' + cj), h = bp.getY(v);
    const ox = xs[i] < -2299.3 ? -2299.3 - xs[i] : Math.max(0, xs[i] - 1840.7), oz = Math.max(0, zs[j] - 799.9), on = Math.max(0, -1540.1 - zs[j]);
    const sea = h < 0.1 || on > 0, out = Math.hypot(ox, oz), r = clamp(out / 3500, 0, 1);
    // al poniente sube hacia el cerro Moreno y la punta Angamos; al sur, a la cordillera de la Costa
    let y = sea ? -3 : h + r * r * (260 + 180 * noise(xs[i], zs[j])) + (xs[i] < -2299 ? r * 90 : 0);
    if (on > 0 && h > 0.1) y = Math.max(-3, h - on * 0.03);
    pos.push(xs[i], y, zs[j]);
    const t = clamp(y / 420, 0, 1);
    col.push(lerp(bc.getX(v), .42, t), lerp(bc.getY(v), .27, t), lerp(bc.getZ(v), .17, t));
    if (i < nx - 1 && j < zs.length - 1 && !(i >= k && i < k + 138 && j >= k && j < k + 78)) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); groundDetail(mat, 1);
  return new THREE.Mesh(g, mat);
}
