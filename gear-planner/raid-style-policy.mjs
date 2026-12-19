// Recommendation rules apply to raid-wide targets only. The DPS calculator
// continues to use the combat engine's own attack restrictions.
const melee=['melee'],ranged=['ranged'],magic=['magic'];
const distance=['ranged','magic'],meleeRanged=['melee','ranged'];
const groups={
 toa:{Zebak:distance},
 tob:{Maiden:meleeRanged,Bloat:melee,Sotetseg:melee,Xarpus:meleeRanged,Verzik:melee},
 cox:{Tekton:melee,Vespula:distance,Guardians:melee,'Lizardman Shamans':ranged,'Skeletal Mystics':ranged,Muttadiles:ranged},
 tfa:{'Dreadnoth the Jellied':distance,"Dagon'Hai Trio":ranged,Xarth:ranged},
};
const stylesByPhase={
 cox:{
  'Vasa Nistirio':distance,'Glowing Crystal':melee,
  'Melee Vanguard':magic,'Ranged Vanguard':melee,'Mage Vanguard':ranged,
  'Melee Hand':melee,'Mage Hand':magic,Head:ranged,
 },
 tfa:{'Archive Guardian (Flying)':distance,'Ocellus P1':ranged,'Ocellus P2':ranged},
};
const splitPhases={
 toa:{
  Akkha:[['Main fight',distance,1],['Final stand',melee,.2]],
  'Warden P2':[['Ranged window',ranged,.5,{coreExposed:false}],['Magic window',magic,.5,{coreExposed:false}],['Exposed core',melee,1,{coreExposed:true}]],
 },
 tfa:{
  Moia:[['P1',distance,2/3],['P2',meleeRanged,1/3]],
  'Ocellus P3':[['Melee',melee,.5,{untethered:false}],['Ranged',ranged,.5]],
  'Ocellus P4':[['Melee',melee,.5],['Ranged',ranged,.5]],
 },
};

export function raidRecommendationPhases(target){
 const label=target.gpLabel,raid=target.gpRaid;
 const split=Object.hasOwn(splitPhases[raid]??{},label)?splitPhases[raid][label]:null;
 if(split)return split.map(([phase,styles,hpFraction,mechanics])=>({
  label:label+' · '+phase,styles,hpFraction,mechanics,
 }));
 const styles=stylesByPhase[raid]?.[label]??groups[raid]?.[target.gpEncounter]
  ??(target.gpRequiredStyle?[target.gpRequiredStyle]:null);
 return [{label,styles,hpFraction:1}];
}

export function isRaidRecommendationStyleAllowed(target,style){
 const family=['stab','slash','crush'].includes(style)?'melee':style;
 return !target.gpRecommendationStyles||target.gpRecommendationStyles.includes(family);
}
