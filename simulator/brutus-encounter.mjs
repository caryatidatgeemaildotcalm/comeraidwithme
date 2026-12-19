import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,containsTile,footprintCollision,npcChaseStep} from './pathfinding.mjs';
import {effectiveNpc} from './combat-specials.mjs';
import {npcDamage} from './player-kit.mjs';

export const BRUTUS=getMonsters().find(npc=>npc.id===15626);
export const BRUTUS_ROOM={playerSpawn:[28,27],bossSpawn:[29,30]};

export function createBrutusActors(arena){
 const [x,y]=arena.bossSpawn;
 return {boss:{id:'boss',x,y,size:3,hp:BRUTUS.skills.hp,maxHp:BRUTUS.skills.hp,next:0,engaged:false},
  healers:[],brutus:{rotation:0,nextSpecial:null,active:null,unreachedAt:0}};
}

function directionTo({x,y},player){
 const dx=player.x-x-1,dy=player.y-y-1;
 return Math.abs(dx)>=Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)];
}
function stompAim({x,y},player){
 const rx=player.x-x,ry=player.y-y;
 const sideX=rx<0?-1:rx>2?1:0,sideY=ry<0?-1:ry>2?1:0;
 return [sideX||(sideY?Math.sign(rx-1):0),sideY||(sideX?Math.sign(ry-1):0)];
}
export function stompFootprint(boss,[dx,dy]){
 const ix=dx<0?0:2,iy=dy<0?0:2,ex=dx<0?-1:3,ey=dy<0?-1:3;
 let outer,inner;
 if(!dx){
  outer=[[0,ey],[1,ey],[2,ey]];
  inner=[[0,iy],[1,iy],[2,iy],[0,1],[2,1]];
 }else if(!dy){
  outer=[[ex,0],[ex,1],[ex,2]];
  inner=[[ix,0],[ix,1],[ix,2],[1,0],[1,2]];
 }else{
  outer=[[ex,ey],[ix,ey],[ix-dx,ey],[ex,iy],[ex,iy-dy]];
  inner=[[ix,iy],[ix-dx,iy],[ix,iy-dy]];
 }
 const world=tiles=>tiles.map(([x,y])=>[boss.x+x,boss.y+y]);
 return {outer:world(outer),inner:world(inner)};
}
function availableCharge(state,[dx,dy]){
 if(!dx&&!dy)return 0;
 const {boss,arena}=state;
 const canStep=footprintCollision(arena.size,3,arena.tileBlocked,arena.edgeBlocked);
 let room=0;
 while(room<7&&canStep(boss.x+dx*room,boss.y+dy*room,dx,dy))room++;
 return room;
}
function telegraph(events,kind){
 events.bossAnimation=kind;
 events.bossAnimationDelay=kind==='charge'?1200:600;
 events.bossSpeech=kind==='charge'?'*growls*':'*snorts*';
 events.sounds.push(kind==='charge'?'brutus-growl':'brutus-snort');
}
function specialHit(state,events,random,damagePlayer,description){
 const hp=state.kit?.skills.hp??state.build.level;
 const low=Math.floor(hp*.2),high=Math.floor(hp*.24);
 const damage=Math.min(19,Math.max(1,low+Math.floor(random(state)*(high-low+1))));
 damagePlayer(damage,description+' hit '+damage,events);
}

export function stepBrutusArena(state,events,random,damagePlayer){
 const {arena,boss,player,brutus,tick}=state;
 if(!boss.engaged)return;
 const active=brutus.active;
 if(active?.kind==='charge'){
  if(tick===active.impact){
   const [dx,dy]=active.aim;
   const distance=Math.min(4+Math.floor(random(state)*4),availableCharge(state,active.aim));
   const x=boss.x+dx*distance,y=boss.y+dy*distance;
   if(!containsTile(boss,3,player.x,player.y)&&player.x>=Math.min(x,boss.x)&&player.x<=Math.max(x,boss.x)+2&&
     player.y>=Math.min(y,boss.y)&&player.y<=Math.max(y,boss.y)+2)specialHit(state,events,random,damagePlayer,'Brutus charge');
   if(distance){[boss.x,boss.y]=[x,y];events.bossStep=[x,y];}

  }
  if(tick<active.impact+4)return;
 }else if(active?.kind==='stomp'){
  if(tick===active.impact){
   const {outer,inner}=stompFootprint(boss,active.aim);
   events.brutusStomp=outer;
   events.sounds.push('brutus-stomp');

   if([...outer,...inner].some(([x,y])=>x===player.x&&y===player.y))specialHit(state,events,random,damagePlayer,'Brutus stomp');
  }
  if(tick===active.impact+4&&active.remaining>1){
   active.remaining--;
   active.aim=stompAim(boss,player);
   if(!active.aim.some(Boolean))active.aim=[0,1];
   boss.facing=active.aim;
   active.impact=tick+4;
   telegraph(events,'stomp');
   return;
  }
  if(tick<active.impact+4)return;
 }
 if(active){
  brutus.active=null;
  boss.facing=null;
  boss.next=tick;
 }
 const reach=canMeleeTile(player.x,player.y,boss,3,arena.edgeBlocked);
 if(!reach&&tick>=brutus.unreachedAt+21){
  const aim=directionTo(boss,player);
  brutus.unreachedAt=tick;
  if(availableCharge(state,aim)>=3){
   brutus.active={kind:'charge',aim,impact:tick+4};
   boss.facing=aim;
   telegraph(events,'charge');
   return;
  }
  events.bossAnimation='huff';
 }
 if(!reach){
  const canStep=footprintCollision(arena.size,3,(x,y)=>arena.tileBlocked(x,y)||containsTile(player,1,x,y),arena.edgeBlocked);
  const step=npcChaseStep(boss,3,player,canStep);
  if(step){[boss.x,boss.y]=step;events.bossStep=step;}
  return;
 }
 if(tick<boss.next)return;
 brutus.unreachedAt=tick;
 const turn=brutus.rotation++%5;
 if(turn!==2){
  boss.next=tick+5;
  events.sounds.push('brutus-melee');
  events.bossAnimation='melee';
  const block=state.kit?.protect==='melee'||!state.kit&&player.protect;
  const hit=block?0:Math.min(3,npcDamage(effectiveNpc(BRUTUS,boss),state.kit,'melee',()=>random(state)));
  damagePlayer(hit,block?'Blocked Brutus melee':'Brutus melee hit '+hit,events);
  return;
 }
 const aim=directionTo(boss,player);
 brutus.nextSpecial??=random(state)<.5?'charge':'stomp';
 if(brutus.nextSpecial==='charge'&&availableCharge(state,aim)>=3){
  brutus.nextSpecial='stomp';
  brutus.active={kind:'charge',aim,impact:tick+4};
  boss.facing=aim;
  telegraph(events,'charge');
 }else{
  const aim=stompAim(boss,player);
  brutus.nextSpecial='charge';
  brutus.active={kind:'stomp',aim,impact:tick+4,remaining:3};
  boss.facing=aim;
  telegraph(events,'stomp');
 }
}
