import * as THREE from 'three';
import { Builder } from './geo.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { heightAt } from './world.js';
export const debris=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const box=(b,x,y,z,w,h,d,c,r=.035)=>b.geo(new RoundedBoxGeometry(w,h,d,2,r),c,new THREE.Matrix4().makeTranslation(x,y,z));
export function breakables(t){
  const list=[],w=t.W,L=t.L/2,base=t.lo[0][1];
  for(const s of [1,-1]){
    const b=new Builder();
    box(b,0,0,0,w*.84,.21,.20,0x202428);
    for(const x of [-1,1])box(b,x*w*.43,.025,-s*.045,w*.14,.19,.29,0x252a2d);
    if(t.police&&s===1){for(const x of [-1,1])box(b,x*w*.27,.23,.13,.105,.57,.19,0x121617);box(b,0,.37,.15,w*.65,.075,.10,0x15181b);box(b,0,.11,.16,w*.64,.085,.10,0x15181b);}
    list.push({name:s===1?'Parachoques delantero':'Parachoques trasero',p:[0,base+.08,s*(L-.02)],geometry:b.build(),radius:.18});
  }
  for(const s of [-1,1]){
    const b=new Builder(),c=t.police?0xf5f5ef:t.fleetColor??0x383f44;
    box(b,-s*.11,-.025,0,.22,.055,.10,0x242b30,.016);box(b,0,0,0,.21,.115,.19,c,.045);box(b,0,0,-.10,.15,.078,.018,0x718a99,.018);
    list.push({name:s<0?'Espejo izquierdo':'Espejo derecho',p:[s*(w*.5+.08),t.gl[0][1]+((t.bus||t.truck ? .56 : .11)),t.gl[3][0]-.28],geometry:b.build(),radius:.11});
  }
  return list;
}
export function partPosition(t,k){
 if(t.modelParts?.[k])return t.modelParts[k];
 if(k<4){if(k<2)return [0,t.lo[0][1]+.08,(k===0?1:-1)*(t.L/2-.02)];return [(k===2?-1:1)*(t.W*.5+.08),t.gl[0][1]+((t.bus||t.truck ? .56 : .11)),t.gl[3][0]-.28];}
 const n=k-4;return [(n%2?1:-1)*(t.W/2-.08),t.r,(n<2?1:-1)*t.wb/2];
}
export function detach(v,k,force){
 if(v.broken&(1<<k))return;
 v.broken|=1<<k;const p=partPosition(v.t,k),s=Math.sin(v.h),c=Math.cos(v.h),x=p[0]*c+p[2]*s,z=p[2]*c-p[0]*s,len=Math.hypot(x,z)||1,imp=clamp(force*.33,1.4,11),rot=(k%2?1:-1);
 debris.push({owner:v,type:v.type,k,x:v.x+x,y:v.y+p[1],z:v.z+z,vx:v.vx*.65+x/len*imp,vy:clamp(force*.24,1.5,7),vz:v.vz*.65+z/len*imp,rx:0,ry:v.h,rz:0,wx:rot*imp*1.1,wy:imp*.61,wz:rot*imp*.83,r:k>=4?v.t.r:k<2?.18:.11,age:0});
 if(debris.length>128)debris.shift();
}
export function damageVehicle(v,force,nx,nz,contact=0){
 if(force<=5)return;
 const c=Math.cos(v.h),s=Math.sin(v.h),lx=nx==null?0:nx*c-nz*s,lz=nx==null?1:nx*s+nz*c;
 let side=Math.abs(lz)>=Math.abs(lx)?(lz>=0?0:1):(lx>=0?2:3);
 const amount=(force-4.5)*.041;v.damage[side]=clamp(v.damage[side]+amount,0,1);
 // Accumulate collision sites in local coordinates (maximum three independent crumple zones).
 const p=side<2?[clamp(lx,-.85,.85)*v.t.W*.45,v.t.r+.22,(side===0?1:-1)*v.t.L*.46]:[(side===2?1:-1)*v.t.W*.48,v.t.r+.26,clamp(contact,-v.t.L*.44,v.t.L*.44)];
 v.hitSites??=[];let near=v.hitSites.find(h=>Math.hypot(h[0]-p[0],h[1]-p[1],h[2]-p[2])<.55);
 if(near)near[3]=clamp(near[3]+amount,0,1);
 else{if(v.hitSites.length===3)v.hitSites.shift();v.hitSites.push([...p,clamp(amount,0,1)]);}

 // Frontal/trasero: parachoques. Lateral: espejo y rueda próxima al contacto.
 if(side<2){if(force>=13||v.damage[side]>.78)detach(v,side,force);if(force>=24){const k=side===0?4:6;detach(v,k+(lx>0?1:0),force);}}
 else{const k=side===2?3:2;if(force>=9||v.damage[side]>.68)detach(v,k,force);if(force>=20||v.damage[side]>=.96)detach(v,(contact>=0?4:6)+(side===2?1:0),force);}
}
export function advanceDebris(dt,ground=heightAt){
 if(dt<=0)return;for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.age+=dt;if(d.age>24){debris.splice(i,1);continue;}
 const n=Math.max(1,Math.ceil(dt/.018)),h=dt/n;
 for(let j=0;j<n;j++){d.vy-=9.81*h;d.x+=d.vx*h;d.y+=d.vy*h;d.z+=d.vz*h;d.rx+=d.wx*h;d.ry+=d.wy*h;d.rz+=d.wz*h;const floor=ground(d.x,d.z)+d.r;if(d.y<floor){d.y=floor;d.vy=d.vy<-.6?-d.vy*.46:0;const friction=Math.exp(-3*h);d.vx*=friction;d.vz*=friction;d.wx*=friction;d.wy*=friction;d.wz*=friction;}}
 }}
export function dentMaterial(mat){
 const prior=mat.onBeforeCompile, key=mat.customProgramCacheKey.bind(mat);const oldKey=key();
 mat.onBeforeCompile=function(shader,renderer){prior.call(this,shader,renderer);shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 bbDamage;').replace('#include <begin_vertex>',`#include <begin_vertex>
  float front = smoothstep(.65, 2.0, position.z) * bbDamage.x;
  float back = smoothstep(.65, 2.0, -position.z) * bbDamage.y;
  float side = smoothstep(.46,.89,position.x)*bbDamage.z-smoothstep(.46,.89,-position.x)*bbDamage.w;
  float crumple = .60+.40*sin(position.y*31.+position.x*12.+position.z*7.);
  transformed.z += (back-front)*(.24+.08*crumple);
  transformed.x -= side*(.12+.085*crumple);
  transformed.y -= (front+back+abs(side))*.033*crumple;`);
 };mat.customProgramCacheKey=()=>oldKey+'-bbDents3';return mat;
}
