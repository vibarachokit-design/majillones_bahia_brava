import { plaqueStep } from './heritage.js';
import * as THREE from 'three';
import { loadWorld, world, graph, segs, heightAt, surfaceAt, SURF, collide, rayFree, clamp, lerp, wrapAngle, nearestEdge } from './world.js';
import { initSky, updateSky, sky, skyEnv } from './sky.js';
import { Post } from './post.js';
import { buildProps, updateProps } from './props.js';
import {cabinSpec} from './cabin.js';
import { Vehicle, VehicleRenderer } from './vehicles.js';
import { Person, initPeople, drawPeople, updateGaze, loadPeoplePBR } from './people.js';
import { conMusica, volMusica, musica } from './musica.js';
import { TENENCIA } from './tenencia.js';
import { MOVIL, MINIMO, aligerar, recortar, subidas, vision } from './movil.js';
import { tacto, initTactil, pantallaCompleta } from './tactil.js';
import { gente, soltar, retratos, cargarGente, dibujarGente, moverVecinos, crearVecinos, aspecto } from './gente.js';
import { cargarObjetos, moverObjetos, evitar } from './objetos.js';
import { cargarFauna, moverFauna } from './fauna.js';
import { City, Navigator, driveTo, interactions } from './ai.js';
import { Story, road } from './missions.js';
import { Hud } from './hud.js';
import * as F from './fx.js';
import { initLights, updateLights, flash, lights } from './lights.js';
import { initAmbiente, updateAmbiente } from './ambiente.js';
import { initRain, updateRain } from './rain.js';
import { initAudio, play, updateAudio, cycleRadio, audio, setVolume } from './audio.js';
import { Builder } from './geo.js';
import { CHARS, perks, progress, initScreens } from './screens.js';

const $ = s => document.querySelector(s), tick = () => new Promise(r => setTimeout(r, 30));
const SAVE = 'bahia-brava-1', keys = {}, mouse = { dx: 0, dy: 0 };
let post, renderer, scene, camera, vr, spot, nav, birdMesh;

class Game {
  constructor() {
    this.vehicles = []; this.people = []; this.shops = []; this.birds = []; this.car = null; this.cash = 80; this.heat = 0; this.stars = 0; this.arrest = 0; this.time = 0; this.state = 'title'; this.fresh = true; this.weather = 0; this.weatherT = 150; this.cam = { yaw: 0, pitch: .18, pos: new THREE.Vector3(), idle: 9, mode: 0, shake: 0, dist: 5 }; this.way = null; this.route = null; this.job = null; this.over = 0; this.freeze = false; this.rests = 0;
    this.player = new Person(0, 0); this.setChar(0); this.people.push(this.player); this.driveTo = driveTo;
  }
  setChar(i) { this.char = CHARS[i] ? i : 0; const c = CHARS[this.char]; soltar(this.player); Object.assign(this.player.look, c.look); this.player.root.scale.setScalar(c.look.scale); this.perk = perks(c.stats); }
  get focus() { return this.car || this.player; }
  get heading() { return this.focus.h; }
  get night() { return sky.night; } get fog() { return sky.fog; } get hour() { return sky.hour; }
  dist(x, z) { return Math.hypot(x - this.cam.pos.x, z - this.cam.pos.z); }
  sfx(n, x, z, v = 1) { play(n, x == null ? v : v * clamp(1.15 - this.dist(x, z) / 90, 0, 1)); }
  spark(x, y, z) { F.spark(x, y, z); }
  addVehicle(t, x, z, h, color) { const v = new Vehicle(t, x, z, h, color); v.onImpact = i => { if (i > 3 && this.dist(v.x, v.z) < 90 && this.time - (v.lastHit || 0) > .15) { v.lastHit = this.time; this.sfx('crash', v.x, v.z, clamp(i / 16, .1, 1)); if (v === this.car) this.cam.shake = Math.max(this.cam.shake, clamp(i / 30, .05, .5)); } }; this.vehicles.push(v); return v; }
  removeVehicle(v) { const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1); }
  earn(n) { this.cash += n; if (n > 0) this.sfx('cash'); }
  crime(n) { this.heat = Math.min(140, this.heat + n); const s = this.heat >= 125 ? 5 : this.heat >= 90 ? 4 : this.heat >= 60 ? 3 : this.heat >= 34 ? 2 : this.heat >= 12 ? 1 : 0; if (s > this.stars) { this.stars = s; this.city.lostFor = 0; } }
  setStars(s) { this.heat = Math.max(this.heat, [0, 12, 34, 60, 90, 125][s]); this.stars = Math.max(this.stars, s); this.city.lostFor = 0; }
  clearWanted() { this.stars = 0; this.heat = 0; this.city.lostFor = 0; this.hud.help('Perdiste a la policía.'); }
  setWay(p) { this.way = p; this.routeT = 0; if (!p) this.route = null; }
  hurtPlayer(d, vx, vz) { if (this.over || this.freeze) return; this.player.hp -= d * this.perk.damage; this.player.lastHurt = this.time; if (vx != null) { this.player.vx += vx; this.player.vz += vz; } $('#hurt').animate([{ opacity: .7 }, { opacity: 0 }], 500); if (this.player.hp <= 0) this.wasted(); }
  wasted() { if (this.over) return; this.player.knock(this.player.vx, this.player.vz, 1, 0); this.player.down = this.player.downMax = 9; this.end('Noqueado', 'Te llevan al Hospital Comunitario', 'Hospital Comunitario Mejillones', .1); }
  busted() { if (!this.over) { this.player.handsUp = true; this.end('Detenido', 'Pasas la noche en la Tenencia', TEN, .15); } }
  end(a, b, where, cut) { this.over = 3.6; this.after = { where, cut, lose: `${b} y pierdes ${cut * 100}% de tu dinero` }; this.story.fail(a); this.job = null; this.jobMark?.remove(); this.hud.banner(a, b, 'fail', 4); this.sfx('fail'); }
  // ---------- misión fallida ----------
  /** Estado al tomar la misión, para poder volver a él */
  snapshot() { const p = this.player, v = this.car; return { x: p.x, y: p.y, z: p.z, h: p.h, yaw: this.cam.yaw, cash: this.cash, hour: sky.hour, car: v && { ref: v, type: v.type, color: v.color, x: v.x, z: v.z, h: v.h, hp: Math.max(60, v.hp) } }; }
  restore(s) {
    const p = this.player; if (this.car) { this.car.driver = null; this.removeVehicle(this.car); this.car = null; } this.calm(); this.over = 0; this.after = null; this.lost = null; this.freeze = false; for (const k in keys) keys[k] = false;
    for (const v of [...this.vehicles]) if (Math.hypot(v.x - s.x, v.z - s.z) < 14) this.removeVehicle(v);
    Object.assign(p, { x: s.x, y: s.y, z: s.z, h: s.h, vx: 0, vy: 0, vz: 0, hp: 100, down: 0, punch: 0, hidden: false, handsUp: false, air: false }); this.cash = s.cash; sky.hour = s.hour; this.cam.yaw = s.yaw; this.cam.idle = 9; this.cam.shake = 0; this.routeT = 0; this.hud.clear();
    if (s.car) { this.removeVehicle(s.car.ref); const v = this.addVehicle(s.car.type, s.car.x, s.car.z, s.car.h, s.car.color); v.hp = s.car.hp; v.driver = 'player'; this.car = v; p.hidden = true; } this.fresh = true; this.city.tick = 0;
  }
  lose(m, why) { this.lost = { m, why }; if (!this.over) { this.over = .6; this.after = null; } }
  /** Quita la búsqueda policial y sus patrullas */
  calm() { this.stars = this.heat = this.arrest = 0; for (const q of [...this.people]) if (q.cop) this.people.splice(this.people.indexOf(q), 1); for (const v of [...this.vehicles]) if (v.driver === 'cop') this.removeVehicle(v); }
  respawn() {
    const { where, cut } = this.after, p = world.data.places.find(q => q.name === where), r = road(p.x, p.z), pl = this.player; if (this.car) { this.car.driver = null; this.car = null; } pl.hidden = false; pl.handsUp = false; pl.hp = 100; pl.down = 0; const o = r.w / 2 + 1.5; pl.x = r.x - Math.cos(r.h) * o; pl.z = r.z + Math.sin(r.h) * o; pl.y = heightAt(pl.x, pl.z); pl.vx = pl.vz = pl.vy = 0;
    this.cash = Math.max(0, Math.round(this.cash * (1 - cut))); this.calm(); sky.hour = (sky.hour + 5) % 24; this.fresh = true; this.city.tick = 0; this.cam.yaw = pl.h = r.h;
    if (where === TEN) { pl.x = TENENCIA.x; pl.z = TENENCIA.z; pl.y = heightAt(pl.x, pl.z); pl.h = TENENCIA.h; this.cam.yaw = pl.h + Math.PI; this.cam.idle = 0; } this.after = null; this.save(); // sale por la puerta, de cara a la cámara
  }
  save() { try { localStorage.setItem(SAVE, JSON.stringify({ char: this.char, done: this.story.done, cash: this.cash, birds: this.birds.map(b => +!!b.got), hour: sky.hour })); } catch { } }
  load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (!s) return false; this.setChar(s.char || 0); this.story.done = s.done; this.cash = s.cash; s.birds.forEach((g, i) => { if (this.birds[i]) this.birds[i].got = !!g; }); sky.hour = s.hour; return true; } catch { return false; } }

  // ---------- acciones ----------
  /** Vehículo al alcance de la mano, o null. */
  nearCar() { const p = this.player;
    let b = null, bd = 3.6; for (const v of this.vehicles) { if (v.dead || v.driver === 'foe' || v.driver === 'race') continue; const fx = Math.sin(v.h), fz = Math.cos(v.h), dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(Math.max(0, Math.abs(dx * fx + dz * fz) - v.t.L / 2), Math.max(0, Math.abs(dx * fz - dz * fx) - v.t.W / 2)); if (d < bd && Math.hypot(v.vx, v.vz) < 9) { bd = d; b = v; } }
    return bd > 2.2 ? null : b; }
  enterExit() {
    const p = this.player; if (this.over || this.freeze || p.down > 0) return;
    if (this.car) { const v = this.car; for (const s of [1, -1, 0]) { const o = s ? s * (v.t.W / 2 + .6) : 0, bx = s ? 0 : -(v.t.L / 2 + .7), x = v.x + Math.cos(v.h) * o + Math.sin(v.h) * bx, z = v.z - Math.sin(v.h) * o + Math.cos(v.h) * bx; if (s && (collide(x, z, .34, v.y + .4).hit || rayFree(v.x, v.y + .8, v.z, x, v.y + .8, z) < 1)) continue; p.x = x; p.z = z; break; }
      p.y = Math.max(v.y, heightAt(p.x, p.z)); p.h = v.h; p.vx = v.vx * .7; p.vz = v.vz * .7; p.vy = 0; p.hidden = false; const s = Math.hypot(v.vx, v.vz); if (s > 9) { p.knock(p.vx, p.vz, 1.5, 0); this.hurtPlayer((s - 7) * 2); } v.driver = null; v.throttle = 0; v.hand = false; v.gripK = v.hurtK = 1; this.car = null; this.sfx('door'); return; }
    const b = this.nearCar(); if (!b) return;
    if (b.driver && b.driver !== 'player') { const cop = b.driver === 'cop'; if (!cop || b.crew) { const q = new Person(b.x + Math.cos(b.h) * (b.t.W / 2 + .7), b.z - Math.sin(b.h) * (b.t.W / 2 + .7), gente.listo ? aspecto(b.x, b.z) : {}); const n = nearestEdge(q.x, q.z); q.knock(Math.cos(b.h) * 3, -Math.sin(b.h) * 3, 2, 0); q.ped = { e: n.e, dir: 1, s: 0, off: 5, v: 1.4, scare: Math.random() < .3 ? 0 : 9, fight: 0, fx: b.x, fz: b.z }; if (!q.ped.scare) q.ped.fight = 12; this.people.push(q); } this.crime(cop ? 40 : 13); }
    else if (b.t.police) this.crime(36);
    b.driver = 'player'; b.siren = false; b.rev = 0; b.hand = false; this.car = b; p.hidden = true; this.cam.idle = 9; this.sfx('door'); this.hud.help(b.type === 'colectivo' && !this.story.run ? `${b.t.name} · Pulsa J para tomar pasajeros` : b.t.name, 4);
  }
  attack() { const p = this.player; if (this.car || p.punch > 0 || p.down > 0 || p.swim || this.over) return; p.punch = .32; p.alt = !p.alt; let b = null, bd = 1.7; for (const q of this.people) { if (q === p || q.down > 0 || q.hidden) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(wrapAngle(Math.atan2(dx, dz) - p.h)) < 1.3) { bd = d; b = q; } }
    if (!b) return this.sfx('swing'); const fx = b.x - p.x, fz = b.z - p.z, d = Math.hypot(fx, fz) || 1; p.h = Math.atan2(fx, fz); this.sfx('punch'); b.hp -= 24; b.hits = (b.hits || 0) + 1; if (b.hits % 3 === 0 || b.hp <= 0) b.knock(fx / d * 4, fz / d * 4, 2.4, 0); else { b.vx = fx / d * 3; b.vz = fz / d * 3; }
    if (b.hp <= 0 && !b.robbed) { b.robbed = 1; this.earn(5 + Math.floor(Math.random() * 40)); } this.crime(b.cop ? 24 : 7); this.city.scare(p.x, p.z, 18); if (b.ped && b.hp > 0 && Math.random() < .4) { b.ped.scare = 0; b.ped.fight = 10; } }
  toggleJob() {
    if (this.job) { this.job = null; this.jobMark?.remove(); this.route = null; this.hud.objective(''); this.hud.timer(null); return this.hud.help('Terminaste el turno del colectivo.'); }
    if (this.car?.type !== 'colectivo') return this.hud.help('Necesitas un colectivo (sedán negro de puertas y techo amarillos).'); if (this.story.run) return this.hud.help('Termina la misión antes de trabajar.'); this.streak = 0; this.newFare();
  }
  farePoint(min, max) { const L = world.data.places.filter(p => !/^S\/E/.test(p.name)), f = this.focus; for (let k = 0; k < 60; k++) { const p = L[Math.floor(Math.random() * L.length)], r = road(p.x, p.z), d = Math.hypot(r.x - f.x, r.z - f.z); if (d > min && d < max && Math.hypot(r.x - p.x, r.z - p.z) < 90) return { ...r, name: p.name }; } return { ...road(f.x + 150, f.z), name: 'la esquina' }; }
  newFare() { this.jobMark?.remove(); const p = this.farePoint(60, 380); this.job = { st: 0, p }; this.jobMark = F.addMarker(p.x, p.z, 4, 0x5fd08a); }
  jobStep(dt) {
    const j = this.job; if (!j) return; if (this.car?.type !== 'colectivo') { j.out = (j.out || 0) + dt; this.hud.objective('Vuelve a un colectivo'); if (j.out > 25) this.toggleJob(); return; } j.out = 0;
    this.hud.objective(j.st ? `Lleva al pasajero a ${j.p.name}` : `Recoge al pasajero en ${j.p.name}`); if (j.st) { j.t -= dt; this.hud.timer(j.t); if (j.t <= 0) { this.hud.help('El pasajero se aburrió y se bajó.'); this.hud.timer(null); this.streak = 0; return this.newFare(); } }
    if (Math.hypot(this.car.x - j.p.x, this.car.z - j.p.z) < 5.5 && Math.hypot(this.car.vx, this.car.vz) < 2) { this.jobMark.remove(); this.sfx('door'); if (!j.st) { const p = this.farePoint(220, 1300), d = Math.hypot(p.x - this.car.x, p.z - this.car.z); this.job = { st: 1, p, t: d / 8 + 18, d }; this.jobMark = F.addMarker(p.x, p.z, 4, 0x5fd08a); } else { this.streak++; const pay = Math.round(25 + j.d * .09 + j.t * .8 + this.streak * 6); this.earn(pay); this.hud.timer(null); this.hud.help(`Pasajero contento: +$${pay}. Van ${this.streak} seguidos.`); this.save(); this.newFare(); } }
  }

  // ---------- cuadro ----------
  update(dt) {
    this.time += dt; const p = this.player, v = this.car, f = this.focus, pad = navigator.getGamepads?.()[0], ax = i => { const a = pad?.axes[i] || 0; return Math.abs(a) > .16 ? a : 0; }, bt = i => pad?.buttons[i]?.value || 0;
    const X = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + ax(0) + tacto.x, Y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + (v ? tacto.gas - tacto.freno : tacto.y); if (pad) { mouse.dx += ax(2) * 900 * dt; mouse.dy += ax(3) * 600 * dt; for (const [i, fn] of [[3, () => this.enterExit()], [2, () => this.attack()]]) { if (bt(i) > .5 && !this['b' + i]) fn(); this['b' + i] = bt(i) > .5; } }
    if (this.over) { if ((this.over -= dt) <= 0) { this.over = 0; if (this.lost && this.after?.where !== TEN) return this.onLost(this.lost);
      const m = this.lost?.m; if (m) { this.lost = null; this.story.drop(); } const preso = this.after.where === TEN; this.respawn(); if (preso) this.hud.help(m ? `Quedaste libre en la Tenencia. «${m.t}» parte de nuevo en la marca de ${m.who}.` : 'Quedaste libre en la Tenencia.', 8); } }
    const lock = this.over || this.freeze;
    if (v) { v.gripK = this.perk.grip; v.hurtK = this.perk.carDamage; v.throttle = lock ? 0 : clamp(Y + bt(7) - bt(6), -1, 1); v.steer = lock ? 0 : clamp(-X, -1, 1); v.hand = !!(lock || keys.Space || bt(0) > .5); if (keys.KeyH && !this.hornT) { this.hornT = .5; this.sfx('horn'); this.city.scare(v.x, v.z, 9, 1.5); } this.hornT = Math.max(0, (this.hornT || 0) - dt); if (v.wet > 1.6) { F.splash(v.x, v.z); this.sfx('splash'); this.enterExit(); } }
    this.bot?.(dt); // piloto automático para pruebas
    // pasos de física fijos
    const n = Math.max(1, Math.ceil(dt / .0175)), h = dt / n; for (let i = 0; i < n; i++) for (const c of this.vehicles) c.step(h);
    if (!v) { const fy = Y - ax(1), fwx = Math.sin(this.cam.yaw), fwz = Math.cos(this.cam.yaw), run = keys.ShiftLeft || keys.ShiftRight || bt(10) > .5 || tacto.corre; const dx = fwx * fy - fwz * X, dz = fwz * fy + fwx * X; p.move(dt, lock ? 0 : dx, lock ? 0 : dz, (dx || dz) && !lock ? (run ? 7.3 * this.perk.run : 3.6) * (p.punch > 0 ? .4 : 1) : 0); if ((keys.Space || bt(0) > .5) && !p.air && !p.swim && p.down <= 0 && !lock) { p.vy = 6.6; p.air = true; p.y += .05; } }
    else { p.x = v.x; p.y = v.y; p.z = v.z; p.vx = v.vx; p.vz = v.vz; }
    if (!this.stars) this.heat = Math.max(0, this.heat - dt * .8);
    if (this.time - (p.lastHurt || -9) > 8 && p.hp > 0 && p.hp < 60) p.hp += dt * 2.5;
    this.city.update(dt); moverVecinos(this, dt, Person); interactions(this, dt); this.story.update(dt); this.jobStep(dt); this.shopStep(); this.birdStep(); plaqueStep(this);
    // daños y efectos
    for (const c of [...this.vehicles]) { const d = this.dist(c.x, c.z); if (d < 110) { const bx = c.x - Math.sin(c.h) * c.t.wb / 2, bz = c.z - Math.cos(c.h) * c.t.wb / 2, sp = Math.hypot(c.vx, c.vz);
        if (c.skid > .15 && !c.air) { for (const s of [-1, 1]) { const x = bx + Math.cos(c.h) * s * c.t.W * .42, z = bz - Math.sin(c.h) * s * c.t.W * .42; if (surfaceAt(x, z) >= SURF.walk) { F.mark(x, z, Math.atan2(c.vx, c.vz), Math.max(.4, sp * dt * 1.15)); if (Math.random() < .35) F.tire(x, heightAt(x, z), z); } } } if (sp > 6 && !c.air && surfaceAt(bx, bz) < SURF.walk) for (const s of [-1, 1]) if (Math.random() < 45 * dt * clamp(sp / 15, .3, 1)) F.dust(bx + Math.cos(c.h) * s * c.t.W * .4, c.y, bz - Math.sin(c.h) * s * c.t.W * .4);
        if (c.hp < 38 && !c.boomed && Math.random() < .3) F.smoke(c.x + Math.sin(c.h) * c.t.L * .36, c.y + 1, c.z + Math.cos(c.h) * c.t.L * .36, c.hp < 18); }
      if (c.hp <= 0 && !c.boomed && !c.wet) { c.burn = (c.burn || 0) + dt; if (d < 120) F.fire(c.x + Math.sin(c.h) * c.t.L * .33, c.y + 1, c.z + Math.cos(c.h) * c.t.L * .33); if (c === v && c.burn < .1) this.hud.help('¡Se quema! Sal del vehículo (E)'); if (c.burn > 4.5) this.explode(c); }
      if (c.boomed && !c.wet && (c.after = (c.after || 0) + dt) < 26 && d < 120 && Math.random() < dt * 34) F.fire(c.x + (Math.random() - .5) * 1.6, c.y + .7, c.z + (Math.random() - .5) * 1.6);
      if (c.siren && !c.dead && d < 60 && (c.blink = (c.blink || 0) - dt) < 0) { c.blink = .22; c.side = !c.side; flash(c.x, c.y + 2.3, c.z, c.side ? 0xff2020 : 0x2050ff, 10 + 40 * sky.night, .24); } }
    if ((this.weatherT -= dt) <= 0) { this.weatherT = 120 + Math.random() * 200; this.climate(); if (!this.story.run) { sky.fogTarget = this.weather; if (this.rain) this.hud.help('Empieza a lloviznar: algo raro en Mejillones.'); else if (this.weather) this.hud.help('Entra la camanchaca desde el mar.'); } }
    // ruta del GPS
    const goal = this.story.target || this.job?.p || this.way || null; if (this.way && Math.hypot(this.way.x - f.x, this.way.z - f.z) < 14) this.setWay(null);
    if ((this.routeT = (this.routeT || 0) - dt) <= 0) { this.routeT = .6; if (goal && Math.hypot(goal.x - f.x, goal.z - f.z) > 22) { if (nav.x !== goal.x || nav.z !== goal.z) nav.aim(goal.x, goal.z); this.route = nav.path(f.x, f.z); } else this.route = null; }
    this.hud.update(dt);
  }
  /** Sortea el tiempo, o usa el que se eligió en los ajustes */
  climate(q = this.sky0) { this.sky0 = q; const u = Math.random(), k = q === 'lluvia' ? 1 : q === 'camanchaca' ? 2 : q === 'despejado' ? 0 : u < .14 ? 1 : u < .4 ? 2 : 0; this.rain = k === 1 ? .55 + Math.random() * .45 : 0; this.weather = k === 2 ? .3 + Math.random() * .3 : k === 1 ? .07 : 0; sky.rainTarget = this.rain; if (!this.story.run) sky.fogTarget = this.weather; }
  explode(c) { post.shock(c.x, c.y, c.z); c.boomed = c.dead = true; c.hp = 0; F.explosion(c.x, c.y, c.z); this.sfx('boom', c.x, c.z); c.vy = 6; c.y += .1; c.air = true; this.cam.shake = clamp(30 / Math.max(8, this.dist(c.x, c.z)), 0, 1.2); this.city.scare(c.x, c.z, 60, 9); if (c === this.car) { this.enterExit(); this.hurtPlayer(200); } for (const q of this.people) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < 8 && !q.hidden) { q === this.player ? this.hurtPlayer((8 - d) * 14) : q.knock((q.x - c.x) * 1.5, (q.z - c.z) * 1.5, 5, (8 - d) * 16); } } for (const o of this.vehicles) if (o !== c) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < 7) { o.hp -= (7 - d) * 9; o.vx += (o.x - c.x) * .8; o.vz += (o.z - c.z) * .8; o.settled = false; } } }
  shopStep() { for (const s of this.shops) { const near = Math.hypot(this.focus.x - s.x, this.focus.z - s.z) < s.r + 1; if (!near) s.used = false; else if (!s.used && Math.hypot(this.focus.vx, this.focus.vz) < 3 && !this.over) { s.used = true; s.act(); } } }
  birdStep() { for (const b of this.birds) if (!b.got && Math.hypot(b.x - this.focus.x, b.z - this.focus.z) < 2.6 && Math.abs(b.y - this.focus.y) < 4) { b.got = true; const n = this.birds.filter(q => q.got).length; this.earn(100); this.hud.banner(`Gaviotín ${n} de ${this.birds.length}`, n === this.birds.length ? 'Colección completa: +$5.000' : 'Encontraste una figura de cobre', 'pass', 3); if (n === this.birds.length) this.earn(5000); this.save(); } }
  camera(dt) {
    const c = this.cam, v = this.car, f = this.focus, sens = .0023; c.yaw -= mouse.dx * sens; c.pitch = clamp(c.pitch + mouse.dy * sens, -.55, 1.25); if (Math.abs(mouse.dx) + Math.abs(mouse.dy) > 1) c.idle = 0; else c.idle += dt; mouse.dx = mouse.dy = 0;
    if(!v&&c.mode===2)c.mode=0;
    if(v&&c.mode===2){
      const S=cabinSpec(v.t); if(c.idle>.8){c.yaw+=wrapAngle(v.h-c.yaw)*(1-Math.exp(-6*dt));c.pitch=lerp(c.pitch,.025,1-Math.exp(-4*dt));}
      c.yaw=v.h+clamp(wrapAngle(c.yaw-v.h),-1.25,1.25); c.pitch=clamp(c.pitch,-.36,.72);
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(v.pitch+v.dynPitch,v.h,v.roll+v.dynRoll,'YXZ'));
      c.pos.fromArray(S.eye).applyQuaternion(q).add(new THREE.Vector3(v.x,v.y,v.z));camera.position.copy(c.pos);
      const d=new THREE.Vector3(Math.sin(c.yaw-v.h)*Math.cos(c.pitch),-Math.sin(c.pitch),Math.cos(c.yaw-v.h)*Math.cos(c.pitch)).applyQuaternion(q);
      camera.up.set(0,1,0).applyQuaternion(q);camera.lookAt(c.pos.clone().add(d));
      const fov=vision(77,camera.aspect); if(camera.near!==.055||Math.abs(camera.fov-fov)>.05){camera.near=.055;camera.fov=lerp(camera.fov,fov,1-Math.exp(-7*dt));camera.updateProjectionMatrix();}
      this.cam.shake*=Math.exp(-5*dt);return;
    }
    if(camera.near!==.35){camera.near=.35;camera.up.set(0,1,0);camera.updateProjectionMatrix();}
    if (v) { const sp = v.speed; if (c.idle > .9) { const back = sp < -2 && v.throttle < 0 ? Math.PI : 0, t = Math.hypot(v.vx, v.vz) > 5 && sp > 0 ? lerp(0, wrapAngle(Math.atan2(v.vx, v.vz) - v.h), .45) : 0; c.yaw += wrapAngle(v.h + t + back - c.yaw) * (1 - Math.exp(-(2 + Math.abs(sp) * .1) * dt)); c.pitch = lerp(c.pitch, .17 - v.pitch * -.6, 1 - Math.exp(-2.5 * dt)); } }
    const far = c.mode === 1 ? 1.5 : 1, want = v ? (v.t.L * .95 + 2.1 + Math.abs(v.speed) * .03) * far : 3.7 * far, hgt = v ? 1.15 + v.t.gl[1][1] * .45 : p0(this.player), dx = Math.sin(c.yaw) * Math.cos(c.pitch), dz = Math.cos(c.yaw) * Math.cos(c.pitch), dy = -Math.sin(c.pitch);
    const sx = v ? 0 : -Math.cos(c.yaw) * .42, sz = v ? 0 : Math.sin(c.yaw) * .42, tx = f.x + sx, ty = f.y + hgt, tz = f.z + sz; const free = rayFree(tx, ty, tz, tx - dx * want, ty - dy * want, tz - dz * want), d = Math.max(.9, want * free - (free < 1 ? .35 : 0)); c.dist = d < c.dist ? lerp(c.dist, d, 1 - Math.exp(-24 * dt)) : lerp(c.dist, d, 1 - Math.exp(-4 * dt));
    c.shake *= Math.exp(-5 * dt); const s = c.shake, r = () => (Math.random() - .5) * s; c.pos.set(tx - dx * c.dist + r(), ty - dy * c.dist + r(), tz - dz * c.dist + r()); c.pos.y = Math.max(c.pos.y, Math.max(0, heightAt(c.pos.x, c.pos.z)) + .45); camera.position.copy(c.pos); camera.lookAt(tx + dx * 4, ty + dy * 4, tz + dz * 4);
    const fov = vision(62 + (v ? clamp(Math.abs(v.speed) / 55, 0, 1) * 17 : 0), camera.aspect); if (Math.abs(camera.fov - fov) > .05) { camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-4 * dt)); camera.updateProjectionMatrix(); }
  }
}
const p0 = p => p.swim ? 1.35 : p.down > 0 ? .8 : 1.62;

function setupPlaces(G) {
  const taller = road(-40, -757), cocina = road(-284, -942); // cerca de lugares reales, con nombres inventados
  const shop = (p, icon, color, r, act) => { const w = p.w / 2 + 1.6, x = p.x - Math.cos(p.h) * w, z = p.z + Math.sin(p.h) * w; F.addMarker(x, z, r, color, 1.6); G.shops.push({ x, z, r, icon, color, act }); };
  shop(taller, 'T', '#6fb7e8', 3, () => { if (!G.car) return G.hud.help('Taller: trae un vehículo. Por $100 lo reparan, lo pintan y la policía deja de buscarlo.'); if (G.cash < 100) return G.hud.help('El taller cobra $100 y no te alcanza.'); G.cash -= 100; G.car.repair(); G.car.color = G.car.t.paint[Math.floor(Math.random() * G.car.t.paint.length)]; if (G.stars) G.clearWanted(); G.hud.help('Vehículo como nuevo: –$100'); G.sfx('cash'); });
  shop(cocina, 'C', '#8fd694', 1.8, () => { if (G.car) return G.hud.help('Cocinería: bájate para comer.'); if (G.player.hp >= 100) return G.hud.help('Cocinería: un caldillo por $20 te deja como nuevo. Ahora estás bien.'); if (G.cash < 20) return G.hud.help('El caldillo cuesta $20.'); G.cash -= 20; G.player.hp = 100; G.hud.help('Caldillo de congrio: salud completa, –$20'); G.sfx('cash'); });
  const names = ['Muelle Fiscal', 'Playa Guanaya', 'Lobo Marino', 'Ballena', 'Iglesia', 'Estadio Municipal de Mejillones', 'SkatePark', 'Hospital Comunitario Mejillones', 'Planta Tratamiento Aguas Servidas', 'Pesquera Loa', 'Camping Mejillones Codelco Norte', 'Ferrocarril de Antofagasta a Bolivia', 'Hotel Mejillones', 'Colegio Juan Jose Latorre Benavente', 'Teatro Municipal Gamelin Guerra'];
  for (const n of names) { const p = world.data.places.find(q => q.name === n); if (!p) continue; for (let k = 0; k < 80; k++) { const a = k * 2.4, r = 8 + k * 1.1, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, s = surfaceAt(x, z); if (s === SURF.sea || s === SURF.road || collide(x, z, 2, heightAt(x, z) + .3).hit) continue; const q = nearestEdge(x, z); if (rayFree(x, heightAt(x, z) + 1, z, q.x, heightAt(q.x, q.z) + 1, q.z) < 1 && k < 60) continue; G.birds.push({ x, z, y: heightAt(x, z) }); break; } }
  const b = new Builder(), c = 0xffb347; b.side([[-.3, .1], [-.55, .22], [-.2, .28], [.12, .3], [.2, .1]], .22, c, .04).box(0, .24, .22, .15, .15, .17, c).box(0, .28, .37, .04, .04, .18, 0x3a2a1e); for (const s of [-1, 1]) b.box(s * .42, .24, -.05, .75, .03, .24, c, s * .3, 0, s * .35);
  birdMesh = new THREE.InstancedMesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .3, emissive: 0xff8a20, emissiveIntensity: .45 }), G.birds.length); birdMesh.frustumCulled = false; scene.add(birdMesh);
}

const TEN = 'Tenencia Mejillones';
/** La ilustración de la bahía, de fondo para los retratos */
async function fondoBahia() { try { const s = getComputedStyle(document.documentElement).getPropertyValue('--header').trim(), u = s.slice(s.indexOf('(') + 1, s.lastIndexOf(')')).replace(/^["']|["']$/g, ''), t = await new THREE.TextureLoader().loadAsync(u); if (!t.image?.width) throw 0; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(.44, .98); return t; } catch { return new THREE.Color(0x24404e); } }

async function boot() {
  progress(4, 'Cargando Mejillones…'); await tick(); let buf, data; const inl = document.getElementById('glb');
  if (inl) { const s = atob(inl.textContent.trim()); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); buf = u.buffer; data = JSON.parse(document.getElementById('places').textContent); inl.remove(); }
  else [buf, data] = await Promise.all([fetch('mejillones.glb').then(r => r.arrayBuffer()), fetch('mejillones.json').then(r => r.json())]);
  renderer = new THREE.WebGLRenderer({ antialias: MINIMO, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; $('#view').append(renderer.domElement);
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, .35, 14000); const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post?.resize(); }; addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); fit();
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); document.body.className = 'loading'; $('#load').textContent = 'El equipo se quedó sin memoria gráfica. Recarga la página para seguir.'; });
  progress(18, 'Trazando las calles…'); await tick(); await loadWorld(buf, data); scene.add(world.group); initSky(scene); progress(45, 'Levantando las casas…'); await tick(); const ciudad = buildProps(); scene.add(ciudad); progress(72, 'Sacando los colectivos a la calle…'); await tick();
  F.initFx(scene); initLights(scene); const wild = initAmbiente(scene), drops = initRain(scene), was = new THREE.Vector3(), cv3 = new THREE.Vector3(); initPeople(scene); vr = new VehicleRenderer(scene); progress(79, 'Cargando los autos…'); await tick(); await Promise.all([vr.loadImported(), loadPeoplePBR(), cargarGente(scene)]); spot = new THREE.SpotLight(0xffe8c0, 0, 70, .62, .6, 1.1); scene.add(spot, spot.target);
  const G = window.G = new Game(); nav = new Navigator(); G.city = new City(G); G.hud = new Hud(G); G.story = new Story(G); setupPlaces(G); for (const s of [...Object.values(G.story.spots), ...G.shops, ...G.birds]) evitar(s.x, s.z, 5); await cargarObjetos(scene); await cargarFauna(scene, G); if (gente.listo) crearVecinos(G, Person); post = G.post = new Post(renderer, scene, camera, [...F.particles(), drops, ...wild]); post.apply(); renderer.info.autoReset = false;
  const st = road(G.story.spots.rosa.x - 40, G.story.spots.rosa.z + 60); G.player.x = st.x - Math.cos(st.h) * (st.w / 2 + 1.5); G.player.z = st.z + Math.sin(st.h) * (st.w / 2 + 1.5); G.player.y = heightAt(G.player.x, G.player.z); G.cam.yaw = G.player.h = Math.atan2(G.story.spots.rosa.x - st.x, G.story.spots.rosa.z - st.z);
  const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } })();
  conMusica(G); G.musica = musica; for (const n of ['pointerup', 'keydown']) addEventListener(n, () => initAudio(), { once: true }); // la portada suena desde el primer toque
  const begin = G.begin = (load, char = 0) => { pantallaCompleta(); initAudio(); if (load) G.load(); else { G.setChar(char); try { localStorage.removeItem(SAVE); } catch { } } G.state = 'play'; document.body.className = 'play'; G.story.offer(); G.fresh = true; lockMouse(); if (!load) G.hud.help('Camina con W A S D y mira con el mouse. Con M abres el mapa.', 11); };
  const cv = renderer.domElement, lockMouse = () => { if (tacto.on) return; try { cv.requestPointerLock()?.catch?.(() => { }); } catch { } }; const pause = v => { G.state = v ? 'pause' : 'play'; if (v) ui.config(true); else document.body.className = 'play'; if (v) document.exitPointerLock?.(); else lockMouse(); };
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.state === 'play' && !G.hud.mapOpen) pause(true); }); let drag = false;
  cv.addEventListener('mousedown', e => { if (G.state !== 'play' || tacto.on) return; if (document.pointerLockElement !== cv) { lockMouse(); drag = true; } if (e.button === 0) G.attack(); }); addEventListener('mouseup', () => { drag = false; }); addEventListener('mousemove', e => { if (G.state === 'play' && (drag || document.pointerLockElement === cv)) { mouse.dx += clamp(e.movementX, -250, 250); mouse.dy += clamp(e.movementY, -250, 250); } });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  if (MOVIL) document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') { if (G.hud.mapOpen) G.toggleMap(false); pause(true); } });
  const tecla = e => { if (e.repeat) return; if (G.state === 'title' || G.state === 'failed') return; if (e.code === 'KeyP' || (e.code === 'Escape' && !G.hud.mapOpen)) return pause(G.state === 'play'); if (G.state !== 'play') return; if (e.code === 'KeyM' || (e.code === 'Escape' && G.hud.mapOpen)) return G.toggleMap(); if (G.hud.mapOpen) return; keys[e.code] = true;
    if (e.code === 'KeyE' || e.code === 'KeyF') G.enterExit(); else if (e.code === 'KeyJ') G.toggleJob(); else if (e.code === 'KeyC') { G.cam.mode = (G.cam.mode + 1) % (G.car ? 3 : 2); if (G.cam.mode === 2) { G.cam.yaw = G.car.h; G.cam.pitch = .025; G.cam.idle = 9; } G.hud.help(['Cámara cercana', 'Cámara lejana', 'Vista del conductor'][G.cam.mode], 2); } else if (e.code === 'KeyR') { const t = cycleRadio(!!G.car); if (t) G.hud.help(t, 3); } };
  addEventListener('keydown', e => { if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); tecla(e); }); const dedos = initTactil(G, { keys, mouse, tecla: code => { tecla({ code }); keys[code] = false; } }); addEventListener('keyup', e => { keys[e.code] = false; });
  G.toggleMap = v => { G.hud.toggleMap(v); $('#mapback span').textContent = G.state === 'title' ? 'Volver al menú' : tacto.on ? 'Volver al juego' : 'Volver al juego (M)'; if (G.state === 'title') return ui.map(G.hud.mapOpen); G.hud.mapOpen ? document.exitPointerLock?.() : lockMouse(); };
  G.onLost = ({ m, why }) => { G.state = 'failed'; document.exitPointerLock?.(); ui.failed(m, why, G.after); };
  G.retry = again => { if (G.state !== 'failed') return; const hosp = !again && G.after; G.state = 'play'; document.body.className = 'play'; if (hosp) { G.lost = null; G.story.drop(); G.respawn(); } else G.story.rewind(again); lockMouse(); };
  G.dev = { vr, Navigator, graph, world, segs, collide, heightAt, surfaceAt, nearestEdge, camera, scene }; G.keys = keys; const timer = new THREE.Timer(); timer.connect(document); let T = 0; const O = new THREE.Object3D(), fpos = { x: 0, y: 0, z: 0 };
  const frame = G.frame = dt => {
    T += dt; const live = G.state === 'play' && !G.hud.mapOpen; if (live) { const q = G.lost && !G.after ? dt * .35 : dt; G.update(q); G.camera(q); if (tacto.on) dedos.cuadro(); } // cámara lenta al fallar
     else if (G.state === 'title') { const a = T * .035 + 2.2; camera.position.set(-250 + Math.sin(a) * 420, 95, -860 + Math.cos(a) * 330); camera.lookAt(-200, 10, -830); G.cam.pos.copy(camera.position); G.player.hidden = false; } else if (G.hud.mapOpen) G.hud.big();
    const f = G.state === 'title' ? { x: -200, y: 8, z: -850 } : G.focus; const run = live || G.state === 'title'; Object.assign(fpos, { x: f.x, y: f.y, z: f.z }); recortar(fpos); updateSky(run ? dt : 0, fpos, camera); updateProps(run ? dt : 0, sky.night); F.updateFx(run ? dt : 0, T, post.height, lerp(1, .15, sky.night));
    updateAmbiente(run ? dt : 0, camera.position, fpos.y, post.height, sky.gold); updateLights(run ? dt : 0, fpos, camera, sky.night); cv3.copy(camera.position).sub(was).divideScalar(Math.max(dt, .001)); if (cv3.lengthSq() > 5000) cv3.set(0, 0, 0); was.copy(camera.position); updateRain(run ? dt : 0, camera, cv3, F.puff);
    vr.update(G.vehicles, sky.night, T, G.state === 'play' && G.cam.mode === 2 ? G.car : null, fpos, run ? dt : 0); updateGaze(G.people, run ? dt : 0); for (const p of G.people) if (!p.hidden) p.pose(dt, T); drawPeople(G.people.filter(p => Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 200)); dibujarGente(G.perros ? G.people.concat(G.perros) : G.people, run ? dt : 0, camera); moverObjetos(run ? dt : 0, G, camera); moverFauna(run ? dt : 0, G, camera);
    G.birds.forEach((b, i) => { O.position.set(b.x, b.y + 1 + Math.sin(T * 2 + i) * .15, b.z); O.rotation.y = T * 1.5; O.scale.setScalar(b.got ? 0 : 1.7); O.updateMatrix(); birdMesh.setMatrixAt(i, O.matrix); }); birdMesh.instanceMatrix.needsUpdate = true;
    const v = G.car; spot.intensity = v ? sky.night * 60 : 0; if (v) { const fx = Math.sin(v.h), fz = Math.cos(v.h); spot.position.set(v.x + fx * v.t.L * .5, v.y + .95, v.z + fz * v.t.L * .5); spot.target.position.set(v.x + fx * 22, v.y + .3 - Math.sin(v.pitch) * 20, v.z + fz * 22); }
    let sd = 999; for (const c of G.vehicles) if (c.siren && c.driver === 'cop' && !c.dead) sd = Math.min(sd, G.dist(c.x, c.z)); let sea = 260; for (const r of [15, 40, 80, 140, 220]) if (surfaceAt(fpos.x, fpos.z - r) === SURF.sea) { sea = r; break; }
    updateAudio(dt, { car: v, speed: v?.speed || 0, vmax: v?.t.vmax || 1, throttle: v && v.throttle !== 0, heavy: v && v.t.mass > 3, skid: v?.skid || 0, rain: sky.rain, paused: !live, sirenDist: sd, seaDist: sea, night: sky.night > .5, walk: !v && !G.player.air && !G.player.swim ? G.player.gait : 0 });
    renderer.info.reset(); subidas(scene); skyEnv(renderer, vr.shiny); post.render(run ? dt : 0, fpos); G.info = renderer.info.render;
  };
  G.renderer = renderer; G.F = F; G.lights = lights; G.tickLights = (dt, f) => updateLights(dt, f, camera, sky.night); G.sky = sky; renderer.setAnimationLoop(() => { timer.update(); if (!G.manual && G.state !== 'title') { const d = timer.getDelta(); frame(Math.min(.05, d)); post.watch(d * 1000); } });
  // la portada tapa el juego: se dibujan unos cuadros para dejar listos los efectos y después no se gasta nada
  aligerar(scene, [world.group, ciudad]); progress(90, 'Encendiendo los faroles…'); await tick(); for (let i = 0; i < 3; i++) { frame(1 / 60); await tick(); } try { G.retratos = retratos(renderer, CHARS.map(c => c.look), await fondoBahia()); } catch (e) { console.warn('Sin retratos', e); } post.resize?.(); progress(100, 'Listo'); await tick();
  const ui = initScreens(G, { story: G.story, save: saved, begin, back: (lock = true) => lock ? pause(false) : (G.state = 'play', document.body.className = 'play'), apply: (id, v) => id === 'vol' ? setVolume(v / 100) : id === 'musica' ? volMusica(v / 100) : id === 'clima' ? (G.climate(v), G.weatherT = 150) : renderer.toneMappingExposure = 1.02 * v / 100 });
  post.aviso = () => G.hud.help('Tu equipo va justo. La próxima vez que abras el juego usará gráficos más livianos.', 9);
}
boot().catch(e => { console.error(e); $('#load').textContent = 'No se pudo iniciar: ' + e.message; });
