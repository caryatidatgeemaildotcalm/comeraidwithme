import {specialSound} from './combat-specials.mjs';

const protectionEffects={magic:'prayer-magic',ranged:'prayer-ranged',melee:'prayer-melee'};
const sharedPrayerEffects={Augury:'prayer-mystic-will',Rigour:'prayer-sharp-eye',Deadeye:'prayer-boost','Mystic Vigour':'prayer-boost',Zeal:'prayer-boost'};
const equipBySlot={ammo:'ammo',head:'head',body:'body',legs:'legs',hands:'hands',feet:'feet',shield:'shield'};
const rangedWeapons=new Set(['Bow','Crossbow','Thrown','Chinchompas','Blaster','Gun','Salamander']);
const magicWeapons=new Set(['Staff','Bladed Staff','Powered Staff','Powered Wand','Powered Book']);
export const DEFAULT_SOUND_VOLUME=50;

export function prayerSound(prayer){
 return protectionEffects[prayer.id]??sharedPrayerEffects[prayer.name]??`prayer-${prayer.name.toLowerCase().replaceAll(' ','-')}`;
}

export function equipmentSound(item){
 const category=item.category;
 if(item.slot==='weapon'){
  if(category==='Whip')return 'equip-whip';
  if(magicWeapons.has(category))return 'equip-staff';
  if(rangedWeapons.has(category))return 'equip-ranged';
 }
 return `equip-${equipBySlot[item.slot]??'weapon'}`;
}

export function attackSounds(style,weapon,spell,special){
 const cue=special&&specialSound(weapon);
 if(cue)return [cue];
 if(style?.type==='magic'){
  const name=spell?.toLowerCase().replaceAll(' ','-')??'wind-strike';
  return [`${name}-cast`,{name:`${name}-hit`,delay:.12}];
 }
 const category=weapon?.category;
 if(category==='Crossbow')return ['attack-crossbow'];
 if(category==='Bow')return ['attack-bow'];
 if(style?.type==='ranged')return ['attack-thrown'];
 if(category==='Whip')return ['attack-whip'];
 if(category==='Scythe')return ['attack-scythe'];
 if(!weapon)return [style?.name==='Kick'?'attack-kick':'attack-punch'];
 const type=style?.type;
 return [`attack-${['stab','slash','crush'].includes(type)?type:'slash'}`];
}

export function createArenaAudio(){
 let context,master;
 let volume=DEFAULT_SOUND_VOLUME/100;
 let generation=0;
 const buffers=new Map(),sources=new Set();
 function unlock(){
  if(!volume||!globalThis.AudioContext)return;
  if(!context){
   context=new AudioContext();
   master=context.createGain();
   master.gain.value=volume;
   master.connect(context.destination);
  }
  if(context.state==='suspended')context.resume().catch(()=>{});
 }
 function stop(){
  generation++;
  for(const source of sources)source.stop();
  sources.clear();
 }
 function play(events){
  if(!context||!volume)return;
  const playback=generation;
  for(const effect of events){
   const name=typeof effect==='string'?effect:effect.name;
   const delay=typeof effect==='string'?0:effect.delay;
   const at=context.currentTime+delay;
   if(!buffers.has(name)){
    buffers.set(name,fetch(new URL(`./assets/sounds/${name}.wav`,import.meta.url))
     .then(response=>response.ok?response.arrayBuffer():null)
     .then(bytes=>bytes?context.decodeAudioData(bytes):null)
     .catch(()=>null));
   }
   buffers.get(name).then(buffer=>{
    if(!buffer||generation!==playback||!volume||context.state!=='running')return;
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(master);
    source.onended=()=>{source.disconnect();sources.delete(source);};
    sources.add(source);
    source.start(Math.max(at,context.currentTime));
   });
  }
 }
 return {
  unlock,play,stop,
  setVolume(value){
   volume=Math.max(0,Math.min(1,value));
   if(master)master.gain.value=volume;
   if(!volume)stop();
  },
 };
}
