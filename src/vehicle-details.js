import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const at=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const box=(b,x,y,z,w,h,d,c,r=.025)=>b.geo(new RoundedBoxGeometry(w,h,d,2,r),c,at(x,y,z));
const tube=(b,p,r,c)=>b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>new THREE.Vector3(...q))),p.length*4,r,7,false),c);
export function vehicleTrim(t,P,X,H,T){
  const w=t.W,L=t.L/2,front=t.lo[t.lo.length-1][0],fy=t.lo[t.lo.length-2][1],yb=t.lo[0][1],small=!t.bus&&!t.truck;
  const sport=t.name==='Cóndor GT', off=t.offroad;
  if(small){
    // Frontal esculpido y ópticas de varias cámaras
    const z=front+.055, y=Math.max(yb+.18,fy-.16), gw=w*(off?.49:sport?.55:.38), gh=off?.22:.12;
    box(X,0,y,z,gw,gh,.055,0x151a1e,.035);
    for(let k=0;k<(off?5:3);k++) box(X,0,y-gh*.34+k*gh*.68/(off?4:2),z+.035,gw*.9,.012,.012,0x68737b,.003);
    box(X,0,y+.075,z+.04,.085,.052,.016,0xa2acb0,.013);
    for(const s of [-1,1]){
      const lx=s*w*.333;
      box(X,lx,y+.035,z-.025,w*.22,sport?.10:off?.20:.17,.095,0x192228,.033);
      box(H,lx,y+.067,z+.025,w*.184,sport?.022:.033,.019,0xe4f4ff,.008);
      for(let n=0;n<2;n++) X.geo(new THREE.CylinderGeometry(.034,.034,.018,16).rotateX(Math.PI/2),0xc9d9dc,at(lx+(n-.5)*.087,y+.008,z+.032));
      box(X,s*w*.42,y-.035,z+.026,.043,.041,.01,0xe9a94e,.008);
      box(T,s*w*.35,t.lo[1][1]-.14,-L+.012,w*.22,.056,.045,0xffffff,.012);
      box(X,s*w*.35,t.lo[1][1]-.203,-L-.002,w*.14,.025,.04,0xc3d0d7,.004);
      // bordes de pasos de rueda, faldón, juntas con relieve
      for(const zi of [-t.wb/2,t.wb/2]){
        const pts=[]; for(let k=0;k<=12;k++){const a=Math.PI*k/12;pts.push([s*(w*.478),t.r+Math.sin(a)*t.r*1.24,zi+Math.cos(a)*t.r*1.24]);}
        tube(off?X:P,pts,off?.036:.018,off?0x33383b:0xffffff);
      }
      box(X,s*(w*.5-.002),yb+.09,0,.045,.065,t.wb-t.r*2.55,0x262a2d,.016);
      const z0=t.gl[0][0]+.14,z1=t.gl[3][0]-.12;
      tube(X,[[s*w*.425,t.gl[0][1]+.018,z0],[s*w*.44,t.gl[0][1]+.018,(z0+z1)/2],[s*w*.425,t.gl[3][1]+.018,z1]],.012,0x919a9d);
      if(sport) box(X,s*w*.30,yb+.11,z+.016,w*.25,.08,.045,0x131719,.018);
    }
    if(sport){box(P,0,t.lo[1][1]+.24,-L+.38,w*.86,.055,.28,0xffffff,.023);for(const s of [-1,1])box(X,s*w*.25,t.lo[1][1]+.12,-L+.38,.07,.20,.10,0x13161a,.015);}
    if(t.bed){for(const s of [-1,1]){box(X,s*w*.47,.54,0,.18,.10,2.2,0x303537,.02);box(X,s*w*.36,1.79,-.1,.065,.07,1.1,0x3d4143,.019);}box(X,0,1.175,-1.7,w*.81,.041,1.57,0x282b2d,.005);for(let i=0;i<10;i++)box(X,-w*.35+i*w*.077,1.202,-1.7,.03,.022,1.5,0x44484b,.003);}

  }else{
    for(const s of [-1,1]){for(let j=0;j<3;j++)box(X,s*(w*.5+.012),yb+.12+j*.14,front-.8,.12,.055,.65,0x42494c,.009);}
    for(let j=0;j<5;j++)box(X,0,yb+.35+j*.09,front+.09,w*.46,.043,.07,0x68747b,.009);
  }
}
