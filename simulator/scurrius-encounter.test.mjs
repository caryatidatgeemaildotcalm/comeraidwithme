import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {command,create,step} from './engine.mjs';
import {createKit} from './player-kit.mjs';
import {compileRegionCollision} from './region-collision.mjs';
import {SCURRIUS_ROOM,stepScurriusArena} from './scurrius-encounter.mjs';

const terrain=JSON.parse(readFileSync(new URL('./assets/scurrius-sewers.json',import.meta.url),'utf8'));
const flags=compileRegionCollision(terrain,0);
const arena={...SCURRIUS_ROOM,size:64,tileBlocked:(x,y)=>flags.tileBlocked(x,63-y),
 edgeBlocked:(x,y,tx,ty)=>flags.edgeBlocked(x,63-y,tx,63-ty)};
for(const [x,y] of [arena.bossSpawn,arena.center,...arena.cheese]){
 for(let dx=0;dx<3;dx++)for(let dy=0;dy<3;dy++)assert.equal(arena.tileBlocked(x+dx,y+dy),false,[x,y,dx,dy].join(','));
}
const state=create(42,undefined,[],arena,{encounter:'scurrius',kit:createKit(null,'scurrius')});
command(state,{type:'attack'});
for(let i=0;!state.boss.engaged&&i<10;i++)step(state);
assert(state.boss.engaged);
state.attack=false;
state.boss.hp=395;
for(let i=0;state.scurrius.phase!=='feeding'&&i<20;i++)step(state);
assert.equal(state.scurrius.phase,'feeding');
const fedAt=state.scurrius.fedAt;
const hits=[];
function next(random=.01){
 state.tick++;
 const events={sounds:[]};
 stepScurriusArena(state,events,()=>random,(hit,message)=>hits.push({hit,message}));
 return events;
}
while(state.tick<fedAt+8)next();
assert.equal(state.boss.hp,400);
state.boss.hp=150;
for(let i=0;state.scurrius.phase!=='enraged'&&i<20;i++)next();
assert.equal(state.scurrius.phase,'enraged');
state.boss.next=state.tick;
state.kit.protect='magic';
assert.equal(next().ratProjectile,'magic');
next();
assert.equal(hits.at(-1).hit,0);
state.boss.next=state.tick;
assert(next(.95).sounds.includes('scurrius-summon'));
assert.equal(state.healers.length,6);
state.boss.next=state.tick;
const rocks=next(.95).ratDebris;
assert(rocks.some(([x,y])=>x===state.player.x&&y===state.player.y));
next();next();next();
assert(hits.some(({hit,message})=>hit>=15&&message.includes('debris')));
console.log('PASS: solo Scurrius arena, engagement, feeding, enrage, projectiles, six rat adds, and debris.');
