import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,containsTile} from './pathfinding.mjs';
import {npcDamage} from './player-kit.mjs';
import {effectiveNpc} from './combat-specials.mjs';

export const CERBERUS=getMonsters().find(npc=>npc.id===5862);
export const CERBERUS_ROOM={bossSpawn:[22,25],playerSpawn:[24,32],bounds:[15,23,33,37]};
const styles=['magic','ranged','melee'];

export function createCerberusActors(arena){
 const [x,y]=arena.bossSpawn;
 return {boss:{id:'boss',x,y,size:CERBERUS.size,hp:600,maxHp:600,next:0,engaged:false},
  healers:[],cerberus:{count:0,shots:[],ghosts:[],lava:[]}};
}

function attack(state,events,style,delay){
 const {cerberus,tick}=state;
 cerberus.shots.push({style,launch:tick+delay,tick:tick+delay+(style==='melee'?0:1)});
}

export function stepCerberusArena(state,events,random,damagePlayer){
 const {cerberus:c,boss,player,kit,arena,tick}=state;
 if(!boss.engaged)return;
 if(tick>=boss.next&&!containsTile(boss,boss.size,player.x,player.y)){
  const count=++c.count;
  boss.next=tick+6;
  if(count%7===0&&boss.hp<400){
   const order=[...styles];
   c.ghosts=[];
   while(order.length){
    const [style]=order.splice(Math.floor(random(state)*order.length),1),index=c.ghosts.length;
    c.ghosts.push({style,index,spawn:tick+1,ready:tick+9+index*2,x:boss.x+index*2,y:boss.y-6,stopY:boss.y-1});
   }
   events.bossAnimation='ghosts';
   events.bossSpeech='Aaarrrooooooo';
   events.sounds.push('cerberus-howl');
  }else if(count%5===0&&boss.hp<200){
   const [ix,iy,ax,ay]=arena.bounds,available=[];
   for(let x=ix;x<=ax;x++)for(let y=iy;y<=ay;y++){
    if(!arena.tileBlocked(x,y)&&!containsTile(boss,boss.size,x,y)&&(x!==player.x||y!==player.y))available.push([x,y]);
   }
   const targets=[[player.x,player.y]];
   for(let i=0;i<2&&available.length;i++)targets.push(available.splice(Math.floor(random(state)*available.length),1)[0]);
   for(const [x,y] of targets)c.lava.push({x,y,start:tick+2,end:tick+19});
   events.bossAnimation='lava';
   events.bossSpeech='Grrrrrrrrrrrrrr';
   events.cerberusLava=targets;
   events.sounds.push('cerberus-lava');
  }else if(count%10===1)styles.forEach((style,i)=>attack(state,events,style,i*2));
  else{
   const choices=canMeleeTile(player.x,player.y,boss,boss.size,arena.edgeBlocked)?styles:styles.slice(0,2);
   attack(state,events,choices[Math.floor(random(state)*choices.length)],0);
  }
 }
 for(const shot of c.shots){
  if(shot.launch===tick){
   events.bossAnimation=shot.style;
   events.sounds.push('cerberus-'+shot.style);
   if(shot.style!=='melee')events.cerberusProjectile=shot.style;
  }
  if(shot.tick===tick&&state.status==='active'){
   const damage=kit?.protect===shot.style?0:npcDamage({...effectiveNpc(CERBERUS,boss),maxHit:23},kit,shot.style,()=>random(state));
   damagePlayer(damage,'Cerberus '+shot.style+' hit '+damage,events);
  }
 }
 c.shots=c.shots.filter(shot=>shot.tick>tick);
 for(const ghost of c.ghosts){
  ghost.retreat=c.ghosts.at(-1).ready+2;
  if(ghost.ready!==tick||state.status!=='active')continue;
  const block=kit?.protect===ghost.style&&player.prayer>0;
  if(block){
   const drain=Math.floor((tick<(kit.wardUntil??0)?20:30)/(kit.equipment.shield?.name==='Spectral spirit shield'?2:1));
   player.prayer=Math.max(0,player.prayer-drain);
  }
  events.cerberusGhost=ghost;
  events.sounds.push('cerberus-soul-'+ghost.style);
  damagePlayer(block?0:30,block?'Blocked '+ghost.style+' soul':'Summoned Soul hit 30',events);
 }
 c.ghosts=c.ghosts.filter(ghost=>ghost.retreat+5>tick);
 c.lava=c.lava.filter(pool=>pool.end>tick);
 for(const pool of c.lava){
  if(pool.start>tick||state.status!=='active'||Math.max(Math.abs(pool.x-player.x),Math.abs(pool.y-player.y))>1)continue;
  if((tick-pool.start)%2!==0)continue;
  const antifire=kit?.antifire?.until>tick;
  const damage=tick===pool.start?10:antifire?8:15;
  damagePlayer(damage,'Cerberus lava hit '+damage,events);
  break;
 }
}
