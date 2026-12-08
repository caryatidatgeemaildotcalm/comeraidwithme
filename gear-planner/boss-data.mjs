import {raidDefenceFloor} from './raid-model.mjs';
// Tombs of Amascut encounter metadata, separated from the Wiki engine's
// invocation/party/path scaling. The Wiki lists no combat attribute for
// ordinary ToA bosses other than Kephri (kalphite). Ba-Ba is undead in
// lore, but is not susceptible to Salve, so type and attribute are separate.
// null = not verified; never present a fallback as a confirmed game value.
const wiki=page=>'https://oldschool.runescape.wiki/w/'+encodeURIComponent(page.replaceAll(' ','_'));
const boss=(baseDef,size,cap,type,source,extra={})=>Object.freeze({baseDef,size,cap,type,source:wiki(source),attributes:[],poison:100,venom:100,cannons:true,thralls:false,regen:100,regenStatus:'Model default: standard NPC rate',...extra});
export const TOA_BOSSES=Object.freeze({
 zebak:boss(70,9,20,'Crocodile','Zebak',{attackStyle:'Melee, Magic, Ranged',maxHitText:'38 melee / 16 magic / 16 ranged',note:'Attack speed increases with path level and enrage.'}),
 kephri:boss(80,5,20,'Kalphite','Kephri',{attributes:['kalphite'],maxHitText:'24',weakness:{element:'fire',severity:40},note:'Defence resets at the final phase.'}),
 baba:boss(80,5,20,'Undead baboon','Ba-Ba',{baneImmunities:['undead'],attackStyle:'Crush, Ranged',maxHitText:'24'}),
 akkha:boss(80,3,10,'Apparition','Akkha',{attackStyle:'Slash, Magic, Ranged',maxHitText:'55',freeze:100,regen:10,regenStatus:'Estimated — faster than standard; exact interval unverified'}),
 shadow:boss(30,3,null,'Apparition','Akkha\'s_Shadow',{weakness:{element:'air',severity:60},attackStyle:'None',maxHitText:'22',note:'No specific Defence drain cap verified for shadows.'}),
 obelisk:boss(100,3,40,'Construct','Obelisk (Tombs of Amascut)',{attackStyle:'None',maxHitText:'0'}),
 warden2:boss(100,5,null,'Construct',"Tumeken's Warden",{weakness:{element:'earth',severity:50},attackStyle:'Melee, Magic, Ranged',note:'Phase 2 uses the shield damage formula. No specific Defence drain cap verified.'}),
 warden3:boss(150,5,30,'Construct',"Tumeken's Warden",{weakness:{element:'earth',severity:50},attackStyle:'Melee, Magic, Ranged',maxHitText:'26'}),
 warden4:boss(180,5,60,'Construct',"Tumeken's Warden",{weakness:{element:'earth',severity:50},attackStyle:'Melee, Magic, Ranged',maxHitText:'26',note:'Enrage resets Defence to 180.'}),
 core:boss(null,null,null,'Construct',"Tombs of Amascut/Strategies",{poison:null,venom:null,cannons:null,thralls:null,note:'Melee attacks deal their max hit. Base stats/size are taken from the installed Wiki engine; no separate drain cap verified.'})
});
const norm=x=>String(x||'').trim().toLowerCase().replaceAll('’',"'");
export function bossMetadata(m){
 const n=norm(m?.name),v=norm(m?.version),nv=n+' '+v,id=Number(m?.id);
 let key=null;
 if(/phantom/.test(n))return null;
 if(/^akkha'?s shadow\b/.test(n))key='shadow';
 else if(/^akkha\b/.test(n))key='akkha';
 else if(/^zebak\b/.test(n))key='zebak';
 else if(/^kephri\b/.test(n))key='kephri';
 else if(/^ba-ba\b/.test(n))key='baba';
 else if(/^obelisk\b/.test(n))key='obelisk';
 else if((/^(?:warden's )?core$/.test(n)||[11755,11758].includes(id)||/core-ejected/.test(v))&&id>=11700&&id<11800)key='core';
 else if(/^(?:tumeken's|elidinis') warden\b/.test(n)){
  if(/enrag|phase\s*4|\bp4\b/.test(nv))key='warden4';
  else if(/phase\s*3|\bp3\b|\bdamaged\b|\binvulnerable\b/.test(nv)||[11761,11762].includes(id))key='warden3';
  else key='warden2';
 }
 if(!key)return null;
 const data=TOA_BOSSES[key];
 return {...data,key,...(key==='warden2'?{maxHitText:/^elidinis/.test(n)?'20':'22'}:{}),source:/elidinis/.test(n)&&key.startsWith('warden')?wiki("Elidinis' Warden"):data.source};
}
// Match equivalent attribute spellings without rewriting the engine's enum values.
const attrKey=x=>norm(x).replace(/[ _-]+/g,'').replace(/^vampyretier([123])$/,'vampyre$1');
const attrExcluded=(x,excluded)=>excluded.has(attrKey(x))||(/^vampyre[123]$/.test(attrKey(x))&&excluded.has('vampyre'));
function effectiveAttributes(m,meta){
 const excluded=new Set([...(m.baneImmunities||[]),...(meta?.baneImmunities||[])].map(attrKey));
 return [...new Set([...(m.attributes||[]),...(meta?.attributes||[])])].filter(x=>!attrExcluded(x,excluded));
}
export function withBossMetadata(m,e=null){
 const meta=bossMetadata(m);
 if(!meta){const attributes=effectiveAttributes(m,null);return m.baneImmunities?.length?{...m,attributes}:m;}
 const weakness=meta.weakness?.element==='air'&&e?.spells?.find(x=>/^Wind Strike$/i.test(x.name))?.element?{...meta.weakness,element:e.spells.find(x=>/^Wind Strike$/i.test(x.name)).element}:meta.weakness;
 return {...m,skills:{...m.skills,...(meta.baseDef!=null?{def:meta.baseDef}:{})},...(meta.size!=null?{size:meta.size}:{}),
  // Preserve the engine's enumerated attributes if supplied. Kephri's verified
  // kalphite type is also supplied when the source dataset omitted the field.
  attributes:effectiveAttributes(m,meta),
  baneImmunities:[...new Set([...(m.baneImmunities||[]),...(meta.baneImmunities||[])])],
  immunities:{...m.immunities,...Object.fromEntries(['poison','venom','cannons','thralls','freeze'].filter(k=>meta[k]!=null&&(k!=='thralls'||typeof m.immunities?.thralls!=='boolean')).map(k=>[k,meta[k]]))},
  ...(weakness&&(!m.weakness||m.weakness.severity!==weakness.severity)?{weakness}:{}),
  statRegenTicks:Number.isFinite(m.statRegenTicks)?m.statRegenTicks:meta.regen};
}
// User-configured planner policy. Original wiki caps remain in metadata for
// reference, but all ToA encounters use the same maximum drain by default.
export function isToaEncounter(m){
 return !!m?.gpToaEncounter||!!bossMetadata(m)||/^(?:zebak|kephri|akkha|ba-ba|tumeken's warden|elidinis' warden)\b/.test(norm(m?.name))||[11778,11789,11797,11721,11719,11730,11732,11753,11755,11761,11756,11758,11762].includes(Number(m?.id));
}
export function encounterRules(m,full,s={}){
 const meta=bossMetadata(m),def=full.skills?.def??m.skills?.def??0;
 let cap=Number.isFinite(m.defenceReductionCap)?m.defenceReductionCap:meta?.cap??null;
 // Raid invocation scales the defence roll, not the fixed base level or floor.
 let floor=Number.isFinite(m.defenceReductionFloor)?m.defenceReductionFloor:meta?.cap!=null?meta.baseDef-meta.cap:null;
 if(Number.isFinite(m.defenceReductionCap)&&m.defenceReductionCap!==meta?.cap&&!Number.isFinite(m.defenceReductionFloor))floor=null;
 if(floor==null&&cap!=null)floor=Math.max(0,def-cap);
 let regen=Number.isFinite(m.statRegenTicks)?m.statRegenTicks:meta?.regen??100;
 let capStatus=cap===null?'Unverified — model allows drain to zero':'Built-in NPC cap';
 const raidFloor=raidDefenceFloor(m,full);if(raidFloor!==null){floor=raidFloor;cap=Math.max(0,def-floor);capStatus='Wiki engine encounter defence floor';}
 if(isToaEncounter(m)){cap=20;floor=Math.max(0,def-cap);capStatus='Custom ToA rule: up to 20 Defence levels from the configured starting level';}
 let regenStatus=meta?.regenStatus??'Model default: standard NPC rate';
 if(Number.isFinite(m.statRegenTicks)&&m.statRegenTicks!==meta?.regen)regenStatus='Engine data';
 if(s.defenceCap!==null&&s.defenceCap!==undefined&&s.defenceCap!==''&&Number.isFinite(Number(s.defenceCap))){cap=Math.max(0,Number(s.defenceCap));capStatus='Manual override';floor=Math.max(0,def-cap);}
 if(s.regenTicks!==null&&s.regenTicks!==undefined&&s.regenTicks!==''&&Number.isFinite(Number(s.regenTicks))){regen=Math.max(0,Number(s.regenTicks));regenStatus='Manual override';}
 return {floor:cap===null?0:Math.max(0,Math.min(def,floor??0)),cap,regen,capStatus,regenStatus};
}
export function clampMonsterDefence(m,rules){
 if(!Number.isFinite(m?.skills?.def)||m.skills.def>=rules.floor)return m;
 return {...m,skills:{...m.skills,def:rules.floor}};
}
// Apply manual pre-fight drains to the already-scaled encounter using the
// selected floor. Upstream Wiki calculator order and integer rounding:
// https://github.com/weirdgloop/osrs-dps-calc/blob/master/src/lib/monster-scaling/DefenceReductions.ts
// This prevents a stricter built-in ToA floor from overriding the planner's
// explicitly selected 20-level policy. Never scale HP a second time.
export function manualDefenceReductions(full,reductions={},rules){
 const skills={...full.skills},defensive={...full.defensive},base={...skills};
 const count=k=>Math.max(0,Math.min(1000,Math.trunc(Number(reductions[k])||0)));
 const set=(k,v)=>{if(Number.isFinite(v))skills[k]=Math.max(k==='def'?rules.floor:0,Math.trunc(v));};
 if(reductions.accursed){set('def',skills.def*17/20);set('magic',skills.magic*17/20);}
 else if(reductions.vulnerability)set('def',skills.def*9/10);
 for(const [k,n] of [['elderMaul',35],['dwh',30]])for(let j=0;j<count(k);j++)set('def',skills.def-Math.trunc(skills.def*n/100));
 const demon=full.attributes?.includes('demon');
 for(const [k,n] of [['arclight',demon?2:1],['emberlight',demon?3:1]])if(count(k))for(const stat of ['atk','str','def'])set(stat,skills[stat]-count(k)*(Math.trunc(base[stat]*n/20)+1));
 for(let j=0;j<count('tonalztic');j++)set('def',skills.def-Math.trunc(skills.magic/8));
 if(count('seercull'))set('magic',skills.magic-count('seercull'));
 let dmg=Math.max(0,Number(reductions.bgs)||0);
 for(const k of ['def','str','atk','magic','ranged']){if(dmg<=0)break;const before=skills[k];set(k,before-dmg);if(skills[k]>0)break;dmg-=before;}
 if(reductions.ayak>0&&defensive.magic>0)defensive.magic=Math.max(0,defensive.magic-reductions.ayak);
 return {...full,skills,defensive};
}
// Verified ToA scaling: the game scales HP and rolls, not base skills or
// offensive/defensive bonuses. Mirrors the Wiki calculator HP rounding and
// exposed-core exception; the Wiki's loot module confirms the party factors.
const pathIds=new Set([11789,11790,11791,11792,11793,11794,11795,11796,11797,11798,11799,11778,11779,11780,11719,11721,11724,11725,11726,11730,11732,11733]);
const monkeyIds=new Set([11781,11709,11712,11711,11714,11715,11718,11710,11713,11717,11716]);
const coreIds=new Set([11755,11758]);
const overlordIds=new Set([11724,11725,11726]);
export const TOA_PARTY_HP_FACTORS=Object.freeze([1,1.9,2.8,3.4,4,4.6,5.2,5.8]);
export function normalizeToaSettings(inputs={}){
 const num=(x,min,max,fallback)=>x==null||x===''||!Number.isFinite(Number(x))?fallback:Math.min(max,Math.max(min,Math.trunc(Number(x))));
 return {toaInvocationLevel:num(inputs.toaInvocationLevel,0,600,0),toaPathLevel:num(inputs.toaPathLevel,0,6,0),partySize:num(inputs.partySize,1,8,1)};
}
export function toaScalingFor(m,inputs={}){
 const {toaInvocationLevel:raid,toaPathLevel:path,partySize:party}=normalizeToaSettings(inputs);
 const id=Number(m?.id),meta=bossMetadata(m),isToa=isToaEncounter(m);
 const applies=isToa&&!monkeyIds.has(id),core=coreIds.has(id)||meta?.key==='core'||/core[- ]ejected/i.test(m?.version||'');
 // All four path bosses and their applicable adds scale with path; Wardens
 // and the obelisk have no path HP/damage modifier.
 const pathApplies=applies&&!core&&(pathIds.has(id)||['zebak','kephri','baba','akkha','shadow'].includes(meta?.key));
 const raidHpPct=applies?100+Math.trunc((core?1:4)*raid/10):100;
 const rollPct=applies?100+raid*.4:100;
 const defencePct=applies&&!overlordIds.has(id)?rollPct:100;
 const damagePct=applies?100+Math.min(150,raid*.4):100;
 const pathPct=pathApplies&&path>0?103+5*path:100;
 const partyFactor=applies?TOA_PARTY_HP_FACTORS[party-1]:1;
 let hp=core&&applies?4500:m?.skills?.hp;
 if(applies&&Number.isFinite(hp)){
  hp=Math.trunc(hp*raidHpPct/100);
  hp=Math.trunc(hp*pathPct/100);
  hp=Math.trunc(hp*Math.round(partyFactor*10)/10);
  if(hp>100){const roundTo=hp>300?10:5;hp=Math.trunc((hp+Math.trunc(roundTo/2))/roundTo)*roundTo;}
 }
 const speedBase=m?.speed;
 // Wiki combat achievement confirms 7 -> 5 and 4 -> 2 at path 4.
 const speed=meta?.key==='zebak'&&Number.isFinite(speedBase)?Math.max(1,speedBase-Math.floor(Math.min(4,path)/2)):speedBase;
 return {applies,pathApplies,core,raid,path,party,hp,raidHpPct,rollPct,defencePct,damagePct,pathPct,partyFactor,speed,speedBase};
}
export function toaMaxHits(m,scaling){
 const raw=bossMetadata(m)?.maxHitText??m?.maxHit;
 const byStyle=Object.fromEntries([...String(raw??'').matchAll(/(\d+)\s+(melee|magic|ranged)\b/gi)].map(([,n,t])=>[t.toLowerCase(),Number(n)]));
 const baseOverall=Object.keys(byStyle).length?Math.max(...Object.values(byStyle)):(raw!=null&&/^\d+$/.test(String(raw).trim())?Number(raw):null);
 const scale=n=>Math.floor((n*scaling.damagePct*scaling.pathPct)/10000+1e-9);
 return {raw,baseOverall,byStyle,configuredByStyle:Object.fromEntries(Object.entries(byStyle).map(([k,v])=>[k,scale(v)])),configuredOverall:baseOverall==null?null:scale(baseOverall)};
}
export function toaEffectiveRolls(m,scaling){
 const def=m?.skills?.def,magic=m?.skills?.magic,d=m?.defensive||{},o=m?.offensive||{},skills=m?.skills||{};
 const roll=(level,bonus,pct)=>Number.isFinite(level)&&Number.isFinite(bonus)?Math.max(0,Math.trunc((level+9)*(bonus+64)*(pct===100?250:250+scaling.raid)/250)):null;
 const defence=Object.fromEntries(['stab','slash','crush','magic','standard','heavy','light'].map(k=>[k,roll(k==='magic'?magic:def,d[k],scaling.defencePct)]));
 const attack={atk:roll(skills.atk,o.atk,scaling.rollPct),magic:roll(skills.magic,o.magic,scaling.rollPct),ranged:roll(skills.ranged,o.ranged,scaling.rollPct)};
 return {defence,attack};
}
export function bossSnapshot(e,monster,inputs,overrides={}){
 const base=withBossMetadata(monster,e);
 const m={...base,inputs:isToaEncounter(base)?{...inputs,...normalizeToaSettings(inputs)}:{...inputs}};
 const zero=Object.fromEntries(Object.entries(inputs.defenceReductions||{}).map(([k,v])=>[k,typeof v==='boolean'?false:0]));
 function scaled(target){
  const p=e.createEmptyPlayer();
  try{return new e.PlayerVsNPCCalc(p,structuredClone(target)).monster||null}catch{return null}
 }
 const full=scaled({...m,inputs:{...m.inputs,defenceReductions:zero}}),current=scaled(m);
 const scaling=toaScalingFor(base,inputs),rules=encounterRules(base,full||base,overrides);
 // Explicit reference HP makes the display independent of older engine
 // bundles or inaccessible internal scaling fields. The live engine receives
 // the same normalized inputs and its own standard scaling remains intact.
 const withHP=target=>scaling.applies&&Number.isFinite(scaling.hp)?{...target,skills:{...target.skills,hp:scaling.hp}}:target;
 const fullStats=withHP(full||base),currentStats=withHP(isToaEncounter(base)&&full&&Object.values(m.inputs.defenceReductions||{}).some(Boolean)?manualDefenceReductions(full,m.inputs.defenceReductions,rules):clampMonsterDefence(current||base,rules));
 return {base,full:fullStats,current:currentStats,scaled:!!full&&!!current,metadata:bossMetadata(base),rules,scaling,maxHits:toaMaxHits(base,scaling),rolls:toaEffectiveRolls(currentStats,scaling),engineHP:full?.skills?.hp??null};
}

// Only explicitly supplied combat attributes qualify; physical type alone does not.
export function baneEffects(m) {
 const labels={demon:'Demonbane',dragon:'Dragonbane',rat:'Ratbane',kalphite:'Keris weapons',undead:'Salve amulet / undead effects',shade:'Gadderhammer',leafy:'Leaf-bladed weapons',golem:'Golem-specific weapons',vampyre:'Vampyrebane',vampyre1:'Vampyrebane (tier 1)',vampyre2:'Vampyrebane (tier 2)',vampyre3:'Vampyrebane (tier 3)'};
 return [...new Set(effectiveAttributes(m,bossMetadata(m)).map(attrKey).filter(x=>labels[x]).map(x=>labels[x]))];
}
