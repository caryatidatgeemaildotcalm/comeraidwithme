import { createRaidCalc } from './raid-model.mjs';
// Spell requirements and supported autocasts: OSRS Wiki Combat spells / Autocast.
// Damage, accuracy, elemental weakness and weapon effects are evaluated by the Wiki engine.
const levels={
 'Crumble Undead':39,'Iban Blast':50,'Magic Dart':50,'Saradomin Strike':60,'Claws of Guthix':60,'Flames of Zamorak':60,
 'Ghostly Grasp':35,'Skeletal Grasp':56,'Undead Grasp':79,'Inferior Demonbane':44,'Superior Demonbane':62,'Dark Demonbane':82,
 'Bind':20,'Snare':50,'Entangle':79,'Confuse':3,'Weaken':11,'Curse':19,'Vulnerability':66,'Enfeeble':73,'Stun':80,'Tele Block':85,'Dark Lure':50,'Lesser Corruption':64,'Greater Corruption':85
};
const elements=['Wind','Water','Earth','Fire'];
for(const [tier,req] of Object.entries({Strike:[1,5,9,13],Bolt:[17,23,29,35],Blast:[41,47,53,59],Wave:[62,65,70,75],Surge:[81,85,90,95]}))elements.forEach((el,i)=>levels[el+' '+tier]=req[i]);
for(const [tier,req] of Object.entries({Rush:[50,52,56,58],Burst:[62,64,68,70],Blitz:[74,76,80,82],Barrage:[86,88,92,94]}))['Smoke','Shadow','Blood','Ice'].forEach((el,i)=>levels[el+' '+tier]=req[i]);
export const spellLevel=sp=>levels[typeof sp==='string'?sp:sp?.name]??Infinity;
export const isPowered=w=>/^(Powered Staff|Powered Wand|Powered Book|Salamander)$/i.test(w?.category||'');
const ancient=/^(ancient staff|ancient sceptre|(?:smoke|shadow|blood|ice) ancient sceptre|thammaron's sceptre \(a\)|accursed sceptre \(a\)|ahrim's staff|blue moon spear|master wand|dragon hunter wand|kodai wand|nightmare staff|eldritch nightmare staff|volatile nightmare staff)/i;
const arceuus=/^(skull sceptre \(i\)|slayer's staff|ahrim's staff|blue moon spear|staff of the dead|toxic staff of the dead|purging staff|master wand|kodai wand)/i;
export function canCast(sp,w,st,m){
 if(!sp||st?.type!=='magic')return false;
 if(sp.name.includes('Demonbane')&&!(m?.attributes||[]).includes('demon'))return false;
 if(sp.name==='Crumble Undead'&&!(m?.attributes||[]).includes('undead'))return false;
 const n=w?.name||'';
 if(sp.name==='Iban Blast'&&!/^Iban's staff/i.test(n))return false;
 if(sp.name==='Magic Dart'&&!/slayer's staff|staff of (?:the dead|light|balance)/i.test(n))return false;
 if(sp.name==='Saradomin Strike'&&!/saradomin staff|staff of light/i.test(n))return false;
 if(sp.name==='Claws of Guthix'&&!/guthix staff|void knight mace|staff of balance/i.test(n))return false;
 if(sp.name==='Flames of Zamorak'&&!/zamorak staff|staff of the dead|thammaron's sceptre|accursed sceptre/i.test(n))return false;
 if(st.stance==='Manual Cast')return true;
 if(!/autocast/i.test(st.stance||'')||isPowered(w))return false;
 if(sp.spellbook==='ancient')return ancient.test(n);
 if(sp.spellbook==='arceuus')return arceuus.test(n);
 if(sp.element)return /staff|wand|crozier|sceptre|spear/i.test(n);
 return /skull sceptre|void knight mace|slayer's staff|iban's staff|staff of (?:the dead|light|balance)|toxic staff of the dead|sceptre \(a\)/i.test(n);
}
export function magicSpellOptions(e,p,m,{book='standard',selection='auto'}={}){
 const w=p.equipment.weapon,st=p.style;
 if(st?.type!=='magic')return [null];
 const intrinsic=!/cast/i.test(st.stance||'')&&isPowered(w);
 if(intrinsic)return [null];
 if(selection==='')return [];
 const level=(Number(p.skills.magic)||1)+(Number(p.boosts?.magic)||0);
 const valid=(sp)=>sp.spellbook===book&&spellLevel(sp)<=level&&canCast(sp,w,st,m);
 if(selection!=='auto'){const sp=e.spells[Number(selection)];return sp&&valid(sp)?[sp]:[];}
 // Do not turn an ordinary powered weapon into an accidental manually cast spell.
 if(isPowered(w))return [];
 const available=e.spells.filter(sp=>sp.max_hit>0&&valid(sp));
 const best=xs=>xs.sort((a,b)=>spellLevel(b)-spellLevel(a))[0];
 const opts=[];
 if(book==='standard'){
  const weak=m.weakness?.element==='wind'?'air':m.weakness?.element;
  // Strongest accessible spell of the matching elemental family and one
  // alternate family; elemental tier max-hit scaling is handled by the engine.
  for(const el of ['air','water','earth','fire']){const sp=best(available.filter(x=>x.element===el));if(sp)opts.push(sp);}
  if(weak)opts.sort((a,b)=>Number(b.element===weak)-Number(a.element===weak));
  opts.push(...available.filter(x=>!x.element));
 }else if(book==='ancient'){
  for(const kind of ['Ice','Blood','Smoke','Shadow']){const sp=best(available.filter(x=>x.name.startsWith(kind+' ')));if(sp)opts.push(sp);}
 }else if(book==='arceuus'){
  for(const ending of ['Demonbane','Grasp']){const sp=best(available.filter(x=>x.name.endsWith(ending)));if(sp)opts.push(sp);}
 }
 return [...new Set(opts)];
}
export function resolveMagic(e,p,m,settings=p.gpMagic,result=null){
 if(p.style?.type!=='magic'){p.spell=null;return true;}
 const opts=magicSpellOptions(e,p,m,settings||{});
 if(!opts.length){p.spell=null;return false;}
 if(opts.length===1){p.spell=opts[0];return true;}
 let best=opts[0],value=-Infinity;
 for(const sp of opts){p.spell=sp;try{const v=createRaidCalc(e,structuredClone(p),structuredClone(m)).getDps();if(Number.isFinite(v)&&v>value){best=sp;value=v;}}catch{}}
 p.spell=best;if(result&&Number.isFinite(value))result.dps=value;return true;
}
