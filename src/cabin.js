// Interiores originales modelados en las mismas unidades y ejes que la carrocería.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Builder } from './geo.js';
const M=(x,y,z,rx=0,ry=0,rz=0)=>new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)).setPosition(x,y,z);
const rb=(b,x,y,z,w,h,d,c,r=.025,rx=0)=>b.geo(Math.min(w,h,d)<.035?new THREE.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.45,h*.45,d*.45)),c,M(x,y,z,rx));
const line=(b,p,q,r,c)=>{const a=new THREE.Vector3(...p),d=new THREE.Vector3(...q).sub(a),l=d.length();b.geo(new THREE.CylinderGeometry(r,r,l,8),c,new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())).setPosition(a.addScaledVector(d,l/2)));};
export function cabinSpec(t){
 const [a,b,c,d]=t.gl,w=t.W,sport=t.name==='Cóndor GT', big=!!(t.bus||t.truck);
 const sill=Math.max(a[1],d[1]), ceiling=Math.min(b[1],c[1]),dy=ceiling-sill;
 const dashZ=d[0]-(big?.45:.52),dashY=sill-(sport?.105:.040), driverX=w*.235;
 const frontSeat=c[0]-(big?.52:.51);
 return {sill,ceiling,dy,driverX,dashZ,dashY,seatZ:frontSeat,seatY:sill-(big?.26:.28),eye:t.eye??[driverX,ceiling-(sport?.09:.14),frontSeat+.035], wheel:[driverX,sill+dy*.22,dashZ-(big?.32:.30)], wheelR:sport?.16:big?.225:.176, tilt:big?-.48:-.30};
}
export function buildWindows(t){
 const b=new Builder(),[a,q,r,d]=t.gl,w=t.W, xb=w*(t.bus||t.truck?.43:.419), xt=w*(t.bus||t.truck?.41:.379),color=0x788f9a;
 const A=s=>[s*xb,a[1]+.015,a[0]+.02], B=s=>[s*xt,q[1]-.025,q[0]], C=s=>[s*xt,r[1]-.025,r[0]], D=s=>[s*xb,d[1]+.015,d[0]-.02];
 for(const s of [-1,1]) b.poly([A(s),B(s),C(s),D(s)],color);
 b.poly([A(-1),B(-1),B(1),A(1)],color);b.poly([D(1),C(1),C(-1),D(-1)],color);
 return b.build();
}
export function buildInterior(t){
 const S=cabinSpec(t),b=new Builder(),w=t.W,sport=t.name==='Cóndor GT',big=!!(t.bus||t.truck),seat= sport?0x2b2930:t.offroad?0x514e46:0x34404a;
 const {sill,ceiling,dy,dashZ,dashY,seatZ,seatY}=S,sw=w*.235;
 const base=0x182026, plastic=0x333c42, trim=sport?0x7f3630:0x737b80;
 // Tablero envolvente y consolas, sin texto de marca.
 rb(b,0,dashY,dashZ,w*.79,.16,.34,base,.065);
 rb(b,0,dashY+.085,dashZ-.03,w*.77,.082,.31,plastic,.035);
 rb(b,0,dashY-.065,dashZ-.09,w*.68,.032,.30,trim,.010);
 rb(b,0,dashY-.02,dashZ-.20,.20,.17,.055,0x11171b,.018,-.09);
 rb(b,0,dashY+.024,dashZ-.231,.16,.076,.008,0x214147,.006);
 // pantalla y botones discretos
 for(const s of [-1,1]) {
  rb(b,s*.14,dashY+.043,dashZ-.19,.084,.070,.045,0x11191d,.010);
  for(let i=0;i<4;i++)rb(b,s*.14,dashY+.016+i*.014,dashZ-.218,.067,.006,.008,0x77838a,.002);
 }
 for(let i=-2;i<=2;i++)rb(b,i*.033,dashY-.071,dashZ-.231,.018,.012,.010,0x6c7f84,.003);
 // La capilla de instrumentos mira al conductor.
 const dx=S.driverX;
 rb(b,dx,dashY+.11,dashZ-.055,.34,.16,.20,0x20262b,.043);
 rb(b,dx,dashY+.104,dashZ-.17,.30,.112,.012,0x101619,.010);
 for(const s of [-1,1]){
  const x=dx+s*.074,y=dashY+.112,z=dashZ-.183;
  b.geo(new THREE.CylinderGeometry(.049,.049,.008,28).rotateX(Math.PI/2),0x1c2b31,M(x,y,z));
  b.geo(new THREE.TorusGeometry(.044,.0032,6,28),0x82959a,M(x,y,z-.008));
  for(let i=0;i<9;i++){const a=-Math.PI*.78+i*Math.PI*.19,xx=x+Math.sin(a)*.035,yy=y-Math.cos(a)*.035;rb(b,xx,yy,z-.012,.004,.007,.002,0xe0e5dc,.001);}
  line(b,[x,y,z-.015],[x-.017,y+.024,z-.015],.0021,0xe75f35);
 }
 // Asientos con costuras, respaldo y reposacabezas: dimensiones coherentes con el habitáculo.
 function seatAt(x,z,wide=sw){
  rb(b,x,seatY,z,wide,.125,.40,seat,.060);
  rb(b,x,seatY+.24,z-.17,wide,.48,.13,seat,.058,-.13);
  rb(b,x,Math.min(ceiling-.10,seatY+.51),z-.195,wide*.64,.15,.12,seat,.041);
  for(const s of [-1,1]) {
   rb(b,x+s*wide*.38,seatY+.25,z-.11,.055,.39,.080,0x292e32,.025,-.13);
   for(let k=0;k<5;k++)rb(b,x+s*wide*.28,seatY+.08+k*.069,z-.088,.008,.025,.008,0x72716e,.002);
  }
  for(let i=-2;i<=2;i++)rb(b,x+i*.049,seatY+.067,z+.015,.007,.007,.28,0x53595c,.002);
 }
 for(const s of [-1,1])seatAt(s*S.driverX,seatZ);
 if(!sport&&!t.truck) {
  let z=t.bus?seatZ-1.12:Math.max(t.gl[0][0]+.32,t.gl[1][0]+.13);
  if(z<seatZ-.44)for(const s of [-1,1])seatAt(s*S.driverX,z);
  if(t.bus)for(let i=1;i<=4;i++)for(const s of [-1,1])seatAt(s*S.driverX,z-i*1.06,sw*.91);
 }
 rb(b,0,seatY+.07,seatZ+.23,.19,.16,.61,plastic,.045);
 line(b,[0,seatY+.14,seatZ+.38],[0,seatY+.30,seatZ+.36],.014,0x6b7175);
 rb(b,0,seatY+.31,seatZ+.36,.068,.059,.057,0x222729,.018);
 // paños de puerta, apoyabrazos, altavoces y cinturones
 for(const s of [-1,1]) {
  const x=s*w*.405,z=(t.gl[0][0]+t.gl[3][0])/2;
  rb(b,x,sill-.105,z,.075,.23,Math.max(.6,t.gl[3][0]-t.gl[0][0]-.24),0x30383e,.025);
  rb(b,x-s*.027,sill-.035,seatZ+.1,.065,.05,.52,0x20272b,.016);
  rb(b,x-s*.036,sill+.005,seatZ+.25,.032,.043,.095,0x879199,.009);
  line(b,[s*w*.36,ceiling-.11,seatZ-.32],[s*w*.23,seatY+.08,seatZ+.04],.013,0x24282c);
 }
 rb(b,0,ceiling-.029,(t.gl[1][0]+t.gl[2][0])/2,w*.69,.06,Math.max(.3,t.gl[2][0]-t.gl[1][0]),0x77766d,.022);
 rb(b,0,ceiling-.13,t.gl[2][0]+.17,.23,.083,.038,0x212a30,.018);
 rb(b,0,ceiling-.13,t.gl[2][0]+.149,.202,.058,.005,0x617e8a,.012);
 return b.build();
}
export function buildSteering(t){
 const b=new Builder(),r=cabinSpec(t).wheelR; b.geo(new THREE.TorusGeometry(r,.022,12,40),0x22292c);
 b.geo(new THREE.CylinderGeometry(.06,.053,.047,18).rotateX(Math.PI/2),0x2f383b);
 for(const a of [-Math.PI*.65,0,Math.PI*.65]){
  const x=Math.sin(a)*r*.52,y=-Math.cos(a)*r*.52;
  b.geo(new RoundedBoxGeometry(.052,r*.90,.033,1,.011),0x656e73,M(x,y,0,0,0,a));
 }
 rb(b,0,0,-.026,.089,.065,.024,0x30393d,.010);
 return b.build();
}
