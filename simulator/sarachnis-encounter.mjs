import {effectiveNpc} from './combat-specials.mjs';
import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,containsTile,footprintCollision,npcChaseStep} from './pathfinding.mjs';
import {npcAttack} from './player-kit.mjs';

const monsters=getMonsters();
export const SARACHNIS=monsters.find(npc=>npc.id===8713);
export const SPAWN_MELEE=monsters.find(npc=>npc.id===8714);
export const SPAWN_MAGIC=monsters.find(npc=>npc.id===8715);

export function createSarachnisActors(arena){
 const [x,y]=arena?.bossSpawn??[6,6];
 const boss={id:'boss',x,y,size:SARACHNIS.size,hp:SARACHNIS.skills.hp,maxHp:SARACHNIS.skills.hp,next:0,engaged:false,attackCount:0};
 return {boss,healers:[],sarachnis:{spawns:0}};
}

export function initialSarachnisSpawn(){return [2,8];}

export function sarachnisAfterHit(state){
 const {boss,sarachnis,healers,tick}=state;
 if(sarachnis.spawns<2&&boss.hp<=Math.floor(SARACHNIS.skills.hp*(sarachnis.spawns===0?0.66:0.33))){
  const round=++sarachnis.spawns,offset=round===1?0:2;
  const [[mx,my],[rx,ry]]=state.arena?.addSpawns??[[3+offset,7],[12-offset,7]];
  state.healers.push(
   {id:`spawn-m-${round}`,x:mx,y:my,size:SPAWN_MELEE.size,hp:SPAWN_MELEE.skills.hp,next:tick+3,engaged:true,monster:SPAWN_MELEE,style:'melee'},
   {id:`spawn-mg-${round}`,x:rx,y:ry,size:SPAWN_MAGIC.size,hp:SPAWN_MAGIC.skills.hp,next:tick+4,engaged:true,monster:SPAWN_MAGIC,style:'magic'},
  );
  state.log.unshift('Sarachnis summons a melee and a magic spawn');
  state.log.length=Math.min(state.log.length,12);
 }
}

function awayStep(state,random){
 const {boss,player,arena}=state,size=arena?.size??18;
 const blocked=(x,y)=>Boolean(arena?.tileBlocked(x,y))||x===player.x&&y===player.y;
 const canStep=footprintCollision(size,boss.size,blocked,arena?.edgeBlocked);
 const directions=[[0,-1],[1,0],[-1,0],[0,1],[1,-1],[1,1],[-1,-1],[-1,1]];
 const candidates=directions.map(([dx,dy],index)=>{
  let x=boss.x,y=boss.y;
  for(let i=0;i<2;i++)if(canStep(x,y,dx,dy)){x+=dx;y+=dy;}else break;
  const moved=Math.max(Math.abs(x-boss.x),Math.abs(y-boss.y));
  const bx=x+boss.size/2,by=y+boss.size/2;
  return {x,y,moved,score:Math.max(Math.abs(bx-player.x),Math.abs(by-player.y)),tie:index};
 }).filter(item=>item.moved>0).sort((a,b)=>b.score-a.score||a.tie-b.tie);
 if(candidates.length){const best=candidates[0],ties=candidates.filter(item=>item.score===best.score);return ties[Math.floor(random(state)*ties.length)];}
 return null;
}

export function stepSarachnisArena(state,events,random,damagePlayer){
 const {boss,player,healers,arena,sarachnis}=state;
 if(boss.engaged&&state.tick>=boss.next){
  boss.next=state.tick+SARACHNIS.speed;
  if(boss.attackCount>=4){
   events.sarachnisAttack='web';
   events.sounds?.push('spider-web');
   boss.attackCount=0;
   const boots=state.kit?.equipment.feet?.name==='Aranea boots';
   if(!boots){
    player.stunUntil=state.tick+6;
    const step=awayStep(state,random);
    if(step){events.bossStep=[step.x,step.y];boss.x=step.x;boss.y=step.y;}
    state.log.unshift('Sarachnis binds you in a sticky web');
   }else state.log.unshift('Your Aranea boots ignore the sticky web');
   state.log.length=Math.min(state.log.length,12);
  }else{
   events.sounds?.push('spider-attack');
   boss.attackCount++;
   const melee=canMeleeTile(player.x,player.y,boss,boss.size,arena?.edgeBlocked);
   const style=melee?'melee':'ranged';
   events.sarachnisAttack=style;
   const blocked=state.kit?.protect===style||!state.kit&&player.protect&&style==='melee';
   const roll=npcAttack(effectiveNpc(SARACHNIS,boss),state.kit,style,()=>random(state)),damage=blocked?0:roll.damage;
   damagePlayer(damage,blocked?`Blocked Sarachnis's ${style} attack`:`Sarachnis hit ${damage}`,events);
   if(roll.hit)boss.hp=Math.min(SARACHNIS.skills.hp,boss.hp+(style==='melee'?5:10));
  }
 }
 if(state.status!=='active')return;
 for(const add of healers){
  if(!add.hp||state.tick<add.next)continue;
  const monster=add.monster??SPAWN_MELEE,style=add.style??'melee';
  const canStep=footprintCollision(arena?.size??18,add.size,(x,y)=>containsTile(boss,boss.size,x,y)||
   x===player.x&&y===player.y||healers.some(other=>other!==add&&other.hp&&containsTile(other,other.size,x,y)),arena?.edgeBlocked);
  if(style==='melee'){
   const move=npcChaseStep(add,add.size,player,canStep);if(move)[add.x,add.y]=move;
  }
  add.next=state.tick+monster.speed;
  const dx=Math.max(add.x-player.x,0,player.x-add.x-add.size+1),dy=Math.max(add.y-player.y,0,player.y-add.y-add.size+1);
  const inReach=style==='magic'?Math.max(dx,dy)<=8:canMeleeTile(player.x,player.y,add,add.size,arena?.edgeBlocked);
  if(!inReach)continue;
  (events.healerActions??={})[add.id]='attack';
  events.sounds?.push('spider-spawn');
  const blocked=state.kit?.protect===style||!state.kit&&player.protect&&style==='melee';
  const hit=blocked?0:npcAttack(effectiveNpc(monster,add),state.kit,style,()=>random(state)).damage;
  damagePlayer(hit,blocked?`Blocked spawn's ${style} attack`:`Spawn hit ${hit}`,events,add.id);
 }
 if(!boss.hp){for(const add of healers)add.hp=0;sarachnis.spawns=0;}
}
