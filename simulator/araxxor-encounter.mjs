import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTileWithin,containsTile,footprintCollision,npcChaseStep} from './pathfinding.mjs';
import {npcDamage,playerDefenceRoll} from './player-kit.mjs';
import {effectiveNpc} from './combat-specials.mjs';

const monsters=getMonsters();
export const ARAXXOR=monsters.find(npc=>npc.id===13668);
const brood=Object.fromEntries([['acidic',13675],['mirrorback',13671],['ruptura',13673]].map(([name,id])=>[name,monsters.find(npc=>npc.id===id)]));
export const ARAXXOR_ROOM={bossSpawn:[47,35],playerSpawn:[49,43],bounds:[37,30,61,48]};
const eggs=[[39,37],[56,43],[48,46]];

export function createAraxxorActors(arena,seed){
 const [x,y]=arena.bossSpawn;
 const styles=Object.keys(brood);
 const first=seed%3;
 const healers=eggs.map(([x,y],i)=>{
  const style=styles[(first+i)%3],monster={...brood[style],name:style[0].toUpperCase()+style.slice(1)+' egg'};
  return {id:'egg-'+style,x,y,style:style+'-egg',hp:65,maxHp:65,size:2,monster,hatchAt:0};
 });
 return {boss:{id:'boss',x,y,size:ARAXXOR.size,hp:1020,maxHp:1020,next:0,engaged:false},healers,
  araxxor:{shots:[],acid:[],enraged:false,turns:0,standards:0,pattern:seed%3,bootsReady:0,cleaveReady:0}};
}

export function redirectAraxxor(state,target,damage,events){
 if(!damage)return damage;
 const mirror=state.healers.find(add=>add.hp&&add.style==='mirrorback');
 if(target===state.boss&&mirror){
  const redirected=Math.floor(damage*.5);
  mirror.hp=Math.max(0,mirror.hp-redirected);
  state.araxxor.shots.push({kind:'recoil',damage:Math.floor(redirected*.5),tick:state.tick+1});
  return damage-redirected;
 }
 if(target.style==='acidic'&&target.hp<=damage){
  const tick=state.tick+1;
  state.araxxor.shots.push({kind:'pool',x:target.x,y:target.y,tick});
  events.araxxorBurst=[target.x,target.y];
 }
 return damage;
}
function hit(state,events,random,damagePlayer,max,style,penetration=100){
 const {boss,kit}=state;
 let damage=npcDamage({...effectiveNpc(ARAXXOR,boss),maxHit:max},kit,style,()=>random(state));
 if(kit?.protect===style)damage=Math.floor(damage*penetration/100);
 damagePlayer(damage,'Araxxor '+style+' hit '+damage,events);
 if(!damage||!kit)return;
 if(style==='magic')state.player.prayer=Math.max(0,state.player.prayer-Math.ceil(kit.skills.prayer*.09));
 if(style==='ranged')kit.boosts.def=Math.max(1-kit.skills.def,kit.boosts.def-Math.ceil(kit.skills.def*.09));
 if(random(state)<1/3)venom(state);
}
function venom({kit,tick}){
 if(kit&&!kit.venom&&tick>=(kit.antivenomUntil??0))kit.venom={damage:6,next:tick+30};
}
function addAcid(state,x,y){
 if(!state.arena.tileBlocked(x,y))state.araxxor.acid.push({x,y,expires:state.tick+35});
}
function scatter(state,x,y,events,random){
 const seen=new Set();
 for(let i=0;i<9;i++){
  const tx=x+Math.floor(random(state)*7)-3,ty=y+Math.floor(random(state)*7)-3;
  const key=tx+'|'+ty;
  if(seen.has(key)||state.arena.tileBlocked(tx,ty))continue;
  seen.add(key);
  state.araxxor.shots.push({kind:'pool',x:tx,y:ty,tick:state.tick+2});
  (events.araxxorProjectiles??=[]).push({type:'acid',x:tx,y:ty,flight:2});
 }
}
function rollAcid(state,shot,events,damagePlayer){
 const {boss,player,arena,tick,araxxor}=state;
 const dx=shot.x-boss.x-3,dy=shot.y-boss.y-3;
 const stepX=Math.abs(dx)*5<Math.abs(dy)*2?0:Math.sign(dx);
 const stepY=Math.abs(dy)*5<Math.abs(dx)*2?0:Math.sign(dy);
 const sx=stepX,sy=stepY||(!stepX?1:0);
 for(let i=1;i<=15;i++){
  const x=boss.x+3+sx*i,y=boss.y+3+sy*i;
  if(arena.tileBlocked(x,y))break;
  araxxor.shots.push({kind:'ball',x,y,tick:tick+Math.max(1,Math.floor(i/2))});
 }
}
function stepMinions(state,events,random,damagePlayer){
 const {healers,player,boss,arena,araxxor,tick,kit}=state;
 for(const unit of healers){
  if(!unit.hp)continue;
  if(unit.style.endsWith('-egg')){
   if(unit.hatchAt!==tick)continue;
   unit.hp=0;
   const style=unit.style.replace('-egg',''),monster=brood[style];
   healers.push({id:style+'-'+tick,style,monster,x:unit.x,y:unit.y,size:2,hp:58,maxHp:58,next:tick+2});
   continue;
  }
  const near=Math.max(Math.abs(unit.x-player.x),Math.abs(unit.y-player.y));
  if(unit.blast===tick){
   unit.hp=0;
   events.araxxorBurst=[unit.x,unit.y];
   if(near<=3)damagePlayer(40,'Ruptura Araxyte explosion',events,unit.id);
   continue;
  }
  if(unit.blast||tick<unit.next)continue;
  if(unit.style==='ruptura'&&near<=3){
   unit.blast=tick+2;
   continue;
  }
  if(near>1&&unit.style!=='acidic'){
   const canStep=footprintCollision(arena.size,unit.size,(x,y)=>arena.tileBlocked(x,y)||x===player.x&&y===player.y,arena.edgeBlocked);
   const next=npcChaseStep(unit,unit.size,player,canStep);
   if(next){[unit.x,unit.y]=next;unit.next=tick+1;continue;}
  }
  if(near>8)continue;
  unit.next=tick+6;
  const style=unit.style==='acidic'?'ranged':'melee';
  const damage=kit?.protect===style?0:npcDamage(unit.monster,kit,style,()=>random(state));
  if(damage&&unit.style==='acidic')venom(state);
  (events.healerActions??={})[unit.id]='attack';
  damagePlayer(damage,unit.monster.name+' hit '+damage,events,unit.id);
 }
}
export function stepAraxxorArena(state,events,random,damagePlayer){
 const {boss,araxxor:a,player,arena,kit,tick}=state;
 if(!boss.engaged)return;
 const boots=kit?.equipment.feet?.name==='Aranea boots';
 if(kit?.venom&&tick>=kit.venom.next){
  damagePlayer(kit.venom.damage,'Venom hit '+kit.venom.damage,events);
  kit.venom.next+=30;kit.venom.damage=Math.min(20,kit.venom.damage+2);
 }
 if(tick<=a.leakUntil&&tick>=a.nextLeak){
  addAcid(state,player.x,player.y);
  a.nextLeak=tick+2;
 }
 for(const shot of a.shots){
  if(shot.tick!==tick||state.status!=='active')continue;
  if(shot.kind==='pool')addAcid(state,shot.x,shot.y);
  else if(shot.kind==='recoil')damagePlayer(shot.damage,'Mirrorback damage',events);
  else if(shot.kind==='ball'){
   addAcid(state,shot.x,shot.y);
   if(player.x===shot.x&&player.y===shot.y)damagePlayer(30,'Araxxor acid ball',events);
  }else if(shot.kind==='cleave'){
   for(const [x,y] of shot.tiles){
    addAcid(state,x,y);
    if(player.x===x&&player.y===y){
     if(boots&&tick>=a.cleaveReady)a.cleaveReady=tick+20;
     else hit(state,events,random,damagePlayer,38,'melee',34);
    }
    for(const unit of state.healers)if(unit.hp&&!unit.style.endsWith('-egg')&&containsTile(unit,unit.size,x,y)){
     unit.hp=Math.max(0,unit.hp-25);
    }
   }
   boss.facing=null;
  }else if(shot.kind==='ranged'&&boots&&tick>=a.bootsReady)a.bootsReady=tick+8;
  else hit(state,events,random,damagePlayer,shot.kind==='magic'?21:34,shot.kind,shot.kind==='magic'?50:55);
 }
 a.shots=a.shots.filter(shot=>shot.tick>tick);
 const acid=a.acid.filter(pool=>pool.expires>tick);
 if(acid.length!==a.acid.length)a.acid=acid;
 if(a.acid.some(pool=>pool.x===player.x&&pool.y===player.y)&&state.status==='active'){
  damagePlayer(4+Math.floor(random(state)*2),'Araxxor acid pool',events);
  venom(state);
 }
 stepMinions(state,events,random,damagePlayer);
 if(state.status!=='active')return;
 if(tick>=(boss.boundUntil??0)&&!canMeleeTileWithin(player.x,player.y,boss,boss.size,1,arena.edgeBlocked)){
  const canStep=footprintCollision(arena.size,boss.size,(x,y)=>arena.tileBlocked(x,y)||x===player.x&&y===player.y,arena.edgeBlocked);
  const next=npcChaseStep(boss,boss.size,player,canStep);
  if(next){[boss.x,boss.y]=next;events.bossStep=next;}
 }
 if(tick<boss.next)return;
 if(!a.enraged&&boss.hp<=255){
  a.enraged=true;
  const stats=boss.specialStats??{skills:{...ARAXXOR.skills},magicDef:ARAXXOR.defensive.magic};
  stats.skills.def+=35;
  boss.specialStats=stats;
  boss.next=tick+5;
  events.bossAnimation='enrage';
  events.sounds.push('araxxor-enrage');
  return;
 }
 boss.next=tick+(a.enraged?4:6);
 if(++a.turns%6===0){
  const type=['ball','spray','leak'][a.pattern];
  events.bossAnimation=type;
  events.sounds.push('araxxor-acid');
  if(type==='spray')scatter(state,player.x,player.y,events,random);
  else if(type==='ball')rollAcid(state,player,events,damagePlayer);
  else{a.leakUntil=tick+8;a.nextLeak=tick+1;}
 }else{
  if(++a.standards===3||(a.standards>3&&(a.standards-3)%6===0)){
   const egg=state.healers.find(unit=>unit.hp&&unit.style.endsWith('-egg')&&!unit.hatchAt);
   if(egg)egg.hatchAt=tick+3;
  }
  const dx=player.x-boss.x-3,dy=player.y-boss.y-3;
  const near=Math.max(Math.abs(dx),Math.abs(dy))<=8;
  if(a.enraged&&near){
   const vertical=Math.abs(dx)>Math.abs(dy);
   const tiles=[-1,0,1].map(i=>[player.x+(vertical?0:i),player.y+(vertical?i:0)]);
   boss.facing=[Math.sign(dx),Math.sign(dy)];
   a.shots.push({kind:'cleave',tiles,tick:tick+2});
   events.bossAnimation='cleave';
   events.sounds.push('araxxor-cleave');
  }else if(canMeleeTileWithin(player.x,player.y,boss,boss.size,1,arena.edgeBlocked)){
   events.bossAnimation='melee';
   events.sounds.push('araxxor-melee');
   hit(state,events,random,damagePlayer,38,'melee',14);
  }else{
   const npc=effectiveNpc(ARAXXOR,boss);
   const style=playerDefenceRoll(npc,kit,'ranged')<=playerDefenceRoll(npc,kit,'magic')?'ranged':'magic';
   a.shots.push({kind:style,tick:tick+1});
   events.bossAnimation=style;
   events.sounds.push('araxxor-'+style);
   events.araxxorProjectiles=[{type:style,x:player.x,y:player.y,flight:1}];
  }
 }
}
