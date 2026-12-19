import * as THREE from './vendor/three/build/three.module.js';
import {createCacheActor} from './cache-actor.mjs';
import {isMoon,MOON_ROOM,moonMarker} from './moons-encounter.mjs';
import {madAngelSweepTiles,MAD_ANGEL_ROOM} from './mad-angel-encounter.mjs';
import {ARAXXOR_ROOM} from './araxxor-encounter.mjs';
import {CERBERUS_ROOM} from './cerberus-encounter.mjs';
import {VORKATH_ROOM} from './vorkath-encounter.mjs';
import {CORPOREAL_ROOM,OBOR_ROOM} from './cave-bosses.mjs';
import {HUNLLEF_ROOM,isHunllef} from './hunllef-encounter.mjs';
import {BRUTUS_ROOM} from './brutus-encounter.mjs';
import {SCURRIUS_ROOM} from './scurrius-encounter.mjs';
import {buildFightCaveMesh,createCacheRegion} from './fight-cave.mjs';

async function asset(name){
 const response=await fetch(new URL('./assets/'+name+'.json',import.meta.url));
 if(!response.ok)throw Error('Missing '+name+' ('+response.status+')');
 const data=await response.json();
 if(name.endsWith('-native')){
  const clips=Object.values(data).flatMap(value=>value.clips?Object.values(value.clips):
   Object.values(value).flatMap(entry=>Object.values(entry?.clips??{})));
  await Promise.all(clips.filter(clip=>clip.skin).map(async ({skin})=>{
   const bytes=Uint8Array.from(atob(skin.data),character=>character.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
   skin.data=new Float32Array(await new Response(stream).arrayBuffer());
  }));
 }
 return data;
}

export async function loadRegionTextures(...assets){
 const loader=new THREE.TextureLoader();
 const ids=new Set(assets.flatMap(data=>data.textureIds??[]));
 return new Map(await Promise.all([...ids].map(async id=>{
  try{
   const map=await loader.loadAsync(new URL('./assets/region-textures/'+id+'.png',import.meta.url).href);
   map.colorSpace=THREE.SRGBColorSpace;
   map.wrapS=THREE.RepeatWrapping;map.wrapT=THREE.RepeatWrapping;
   map.magFilter=THREE.NearestFilter;
   return [id,map];
  }catch(error){console.warn('Region texture '+id+' unavailable',error);return [id,null];}
 })));
}

export async function loadRegionBossVisuals(encounter,scene,boss,player,tickMs){
 const ratBoss=encounter==='scurrius';
 const variants={
  'mad-angel':{files:['mad-angel-native','ardeaglais','ardeaglais-models'],room:MAD_ANGEL_ROOM,label:'Mad Angel'},
  araxxor:{files:['araxxor-native','araxxor-lair','araxxor-lair-models'],room:ARAXXOR_ROOM,label:'Araxxor'},
  cerberus:{files:['cerberus-native','cerberus-lair','cerberus-lair-models'],room:CERBERUS_ROOM,label:'Cerberus'},
  vorkath:{files:['vorkath-native','vorkath-crater','vorkath-crater-models'],room:VORKATH_ROOM,label:'Vorkath'},
  obor:{files:['obor-native','obor-lair','obor-lair-models'],room:OBOR_ROOM,label:'Obor'},
  'corporeal-beast':{files:['corporeal-beast-native','corporeal-beast-lair','corporeal-beast-lair-models'],room:CORPOREAL_ROOM,label:'Corporeal Beast'},
  scurrius:{files:['scurrius-native','scurrius-sewers','scurrius-sewer-models'],room:SCURRIUS_ROOM,label:'Scurrius'},
  brutus:{files:['brutus-native','brutus-field','brutus-field-models'],room:BRUTUS_ROOM,label:'Brutus'},
  sarachnis:{files:['sarachnis-native','forthos-dungeon','forthos-models'],room:{playerSpawn:[45,17],bossSpawn:[46,15],addSpawns:[[43,17],[55,17]]},label:'Sarachnis'},
 };
 const gauntlet=isHunllef(encounter),moon=isMoon(encounter);
 const {files,room,label}=variants[encounter]??{
  files:moon?[encounter+'-native',encounter+'-arena',encounter+'-models']:[encounter+'-native',encounter+'-room',encounter+'-room-models'],
  room:moon?MOON_ROOM:HUNLLEF_ROOM,label:moon?encounter.replace('-',' '):'Hunllef',
 };
 const [native,ground,scenery]=await Promise.all(files.map(asset));
 const arena=createCacheRegion(ground,room);
 if(room.bounds){
  const [ix,iy,ax,ay]=room.bounds;
  const blocked=arena.tileBlocked;
  arena.tileBlocked=(x,y)=>x<ix||x>ax||y<iy||y>ay||blocked(x,y);
 }
 const textureMaps=await loadRegionTextures(native,ground,scenery);
 const model=(asset,options)=>createCacheActor(asset,{
  ...options,textureMaps:asset.models.some(model=>model.textures)?textureMaps:undefined,
 });
 const {root,floor}=buildFightCaveMesh(ground,scenery,arena,textureMaps);
 scene.add(root);
 const actor=model(native.boss);
 actor.root.name=label;
 boss.add(actor.root);
 let projectiles=[],delayedAnimation=null;
 const tornadoMeshes=new Map(),ghostMeshes=new Map();
 const hasAcid=['vorkath','araxxor'].includes(encounter);
 const tileGeo=new THREE.PlaneGeometry(.97,.97).rotateX(-Math.PI/2);
 const floorColors=gauntlet?['#eec747','#f66832'].map(color=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:.65,depthWrite:false})):[];
 const floorMeshes=[];
 const acidMaterial=hasAcid?new THREE.MeshBasicMaterial({color:0x64ad17,transparent:true,opacity:.8,depthWrite:false}):null;
 const acidMeshes=[];
 const warningMeshes=new Map();
 const warningMaterial=new THREE.MeshBasicMaterial({color:0xffa235,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
 const moonGlyph=moon?model(native.effects.glyph,{blendEffectFaces:true}):null;
 const eclipseShield=native.effects.shield?model(native.effects.shield,{blendEffectFaces:true}):null;
 if(eclipseShield){eclipseShield.root.visible=false;scene.add(eclipseShield.root);}
 if(moonGlyph){moonGlyph.root.visible=false;scene.add(moonGlyph.root);}
 let acidPattern;
 const shadow=encounter==='mad-angel'?new THREE.Mesh(tileGeo,new THREE.MeshBasicMaterial({color:0x171818,opacity:.82,transparent:true,depthWrite:false})):null;
 if(shadow){shadow.visible=false;scene.add(shadow);}
 let floorPattern;
 function updateHazards(state){
  if(eclipseShield){
   const shield=state.boss.hp&&state.moon.shield;
   eclipseShield.root.visible=Boolean(shield);
   if(shield){
    const [x,z]=shield;
    eclipseShield.root.position.set(x+1,arena.heightAt(x+1,z+1)+.08,z+1);
   }
  }
  if(moonGlyph){
   const marker=moonMarker(state);
   moonGlyph.root.visible=Boolean(marker);
   if(marker){
    const [x,z]=marker;
    moonGlyph.root.position.set(x+1,arena.heightAt(x+1,z+1)+.018,z+1);
   }
  }
  if(shadow){
   const active=state.angel.special;
   shadow.visible=Boolean(state.boss.hp&&active?.kind==='blast');
   if(shadow.visible)shadow.position.set(active.x+.5,arena.heightAt(active.x+.5,active.y+.5)+.04,active.y+.5);
  }
  if(state.cerberus){
   const ghosts=state.boss.hp?state.cerberus.ghosts:[];
   for(const ghost of ghosts){
    if(ghostMeshes.has(ghost)||state.tick<ghost.spawn)continue;
    const visual=model(native.ghosts[ghost.style],{blendEffectFaces:true});
    visual.root.position.set(ghost.x+.5,arena.heightAt(ghost.x+.5,ghost.y+.5),ghost.y+.5);
    scene.add(visual.root);ghostMeshes.set(ghost,visual);
   }
   for(const [ghost,visual] of ghostMeshes)if(!ghosts.includes(ghost)){
    scene.remove(visual.root);visual.dispose();ghostMeshes.delete(ghost);
   }
  }
  const acid=state.vorkath?.acid??state.araxxor?.acid;
  if(acid&&acid!==acidPattern){
   acidMeshes.forEach(mesh=>scene.remove(mesh));acidMeshes.length=0;
   acidPattern=acid;
   if(state.boss.hp)for(const pool of acidPattern){
    const [x,z]=Array.isArray(pool)?pool:[pool.x,pool.y];
    const mesh=new THREE.Mesh(tileGeo,acidMaterial);
    mesh.position.set(x+.5,arena.heightAt(x+.5,z+.5)+.04,z+.5);
    scene.add(mesh);acidMeshes.push(mesh);
   }
  }
  const rocks=state.scurrius&&state.boss.hp?state.scurrius.debris:[];
  const warnings=[...rocks,...madAngelSweepTiles(state)];
  for(const rock of warnings){
   const key=rock.x+'|'+rock.y;
   if(warningMeshes.has(key))continue;
   const mesh=new THREE.Mesh(tileGeo,warningMaterial);
   mesh.position.set(rock.x+.5,arena.heightAt(rock.x+.5,rock.y+.5)+.08,rock.y+.5);
   mesh.renderOrder=10;
   warningMeshes.set(key,mesh);
   scene.add(mesh);
  }
  for(const [key,mesh] of warningMeshes)if(!warnings.some(({x,y})=>x+'|'+y===key)){scene.remove(mesh);warningMeshes.delete(key);}
  const h=state.hunllef;
  if(!h)return;
  const live=new Set();
  for(const tornado of h.tornadoes){
   if(state.tick<tornado.start||!state.boss.hp)continue;
   const {id,x,y}=tornado;
   live.add(id);
   if(!tornadoMeshes.has(id)){
    const visual=model(native.tornado,{blendEffectFaces:true});
    scene.add(visual.root);
    tornadoMeshes.set(id,visual);
   }
   tornadoMeshes.get(id).root.position.set(x+.5,arena.heightAt(x+.5,y+.5),y+.5);
  }
  for(const [id,visual] of tornadoMeshes)if(!live.has(id)){
   scene.remove(visual.root);visual.dispose();tornadoMeshes.delete(id);
  }
  const pattern=state.boss.hp?h.floor:null;
  if(pattern!==floorPattern){
   floorMeshes.forEach(mesh=>scene.remove(mesh));
   floorMeshes.length=0;
   floorPattern=pattern;
   for(const [x,y] of pattern?.tiles??[]){
    const mesh=new THREE.Mesh(tileGeo,floorColors[0]);
    mesh.position.set(x+.5,arena.heightAt(x+.5,y+.5)+.045,y+.5);
    floorMeshes.push(mesh);scene.add(mesh);
   }
  }
  if(pattern)for(const mesh of floorMeshes)mesh.material=floorColors[Number(state.tick>=pattern.active)];
 }
 function shot(effect,from,to,duration,follow=false,delay=0,endHeight=.9){
  if(!native.effects[effect])return;
  const visual=model(native.effects[effect],{blendEffectFaces:true});
  visual.root.position.copy(from);
  if(from.equals(to)){
   visual.root.position.y+=.08;
   from=from.clone().add(new THREE.Vector3(0,.08,0));
   to=from;
  }
  visual.root.visible=delay===0;
  scene.add(visual.root);
  projectiles.push({visual,from,to,duration,age:-delay,effect,follow,endHeight});
 }
 function removeShot({visual}){scene.remove(visual.root);visual.dispose();}
 function removeHealer(mesh){scene.remove(mesh);mesh.userData.visual.dispose();}
 return {arena,floor,removeHealer,tick(state,events,previousHP,meshes){
  this.sceneTick=state.tick;
  updateHazards(state);
  if(previousHP>0&&!state.boss.hp){delayedAnimation=null;actor.animation.play('death');}
  else if(state.hunllef?.transition===state.tick)actor.animation.play(state.hunllef.style==='magic'?'toMagic':'toRanged');
  else if(events.bossAnimationDelay)delayedAnimation={name:events.bossAnimation,time:events.bossAnimationDelay};
  else if(events.bossAnimation)actor.animation.play(events.bossAnimation);
  else if(events.ratBossAnimation)actor.animation.play(events.ratBossAnimation);
  else if(events.sarachnisAttack)actor.animation.play(events.sarachnisAttack==='melee'?'melee':'ranged');
  actor.animation.setIdle(state.scurrius?.phase==='feeding'?'feedingIdle':'idle');
  actor.animation.setWalking(Boolean(events.bossStep));
  for(const unit of state.healers){
   let mesh=meshes.get(unit.id);
   if(!mesh&&unit.hp){
    const visual=model(ratBoss?native.rat:native[unit.style]);
    mesh=new THREE.Group();
    mesh.add(visual.root);
    const pickBounds=new THREE.Box3().setFromObject(mesh);
    mesh.userData={visual,npc:unit,pickBounds,hitCenter:pickBounds.getCenter(new THREE.Vector3())};
    meshes.set(unit.id,mesh);
    scene.add(mesh);
   }
   if(!mesh)continue;
   const x=unit.x+unit.size/2,z=unit.y+unit.size/2;
   mesh.userData.visual.animation.setWalking(mesh.position.x!==x||mesh.position.z!==z);
   mesh.visible=unit.hp>0;
   mesh.position.set(x,arena.heightAt(x,z),z);
   mesh.rotation.y=Math.atan2(x-state.player.x-.5,z-state.player.y-.5);
   if(events.healerActions?.[unit.id]){
    const {visual}=mesh.userData;
    visual.animation.play(ratBoss?'melee':native[unit.style]?.clips.attack?'attack':unit.style==='magic'?'ranged':'melee');
   }
  }
  if(events.ratMagicCast)shot(events.ratMagicCast,boss.position.clone(),boss.position.clone(),tickMs);
  if(events.cerberusProjectile||events.corporealProjectile||events.hunllefProjectile||events.ratProjectile||['ranged','web'].includes(events.sarachnisAttack)){
   const timing=events.hunllefProjectileTiming;
   const startHeight=timing?214/128:.9,endHeight=timing?124/128:.9;
   const from=boss.position.clone().add(new THREE.Vector3(0,startHeight,0));
   const x=state.player.x+.5,z=state.player.y+.5;
   const to=new THREE.Vector3(x,arena.heightAt(x,z)+endHeight,z);
   const duration=timing?.flight??tickMs*(events.ratProjectileFlight??.8);
   shot(events.cerberusProjectile??events.corporealProjectile??events.hunllefProjectile??events.ratProjectile??'ranged',from,to,duration,true,timing?.delay,endHeight);
  }
  for(const [x,z] of events.cerberusLava??[]){
   const to=new THREE.Vector3(x+.5,arena.heightAt(x+.5,z+.5),z+.5);
   shot('lava',to,to,tickMs*19);
  }
  if(events.cerberusGhost){
   const ghost=events.cerberusGhost;
   const visual=ghostMeshes.get(ghost);
   visual?.animation.play('attack');
   if(visual&&ghost.style!=='melee')shot(ghost.style,visual.root.position.clone(),player.position.clone(),tickMs*.6);
  }
  if(events.angelCharge){
   shot(events.angelCharge,boss.position.clone(),boss.position.clone(),tickMs*4);
  }
  for(const {type,x,y,ticks} of events.moonEffects??[]){
   const to=new THREE.Vector3(x+.5,arena.heightAt(x+.5,y+.5),y+.5);
   shot(type,to,to,tickMs*ticks);
  }
  const launches=events.vorkathProjectiles??events.araxxorProjectiles??(events.angelProjectile?[events.angelProjectile]:[]);
  for(const {type,x,y,flight} of launches){
   const from=boss.position.clone().add(new THREE.Vector3(0,1,0));
   const to=new THREE.Vector3(x+.5,arena.heightAt(x+.5,y+.5)+.6,y+.5);
   const effect=['disable','venom'].includes(type)?'dragonfire':type;
   if(encounter==='araxxor'&&effect==='acid')continue;
   shot(effect,from,to,tickMs*flight);
  }
  for(const [effect,point] of [['splash',events.corporealSplash],['core',events.corporealCore],['rupture',events.araxxorBurst],['smiteImpact',events.angelImpact],['blastImpact',events.angelBlastImpact]]){
   if(point){
    const [x,z]=point;
    const to=new THREE.Vector3(x+.5,arena.heightAt(x+.5,z+.5),z+.5);
    shot(effect,to,to,tickMs);
   }
  }
  if(encounter==='corporeal-beast'&&events.bossAnimation==='stomp')shot('stomp',boss.position.clone(),boss.position.clone(),tickMs);
  for(const [x,z] of events.brutusStomp??[]){
   const to=new THREE.Vector3(x+.5,arena.heightAt(x+.5,z+.5),z+.5);
   shot('stomp',to,to,tickMs);
  }
  for(const [x,z] of events.ratDebris??[]){
   const to=new THREE.Vector3(x+.5,arena.heightAt(x+.5,z+.5),z+.5);
   shot('debris',to,to,tickMs*3);
  }
 },update(dt,fraction,meshes){
  if(delayedAnimation){
   delayedAnimation.time-=dt;
   if(delayedAnimation.time<=0){
    actor.animation.play(delayedAnimation.name);
    delayedAnimation=null;
   }
  }
  const sceneTick=this.sceneTick??0;
  for(const [ghost,visual] of ghostMeshes){
   const t=sceneTick+fraction-1;
   const incoming=Math.max(0,Math.min(1,(t-ghost.spawn)/5));
   const retreat=Math.max(0,Math.min(1,(t-ghost.retreat)/5));
   const z=ghost.y+.5+(ghost.stopY-ghost.y)*(incoming-retreat),x=ghost.x+.5;
   visual.root.position.set(x,arena.heightAt(x,z),z);
   visual.root.rotation.y=t<ghost.retreat?Math.PI:0;
   visual.animation.setWalking(incoming<1||retreat>0);
  }
  actor.animation.advance(dt);
  actor.root.visible=actor.animation.update().visible;
  for(const effect of [moonGlyph,eclipseShield])if(effect?.root.visible){effect.animation.advance(dt);effect.animation.update();}
  for(const mesh of meshes.values())if(mesh.visible){
   const {animation}=mesh.userData.visual;
   animation.advance(dt);
   animation.update();
  }
  for(const effects of [tornadoMeshes,ghostMeshes])for(const {animation} of effects.values()){animation.advance(dt);animation.update();}
  const previous=projectiles;
  projectiles=[];
  for(const effect of previous){
   effect.age+=dt;
   if(effect.age<0){projectiles.push(effect);continue;}
   effect.visual.root.visible=true;
   if(effect.age>=effect.duration){
    removeShot(effect);
    const impact=ratBoss||gauntlet?effect.effect+'Impact':effect.effect==='ranged'?'impact':null;
    if(native.effects[impact])shot(impact,effect.to,effect.to,tickMs*.55);
    continue;
   }
   const progress=effect.age/effect.duration;
   if(effect.follow){
    effect.to.copy(player.position);
    effect.to.y+=effect.endHeight;
   }
   effect.visual.root.position.lerpVectors(effect.from,effect.to,progress);
   if(effect.effect==='bomb'||effect.effect==='blast')effect.visual.root.position.y+=(effect.effect==='bomb'?9:5)*progress*(1-progress)*4;
   effect.visual.animation.advance(dt);
   effect.visual.animation.update();
   projectiles.push(effect);
  }
 },reset(){
  actor.animation.reset();
  delayedAnimation=null;
  for(const mesh of warningMeshes.values())scene.remove(mesh);
  warningMeshes.clear();
  for(const visual of tornadoMeshes.values()){scene.remove(visual.root);visual.dispose();}
  tornadoMeshes.clear();
  for(const visual of ghostMeshes.values()){scene.remove(visual.root);visual.dispose();}
  ghostMeshes.clear();
  floorMeshes.forEach(mesh=>scene.remove(mesh));
  floorMeshes.length=0;floorPattern=null;
  acidMeshes.forEach(mesh=>scene.remove(mesh));acidMeshes.length=0;acidPattern=null;
  if(shadow)shadow.visible=false;
  if(moonGlyph)moonGlyph.root.visible=false;
  if(eclipseShield)eclipseShield.root.visible=false;
  actor.root.visible=true;
  projectiles.forEach(removeShot);
  projectiles=[];
 }};
}
