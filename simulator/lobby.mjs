import * as planner from '../gear-planner/gear-planner-engine.mjs';
import {itemLabel,matchesEquipmentStyles,searchRelevant} from '../gear-planner/gear-planner.mjs';
import {bosses,collections} from '../boss-atlas/data.mjs';
import {createTileArt,sortDifficulty} from '../boss-atlas/boss-atlas.mjs';
import {createEffects} from '../boss-atlas/effects.mjs';
import {isHunllef} from './hunllef-encounter.mjs';
import {COMBAT_SKILL_NAMES,LOADOUT_KEY,SLOTS,encodeEquipment,decodeEquipment,decodePracticeSkills,readPlannerSkills,decodeInventory,encodeInventory,INVENTORY_EQUIPMENT,INVENTORY_SIZE,plannerKit,readPlannerLoadouts,swapInventory} from './player-kit.mjs';
import {bindInventoryInput} from './inventory-input.mjs';

import {CONSUMABLES} from './consumables.mjs';
import {inventoryIcon,inventoryLabel} from './item-icons.mjs';
import {arenaLayout} from './arena-layout.mjs';

import {RUNE_IDS} from './runes.mjs';

const $=id=>document.getElementById(id);
const loadouts=new Map(readPlannerLoadouts(localStorage).map(kit=>[kit.id,kit]));
const params=new URLSearchParams(location.search);
const presetKey='crwm-inventory-presets-v1';
const encounter=params.get('encounter')??'mole';
const gauntletKeys=['crystalWeapon','crystalSwitch','crystalArmour'];
for(const key of gauntletKeys){
 if(params.has(key)&&[...$(key).options].some(option=>option.value===params.get(key)))$(key).value=params.get(key);
 $(key).onchange=()=>{syncCrystalWeapons();updateLinks();};
}
function syncCrystalWeapons(){
 const starting=$('crystalWeapon').value,swap=$('crystalSwitch');
 for(const option of swap.options)option.disabled=option.value===starting;
 if(swap.selectedOptions[0]?.disabled)swap.value=[...swap.options].find(option=>!option.disabled).value;
}
syncCrystalWeapons();
const gearSelect=$('loadout'),switchSelect=$('switches'),presetSelect=$('inventoryPreset');
for(const kit of loadouts.values()){
 for(const select of [gearSelect,switchSelect])select.add(new Option(kit.name,kit.id));
}
if(loadouts.has(params.get('loadout')))gearSelect.value=params.get('loadout');
if(loadouts.has(params.get('switches')))switchSelect.value=params.get('switches');

const accountSkills=readPlannerSkills(localStorage);
const initialStats=decodePracticeSkills(params.get('skills'));
const statToggle=$('manualCombatStats'),statInputs={};
statToggle.checked=Boolean(initialStats);
$('practiceStats').open=statToggle.checked;
for(const [skill,name] of Object.entries(COMBAT_SKILL_NAMES)){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='number';
 input.min=skill==='hp'?'10':'1';
 input.max='99';
 label.append(name+' ',input);
 $('combatStatInputs').append(label);
 statInputs[skill]=input;
 input.oninput=()=>updateLinks();
}
const defaultLevels=()=>loadouts.get(gearSelect.value)?.skills??accountSkills;
function updateStatInputs(overrides){
 for(const [skill,input] of Object.entries(statInputs)){
  input.value=overrides?.[skill]??defaultLevels()[skill];
  input.disabled=!statToggle.checked;
 }
}
function selectedSkills(){
 if(!statToggle.checked)return null;
 return Object.fromEntries(Object.entries(statInputs).map(([key,input])=>
  [key,Math.max(Number(input.min),Math.min(99,Math.trunc(input.valueAsNumber)||defaultLevels()[key]))]));
}
statToggle.onchange=()=>{
 for(const input of Object.values(statInputs))input.disabled=!statToggle.checked;
 updateLinks();
};
updateStatInputs(initialStats);
let equipmentOverride=decodeEquipment(params.get('equipment'));
const startingKit=()=>plannerKit(loadouts,gearSelect.value,switchSelect.value,encounter,undefined,accountSkills,selectedSkills(),equipmentOverride);
let custom=decodeInventory(params.get('inventory'));
let slots=custom??startingKit().inventory;
let selected=0;
const slotGrid=$('inventorySlots');
const buttons=Array.from({length:INVENTORY_SIZE},(_,i)=>{
 const button=document.createElement('button');
 button.type='button';
 button.dataset.slotIndex=i;
 slotGrid.append(button);
 return button;
});
const runeCount=$('runeCount');
const runes=Object.keys(RUNE_IDS).map(name=>({name,label:name+' rune',category:'runes'}));
const supplies=Object.entries(CONSUMABLES).map(([name,effect])=>({
 name,label:name,maxDoses:effect.icons.length,category:effect.heal?'food':'potions',
}));
const gearItems=INVENTORY_EQUIPMENT.map(item=>({
 item,label:item.name+(item.version&&item.version!=='Normal'?' ('+item.version+')':''),category:'equipment',
}));
const catalogById=new Map(gearItems.map(row=>[row.item.id,row]));
const popularGear=[1215,12954,4151,9185,9144,9244,12926,20997,25865,26219,13576,27690,11802,22325,6570,21295,13239,22981];
const picker=$('inventoryChoices'),search=$('inventorySearch'),doseSelect=$('inventoryDoses');
const categories=[...document.querySelectorAll('[data-item-category]')];
let category='food';

function fitInventory(){
 let requested=100;
 try{requested=Math.min(200,Math.max(50,Number(JSON.parse(localStorage.getItem('crwm-combat-ui-v1'))?.scale)||100));}catch{}
 const {panelScale}=arenaLayout(document.documentElement.clientWidth,innerHeight,requested/100,/Mobi/.test(navigator.userAgent));
 const panel=$('inventorySlots').parentElement;
 panel.style.setProperty('--ui',String(Math.min(panelScale,panel.parentElement.clientWidth/204)));
}
window.addEventListener('resize',fitInventory);

function updateLinks(){
 const serialized=custom?encodeInventory(slots):'';
 for(const link of document.querySelectorAll('[data-encounter]')){
  const target=new URL('./arena.html',location.href);
  target.searchParams.set('encounter',link.dataset.encounter);
  if(isHunllef(link.dataset.encounter))for(const key of gauntletKeys)target.searchParams.set(key,$(key).value);
  if(gearSelect.value)target.searchParams.set('loadout',gearSelect.value);
  if(switchSelect.value)target.searchParams.set('switches',switchSelect.value);
  if(equipmentOverride)target.searchParams.set('equipment',encodeEquipment(equipmentOverride));
  if(serialized)target.searchParams.set('inventory',serialized);
  const skills=selectedSkills();
  if(skills)target.searchParams.set('skills',JSON.stringify(skills));
  if(params.has('webgl'))target.searchParams.set('webgl','1');
  link.href=target.href;
 }
}
const gearPresetKey='crwm-equipment-presets-v1';
const gearPicker=$('gearPicker'),gearSearch=$('gearSearch'),gearPreset=$('gearPreset');
const gearStyles=[...document.querySelectorAll('#gearStyleFilters input')];
for(const input of gearStyles)input.onchange=showGearChoices;
function plannerPreferences(){
 try{return JSON.parse(localStorage.getItem(LOADOUT_KEY)||'{}')??{};}
 catch{return {};}
}
const slotSprites=[156,157,158,166,159,161,162,163,164,165,160];
let gearSlot=null;
function gearChanged(){
 if(!custom)slots=startingKit().inventory;
 showGear();showSlots();updatePicker();updateLinks();
}
function setGear(item){
 const slot=item?.slot??gearSlot;
 if(!slot)return;
 const equipment={...startingKit().equipment,[slot]:item};
 if(equipment.weapon?.isTwoHanded){
  if(slot==='shield'&&item)equipment.weapon=null;
  else equipment.shield=null;
 }
 equipmentOverride=equipment;
 gearPicker.close();
 gearChanged();
}
function openGearPicker(slot=null){
 gearSlot=slot;
 gearSearch.value='';
 $('gearPickerTitle').textContent=slot?'Choose '+slot:'Select Any Slot';
 $('emptyGearSlot').hidden=!slot;
 showGearChoices();
 gearPicker.showModal();
 gearSearch.focus();
}
function showGear(){
 const equipment=startingKit().equipment;
 const any=document.createElement('button'),clear=document.createElement('button');
 any.type='button';any.className='lobby-gear-slot';any.style.gridArea='any';any.textContent='Select Any Slot';
 any.onclick=()=>openGearPicker();
 clear.type='button';clear.className='lobby-gear-slot';clear.style.gridArea='clear';clear.textContent='Clear equipment';
 clear.onclick=()=>{equipmentOverride=Object.fromEntries(SLOTS.map(slot=>[slot,null]));gearChanged();};
 $('startingGearItems').replaceChildren(any,clear,...SLOTS.map((slot,index)=>{
  const button=document.createElement('button'),label=document.createElement('small'),name=document.createElement('span');
  const item=equipment[slot];
  button.type='button';button.className='lobby-gear-slot';button.style.gridArea=slot;
  label.textContent=slot;name.textContent=item?.name??'Empty';
  const icon=item?inventoryIcon({kind:'gear',item},item.name):document.createElement('img');
  if(icon){
   if(!item){icon.src='./assets/ui/slot-'+slotSprites[index]+'.png';icon.alt='';icon.onerror=()=>icon.remove();}
   button.append(label,icon,name);
  }else button.append(label,name);
  button.title=slot+': '+name.textContent;
  button.onclick=()=>openGearPicker(slot);
  return button;
 }));
}
function showGearChoices(){
 const query=gearSearch.value.trim().toLowerCase();
 const preferred=plannerPreferences();
 const favorites=new Set(preferred.favoriteEquipmentIds??[]);
 const styles=gearStyles.filter(input=>input.checked).map(input=>input.value);
 const options=gearItems.filter(row=>(!gearSlot||row.item.slot===gearSlot)&&(query?row.label.toLowerCase().includes(query):searchRelevant(row.item))&&matchesEquipmentStyles(row.item,styles,planner));
 options.sort((a,b)=>Number(favorites.has(b.item.id))-Number(favorites.has(a.item.id))||a.label.localeCompare(b.label));
 $('gearMatchCount').textContent=options.length+(options.length===1?' item':' items')+(options.length>60?' ? first 60 shown':'');
 $('gearChoices').replaceChildren(...options.slice(0,60).map(row=>{
  const entry=document.createElement('div'),button=document.createElement('button'),favorite=document.createElement('button');
  button.type=favorite.type='button';
  const name=itemLabel(row.item);
  const icon=inventoryIcon({kind:'gear',item:row.item},name);
  if(icon)button.append(icon);
  button.append(name);button.onclick=()=>setGear(row.item);
  const saved=favorites.has(row.item.id);
  favorite.textContent=saved?'?':'?';
  favorite.title=saved?'Remove favorite':'Favorite';
  favorite.setAttribute('aria-label',favorite.title+' '+name);
  favorite.onclick=()=>{
   const current=plannerPreferences(),updated=new Set(current.favoriteEquipmentIds??[]);
   if(updated.has(row.item.id))updated.delete(row.item.id);else updated.add(row.item.id);
   try{localStorage.setItem(LOADOUT_KEY,JSON.stringify({...current,favoriteEquipmentIds:[...updated]}));}
   catch{$('gearMatchCount').textContent='The browser could not save this favorite.';return;}
   showGearChoices();
  };
  entry.append(favorite,button);
  return entry;
 }));

}
function gearPresets(){
 try{return Object.entries(JSON.parse(localStorage.getItem(gearPresetKey)||'{}')).filter(([,raw])=>decodeEquipment(raw));}
 catch{return [];}
}
function refreshGearPresets(name=''){
 gearPreset.replaceChildren(new Option('Choose a preset',''),...gearPresets().map(([key])=>new Option(key,key)));
 gearPreset.value=name;
 $('loadGearPreset').disabled=!name;
}
gearSearch.oninput=showGearChoices;
$('emptyGearSlot').onclick=()=>setGear(null);
gearPreset.onchange=()=>{$('loadGearPreset').disabled=!gearPreset.value;};
$('loadGearPreset').onclick=()=>{
 const saved=gearPresets().find(([name])=>name===gearPreset.value);
 if(!saved)return;
 equipmentOverride=decodeEquipment(saved[1]);
 $('gearPresetName').value=saved[0];
 gearChanged();
 $('gearStatus').textContent='Loaded '+saved[0]+'.';
};
$('saveGearPreset').onclick=()=>{
 const name=$('gearPresetName').value.trim();
 if(!name){$('gearPresetName').focus();return;}
 const data=Object.fromEntries(gearPresets());
 try{localStorage.setItem(gearPresetKey,JSON.stringify({...data,[name]:encodeEquipment(startingKit().equipment)}));}
 catch{$('gearStatus').textContent='The browser could not save this preset.';return;}
 refreshGearPresets(name);
 $('gearStatus').textContent='Saved '+name+'.';
};
refreshGearPresets();
function showSlots(){
 buttons.forEach((button,i)=>{
  const entry=slots[i],name=entry?inventoryLabel(entry):'Empty';
  const previous=button.dataset.itemKey;
  const key=entry?.kind==='gear'?String(entry.item.id):name;
  if(previous!==key){
   const icon=entry&&inventoryIcon(entry,name);
   button.replaceChildren(...(icon?[icon]:entry?[name]:[]));
   button.title=name;
   button.setAttribute('aria-label','Slot '+(i+1)+', '+name);
   button.dataset.itemKey=key;
  }
  button.setAttribute('aria-pressed',String(i===selected));
 });
 $('editSlot').textContent='Slot '+(selected+1);
}
function choiceEntry(row){
 if(row.category==='runes')return {kind:'rune',name:row.name,quantity:Math.min(2147483647,Math.max(1,Math.trunc(runeCount.valueAsNumber)||1))};
 return row.item?{kind:'gear',item:row.item}:
  {kind:'supply',name:row.name,doses:Math.min(row.maxDoses,Number(doseSelect.value))};
}
function updatePicker(){
 const query=search.value.trim().toLowerCase();
 let rows;
 if(query){
  rows=[...supplies,...runes,...gearItems].filter(row=>row.label.toLowerCase().includes(query));
 }else if(category==='equipment'){
  const starter=startingKit();
  const common=[...starter.inventory.filter(entry=>entry?.kind==='gear').map(entry=>entry.item.id),...popularGear];
  rows=[...new Set(common)].map(id=>catalogById.get(id)).filter(Boolean);
 }else{
  rows=[...supplies,...runes].filter(row=>row.category===category);
 }
 for(const button of categories)button.setAttribute('aria-pressed',String(!query&&button.dataset.itemCategory===category));
 $('runeCountLabel').hidden=!rows.some(row=>row.category==='runes');
 $('doseLabel').hidden=!rows.some(row=>row.maxDoses>1);
 $('inventoryMatches').hidden=rows.length>0&&rows.length<=60;
 $('inventoryMatches').textContent=rows.length>60?'Showing the first 60 matches. Narrow your search for more.':'No matching items.';
 picker.replaceChildren(...rows.slice(0,60).map(row=>{
  const button=document.createElement('button');
  button.type='button';
  const entry=choiceEntry(row),name=inventoryLabel(entry);
  const icon=inventoryIcon(entry,name);
  if(icon)button.append(icon);
  const caption=document.createElement('span');
  caption.textContent=row.label;
  button.append(caption);
  button.title=row.item?row.label:name;
  button.setAttribute('aria-label','Add '+button.title);
  button.onclick=()=>{
   slots[selected]=choiceEntry(row);
   selected=Math.min(slots.length-1,selected+1);
   recordEdit();
  };
  return button;
 }));
}
function recordEdit(){
 custom=slots;
 showSlots();
 updateLinks();
}
bindInventoryInput(slotGrid,{
 hasItem:index=>Boolean(slots[index]),
 select:index=>{selected=index;showSlots();},
 swap:(from,to)=>{if(swapInventory(slots,from,to)){selected=to;recordEdit();}},
});
search.oninput=updatePicker;
doseSelect.onchange=runeCount.onchange=updatePicker;
for(const button of categories)button.onclick=()=>{
 category=button.dataset.itemCategory;
 search.value='';
 updatePicker();
};
$('clearInventoryItem').onclick=()=>{slots[selected]=null;recordEdit();};
$('clearInventory').onclick=()=>{slots=Array(INVENTORY_SIZE).fill(null);selected=0;recordEdit();};
$('resetInventory').onclick=()=>{
 custom=null;
 slots=startingKit().inventory;
 showSlots();
 updateLinks();
};
gearSelect.onchange=()=>{equipmentOverride=null;switchSelect.onchange();};
switchSelect.onchange=()=>{
 if(!statToggle.checked)updateStatInputs();
 if(!custom)slots=startingKit().inventory;
 showGear();
 showSlots();
 updatePicker();
 updateLinks();
};

function readPresets(){
 try{
  const rows=JSON.parse(localStorage.getItem(presetKey)||'[]');
  return Array.isArray(rows)?rows.filter(preset=>preset&&typeof preset.name==='string'&&typeof preset.inventory==='string'):[];
 }catch{return [];}
}
function refreshPresets(name=''){
 presetSelect.replaceChildren(new Option('Choose a preset',''),...readPresets().map(row=>new Option(row.name,row.name)));
 presetSelect.value=name;
 $('loadPreset').disabled=!presetSelect.value;
}
const status=text=>{$('inventoryStatus').textContent=text;};
presetSelect.onchange=()=>{$('loadPreset').disabled=!presetSelect.value;};
$('savePreset').onclick=()=>{
 const name=$('presetName').value.trim();
 if(!name){status('Enter a name for this preset.');$('presetName').focus();return;}
 const row={name,loadout:gearSelect.value,switches:switchSelect.value,inventory:encodeInventory(slots),equipment:equipmentOverride?encodeEquipment(equipmentOverride):null};
 const presets=readPresets().filter(preset=>preset.name!==name);
 try{localStorage.setItem(presetKey,JSON.stringify([...presets,row]));}
 catch{status('The browser could not save this preset.');return;}
 refreshPresets(name);
 status('Saved '+name+'.');
};
$('loadPreset').onclick=()=>{
 const preset=readPresets().find(row=>row.name===presetSelect.value);
 const restored=decodeInventory(preset?.inventory);
 if(!restored){status('This preset could not be loaded.');return;}
 const missing=[preset.loadout,preset.switches].filter(id=>id&&!loadouts.has(id));
 equipmentOverride=decodeEquipment(preset.equipment);
 gearSelect.value=loadouts.has(preset.loadout)?preset.loadout:'';
 switchSelect.value=loadouts.has(preset.switches)?preset.switches:'';
 $('presetName').value=preset.name;
 slots=restored;
 if(!statToggle.checked)updateStatInputs();
 showGear();
 recordEdit();
 updatePicker();
 status(missing.length?'Inventory loaded. A linked Gear Planner loadout is no longer available.':'Loaded '+preset.name+'.');
};
refreshPresets();
fitInventory();
showGear();
showSlots();
updatePicker();
updateLinks();

async function showEncounterTiles(){
 const published=await fetch('../boss-atlas/difficulty-ranks.json').then(response=>response.json()).catch(()=>({}));
 const art=createTileArt(createEffects(),()=>published);
 const rows=[...document.querySelectorAll('[data-encounter]')].map(link=>{
  const title=link.querySelector('strong').textContent;
  const moon=collections['Moons of Peril'].encounters.find(entry=>entry.name===title);
  const atlasName=({hunllef:'The Gauntlet','corrupted-hunllef':'The Corrupted Gauntlet'})[link.dataset.encounter]??(moon?'Moons of Peril':title);
  const atlas=bosses.find(entry=>entry.name===atlasName);
  const key=moon&&published[atlasName+':'+title]?atlasName+':'+title:atlasName;
  return {link,title,atlas,moon,key};
 });
 rows.sort((a,b)=>sortDifficulty(a.key,b.key,published)||a.title.localeCompare(b.title));
 for(const {link,title,atlas,moon,key} of rows){
  const rankItem={...atlas,name:key.includes(':')?title:atlas.name};
  const parent=key.includes(':')?{name:atlas.name}:undefined;
  const label=document.createElement('strong');
  label.textContent=title;
  const icon=art.icon(moon?.icon?{...atlas,icon:moon.icon}:atlas);
  link.classList.add('ba-tile');
  link.replaceChildren(art.aura(icon,rankItem,parent),label,art.badges(atlas),art.rank(rankItem,parent));
  $('bossTiles').append(link);
 }
}
showEncounterTiles();
