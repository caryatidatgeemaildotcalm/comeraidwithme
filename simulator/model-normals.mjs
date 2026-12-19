import {BufferAttribute,DynamicDrawUsage} from './vendor/three/build/three.module.js';

export function modelCorners(model){
 return model.faces.flatMap(([a,b,c])=>[a,c,b]);
}

// Cache meshes keep separate corners for each face's color, UV and alpha.
// Accumulate normals by source vertex while leaving those corners intact.
export function smoothModelNormals(geometry,corners,vertexCount,dynamic=false){
 const position=geometry.getAttribute('position').array;
 const sums=new Float32Array(vertexCount*3);
 const normal=new BufferAttribute(new Float32Array(position.length),3);
 if(dynamic)normal.setUsage(DynamicDrawUsage);
 geometry.setAttribute('normal',normal);
 return (colors)=>{
  sums.fill(0);
  for(let i=0;i<corners.length;i+=3){
   if(colors&&colors.getW(i)===0&&colors.getW(i+1)===0&&colors.getW(i+2)===0)continue;
   const k=i*3;
   const ax=position[k+3]-position[k],ay=position[k+4]-position[k+1],az=position[k+5]-position[k+2];
   const bx=position[k+6]-position[k],by=position[k+7]-position[k+1],bz=position[k+8]-position[k+2];
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
   for(let j=i;j<i+3;j++){
    const v=corners[j]*3;
    sums[v]+=nx;sums[v+1]+=ny;sums[v+2]+=nz;
   }
  }
  for(let i=0;i<sums.length;i+=3){
   const x=sums[i],y=sums[i+1],z=sums[i+2];
   const length=Math.sqrt(x*x+y*y+z*z);
   if(length){sums[i]/=length;sums[i+1]/=length;sums[i+2]/=length;}
  }
  for(let i=0;i<corners.length;i++){
   const k=corners[i]*3;
   normal.setXYZ(i,sums[k],sums[k+1],sums[k+2]);
  }
  normal.needsUpdate=true;
 };
}
