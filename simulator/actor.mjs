import * as THREE from './vendor/three/build/three.module.js';
import {createCacheActor} from './cache-actor.mjs';
import {loadSpecialAssets} from './special-visuals.mjs';
import {PLAYER_POSES} from './arena-view.mjs';

const assetPath=new URL('./assets/player/wearables/',import.meta.url);
const VISIBLE_SLOTS=['head','cape','neck','weapon','body','shield','legs','hands','feet'];

async function getAsset(file){
 const response=await fetch(new URL(file,assetPath));
 if(!response.ok)throw Error(file+' unavailable ('+response.status+')');
 return response;
}

export function femaleAppearance(manifest,equipment){
 const parts=new Map(Object.entries(manifest.base).map(([slot,models])=>[Number(slot),{models}]));
 const hidden=new Set(),missing=[];
 for(const name of VISIBLE_SLOTS){
  const item=equipment[name];
  if(!item)continue;
  const entry=manifest.items[item.id];
  if(!entry){missing.push(item.name);continue;}
  const [slot,models,yOffset,hide,recolors,retextures]=entry;
  parts.set(slot,{models,yOffset,recolors,retextures,item});
  for(const slot of hide)hidden.add(slot);
 }
 return {parts:[...parts].filter(([slot])=>!hidden.has(slot)).map(([,piece])=>piece),missing};
}

export function wearableMesh(model,id,{yOffset=0,recolors={},retextures={}}){
 const vertices=yOffset?model.vertices.map(([x,y,z])=>[x,y+yOffset,z]):model.vertices;
 const faces=Object.keys(recolors).length?model.faces.map(([a,b,c,color,alpha,textured])=>
  [a,b,c,recolors[color]??color,alpha,textured]):model.faces;
 const textures=Object.fromEntries(Object.entries(model.textures??{}).map(([index,[texture,uv]])=>
  [index,[retextures[texture]??texture,uv]]));
 return {...model,id,vertices,faces,textures};
}

function attackClip(weapon,style){
 if(style==='magic')return 'cast';
 const category=weapon?.category?.toLowerCase()??'';
 if(category.includes('whip'))return 'whip';
 if(style==='ranged'){
  if(category.includes('crossbow'))return 'crossbow';
  if(category.includes('bow')&&!weapon?.name.toLowerCase().includes('blowpipe'))return 'bow';
  return 'thrown';
 }
 return weapon&&['slash','stab','crush'].includes(style)?style:'punch';
}

export async function loadActor(parent,report=()=>{}){
 const [manifest,specials]=await Promise.all([(await getAsset('female.json')).json(),loadSpecialAssets()]);
 Object.assign(manifest.clips,specials.clips);
 const root=new THREE.Group();
 root.name='Female player avatar';
 // The cache body faces -Z while the arena movement yaw faces +Z.
 root.rotation.y=Math.PI;
 parent.add(root);
 const shards=new Map(),textures=new Map();
 const textureLoader=new THREE.TextureLoader();
 let resident,request=0,appearanceKey,pose=-1,elapsed=0,attack='punch';
 const timings=Object.fromEntries(Object.entries(manifest.clips).map(([name,clip])=>{
  let total=0;
  const ends=clip.durations.map(t=>total+=Math.max(1,t)*20);
  return [name,{...clip,ends,total}];
 }));

 function modelsFor(id){
  const shard=Math.floor(id/2048);
  if(!shards.has(shard)){
   const pending=getAsset('models-'+shard+'.json.gz').then(response=>{
    if(!response.body)throw Error('Missing model archive body');
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
   }).catch(error=>{shards.delete(shard);throw error;});
   shards.set(shard,pending);
  }
  return shards.get(shard).then(models=>{
   if(!models[id])throw Error('Wearable mesh '+id+' is missing');
   return models[id];
  });
 }
 function textureFor(id){
  const file=manifest.textures[id];
  if(!file)return Promise.resolve(null);
  if(!textures.has(id)){
   const pending=textureLoader.loadAsync(new URL(file,assetPath).href).then(texture=>{
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.magFilter=THREE.NearestFilter;
    return texture;
   }).catch(error=>{textures.delete(id);console.warn('Wearable texture unavailable',error);return null;});
   textures.set(id,pending);
  }
  return textures.get(id);
 }
 async function setEquipment(equipment){
  const key=VISIBLE_SLOTS.map(slot=>equipment[slot]?.id??'').join('|');
  if(key===appearanceKey)return;
  appearanceKey=key;
  const revision=++request;
  const {parts,missing}=femaleAppearance(manifest,equipment);
  try{
   const pieces=await Promise.all(parts.flatMap(part=>part.models.map(async id=>({part,model:await modelsFor(id)}))));
   const models=pieces.map(({model,part},i)=>wearableMesh(model,i,part));
   const groups=Object.fromEntries(models.map(model=>[model.id,{vertices:model.groups,faces:model.faceGroups}]));
   const textureIds=new Set(models.flatMap(model=>Object.values(model.textures).map(([id])=>id)));
   const textureMaps=new Map(await Promise.all([...textureIds].map(async id=>[id,await textureFor(id)])));
   if(request!==revision)return;
   const next=createCacheActor({models,groups,clips:manifest.clips},{textureMaps});
   next.root.name='Equipped wearable meshes';
   pieces.forEach(({part,model},i)=>{
    next.root.children[i].name=part.item?.name??'Female base '+model.id;
   });
   if(resident){
    root.remove(resident.root);
    resident.dispose();
   }
   resident=next;
   root.add(next.root);
   update(pose,0);
   report(missing.length?'Female player · no local wearable for '+missing.join(', '):'Female player · cache wearables');
  }catch(error){
   if(request!==revision)return;
   appearanceKey=undefined;
   report('Player equipment unavailable: '+error.message);
   if(!resident)throw error;
   console.warn('Player equipment update failed',error);
  }
 }
 function preload(inventory){
  const ids=new Set(inventory.filter(entry=>entry?.kind==='gear').flatMap(({item})=>manifest.items[item.id]?.[1]??[]));
  for(const id of ids)modelsFor(id).catch(()=>{ /* A later equip can retry. */ });
 }
 function update(index,dt,attackElapsed){
  if(index!==pose){pose=index;elapsed=0;}
  elapsed+=Math.max(0,dt)*1000;
  const clip=timings[index===PLAYER_POSES.attack?attack:index===PLAYER_POSES.walk?'walk':index===PLAYER_POSES.run?'run':'idle'];
  const time=index===PLAYER_POSES.attack?Math.min((attackElapsed??elapsed/1000)*1000,clip.total-1):elapsed%clip.total;
  resident?.animation.applyFrame(clip.frames[clip.ends.findIndex(end=>time<end)]);
 }
 return {root,setEquipment,preload,update,
  attack(weapon,style,special){attack=special&&timings[special]?special:attackClip(weapon,style);},
  get attackDuration(){return timings[attack].total;},
  reset(){pose=-1;elapsed=0;attack='punch';},
 };
}
