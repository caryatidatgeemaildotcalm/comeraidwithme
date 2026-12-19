import {createCacheActor} from './cache-actor.mjs';

export function createThrallVisual(scene,heightAt){
 let assets,pending,instance,actor,previous,next,attackTick;
 function reset(){
  if(actor){
   scene.remove(actor.root);
   actor.dispose();
  }
  actor=null;instance=null;previous=null;next=null;attackTick=-1;
 }
 function update(thrall,target,tick,dt,fraction){
  if(instance!==thrall){
   reset();
   instance=thrall;
  }
  if(!thrall)return;
  if(!assets){
   pending??=fetch(new URL('./assets/player/thralls.json',import.meta.url))
    .then(response=>response.ok?response.json():null)
    .then(data=>{assets=data;})
    .catch(error=>console.warn('Thrall models unavailable',error));
   return;
  }
  if(!actor){
   actor=createCacheActor(assets[thrall.model],{blendEffectFaces:thrall.model==='ghost'});
   actor.root.name='Summoned '+thrall.model;
   scene.add(actor.root);
   next=previous=[thrall.x,thrall.y];
   if(assets[thrall.model].clips.spawn)actor.animation.play('spawn');
  }
  if(next[0]!==thrall.x||next[1]!==thrall.y){
   previous=next;next=[thrall.x,thrall.y];
   actor.animation.setWalking(true);
  }else if(fraction>=1){
   previous=next;
   actor.animation.setWalking(false);
  }
  if(thrall.next===tick+4&&target&&tick!==attackTick){
   attackTick=tick;
   actor.animation.play('attack');
  }
  const x=previous[0]+(next[0]-previous[0])*fraction+.5;
  const z=previous[1]+(next[1]-previous[1])*fraction+.5;
  actor.root.position.set(x,heightAt(x,z),z);
  if(target)actor.root.rotation.y=Math.atan2(target.position.x-x,target.position.z-z);
  actor.animation.advance(dt);
  actor.animation.update();
 }
 return {update,reset};
}
