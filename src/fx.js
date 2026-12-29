// Partículas, marcas de neumático y marcadores
import * as THREE from 'three';
import { heightAt } from './world.js';
import { flash } from './lights.js';
import { clamp } from './world.js';
const N = 1500, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), seed = Float32Array.from({ length: N }, Math.random), P = Array.from({ length: N }, () => ({ life: 0 }));
let pts, head = 0, marks, mh = 0, group; const O = new THREE.Object3D();
export const fx = { markers: new Set() };
export function initFx(scene) {
  group = scene; const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('acol', new THREE.BufferAttribute(col, 4)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 }, lum: { value: 1 } },
    vertexShader: 'attribute vec4 acol; attribute float size, seed; varying vec4 c; varying vec2 s; uniform float h; void main(){ c=acol; s=vec2(seed,size); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*h/max(-m.z,.5); }',
    fragmentShader: `varying vec4 c; varying vec2 s; uniform float lum;\nfloat h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }\nfloat n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }\nvoid main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2., k=.5; if(d>1.) discard; if(s.y>.5) k=n(q*5.+s.x*37.)*.6+n(q*11.+s.x*91.)*.4; float a=c.a*(s.y>.5 ? smoothstep(1.,.15,d+(.5-k)*.55) : smoothstep(1.,.25,d)); if(a<.01) discard; vec3 b=c.rgb*(.8+.4*k);
      if(b.r>1.5 && s.y>.3){ // fuego: núcleo casi blanco, bordes rojos y puntas de hollín
        float m=n(q*4.+s.x*53.)*.55+n(q*9.-s.x*17.)*.3+n(q*21.+s.x*7.)*.15, h=clamp((1.-d)*1.1+(m-.5)*2.1,0.,1.)*clamp(c.a*1.35,0.,1.); a=smoothstep(.12,.42,h); if(a<.01) discard;
        b=mix(vec3(.05,.02,.012),vec3(1.5,.22,.02),smoothstep(.2,.5,h)); b=mix(b,vec3(2.3,.72,.08),smoothstep(.45,.78,h)); b=mix(b,vec3(3.4,2.1,.75),smoothstep(.78,1.,h)); gl_FragColor=vec4(b,a*.92);
      } else { float sh=s.y>.5 ? .72+.5*smoothstep(.5,-.5,q.y)*k*1.3 : 1.; gl_FragColor=vec4(max(b.r,b.g)>1. ? b : b*lum*sh,a); }\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  // chispas alargadas según su velocidad y trozos que saltan
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sA = new THREE.InstancedBufferAttribute(new Float32Array(SN * 4), 4); sV = new THREE.InstancedBufferAttribute(new Float32Array(SN * 3), 3); sg.setAttribute('ip', sA); sg.setAttribute('iv', sV); sg.instanceCount = SN;
  streaks = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 ip; attribute vec3 iv; varying float k, y; void main(){ k = ip.w; y = position.y; vec3 V = normalize(cameraPosition - ip.xyz), s = normalize(cross(iv, V) + 1e-4); vec3 p = ip.xyz + iv * .03 * position.y + s * position.x * (.007 + .0009 * length(cameraPosition - ip.xyz)); gl_Position = k > 0. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }', fragmentShader: 'varying float k, y; void main(){ gl_FragColor = vec4(mix(vec3(5., .9, .12), vec3(8., 5., 2.), smoothstep(.4, 1., k)) * min(1., k * 2.) * (.3 + .7 * y), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  streaks.frustumCulled = false; streaks.renderOrder = 6; scene.add(streaks);
  debris = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.16).scale(1.5, .45, 1), new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: .7, metalness: .5 }), DN); debris.frustumCulled = false; debris.castShadow = true; O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < DN; i++) debris.setMatrixAt(i, O.matrix); O.scale.setScalar(1); scene.add(debris);
  marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0908, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -36 }), 900);
  marks.frustumCulled = false; O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < 900; i++) marks.setMatrixAt(i, O.matrix); O.scale.setScalar(1); scene.add(marks);
}
export function puff(x, y, z, o) { const p = P[head]; Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, r: .5, gr: 1, c: [.5, .5, .5], a: .5, life: 1, max: 1 }, o); p.max = p.life; head = (head + 1) % N; }
const SN = 420, DN = 46, SP = Array.from({ length: SN }, () => ({ life: 0 })), DP = Array.from({ length: DN }, () => ({ life: 0 })); let streaks, sA, sV, debris, sh = 0, dh = 0;
const streak = (x, y, z, vx, vy, vz, life) => { Object.assign(SP[sh], { x, y, z, vx, vy, vz, life, max: life }); sh = (sh + 1) % SN; };
const r = (a = 1) => (Math.random() - .5) * 2 * a;
export const smoke = (x, y, z, k = 0) => puff(x + r(.2), y, z + r(.2), { vx: r(.4), vz: r(.4), vy: 1.6, r: .5, gr: 1.4, c: k ? [.03, .03, .03] : [.35, .35, .35], a: .5, life: 1.6 });
export const dust = (x, y, z) => puff(x + r(.4), y + .2, z + r(.4), { vx: r(.8) + .5, vz: r(.8), vy: .7, r: .7, gr: 1.9, c: [.6, .45, .3], a: .34, life: 1.6 + Math.random() });
export const tire = (x, y, z) => puff(x, y + .15, z, { vx: r(.5), vz: r(.5), vy: .6, r: .4, gr: 1.8, c: [.75, .75, .75], a: .28, life: 1.2 });
export const spark = (x, y, z, n = 8) => { for (let i = 0; i < n; i++) streak(x, y, z, r(6), 1.5 + Math.random() * 5, r(6), .35 + Math.random() * .4); if (n > 3) flash(x, y + .4, z, 0xffa040, 14, .12); };
export const splash = (x, z, n = 14) => { for (let i = 0; i < n; i++) puff(x + r(1), .2, z + r(1), { vx: r(3), vy: 3 + Math.random() * 4, vz: r(3), g: 12, r: .35, gr: .5, c: [.75, .88, .92], a: .6, life: .9 }); };
/** Explosión: destello, bola de fuego, humo negro que sube, chispas, trozos y polvo a ras de suelo */
export function explosion(x, y, z) {
  flash(x, y + 2.2, z, 0xff8a30, 420, .7); for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, q = Math.random(); puff(x + r(.7), y + .8 + r(.5), z + r(.7), { vx: Math.sin(a) * q * 5.5, vy: 1 + Math.random() * 6.5, vz: Math.cos(a) * q * 5.5, g: -.6, r: .7 + Math.random() * .7, gr: 2.6 + Math.random() * 1.6, c: [3.5, 1.2, .25], a: 1, life: .55 + Math.random() * .75 }); }
  for (let i = 0; i < 26; i++) puff(x + r(1.2), y + 1.6 + Math.random() * 2, z + r(1.2), { vx: r(1.7), vy: 1.6 + Math.random() * 3.2, vz: r(1.7), g: -.35, r: 1.1, gr: 1.5, c: [.045, .04, .038], a: .8, life: 2.6 + Math.random() * 3 });
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; puff(x + Math.sin(a), y + .25, z + Math.cos(a), { vx: Math.sin(a) * 9, vy: .5, vz: Math.cos(a) * 9, r: .6, gr: 2.4, c: [.42, .34, .26], a: .4, life: 1.1 }); }
  for (let i = 0; i < 130; i++) { const a = Math.random() * 6.28, q = 4 + Math.random() * 13; streak(x, y + 1, z, Math.sin(a) * q, 2 + Math.random() * 12, Math.cos(a) * q, .6 + Math.random() * 1.1); }
  for (let i = 0; i < 20; i++) { const a = Math.random() * 6.28, q = 2 + Math.random() * 7; Object.assign(DP[dh], { x, y: y + 1, z, vx: Math.sin(a) * q, vy: 5 + Math.random() * 8, vz: Math.cos(a) * q, a: 0, w: 5 + Math.random() * 14, s: .5 + Math.random() * 1.7, life: 7 }); dh = (dh + 1) % DN; }
}
export const fire = (x, y, z) => { puff(x + r(.45), y, z + r(.45), { vx: r(.3), vy: 1.7 + Math.random(), vz: r(.3), r: .5, gr: .35, c: [3.2, 1, .2], a: .95, life: .5 + Math.random() * .35 }); if (Math.random() < .12) streak(x + r(.4), y + .4, z + r(.4), r(1.2), 2 + Math.random() * 3, r(1.2), .9); if (Math.random() < .3) puff(x + r(.3), y + 1.2, z + r(.3), { vx: r(.4) + .3, vy: 1.9, vz: r(.4), r: .5, gr: 1.1, c: [.05, .045, .04], a: .5, life: 2.2 }); if (Math.random() < .25) flash(x, y + 1, z, 0xff7a28, 14 + Math.random() * 16, .22); };
export function mark(x, z, h, len) { O.position.set(x, heightAt(x, z) + .03, z); O.rotation.set(0, h, 0); O.scale.set(1, 1, len); O.updateMatrix(); marks.setMatrixAt(mh, O.matrix); mh = (mh + 1) % 900; marks.instanceMatrix.needsUpdate = true; }

const cylG = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, .5, 0);
export function addMarker(x, z, r, color = 0xffc23c, h = 2.6) {
  const m = new THREE.Mesh(cylG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 } }, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform vec3 c; uniform float t; void main(){ gl_FragColor=vec4(c*1.6,(1.-y)*(1.-y)*(.55+.15*sin(t*4.-y*9.)));\n#include <colorspace_fragment>\n}' }));
  m.scale.set(r, h, r); m.position.set(x, heightAt(x, z) - .3, z); m.renderOrder = 4; group.add(m);
  const o = { x, z, r, color, m, remove() { group.remove(m); m.material.dispose(); fx.markers.delete(o); } }; fx.markers.add(o); return o;
}
export const particles = () => [pts, marks, streaks];
export function updateFx(dt, time, height, lum = 1) { pts.material.uniforms.lum.value = lum;
  pts.material.uniforms.h.value = height * .9;
  for (let i = 0; i < N; i++) { const p = P[i]; if (p.life <= 0) { col[i * 4 + 3] = 0; size[i] = 0; continue; }
    p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r = Math.max(.02, p.r + p.gr * dt);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const k = Math.max(0, p.life / p.max); col[i * 4] = p.c[0]; col[i * 4 + 1] = p.c[1]; col[i * 4 + 2] = p.c[2]; col[i * 4 + 3] = p.a * Math.min(1, k * 1.6); size[i] = p.r * 2; }
  for (const a of ['position', 'acol', 'size']) pts.geometry.attributes[a].needsUpdate = true;
  for (let i = 0; i < SN; i++) { const p = SP[i]; if (p.life <= 0) { sA.array[i * 4 + 3] = 0; continue; } p.life -= dt; p.vy -= 13 * dt; p.vx *= 1 - .8 * dt; p.vz *= 1 - .8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const h = heightAt(p.x, p.z); if (p.y < h + .03) { p.y = h + .03; p.vy = Math.abs(p.vy) * .4; } sA.array.set([p.x, p.y, p.z, Math.max(0, p.life / p.max)], i * 4); sV.array.set([p.vx, p.vy, p.vz], i * 3); }
  sA.needsUpdate = sV.needsUpdate = true;
  for (let i = 0; i < DN; i++) { const p = DP[i]; if (p.life <= 0) continue; p.life -= dt; const h = heightAt(p.x, p.z) + .06; p.vy -= 16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < h) { p.y = h; p.vy = Math.abs(p.vy) > 1.5 ? -p.vy * .32 : 0; p.vx *= .6; p.vz *= .6; p.w *= .55; } else if (p.life > 5.6 && Math.random() < .35) puff(p.x, p.y, p.z, { r: .12, gr: .7, c: [.06, .05, .05], a: .45, life: .9 });
    p.a += p.w * dt; O.position.set(p.x, p.y, p.z); O.rotation.set(p.a, p.a * .7, i); O.scale.setScalar(p.s * clamp(p.life, 0, 1)); O.updateMatrix(); debris.setMatrixAt(i, O.matrix); debris.instanceMatrix.needsUpdate = true; }
  O.rotation.set(0, 0, 0); O.scale.setScalar(1);
  for (const m of fx.markers) m.m.material.uniforms.t.value = time;
}
