// Paso final de cámara: estela al moverse, gotas en el lente, onda expansiva, color de cine, viñeta y grano
import * as THREE from 'three';
import { NOISE, U } from './surface.js';
export class GradePass {
  constructor() {
    this.u = { tDiffuse: { value: null }, tDepth: { value: null }, invVP: { value: new THREE.Matrix4() }, prev: { value: new THREE.Matrix4() }, blur: { value: 0 }, px: { value: new THREE.Vector2() }, asp: { value: 1 }, nf: { value: new THREE.Vector2() }, near: { value: 9 }, shock: { value: new THREE.Vector4() }, night: { value: 0 }, lens: { value: 0 }, uT: U.uT };
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform mat4 invVP, prev; uniform float blur, asp, near, night, lens, uT; uniform vec2 px, nf; uniform vec4 shock; varying vec2 vUv; ${NOISE}
      vec2 drops(vec2 p){ // gotas que resbalan por el lente
        vec2 o = vec2(0.); for (int k = 0; k < 2; k++) { float s = k == 0 ? 7. : 13.; vec2 g = p * vec2(s, s * .55); g.y += uT * (k == 0 ? .16 : .05) * (.4 + gh(vec2(floor(g.x), 5.))); vec2 i = floor(g), f = fract(g) - .5; float r = gh(i + float(k) * 9.); if (r < .62) continue; vec2 c = (vec2(gh(i + 3.), gh(i + 8.)) - .5) * .5, d = (f - c) * vec2(1., 1.8); float R = .1 + .13 * gh(i + 5.), m = smoothstep(R, R * .3, length(d)) * smoothstep(0., .3, sin(uT * .5 + r * 40.) * .5 + .5); o -= d * m * .32; } return o; }
      void main(){
        vec2 q = vUv; if (lens > .01) q += drops(vec2(q.x * asp, q.y)) * lens * smoothstep(.12, .6, length(q - .5));
        if (shock.w > 0.) { vec2 d = (q - shock.xy) * vec2(asp, 1.); float l = length(d), w = smoothstep(.07, 0., abs(l - shock.z)); q -= d / max(l, .01) * w * shock.w * .045 / vec2(asp, 1.); }
        vec2 e = (q - .5) * dot(q - .5, q - .5) * .0045; vec4 c = texture2D(tDiffuse, q); c.r = texture2D(tDiffuse, q + e).r; c.b = texture2D(tDiffuse, q - e).b;
        vec3 sh = texture2D(tDiffuse, q + vec2(px.x, 0.)).rgb + texture2D(tDiffuse, q - vec2(px.x, 0.)).rgb + texture2D(tDiffuse, q + vec2(0., px.y)).rgb + texture2D(tDiffuse, q - vec2(0., px.y)).rgb; c.rgb = max(c.rgb + clamp((c.rgb - sh * .25) * .35, -.06, .06), 0.);
        if (blur > .01) { // estela según lo que se movió la cámara; el auto propio queda nítido
          float z = texture2D(tDepth, q).x, L = nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); vec4 w = invVP * vec4(q * 2. - 1., z * 2. - 1., 1.), o = prev * vec4(w.xyz / w.w, 1.); vec2 v = (q - (o.xy / o.w * .5 + .5)) * blur * smoothstep(near, near * 1.7, L); float m = length(v); v *= min(1., .035 / max(m, 1e-5));
          if (m > px.x) { vec3 s = c.rgb; float n = 1., j = gh(gl_FragCoord.xy) - .5; for (int i = 1; i <= 7; i++) { vec2 p = q - v * (float(i) + j) / 7.; float zz = texture2D(tDepth, p).x, LL = nf.x * nf.y / (nf.y - zz * (nf.y - nf.x)), k = smoothstep(near * .9, near * 1.2, LL); s += texture2D(tDiffuse, p).rgb * k; n += k; } c.rgb = s / n; } }
        float l = dot(c.rgb, vec3(.2126, .7152, .0722));
        c.rgb = mix(vec3(l), c.rgb, mix(1., 1.14, night)); c.rgb *= mix(mix(vec3(.93, 1., 1.07), vec3(.86, .95, 1.2), night), mix(vec3(1.045, 1.005, .94), vec3(1.07, 1., .93), night), smoothstep(.05, .7, l));
        c.rgb = mix(c.rgb, c.rgb * c.rgb * (3. - 2. * c.rgb), .22); c.rgb *= 1. - .5 * pow(length((vUv - .5) * vec2(1., .9)) * 1.25, 3.);
        c.rgb += (gh(gl_FragCoord.xy + fract(uT) * 517.) - .5) * mix(.018, .032, night) * (1. - l * .6); gl_FragColor = vec4(c.rgb, 1.); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.cam = new THREE.Camera(); this.vp = new THREE.Matrix4();
    this.enabled = this.needsSwap = this.isPass = true; this.clear = this.renderToScreen = false;
  }
  setSize(w, h) { this.u.px.value.set(1 / w, 1 / h); this.u.asp.value = w / h; }
  follow(camera, dt, depth, near) {
    const u = this.u; u.tDepth.value = depth; u.nf.value.set(camera.near, camera.far); u.near.value = near; u.prev.value.copy(this.vp); this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.invVP.value.copy(this.vp).invert();
    const jump = this.last ? this.last.distanceTo(camera.position) : 99; (this.last ??= new THREE.Vector3()).copy(camera.position); u.blur.value = dt > 0 && jump < 4 ? Math.min(1.2, .012 / dt) : 0; // un salto de cámara no deja estela
  }
  render(renderer, writeBuffer, readBuffer) { this.u.tDiffuse.value = readBuffer.texture; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); renderer.render(this.sc, this.cam); }
  dispose() {}
}
