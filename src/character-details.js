// Mallas originales articuladas para Bahía Brava. Coordenadas de las juntas existentes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Builder } from './geo.js';
const at = (x,y,z) => new THREE.Matrix4().makeTranslation(x,y,z);
const round = (b,x,y,z,w,h,d,c,r=.008) => b.geo(new RoundedBoxGeometry(w,h,d,2,r),c,at(x,y,z));
const ball = (b,x,y,z,rx,ry,rz,c) => b.geo(new THREE.SphereGeometry(1,14,10).scale(rx,ry,rz),c,at(x,y,z));
const cord = (b,pts,r,c) => b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),Math.max(6,pts.length*3),r,6,false),c);

// Gabardina, camisa de taller y cortaviento: las piezas siguen el torso y no interfieren con la física.
export function jacket(style) {
  const b=new Builder(), dark=0x232326, seam=0x303034, fabric=style===1?0x743a2c:style===2?0x283345:0x44412c;
  b.poly([[-.088,.572,.093],[.088,.572,.093],[.049,.41,.129],[-.049,.41,.129]],dark);
  for(const s of [-1,1]){
    b.poly([[s*.025,.468,.132],[s*.082,.596,.085],[s*.148,.515,.102],[s*.111,.451,.118]],fabric);
    cord(b,[[s*.026,.465,.133],[s*.019,.31,.132],[s*.013,.16,.116],[s*.018,.025,.116]],.0035,seam);
    round(b,s*.102,.34,.116,.09,.088,.022,fabric);
    round(b,s*.102,.384,.131,.094,.022,.015,0x353437,.004);
    cord(b,[[s*.146,.32,.125],[s*.143,.29,.121],[s*.064,.29,.124]],.002,0x252524);
    cord(b,[[s*.13,.19,.103],[s*.091,.11,.119]],.004,0x29292a);
    if(style!==1) cord(b,[[s*.082,.545,-.08],[s*.12,.476,-.104],[s*.10,.42,-.118]],.003,0x343438);
  }
  cord(b,[[0,.405,.13],[0,.32,.132],[0,.19,.119],[0,.02,.116]],.004,0x74716b);
  round(b,.008,.395,.139,.014,.024,.008,0xa8a6a0,.003);
  if(style===1) round(b,.101,.405,.134,.061,.015,.004,0xd9c5a6,.002);
  if(style===2) { round(b,-.11,.425,.127,.055,.018,.006,0x8bc1bf,.002); cord(b,[[0,.593,-.085],[.07,.56,-.11],[.12,.48,-.125],[0,.43,-.13],[-.12,.48,-.125],[-.07,.56,-.11],[0,.593,-.085]],.014,0x202a3a); }
  return b.build();
}
export const belt = (()=>{ const b=new Builder(); b.geo(new THREE.TorusGeometry(.151,.017,8,30).rotateX(Math.PI/2).scale(1,1,.66),0x302b25,at(0,.051,0)); round(b,0,.05,.108,.063,.031,.015,0x827970,.004); round(b,0,.05,.119,.033,.017,.006,0x2d2d2b,.003); return b.build(); })();
export const shoeDetails = (()=>{ const b=new Builder(); round(b,0,-.438,.064,.112,.028,.257,0x252525,.011); round(b,0,-.42,.176,.106,.025,.041,0x323130,.007); for(let j=0;j<4;j++){const z=.033+j*.028; cord(b,[[-.033,-.378,z],[0,-.368,z+.012],[.033,-.378,z]],.003,0xaca59a); } return b.build();})();
export const pantsDetails = (()=>{const b=new Builder(); for(const s of [-1,1]) cord(b,[[s*.081,-.01,0],[s*.08,-.14,-.001],[s*.061,-.31,-.001],[s*.052,-.428,0]],.0024,0x373839); round(b,0,-.20,-.086,.089,.09,.012,0x545350); return b.build();})();
export const braidDetails = (()=>{const b=new Builder(); for(let i=0;i<9;i++){ const y=-.085-i*.035,z=-.137-i*.004; for(const s of [-1,1]) b.geo(new THREE.SphereGeometry(.027,12,8).scale(.66,1,.83).rotateZ(s*.44),s===1?0x2a1b16:0x35241c,at(.045+s*.013,y,z)); } round(b,.045,-.393,-.172,.033,.021,.033,0xa6774d,.005); return b.build();})();
export const hands = (()=>{ const b=new Builder(); ball(b,0,-.308,.005,.034,.045,.023,0xffffff); for(let i=0;i<4;i++){ const x=-.023+i*.015; ball(b,x,-.354,.008,.0085,.027-i*.002,.009,0xffffff); } ball(b,.035,-.313,.018,.012,.026,.015,0xffffff); const g=b.build();g.deleteAttribute('color');g.deleteAttribute('sf');return g;})();
