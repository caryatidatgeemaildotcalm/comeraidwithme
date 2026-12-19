import * as THREE from './vendor/three/build/three.module.js';

export function createFireSurface(){
 // The clip shows irregular bright streaks around the front of each flame.
 // Wrap a tileable pattern around the cache meshes and keep their face colors.
 const size=64,pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++){
  const v=y/size;
  for(let x=0;x<size;x++){
   const angle=x/size*2*Math.PI;
   const swirl=angle+v*5;
   const folds=Math.sin(5*swirl+2*Math.sin(3*angle-v*11));
   const wisps=Math.sin(13*angle-v*28+2*folds);
   const grain=Math.sin(23*angle+v*51)*Math.sin(17*angle-v*39);
   const heat=Math.max(0,Math.min(1,.48+.29*folds+.16*wisps+.07*grain));
   const offset=(y*size+x)*4;
   pixels[offset]=140+115*heat;
   pixels[offset+1]=94+161*heat;
   pixels[offset+2]=66+189*heat;
   // Thin gaps between the flame folds transmit the scene behind them.
   const coverage=Math.max(0,Math.min(1,(heat-.12)/.63));
   pixels[offset+3]=22+233*coverage;
  }
 }
 const texture=new THREE.DataTexture(pixels,size,size);
 texture.colorSpace=THREE.SRGBColorSpace;
 texture.wrapS=THREE.RepeatWrapping;
 texture.magFilter=THREE.LinearFilter;
 texture.minFilter=THREE.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;
 texture.needsUpdate=true;
 return texture;
}

export function boulderTrailOpacity(model){
 // Only the five native translucent trail bands get smoothed. The cache
 // vertices are Y-down, and the animation translates the bands together.
 return model.faces.flatMap(([a,b,c,,alpha])=>[a,c,b].map(index=>{
  if(alpha===0)return undefined;
  const height=-model.vertices[index][1];
  return .65*Math.max(0,Math.min(1,(154-height)/149));
 }));
}
