// Lluvia: gotas alargadas alrededor de la cámara, alumbradas por los faroles cercanos
import * as THREE from 'three';
import { U } from './surface.js';
import { lights, N } from './lights.js';
import { heightAt, surfaceAt, SURF } from './world.js';
const COUNT = 5200, BOX = [34, 20, 34]; let mesh;
export function initRain(scene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const r = new Float32Array(COUNT * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute('r', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = COUNT;
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...U, lp: { value: lights.pos }, lc: { value: lights.col }, vel: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 r; uniform float uT, uRain; uniform vec3 uHor, vel; uniform vec4 lp[${N}]; uniform vec3 lc[${N}]; varying vec4 c; varying vec2 u;
      void main(){ vec3 B = vec3(${BOX.join('., ')}.), wind = vec3(1.6, -11. - r.w * 4., .7), p = r.xyz * B + wind * uT; p = cameraPosition + mod(p - cameraPosition, B) - B * .5;
        vec3 v = (wind - vel) * .036, V = normalize(cameraPosition - p), s = normalize(cross(v, V)); float d = length(cameraPosition - p); vec3 w = p + v * position.y + s * position.x * (.0035 + d * .00045);
        vec3 L = uHor * .5; for (int i = 0; i < ${N}; i++) { vec3 q = lp[i].xyz - p; L += lc[i] / (3. + dot(q, q)) * .3; }
        c = vec4(L, step(r.w, uRain) * smoothstep(.6, 2.5, d) * smoothstep(17., 9., d) * .5); u = vec2(position.x, position.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec4 c; varying vec2 u; void main(){ float a = c.a * (1. - u.x * u.x) * smoothstep(0., .3, u.y) * smoothstep(1., .6, u.y); gl_FragColor = vec4(c.rgb * a, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh); return mesh;
}
export function updateRain(dt, cam, vel, puff) {
  const k = U.uRain.value; mesh.visible = k > .02; if (!mesh.visible) return; mesh.material.uniforms.vel.value.copy(vel);
  // salpicaduras en el suelo cercano
  for (let n = 90 * k * dt + Math.random(); n >= 1; n--) { const a = Math.random() * 6.28, d = 2 + Math.random() * 13, x = cam.position.x + Math.sin(a) * d, z = cam.position.z + Math.cos(a) * d; if (surfaceAt(x, z) !== SURF.sea) puff(x, heightAt(x, z) + .03, z, { vy: .9, g: 7, r: .035, gr: .25, c: [.75, .82, .9], a: .4, life: .2 }); }
}
