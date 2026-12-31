import * as THREE from 'three';
const gauss=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
const clamp=(a,a0,a1)=>Math.max(a0,Math.min(a1,a));
export function morph(g,name,fn){
 const pos=g.attributes.position,out=new Float32Array(pos.count*3),deform=g.clone();deform.morphAttributes={};
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),d=fn(x,y,z,i);out.set(d,i*3);deform.attributes.position.setXYZ(i,x+d[0],y+d[1],z+d[2]);}
 deform.computeVertexNormals();const normal=g.attributes.normal,nn=deform.attributes.normal,nd=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++)nd.set([nn.getX(i)-normal.getX(i),nn.getY(i)-normal.getY(i),nn.getZ(i)-normal.getZ(i)],i*3);
 const a=new THREE.BufferAttribute(out,3);a.name=name;const b=new THREE.BufferAttribute(nd,3);b.name=name;(g.morphAttributes.position??=[]).push(a);(g.morphAttributes.normal??=[]).push(b);g.morphTargetsRelative=true;deform.dispose();
 return g;
}
export function faceMorphs(g,face=false){
 morph(g,'Parpadeo',(x,y,z)=>{const eye=gauss(Math.abs(x),y,.040,.021,.023,.018)*clamp((z-.065)/.035,0,1);return [0,face?-(y-.021)*eye*.94:-(y-.021)*eye*.16,face?0:.0015*eye];});
 morph(g,'Sonrisa',(x,y,z)=>{const lip=gauss(x,y,0,-.061,.047,.026)*clamp(z/.09,0,1),corner=clamp(Math.abs(x)/.029,0,1);return [x*lip*.10,.014*corner*lip,.002*lip];});
 morph(g,'Mandíbula',(x,y,z,i)=>{const f=clamp((-.040-y)/.067,0,1)*clamp((z+.04)/.13,0,1);const c=g.attributes.color,inner=face&&c&&c.getX(i)<.07&&Math.abs(x)<.028&&Math.abs(y+.061)<.008&&z>.107;
 return [0,inner?(y+.061)*4-.004:-.022*f,inner?.002:-.009*f];});
 return g;
}
export function muscleMorph(g,center,width,amount){
 return morph(g,'Contracción',(x,y,z)=>{const f=Math.exp(-(((y-center)/width)**2))*amount;return [x*f,0,z*f*.82];});
}
export function facialWeights(p,time){
 const cycle=((time+p.x*.023+p.z*.031)%3.2+3.2)%3.2,blink=clamp(1-Math.abs(cycle-1.37)/.105,0,1);
 const run=clamp((p.gait-2.4)/4.5,0,1),alert=(p.handsUp||p.punch>0)?.7:0;
 return [blink,clamp(Math.abs(p.gazeYaw??0)*.22+(1-run)*.10,0,.45),clamp(.08+run*.42+alert*.45+.12*run*Math.sin(time*6),0,.85)];
}
