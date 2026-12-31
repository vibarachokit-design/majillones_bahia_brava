// Imagen final: oclusión, niebla con rayos de sol, resplandor y calidad que baja sola si el equipo no da abasto
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SunShadows, AirPass, SeaMirror } from './cinefx.js';
import { GradePass } from './grade.js';
import { showAmbiente } from './ambiente.js';
import { showLights } from './lights.js';
import { U } from './surface.js';
import { sky, sun, sunC, sea, dome } from './sky.js';
import { clamp, shoreDist } from './world.js';
import { MOVIL, LIGERO, MINIMO } from './movil.js';
import { equipo } from './equipo.js';

const PR = MINIMO ? (MOVIL ? 1.25 : 1) : equipo.elige === 'alta' ? 2 : 1.5, SLOW = LIGERO ? 28 : 26, BASE = LIGERO ? (equipo.elige === 'alta' ? 1 : 2) : 0, TOPE = 3, FINO = .6; // ms por cuadro desde los que se baja un nivel; FINO: cuánto se puede achicar la imagen
export class Post {
  constructor(renderer, scene, camera, hide) {
    Object.assign(this, { renderer, scene, camera, hide: [dome, ...hide], level: BASE, escala: 1, time: 0, at: new THREE.Vector3(), off: new THREE.Vector3(), dir: new THREE.Vector3() });
    this.shadows = new SunShadows(scene, sun); this.shadows.set(true); this.mirror = new SeaMirror(sea, .12);
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LIGERO ? 2 : 4 }); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const c = this.composer = new EffectComposer(renderer, rt); c.addPass(new RenderPass(scene, camera)); c.addPass(this.air = new AirPass());
    const ao = this.ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, samples: 12, scale: 1.1 });
    const size = ao.setSize.bind(ao); ao.setSize = (w, h) => size(Math.ceil(w / 2), Math.ceil(h / 2)); c.addPass(ao);
    c.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .5, 1)); c.addPass(new OutputPass()); c.addPass(this.grade = new GradePass()); this.reset();
  }
  get on() { return !MINIMO; } // el nivel mínimo dibuja directo a la pantalla
  /** Alto en píxeles de lo que se dibuja, para el tamaño de las partículas */
  get height() { return this.on ? this.composer.readBuffer.height : this.renderer.domElement.height; }
  reset(grace = 3) { this.t = this.n = 0; this.grace = grace; }
  apply() { const L = this.on ? this.level : 9; this.ao.enabled = L < 1; this.shadows.soft(L < 1); this.air.steps = L < 2 ? 14 : 0; this.mirror.on = L < 2; sea.material.uniforms.fx.value = L < 9 ? 1 : 0; U.uDet.value = L < 9 ? 1 : .0; showLights(L < 3); showAmbiente(L < 3); this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, PR) * this.escala; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.level >= 3 ? Math.min(MOVIL ? 1 : .85, pr) : this.level >= 2 && !MOVIL ? Math.min(1, pr) : pr); this.composer.setSize(w, h); this.mirror.resize(w, h);
  }
  render(dt, focus) { this.dibuja(dt, focus); this.shadows.fin(); }
  dibuja(dt, focus) {
    const { camera, renderer, scene, shadows, air, at, off, dir } = this; this.time += dt; camera.updateMatrixWorld();
    camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); shadows.update(at.set(focus.x, focus.y, focus.z).addScaledVector(dir, 28), off.copy(sky.sunDir).multiplyScalar(450));
    const p = camera.position, d = shoreDist(p.x, p.z); this.mirror.render(renderer, scene, camera, sun.shadow.map ? clamp((d + 130) / 70, 0, 1) : 0, this.hide);
    if (!this.on) return renderer.render(scene, camera);
    air.light(); air.follow(camera, sun.shadow, focus.y, this.time); this.bloom.strength = .22 + .3 * sky.night + .16 * sky.gold; this.ao.blendIntensity = .9 * (1 - sky.fog) * (1 - sky.rain * .5);
    const depth = this.composer.readBuffer.depthTexture, g = this.grade; g.follow(camera, dt, depth, Math.hypot(p.x - focus.x, p.y - focus.y, p.z - focus.z) + 2.5); g.u.night.value = sky.night; g.u.lens.value = sky.rain; g.sun(camera, sky, sunC); this.shockStep(dt);
    if (this.ao.enabled) this.ao.setGBuffer(this.composer.readBuffer.depthTexture); this.composer.render();
  }
  /** Onda expansiva que deforma la imagen desde un punto */
  shock(x, y, z) { this.wave = { at: new THREE.Vector3(x, y + 1, z), t: 0 }; }
  shockStep(dt) {
    const w = this.wave, s = this.grade.u.shock.value; if (!w) return; w.t += dt; const v = this.v ??= new THREE.Vector3(), d = v.copy(w.at).distanceTo(this.camera.position); v.copy(w.at).project(this.camera);
    if (w.t > .7 || v.z > 1) { this.wave = null; s.w = 0; return; } s.set(v.x * .5 + .5, v.y * .5 + .5, w.t * 30 / Math.max(d, 6), (1 - w.t / .7) * Math.min(1, 40 / d));
  }
  /** ms reales entre cuadros: si el promedio es lento, apaga efectos por niveles */
  watch(ms) {
    if (ms > 400 || document.hidden) return; if (this.grace > 0) { this.grace -= ms / 1000; return; }
    this.t += ms; this.n++; if (this.t < 1800) return; const m = this.ms = this.t / this.n, L = this.on && this.level < TOPE;
    if (this.antes) { const [e, a] = this.antes; this.antes = null; if (m > a * .93) { this.escala = e; this.tope = true; this.resize(); this.reset(.4); return; } } // achicar no sirvió: el límite es el procesador
    if (m > SLOW) { // primero se apagan efectos, después se dibuja con menos puntos y, si ni así, queda anotado para la próxima
      if (L) { this.level = m > SLOW * 1.8 ? TOPE : this.level + 1; this.apply(); } else if (this.escala > FINO && !this.tope) { this.antes = [this.escala, m]; this.escala = Math.max(FINO, this.escala * (m > SLOW * 1.6 ? .72 : .86)); this.fijo = this.subio; this.resize(); }
      else if (!this.dicho && (this.malas = (this.malas || 0) + 1) > 2) { this.dicho = true; if (equipo.baja()) this.aviso?.(); }
    } else if (m < 17.6 && this.escala < 1 && !this.fijo) { if ((this.buenas = (this.buenas || 0) + 1) > 3) { this.buenas = 0; this.subio = true; this.escala = Math.min(1, this.escala * 1.12); this.resize(); } } else this.buenas = 0;
    this.reset(.4);
  }
}
