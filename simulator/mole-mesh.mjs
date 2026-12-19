import * as THREE from './vendor/three/build/three.module.js';
import {modelCorners,smoothModelNormals} from './model-normals.mjs';
import {createMolePlayback, createMolePose} from './mole-animation.mjs';

export async function loadMoleAnimation(models, meshes) {
 const response = await fetch('./assets/mole-animation.json');
 if (!response.ok) throw new Error(`Mole animations unavailable (${response.status})`);
 const {groups, clips} = await response.json();
 return createLegacyAnimation(models,meshes,groups,clips,false,undefined,true);
}

export function createLegacyAnimation(models,meshes,groups,clips,preserveLabels=false,cornerOpacity,opaqueWhenPossible=false){
 const pose = createMolePose(models, groups, preserveLabels);
 const playback = createMolePlayback(clips,preserveLabels);
 const skinVertex=new Float32Array(3);
 const parts = meshes.map(({geometry, material}, partIndex) => {
  const positions = geometry.getAttribute('position').setUsage(THREE.DynamicDrawUsage);
  const rgb = geometry.getAttribute('color');
  const colors = new THREE.BufferAttribute(new Float32Array(rgb.count * 4), 4);
  colors.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < rgb.count; i++) colors.setXYZW(i, rgb.getX(i), rgb.getY(i), rgb.getZ(i), 1);
  geometry.setAttribute('color', colors);
  material.transparent = true;
  material.alphaTest = 0.01;
  const {indices} = pose.parts[partIndex];
  const model=models[partIndex];
  const sourceCorners=modelCorners(model);
  const corners=sourceCorners.map(index=>indices[index]);
  const updateNormals=smoothModelNormals(geometry,sourceCorners,model.vertices.length,true);
  const opacity=cornerOpacity?.(models[partIndex]);
  return {geometry, material, positions, colors, corners, sourceCorners, opacity, updateNormals,model};
 });
 let previous,previousSkin;
 function applyFrame(transforms,skin) {
  if (transforms === previous&&skin===previousSkin) return;
  previous=transforms;
  previousSkin=skin;
  pose.apply(skin?[]:transforms);
  const stride=skin?skin.bones*12+skin.alpha.length:0;
  const frameOffset=skin?transforms*stride:0;
  const alphaByLabel=new Map();
  if(skin)skin.alpha.forEach((labels,index)=>{
   const alpha=skin.data[frameOffset+skin.bones*12+index];
   for(const label of labels)alphaByLabel.set(label,alpha);
  });
  parts.forEach(({geometry, material, positions, colors, corners, sourceCorners, opacity, updateNormals,model}, partIndex) => {
   const {faceOffset} = pose.parts[partIndex];
   let colorChanged=false,blending=false;
   const {vertices,weights}=model;
   const skinned=skin&&weights?new Float32Array(vertices.length*3):null;
   if(skinned)vertices.forEach(([x,y,z],index)=>{
    skinVertex.fill(0);
    let applied=false;
    for(const [bone,weight] of weights[index]){
     if(bone>=skin.bones||!weight)continue;
     applied=true;
     const matrix=frameOffset+bone*12,factor=weight/255;
     for(let axis=0;axis<3;axis++){
      const row=matrix+axis*4;
      skinVertex[axis]+=factor*(skin.data[row]*x-skin.data[row+1]*y-skin.data[row+2]*z+skin.data[row+3]);
     }
    }
    skinned.set(applied?skinVertex:[x,-y,-z],index*3);
   });
   const faceGroups=groups[model.id].faces;
   for (let i = 0; i < corners.length; i++) {
    const offset = corners[i] * 3;
    const vertex=sourceCorners[i]*3;
    if(skinned)positions.setXYZ(i,skinned[vertex],skinned[vertex+1],-skinned[vertex+2]);
    else positions.setXYZ(i, pose.positions[offset], -pose.positions[offset + 1], pose.positions[offset + 2]);
    const face=Math.floor(i/3);
    const transparency=pose.alpha[faceOffset+face]+(alphaByLabel.get(faceGroups[face])??0);
    const alpha=opacity?.[i]??(1-Math.max(0,Math.min(255,transparency))/255);
    if(alpha>material.alphaTest&&alpha<1)blending=true;
    if(Math.abs(colors.getW(i)-alpha)>1e-6){colors.setW(i,alpha);colorChanged=true;}
   }
   if(opaqueWhenPossible&&material.transparent!==blending){
    material.transparent=blending;
    material.needsUpdate=true;
   }
   positions.needsUpdate = true;
   if(colorChanged)colors.needsUpdate=true;
   updateNormals(colors);
   geometry.computeBoundingSphere();
   if(geometry.boundingBox)geometry.computeBoundingBox();
  });
 }
 function update() {
  const sample=playback.advance(0);
  if(sample.visible)applyFrame(sample.transforms,sample.skin);
  return sample;
 }
 function vertex(part,index,target){
  const offset=pose.parts[part].indices[index]*3;
  return target.set(pose.positions[offset],-pose.positions[offset+1],pose.positions[offset+2]);
 }
 return {...playback,update,applyFrame,vertex};
}
