import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,command,step} from './engine.mjs';
import {boulderTrailOpacity,createFireSurface} from './jad-projectiles.mjs';
import {createCacheActor} from './cache-actor.mjs';
import {jadProjectileFlight,stepJadArena} from './jad-encounter.mjs';
import {createFightCave} from './fight-cave.mjs';
import {createMolePose,createMolePlayback} from './mole-animation.mjs';
import {footprintCollision} from './pathfinding.mjs';
import {createKit} from './player-kit.mjs';

import RenderObject from './vendor/three/examples/jsm/renderers/common/RenderObject.js';
import {BufferGeometry,Float32BufferAttribute,MeshLambertMaterial} from './vendor/three/build/three.module.js';

const vertexMaterial=new MeshLambertMaterial({vertexColors:true});
function materialKey(size){
 const geometry=new BufferGeometry();
 geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(size*3),size));
 return RenderObject.prototype.getMaterialCacheKey.call({object:{},material:vertexMaterial,geometry});
}
assert.notEqual(materialKey(3),materialKey(4),'RGB and RGBA meshes need separate WebGPU layouts');
const noCutout=materialKey(4);
vertexMaterial.alphaTest=.01;
assert.notEqual(noCutout,materialKey(4),'Alpha-test shaders need a separate cache entry');

const readAsset=name=>JSON.parse(readFileSync(new URL(`./assets/${name}.json`,import.meta.url),'utf8'));
const native=readAsset('jad-native');
assert.equal(native.jad.models[0].id,9319);
assert.deepEqual(native.healer.models.map(model=>model.id),[9326,9328,9327]);
for(const actor of [native.jad,native.healer,...Object.values(native.effects)]){
 const pose=createMolePose(actor.models,actor.groups,true);
 for(const clip of Object.values(actor.clips)){
  assert.equal(clip.durations.length,clip.frames.length);
  for(const frame of clip.frames)pose.apply(frame);
 }
}
for(const actor of [native.jad,native.healer]){
 const playback=createMolePlayback(actor.clips,true);
 playback.play('death');
 assert(playback.advance(500).visible);
 assert(!playback.advance(5000).visible);
}

assert.deepEqual([1,2,11,12].map(distance=>jadProjectileFlight('magic',distance)),[0,1,2,2]);
assert.deepEqual([1,2,11,12].map(distance=>jadProjectileFlight('ranged',distance)),[1,1,1,1]);
const stylesTested=new Set();
for(const seed of [1,1000,10000,100000,1000000]){
 const practice=()=>create(seed,undefined,[],null,{encounter:'jad',kit:createKit(null,'jad')});
 const fight=practice(),late=practice();
 command(fight,{type:'attack'});
 command(late,{type:'attack'});
 const {jadAttack:style}=step(fight);
 step(late);
 if(!style||style==='melee'||stylesTested.has(style))continue;
 stylesTested.add(style);
 const firstTick=fight.tick;
 assert.equal(fight.jad.action.release,firstTick+3);
 assert.equal(fight.jad.next,firstTick+8);
 for(let i=0;i<2;i++){
  assert.equal(step(fight).jadRelease,undefined);
  assert.equal(step(late).jadRelease,undefined);
 }
 command(fight,{type:'prayer',id:style});
 const release=step(fight);
 assert.equal(release.jadRelease.style,style);
 step(late);
 command(late,{type:'prayer',id:style});
 for(let i=0;i<release.jadRelease.flight;i++){step(fight);step(late);}
 assert(fight.log.some(line=>line.includes(`Blocked Jad's ${style} attack`)));
 assert(!late.log.some(line=>line.includes(`Blocked Jad's ${style} attack`)));
}
assert.deepEqual(stylesTested,new Set(['magic','ranged']));
assert.deepEqual(['magicLaunch','magic','magicMiddle','magicTail','ranged'].map(name=>native.effects[name].id),[447,448,449,450,451]);

const fireSurface=createFireSurface();
assert(new Set(fireSurface.image.data.filter((_,index)=>index%4===0)).size>50);
const flameAlpha=fireSurface.image.data.filter((_,index)=>index%4===3);
assert(Math.min(...flameAlpha)<64&&Math.max(...flameAlpha)===255);
for(const name of ['magic','magicMiddle','magicTail','ranged','magicLaunch']){
 const asset=native.effects[name];
 const model=asset.models[0];
 assert(model.faces.every(face=>face[5]===0),`${name} has no texture references`);
 const textured=['magic','magicMiddle','magicTail'].includes(name);
 const visual=createCacheActor(asset,{
  blendEffectFaces:true,
  fireSurface:textured?fireSurface:undefined,
  cornerOpacity:name==='ranged'?boulderTrailOpacity:undefined,
 });
 const [{geometry,material}]=visual.root.children;
 if(textured){
  assert.equal(material.map,fireSurface);
  assert.equal(material.depthWrite,false);
  assert.equal(material.transparent,true);
  assert.equal(geometry.attributes.uv.count,geometry.attributes.position.count);
 }else{
  assert.equal(material[0].depthWrite,true);
  assert.equal(material[0].transparent,false);
  assert.equal(material[1].depthWrite,false);
  assert.equal(material[1].transparent,true);
  assert.equal(geometry.groups.reduce((count,group)=>count+group.count,0),model.faces.length*3);
  assert(geometry.groups.some(group=>group.materialIndex===1));
 }
 if(name==='ranged'){
  assert(geometry.groups.some(group=>group.materialIndex===0));
  const band=model.faces.findIndex(face=>face[4]>0&&face.slice(0,3).some(id=>model.vertices[id][1]===-154));
  const [a,b,c]=model.faces[band];
  const color=geometry.attributes.color;
  for(const [corner,id] of [a,c,b].entries()){
   const height=-model.vertices[id][1];
   const opacity=.65*(154-height)/149;
   assert(Math.abs(color.getW(band*3+corner)-opacity)<.00001);
  }
 }
 visual.dispose();
}
fireSurface.dispose();

const healingFight=create(42,undefined,[],null,{encounter:'jad',kit:createKit(null,'jad')});
const healingBoss=healingFight.boss;
healingBoss.engaged=true;
healingBoss.hp=180;
healingFight.jad.next=100;
const healer={id:'healer-1',x:healingBoss.x-4,y:healingBoss.y+2,hp:60,engaged:true,next:100,nextHeal:1};
healingFight.healers.push(healer);
function attemptHeal(tick,distance){
 healingFight.tick=tick;
 healer.x=healingBoss.x-distance;
 Object.assign(healingFight.player,{x:healer.x-1,y:healer.y});
 const events={};
 stepJadArena(healingFight,events,()=>0,()=>{});
 return events.jadHealing;
}
assert.equal(attemptHeal(1,4),5);
assert.equal(attemptHeal(4,4),undefined);
assert.equal(attemptHeal(5,5),undefined);
assert.equal(healingBoss.hp,185);
assert.equal(attemptHeal(6,4),5);

const cave=createFightCave(readAsset('fight-cave'));
const caveStep=size=>footprintCollision(cave.size,size,cave.tileBlocked,cave.edgeBlocked);
assert(caveStep(5)(...cave.bossSpawn,0,0));
for(const tile of [cave.playerSpawn,...cave.healerSpawns])assert(caveStep(1)(...tile,0,0));
const state=create(42,undefined,[],cave,{encounter:'jad',kit:createKit(null,'jad')});
assert(state.boss.engaged);
let lured=false,tagged=0,blocked=0;
const animations=new Set();
for(let i=0;i<650&&state.status==='active';i++){
 const action=state.jad.action;
 const protect=action?.release===state.tick+1?action.style:'melee';
 if(state.kit.protect!==protect)command(state,{type:'prayer',id:protect});
 const untagged=state.healers.find(healer=>healer.hp&&!healer.engaged);
 if(!lured&&untagged){
  if(!state.attack||state.attackTarget!==untagged.id)command(state,{type:'attack',target:untagged.id});
 }else if(state.healers.length&&!lured){
  tagged=state.healers.filter(healer=>healer.engaged).length;
  lured=true;
  command(state,{type:'move',x:24,y:46});
 }else if(!state.target){
  const target=state.healers.find(healer=>healer.hp)?.id??'boss';
  if(!state.attack||state.attackTarget!==target)command(state,{type:'attack',target});
 }
 const supply=state.player.hp<76?'Shark':state.player.prayer<38?'Prayer potion':null;
 const index=supply?state.kit.inventory.findIndex(entry=>entry?.name===supply):-1;
 if(index>=0)command(state,{type:'supply',index});
 const events=step(state);
 if(events.jadAttack)animations.add(events.jadAttack);
 if(events.incoming&&!events.incomingDamage)blocked++;
}
assert.equal(tagged,4);
assert.deepEqual(animations,new Set(['ranged','magic']));
assert(blocked>0);
assert.equal(state.status,'won');
assert.equal(state.boss.hp,0);
console.log('PASS: all native Jad clips decode, cave spawns fit, and a full fight wins after luring four healers.');
