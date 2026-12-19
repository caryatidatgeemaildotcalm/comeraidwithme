import {createCacheActor} from './cache-actor.mjs';

let loaded;
export function loadSpecialAssets(){
 return loaded??=fetch(new URL('./assets/player/specials.json',import.meta.url))
  .then(response=>response.ok?response.json():null)
  .then(data=>data??{clips:{},effects:{},impacts:{}})
  .catch(()=>({clips:{},effects:{},impacts:{}}));
}

export async function createSpecialVisuals(player){
 const {effects,impacts}=await loadSpecialAssets();
 let active=[];
 function remove({parent,visual}){
  parent.remove(visual.root);
  visual.dispose();
 }
 function clear(){
  active.forEach(remove);
  active=[];
 }
 function attach(parent,asset,name){
  if(!parent||!asset)return;
  const visual=createCacheActor(asset,{blendEffectFaces:true});
  visual.root.rotation.y=Math.PI;
  visual.root.name='Special attack: '+name;
  parent.add(visual.root);
  const {durations,frames}=asset.clips.idle;
  let sum=0;
  active.push({parent,visual,frames,ends:durations.map(ticks=>sum+=Math.max(1,ticks)*20),age:0});
  visual.animation.applyFrame(frames[0]);
 }
 return {clear,play(name,target){
  attach(player,effects[name],name);
  attach(target,impacts[name],name+' impact');
 },update(dt){
  active=active.filter(effect=>{
   effect.age+=dt;
   const index=effect.ends.findIndex(end=>end>effect.age);
   if(index<0){remove(effect);return false;}
   effect.visual.animation.applyFrame(effect.frames[index]);
   return true;
  });
 }};
}
