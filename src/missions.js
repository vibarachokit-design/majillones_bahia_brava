// Historia: cada misión es un generador que avanza cuadro a cuadro
import { nearestEdge, world, heightAt, distanceField } from './world.js';
import { addMarker } from './fx.js';
import { Navigator } from './ai.js';
import { Person } from './people.js';
import { sky } from './sky.js';
import { CHARS, speak } from './screens.js';

const place = n => world.data.places.find(p => p.name === n);
/** Punto de calle más cercano a un lugar, con el sentido de la vía. */
export function road(x, z, off = 0) { const q = nearestEdge(x, z, e => e.cls !== 'service' && e.len > 12); const t = Math.min(Math.max(q.t, 5), q.e.len - 5); return { x: q.e.a.x + q.e.dx * t - q.e.dz * off, z: q.e.a.z + q.e.dz * t + q.e.dx * off, h: Math.atan2(q.e.dx, q.e.dz), w: q.e.width }; }
const at = (name, off) => { const p = place(name); return road(p.x, p.z, off); };
class Fail extends Error {}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Story {
  constructor(G) {
    this.G = G; this.done = 0; this.run = null; this.marker = null; this.temps = []; this.target = null; this.timer = null; this.nav = new Navigator();
    this.spots = { rosa: at('Muelle Pesquero'), taller: road(22, -768), lalo: at('Balneario Municipal de Mejillones'), patio: at('Ferrocarril de Antofagasta a Bolivia') };
    this.list = [
      { t: 'De vuelta al puerto', d: 'La Tía Rosa te espera en el Muelle Pesquero. Súbete al hatch rojo y vuelve a conocer la ciudad.', who: 'Tía Rosa', at: this.spots.rosa, pay: 150, fn: this.m1 }, { t: 'Reparto fresco', d: 'Cinco entregas de pescado contra el reloj en la camioneta de la Tía Rosa.', who: 'Tía Rosa', at: this.spots.rosa, pay: 400, fn: this.m2 },
      { t: 'El Cóndor', d: 'Llévate el deportivo rojo que está frente al hotel y pierde a la policía.', who: 'El Chungungo', at: this.spots.taller, pay: 900, fn: this.m3 }, { t: 'Costanera a fondo', d: 'Don Lalo dice que nadie le gana de punta a punta. Demuéstrale lo contrario.', who: 'Don Lalo', at: this.spots.lalo, pay: 1200, fn: this.m4 },
      { t: 'Carga en la pampa', d: 'Trae la tolva amarilla desde las pesqueras. La gente del Jote también la quiere.', who: 'El Chungungo', at: this.spots.taller, pay: 1800, fn: this.m5 }, { t: 'Noche de camanchaca', d: 'El Jote se llevó la plata de la caleta. Encuéntralo entre la niebla.', who: 'Tía Rosa', at: this.spots.rosa, pay: 5000, fn: this.m6 }];
  }
  get current() { return this.list[this.done]; }
  start(i = this.done) { const m = this.list[i]; if (!m) return; this.marker?.remove(); this.marker = null; this.cur = i; this.snap ??= this.G.snapshot(); this.mine = []; this.run = m.fn.call(this, this.G); this.G.hud.banner(m.t, m.who, 'start'); }
  offer() { this.marker?.remove(); this.marker = null; const m = this.current; if (m) { this.marker = addMarker(m.at.x, m.at.z, 2.6, 0xffc23c, 3); this.marker.label = m.who; } }
  cleanup() { this.run = null; this.cool = 7; this.temps.forEach(t => t()); this.temps = []; this.target = null; this.timer = null; this.G.hud.objective(''); this.G.hud.timer(null); this.G.hud.vital(null); this.G.hud.talkClear(); sky.fogTarget = this.G.weather; for (const v of this.G.vehicles) if (v !== this.G.car) v.keep = false; if (this.G.car) this.G.car.keep = false; }
  /** Al fallar se detiene la partida: hay que reiniciar la misión desde el principio o dejarla */
  fail(why) { if (!this.run) return; this.cleanup(); this.G.hud.banner('Misión fallida', why, 'fail'); this.G.sfx('fail'); this.G.lose(this.list[this.cur], why); }
  /** Todo vuelve a como estaba al tomar la misión. again: empieza de nuevo; si no, queda ofrecida y hay que salir de la marca para tomarla */
  rewind(again) { for (const v of this.mine) this.G.removeVehicle(v); this.mine = []; this.G.restore(this.snap); this.snap = null; if (again) this.start(this.cur); else { this.away = true; this.cool = 0; this.offer(); } }
  /** Deja la misión sin volver a su inicio: tras quedar noqueado o detenido */
  drop() { if (this.G.car) { this.G.car.driver = null; this.G.car = null; } for (const v of this.mine) this.G.removeVehicle(v); this.mine = []; this.snap = null; this.offer(); }
  update(dt) {
    this.dt = dt; const G = this.G;
    if (this.run) { try { if (this.timer != null) { this.timer -= dt; G.hud.timer(this.timer); if (this.timer <= 0) throw new Fail('Se acabó el tiempo'); } if (this.run.next().done) { const m = this.list[this.cur]; this.cleanup(); this.snap = null; this.mine = []; if (this.cur === this.done) this.done++; G.earn(m.pay); G.hud.banner('Misión cumplida', `${m.t} · +$${m.pay.toLocaleString('es-CL')}`, 'pass'); G.sfx('pass'); G.save(); this.offer(); if (this.done === this.list.length) G.hud.banner('Fin de la historia', 'Mejillones es tuyo. Quedan turnos de colectivo y gaviotines por encontrar.', 'pass', 9); } } catch (e) { if (!(e instanceof Fail)) throw e; this.fail(e.message); } }
    else if (this.away) { if (!this.marker || dist(G.focus, this.marker) > this.marker.r + 4) this.away = false; }
    else if ((this.cool = Math.max(0, (this.cool || 0) - dt)) <= 0 && this.marker && !G.job && dist(G.focus, this.marker) < this.marker.r + (G.car ? 1.5 : .3) && Math.hypot(G.focus.vx, G.focus.vz) < 7) { if (G.stars) G.hud.help('Primero saca a la policía de encima.'); else this.start(); }
  }
  // ---------- piezas de guion ----------
  say(who, txt) { const c = CHARS[this.G.char]; this.G.hud.talk(speak(c, who), speak(c, txt)); }
  *wait(s) { while ((s -= this.dt) > 0) yield; }
  *quiet() { while (this.G.hud.talking) yield; }
  mark(p, r = 4, c) { const m = addMarker(p.x, p.z, r, c); this.temps.push(() => m.remove()); return m; }
  *go(p, txt, { r = 4.5, car = null, check, stop = false } = {}) {
    const m = this.mark(p, r); for (;;) { check?.(); const G = this.G; if (car && G.car !== car) { this.target = car; G.hud.objective('Vuelve al vehículo'); if (dist(G.focus, car) > 220) throw new Fail('Abandonaste el vehículo'); if (car.dead) throw new Fail('El vehículo quedó destruido'); } else { this.target = p; G.hud.objective(txt); if (dist(G.focus, p) < r + 1 && (!stop || Math.hypot(G.focus.vx, G.focus.vz) < 2)) break; } if (car?.dead) throw new Fail('El vehículo quedó destruido'); yield; } m.remove(); this.G.sfx('check'); }
  *board(v, txt) { while (this.G.car !== v) { if (v.dead) throw new Fail('El vehículo quedó destruido'); this.target = v; this.G.hud.objective(txt); yield; } }
  *lose() { while (this.G.stars) { this.target = null; this.G.hud.objective('Pierde a la policía: sal de su vista'); yield; } }
  car(type, p, color, off = 0) { const v = this.G.addVehicle(type, p.x - Math.cos(p.h) * off, p.z + Math.sin(p.h) * off, p.h, color); v.keep = true; this.mine.push(v); return v; }
  driver(v, d) { v.driver = d; return v; }
  limit(a, b, vel, extra) { const f = distanceField(b.x, b.z), q = nearestEdge(a.x, a.z); return Math.min(f.dist[q.e.a.id], f.dist[q.e.b.id]) / vel + extra; }

  // ---------- misiones ----------
  *m1(G) {
    this.say('Tía Rosa', 'Nano, ¿llegaste? Tres años en Antofagasta y ni un llamado, cabro.'); this.say('Nano', 'Llegué, tía. ¿Qué necesita?');
    this.say('Tía Rosa', 'El hatch rojo del estacionamiento era de tu tío. Tómalo y da una vuelta, a ver si te acuerdas de las calles.');
    const v = this.car('hatch', at('Parque Avenida San Martín', 3), 0xa3221f); yield* this.board(v, 'Sube al hatch rojo (tecla E)');
    G.hud.help('W y S aceleran y frenan · Espacio es el freno de mano · R cambia la radio');
    yield* this.go(at('Ilustre Municipalidad Mejillones'), 'Pasa por la Municipalidad', { car: v, r: 5 }); this.say('Tía Rosa', 'Ahora sube al Hospital. El doctor tiene una encomienda mía.');
    yield* this.go(at('Hospital Comunitario Mejillones'), 'Ve al Hospital Comunitario y detente', { car: v, stop: true }); this.say('Nano', 'Caja recibida. ¿Qué trae?'); this.say('Tía Rosa', 'Remedios para la presión, qué más va a ser. Tráelos al muelle.');
    yield* this.go(this.spots.rosa, 'Vuelve al Muelle Pesquero', { car: v }); this.say('Tía Rosa', 'Todavía manejas como tu tío: mal, pero llegas.');
  }
  *m2(G) {
    this.say('Tía Rosa', 'Salieron las albacoras y el furgón está malo. Lleva el pescado en la camioneta antes de que se pase.');
    const v = this.car('camioneta', { ...this.spots.rosa, x: this.spots.rosa.x, z: this.spots.rosa.z }, 0xf4f4f0, 3); yield* this.board(v, 'Sube a la camioneta');
    const stops = ['Iglesia', 'Tenencia Mejillones', 'Estadio Municipal de Mejillones', 'Junta de Vecinos n° 8 Ampiación Ferrocarril', 'Plaza']; let prev = v; this.timer = 25;
    const pts = [at('Iglesia'), at('Hospital Comunitario Mejillones'), at('Estadio Municipal de Mejillones'), at('Junta de Vecinos n° 8 Ampiación Ferrocarril'), at('Museo Histórico y Natural de Mejillones "Raúl Mavrakis Morales"')];
    for (let i = 0; i < pts.length; i++) { this.timer += this.limit(prev, pts[i], 11.5, 13); prev = pts[i]; yield* this.go(pts[i], `Entrega ${i + 1} de ${pts.length}: detente en la marca`, { car: v, stop: true }); G.hud.help(`Entrega ${i + 1} lista. Sumaste tiempo.`); }
    this.timer = null; this.say('Tía Rosa', 'Ni una caja perdida. El Chungungo anda preguntando por un buen chofer, anda a verlo al taller.');
  }
  *m3(G) {
    this.say('El Chungungo', 'Hay un deportivo rojo frente al Hotel Alto del Sol. El dueño me debe plata hace dos años.'); this.say('Nano', '¿Y las llaves?'); this.say('El Chungungo', 'Por eso te llamé a ti.');
    const p = at('Hotel Alto del Sol Plaza Mejillones', 0), v = this.car('deportivo', p, 0xd12a1c, p.w / 2 - .6); yield* this.board(v, 'Roba el Cóndor GT rojo');
    this.say('Nano', 'Tiene alarma. Perfecto.'); G.setStars(2); yield* this.wait(1); const dmg = () => { if (v.hp < 25) throw new Fail('El Cóndor quedó muy chocado'); };
    while (G.stars) { dmg(); if (G.car !== v && dist(G.focus, v) > 200) throw new Fail('Abandonaste el Cóndor'); if (v.dead) throw new Fail('El Cóndor quedó destruido'); this.target = null; G.hud.objective('Pierde a la policía sin destrozar el auto'); yield; }
    yield* this.go(this.spots.taller, 'Lleva el Cóndor al taller', { car: v, check: dmg }); this.say('El Chungungo', 'Mira esa belleza. Mañana amanece azul y con patente nueva.');
  }
  *m4(G) {
    this.say('Don Lalo', 'Treinta años en el colectivo y nadie me gana de punta a punta. Demuéstrame lo contrario.');
    const s = this.spots.lalo, fx = Math.sin(s.h), fz = Math.cos(s.h), grid = (i, o) => ({ x: s.x - fx * i * 7, z: s.z - fz * i * 7, h: s.h, o });
    const v = this.car('deportivo', grid(0), 0x1a6fd0, 1.9); const riv = [['colectivo', 0x15171a, 0, -1.9], ['deportivo', 0xf0b412, 1, 1.9], ['sedan', 0xf2f2ef, 1, -1.9]].map(([t, c, i, o]) => { const r = this.driver(this.car(t, grid(i), c, o), 'race'); r.cp = 0; return r; });
    const cps = [at('Ilustre Municipalidad Mejillones'), at('Escuela E19'), at('Iglesia'), at('Tenencia Mejillones'), at('Hospital Comunitario Mejillones'), at('Gimnasio Techado Mejillones'), this.spots.lalo]; const navs = cps.map(c => { const n = new Navigator(); n.aim(c.x, c.z); return n; });
    yield* this.board(v, 'Sube al deportivo azul'); this.G.freeze = true; for (let k = 3; k > 0; k--) { G.hud.count(k); G.sfx('tick'); yield* this.wait(1); } this.G.freeze = false; G.hud.count('¡DALE!'); let my = 0, m = this.mark(cps[0], 8);
    const step = () => { for (const r of riv) if (!r.dead && r.cp < cps.length) { navs[r.cp].drive(r, 25 - (r.cp > my || (r.cp === my && dist(r, cps[my]) < dist(v, cps[my]) - 25) ? (dist(r, v) > 90 ? 11 : 5) : 0), this.dt); if (dist(r, cps[r.cp]) < 14) r.cp++; } else { r.throttle = 0; r.hand = true; } };
    while (my < cps.length) { step(); if (v.dead) throw new Fail('Tu auto quedó destruido'); if (G.car !== v) { this.target = v; G.hud.objective('Vuelve al auto'); } else { this.target = cps[my]; const d = dist(v, cps[my]), pos = 1 + riv.filter(r => r.cp > my || (r.cp === my && r.cp < cps.length && dist(r, cps[my]) < d)).length; G.hud.objective(`Control ${my + 1} de ${cps.length} · Vas ${pos}.º`);
      if (d < 11) { m.remove(); G.sfx('check'); if (++my < cps.length) m = this.mark(cps[my], 8); } } if (riv.some(r => r.cp >= cps.length) && my < cps.length) throw new Fail('Te ganaron la carrera'); yield; }
    this.say('Don Lalo', 'Ya, ya. Ganaste. Pero yo iba con pasajeros.');
  }
  *m5(G) {
    this.say('El Chungungo', 'Una tolva quedó botada al oriente, camino a las pesqueras. Tráela al patio del ferrocarril.'); this.say('El Chungungo', 'Ojo: la gente del Jote también la quiere.');
    const p = at('Pesquera Loa'), v = this.car('camion', p, 0xd8a11e); v.hp = 100; yield* this.board(v, 'Ve al oriente y toma la tolva amarilla'); this.say('Nano', 'La tengo. Y vienen dos camionetas negras.');
    const foes = [-1, 1].map(s => { const q = road(v.x - 90, v.z + s * 40); return this.driver(this.car('suv', q, 0x15171a), 'foe'); }), n = new Navigator(); let t = 0;
    const chase = () => { if ((t -= this.dt) <= 0) { t = .8; n.aim(v.x, v.z); } for (const f of foes) if (!f.dead && f.hp > 0) { const d = dist(f, v); d < 40 ? G.driveTo(f, v.x + v.vx * .5, v.z + v.vz * .5, 30, this.dt) : n.drive(f, 24, this.dt); } G.hud.vital('Tolva', v.hp); };
    yield* this.go(this.spots.patio, 'Lleva la tolva al patio del ferrocarril', { car: v, check: chase, r: 6 }); G.hud.vital(null); foes.forEach(f => { f.driver = 'ai'; const q = nearestEdge(f.x, f.z); f.nav = { e: q.e, dir: 1, s: q.t, r: 0, next: null }; }); this.say('El Chungungo', 'Entera, más o menos. El Jote no se va a quedar tranquilo.');
  }
  *m6(G) {
    sky.hour = 23.6; sky.fogTarget = .62; this.say('Tía Rosa', 'El Jote se llevó la recaudación de toda la caleta. Aprovechó la camanchaca para arrancar.'); this.say('Nano', '¿Hacia dónde?'); this.say('Tía Rosa', 'Anda en una Altiplano negra por el centro. Páralo, Nano.');
    const p = at('Hotel Capitania'), v = this.driver(this.car('suv', p, 0x101113), 'foe'); v.hp = 130; const goals = ['Hospital Comunitario Mejillones', 'Iglesia', 'Tenencia Mejillones', 'Museo Histórico y Natural de Mejillones "Raúl Mavrakis Morales"', 'Estadio Municipal de Mejillones', 'Escuela E19'].map(k => at(k)); let g = 0; const n = new Navigator(); n.aim(goals[0].x, goals[0].z);
    G.hud.help('Choca la camioneta del Jote hasta detenerla'); let far = 0;
    while (v.hp > 40 && !v.dead) { const d = dist(G.focus, v); n.drive(v, d < 60 ? 18 : d < 130 ? 12 : 7, this.dt); if (dist(v, goals[g]) < 24) { g = (g + 1) % goals.length; n.aim(goals[g].x, goals[g].z); } this.target = v; G.hud.objective(d > 60 ? 'Encuentra al Jote' : 'Choca al Jote hasta que se detenga'); G.hud.vital('El Jote', Math.max(0, (v.hp - 40) / .9)); far = d > 420 ? far + this.dt : 0; if (far > 45) throw new Fail('El Jote se escapó'); yield; }
    G.hud.vital(null); v.driver = null; v.throttle = 0; v.hand = true; v.dead = false; v.hp = Math.max(v.hp, 40); this.say('El Jote', '¡Ya, para! Llévate la plata, loco.');
    yield* this.go(v, 'Recoge el bolso en la camioneta del Jote', { r: 4 }); this.say('Nano', 'Tengo el bolso... y las sirenas.'); G.setStars(3); yield* this.wait(1); yield* this.lose();
    yield* this.go(this.spots.rosa, 'Devuelve la plata en el Muelle Pesquero'); this.say('Tía Rosa', 'Sabía que ibas a volver, Nano. Este puerto es tu casa.'); yield* this.quiet();
  }
}
