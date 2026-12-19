import {CONSUMABLES} from './consumables.mjs';

import {RUNE_IDS} from './runes.mjs';

const atlases=await Promise.all(['./assets/items/','./assets/items/supplies/','./assets/items/runes/','./assets/items/dragon-supplies/'].map(async path=>{
 const root=new URL(path,import.meta.url);
 const manifest=await fetch(new URL('manifest.json',root))
  .then(response=>response.ok?response.json():{}).catch(()=>({}));
 return {root,manifest};
}));

export function inventoryLabel(entry){
 if(entry.kind==='gear')return entry.item.name;
 if(entry.kind==='rune')return entry.name+' rune ('+entry.quantity+')';
 return CONSUMABLES[entry.name].icons.length===1?entry.name:`${entry.name}(${entry.doses})`;
}

export function inventoryIcon(entry,label=inventoryLabel(entry)){
 const id=entry.kind==='gear'?entry.item.id:entry.kind==='rune'?RUNE_IDS[entry.name]:CONSUMABLES[entry.name].icons[entry.doses-1];
 const icon=itemIcon(id,label);
 if(icon&&entry.kind==='rune'){
  const count=document.createElement('span');
  count.className='inventory-quantity';
  count.textContent=entry.quantity>=1000000?Math.floor(entry.quantity/1000000)+'M':entry.quantity>=10000?Math.floor(entry.quantity/1000)+'K':entry.quantity;
  icon.append(count);
 }
 return icon;
}

export function itemIcon(id,label){
 for(const {root,manifest} of atlases){
  const data=manifest[id];
  if(!data)continue;
  const icon=document.createElement('span');
  icon.className='item-icon';
  icon.setAttribute('role','img');
  icon.setAttribute('aria-label',label);
  icon.style.backgroundImage=`url("${new URL('item-icons-'+String(data.page).padStart(2,'0')+'.png',root)}")`;
  icon.style.setProperty('--icon-x',`${-data.x}px`);
  icon.style.setProperty('--icon-y',`${-data.y}px`);
  return icon;
 }
 return null;
}
