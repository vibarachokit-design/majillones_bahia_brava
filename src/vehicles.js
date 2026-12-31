// Vehículos: formas, física de manejo, choques y dibujo por lotes
import { LIGERO, MINIMO } from './movil.js';
import * as THREE from 'three';
import { Builder } from './geo.js';
import { heightAt, surfaceAt, SURF, collide, clamp, lerp, X0, Z0, W, D } from './world.js';
import { hitLamps } from './props.js';
import { cabinSpec,buildWindows,buildInterior,buildSteering } from './cabin.js';
import { vehicleTrim } from './vehicle-details.js';
import { carPaint } from './surface.js';
import { sky } from './sky.js';
import { uvProject,pbrMaps,applyPBR } from './pbr.js';
import { ImportedFleet } from './imported-vehicles.js';
import { breakables, partPosition, damageVehicle, debris, advanceDebris, dentMaterial } from './vehicle-damage.js';

const PAINT = [0xf2f2ef, 0xd6d8da, 0x8e969c, 0x25282c, 0xa3221f, 0x1f4f86, 0x2c6b4f, 0xc9922e, 0x7a5a3c, 0x5f7f98];
const wheelR = .33;
// lo: perfil de la carrocería; gl: vidrios; rf: techo. Todo en [z, y]
export const TYPES = {
  sedan: { name: 'Pampino', L: 4.5, W: 1.8, wb: 2.6, r: .33, mass: 1.2, vmax: 44, acc: 8.5, grip: 7.5, paint: PAINT,
    lo: [[-2.18, .3], [-2.25, .72], [-2.12, .95], [-1.6, .98], [1, .94], [2.02, .8], [2.24, .62], [2.2, .3]], gl: [[-1.72, .94], [-1.08, 1.38], [.2, 1.4], [1.08, .92]], rf: [[-1.16, 1.33], [-1.02, 1.44], [.14, 1.46], [.34, 1.35]] },
  hatch: { name: 'Chinita 1.2', L: 3.8, W: 1.68, wb: 2.4, r: .31, mass: 1, vmax: 38, acc: 7.6, grip: 7.6, paint: PAINT,
    lo: [[-1.85, .3], [-1.9, .75], [-1.8, 1], [.85, .96], [1.7, .82], [1.9, .6], [1.86, .3]], gl: [[-1.78, .96], [-1.42, 1.46], [.1, 1.49], [.95, .94]], rf: [[-1.5, 1.42], [-1.36, 1.54], [.02, 1.55], [.24, 1.43]] },
  deportivo: { name: 'Cóndor GT', L: 4.4, W: 1.9, wb: 2.6, r: .35, mass: 1.2, vmax: 62, acc: 13.5, grip: 9.5, paint: [0xd12a1c, 0xf0b412, 0x14161a, 0x1a6fd0, 0xf5f5f5],
    lo: [[-2.1, .24], [-2.2, .7], [-2.1, .92], [-1.2, .92], [.8, .8], [1.9, .62], [2.2, .46], [2.15, .22]], gl: [[-1.7, .9], [-.75, 1.2], [.1, 1.2], [1.0, .78]], rf: [[-.86, 1.14], [-.7, 1.24], [.02, 1.25], [.2, 1.15]] },
  camioneta: { name: 'Minera 4x4', L: 5.3, W: 1.95, wb: 3.1, r: .4, mass: 1.9, vmax: 42, acc: 8, grip: 7, offroad: 1, paint: [0xb72225, 0xb72225, 0xe9eaea, 0x9aa0a5, 0x25282c, 0x1f4f86],
    lo: [[-2.6, .5], [-2.62, 1.12], [1.05, 1.14], [2.3, 1.04], [2.6, .82], [2.6, .46]], gl: [[-.72, 1.1], [-.6, 1.72], [.55, 1.74], [1.2, 1.1]], rf: [[-.7, 1.67], [-.6, 1.82], [.5, 1.83], [.68, 1.69]], bed: 1, pertiga: 1 },
  suv: { name: 'Altiplano', L: 4.75, W: 1.95, wb: 2.8, r: .39, mass: 1.7, vmax: 47, acc: 9, grip: 7.4, offroad: 1, paint: PAINT,
    lo: [[-2.3, .42], [-2.36, 1.08], [1, 1.08], [2.1, .98], [2.36, .76], [2.34, .42]], gl: [[-2.24, 1.06], [-2.02, 1.68], [.3, 1.7], [1.15, 1.06]], rf: [[-2.1, 1.63], [-1.98, 1.78], [.24, 1.79], [.46, 1.65]] },
  colectivo: { name: 'Colectivo Línea 7', L: 4.5, W: 1.8, wb: 2.6, r: .33, mass: 1.2, vmax: 45, acc: 9, grip: 7.8, paint: [0x17191c], fleetColor: 0x17191c, roof: 0xf2c012, taxi: 1 },
  policia: { name: 'Patrulla Carabineros', L: 4.5, W: 1.8, wb: 2.6, r: .33, mass: 1.5, vmax: 54, acc: 12, grip: 9, paint: [0x117a45], fleetColor: 0x117a45, roof: 0xf5f5f0, police: 1 },
  micro: { name: 'Micro La Portuaria', L: 8.4, W: 2.4, wb: 4.9, r: .46, mass: 4, vmax: 30, acc: 5, grip: 6, paint: [0xe9e4d6, 0xd9772b, 0x2f77a8], bus: 1,
    lo: [[-4.15, .4], [-4.18, 1.3], [4.1, 1.3], [4.2, .4]], gl: [[-4.1, 1.28], [-4.08, 2.35], [3.95, 2.35], [4.12, 1.28]], rf: [[-4.15, 2.3], [-4.1, 2.75], [3.8, 2.78], [4.02, 2.3]] },
  camion: { name: 'Tolva Salitrera', L: 8.2, W: 2.5, wb: 5, r: .52, mass: 5.5, vmax: 32, acc: 5.2, grip: 6, paint: [0xd8a11e, 0xc23b22, 0xf0f0ec, 0x2b5d8c], truck: 1,
    lo: [[1.9, .55], [1.9, 1.7], [4, 1.68], [4.1, .55]], gl: [[1.95, 1.66], [2, 2.65], [3.6, 2.65], [4, 1.66]], rf: [[1.88, 2.6], [1.92, 2.82], [3.55, 2.82], [3.68, 2.6]] },
};
for (const [a, b] of [['colectivo', 'sedan'], ['policia', 'sedan']]) for (const k of ['lo', 'gl', 'rf']) TYPES[a][k] = TYPES[b][k];
// Dimensiones de las mallas aportadas, en metros; se reescala también el LOD procedural.
for(const [k,L,W,wb,r,height,name] of [
 ['policia',5.26,2.04,3.06,.365,1.52,'Patrulla Carabineros'],
 ['deportivo',4.65,2.02,2.63,.36,1.15,'Cóndor GT'],
 ['sedan',4.06,1.58,2.45,.32,1.27,'Pampino']]){
 const t=TYPES[k],sl=L/t.L,oldH=Math.max(...t.rf.map(p=>p[1])),sh=height/oldH;
 for(const q of ['lo','gl','rf'])t[q]=t[q].map(([z,y])=>[z*sl,y*sh]);
 Object.assign(t,{L,W,wb,r,name,imported:true,lamps:{policia:[[.66,.715,2.38,.14],[.62,.94,-2.58,.16,1]],sedan:[[.53,.63,1.93,.07],[.5,.6,-2.13,.12,1]],deportivo:[[.74,.60,1.86,.12],[.6,.76,-2.24,.2,1]]}[k]});
  if(k==='deportivo')Object.assign(t,{hL:4.4,hW:1.9,ownCabin:true,tint:true,eye:[.475,.97,-.15]}); // su interior viene con la malla rota: por dentro se usa el nuestro
  if(k==='policia')Object.assign(t,{hL:4.8,hW:1.85});
  if(k==='sedan')t.bare=true; // el modelo no trae interior: se usa el nuestro
}
// Modelos de Sketchfab (tools/sketchfab.py). La silueta y la cabina de respaldo se estiran desde un tipo parecido; de lejos se dibuja la versión simple que trae cada archivo.
const DETALLE = { // [base, largo, ancho sin espejos, distancia entre ejes, radio de rueda, alto], luces [x, y, z, medio ancho, roja]
  camioneta: ['camioneta', 5.21, 1.8, 3.02, .356, 1.8, { name: 'Minera 4x4', eye: [.36, 1.43, .1], lamps: [[.58, .85, 2.5, .13], [.75, .84, -2.49, .05, 1]] }],
  clasico: ['suv', 4.59, 1.9, 2.61, .395, 1.92, { name: 'Pampero 4x4', mass: 1.7, vmax: 40, acc: 8, paint: [0x2f6fa5, 0xc9b48a, 0xe9e4d6, 0x3f6b4a, 0xb5452c], eye: [.41, 1.58, -.28], lamps: [[.67, 1.02, 2.05, .08], [.65, 1.04, -2.16, .04, 1]] }],
  station: ['suv', 5.03, 1.78, 2.65, .304, 1.38, { name: 'Familiar 84', offroad: 0, mass: 1.4, vmax: 41, acc: 7.8, grip: 7.2, paint: [0x2b5a60, 0x7a5a3c, 0xd9d2bd, 0x5a1f22, 0x8e969c, 0x24324a], eye: [.34, 1.12, -.2], lamps: [[.6, .68, 2.2, .15], [.65, .65, -2.36, .11, 1]] }],
  furgon: ['suv', 4.9, 1.95, 3.13, .357, 1.9, { name: 'Furgón Caleta', offroad: 0, mass: 2.1, vmax: 38, acc: 7, grip: 6.8, paint: [0xf2f2ef, 0xf2f2ef, 0x25282c, 0x1f4f86, 0x7a2f2a], eye: [.41, 1.56, .84], lamps: [[.67, .97, 2.4, .15], [.75, .88, -2.42, .07, 1]] }],
  ambulancia: ['suv', 5.02, 1.95, 3.14, .35, 2.2, { name: 'Ambulancia', offroad: 0, mass: 2.4, vmax: 46, acc: 9.5, grip: 7.6, paint: [0xf2f2ef], fleetColor: 0xf2f2ef, eye: [.41, 1.55, .9], lamps: [[.66, .96, 2.46, .15], [.75, .87, -2.36, .07, 1]] }],
  reparto: ['suv', 5.86, 2.1, 3.34, .356, 2.8, { name: 'Camión 3/4', offroad: 0, mass: 3.2, vmax: 32, acc: 6, grip: 6.4, paint: [0xf2f2ef, 0xf2f2ef, 0x2f77a8, 0xc9922e], eye: [.51, 1.8, 1.76], lamps: [[.8, .91, 2.82, .13], [.66, .6, -2.78, .06, 1]] }],
  bomba: ['suv', 6.74, 2.4, 4.1, .529, 2.7, { name: 'Carro Bomba', mass: 6, vmax: 34, acc: 6.2, grip: 6.4, paint: [0xb01e1e], fleetColor: 0xb01e1e, eye: [.5, 2.12, 2.02], lamps: [] }],
  horquilla: ['suv', 5.51, 2.2, 2.38, .477, 3.1, { name: 'Grúa Horquilla', mass: 5, vmax: 8, acc: 4, grip: 7, paint: [0xd9452b], fleetColor: 0xd9452b, hL: 4, eye: [.1, 1.95, -.05], lamps: [] }],
};
for (const [k, [b, L, W, wb, r, alto, x]] of Object.entries(DETALLE)) {
  const o = TYPES[b], sy = alto / Math.max(...o.rf.map(p => p[1])), t = TYPES[k] = { ...o, bed: 0, pertiga: 0 }; for (const q of ['lo', 'gl', 'rf']) t[q] = o[q].map(([z, y]) => [z * L / o.L, y * sy]); delete t.fleetColor; Object.assign(t, { L, W, wb, r, imported: true, simple: true, tint: !x.fleetColor }, x);
}

// Carrocería esculpida: secciones a lo largo del auto, con costados curvos, hombro marcado y esquinas redondeadas
const BODY = [[.9, 0], [.965, .07], [.99, .2], [1, .42], [.988, .56], [.992, .64], [.972, .8], [.935, .92], [.86, .985], [.62, 1.0], [.3, 1.012]], GLASS = [[1, 0], [.975, .25], [.94, .5], [.9, .75], [.865, .92], [.8, .985], [.45, 1.0]];
function loft(prof, W, sec, bend, N = 30, car=null) {
  const n = prof.length, yb = Math.min(prof[0][1], prof[n - 1][1]), top = prof.reduce((m, q, i) => q[1] > prof[m][1] + .001 ? i : m, 0); let r = 0, f = n - 1; for (let i = 0; i < n; i++) if (prof[i][0] < prof[r][0]) r = i; for (let i = 0; i < n; i++) if (prof[i][0] > prof[f][0]) f = i;
  const z0 = prof[r][0], z1 = prof[f][0], along = (y, up) => { const L = up ? prof.slice(0, Math.max(r, top) + 1) : prof.slice(Math.min(f, top)).reverse(); for (let i = 1; i < L.length; i++) if (y <= L[i][1]) { const a = L[i - 1], b = L[i]; return a[0] + (b[0] - a[0]) * clamp((y - a[1]) / Math.max(b[1] - a[1], 1e-4), 0, 1); } return up ? -99 : 99; };
  const tops = prof.slice(r, f + 1), topAt = z => { for (let i = 1; i < tops.length; i++) if (z <= tops[i][0]) { const a = tops[i - 1], b = tops[i]; return a[1] + (b[1] - a[1]) * clamp((z - a[0]) / Math.max(b[0] - a[0], 1e-4), 0, 1); } return tops[tops.length - 1][1]; };
  const ring = [...sec, ...sec.map(([x, v]) => [-x, v]).reverse()], m = ring.length, P = [], I = [], mid = (z0 + z1) / 2, hl = (z1 - z0) / 2;
  for (let i = 0; i <= N; i++) { const u = i / N, z = mid - hl * Math.cos(u * Math.PI) * (.82 + .18 * Math.abs(Math.cos(u * Math.PI))), T = topAt(z), pl = 1 - bend * Math.abs((z - mid) / hl) ** 4;
    for (const [x, v] of ring) { let y=yb+(T-yb)*v;
      // Opening of the cabin and real wheel wells cut into the shell.
      if(car){const [g0,,,g3]=car.gl,ax=Math.abs(x),inside=clamp((z-g0[0]-.05)/.14,0,1)*clamp((g3[0]-.08-z)/.14,0,1)*clamp((.86-ax)/.35,0,1);y-=inside*Math.max(0,y-yb-.13);
      if(ax>.82)for(const center of [-car.wb/2,car.wb/2]){const d=Math.abs(z-center),r=car.r*1.14;if(d<r){const arch=car.r+Math.sqrt(Math.max(0,r*r-d*d));y=Math.max(y,Math.min(T-.02,arch));}}}
      P.push(x * W / 2 * pl, y, clamp(z, Math.max(-99, along(Math.min(y, T), true)), along(Math.min(y, T), false))); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; I.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const [i, s] of [[0, 1], [N, -1]]) { const o = P.length / 3; for (let j = 0; j < m; j++) P.push(P[(i * m + j) * 3], P[(i * m + j) * 3 + 1], P[(i * m + j) * 3 + 2]); for (let j = 0; j < m / 2 - 1; j++) { const a = o + j, b = o + j + 1, c = o + m - 1 - j, d = c - 1; s > 0 ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const strut = (b, p, q, w, h, c) => { const a = new THREE.Vector3(...p), d = new THREE.Vector3(...q).sub(a), L = d.length(); b.geo(new THREE.BoxGeometry(w, h, L + .04), c, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).setPosition(a.addScaledVector(d, L / 2))); };

// Calcas continuas sobre la superficie curva; texto construido en malla, visible sin imágenes externas.
const FONT={
 A:['01110','10001','10001','11111','10001','10001','10001'],B:['11110','10001','10001','11110','10001','10001','11110'],C:['01111','10000','10000','10000','10000','10000','01111'],E:['11111','10000','10000','11110','10000','10000','11111'],I:['111','010','010','010','010','010','111'],L:['10000','10000','10000','10000','10000','10000','11111'],N:['10001','11001','10101','10011','10001','10001','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],R:['11110','10001','10001','11110','10100','10010','10001'],S:['01111','10000','10000','01110','00001','00001','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],V:['10001','10001','10001','10001','10001','01010','00100']};
function livery(t,X){
 if(!t.fleetColor)return;
 const yb=t.lo[0][1],z0=Math.min(...t.lo.map(p=>p[0])),z1=Math.max(...t.lo.map(p=>p[0])),mid=(z0+z1)/2,hl=(z1-z0)/2;
 const profile=t.lo.filter((p,i)=>i>0&&i<t.lo.length-1);
 const top=z=>{for(let i=1;i<profile.length;i++)if(z<=profile[i][0]){const a=profile[i-1],b=profile[i];return lerp(a[1],b[1],clamp((z-a[0])/(b[0]-a[0]),0,1));}return profile.at(-1)[1];};
 const point=(side,z,y,extra)=>{let v=clamp((y-yb)/(top(z)-yb),0,.985),f=.9;for(let i=1;i<BODY.length;i++)if(v<=BODY[i][1]){const a=BODY[i-1],b=BODY[i];f=lerp(a[0],b[0],(v-a[1])/(b[1]-a[1]));break;}return [side*(t.W/2*f*(1-.1*Math.abs((z-mid)/hl)**4)+extra),y,z];};
 const patch=(side,a,b,c,d,color,extra=.008,n=1,m=1)=>{for(let i=0;i<n;i++)for(let j=0;j<m;j++){let u=lerp(a,b,i/n),v=lerp(a,b,(i+1)/n),q=lerp(c,d,j/m),r=lerp(c,d,(j+1)/m),pts=[point(side,u,q,extra),point(side,u,r,extra),point(side,v,r,extra),point(side,v,q,extra)];X.poly(side>0?pts:pts.reverse(),color);}};
 const lettering=(side,word,y,color)=>{const widths=[...word].map(ch=>FONT[ch][0].length+1),px=.021,tot=widths.reduce((a,b)=>a+b,0)*px;let pos=-tot/2;for(const ch of word){const rows=FONT[ch];for(let j=0;j<7;j++)for(let i=0;i<rows[j].length;i++)if(rows[j][i]==='1'){let a=-side*(pos+i*px),b=-side*(pos+(i+1)*px);patch(side,Math.min(a,b),Math.max(a,b),y+(6-j)*px,y+(7-j)*px,color,.032);}pos+=(rows[0].length+1)*px;}};
 for(const side of [-1,1]){
  if(t.police||t.taxi){patch(side,-.91,.91,yb+.055,.895,t.roof,.014,24,12);patch(side,-.025,-.009,yb+.065,.89,0x26292a,.019,1,12);lettering(side,t.police?'CARABINEROS':'COLECTIVO',.58,t.police?0x12563a:0x252322);}
  if(t.pertiga){for(let z=-2.1;z<2.15;z+=.35){const dz=Math.min(z+.23,2.15);if(top(z)>1.02&&top(dz)>1.02)patch(side,z,dz,.96,1.012,0xe8ebcf,.016,3,2);}patch(side,-.85,.9,.885,.925,0xe4dc35,.015,14,2);}
 }
}
export function buildType(t) {
  const P = new Builder(), X = new Builder(), H = new Builder(), T = new Builder(), w = t.W, L2 = t.L / 2;
  const big = t.bus || t.truck, C = t.roof ? X : P, cc = t.roof || 0xffffff;
  if (big) { P.side(t.lo, w, 0xffffff, .09).side(t.rf, w * .82, 0xffffff, .05);  }
  else {
    P.geo(loft(t.lo, w, BODY, .1,64,t), 0xffffff); C.geo(loft(t.rf, w * .8, [[.93, 0], [.97, .3], [.96, .6], [.88, .88], [.6, 1], [.3, 1.02]], .06, 14), cc);
    const [g0, g1, g2, g3] = t.gl, xb = w * .422, xt = w * .378; for (const s of [-1, 1]) { strut(C, [s * xb, g0[1], g0[0]], [s * xt, g1[1], g1[0]], .06, .1, cc); strut(C, [s * xb, g3[1], g3[0]], [s * xt, g2[1], g2[0]], .055, .06, cc); const m = (g1[0] + g2[0]) / 2; strut(X, [s * (xb + .006), g0[1], m - .06], [s * (xt + .008), g1[1], m - .1], .03, .09, 0x0b0c0e); strut(X, [s * (xb + .012), g0[1] + .015, g0[0] + .1], [s * (xb + .012), g3[1] + .015, g3[0] - .1], .02, .03, 0x24272a); }
    // uniones de puertas, capó y maletero, estribo, parrilla, limpiaparabrisas y escape
    const yb = t.lo[0][1], yt = t.gl[0][1]; for (const s of [-1, 1]) { for (const z of [g2[0] + .42, (g1[0] + g2[0]) / 2 - .06, ...(t.bed ? [] : [g1[0] + .02])]) X.box(s * (w / 2 - .004), yb + .14, z, .012, yt - yb - .2, .014, 0x08090a); X.box(s * (w / 2 - .02), yb - .03, 0, .06, .1, t.wb - t.r * 2.3, 0x15171a).box(s * (w / 2 - .003), yb + .26, 0, .018, .045, t.wb - t.r * 2.5, 0x1c1f22); }
    for (const s of [-1, 1]) X.box(s * .28, g3[1] + .03, g3[0] + .02, .5, .012, .02, 0x0a0a0b, s * .1); X.geo(new THREE.CylinderGeometry(.035, .035, .16, 10).rotateX(Math.PI / 2), 0x8d9195, new THREE.Matrix4().makeTranslation(-w * .3, yb - .02, -L2 + .05));
    const fz = t.lo[t.lo.length - 1][0], fy = t.lo[t.lo.length - 2][1]; for (let k = 0; k < 3; k++) X.box(0, fy - .1 + k * .045, fz + .062, w * .38, .014, .02, 0x9aa0a4);
    for (const s of [-1, 1]) X.geo(new THREE.CylinderGeometry(.05, .05, .04, 12).rotateX(Math.PI / 2), 0xd8dde0, new THREE.Matrix4().makeTranslation(s * w * .36, yb + .1, fz + .09));
  }
  for (const s of [-1, 1]) for (const z of [1, -1]) { // pasarruedas
    const g = new THREE.CylinderGeometry(t.r * 1.22, t.r * 1.22, .05, 18).rotateZ(Math.PI / 2); X.geo(g, 0x0b0c0e, new THREE.Matrix4().makeTranslation(s * (w / 2 - .18), t.r + .02, z * t.wb / 2));
  }
  const pil = (z, y0, y1, dz) => { for (const s of [-1, 1]) (t.roof ? X : P).box(s * w * .432, y0, z, .05, y1 - y0, .09, t.roof ? 0x15171a : 0xffffff, 0, dz); };
  const gy0 = t.gl[0][1], gy1 = t.gl[1][1]; if (t.bus) for (let z = -3; z <= 3; z += 1.5) pil(z, gy0, gy1, 0);
  const front = t.lo[t.lo.length - 1][0], ly = t.truck ? .95 : t.lo[t.lo.length - 2][1] + (t.bus ? -.3 : .02), by = t.lo[1][1] - (t.bus ? .35 : .16);

  X.box(0, ly - .1, front + .035, w * .4, .15, .05, 0x101214).box(0, t.lo[0][1] + .24, -L2 + .035, .4, .13, .06, t.taxi?0xe79b2c:0xf2f2ea).box(0, t.lo[0][1] + .05, front + .075, .4, .12, .03, t.taxi?0xe79b2c:0xf2f2ea);
  for (const s of [-1, 1]) {
    if (big) { H.box(s * w * .36, ly - .1, front + .02, w * .19, .15, .09, 0xfff6dc); T.box(s * w * .4, by - .1, -L2 + .06, w * .13, .22, .1, 0xffffff); }
    else { T.box(s * w * .345, by - .07, -L2 + .03, w * .13, .15, .09, 0xffffff); X.box(s * w * .345, by - .09, -L2 + .042, w * .15, .19, .09, 0x140506); }

    if (!t.bus && !t.truck) for (const z of [.12, -.85]) X.box(s * (w / 2 + .005), gy0 - .16, z, .02, .035, .16, 0x4a4e52);
  }
  if (t.bed) { X.box(0, 1.1, -1.68, w * .84, .05, 1.72, 0x15171a); for (const s of [-1, 1]) X.box(s * w * .4, 1.12, -.82, .07, .62, .07, 0x24272a); X.box(0, 1.7, -.82, w * .86, .07, .07, 0x24272a); for (const s of [-1, 1]) P.box(s * w * .455, 1.1, -1.68, .12, .16, 1.8, 0xffffff); P.box(0, 1.1, -2.52, w * .92, .16, .1, 0xffffff); }
  if(t.pertiga){
    for(const side of [-1,1]){strut(X,[side*w*.40,1.2,-1.82],[side*w*.40,1.83,-.84],.085,.085,0x25292c);strut(X,[side*w*.40,1.19,-.84],[side*w*.40,1.83,-.84],.085,.085,0x24282a);}
    strut(X,[-w*.4,1.83,-.84],[w*.4,1.83,-.84],.09,.09,0x26292b);
    X.cyl(-w*.38,1.14,-2.37,.013,2.12,0xd5d6d0,.009,7).box(-w*.38,3.12,-2.49,.018,.24,.35,0xff6924);
    X.geo(wheelGeo,0x232527,new THREE.Matrix4().makeScale(.31,.38,.38).premultiply(new THREE.Matrix4().makeRotationY(Math.PI/2)).setPosition(.37,1.48,-1.83));
    X.box(0,1.84,-.84,.21,.08,.20,0x272b2c);X.box(0,1.91,-.84,.18,.13,.17,0xf5a419);
  }
  if(t.taxi)X.box(0,1.46,-.4,.65,.15,.23,0xf6e9af).box(0,1.50,-.27,.44,.065,.02,0x262521);
  if(t.police){X.box(0,1.46,-.47,1.31,.075,.30,0x202428);X.box(-.36,1.535,-.47,.54,.085,.26,0x168b45);X.box(.36,1.535,-.47,.54,.085,.26,0xa92324);}
  livery(t,X);
  if (t.bus) { P.box(0, 2.78, -1, 1.4, .18, 2.4, 0xffffff); X.box(0, .85, 0, w + .02, .16, 8, 0x20425c); H.box(0, 2.42, 4.02, 1.5, .22, .06, 0xffb040); }
  if (t.truck) { X.box(0, .62, -.8, 1, .3, 6.4, 0x1b1d1f).side([[-4.1, 1.05], [-4.2, 2.55], [1.6, 2.75], [1.5, 1.05]], w, 0x8d8a82, .05).box(0, 2.4, -1.3, w * .86, .3, 5.2, 0xe6dfcf); for (const s of [-1, 1]) for (let z = -3.6; z < 1.4; z += 1) X.box(s * (w / 2 + .03), 1.1, z, .07, 1.45, .1, 0x6e6b64); }
  vehicleTrim(t,P,X,H,T);
  const body=P.build();if(t.fleetColor){const c=new THREE.Color(t.fleetColor),a=body.attributes.color;for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)*c.r,a.getY(i)*c.g,a.getZ(i)*c.b);}
  return [body,X.build(),H.build(),T.build(),buildWindows(t),buildInterior(t),buildSteering(t)];
}
export const wheelGeo = (() => { // neumático de perfil redondeado, llanta hundida, cinco rayos y disco de freno
  const b = new Builder(), tire = new THREE.LatheGeometry([[.62, -.29], [.8, -.32], [.93, -.29], [.99, -.2], [1, 0], [.99, .2], [.93, .29], [.8, .32], [.62, .29]].map(q => new THREE.Vector2(...q)), 36).rotateZ(Math.PI / 2), rim = new THREE.LatheGeometry([[.05, -.2], [.5, -.16], [.6, -.29], [.655, -.3], [.655, .3], [.6, .29], [.5, .16], [.05, .2]].map(q => new THREE.Vector2(...q)), 22).rotateZ(Math.PI / 2);
  b.mat(6).geo(tire, 0x0e0f10).mat(0).geo(rim, 0x2a2d30); for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) { const a = k * Math.PI * .4, m = new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation(s * .24, .34, 0)); b.geo(new THREE.BoxGeometry(.07, .56, .17), 0xb4b9bd, m); } b.geo(new THREE.CylinderGeometry(.13, .13, .1, 12).rotateZ(Math.PI / 2), 0xc8ccd0, new THREE.Matrix4().makeTranslation(s * .25, 0, 0)).geo(new THREE.TorusGeometry(.62, .03, 6, 24).rotateY(Math.PI / 2), 0xb4b9bd, new THREE.Matrix4().makeTranslation(s * .29, 0, 0)); } for(let k=0;k<32;k++){ const a=k*Math.PI/16; for(const s of [-1,1]){const m=new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation(s*.13,.977,0));b.mat(6).geo(new THREE.BoxGeometry(.23,.023,.057),0x252729,m);} }
  for(const s of [-1,1])for(let k=0;k<5;k++){const a=k*Math.PI*.4;b.mat(0).geo(new THREE.CylinderGeometry(.025,.025,.035,8).rotateZ(Math.PI/2),0x999da0,new THREE.Matrix4().makeTranslation(s*.32,.104*Math.cos(a),.104*Math.sin(a)));}
  return b.build(); })();

function ruedaSimple() { wheelGeo.computeBoundingBox(); const { min, max } = wheelGeo.boundingBox, a = max.x - min.x, m = (max.x + min.x) / 2, b = new Builder(), X = (r, w, n, c) => b.geo(new THREE.CylinderGeometry(r, r, w, n), c, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(m, 0, 0)); X(1, a * .96, 14, 0x17181a); X(.6, a, 10, 0x9a9da0); return b.build(); }
const CAP = 72, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
export class VehicleRenderer {
  constructor(scene) {
    this.imported=new ImportedFleet(scene,TYPES);this.types = {}; const im = (g, m, sh,cap=CAP) => { const q = new THREE.InstancedMesh(g, m, cap); q.frustumCulled = false; q.count = 0; q.castShadow = !!sh; scene.add(q); return q; };
    const paint = dentMaterial(carPaint(new THREE.MeshStandardMaterial({ roughness: .2, metalness: .35, vertexColors: true, side: THREE.DoubleSide }))), det = dentMaterial(carPaint(new THREE.MeshStandardMaterial({ roughness: .45, metalness: .1, vertexColors: true, side: THREE.DoubleSide })));
    const partMat=carPaint(new THREE.MeshStandardMaterial({roughness:.56,metalness:.16,vertexColors:true,side:THREE.DoubleSide}));
    const glass=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.13,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide}), cabin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.06,side:THREE.DoubleSide});
    this.basePaint=paint;this.shiny = [paint, det,glass];
    this.headMat = new THREE.MeshBasicMaterial({ vertexColors: true }); const tail = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const [k, t] of Object.entries(TYPES)) { const [a,b,c,d,e,f,g]=buildType(t);uvProject(a,'paint');for(const geo of [a,b])geo.setAttribute("bbDamage",new THREE.InstancedBufferAttribute(new Float32Array(CAP*4),4)); this.types[k]={n:0,spec:cabinSpec(t),m:[im(a,paint,1),im(b,det,1),im(c,this.headMat),im(d,tail),im(e,glass,0),im(f,cabin,0),im(g,cabin,0)]}; this.types[k].parts=breakables(t).map(p=>im(p.geometry,partMat,1,CAP+128));this.types[k].m[4].renderOrder=2; this.types[k].m[0].setColorAt(0, col); this.types[k].m[3].setColorAt(0, col); this.types[k].m[2].setColorAt(0, col); }
    this.wheels = im(wheelGeo, partMat, 1,CAP*4*Object.keys(TYPES).length+128); this.lejos = LIGERO ? im(ruedaSimple(), partMat, 1, CAP * 4 + 64) : null; // en celulares, de lejos basta un cilindro
    const bg = new THREE.BoxGeometry(.5, .13, .32); this.beacon = im(bg, new THREE.MeshBasicMaterial(),0,CAP*2); this.beacon.setColorAt(0, col);
    const cg = document.createElement('canvas'); cg.width = 64; cg.height = 128; const x = cg.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128); x.filter = 'blur(6px)'; const lg = x.createLinearGradient(0, 128, 0, 0); lg.addColorStop(0, '#fff'); lg.addColorStop(1, '#000'); x.fillStyle = lg; x.beginPath(); x.moveTo(24, 122); x.lineTo(40, 122); x.lineTo(58, 8); x.lineTo(6, 8); x.fill();
    this.beamMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cg), blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -20, side: THREE.DoubleSide, color: 0xffe6b8 });
    this.beams = im(new THREE.PlaneGeometry(6, 15).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 9), this.beamMat); this.beams.renderOrder = 1;
    const cone = new THREE.CylinderGeometry(.09, 1.5, 9, 18, 1, true).translate(0, -4.5, 0).rotateX(-Math.PI / 2), two = new Builder(); for (const s of [-1, 1]) two.geo(cone, 0xffffff, new THREE.Matrix4().makeRotationX(.035).setPosition(s * .62, 0, 0));
    this.coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float z, f; void main(){ z = position.z / 9.; mat4 m = modelViewMatrix * instanceMatrix; vec4 p = m * vec4(position, 1.); f = abs(dot(normalize(mat3(m) * normal), normalize(p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float z, f; uniform float k; void main(){ float a = pow(1. - clamp(z, 0., 1.), 2.2) * f * f * k; gl_FragColor = vec4(vec3(1., .88, .66) * a, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.cones = im(two.build(), this.coneMat); this.cones.renderOrder = 4;
  }
  /** Cambia la carrocería lejana por la versión simple del propio modelo */
  lejana(k,geos){
    const T=this.types[k],t=TYPES[k],vacia=()=>{const g=new THREE.BufferGeometry();for(const a of ['position','normal','color'])g.setAttribute(a,new THREE.BufferAttribute(new Float32Array(9),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(6),2));return g;},luces=roja=>{const b=new Builder();for(const [x,y,z,w,red] of t.lamps)if(!!red===roja)for(const s of [-1,1])b.box(s*x,y-.05,z,w*2,.1,.05,roja?0xffffff:0xfff6dc);return b.build();};
    const G=[geos.pintura??vacia(),geos.resto??vacia(),t.lamps.length?luces(false):vacia(),t.lamps.length?luces(true):vacia(),vacia()];
    G.forEach((g,j)=>{if(j<2){if(!g.attributes.uv)uvProject(g,'paint');g.setAttribute('bbDamage',T.m[j].geometry.attributes.bbDamage);}T.m[j].geometry=g;});T.simple=true;
  }
  /** Focos y luces traseras de los modelos importados (de noche) */
  lamps(v,M,night){if(v.dead||!v.driver||night<.2)return;for(const [x,y,z,w,red] of v.t.lamps)for(const s of [-1,1]){if(this.lampN>=60)return;M2.makeScale(w,.045,.03).setPosition(s*x,y,z).premultiply(M);this.lamp.setMatrixAt(this.lampN,M2);this.lamp.setColorAt(this.lampN++,red?col.setRGB(v.braking?3.2:1.1,.02,.02):col.setScalar(1+night*2.2));}}
  async loadImported(){this.lamp=new THREE.InstancedMesh(new THREE.SphereGeometry(1,14,10),new THREE.MeshBasicMaterial(),60);this.lamp.frustumCulled=false;this.lamp.count=0;this.lamp.setColorAt(0,col);this.imported.scene.add(this.lamp);try{applyPBR(this.basePaint,'paint',await pbrMaps());}catch(e){console.warn('Pintura PBR de respaldo',e);}const keys=await this.imported.load();for(const k of keys)if(TYPES[k].simple&&this.imported.models[k].lejos)this.lejana(k,this.imported.models[k].lejos);
    for(const m of [this.wheels,this.beacon,this.lamp,...Object.values(this.types).flatMap(t=>[...t.m,...t.parts]),...keys.flatMap(k=>this.imported.models[k].list.map(q=>q.mesh))])if(!m.material.transparent)m.renderOrder=2;
    for(const k of keys)for(const q of this.imported.models[k].list)if(q.mesh.material.isMeshStandardMaterial)this.shiny.push(q.mesh.material);return keys;}
  cabin(T,v,M){const ni=T.ins++;T.m[5].setMatrixAt(ni,M);E.set(T.spec.tilt,0,-v.steerA*3.0,'XYZ');Q.setFromEuler(E);M2.compose(P3.fromArray(T.spec.wheel),Q,S1).premultiply(M);T.m[6].setMatrixAt(ni,M2);}
  update(list, night, time,cockpit=null,focus=null,dt=0,ground=heightAt) {
    advanceDebris(dt,ground);this.imported.begin(list,focus,cockpit);this.lampN=0;
    for (const t of Object.values(this.types)) {t.n=0;t.ins=0;for(const p of t.parts)p.count=0;} let w = 0, bc = 0, bm = 0, wl = 0;
    for (const v of list) {
      const df = LIGERO && focus ? Math.hypot(v.x - focus.x, v.z - focus.z) : 0; if (df > (MINIMO ? 130 : 170)) continue;
      const T = this.types[v.type];
      E.set(v.pitch + v.dynPitch, v.h, v.roll + v.dynRoll + ((v.broken&0x50?1:0)-(v.broken&0xa0?1:0))*.055,'YXZ'); Q.setFromEuler(E); M.compose(P3.set(v.x, v.y, v.z), Q, S1);
      const shade=v.dead?.11:1-Math.max(0,Math.min(.65,(100-v.hp)*.004+Math.max(...v.damage)*.20));
      if(this.imported.draw(v,M,shade,night,time,cockpit)){
        if(v.t.bare||(v.t.ownCabin&&v===cockpit))this.cabin(T,v,M);
        this.lamps(v,M,night);
        if(!v.dead&&v.driver&&night>.05){M2.makeTranslation(0,.1,v.t.L/2-1.2).premultiply(M);this.beams.setMatrixAt(bm,M2);M2.makeTranslation(0,v.t.lo[v.t.lo.length-2][1],v.t.L/2+.02).premultiply(M);this.cones.setMatrixAt(bm++,M2);}
        continue;
      }
      if (T.n >= CAP) continue; const i = T.n++;
      for(let j=0;j<5;j++)T.m[j].setMatrixAt(i,M);
      if(v===cockpit){M2.makeScale(0,0,0);T.m[4].setMatrixAt(i,M2);}
      if(!T.simple&&(v===cockpit||!focus||Math.hypot(v.x-focus.x,v.z-focus.z)<(MINIMO?14:60)))this.cabin(T,v,M);
      T.m[0].setColorAt(i,col.set(v.t.fleetColor?0xffffff:v.color).multiplyScalar(shade));T.m[1].setColorAt(i,col.setScalar(shade));
      for(const m of T.m.slice(0,2)){const a=m.geometry.attributes.bbDamage;a.setXYZW(i,...v.damage);a.needsUpdate=true;}
      for(let k=0;k<4;k++)if(!T.simple&&!(v.broken&(1<<k))){const p=T.parts[k];M2.makeTranslation(...partPosition(v.t,k)).premultiply(M);p.setMatrixAt(p.count++,M2);} T.m[3].setColorAt(i, col.setRGB(v.dead ? .02 : v.braking ? 1.6 : night > .3 ? .6 : .32, .01, .01));
      const on = !v.dead && v.driver; T.m[2].setColorAt(i, col.setScalar(v.dead ? .02 : on ? 1 : .3));
      for (let k = 0; k < 4; k++) { if(v.broken&(1<<(k+4)))continue;const f = k < 2 ? 1 : -1, s = k % 2 ? 1 : -1; E.set(v.spin, f > 0 ? v.steerA : 0, 0,'YXZ'); const mp=T.simple&&v.t.modelParts?.[k+4];M2.compose(mp?P3.set(mp[0],mp[1]-v.susp,mp[2]):P3.set(s * (v.t.W / 2 - .08), v.t.r - v.susp, f * v.t.wb / 2), Q.setFromEuler(E), new THREE.Vector3(.38, v.t.r, v.t.r)); M2.premultiply(M); if (df > 16 && wl < CAP * 4) this.lejos.setMatrixAt(wl++, M2); else this.wheels.setMatrixAt(w++, M2); }
      if (v.t.police) for (const s of [-1, 1]) { M2.makeTranslation(s * .36, 1.586, -.47).premultiply(M); this.beacon.setMatrixAt(bc, M2); const f = v.siren && Math.sin(time * 14 + s * 1.57) > 0; this.beacon.setColorAt(bc++, s > 0 ? col.setRGB(f ? 5 : .25, .02, .02) : col.setRGB(.02, f ? 5 : .25, .035)); }
      if (on && night > .05) { M2.makeTranslation(0, .1, v.t.L / 2 - 1.2).premultiply(M); this.beams.setMatrixAt(bm, M2); M2.makeTranslation(0, v.t.truck ? .95 : v.t.lo[v.t.lo.length - 2][1], v.t.L / 2 + .02).premultiply(M); this.cones.setMatrixAt(bm++, M2); }
    }
    for(const d of debris){if(this.imported.drawDebris(d))continue;const t=TYPES[d.type];E.set(d.rx,d.ry,d.rz,'YXZ');M2.compose(P3.set(d.x,d.y,d.z),Q.setFromEuler(E),d.k>=4?new THREE.Vector3(.38,t.r,t.r):S1);if(d.k>=4)this.wheels.setMatrixAt(w++,M2);else {const p=this.types[d.type].parts[d.k];p.setMatrixAt(p.count++,M2);}}
    for(const t of Object.values(this.types))for(const p of t.parts){p.visible=p.count>0;p.instanceMatrix.needsUpdate=true;}
    for (const t of Object.values(this.types)) for (let j=0;j<t.m.length;j++) {const m=t.m[j],n=j>=5?t.ins:t.n;m.count=n;m.visible=n>0; if(n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    if(this.lamp){this.lamp.count=this.lampN;this.lamp.visible=this.lampN>0;this.lamp.instanceMatrix.needsUpdate=this.lamp.instanceColor.needsUpdate=true;}this.imported.finish();if (this.lejos) { this.lejos.count = wl; this.lejos.visible = wl > 0; this.lejos.instanceMatrix.needsUpdate = true; } this.wheels.count = w; this.wheels.instanceMatrix.needsUpdate = true; this.beacon.count = bc; this.beacon.instanceMatrix.needsUpdate = true; this.beacon.instanceColor.needsUpdate = true;
    this.beams.count = bm; this.beams.visible = bm > 0; this.beams.instanceMatrix.needsUpdate = true; this.beamMat.opacity = night * .75; this.headMat.color.setScalar(.75 + night * 3);
    this.cones.count = bm; this.cones.visible = bm > 0; this.cones.instanceMatrix.needsUpdate = true; this.coneMat.uniforms.k.value = night * (.1 + sky.fog * .3 + sky.rain * .22);
  }
}

export class Vehicle {
  constructor(type, x, z, h, color) {
    this.type = type; this.t = TYPES[type]; this.x = x; this.z = z; this.h = h; this.color = this.t.fleetColor ?? color ?? this.t.paint[Math.floor(Math.random() * this.t.paint.length)];
    this.y = heightAt(x, z); this.vx = this.vz = this.vy = 0; this.pitch = this.roll = this.dynPitch = this.dynRoll = 0; this.steerA = 0; this.spin = 0; this.susp = 0;
    this.throttle = 0; this.steer = 0; this.hand = false; this.hp = 100; this.damage=[0,0,0,0];this.hitSites=[];this.broken=0; this.driver = null; this.braking = false; this.air = false; this.skid = 0; this.impact = 0; this.stuck = 0; this.rev = 0; this.wet = 0; this.sleep = false;
  }
  get speed() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }
  step(dt) {
    const t = this.t; let fx = Math.sin(this.h), fz = Math.cos(this.h), vf = this.vx * fx + this.vz * fz, vl = this.vx * fz - this.vz * fx; // vl > 0: hacia la izquierda
    if (!this.throttle && !this.driver && Math.abs(vf) + Math.abs(vl) < .15 && !this.air) { this.vx = this.vz = 0; this.braking = false; this.steerA *= .95; if (this.settled) return; this.settled = true; } else this.settled = false;
    const missing=[4,5,6,7].filter(k=>this.broken&(1<<k)).length,wheelK=1-missing*.05;
    const surf = surfaceAt(this.x, this.z), off = surf < SURF.walk && !t.offroad, th = this.dead ? 0 : this.throttle;
    if (!this.air) {
      this.braking = false;
      if (th && Math.sign(th) !== Math.sign(vf) && Math.abs(vf) > .8) { vf += th * 17 * dt; this.braking = true; }
      else if (th > 0) vf += th * t.acc * wheelK * Math.max(0, 1 - (vf / (t.vmax * wheelK * (off ? .62 : 1))) ** 2) * dt;
      else if (th < 0) vf += th * t.acc * wheelK * .7 * Math.max(0, 1 + vf / 11) * dt;
      vf -= vf * (off ? .32 : .09) * dt; if (!th) vf -= clamp(vf, -1, 1) * 1.6 * dt;
      if (this.hand || !this.driver) { vf -= clamp(vf, -1, 1) * (this.hand ? 7 : 4) * dt; this.braking = this.hand; }
      const max = lerp(.62, .1, clamp(Math.abs(vf) / 42, 0, 1)); this.steerA += clamp(this.steer * max - this.steerA, -3.2 * dt, 3.2 * dt);
      let yaw = vf * Math.tan(this.steerA) / t.wb; const g = t.grip * wheelK * (this.gripK ?? 1) * (off ? .7 : 1), lim = g * 1.5 / Math.max(4, Math.abs(vf)); if (!this.hand) yaw = clamp(yaw, -lim, lim); else yaw *= 1.55;
      this.h += yaw * dt; const keep = Math.exp(-(this.hand ? 1.3 : g * (Math.abs(vl) > 5 ? .45 : .9)) * dt);
      const nfx = Math.sin(this.h), nfz = Math.cos(this.h), px = this.vx, pz = this.vz; this.vx = fx * vf + fz * vl; this.vz = fz * vf - fx * vl;
      vf = this.vx * nfx + this.vz * nfz; vl = (this.vx * nfz - this.vz * nfx) * keep; fx = nfx; fz = nfz;
      vf -= 9.8 * Math.sin(-this.pitch) * dt * .55; this.vx = fx * vf + fz * vl; this.vz = fz * vf - fx * vl;
      const af = ((this.vx - px) * fx + (this.vz - pz) * fz) / dt; this.skid = Math.abs(vl) > 2.6 || (this.hand && Math.abs(vf) > 4) ? clamp(Math.abs(vl) / 6 + .2, 0, 1) : 0;
      this.dynPitch = lerp(this.dynPitch, clamp(-af * .0045, -.05, .05), 1 - Math.exp(-7 * dt)); this.dynRoll = lerp(this.dynRoll, clamp(-yaw * vf * .006, -.08, .08), 1 - Math.exp(-7 * dt));
    } else this.skid = 0;
    this.spin += vf / t.r * dt;
    const sx = this.x, sz = this.z; let hit = false;
    this.x = clamp(this.x + this.vx * dt, X0 + 12, X0 + W - 12); this.z = clamp(this.z + this.vz * dt, Z0 + 12, Z0 + D - 12);
    // muros
    for (const o of [.36, 0, -.36]) {
      const ox = fx * o * (t.hL ?? t.L), oz = fz * o * (t.hL ?? t.L), c = collide(this.x + ox, this.z + oz, (t.hW ?? t.W) * .52, this.y + .3); if (!c.hit) continue; hit = true;
      this.x = c.x - ox; this.z = c.z - oz; const vn = this.vx * c.nx + this.vz * c.nz;
      if (vn < 0) { this.vx -= c.nx * vn * 1.28; this.vz -= c.nz * vn * 1.28; this.vx *= .97; this.vz *= .97; this.h += clamp((fx * c.nz - fz * c.nx) * -o * vn * .02, -.05, .05); if (vn < -3) this.hurt(-vn,-c.nx,-c.nz,o*t.L); }
    }
    if (hit) { const real = Math.hypot(this.x - sx, this.z - sz) / dt + 1, s = Math.hypot(this.vx, this.vz); if (s > real) { this.vx *= real / s; this.vz *= real / s; } } // trabado contra un muro: la rapidez es la real
    if (Math.abs(vf) > 5 && hitLamps(this, vf)) { this.vx *= .82; this.vz *= .82; this.hurt(4.5); }
    // terreno
    const a = t.wb / 2, b = t.W / 2, yF = heightAt(this.x + fx * a, this.z + fz * a), yB = heightAt(this.x - fx * a, this.z - fz * a), yL = heightAt(this.x + fz * b, this.z - fx * b), yR = heightAt(this.x - fz * b, this.z + fx * b), g = (yF + yB) / 2;
    const sea = surf === SURF.sea; if (sea) { this.wet += dt; this.y = Math.max(this.y - dt * 1.1, -2.6); this.vx *= Math.exp(-2.2 * dt); this.vz *= Math.exp(-2.2 * dt); if (this.wet > .8) this.throttle = 0; if (this.wet > 2) this.dead = true; return; }
    this.wet = 0; const rate = (g - (this.lastG ?? g)) / dt; this.lastG = g; this.vy -= 22 * dt; this.y += this.vy * dt;
    if (this.y <= g + .02) { if (this.air && this.vy < -7) this.hurt(-this.vy * .8); this.y = g; this.vy = clamp(rate, -9, 9); this.air = false; } else if (this.y > g + .14) this.air = true;
    const k = 1 - Math.exp(-(this.air ? 1.2 : 14) * dt); if (!this.air) { this.pitch = lerp(this.pitch, -Math.atan2(yF - yB, t.wb), k); this.roll = lerp(this.roll, Math.atan2(yL - yR, t.W), k); }
  }
  repair(){this.hp=100;this.burn=0;this.damage.fill(0);this.hitSites.length=0;this.broken=0;this.dead=false;this.boomed=false;this.color=this.t.fleetColor??this.color;}
  hurt(v,nx,nz,contact=0) { damageVehicle(this,v,nx,nz,contact);this.impact = Math.max(this.impact, v); if (this.onImpact) this.onImpact(v); if (v > 5) this.hp -= (v - 4.5) * .95 * (this.hurtK ?? 1) / Math.sqrt(this.t.mass); }
}
/** Choque entre dos vehículos, con tres círculos cada uno. */
export function collideVehicles(a, b) {
  const R = (a.t.L + b.t.L) / 2, dx0 = b.x - a.x, dz0 = b.z - a.z; if (dx0 * dx0 + dz0 * dz0 > R * R || Math.abs(a.y - b.y) > 2.2) return 0;
  const afx = Math.sin(a.h), afz = Math.cos(a.h), bfx = Math.sin(b.h), bfz = Math.cos(b.h); let deep = 0, nx = 0, nz = 0, ao = 0, bo = 0; const r = (a.t.W + b.t.W) * .52;
  for (const i of [.34, .11, -.11, -.34]) for (const j of [.34, .11, -.11, -.34]) { const dx = b.x + bfx * j * b.t.L - a.x - afx * i * a.t.L, dz = b.z + bfz * j * b.t.L - a.z - afz * i * a.t.L, d = Math.hypot(dx, dz) || .01; if (r - d > deep) { deep = r - d; nx = dx / d; nz = dz / d; ao = i * a.t.L; bo = j * b.t.L; } }
  if (!deep) return 0;
  const ma = a.t.mass, mb = b.t.mass, s = ma + mb; a.x -= nx * deep * mb / s; a.z -= nz * deep * mb / s; b.x += nx * deep * ma / s; b.z += nz * deep * ma / s; a.settled = b.settled = false;
  const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rel >= 0) return 0; const J = -1.25 * rel * ma * mb / s;
  a.vx -= nx * J / ma; a.vz -= nz * J / ma; b.vx += nx * J / mb; b.vz += nz * J / mb;
  // giro: torque de la normal aplicada fuera del centro
  a.h += clamp((afz * nx - afx * nz) * -ao * J / ma * .028, -.12, .12); b.h += clamp((bfz * nx - bfx * nz) * bo * J / mb * .028, -.12, .12);
  if (rel < -2.5) { a.hurt(-rel * mb / s * 1.5,nx,nz,ao); b.hurt(-rel * ma / s * 1.5,-nx,-nz,bo); } return -rel;
}
