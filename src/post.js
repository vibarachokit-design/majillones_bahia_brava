// Imagen final: oclusión, niebla con rayos de sol, resplandor y calidad que baja sola si el equipo no da abasto
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SunShadows, AirPass, SeaMirror } from './cinefx.js';
import { sky, sun, sea, dome } from './sky.js';
import { clamp, shoreDist } from './world.js';

const PR = { baja: .75, media: 1.5, alta: 2 }, SLOW = 26; // ms por cuadro desde los que se baja un nivel
export class Post {
  constructor(renderer, scene, camera, hide) {
    Object.assign(this, { renderer, scene, camera, hide: [dome, ...hide], quality: 'media', level: 0, time: 0, at: new THREE.Vector3(), off: new THREE.Vector3(), dir: new THREE.Vector3() });
    this.shadows = new SunShadows(scene, sun); this.shadows.set(true); this.mirror = new SeaMirror(sea, .12);
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const c = this.composer = new EffectComposer(renderer, rt); c.addPass(new RenderPass(scene, camera)); c.addPass(this.air = new AirPass());
    const ao = this.ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, samples: 12, scale: 1.1 });
    const size = ao.setSize.bind(ao); ao.setSize = (w, h) => size(Math.ceil(w / 2), Math.ceil(h / 2)); c.addPass(ao);
    c.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .5, 1)); c.addPass(new OutputPass()); this.reset();
  }
  get on() { return this.quality !== 'baja'; }
  /** Alto en píxeles de lo que se dibuja, para el tamaño de las partículas */
  get height() { return this.on ? this.composer.readBuffer.height : this.renderer.domElement.height; }
  reset(grace = 3) { this.t = this.n = 0; this.grace = grace; }
  setQuality(q) { this.quality = q; this.level = 0; this.apply(); this.reset(); }
  apply() { const L = this.on ? this.level : 9; this.ao.enabled = L < 1; this.shadows.soft(L < 1); this.air.steps = L < 2 ? 14 : 0; this.mirror.on = L < 2; sea.material.uniforms.fx.value = L < 9 ? 1 : 0; this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(this.quality === 'baja' ? 9 : devicePixelRatio, PR[this.quality]); this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.level >= 3 ? .75 : this.level >= 2 ? Math.min(1, pr) : pr); this.composer.setSize(w, h); this.mirror.resize(w, h);
  }
  render(dt, focus) {
    const { camera, renderer, scene, shadows, air, at, off, dir } = this; this.time += dt; camera.updateMatrixWorld();
    camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); shadows.update(at.set(focus.x, focus.y, focus.z).addScaledVector(dir, 28), off.copy(sky.sunDir).multiplyScalar(450));
    const p = camera.position, d = shoreDist(p.x, p.z); this.mirror.render(renderer, scene, camera, sun.shadow.map ? clamp((d + 130) / 70, 0, 1) : 0, this.hide);
    if (!this.on) return renderer.render(scene, camera);
    air.light(); air.follow(camera, sun.shadow, focus.y, this.time); this.bloom.strength = .2 + .22 * sky.night; this.ao.blendIntensity = .9 * (1 - sky.fog);
    if (this.ao.enabled) this.ao.setGBuffer(this.composer.readBuffer.depthTexture); this.composer.render();
  }
  /** ms reales entre cuadros: si el promedio es lento, apaga efectos por niveles */
  watch(ms) {
    if (!this.on || ms > 250 || document.hidden) return; if (this.grace > 0) { this.grace -= ms / 1000; return; }
    this.t += ms; this.n++; if (this.t < 2500) return; if (this.t / this.n > SLOW && this.level < 3) { this.level++; this.apply(); } this.reset(.5);
  }
}
