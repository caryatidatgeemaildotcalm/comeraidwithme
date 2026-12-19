import {effectiveNpc} from './combat-specials.mjs';
import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,canTravelLine,containsTile,footprintCollision,npcChaseStep,playerRoute} from './pathfinding.mjs';
import {npcDamage} from './player-kit.mjs';

const monsters=getMonsters();
export const JAD=monsters.find(npc=>npc.id===3127);
export const HEALER=monsters.find(npc=>npc.id===3128);
const SPAWNS=[[6,4],[14,4],[6,13],[14,13]];
const MAGIC_JAD={...JAD,maxHit:95};
const HEALER_THRESHOLD=150;
export const JAD_PROJECTILE_TELL=3;

// The supplied InfernoTrainer uses the same three-tick tell for both styles,
// then subtracts that delay from the standard distance-based projectile travel.
export function jadProjectileFlight(style,distance){
 if(style==='magic'&&distance<=1)return 0;
 const standard=style==='magic'?Math.floor((distance+1)/3)+1:Math.floor((distance+3)/6)+1;
 return Math.max(1,standard-JAD_PROJECTILE_TELL);
}

export function createJadActors(arena){
 const [x,y]=arena?.bossSpawn??[9,7];
 return {boss:{id:'boss',x,y,size:JAD.size,hp:JAD.skills.hp,maxHp:JAD.skills.hp,next:0,engaged:Boolean(arena)},
  healers:[],jad:{next:0,action:null,healersSpawned:false,fullyHealed:false}};
}

export function jadHealersAfterHit(state){
 const {boss,jad,healers}=state;
 if(!boss.hp||boss.hp>=HEALER_THRESHOLD||jad.healersSpawned&&(!jad.fullyHealed||healers.some(npc=>npc.hp)))return;
 state.healers=(state.arena?.healerSpawns??SPAWNS).map(([x,y],i)=>({
  id:`healer-${i+1}`,x,y,size:HEALER.size,hp:HEALER.skills.hp,maxHp:HEALER.skills.hp,next:state.tick+4,nextHeal:state.tick+4,engaged:false,
 }));
 jad.healersSpawned=true;jad.fullyHealed=false;
}

export function stepJadArena(state,events,random,damagePlayer){
 const {boss,jad,player,healers,arena}=state;
 if(!boss.engaged)return;
 const prayer=()=>state.kit?.protect??(player.protect?'melee':null);
 if(jad.action?.release===state.tick){
  const {style}=jad.action;
  const distance=jadDistance(boss,player);
  jad.action.impact=state.tick+jadProjectileFlight(style,distance);
  jad.action.damage=prayer()===style?0:npcDamage(effectiveNpc(style==='magic'?MAGIC_JAD:JAD,jad),state.kit,style,()=>random(state));
  jad.action.blocked=prayer()===style;
  events.jadRelease={style,flight:jad.action.impact-state.tick};
  if(style==='magic')events.sounds?.push('fire-wave-cast');
 }
 if(jad.action?.impact===state.tick){
  events.sounds?.push(jad.action.style==='magic'?'fire-wave-hit':'jad-hit');
  damagePlayer(jad.action.damage,jad.action.blocked?`Blocked Jad's ${jad.action.style} attack`:`Jad hit ${jad.action.damage}`,events);
  jad.action=null;
 }
 if(state.status!=='active')return;
 if(!jad.action&&state.tick>=jad.next){
  const edgeX=Math.max(boss.x,Math.min(player.x,boss.x+boss.size-1));
  const edgeY=Math.max(boss.y,Math.min(player.y,boss.y+boss.size-1));
  const distance=jadDistance(boss,player);
  const melee=canMeleeTile(player.x,player.y,boss,boss.size,arena?.edgeBlocked);
  const visible=!arena||canTravelLine(player.x,player.y,edgeX,edgeY,
   footprintCollision(arena.size,1,arena.tileBlocked,arena.edgeBlocked));
  if(distance<=12&&visible){
   const draw=random(state,'movementSeed');
   const style=melee?(draw<1/3?'melee':draw<2/3?'magic':'ranged'):(draw<.5?'magic':'ranged');
   jad.next=state.tick+(style==='melee'?4:JAD.speed);
   events.jadAttack=style;
   if(style==='melee'){
    events.sounds?.push('jad-melee');
    const blocked=prayer()==='melee';
    const hit=blocked?0:npcDamage(effectiveNpc(JAD,jad),state.kit,'melee',()=>random(state));
    damagePlayer(hit,blocked?'Blocked Jad’s melee attack':`Jad hit ${hit}`,events);
   }else{
    if(style==='magic')events.sounds?.push('jad-magic-tell');
    const release=state.tick+JAD_PROJECTILE_TELL;
    jad.action={style,release,impact:release+jadProjectileFlight(style,distance)};
   }
  }else if(arena){
   const step=npcChaseStep(boss,boss.size,player,footprintCollision(arena.size,boss.size,
    (x,y)=>arena.tileBlocked(x,y)||x===player.x&&y===player.y,arena.edgeBlocked));
   if(step){
    [boss.x,boss.y]=step;
    events.bossStep=step;
   }
  }
 }
 for(const healer of healers){
  if(!healer.hp||state.status!=='active')continue;
  const size=arena?.size??18;
  const canStep=footprintCollision(size,1,(x,y)=>arena?.tileBlocked(x,y)||containsTile(boss,boss.size,x,y)||
   x===player.x&&y===player.y||healers.some(n=>n!==healer&&n.hp&&n.x===x&&n.y===y),arena?.edgeBlocked);
  const canHeal=(x,y)=>canMeleeTile(x,y,boss,boss.size,arena?.edgeBlocked);
  if(healer.engaged){
   const move=state.tick>=(healer.boundUntil??0)?npcChaseStep(healer,1,player,canStep):null;
   if(move)[healer.x,healer.y]=move;
   if(canMeleeTile(player.x,player.y,healer,1)&&state.tick>=healer.next){
    healer.next=state.tick+HEALER.speed;
    (events.healerActions??={})[healer.id]='attack';
    if(prayer()!=='melee'){
     const hit=npcDamage(effectiveNpc(HEALER,healer),state.kit,'melee',()=>random(state));
     damagePlayer(hit,`Healer hit ${hit}`,events,healer.id);
    }else damagePlayer(0,'Blocked healer melee attack',events,healer.id);
   }
  }else if(!canHeal(healer.x,healer.y)){
   const next=playerRoute(healer,canHeal,size,canStep)[0];
   if(next)[healer.x,healer.y]=next;
  }
  const distance=Math.max(0,boss.x-healer.x,healer.x-boss.x-boss.size+1,boss.y-healer.y,healer.y-boss.y-boss.size+1);
  if(boss.hp<JAD.skills.hp&&state.tick>=healer.nextHeal&&(canHeal(healer.x,healer.y)||healer.engaged&&distance<=4)){
   healer.nextHeal=state.tick+4;
   const restored=Math.min(5,JAD.skills.hp-boss.hp);
   boss.hp+=restored;
   events.jadHealing=(events.jadHealing??0)+restored;
   if(!events.healerActions?.[healer.id])(events.healerActions??={})[healer.id]='heal';
   (events.healerHeals??=[]).push(healer.id);
   if(boss.hp===JAD.skills.hp)jad.fullyHealed=true;
  }
 }
}

function jadDistance(boss,player){
 return Math.max(0,boss.x-player.x,player.x-boss.x-boss.size+1,
  boss.y-player.y,player.y-boss.y-boss.size+1);
}
