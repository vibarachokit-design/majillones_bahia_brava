// Tráfico, peatones y policía
import { LIGERO, MINIMO } from './movil.js';
import { world, graph, nearestEdge, distanceField, heightAt, surfaceAt, SURF, collide, rayFree, clamp, wrapAngle } from './world.js';
import { Vehicle, collideVehicles } from './vehicles.js';
import { Person } from './people.js';
import { pick } from './geo.js';
import { LOTS } from './barrio.js';
import { semaforo, rodea } from './andalican.js';
// vehículos de servicio que siempre esperan frente a su lugar: [lugar, tipo, metros por la calle]
const SERVICIO = [['Hospital Comunitario', 'ambulancia', 0], ['Hospital Comunitario', 'ambulancia', 9], ['Cuartel General de Bomberos', 'bomba', 10], ['Primera Compañía', 'bomba', 0], ['Compañía de Bomberos n°3', 'bomba', 0], ['Corpesca', 'horquilla', 0], ['Corpesca', 'reparto', 12], ['Pesquera Guanaye', 'horquilla', 0], ['Pesquera Guanaye', 'reparto', 12], ['Pesquera Loa', 'reparto', 0], ['Muelle Pesquero', 'furgon', 0], ['Muelle Pesquero', 'camioneta', 9]];
function servicio(G) {
  for (const [n, t, m] of SERVICIO) { const p = world.data.places.find(q => q.name.startsWith(n)); if (!p) continue; const q = nearestEdge(p.x, p.z), e = q.e, s = Math.sign((p.x - q.x) * -e.dz + (p.z - q.z) * e.dx) || 1;
    for (let k = 0; k < 24; k++) { const u = q.t + m + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3; if (u < 7 || u > e.len - 7) continue; const o = s * (e.width / 2 + .2), x = e.a.x + e.dx * u - e.dz * o, z = e.a.z + e.dz * u + e.dx * o, y = heightAt(x, z) + .3; if ([-2, 0, 2].some(d => collide(x + e.dx * d, z + e.dz * d, 1.15, y).hit) || LOTS.some(l => Math.hypot(l[0] - x, l[1] - z) < 8) || Object.values(G.story.spots).some(l => Math.hypot(l.x - x, l.z - z) < 8)) continue; LOTS.push([x, z, Math.atan2(e.dx, e.dz), t]); break; } }
}
import { gente, aspecto, carabinero } from './gente.js';

const LIMIT = { secondary: 15, tertiary: 13.5, residential: 9.5, living_street: 7, service: 6, unclassified: 13, secondary_link: 9, tertiary_link: 8 };
const laneOff = (e, r) => /Lord Cochrane/.test(e.name) ? -1.3 : /Manuel Rodr/.test(e.name) && e.oneway && e.len > 40 ? -.7 : !e.oneway ? e.width / 4 : e.lanes >= 2 ? e.width / 4 * (r ? 1 : -1) : 0;
const canUse = o => o.dir > 0 || !o.e.oneway;
function nextOut(node, from) { const l = node.out.filter(o => canUse(o) && o.e !== from); if (l.length) return pick(l); return node.out.find(o => o.e === from) || null; }
const lanePoint = (e, dir, s, off, out) => { const dx = e.dx * dir, dz = e.dz * dir, a = dir > 0 ? e.a : e.b; out.x = a.x + dx * s - dz * off; out.z = a.z + dz * s + dx * off; return out; };
const tp = { x: 0, z: 0 };

/** Dirige un vehículo hacia un punto a una rapidez dada; si se traba, retrocede. */
export function driveTo(v, x, z, speed, dt) {
  const err = wrapAngle(Math.atan2(x - v.x, z - v.z) - v.h), sp = v.speed;
  if (v.rev > 0) { v.rev -= dt; v.throttle = -1; v.steer = -Math.sign(v.revS || 1); v.hand = false; return; }
  const max = Math.max(.12, .62 - Math.abs(sp) / 42 * .52); v.steer = clamp(err / max, -1, 1);
  const lim = speed * clamp(1.15 - Math.abs(err) * .75, .22, 1); v.throttle = sp < lim - .6 ? 1 : sp > lim + 1.5 ? -1 : .12; v.hand = false;
  v.moved = (v.moved ?? 5) * .9 + Math.hypot(v.x - (v.px ?? v.x), v.z - (v.pz ?? v.z)) / dt * .1; v.px = v.x; v.pz = v.z;
  if (speed > 3 && Math.min(Math.abs(sp), v.moved) < 1) { v.stuck += dt; if (v.stuck > 1.6) { v.stuck = 0; v.tries = Math.hypot(v.x - (v.sx ?? 1e9), v.z - (v.sz ?? 1e9)) < 14 ? v.tries + 1 : 0; v.sx = v.x; v.sz = v.z; v.rev = 1.1 + Math.random() * .6 + Math.min(2.4, v.tries * .7); v.revS = Math.sign(err) || 1; } } else v.stuck = Math.max(0, v.stuck - dt);
}
/** Ruta por calles hacia un destino compartido (campo de distancias). */
export class Navigator {
  constructor() { this.f = null; this.t = 0; }
  aim(x, z) { this.f = distanceField(x, z); this.x = x; this.z = z; }
  drive(v, speed, dt) {
    const f = this.f; if (!f) return; const d = Math.hypot(v.x - this.x, v.z - this.z);
    if (d < 26) { v.node = null; return driveTo(v, this.x, this.z, speed, dt); }
    if (!v.node || v.navF !== f) { const q = nearestEdge(v.x, v.z); v.navF = f; if (q.e === f.hit.e) { v.node = null; return driveTo(v, f.hit.x, f.hit.z, speed, dt); } const da = f.dist[q.e.a.id] + q.t, db = f.dist[q.e.b.id] + q.e.len - q.t; v.node = da < db ? q.e.a : q.e.b; }
    if (Math.hypot(v.node.x - v.x, v.node.z - v.z) < 7 + Math.abs(v.speed) * .32) { let b = null, bd = f.dist[v.node.id]; for (const o of v.node.out) if (f.dist[o.to.id] < bd) { bd = f.dist[o.to.id]; b = o.to; } if (!b) return driveTo(v, f.hit.x, f.hit.z, speed, dt); v.node = b; }
    const r = rodea(v); driveTo(v, r ? r.x : v.node.x, r ? r.z : v.node.z, speed, dt);
  }
  path(x, z) { // puntos desde (x, z) hasta el destino
    const f = this.f, out = [[x, z]]; if (!f) return out; const q = nearestEdge(x, z); out.push([q.x, q.z]);
    if (q.e !== f.hit.e) { let n = f.dist[q.e.a.id] + q.t < f.dist[q.e.b.id] + q.e.len - q.t ? q.e.a : q.e.b; for (let k = 0; k < 400 && n; k++) { out.push([n.x, n.z]); let b = null, bd = f.dist[n.id]; for (const o of n.out) if (f.dist[o.to.id] < bd) { bd = f.dist[o.to.id]; b = o.to; } n = b; } }
    out.push([f.hit.x, f.hit.z], [this.x, this.z]); return out;
  }
}

export class City {
  constructor(G) { this.G = G; this.local = []; this.tick = 0; this.nav = new Navigator(); this.last = { x: 0, z: 0 }; this.lostFor = 0; this.copT = 0; this.navT = 0; }
  edgesNear() { const f = this.G.focus; this.local = graph.edges.filter(e => e.len > 14 && e.cls !== 'service' && Math.hypot((e.a.x + e.b.x) / 2 - f.x, (e.a.z + e.b.z) / 2 - f.z) < 250); }
  hiddenSpot(x, z, min) { const { focus: f, cam } = this.G, dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz); if (d < min || d > 260) return false; return d > 150 || dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw) < -10 || rayFree(cam.pos.x, cam.pos.y, cam.pos.z, x, heightAt(x, z) + 1, z) < 1; }
  spot(min = 60, use, max = 260) { for (let k = 0; k < 10 && this.local.length; k++) { const e = pick(this.local), dir = e.oneway ? 1 : Math.random() < .5 ? 1 : -1, s = 5 + Math.random() * (e.len - 10), off = use(e); lanePoint(e, dir, s, off, tp); if (Math.hypot(tp.x - this.G.focus.x, tp.z - this.G.focus.z) < max && this.hiddenSpot(tp.x, tp.z, min) && !this.G.vehicles.some(v => Math.hypot(v.x - tp.x, v.z - tp.z) < 9)) return { e, dir, s, off, x: tp.x, z: tp.z, h: Math.atan2(e.dx * dir, e.dz * dir) }; } return null; }
  populate() {
    const G = this.G, near = v => Math.hypot(v.x - G.focus.x, v.z - G.focus.z), night = G.night > .5; this.edgesNear();
    for (const v of [...G.vehicles]) if (!v.keep && v !== G.car && near(v) > (v.driver === 'cop' ? 330 : 290)) G.removeVehicle(v);
    for (const p of [...G.people]) if (p !== G.player && !p.keep && (near(p) > 170 || (p.hp <= 0 && p.down <= .1))) G.people.splice(G.people.indexOf(p), 1);
    const c = { ai: 0, park: 0 }; for (const v of G.vehicles) if (v.driver === 'ai') c.ai++; else if (!v.driver && !v.keep && !v.lot) c.park++;
    const dense = clamp(this.local.length / 60, .15, 1) * (MINIMO ? .45 : LIGERO ? .6 : 1);
    for (let k = 0; k < 3; k++) {
      if (c.ai < (night ? 12 : 23) * dense) { const q = this.spot(G.fresh ? 25 : 75, e => laneOff(e, Math.random() < .5)); if (q) { const big = q.e.width > 8, t = pick(['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'camioneta', 'camioneta', 'camioneta', 'colectivo', 'colectivo', 'clasico', 'station', 'furgon', 'reparto', ...(big ? ['micro', 'camion', 'reparto'] : []), ...(Math.random() < .12 ? ['policia', 'deportivo', 'ambulancia'] : [])]); const v = G.addVehicle(t, q.x, q.z, q.h); v.driver = 'ai'; v.nav = { e: q.e, dir: q.dir, s: q.s, r: q.off > 0, next: null }; v.vx = Math.sin(q.h) * 7; v.vz = Math.cos(q.h) * 7; c.ai++; } }
      if (c.park < 15 * dense) { const q = this.spot(G.fresh ? 12 : 55, e => e.width / 2 + .3); if (q && ['residential', 'tertiary', 'secondary', 'living_street'].includes(q.e.cls) && !collide(q.x, q.z, 1.2, heightAt(q.x, q.z) + .3).hit) { G.addVehicle(pick(['sedan', 'hatch', 'suv', 'camioneta', 'hatch', 'sedan', 'clasico', 'station', 'furgon', ...(Math.random() < .1 ? ['deportivo'] : [])]), q.x, q.z, q.h); c.park++; } }
    }
    // autos estacionados de siempre en el pasaje y la Capitanía
    if (!this.serv && G.story) { this.serv = true; servicio(G); }
    LOTS.forEach((q, i) => { const d = Math.hypot(q[0] - G.focus.x, q[1] - G.focus.z); if (d > 230 || (q.v && G.vehicles.includes(q.v)) || !(G.fresh || this.hiddenSpot(q[0], q[1], 30)) || G.vehicles.some(v => Math.hypot(v.x - q[0], v.z - q[1]) < 4.2)) return; q.v = G.addVehicle(q[3] || ['camioneta', 'suv', 'station', 'sedan', 'clasico', 'hatch', 'camioneta'][i % 7], q[0], q[1], q[2], [0xe9eaea, 0x8f959a, 0xf2f2f0, 0x5a6066, 0xb9bdc0, 0x2f3338][i * 5 % 6]); q.v.lot = true; });
    let peds = G.people.filter(p => p.ped).length;
    for (let k = 0; k < 6 && peds < (night ? 12 : 32) * dense; k++) { const q = this.spot(G.fresh ? 10 : 40, e => (e.width / 2 + 1.25) * (Math.random() < .5 ? 1 : -1), 150); if (!q) continue; const p = new Person(q.x, q.z, gente.listo ? aspecto(q.x, q.z, night) : Math.random() < .3 ? { cap: pick([0xc8442e, 0x2f6fa5, 0x22262a, 0xe8c23a]) } : Math.random() < .15 ? { shirt: 0xff7a1a, cap: 0xf5f5f0 } : {}); p.h = q.h; p.ped = { e: q.e, dir: q.dir, s: q.s, off: q.off, v: 1.1 + Math.random() * .6, scare: 0 }; G.people.push(p); peds++; }
    G.fresh = false;
  }
  update(dt) { if ((this.tick -= dt) <= 0) { this.tick = .5; this.populate(); } this.traffic(dt); this.walkers(dt); this.police(dt); }

  traffic(dt) {
    const G = this.G;
    for (const v of G.vehicles) {
      if (v.driver !== 'ai' || v.dead) { if (v.driver === 'ai') { v.throttle = 0; } continue; }
      const n = v.nav, e = n.e, dx = e.dx * n.dir, dz = e.dz * n.dir, a = n.dir > 0 ? e.a : e.b, end = n.dir > 0 ? e.b : e.a; n.s = (v.x - a.x) * dx + (v.z - a.z) * dz;
      if (!n.next) n.next = nextOut(end, e);
      const look = 6 + Math.abs(v.speed) * .45; let speed = (LIMIT[e.cls] || 9) * (v.panic > 0 ? 1.7 : 1) * (v.t.truck || v.t.bus ? .8 : 1);
      if (n.s + look > e.len && n.next) { const o = n.next; lanePoint(o.e, o.dir, clamp(n.s + look - e.len, 0, o.e.len), laneOff(o.e, n.r), tp); const turn = Math.abs(wrapAngle(Math.atan2(o.e.dx * o.dir, o.e.dz * o.dir) - Math.atan2(dx, dz))); if (turn > .5) speed = Math.min(speed, 5.5); }
      else { lanePoint(e, n.dir, Math.min(n.s + look, e.len), laneOff(e, n.r), tp); if (n.next && e.len - n.s < 22) { const o = n.next; if (Math.abs(wrapAngle(Math.atan2(o.e.dx * o.dir, o.e.dz * o.dir) - Math.atan2(dx, dz))) > .5) speed = Math.min(speed, 8); } }
      if (n.s > e.len - 2.5 && n.next) { v.nav = { e: n.next.e, dir: n.next.dir, s: 0, r: n.r, next: null }; }
      // frena por lo que tenga delante
      const fx = Math.sin(v.h), fz = Math.cos(v.h); let blocked = 1e9; v.panic = Math.max(0, (v.panic || 0) - dt);
      const see = (x, z, hx, w) => { const rx = x - v.x, rz = z - v.z, f = rx * fx + rz * fz - v.t.L / 2, l = Math.abs(rx * fz - rz * fx); if (f > -1 && f < 5 + v.speed * 1.3 && l < w && hx > -.35) blocked = Math.min(blocked, f); };
      for (const o of G.vehicles) if (o !== v && Math.abs(o.x - v.x) < 26 && Math.abs(o.z - v.z) < 26) see(o.x - Math.sin(o.h) * o.t.L * .4, o.z - Math.cos(o.h) * o.t.L * .4, o === G.car ? 1 : fx * Math.sin(o.h) + fz * Math.cos(o.h), 1.05 + o.t.W / 2 * .8);
      if (!v.panic) for (const p of G.people) if (!p.hidden) see(p.x, p.z, 1, 1.5);
      const rojo = v.panic ? Infinity : semaforo(v, a, end, e.len - n.s); if (rojo < speed) { speed = rojo; v.wait = 0; }
      if (blocked < 1e8) { speed = Math.min(speed, Math.max(0, (blocked - 2.6) * 1.1)); v.wait = (v.wait || 0) + dt; if (v.wait > 5 && Math.random() < dt * .4) G.sfx('horn', v.x, v.z); if (v.wait > 9) { speed = 4; if (v.wait > 12) v.wait = 0; } } else v.wait = 0;
      driveTo(v, tp.x, tp.z, speed, dt); if (speed < .5) v.throttle = v.speed > .4 ? -1 : 0;
    }
  }
  walkers(dt) {
    const G = this.G;
    for (const p of G.people) {
      const q = p.ped; if (!q) continue;
      if (q.scare > 0) { q.scare -= dt; const dx = p.x - q.fx, dz = p.z - q.fz; p.move(dt, dx + Math.sin(p.phase) * 2, dz + Math.cos(p.phase), 5.6); if (q.scare <= 0) { const n = nearestEdge(p.x, p.z); q.e = n.e; } continue; }
      if (q.fight > 0) { q.fight -= dt; const t = G.player, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); p.move(dt, dx, dz, d > 1.1 ? 4.2 : 0); if (d < 1.3 && p.down <= 0 && p.punch <= 0 && !G.car && Math.random() < dt * 1.6) { p.punch = .32; p.h = Math.atan2(dx, dz); G.hurtPlayer(6, dx / d * 2, dz / d * 2); G.sfx('punch', p.x, p.z); } continue; }
      const e = q.e, dx = e.dx * q.dir, dz = e.dz * q.dir, a = q.dir > 0 ? e.a : e.b, s = (p.x - a.x) * dx + (p.z - a.z) * dz; lanePoint(e, q.dir, Math.min(e.len, s + 3), q.off, tp);
      if (s > e.len - 1.5) { const o = pick((q.dir > 0 ? e.b : e.a).out); q.e = o.e; q.dir = o.dir; q.off = (o.e.width / 2 + 1.25) * Math.sign(q.off); }
      p.move(dt, tp.x - p.x, tp.z - p.z, q.v); if (p.gait < .3) { q.st = (q.st || 0) + dt; if (q.st > 2) { q.st = 0; q.dir *= -1; q.off *= -1; } } else q.st = 0;
    }
  }
  scare(x, z, r, sec = 6) { for (const p of this.G.people) if (p.ped && Math.hypot(p.x - x, p.z - z) < r) { p.ped.scare = sec; p.ped.fx = x; p.ped.fz = z; } for (const v of this.G.vehicles) if (v.driver === 'ai' && Math.hypot(v.x - x, v.z - z) < r) v.panic = sec; }

  police(dt) {
    const G = this.G, T = G.car || G.player, cops = G.vehicles.filter(v => v.driver === 'cop'), stars = G.stars; let seen = false;
    if (!stars) { for (const v of cops) { v.driver = 'ai'; v.siren = false; const q = nearestEdge(v.x, v.z); v.nav = { e: q.e, dir: 1, s: q.t, r: 0, next: null }; } for (const p of G.people) if (p.cop) { p.cop = false; p.ped = { e: nearestEdge(p.x, p.z).e, dir: 1, s: 0, off: 5, v: 1.3, scare: 0 }; } this.lostFor = 0; G.arrest = 0; this.alert = 9; return; }
    if ((this.copT -= dt) <= 0) { this.copT = 2.6; const want = [0, 1, 2, 4, 6, 8][stars];
      for (const v of G.vehicles) if (v.type === 'policia' && v.driver === 'ai' && Math.hypot(v.x - T.x, v.z - T.z) < 150) { v.driver = 'cop'; v.siren = true; v.crew = 1; }
      if (cops.length < want) { const q = this.spot(70, e => laneOff(e, 0)); if (q) { const v = G.addVehicle('policia', q.x, q.z, q.h); v.driver = 'cop'; v.siren = true; v.crew = 1; } } }
    const sees = (x, y, z) => { const d = Math.hypot(x - T.x, z - T.z); return d < 16 || (d < 105 * (1 - .55 * G.fog) && rayFree(x, y + 1.5, z, T.x, T.y + 1.3, T.z) >= .98); };
    for (const v of cops) if (!v.dead && (v.see = sees(v.x, v.y, v.z))) seen = true;
    for (const p of G.people) if (p.cop && p.down <= 0 && sees(p.x, p.y, p.z)) seen = true;
    this.alert -= dt; // los primeros segundos la central conoce la ubicación
    if (seen || this.alert > 0) { this.lostFor = 0; this.last.x = T.x; this.last.z = T.z; } else if ((this.lostFor += dt) > 9 + stars * 4) { G.clearWanted(); return; }
    if ((this.navT -= dt) <= 0) { this.navT = .7; this.nav.aim(this.last.x + (seen ? (T.vx || 0) * .8 : 0), this.last.z + (seen ? (T.vz || 0) * .8 : 0)); }
    const ts = Math.hypot(T.vx, T.vz); let grab = false;
    for (const v of cops) {
      if (v.dead) { v.throttle = 0; continue; } const d = Math.hypot(v.x - T.x, v.z - T.z), fast = v.t.vmax * (.6 + stars * .08);
      if (!G.car && v.crew && d < 24) { v.hand = true; v.throttle = 0; v.steer = 0; if (Math.abs(v.speed) < 2) { v.crew = 0; const p = new Person(v.x + Math.cos(v.h) * 1.7, v.z - Math.sin(v.h) * 1.7, gente.listo ? carabinero() : { shirt: 0x3d5a40, pants: 0x2b3d2e, shoes: 0x111111, cap: 0x2b3d2e, sleeve: 0x3d5a40, skin: 0xc68e68 }); p.cop = true; p.car = v; G.people.push(p); } continue; }
      if (!v.crew) { v.throttle = 0; v.hand = true; if (G.car && !G.people.some(p => p.cop && p.car === v)) v.crew = 1; continue; }
      if (v.see && d < 48) { const lead = clamp(d / 28, 0, 1.1), ram = stars >= 3; driveTo(v, T.x + T.vx * lead, T.z + T.vz * lead, ram || d > 11 ? Math.min(fast, ts + (ram ? 13 : 6) + d * .2) : ts + 1, dt); }
      else this.nav.drive(v, fast * .72, dt);
      if (G.car && d < 6.5 && ts < 1.6) grab = true;
    }
    for (const p of G.people) if (p.cop) { const dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz);
      if (G.car && d > 9) { p.move(dt, p.car.x - p.x, p.car.z - p.z, 5.5); if (Math.hypot(p.car.x - p.x, p.car.z - p.z) < 2.6 || d > 70) { p.car.crew = 1; p.hp = 0; p.down = 0; p.hidden = true; } }
      else { p.move(dt, dx, dz, d > 1.05 ? 5.7 + stars * .12 : 0); if (d < (G.car ? 3 : 1.5) && p.down <= 0 && ts < (G.car ? 1.6 : 5)) grab = true; } }
    G.arrest = grab ? G.arrest + dt / (G.car ? 2.6 : 1.5) : Math.max(0, G.arrest - dt); if (G.arrest >= 1) G.busted();
  }
}
/** Choques entre vehículos y contra personas. */
export function interactions(G, dt) {
  const V = G.vehicles;
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
    const a = V[i], b = V[j]; if (a.settled && b.settled) continue; if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9) continue;
    if (a.driver === 'ai' && b.driver === 'ai' && !a.panic && !b.panic) continue; // el tráfico normal no se choca entre sí
    const hit = collideVehicles(a, b); if (hit > 2.5) { G.sfx('crash', a.x, a.z, clamp(hit / 14, .15, 1)); G.spark((a.x + b.x) / 2, a.y + .7, (a.z + b.z) / 2); const me = a === G.car ? b : b === G.car ? a : null; if (me) { if (me.driver === 'cop' || me.t.police) G.crime(hit > 6 ? 26 : 12); else if (me.driver === 'ai') { G.crime(hit > 9 ? 9 : 2); me.panic = 5; } } }
  }
  for (const v of V) { const s = Math.hypot(v.vx, v.vz); if (s < 2.2) continue; const fx = Math.sin(v.h), fz = Math.cos(v.h);
    for (const p of G.people) { if (p.hidden || p.down > 1.8 && p.hp > 0 || Math.abs(p.x - v.x) > 6 || Math.abs(p.z - v.z) > 6 || Math.abs(p.y - v.y) > 1.8) continue; const dx = p.x - v.x, dz = p.z - v.z, f = dx * fx + dz * fz, l = dx * fz - dz * fx;
      if (Math.abs(f) < v.t.L / 2 + .3 && Math.abs(l) < v.t.W / 2 + .28 && p.hp > 0) { const sd = Math.sign(l) || 1; p.x += fz * sd * .3; p.z -= fx * sd * .3; if (p === G.player) { G.hurtPlayer(s * 3.2); p.knock(v.vx * .8, v.vz * .8, 2 + s * .12, 0); } else { p.knock(v.vx * .85 + fz * sd * 2, v.vz * .85 - fx * sd * 2, 2 + s * .16, s * 5); if (v === G.car) { G.crime(p.cop ? 34 : 24); G.city.scare(p.x, p.z, 45); } } G.sfx('thud', p.x, p.z, clamp(s / 15, .3, 1)); v.vx *= .93; v.vz *= .93; } } }
}
