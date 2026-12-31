import * as THREE from 'three';
export function uvProject(g,kind='cloth'){
 const pos=g.attributes.position,uv=new Float32Array(pos.count*2);
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);uv[2*i]=(Math.atan2(z,x)/(Math.PI*2)+.5)*(kind==='skin'?2:3);uv[2*i+1]=(y+(kind==='skin'?.15:1))*(kind==='skin'?7:5);}
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
}
let maps,pending;
export async function pbrMaps(){
 if(maps)return maps;if(pending)return pending;pending=(async()=>{const loader=new THREE.TextureLoader(),out={};
 const load=async(name)=>{const el=document.getElementById('pbr-'+name),url=el?el.textContent.trim():'/texturas/'+name+'.webp';const t=await loader.loadAsync(url);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;};
 await Promise.all(['skin','cloth','paint'].map(async k=>{const [map,normalMap,mr]=await Promise.all([load(k+'-base'),load(k+'-normal'),load(k+'-mr')]);map.colorSpace=THREE.SRGBColorSpace;out[k]={map,normalMap,roughnessMap:mr,metalnessMap:mr};}));
 maps=out;return out;})();return pending;
}
export function applyPBR(mat,kind,maps){
 const t=maps[kind];if(!t)return;mat.map=t.map;mat.normalMap=t.normalMap;mat.roughnessMap=t.roughnessMap;if(kind==='paint')mat.metalnessMap=t.metalnessMap;
 mat.normalScale.setScalar(kind==='skin'?.28:kind==='cloth'?.38:.18);mat.roughness=kind==='paint'?.8:1;mat.needsUpdate=true;
}
