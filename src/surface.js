// Materiales con relieve y desgaste calculados en el sombreador: estuco, zinc, madera, vidrio con interior y suelo mojado
import * as THREE from 'three';
import { MINIMO } from './equipo.js';

/** Valores que comparten todos los materiales y efectos */
export const U = {
  uWet: { value: 0 }, uRain: { value: 0 }, uT: { value: 0 }, uDet: { value: 1 }, uDark: { value: 0 },
  uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
};
export const NOISE = MINIMO ? /* glsl */`
  float gh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
  float gn(vec2 p){ return .5; }
  float puddle(vec2 p){ return 0.; }` : /* glsl */`
  float gh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
  float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + 1.), f.x), f.y); }
  float puddle(vec2 p){ return smoothstep(.565, .64, gn(p * .13 + 7.) * .62 + gn(p * .41) * .38); }`;
const HEAD = /* glsl */`
  uniform float uWet, uRain, uT, uDet, uDark; uniform vec3 uZen, uHor, uSunC, uSun; varying vec3 vW, vNw;
  ${NOISE}
  // inclina la normal según un relieve en metros
  vec3 relief(vec3 n, float h, float f){ ${MINIMO ? 'return n;' : ''} vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, n), r2 = cross(n, a); float d = dot(a, r1) * f; return normalize(abs(d) * n - sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }
  vec3 skyIn(vec3 r){ return r.y > 0. ? mix(uHor, uZen, pow(r.y, .45)) : mix(uHor * .55, uHor * vec3(.3, .25, .2), min(1., -r.y * 3.)); }
  // Vidrio: refleja el cielo y deja ver una pieza por dentro, con profundidad. lit: luz encendida
  vec3 glass(vec2 q, vec3 N, vec3 T, float lit, out vec3 glow){
    vec3 V = normalize(vW - cameraPosition), r = reflect(V, N); float f = .05 + .95 * pow(1. - abs(dot(V, N)), 5.);
    ${MINIMO ? 'glow = vec3(1., .62, .28) * lit * (.18 + .3 * gh(floor(q / vec2(3.1, 2.75)) + 3.7)); return uHor * .02 + skyIn(r) * f * 1.15 + vec3(.012, .016, .02) * (1. - uDark);' : ''}
    vec2 S = vec2(3.1, 2.75), c = floor(q / S), l = q - c * S; vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), .02)); float rnd = gh(c + 3.7), rn2 = gh(c + 41.3);
    vec3 k = vec3(d.x > 0. ? (S.x - l.x) / d.x : -l.x / min(d.x, -1e-4), d.y > 0. ? (S.y - l.y) / max(d.y, 1e-4) : -l.y / min(d.y, -1e-4), 3.4 / d.z); float m = min(k.x, min(k.y, k.z)); vec3 h = vec3(l, 0.) + d * m;
    vec3 w = mix(vec3(.62, .5, .36), vec3(.42, .55, .52), rnd), in3 = m == k.y ? (d.y > 0. ? vec3(.7) : vec3(.3, .17, .09)) : m == k.z ? w * (1. - .45 * step(abs(h.x - .9 - rn2), .5) * step(h.y, 1.9)) : w * .75;
    in3 *= .45 + .55 * exp(-length(h - vec3(1.55, 2.3, 1.7)) * .55);
    float cu = step(.45, rn2) * smoothstep(.02, .0, abs(l.x - 1.55) - 1.55 * (.35 + .5 * rnd)); float cur = (1. - cu) * step(.35, rnd); in3 = mix(in3, vec3(.72, .62, .48) * (.62 + .25 * sin(q.x * 46.)), cur);
    vec3 warm = mix(vec3(1., .62, .28), vec3(.75, .86, 1.), step(.82, rn2)); glow = in3 * warm * lit * (.55 + .7 * rnd);
    float sg = pow(max(dot(r, normalize(uSun)), 0.), 500.);
    return in3 * .07 * (uHor + .02) * (1. - f) + skyIn(r) * f * 1.15 + uSunC * sg * 5. * (1. - uDark);
  }`;
const VERT = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNw;\n#ifdef PIEZA\nattribute vec2 sf; varying vec2 vSf; varying vec3 vO;\n#endif')
  .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 q = vec4(position, 1.); vec3 m = objectNormal;
  #ifdef PIEZA
    vSf = sf; vO = position;
  #endif
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; m = mat3(instanceMatrix) * m;
  #endif
    vW = (modelMatrix * q).xyz; vNw = mat3(modelMatrix) * m; }`);
const put = (s, a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('surface: falta ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
const patch = (mat, key, fn, defs) => { mat.defines = { ...mat.defines, ...defs }; mat.customProgramCacheKey = () => key; mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = VERT(s.vertexShader); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef PIEZA\nvarying vec2 vSf; varying vec3 vO;\n#endif'); put(s, 'void main() {', HEAD + '\nvoid main() {'); fn(s); }; return mat; };
const FRAME = 'vec3 wN = normalize(vNw), wT = abs(wN.y) > .95 ? vec3(1, 0, 0) : normalize(vec3(wN.z, 0., -wN.x)); vec2 q = abs(wN.y) > .95 ? vW.xz : vec2(dot(vW, wT), vW.y); float dist = length(cameraPosition - vW), nk = exp(-dist * .045) * uDet, mk = exp(-dist * .012) * uDet, rel = 0.;';

/** Estuco con manchas, grietas y trozos caídos que muestran el ladrillo */
const STUCCO = /* glsl */`
  { float big = gn(q * .35), md = gn(q * 1.7 + 5.), fi = gn(q * 26.), drip = gn(vec2(q.x * 3.4, q.y * .22)) * gn(vec2(q.x * 11., q.y * .5));
    diffuseColor.rgb *= 1. + (big - .5) * .26 * uDet + (md - .5) * .14 * mk + (fi - .5) * .16 * nk;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.52, .46, .4), smoothstep(.3, .62, drip) * .6 * uDet);
    float cr = abs(gn(q * 1.3 + 11.) + gn(q * 5.) * .22 + gn(q * 14.) * .07 - .63); cr = smoothstep(.012, .0, cr) * smoothstep(.5, .6, gn(q * .3 + 3.)) * smoothstep(.45, .6, gn(q * 1.1 + 29.)) * mk; diffuseColor.rgb *= 1. - .55 * cr;
    float pe = smoothstep(.752, .767, gn(q * .62 + 19.) * .72 + gn(q * 3.1) * .28 + .1 * exp(-BASE * 1.1)) * uDet; vec2 b = q / vec2(.29, .09); b.x += .5 * mod(floor(b.y), 2.); vec2 bf = abs(fract(b) - .5); float jt = smoothstep(.43, .47, max(bf.x, bf.y * 1.06 + .0)), id = gh(floor(b));
    vec3 br = mix(vec3(.36, .13, .07), vec3(.46, .22, .12), id) * (.8 + .4 * fi); diffuseColor.rgb = mix(diffuseColor.rgb, mix(br, vec3(.4, .36, .3), jt * mk), pe);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .26, .17), .55 * exp(-max(BASE, 0.) * 2.6) * (.6 + .6 * md) * uDet);
    rel += fi * .0025 * nk + gn(q * 7.) * .003 * nk - pe * (.014 + jt * .008) * mk - cr * .008; }`;
const WETWALL = 'diffuseColor.rgb *= 1. - uWet * (wN.y > .7 ? .42 : .24);';

/** Piezas del Builder. Atributo sf: (material, altura sobre la base) */
export function pieces(mat, { glass = false, local = false } = {}) {
  return patch(mat, 'pieza' + glass + local, s => {
    put(s, '#include <color_fragment>', `#include <color_fragment>\n${FRAME}\n#define BASE vSf.y\n${local ? 'q = abs(wN.y) > .95 ? vO.xz : vec2(vO.x + vO.z, vO.y);' : ''} int K = int(vSf.x + .5); vec3 gl3 = vec3(0.), gE = vec3(0.);
      ${glass ? 'K = 3;' : `
      if (K == 1) ${STUCCO}
      else if (K == 2) { // zinc acanalado con óxido
        float u = q.x / .11, ox = smoothstep(.5, .78, gn(q * vec2(.9, .35)) * .6 + gn(q * vec2(4., 1.1)) * .4), jn = smoothstep(.485, .5, abs(fract(q.x / .84) - .5)); rel += sin(u * 6.2832) * .011 * exp(-dist * .03) * uDet;
        diffuseColor.rgb *= 1. + .12 * sin(u * 6.2832 + 1.) * mk - .3 * jn * mk; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .12, .05) * (.7 + .7 * gn(q * 14.)), ox * .72 * uDet); }
      else if (K == 4) { float u = q.x / .15, e = smoothstep(.44, .5, abs(fract(u) - .5)); diffuseColor.rgb *= (.82 + .3 * gh(vec2(floor(u), 3.))) * (1. + (gn(vec2(q.x * 60., q.y * 2.5)) - .5) * .35 * nk) * (1. - .5 * e * mk); rel -= e * .008 * mk; }
      else if (K == 5) { diffuseColor.rgb *= 1. + (gn(q * .8) - .5) * .3 * uDet + (gn(q * 21.) - .5) * .2 * nk; rel += gn(q * 24.) * .003 * nk; }
      else if (K == 0) { float a = gn(q * 1.1), b = gn(q * 19.); diffuseColor.rgb *= 1. + (a - .5) * .2 * uDet + (b - .5) * .12 * nk; if (abs(wN.y) < .5) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .48, .42), smoothstep(.36, .7, gn(vec2(q.x * 3.4, q.y * .25)) * gn(vec2(q.x * 9., q.y * .6)) + .04) * .55 * uDet); rel += b * .0018 * nk; }`}
      if (K == 3) { gl3 = glass(vec2(q.x, ${local ? 'vO.y' : 'BASE'}), wN, wT, ${glass ? '1.' : '0.'}, gE); diffuseColor.rgb = vec3(.012); } else { ${WETWALL} }`);
    put(s, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rel != 0.) normal = relief(normal, rel, faceDirection);');
    put(s, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glass ? 'totalEmissiveRadiance = gE * emissive * 1.5;' : ''} totalEmissiveRadiance += gl3;`);
  }, { PIEZA: 1 });
}

/** Bloques del modelo de la ciudad: la textura marca dónde van las ventanas */
export function facades(mat) {
  return patch(mat, 'fachadas', s => {
    put(s, '#include <map_fragment>', 'vec4 mT = texture2D(map, vMapUv);');
    put(s, '#include <color_fragment>', `#include <color_fragment>\n${FRAME}\n#define BASE 9.\n vec3 gl3 = vec3(0.), gE = vec3(0.); vec2 cid = floor(vMapUv); float rnd = fract(sin(dot(cid, vec2(12.99, 78.23)) + floor(vColor.r * 97.0)) * 43758.5);
      ${STUCCO} ${WETWALL}
      float gw = smoothstep(.16, .1, mT.r), fr = smoothstep(.1, .18, mT.r) * smoothstep(.62, .5, mT.r) * mk; diffuseColor.rgb = mix(diffuseColor.rgb * mT.rgb, vec3(.5, .48, .43), fr); rel += mT.r * .03 * mk;
      if (gw > .01) { gl3 = glass(vec2(q.x, q.y), wN, wT, step(.55, rnd) * uDark, gE); gl3 = (gl3 + gE * 1.1) * gw; }`);
    put(s, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rel != 0. && gw < .5) normal = relief(normal, rel, faceDirection);');
    put(s, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gl3;');
  });
}

/** Suelo: arena, veredas y asfalto gastado; con lluvia se oscurece y junta agua */
export function ground(mat, kind) {
  return patch(mat, 'suelo' + kind, s => {
    put(s, '#include <color_fragment>', `#include <color_fragment>
      float rel = 0.; { vec2 p = vW.xz; float dist = length(cameraPosition - vW), nk = exp(-dist * .03), mk = exp(-dist * .012), big = gn(p * .045) * .6 + gn(p * .17) * .4, mid = gn(p * 1.1), fine = gn(p * 9.) * .5 + gn(p * 23.) * .5;
      ${kind === 1 ? `diffuseColor.rgb *= 1. + (big - .5) * .34 + (mid - .5) * .2 * exp(-dist * .008) + (fine - .5) * .5 * nk; float st = smoothstep(.86, .9, gn(p * 6.3)) * nk * step(diffuseColor.g, diffuseColor.r); diffuseColor.rgb *= 1. - st * .3; rel += (fine * .02 + st * .03 + gn(p * vec2(2.2, 5.)) * .03) * nk * uDet;`
      : kind === 4 ? `
        float ag = gn(p * 46.) * nk, patchy = smoothstep(.62, .64, gn(p * .09 + 31.) * .8 + gn(p * .5) * .2), oil = smoothstep(.72, .86, gn(p * .37 + 13.)) * smoothstep(.3, .8, gn(p * 1.9));
        diffuseColor.rgb = diffuseColor.rgb * (1.3 + (big - .5) * .8 + (fine - .5) * .7 * nk + (ag - .5 * nk) * .7) + vec3(.03, .02, .012) * smoothstep(.45, .9, big + mid * .15);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .64, .68), patchy * uDet); diffuseColor.rgb *= 1. - .45 * oil * uDet;
        vec2 w = p + vec2(gn(p * .8), gn(p * .8 + 9.)) * 1.4 + vec2(gn(p * 5.), gn(p * 5. + 9.)) * .22; float c1 = abs(gn(w * .55) - .5), c2 = abs(gn(w * 1.9 + 4.) - .5), cz = smoothstep(.45, .6, gn(p * .11 + 3.)) * smoothstep(.42, .58, gn(p * .63 + 23.)) * (.35 + .65 * gn(p * 7.));
        float cr = max(smoothstep(.008, .0, c1), smoothstep(.02, .0, c2) * smoothstep(.6, .75, gn(p * .21 + 17.))) * cz * mk * uDet; diffuseColor.rgb *= 1. - .5 * cr; { vec2 a = p - vec2(-920.2, -961.3), b = vec2(15.8, 102.2), c = p - vec2(-930.1, -855.9), d = vec2(91., -13.5); float r = min(length(a - b * clamp(dot(a, b) / dot(b, b), 0., 1.)), length(c - d * clamp(dot(c, d) / dot(d, d), 0., 1.))); vec2 e = p - vec2(-357., -955.), f = vec2(34., 240.); r = min(r, length(e - f * clamp(dot(e, f) / dot(f, f), 0., 1.)) * .8 - 4.); // pasaje Lord Cochrane y San Martín: asfalto viejo, gris claro
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .9 + vec3(.088, .08, .07) * (.8 + .5 * big), 1. - smoothstep(9., 48., r)); } rel += ag * .004 * uDet + fine * .004 * nk * uDet - cr * .012;`
      : kind === 3 ? `vec2 c = p / 1.2, g = abs(fract(c) - .5); float j = smoothstep(.47, .5, max(g.x, g.y)), id = gh(floor(c)), br = step(.93, id) * smoothstep(.03, .0, abs(gn(p * 1.4) - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .23, .18), .58) * (1. + (big - .5) * .4 + (fine - .5) * .4 * nk + (id - .5) * .22) * (1. - .45 * j * exp(-dist * .02)) * (1. - .5 * br * mk);
        diffuseColor.rgb *= 1. - .3 * smoothstep(.6, .8, gn(p * .8 + 5.)) * uDet; rel += (fine * .004 + id * .006 - j * .012 - br * .008) * nk * uDet;`
      : 'diffuseColor.rgb *= 1. + (big - .5) * .3 + (fine - .5) * .35 * nk; rel += fine * .006 * nk * uDet;'}
      diffuseColor.rgb *= 1. - uWet * ${kind === 1 ? '.38' : '(.45 + .3 * puddle(p))'}; rel *= 1. - uWet * ${kind === 1 ? '.3' : '.8 * puddle(p)'}; }`);
    put(s, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rel != 0.) normal = relief(normal, rel, faceDirection);');
  }, { SUELO: 1 });
}

/** Pliegues y trama de la ropa */
export function cloth(mat) {
  return patch(mat, 'ropa', s => {
    s.vertexShader = s.vertexShader.replace('varying vec3 vW, vNw;', 'varying vec3 vW, vNw, vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    put(s, 'void main() {', 'varying vec3 vP;\nvoid main() {');
    put(s, '#include <color_fragment>', '#include <color_fragment>\nfloat rel = 0.; { float d = exp(-length(cameraPosition - vW) * .12) * uDet; vec2 p = vec2(atan(vP.z, vP.x) * .12, vP.y); float f = gn(vec2(p.x * 26., p.y * 9. + p.x * 30.)), w = gn(p * 190.); float weave = sin(p.x*720.)*sin(p.y*670.); float fade = gn(p*12.); rel = (f * .009 + w * .00045 + weave*.00011) * d; diffuseColor.rgb *= 1. + ((f - .5) * .26 + (w - .5) * .10 + weave*.055 + (fade-.5)*.14) * d; diffuseColor.rgb *= 1. - .3 * uWet; }');
    put(s, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rel != 0.) normal = relief(normal, rel, faceDirection);');
  });
}

/** Pintura de autos: polvo abajo, gotas con lluvia. sf.x = 3 es vidrio, 6 es goma */
export function carPaint(mat) {
  return patch(mat, 'auto', s => {
    put(s, '#include <color_fragment>', `#include <color_fragment>
      int K = int(vSf.x + .5); float cd = length(cameraPosition - vW), ck = exp(-cd * .06) * uDet; vec2 q = vec2(vO.z, vO.y + vO.x * .3); float du = K == 3 ? 0. : (K == 6 ? .5 : 1.) * smoothstep(.75, .22, vO.y + gn(q * 3.) * .3) * .55 * uDet * (1. - uWet * .7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .24, .16), du);
      vec2 g = vec2(vO.z + vO.x, abs(vNw.y) > .6 ? vO.x : vO.y) * 34., gi = floor(g), gf = fract(g) - .5; vec2 o = vec2(gh(gi), gh(gi + 7.)) - .5; float flakes = gn(q*380.)-.5; diffuseColor.rgb *= 1.+flakes*.065*ck; float dr = smoothstep(.3, .05, length(gf - o * .5)) * step(.5, gh(gi + 3.)) * uWet * ck, rel = dr * .004;`);
    put(s, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = K == 3 ? .04 : K == 6 ? .9 : mix(roughnessFactor, .85, du); roughnessFactor = mix(roughnessFactor, roughnessFactor * .45, uWet);');
    put(s, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rel != 0.) normal = relief(normal, rel, faceDirection);');
  }, { PIEZA: 1 });
}

// Microrelieve de piel a escala local; se atenúa en la distancia para no crear parpadeo.
export function skinSurface(mat){
 return patch(mat,'piel3',s=>{
  s.vertexShader=s.vertexShader.replace('varying vec3 vW, vNw;','varying vec3 vW, vNw, vSkin;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSkin = position;');
  put(s,'void main() {','varying vec3 vSkin;\nvoid main() {');
  put(s,'#include <color_fragment>',`#include <color_fragment>
  float skFade=exp(-length(cameraPosition-vW)*1.15)*uDet;
  vec2 skP=vec2(atan(vSkin.z,vSkin.x)*.12,vSkin.y);
  float skGrain=gn(skP*820.), skPore=gn(skP*185.);
  diffuseColor.rgb *= 1.+skFade*((skGrain-.5)*.075+(skPore-.5)*.035);
  float skRel=(skGrain-.5)*.00014*skFade;`);
  put(s,'#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(skPore-.5)*.12*skFade,.46,.9);');
  put(s,'#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(abs(skRel)>0.)normal=relief(normal,skRel,faceDirection);');
 });
}
