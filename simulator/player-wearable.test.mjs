import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {femaleAppearance,wearableMesh} from './actor.mjs';
import {createCacheActor} from './cache-actor.mjs';
import {modelCorners} from './model-normals.mjs';
import {equipment} from '../gear-planner/gear-planner-engine.mjs';

const folder=new URL('./assets/player/wearables/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('female.json',folder),'utf8'));
const shards=new Map();
function readMesh(id){
 const shard=Math.floor(id/2048);
 if(!shards.has(shard)){
  shards.set(shard,JSON.parse(gunzipSync(readFileSync(new URL('models-'+shard+'.json.gz',folder)))));
 }
 return shards.get(shard)[id];
}

const unresolved=new Set(manifest.missing.map(([id])=>id));
for(const item of equipment){
 if(['ammo','ring'].includes(item.slot))continue;
 assert(manifest.items[item.id]||unresolved.has(item.id),'Unclassified wearable '+item.id);
}
for(const models of Object.values(manifest.base)){
 for(const id of models)assert(readMesh(id)?.vertices.length);
}
for(const [slot,ids] of Object.values(manifest.items)){
 assert(slot>=0&&slot<=10);
 for(const id of ids)assert(readMesh(id)?.vertices.length,'Missing wearable '+id);
}

const whip={id:4151,name:'Abyssal whip'};
const body={id:11832,name:'Bandos chestplate'};
const helmet={id:1163,name:'Rune full helm'};
const cape={id:6570,name:'Fire cape'};
const appearance=femaleAppearance(manifest,{head:helmet,body,cape,weapon:whip,ring:{id:6737}});
assert.deepEqual(appearance.missing,[]);
assert(!appearance.parts.some(part=>part.models===manifest.base[6]));
assert(!appearance.parts.some(part=>part.models===manifest.base[8]));
assert(appearance.parts.some(part=>part.models===manifest.base[7]));
assert(appearance.parts.some(part=>part.item===whip));
assert(appearance.parts.some(part=>part.item===cape));
assert.equal(femaleAppearance(manifest,{weapon:{id:-1,name:'Unknown'}}).missing[0],'Unknown');

const pieces=appearance.parts.flatMap(part=>part.models.map(id=>({model:readMesh(id),part})));
const models=pieces.map(({model,part},i)=>wearableMesh(model,i,part));
const groups=Object.fromEntries(models.map(model=>[model.id,{vertices:model.groups,faces:model.faceGroups}]));
const actor=createCacheActor({models,groups,clips:manifest.clips},{textureMaps:new Map()});
const weaponIndex=pieces.findIndex(({part})=>part.item===whip);
const weaponMesh=actor.root.children[weaponIndex];
assert(weaponMesh);
const positions=weaponMesh.geometry.getAttribute('position').array;
const idle=Array.from(positions);
const normals=weaponMesh.geometry.getAttribute('normal');
const idleNormals=Array.from(normals.array);
for(const frame of manifest.clips.whip.frames)actor.animation.applyFrame(frame);
assert.notDeepEqual(Array.from(positions),idle);
assert.notDeepEqual(Array.from(normals.array),idleNormals);
const sharedNormals=new Map();
for(const [corner,source] of modelCorners(models[weaponIndex]).entries()){
 const value=normals.array.slice(corner*3,corner*3+3);
 if(sharedNormals.has(source))assert.deepEqual(value,sharedNormals.get(source));
 else sharedNormals.set(source,value);
}
actor.dispose();
console.log('PASS: female wearable catalogue, body masking, and native held-weapon animation.');
