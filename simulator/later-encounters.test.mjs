import assert from 'node:assert/strict';
import {create} from './engine.mjs';
import {createKit} from './player-kit.mjs';
import {stepCerberusArena} from './cerberus-encounter.mjs';
import {redirectAraxxor,stepAraxxorArena} from './araxxor-encounter.mjs';
import {angelPunish,stepMadAngelArena} from './mad-angel-encounter.mjs';
import {moonDamage,queueBrazier,stepMoonArena} from './moons-encounter.mjs';

const start=encounter=>{
 const state=create(42,undefined,[],null,{encounter,kit:createKit(null,encounter)});
 state.boss.engaged=true;
 return state;
};
const seen=[];
const advance=(state,fn,random=.1)=>{
 const events={sounds:[],playerSteps:[]};
 state.tick++;
 fn(state,events,()=>random,(damage,message)=>seen.push({damage,message}));
 return events;
};
const cerb=start('cerberus');
assert.equal(advance(cerb,stepCerberusArena).cerberusProjectile,'magic');
cerb.cerberus.count=6;
cerb.boss.next=cerb.tick;
cerb.boss.hp=399;
advance(cerb,stepCerberusArena);
assert.equal(cerb.cerberus.ghosts.length,3);
cerb.kit.protect=cerb.cerberus.ghosts[0].style;
cerb.tick=cerb.cerberus.ghosts[0].ready-1;
advance(cerb,stepCerberusArena);
assert.equal(seen.at(-1).damage,0);
assert.equal(cerb.player.prayer,69);

const ara=start('araxxor');
assert.equal(ara.healers.length,3);
ara.boss.next=0;ara.araxxor.standards=2;
advance(ara,stepAraxxorArena);
assert(ara.healers.some(unit=>unit.hatchAt===4));
for(let i=0;i<3;i++)advance(ara,stepAraxxorArena);
const mirror=ara.healers.findLast(unit=>unit.style==='mirrorback');
const model=mirror?.monster??ara.healers.find(unit=>unit.style.startsWith('mirrorback')).monster;
ara.healers.push({style:'mirrorback',hp:58,monster:model});
assert.equal(redirectAraxxor(ara,ara.boss,40,{}),20);
ara.boss.hp=255;ara.boss.next=ara.tick;
advance(ara,stepAraxxorArena);
assert.equal(ara.araxxor.enraged,true);

const angel=start('mad-angel');
angel.angel.order=1;angel.angel.attackCount=3;
const charge=advance(angel,stepMadAngelArena);
assert.equal(charge.angelCharge,'smite');
angel.kit.protect='magic';
angel.kit.prayerOn.magic=angel.angel.special.times[0];
while(angel.angel.special)advance(angel,stepMadAngelArena);
assert.equal(seen.at(-1).damage,0);
assert.equal(angelPunish(angel,{max:42},0),42);

for(const [name,phase] of [['blood-moon','rain'],['blue-moon','freeze'],['eclipse-moon','clones']]){
 const state=start(name);
 advance(state,stepMoonArena);
 assert.equal(state.moon.phase,'normal');
 state.moon.focus=3;
 state.moon.ends=state.tick+1;
 advance(state,stepMoonArena);
 assert.equal(state.moon.phase,phase);
 assert.equal(moonDamage(state,state.boss,35,{max:35}),0);
 while(state.tick-state.moon.entered<9)advance(state,stepMoonArena);
 if(name==='blood-moon')assert(state.moon.pools.length>0);
 if(name==='blue-moon'){
  assert.equal(state.kit.equipment.weapon,null);
  assert(state.healers.some(unit=>unit.style==='ice'));
  state.moon.phase='storm';
  assert(queueBrazier(state,{x:20,y:30}));
  assert.deepEqual(state.target,[21,30]);
 }
 if(name==='eclipse-moon')assert(state.healers.some(unit=>unit.style==='clone'));
}
console.log('PASS: Cerberus prayer drain, Araxxor hatching and enrage, Mad Angel parry, and all three Moon phases.');
