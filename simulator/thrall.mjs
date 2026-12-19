import {canMeleeTile,containsTile,footprintCollision,npcChaseStep} from './pathfinding.mjs';

const tiers=['Lesser','Superior','Greater'];
const types=['Ghost','Skeleton','Zombie'];
export const thrallSpells=tiers.flatMap(tier=>types.map(type=>'Resurrect '+tier+' '+type));
export function thrallRecipe(name){
 const [,tier,type]=name.split(' ');
 const i=tiers.indexOf(tier),j=types.indexOf(type);
 return i>=0&&j>=0?{power:i+1,style:['magic','ranged','melee'][j],model:type.toLowerCase()}:null;
}
export function canSummonThrall(state,recipe){
 const {kit,player,tick}=state;
 return state.encounter!=='vorkath'&&player.prayer>=recipe.power*2&&tick>=(kit.thrallReady??0)&&
  (kit.equipment.shield?.id===25818||kit.inventory.some(entry=>entry?.item?.id===25818));
}
export function summonThrall(state,recipe){
 const {player,kit,tick}=state;
 player.prayer-=recipe.power*2;
 kit.thrallReady=tick+16;
 kit.thrall={...recipe,x:player.x,y:player.y,until:tick+kit.skills.magic+kit.boosts.magic,next:tick+4,target:null};
}
export function advanceThrall(state,random,blocked,targetDamage,events){
 const {kit,player,arena,boss,tick}=state;
 const thrall=kit?.thrall;
 if(!thrall)return;
 if(tick>=thrall.until||!player.hp){kit.thrall=null;return;}
 const target=thrall.target==='boss'?boss:state.healers.find(unit=>unit.id===thrall.target);
 const size=arena?.size??18;
 const canStep=footprintCollision(size,1,(x,y)=>blocked(x,y)||target?.hp&&containsTile(target,target.size,x,y),arena?.edgeBlocked);
 const distanceTo=unit=>Math.max(Math.abs(thrall.x-unit.x),Math.abs(thrall.y-unit.y));
 if(!target?.hp){
  if(distanceTo(player)>1){
   const next=npcChaseStep(thrall,1,player,canStep);
   if(next)[thrall.x,thrall.y]=next;
  }
  return;
 }
 const inRange=thrall.style==='melee'?canMeleeTile(thrall.x,thrall.y,target,target.size,arena?.edgeBlocked):distanceTo(target)<=9;
 if(!inRange){
  const next=npcChaseStep(thrall,1,target,canStep);
  if(next)[thrall.x,thrall.y]=next;
  return;
 }
 if(tick<thrall.next)return;
 thrall.next=tick+4;
 const amount=Math.floor(random(state)*(thrall.power+1));
 const dealt=targetDamage(target,amount);
 events.thrall={target:target.id,damage:dealt};
}
