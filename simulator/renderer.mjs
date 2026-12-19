import {modelCorners,smoothModelNormals} from './model-normals.mjs';
import {buildFightCaveMesh} from './fight-cave.mjs';
import {createLairArena} from './lair-arena.mjs';
import {buildRegionMarkers,buildTerrainGeometry,validateTerrain} from './terrain-mesh.mjs';
import {loadMoleAnimation} from './mole-mesh.mjs';
import {createThrallVisual} from './thrall-visuals.mjs';
import {isMoon,MOON_BRAZIERS} from './moons-encounter.mjs';
import {isHunllef} from './hunllef-encounter.mjs';
import {loadRegionBossVisuals,loadRegionTextures} from './region-boss-visuals.mjs';
import {loadJadVisuals} from './jad-visuals.mjs';
import {arenaPixelRatio,createArenaFramePacer,followPlayer,moleFacingYaw,padPickBounds,pickScreenTarget,playerPose,samplePlayerRoute,smoothAngle,softwareRenderer} from './arena-view.mjs';
import {createSpecialVisuals} from './special-visuals.mjs';
import {loadActor} from './actor.mjs';
import * as THREE from './vendor/three/build/three.module.js';
import {PROTECTION_ICONS} from './player-kit.mjs';
const PLAYER_TORSO_HEIGHT=1.1;
const HEALER_HP=60;
export async function start({beginEncounter,create,step,command,log,SIZE,TICK_MS,MOLE_SIZE},client) {
 const {encounter}=client;
 const $=id=>document.getElementById(id); let canvas=$('arena'),renderer,backend='WebGL 2',fallback='';
 const locationURL=new URL(location.href);
 const forced=locationURL.searchParams.has('webgl');
 const runtimeFallback=forced&&locationURL.searchParams.get('fallback')==='runtime';
 function freshCanvas(){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;}
 if(!forced && navigator.gpu){try{
   const {default:WebGPURenderer}=await import('./vendor/three/examples/jsm/renderers/webgpu/WebGPURenderer.js');
   renderer=new WebGPURenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
   if(!renderer.backend.isWebGPUBackend)throw Error('No WebGPU adapter');
   await renderer.init();
   if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU initialization selected a fallback backend');
   backend='WebGPU';
 }catch(e){fallback=e.message;console.warn('WebGPU initialization failed',e);freshCanvas();renderer=null;}}
 else fallback=forced?'forced by URL':'WebGPU unavailable';
 if(!renderer)renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
 let recovering=false;
 function recover(e){
  if(recovering)return;
  recovering=true;
  console.error('WebGPU runtime failure',e);
  const url=new URL(location.href);
  url.searchParams.set('webgl','1');
  url.searchParams.set('fallback','runtime');
  location.replace(url);
 }
 if(backend==='WebGPU'){renderer.backend.device.lost.then(info=>recover(info.message));renderer.backend.device.addEventListener('uncapturederror',e=>recover(e.error));}
 if(runtimeFallback){
  fallback='WebGPU runtime failure';
  locationURL.searchParams.delete('webgl');
  locationURL.searchParams.delete('fallback');
  history.replaceState(history.state,'',locationURL);
 }
 const gl=backend==='WebGL 2'?renderer.getContext():null;
 const debugRenderer=gl?.getExtension('WEBGL_debug_renderer_info');
 const adapter=backend==='WebGPU'?renderer.backend.adapter?.info:null;
 const hardware=debugRenderer?String(gl.getParameter(debugRenderer.UNMASKED_RENDERER_WEBGL)):
  [adapter?.description,adapter?.vendor,adapter?.device].filter(Boolean).join(' ');
 const software=Boolean(adapter?.isFallbackAdapter||softwareRenderer(hardware));
 const rendererLabel=backend+(software?' (software)':'');
 $('perf').textContent=rendererLabel;
 $('renderDevice').textContent=[hardware,fallback].filter(Boolean).join(' · ')||'Graphics adapter details unavailable';
 
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x141719);
 const camera=new THREE.PerspectiveCamera(45,1,.1,150),center=new THREE.Vector3();
 scene.add(new THREE.HemisphereLight(0xfff2df,0x82776b,2.5));const sun=new THREE.DirectionalLight(0xffeed8,2.2);sun.position.set(5,15,8);scene.add(sun);
 const mat=c=>new THREE.MeshLambertMaterial({color:c});
 // Bake tile positions into a single mesh; no GPU instance transforms.
 const tileGeometry=new THREE.BoxGeometry(.98,.12,.98).toNonIndexed();
 const tp=tileGeometry.attributes.position,tn=tileGeometry.attributes.normal;
 const positions=[],normals=[],colors=[];
 for(let x=0;x<SIZE;x++)for(let y=0;y<SIZE;y++){
   const c=new THREE.Color((x+y)%2?0x534c3d:0x665b48);
   for(let i=0;i<tp.count;i++){positions.push(tp.getX(i)+x+.5,tp.getY(i)-.07,tp.getZ(i)+y+.5);normals.push(tn.getX(i),tn.getY(i),tn.getZ(i));colors.push(c.r,c.g,c.b);}
 }
 tileGeometry.dispose();const floorGeometry=new THREE.BufferGeometry();
 for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors}))floorGeometry.setAttribute(name,new THREE.Float32BufferAttribute(values,3));
 const floor=new THREE.Mesh(floorGeometry,new THREE.MeshLambertMaterial({vertexColors:true}));scene.add(floor);
 const groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),.01),groundHit=new THREE.Vector3();
 function box(parent,w,h,d,x,y,z,c){let m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);parent.add(m);return m;}
 const player=new THREE.Group(),boss=new THREE.Group();
 scene.add(player,boss);
 box(player,.55,1,.55,0,.5,0,0x557181);
 box(player,.38,.38,.38,0,1.19,0,0xd5b89a);
 const placeholder=[...player.children];
 let actor=null,moleAnimation,jadVisuals,regionBossVisuals;
 const specialVisuals=await createSpecialVisuals(player);
 if(encounter==='mole'){
 const response=await fetch('./assets/mole.json');if(!response.ok)throw Error('Native Mole asset missing');const data=await response.json();for(const m of data.models){const pos=[],colors=[];for(const f of m.faces){const h=f[3],c=new THREE.Color().setHSL(((h>>10)+.5)/64,(((h>>7)&7)+.5)/8,(h&127)/127,THREE.SRGBColorSpace);for(const i of [f[0],f[2],f[1]]){const v=m.vertices[i];pos.push(v[0],-v[1],v[2]);colors.push(c.r,c.g,c.b);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));smoothModelNormals(g,modelCorners(m),m.vertices.length)();boss.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));}const bounds=new THREE.Box3().setFromObject(boss),sz=bounds.getSize(new THREE.Vector3()),mid=bounds.getCenter(new THREE.Vector3()),scale=2.8/Math.max(sz.x,sz.z,1);for(const mesh of boss.children){mesh.scale.setScalar(scale);mesh.position.set(-mid.x*scale,-bounds.min.y*scale,-mid.z*scale);}
 try {
  moleAnimation = await loadMoleAnimation(data.models, boss.children);
 } catch (error) {
  console.warn('Using static Mole fallback', error);
 }
 }else if(encounter==='jad'){
  jadVisuals=await loadJadVisuals(scene,boss,player,TICK_MS);
  jadVisuals.setSimplifiedFloor(client.prefs.simplifiedFloor);
  floor.visible=false;
 }else if((['sarachnis','scurrius','brutus','obor','corporeal-beast','vorkath','cerberus','araxxor','mad-angel'].includes(encounter)||isHunllef(encounter)||isMoon(encounter))){
  regionBossVisuals=await loadRegionBossVisuals(encounter,scene,boss,player,TICK_MS);
  floor.visible=false;
 }
 const nativeVisuals=jadVisuals??regionBossVisuals;
 const bossHitCenter=new THREE.Box3().setFromObject(boss).getCenter(new THREE.Vector3());
 const bossHpHeight=nativeVisuals?new THREE.Box3().setFromObject(boss).max.y+.3:1.75;
 const healerMeshes=new Map();
 function syncHealers(state){
  for(const npc of state.healers){
   let mesh=healerMeshes.get(npc.id);
   if(!mesh&&npc.hp){
    mesh=new THREE.Mesh(new THREE.BoxGeometry(.55,.7,.55),mat(0xc49751));
    healerMeshes.set(npc.id,mesh);
    scene.add(mesh);
   }
   if(mesh){mesh.visible=!!npc.hp;mesh.position.set(npc.x+.5,.35,npc.y+.5);}
  }
 }
 function clearHealers(){
  for(const mesh of healerMeshes.values()){
   if(nativeVisuals)nativeVisuals.removeHealer(mesh);
   else{scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
  }
  healerMeshes.clear();
 }
 function marker(c){let m=new THREE.Mesh(new THREE.BoxGeometry(.92,.012,.92),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.5,depthWrite:false}));m.position.y=.015;scene.add(m);return m;}const trueTile=marker(0x35c9a0),target=marker(0xffca54);
 trueTile.material.depthTest=false;
 trueTile.renderOrder=100;
 const footprint=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  new THREE.MeshBasicMaterial({color:0x00ffff,opacity:.3,transparent:true,depthWrite:false,depthTest:false}));
 const outline=new THREE.Mesh(new THREE.RingGeometry(.45,.5,4,1,Math.PI/4).scale(Math.SQRT2,Math.SQRT2,1).rotateX(-Math.PI/2),
  new THREE.MeshBasicMaterial({color:0xff9500,opacity:.3,transparent:true,depthWrite:false,depthTest:false}));
 footprint.renderOrder=101;outline.renderOrder=102;
 scene.add(footprint,outline);
 const bossSpeech=document.createElement('span');
 bossSpeech.className='boss-speech';
 bossSpeech.hidden=true;
 $('combatOverlay').append(bossSpeech);
 let speechUntil=0;
 const routeLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x52d7b3,depthTest:false}));
 routeLine.renderOrder=10;scene.add(routeLine);
 let renderedRoute=null;
 const origin=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,.12),new THREE.MeshBasicMaterial({color:0xff00ff,depthTest:false}));origin.renderOrder=100;scene.add(origin);
 let lair=nativeVisuals?.arena??null,lairFloor=nativeVisuals?.floor??null,lairWalls=null,moleRegion=null,loadVersion=0;
 if(encounter==='mole'){
  const [data,scenery]=await Promise.all(['mole-lair','mole-lair-models'].map(async name=>{
   const response=await fetch('./assets/'+name+'.json');
   if(!response.ok)throw Error('Native Mole lair asset missing');
   return response.json();
  }));
  lair=createLairArena(data,MOLE_SIZE);
  const {root,floor:terrain}=buildFightCaveMesh(data,scenery,lair,await loadRegionTextures(data,scenery));
  lairFloor=terrain;
  moleRegion=root;
  scene.add(root);
  floor.visible=false;
  $('arenaStatus').textContent='Giant Mole lair';
 }

 const heightAt=(x,z)=>lair?.heightAt(x,z)??0;
 const thrallVisual=createThrallVisual(scene,heightAt);
 let s=create(42,undefined,[],lair,{encounter,kit:client.makeKit()}),paused=true,acc=0,last=performance.now(),lastDraw=0,angle=jadVisuals?-1.25:.65,pitch=.85,distance=jadVisuals?24:29,drag=null,from=[s.player.x,s.player.y],playerSteps=[],bossFrom=null,moveAt=last,frames=0,measure=last,fps=0,cpuTotal=0,cpuAvg=0;
 $('actorStatus').textContent='Loading female wearable meshes?';
 try{
  actor=await loadActor(player,text=>{$('actorStatus').textContent=text;});
  await actor.setEquipment(s.kit.equipment);
  for(const mesh of placeholder)mesh.visible=false;
  actor.preload(s.kit.inventory);
 }catch(error){
  console.warn('Native female actor unavailable',error);
  actor=null;
  $('actorStatus').textContent='Placeholder fallback: '+error.message;
 }
 function updateAppearance(preload=false){
  if(!actor)return;
  actor.setEquipment(s.kit.equipment).catch(error=>console.warn('Player equipment update failed',error));
  if(preload)actor.preload(s.kit.inventory);
 }
 function resetCameraCenter(){
  const x=s.player.x+.5,z=s.player.y+.5;
  center.set(x,heightAt(x,z)+PLAYER_TORSO_HEIGHT,z);
 }
 resetCameraCenter();
 let bossBurrowAt=-Infinity,bossDeathAt=-Infinity;let playerAttackMs=Infinity,hitLabels=[];const enemyBars=new Map();function reset(){client.stopSounds();bossBurrowAt=bossDeathAt=-Infinity;speechUntil=0;moleAnimation?.reset();nativeVisuals?.reset();playerAttackMs=Infinity;specialVisuals.clear();thrallVisual.reset();hitLabels.forEach(h=>h.el.remove());hitLabels=[];for(const {el} of enemyBars.values())el.remove();enemyBars.clear();actor?.reset();clearHealers();s=create(Number($('seed').value),undefined,[],lair,{encounter,kit:client.makeKit()});from=[s.player.x,s.player.y];playerSteps=[];bossFrom=null;resetCameraCenter();moveAt=performance.now();acc=0;paused=true;$('startEncounter').hidden=false;updateAppearance(true);}
 function replaceArena(next,terrain=null,walls=null){
  if(moleRegion){scene.remove(moleRegion);moleRegion=null;lairFloor=null;}
  for(const mesh of [lairFloor,lairWalls]){
   if(!mesh)continue;
   scene.remove(mesh);
   mesh.geometry.dispose();
   mesh.material.dispose();
  }
  lair=next;
  lairFloor=terrain;
  lairWalls=walls;
  floor.visible=!lair;
  if(lair){
   scene.add(lairFloor,lairWalls);
   scene.updateMatrixWorld(true);
  }
  $('prototypeArena').hidden=!lair;
  $('arenaStatus').textContent=lair?'Giant Mole lair · Region 27,81':'Prototype arena';
  distance=lair?21:29;
  reset();
 }
 $('lairFile').onchange=async()=>{
  const file=$('lairFile').files[0];
  if(!file)return;
  const version=++loadVersion;
  try{
   const data=JSON.parse(await file.text());
   if(version!==loadVersion)return;
   validateTerrain(data);
   const next=createLairArena(data,MOLE_SIZE);
   const {geometry}=buildTerrainGeometry(data,0);
   const walls=buildRegionMarkers(data,0,{...next.flags,terrainTiles:[]},false,true);
   geometry.translate(0,0,next.size);
   walls.translate(0,0,next.size);
   replaceArena(next,new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true})),
    new THREE.LineSegments(walls,new THREE.LineBasicMaterial({vertexColors:true})));
  }catch(error){
   if(version===loadVersion)$('arenaStatus').textContent=error.message;
  }
 };
 $('lairFile').disabled=false;
 $('prototypeArena').onclick=()=>{
  loadVersion++;
  $('lairFile').value='';
  replaceArena(null);
 };
 function tick(now){from=[s.player.x,s.player.y];const oldBossNext=s.boss.next,oldBossHP=s.boss.hp;
 const oldMole=[s.boss.x,s.boss.y];
 const movement=step(s);
 if(movement.bossSpeech){bossSpeech.textContent=movement.bossSpeech;speechUntil=s.tick+5;}
 updateAppearance();
 client.playSounds(movement.sounds);
 playerSteps=movement.playerSteps;
 bossFrom=movement.moleStep||movement.bossStep?oldMole:null;
 moleAnimation?.setWalking(bossFrom!==null);
 if(movement.burrowFrom){bossBurrowAt=now;moleAnimation?.play('burrow',movement.burrowFrom);}
 if(oldBossHP>0&&s.boss.hp===0){bossDeathAt=now;moleAnimation?.play('death');}
 else if(oldBossHP>s.boss.hp && !movement.burrowFrom)moleAnimation?.play('defend');moveAt=now;
 if(nativeVisuals)nativeVisuals.tick(s,movement,oldBossHP,healerMeshes);
 else syncHealers(s);
 if(movement.playerSpell){
  playerAttackMs=0;
  actor?.attack(null,'magic');
 }
 if(movement.thrall){
  const object=movement.thrall.target==='boss'?boss:healerMeshes.get(movement.thrall.target);
  if(object)addHit(object,movement.thrall.damage,now,movement.thrall.damage?'damage':'block',18);
 }
 if(movement.playerSpecial){
  playerAttackMs=0;
  actor?.attack(s.kit.equipment.weapon,'crush',movement.playerSpecial);
  specialVisuals.play(movement.playerSpecial);
 }
 for(const hit of movement.periodicHits??[]){
  const object=hit.target==='boss'?boss:healerMeshes.get(hit.target);
  if(object)addHit(object,hit.damage,now,hit.kind);
 }
 if(movement.strike){
  playerAttackMs=0;
  actor?.attack(s.kit.equipment.weapon,movement.strike.style,movement.strike.special);
  const object=movement.strike.target==='boss'?boss:healerMeshes.get(movement.strike.target);
  if(movement.strike.special)specialVisuals.play(movement.strike.special,movement.strike.damage?object:null);
  if(object){
   const values=movement.strike.splats??[movement.strike.damage];
   values.forEach((value,index)=>addHit(object,value,now,value===0?'block':'damage',(index-(values.length-1)/2)*19));
  }
  if(movement.strike.target!=='boss'){
   const unit=s.healers.find(npc=>npc.id===movement.strike.target);
   const previous=enemyBars.get(unit?.id);
   if(unit&&unit.hp&&(!previous||previous.unit!==unit)){
    previous?.el.remove();
    const el=document.createElement('div');
    el.className='hp';
    el.append(document.createElement('i'));
    $('combatOverlay').append(el);
    enemyBars.set(unit.id,{el,unit,max:unit.maxHp??unit.monster?.skills.hp??HEALER_HP});
   }
  }
 }
 if(s.boss.next!==oldBossNext)moleAnimation?.play('attack');
 if(movement.vengeance){
  const target=movement.vengeance.target==='boss'?boss:healerMeshes.get(movement.vengeance.target);
  if(target)addHit(target,movement.vengeance.damage,now,'damage');
 }
 if(movement.moonHealing)addHit(boss,movement.moonHealing,now,'heal');
 if(movement.moonRedirect)addHit(boss,movement.moonRedirect,now,'damage');
 if(movement.angelReboundDamage)addHit(boss,movement.angelReboundDamage,now,'damage');
 if(movement.jadHealing)addHit(boss,movement.jadHealing,now,'heal');
 if(movement.incoming)addHit(player,movement.incomingDamage,now,movement.incomingDamage===0?'block':'damage');
 }
 function addHit(obj,value,now,kind='damage',offset=0){const el=document.createElement('span');el.className=`hit ${kind}`;el.textContent=value;$('combatOverlay').append(el);hitLabels.push({obj,el,offset,until:now+1200});}
 const projected=new THREE.Vector3();
 function projectOverlay(el,offset=0){
  projected.project(camera);
  const hidden=projected.z>1||projected.z< -1;
  if(el.hidden!==hidden)el.hidden=hidden;
  if(hidden)return;
  const x=Math.round((projected.x+1)*viewRect.width/2),y=Math.round((1-projected.y)*viewRect.height/2);
  const transform=`translate3d(${x+offset}px, ${y}px, 0px) translate(-50%, -50%)`;
  if(el.style.transform!==transform)el.style.transform=transform;
 }
 function overlayAt(el,obj,y){
  projected.set(obj.position.x,obj.position.y+y,obj.position.z);
  projectOverlay(el);
 }
 function centerHitsplat(el,obj,offset){
  if(obj===player)projected.set(0,PLAYER_TORSO_HEIGHT,0);
  else if(obj===boss)projected.copy(bossHitCenter);
  else if(obj.userData.hitCenter)projected.copy(obj.userData.hitCenter);
  else projected.set(0,0,0);
  projected.applyMatrix4(obj.matrixWorld);
  projectOverlay(el,offset);
 }
 const overhead=$('overheadPrayer');
 const bossOverhead=document.createElement('img');
 bossOverhead.className=overhead.className;
 bossOverhead.alt='';
 bossOverhead.hidden=true;
 $('combatOverlay').append(bossOverhead);
 function renderPrayerOverhead(){
  const bossPrayer=s.boss.hp&&s.hunllef?.protect;
  bossOverhead.hidden=!bossPrayer;
  if(bossPrayer){
   if(bossOverhead.getAttribute('src')!==PROTECTION_ICONS[bossPrayer])bossOverhead.src=PROTECTION_ICONS[bossPrayer];
   overlayAt(bossOverhead,boss,bossHpHeight+.32);
  }
  const src=PROTECTION_ICONS[s.kit.protect];
  if(!src||!s.player.prayer||!s.player.hp){overhead.hidden=true;return;}
  if(overhead.getAttribute('src')!==src)overhead.src=src;
  overlayAt(overhead,player,2.55);
 }
 
 function startFight(){
  beginEncounter(s);
  $('startEncounter').hidden=true;
  paused=false;
  acc=0;
  last=performance.now();
 }
 $('startEncounter').onclick=startFight;
 $('reset').onclick=reset;
 $('pause').onclick=()=>{if(!s.started)startFight();else paused=!paused;};
 $('step').onclick=()=>{if(!s.started)startFight();paused=true;tick(performance.now());};for(const k of ['attack','run'])$(k).onclick=()=>command(s,{type:k});
 client.bind({dispatch:action=>command(s,action),reset,faceNorth:()=>{angle=0;},
  setSimplifiedFloor:enabled=>jadVisuals?.setSimplifiedFloor(enabled),setRenderQuality});
 const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
 const bossName={'blood-moon':'Blood Moon','blue-moon':'Blue Moon','eclipse-moon':'Eclipse Moon',mole:'Giant Mole (level-230)',jad:'TzTok-Jad (level-702)',sarachnis:'Sarachnis (level-318)',scurrius:'Scurrius (level-200)','mad-angel':'Mad Angel (level-588)',araxxor:'Araxxor (level-882)',cerberus:'Cerberus (level-318)',vorkath:'Vorkath (level-732)',obor:'Obor (level-106)','corporeal-beast':'Corporeal Beast (level-785)',brutus:'Brutus (level-30)',hunllef:'Crystalline Hunllef (level-674)','corrupted-hunllef':'Corrupted Hunllef (level-894)'}[encounter];
 const game=$('game'),tooltip=$('mouseTooltip'),clickSprite=$('clickSprite'),menu=$('actionMenu');
 const healerTargets=[],pickPoint=new THREE.Vector3();
 let viewRect;
 const clickFrames=[515,519].map(start=>Array.from({length:4},(_,offset)=>{
  const image=new Image();
  image.src='./assets/ui/icon-'+(start+offset)+'-0.png';
  return image;
 }));
 let pointer=null,click=null,lastTooltipAt=-Infinity;
 function showTooltip(action,target='',kind=''){
  if(!action||!pointer){tooltip.hidden=true;return;}
  const text=action+(target?' '+target:'');
  if(tooltip.textContent!==text||tooltip.dataset.kind!==kind){
   const label=document.createElement('span');
   label.textContent=target;
   tooltip.replaceChildren(action+(target?' ':''),label);
   tooltip.dataset.kind=kind;
  }
  tooltip.hidden=false;
  tooltip.style.left=Math.min(pointer.x,Math.max(0,innerWidth-tooltip.offsetWidth))+'px';
  tooltip.style.top=Math.min(pointer.y+24,Math.max(0,innerHeight-tooltip.offsetHeight))+'px';
 }
 function updateHealerTargets(rect){
  healerTargets.length=0;
  if(!nativeVisuals)return;
  for(const [id,mesh] of healerMeshes){
   const {npc,pickBounds,hitCenter}=mesh.userData;
   if(!mesh.visible||!npc.hp)continue;
   pickPoint.copy(hitCenter).applyMatrix4(mesh.matrixWorld).project(camera);
   const depth=pickPoint.z;
   if(depth<-1||depth>1)continue;
   const {min,max}=pickBounds;
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(let corner=0;corner<8;corner++){
    pickPoint.set(corner&1?max.x:min.x,corner&2?max.y:min.y,corner&4?max.z:min.z);
    pickPoint.applyMatrix4(mesh.matrixWorld).project(camera);
    const x=rect.left+(pickPoint.x+1)*rect.width/2,y=rect.top+(1-pickPoint.y)*rect.height/2;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   }
   healerTargets.push({...padPickBounds(left,top,right,bottom),id,depth});
  }
 }
 function targetAtPointer(x,y,shift,includeGround=true){
  const spell=s.kit.selectedSpell??s.queue.findLast(cmd=>cmd.type==='selectSpell')?.name;
  const verb=spell?'Cast '+spell+' on':undefined;
  if(!shift){
   const selected=pickScreenTarget(healerTargets,x,y);
   if(selected&&s.healers.some(npc=>npc.id===selected.id&&npc.hp)){
    const npc=s.healers.find(unit=>unit.id===selected.id);
    return {action:{type:'attack',target:selected.id},name:npc.monster?.name??'Yt-HurKot (level-108)',verb};
   }
  }
  const rect=viewRect??canvas.getBoundingClientRect();
  mouse.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
  ray.setFromCamera(mouse,camera);
  if(!shift){
   if(!nativeVisuals){
    for(const [id,mesh] of healerMeshes){
     const npc=s.healers.find(unit=>unit.id===id&&unit.hp);
     if(mesh.visible&&npc&&ray.intersectObject(mesh).length)return {action:{type:'attack',target:id},name:npc.monster.name};
    }
   }
   if(s.boss.hp&&boss.visible&&!moleAnimation?.update().origin&&ray.intersectObject(boss,true).length)return {action:{type:'attack'},name:bossName,verb};
  }
  if(!includeGround&&s.moon?.phase!=='storm')return null;
  const hit=lairFloor?ray.intersectObject(lairFloor,true)[0]?.point:ray.ray.intersectPlane(groundPlane,groundHit);
  if(!hit)return null;
  const tileX=Math.floor(hit.x),tileY=Math.floor(hit.z),size=lair?.size??SIZE;
  if(!shift&&s.moon?.phase==='storm'&&MOON_BRAZIERS.some(([x,y])=>x===tileX&&y===tileY)){
   return {action:{type:'brazier',x:tileX,y:tileY},name:'Brazier',verb:'Light'};
  }
  return includeGround&&tileX>=0&&tileY>=0&&tileX<size&&tileY<size?{action:{type:'move',x:tileX,y:tileY}}:null;
 }
 function updatePointer(now){
  if(click){
   const offset=Math.floor((now-click.start)/100);
   const sprite=click.frames[Math.max(0,offset)];
   if(sprite){if(clickSprite.src!==sprite.src)clickSprite.src=sprite.src;}
   else{clickSprite.hidden=true;click=null;}
  }
  if(now-lastTooltipAt>=50)refreshTooltip(now);
 }
 function controlAction(control){
  const action=control.dataset.tooltip;
  return action==='prayer'?(control.dataset.highlight==='active'||control.dataset.highlight==='queued-on'?'Deactivate':'Activate'):action;
 }
 function refreshTooltip(now=performance.now(),element){
  lastTooltipAt=now;
  if(!pointer||drag||!menu.hidden){showTooltip();return;}
  const hovered=element??document.elementFromPoint(pointer.x,pointer.y);
  const control=hovered?.closest('[data-tooltip]');
  if(control&&!control.disabled){
   showTooltip(controlAction(control),control.getAttribute('aria-label')??'','item');
   return;
  }
  const hit=hovered===canvas&&s.status==='active'?targetAtPointer(pointer.x,pointer.y,pointer.shift,false):null;
  showTooltip(hit?.name?hit.verb??'Attack':null,hit?.name,'npc');
 }
 function issueWorldAction(hit,x,y){
  if(!hit||s.status!=='active')return;
  if(hit.action.target&&!s.healers.some(npc=>npc.id===hit.action.target&&npc.hp))return;
  if(hit.name&&!hit.action.target&&!s.boss.hp)return;
  command(s,hit.action);
  click={frames:clickFrames[Number(hit.action.type!=='move')],start:performance.now()};
  clickSprite.src=click.frames[0].src;
  clickSprite.style.left=x+'px';
  clickSprite.style.top=y+'px';
  clickSprite.hidden=false;
 }
 let menuOrigin=null;
 function closeMenu(restoreFocus=false){
  if(menu.hidden)return;
  menu.hidden=true;
  if(restoreFocus&&menuOrigin?.isConnected)menuOrigin.focus({preventScroll:true});
  menuOrigin=null;
  refreshTooltip();
 }
 function openMenu(event,choices){
  menuOrigin=event.target.closest('button,canvas');
  const heading=document.createElement('div');
  heading.className='menu-title';
  heading.textContent='Choose Option';
  menu.replaceChildren(heading);
  for(const [action,target,select] of [...choices,['Cancel','',()=>{}]]){
   const button=document.createElement('button'),name=document.createElement('span');
   button.type='button';
   button.setAttribute('role','menuitem');
   name.textContent=target;
   button.append(action+(target?' ':''),name);
   button.onclick=()=>{closeMenu(true);select();};
   menu.append(button);
  }
  menu.hidden=false;
  showTooltip();
  menu.style.left=Math.max(0,Math.min(event.clientX-menu.offsetWidth/2,innerWidth-menu.offsetWidth))+'px';
  menu.style.top=Math.max(0,Math.min(event.clientY,innerHeight-menu.offsetHeight))+'px';
  menu.querySelector('button').focus({preventScroll:true});
 }
 game.addEventListener('contextmenu',event=>{
  const control=event.target.closest('[data-tooltip]');
  const choices=[];
  if(event.target.closest('[data-tab="magic"]')){
   choices.push(...client.spellbookMenu());
  }else if(event.target===canvas){
   const {clientX:x,clientY:y}=event;
   const npc=targetAtPointer(x,y,event.shiftKey,false);
   const ground=targetAtPointer(x,y,true);
   if(npc&&s.status==='active')choices.push([npc.verb??'Attack',npc.name,()=>issueWorldAction(npc,x,y)]);
   if(ground&&s.status==='active')choices.push(['Walk here','',()=>issueWorldAction(ground,x,y)]);
   if(npc&&!npc.verb)choices.push(['Examine',npc.name,()=>{
    const unit=npc.action.target?s.healers.find(add=>add.id===npc.action.target):s.boss;
    if(unit)log(s,`${npc.name} has ${unit.hp} Hitpoints.`);
   }]);
  }else if(control&&!control.disabled){
   const action=controlAction(control),name=control.getAttribute('aria-label')??'';
   if(control.matches('button'))choices.push([action,name,()=>{if(control.isConnected)control.click();}]);
   if(control.dataset.tooltip!=='prayer')choices.push(['Examine',name||action,()=>log(s,name||action)]);
  }else return;
  event.preventDefault();
  openMenu(event,choices);
 });
 document.addEventListener('pointerdown',event=>{
  if(menu.hidden||menu.contains(event.target))return;
  closeMenu();
  if(event.button===0&&event.target===canvas){event.preventDefault();event.stopPropagation();}
 },true);
 document.addEventListener('pointermove',event=>{
  if(!menu.hidden&&!menu.contains(event.target))closeMenu();
 });
 menu.addEventListener('keydown',event=>{
  const options=[...menu.querySelectorAll('button')],index=options.indexOf(document.activeElement);
  if(event.key==='Escape'||event.key==='Tab')closeMenu(event.key==='Escape');
  else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
   const step=event.key==='ArrowDown'?1:-1;
   options[(index+step+options.length)%options.length].focus();
  }else return;
  if(event.key!=='Tab')event.preventDefault();
  event.stopPropagation();
 });
 canvas.onpointerdown=e=>{
  if(e.button===1){e.preventDefault();drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);showTooltip();return;}
  if(e.button!==0||s.status!=='active')return;
  issueWorldAction(targetAtPointer(e.clientX,e.clientY,e.shiftKey),e.clientX,e.clientY);
 };
 canvas.onpointermove=e=>{
  if(drag){
   angle-=(e.clientX-drag[0])*.008;
   pitch=Math.max(.25,Math.min(1.45,pitch+(e.clientY-drag[1])*.008));
   drag=[e.clientX,e.clientY];
  }
 };
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 game.addEventListener('pointermove',e=>{
  pointer=e.pointerType==='touch'?null:{x:e.clientX,y:e.clientY,shift:e.shiftKey};
  refreshTooltip(performance.now(),e.target);
 });
 $('game').addEventListener('pointerleave',()=>{pointer=null;showTooltip();});
 for(const event of ['keydown','keyup'])window.addEventListener(event,e=>{if(pointer&&e.key==='Shift'){pointer.shift=e.shiftKey;refreshTooltip();}});
 window.addEventListener('blur',()=>{pointer=null;closeMenu();showTooltip();});
 window.addEventListener('resize',()=>closeMenu());
 canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(8,Math.min(48,distance+e.deltaY*.025));},{passive:false});
 const keys=new Set();window.addEventListener('keydown',e=>{if(['INPUT','SELECT','BUTTON'].includes(e.target.tagName))return;const key=client.cameraKey(e.code);if(key){e.preventDefault();keys.add(key);}});window.addEventListener('keyup',e=>keys.delete(client.cameraKey(e.code)));window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>{if(document.hidden){paused=true;keys.clear();}last=performance.now();});
 const originEnabled=locationURL.searchParams.has('origin');
 const shouldDraw=createArenaFramePacer();
 let lastLog,resolution,ceiling,slowSamples=0,fastSamples=0;
 function setRenderQuality(quality){
  ceiling=(quality==='performance'||software) ? .5 : 1;
  resolution=ceiling;
  slowSamples=0;
  fastSamples=0;
 }
 setRenderQuality(client.prefs.renderQuality);
 const gpuQueue=backend==='WebGPU'?renderer.backend.device.queue:null;
 let browserFrames=0,gpuWaitStart=null,lastGpuCheck=-Infinity,blockedFrames=0;
 const perf=$('perf'),pauseButton=$('pause'),runButton=$('run'),logFeed=$('log');
 const playerHP=$('playerHP'),bossHP=$('bossHP'),tiles=$('tiles'),speedControl=$('speed');
 let healthState,playerHealth,bossHealth,bossVisible;
 let resizePending=true,frameRatio;
 const requestCanvasResize=()=>{resizePending=true;};
 const resizeObserver=new ResizeObserver(requestCanvasResize);
 resizeObserver.observe(canvas);
 window.addEventListener('resize',requestCanvasResize);
 function updateHud(now){
  const logText=s.log.slice(0,4).join('\n');
  if(logText!==lastLog){logFeed.textContent=logText;lastLog=logText;}
  const pauseLabel=paused?'Resume':'Pause';
  if(pauseButton.textContent!==pauseLabel)pauseButton.textContent=pauseLabel;
  runButton.classList.toggle('active',s.player.run);
  client.update(s,angle);
  if(now-measure<1000)return;
  const seconds=(now-measure)/1000;
  fps=Math.round(frames/seconds);
  const browserFps=Math.round(browserFrames/seconds);
  cpuAvg=cpuTotal/Math.max(1,frames);
  cpuTotal=0;frames=0;browserFrames=0;measure=now;
  const overloaded=(browserFps>=55&&fps<48)||blockedFrames>=3;
  slowSamples=(fps<54&&browserFps>=55)||overloaded?slowSamples+1:0;
  fastSamples=fps>=59&&blockedFrames===0?fastSamples+1:0;
  blockedFrames=0;
  if((overloaded||slowSamples>=2)&&resolution>.35){
   resolution=Math.max(.35,resolution-(overloaded ? .15 : .08));
   slowSamples=0;
  }
  if(fastSamples>=8&&resolution<ceiling){resolution=Math.min(ceiling,resolution+.08);fastSamples=0;}
  const scale=Math.round((frameRatio??1)*100);
  perf.textContent=`${rendererLabel} · ${fps} FPS (${browserFps} browser) · ${cpuAvg.toFixed(2)} ms render submission · ${scale}% canvas scale`;
 }
 function frame(now){
  requestAnimationFrame(frame);
  const browserDelta=now-last;
  const delta=Math.min(browserDelta,TICK_MS);
  last=now;
  if(document.hidden)return;
  browserFrames++;
  const speed=Number(speedControl.value);
  if(!paused){
   const elapsedMs=delta*speed;
   moleAnimation?.advance(elapsedMs);
   playerAttackMs+=elapsedMs;
   if(s.status==='active'){
    acc+=elapsedMs;
    while(acc>=TICK_MS){tick(now);acc-=TICK_MS;}
   }
  }
  if(!shouldDraw(now,browserDelta)){
   updateHud(now);
   return;
  }
  // A queue check is a slow-work signal, not the pacing clock. Some browsers
  // deliver completion callbacks several frames after presenting the canvas.
  if(gpuWaitStart!==null&&now-gpuWaitStart>220){
   blockedFrames++;
   updatePointer(now);
   updateHud(now);
   return;
  }
  const dt=Math.min(now-lastDraw,100)/1000;
  lastDraw=now;
  angle+=((keys.has('ArrowLeft')?1:0)-(keys.has('ArrowRight')?1:0))*dt*1.6;
  pitch=Math.max(.25,Math.min(1.45,pitch+((keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0))*dt));
  const resized=resizePending||!viewRect;
  if(resized)viewRect=canvas.getBoundingClientRect();
  const {width,height}=viewRect;
  const ratio=arenaPixelRatio(width,height,devicePixelRatio,resolution);
  if(resized||frameRatio!==ratio){
   if(frameRatio!==ratio)renderer.setPixelRatio(ratio);
   renderer.setSize(width,height,false);
   camera.aspect=width/Math.max(1,height);
   camera.updateProjectionMatrix();
   resizePending=false;
   frameRatio=ratio;
  }
 let p=s.player,b=s.boss,t=paused?1:Math.min(1,(now-moveAt)/(TICK_MS/speed));const cx=p.x+.5,cz=p.y+.5;const renderedPlayer=samplePlayerRoute(from,playerSteps,t);
 trueTile.position.set(cx,heightAt(cx,cz)+.015,cz);
 player.position.set(renderedPlayer.x,heightAt(renderedPlayer.x,renderedPlayer.z),renderedPlayer.z);
 followPlayer(center,player.position,dt*1000);
 center.y=player.position.y+PLAYER_TORSO_HEIGHT;
 camera.position.set(center.x+Math.sin(angle)*Math.cos(pitch)*distance,center.y+Math.sin(pitch)*distance,center.z+Math.cos(angle)*Math.cos(pitch)*distance);
 camera.lookAt(center);
 const bossSize=b.size??MOLE_SIZE;
 const bx=bossFrom?bossFrom[0]+(b.x-bossFrom[0])*t:b.x;
 const bz=bossFrom?bossFrom[1]+(b.y-bossFrom[1])*t:b.y;
 boss.position.set(bx+bossSize/2,0,bz+bossSize/2);const burrowPhase=Math.min(1,(now-bossBurrowAt)*speed/600),deathPhase=!nativeVisuals&&Number.isFinite(bossDeathAt)?Math.min(1,Math.max(0,(now-bossDeathAt)*speed/900)):0;boss.scale.set(1,Math.max(.03,1-deathPhase*.97),1);boss.position.y=heightAt(boss.position.x,boss.position.z)-1.1*(1-burrowPhase);boss.visible=deathPhase<1;
 if(moleAnimation){
  const sample=moleAnimation.update();
  const [x,y]=sample.origin??[bx,bz];
  boss.position.set(x+MOLE_SIZE/2,heightAt(x+MOLE_SIZE/2,y+MOLE_SIZE/2),y+MOLE_SIZE/2);
  boss.scale.setScalar(1);
  boss.visible=sample.visible;
 }
 if(b.hp>0){
  const yaw=b.facing?Math.atan2(-b.facing[0],-b.facing[1]):moleFacingYaw(boss.position,player.position,boss.rotation.y);
  boss.rotation.y=smoothAngle(boss.rotation.y,yaw,dt*1000);
 }
 nativeVisuals?.update(paused?0:dt*1000*speed,t,healerMeshes);
 const summoned=s.status==='active'?s.kit.thrall:null;
 thrallVisual.update(summoned,summoned?.target==='boss'?boss:healerMeshes.get(summoned?.target),s.tick,paused?0:dt*1000*speed,t);
 specialVisuals.update(paused?0:dt*1000*speed);
 let facing=player.rotation.y;if(playerSteps.length&&t<1){facing=Math.atan2(renderedPlayer.dx,renderedPlayer.dz);}else if(s.attack){const target=s.attackTarget==='boss'?boss:healerMeshes.get(s.attackTarget);if(target)facing=Math.atan2(target.position.x-player.position.x,target.position.z-player.position.z);}const turn=Math.atan2(Math.sin(facing-player.rotation.y),Math.cos(facing-player.rotation.y));player.rotation.y+=turn*Math.min(1,dt*16);if(actor){
  actor.update(playerPose(playerSteps.length,t,turn,playerAttackMs,actor.attackDuration),paused?0:dt*speed,playerAttackMs/1000);
 }
 routeLine.visible=client.prefs.path&&s.route.length>0;
 if(routeLine.visible&&renderedRoute!==s.route){
  renderedRoute=s.route;
  const points=[[p.x,p.y],...s.route].map(([x,y])=>new THREE.Vector3(x+.5,heightAt(x+.5,y+.5)+.06,y+.5));
  routeLine.geometry.dispose();
  routeLine.geometry=new THREE.BufferGeometry().setFromPoints(points);
 }
 origin.position.set(player.position.x,player.position.y+.035,player.position.z);
 origin.visible=originEnabled;
 trueTile.visible=tiles.checked;
 footprint.visible=outline.visible=tiles.checked&&b.hp>0&&boss.visible;
 footprint.position.set(b.x+bossSize/2,heightAt(b.x+bossSize/2,b.y+bossSize/2)+.03,b.y+bossSize/2);
 footprint.scale.set(bossSize,1,bossSize);
 outline.position.set(b.x+.5,heightAt(b.x+.5,b.y+bossSize-.5)+.04,b.y+bossSize-.5);
 bossSpeech.hidden=!b.hp||s.tick>=speechUntil;
 if(!bossSpeech.hidden)overlayAt(bossSpeech,boss,bossHpHeight+.8);
 target.visible=!!s.target&&trueTile.visible;
 if(target.visible){
  const x=s.target[0]+.5,z=s.target[1]+.5;
  target.position.set(x,heightAt(x,z)+.02,z);
 }
 player.updateWorldMatrix(false,false);
 boss.updateMatrixWorld();
 for(const root of healerMeshes.values())root.updateWorldMatrix(false,false);
 camera.updateMatrixWorld(true);
 updateHealerTargets(viewRect);
 updatePointer(now);
 for(const h of hitLabels){if(now>=h.until)h.el.remove();else centerHitsplat(h.el,h.obj,h.offset);}
 hitLabels=hitLabels.filter(h=>now<h.until);
 for(const [id,bar] of enemyBars){
  const mesh=healerMeshes.get(id);
  if(!bar.unit.hp||!mesh){bar.el.remove();enemyBars.delete(id);continue;}
  const height=mesh.userData.pickBounds?.max.y??.75;
  overlayAt(bar.el,mesh,height+.18);
  const fill=100*bar.unit.hp/bar.max+'%';
  if(bar.el.firstElementChild.style.width!==fill)bar.el.firstElementChild.style.width=fill;
 }
 overlayAt(playerHP,player,2.05);
 overlayAt(bossHP,boss,bossHpHeight);
 if(bossVisible!==boss.visible){bossVisible=boss.visible;bossHP.style.visibility=bossVisible?'visible':'hidden';}
 if(healthState!==s||playerHealth!==p.hp){
  playerHealth=p.hp;playerHP.firstElementChild.style.width=(100*p.hp/s.build.level)+'%';
 }
 if(healthState!==s||bossHealth!==b.hp){
  bossHealth=b.hp;bossHP.firstElementChild.style.width=(100*b.hp/(b.maxHp??(encounter==='jad'?250:200)))+'%';
 }
 healthState=s;
 const cpuStart=performance.now();
 try{renderer.render(scene,camera);}
 catch(e){if(backend==='WebGPU'){recover(e);return;}throw e;}
 cpuTotal+=performance.now()-cpuStart;
 frames++;
 if(gpuQueue&&gpuWaitStart===null&&now-lastGpuCheck>=250){
  lastGpuCheck=now;
  gpuWaitStart=now;
  gpuQueue.onSubmittedWorkDone().then(()=>{gpuWaitStart=null;},error=>{gpuWaitStart=null;recover(error);});
 }
 renderPrayerOverhead();
 updateHud(now);
 }

 $('startup').hidden=true;$('startEncounter').hidden=false;last=performance.now();measure=last;requestAnimationFrame(frame);
}
