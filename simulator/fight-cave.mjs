import * as THREE from './vendor/three/build/three.module.js';
import {cacheFaceColor} from './cache-actor.mjs';
import {compileRegionCollision} from './region-collision.mjs';
import {buildTerrainGeometry,validateTerrain} from './terrain-mesh.mjs';

export function createCacheRegion(data,spawns){
 validateTerrain(data);
 const {size,planes}=data;
 const flags=compileRegionCollision(data,0);
 const nativeY=z=>size-1-z;
 function heightAt(x,z){
  const north=size-z,left=Math.floor(x),bottom=Math.floor(north);
  const clamp=value=>Math.min(size-1,Math.max(0,value));
  const sample=(i,j)=>planes[0][clamp(i)*size+clamp(j)][0]/128;
  const u=x-left,v=north-bottom;
  return (sample(left,bottom)*(1-u)+sample(left+1,bottom)*u)*(1-v)+
   (sample(left,bottom+1)*(1-u)+sample(left+1,bottom+1)*u)*v;
 }
 return {
  size,heightAt,
  tileBlocked:(x,z)=>flags.tileBlocked(x,nativeY(z)),
  edgeBlocked:(x,z,tx,tz)=>flags.edgeBlocked(x,nativeY(z),tx,nativeY(tz)),
  ...spawns,
 };
}

export function createFightCave(data){
 return createCacheRegion(data,{playerSpawn:[27,42],bossSpawn:[35,36],healerSpawns:[[28,34],[45,33],[28,46],[44,44]]});
}

// These four ground decorations form the raised lava lines across the arena.
const FLOOR_DETAIL_OBJECTS=new Set([11847,11848,11849,11850]);

export function buildFightCaveMesh(data,assets,arena,textureMaps){
 const root=new THREE.Group(),terrainPick=new THREE.Group(),floorDetail=new THREE.Group();
 floorDetail.name='Fight Cave floor detail';
 const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
 const terrain=buildTerrainGeometry(data,0,textureMaps);
 const floor=new THREE.Mesh(terrain.geometry,material);
 floor.geometry.translate(0,0,data.size);
 terrainPick.add(floor);
 root.add(terrainPick,floorDetail);
 for(const {texture,geometry} of terrain.textured){
  geometry.translate(0,0,data.size);
  terrainPick.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map:texture,side:THREE.DoubleSide,alphaTest:.1})));
 }
 const chunks=new Map(),palette=new Map();
 const lavaColor=new THREE.Color(0x6e2b12),dimLava=lavaColor.clone().multiplyScalar(.36);
 const chunkSize=8;
 for(const [id,x,y,plane,shape,rotation] of data.locations){
  if(plane!==0)continue;
  const def=assets.objects[id];
  const wide=rotation%2?def.length:def.width;
  const deep=rotation%2?def.width:def.length;
  const cx=x+wide/2,cz=data.size-y-deep/2;
  const base=arena.heightAt(cx,cz);
  const decorative=FLOOR_DETAIL_OBJECTS.has(id);
  const baseKey=(decorative?'floor:':'scenery:')+Math.floor(cx/chunkSize)+','+Math.floor(cz/chunkSize);
  const sin=[0,1,0,-1][rotation],cos=[1,0,-1,0][rotation];
  for(const [modelId,modelShape] of def.models){
   if(modelShape!==(shape===11?10:shape))continue;
   const {vertices,faces,textures}=assets.models[modelId];
   const points=vertices.map(([vx,vy,vz])=>{
    if(def.mirror)vz=-vz;
    return [
     cx+((vx*cos+vz*sin)*def.scale[0]/128+def.offset[0])/128,
     base-(vy*def.scale[1]/128+def.offset[1])/128,
     cz+((vz*cos-vx*sin)*def.scale[2]/128+def.offset[2])/128,
    ];
   });
   for(const [faceIndex,[a,b,c,code,,textured]] of faces.entries()){
    const data=textures?.[faceIndex];
    const textureId=def.retextures?.[data?.[0]]??data?.[0];
    const texture=textureMaps?.get(textureId);
    const chunkKey=texture?baseKey+'|'+textureId:baseKey;
    if(!chunks.has(chunkKey))chunks.set(chunkKey,{decorative,texture,positions:[],colors:[],uvs:[]});
    const {positions,colors,uvs}=chunks.get(chunkKey);
    const shaded=def.recolors[code]??code;
    if(!palette.has(shaded)){
     const color=cacheFaceColor(shaded,new THREE.Color());
     if(shaded===972)color.multiplyScalar(.36);
     palette.set(shaded,color);
    }
    const color=id===11971&&textured?(shaded===972?dimLava:lavaColor):palette.get(shaded);
    for(const [corner,index] of [a,c,b].entries()){
     positions.push(...points[index]);
     if(texture){
      const offset=[0,4,2][corner];
      uvs.push(data[1][offset],1-data[1][offset+1]);
     }else colors.push(color.r,color.g,color.b);
    }
   }
  }
 }
 const materialByTexture=new Map();
 for(const {decorative,texture,positions,colors,uvs} of chunks.values()){
  if(!positions.length)continue;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  if(texture)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  else geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  if(texture&&!materialByTexture.has(texture))materialByTexture.set(texture,new THREE.MeshLambertMaterial({map:texture,side:THREE.DoubleSide,alphaTest:.1}));
  const mesh=new THREE.Mesh(geometry,texture?materialByTexture.get(texture):material);
  mesh.name='Fight Cave scenery';
  mesh.matrixAutoUpdate=false;
  (decorative?floorDetail:root).add(mesh);
 }
 return {root,floor:terrainPick,floorDetail};
}
