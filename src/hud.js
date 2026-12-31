// Interfaz: radar, mapa grande, estrellas, mensajes y diálogos
import { world, graph, heightAt, surfaceAt, SURF, X0, Z0, W, D, nearestEdge, clamp } from './world.js';
import { props } from './props.js';
import { CHARS } from './screens.js';
import { MOVIL } from './movil.js';
import { enTactil } from './tactil.js';
const RES = MOVIL ? Math.min(devicePixelRatio, 2) : 1; // el mapa grande, nítido en pantallas densas
const $ = s => document.querySelector(s), money = n => '$' + Math.round(n).toLocaleString('es-CL');
const far = d => d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m';
const LAND = '#4a5f56', INK = '#0b1720', SAND = '#f4d3a1';
// destinos del mapa: nombre corto y lugar real
const DESTS = [['Muelle Pesquero', 'Muelle Pesquero'], ['Capitanía de Puerto', 'Capitania de Puerto Mejillones'], ['Municipalidad', 'Ilustre Municipalidad Mejillones'], ['Plaza del Ferrocarril', 'Locomotora FCAB'], ['Estadio Municipal', 'Estadio Municipal de Mejillones'], ['Hospital Comunitario', 'Hospital Comunitario Mejillones'], ['Playa Guanaya', 'Playa Guanaya']];
export class Hud {
  constructor(G) { this.G = G; this.queue = []; this.talkT = 0; this.helpT = 0; this.banT = 0; this.zoom = 1; this.mapOpen = false; this.map = { x: -200, z: -700, s: .42 }; this.drawBase(); this.r = $('#radar').getContext('2d'); this.b = $('#bigmap').getContext('2d'); this.shown = {}; this.bindMap(); }
  drawBase() {
    const c = this.base = document.createElement('canvas'); c.width = W; c.height = D; const g = c.getContext('2d'); const lo = document.createElement('canvas'); lo.width = W >> 2; lo.height = D >> 2; const lg = lo.getContext('2d'), im = lg.createImageData(lo.width, lo.height);
    const pal = { [SURF.sea]: [27, 62, 88], [SURF.sand]: [138, 122, 92], [SURF.land]: [66, 92, 74], [SURF.walk]: [74, 95, 86], [SURF.path]: [98, 104, 88], [SURF.road]: [74, 95, 86] };
    for (let j = 0; j < lo.height; j++) for (let i = 0; i < lo.width; i++) { const x = X0 + i * 4, z = Z0 + j * 4, s = surfaceAt(x, z), p = pal[s], k = (j * lo.width + i) * 4, sh = s ? 1 + clamp((heightAt(x, z) - heightAt(x + 8, z + 8)) * .16, -.12, .12) : 1; im.data[k] = p[0] * sh; im.data[k + 1] = p[1] * sh; im.data[k + 2] = p[2] * sh; im.data[k + 3] = 255; }
    lg.putImageData(im, 0, 0); g.drawImage(lo, 0, 0, W, D); g.translate(-X0, -Z0);
    g.fillStyle = '#6c8279'; for (const h of props.houses) { g.beginPath(); h.P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); }
    const rg = world.meshes.roofs.geometry, p = rg.attributes.position, ix = rg.index.array; g.fillStyle = g.strokeStyle = '#94a398'; g.lineWidth = .6; for (let t = 0; t < ix.length; t += 3) { g.beginPath(); for (let k = 0; k < 3; k++) g.lineTo(p.getX(ix[t + k]), p.getZ(ix[t + k])); g.closePath(); g.fill(); g.stroke(); }
    g.lineCap = 'round'; for (const [col, ex] of [['#24353a', 3.5], ['#d3d6ba', 0]]) for (const e of graph.edges) { g.strokeStyle = col; g.lineWidth = Math.max(5, e.width) + ex; g.beginPath(); g.moveTo(e.a.x, e.a.z); g.lineTo(e.b.x, e.b.z); g.stroke(); }
  }
  set(id, v) { if (this.shown[id] !== v) { this.shown[id] = v; $(id).textContent = v; } }
  objective(t) { t = enTactil(t); if (this.shown.obj !== t) { this.shown.obj = t; const e = $('#objective'); e.textContent = t; } }
  timer(s) { const e = $('#timer'); e.hidden = s == null; if (s != null) { const v = Math.max(0, Math.ceil(s)); e.textContent = `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; e.classList.toggle('low', v < 15); } }
  vital(name, v) { $('#vital').hidden = name == null; if (name != null) { $('#vital span').textContent = name; $('#vital i').style.width = clamp(v, 0, 100) + '%'; } }
  help(t, s = 6) { $('#help').textContent = enTactil(t); $('#help').classList.add('on'); this.helpT = s; }
  banner(a, b, kind, s = 4.2) { const e = $('#banner'); e.className = 'on ' + kind; e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = a; e.lastChild.textContent = b; this.banT = s; }
  count(t) { const e = $('#count'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  talk(who, txt) { this.queue.push([who, txt]); }
  talkClear() { this.queue = this.queue.slice(0, 2); }
  clear() { this.queue = []; this.talkT = this.helpT = this.banT = 0; $('#talk').classList.remove('on'); }
  get talking() { return this.queue.length || this.talkT > 0; }
  update(dt) {
    const G = this.G; if ((this.helpT -= dt) < 0) $('#help').classList.remove('on'); if ((this.banT -= dt) < 0) $('#banner').className = '';
    if ((this.talkT -= dt) <= 0) { const n = this.queue.shift(), e = $('#talk'); if (n) { e.innerHTML = '<b></b> <span></span>'; e.firstChild.textContent = n[0]; e.lastChild.textContent = n[1]; e.classList.add('on'); this.talkT = 1.6 + n[1].length * .052; } else { this.talkT = 0; e.classList.remove('on'); } }
    this.set('#cash', money(G.cash)); const h = Math.floor(G.hour), m = Math.floor(G.hour % 1 * 60); this.set('#clock', `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    const st = G.stars + '/' + (G.city.lostFor > .5); if (this.shown.st !== st) { this.shown.st = st; $('#stars').innerHTML = 'Te buscan ' + Array.from({ length: 5 }, (_, i) => `<i class="${i < G.stars ? 'on' : ''}">${i < G.stars ? '◆' : '◇'}</i>`).join(''); $('#stars').classList.toggle('lost', G.city.lostFor > .5); $('#stars').hidden = !G.stars; }
    const hp = clamp(G.player.hp, 0, 100); $('#hp i').style.width = hp + '%'; this.set('#hp b', String(Math.ceil(hp))); const car = G.car; $('#carbox').hidden = !car; if (car) { this.set('#speed', String(Math.round(Math.abs(car.speed) * 3.6))); const cond = clamp(car.hp, 0, 100), r = clamp(Math.abs(car.speed) / car.t.vmax, 0, 1); $('#carinfo i').style.width = cond + '%'; this.set('#carhp', Math.ceil(cond) + '%'); this.set('#carname', car.t.name); $('#dial').style.setProperty('--a', r * 270 + 'deg'); this.set('#gear', car.speed < -.6 ? 'R' : r < .015 ? 'N' : String(1 + Math.min(4, Math.floor(r * 5.2)))); }
    $('#arrest').style.opacity = G.arrest > .05 ? 1 : 0; $('#arrest i').style.width = G.arrest * 100 + '%';
    if ((this.stT = (this.stT || 0) - dt) < 0) { this.stT = .5; const q = nearestEdge(G.focus.x, G.focus.z, e => e.name); this.set('#street', q.d < 45 ? q.e.name : surfaceAt(G.focus.x, G.focus.z) === SURF.sea ? 'Bahía de Mejillones' : 'Pampa de Mejillones'); }
    this.card(); this.radar(); if (this.mapOpen) this.big();
  }
  /** Tarjeta de misión, navegación y aviso de tecla */
  card() {
    const G = this.G, s = G.story, f = G.focus, run = s.run, goal = s.target || G.job?.p || G.way || (!run && !G.job ? s.marker : null), show = !!(run || G.job || G.way || s.marker); this.set('#who', CHARS[G.char].name); $('#mission').hidden = !show;
    if (show) { const m = run ? s.list[s.cur] : s.current; this.set('#mkind', run ? `Misión ${s.cur + 1} de ${s.list.length}` : G.job ? 'Trabajo' : G.way ? 'Destino' : 'Siguiente misión'); this.set('#mtitle', run ? m.t : G.job ? 'Turno de colectivo' : G.way ? G.way.name || 'Punto marcado' : m.t); this.set('#idle', this.shown.obj ? '' : run || G.job || G.way ? '' : `${m.who} te espera en la marca amarilla.`); }
    $('#far').hidden = !goal || Math.hypot(goal.x - f.x, goal.z - f.z) < 8; if (goal) { const dx = goal.x - f.x, dz = goal.z - f.z, y = G.cam.yaw; this.set('#far span', far(Math.hypot(dx, dz))); $('#far svg').style.transform = `rotate(${Math.atan2(-Math.cos(y) * dx + Math.sin(y) * dz, Math.sin(y) * dx + Math.cos(y) * dz) - Math.PI / 2}rad)`; }
    if ((this.navT = (this.navT || 0) - 1) < 0) { this.navT = 8; const n = G.car && G.route?.length > 1 ? this.turn() : null; $('#nav').hidden = !n; if (n) { $('#turn svg').style.transform = `rotate(${n.a}deg)`; this.set('#nav h3', n.t); this.set('#nav p', n.p); }
      const [k, t] = G.over || G.freeze ? [] : !G.car && G.player.down <= 0 && G.nearCar() ? ['E', 'Subir'] : G.car?.type === 'colectivo' && !run && !G.job ? ['J', 'Tomar pasajeros'] : []; $('#prompt').hidden = !k; if (k) { this.set('#prompt kbd', k); this.set('#prompt span', t); } }
  }
  /** Próxima maniobra de la ruta: giro, distancia y calle */
  turn() {
    const G = this.G, f = G.focus, R = [[f.x, f.z], ...G.route]; let d = 0, dir = null; const total = R.reduce((a, p, i) => i ? a + Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1]) : 0, 0);
    for (let i = 1; i < R.length; i++) {
      const dx = R[i][0] - R[i - 1][0], dz = R[i][1] - R[i - 1][1], l = Math.hypot(dx, dz); if (l < 5) { d += l; continue; } const a = Math.atan2(dz, dx);
      if (dir == null) { const q = Math.sin(G.heading) * dx + Math.cos(G.heading) * dz; if (l > 12 && q / l < -.6) return { a: 90, t: 'Da la vuelta', p: `Destino a ${far(total)}` }; }
      else { const t = Math.atan2(Math.sin(a - dir), Math.cos(a - dir)); if (Math.abs(t) > .6) { const e = nearestEdge(R[i - 1][0] + dx / l * Math.min(12, l / 2), R[i - 1][1] + dz / l * Math.min(12, l / 2)).e; return { a: t > 0 ? 0 : 180, t: `${t > 0 ? 'Derecha' : 'Izquierda'} en ${far(d)}`, p: e?.name || 'Calle sin nombre' }; } }
      dir = a; d += l;
    }
    return { a: -90, t: 'Sigue derecho', p: `Destino a ${far(total)}` };
  }
  /** Lista de destinos del mapa grande */
  list() {
    const G = this.G, f = G.focus; $('#dests').innerHTML = this.dests.map((d, i) => `<button class="${G.way?.name === d.name ? 'on' : ''}"><i>${i + 1}</i><span>${d.name}</span><b>${far(Math.hypot(d.x - f.x, d.z - f.z))}</b></button>`).join('');
    [...$('#dests').children].forEach((e, i) => { e.onclick = () => { const d = this.dests[i], on = G.way?.name === d.name; G.setWay(on ? null : { x: d.x, z: d.z, name: d.name }); this.map.x = d.x; this.map.z = d.z; this.list(); }; });
    $('#mapnote').textContent = G.story.target || G.job ? 'El GPS sigue primero tu misión o tu pasajero. Después te lleva a este destino.' : G.way ? 'Ruta marcada. Vuelve a elegirlo para quitarla.' : '';
  }
  zoomMap(k) { this.map.s = clamp(this.map.s * k, .25, 4); }
  blips() {
    const G = this.G, o = []; for (const s of G.shops) o.push([s.x, s.z, s.icon, s.color, 1]); if (G.story.marker) o.push([G.story.marker.x, G.story.marker.z, 'M', '#ffc23c', 1]); if (this.mapOpen) this.dests.forEach((d, i) => o.push([d.x, d.z, String(i + 1), SAND, 1])); if (G.story.target) o.push([G.story.target.x, G.story.target.z, '', '#ffc23c', 1]); if (G.job) o.push([G.job.p.x, G.job.p.z, '', '#5fd08a', 1]); if (G.way) o.push([G.way.x, G.way.z, '', '#d96bd0', 1]);
    for (const v of G.vehicles) { if (v.driver === 'cop') o.push([v.x, v.z, '', Math.sin(G.time * 12) > 0 ? '#ff4a3c' : '#4a8cff', 0]); else if (v.driver === 'foe' || v.driver === 'race') o.push([v.x, v.z, '', '#ff5a3c', 0]); } for (const p of G.people) if (p.cop && !p.hidden) o.push([p.x, p.z, '', '#4a8cff', 0]);
    for (const g of G.birds) if (!g.got && (this.mapOpen ? g.seen : Math.hypot(g.x - G.focus.x, g.z - G.focus.z) < 90)) { g.seen = true; o.push([g.x, g.z, '', '#f4f0a0', 0]); } return o;
  }
  route(c, w) { const r = this.G.route; if (!r) return; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = this.G.way && !this.G.story.target ? '#d96bd0' : '#ff9d1c'; c.beginPath(); r.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); }
  dot(c, x, y, [, , ic, col, big]) { c.fillStyle = INK; c.beginPath(); c.arc(x, y, ic ? 10 : big ? 7.5 : 5.5, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, ic ? 8.5 : big ? 6 : 4, 0, 7); c.fill(); if (ic) { c.fillStyle = INK; c.font = '800 12px Bahnschrift, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ic, x, y + .5); } }
  radar() {
    const G = this.G, c = this.r, S = 220, f = G.focus, yaw = G.cam.yaw, sp = G.car ? Math.abs(G.car.speed) : 0; this.zoom += ((1.5 - clamp(sp / 45, 0, 1) * .75) - this.zoom) * .04; const z = this.zoom;
    c.save(); c.clearRect(0, 0, S, S); c.beginPath(); c.arc(110, 110, 104, 0, 7); c.clip(); c.fillStyle = LAND; c.fillRect(0, 0, S, S); const oy = 128;
    // arriba del radar = dirección de la cámara
    c.translate(110, oy); c.rotate(yaw + Math.PI); c.scale(z, z); c.translate(-f.x, -f.z); c.drawImage(this.base, X0, Z0); this.route(c, 5 / z); c.restore();
    const cs = Math.cos(yaw + Math.PI), sn = Math.sin(yaw + Math.PI); for (const b of this.blips()) { const dx = (b[0] - f.x) * z, dz = (b[1] - f.z) * z; let x = 110 + dx * cs - dz * sn - 110, y = oy + dx * sn + dz * cs - 110; const d = Math.hypot(x, y); if (d > 95) { if (!b[4] && b[3] !== '#ff5a3c') continue; if (b[2] && b[2] !== 'M') continue; x *= 95 / d; y *= 95 / d; } this.dot(c, 110 + x, 110 + y, b); }
    c.save(); c.translate(110, oy); c.rotate(-(G.heading - yaw)); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.fillStyle = INK; const nx = 110 + sn * 95, ny = 110 - cs * 95; c.beginPath(); c.arc(nx, ny, 9, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '700 11px Bahnschrift, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', nx, ny + .5);
  }
  toggleMap(v = !this.mapOpen) { this.mapOpen = v; $('#mapwrap').hidden = !v; if (v) { this.list(); this.map.x = this.G.focus.x; this.map.z = this.G.focus.z; this.map.s = .8; } }
  bindMap() {
    this.dests = DESTS.map(([name, k]) => { const p = world.data.places.find(q => q.name === k); if (!p) return null; const q = nearestEdge(p.x, p.z); return { name, x: q.x, z: q.z }; }).filter(Boolean);
    const [up, down, me] = $('#zoom').children; up.onclick = () => this.zoomMap(1.4); down.onclick = () => this.zoomMap(1 / 1.4); me.onclick = () => { this.map.x = this.G.focus.x; this.map.z = this.G.focus.z; }; $('#mapback').onclick = () => this.G.toggleMap(false);
    const e = $('#bigmap'); let d = null, moved = 0; const w = (x, y) => { const b = e.getBoundingClientRect(); return [this.map.x + (x - b.left - b.width / 2) / this.map.s, this.map.z + (y - b.top - b.height / 2) / this.map.s]; }, T = new Map(); // dedos sobre el mapa: con dos se acerca y se aleja
    e.addEventListener('pointerdown', q => { T.set(q.pointerId, [q.clientX, q.clientY]); d = [q.clientX, q.clientY]; moved = T.size > 1 ? 99 : 0; e.setPointerCapture(q.pointerId); }); e.addEventListener('pointermove', q => { if (!d) return; if (T.size === 2) { const L = () => { const [a, b] = [...T.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }, l = L(); T.set(q.pointerId, [q.clientX, q.clientY]); this.zoomMap(L() / l); d = [q.clientX, q.clientY]; return; } const dx = q.clientX - d[0], dy = q.clientY - d[1]; moved += Math.abs(dx) + Math.abs(dy); this.map.x -= dx / this.map.s; this.map.z -= dy / this.map.s; d = [q.clientX, q.clientY]; });
    e.addEventListener('pointercancel', q => { T.delete(q.pointerId); d = null; }); e.addEventListener('pointerup', q => { T.delete(q.pointerId); d = T.size ? [...T.values()][0] : null; if (moved < 5) { const [x, z] = w(q.clientX, q.clientY); this.G.setWay(this.G.way && Math.hypot(this.G.way.x - x, this.G.way.z - z) < 14 / this.map.s ? null : { x, z }); this.list(); } });
    e.addEventListener('wheel', q => { q.preventDefault(); const [x, z] = w(q.clientX, q.clientY), k = clamp(this.map.s * (q.deltaY < 0 ? 1.18 : .85), .25, 4) / this.map.s; this.map.s *= k; this.map.x = x + (this.map.x - x) / k; this.map.z = z + (this.map.z - z) / k; }, { passive: false });
  }
  big() {
    const e = $('#bigmap'), c = this.b; const W = innerWidth, H = innerHeight; if (e.width !== (W * RES | 0) || e.height !== (H * RES | 0)) { e.width = W * RES; e.height = H * RES; } const { x, z, s } = this.map, G = this.G; c.setTransform(RES, 0, 0, RES, 0, 0); c.fillStyle = '#1b3e58'; c.fillRect(0, 0, W, H);
    c.setTransform(s * RES, 0, 0, s * RES, (W / 2 - x * s) * RES, (H / 2 - z * s) * RES); c.drawImage(this.base, X0, Z0); this.route(c, 5 / s); c.setTransform(RES, 0, 0, RES, 0, 0); const P = (a, b) => [W / 2 + (a - x) * s, H / 2 + (b - z) * s];
    if (s > .6) { c.textAlign = 'center'; c.textBaseline = 'middle'; const boxes = []; c.font = '600 13px Bahnschrift, Arial'; for (const p of world.data.places) { if (/^S\/E/.test(p.name) || ['town', 'place'].includes(p.kind) && !/Muelle/.test(p.name)) continue; const [a, b] = P(p.x, p.z); if (a < 0 || b < 0 || a > W || b > H) continue; const w = c.measureText(p.name).width / 2 + 5; if (boxes.some(q => Math.abs(q[0] - a) < q[2] + w && Math.abs(q[1] - b) < 17)) continue; boxes.push([a, b, w]); c.strokeStyle = '#0b1720d0'; c.lineWidth = 4; c.strokeText(p.name, a, b); c.fillStyle = '#edf1ee'; c.fillText(p.name, a, b); }
      if (s > 1.1) { const seen = {}; c.font = '500 12px Bahnschrift, Arial'; for (const q of [...graph.edges].sort((a, b) => b.len - a.len)) { if (!q.name || seen[q.name] || q.len * s < 90) continue; seen[q.name] = 1; const [a, b] = P((q.a.x + q.b.x) / 2, (q.a.z + q.b.z) / 2); let r = Math.atan2(q.dz, q.dx); if (Math.abs(r) > Math.PI / 2) r += Math.PI; c.save(); c.translate(a, b); c.rotate(r); c.fillStyle = '#22333a'; c.fillText(q.name, 0, 0, q.len * s); c.restore(); } } }
    for (const b of this.blips()) this.dot(c, ...P(b[0], b[1]), b); const [a, b] = P(G.focus.x, G.focus.z); c.save(); c.translate(a, b); c.rotate(Math.PI - G.heading); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -14); c.lineTo(9, 11); c.lineTo(0, 6); c.lineTo(-9, 11); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
}
