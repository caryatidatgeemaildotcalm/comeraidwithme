import assert from 'node:assert/strict';
import {compileRegionCollision} from './region-collision.mjs';
import {footprintCollision,playerRoute} from './pathfinding.mjs';
import {buildRegionMarkers,validateTerrain} from './terrain-mesh.mjs';

const size=64;
const data={format:'crwm-terrain-v1',size,region:[0,0],underlays:{},overlays:{},
 planes:Array.from({length:4},()=>Array.from({length:size*size},()=>[0,0,0,0,0,0])),
 objects:{1:{width:2,length:3,blockWalk:2},2:{width:1,length:1,blockWalk:1},3:{width:1,length:1,blockWalk:0}},
 locations:[[1,5,5,0,10,1],[2,2,2,0,2,2],[2,3,3,0,1,0],[2,9,9,1,22,0],[3,12,12,0,10,0]],
};
data.planes[0][size+1][5]=1;
data.planes[1][9*size+9][5]=2;
validateTerrain(data);
const collision=compileRegionCollision(data,0);
assert.equal(collision.placements.length,5);
assert.equal(collision.tileBlocked(1,1),true);
assert.equal(collision.tileBlocked(7,6),true);
assert.equal(collision.tileBlocked(7,7),false);
assert.equal(collision.tileBlocked(9,9),true);
assert.equal(compileRegionCollision(data,1).tileBlocked(9,9),false);
assert.equal(collision.tileBlocked(12,12),false);
assert.equal(collision.edgeBlocked(2,2,3,2),true);
assert.equal(collision.edgeBlocked(2,1,2,2),true);
assert.equal(collision.edgeBlocked(3,3,2,4),true);
const canWalk=footprintCollision(size,1,collision.tileBlocked,collision.edgeBlocked);
assert.equal(canWalk(3,2,-1,0),false);
assert.equal(canWalk(3,3,-1,1),false);
assert.equal(canWalk(4,2,0,1),true);
const markers=buildRegionMarkers(data,0,collision,true,true);
assert.ok(markers.attributes.position.count>0);
assert.ok(markers.attributes.position.array.every(Number.isFinite));

// A two-tile gap in a solid barrier is passable by a player and too narrow for a 3×3 Mole.
const corridor=(x,y)=>x===5&&(y<5||y>6);
const start={x:2,y:5}, goal=(x,y)=>x===8&&y===5;
assert.deepEqual(playerRoute(start,goal,12,footprintCollision(12,1,corridor)).at(-1),[8,5]);
assert.deepEqual(playerRoute(start,goal,12,footprintCollision(12,3,corridor)),[]);
console.log('PASS: object rotation, bridge planes, wall edges, collision markers and footprint-restricted passage.');
