import {standaloneMonsters} from './standalone-targets.mjs';
// Encounter selection uses canonical Wiki calculator monsters, not invented
// boss stats. The engine implements CoX and ToB scaling and TFA phase inputs.
export const RAID_NAMES={none:'None',toa:'Tombs of Amascut',cox:'Chambers of Xeric',tob:'Theatre of Blood',tfa:'The Fractured Archive'};
export const TFA_PHASES={
 16640:['Smork HP 100% - 75%','Smork HP 75% - 50%','Smork HP 50% - 25%','Smork HP 25% - 0%','Stunned'],
 16677:['Phase 3','Phase 3 Untethered','Phase 4 Standard','Phase 4 Explosions - With Speed-Up','Phase 4 Explosions - No Speed-Up']
};
// Ordered target catalogue. Labels and keys are independent of engine versions
// and raid mode; the underlying combat NPC identity is not renamed.
const modeOf=m=>/entry/i.test(m.version||'')?'entry':/hard/i.test(m.version||'')?'hard':'normal';
const rawKey=m=>String(m?.id??'')+'|'+String(m?.version??'')+(m?.gpPhase?'|'+m.gpPhase:'');
export const targetKey=m=>m?.gpTargetKey||rawKey(m);
export const targetLabel=m=>m?.gpLabel||((m?.name||'')+' '+(m?.version||'')).trim();
export const encounterLabel=m=>m?.gpEncounter||targetLabel(m);
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function raidMonsters(engine,raid,mode='normal'){
 if(raid==='none')return standaloneMonsters(engine);
 const all=engine.getMonsters(),rows=[];
 let group='';
 const encounter=n=>{group=n;};
 const pick=(label,id,version,extra={})=>{
  const m=all.find(x=>x.id===id&&(version===undefined||x.version===version));
  if(!m)return; // Some older installed engines lack newer entries.
  rows.push({...m,...extra,gpRaid:raid,gpEncounter:group,gpLabel:label,gpTargetKey:raid+':'+slug(group)+':'+slug(label),gpLegacyKeys:[rawKey(m),...(extra.gpLegacyKeys||[])],...(raid==='toa'?{gpToaEncounter:true}:{})});
 };
 const unavailable=(label,id,reason)=>rows.push({id,name:label,version:'',gpRaid:raid,gpEncounter:group,gpLabel:label,gpTargetKey:raid+':'+slug(group)+':'+slug(label),gpUnavailable:reason,skills:{},defensive:{},offensive:{},attributes:[],immunities:{}});
 const byMode=(label,name,pattern,extra={})=>{const m=all.find(x=>x.name===name&&modeOf(x)===mode&&(!pattern||pattern.test(x.version||''))&&!/\d+% Health/.test(x.version||''));if(m)pick(label,m.id,m.version,extra);};
 if(raid==='toa'){
  encounter('Ba-Ba');pick('Ba-Ba',11778);
  encounter('Kephri');pick('Kephri',11719,'Shielded',{gpMechanic:'kephri',gpLegacyKeys:['11721|Aggressive']});pick('Arcane Scarab',11726);pick('Spitting Scarab',11725);pick('Soldier Scarab',11724);
  encounter('Zebak');pick('Zebak',11730,'Normal',{gpMechanic:'zebak',gpLegacyKeys:['11732|Enraged']});
  encounter('Akkha');pick('Akkha',11789);pick("Akkha's Shadow",11797);
  // Phase one is the obelisk. P2 alternates two exclusive damage styles;
  // use one shield stat block for both cycles and the native core stat block.
  encounter('Wardens');pick('Obelisk',11751,undefined,{gpLegacyKeys:['toa:wardens:warden-p1','11750|']});
  pick('Warden P2 (Ranged only)',11753,'Active',{gpRequiredStyle:'ranged',gpWeightScale:.5,gpLegacyKeys:['toa:wardens:warden-p2','11756|Active']});
  pick('Warden P2 (Magic only)',11753,'Active',{gpRequiredStyle:'magic',gpWeightScale:.5,gpLegacyKeys:['toa:wardens:warden-p2','11756|Active']});
  pick('Warden P2 (Exposed core)',11755,'Core-ejected',{gpLegacyKeys:['toa:wardens:warden-p2','11758|Core-ejected']});
  pick('Warden P3',11761,'Damaged',{gpLegacyKeys:['11762|Damaged']});
  pick('Warden P4',11761,'Enraged',{gpLegacyKeys:['11762|Enraged']});
 }else if(raid==='cox'){
  encounter('Tightrope');pick('Deathly Ranger',7559);pick('Deathly Mage',7560);
  encounter('Ice Demon');pick('Ice Demon',7584);
  encounter('Tekton');pick('Tekton',7540);pick('Tekton (Enraged)',7543,undefined,{gpAlternate:true});
  encounter('Vespula');pick('Vespula',7530);pick('Abyssal Portal',7533);pick('Vespine Soldier',7538);
  encounter('Vasa Nistirio');pick('Vasa Nistirio',7566);pick('Glowing Crystal',7568);
  encounter('Vanguards');pick('Melee Vanguard',7527);pick('Ranged Vanguard',7528);pick('Mage Vanguard',7529);
  encounter('Guardians');pick('Guardian',7569,undefined,{gpMechanic:'mining'});
  encounter('Lizardman Shamans');pick('Lizardman Shaman (CoX)',7573);
  encounter('Skeletal Mystics');pick('Skeletal Mystic',7604);
  encounter('Muttadiles');pick('Muttadile Small',7562);pick('Muttadile Large',7561);
  encounter('Great Olm');pick('Melee Hand',7552);pick('Mage Hand',7550);pick('Head',7551);
 }else if(raid==='tob'){
  encounter('Maiden');byMode('Maiden','The Maiden of Sugadinti');byMode('Nylocas Matomenos (Maiden)','Nylocas Matomenos',/Maiden/i);
  encounter('Bloat');byMode('Bloat','Pestilent Bloat');
  encounter('Nylocas');for(const s of ['Melee','Ranged','Magic']){const m=all.find(x=>x.name==='Nylocas Vasilias'&&modeOf(x)===mode);if(m)pick('Nylocas Vasilias ('+s+')',m.id,m.version,{gpRequiredStyle:s.toLowerCase(),gpLegacyKeys:[m.id+'|'+m.version+' · '+s]});}
  encounter('Sotetseg');byMode('Sotetseg','Sotetseg');
  encounter('Xarpus');byMode('Xarpus','Xarpus');
  encounter('Verzik');for(let i=1;i<=3;i++)byMode('Verzik Vitur P'+i,'Verzik Vitur',new RegExp('Phase '+i,'i'),i===2?{gpMechanic:'verzik2'}:{});
 }else if(raid==='tfa'){
  encounter('Archive Guardian');pick('Archive Guardian (Flying)',16659,'Flying',{gpRequiresDirectDamage:true,gpFlyingGuard:true});pick('Archive Guardian (Grounded)',16659,'Grounded');
  const inert=all.find(x=>/^inert guardian$/i.test(x.name)&&x.skills?.hp>0);
  if(inert)pick('Inert Guardian',inert.id,inert.version);else unavailable('Inert Guardian',16657,'The installed Wiki engine has no combat stat block for the attackable inert guardians. DPS and TTK are unavailable until verified stats are supplied.');
  encounter('Ezekiel');pick('Ezekiel',16652);
  encounter('Bork & the Smorks');pick('Bork',16640,undefined,{gpMechanic:'bork',gpLegacyKeys:TFA_PHASES[16640].slice(0,4).map(p=>'16640|'+p+'|'+p)});pick('Bork (Stunned)',16640,undefined,{gpPhase:'Stunned',gpAlternate:true,gpLegacyKeys:['16640|Stunned|Stunned']});pick('The Smorks',16641);
  encounter('Dreadnoth the Jellied');pick('Dreadnoth',16665);pick('Jelly',16666);
  encounter('Moia');pick('Moia',16667);pick('Undead Binder',16670);
  encounter("Dagon'Hai Trio");pick("Dagon'Hai Elder",16643);pick("Dagon'Hai Monk (Staff)",16645);pick("Dagon'Hai Monk (Book)",16647);
  encounter('Xarth');pick('Xarth',16684);pick('Corpse',16687);pick('Corpse (Doused)',16688);
  encounter('Ocellus');pick('Ocellus P1',16673);pick('Ocellus P2',16675);pick('Ocellus P3',16677,'Phase 3',{gpMechanic:'ocellus3',gpPhase:'Phase 3',gpLegacyKeys:['16677|Phase 3 · Phase 3|Phase 3','16677|Phase 3 · Phase 3 Untethered|Phase 3 Untethered']});pick('Ocellus P4',16677,'Phase 3',{gpMechanic:'ocellus4',gpPhase:'Phase 4 Standard',gpLegacyKeys:TFA_PHASES[16677].slice(2).map(p=>'16677|Phase 3 · '+p+'|'+p)});pick('Void Vine',16681);pick('Void Rift',16678);pick('Void Siphon',16679);pick('Void Augmenter',16680);
 }
 return rows;
}
// Resolve an Atlas entry against the actual installed target catalogue.
export function atlasTargetKey(engine,encounter,target=encounter){
 const rows=standaloneMonsters(engine),group=rows.filter(m=>slug(encounterLabel(m))===slug(encounter));
 const exact=group.find(m=>slug(targetLabel(m))===slug(target));
 const chosen=exact&&!exact.gpUnavailable?exact:group.find(m=>!m.gpUnavailable)||exact||group[0];
 return chosen?targetKey(chosen):null;
}
export function savedTargetIndex(monsters,key){
 if(!key)return -1;
 // Prefer stable key first, exact legacy version second.
 return monsters.findIndex(m=>targetKey(m)===key||m.gpLegacyKeys?.includes(key));
}
export function smorkHpPhase(hp){
 const v=Math.max(0,Math.min(100,Number.isFinite(Number(hp))?Number(hp):100));
 return TFA_PHASES[16640][Math.min(3,Math.floor((100-v)/25))];
}
const bounded=(x,min,max,d)=>x==null||x===''||!Number.isFinite(Number(x))?d:Math.max(min,Math.min(max,Math.trunc(Number(x))));
export function encounterInputs(e,m,s={}){
 const defaults=e.createMonsterInputs(m.id),raid=m.gpRaid||'toa';
 const next={...defaults,monsterCurrentHp:0,partySize:bounded(s.partySize,1,raid==='cox'?100:raid==='tob'?5:8,1)};
 if(raid==='toa'){next.toaInvocationLevel=bounded(s.toaInvocationLevel,0,600,150);next.toaPathLevel=bounded(s.toaPathLevel,0,6,0);}
 if(raid==='cox'){
  next.isFromCoxCm=s.mode==='cm';next.partyMaxCombatLevel=bounded(s.partyMaxCombatLevel,60,126,126);
  next.partyMaxHpLevel=bounded(s.partyMaxHpLevel,55,99,99);
  next.partySumMiningLevel=bounded(s.partySumMiningLevel,1,99*next.partySize,99*next.partySize);
 }
 if(m.gpPhase)next.phase=m.gpPhase;
 if(s.defenceReductions)next.defenceReductions={...s.defenceReductions};
 if(m.id===16659||m.id===16660)next.defenceReductions={...next.defenceReductions,ayak:0};
 return next;
}
export function isStyleAllowed(m,style,weapon){
 if(m?.gpFlyingGuard&&['stab','slash','crush','melee'].includes(style)&&weapon?.category!=='Polearm')return false;
 if(m?.gpUnavailable)return false;
 if(m?.gpMechanic==='ocellus3'&&m.inputs?.phase==='Phase 3 Untethered'&&['stab','slash','crush'].includes(style))return false;
 if(!m?.gpRequiredStyle)return true;
 const kind=['stab','slash','crush'].includes(style)?'melee':style;
 return kind===m.gpRequiredStyle;
}
export function raidDefenceFloor(m,full){
 if(m.gpRaid==='tob'){
  if(/verzik vitur/i.test(m.name))return full.skills.def;
  if(/sotetseg/i.test(m.name))return Math.min(100,full.skills.def);
  return 0;
 }
 if(m.gpRaid==='cox')return 0;
 if(m.gpRaid==='tfa'){
  if(m.id===16677)return Math.min(150,full.skills.def);
  if([16659,16660,16640,16652,16667,16684,16673,16674].includes(m.id))return Math.floor(full.skills.def*.6);
  return 0;
 }
 return null;
}
// Wiki boss-page HP tables (team sizes 1–8). The engine does not
// currently scale Fractured Archive health on its own.
const TFA_HP={
 'Archive Guardian|Flying':[550,550,800,1030,1260,1490,1720,1950],
 'Archive Guardian|Grounded':[1100,1100,1600,2060,2520,2980,3440,3910],
 'Ezekiel':[3000,3000,4350,5610,6870,8130,9390,10650],
 'Bork':[1500,1500,2390,3090,3780,4470,5160,5850],
 'The Smorks':[600,600,940,1220,1490,1760,2030,2300],
 'Moia':[1900,1900,2760,3550,4350,5150,5950,6750],
 'Undead binder':[95,95,135],
 'Dreadnoth the Jellied':[2100,2100,3050,3930,4810,5690,6570,7460],
 'Xarth':[2450,2450,3550,4580,5610,6640,7670,8700],
 'Ocellus|Phase 1':[2500,2500,3630,4680,5730,6780,7830,8880],
 'Ocellus|Phase 3':[5250,5250,7610,9820,12020,14230,16430,18640]
};
export function makeEncounter(e,m,s={}){
 const mechanics=s.mechanics||{},kind=m.gpMechanic;
 if(m.gpUnavailable)return {...m,gpMechanics:{},inputs:{}};
 const variant=(id,version)=>{const raw=e.getMonsters().find(x=>x.id===id&&(version===undefined||x.version===version));if(raw)m={...m,...raw};};
 if(kind==='kephri'&&mechanics.aggressive)variant(11721,'Aggressive');
 if(kind==='zebak'&&mechanics.enraged)variant(11732,'Enraged');
 if(kind==='warden2'&&mechanics.coreExposed)variant(11755,'Core-ejected');
 if(kind==='bork')m={...m,gpPhase:smorkHpPhase(mechanics.smorksHp??100)};
 if(kind==='ocellus3')m={...m,gpPhase:mechanics.untethered?'Phase 3 Untethered':'Phase 3'};
 if(kind==='ocellus4')m={...m,gpPhase:mechanics.explosionDamage?'Phase 4 Explosions - No Speed-Up':'Phase 4 Standard'};
 m={...m,gpMechanics:{overlyDraining:m.gpRaid==='toa'&&!!s.overlyDraining,backstab:kind==='ocellus3'&&!mechanics.untethered&&!!mechanics.backstab,explosionDamage:kind==='ocellus4'&&!!mechanics.explosionDamage,dodgeExplosions:kind==='ocellus4'&&!!mechanics.dodgeExplosions,verzikStep:kind==='verzik2'&&!!mechanics.verzikStep,smorksHp:kind==='bork'?mechanics.smorksHp??100:undefined}};
 const inputs=encounterInputs(e,m,s);
 if(m.gpRaid==='tob'){
  // Canonical Wiki dataset IDs for Nylocas base forms are omitted from
  // engine scaling groups; use the corresponding phase NPC IDs, keeping
  // original identity stable for the UI and saved overrides.
  const phaseIds={8354:[8355,8356,8357],10786:[10787,10788,10789],10807:[10808,10809,10810],10803:[10804,10805,10806]};
  if(phaseIds[m.id])return {...m,gpTargetKey:targetKey(m),id:phaseIds[m.id][['melee','magic','ranged'].indexOf(m.gpRequiredStyle)]??phaseIds[m.id][0],inputs};
 }
 if(m.gpRaid!=='tfa')return {...m,inputs};
 const variantName=m.version?.split(' · ')[0]||'';
 const table=TFA_HP[m.name+'|'+variantName]||TFA_HP[m.name];
 const hp=table?.[inputs.partySize-1];
 const maxHp=hp??m.skills.hp;
 const phaseBoundary=Math.ceil(maxHp/4),isP4=kind==='ocellus4',isP3=kind==='ocellus3';
 if(isP4)inputs.monsterCurrentHp=phaseBoundary;
 return {...m,inputs,skills:{...m.skills,hp:maxHp},...(isP3?{gpStopHp:phaseBoundary}:{}),gpHPSource:(hp==null?'Wiki team-size table unavailable for this encounter; base HP retained.':'Wiki boss team-size HP table')+(isP3?'; P3 TTK ends at the 25% health boundary.':isP4?'; P4 TTK begins at 25% of the shared P3/P4 HP pool.':'')};
}

const wikiDetails={"16673":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic, Ranged","page":"Ocellus"},"16674":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic, Ranged","page":"Ocellus"},"16665":{"immunities":{"poison":100,"cannons":true,"thralls":false,"burn":false,"freeze":40},"style":"Melee, Ranged","page":"Dreadnoth the Jellied"},"7560":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Deathly mage"},"7573":{"immunities":{"poison":100,"venom":100},"style":"Melee , Ranged","page":"Lizardman shaman (Chambers of Xeric)"},"7574":{"immunities":{"poison":100,"venom":100},"style":"Melee , Ranged","page":"Lizardman shaman (Chambers of Xeric)"},"16684":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic, Ranged, Melee ( Slash )","page":"Xarth"},"10786":{"immunities":{"poison":100,"venom":100},"style":"Stab , Magic , Ranged","page":"Nylocas Vasilias"},"10787":{"immunities":{"poison":100,"venom":100},"style":"Stab , Magic , Ranged","page":"Nylocas Vasilias"},"10788":{"immunities":{"poison":100,"venom":100},"style":"Stab , Magic , Ranged","page":"Nylocas Vasilias"},"10789":{"immunities":{"poison":100,"venom":100},"style":"Stab , Magic , Ranged","page":"Nylocas Vasilias"},"7562":{"immunities":{"poison":100,"venom":100},"style":"Melee , Ranged","page":"Muttadile"},"7540":{"immunities":{"poison":100,"venom":100},"style":"Stab , Slash , Crush","page":"Tekton"},"7541":{"immunities":{"poison":100,"venom":100},"style":"Stab , Slash , Crush","page":"Tekton"},"7542":{"immunities":{"poison":100,"venom":100},"style":"Stab , Slash , Crush","page":"Tekton"},"10812":{"immunities":{"poison":100,"venom":100},"style":"Ranged","page":"Pestilent Bloat"},"7551":{"immunities":{"poison":100,"venom":100},"style":"Magic , Ranged","page":"Great Olm"},"7554":{"immunities":{"poison":100,"venom":100},"style":"Magic , Ranged","page":"Great Olm"},"7552":{"immunities":{"poison":100,"venom":100},"style":"None","page":"Great Olm"},"7555":{"immunities":{"poison":100,"venom":100},"style":"None","page":"Great Olm"},"7550":{"immunities":{"poison":100,"venom":100},"style":"None","page":"Great Olm"},"7553":{"immunities":{"poison":100,"venom":100},"style":"None","page":"Great Olm"},"10864":{"immunities":{"poison":100,"venom":100},"style":"Crush , Magic","page":"Sotetseg"},"10865":{"immunities":{"poison":100,"venom":100},"style":"Crush , Magic","page":"Sotetseg"},"16667":{"immunities":{"poison":0,"venom":"Converts to poison"},"style":"Ranged, Magic","page":"Moia"},"16641":{"immunities":{"poison":100,"cannons":true,"thralls":false,"burn":false,"freeze":100},"style":"Ranged , Magic","page":"The Smorks"},"10814":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"The Maiden of Sugadinti"},"16659":{"immunities":{"poison":100,"venom":100,"thralls":false,"freeze":100},"style":"Crush","page":"Archive Guardian"},"7559":{"immunities":{"poison":100,"venom":100},"style":"Ranged","page":"Deathly ranger"},"16645":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic","page":"Dagon'hai Monk"},"16646":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic","page":"Dagon'hai Monk"},"7533":{"immunities":{"poison":100,"venom":100},"style":"None","page":"Abyssal portal"},"7529":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Vanguard"},"10830":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"10831":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"10832":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"8369":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"8370":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"8371":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"10847":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"10848":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"10849":{"immunities":{"poison":100,"venom":100},"style":"Magic","page":"Verzik Vitur"},"7569":{"immunities":{"poison":0,"venom":0,"thralls":true},"style":"Slash","page":"Guardian (Chambers of Xeric)"},"7571":{"immunities":{"poison":0,"venom":0,"thralls":true},"style":"Slash","page":"Guardian (Chambers of Xeric)"},"16652":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic, Melee","page":"Ezekiel"},"7568":{"immunities":{"poison":100,"venom":100},"style":"None","page":"Glowing crystal"},"7566":{"immunities":{"poison":100,"venom":100},"style":"Magic , Ranged","page":"Vasa Nistirio"},"7567":{"immunities":{"poison":100,"venom":100},"style":"Magic , Ranged","page":"Vasa Nistirio"},"7584":{"immunities":{"poison":100,"venom":100},"style":"Ranged , Magic","page":"Ice demon"},"10803":{"immunities":{"poison":100,"venom":100},"style":"Stab","page":"Nylocas Prinkipas"},"10804":{"immunities":{"poison":100,"venom":100},"style":"Stab","page":"Nylocas Prinkipas"},"16643":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic, Ranged","page":"Dagon'hai Elder"},"16644":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":0},"style":"Magic, Ranged","page":"Dagon'hai Elder"},"7604":{"immunities":{"poison":0,"venom":0},"style":"Magic , Melee","page":"Skeletal Mystic"},"7605":{"immunities":{"poison":0,"venom":0},"style":"Magic , Melee","page":"Skeletal Mystic"},"7606":{"immunities":{"poison":0,"venom":0},"style":"Magic , Melee","page":"Skeletal Mystic"},"10768":{"immunities":{"poison":100,"venom":100},"style":"Typeless Ranged , Poison","page":"Xarpus"},"8340":{"immunities":{"poison":100,"venom":100},"style":"Typeless Ranged , Poison","page":"Xarpus"},"10772":{"immunities":{"poison":100,"venom":100},"style":"Typeless Ranged , Poison","page":"Xarpus"},"7530":{"immunities":{"poison":100,"venom":100},"style":"Ranged Typeless","page":"Vespula"},"7531":{"immunities":{"poison":100,"venom":100},"style":"Ranged Typeless","page":"Vespula"},"7532":{"immunities":{"poison":100,"venom":100},"style":"Ranged Typeless","page":"Vespula"},"16640":{"immunities":{"poison":100,"venom":100,"cannons":true,"thralls":false,"burn":false,"freeze":100},"style":"Crush","page":"Bork"}};
export function raidMetadata(m){
 const w=wikiDetails[m.id];
 if(!w||!m.gpRaid||m.gpRaid==='toa')return m;
 // Distinct attack modes in the engine take precedence; the infobox often only gives the first variant.
 return {...m,style:m.style||w.style,immunities:{...m.immunities,...w.immunities,...(typeof m.immunities?.burn==='string'?{burn:m.immunities.burn}:{})},gpWikiPage:w.page};
}

// Current Wiki pages explicitly confirm these accuracy conditions.
// They are applied to the underlying engine rather than faking DPS.
export function raidCalcOptions(p,m,opts={}){
 const elem=p.spell?.element;
 const guaranteed=(m.id===16652&&elem==='earth'&&Number(p.offensive?.magic)>=75);
 return guaranteed?{...opts,overrides:{...opts.overrides,accuracy:1}}:opts;
}


// Apply target settings at the engine boundary. Reuse native hit distributions,
// TTK recurrence, immunity and phase damage rules; do not multiply displayed
// DPS alone, which would leave hit/TTK and special calculations inconsistent.
export function createRaidCalc(e,p,m,opts={}){
 const c=new e.PlayerVsNPCCalc(p,m,raidCalcOptions(p,m,opts)),mods=m.gpMechanics||{};
 if(mods.backstab&&typeof c.getDistribution==='function'){
  const original=c.getDistribution.bind(c);let transformed;
  c.getDistribution=()=>{if(!transformed){const d=original();transformed=typeof d.scaleDamage==='function'?d.scaleDamage(11,10):d;}return transformed;};
 }
 if(m.gpStopHp>0&&typeof c.getHtk==='function'&&c.monster?.inputs){
  const htk=c.getHtk.bind(c);
  c.getHtk=()=>{c.getDistribution();const original=c.monster.inputs.monsterCurrentHp;
   c.monster.inputs.monsterCurrentHp=Math.max(0,original-m.gpStopHp);
   try{return htk()}finally{c.monster.inputs.monsterCurrentHp=original;}
  };
 }
 if(mods.dodgeExplosions||mods.verzikStep){
  const original=c.getExpectedAttackSpeed?.bind(c)||c.getAttackSpeed?.bind(c);
  if(original)c.getExpectedAttackSpeed=()=>{let speed=original();
   if(mods.dodgeExplosions)speed=Math.max(2,speed-3);
   // User-selected average: one lost tick per three melee attacks.
   if(mods.verzikStep&&['stab','slash','crush'].includes(p.style?.type))speed+=1/3;
   return speed;
  };
 }
 return c;
}
export function specialEnergyCost(m,base){return m.gpMechanics?.overlyDraining&&base>0?100:base;}
