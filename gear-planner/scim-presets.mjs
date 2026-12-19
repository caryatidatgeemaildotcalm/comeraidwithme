const storageKey='osrs-custom-equipment-presets';
const slots={head:'head',cape:'cape',neck:'amulet',weapon:'weapon',body:'body',shield:'shield',legs:'legs',hands:'hands',feet:'boots',ring:'ring'};
const encounters=['lobby','jad','yama_p3','sol_heredit','inferno','duke','zulrah','vardorvis','great_olm',
 'colosseum','araxxor','alchemical_hydra','doom_of_mokhaiotl','maggot_king','phosanis_nightmare','corrupted_hunllef','mad_angel'];

export function saveScimEquipmentPreset(storage,id,name,load,equipment){
 const itemFor=slot=>load[slot]!==''&&load[slot]!=null?equipment[Number(load[slot])]:null;
 const worn=Object.fromEntries(Object.entries(slots).flatMap(([slot,key])=>{
  const item=itemFor(slot);
  return item?.slot===slot&&Number.isInteger(item.id)&&item.id>0?[[key,item.id]]:[];
 }));
 const ammo=itemFor('ammo');
 const dart=Number(load.dart);
 const presetId='crwm-'+id;
 const raw=JSON.parse(storage.getItem(storageKey)??'{}');
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Simulator presets could not be read.');
 for(const encounter of encounters){
  const presets=raw[encounter]??[];
  if(!Array.isArray(presets))throw Error('Simulator presets could not be read.');
  const existing=presets.find(row=>row?.id===presetId);
  const others=presets.filter(row=>row?.id!==presetId);
  const base=(name.trim()||'Loadout')+' (Gear Planner)';
  let title=base;
  for(let n=2;others.some(row=>row?.name?.toLowerCase()===title.toLowerCase());n++)title=base+' '+n;
  const loadout={
   equipment:worn,
   inventory:existing?.loadout?.inventory??Array(28).fill(null),
   supplies:{
    ...existing?.loadout?.supplies,
    equippedAmmo:ammo?.slot==='ammo'?{id:ammo.id}:null,
    blowpipe:/blowpipe/i.test(itemFor('weapon')?.name??'')&&Number.isInteger(dart)&&dart>0?{id:dart}:null,
   },
  };
  raw[encounter]=[...others,{id:presetId,name:title,loadout}];
 }
 storage.setItem(storageKey,JSON.stringify(raw));
}
