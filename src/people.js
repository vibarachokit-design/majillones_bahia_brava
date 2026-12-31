// Personas: cuerpo articulado, animación por código y dibujo por lotes
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { heightAt, surfaceAt, SURF, collide, clamp, lerp, wrapAngle, X0, Z0, W, D } from './world.js';
import { pick } from './geo.js';
import { Builder } from './geo.js';
import { jacket, belt, shoeDetails, pantsDetails, braidDetails, hands } from './character-details.js';
import { HERO_HEADS } from './hero-models.js';
import { cloth, skinSurface } from './surface.js';
import { faceMorphs,muscleMorph,facialWeights } from './expressions.js';
import { uvProject,pbrMaps,applyPBR } from './pbr.js';
import { gente } from './gente.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CAP = 64;
/** Cuerpo por secciones [y, radio x, radio z, corrimiento z], con superficie lisa */
const tube = (S, n = 24, folds=0) => { const P = [], I = []; for (const [y, rx, rz = rx, oz = 0] of S) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const f=1+folds*(.52*Math.sin(y*69+a*2.6)+.25*Math.sin(y*101-a*5)+.23*Math.cos(y*38+a*3)); P.push(Math.sign(c) * Math.abs(c) ** .86 * rx*f, y, Math.sign(s) * Math.abs(s) ** .92 * rz*f + oz); }
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal, q = new THREE.Vector3(), r = new THREE.Vector3(); for (let j = 0; j < S.length; j++) { const u = j * (n + 1), w = u + n; q.fromBufferAttribute(N, u).add(r.fromBufferAttribute(N, w)).normalize(); N.setXYZ(u, q.x, q.y, q.z); N.setXYZ(w, q.x, q.y, q.z); } return g; };
const torso = tube([[.64, .004], [.632, .058, .056], [.612, .09, .07], [.594, .138, .082], [.572, .182, .094], [.545, .207, .104], [.5, .211, .114, .004], [.42, .2, .122, .01], [.32, .184, .118, .008], [.2, .168, .108], [.1, .164, .108], [.02, .168, .112], [-.015, .166, .11], [-.02, .1, .07]],32,.030);
const hips = tube([[.13, .145, .09], [.04, .15, .094], [-.03, .168, .12, -.006], [-.085, .15, .108], [-.12, .08, .07], [-.125, .004]]);
const armU=tube([[.046,.0005],[.040,.034,.042],[.020,.057,.062],[-.025,.067,.064],[-.079,.068,.065],[-.145,.063,.062],[-.199,.056,.055],[-.246,.05,.052],[-.292,.047,.049],[-.304,.036,.037]],24,.022);
const armL=tube([[.052,.032,.031],[.027,.046,.045],[-.008,.05,.051],[-.055,.053,.048],[-.107,.048,.042],[-.17,.038,.035],[-.239,.027,.027],[-.284,.024,.026],[-.300,.018,.019]],24,.035);
const legU=tube([[.066,.0005,.0005],[.04,.075,.087],[.00,.091,.105],[-.07,.091,.102],[-.15,.085,.095],[-.25,.078,.084],[-.335,.064,.069],[-.407,.059,.061],[-.458,.056,.059],[-.481,.035,.04]],26,.045);
const legL=tube([[.047,.036,.039],[.026,.058,.065],[0,.064,.067],[-.058,.061,.071,-.01],[-.135,.058,.066,-.012],[-.199,.049,.055],[-.284,.047,.05],[-.347,.05,.056],[-.397,.055,.064],[-.422,.049,.054]],24,.063);
// Cabeza con mandíbula, nariz y orejas; la cara (ojos, cejas y boca) va aparte, con sus colores
const headG = (() => { const g = new THREE.SphereGeometry(.125, 22, 18).scale(.9, 1.15, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), k = clamp(-y / .14, 0, 1); p.setX(i, p.getX(i) * (1 - .26 * k * k)); if (z > 0) p.setZ(i, z * (1 - .05 * Math.exp(-((y - .025) ** 2) / .0006)) + .012 * k); } g.computeVertexNormals();
  const nose = new THREE.ConeGeometry(.018, .055, 7).rotateX(-.28).translate(0, -.008, .128), tip = new THREE.SphereGeometry(.0175, 8, 6).translate(0, -.03, .131), ear = s => new THREE.SphereGeometry(.03, 8, 8).scale(.35, 1.05, .7).translate(s * .112, -.005, -.005); return mergeGeometries([g, nose, tip, ear(1), ear(-1)].map(q => q.toNonIndexed())); })();
const faceG = (() => { const b = new Builder(), s = (x, y, z, r, c, sx = 1, sy = 1, sz = 1) => b.geo(new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz), c, new THREE.Matrix4().makeTranslation(x, y, z));
  for (const q of [-1, 1]) { s(q * .041, .02, .1015, .014, 0xe9e4dc, 1.2, .54, .5); s(q * .041, .02, .1125, .0062, 0x24150c, 1, .94, .48); b.box(q * .042, .041, .1135, .04, .0055, .006, 0x1d140f, 0, 0, -q * .12); b.box(q * .042, .031, .113, .036, .004, .008, 0x2a1b14, 0, 0, -q * .1); }
  s(0, -.066, .1165, .024, 0x8a4a40, 1.05, .22, .42); b.box(0, -.0675, .1255, .04, .0025, .004, 0x4a211c); return b.build(); })();
const hairG = (() => {
  const pos=[],uv=[],idx=[],N=36,M=14;
  for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
    const a=i/N*Math.PI*2, front=Math.max(0,Math.sin(a)), rear=Math.max(0,-Math.sin(a));
    const hairline=1.52-.30*front+.38*rear+.085*Math.sin(a*5)*front;
    const t=(j/M)*hairline, wave=.003*Math.sin(a*19+t*9)+.003*Math.sin(a*9-t*14);
    const r=.127+wave+.008*Math.sin(t*2);
    pos.push(-r*.94*Math.cos(a)*Math.sin(t),r*1.15*Math.cos(t)+.003,r*1.02*Math.sin(a)*Math.sin(t));uv.push(i/N,j/M);
    if(j<M&&i<N){const q=j*(N+1)+i;idx.push(q,q+1,q+N+1,q+N+1,q+1,q+N+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  // Dirección de las normales hacia el exterior
  const n=g.attributes.normal,p=g.attributes.position;if(n.getY(3)<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals();}
  return g;
})();
export const PARTS = {
  ...Object.fromEntries(HERO_HEADS.flatMap((h,i)=>[['heroHead'+i,[h.head,1,'detail']],['heroFace'+i,[h.face,1,'detail']],['heroHair'+i,[h.hair,1,'detail']]])), // geometría, cantidad por persona, color
  jacket0: [jacket(0), 1, 'detail'], jacket1: [jacket(1), 1, 'detail'], jacket2: [jacket(2), 1, 'detail'], belt: [belt, 1, 'detail'], shoeDetail: [shoeDetails.clone().translate(0,.42,0), 2, 'detail'], pantsDetail: [pantsDetails, 2, 'detail'], braidDetail: [braidDetails, 1, 'detail'],
  torsoF: [torso.clone().scale(.87,1,.95), 1, 'shirt'], headF: [headG.clone().scale(.92,.98,.97), 1, 'skin'], faceF: [faceG.clone().scale(.92,.98,.97), 1, 'face'],
  torso: [torso, 1, 'shirt'], hips: [hips, 1, 'pants'], head: [headG, 1, 'skin'], face: [faceG, 1, 'face'], collar: [new THREE.TorusGeometry(.061,.008,8,24).rotateX(1.4).translate(0,.585,.008), 1, 'shirt'], hand: [hands.clone().translate(0,.285,0), 2, 'skin'], neck: [new THREE.CylinderGeometry(.055, .065, .14, 8), 1, 'skin'],
  hair: [hairG, 1, 'hair'], brim: [new THREE.CylinderGeometry(.15, .15, .025, 14).scale(.85, 1, 1.1).translate(0, .06, .07), 1, 'cap'],
  braid: [new THREE.CapsuleGeometry(.032, .3, 3, 8).rotateX(.16).translate(.06, -.23, -.12), 1, 'braid'], beard: [new THREE.SphereGeometry(.122, 14, 6, 0, 6.29, 2.05, 1.1).scale(.92, 1.2, 1.08).translate(0, -.004, .01), 1, 'beard'],
  armU: [armU, 2, 'shirt'], armL: [armL, 2, 'skin'], armSleeve:[armL.clone().scale(1.05,1,1.05),2,'shirt'], legU: [legU, 2, 'pants'], legL: [legL, 2, 'pants'], shoe: [new RoundedBoxGeometry(.105, .09, .26, 2, .035).translate(0, 0, .055), 2, 'shoes'],
};
const clothNames=['torso','torsoF','hips','armU','armSleeve','legU','legL','collar'];
for(const key of clothNames){const g=PARTS[key][0],p=g.attributes.position,a=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=.85+.10*Math.sin(y*33+x*20)*Math.sin(z*40+y*14)+.03*Math.cos(x*72+z*86);a.push(u,u,u);}g.setAttribute('color',new THREE.Float32BufferAttribute(a,3));}
// Fine surface and morph targets on the original protagonist meshes.
for(const k of Object.keys(PARTS)){
 const g=PARTS[k][0];
 if(k.startsWith('heroHead')||k.startsWith('heroFace')){faceMorphs(g,k.startsWith('heroFace'));uvProject(g,'skin');}
 else if(clothNames.includes(k)||k.startsWith('jacket'))uvProject(g,'cloth');else if(PARTS[k][2]==='skin')uvProject(g,'skin');
}
for(const [key,center,width,amp] of [['armU',-.115,.09,.17],['armL',-.1,.08,.10],['armSleeve',-.11,.08,.11],['legU',-.19,.14,.13],['legL',-.125,.10,.12]])muscleMorph(PARTS[key][0],center,width,amp);
const CLOTH = cloth(new THREE.MeshStandardMaterial({roughness:.88,vertexColors:true})), SKINM = new THREE.MeshStandardMaterial({roughness:.68}), DETAIL = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,side:THREE.DoubleSide});
const HERO_SKIN=skinSurface(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,side:THREE.DoubleSide}));
const SKIN_DETAIL=new THREE.MeshStandardMaterial({roughness:.68});
const HERO_CLOTH=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,side:THREE.DoubleSide});
export async function loadPeoplePBR(){try{const maps=await pbrMaps();applyPBR(HERO_SKIN,'skin',maps);applyPBR(SKIN_DETAIL,'skin',maps);applyPBR(CLOTH,'cloth',maps);applyPBR(HERO_CLOTH,'cloth',maps);}catch(e){console.warn('PBR procedural de respaldo',e);}}
const meshes = {}, morphHelpers={}; const col = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function initPeople(scene) { for (const [k, [g, n]] of Object.entries(PARTS)) { const m = new THREE.InstancedMesh(g, k.startsWith('heroHead')?HERO_SKIN:k.startsWith('jacket')?HERO_CLOTH:PARTS[k][2] === 'detail' || PARTS[k][2] === 'face' ? DETAIL : clothNames.includes(k) ? CLOTH : PARTS[k][2]==='skin'?SKIN_DETAIL:SKINM, CAP * n); if(g.morphAttributes.position?.length){const helper=new THREE.Mesh(g);morphHelpers[k]=helper;m.setMorphAt(0,helper);}m.count = 0; m.frustumCulled = false; m.castShadow = true; m.renderOrder = 2; m.setColorAt(0, col); scene.add(m); meshes[k] = m; } }

const SKIN = [0xc68e68, 0xb07a55, 0xd8a581, 0x9a6644, 0xe0b594], HAIR = [0x17120f, 0x2b1d14, 0x3d2a1c, 0x6b6560, 0x120f12], SHIRT = [0xc8442e, 0x2f6fa5, 0xe8e2d4, 0x3c3f45, 0xd8a838, 0x5f8a5a, 0x7a4a80, 0x9fb8c8, 0xe07a3a, 0x222831], PANTS = [0x2b3a52, 0x3c3a38, 0x6b5a44, 0x1d2026, 0x55606a];
const O = () => new THREE.Object3D();
export class Person {
  constructor(x, z, look = {}) {
    this.x = x; this.z = z; this.y = heightAt(x, z); this.h = Math.random() * 6.28; this.vx = this.vz = this.vy = 0; this.phase = Math.random() * 6; this.gait = 0; this.hp = 100; this.down = 0; this.punch = 0; this.swim = false; this.hidden = false; this.air = false; this.lean = 0;
    this.look = { skin: pick(SKIN), hair: pick(HAIR), shirt: pick(SHIRT), pants: pick(PANTS), shoes: pick([0x1a1a1a, 0xe8e8e8, 0x5a3a24]), cap: null, scale: .94 + Math.random() * .12, ...look };
    const r = this.root = O(), b = this.body = O(); r.add(b); b.position.y = .94; r.scale.setScalar(this.look.scale);
    const j = this.j = { spine: O(), head: O(), aL: O(), aR: O(), fL: O(), fR: O(), lL: O(), lR: O(), sL: O(), sR: O() };
    b.add(j.spine, j.lL, j.lR); j.chest=O();j.spine.add(j.chest,j.head, j.aL, j.aR); j.head.position.y = .76; const sh = this.look.style === 1 ? .178 : .204; j.aL.position.set(sh, .53, 0); j.aR.position.set(-sh, .53, 0); j.fL.position.y = j.fR.position.y = -.27; j.aL.add(j.fL); j.aR.add(j.fR);j.wristL=O();j.wristR=O();j.fL.add(j.wristL);j.fR.add(j.wristR);j.wristL.position.y=j.wristR.position.y=-.285;this.gazeYaw=0;this.gazePitch=0;
    j.lL.position.set(.092, -.02, 0); j.lR.position.set(-.092, -.02, 0); j.sL.position.y = j.sR.position.y = -.43; j.lL.add(j.sL); j.lR.add(j.sR);
    j.neck = O(); j.neck.position.y = .62; j.spine.add(j.neck);
    j.footL=O(); j.footR=O(); j.sL.add(j.footL); j.sR.add(j.footR); j.footL.position.y=j.footR.position.y=-.42;
  }
  /** Mueve hacia (dx, dz) a una rapidez; resuelve muros, gravedad y agua. */
  move(dt, dx, dz, speed) {
    if (this.down > 0) { this.down -= dt; dx = dz = 0; speed = 0; }
    const len = Math.hypot(dx, dz), sea = surfaceAt(this.x, this.z) === SURF.sea && this.y < .6; this.swim = sea; if (sea) speed = Math.min(speed, 2.4);
    const tx = len ? dx / len * speed : 0, tz = len ? dz / len * speed : 0, k = 1 - Math.exp(-(this.air || this.down > 0 ? 1.5 : 11) * dt);
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    if (len && this.down <= 0) this.h += clamp(wrapAngle(Math.atan2(dx, dz) - this.h), -10 * dt, 10 * dt);
    this.x = clamp(this.x + this.vx * dt, X0 + 8, X0 + W - 8); this.z = clamp(this.z + this.vz * dt, Z0 + 8, Z0 + D - 8);
    const c = collide(this.x, this.z, .34, this.y + .35); if (c.hit) { this.x = c.x; this.z = c.z; const vn = this.vx * c.nx + this.vz * c.nz; if (vn < 0) { this.vx -= vn * c.nx; this.vz -= vn * c.nz; } }
    const g = sea ? -1.02 : heightAt(this.x, this.z); this.vy -= 20 * dt; this.y += this.vy * dt; if (this.y <= g || (!this.air && this.y < g + .3 && this.vy <= 0)) { this.y = sea ? lerp(this.y, g, .2) : g; this.vy = 0; this.air = false; } else this.air = true;
    this.gait = Math.hypot(this.vx, this.vz); this.phase += this.gait * dt * lerp(2.35, 1.5, clamp(this.gait / 7, 0, 1)); if (this.punch > 0) this.punch -= dt;
  }
  pose(dt, time) {
    if (this.look.modelo && gente.listo) return; // lo anima gente.js
    this.faceWeights=facialWeights(this,time);const j=this.j, cycle=this.phase*1.35, s=Math.sin(cycle), c=Math.cos(cycle), w=clamp(this.gait/1.6,0,1), run=clamp((this.gait-2.6)/4,0,1);
    const A=lerp(.38,.78,run)*w, breath=Math.sin(time*2.2+this.x*.061), idle=1-w; let lie=0;
    const kick=(a)=>Math.pow(Math.max(0,Math.cos(a)),1.65)*lerp(.78,1.90,run)*w;
    j.lL.rotation.set(-s*A, .025*w, .025*w); j.lR.rotation.set(s*A,-.025*w,-.025*w);
    j.sL.rotation.set(kick(cycle)+.045,0,0); j.sR.rotation.set(kick(cycle+Math.PI)+.045,0,0);
    const arm=A*lerp(.72,1.0,run), elbow=lerp(.22,1.30,run);
    j.aL.rotation.set(s*arm-run*.11, -.045, .09+run*.14); j.aR.rotation.set(-s*arm-run*.11, .045,-.09-run*.14);
    j.fL.rotation.set(-elbow-w*.12*(1+s),0,.05); j.fR.rotation.set(-elbow-w*.12*(1-s),0,-.05);
    this.body.position.set(.018*s*w+.012*Math.sin(time*1.6)*idle,.936+.022*(1-Math.cos(cycle*2))*w+.003*breath*idle-.015*run,0);
    this.body.rotation.set(.012*breath*idle,-s*.079*w+.018*idle*Math.sin(time*1.4),.032*s*w+.018*idle*Math.sin(time*1.6));
    j.chest.scale.set(1+.007*breath,1+.004*breath,1+.018*breath);
    j.spine.rotation.set(.17*run+.019*breath, s*.15*w+.015*idle*Math.sin(time*.9), -.036*s*w);
    j.head.rotation.set(-run*.09+.02*breath*idle+this.gazePitch, this.gazeYaw+idle*Math.sin(time*.7+this.z*.03)*.08-s*.035*w, .018*s*w);
    const wrist=.12*w; j.wristL.rotation.set(-.035-s*wrist,.10*s*w,.055+.035*breath*idle);j.wristR.rotation.set(-.035+s*wrist,.10*s*w,-.055-.035*breath*idle);
    if (this.air && !this.swim) { j.lL.rotation.x = -.7; j.sL.rotation.x = .9; j.lR.rotation.x = .25; j.aL.rotation.z = .8; j.aR.rotation.z = -.8; }
    if (this.punch > 0) { const p = Math.sin(clamp(this.punch / .32, 0, 1) * Math.PI), a = this.alt ? j.aL : j.aR, f = this.alt ? j.fL : j.fR; a.rotation.x = -1.55 * p - .3; f.rotation.x = -1.6 * (1 - p); j.spine.rotation.y += (this.alt ? -.4 : .4) * p; (this.alt ? j.aR : j.aL).rotation.x = -.8; (this.alt ? j.fR : j.fL).rotation.x = -1.7; }
    if (this.handsUp) { j.aL.rotation.set(0, 0, 2.7); j.aR.rotation.set(0, 0, -2.7); j.fL.rotation.x = j.fR.rotation.x = -.3; }
    if (this.swim && this.down <= 0) { const q = time * 4; this.body.rotation.x = w ? 1.15 : .25; j.aL.rotation.set(-2.2 + Math.sin(q) * .9, 0, .4 + Math.cos(q) * .4); j.aR.rotation.set(-2.2 + Math.sin(q) * .9, 0, -.4 - Math.cos(q) * .4); j.lL.rotation.x = Math.sin(q * 1.6) * .4; j.lR.rotation.x = -Math.sin(q * 1.6) * .4; j.head.rotation.x = -.7 * w; }
    if (this.down > 0) lie = clamp(Math.min(this.downMax - this.down, this.down) * 4, 0, 1);
    if (lie) { this.body.rotation.x = -1.5 * lie; this.body.position.y = lerp(.94, .17, lie); j.aL.rotation.set(-.3, 0, 1.1); j.aR.rotation.set(-.2, 0, -1.4); j.lL.rotation.set(-.35, 0, .15); j.lR.rotation.set(.05, 0, -.2); j.sL.rotation.x = .6; j.spine.rotation.set(0, 0, 0); }
    j.footL.rotation.set(-.50*j.sL.rotation.x-clamp(j.lL.rotation.x,-.6,.6)*.55+.06*Math.sin(cycle)*w, .045*w, .025*s*w); j.footR.rotation.set(-.50*j.sR.rotation.x-clamp(j.lR.rotation.x,-.6,.6)*.55-.06*Math.sin(cycle)*w,-.045*w,-.025*s*w);
    this.root.position.set(this.x, this.y, this.z); this.root.rotation.set(0, this.h, 0); this.root.updateMatrixWorld(true);
  }
  knock(vx, vz, up, dmg) { this.vx = vx; this.vz = vz; this.vy = up; this.air = up > 1; this.hp -= dmg; this.down = this.downMax = this.hp <= 0 ? 14 : 2.6; }
}
// Atención social: selección de persona próxima en el campo visual y transición amortiguada.
export function updateGaze(list,dt){
 const k=1-Math.exp(-5*Math.max(0,dt));for(const p of list){if(p.hidden)continue;let yaw=0,pitch=0,best=8.5;
 if(p.down<=0&&!p.swim&&!p.handsUp&&p.punch<=0)for(const q of list){if(p===q||q.hidden||q.down>0)continue;const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(d<.55||d>=best)continue;const angle=wrapAngle(Math.atan2(dx,dz)-p.h);if(Math.abs(angle)>1.28)continue;best=d;yaw=clamp(angle,-.90,.90);pitch=clamp(-Math.atan2(q.y-p.y+(q.look.scale-p.look.scale)*1.60,d),-.24,.24);}
 p.gazeYaw=lerp(p.gazeYaw,yaw,k);p.gazePitch=lerp(p.gazePitch,pitch,k);
 }}
export function drawPeople(list) {
  const n = Object.fromEntries(Object.keys(meshes).map(k => [k, 0]));
  const put = (k, o, c, hide=false,weights=null) => { const m = meshes[k], i = n[k]++; m.setMatrixAt(i, hide ? ZERO : o.matrixWorld); m.setColorAt(i, col.set(c ?? 0));if(morphHelpers[k]){const h=morphHelpers[k];h.morphTargetInfluences.fill(0);if(weights)for(let j=0;j<weights.length;j++)h.morphTargetInfluences[j]=weights[j];m.setMorphAt(i,h);} };
  let q = 0; for (const p of list) {
    if (p.hidden || (p.look.modelo && gente.listo) || q++ >= CAP) continue; const j = p.j, L = p.look; put(L.style === 1 ? 'torsoF' : 'torso', j.chest, L.shirt); if (L.style != null) { put('jacket'+L.style, j.chest, 0xffffff); put('belt', p.body, 0xffffff); } put('hips', p.body, L.pants); if(L.style!=null) put('heroHead'+L.style,j.head,0xffffff,false,p.faceWeights); else put('head', j.head, L.skin); put('neck', j.neck, L.skin); if(L.style!=null) put('heroFace'+L.style,j.head,0xffffff,false,p.faceWeights); else put('face', j.head, 0xffffff); put('collar', j.chest, L.shirt); if(L.style!=null) put('heroHair'+L.style,j.head,0xffffff); else put('hair', j.head, L.cap ?? L.hair); put('brim', j.head, L.cap, L.cap == null); if (L.braid != null) { put('braid', j.head, L.braid); put('braidDetail', j.head, 0xffffff); } if (L.beard != null && L.style==null) put('beard', j.head, L.beard);
    for (const s of ['L', 'R']) { put('armU', j['a' + s], L.shirt,false,[clamp(Math.abs(j['f'+s].rotation.x)/1.5,0,1)]); put(L.style===0||L.style===2?'armSleeve':'armL', j['f' + s], L.sleeve ?? L.skin,false,[clamp(Math.abs(j['f'+s].rotation.x)/1.5,0,1)]); put('hand', j['wrist' + s], L.skin); put('legU', j['l' + s], L.pants,false,[clamp(Math.abs(j['l'+s].rotation.x),0,1)]); put('legL', j['s' + s], L.pants,false,[clamp(j['s'+s].rotation.x/1.4,0,1)]); put('shoe', j['foot' + s], L.shoes); if (L.style != null) { put('shoeDetail', j['foot' + s], 0xffffff); put('pantsDetail', j['l' + s], 0xffffff); } }
  }
  for (const [k, m] of Object.entries(meshes)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;if(m.morphTexture)m.morphTexture.needsUpdate=true; }
}
