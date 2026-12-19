import * as gear from '../gear-planner/gear-planner-engine.mjs';
import {equipmentSound,prayerSound} from './arena-sounds.mjs';
import {explicitSpecialCost,expiresSoulStack,useInstantSpecial,weaponName} from './combat-specials.mjs';
import {canCast} from '../gear-planner/magic-model.mjs';
import {castSelfSpell,selfSpells,spellKey} from './combat-spells.mjs';
import {spellRequirements} from './spell-requirements.mjs';
import {RUNE_IDS} from './runes.mjs';
import {CONSUMABLES} from './consumables.mjs';

export const LOADOUT_KEY='osrs-gear-planner-v1';
const LEVEL_NAMES={atk:'Attack',str:'Strength',def:'Defence',hp:'Hitpoints',magic:'Magic',ranged:'Ranged',prayer:'Prayer',mining:'Mining',herblore:'Herblore',farming:'Farming',agility:'Agility'};
export const SLOTS=['head','cape','neck','ammo','weapon','body','shield','legs','hands','feet','ring'];
const ITEM_NAMES=new Map(gear.equipment.map(item=>[item.name,item]));
const SPELL_NAMES=new Map(gear.spells.map(spell=>[spell.name,spell]));
const SPECIAL_COSTS={'Dragon dagger':25,'Dragon dagger(p)':25,'Dragon dagger(p+)':25,'Dragon dagger(p++)':25,'Dragon claws':50,'Voidwaker':50,'Armadyl godsword':50,'Dragon longsword':25};
const SPECIAL_CACHE=new Map();
export const INVENTORY_SIZE=28;
export const INVENTORY_EQUIPMENT=gear.equipment.filter(item=>SLOTS.includes(item.slot));
const catalogueKey=(id,version)=>JSON.stringify([id,version??'']);
const inventoryItems=new Map(INVENTORY_EQUIPMENT.map(item=>[catalogueKey(item.id,item.version),item]));
const carriedItemKey=item=>JSON.stringify([item.id,item.version??'',item.itemVars?.blowpipeDartId??null]);
const targetSpells=gear.spells.filter(spell=>spellRequirements[spellKey(spell.name)]&&
 !['Tele Block','Dark Lure','Lesser Corruption','Greater Corruption'].includes(spell.name));
export const SPELLS=[...targetSpells.map(spell=>spell.name),...selfSpells].map(name=>{
 const [,level,runes]=spellRequirements[spellKey(name)];
 return {name,level,runes,spell:SPELL_NAMES.get(name)??null,self:selfSpells.has(name)};
}).filter(spell=>Object.keys(spell.runes).length);
const spellsByName=new Map(SPELLS.map(spell=>[spell.name,spell]));
const manualCastStyle={name:'Spell',type:'magic',stance:'Manual Cast'};
const unrestrictedTarget={attributes:['undead','demon']};
const combinationRunes={Mist:['Air','Water'],Dust:['Air','Earth'],Mud:['Water','Earth'],Smoke:['Air','Fire'],Steam:['Water','Fire'],Lava:['Earth','Fire']};
const PRAYER_LEVELS={BURST_OF_STRENGTH:4,CLARITY_OF_THOUGHT:7,SHARP_EYE:8,MYSTIC_WILL:9,SUPERHUMAN_STRENGTH:13,IMPROVED_REFLEXES:16,HAWK_EYE:26,MYSTIC_LORE:27,ULTIMATE_STRENGTH:31,INCREDIBLE_REFLEXES:34,EAGLE_EYE:44,MYSTIC_MIGHT:45,CHIVALRY:60,PIETY:70,RIGOUR:74,AUGURY:77,THICK_SKIN:1,ROCK_SKIN:10,STEEL_SKIN:28,DEADEYE:62,MYSTIC_VIGOUR:63,ZEAL:84};
export const PROTECTION_ICONS={
 melee:'./assets/ui/icon-440-0.png',
 ranged:'./assets/ui/icon-440-1.png',
 magic:'./assets/ui/icon-440-2.png',
};
export const PRAYERS=[
 ...Object.entries(gear.PrayerMap).sort(([,a],[,b])=>a.renderOrder-b.renderOrder).map(([id,entry])=>({id,level:PRAYER_LEVELS[gear.Prayer[id]]??99,...entry})),
 {id:'magic',name:'Protect from Magic',level:37,drainRate:12,image:'./assets/ui/icon-127-0.png'},
 {id:'ranged',name:'Protect from Missiles',level:40,drainRate:12,image:'./assets/ui/icon-128-0.png'},
 {id:'melee',name:'Protect from Melee',level:43,drainRate:12,image:'./assets/ui/icon-129-0.png'},
];
const prayerInfo=new Map(PRAYERS.map(prayer=>[prayer.id,prayer]));

function slotItem(value){return value==null||value===''?null:gear.equipment[Number(value)]??null;}

export const COMBAT_SKILLS=['atk','str','def','hp','ranged','magic','prayer'];
export const COMBAT_SKILL_NAMES=Object.fromEntries(COMBAT_SKILLS.map(key=>[key,LEVEL_NAMES[key]]));

export function readPlannerSkills(storage){
 let planner,account;
 try{planner=JSON.parse(storage.getItem(LOADOUT_KEY)||'{}');}catch{}
 try{account=JSON.parse(storage.getItem('osrs-planner-v1')||'{}');}catch{}
 return Object.fromEntries(Object.entries(LEVEL_NAMES).map(([key,name])=>{
  const level=Number(planner?.levelOverrides?.[name]??account?.levels?.[name]);
  return [key,Number.isFinite(level)&&level>0?Math.min(99,Math.trunc(level)):99];
 }));
}

export function decodePracticeSkills(value){
 let data;
 try{data=JSON.parse(value);}catch{return null;}
 if(!data||typeof data!=='object')return null;
 const skills={};
 for(const key of COMBAT_SKILLS){
  const level=data[key];
  if(Number.isInteger(level)&&level>=(key==='hp'?10:1)&&level<=99)skills[key]=level;
 }
 return Object.keys(skills).length?skills:null;
}

export function readPlannerLoadouts(storage){
 let saved;
 try{saved=JSON.parse(storage.getItem(LOADOUT_KEY)||'{}');}catch{return [];}
 const skills=readPlannerSkills(storage);
 if(!saved||typeof saved!=='object')return [];
 return Object.entries(saved.loadouts??{}).filter(([,data])=>data&&SLOTS.some(slot=>slotItem(data[slot]))).map(([id,data])=>{
  const equipment=Object.fromEntries(SLOTS.map(slot=>[slot,slotItem(data[slot])]));
  if(equipment.weapon?.isTwoHanded)equipment.shield=null;
  if(/blowpipe/i.test(equipment.weapon?.name??'')&&Number(data.dart)){
   equipment.weapon={...equipment.weapon,itemVars:{...equipment.weapon.itemVars,blowpipeDartId:Number(data.dart)}};
  }
  const switchItems=['specWeapon','specShield','specAmmo'].map(slot=>slotItem(data[slot])).filter(Boolean);
  const preferredSpell=data.spell==null||data.spell===''?null:gear.spells[Number(data.spell)]?.name;
  const startEnergy=data.specEnabled&&data.specStartEnergy!=null&&Number.isFinite(Number(data.specStartEnergy))
   ?Math.max(0,Math.min(100,Number(data.specStartEnergy))):100;
  return {id,name:String(saved.loadoutMeta?.[id]?.name??id),equipment,skills,style:Number(data.style)||0,switchItems,preferredSpell,startEnergy};
 });
}

export function encodeEquipment(equipment){
 return encodeInventory(SLOTS.map(slot=>equipment[slot]?{kind:'gear',item:equipment[slot]}:null));
}
export function decodeEquipment(raw){
 const entries=decodeInventory(raw);
 if(!entries)return null;
 return Object.fromEntries(SLOTS.map((slot,index)=>[slot,entries[index]?.item?.slot===slot?entries[index].item:null]));
}
export function plannerKit(loadouts,startingId,switchId,encounter,inventory,accountSkills,practiceSkills,equipmentOverride){
 const starting=loadouts.get(startingId),switches=loadouts.get(switchId);
 let kit=starting??(switches||equipmentOverride?createKit(null,encounter):null);
 if(equipmentOverride){
  const sameWeapon=kit.equipment.weapon?.id===equipmentOverride.weapon?.id;
  kit={...kit,equipment:equipmentOverride,style:sameWeapon?kit.style:0,preferredSpell:sameWeapon?kit.preferredSpell:null};
 }
 const result=createKit(switches?{...kit,switchItems:[...(kit.switchItems??[]),...Object.values(switches.equipment).filter(Boolean),...switches.switchItems]}:kit,encounter,undefined,inventory);
 result.skills={...result.skills,...(starting?null:accountSkills),...practiceSkills};
 return result;
}

export function encodeInventory(inventory){
 return JSON.stringify(Array.from({length:INVENTORY_SIZE},(_,i)=>{
  const entry=inventory[i];
  if(entry?.kind==='gear'){
   const {item}=entry;
   return ['g',item.id,item.version??'',item.itemVars?.blowpipeDartId??null];
  }
  if(entry?.kind==='rune')return ['r',entry.name,entry.quantity];
  return entry?.kind==='supply'?['s',entry.name,entry.doses]:null;
 }));
}

export function decodeInventory(value){
 let rows;
 try{rows=JSON.parse(value);}catch{return null;}
 if(!Array.isArray(rows)||rows.length!==INVENTORY_SIZE)return null;
 return rows.map(row=>{
  if(!Array.isArray(row))return null;
  const [kind,id,version,dart]=row;
  if(kind==='g'){
   const base=inventoryItems.get(catalogueKey(id,version));
   if(!base)return null;
   const item=Number.isInteger(dart)&&/blowpipe/i.test(base.name)?{...base,itemVars:{...base.itemVars,blowpipeDartId:dart}}:base;
   return {kind:'gear',item};
  }
  if(kind==='r')return Object.hasOwn(RUNE_IDS,id)&&Number.isSafeInteger(version)&&version>0&&version<=2147483647?{kind:'rune',name:id,quantity:version}:null;
  if(kind!=='s'||!Object.hasOwn(CONSUMABLES,id))return null;
  const max=CONSUMABLES[id].icons.length;
  return {kind:'supply',name:id,doses:Number.isInteger(version)?Math.max(1,Math.min(max,version)):max};
 });
}

export function swapInventory(inventory,from,to){
 if(![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<INVENTORY_SIZE)||from===to||!inventory[from])return false;
 const entry=inventory[from];
 inventory[from]=inventory[to]??null;
 inventory[to]=entry;
 return true;
}

export function createKit(loadout,encounter,weaponName,preparedInventory){
 const defaults=gear.createEmptyPlayer();
 const initial=weaponName|| (encounter==='jad'?'Rune crossbow':'Abyssal whip');
 const equipment=loadout?{...loadout.equipment}:{...defaults.equipment,weapon:ITEM_NAMES.get(initial)??null};
 if(!loadout&&initial==='Rune crossbow')equipment.ammo=ITEM_NAMES.get('Runite bolts');
 const skills={agility:99,...(loadout?.skills??defaults.skills)};
 const carried=new Map();
 const equipped=new Set(Object.values(equipment).filter(Boolean).map(carriedItemKey));
 for(const item of loadout?.switchItems??[]){
  const key=carriedItemKey(item);
  if(!equipped.has(key))carried.set(key,item);
 }
 for(const name of ['Dragon dagger','Rune crossbow','Runite bolts','Dragon defender','Staff of fire']){
  const item=ITEM_NAMES.get(name);
  if(!item)continue;
  const key=carriedItemKey(item);
  if(!equipped.has(key)&&!carried.has(key)&&carried.size<19)carried.set(key,item);
 }
 const defaultsInventory=[...carried.values()].slice(0,INVENTORY_SIZE).map(item=>({kind:'gear',item}));
 for(const [name,count,doses] of [['Shark',1,1],['Cooked karambwan',1,1],['Prayer potion',1,4],['Super restore',1,4],['Saradomin brew',1,4],['Stamina potion',1,4],['Super combat potion',1,4],['Ranging potion',1,4],['Magic potion',1,4],['Shark',7,1],['Cooked karambwan',2,1],['Prayer potion',1,4]]){
  for(let i=0;i<count&&defaultsInventory.length<INVENTORY_SIZE;i++)defaultsInventory.push({kind:'supply',name,doses});
 }
 const spell=SPELLS.find(row=>row.name===loadout?.preferredSpell);
 const starterRunes=new Set(Object.keys(spell?.runes??{}));
 if(encounter==='vorkath'){
  for(const rune of ['Air','Earth','Chaos'])starterRunes.add(rune);
  for(const name of ['Super antifire potion','Anti-venom+'])defaultsInventory.splice(carried.size,0,{kind:'supply',name,doses:4});
 }
 if(starterRunes.size)defaultsInventory.splice(carried.size,0,...[...starterRunes].map(name=>({kind:'rune',name,quantity:1000})));
 const inventory=Array.from({length:INVENTORY_SIZE},(_,i)=>{
  const entry=(preparedInventory??defaultsInventory)[i];
  return entry?{...entry}:null;
 });
 return {equipment,skills,style:loadout?.style??(initial==='Rune crossbow'?1:0),styleMemory:{},inventory,boosts:{...defaults.boosts},prayers:[],protect:null,prayerOn:{},drain:0,
  special:loadout?.startEnergy??100,specialClock:0,armed:false,selectedSpell:null,casting:null,
  foodReady:0,comboReady:0,potionReady:0,runEnergy:10000,staminaUntil:0,version:0,preferredSpell:loadout?.preferredSpell};
}

function spellPayment(kit,name,npc){
 const row=spellsByName.get(name);
 if(!row||kit.skills.magic+kit.boosts.magic<row.level)return null;
 if(row.spell&&!canCast(row.spell,kit.equipment.weapon,manualCastStyle,npc??unrestrictedTarget))return null;
 const totals=inventoryRunes(kit),remaining={...row.runes},payment={};
 for(const rune of Object.keys(remaining))if(staffRune(kit,rune))remaining[rune]=0;
 function spend(rune,amount){
  if(amount<=0)return;
  payment[rune]=(payment[rune]??0)+amount;
  totals[rune]-=amount;
 }
 for(const [rune,[a,b]] of Object.entries(combinationRunes)){
  const both=Math.min(remaining[a]??0,remaining[b]??0,totals[rune]??0);
  if(!both)continue;
  spend(rune,both);remaining[a]-=both;remaining[b]-=both;
 }
 for(const rune of Object.keys(remaining)){
  const used=Math.min(remaining[rune],totals[rune]??0);
  spend(rune,used);remaining[rune]-=used;
 }
 const missing=Object.entries(remaining).filter(([,amount])=>amount>0);
 for(const [rune,count] of missing){
  let need=count;
  for(const [combo,provides] of Object.entries(combinationRunes)){
   if(!need||!provides.includes(rune))continue;
   const used=Math.min(need,totals[combo]??0);
   spend(combo,used);need-=used;
  }
  if(need)return null;
 }
 return payment;
}

export function spellAvailable(kit,name,npc){
 return spellPayment(kit,name,npc)!==null;
}
export function inventoryRunes(kit){
 const totals={};
 for(const entry of kit.inventory)if(entry?.kind==='rune')totals[entry.name]=(totals[entry.name]??0)+entry.quantity;
 return totals;
}
function staffRune(kit,rune){
 const name=kit.equipment.weapon?.name?.toLowerCase()??'';
 const element=rune.toLowerCase();
 if(name==='staff of '+element||name.startsWith(element+' battlestaff')||name.startsWith('mystic '+element+' staff'))return true;
 return Object.entries(combinationRunes).some(([combo,elements])=>elements.includes(rune)&&
  (name.startsWith(combo.toLowerCase()+' battlestaff')||name.startsWith('mystic '+combo.toLowerCase()+' staff')));
}
export function useRunes(kit,name,npc){
 const payment=spellPayment(kit,name,npc);
 if(!payment)return false;
 for(const [rune,count] of Object.entries(payment)){
  let remaining=count;
  for(let index=0;remaining&&index<kit.inventory.length;index++){
   const entry=kit.inventory[index];
   if(entry?.kind!=='rune'||entry.name!==rune)continue;
   const used=Math.min(entry.quantity,remaining);
   remaining-=used;
   kit.inventory[index]=entry.quantity===used?null:{...entry,quantity:entry.quantity-used};
  }
 }
 return true;
}

function styles(kit){
 const rows=gear.getCombatStylesForCategory(kit.equipment.weapon?.category??gear.EquipmentCategory.NONE);
 return rows?.length?rows:gear.getCombatStylesForCategory(gear.EquipmentCategory.NONE);
}
export function selectedStyle(kit){return styles(kit)[kit.style]??styles(kit)[0];}
export function kitStyles(kit){return styles(kit);}
export function specialCost(kit){
 const weapon=kit.equipment.weapon;
 if(!weapon||/^Dragon (?:harpoon|axe|pickaxe)\b/i.test(weapon.name))return null;
 const explicit=explicitSpecialCost(kit);
 if(weaponName(weapon)==='Soulreaper axe'||explicit!==null)return explicit;
 const key=`${weapon.id}:${weapon.name}`;
 if(SPECIAL_CACHE.has(key))return SPECIAL_CACHE.get(key);
 const player=gear.createEmptyPlayer(),target=structuredClone(gear.getMonsters().find(npc=>npc.id===5779));
 target.inputs=gear.createMonsterInputs(target.id);
 player.skills={...kit.skills};player.equipment={...kit.equipment};player.prayers=kit.prayers.map(Number);player.style=selectedStyle(kit);
 Object.assign(player,gear.calculateEquipmentBonusesFromGear(player,target));
 const cost=new gear.PlayerVsNPCCalc(player,target).getSpecCost();
 const result=Number.isFinite(cost)&&cost>0?(cost<1?cost*100:cost):SPECIAL_COSTS[weapon.name]??null;
 SPECIAL_CACHE.set(key,result);
 return result;
}

export function npcAttackRoll(attacker,attackStyle){
 const skill=attackStyle==='magic'?'magic':attackStyle==='ranged'?'ranged':'atk';
 const attackBonus=Number(attacker.offensive?.[skill]??0);
 return Math.max(0,Math.floor((attacker.skills?.[skill]??0)+9)*(attackBonus+64));
}

export function playerDefenceRoll(attacker,kit,attackStyle){
 if(!kit)return 0;
 const active=(kit.prayers??[]).map(id=>gear.PrayerMap[Number(id)]).filter(Boolean);
 const defenceFactor=Math.max(100,...active.map(prayer=>prayer.factorDefence?.[0]??100));
 const magicFactor=Math.max(defenceFactor,...active.map(prayer=>prayer.factorDefenceMagic?.[0]??100));
 const defLevel=Math.max(1,Math.floor(kit.skills.def+(kit.boosts.def??0)));
 const magicLevel=Math.max(1,Math.floor(kit.skills.magic+(kit.boosts.magic??0)));
 const stance=selectedStyle(kit).stance;
 const stanceBonus=stance==='Defensive'?3:stance==='Controlled'?1:0;
 const stat=attackStyle==='magic'?'magic':attackStyle==='ranged'?'ranged':(['stab','slash','crush'].includes(attacker.style)?attacker.style:'crush');
 const equipmentBonus=Object.values(kit.equipment).reduce((sum,item)=>sum+Number(item?.defensive?.[stat]??0),0);
 let effective;
 if(attackStyle==='magic')effective=Math.floor(Math.floor(defLevel*.7+magicLevel*.3)*magicFactor/100);
 else effective=Math.floor(defLevel*defenceFactor/100)+stanceBonus;
 return Math.max(0,(effective+9)*(equipmentBonus+64));
}

export function incomingHitChance(attacker,kit,attackStyle){
 if(!kit)return 1;
 const attackRoll=npcAttackRoll(attacker,attackStyle),defenceRoll=playerDefenceRoll(attacker,kit,attackStyle);
 return attackRoll>defenceRoll?1-(defenceRoll+2)/(2*(attackRoll+1)):attackRoll/(2*(defenceRoll+1));
}

export function npcAttack(attacker,kit,attackStyle,random){
 const scale=attackStyle==='melee'&&attacker.baseStrength?Math.max(1,attacker.skills.str)/attacker.baseStrength:1;
 const maximum=Math.max(0,Math.floor((Number(attacker.maxHit??attacker.max_hit)||0)*scale));
 if(!kit)return {hit:true,damage:Math.floor(random()*(maximum+1))};
 const attackRoll=npcAttackRoll(attacker,attackStyle);
 const attack=Math.floor(random()*(attackRoll+1));
 const defenceRoll=playerDefenceRoll(attacker,kit,attackStyle);
 const defence=Math.floor(random()*(defenceRoll+1));
 const hit=attack>defence;
 return {hit,damage:hit?Math.floor(random()*(maximum+1)):0};
}
export function npcDamage(attacker,kit,attackStyle,random){return npcAttack(attacker,kit,attackStyle,random).damage;}

export function buildFor(kit,npc,hp,spellName=null,special=false){
 const player=gear.createEmptyPlayer();
 player.skills={...kit.skills};player.boosts={...kit.boosts};player.equipment={...kit.equipment};player.prayers=kit.prayers.map(Number);
 player.buffs.onSlayerTask=false;player.buffs.kandarinDiary=false;player.buffs.soulreaperStacks=kit.soulreaperStacks??0;
 player.buffs.chargeSpell=!!kit.chargeUntil;player.buffs.markOfDarknessSpell=!!kit.markUntil;
 const chosen=spellName??(selectedStyle(kit).type==='magic'?kit.preferredSpell:null);
 player.spell=SPELL_NAMES.get(chosen)??null;
 player.style=spellName?manualCastStyle:selectedStyle(kit);
 const target=structuredClone(npc);target.inputs=gear.createMonsterInputs(target.id);target.inputs.monsterCurrentHp=hp;
 Object.assign(player,gear.calculateEquipmentBonusesFromGear(player,target));
 const calc=new gear.PlayerVsNPCCalc(player,target,{usingSpecialAttack:special});
 const distribution=calc.getDistribution();
 return {name:player.equipment.weapon?.name??'Unarmed',level:player.skills.hp,prayerLevel:player.skills.prayer,
  speed:calc.getAttackSpeed(),dps:calc.getDps(),max:calc.getMax(),hist:distribution.asHistogram(),accuracy:calc.getHitChance(),outcomes:special||chosen?distribution.zipped.hits:null,
  bonuses:player.bonuses,offensive:player.offensive,defensive:player.defensive,style:player.style.type,
  ammoReady:player.style.type!=='ranged'||gear.ammoApplicability(player.equipment.weapon?.id,player.equipment.ammo?.id)!==2};
}

function prayerFactors(prayer){
 return ['factorAccuracy','factorStrength','factorDefence','factorDefenceMagic','magicDamageBonus'].filter(key=>prayer[key]!==undefined);
}

export function supplyRecovery(entry,skills){
 const effect=entry?.kind==='supply'&&CONSUMABLES[entry.name];
 if(!effect)return {};
 if(effect.heal)return {hp:typeof effect.heal==='function'?effect.heal(skills.hp):effect.heal,overheal:!!effect.overheal};
 if(effect.brew)return {hp:Math.floor(skills.hp*.15)+2,overheal:true};
 if(effect.prayer)return {prayer:effect.prayer+Math.floor(skills.prayer/4)};
 return {};
}

export function kitCommand(state,cmd,sounds){
 const kit=state.kit,p=state.player;
 if(!kit)return false;
 switch(cmd.type){
 case 'inventory-swap':
  if(swapInventory(kit.inventory,cmd.from,cmd.to))kit.version++;
  return true;
 case 'equip':{
  const entry=kit.inventory[cmd.index];
  if(entry?.kind!=='gear'||(cmd.entry&&cmd.entry!==entry))return true;
  const {item}=entry;
  const conflictingSlot=item.slot==='weapon'&&item.isTwoHanded?'shield':item.slot==='shield'&&kit.equipment.weapon?.isTwoHanded?'weapon':null;
  const other=conflictingSlot&&kit.equipment[conflictingSlot];
  const old=kit.equipment[item.slot];
  const empty=kit.inventory.findIndex(slot=>!slot);
  if(old&&other&&empty===-1&&kit.inventory.length>=28)return true;
  const oldCategory=kit.equipment.weapon?.category??gear.EquipmentCategory.NONE;
  kit.equipment[item.slot]=item;
  kit.inventory[cmd.index]=old?{kind:'gear',item:old}:other?{kind:'gear',item:other}:null;
  if(other){kit.equipment[conflictingSlot]=null;if(old)kit.inventory[empty===-1?kit.inventory.length:empty]={kind:'gear',item:other};}
  if(item.slot==='weapon'||conflictingSlot==='weapon'){
   kit.styleMemory[oldCategory]=kit.style;
   kit.style=kit.styleMemory[kit.equipment.weapon?.category??gear.EquipmentCategory.NONE]??0;
   kit.preferredSpell=null;kit.armed=false;
  }
  kit.version++;
  sounds?.push(equipmentSound(item));
  return true;
 }
 case 'style':if(styles(kit)[cmd.index]){kit.style=cmd.index;kit.version++;}return true;
 case 'special':{
  const cost=specialCost(kit);
  if(cost===null||kit.special<cost)return true;
  if(!useInstantSpecial(state,cost,sounds)){
   kit.armed=!kit.armed;
   if(kit.armed&&weaponName(kit.equipment.weapon)==='Granite maul'&&state.attack)p.next=state.tick;
  }
  return true;
 }
 case 'autocast':{
  const style=styles(kit)[cmd.index];
  const spell=gear.spells.find(row=>row.name===cmd.name);
  if(/autocast/i.test(style?.stance??'')&&canCast(spell,kit.equipment.weapon,style,cmd.monster)&&spellAvailable(kit,cmd.name)){
   kit.preferredSpell=cmd.name;
   kit.selectedSpell=kit.casting=null;
   kit.style=cmd.index;
   kit.version++;
  }
  return true;
 }
 case 'selectSpell':
  if(selfSpells.has(cmd.name))castSelfSpell(state,cmd.name,useRunes,sounds);
  else if(spellAvailable(kit,cmd.name))kit.selectedSpell=kit.selectedSpell===cmd.name?null:cmd.name;
  return true;
 case 'prayer':{
  const prayer=prayerInfo.get(cmd.id);
  if(!prayer||p.prayer<=0||kit.skills.prayer<prayer.level)return true;
  const wasActive=kit.protect===prayer.id||kit.prayers.includes(prayer.id);
  if(['magic','ranged','melee'].includes(prayer.id)){
   kit.protect=kit.protect===prayer.id?null:prayer.id;
   if(kit.protect)kit.prayerOn[prayer.id]=state.tick;
  }
  else if(kit.prayers.includes(prayer.id))kit.prayers=kit.prayers.filter(id=>id!==prayer.id);
  else{
   const factors=prayerFactors(prayer);
   kit.prayers=kit.prayers.filter(id=>{
    const active=prayerInfo.get(id);
    if(active.combatStyle&&prayer.combatStyle&&active.combatStyle!==prayer.combatStyle)return false;
    return !prayerFactors(active).some(key=>factors.includes(key));
   });
   kit.prayers.push(prayer.id);
   kit.prayerOn[prayer.id]=state.tick;
  }
  kit.version++;
  sounds?.push(wasActive?'prayer-off':prayerSound(prayer));
  return true;
 }
 case 'supply':{
  const entry=kit.inventory[cmd.index];
  if(entry?.kind!=='supply'||(cmd.entry&&cmd.entry!==entry))return true;
  const effect=CONSUMABLES[entry.name];
  if(effect.heal){
   const ready=effect.combo?'comboReady':'foodReady';
   if(state.tick<kit[ready])return true;
   kit[ready]=state.tick+3;
   if(effect.combo)kit.foodReady=Math.max(kit.foodReady,state.tick+3);
   const {hp:heal}=supplyRecovery(entry,kit.skills);
   const max=kit.skills.hp+(effect.overheal?heal:0);
   if(p.hp<max)p.hp=Math.min(max,p.hp+heal);
   p.next=Math.max(p.next,state.tick)+(effect.combo?2:3);
  }else{
   if(state.tick<kit.potionReady)return true;
   kit.potionReady=state.tick+3;
   if(effect.prayer){
    p.prayer=Math.min(kit.skills.prayer,p.prayer+supplyRecovery(entry,kit.skills).prayer);
    if(effect.restore)for(const skill of Object.keys(kit.boosts))if(skill!=='hp'&&kit.boosts[skill]<0){
     kit.boosts[skill]=Math.min(0,kit.boosts[skill]+8+Math.floor(kit.skills[skill]/4));
    }
   }else if(effect.brew){
    const {hp:heal}=supplyRecovery(entry,kit.skills);
    p.hp=Math.max(p.hp,Math.min(kit.skills.hp+heal,p.hp+heal));
    kit.boosts.def=Math.max(kit.boosts.def,Math.floor(kit.skills.def*.2)+2);
    for(const skill of ['atk','str','ranged','magic']){
     const current=kit.skills[skill]+kit.boosts[skill];
     kit.boosts[skill]=Math.max(0,current-Math.floor(current*.1)-2)-kit.skills[skill];
    }
   }else if(effect.stamina){
    kit.runEnergy=Math.min(10000,kit.runEnergy+2000);kit.staminaUntil=state.tick+200;
   }
   else if(effect.antifire)kit.antifire={strength:effect.antifire,until:state.tick+300};
   else if(effect.antivenom){kit.antivenomUntil=state.tick+effect.antivenom;kit.venom=null;kit.poison=null;}
   else for(const [skill,[factor,base]] of Object.entries(effect.boosts))kit.boosts[skill]=Math.floor(kit.skills[skill]*factor)+base;
  }
  if(--entry.doses===0)kit.inventory[cmd.index]=null;
  kit.version++;
  sounds?.push(effect.heal?'eat':'drink');
  return true;
 }
 default:return false;
 }
}

export function advanceKit(state){
 const {kit,player}=state;
 if(!kit)return;
 expiresSoulStack(state);
 for(const key of ['chargeUntil','markUntil','wardUntil','deathChargeUntil'])if(kit[key]&&kit[key]<=state.tick){kit[key]=0;kit.version++;}
 if(kit.special<100&&++kit.specialClock>=(kit.equipment.ring?.name==='Lightbearer'?25:50)){
  kit.specialClock=0;kit.special=Math.min(100,kit.special+10);
 }
 if(state.tick%100===0){
  let changed=false;
  for(const skill of Object.keys(kit.boosts))if(kit.boosts[skill]){kit.boosts[skill]-=Math.sign(kit.boosts[skill]);changed=true;}
  if(changed)kit.version++;
 }
 const drain=[...kit.prayers,kit.protect].reduce((sum,id)=>sum+(id&&kit.prayerOn[id]!==state.tick?prayerInfo.get(id).drainRate:0),0);
 kit.drain+=drain;
 const threshold=60+2*(state.build.bonuses?.prayer??0);
 while(kit.drain>=threshold&&player.prayer>0){
  kit.drain-=threshold;
  player.prayer--;
 }
 clearDepletedPrayers(state);
}

export function clearDepletedPrayers(state){
 const {kit,player}=state;
 if(player.prayer>0)return false;
 player.protect=false;
 if(!kit||(!kit.protect&&!kit.prayers.length))return false;
 kit.protect=null;
 kit.prayers=[];
 kit.prayerOn={};
 kit.drain=0;
 kit.version++;
 return true;
}

export function advanceRun(state,ran){
 const {kit,player}=state;
 if(!kit)return;
 if(ran){
  const weight=Object.values(kit.equipment).reduce((sum,item)=>sum+(Number(item?.weight)||0),0)+
   kit.inventory.reduce((sum,entry)=>sum+(Number(entry?.item?.weight??ITEM_NAMES.get(entry?.name)?.weight)||0),0);
  const drain=(60+67*Math.max(0,Math.min(64,weight))/64)*(1-kit.skills.agility/300);
  kit.runEnergy=Math.max(0,kit.runEnergy-Math.floor(drain*(state.tick<kit.staminaUntil ? .3 : 1)));
  if(kit.runEnergy===0)player.run=false;
 }else kit.runEnergy=Math.min(10000,kit.runEnergy+Math.floor(kit.skills.agility/10)+15);
}
