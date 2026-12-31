// Flota de detalle: modelos suministrados por el usuario, optimizados para instancias PBR.
import { LIGERO, MINIMO } from './movil.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { partPosition } from './vehicle-damage.js';
const KEYS=['policia','deportivo','sedan','camioneta','clasico','station','furgon','ambulancia','reparto','bomba','horquilla'],MAX_NEAR=MINIMO?3:LIGERO?5:10,MAX_PART=140;
const P=new THREE.Vector3(),M=new THREE.Matrix4(),E=new THREE.Euler(0,0,0,'YXZ'),Q=new THREE.Quaternion(),S=new THREE.Vector3(1,1,1),C=new THREE.Color();
const cap=(v,a,b)=>Math.max(a,Math.min(b,v));
export function classifyTriangle(role,t,x,y,z){
 if(role.startsWith('part0'))return 0;
 if(role==='wheel')return 4+(z>=0?0:2)+(x>=0?1:0);
 if(role==='wheel2')return x>=0?9:8; // tercer eje: gira, pero no dobla ni se suelta
 if(role==='mirror')return x>=0?3:2;
 if(t.name==='Pampino'&&role==='detail'&&Math.abs(x)>t.W*.45&&y>.63&&y<1.05&&z>t.L*.30&&z<t.L*.47)return x>=0?3:2;
 // Use exterior lower fascia (not interior, windows or hood) as the replaceable bumper area.
 if(['paint','detail','coat'].includes(role) && y<Math.min(.64,t.r*1.85) && Math.abs(z)>t.L*.421)return z>=0?0:1;
 return -1;
}
export function geometryPartitions(geo,role,t){
 const p=geo.attributes.position,ix=geo.index?.array,n=ix?.length??p.count,groups=new Map();
 for(let i=0;i<n;i+=3){const a=ix?ix[i]:i,b=ix?ix[i+1]:i+1,c=ix?ix[i+2]:i+2;
  const k=classifyTriangle(role,t,(p.getX(a)+p.getX(b)+p.getX(c))/3,(p.getY(a)+p.getY(b)+p.getY(c))/3,(p.getZ(a)+p.getZ(b)+p.getZ(c))/3);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a,b,c);
 }
 const out=[];
 for(const [k,idx] of groups){const map=new Map(),orig=[],remap=[];for(const a of idx){if(!map.has(a)){map.set(a,orig.length);orig.push(a);}remap.push(map.get(a));}
 const g=new THREE.BufferGeometry();
 for(const [name,a] of Object.entries(geo.attributes)){const dest=new a.array.constructor(orig.length*a.itemSize);for(let i=0;i<orig.length;i++)for(let j=0;j<a.itemSize;j++)dest[i*a.itemSize+j]=a.isInterleavedBufferAttribute?a.data.array[orig[i]*a.data.stride+a.offset+j]:a.array[orig[i]*a.itemSize+j];g.setAttribute(name,new THREE.BufferAttribute(dest,a.itemSize,a.normalized));}
 g.setIndex(remap);g.computeBoundingBox();g.computeBoundingSphere();out.push({k,g});
 }return out;
}
// Local crumple: up to three accumulated collision sites, with creases, normals adjusted by
// finite differences and roughness/color response. No simulation of actual sheet-metal stress.
export function sculptDamage(mat,t){
 const old=mat.onBeforeCompile;mat.onBeforeCompile=(s,r)=>{old.call(mat,s,r);
 s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
 attribute vec4 bbHit0; attribute vec4 bbHit1; attribute vec4 bbHit2;
 varying float bbScuff;
 vec3 bbOne(vec3 p, vec4 h) {
   float rr = mix(.36, .82, clamp(h.w,0.,1.));
   vec3 d = p-h.xyz; float dist = length(d*vec3(1.,1.28,.85))/rr;
   float fall = exp(-dist*dist*2.8)*h.w;
   vec3 inward = -normalize(vec3(h.x/${(t.W/2).toFixed(3)},0.035,h.z/${(t.L/2).toFixed(3)}));
   float folds = .77+.23*cos(dist*15.+p.y*13.);
   return inward*fall*.42*folds+vec3(0.,-.07*fall*sin(p.x*22.+p.z*14.),0.);
 }
 vec3 bbDisplace(vec3 p){return p+bbOne(p,bbHit0)+bbOne(p,bbHit1)+bbOne(p,bbHit2);}
 `).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 vec3 bbN=normalize(objectNormal),bbT=normalize(cross(bbN,abs(bbN.y)>.91?vec3(1.,0.,0.):vec3(0.,1.,0.)));
 vec3 bbB=cross(bbN,bbT),bbPos=bbDisplace(position);
 objectNormal=normalize(cross(bbDisplace(position+bbT*.012)-bbPos,bbDisplace(position+bbB*.012)-bbPos));
 `).replace('#include <begin_vertex>',`#include <begin_vertex>
 transformed=bbDisplace(position);
 bbScuff=clamp(length(transformed-position)*2.6,0.,1.);
 `);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float bbScuff;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.44+vec3(.028),bbScuff*.72);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.86,bbScuff*.75);');
 };mat.customProgramCacheKey=()=> 'bb4-sculpt-'+t.L+'-'+t.W;return mat;
}
function roleOf(o){let p=o;while(p){if(p.name.startsWith('BB_'))return p.name.slice(3).replace(/_\d+$/,'').replace(/\.\d+$/,'');p=p.parent;}return 'detail';}
const partLike=r=>r.startsWith('detail_carbon')?'detail':r.startsWith('part0')?'part0':r.startsWith('beacon_green')?'beacon_green':r.startsWith('beacon_red')?'beacon_red':r.startsWith('label')?'label':r;
/** Copia de la geometría con los atributos compactos pasados a decimales */
function suelta(g){const o=new THREE.BufferGeometry();for(const [n,a] of Object.entries(g.attributes)){if(n!=='color'&&a.array instanceof Float32Array&&!a.isInterleavedBufferAttribute){o.setAttribute(n,a.clone());continue;}const k=n==='color'?3:a.itemSize,d=new Float32Array(a.count*k);for(let i=0;i<a.count;i++)for(let j=0;j<k;j++)d[i*k+j]=a.getComponent(i,j);o.setAttribute(n,new THREE.BufferAttribute(d,k));}if(g.index)o.setIndex(g.index.clone());return o;}
function slotFor(k,t){return partPosition(t,k);}
export class ImportedFleet{
 constructor(scene,types){this.scene=scene;this.types=types;this.models={};this.chosen=new Set();this.errors={};}
 async load(){
  const loader=new GLTFLoader();
  await Promise.all(KEYS.map(async k=>{try{
   const embedded=typeof document!=='undefined'&&document.getElementById('bb-model-'+k);
   let model;
   if(embedded){const s=atob(embedded.textContent.trim()),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);embedded.remove();model=await loader.parseAsync(a.buffer,'');}
   else model=await loader.loadAsync('/autos/'+k+'.glb');
   this.install(k,model.scene);
  }catch(e){this.errors[k]=String(e);console.warn('Auto simple de respaldo:',k,e);}}));
  return Object.keys(this.models);
 }
 install(key,root){
  const t=this.types[key],items=[],lejos={},bounds=Array.from({length:10},()=>new THREE.Box3());
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position)return;
   const role=partLike(roleOf(o)),g=suelta(o.geometry).applyMatrix4(o.matrixWorld);
   if(role.startsWith('lejos')){lejos[role.slice(6)]=g;return;}
   for(const {k, g:part} of geometryPartitions(g,role,t)){if(k>=0)bounds[k].union(part.boundingBox);items.push({k,role,g:part,mat:o.material});}
   g.dispose();
  });
  // The physical pivots match the actual source wheels and mirrors. Fallback pivot for missing piece.
  const pivots=bounds.map((b,i)=>b.isEmpty()?slotFor(i,t):b.getCenter(new THREE.Vector3()).toArray());
  t.modelParts=pivots;const list=[];
  // Meshes grouped by material by Blender, then partitioned into body and detachable sections.
  for(const item of items){const {k,role,g}=item;if(k>=0)g.translate(...pivots[k].map(x=>-x));
   const mat=role.startsWith('beacon')?new THREE.MeshBasicMaterial({color:item.mat.color??0xffffff}):item.mat.clone(),canDent=k<0&&['paint','coat','detail','roof','label'].includes(role);
   if(t.tint&&role==='paint')mat.color.set(0xffffff);
   if(canDent){sculptDamage(mat,t);for(let j=0;j<3;j++)g.setAttribute('bbHit'+j,new THREE.InstancedBufferAttribute(new Float32Array(MAX_NEAR*4),4));}
   if(role==='window'){mat.transparent=true;mat.depthWrite=false;mat.opacity=Math.min(mat.opacity,.72);}
   if(role==='label'){mat.side=THREE.DoubleSide;mat.polygonOffset=true;mat.polygonOffsetFactor=-2;}
   const mesh=new THREE.InstancedMesh(g,mat,k>=0?MAX_PART:MAX_NEAR);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=role!=='window';mesh.receiveShadow=true;mesh.visible=false;mesh.setColorAt(0,C.set(0xffffff));if(role==='window')mesh.renderOrder=2;
   this.scene.add(mesh);list.push({k,role,mesh,canDent});
  }
  this.models[key]={list,pivots,lejos:Object.keys(lejos).length?lejos:null};return list.length;
 }
 begin(list,focus,cockpit){
  for(const m of Object.values(this.models))for(const i of m.list)i.mesh.count=0;
  const dist=v=>v===cockpit?-100:focus?Math.hypot(v.x-focus.x,v.z-focus.z):0;
  this.chosen=new Set(list.filter(v=>this.models[v.type]&&dist(v)<(MINIMO?26:LIGERO?45:85)).sort((a,b)=>dist(a)-dist(b)).slice(0,MAX_NEAR));
 }
 draw(v,matrix,shade,night,time,cockpit){
  if(!this.chosen.has(v))return false;
  const model=this.models[v.type];if(!model)return false;
  for(const i of model.list){
   const {k,role,mesh,canDent}=i;if(k>=0&&(v.broken&(1<<k)))continue;if(v===cockpit&&(role==='window'||role==='label'||(v.t.ownCabin&&(role==='interior'||role==='detail'))))continue;
   if(k>=4){E.set(v.spin,k<6?v.steerA:0,0,'YXZ');M.compose(P.fromArray(model.pivots[k]),Q.setFromEuler(E),S);M.premultiply(matrix);}
   else if(k>=0)M.makeTranslation(...model.pivots[k]).premultiply(matrix);
   else M.copy(matrix);
   const n=mesh.count++;mesh.setMatrixAt(n,M);
   const flash=role.startsWith('beacon')&&v.siren&&Math.sin(time*14+(role==='beacon_red'?1.57:-1.57))>0;
   if(v.t.tint&&role==='paint')C.set(v.color).multiplyScalar(shade);else C.setScalar(flash?3.6:shade);mesh.setColorAt(n,C);
   if(canDent)for(let j=0;j<3;j++){const h=v.hitSites?.[j]??[0,0,0,0];mesh.geometry.attributes['bbHit'+j].setXYZW(n,...h);}
  }return true;
 }
 drawDebris(d,matrix){
  const model=this.models[d.type];if(!model)return false;const list=model.list.filter(i=>i.k===d.k);if(!list.length)return false;
  // Imported part geometry is already sized in meters, unlike the old unit wheel.
  E.set(d.rx,d.ry,d.rz,'YXZ');M.compose(P.set(d.x,d.y,d.z),Q.setFromEuler(E),S);
  for(const {mesh,role} of list){if(mesh.count>=MAX_PART)continue;const n=mesh.count++;mesh.setMatrixAt(n,M);mesh.setColorAt(n,role==='paint'&&this.types[d.type].tint?C.set(d.owner?.color??0xffffff).multiplyScalar(.68):C.setScalar(.68));}return true;
 }
 finish(){for(const m of Object.values(this.models))for(const {mesh,canDent} of m.list){mesh.visible=mesh.count>0;if(!mesh.visible)continue;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;if(canDent)for(let j=0;j<3;j++)mesh.geometry.attributes['bbHit'+j].needsUpdate=true;}}
}
