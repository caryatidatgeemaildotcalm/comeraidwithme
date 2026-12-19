import * as THREE from './vendor/three/build/three.module.js';
import {terrainTile} from './terrain-shapes.mjs';

export function validateTerrain(data) {
 if (data?.format !== 'crwm-terrain-v1' || data.size !== 64 || !Array.isArray(data.region) || data.region.length !== 2 ||
     !data.region.every(value => Number.isInteger(value) && value >= 0 && value <= 255) ||
     !Array.isArray(data.planes) || data.planes.length !== 4 || !data.underlays || !data.overlays) {
  throw new Error('Invalid terrain export');
 }
 for (const plane of data.planes) {
  if (!Array.isArray(plane) || plane.length !== data.size ** 2 || plane.some(tile =>
   !Array.isArray(tile) || tile.length !== 6 || !tile.every(value => Number.isInteger(value) && value >= 0) ||
   tile[3] > 11 || tile[4] > 3)) {
   throw new Error('Invalid terrain tiles');
  }
 }
 if (data.locations!==undefined) {
  if (!Array.isArray(data.locations)||!data.objects) throw new Error('Invalid object placements');
  for (const loc of data.locations) {
   if (!Array.isArray(loc)||loc.length!==6||!loc.every(Number.isInteger)) throw new Error('Invalid object placement');
   const [id,x,y,plane,shape,rotation]=loc;
   const type=data.objects[id];
   if(id<0||x<0||x>=data.size||y<0||y>=data.size||plane<0||plane>3||shape<0||shape>63||rotation<0||rotation>3||
      !type||!Number.isInteger(type.width)||type.width<1||type.width>255||
      !Number.isInteger(type.length)||type.length<1||type.length>255||![0,1,2].includes(type.blockWalk)) {
    throw new Error('Invalid object definition or placement');
   }
  }
 }
}

export function buildRegionMarkers(data,level,collision,showObjects,showCollision) {
 const {size,planes}=data;
 const positions=[], colors=[];
 const palette={placement:new THREE.Color(0x74d6e8), blocked:new THREE.Color(0xef7957), floor:new THREE.Color(0xa3949c)};
 const tileHeight=(x,y)=>planes[level][Math.min(size-1,Math.floor(Math.max(x,0)))*size+
  Math.min(size-1,Math.floor(Math.max(y,0)))][0]/128;
 function line(x,y,tx,ty,kind){
  const color=palette[kind];
  const height=Math.max(tileHeight(x,y),tileHeight(tx,ty))+(kind==='placement'?.045:.075);
  positions.push(x,height,-y,tx,height,-ty);
  colors.push(color.r,color.g,color.b,color.r,color.g,color.b);
 }
 function rectangle(x,y,width,length,kind){
  const right=Math.min(x+width,size), top=Math.min(y+length,size);
  line(x,y,right,y,kind);line(right,y,right,top,kind);
  line(right,top,x,top,kind);line(x,top,x,y,kind);
 }
 function wall([x,y,tx,ty],kind){
  const dx=tx-x, dy=ty-y;
  const cx=x+.5+dx/2, cy=y+.5+dy/2;
  const span=dx&&dy?.25:.5;
  line(cx-dy*span,cy+dx*span,cx+dy*span,cy-dx*span,kind);
 }
 if(showObjects)for(const {x,y,width,length,edges} of collision.placements){
  if(edges.length)for(const edge of edges)wall(edge,'placement');
  else rectangle(x,y,width,length,'placement');
 }
 if(showCollision){
  for(const id of collision.terrainTiles)rectangle(id%size,Math.floor(id/size),1,1,'floor');
  for(const id of collision.objectTiles)rectangle(id%size,Math.floor(id/size),1,1,'blocked');
  for(const edge of collision.walls)wall(edge,'blocked');
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 return geometry;
}

export function buildTerrainGeometry(data, level, textureMaps) {
 const {size, underlays, overlays} = data;
 const tiles = data.planes[level];
 const positions = [], colors = [], batches = new Map();
 const color = new THREE.Color();
 let painted = 0;
 const tile = (x, y) => tiles[Math.min(x, size - 1) * size + Math.min(y, size - 1)];
 for (let x = 0; x < size; x++) for (let y = 0; y < size; y++) {
  const [, underlay, overlay, path, rotation] = tile(x, y);
  if (!underlay && !overlay) continue;
  const paint = overlays[overlay];
  const base = underlay ? underlays[underlay]?.rgb ?? 0x666461 : undefined;
  const primary = paint?.rgb === 0xff00ff ? undefined : paint?.rgb;
  const top = paint?.secondaryRgb ?? primary ?? (paint?.texture !== undefined ? base ?? 0x666461 : base);
  const palette = [base,top];
  const heights = [tile(x,y)[0],tile(x+1,y)[0],tile(x+1,y+1)[0],tile(x,y+1)[0]];
  const {points,faces} = terrainTile(overlay ? path : null, rotation, heights);
  const previous = positions.length;
  for (const [layer,...indices] of faces) {
   if (palette[layer] === undefined) continue;
   color.setHex(palette[layer]);
   const texture=layer===1?textureMaps?.get(paint?.texture):null;
   if(texture&&!batches.has(texture))batches.set(texture,{positions:[],uv:[]});
   const batch=batches.get(texture);
   for (const index of indices) {
    const [dx,dy,height] = points[index];
    positions.push(x+dx,height/128,-(y+dy));
    colors.push(color.r,color.g,color.b);
    if(batch){
     batch.positions.push(x+dx,height/128+.002,-(y+dy));
     batch.uv.push(x+dx,y+dy);
    }
   }
  }
  if (positions.length !== previous) painted++;
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
 geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
 geometry.computeVertexNormals();
 const textured=Array.from(batches,([texture,batch])=>{
  const meshGeometry=new THREE.BufferGeometry();
  meshGeometry.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));
  meshGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));
  meshGeometry.computeVertexNormals();
  return {texture,geometry:meshGeometry};
 });
 return {geometry, painted, textured};
}
