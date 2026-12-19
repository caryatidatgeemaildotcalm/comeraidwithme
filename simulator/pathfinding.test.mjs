import assert from 'node:assert/strict';
import {command,create,MOLE_SIZE,profile,step} from './engine.mjs';
import {containsTile,footprintCollision,meleeAdjacent,npcChaseStep,npcStepAside,playerRoute} from './pathfinding.mjs';

const size = 12;
const open = footprintCollision(size,1,()=>false);
assert.deepEqual(playerRoute({x:3,y:3},(x,y)=>x===5&&y===2,size,open),[[4,3],[5,2]]);
const blockedCorner = footprintCollision(size,1,(x,y)=>x===4&&y===3);
assert.equal(blockedCorner(3,3,1,-1),false);
assert.deepEqual(playerRoute({x:3,y:3},(x,y)=>x===4&&y===2,size,blockedCorner),[[3,2],[4,2]]);
const blockedTarget = footprintCollision(size,1,(x,y)=>y===5&&x>=4&&x<=6);
assert.deepEqual(playerRoute({x:2,y:5},(x,y)=>x===5&&y===5,size,blockedTarget,[5,5]).at(-1),[5,6]);

const npc = {x:2,y:2};
const target = {x:7,y:7};
assert.equal(meleeAdjacent(npc,3,{x:5,y:4},1),true);
assert.equal(meleeAdjacent(npc,3,{x:5,y:5},1),false);
assert.equal(meleeAdjacent(npc,3,{x:4,y:4},1),false);
const canNpcStep = footprintCollision(size,3,(x,y)=>containsTile(target,1,x,y));
assert.deepEqual(npcChaseStep(npc,3,target,canNpcStep),[3,3]);
const blockedEdge = footprintCollision(size,3,(x,y)=>x===5&&y===2);
assert.equal(blockedEdge(2,2,1,1),false);
assert.deepEqual(npcChaseStep(npc,3,target,blockedEdge),[2,3]);
const pillar = footprintCollision(size,3,(x,y)=>(x===5&&y===4)||(x===4&&y===1));
assert.equal(npcChaseStep(npc,3,{x:8,y:3},pillar),null);
assert.deepEqual(npcChaseStep(npc,3,{x:8,y:3},footprintCollision(size,3,()=>false)),[3,1]);
assert.equal(canNpcStep(9,6,1,0),false);
assert.equal(npcStepAside(npc,0,footprintCollision(size,3,(x,y)=>x===1&&y===3)),null);
assert.deepEqual(npcStepAside(npc,1,footprintCollision(size,3,(x,y)=>x===1&&y===3)),[3,2]);

const build = {...profile(),hist:[{name:'20',value:1}]};
let state = create(42,build,[[5,8]]);
command(state,{type:'move',x:5,y:8});
assert.deepEqual(step(state).playerSteps,[[4,8]]);
assert.equal(state.target,null);
assert.deepEqual(step(state).playerSteps,[]);

state = create(42,build);
Object.assign(state.player,{x:9,y:8});
state.boss.engaged=true;
command(state,{type:'move',x:11,y:8});
assert.deepEqual(step(state).playerSteps,[[10,8],[11,8]]);
assert.equal(state.target,null);
assert.equal(state.boss.next,0,'overlapping targets are outside side-adjacent melee range');
assert.deepEqual([state.boss.x,state.boss.y],[9,7],'the first attempt can leave part of the footprint overlapping');
command(state,{type:'move',x:14,y:8});
assert.deepEqual(step(state).playerSteps,[[12,8],[13,8]]);

state = create(42,build);
Object.assign(state.player,{x:11,y:8});
state.boss.engaged=true;
const combatSeed=state.seed;
for(let i=0;i<50&&containsTile(state.boss,MOLE_SIZE,state.player.x,state.player.y);i++){
 const previous={x:state.boss.x,y:state.boss.y};
 assert.ok(step(state).moleStep);
 assert.equal(Math.abs(previous.x-state.boss.x)+Math.abs(previous.y-state.boss.y),1);
 if(containsTile(state.boss,MOLE_SIZE,state.player.x,state.player.y)){
  assert.equal(state.boss.next,0);
  assert.equal(state.seed,combatSeed,'repositioning uses an independent random stream');
 }
}
assert.ok(meleeAdjacent(state.boss,MOLE_SIZE,state.player,1));
assert.ok(state.boss.next>state.tick,'the Mole attacks as soon as it clears the overlap');

state=create(42,build);
Object.assign(state.player,{x:11,y:8});
Object.assign(state.boss,{engaged:true,blocksPlayerMovement:true});
const movementSeed=state.movementSeed;
command(state,{type:'attack'});
assert.equal(step(state).moleStep,null);
assert.equal(state.movementSeed,movementSeed,'an attack interaction stalls a still-overlapping NPC');
command(state,{type:'move',x:11,y:8});
assert.deepEqual(step(state).moleStep,[9,7],'a ground click allows the NPC to step aside again');

state = create(42,build);
Object.assign(state.player,{x:9,y:8});
state.boss.blocksPlayerMovement=true;
command(state,{type:'move',x:11,y:8});
assert.deepEqual(step(state).playerSteps,[]);
assert.equal(state.target,null);

state = create(42,build);
Object.assign(state.player,{x:9,y:8});
assert.equal(step(state).moleStep,null);
assert.equal(state.boss.next,0,'Mole stays neutral when approached');
command(state,{type:'pray'});
command(state,{type:'attack'});
assert.equal(step(state).moleStep,null);
assert.equal(state.boss.engaged,true);
assert.ok(state.boss.next>state.tick);
command(state,{type:'move',x:5,y:8});
const pursuit = step(state);
assert.deepEqual(pursuit.playerSteps,[[8,8],[7,8]]);
assert.deepEqual(pursuit.moleStep,[9,6]);
assert.equal(pursuit.burrowFrom,null);
assert.equal(containsTile(state.boss,MOLE_SIZE,state.player.x,state.player.y),false);

state = create(8,build);
Object.assign(state.player,{x:9,y:8});
state.boss.hp=99;
command(state,{type:'attack'});
const relocation = step(state);
assert.deepEqual(relocation.burrowFrom,[10,7]);
assert.equal(relocation.moleStep,null);
assert.equal(state.attack,false);
assert.equal(state.boss.engaged,false);
assert.equal(step(state).moleStep,null);
console.log('PASS: route ties, corner clipping, walk-under movement, explicit blockers, NPC chase and burrow aggro reset.');
