import { isStyleAllowed, raidCalcOptions, createRaidCalc, specialEnergyCost } from './raid-model.mjs';
import { isRaidRecommendationStyleAllowed } from './raid-style-policy.mjs';
import { encounterRules, clampMonsterDefence, isToaEncounter, manualDefenceReductions } from './boss-data.mjs';
export { encounterRules };
// Encounter simulator for the OSRS Wiki DPS engine. All attack distributions
// come from the engine where supported. The time/state layer uses expected
// values, not random samples or a claim of exact expected time-to-kill.
const name=x=>String(x?.name||'').toLowerCase().replaceAll('’',"'");
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const finite=(n,f=0)=>Number.isFinite(n)?n:f;
const costTable={
 'dragon dagger':25,'dragon claws':50,'burning claws':35,'crimson kisten':50,
 'dragon halberd':30,'crystal halberd':30,'armadyl crossbow':50,'zaryte crossbow':75,
 "zorya's tome":50,'dragon warhammer':50,'elder maul':50,'bandos godsword':50,
 'accursed sceptre':50,'bone dagger':75,'darklight':50,'arclight':50,'emberlight':50,
 'dorgeshuun crossbow':75,'eye of ayak':50,'tonalztics of ralos':50,'soulreaper axe':0,
};
const drainNames=new Set(['dragon warhammer','elder maul','bandos godsword','accursed sceptre','bone dagger','dorgeshuun crossbow','darklight','arclight','emberlight','eye of ayak','tonalztics of ralos']);
const isSoul=x=>name(x)==='soulreaper axe';
const isZorya=x=>name(x)==="zorya's tome";
const isRondache=x=>name(x)==='rondache';
const isRuby=x=>/^ruby (?:dragon )?bolts \(e\)$/i.test(x?.name||'');
const zeroReductions=x=>Object.fromEntries(Object.entries(x||{}).map(([k,v])=>[k,typeof v==='boolean'?false:0]));
const copy=structuredClone;
function cost(c,w){if(Object.hasOwn(costTable,name(w)))return costTable[name(w)];let n=c.getSpecCost?.();if(Number.isFinite(n)&&n>0)return n<1?n*100:n;return costTable[name(w)]??null}
const customNames=new Set(['armadyl crossbow','bone dagger','dorgeshuun crossbow','darklight','crimson kisten',"zorya's tome"]);
function actualSpec(c,w){if(isSoul(w)||customNames.has(name(w)))return true;
 // getSpecCalc is authoritative, including state/equipment restrictions.
 if(typeof c.getSpecCalc==='function')return !!c.getSpecCalc();
 return Number.isFinite(c.getSpecCost?.())&&c.getSpecCost()>0;
}
export function specialSwitch(e,p,m){
 const s=p.gpSpec||{},q=copy(p);
 q.equipment.weapon=s.weapon||p.equipment.weapon||null;
 q.equipment.shield=q.equipment.weapon?.isTwoHanded?null:(s.shield||p.equipment.shield||null);
 q.equipment.ammo=s.ammo||p.equipment.ammo||null;
 if(/blowpipe/.test(name(q.equipment.weapon))){
  const dart=s.ammo&&/ dart$/.test(name(s.ammo))?s.ammo.id:q.equipment.weapon?.itemVars?.blowpipeDartId||p.equipment.weapon?.itemVars?.blowpipeDartId;
  q.equipment.weapon={...q.equipment.weapon,itemVars:{...q.equipment.weapon.itemVars,blowpipeDartId:dart}};
  q.equipment.ammo=null;
 }
 if(name(q.equipment.weapon)!==name(p.equipment.weapon)||s.weapon){
  const styles=e.getCombatStylesForCategory(q.equipment.weapon?.category||e.EquipmentCategory.NONE)||[];
  const combat=styles.filter(st=>['stab','slash','crush','ranged','magic'].includes(st.type)&&!['Manual Cast','Autocast','Defensive Autocast'].includes(st.stance)&&(!s.singleSpecial||isStyleAllowed(m,st.type)&&isRaidRecommendationStyleAllowed(m,st.type)));
  // Special attack select uses the best compatible accuracy/damage style.
  // Preserve the ordinary selected style when using the ordinary weapon.
  q.spell=null;
  let best=-Infinity;
  for(const st of combat){try{
   if(st.type==='ranged'&&e.ammoApplicability(q.equipment.weapon?.id,q.equipment.ammo?.id)===2)continue;
   q.style=st;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));
   const c=createRaidCalc(e,copy(q),copy(m),{usingSpecialAttack:true,disableMonsterScaling:true});
   const v=c.getDps();if(Number.isFinite(v)&&v>best){best=v;q.gpBestStyle=st;}
  }catch{}}
  q.gpSpecialStyleUnavailable=s.singleSpecial&&!combat.length;
  q.style=q.gpBestStyle||combat[0]||p.style;delete q.gpBestStyle;
 }
 if(isZorya(q.equipment.weapon)||['eye of ayak','accursed sceptre'].includes(name(q.equipment.weapon)))q.spell=null;
 Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));
 return q;
}
// Expected stat changes. Values remain fractional until passed to the engine;
// probability is applied AFTER clamping the successful-hit drain to the floor.
export function applyDrain(state,full,rules,weapon,hit,first){
 const n=name(weapon),d=Math.max(0,hit.damage),a=clamp(hit.accuracy,0,1);
 const reduce=(key,amount,prob=1,floor=0)=>{
  state[key]-=Math.max(0,Math.min(state[key]-floor,amount))*clamp(prob,0,1);
 };
 const def=(amount,prob=1)=>reduce('def',amount,prob,rules.floor);
 const dmgChance=clamp(hit.positive??a,0,1),conditional=dmgChance?d/dmgChance:0;
 let outcomes=hit.damageOutcomes?.length?hit.damageOutcomes:[{probability:dmgChance,damage:conditional}];
 if(n==='bandos godsword'&&/^tekton$/i.test(full.name||'')){const sum=outcomes.reduce((a,h)=>a+h.probability,0);outcomes=outcomes.map(h=>({...h,damage:Math.max(10,h.damage)}));if(sum<1)outcomes.push({probability:1-sum,damage:10});}
 const damageDrain=(k,floor=0)=>{state[k]-=outcomes.reduce((sum,h)=>sum+h.probability*Math.min(Math.max(0,state[k]-floor),Math.max(0,h.damage)),0)};
 if(n==='dragon warhammer')def(Math.floor(state.def*.30),dmgChance);
 else if(n==='elder maul')def(Math.floor(state.def*.35),a);
 else if(n==='bandos godsword'){
  if(rules.floor>0){damageDrain('def',rules.floor)}
  else{
   const order=['def','str','prayer','atk','magic','ranged'],deltas=Object.fromEntries(order.map(k=>[k,0]));
   for(const h of outcomes){let remaining=h.damage;for(const k of order){const amount=Math.min(Math.max(0,state[k]||0),remaining);deltas[k]+=amount*h.probability;remaining-=amount;}}
   for(const k of order)state[k]=Math.max(0,(state[k]||0)-deltas[k]);
  }
 }else if(n==='bone dagger'||n==='dorgeshuun crossbow'){
  if(state.def>=full.skills.def-1e-6)damageDrain('def',rules.floor);
 }else if(n==='accursed sceptre'){
  def(Math.max(0,state.def-Math.ceil(full.skills.def*.85)),a);
  reduce('magic',Math.max(0,state.magic-Math.ceil(full.skills.magic*.85)),a);
 }else if(['darklight','arclight','emberlight'].includes(n)){
  const demon=(full.attributes||[]).some(x=>String(x).toLowerCase().includes('demon'));
  const frac=demon?(n==='emberlight'?.15:.10):.05;
  for(const k of ['def','atk','str'])reduce(k,Math.floor(full.skills[k]*frac)+1,a,k==='def'?rules.floor:0);
 }else if(n==='tonalztics of ralos'){
  const per=Math.floor(state.magic*.125);
  // Each successful damaging hit drains; second charge is independent.
  const hits=hit.hitProbabilities||(/charged/i.test(weapon.version||'')&&!/uncharged/i.test(weapon.version||'')?[dmgChance,dmgChance]:[dmgChance]);
  if(hit.ralosSecond){
   const {p1,p2,pAfter}=hit.ralosSecond,first=Math.min(per,Math.max(0,state.def-rules.floor)),secondAfter=Math.min(per,Math.max(0,state.def-rules.floor-first));
   state.def-=p1*first+(1-p1)*p2*first+p1*pAfter*secondAfter;
  }else for(const prob of hits)def(per,prob);
 }else if(n==='eye of ayak'){
  if(state.magicDef>0&&![16659,16660].includes(full.id))damageDrain('magicDef');
 }
 return state;
}
function rollChance(atk,def){atk=Math.max(0,atk);def=Math.max(0,def);return atk>def?1-(def+2)/(2*(atk+1)):atk/(2*(def+1));}
const choose4=[1,4,6,4,1];
// Distribution extraction gives actual hit, miss and positive damage probabilities
// when the engine exposes weighted hits; older engines use expected hit chance.
function distributionStats(c){
 const dist=c.getDistribution?.(),expected=dist?.getExpectedDamage?.(),damage=Number.isFinite(expected)?expected:finite(c.getDps())*Math.max(1,finite(c.getExpectedAttackSpeed?.(),finite(c.getAttackSpeed?.(),4)))*.6;
 const accuracy=clamp(finite(c.getDisplayHitChance?.(),finite(c.getHitChance?.())),0,1);
 let positive=accuracy,hitProbabilities=null,hitDamages=null,damageOutcomes=null;
 // HitDistribution.hits contains WeightedHit {probability,hitsplats}.
 const hits=dist?.dists||dist?.hits||dist?.distributions;
 if(Array.isArray(hits)&&hits.length&&hits.every(h=>Array.isArray(h.hits))){
  const probs=hits.map(h=>h.hits.reduce((sum,w)=>sum+(w.hitsplats?.some(s=>s.damage>0)?finite(w.probability):0),0));
  if(probs.every(x=>x>=0&&x<=1.000001)){hitProbabilities=probs;hitDamages=hits.map(h=>finite(h.expectedHit?.(),damage/hits.length));positive=1-probs.reduce((a,b)=>a*(1-b),1);
   if(hits.length===1&&hits[0].hits.every(w=>Number.isFinite(w.probability)&&Array.isArray(w.hitsplats)))damageOutcomes=hits[0].hits.map(w=>({probability:w.probability,damage:w.hitsplats.reduce((n,h)=>n+Math.max(0,h.damage||0),0)}));}
 } else if(dist?.zipped?.hits?.length){
  const w=dist.zipped.hits;if(w[0]?.hitsplats&&Number.isFinite(w[0]?.probability))positive=w.reduce((sum,x)=>sum+(x.hitsplats.some(s=>s.damage>0)?x.probability:0),0);
 }
 const speed=Math.max(.01,finite(c.getExpectedAttackSpeed?.(),finite(c.getAttackSpeed?.(),4)));
 const dot=Math.max(0,finite(c.getDoTExpected?.(),0));
 return {damage,accuracy,positive,max:finite(c.getMax?.(),0),speed,dot,hitProbabilities,hitDamages,damageOutcomes};
}
function customHit(c,weapon,stacks=0){
 const n=name(weapon),normal=distributionStats(c),max=normal.max;
 if(typeof c.getMaxAttackRoll!=='function'||typeof c.getNPCDefenceRoll!=='function')return null;
 const atk=c.getMaxAttackRoll(),def=c.getNPCDefenceRoll();
 if(n==='crimson kisten'){
  const a=rollChance(atk,def);let dmg=0;
  for(let i=1;i<=4;i++){const chance=choose4[i]*a**i*(1-a)**(4-i),min=Math.floor(max*(.7+.2*(i-1))),hi=Math.floor(max*(1.1+.2*(i-1)));dmg+=chance*(min+hi)/2}
  return {...normal,damage:dmg,accuracy:1-(1-a)**4,positive:1-(1-a)**4,max:Math.floor(max*1.7),dot:0};
 }
 if(n==="zorya's tome"){const a=rollChance(Math.floor(atk*2.5),def),hi=Math.floor(max*1.6);return {...normal,accuracy:a,positive:a,damage:a*(hi+1)/2,max:hi,dot:0,speed:3}}
 return null;
}
function normalMetrics(c,withTtk,dpsOnly=false){
 const dps=c.getDps();if(dpsOnly)return {dps};let ttk=null;
 if(withTtk&&dps>0)try{const t=c.getTtk?.();if(Number.isFinite(t)&&t>0)ttk=t}catch{}
 return {dps,accuracy:100*c.getDisplayHitChance(),max:c.getMax(),ttk};
}
// Do not repeatedly use the expensive exact engine TTK DP while scoring gear.
export function encounterMetrics(e,p,m,{fast=false,withTtk=true,dpsOnly=false}={}){
 if(m.gpUnavailable)return {dps:null,accuracy:null,max:null,ttk:null};
 if(!isStyleAllowed(m,p.style?.type)||name(p.equipment?.weapon)==='dawnbringer'&&!(/verzik vitur/i.test(m.name)&&/phase 1/i.test(m.version)))return {dps:0,accuracy:0,max:0,ttk:Infinity};
 let baseCalc=createRaidCalc(e,copy(p),copy(m),raidCalcOptions(p,m));
 const s=p.gpSpec||{},notes=[],preDrained=Object.values(m.inputs?.defenceReductions||{}).some(Boolean);
 if(!s.enabled&&!preDrained)return normalMetrics(baseCalc,withTtk,dpsOnly);
 const fallback=msg=>({...normalMetrics(baseCalc,withTtk,dpsOnly),spec:{name:'None',uses:0,notes:[msg]}});
 if(!baseCalc.monster?.skills)return s.enabled?fallback('Installed engine must expose scaled monster stats for special-attack simulation. Normal DPS shown.'):normalMetrics(baseCalc,withTtk,dpsOnly);
 const fullInput=copy(m);fullInput.inputs={...fullInput.inputs,defenceReductions:zeroReductions(fullInput.inputs?.defenceReductions)};
 const full=copy(preDrained?createRaidCalc(e,copy(p),fullInput).monster||baseCalc.monster:baseCalc.monster);
 const rules=encounterRules(m,full,s);
 const adjusted=preDrained&&isToaEncounter(m)?manualDefenceReductions(full,m.inputs.defenceReductions,rules):clampMonsterDefence(baseCalc.monster,rules),scaled=copy(adjusted);
 if(adjusted!==baseCalc.monster){scaled.inputs={...scaled.inputs,defenceReductions:zeroReductions(scaled.inputs?.defenceReductions)};baseCalc=createRaidCalc(e,copy(p),copy(scaled),raidCalcOptions(p,scaled,{disableMonsterScaling:true}));}
 if(!s.enabled)return normalMetrics(baseCalc,withTtk,dpsOnly);
 const hp0=finite(scaled.skills.hp),startHp=clamp(finite(scaled.inputs?.monsterCurrentHp,hp0)||hp0,0,hp0);
 const stopHp=clamp(finite(scaled.gpStopHp),0,startHp);
 if(!(startHp>stopHp))return fallback('Monster HP is unavailable or phase is already complete.');
 const keys=['def','magic','atk','str','ranged','prayer'];
 const state=Object.fromEntries(keys.map(k=>[k,finite(scaled.skills[k],0)]));state.magicDef=finite(scaled.defensive?.magic,0);
 const q=specialSwitch(e,p,scaled),weapon=q.equipment.weapon;
 const supported=!q.gpSpecialStyleUnavailable&&!(s.singleSpecial&&s.shield&&!s.weapon)&&actualSpec(createRaidCalc(e,copy(q),copy(scaled),{disableMonsterScaling:true}),weapon);
 let kind=supported?name(weapon):null;
 // Explicit weapon is respected; fallback to off-hand if no weapon special.
 // Shield Bash has its own charge bar. It can be used independently of the
 // main-hand special, including between two-handed weapon switches.
 const rondacheItem=!s.singleSpecial&&isRondache(p.equipment.shield)?p.equipment.shield:isRondache(s.shield)?s.shield:null;
 const rondache=!!rondacheItem&&(!s.singleSpecial||isStyleAllowed(scaled,'crush')&&isRaidRecommendationStyleAllowed(scaled,'crush'));
 const fireShield=!s.singleSpecial&&!kind&&!rondache&&['dragonfire shield','dragonfire ward','ancient wyvern shield'].includes(name(q.equipment.shield))&&/charged/i.test(q.equipment.shield?.version||'')&&!/uncharged/i.test(q.equipment.shield?.version||'');
 if(!kind&&!rondache&&!fireShield)return fallback(s.weapon?'Selected special weapon has no supported special attack. Normal DPS shown.':'No supported main-hand or off-hand special attack. Normal DPS shown.');
 let weaponProblem=null;
 const ordinarySoul=isSoul(p.equipment.weapon);
 if(kind&&/blowpipe/.test(name(weapon))&&!weapon.itemVars?.blowpipeDartId)weaponProblem='Choose a dart in the special ammo slot for the blowpipe.';
 else if(q.style.type==='ranged'&&kind&&e.ammoApplicability(weapon?.id,q.equipment.ammo?.id)===2)weaponProblem='Special ammunition is incompatible with the selected weapon.';
 else if(kind&&isSoul(weapon)&&!ordinarySoul)weaponProblem='Soulreaper special requires five ordinary Soulreaper attacks; equip it as your normal weapon.';
 const specCost=kind?specialEnergyCost(scaled,cost(createRaidCalc(e,copy(q),copy(scaled),{disableMonsterScaling:true}),weapon)):null;
 if(kind&&scaled.gpMechanics?.overlyDraining&&!isSoul(weapon))notes.push('Overly Draining enabled: energy-consuming special attacks cost 100%.');
 if(kind&&!isSoul(weapon)&&!(specCost>0&&specCost<=100))weaponProblem='Special energy cost unavailable in installed engine.';
 if(weaponProblem){if(!rondache)return fallback(weaponProblem+' Normal DPS shown.');notes.push(weaponProblem+' Shield Bash remains enabled.');kind=null;}
 const soul=isSoul(weapon)&&!!kind,zorya=isZorya(weapon)&&!!kind;
 if(!kind&&rondache&&s.weapon&&!weaponProblem)notes.push('Selected special weapon has no supported special attack; Shield Bash remains enabled.');
 if(rules.regenStatus.startsWith('Estimated'))notes.push('Akkha fast stat restoration is estimated at '+rules.regen+' ticks per level; override with verified encounter timing if needed.');
 if(fireShield)notes.push('Shield discharge uses an estimated Defence-to-Magic accuracy roll and assumes available charges; target-specific dragonfire immunity is not fully modeled.');
 if(rondache&&!(Number(s.mitigatedPerMinute)>0))notes.push('Rondache needs a nonzero incoming mitigated damage rate to build charges.');
 if(rondache&&!isRondache(p.equipment.shield))notes.push('Special-slot Rondache: entered mitigated damage must cover only periods when the shield is actually worn; switching is assumed instantaneous.');
 const lightbearer=name(p.equipment.ring)==='lightbearer',regenTicks=lightbearer?25:50;
 const cache=new Map(),hpDependent=/ruby .*bolts \(e\)/i.test(p.equipment.ammo?.name||'')||isRuby(q.equipment.ammo)||/keris partisan of the sun|sunspear/i.test(p.equipment.weapon?.name||'')||/keris partisan of the sun|sunspear/i.test(weapon?.name||'');
 const getTarget=hp=>{const target=copy(scaled);for(const k of keys)target.skills[k]=Math.max(0,Math.round(state[k]));target.defensive={...target.defensive,magic:Math.round(state.magicDef)};target.inputs={...target.inputs,monsterCurrentHp:clamp(Math.ceil(hp),1,hp0),defenceReductions:zeroReductions(target.inputs?.defenceReductions)};return target};
 let approximation=false;
 function getHit(which,hp,stacks,first=false){
  // For ordinary weapons with only ruby bolts, HP above 500 is invariant.
  const ruby=isRuby((which==='normal'?p:q).equipment.ammo),specialHp=/keris partisan of the sun|sunspear/i.test((which==='normal'?p:q).equipment.weapon?.name||'');
  const bin=specialHp?Math.max(1,Math.ceil(hp)):ruby?Math.min(500,Math.max(1,Math.ceil(hp/(fast?25:1))*(fast?25:1))):hp0;
  const rounded=keys.map(k=>Math.round(state[k])).join(',')+','+Math.round(state.magicDef);
  const key=[which,bin,rounded,stacks,first].join('|');if(cache.has(key))return cache.get(key);
  const t=getTarget(bin),r=copy(which==='normal'?p:q);r.buffs.soulreaperStacks=stacks;
  Object.assign(r,e.calculateEquipmentBonusesFromGear(r,t));
  const opts=raidCalcOptions(r,t,{disableMonsterScaling:true,usingSpecialAttack:which!=='normal'});
  if(which==='spec'&&(['bone dagger','dorgeshuun crossbow'].includes(kind)&&first||['dragon warhammer','elder maul'].includes(kind)&&/^tekton$/i.test(t.name)&&state.def>=full.skills.def-1e-6))opts.overrides={...opts.overrides,accuracy:1};
  const c=createRaidCalc(e,r,t,opts);let hit;
  // Zorya/Kisten have explicit fallback for engine versions predating the raids.
  const engineCost=c.getSpecCost?.();
  if(which==='spec'&&['armadyl crossbow','bone dagger','dorgeshuun crossbow','darklight'].includes(kind)&&!(engineCost>0)){
   const basic=createRaidCalc(e,copy(r),copy(t),{disableMonsterScaling:true});
   if(kind==='armadyl crossbow'){
    if(typeof basic.getMaxAttackRoll!=='function')throw Error('Armadyl crossbow needs an engine with attack-roll access.');
    const attackRoll=Math.floor(basic.getMaxAttackRoll()*2),override={disableMonsterScaling:true,overrides:{attackRoll}};
    const b=createRaidCalc(e,copy(r),copy(t),override);hit=distributionStats(b);
    if(/bolts \(e\)$/i.test(r.equipment.ammo?.name||'')){
     const plainName=r.equipment.ammo.name.replace(/ \(e\)$/i,''),plain=e.equipment.find(x=>name(x)===plainName.toLowerCase()&&x.slot==='ammo');
     if(!plain)throw Error('Cannot calculate doubled bolt effect: matching unenchanted bolts missing in engine.');
     const unenchanted=copy(r);unenchanted.equipment.ammo=plain;Object.assign(unenchanted,e.calculateEquipmentBonusesFromGear(unenchanted,t));
     const ordinary=distributionStats(createRaidCalc(e,unenchanted,copy(t),override));
     hit={...hit,damage:Math.max(0,2*hit.damage-ordinary.damage),positive:clamp(2*hit.positive-ordinary.positive,0,1),dot:Math.max(0,2*hit.dot-ordinary.dot)};
    }
   }else{
    const overrides=first&&['bone dagger','dorgeshuun crossbow'].includes(kind)?{accuracy:1}:{};
    if(kind==='darklight'&&typeof basic.getNPCDefenceRoll==='function'){
     const stab=(e.getCombatStylesForCategory(weapon.category)||[]).find(st=>st.type==='stab');
     if(stab){const stabPlayer=copy(r);stabPlayer.style=stab;const stabCalc=createRaidCalc(e,stabPlayer,copy(t),{disableMonsterScaling:true});overrides.defenceRoll=stabCalc.getNPCDefenceRoll();}
    }
    hit=distributionStats(createRaidCalc(e,copy(r),copy(t),{disableMonsterScaling:true,overrides}));
   }
  }else if(which!=='normal'&&(zorya||kind==='crimson kisten')&&!(engineCost>0)){
   const ncalc=createRaidCalc(e,copy(r),copy(t),{disableMonsterScaling:true});hit=customHit(ncalc,weapon);approximation=true;
  }
  hit??=distributionStats(c);
  if(which==='spec'&&kind==='tonalztics of ralos'&&hit.hitProbabilities?.length===2&&hit.hitDamages?.length===2){
   const [p1,p2]=hit.hitProbabilities, [d1,d2]=hit.hitDamages;
   const lowered=copy(t);lowered.skills.def=Math.max(rules.floor,lowered.skills.def-Math.floor(lowered.skills.magic*.125));
   if(lowered.skills.def<t.skills.def){
    const second=distributionStats(createRaidCalc(e,copy(r),lowered,opts));
    const pAfter=second.hitProbabilities?.[1]??p2,dAfter=second.hitDamages?.[1]??d2;
    hit={...hit,damage:d1+(1-p1)*d2+p1*dAfter,hitProbabilities:[p1,(1-p1)*p2+p1*pAfter],ralosSecond:{p1,p2,pAfter}};
   }
  }
  if(which==='zorya')hit={...hit,speed:2+(t.gpMechanics?.verzikStep&&['stab','slash','crush'].includes(r.style?.type)?1/3:0)};
  if(which==='spec'&&kind==='eye of ayak')hit={...hit,speed:t.gpMechanics?.dodgeExplosions?2:5};
  cache.set(key,hit);return hit;
 }
 function simulate(dumpSoul){
  // Reset state for alternate Soulreaper strategy.
  for(const k of keys)state[k]=finite(scaled.skills[k],0);state.magicDef=finite(scaled.defensive?.magic,0);
  let hp=startHp,t=0,energy=clamp(finite(Number(s.startEnergy),100),0,100),uses=0,actions=0,zStates=[1,0,0,0,0,0],zExpiry=0,stacks=0,shieldCharge=clamp(finite(Number(s.startCharge),0),0,20);
  let totalNormalAcc=0,normalCount=0,max=0,specAcc=0,specMax=0,specDamage=0,lastT=0,soulSpecs=0,shields=0,nextShield=0,weaponUses=0,weaponDamage=0,weaponAcc=0,weaponMax=0,rondacheUses=0,rondacheDamage=0,rondacheAcc=0;
  let nextEnergy=regenTicks,nextRegen=rules.regen||Infinity,burns=[];
  const normal0=getHit('normal',hp,0),startDef=state.def;let ending=false;
  while(hp>stopHp+1e-8&&actions<3000&&t<18000){
   while(nextEnergy<=t+1e-8){energy=Math.min(100,energy+10);nextEnergy+=regenTicks}
   while(nextRegen<=t+1e-8){for(const k of keys)state[k]=Math.min(finite(full.skills[k],state[k]),state[k]+1);nextRegen+=rules.regen||Infinity}
   // Delayed burn damage only while the target is still alive.
   for(const b of burns){const elapsed=Math.min(t,b.end)-b.last;if(elapsed>0){hp-=b.damage*elapsed/(b.end-b.start);b.last+=elapsed;}}
   burns=burns.filter(b=>b.last<b.end-1e-8);
   if(hp<=stopHp){ending=true;break;}
   if(fireShield&&t>=nextShield){
    nextShield=t+200;
    const shieldMax=name(q.equipment.shield)==='ancient wyvern shield'?15:25;
    const atk=(finite(p.skills.def)+finite(p.boosts?.def)+8)*64,def=(state.magic+9)*(state.magicDef+64);
    const immune=(full.attributes||[]).some(x=>String(x).toLowerCase()==='dragon');
    const a=immune?0:rollChance(atk,def),d=a*shieldMax/2;hp-=d;uses++;shields++;specDamage+=d;specAcc+=a;specMax=Math.max(specMax,shieldMax);
    if(hp<=stopHp){ending=true;break;}
   }
   if(rondache){
    shieldCharge+=Math.max(0,Number(s.mitigatedPerMinute)||0)*(t-lastT)/100;
    while(shieldCharge>=20&&hp>stopHp){
     shieldCharge-=20;
     const target=getTarget(hp),r=copy(p);r.equipment.weapon=null;r.equipment.shield=rondacheItem;r.equipment.ammo=null;r.spell=null;
     r.style=(e.getCombatStylesForCategory(e.EquipmentCategory.NONE)||[]).find(st=>st.type==='crush')||{name:'Punch',type:'crush',stance:'Accurate'};
     Object.assign(r,e.calculateEquipmentBonusesFromGear(r,target));r.offensive={...r.offensive,crush:finite(r.offensive?.crush)+120};
     const c=createRaidCalc(e,r,target,{disableMonsterScaling:true}),a=clamp(finite(c.getDisplayHitChance()),0,1),d=24*a;
     hp-=d;specDamage+=d;specAcc+=a;specMax=Math.max(specMax,24);uses++;shields++;rondacheUses++;rondacheDamage+=d;rondacheAcc+=a;
    }
    if(hp<=stopHp){ending=true;break;}
   }
   lastT=t;
   let which='normal';
   if(soul&&stacks>=5&&dumpSoul)which='spec';
   else if(kind&&!soul&&energy>=specCost-1e-8)which='spec';
   else if(zorya&&1-zStates[0]>0.00001&&t<zExpiry)which='zorya';
   const hit=getHit(which,hp,stacks,actions===0);
   let damage=hit.damage,speed=hit.speed;
   if(which==='zorya'){
    // Fractional expected number of boosted shots (success-probability blend).
    const weight=clamp(1-zStates[0],0,1);const ordinary=getHit('normal',hp,stacks);
    damage=weight*hit.damage+(1-weight)*ordinary.damage;speed=weight*2+(1-weight)*ordinary.speed;zStates=[zStates[0]+zStates[1],...zStates.slice(2),0];
   }
   if(which==='spec'){
    uses++;specAcc+=hit.accuracy;specMax=Math.max(specMax,hit.max);specDamage+=damage;weaponUses++;weaponDamage+=damage;weaponAcc+=hit.accuracy;weaponMax=Math.max(weaponMax,hit.max);
    if(soul){stacks=0;soulSpecs++}else energy-=specCost;
    if(zorya){
     if(t>=zExpiry)zStates=[1,0,0,0,0,0];
     const next=[0,0,0,0,0,0],chance=clamp(hit.accuracy,0,1);
     for(let remaining=0;remaining<zStates.length;remaining++){const after=Math.max(0,remaining-1);next[after]+=zStates[remaining]*(1-chance);next[Math.min(5,after+3)]+=zStates[remaining]*chance;}
     zStates=next;zExpiry=t+50;
    }
    if(drainNames.has(kind))applyDrain(state,full,rules,weapon,hit,actions===0);
   }else{
    normalCount++;totalNormalAcc+=hit.accuracy;max=Math.max(max,hit.max);
    if(ordinarySoul&&which==='normal')stacks=Math.min(5,stacks+1);
   }
   if(hit.dot>0){const duration=40,isBurn=kind==='burning claws'&&which==='spec';const active=burns.filter(b=>b.isBurn).reduce((n,b)=>n+b.damage,0);const dot=isBurn?Math.max(0,Math.min(hit.dot,50-active)):hit.dot;if(dot>0)burns.push({start:t,last:t,end:t+duration,damage:dot,isBurn});}
   const dmg=Math.max(0,damage),before=hp;hp-=dmg;actions++;
   // Last partial time interval interpolated to the expected HP crossing.
   t+=speed*(dmg>0?Math.min(1,Math.max(0,before-stopHp)/dmg):1);
   if(dmg===0&&normal0.damage===0&&uses===0&&!(rondache&&Number(s.mitigatedPerMinute)>0)&&actions>150)break;
  }
  const killed=hp<=stopHp,seconds=t*.6,dps=seconds>0?Math.min(startHp-stopHp,startHp-hp)/seconds:0;
  return {dps:killed?dps:Math.max(0,dps),accuracy:100*(normalCount?totalNormalAcc/normalCount:normal0.accuracy),max:max||normal0.max,ttk:killed&&seconds>0?seconds:null,
   spec:{energyCost:kind&&!soul?specCost:null,name:[kind?weapon?.name:null,rondache?'Rondache':fireShield?q.equipment.shield.name:null].filter(Boolean).join(' + '),uses,
    weaponUses,weaponDamage,weaponAccuracy:weaponUses?100*weaponAcc/weaponUses:0,weaponMax,
    rondacheEnabled:rondache,rondacheUses,rondacheDamage,rondacheAccuracy:rondacheUses?100*rondacheAcc/rondacheUses:0,rondacheCharge:shieldCharge,specMax,specAccuracy:uses?100*specAcc/uses:0,specDamage,seconds,energy,regenTicks,defStart:startDef,defEnd:state.def,magicEnd:state.magic,magicDefEnd:state.magicDef,cap:rules.cap,statRegen:rules.regen,normalCount,soulSpecs,shields,notes:[]}};
 }
 let result;try{result=simulate(true)}catch(err){return fallback('Special attack simulation unavailable: '+err.message)};
 if(soul){const hold=simulate(false);if(hold.dps>result.dps){result=hold;notes.push('Keeping five Soulreaper stacks produces higher encounter DPS than spending them every five attacks.')}else notes.push('Soulreaper special is used after five ordinary axe attacks.');}
 if(approximation)notes.push('This engine predates this special; Wiki roll formula fallback used (boss-specific modifiers may differ).');
 if(!result.ttk)notes.push('Target not killed within simulation bounds; TTK unavailable.');
 if(isRuby(p.equipment.ammo)||isRuby(q.equipment.ammo))notes.push('Ruby bolt damage follows remaining target HP'+(fast?' (25-HP bins during search).':'.'));
 if(rules.cap===null&&drainNames.has(kind))notes.push('No verified cap for this encounter: assumes defence can reach zero. Set the encounter cap in Special options if applicable.');
 notes.push('Expected-value encounter model; continuous attack uptime, no teammate damage, phase changes or downtime.');
 result.spec.notes=notes;return result;
}
