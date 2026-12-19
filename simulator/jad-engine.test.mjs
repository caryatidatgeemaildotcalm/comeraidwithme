import assert from 'node:assert/strict';
import {createJad,queueJad,stepJad,JAD_HP,HEALER_HP} from './jad-engine.mjs';

function advance(state,tick){
 while(state.tick<tick&&state.status==='active')stepJad(state);
}

assert.equal(JAD_HP,250);
assert.equal(HEALER_HP,60);
let state=createJad(7);
advance(state,3);
const first=state.attack;
advance(state,first.release-1);
queueJad(state,{type:'prayer',style:first.style});
stepJad(state);
assert.equal(state.projectiles[0].protectedAtRelease,true);
queueJad(state,{type:'prayer',style:first.style});
advance(state,first.impact);
assert.equal(state.hp,99);
assert.equal(state.blocked,1);
advance(state,11);
assert.equal(state.attack.release-first.release,8);

state=createJad(7);
advance(state,3);
const late=state.attack;
advance(state,late.release);
assert.equal(state.projectiles[0].protectedAtRelease,false);
const lockedDamage=state.projectiles[0].damage;
queueJad(state,{type:'prayer',style:late.style});
advance(state,late.impact);
assert.equal(state.hp,99-lockedDamage);
assert.equal(state.missed,1);

state=createJad(42);
const onePoint=[{name:'1',value:1}];
state.build={speed:1,jad:onePoint,healer:onePoint};
state.jadHp=151;
stepJad(state);
assert.equal(state.jadHp,150);
assert.equal(state.healers.length,0);
stepJad(state);
assert.equal(state.jadHp,149);
assert.equal(state.healers.length,4);
queueJad(state,{type:'target',target:1});
stepJad(state);
assert.equal(state.healers[0].tagged,true);
assert.equal(state.healers[0].hp,59);
const ready=state.healers[1].next;
advance(state,ready);
assert.equal(state.jadHp,154);
advance(state,ready+1);
assert.equal(state.jadHp,159);

state=createJad(42,'healers');
state.nextPlayer=Infinity;
state.nextJad=Infinity;
advance(state,40);
assert.equal(state.jadHp,JAD_HP);
assert.equal(state.healersRestored,true);
state.healers.forEach(h=>{h.hp=0;});
state.jadHp=150;
state.nextPlayer=state.tick+1;
state.build={speed:1,jad:onePoint,healer:onePoint};
stepJad(state);
assert.equal(state.waves,2);
assert.ok(state.healers.every(h=>h.hp===HEALER_HP));

function practice(seed){
 const attempt=createJad(seed);
 for(let i=0;i<1000&&attempt.status==='active';i++){
  const attack=attempt.attack;
  const protect=attack?.release===attempt.tick+1?attack.style:'melee';
  if(attempt.protect!==protect)queueJad(attempt,{type:'prayer',style:protect});
  const healer=attempt.healers.find(h=>h.hp>0&&!h.tagged)??attempt.healers.find(h=>h.hp>0);
  const target=healer?.id??'jad';
  if(attempt.target!==target)queueJad(attempt,{type:'target',target});
  if(attempt.hp<=65)queueJad(attempt,{type:'food'});
  if(attempt.prayer<30)queueJad(attempt,{type:'potion'});
  stepJad(attempt);
 }
 return attempt;
}
const fight=practice(42);
assert.equal(fight.status,'won');
assert.equal(fight.missed,0);
assert.ok(fight.blocked>0&&fight.healersSpawned);
assert.deepEqual(fight,practice(42));
console.log('PASS: Jad attack cadence, projectile prayer lock, four healers, tagging, respawn and deterministic victory.');
