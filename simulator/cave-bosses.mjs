import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,canTravelLine,containsTile,footprintCollision,npcChaseStep,playerRoute} from './pathfinding.mjs';
import {npcDamage} from './player-kit.mjs';
import {effectiveNpc} from './combat-specials.mjs';

const monsters=getMonsters();
export const OBOR=monsters.find(npc=>npc.id===7416);
export const CORPOREAL=monsters.find(npc=>npc.id===319);
const CORE=monsters.find(npc=>npc.id===320);
export const OBOR_ROOM={playerSpawn:[24,54],bossSpawn:[19,55]};
export const CORPOREAL_ROOM={playerSpawn:[33,30],bossSpawn:[34,32]};

export function createCaveBossActors(arena,npc){
 const [x,y]=arena.bossSpawn;
 return {boss:{id:'boss',x,y,size:npc.size,hp:npc.skills.hp,maxHp:npc.skills.hp,next:0,engaged:false},
  healers:[],caveBoss:{shots:[],lastHit:0,stomp:0,coreSerial:0,coreSummoned:false}};
}
function pathTo(state,unit,target){
 const {arena}=state;
 const obstruction=(x,y)=>arena.tileBlocked(x,y)||containsTile(target,1,x,y);
 return npcChaseStep(unit,unit.size,target,footprintCollision(arena.size,unit.size,obstruction,arena.edgeBlocked));
}
function canShoot(state){
 const {arena,boss,player}=state;
 const x=Math.max(boss.x,Math.min(player.x,boss.x+boss.size-1));
 const y=Math.max(boss.y,Math.min(player.y,boss.y+boss.size-1));
 return Math.max(Math.abs(x-player.x),Math.abs(y-player.y))<=10&&canTravelLine(x,y,player.x,player.y,
  footprintCollision(arena.size,1,arena.tileBlocked,arena.edgeBlocked));
}
function knockback(state,events){
 const {arena,boss,player}=state;
 const dx=Math.sign(player.x+.5-boss.x-boss.size/2),dy=Math.sign(player.y+.5-boss.y-boss.size/2);
 const canStep=footprintCollision(arena.size,1,arena.tileBlocked,arena.edgeBlocked);
 const pushed=[];
 for(let i=0;i<3&&canStep(player.x,player.y,dx,dy);i++){
  player.x+=dx;player.y+=dy;pushed.push([player.x,player.y]);
 }
 if(pushed.length)events.playerSteps=[...events.playerSteps,...pushed];
 player.next=Math.max(state.tick,player.next)+2;
}
export function stepOborArena(state,events,random,damagePlayer){
 const {arena,boss,player,caveBoss,tick}=state;
 for(const attack of caveBoss.shots){
  if(attack.tick!==tick)continue;
  let damage=attack.damage;
  if(state.kit?.protect==='ranged')damage=Math.floor(damage/2);
  damagePlayer(damage,'Obor ranged hit '+damage,events);
 }
 caveBoss.shots=caveBoss.shots.filter(shot=>shot.tick>tick);
 if(!boss.engaged||state.status!=='active')return;
 const melee=canMeleeTile(player.x,player.y,boss,boss.size,arena.edgeBlocked);
 if(!melee){
  const next=tick>=(boss.boundUntil??0)?pathTo(state,boss,player):null;
  if(next){[boss.x,boss.y]=next;events.bossStep=next;}
  if(!canShoot(state))return;
 }
 if(tick<boss.next)return;
 boss.next=tick+6;
 const monster=effectiveNpc(OBOR,boss);
 if(melee&&random(state)<.5){
  events.bossAnimation='melee';
  events.sounds.push('obor-melee');
  const damage=state.kit?.protect==='melee'?0:npcDamage(monster,state.kit,'melee',()=>random(state));
  damagePlayer(damage,'Obor melee hit '+damage,events);
  knockback(state,events);
 }else{
  events.bossAnimation='ranged';
  events.sounds.push('obor-ranged');
  caveBoss.shots.push({tick:tick+1,damage:npcDamage({...monster,maxHit:26},state.kit,'ranged',()=>random(state))});
 }
}

export function checkCorporealCore(state,events,random){
 const {boss,player,healers,caveBoss,arena,tick}=state;
 if(!boss.hp||caveBoss.coreSummoned||healers.some(unit=>unit.hp)||random(state)>=1/8)return;
 const nearby=[[player.x+1,player.y],[player.x,player.y+1],[player.x-1,player.y],[player.x,player.y-1]];
 const [x,y]=nearby.find(([x,y])=>x>=0&&y>=0&&x<arena.size&&y<arena.size&&!arena.tileBlocked(x,y)&&!containsTile(boss,boss.size,x,y))??[player.x,player.y];
 healers.push({id:'core-'+(++caveBoss.coreSerial),x,y,size:1,hp:CORE.skills.hp,maxHp:CORE.skills.hp,
  next:tick+2,engaged:true,monster:CORE,style:'core'});
 caveBoss.coreSummoned=true;
 boss.next=tick+4;
 events.corporealCore=[x,y];
 events.sounds.push('corp-core');
}
export function stepCorporealArena(state,events,random,damagePlayer){
 const {arena,boss,player,caveBoss,healers,tick,kit}=state;
 if(!boss.engaged)return;
 for(const shot of caveBoss.shots){
  if(shot.tick!==tick||state.status!=='active')continue;
  if(shot.style==='spread'&&Math.max(Math.abs(player.x-shot.x),Math.abs(player.y-shot.y))>1)continue;
  const monster=effectiveNpc(CORPOREAL,boss);
  const damageFromMagic=Math.floor(shot.max*Math.max(1,monster.skills.magic)/CORPOREAL.skills.magic);
  const maxHit=kit?.protect==='magic'?Math.floor(damageFromMagic/2):damageFromMagic;
  const damage=npcDamage({...monster,maxHit},kit,'magic',()=>random(state));
  if(damage&&shot.style==='drain'&&kit){
   if(random(state)<.5)player.prayer=Math.max(0,player.prayer-Math.ceil(damage/10));
   else kit.boosts.magic=Math.max(1-kit.skills.magic,kit.boosts.magic-Math.ceil(damage/10));
   boss.hp=Math.min(boss.maxHp,boss.hp+damage);
  }
  damagePlayer(damage,'Corporeal Beast magic hit '+damage,events);
  if(shot.style==='spread')events.corporealSplash=[shot.x,shot.y];
 }
 caveBoss.shots=caveBoss.shots.filter(shot=>shot.tick>tick);
 const canCoreStep=footprintCollision(arena.size,1,arena.tileBlocked,arena.edgeBlocked);
 for(const core of healers){
  if(!core.hp||tick<core.next||state.status!=='active')continue;
  core.next=tick+2;
  if(Math.max(Math.abs(player.x-core.x),Math.abs(player.y-core.y))<=1){
   const damage=5+Math.floor(random(state)*9);
   boss.hp=Math.min(boss.maxHp,boss.hp+damage);
   damagePlayer(damage,'Dark energy core drained '+damage,events,core.id);
  }else{
   const route=playerRoute(core,(x,y)=>x===player.x&&y===player.y,arena.size,canCoreStep);
   if(route.length)[core.x,core.y]=route.at(-1);
  }
 }
 if(state.status!=='active')return;
 if(containsTile(boss,boss.size,player.x,player.y)&&tick>=caveBoss.stomp){
  caveBoss.stomp=tick+7;
  const damage=Math.floor(random(state)*52);
  damagePlayer(damage,'Corporeal Beast stomp hit '+damage,events);
  events.bossAnimation='stomp';
  events.sounds.push('corp-stomp');
  return;
 }
 if(!canShoot(state)){
  const next=tick>=(boss.boundUntil??0)?pathTo(state,boss,player):null;
  if(next){[boss.x,boss.y]=next;events.bossStep=next;}
  return;
 }
 if(tick<boss.next)return;
 boss.next=tick+4;
 const melee=canMeleeTile(player.x,player.y,boss,boss.size,arena.edgeBlocked);
 if(melee&&random(state)<.4){
  const damage=kit?.protect==='melee'?0:npcDamage(effectiveNpc(CORPOREAL,boss),kit,'melee',()=>random(state));
  damagePlayer(damage,'Corporeal Beast melee hit '+damage,events);
  events.bossAnimation='melee';
  events.sounds.push('corp-melee');
 }else{
  const roll=random(state),style=roll<.35?'weak':roll<.65?'drain':'spread';
  caveBoss.shots.push({style,max:style==='weak'?55:65,tick:tick+1,x:player.x,y:player.y});
  events.bossAnimation=style;
  events.corporealProjectile=style;
  events.sounds.push('corp-'+style);
 }
 if(boss.hp<1000)checkCorporealCore(state,events,random);
}
