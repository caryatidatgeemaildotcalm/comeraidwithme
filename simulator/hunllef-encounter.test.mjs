import assert from 'node:assert/strict';
import {create,step,command} from './engine.mjs';
import {gauntletKit,protectHunllef,stepHunllefArena} from './hunllef-encounter.mjs';

const levels={atk:80,str:81,def:82,hp:83,ranged:84,magic:85,prayer:86};
for(const [encounter,hp,prefix] of [['hunllef',600,'Crystal'],['corrupted-hunllef',1000,'Corrupted']]){
 const kit=gauntletKit(encounter,new URLSearchParams('crystalWeapon=staff&crystalArmour=perfected&crystalSwitch=bow'),levels);
 assert.equal(kit.equipment.weapon.name,prefix+' staff (perfected)');
 assert.equal(kit.equipment.head.name,prefix+' helm (perfected)');
 assert(kit.inventory.some(entry=>entry?.item?.name===prefix+' bow (perfected)'));
 const state=create(42,undefined,[],null,{encounter,kit});
 assert.equal(state.boss.hp,hp);
 assert.equal(state.player.hp,83);
 assert.equal(state.player.prayer,86);
 command(state,{type:'attack'});
 step(state);
 assert(state.boss.engaged);
 state.attack=false;
 state.hunllef.protect='melee';
 state.hunllef.hits=0;
 assert.equal(protectHunllef(state,'slash'),true);
 for(let i=0;i<6;i++)assert.equal(protectHunllef(state,'ranged'),false);
 assert.equal(state.hunllef.protect,'ranged');
 assert.equal(protectHunllef(state,'ranged'),true);
 const attacks=[];
 const damage=[];
 state.hunllef.style='ranged';state.hunllef.cycle=0;state.boss.next=state.tick;
 state.kit.protect='ranged';
 for(let i=0;i<22;i++){
  const events={sounds:[]};
  state.tick++;
  stepHunllefArena(state,events,()=>.99,(hit,message)=>damage.push({hit,message}));
  if(events.hunllefProjectile)attacks.push(events.hunllefProjectile);
 }
 assert.deepEqual(attacks,['ranged','ranged','ranged','ranged','magic']);
 assert(state.hunllef.floor);
 const max=prefix==='Crystal'?6:8;
 assert(damage.filter(event=>event.message.includes('ranged')).every(event=>event.hit===max));
 state.hunllef.attacks=state.hunllef.tornadoAt;
 state.boss.hp=40;
 state.boss.next=state.tick;
 state.tick++;
 stepHunllefArena(state,{sounds:[]},()=>.5,()=>{});
 assert.equal(state.hunllef.tornadoes.length,encounter==='hunllef'?3:4);
}
console.log('PASS: both Hunllef kits, attack and protection cycles, damage caps, floor patterns and tornadoes.');
