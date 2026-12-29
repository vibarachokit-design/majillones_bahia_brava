// Luces de noche: un grupo chico de luces reales que se va moviendo a los faroles y neones más cercanos
import * as THREE from 'three';
export const N = 6;
export const lights = { pos: Array.from({ length: N }, () => new THREE.Vector4()), col: Array.from({ length: N }, () => new THREE.Vector3()), src: [], temp: [] };
const slots = []; let group, pickT = 0, best = []; const f = new THREE.Vector3(), c = new THREE.Color();
/** kind 1: farol que alumbra hacia abajo; 0: hacia todos lados */
export const addLight = (x, y, z, color, power, kind = 0, on = null) => { const l = { x, y, z, c: new THREE.Color(color), p: power, kind, on }; lights.src.push(l); return l; };
/** Destello que se apaga solo (explosiones, fuego, balizas) */
export function flash(x, y, z, color, power, life) { lights.temp.push({ x, y, z, c: new THREE.Color(color), p: power, kind: 0, life, max: life }); }
export function initLights(scene) { group = new THREE.Group(); for (let i = 0; i < N; i++) { const l = new THREE.PointLight(0xffffff, 0, 34, 1.8); group.add(l); slots.push({ l, s: null, k: 0 }); } scene.add(group); }
export const showLights = v => { group.visible = v; };
export function updateLights(dt, focus, cam, night) {
  for (const t of lights.temp) t.life -= dt; lights.temp = lights.temp.filter(t => t.life > 0);
  if ((pickT -= dt) <= 0 || lights.temp.length) {
    pickT = .2; cam.getWorldDirection(f); const x = focus.x + f.x * 14, z = focus.z + f.z * 14; best = [];
    const val = s => s.p * (s.max ? 9 : 1) / (60 + (s.x - x) ** 2 + (s.z - z) ** 2);
    if (night > .02) for (const s of lights.src) if ((!s.on || s.on()) && Math.abs(s.x - x) < 75 && Math.abs(s.z - z) < 75) best.push(s);
    best.push(...lights.temp); best.sort((a, b) => val(b) - val(a)); best.length = Math.min(best.length, N);
  }
  const free = best.filter(s => !slots.some(q => q.s === s));
  for (const q of slots) {
    if (q.s && !best.includes(q.s)) { q.k -= dt * (free.some(s => s.max) ? 30 : 3); if (q.k <= 0) { q.s = null; q.k = 0; } } else if (q.s) q.k = Math.min(1, q.k + dt * 3);
    if (!q.s && free.length) { q.s = free.shift(); q.k = q.s.max ? 1 : 0; }
  }
  slots.forEach((q, i) => {
    const s = q.s, p = lights.pos[i], o = lights.col[i]; if (!s) { q.l.intensity = 0; o.set(0, 0, 0); return; }
    const k = q.k * (s.max ? Math.max(0, s.life / s.max) ** 1.5 : night) * s.p; q.l.position.set(s.x, s.y, s.z); q.l.color.copy(s.c); q.l.intensity = k;
    p.set(s.x, s.y, s.z, s.kind); o.set(s.c.r, s.c.g, s.c.b).multiplyScalar(k);
  });
}
