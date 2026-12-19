import {canCast} from '../gear-planner/magic-model.mjs';
import {spells as plannerSpells} from '../gear-planner/gear-planner-engine.mjs';
import * as engine from './engine.mjs';
import {start} from './renderer.mjs';
import {canSummonThrall,thrallRecipe} from './thrall.mjs';
import {spellKey as spellKeyFor} from './combat-spells.mjs';
import {spellRequirements} from './spell-requirements.mjs';
import {gauntletKit,isHunllef} from './hunllef-encounter.mjs';
import {inventoryRunes,decodeEquipment,decodePracticeSkills,readPlannerSkills,supplyRecovery,decodeInventory,INVENTORY_SIZE,kitCommand,kitStyles,plannerKit,PRAYERS,readPlannerLoadouts,SLOTS,SPELLS,specialCost,spellAvailable,swapInventory} from './player-kit.mjs';
import {arenaLayout,DESKTOP_TABS,MOBILE_TABS} from './arena-layout.mjs';
import {CONSUMABLES} from './consumables.mjs';
import {inventoryIcon,inventoryLabel,itemIcon} from './item-icons.mjs';
import {bindInventoryInput} from './inventory-input.mjs';
import {createMinimap} from './arena-minimap.mjs';
import {createArenaAudio,DEFAULT_SOUND_VOLUME} from './arena-sounds.mjs';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const encounter=engine.encounterId(params.get('encounter'));
const name=engine.encounterName(encounter);
const STORAGE='crwm-combat-ui-v1';
const defaults={inventory:'F1',equipment:'F2',prayer:'F3',magic:'F4',settings:'F5',pause:'Space',special:'KeyX',run:'KeyR',
 magicProtect:'Digit1',rangedProtect:'Digit2',meleeProtect:'Digit3',food:'KeyE',potion:'KeyP',
 left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown'};
const controlNames={magicProtect:'Protect from Magic',rangedProtect:'Protect from Missiles',meleeProtect:'Protect from Melee',left:'Camera left',right:'Camera right',up:'Camera up',down:'Camera down',food:'Eat food',potion:'Drink prayer potion'};
const RANGED_STYLE_ART={Bow:'bow',Crossbow:'crossbows',Thrown:'thrown'};
const SDK_PRAYER_NAMES=[
 'Thick Skin','Burst of Strength','Clarity of Thought','Sharp Eye','Mystic Will',
 'Rock Skin','Superhuman Strength','Improved Reflexes','Rapid Restore','Rapid Heal',
 'Protect Item','Hawk Eye','Mystic Lore','Steel Skin','Ultimate Strength',
 'Incredible Reflexes','Protect from Magic','Protect from Missiles','Protect from Melee','Eagle Eye',
 'Mystic Might','Retribution','Redemption','Smite','Preserve','Chivalry','Piety','Rigour','Augury',
];
const STYLE_ART={
 Whip:['unusedsofar/whip/286_0','unusedsofar/whip/287_0','swords/block'],
 Unarmed:['unusedsofar/unarmed/247_0','unusedsofar/unarmed/248_0','unusedsofar/unarmed/249_0'],
 Staff:['staff/accurate','staff/aggressive','staff/defensive'],
 Scythe:['scythe/accurate','scythe/aggressiveslash','scythe/aggressivecrush','scythe/defensive'],
 Chinchompas:['chinchompas/short','chinchompas/medium','chinchompas/long'],
};
function attackStyleArt(category,style,index){
 const ranged=RANGED_STYLE_ART[category],name=style.name.toLowerCase();
 if(ranged&&['accurate','rapid','longrange'].includes(name))return `${ranged}/${name}`;
 return STYLE_ART[category]?.[index]??(['block','chop','lunge','slash'].includes(name)?`swords/${name}`:null);
}
function readSettings(){
 try{return JSON.parse(localStorage.getItem(STORAGE)||'{}')??{};}catch{return {};}
}
const saved=readSettings();
const prefs={scale:Math.min(200,Math.max(50,Number(saved.scale)||100)),metronome:!!saved.metronome,path:!!saved.path,keys:{...defaults,...saved.keys},order:Array.isArray(saved.order)?saved.order:[]};
prefs.jadTextCues=Boolean(saved.jadTextCues);
prefs.simplifiedFloor=Boolean(saved.simplifiedFloor);
prefs.renderQuality=saved.renderQuality==='performance'?'performance':'auto';
prefs.soundVolume=Number.isFinite(saved.soundVolume)?Math.max(0,Math.min(100,saved.soundVolume)):DEFAULT_SOUND_VOLUME;
const soundEffects=createArenaAudio();
function applySoundVolume(){
 soundEffects.setVolume(prefs.soundVolume/100);
 $('soundVolume').value=prefs.soundVolume;
 $('soundVolumeValue').textContent=`${prefs.soundVolume}%`;
}
$('soundVolume').oninput=()=>{prefs.soundVolume=Number($('soundVolume').value);applySoundVolume();soundEffects.unlock();persist();};
applySoundVolume();
document.addEventListener('pointerdown',soundEffects.unlock);
document.addEventListener('keydown',soundEffects.unlock);
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(prefs));}catch{}}
const loadouts=readPlannerLoadouts(localStorage);
const byId=new Map(loadouts.map(loadout=>[loadout.id,loadout]));
for(const [id,label] of [['loadout','Practice equipment'],['switchLoadout','None']]){
 $(id).add(new Option(label,''));
 for(const kit of loadouts)$(id).add(new Option(kit.name,kit.id));
}
if(byId.has(params.get('loadout')))$('loadout').value=params.get('loadout');
if(byId.has(params.get('switches')))$('switchLoadout').value=params.get('switches');
const lobby=new URL('./',location.href);
lobby.searchParams.set('encounter',encounter);
for(const key of ['loadout','switches','inventory','skills','webgl','crystalWeapon','crystalSwitch','crystalArmour'])if(params.has(key))lobby.searchParams.set(key,params.get(key));
document.querySelector('.game-top a').href=lobby.href;
$('encounterName').textContent=name;
$('attack').textContent=`Attack ${name}`;
$('lairControls').hidden=encounter!=='mole';
let driver,state,latestTick=-1,lastGear='',lastSpells='',lastPrayers='',lastStyle='',audio,capture=false;
const spans=Object.fromEntries(['hp','prayer','run','special','tick'].map(id=>[id,$(id==='run'?'runEnergy':id)]));
const drawMinimap=createMinimap($('minimap'),$('faceNorth'));
const startingLoadout=params.get('loadout')??'';
const preparedEquipment=decodeEquipment(params.get('equipment'));
const preparedInventory=decodeInventory(params.get('inventory'));
const accountSkills=readPlannerSkills(localStorage),practiceSkills=decodePracticeSkills(params.get('skills'));
const inventoryGrid=$('inventory');
const inventory=Array.from({length:INVENTORY_SIZE},(_,index)=>{
 const button=document.createElement('button');
 button.type='button';
 button.dataset.slotIndex=index;
 inventoryGrid.append(button);
 return button;
});
const feedbackTimers=new WeakMap();
let hoveredInventory=null;
const inventoryResources=[$('inventoryHealth'),$('inventoryPrayer'),$('inventorySpecial')];
function renderInventoryResources(){
 if(!state)return;
 const {kit,player}=state;
 const recovery=supplyRecovery(projectedInventory()[hoveredInventory],kit.skills);
 const values=[[player.hp,kit.skills.hp,recovery.hp],[player.prayer,kit.skills.prayer,recovery.prayer],[kit.special,100,0]];
 inventoryResources.forEach((bar,index)=>{
  const [value,max,restore=0]=values[index];
  const missing=Math.max(0,max-value),overflow=restore>missing;
  const filled=Math.min(100,100*value/Math.max(1,max));
  const preview=100*Math.min(restore,missing)/Math.max(1,max);
  bar.style.setProperty('--filled',filled+'%');
  bar.style.setProperty('--preview',overflow&&missing===0?'2px':preview+'%');
  bar.classList.toggle('full-preview',overflow&&missing===0);
  bar.dataset.overflow=String(overflow);
  bar.querySelector('output').textContent=value;
 });
}
inventoryGrid.addEventListener('pointerover',event=>{
 const slot=event.target.closest('[data-slot-index]');
 hoveredInventory=slot?Number(slot.dataset.slotIndex):null;
 renderInventoryResources();
});
inventoryGrid.addEventListener('pointerleave',()=>{hoveredInventory=null;renderInventoryResources();});
let inventoryView;
function projectedInventory(){
 if(!state)return [];
 const pending=state.queue.filter(cmd=>cmd.type==='inventory-swap');
 if(!pending.length)return state.kit.inventory;
 const slots=[...state.kit.inventory];
 for(const {from,to} of pending)swapInventory(slots,from,to);
 return slots;
}
bindInventoryInput(inventoryGrid,{
 pressOnDown:true,
 hasItem:index=>Boolean(projectedInventory()[index]),
 select:index=>{
  const entry=projectedInventory()[index];
  if(!entry||state.status!=='active')return;
  const button=inventory[index];
  button.classList.add('item-pressed');
  clearTimeout(feedbackTimers.get(button));
  feedbackTimers.set(button,setTimeout(()=>button.classList.remove('item-pressed'),250));
  if(entry.kind==='rune')return;
  dispatch({type:entry.kind==='gear'?'equip':'supply',index,entry});
 },
 swap:(from,to)=>{
  dispatch({type:'inventory-swap',from,to});
  renderInventory();
 },
});
function dispatch(cmd){
 driver?.dispatch(cmd);
 if(cmd.type==='prayer'&&state)syncPrayerHighlights();
}
const game=$('game');
const mobile=/Mobi/.test(navigator.userAgent);
let selectedTab=null;
let activeBook='Standard',autocastIndex=null;
const spellbooks=['Standard','Ancient','Lunar','Arceuus'];
const panels=[...document.querySelectorAll('[data-panel]')];
const navigation=document.querySelector('.hud .tabs');
const tabs=(mobile?MOBILE_TABS.map(index=>DESKTOP_TABS[index]):DESKTOP_TABS).map(([id,art,label])=>{
 const button=document.createElement('button'),image=document.createElement('img');
 button.type='button';
 button.disabled=!id;
 button.className='sdk-tab';
 image.src=`./assets/sdk-ui/images/tabs/${art}.png`;
 image.alt='';
 button.append(image);
 if(label){button.title=label;button.setAttribute('aria-label',label);}
 else button.setAttribute('aria-hidden','true');
 if(id){
  button.dataset.tab=id;
  button.onclick=()=>tab(selectedTab===id?null:id);
 }
 navigation.append(button);
 return button;
});
function tab(id){
 selectedTab=id;
 $('inventoryHealth').parentElement.hidden=!id;
 if(id!=='combat')closeAutocast();
 game.dataset.panelSide=mobile&&['combat','prayer','magic'].includes(id)?'left':'right';
 for(const panel of panels)panel.hidden=panel.dataset.panel!==id;
 for(const button of tabs)if(button.dataset.tab)button.setAttribute('aria-pressed',String(button.dataset.tab===id));
}
tab('prayer');

function startAudio(){
 if(!prefs.metronome||!globalThis.AudioContext)return;
 audio??=new AudioContext();
 if(audio.state==='suspended')audio.resume().catch(()=>{});
}
document.addEventListener('pointerdown',startAudio);
function beat(){
 if(!prefs.metronome||audio?.state!=='running')return;
 const click=audio.createOscillator(),gain=audio.createGain();
 click.frequency.value=940;
 gain.gain.setValueAtTime(.08,audio.currentTime);
 gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.065);
 click.connect(gain).connect(audio.destination);click.start();click.stop(audio.currentTime+.07);
}
$('metronome').checked=prefs.metronome;
$('metronome').onchange=()=>{prefs.metronome=$('metronome').checked;startAudio();persist();};
$('routeMarker').checked=prefs.path;
$('routeMarker').onchange=()=>{prefs.path=$('routeMarker').checked;persist();};
$('jadCueSetting').hidden=encounter!=='jad';
$('renderQuality').value=prefs.renderQuality;
$('renderQuality').onchange=()=>{
 prefs.renderQuality=$('renderQuality').value;
 driver?.setRenderQuality(prefs.renderQuality);
 persist();
};
$('simplifiedFloorSetting').hidden=encounter!=='jad';
$('simplifiedFloor').checked=prefs.simplifiedFloor;
$('simplifiedFloor').onchange=()=>{
 prefs.simplifiedFloor=$('simplifiedFloor').checked;
 driver?.setSimplifiedFloor(prefs.simplifiedFloor);
 persist();
};
$('jadTextCues').checked=prefs.jadTextCues;
$('jadTextCues').onchange=()=>{prefs.jadTextCues=$('jadTextCues').checked;persist();};
function scale(){
 const layout=arenaLayout(game.clientWidth,game.clientHeight,prefs.scale/100,mobile);
 for(const [name,value] of Object.entries({
  ui:layout.panelScale,'tab-scale':layout.tabScale,'map-scale':layout.mapScale,
  'panel-top':layout.panelTop+'px','panel-left':layout.panelLeft+'px','panel-right':layout.panelRight+'px',
 }))game.style.setProperty('--'+name,String(value));
 tabs.forEach((button,index)=>{
  const [left,top]=layout.tabPositions[index];
  button.style.left=left+'px';button.style.top=top+'px';
 });
 $('uiScale').value=prefs.scale;$('scaleValue').textContent=`${prefs.scale}%`;
}
$('uiScale').oninput=()=>{prefs.scale=Number($('uiScale').value);scale();persist();};
new ResizeObserver(scale).observe(game);
scale();
$('fullscreen').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await $('game').requestFullscreen();
 }catch(error){$('actionStatus').textContent=error.message;}
};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';});

for(const id of Object.keys(defaults))$('control').add(new Option(controlNames[id]??id,id));
const showBinding=()=>$('bindStatus').textContent=`Current key: ${prefs.keys[$('control').value]}`;
$('control').onchange=()=>{capture=false;showBinding();};
$('bind').onclick=()=>{capture=true;$('bindStatus').textContent='Press the new key. Escape cancels.';};
showBinding();
const cameraActions={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown'};
function actionFor(code){return Object.keys(defaults).find(id=>prefs.keys[id]===code);}
document.addEventListener('keydown',event=>{
 if(capture){
  event.preventDefault();event.stopImmediatePropagation();
  if(event.code!=='Escape'){
   const selected=$('control').value,old=actionFor(event.code);
   if(old&&old!==selected)prefs.keys[old]=prefs.keys[selected];
   prefs.keys[selected]=event.code;persist();
  }
  capture=false;showBinding();return;
 }
 if((event.code==='Space'&&event.target.closest?.('#actionMenu'))||event.repeat||event.ctrlKey||event.altKey||event.metaKey||['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName))return;
 const action=actionFor(event.code);
 if(!action||cameraActions[action])return;
 event.preventDefault();event.stopPropagation();
 if(panels.some(panel=>panel.dataset.panel===action))tab(action);
 else if(action.endsWith('Protect'))dispatch({type:'prayer',id:action.replace('Protect','')});
 else if(action==='food'||action==='potion'){
  const index=projectedInventory().findIndex(entry=>action==='food'?
   Boolean(CONSUMABLES[entry?.name]?.heal):['Prayer potion','Super restore'].includes(entry?.name));
  if(index!==-1)dispatch({type:'supply',index});
 }else if(action==='pause')$('pause').click();
 else dispatch({type:action});
},true);

function prayerOrder(){
 const ids=[...new Set([...prefs.order,...PRAYERS.map(prayer=>prayer.id)])];
 return ids.map(id=>PRAYERS.find(prayer=>prayer.id===id)).filter(Boolean);
}
function movePrayer(from,to){
 const order=prayerOrder().map(prayer=>prayer.id),a=order.indexOf(from),b=order.indexOf(to);
 if(a<0||b<0||a===b)return;
 order.splice(a,1);order.splice(b,0,from);prefs.order=order;persist();renderPrayers();
 [...$('prayers').children].find(button=>button.dataset.id===from)?.focus();
}
const prayerGrid=$('prayers');
bindInventoryInput(prayerGrid,{
 hasItem:index=>$('reorder').checked&&prayerGrid.children[index]?.dataset.id!==undefined,
 swap:(from,to)=>{
  if($('reorder').checked)movePrayer(prayerGrid.children[from]?.dataset.id,prayerGrid.children[to]?.dataset.id);
 },
});
function renderPrayers(){
 if(!state)return;
 const kit=state.kit,reorder=$('reorder').checked;
 const sdkArt=!reorder&&!prefs.order.length&&!$('allPrayers').checked;
 const names=new Map(PRAYERS.map(prayer=>[prayer.name,prayer]));
 const rows=sdkArt?SDK_PRAYER_NAMES.map(name=>names.get(name)??{name}):prayerOrder();
 $('prayers').parentElement.dataset.sdkPrayers=String(sdkArt);
 prayerGrid.replaceChildren(...rows.map((prayer,index)=>{
  const button=document.createElement('button');button.type='button';
  if(prayer.id===undefined){button.disabled=true;button.title=`${prayer.name} (unavailable)`;button.setAttribute('aria-label',prayer.name);return button;}
  const icon=document.createElement('img');icon.src=prayer.image??'./assets/ui/icon-201-0.png';icon.alt='';icon.draggable=false;button.append(icon);
  button.setAttribute('aria-label',prayer.name);
  button.dataset.tooltip='prayer';
  button.dataset.id=prayer.id;button.disabled=!reorder&&(kit.skills.prayer<prayer.level||!state.player.prayer);
  button.onclick=()=>{if(!reorder)dispatch({type:'prayer',id:prayer.id});};
  if(reorder){
   delete button.dataset.tooltip;
   button.dataset.slotIndex=index;
  }
  button.onkeydown=event=>{
   if(!reorder||!['ArrowUp','ArrowDown'].includes(event.key))return;
   event.preventDefault();event.stopPropagation();const order=prayerOrder(),i=order.findIndex(row=>row.id===prayer.id);
   const target=order[i+(event.key==='ArrowUp'?-1:1)];if(target)movePrayer(prayer.id,target.id);
  };
  return button;
 }));
 syncPrayerHighlights();
}
function syncPrayerHighlights(){
 const {kit,queue}=state;
 const commands=queue.filter(command=>command.type==='prayer');
 let planned=kit;
 if(commands.length){
  planned={...kit,prayers:[...kit.prayers],prayerOn:{...kit.prayerOn}};
  const projected={...state,kit:planned};
  for(const command of commands)kitCommand(projected,command);
 }
 const isActive=(prayers,id)=>prayers.protect===id||prayers.prayers.includes(id);
 for(const button of $('prayers').children){
  const id=button.dataset.id;
  if(id===undefined)continue;
  const active=isActive(kit,id),queued=isActive(planned,id);
  button.setAttribute('aria-pressed',String(active));
  button.dataset.highlight=active?(queued?'active':'queued-off'):(queued?'queued-on':'off');
 }
}
$('reorder').onchange=renderPrayers;
$('allPrayers').onchange=renderPrayers;

const spellIcons=new URL('./assets/ui/spells/',import.meta.url);
const spellbookCatalogue=await fetch(new URL('catalogue.json',spellIcons)).then(response=>response.json()).catch(()=>null);

const castableSpells=new Map(SPELLS.map(spell=>[spellKeyFor(spell.name),spell]));
function renderSpells(){
 if(!state)return;
 const {kit}=state;
 const book=activeBook;
 const catalogue=spellbookCatalogue?.[book]??[];
 const entries=catalogue.map(([key,on,off])=>({key,on,off,spell:castableSpells.get(key),info:spellRequirements[key]}));
 entries.sort((a,b)=>(a.spell?.level??a.info?.[1]??100)-(b.spell?.level??b.info?.[1]??100));
 const buttons=[];
 for(const {key,on,off,spell,info} of entries){
  const thrall=spell&&thrallRecipe(spell.name);
  const available=Boolean(spell&&spellAvailable(kit,spell.name)&&(!thrall||canSummonThrall(state,thrall)));
  if(!spell||['Vile Vigour','Cure Me'].includes(spell.name))continue;
  const name=spell?.name??info?.[0]??key.toLowerCase().split('_').map(word=>word[0]?.toUpperCase()+word.slice(1)).join(' ');
  const button=document.createElement('button'),img=document.createElement('img');
  button.type='button';
  img.alt=name;
  img.src=new URL((available?on:off??on)+'.png',spellIcons).href;
  button.append(img);
  const level=spell?.level??info?.[1],runes=Object.entries(spell?.runes??info?.[2]??{});
  button.title=[name,level!=null?'Level '+level:null,runes.length?runes.map(([rune,n])=>n+' '+rune).join(', '):null,
   thrall?'Book of the Dead and '+thrall.power*2+' Prayer points':spell?null:'Unavailable in boss practice'].filter(Boolean).join(' ? ');
  button.disabled=!available;
  button.setAttribute('aria-pressed',String(kit.selectedSpell===name));
  if(available)button.onclick=()=>dispatch({type:'selectSpell',name});
  buttons.push(button);
 }
 $('spells').replaceChildren(...buttons);
 if(autocastIndex!==null)renderAutocast();
}
function closeAutocast(){
 autocastIndex=null;
 $('autocastPicker').hidden=true;
}
$('closeAutocast').onclick=closeAutocast;
function renderAutocast(){
 const {kit}=state;
 const index=autocastIndex,style=kitStyles(kit)[index],monster=engine.encounterMonster(encounter);
 if(!/autocast/i.test(style?.stance??'')){closeAutocast();return;}
 const entries=(spellbookCatalogue?.[activeBook]??[]).filter(([key])=>{
  const spell=castableSpells.get(key);
  return spell&&canCast(plannerSpells.find(row=>row.name===spell.name),kit.equipment.weapon,style,monster);
 });
 const choices=entries.map(([key,on,off])=>{
  const {name}=castableSpells.get(key),available=spellAvailable(kit,name);
  const button=document.createElement('button'),image=document.createElement('img');
  button.type='button';button.title=name;button.disabled=!available;
  image.alt=name;image.src=new URL((available?on:off??on)+'.png',spellIcons).href;
  button.append(image);
  button.onclick=()=>{dispatch({type:'autocast',name,index,monster});closeAutocast();};
  return button;
 });
 $('autocastSpells').replaceChildren(...(choices.length?choices:['No compatible spells in '+activeBook+'.']));
 $('autocastPicker').hidden=false;
}

function renderInventory(){
 const entries=projectedInventory();
 const view=entries.map(entry=>entry?.kind==='gear'?entry.item:entry?entry.name+'|'+(entry.quantity??entry.doses):null);
 inventory.forEach((button,i)=>{
  if(inventoryView&&view[i]===inventoryView[i])return;
  const entry=entries[i];
  button.dataset.kind=entry?.kind??'';
  button.setAttribute('aria-disabled',String(!entry));
  button.tabIndex=entry?0:-1;
  button.replaceChildren();
  if(!entry){
   button.setAttribute('aria-label','Empty slot '+(i+1));
   delete button.dataset.tooltip;
   return;
  }
  const label=inventoryLabel(entry);
  button.setAttribute('aria-label',label);
  button.dataset.tooltip=entry.kind==='gear'?'Wear':entry.kind==='rune'?label:CONSUMABLES[entry.name].heal?'Eat':'Drink';
  const icon=inventoryIcon(entry,label);
  if(icon)button.append(icon);else button.append(document.createTextNode(label));
 });
 inventoryView=view;
}

function renderGear(kit){
 $('equipment').replaceChildren(...SLOTS.map(slot=>{
  const row=document.createElement('div'),label=document.createElement('small'),item=kit.equipment[slot];
  row.dataset.slot=slot;
  label.textContent=slot;row.append(label);
  row.dataset.tooltip=item?`${slot}: ${item.name}`:`Empty ${slot} slot`;
  row.classList.toggle('occupied',Boolean(item));
  if(item){const icon=itemIcon(item.id,item.name);if(icon)row.append(icon);const name=document.createElement('span');name.textContent=item.name;row.append(name);}
  else row.append('—');return row;
 }));
 const key=kit.equipment.weapon?.id??'unarmed';
 $('weaponName').textContent=kit.equipment.weapon?.name??'Unarmed';
 const styles=kitStyles(kit);
 const primary=styles.map((style,index)=>({style,index})).filter(({style})=>style.stance!=='Manual Cast');
 if(lastStyle!==key){
  $('style').replaceChildren(...primary.map(({style,index})=>{
   const button=document.createElement('button');
   button.type='button';
   const art=attackStyleArt(kit.equipment.weapon?.category??'Unarmed',style,index);
   if(art){
    const image=document.createElement('img');
    image.src=`./assets/sdk-ui/images/attackstyles/${art}.png`;
    image.alt='';
    button.append(image);
   }
   button.append(style.name);
   button.dataset.index=index;
   button.onclick=()=>{if(/autocast/i.test(style.stance)){autocastIndex=index;renderAutocast();}else{closeAutocast();dispatch({type:'style',index});}};
   return button;
  }));
  closeAutocast();
  lastStyle=key;
 }
 for(const button of $('style').children)button.setAttribute('aria-pressed',String(Number(button.dataset.index)===kit.style));
 for(const button of $('style').children){
  const style=styles[Number(button.dataset.index)];
  if(/autocast/i.test(style.stance))button.lastChild.textContent=Number(button.dataset.index)===kit.style&&kit.preferredSpell?kit.preferredSpell:style.stance;
 }
}
$('spec').onclick=()=>dispatch({type:'special'});
$('combatSpecial').onclick=()=>dispatch({type:'special'});
$('autoRetaliate').onclick=()=>dispatch({type:'auto-retaliate'});
$('faceNorth').onclick=()=>driver?.faceNorth();
$('hpOrb').onclick=()=>tab('inventory');
$('prayerOrb').onclick=()=>tab('prayer');
$('runOrb').onclick=()=>dispatch({type:'run'});
$('run').onclick=()=>dispatch({type:'run'});
$('loadoutSettings').onclick=()=>{
 tab('settings');
 $('loadout').focus();
};
$('applyLoadout').onclick=()=>driver?.reset();

const client={encounter,prefs,
 playSounds:soundEffects.play,
 stopSounds:soundEffects.stop,
 bind(callbacks){driver=callbacks;},
 spellbookMenu(){return spellbooks.map(book=>['Switch to',book,()=>{activeBook=book;tab('magic');renderSpells();}]);},
 cameraKey(code){return cameraActions[actionFor(code)];},
 makeKit(){
  if(isHunllef(encounter))return gauntletKit(encounter,params,{...accountSkills,...practiceSkills},preparedInventory);
  return plannerKit(byId,$('loadout').value,$('switchLoadout').value,encounter,preparedInventory,accountSkills,practiceSkills,$('loadout').value===startingLoadout?preparedEquipment:null);
 },
 update(next,angle){
  drawMinimap(next,angle,engine.SIZE);
  if(next===state&&next.tick===latestTick)return;
  const previous=state;
  const oldTick=latestTick;
  state=next;latestTick=state.tick;
  if(previous&&previous!==state){lastGear='';lastSpells='';lastPrayers='';lastStyle='';}
  const {kit,player}=state;
  if(oldTick!==latestTick&&latestTick>0)beat();
  const runPercent=Math.floor(kit.runEnergy/100);
  spans.hp.textContent=player.hp;
  spans.prayer.textContent=player.prayer;
  $('prayerPoints').textContent=`${player.prayer} / ${kit.skills.prayer}`;
  spans.run.textContent=runPercent;
  spans.special.textContent=kit.special;
  for(const [orb,ratio] of [
   ['hpOrb',player.hp/kit.skills.hp],['prayerOrb',player.prayer/kit.skills.prayer],
   ['runOrb',kit.runEnergy/10000],['spec',kit.special/100],
  ])$(orb).style.setProperty('--orb-fill',`${Math.max(0,Math.min(1,ratio))*100}%`);
  $('hpOrb').setAttribute('aria-label',`Hitpoints ${player.hp} of ${kit.skills.hp}; open inventory`);
  $('prayerOrb').setAttribute('aria-label',`Prayer ${player.prayer} of ${kit.skills.prayer}; open prayers`);
  $('runOrb').setAttribute('aria-label',`Run energy ${runPercent} percent; toggle run`);
  spans.tick.textContent=`Tick ${state.tick}`;
  spans.tick.classList.toggle('beat',prefs.metronome&&state.tick%2===1);
  $('hpOrb').classList.toggle('low',player.hp<=Math.max(10,Math.floor(kit.skills.hp*.25)));
  $('prayerOrb').classList.toggle('low',player.prayer<=Math.max(5,Math.floor(kit.skills.prayer*.2)));
  $('runOrb').classList.toggle('active',player.run);
  $('runOrb').setAttribute('aria-pressed',String(player.run));
  const runIcon=kit.staminaUntil>state.tick?1092:player.run?1070:1069;
  const runImage=$('runOrb').querySelector('img'),runImageSrc=`./assets/ui/icon-${runIcon}-0.png`;
  if(runImage.getAttribute('src')!==runImageSrc)runImage.src=runImageSrc;
  $('prayerOrb').classList.toggle('active',Boolean(kit.protect||kit.prayers.length));
  const cost=specialCost(kit);
  $('spec').disabled=cost===null||kit.special<cost;
  $('spec').title=cost===null?'Special attack unavailable':`Special attack (${cost}% energy)`;
  $('spec').setAttribute('aria-label',`Special attack, ${kit.special} percent energy`);
  $('spec').setAttribute('aria-pressed',String(kit.armed));
  $('spec').classList.toggle('active',kit.armed);
  $('combatSpecial').hidden=cost===null;
  $('combatSpecial').disabled=cost===null||kit.special<cost;
  $('combatSpecial').setAttribute('aria-pressed',String(kit.armed));
  $('combatSpecial').style.setProperty('--special-fill',`${kit.special}%`);
  $('combatSpecial').textContent=`Special Attack: ${kit.special}%`;
  $('autoRetaliate').setAttribute('aria-pressed',String(Boolean(next.autoRetaliate)));
  $('stats').textContent=`${state.build.name} · Max hit ${state.build.max} · ${state.build.speed} ticks · ${state.build.dps.toFixed(2)} DPS · Prayer bonus ${state.build.bonuses.prayer}`;
  $('actionStatus').textContent=state.status==='active'?`${name} · ${state.boss.hp} HP`:state.status==='won'?'Encounter complete':'You fell';
  const tone=state.jad?.action;
  $('encounterCue').hidden=!tone||!prefs.jadTextCues;
  if(tone&&prefs.jadTextCues){$('encounterCue').dataset.style=tone.style;$('encounterCue').textContent=state.tick<tone.release?(tone.style==='magic'?'Jad rears up':'Jad stomps'):(tone.style==='magic'?'Fireball in flight':'Boulder falling');}
  const gearKey=JSON.stringify([kit.style,kit.preferredSpell,...SLOTS.map(slot=>{
   const item=kit.equipment[slot];
   return item&&[item.id,item.version,item.itemVars?.blowpipeDartId];
  })]);
  const spellKey=`${kit.selectedSpell}|${kit.skills.magic+kit.boosts.magic}|${kit.equipment.weapon?.id}|${Object.entries(inventoryRunes(kit)).join(',')}|${player.prayer}|${kit.inventory.some(entry=>entry?.item?.id===25818)}|${state.tick>=(kit.thrallReady??0)}`;
  renderInventory();
  renderInventoryResources();
  if(gearKey!==lastGear){lastGear=gearKey;renderGear(kit);}
  if(spellKey!==lastSpells){lastSpells=spellKey;renderSpells();}
  const prayerAvailability=kit.skills.prayer+'|'+(player.prayer>0);
  if(prayerAvailability!==lastPrayers){lastPrayers=prayerAvailability;renderPrayers();}
  else syncPrayerHighlights();
 },
};
start(engine,client).catch(error=>{$('startup').hidden=false;$('startup').textContent=`Simulator error: ${error.message}`;});
