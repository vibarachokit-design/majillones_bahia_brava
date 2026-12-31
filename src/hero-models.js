// Anatomía facial paramétrica original: no se utiliza ninguna malla de terceros.
// Coordenadas: +Z hacia el frente, dimensiones en metros.
import * as THREE from 'three';
import { Builder } from './geo.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const at=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const gauss=(x,y,x0,y0,sx,sy)=>Math.exp(-(((x-x0)/sx)**2+((y-y0)/sy)**2));
const colors=[0xb98260,0xc48d6c,0xb07c5a];
const prof=[
 // y, semiancho, z frontal, z trasero
 [-.143,.009,.022,-.021],[-.135,.046,.064,-.043],[-.115,.073,.083,-.062],[-.091,.087,.087,-.087],
 [-.066,.100,.102,-.099],[-.042,.105,.104,-.111],[-.012,.110,.106,-.120],
 [.018,.105,.101,-.125],[.046,.111,.108,-.126],[.073,.111,.111,-.119],
 [.100,.102,.100,-.104],[.123,.082,.081,-.080],[.141,.050,.043,-.048],[.151,.002,0,0]
];
function profile(y){
 let i=1;while(i<prof.length-1&&y>prof[i][0])i++;const a=prof[i-1],b=prof[i],t=clamp((y-a[0])/(b[0]-a[0]));
 const p0=prof[Math.max(0,i-2)],p3=prof[Math.min(prof.length-1,i+1)];
 return a.slice(1).map((x,k)=>{let z=b[k+1],m0=(z-p0[k+1])/(b[0]-p0[0])*(b[0]-a[0]),m1=(p3[k+1]-x)/(p3[0]-a[0])*(b[0]-a[0]);return (2*t**3-3*t*t+1)*x+(t**3-2*t*t+t)*m0+(-2*t**3+3*t*t)*z+(t**3-t*t)*m1;});
}
function facialRelief(x,y,style){
 const ns=style===0?1.05:style===1?.87:1.14;
 // nariz continua (puente, punta y alas), órbitas, mejillas, labio y mentón.
 let z=ns*(.020*gauss(x,y,0,.026,.015,.055)+.031*gauss(x,y,0,-.019,.017,.023)+.011*gauss(x,y,.019,-.026,.012,.014)+.011*gauss(x,y,-.019,-.026,.012,.014));
 for(const s of [-1,1]){
 z-=.0085*gauss(x,y,s*.041,.022,.027,.017);
 z+=.011*gauss(x,y,s*.063,-.018,.036,.024);
 z+=.008*gauss(x,y,s*.045,.043,.037,.013);
 }
 z+=.009*gauss(x,y,0,-.056,.040,.015)+.010*gauss(x,y,0,-.105,.047,.021);
 z-=.005*gauss(x,y,0,-.080,.041,.012);
 for(const s of [-1,1]){z+=.003*gauss(x,y,s*.064,-.065,.037,.028);z-=.0028*gauss(x,y,s*.037,-.042,.012,.014);}
 z+=.0025*gauss(x,y,0,-.043,.007,.010);
 z+=.0016*gauss(x,y,0,-.039,.009,.018);
 for(const s of [-1,1]){z-=.0020*gauss(x,y,s*.052,-.044,.025,.010);z+=.0023*gauss(x,y,s*.075,.006,.021,.025);}
 return z;
}
function head(style){
 const p=[],uv=[],c=[],idx=[],N=144,M=112, base=new THREE.Color(colors[style]);
 for(let j=0;j<=M;j++){
  const y=-.143+j/M*.294,[rx,f,b]=profile(y),xs=style===1?.91:style===2?1.045:1,ys=style===1?.98:1;
  for(let i=0;i<=N;i++){
    const a=i/N*Math.PI*2,x=rx*Math.cos(a),v=Math.sin(a),front=Math.max(0,v);
    const cz=(f+b)/2,rz=(f-b)/2;let z=cz+rz*v;
    if(v>0) z+=facialRelief(x,y,style)*Math.pow(front,.66);
    p.push(x*xs,y*ys,z);uv.push(i/N,j/M);
    const shade=.91+.09*Math.sin(j/M*Math.PI)+.012*Math.sin(177*x+58*y)*Math.cos(151*y);
    let rr=base.r*shade,gg=base.g*shade,bb=base.b*shade;
    const pores=(Math.sin(x*971+y*583)*Math.cos(y*879-x*417))*.016;rr*=1+pores;gg*=1+pores;bb*=1+pores;
    let cheek=front*(gauss(x,y,.071,-.023,.035,.032)+gauss(x,y,-.071,-.023,.035,.032));
    rr+=.04*cheek;gg*=1-.065*cheek;bb*=1-.065*cheek;
    const shadow=front*(gauss(x,y,.041,.024,.026,.013)+gauss(x,y,-.041,.024,.026,.013));
    rr*=1-.10*shadow;gg*=1-.16*shadow;bb*=1-.16*shadow;
    if(style===2&&v>-.25&&y<-.040+.014*Math.min(1,Math.abs(x)/.085)){
       const beard=clamp((-.038-y+Math.abs(x)*.14)/.025)*.94;const stubble=.84+.16*Math.sin(x*710+y*530)*Math.cos(y*681);
       rr=rr*(1-beard)+.079*stubble*beard;gg=gg*(1-beard)+.064*stubble*beard;bb=bb*(1-beard)+.054*stubble*beard;
    }
    c.push(rr,gg,bb);
    if(i<N&&j<M){const q=j*(N+1)+i;idx.push(q,q+N+1,q+1,q+1,q+N+1,q+N+2);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const b=new Builder();b.geo(g,0xffffff); // conservar colores sobre la malla unida
 b.c.splice(0,c.length,...c);
 const xs=style===1?.91:style===2?1.045:1, skin=colors[style], shade=style===1?0x9e634d:style===2?0x87583e:0x9b5b47;
 const ell=(x,y,z,rx,ry,rz,color)=>b.geo(new THREE.SphereGeometry(1,18,12).scale(rx,ry,rz),color,at(x,y,z));
 for(const s of [-1,1]){
  ell(s*.111*xs,-.007,-.011,.014,.029,.020,skin);
  ell(s*.120*xs,-.006,.002,.006,.017,.009,shade);
  ell(s*.116*xs,-.026,.002,.009,.008,.009,skin);
 }
 return b.build();
}
function features(style){
 const b=new Builder(),skin=colors[style],xs=style===1?.91:style===2?1.045:1;
 const ell=(x,y,z,rx,ry,rz,c)=>b.geo(new THREE.SphereGeometry(1,20,12).scale(rx,ry,rz),c,at(x,y,z));
 const tube=(points,r,c)=>b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(a=>V(...a))),18,r,6,false),c);
 for(const side of [-1,1]) {
   const x=side*.040*xs,y=.021,z=.0895;
   ell(x,y,z,.017*xs,.0061,.0120,0xbab1a2);
   ell(x,y,z+.0119,.0071,.0059,.0023,style===2?0x5c5341:style===1?0x62462e:0x483928);
   ell(x,y,z+.0134,.0037,.0035,.001,0x171316);
   ell(x-.0018,y+.002,z+.014,.0007,.0007,.0004,0xffffff);
   const pts=[[-.019,0],[-.011,.006],[0,.008],[.011,.005],[.019,0]].map(([a,h])=>[x+a*xs,y+h,z+.0065*(1-Math.abs(a)/.020)]);
   tube(pts,.0024,style===1?0x59372e:0x81503d);
   const low=[[-.018,0],[-.009,-.004],[0,-.005],[.01,-.004],[.018,0]].map(([a,h])=>[x+a*xs,y+h,z+.009*(1-Math.abs(a)/.020)]);
   tube(low,.0019,skin);
   tube([[-.022,0],[-.01,.005],[.005,.004],[.018,-.001]].map(([a,h])=>[x+side*a,y+.028+h,.102-.008*Math.abs(a)/.022]),style===1?.0026:.004,style===2?0x4a4239:0x2f241d);
   ell(side*.014,-.030,.132,.0051,.0026,.002,0x6f4636);
 }
 ell(0,-.061,.116,.024,.0017,.0032,0x392321);
 const lip=style===1?0x9d564e:0x9a604e;
 ell(0,-.057,.112,.027*xs,.0041,.0042,lip);
 ell(0,-.065,.112,.026*xs,.0052,.0037,style===1?0xb27667:0xad7961);
 tube([[-.026*xs,-.061,.111],[-.012,-.060,.116],[0,-.062,.116],[.012,-.06,.116],[.026*xs,-.061,.111]],.0013,0x593831);
 return b.build();
}
const azar=(i,s)=>{const x=Math.sin(i*127.1+s*311.7)*43758.5453;return x-Math.floor(x);};
const mechon=(i,s)=>.55*azar(Math.floor(i/3),s)+.3*azar(Math.floor(i/6),s+7)+.15*azar(i,s+3);
function hairstyle(style){
 const b=new Builder(),P=[],I=[],C=[],base=new THREE.Color(style===2?0x393531:0x1d1714),N=144,M=68, xs=style===1?.91:style===2?1.045:1;
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const a=i/N*Math.PI*2,v=Math.sin(a),f=Math.max(0,v),back=Math.max(0,-v);
  const edge=style===1?.015+.052*f-.04*back:style===2?.045+.043*f-.025*back+.012*Math.cos(a*4)*f:.025+.045*f-.043*back+.006*Math.sin(a*4)*f;
  const y=.151+(edge-.151)*j/M,[rx,zf,zb]=profile(y),cz=(zf+zb)/2,rz=(zf-zb)/2;
  // mechones que bajan desde la coronilla, sin trama cruzada
  const w=Math.sin(Math.PI*j/M), lock=mechon(i%N,style), wave=(.0042*(lock-.5)+.0016*Math.sin(a*9+j*.05))*(.25+.75*j/M);
  const pad=(.006+wave)*(Math.sin(j/M*Math.PI/2))+.001;
  const lift=(style===0?.022+.007*Math.sin(a+.8):style===1?.010:.006)*(1-j/M)+.002*w;
  const x=rx*Math.cos(a);
  P.push((x*xs+pad*Math.cos(a)),y*(style===1?.98:1)+lift,cz+rz*v+pad*v+(v>0?facialRelief(x,y,style)*Math.pow(f,.66):0));
  const shine=.55+.55*lock+.45*lock*Math.exp(-(((j/M-.42)/.16)**2));
  const gray=style===2?clamp((Math.abs(Math.cos(a))-.48)*2.5)*clamp((j/M-.35)*1.8)*.3:0;
  C.push(base.r*shine+gray*.19,base.g*shine+gray*.18,base.b*shine+gray*.17);
  if(j<M&&i<N){const q=j*(N+1)+i;I.push(q,q+1,q+N+1,q+N+1,q+1,q+N+2);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
 let sum=0;for(let i=0;i<g.attributes.position.count;i++)sum+=g.attributes.position.getX(i)*g.attributes.normal.getX(i)+g.attributes.position.getY(i)*g.attributes.normal.getY(i)+g.attributes.position.getZ(i)*g.attributes.normal.getZ(i);
 if(sum<0){for(let i=0;i<I.length;i+=3)[I[i+1],I[i+2]]=[I[i+2],I[i+1]];g.setIndex(I);g.computeVertexNormals();}
 b.geo(g,0xffffff);b.c.splice(0,C.length,...C);
 return b.build();
}
export const HERO_HEADS=[0,1,2].map(i=>({head:head(i),face:features(i),hair:hairstyle(i)}));
