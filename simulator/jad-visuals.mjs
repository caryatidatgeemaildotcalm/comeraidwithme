import * as THREE from './vendor/three/build/three.module.js';
import {createCacheActor} from './cache-actor.mjs';
import {buildFightCaveMesh,createFightCave} from './fight-cave.mjs';
import {boulderTrailOpacity,createFireSurface} from './jad-projectiles.mjs';
import {moleFacingYaw,smoothAngle} from './arena-view.mjs';

async function asset(name){
 const response=await fetch(new URL(`./assets/${name}.json`,import.meta.url));
 if(!response.ok)throw new Error(`Missing Jad asset ${name} (${response.status})`);
 return response.json();
}

export async function loadJadVisuals(scene,boss,player,tickMs){
 const [native,ground,scenery]=await Promise.all([
  asset('jad-native'),asset('fight-cave'),asset('fight-cave-models'),
 ]);
 const arena=createFightCave(ground);
 const {root: caveMesh,floor,floorDetail}=buildFightCaveMesh(ground,scenery,arena);
 scene.add(caveMesh);
 const jad=createCacheActor(native.jad);
 jad.root.name='TzTok-Jad';
 boss.add(jad.root);
 const effects=[],fireSurface=createFireSurface();
 const muzzle=new THREE.Vector3(),destination=new THREE.Vector3(),jaw=new THREE.Vector3(),direction=new THREE.Vector3();
 function frontOfJad(){
  // The paired lower-jaw vertices straddle the front upper-jaw vertex in model 9319.
  jad.animation.update();
  muzzle.set(0,0,0);
  for(const index of [206,402,403])muzzle.add(jad.animation.vertex(0,index,jaw));
  return jad.root.localToWorld(muzzle.multiplyScalar(1/3));
 }
 function effect(name,position,duration,follow,trailOffset=0){
  const visual=createCacheActor(native.effects[name],{
   blendEffectFaces:true,
   fireSurface:follow==='fireball'?fireSurface:undefined,
   cornerOpacity:follow==='tile'?boulderTrailOpacity:undefined,
  });
  visual.root.name=`Jad effect: ${name}`;
  visual.root.position.copy(position);
  scene.add(visual.root);
  effects.push({visual,origin:position.clone(),age:0,duration,follow,trailOffset});
 }
 function syncHealers(state,events,meshes){
  for(const npc of state.healers){
   let root=meshes.get(npc.id);
   if(npc.hp&&(!root||root.userData.npc!==npc)){
    if(root)removeHealer(root);
    root=new THREE.Group();
    const visual=createCacheActor(native.healer);
    root.name=npc.id;
    root.add(visual.root);
    const bounds=new THREE.Box3().setFromObject(root);
    root.userData={npc,visual,from:[npc.x,npc.y],to:[npc.x,npc.y],alive:true,
     hitCenter:bounds.getCenter(new THREE.Vector3()),pickBounds:bounds};
    root.position.set(npc.x+.5,arena.heightAt(npc.x+.5,npc.y+.5),npc.y+.5);
    meshes.set(npc.id,root);
    scene.add(root);
   }
   if(!root)continue;
   const data=root.userData;
   data.from=data.to;
   data.to=[npc.x,npc.y];
   const walking=data.from[0]!==npc.x||data.from[1]!==npc.y;
   const animation=data.visual.animation;
   if(!npc.hp&&data.alive)animation.play('death');
   else if(npc.hp){
    const action=events.healerActions?.[npc.id];
    if(action)animation.play(action);
    else if(events.strike?.target===npc.id&&['idle','walk'].includes(animation.update().name))animation.play('defend');
    animation.setWalking(walking);
   }
   data.alive=Boolean(npc.hp);
  }
 }
 function removeHealer(root){
  scene.remove(root);
  root.userData.visual.dispose();
 }
 function tick(state,events,previousBossHP,meshes){
  syncHealers(state,events,meshes);
  if(previousBossHP>0&&!state.boss.hp){
   jad.animation.play('death');
  }else if(events.jadAttack){
   jad.animation.play(events.jadAttack);
  }else if(events.strike?.target==='boss'&&events.strike.damage&&jad.animation.update().name==='idle'){
   jad.animation.play('defend');
  }
  jad.animation.setWalking(Boolean(events.bossStep));
  if(events.jadRelease){
   const {style,flight}=events.jadRelease;
   if(style==='magic'){
    const mouth=frontOfJad();
    effect('magicLaunch',mouth,660,'muzzle');
    const duration=(flight+1)*tickMs;
    effect('magic',mouth,duration,'fireball');
    effect('magicMiddle',mouth,duration,'fireball',.5);
    effect('magicTail',mouth,duration,'fireball',1);
   }else effect('ranged',player.position,1300,'tile');
  }
  if(events.healerHeals?.length){
   destination.copy(boss.position);
   destination.y+=1.65;
   effect('heal',destination,760,null);
  }
 }
 function update(elapsed,progress,meshes){
  jad.animation.advance(elapsed);
  boss.visible=jad.animation.update().visible;
  for(const root of meshes.values()){
   const {visual,npc,from,to}=root.userData;
   const x=from[0]+(to[0]-from[0])*progress+.5;
   const z=from[1]+(to[1]-from[1])*progress+.5;
   root.position.set(x,arena.heightAt(x,z),z);
   const target=npc.engaged?player.position:boss.position;
   if(npc.hp)root.rotation.y=smoothAngle(root.rotation.y,moleFacingYaw(root.position,target,root.rotation.y),elapsed);
   visual.animation.advance(elapsed);
   root.visible=visual.animation.update().visible;
  }
  for(let i=effects.length-1;i>=0;i--){
   const entry=effects[i],{visual,follow,origin,duration}=entry;
   entry.age+=elapsed;
   if(entry.age>=duration){
    scene.remove(visual.root);
    visual.dispose();
    effects.splice(i,1);
    continue;
   }
   if(follow==='muzzle')visual.root.position.copy(frontOfJad());
   else if(follow==='tile')visual.root.position.copy(player.position);
   else if(follow==='fireball'){
    destination.copy(player.position);
    destination.y+=1;
    const t=entry.age/duration;
    visual.root.position.lerpVectors(origin,destination,t);
    visual.root.position.y+=4*t*(1-t);
    direction.subVectors(destination,origin);
    direction.y+=4*(1-2*t);
    const horizontal=Math.hypot(direction.x,direction.z);
    const pitch=Math.atan2(direction.y,horizontal);
    visual.root.position.addScaledVector(direction.normalize(),-entry.trailOffset);
    visual.root.rotation.order='YXZ';
    visual.root.rotation.y=Math.atan2(-direction.x,-direction.z);
    visual.root.rotation.x=pitch;
   }
   visual.animation.advance(elapsed);
   visual.animation.update();
  }
 }
 function reset(){
  jad.animation.reset();
  for(const {visual} of effects){
   scene.remove(visual.root);
   visual.dispose();
  }
  effects.length=0;
 }
 return {arena,floor,tick,update,reset,removeHealer,setSimplifiedFloor(enabled){floorDetail.visible=!enabled;}};
}
