import * as THREE from 'three';
import { sky, sun, hor } from './sky.js';
import { clamp } from './world.js';
import { U, NOISE } from './surface.js';
import { lights, N } from './lights.js';
import { LIGERO, MINIMO, SOMBRA, turnoSombra, finSombra } from './movil.js';

// Efectos traídos del recorrido 3D de Kelar: luz de borde, sombras que se difuminan con la distancia,
// sombra de detalle cerca de la cámara, niebla con rayos de sol y reflejo del mar.

// ---------- Sombras suaves ----------
// shadowRadius > 90 activa el modo suave; lo que excede de 100 son los téxeles por metro del mapa de sombras.
// El sol (luz 0) usa la sombra de detalle (luz 1) donde esta llega, y la general en el resto.
const DEPTH = 890; // metros entre el plano cercano y el lejano de la cámara de sombras (10 a 900)
const swap = (k, a, b) => { const s = THREE.ShaderChunk[k]; if (!s.includes(a)) throw new Error('fx: cambió ' + k); THREE.ShaderChunk[k] = s.replace(a, b); };
swap('shadowmap_pars_fragment', 'float getShadow( sampler2DShadow shadowMap,', /* glsl */`
  float softShadow( sampler2DShadow m, vec2 size, float tpm, vec3 c ) {
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, uv = tpm / size.x, pen = 0.;
    vec4 dz = vec4( .5, 2.5, 9., 28. ), dw = vec4( 1.5, 4., 12., 25. );
    for ( int k = 0; k < 4; k ++ ) {
      float r = ( .04 + dz[ k ] * .022 ) * uv, f = 0.;
      for ( int j = 0; j < 3; j ++ ) f += 1. - texture( m, vec3( c.xy + vogelDiskSample( j, 3, phi + float( k ) ) * r, c.z - dz[ k ] / ${DEPTH}. ) );
      pen += f / 3. * dw[ k ];
    }
    float R = max( ( .025 + pen * .022 ) * uv, 1.2 / size.x ), s = 0.;
    for ( int j = 0; j < 12; j ++ ) s += texture( m, vec3( c.xy + vogelDiskSample( j, 12, phi ) * R, c.z ) );
    return s / 12.;
  }
  float getShadow( sampler2DShadow shadowMap,`);
swap('shadowmap_pars_fragment', 'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;', MINIMO ? 'return mix( 1., texture( shadowMap, shadowCoord.xyz ), shadowIntensity ); vec2 texelSize = vec2( 1.0 ) / shadowMapSize;' : `if ( shadowRadius > 90. ) return mix( 1., softShadow( shadowMap, shadowMapSize, shadowRadius - 100., shadowCoord.xyz ), shadowIntensity );
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;`);
swap('lights_pars_begin', 'uniform bool receiveShadow;', 'uniform bool receiveShadow;\nfloat gSun = 1.; // cuánto sol llega a este punto (lo usan la luz de borde y la luz a contraluz)');
const DL = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
swap('lights_fragment_begin', DL, `
		#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
		if ( receiveShadow ) {
			vec3 nc = vDirectionalShadowCoord[ 1 ].xyz;
			float nk = smoothstep( .5, .46, max( abs( nc.x - .5 ), abs( nc.y - .5 ) ) ), sN = 1., sF = 1.;
			if ( nk > 0. ) sN = getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1., directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
			${LIGERO ? '' : 'if ( nk < 1. )'} sF = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, 1., directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
			gSun = ${LIGERO ? 'sF * mix( 1., sN, nk )' : 'mix( sF, sN, nk )'};
			directLight.color *= gSun;
		}
		#else
		${DL}
		#endif`);

// Luz de borde: el contorno se enciende cuando el sol queda detrás. HOJA (árboles y banderas): la luz los atraviesa. SUELO queda fuera
THREE.ShaderChunk.opaque_fragment = /* glsl */`
#if ( defined( LAMBERT ) || defined( STANDARD ) ) && NUM_DIR_LIGHTS > 0 && ! defined( SUELO )
{
  vec3 eV = normalize( vViewPosition ), eL = directionalLights[ 0 ].direction, eC = directionalLights[ 0 ].color;
#ifdef HOJA
  outgoingLight += diffuseColor.rgb * eC * max( - dot( normal, eL ), 0. ) * ( .05 + .3 * pow( max( dot( eV, - eL ), 0. ), 3. ) );
#else
  float eF = pow( 1. - clamp( dot( normal, eV ), 0., 1. ), 4. ), eK = pow( clamp( dot( eV, - eL ) * .5 + .5, 0., 1. ), 3. );
  outgoingLight += eC * eF * ( .008 + .11 * eK * mix( .25, 1., gSun ) );
#endif
}
#endif
` + THREE.ShaderChunk.opaque_fragment;

const NEAR = 55; // la sombra de detalle cubre 110 × 110 m
export class SunShadows {
  constructor(scene, sun) {
    this.sun = sun; this.n = 0;
    const l = this.near = new THREE.DirectionalLight(0xffffff, 0); // no alumbra: solo aporta su mapa de sombras
    l.castShadow = true; l.visible = false;
    l.shadow.mapSize.set(SOMBRA.cerca, SOMBRA.cerca);
    Object.assign(l.shadow.camera, { left: -NEAR, right: NEAR, top: NEAR, bottom: -NEAR, near: 10, far: 900 });
    l.shadow.bias = MINIMO ? -.0004 : -0.00006; l.shadow.normalBias = MINIMO ? .12 : 0.05;
    scene.add(l, l.target);
    this.f = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.q = new THREE.Vector3(); this.c = new THREE.Vector3();
  }
  set(on) { this.on = on; this.near.visible = on; this.sun.shadow.autoUpdate = !on; this.sun.shadow.needsUpdate = true; this.soft(on); }
  soft(on) { this.near.shadow.radius = on ? 100 + SOMBRA.cerca / (2 * NEAR) : 1.5; this.sun.shadow.radius = on ? 100 + SOMBRA.lejos / (2 * SOMBRA.radio) : 1; }
  // center: a qué se mira; se avanza a pasos de un téxel para que el borde no tiemble
  update(center, off) {
    if (!this.on) return;
    // La sombra general se rehace cada tanto: lo que se mueve cerca ya está en la de detalle
    // En celulares lo fijo solo va en la general, que se rehace al avanzar; ese cuadro no se rehace la de detalle
    if (LIGERO) { this.n++; const g = this.n < 4 || this.n % 240 === 0 || Math.hypot(center.x - this.gx, center.z - this.gz) > 45; if (g) { this.gx = center.x; this.gz = center.z; this.sun.shadow.needsUpdate = true; } this.near.shadow.autoUpdate = !g && (!MINIMO || this.n % 2 === 0); // en el nivel mínimo, un cuadro por medio
      turnoSombra(this.near.parent, g); if (g) return; }
    else if (this.n++ % 20 === 0) this.sun.shadow.needsUpdate = true;
    const { m, q, c, near } = this, t = 2 * NEAR / SOMBRA.cerca;
    m.lookAt(off, q.set(0, 0, 0), THREE.Object3D.DEFAULT_UP);
    c.copy(center).applyMatrix4(this.inv ? this.inv.copy(m).transpose() : (this.inv = m.clone().transpose()));
    c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t; c.applyMatrix4(m);
    near.target.position.copy(c); near.position.copy(c).add(off);
  }
  fin() { if (LIGERO) finSombra(); }
}

// ---------- Niebla con rayos de sol ----------
// Marcha por el aire preguntando a la sombra general si a ese punto le llega el sol. A media resolución.
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class AirPass {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.on = true; this.steps = 14;
    this.u = {
      tDepth: { value: null }, tSh: { value: null }, shM: { value: new THREE.Matrix4() }, invP: { value: new THREE.Matrix4() }, camW: { value: new THREE.Matrix4() },
      sun: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, dens: { value: 0.001 }, base: { value: 0 }, t: { value: 0 }, lp: { value: lights.pos }, lc: { value: lights.col }, halo: { value: 0 },
    };
    const mk = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, defines, depthTest: false, depthWrite: false });
    this.mat = mk(this.u, /* glsl */`
      uniform highp sampler2D tDepth; uniform highp sampler2DShadow tSh; uniform mat4 shM, invP, camW; uniform vec3 sun, sunC, amb; uniform float dens, base, t, halo; uniform vec4 lp[${N}]; uniform vec3 lc[${N}]; varying vec2 vUv;
      float h(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        vec4 v = invP * vec4(vUv * 2. - 1., texture2D(tDepth, vUv).x * 2. - 1., 1.); v.xyz /= v.w;
        float L = length(v.xyz); vec3 o = camW[3].xyz, d = normalize(mat3(camW) * v.xyz);
        float D = min(L, 700.), g = dot(d, sun);
        float ph = .22 + 1.5 * pow(max(g, 0.), 6.) + 1.1 * pow(max(g, 0.), 40.);
        float j = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
        float T = 1., prev = 0.; vec3 S = vec3(0.);
        for (int i = 0; i < STEPS; i++) {
          float k = (float(i) + 1.) / float(STEPS), x1 = D * k * k, dx = x1 - prev; // pasos cortos cerca y largos lejos
          vec3 p = o + d * (prev + dx * j); prev = x1;
          float a = dens * exp(-max(p.y - base, 0.) * .035) * (.55 + .9 * n(p * .03 + vec3(t * .12, 0., t * .05)));
          vec3 c = (shM * vec4(p, 1.)).xyz; float lit = all(lessThan(abs(c - .5), vec3(.5))) ? texture(tSh, vec3(c.xy, c.z - .0004)) : 1.;
          float tr = exp(-a * dx);
          S += T * (1. - tr) * (sunC * ph * lit + amb); T *= tr;
        }
        // halo de cada luz: integral exacta a lo largo de la mirada; los faroles alumbran en cono hacia abajo
        if (halo > 0.) for (int i = 0; i < ${N}; i++) { vec3 q = lp[i].xyz - o; float b = dot(q, d), h2 = max(dot(q, q) - b * b, .03), h1 = sqrt(h2), I = (atan((D - b) / h1) + atan(b / h1)) / h1;
          vec3 m = o + d * clamp(b, 0., D) - lp[i].xyz; float cone = lp[i].w > .5 ? .22 + 1.5 * smoothstep(.45, .95, -m.y / (length(m) + .02)) * smoothstep(-6.5, -1., m.y) : 1.; S += lc[i] * I * cone * halo * exp(-length(q) * .012); }
        gl_FragColor = vec4(S, T);
      }`, { STEPS: this.steps });
    // Une la niebla con la imagen y quita píxeles sin valor (NaN), que se extenderían con el brillo
    this.mix = mk({ tDiffuse: { value: null }, tAir: { value: this.rt.texture }, tDepth: this.u.tDepth, px: { value: new THREE.Vector2() }, on: { value: 1 }, nf: { value: new THREE.Vector2() }, ...U, invP: this.u.invP, camW: this.u.camW, vp: { value: new THREE.Matrix4() }, ssr: { value: 0 } }, /* glsl */`
      uniform sampler2D tDiffuse, tAir; uniform highp sampler2D tDepth; uniform vec2 px, nf; uniform float on; varying vec2 vUv;
      uniform mat4 invP, camW, vp; uniform float uWet, uRain, uT, ssr; uniform vec3 uZen, uHor; ${NOISE}
      float lin(vec2 q){ return nf.x * nf.y / (nf.y - texture2D(tDepth, q).x * (nf.y - nf.x)); }
      vec3 wp(vec2 q){ vec4 v = invP * vec4(q * 2. - 1., texture2D(tDepth, q).x * 2. - 1., 1.); return (camW * vec4(v.xyz / v.w, 1.)).xyz; }
      vec2 ring(vec2 p, float s){ vec2 g = p * s, i = floor(g), f = fract(g) - .5; float r = gh(i), a = fract(uT * 1.3 + r * 7.); vec2 c = (vec2(gh(i + 3.), gh(i + 9.)) - .5) * .5, d = f - c; float l = length(d); return step(gh(i + floor(uT * 1.3 + r * 7.)), uRain) * d / max(l, .01) * sin((l - a * .45) * 60.) * smoothstep(.09, 0., abs(l - a * .45)) * (1. - a); }
      // Reflejo en charcos y suelo mojado: sigue el rayo por la imagen y toma lo que encuentra
      vec3 wetRefl(vec3 c, float lz){
        vec3 o = camW[3].xyz, P = wp(vUv), a = wp(vUv + vec2(px.x, 0.) * .5) - P, a2 = P - wp(vUv - vec2(px.x, 0.) * .5), b = wp(vUv + vec2(0., px.y) * .5) - P, b2 = P - wp(vUv - vec2(0., px.y) * .5);
        if (dot(a2, a2) < dot(a, a)) a = a2; if (dot(b2, b2) < dot(b, b)) b = b2; vec3 n = normalize(cross(a, b)); float up = smoothstep(.9, .97, n.y) * step(.3, P.y) * (1. - smoothstep(60., 130., lz)); if (up < .01) return c;
        float pu = puddle(P.xz) * smoothstep(.15, .7, uWet), j = gh(gl_FragCoord.xy), nr = exp(-lz * .08); vec2 rp = (ring(P.xz, 2.6) + ring(P.xz + 4.3, 4.1)) * nr * pu;
        vec3 V = normalize(P - o), m = normalize(vec3(rp.x * .22, 1., rp.y * .22) + mix(vec3(gn(P.xz * 9.) - .5, 0., gn(P.xz * 9. + 5.) - .5) * .12 + vec3(gh(gl_FragCoord.xy + 3.) - .5, 0., j - .5) * .05, vec3(0.), pu)), R = reflect(V, m); R.y = max(R.y, .01);
        vec3 r = mix(uHor, uZen, pow(R.y, .45)); float s = .12, st = .12, ps = 0.; vec3 Q = P + vec3(0., .02, 0.);
        for (int i = 0; i < 26; i++) { vec4 k = vp * vec4(Q + R * (s + st * j), 1.); vec2 q = k.xy / k.w * .5 + .5; if (k.w < .1 || q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) break; float d = lin(q);
          if (k.w > d + .03 && k.w - d < .5 + st * 1.6) { float A = ps, B = s + st * j; for (int e = 0; e < 4; e++) { float M = (A + B) * .5; vec4 u = vp * vec4(Q + R * M, 1.); vec2 w = u.xy / u.w * .5 + .5; if (u.w > lin(w) + .02) { B = M; q = w; } else A = M; }
            vec2 bl = vec2(0., px.y * mix(5., .7, pu)); vec3 h = min(texture2D(tDiffuse, q).rgb, vec3(5.)) * .5 + min(texture2D(tDiffuse, q + bl).rgb, vec3(5.)) * .25 + min(texture2D(tDiffuse, q - bl).rgb, vec3(5.)) * .25; r = mix(r, h, smoothstep(0., .06, min(min(q.x, 1. - q.x), 1. - q.y))); break; }
          ps = s + st * j; s += st; st *= 1.24; }
        float F = .04 + .96 * pow(1. - max(dot(-V, m), 0.), 5.); return mix(c, r, clamp(up * uWet * mix(.03 + F * .34, .16 + F * .95, pu), 0., .92));
      }
      void main(){
        vec4 c = texture2D(tDiffuse, vUv); bvec3 ok = bvec3(c.r >= 0. && c.r < 6e4, c.g >= 0. && c.g < 6e4, c.b >= 0. && c.b < 6e4); if (!all(ok)) c = vec4(0., 0., 0., 1.);
        if (ssr > .01) c.rgb = wetRefl(c.rgb, lin(vUv));
        if (on > .5) {
          float z = lin(vUv), W = 0.; vec4 a = vec4(0.);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 q = vUv + vec2(x, y) * px * 1.4; float w = 1. / (.02 + abs(lin(q) - z) / z); a += texture2D(tAir, q) * w; W += w; }
          a /= W; c.rgb = c.rgb * a.a + a.rgb;
        }
        gl_FragColor = vec4(min(c.rgb, vec3(6.)), c.a); // tope: un reflejo del sol en la carrocería no debe encandilar
      }`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false;
    this.sc = new THREE.Scene(); this.sc.add(this.quad); this.cam = new THREE.Camera();
    // Interfaz de un paso del compositor
    this.enabled = true; this.needsSwap = true; this.clear = false; this.renderToScreen = false; this.isPass = true;
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.mix.uniforms.px.value.set(2 / w, 2 / h); }
  light() {
    // Más bruma con el sol bajo y con camanchaca; de día alto casi no se nota
    const u = this.u, gold = clamp(1.25 - sky.sunDir.y * 2, 0, 1); u.sun.value.copy(sky.sunDir); u.dens.value = .0002 + .0021 * gold * (1 - sky.night) + .003 * sky.fog + .0016 * sky.rain; u.halo.value = .0016 * (.4 + sky.fog * 1.6 + sky.rain * 1.1);
    u.sunC.value.copy(sun.color).multiplyScalar(sun.intensity * (.3 + .1 * sky.gold)); u.amb.value.copy(hor).multiplyScalar(.6);
  }
  follow(camera, shadow, base, t) {
    const u = this.u; this.on = !!shadow.map && this.steps > 0;
    this.mix.uniforms.on.value = this.on ? 1 : 0; this.mix.uniforms.ssr.value = this.on ? sky.wet : 0; this.mix.uniforms.vp.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.mix.uniforms.nf.value.set(camera.near, camera.far);
    u.invP.value.copy(camera.projectionMatrixInverse); u.camW.value.copy(camera.matrixWorld); u.base.value = base; u.t.value = t;
    if (this.on) { u.tSh.value = shadow.map.depthTexture; u.shM.value.copy(shadow.matrix); }
  }
  render(renderer, writeBuffer, readBuffer) {
    const old = renderer.autoClear; renderer.autoClear = false;
    this.u.tDepth.value = readBuffer.depthTexture;
    if (this.on) { this.quad.material = this.mat; renderer.setRenderTarget(this.rt); renderer.render(this.sc, this.cam); }
    this.mix.uniforms.tDiffuse.value = readBuffer.texture;
    this.quad.material = this.mix; renderer.setRenderTarget(writeBuffer); renderer.render(this.sc, this.cam);
    renderer.autoClear = old;
  }
  dispose() {}
}

// ---------- Reflejo del mar ----------
// Dibuja la costa vista desde debajo del agua (cámara espejo). Solo cuando la cámara está cerca de la orilla.
export class SeaMirror {
  constructor(sea, level) {
    this.sea = sea; this.y = level; this.cam = new THREE.PerspectiveCamera(); this.on = true;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
    this.plane = new THREE.Plane(); this.v = new THREE.Vector4(); this.q = new THREE.Vector4(); this.t = new THREE.Vector3(); this.f = new THREE.Vector3();
  }
  resize(w, h) { this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }
  // k: 0 a 1 según la cercanía al mar. hide: lo que no se alcanza a reflejar
  render(renderer, scene, camera, k, hide) {
    const u = this.sea.material.uniforms; k = this.on && camera.position.y > this.y + 0.3 ? k : 0;
    u.refl.value = k; if (!k) return;
    const c = this.cam, y2 = 2 * this.y; camera.updateMatrixWorld();
    c.position.copy(camera.position); c.position.y = y2 - c.position.y;
    camera.getWorldDirection(this.f); this.t.copy(camera.position).add(this.f); this.t.y = y2 - this.t.y;
    c.up.set(0, 1, 0).applyQuaternion(camera.quaternion); c.up.y *= -1; c.lookAt(this.t);
    c.near = camera.near; c.far = camera.far; c.projectionMatrix.copy(camera.projectionMatrix); c.updateMatrixWorld();
    u.mir.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Plano cercano en la superficie: lo sumergido no se refleja
    this.plane.set(this.t.set(0, 1, 0), -this.y + 0.05).applyMatrix4(c.matrixWorldInverse);
    const v = this.v.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), P = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(v.x) + P[8]) / P[0], (Math.sign(v.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); v.multiplyScalar(2 / v.dot(q));
    P[2] = v.x; P[6] = v.y; P[10] = v.z + 1; P[14] = v.w;
    const vis = hide.map((o) => o.visible), sm = renderer.shadowMap.autoUpdate, sv = this.sea.visible;
    hide.forEach((o) => (o.visible = false)); this.sea.visible = false; renderer.shadowMap.autoUpdate = false;
    const al = renderer.getClearAlpha(); renderer.setClearAlpha(0); // donde no hay nada, el mar refleja su propio cielo
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); renderer.setClearAlpha(al);
    renderer.shadowMap.autoUpdate = sm; this.sea.visible = sv; hide.forEach((o, i) => (o.visible = vis[i]));
    u.tRefl.value = this.rt.texture;
  }
}
