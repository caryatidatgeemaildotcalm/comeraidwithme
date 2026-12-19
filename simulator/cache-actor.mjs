import * as THREE from './vendor/three/build/three.module.js';
import {createLegacyAnimation} from './mole-mesh.mjs';

export function cacheFaceColor(code,target,gamma=1){
 return target.setHSL(((code>>10)+.5)/64,(((code>>7)&7)+.5)/8,((code&127)/127)**gamma,THREE.SRGBColorSpace);
}

export function createCacheActor(asset,{root=new THREE.Group(),blendEffectFaces=false,fireSurface,cornerOpacity,textureMaps}={}){
 // The cache's fully marked proxy models define click bounds. They have no visible surface.
 const models=asset.models.filter(model=>model.faces.some(face=>face[4]!==254));
 const visibleModels=models.length?models:asset.models;
 const color=new THREE.Color();
 const meshes=visibleModels.map(model=>{
  const positions=[],colors=[],uvs=[];
  for(const [faceIndex,[a,b,c,code]] of model.faces.entries()){
   const texture=model.textures?.[faceIndex];
   if(texture&&textureMaps?.get(texture[0]))color.set(0xffffff);
   else cacheFaceColor(code,color,.78);
   const corners=[a,c,b].map(index=>model.vertices[index]);
   const around=fireSurface?corners.map(([x,y])=>Math.atan2(y,x)/(2*Math.PI)+.5):null;
   if(around&&Math.max(...around)-Math.min(...around)>.5){
    for(let i=0;i<around.length;i++)if(around[i]<.5)around[i]+=1;
   }
   for(let i=0;i<corners.length;i++){
    const [x,y,z]=corners[i];
    if(around)uvs.push(around[i],(z+64)/128);
    if(textureMaps){
     const index=[0,2,1][i]*2;
     uvs.push(texture?.[1][index]??0,1-(texture?.[1][index+1]??0));
    }
    positions.push(x,-y,z);
    colors.push(color.r,color.g,color.b);
   }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  if(fireSurface||textureMaps)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  const material=fireSurface
   ?new THREE.MeshBasicMaterial({vertexColors:true,map:fireSurface,side:THREE.DoubleSide})
   :new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);
  root.add(mesh);
  return mesh;
 });
 const [width,height]=Array.isArray(asset.scale)?asset.scale:[asset.scale??128,asset.scale??128];
 root.scale.set(width/16384,height/16384,width/16384);
 const animation=createLegacyAnimation(visibleModels,meshes,asset.groups,asset.clips,true,cornerOpacity,!blendEffectFaces&&!textureMaps);
 animation.update();
 const animatedAlpha=new Set();
 for(const {frames,skin} of Object.values(asset.clips)){
  if(skin){
   for(const labels of skin.alpha)for(const label of labels)animatedAlpha.add(label);
  }else if(blendEffectFaces){
   for(const frame of frames)for(const [type,labels] of frame)if(type===5)for(const label of labels)animatedAlpha.add(label);
  }
 }
 if(textureMaps)meshes.forEach((mesh,i)=>applyWearableMaterials(mesh,visibleModels[i],textureMaps,asset.groups[visibleModels[i].id].faces,animatedAlpha));
 if(blendEffectFaces&&!textureMaps){
  meshes.forEach((mesh,index)=>{
   const model=visibleModels[index],labels=asset.groups[model.id].faces;
   // Opaque rock and flame cores occlude the trail. Translucent shells must
   // still blend through one another while respecting the scene's depth.
   if(fireSurface){
    // The projected flame has translucent texels even on cache faces with full alpha.
    mesh.material.depthWrite=false;
    mesh.material.forceSinglePass=true;
    return;
   }
   const opaque=mesh.material;
   const translucent=opaque.clone();
   opaque.transparent=false;
   translucent.depthWrite=false;
   translucent.forceSinglePass=true;
   mesh.material=[opaque,translucent];
   groupFacesByMaterial(mesh.geometry,model.faces.length,face=>
    Number(model.faces[face][4]>0||animatedAlpha.has(labels[face])));

  });
 }
 return {
  root,animation,
  dispose(){
   for(const mesh of meshes){
    mesh.geometry.dispose();
    for(const material of [mesh.material].flat())material.dispose();
   }
  },
 };
}

function groupFacesByMaterial(geometry,count,materialFor){
 const groups=new Map();
 for(let face=0;face<count;face++){
  const material=materialFor(face);
  if(!groups.has(material))groups.set(material,[]);
  groups.get(material).push(face*3,face*3+1,face*3+2);
 }
 const indices=[];
 for(const [material,group] of groups){
  geometry.addGroup(indices.length,group.length,material);
  for(const index of group)indices.push(index);
 }
 geometry.setIndex(indices);
}

function applyWearableMaterials(mesh,model,maps,labels,animatedAlpha){
 const materials=[],indices=new Map(),plain=mesh.material;
 groupFacesByMaterial(mesh.geometry,model.faces.length,face=>{
  const map=maps.get(model.textures?.[face]?.[0]);
  const transparent=model.faces[face][4]>0||animatedAlpha.has(labels[face]);
  const key=(map?.id??'plain')+'|'+transparent;
  if(!indices.has(key)){
   const material=plain.clone();
   material.map=map??null;
   if(map)material.alphaTest=.05;
   material.transparent=transparent;
   material.depthWrite=!transparent;
   material.forceSinglePass=true;
   indices.set(key,materials.length);
   materials.push(material);
  }
  return indices.get(key);
 });
 mesh.material=materials;
 plain.dispose();
}
