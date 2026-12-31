// Cielo, sol, luna, mar, camanchaca y paso del día
import * as THREE from 'three';
import { SOMBRA, MINIMO } from './movil.js';
import { clamp, lerp, seaDepth } from './world.js';
import { U } from './surface.js';

const C = h => new THREE.Color(h);
//        hora  cenit      horizonte  sol        int   ambiente
const KEYS = [
  [0,    C(0x050a18), C(0x101a2e), C(0x7f9cd8), .45, .5],
  [5.5,  C(0x0b1430), C(0x2a2c44), C(0x7f9cd8), .4,  .5],
  [6.8,  C(0x3a5a94), C(0xf0a272), C(0xffa060), 1.6, .95],
  [8.5,  C(0x3b7fd0), C(0xd8cfc0), C(0xffe0b8), 3.0, 1.5],
  [13,   C(0x2a74cc), C(0xb9d3e6), C(0xfff2de), 3.6, 1.7],
  [17.5, C(0x3a72b8), C(0xe2c9a4), C(0xffd8a0), 3.1, 1.5],
  [19.6, C(0x3c3f78), C(0xff8a4c), C(0xff8848), 1.9, 1.0],
  [20.8, C(0x141c40), C(0x5a3b54), C(0x8a88c0), .5,  .6],
  [24,   C(0x050a18), C(0x101a2e), C(0x7f9cd8), .45, .5],
];
export const sky = { hour: 9.5, night: 0, gold: 0, fog: 0, fogTarget: 0, rain: 0, rainTarget: 0, wet: 0, sunDir: new THREE.Vector3(), rate: 1 / 60 };

export const zen = new THREE.Color(), hor = new THREE.Color(), sunC = new THREE.Color(), mist = C(0xb8b4ac), tmp = new THREE.Color();
export let dome, sea, sun, hemi, scene;
export function initSky(s) {
  scene = s; s.fog = new THREE.FogExp2(0xffffff, .0002);
  hemi = new THREE.HemisphereLight(0xffffff, 0x9a7a58, 1.5); s.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(SOMBRA.lejos, SOMBRA.lejos); sun.shadow.bias = MINIMO ? -.0007 : -.0002; sun.shadow.normalBias = MINIMO ? .35 : .12; // sombra general; la de cerca está en cinefx.js
  Object.assign(sun.shadow.camera, { left: -SOMBRA.radio, right: SOMBRA.radio, top: SOMBRA.radio, bottom: -SOMBRA.radio, near: 10, far: 900 });
  s.add(sun, sun.target);
  dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zen: { value: zen }, hor: { value: hor }, sunC: { value: sunC }, dir: { value: sky.sunDir }, night: { value: 0 }, mistA: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 zen,hor,sunC,dir; uniform float night,mistA,time;
      float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
      float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
      void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(hor,zen,pow(y,.45));
        float s=max(dot(n,normalize(dir)),0.); c+=sunC*(pow(s,900.)*mix(6.,1.6,night)+pow(s,12.)*.22*(1.-night));
        vec2 q=n.xz/(n.y+.12)*1.4+time*.004; float cl=smoothstep(.5,.95,n2(q)*.55+n2(q*2.7)*.3+n2(q*6.)*.15); c=mix(c,mix(hor,sunC,.35)*1.05,cl*.55*smoothstep(.02,.2,n.y)*(1.-night*.8));
        vec3 g=floor(n*420.); c+=step(.9988,h(g))*night*(1.-min(1.,mistA*2.))*smoothstep(.05,.3,n.y)*.8; c=mix(c,hor,mistA); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.frustumCulled = false; dome.renderOrder = -10; s.add(dome);
  sea = new THREE.Mesh(new THREE.PlaneGeometry(18000, 9000).rotateX(-Math.PI / 2).translate(-200, .12, -5100), new THREE.ShaderMaterial({
    uniforms: { zen: { value: zen }, hor: { value: hor }, sunC: { value: sunC }, dir: { value: sky.sunDir }, t: { value: 0 }, fogD: { value: 0 }, lum: { value: 1 }, fx: { value: 1 }, refl: { value: 0 }, tRefl: { value: null }, mir: { value: new THREE.Matrix4() }, tD: { value: seaDepth.tex }, box: { value: seaDepth.box } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; uniform vec3 zen,hor,sunC,dir; uniform float t,fogD,lum,fx,refl; uniform sampler2D tRefl,tD; uniform mat4 mir; uniform vec4 box;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      // cada capa va girada, para que no se note la cuadrícula del ruido
      const mat2 A = mat2(.8, .6, -.6, .8), B = mat2(.28, .96, -.96, .28), C = mat2(-.6, .8, -.8, -.6);
      float wv(vec2 p){ return ns(A*p*.09 + vec2(0., t*.12))*1.5 + ns(B*p*.21 + vec2(t*.17, -t*.1))*.6 + ns(C*p*.43 + vec2(t*.22, t*.3))*.45 + ns(A*p*1.1 - vec2(t*.5, -t*.4))*.24 + ns(B*p*2.9 + t*.9)*.08; }
      // cáusticas: red de luz que las olas dibujan en el fondo
      float cell(vec2 q){ vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h2(i + g), h2(i + g + 17.3)); o = .5 + .42 * sin(t * 1.1 + 6.28 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
      float net(vec2 q){ q += .9 * vec2(ns(q * .8 + t * .3), ns(q * .8 - t * .25 + 9.)) + .25 * vec2(ns(q * 2.7 - t * .4), ns(q * 2.7 + t * .5 + 5.)); return pow(1. - smoothstep(0., .22, cell(q * .75)), 2.) * .7 + pow(1. - smoothstep(0., .3, cell(q * 1.25 + 4.)), 2.) * .45; }
      void main(){ vec2 p = w.xz; vec3 V = cameraPosition - w; float L = length(V); V /= L; float e = .25 + L * .004;
        float a = wv(p); vec3 n = normalize(vec3((a - wv(p + vec2(e, 0.))) / e * .55, 1., (a - wv(p + vec2(0., e))) / e * .55)); n = normalize(mix(n, vec3(0, 1, 0), clamp(L / 500., 0., .8)));
        float dp = texture2D(tD, (p - box.xy) / box.zw).r, nv = max(dot(n, V), 0.), f = .03 + .85 * pow(1. - nv, 4.);
        vec3 r = reflect(-V, n), rc = mix(hor, zen, pow(max(r.y, 0.), .45)); float hit = 0.;
        vec3 c = mix(vec3(.06, .27, .29), vec3(.004, .05, .085), sqrt(clamp(dp / 11., 0., 1.))); c = mix(vec3(.3, .25, .17), c, smoothstep(-.1, 1.5, dp)) * lum;
        if (refl > .01) { vec4 m = mir * vec4(w, 1.); vec2 q = m.xy / m.w + n.xz * vec2(.05, .09) * min(1., 14. / L + .25); vec4 s = texture2D(tRefl, clamp(q, .002, .998)); rc = rc * (1. - refl * s.a) + min(s.rgb, vec3(6.)) * refl; hit = refl * s.a; }
        if (fx > .5 && L < 90. && dp < 7.) { vec2 b = p - V.xz / max(V.y, .25) * max(dp, 0.) * .7; c += (sunC * .4 + .15) * net(b) * smoothstep(.02, .35, dp) * smoothstep(6., .8, dp) * (1. - smoothstep(18., 90., L)) * lum * .4; }
        c = mix(c, rc, max(f, hit * (.1 + .45 * pow(1. - nv, 2.))));
        c += sunC * pow(max(dot(r, normalize(dir)), 0.), 220.) * 2.5;
        // espuma: olas que llegan y borde del agua
        float k = dp + (ns(p * .12) - .5) * .5, run = fract(dp * .42 + t * .085 + ns(p * .02) * .7), far = 1. - smoothstep(250., 900., L);
        float foam = smoothstep(.72, .97, run) * smoothstep(3.6, .8, dp) * smoothstep(.35, .75, ns(A*p * .7 + t * .15) * .6 + ns(B*p * 2.3 - t * .3) * .4);
        foam = max(foam, smoothstep(.4, 0., abs(k - .1 - .15 * sin(t * .55 + p.x * .03))) * smoothstep(.25, .62, ns(p * 1.7 + vec2(0., t * .25))));
        c = mix(c, vec3(.8, .84, .86) * lum, foam * .85 * far);
        c = mix(c, hor, 1. - exp(-fogD * fogD * L * L)); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  s.add(sea);
}
export function updateSky(dt, focus, cam) {
  sky.hour = (sky.hour + dt * sky.rate) % 24;
  let i = 0; while (KEYS[i + 1][0] <= sky.hour) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (sky.hour - a[0]) / (b[0] - a[0]);
  sky.fog = lerp(sky.fog, sky.fogTarget, 1 - Math.exp(-dt * .25));
  sky.night = clamp(sky.hour < 12 ? (6.9 - sky.hour) / 1 : (sky.hour - 19.5) / 1, 0, 1);
  zen.copy(a[1]).lerp(b[1], t); hor.copy(a[2]).lerp(b[2], t); sunC.copy(a[3]).lerp(b[3], t);
  tmp.copy(mist).multiplyScalar(lerp(.9, .09, sky.night)); hor.lerp(tmp, sky.fog * .85); zen.lerp(tmp, sky.fog * .8);
  sky.rain = lerp(sky.rain, sky.rainTarget, 1 - Math.exp(-dt * .35)); sky.wet = clamp(sky.wet + dt * (sky.rain > .08 ? .09 * sky.rain : -.007), 0, 1);
  const rn = sky.rain, ov = lerp(1, .1, sky.night); hor.lerp(tmp.setRGB(.30 * ov + .012 * sky.night, .34 * ov + .014 * sky.night, .40 * ov + .05 * sky.night), rn * .85); zen.lerp(tmp.multiplyScalar(.62), rn * .9);
  const isSun = sky.hour > 6.1 && sky.hour < 20.2, p = isSun ? (sky.hour - 6.1) / 14.1 : ((sky.hour + 24 - 20.2) % 24) / 9.9, ang = p * Math.PI;
  sky.sunDir.set(Math.cos(ang), Math.sin(ang) * .95 + .07, -.42).normalize(); // el sol pasa por el norte
  sky.gold = clamp(1.25 - sky.sunDir.y * 2, 0, 1) * (1 - sky.night) * (1 - rn); // 1 con el sol bajo
  sun.color.copy(sunC); sun.intensity = lerp(a[4], b[4], t) * (1 - sky.fog * .75) * (1 - rn * .8) * clamp(sky.sunDir.y * 9, .15, 1);
  hemi.color.copy(hor).lerp(C2, .45); hemi.intensity = lerp(a[5], b[5], t) * (1 + sky.night * ((MINIMO ? 1.1 : .6) + sky.rain * .5)); // sin faroles que alumbren, la noche parte más clara
  const step = 2 * SOMBRA.radio / SOMBRA.lejos * 4, fx = Math.round(focus.x / step) * step, fz = Math.round(focus.z / step) * step;
  sun.target.position.set(fx, focus.y, fz); sun.position.copy(sun.target.position).addScaledVector(sky.sunDir, 450);
  scene.fog.color.copy(hor); scene.fog.density = lerp(.00016, .0135, sky.fog) + rn * .0028;
  dome.position.copy(cam.position); const u = dome.material.uniforms; u.night.value = sky.night; u.mistA.value = Math.max(sky.fog, rn * .55); u.time.value += dt;
  U.uT.value += dt; U.uWet.value = sky.wet; U.uRain.value = rn; U.uDark.value = sky.night; U.uZen.value.copy(zen); U.uHor.value.copy(hor); U.uSun.value.copy(sky.sunDir); U.uSunC.value.copy(sunC).multiplyScalar(1 - Math.max(rn, sky.fog));
  const w = sea.material.uniforms; w.t.value += dt; w.fogD.value = scene.fog.density; w.lum.value = lerp(1, .12, sky.night);
}
const C2 = C(0xffffff);

/** Reflejo del cielo para la pintura de los autos; se rehace cuando el sol ya se movió */
let pm, env, es, was = new THREE.Vector4(9, 9, 9, 9), now = new THREE.Vector4();
export function skyEnv(renderer, mats) {
  now.set(sky.sunDir.x, sky.sunDir.y, sky.sunDir.z, sky.fog + sky.night + sky.rain); if (now.sub(was).length() < .1) return; was.add(now);
  if (!pm) { pm = new THREE.PMREMGenerator(renderer); es = new THREE.Scene(); const d = new THREE.Mesh(dome.geometry, dome.material); d.scale.setScalar(.01); es.add(d, new THREE.Mesh(new THREE.CircleGeometry(80, 24).rotateX(-Math.PI / 2).translate(0, -4, 0), new THREE.MeshBasicMaterial({ color: 0x5a4a38 }))); }
  es.children[1].material.color.set(0x5a4a38).multiplyScalar(lerp(1, .08, sky.night)); const o = env; env = pm.fromScene(es, .01, .1, 1000); for (const m of mats) { m.envMap = env.texture; m.envMapIntensity = .7; if (!o) m.needsUpdate = true; } o?.dispose();
}
