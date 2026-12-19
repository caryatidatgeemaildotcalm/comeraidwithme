import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,containsTile,footprintCollision,npcChaseStep} from './pathfinding.mjs';
import {npcDamage} from './player-kit.mjs';
import {effectiveNpc} from './combat-specials.mjs';

export const MAD_ANGEL=getMonsters().find(npc=>npc.id===16305);
export const MAD_ANGEL_ROOM={bossSpawn:[19,38],playerSpawn:[20,43],bounds:[17,34,24,44]};
const specials=['sweep','smite','blast'];
export function createMadAngelActors(arena,seed){
 const [x,y]=arena.bossSpawn;
 return {boss:{id:'boss',x,y,size:3,hp:755,maxHp:755,next:0,engaged:false},healers:[],
  angel:{attackCount:0,order:seed%3,enraged:false,opening:0,special:null,punish:null}};
}

export function angelPunish(state,attack,rolled){
 const {angel}=state;
 if(!angel?.punish)return rolled;
 const mode=angel.punish;
 angel.punish=null;
 if(mode==='max')return attack.max;
 return Math.max(rolled,Math.ceil(attack.max/2));
}
function chooseDirection(boss,player){
 const dx=player.x-boss.x-1,dy=player.y-boss.y-1;
 return Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||1];
}
function aimBlast(state,events,random){
 const {angel:{special},arena,player,boss,tick}=state;
 const [ix,iy,ax,ay]=arena.bounds;
 const candidates=[];
 for(let x=ix;x<=ax;x++)for(let y=iy;y<=ay;y++){
  if(Math.max(Math.abs(x-player.x),Math.abs(y-player.y))<=5&&!arena.tileBlocked(x,y)&&!containsTile(boss,3,x,y))candidates.push([x,y]);
 }
 const [x,y]=candidates[Math.floor(random(state)*candidates.length)]??[player.x,player.y];
 const flight=state.angel.enraged?4:5;
 Object.assign(special,{x,y,land:tick+flight});
 events.angelProjectile={type:'blast',x,y,flight};
 events.bossAnimation='blast';
 events.sounds.push('angel-blast');
}
function aimSweep(state,events){
 const {angel,boss,player,tick}=state;
 const {special}=angel;
 const side=special.swing%2===0?special.side:-special.side;
 const [dx,dy]=chooseDirection(boss,player);
 special.direction=[dx,dy];
 special.swingSide=side;
 special.land=tick+(angel.enraged?3:4);
 boss.facing=special.direction;
 const animation=side>0?'right':'left';
 events.bossAnimation=angel.enraged?(side>0?'enragedRight':'enragedLeft')+(special.swing?'Follow':''):animation+(special.swing?'Follow':'');
 events.sounds.push('angel-sweep');
}
function damageMelee(state,events,damagePlayer,random){
 const {boss,kit}=state;
 const npc={...effectiveNpc(MAD_ANGEL,boss),maxHit:kit?.protect==='melee'?5:31};
 const damage=npcDamage(npc,kit,'melee',()=>random(state));
 damagePlayer(damage,'Mad Angel melee hit '+damage,events);
 events.bossAnimation='melee';
 events.sounds.push('angel-melee');
}
function sweepPosition(boss,point,special){
 const [dx,dy]=special.direction;
 const x=point.x-boss.x-1,y=point.y-boss.y-1;
 return {forward:x*dx+y*dy,side:(x*dy-y*dx)*special.swingSide,distance:Math.max(Math.abs(x),Math.abs(y))};
}
export function madAngelSweepTiles(state){
 const active=state.angel?.special;
 if(active?.kind!=='sweep'||!state.boss.hp)return [];
 const [left,top,right,bottom]=state.arena.bounds,tiles=[];
 for(let x=left;x<=right;x++)for(let y=top;y<=bottom;y++){
  if(state.arena.tileBlocked(x,y))continue;
  const {forward,side,distance}=sweepPosition(state.boss,{x,y},active);
  if(forward>=0&&side>=0&&distance<=5)tiles.push({x,y});
 }
 return tiles;
}
function settleSweep(state,events,damagePlayer,random){
 const {angel,boss,player,kit}=state;
 const {forward,side,distance}=sweepPosition(boss,player,angel.special);
 if(forward>=0&&side>=0&&distance<=5){
  const damage=(kit?.protect==='melee'?12:24)+Math.floor(random(state)*6);
  damagePlayer(damage,'Mad Angel sweep hit '+damage,events);
 }else if(side<0&&forward>=0&&distance<=3){
  angel.punish='min';
 }
}
export function stepMadAngelArena(state,events,random,damagePlayer){
 const {angel,boss,player,kit,tick,arena}=state;
 if(!boss.engaged)return;
 const active=angel.special;
 if(active?.kind==='smite'&&active.times.includes(tick)){
  const perfect=kit?.protect==='magic'&&kit.prayerOn.magic===tick;
  const prayed=kit?.protect==='magic';
  if(perfect){angel.punish='max';player.next=tick;}
  const damage=perfect?0:prayed?10:40;
  damagePlayer(damage,perfect?'Perfect smite prayer':'Mad Angel smite hit '+damage,events);
  events.angelImpact=[player.x,player.y];
  events.sounds.push('angel-smite-hit');
  if(tick===active.times.at(-1)){angel.special=null;boss.next=tick+3;}
  return;
 }
 if(active?.kind==='sweep'&&tick===active.land){
  settleSweep(state,events,damagePlayer,random);
  if(++active.swing===(angel.enraged?6:4)){angel.special=null;boss.facing=null;boss.next=tick+2;}
  else aimSweep(state,events);
  return;
 }
 if(active?.kind==='blast'&&tick===active.land){
  events.angelBlastImpact=[active.x,active.y];
  if(player.x===active.x&&player.y===active.y){
   const damage=Math.min(boss.hp,18+Math.floor(random(state)*5));
   boss.hp-=damage;
   state.damage+=damage;
   events.angelReboundDamage=damage;
   events.sounds.push('angel-rebound');
  }else{
   const damage=kit?.protect==='magic'?16:32;
   damagePlayer(damage,'Mad Angel blast hit '+damage,events);
  }
  if(!boss.hp||++active.bounces===3){angel.special=null;boss.next=tick+2;}
  else aimBlast(state,events,random);
  return;
 }
 if(active){
  if(active.kind==='blast'&&tick>=boss.next&&canMeleeTile(player.x,player.y,boss,3,arena.edgeBlocked)){
   damageMelee(state,events,damagePlayer,random);
   boss.next=tick+6;
  }
  return;
 }
 if(!angel.enraged&&boss.hp<=350){
  angel.enraged=true;
  angel.opening=3;
  angel.attackCount=3;
  state.log.unshift('The Mad Angel becomes enraged');
 }
 if(tick<boss.next)return;
 if(angel.attackCount===3||angel.opening){
  const kind=specials[angel.order++%3];
  if(angel.opening)angel.opening--;
  angel.attackCount=0;
  angel.special={kind};
  if(kind==='smite'){
   angel.special.times=(angel.enraged?[4,8,10]:[4]).map(delay=>tick+delay);
   events.bossAnimation=angel.enraged?'enragedSmite':'smite';
   events.angelCharge=angel.enraged?'enragedSmite':'smite';
   events.sounds.push('angel-smite');
  }else if(kind==='sweep'){
   Object.assign(angel.special,{swing:0,side:random(state)<.5?1:-1});
   aimSweep(state,events);
  }else{
   aimBlast(state,events,random);
   boss.next=tick+3;
  }
 }else if(canMeleeTile(player.x,player.y,boss,3,arena.edgeBlocked)){
  damageMelee(state,events,damagePlayer,random);
  angel.attackCount++;
  boss.next=tick+(angel.enraged?4:6);
 }else{
  const canStep=footprintCollision(arena.size,3,(x,y)=>arena.tileBlocked(x,y)||containsTile(player,1,x,y),arena.edgeBlocked);
  const next=npcChaseStep(boss,3,player,canStep);
  if(next){[boss.x,boss.y]=next;events.bossStep=next;}
 }
}
