import assert from 'node:assert/strict';
import {command,create,MOLE_SIZE,profile,step} from './engine.mjs';
import {createLairArena} from './lair-arena.mjs';
import {footprintCollision} from './pathfinding.mjs';

const size=64;
const data={size,region:[27,81],
 planes:Array.from({length:4},()=>Array.from({length:size*size},()=>[256,0,0,0,0,0])),
 objects:{1:{width:1,length:1,blockWalk:2}},
 locations:[[1,30,6,0,0,2]],
};
const arena=createLairArena(data,MOLE_SIZE);
assert.deepEqual(arena.bossSpawn,[31,56]);
assert.deepEqual(arena.playerSpawn,[25,57]);
assert.equal(arena.heightAt(31.5,56.5),2);
assert.equal(arena.edgeBlocked(30,57,31,57),true);
assert.equal(arena.edgeBlocked(30,56,31,56),false);
const fit=footprintCollision(size,MOLE_SIZE,arena.tileBlocked,arena.edgeBlocked);
assert.ok(arena.burrowSpots.every(([x,y])=>fit(x,y,0,0)));
assert.throws(()=>createLairArena({...data,locations:[]},MOLE_SIZE),/with placed objects/);

const build={...profile(),hist:[{name:'20',value:1}]};
const state=create(42,build,[],arena);
Object.assign(state.player,{x:30,y:57});
command(state,{type:'attack'});
const result=step(state);
assert.equal(result.playerSteps.length,1,'reposition before attacking across a blocked edge');
assert.equal(state.player.x,30);
assert.notEqual(state.player.y,57);
assert.equal(state.damage,20);

const blocked=create(42,build,[],arena);
Object.assign(blocked.player,{x:30,y:57});
blocked.boss.engaged=true;
assert.equal(step(blocked).moleStep,null);
assert.equal(blocked.boss.next,0,'Mole cannot melee through a wall edge');

const burrow=create(8,build,[],arena);
Object.assign(burrow.player,{x:30,y:56});
burrow.boss.hp=99;
command(burrow,{type:'attack'});
assert.deepEqual(step(burrow).burrowFrom,arena.bossSpawn);
assert.ok(arena.burrowSpots.some(([x,y])=>x===burrow.boss.x&&y===burrow.boss.y));
console.log('PASS: local lair coordinates, arena spawn, wall clipping, melee reach and burrow locations.');
