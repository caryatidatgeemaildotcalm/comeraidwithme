import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,containsTile,footprintCollision,npcChaseStep,playerRoute} from './pathfinding.mjs';
import {effectiveNpc} from './combat-specials.mjs';
import {npcAttack} from './player-kit.mjs';

export const SCURRIUS=getMonsters().find(npc=>npc.id===7222);
const RAT=getMonsters().find(npc=>npc.id===7223);
export const SCURRIUS_ROOM={
 playerSpawn:[39,54],bossSpawn:[35,50],cheese:[[34,44],[40,50],[34,56]],center:[33,51],
};

export function createScurriusActors(arena){
 const [x,y]=arena?.bossSpawn??SCURRIUS_ROOM.bossSpawn;
 return {
  boss:{id:'boss',x,y,size:SCURRIUS.size,hp:SCURRIUS.skills.hp,maxHp:SCURRIUS.skills.hp,next:0,engaged:false},
  healers:[],scurrius:{phase:'combat',fed:false,summonReady:0,ratSerial:0,debris:[],projectiles:[]},
 };
}

function canMove(state,unit){
 const {arena,boss,player,healers}=state;
 return footprintCollision(arena?.size??64,unit.size,(x,y)=>
  arena?.tileBlocked(x,y)||containsTile(player,1,x,y)||
  unit!==boss&&containsTile(boss,boss.size,x,y)||
  healers.some(rat=>rat!==unit&&rat.hp&&containsTile(rat,rat.size,x,y)),arena?.edgeBlocked);
}
function move(state,unit,target){
 if(state.tick<(unit.boundUntil??0))return null;
 if(unit.x===target.x&&unit.y===target.y)return null;
 const step=npcChaseStep(unit,unit.size,target,canMove(state,unit));
 if(step)[unit.x,unit.y]=step;
 return step;
}
function reachableTile(state,x,y){
 const size=state.arena?.size??64;
 return x>=0&&y>=0&&x<size&&y<size&&!state.arena?.tileBlocked(x,y);
}
function spawnRats(state,random){
 const {boss,scurrius,healers}=state,canFit=canMove(state,{size:RAT.size});
 const candidates=[];
 for(let x=boss.x-4;x<=boss.x+6;x++)for(let y=boss.y-4;y<=boss.y+6;y++){
  if(canFit(x,y,0,0)&&reachableTile(state,x,y))candidates.push([x,y]);
 }
 let spawned=0;
 while(spawned<6&&candidates.length){
  const [[x,y]]=candidates.splice(Math.floor(random(state)*candidates.length),1);
  if(healers.some(rat=>rat.hp&&x<rat.x+rat.size&&rat.x<x+RAT.size&&y<rat.y+rat.size&&rat.y<y+RAT.size))continue;
  healers.push({id:'scurrius-rat-'+(++scurrius.ratSerial),x,y,size:RAT.size,hp:RAT.skills.hp,maxHp:RAT.skills.hp,
   next:state.tick+2,engaged:true,monster:RAT,style:'melee'});
  spawned++;
 }
 scurrius.summonReady=state.tick+50;
}
function startDebris(state,events,random){
 const {player,scurrius,tick}=state;
 const positions=new Map([[player.x+'|'+player.y,[player.x,player.y]]]);
 const count=15+Math.floor(random(state)*6);
 for(let i=0;i<100&&positions.size<count;i++){
  const x=player.x+Math.floor(random(state)*15)-7,y=player.y+Math.floor(random(state)*15)-7;
  if(reachableTile(state,x,y))positions.set(x+'|'+y,[x,y]);
 }
 for(const [x,y] of positions.values())scurrius.debris.push({x,y,impact:tick+3});
 events.ratDebris=[...positions.values()];
}
function deal(state,damagePlayer,events,random,style,maximum,damageNpc=state.boss){
 const protectedStyle=state.kit?.protect??(state.player.protect?'melee':null);
 const protectedByPrayer=protectedStyle===style;
 let hit=0;
 if(!protectedByPrayer){
  const npc=damageNpc===state.boss?SCURRIUS:RAT;
  const roll=npcAttack(effectiveNpc(npc,damageNpc),state.kit,style,()=>random(state));
  if(roll.hit)hit=Math.floor(random(state)*(maximum+1));
 }
 damagePlayer(hit,protectedByPrayer?'Blocked '+style+' attack':(damageNpc===state.boss?'Scurrius':'Giant rat')+' hit '+hit,events,damageNpc.id);
}

export function stepScurriusArena(state,events,random,damagePlayer){
 const {boss,player,healers,scurrius,arena,tick}=state;
 if(!boss.engaged)return;
 for(const rock of scurrius.debris){
  if(rock.impact===tick&&player.x===rock.x&&player.y===rock.y)damagePlayer(15+Math.floor(random(state)*8),'Scurrius debris struck you',events);
 }
 scurrius.debris=scurrius.debris.filter(rock=>rock.impact>tick);
 for(const shot of scurrius.projectiles)if(shot.impact===tick)deal(state,damagePlayer,events,random,shot.style,shot.style==='magic'?8:7);
 scurrius.projectiles=scurrius.projectiles.filter(shot=>shot.impact>tick);
 if(state.status!=='active')return;
 const room=arena??SCURRIUS_ROOM;
 const startTravel=(phase,destination)=>{
  scurrius.phase=phase;
  scurrius.destination={x:destination[0],y:destination[1]};
 };
 if(boss.hp<=boss.maxHp*.3&&!['enrageWalk','enraged'].includes(scurrius.phase)){
  startTravel('enrageWalk',room.center);
 }else if(!scurrius.fed&&boss.hp<=boss.maxHp*.8){
  scurrius.fed=true;
  startTravel('cheeseWalk',room.cheese[Math.floor(random(state)*room.cheese.length)]);
 }
 if(['cheeseWalk','enrageWalk'].includes(scurrius.phase)){
  const {x,y}=scurrius.destination;
  const progress=playerRoute(boss,(tx,ty)=>tx===x&&ty===y,arena?.size??64,canMove(state,boss))[0];
  if(progress){
   [boss.x,boss.y]=progress;
   events.bossStep=progress;
  }
  if(!progress||boss.x===scurrius.destination.x&&boss.y===scurrius.destination.y){
   if(scurrius.phase==='enrageWalk'){
    scurrius.phase='enraged';
    events.ratBossAnimation='enrage';
   }else{
    scurrius.phase='feeding';
    scurrius.fedAt=tick;
    events.ratBossAnimation='feedingIdle';
   }
   boss.next=tick+4;
  }
 }else{
  if(scurrius.phase==='feeding'){
   const elapsed=tick-scurrius.fedAt;
   if(elapsed>=30)scurrius.phase='combat';
   else if(elapsed>0&&elapsed%8===0)boss.hp=Math.min(boss.maxHp,boss.hp+5);
  }
  const melee=canMeleeTile(player.x,player.y,boss,boss.size,arena?.edgeBlocked);
  if(scurrius.phase==='combat'&&!melee){
   const progress=move(state,boss,player);
   if(progress)events.bossStep=progress;
  }
  if(tick>=boss.next&&(scurrius.phase!=='combat'||melee)){
   const phase=scurrius.phase;
   const attacks=phase==='combat'?[['melee',5],['stomp',1]]:
    [['magic',4],['ranged',4],['stomp',1],...(tick>=scurrius.summonReady?[['summon',1]]:[])];
   let roll=random(state)*attacks.reduce((total,[,weight])=>total+weight,0);
   const [style]=attacks.find(([,weight])=>(roll-=weight)<0);
   events.ratBossAnimation=phase==='feeding'?'feeding'+style[0].toUpperCase()+style.slice(1):style;
   events.sounds.push('scurrius-'+style);
   boss.next=tick+4;
   if(style==='melee')deal(state,damagePlayer,events,random,style,13);
   else if(style==='summon')spawnRats(state,random);
   else if(style==='stomp')startDebris(state,events,random);
   else{
    const distance=Math.max(Math.abs(player.x-boss.x-1),Math.abs(player.y-boss.y-1));
    const flight=Math.max(2,Math.ceil((38+distance*5)/30));
    scurrius.projectiles.push({style,impact:tick+flight});
    events.ratProjectile=style;
    events.ratProjectileFlight=flight;
    if(style==='magic')events.ratMagicCast=phase==='feeding'?'feedingMagicCast':'magicCast';
   }
  }
 }
 for(const rat of healers){
  if(!rat.hp||state.status!=='active')continue;
  if(!canMeleeTile(player.x,player.y,rat,rat.size,arena?.edgeBlocked))move(state,rat,player);
  else if(tick>=rat.next){
   rat.next=tick+RAT.speed;
   (events.healerActions??={})[rat.id]='attack';
   deal(state,damagePlayer,events,random,'melee',2,rat);
  }
 }
}
