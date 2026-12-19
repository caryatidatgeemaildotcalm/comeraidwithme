import {applyDrain,encounterRules} from '../gear-planner/special-attack-model.mjs';

const animations={
 'Dragon dagger':'puncture','Dragon longsword':'cleave','Dragon warhammer':'warhammer',
 'Dragon claws':'claws','Elder maul':'elder-maul','Toxic blowpipe':'blowpipe',
 'Abyssal dagger':'abyssal-dagger','Voidwaker':'voidwaker',
 'Burning claws':'burning-claws','Scorching bow':'scorching-bow','Emberlight':'emberlight',
 'Dragon scimitar':'scimitar','Dragon sword':'dragon-sword','Dragon halberd':'dragon-halberd','Crystal halberd':'crystal-halberd',
 'Dragon battleaxe':'rampage','Granite maul':'quick-smash','Abyssal whip':'whip','Abyssal tentacle':'whip',
 'Eldritch Nightmare staff':'eldritch','Volatile Nightmare staff':'volatile',
 'Magic shortbow':'snapshot','Magic shortbow (i)':'snapshot','Arkan blade':'arkan','Eye of Ayak':'ayak',
 'Abyssal bludgeon':'bludgeon','Heavy ballista':'ballista','Light ballista':'ballista','Tonalztics of Ralos':'ralos',
 'Webweaver bow':'webweaver','Dragon knife':'knife','Saradomin sword':'saradomin-sword',
 "Saradomin's blessed sword":'blessed-sword',
 'Armadyl godsword':'armadyl','Bandos godsword':'bandos','Saradomin godsword':'saradomin','Zamorak godsword':'zamorak',
};
const audio={
 puncture:'special-puncture',cleave:'special-cleave',warhammer:'special-shatter',
 claws:'attack-claws-special',armadyl:'special-godsword',bandos:'special-godsword',
 saradomin:'special-godsword',zamorak:'special-godsword',
 'burning-claws':'special-burning-claws',emberlight:'special-emberlight',
 'quick-smash':'special-quick-smash',snapshot:'special-snapshot',rampage:'special-rampage',
 arkan:'special-arkan','scorching-bow':'special-scorching-bow',
};
export const weaponName=weapon=>weapon?.name.replace(/\s*\((?:p\+{0,2}|or|cr|Deadman)\)$/,'');
export const specialAnimation=weapon=>animations[weaponName(weapon)]??null;
export const specialSound=weapon=>audio[specialAnimation(weapon)]??null;

export function effectiveNpc(full,unit){
 return unit.specialStats?{...full,skills:{...full.skills,...unit.specialStats.skills},baseStrength:full.skills.str,defensive:{...full.defensive,magic:unit.specialStats.magicDef}}:full;
}

const instantCosts={'Dragon battleaxe':100,Excalibur:100};
export function explicitSpecialCost(kit){
 const weapon=kit.equipment.weapon,name=weaponName(weapon);
 if(name==='Soulreaper axe')return kit.soulreaperStacks?0:null;
 if(name==='Granite maul')return /ornate/i.test(weapon.version??'')||weapon.id===24225?50:60;
 return instantCosts[name]??({Arclight:50,Darklight:50,Emberlight:50,'Burning claws':35,
  'Bone dagger':75,'Dorgeshuun crossbow':75,'Seercull':100,'Ancient mace':100,'Armadyl crossbow':50})[name]??null;
}

export function useInstantSpecial(state,cost,sounds){
 const {kit}=state,weapon=kit.equipment.weapon,name=weaponName(weapon);
 if(!Object.hasOwn(instantCosts,name))return false;
 if(name==='Dragon battleaxe'){
  let drained=0;
  for(const skill of ['atk','def','ranged','magic']){
   const amount=Math.floor(Math.max(1,kit.skills[skill]+kit.boosts[skill])*.1);
   kit.boosts[skill]-=amount;drained+=amount;
  }
  kit.boosts.str=Math.max(kit.boosts.str,10+Math.floor(drained/4));
 }else kit.boosts.def=Math.max(kit.boosts.def,8);
 kit.special-=cost;
 kit.armed=false;
 kit.version++;
 kit.animationCue=specialAnimation(weapon);
 const cue=specialSound(weapon);
 if(cue)sounds?.push(cue);
 return true;
}

export function expiresSoulStack(state){
 const {kit,player,tick}=state;
 if(!kit.soulreaperStacks||tick<(kit.soulreaperDecay??0))return;
 kit.soulreaperStacks--;
 kit.soulreaperDecay=tick+50;
 player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+8));
}
export function trackSoulreaper(state,special){
 const {kit,player,tick}=state;
 if(weaponName(kit.equipment.weapon)!=='Soulreaper axe')return;
 if(special){
  player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+8*(kit.soulreaperStacks??0)));
  kit.soulreaperStacks=0;
 }else if((kit.soulreaperStacks??0)<5&&player.hp>8){
  player.hp-=8;kit.soulreaperStacks=(kit.soulreaperStacks??0)+1;
 }
 kit.soulreaperDecay=tick+50;
}

function addBurn(unit,tick,amount,delay=4){
 const stacks=unit.burns??=[];
 if(stacks.length<5){stacks.push({tick:tick+delay,remaining:amount});unit.burns=stacks;}
}
export function applyCombatSpecial(state,unit,npc,hit,splats,random){
 const {kit,player,tick}=state,weapon=kit.equipment.weapon;
 const name=weaponName(weapon);
 const accurate=splats?.some(splat=>splat.accurate)??hit>0;
 if(name==='Scorching bow'&&npc.attributes?.includes('demon')){
  unit.boundUntil=Math.max(unit.boundUntil??0,tick+20);
  addBurn(unit,tick,5);
 }
 if(!accurate)return;
 if(name==='Saradomin godsword'){
  player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+Math.max(10,Math.floor(hit/2))));
  player.prayer=Math.max(player.prayer,Math.min(kit.skills.prayer,player.prayer+Math.max(5,Math.floor(hit/4))));
 }
 if(name==='Toxic blowpipe'||name==='Blazing blowpipe')player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+Math.floor(hit/2)));
 if(name==='Eldritch Nightmare staff'||name==='Ancient mace'){
  const restore=name==='Ancient mace'?hit:Math.floor(hit/2);
  const cap=name==='Ancient mace'?kit.skills.prayer+hit:120;
  player.prayer=Math.max(player.prayer,Math.min(cap,player.prayer+restore));
 }
 if(name==='Ancient godsword'&&unit.hp)(unit.sacrifices??=[]).push(tick+8);
 if(name==='Zamorak godsword')unit.boundUntil=Math.max(unit.boundUntil??0,tick+32);
 if(name==='Arkan blade'&&npc.immunities?.burn!=='Immune')addBurn(unit,tick,10);
 if(name==='Burning claws'&&splats?.length===3&&npc.immunities?.burn!=='Immune'){
  const [first,second,third]=splats.map(splat=>splat.damage);
  const chance=first<=1&&second<=1?.45:third<first?.30:.15;
  splats.forEach((_,i)=>{if(random(state)<chance)addBurn(unit,tick,10,4+i);});
 }

 const old=unit.specialStats;
 const stats={...npc.skills,...old?.skills,magicDef:old?.magicDef??npc.defensive?.magic??0};
 if(name==='Seercull')stats.magic=Math.max(0,stats.magic-hit);
 applyDrain(stats,npc,encounterRules(npc,npc),weapon,{accuracy:1,damage:hit,positive:Number(hit>0),
  hitProbabilities:splats?.map(splat=>Number(splat.damage>0))},!old);
 const {magicDef,...skills}=stats;
 if(magicDef!==(npc.defensive?.magic??0)||Object.keys(npc.skills).some(key=>skills[key]!==npc.skills[key])){
  unit.specialStats={skills,magicDef};
 }
}

export function advanceSpecialDamage(state,unit){
 const {player,kit,tick}=state;
 let damage=0,kind='damage';
 if(unit.burns?.length){
  for(const burn of unit.burns){
   if(tick<burn.tick)continue;
   damage++;
   burn.remaining--;
   burn.tick+=4;
  }
  unit.burns=unit.burns.filter(burn=>burn.remaining);
  if(damage)kind='burn';
 }
 if(unit.sacrifices?.length){
  const distance=Math.max(unit.x-player.x,player.x-unit.x-unit.size+1,unit.y-player.y,player.y-unit.y-unit.size+1);
  const sacrifices=unit.sacrifices.filter(time=>time===tick).length;
  if(distance<5&&sacrifices){
   damage+=25*sacrifices;
   player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+25*sacrifices));
  }
  unit.sacrifices=unit.sacrifices.filter(time=>time>tick);
 }
 return {damage,kind};
}
