import {canSummonThrall,summonThrall,thrallRecipe,thrallSpells} from './thrall.mjs';

const drains={
 Confuse:['atk',.05],Weaken:['str',.05],Curse:['def',.05],
 Vulnerability:['def',.1],Enfeeble:['str',.1],Stun:['atk',.1],
 'Claws of Guthix':['def',.05],'Flames of Zamorak':['magic',.05],
};
const binds={Bind:8,Snare:16,Entangle:24,'Ghostly Grasp':2,'Skeletal Grasp':3,'Undead Grasp':4,
 'Ice Rush':8,'Ice Burst':16,'Ice Blitz':24,'Ice Barrage':32};
export const selfSpells=new Set([...thrallSpells,'Cure Me','Vengeance','Ward of Arceuus','Vile Vigour','Mark of Darkness','Charge','Death Charge']);
export const spellSlug=name=>name.toLowerCase().replaceAll(' ','-');
export const spellKey=name=>name.toUpperCase().replaceAll(' ','_');

export function castSelfSpell(state,name,spend,sounds){
 const {kit,player,tick}=state;
 const thrall=thrallRecipe(name);
 const allowed={
  'Cure Me':()=>Boolean(kit.venom||kit.poison),
  Vengeance:()=>!kit.vengeance&&tick>=(kit.vengeanceReady??0),
  'Ward of Arceuus':()=>tick>=(kit.wardUntil??0),
  'Vile Vigour':()=>player.prayer>0&&kit.runEnergy<10000,
  'Mark of Darkness':()=>tick>=(kit.markUntil??0),
  Charge:()=>tick>=(kit.chargeUntil??0),
  'Death Charge':()=>tick>=(kit.deathChargeReady??0),
 };
 if(!(thrall?canSummonThrall(state,thrall):allowed[name]?.())||!spend(kit,name))return false;
 if(thrall)summonThrall(state,thrall);
 else if(name==='Cure Me'){
  if(kit.venom){kit.venom=null;kit.poison={next:tick+30,damage:6};}
  else kit.poison=null;
 }else if(name==='Vengeance'){
  kit.vengeance=true;kit.vengeanceReady=tick+50;
 }else if(name==='Ward of Arceuus'){
  kit.wardUntil=tick+kit.skills.magic+kit.boosts.magic;
 }else if(name==='Vile Vigour'){
  const points=Math.min(player.prayer,Math.ceil((10000-kit.runEnergy)/100));
  kit.runEnergy=Math.min(10000,kit.runEnergy+points*100);
  player.prayer-=points;
 }else if(name==='Mark of Darkness'){
  kit.markUntil=tick+100;
 }else if(name==='Charge'){
  kit.chargeUntil=tick+700;
 }else if(name==='Death Charge'){
  kit.deathChargeUntil=tick+100;kit.deathChargeReady=tick+100;
 }
 kit.version++;
 kit.spellAnimationCue=spellSlug(name);
 sounds?.push(spellSlug(name)+'-cast');
 return true;
}

export function applySpellEffects(state,unit,npc,name,damage,accurate,random){
 if(!name||!accurate)return;
 const {kit,player,tick}=state;
 if(name.startsWith('Blood ')&&damage>0){
  player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+Math.floor(damage/4)));
 }
 const spellDrain=drains[name]??(name.startsWith('Shadow ')?['atk',.1]:null);
 if(spellDrain){
  const [skill,fraction]=spellDrain;
  const stats=unit.specialStats??{skills:{...npc.skills},magicDef:npc.defensive?.magic??0};
  const current=stats.skills[skill]??0;
  stats.skills[skill]=Math.min(current,Math.floor(npc.skills[skill]*(1-fraction)));
  unit.specialStats=stats;
 }
 if(binds[name]&&(!unit.boundUntil||tick>=unit.boundUntil+3)){
  const grasp=name.endsWith('Grasp');
  const odds=name==='Undead Grasp'?.5:.25;
  if(!grasp||random(state)<(tick<(kit.markUntil??0)?odds*2:odds))unit.boundUntil=tick+binds[name];
 }
}

export function triggerDeathCharge(state,sounds){
 const {kit,tick}=state;
 if(tick>=(kit?.deathChargeUntil??0))return;
 kit.special=Math.min(100,kit.special+15);
 kit.deathChargeUntil=0;
 sounds?.push('death-charge-restore');
}
