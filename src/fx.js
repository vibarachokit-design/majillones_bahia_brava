// Partículas, marcas de neumático y marcadores
import * as THREE from 'three';
import { heightAt } from './world.js';
const N = 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), seed = Float32Array.from({ length: N }, Math.random), P = Array.from({ length: N }, () => ({ life: 0 }));
let pts, head = 0, marks, mh = 0, group; const O = new THREE.Object3D();
export const fx = { markers: new Set() };
export function initFx(scene) {
  group = scene; const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('acol', new THREE.BufferAttribute(col, 4)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 }, lum: { value: 1 } },
    vertexShader: 'attribute vec4 acol; attribute float size, seed; varying vec4 c; varying vec2 s; uniform float h; void main(){ c=acol; s=vec2(seed,size); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*h/max(-m.z,.5); }',
    fragmentShader: 'varying vec4 c; varying vec2 s; uniform float lum;\nfloat h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }\nfloat n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }\nvoid main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2., k=.5; if(d>1.) discard; if(s.y>.5) k=n(q*5.+s.x*37.)*.6+n(q*11.+s.x*91.)*.4; float a=c.a*(s.y>.5 ? smoothstep(1.,.15,d+(.5-k)*.55) : smoothstep(1.,.25,d)); if(a<.01) discard; vec3 b=c.rgb*(.8+.4*k); gl_FragColor=vec4(max(b.r,b.g)>1. ? b : b*lum,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0908, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -36 }), 900);
  marks.frustumCulled = false; O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < 900; i++) marks.setMatrixAt(i, O.matrix); O.scale.setScalar(1); scene.add(marks);
}
export function puff(x, y, z, o) { const p = P[head]; Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, r: .5, gr: 1, c: [.5, .5, .5], a: .5, life: 1, max: 1 }, o); p.max = p.life; head = (head + 1) % N; }
const r = (a = 1) => (Math.random() - .5) * 2 * a;
export const smoke = (x, y, z, k = 0) => puff(x + r(.2), y, z + r(.2), { vx: r(.4), vz: r(.4), vy: 1.6, r: .5, gr: 1.4, c: k ? [.03, .03, .03] : [.35, .35, .35], a: .5, life: 1.6 });
export const dust = (x, y, z) => puff(x + r(.4), y + .2, z + r(.4), { vx: r(.8) + .5, vz: r(.8), vy: .7, r: .7, gr: 1.9, c: [.6, .45, .3], a: .34, life: 1.6 + Math.random() });
export const tire = (x, y, z) => puff(x, y + .15, z, { vx: r(.5), vz: r(.5), vy: .6, r: .4, gr: 1.8, c: [.75, .75, .75], a: .28, life: 1.2 });
export const spark = (x, y, z, n = 8) => { for (let i = 0; i < n; i++) puff(x, y, z, { vx: r(5), vy: 2 + Math.random() * 4, vz: r(5), g: 14, r: .09, gr: 0, c: [4, 2, .5], a: 1, life: .45 }); };
export const splash = (x, z, n = 14) => { for (let i = 0; i < n; i++) puff(x + r(1), .2, z + r(1), { vx: r(3), vy: 3 + Math.random() * 4, vz: r(3), g: 12, r: .35, gr: .5, c: [.75, .88, .92], a: .6, life: .9 }); };
export function explosion(x, y, z) { for (let i = 0; i < 46; i++) puff(x + r(), y + 1 + r(.6), z + r(), { vx: r(8), vy: 2 + Math.random() * 7, vz: r(8), g: 2, r: 1.2, gr: 4, c: i % 3 ? [3.5, 1.2, .25] : [.06, .05, .05], a: .85, life: i % 3 ? .7 : 2.4 }); spark(x, y + 1, z, 24); }
export const fire = (x, y, z) => puff(x + r(.5), y, z + r(.5), { vy: 2.2, r: .6, gr: -.3, c: [3.2, 1, .2], a: .8, life: .55 });
export function mark(x, z, h, len) { O.position.set(x, heightAt(x, z) + .03, z); O.rotation.set(0, h, 0); O.scale.set(1, 1, len); O.updateMatrix(); marks.setMatrixAt(mh, O.matrix); mh = (mh + 1) % 900; marks.instanceMatrix.needsUpdate = true; }

const cylG = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, .5, 0);
export function addMarker(x, z, r, color = 0xffc23c, h = 2.6) {
  const m = new THREE.Mesh(cylG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 } }, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform vec3 c; uniform float t; void main(){ gl_FragColor=vec4(c*1.6,(1.-y)*(1.-y)*(.55+.15*sin(t*4.-y*9.)));\n#include <colorspace_fragment>\n}' }));
  m.scale.set(r, h, r); m.position.set(x, heightAt(x, z) - .3, z); m.renderOrder = 4; group.add(m);
  const o = { x, z, r, color, m, remove() { group.remove(m); m.material.dispose(); fx.markers.delete(o); } }; fx.markers.add(o); return o;
}
export const particles = () => [pts, marks];
export function updateFx(dt, time, height, lum = 1) { pts.material.uniforms.lum.value = lum;
  pts.material.uniforms.h.value = height * .9;
  for (let i = 0; i < N; i++) { const p = P[i]; if (p.life <= 0) { col[i * 4 + 3] = 0; size[i] = 0; continue; }
    p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r = Math.max(.02, p.r + p.gr * dt);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const k = Math.max(0, p.life / p.max); col[i * 4] = p.c[0]; col[i * 4 + 1] = p.c[1]; col[i * 4 + 2] = p.c[2]; col[i * 4 + 3] = p.a * Math.min(1, k * 1.6); size[i] = p.r * 2; }
  for (const a of ['position', 'acol', 'size']) pts.geometry.attributes[a].needsUpdate = true;
  for (const m of fx.markers) m.m.material.uniforms.t.value = time;
}
