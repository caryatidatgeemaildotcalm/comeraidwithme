import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTileWithin,containsTile,footprintCollision,playerRoute} from './pathfinding.mjs';
import {npcDamage} from './player-kit.mjs';
import {effectiveNpc} from './combat-specials.mjs';

export const VORKATH=getMonsters().find(npc=>npc.id===8059);
const SPAWN=getMonsters().find(npc=>npc.id===8063);
export const VORKATH_ROOM={bossSpawn:[29,27],playerSpawn:[32,40],bounds:[24,24,40,45]};
const startDelay=3,attackRate=5;
const roll=(state,random,min,max)=>min+Math.floor(random(state)*(max-min+1));
export function createVorkathActors(arena,seed){
 const [x,y]=arena.bossSpawn;
 return {boss:{id:'boss',x,y,size:VORKATH.size,hp:750,maxHp:750,next:0,engaged:false},healers:[],
  vorkath:{count:0,nextSpecial:seed%2?'freeze':'acid',mode:'normal',shots:[],acid:[],spawned:0}};
}
export function vorkathDamage(state,target,spell,amount){
 if(!state.vorkath)return amount;
 if(target===state.boss){
  if(state.vorkath.mode==='spawn')return 0;
  if(state.vorkath.mode==='acid')return Math.floor(amount/2);
 }else if(target.monster===SPAWN&&spell==='Crumble Undead')return target.hp;
 return amount;
}

function protection(kit,tick,type){
 const shield=/^(Antidragon shield|Anti-dragon shield|Dragonfire (shield|ward)|Ancient wyvern shield)/i.test(kit?.equipment.shield?.name??'');
 const potion=kit?.antifire?.until>tick?kit.antifire.strength:0;
 const prayer=kit?.protect==='magic';
 if(potion===2&&shield)return [0,0];
 if(potion===2)return [prayer?10:20,prayer?10:20];
 if(potion===1&&shield)return [10,10];
 if(potion===1&&prayer)return [20,20];
 if(potion||shield)return [type==='disable'?30:20,30];
 return [type==='disable'?70:50,type==='disable'?70:50];
}
function clearPrayers(state){
 const {kit,player}=state;
 if(!kit)return;
 kit.prayers=[];kit.protect=null;kit.prayerOn={};
 player.protect=false;
}
function applyShot(state,shot,events,random,damagePlayer){
 const {boss,player,kit,tick}=state;
 if(shot.type==='bomb'||shot.type==='barrage'){
  const distance=Math.max(Math.abs(shot.x-player.x),Math.abs(shot.y-player.y));
  if(shot.type==='bomb'&&distance<=1){
   const damage=distance===0?Math.max(121,player.hp):roll(state,random,30,60);
   damagePlayer(damage,'Vorkath fireball hit '+damage,events);
  }else if(shot.type==='barrage'&&!distance){
   const damage=roll(state,random,25,41);
   damagePlayer(damage,'Vorkath rapid fire hit '+damage,events);
  }
  return;
 }
 let damage=0;
 if(['magic','ranged','melee'].includes(shot.type)){
  if(kit?.protect!==shot.type){
   const npc=effectiveNpc(VORKATH,boss);
   damage=npcDamage({...npc,maxHit:{magic:30,ranged:32,melee:32}[shot.type]},kit,shot.type,()=>random(state));
  }
 }else{
  const [normal,unusual]=protection(kit,tick,shot.type);
  damage=roll(state,random,0,shot.type==='disable'?unusual:normal);
  if(shot.type==='disable')clearPrayers(state);
  if(shot.type==='venom'&&kit&&tick>=(kit.antivenomUntil??0)&&!kit.venom)kit.venom={next:tick+30,damage:6};
 }
 damagePlayer(damage,'Vorkath '+shot.type+' hit '+damage,events);
}
function launch(state,events,type,flight,x=state.player.x,y=state.player.y){
 state.vorkath.shots.push({type,x,y,tick:state.tick+flight});
 events.vorkathProjectiles??=[];
 events.vorkathProjectiles.push({type,x,y,flight});
}
function scatterAcid(state,random){
 const {arena,boss,player,vorkath}=state;
 const [ix,iy,ax,ay]=arena.bounds;
 const options=[];
 for(let x=ix;x<=ax;x++)for(let y=iy;y<=ay;y++){
  if(!arena.tileBlocked(x,y)&&!containsTile(boss,boss.size,x,y)&&(x!==player.x||y!==player.y))options.push([x,y]);
 }
 vorkath.acid=[[player.x,player.y]];
 for(let i=0;i<29&&options.length;i++)vorkath.acid.push(options.splice(roll(state,random,0,options.length-1),1)[0]);
}
function summon(state,events,random){
 const {arena,boss,player,healers,vorkath,tick}=state;
 const [ix,iy,ax,ay]=arena.bounds,candidates=[];
 for(let x=ix;x<=ax;x++)for(let y=iy;y<=ay;y++){
  if(!arena.tileBlocked(x,y)&&!containsTile(boss,boss.size,x,y)&&Math.max(Math.abs(player.x-x),Math.abs(player.y-y))>=5)candidates.push([x,y]);
 }
 const [x,y]=candidates[roll(state,random,0,candidates.length-1)]??[player.x,player.y+4];
 healers.push({id:'vorkath-spawn-'+(++vorkath.spawned),x,y,hp:SPAWN.skills.hp,maxHp:SPAWN.skills.hp,size:1,monster:SPAWN,style:'spawn',next:tick+1});
 events.vorkathProjectiles=[{type:'spawn',x,y,flight:1}];
 events.sounds.push('vorkath-spawn');
}
export function stepVorkathArena(state,events,random,damagePlayer){
 const {arena,boss,player,kit,vorkath:v,tick,healers}=state;
 if(!boss.engaged)return;
 if(kit?.venom&&tick>=kit.venom.next){
  damagePlayer(kit.venom.damage,'Venom hit '+kit.venom.damage,events);
  kit.venom.next+=30;kit.venom.damage=Math.min(20,kit.venom.damage+2);
 }
 for(const shot of v.shots)if(shot.tick===tick&&state.status==='active')applyShot(state,shot,events,random,damagePlayer);
 v.shots=v.shots.filter(shot=>shot.tick>tick);
 if(state.status!=='active')return;
 if(v.mode==='spawn'){
  if(tick===v.summonAt)summon(state,events,random);
  if(tick<v.summonAt)return;
  const add=healers.find(unit=>unit.hp);
  if(add&&tick>=add.next){
   const canStep=footprintCollision(arena.size,1,(x,y)=>arena.tileBlocked(x,y)||containsTile(boss,boss.size,x,y),arena.edgeBlocked);
   const next=playerRoute(add,(x,y)=>x===player.x&&y===player.y,arena.size,canStep)[0];
   if(next)[add.x,add.y]=next;
   if(add.x===player.x&&add.y===player.y){
    const damage=Math.ceil(add.hp/add.maxHp*60);
    damagePlayer(damage,'Zombified Spawn exploded for '+damage,events,add.id);
    add.hp=0;
   }
  }
  if(!healers.some(unit=>unit.hp)){
   v.mode='normal';player.stunUntil=tick;boss.next=tick+5;
  }
  return;
 }
 if(v.mode==='acid'){
  if(tick>=v.ends){
   v.mode='normal';v.acid=[];boss.next=tick+5;
   return;
  }
  if(tick<v.barrageAt)return;
  const checked=[[player.x,player.y],...events.playerSteps];
  if(checked.some(([x,y])=>v.acid.some(([ix,iy])=>x===ix&&y===iy))){
   const damage=roll(state,random,1,10);
   boss.hp=Math.min(boss.maxHp,boss.hp+damage);
   damagePlayer(damage,'Vorkath acid hit '+damage,events);
  }
  launch(state,events,'barrage',1);
  events.bossAnimation='barrage';
  return;
 }
 if(tick<boss.next)return;
 if(v.count===6){
  v.count=0;
  if(v.nextSpecial==='freeze'){
   v.mode='spawn';v.nextSpecial='acid';v.summonAt=tick+startDelay;
   player.stunUntil=Infinity;
   events.bossAnimation='freeze';events.sounds.push('vorkath-spawn');
  }else{
   v.mode='acid';v.nextSpecial='freeze';v.barrageAt=tick+startDelay;v.ends=v.barrageAt+25;
   scatterAcid(state,random);
   events.bossAnimation='acid';
   events.sounds.push('vorkath-acid');
  }
  return;
 }
 const options=['magic','ranged','dragonfire','venom','disable','bomb'];
 if(canMeleeTileWithin(player.x,player.y,boss,boss.size,1,arena.edgeBlocked))options.push('melee');
 const type=options[roll(state,random,0,options.length-1)];
 v.count++;
 boss.next=tick+attackRate;
 events.bossAnimation=type==='melee'?'melee':type==='bomb'?'bomb':'ranged';
 events.sounds.push(type==='bomb'?'vorkath-acid':'vorkath-attack');
 if(type==='melee')applyShot(state,{type},events,random,damagePlayer);
 else launch(state,events,type,type==='bomb'?3:1);
}
