import assert from 'node:assert/strict';
import {buildTerrainGeometry,validateTerrain} from './terrain-mesh.mjs';
import {terrainTile} from './terrain-shapes.mjs';

const size = 64;
const plane = Array.from({length:size ** 2}, () => [0,0,0,0,0,0]);
const data = {format:'crwm-terrain-v1',region:[27,81],size,planes:[plane,plane.slice(),plane.slice(),plane.slice()],
              underlays:{1:{rgb:0x808080}},overlays:{}};
plane[0] = [128,1,0,0,0,0];
plane[size] = [256,0,0,0,0,0];
validateTerrain(data);
const {geometry,painted} = buildTerrainGeometry(data,0);
const positions = geometry.attributes.position;
assert.equal(painted,1);
assert.equal(positions.count,6);
assert.equal(positions.getY(0),1);
assert.equal(positions.getY(1),2);
assert.ok(geometry.attributes.normal.getY(0)>0);
assert.equal(buildTerrainGeometry(data,1).painted,0);
assert.throws(() => validateTerrain({...data,planes:[plane]}),/Invalid terrain export/);

for (let path = 0; path < 12; path++) for (let rotation = 0; rotation < 4; rotation++) {
 const {points,faces} = terrainTile(path,rotation,[0,128,256,384]);
 let area = 0;
 for (const [,a,b,c] of faces) {
  const [[ax,ay],[bx,by],[cx,cy]] = [points[a],points[b],points[c]];
  const triangle = ((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))/2;
  assert.ok(triangle > 0, `Path ${path}, rotation ${rotation} has a reversed or degenerate face`);
  area += triangle;
 }
 assert.equal(area,1, `Path ${path}, rotation ${rotation} must cover one tile`);
}
const corner = terrainTile(1,1,[0,128,256,384]);
assert.deepEqual(corner.faces.find(([layer])=>layer===1),[1,3,0,2]);
const midpoint = terrainTile(2,1,[0,128,256,384]);
assert.deepEqual(midpoint.points[4],[1,.5,192]);
const inset = terrainTile(11,2,[0,128,256,384]);
assert.deepEqual(inset.points.slice(4),[[.75,.75,256],[.25,.75,384]]);

data.overlays[1] = {rgb:0xff0000};
plane[0] = [128,1,1,1,1,0];
const mixed = buildTerrainGeometry(data,0).geometry.attributes.color;
assert.equal(mixed.count,6);
assert.ok(mixed.getY(0)>0);
assert.equal(mixed.getY(3),0);
assert.equal(mixed.getX(3),1);
plane[0] = [128,0,1,1,1,0];
assert.equal(buildTerrainGeometry(data,0).geometry.attributes.position.count,3);
console.log('PASS: terrain plane selection, heights, all overlay rotations, paint layers and import validation.');
