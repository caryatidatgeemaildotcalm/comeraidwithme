import assert from 'node:assert/strict';
import {arenaPixelRatio,createArenaFramePacer,followPlayer, moleFacingYaw, padPickBounds, pickScreenTarget, playerPose, PLAYER_POSES,samplePlayerRoute,smoothAngle,softwareRenderer} from './arena-view.mjs';

const boss = {x: 11.5, z: 8.5};
assert.equal(moleFacingYaw(boss,boss,Math.PI/2),Math.PI/2);
for (const player of [{x: 11.5, z: 6.5}, {x: 13.5, z: 8.5}, {x: 11.5, z: 10.5}, {x: 9.5, z: 8.5}, {x: 9.5, z: 7.25}]) {
 const yaw = moleFacingYaw(boss, player);
 const dx = player.x - boss.x, dz = player.z - boss.z;
 const length = Math.hypot(dx, dz);
 assert.ok(Math.abs(-Math.sin(yaw) - dx / length) < 1e-12);
 assert.ok(Math.abs(-Math.cos(yaw) - dz / length) < 1e-12);
}
const wrappedStart=Math.PI-.08, wrappedTarget=-Math.PI+.08;
const turnedOnce=smoothAngle(wrappedStart,wrappedTarget,16);
assert.ok(turnedOnce>wrappedStart&&turnedOnce<Math.PI+.08);
assert.ok(Math.abs(smoothAngle(0,Math.PI,16))<Math.PI);
const turnAt60=Array.from({length:30},()=>0).reduce(yaw=>smoothAngle(yaw,1.7,1000/60),0);
const turnAt30=Array.from({length:15},()=>0).reduce(yaw=>smoothAngle(yaw,1.7,1000/30),0);
assert.ok(Math.abs(turnAt60-turnAt30)<1e-12);
assert.ok(turnAt60>0&&turnAt60<1.7);

assert.equal(playerPose(1,.5,0,20),PLAYER_POSES.walk);
assert.equal(playerPose(2,.5,0,20),PLAYER_POSES.run);
assert.equal(playerPose(0,1,-Math.PI/2,20),PLAYER_POSES.walk);
assert.equal(playerPose(0,1,Math.PI/2,20),PLAYER_POSES.walk);
assert.equal(playerPose(2,1,0,650),PLAYER_POSES.attack);
assert.equal(playerPose(2,1,0,780),PLAYER_POSES.idle);
const route = [[4,3],[5,2]];
assert.deepEqual(samplePlayerRoute([3,3],route,.25),{x:4,z:3.5,dx:1,dz:0});
assert.deepEqual(samplePlayerRoute([3,3],route,.5),{x:4.5,z:3.5,dx:1,dz:-1});
assert.deepEqual(samplePlayerRoute([3,3],route,1),{x:5.5,z:2.5,dx:1,dz:-1});

const center = {x: 3.5, z: 8.5};
const renderedPlayer = {x: 4.5, z: 9.5};
const trueTile = {x: 5.5, z: 10.5};
followPlayer(center, renderedPlayer, 20);
assert.deepEqual(center, {x: 3.5625, z: 8.5625});
assert.ok(center.x < renderedPlayer.x && renderedPlayer.x < trueTile.x);
const split = {x: 3.5, z: 8.5};
followPlayer(split, renderedPlayer, 10);
followPlayer(split, renderedPlayer, 10);
assert.ok(Math.abs(split.x - center.x) < 1e-12 && Math.abs(split.z - center.z) < 1e-12);
for (let i = 0; i < 150; i++) followPlayer(center, trueTile, 20);
assert.ok(Math.hypot(center.x - trueTile.x, center.z - trueTile.z) < .001);
followPlayer(center, {x: 14.5, z: 10.5}, 20);
assert.deepEqual(center, {x: 14.5, z: 10.5});
console.log('PASS: cache-facing yaw, player pose priority, camera lag, frame-rate independence and teleport snap.');

const front={...padPickBounds(96,96,104,104),depth:.5,id:'healer-1'};
const behind={...padPickBounds(96,96,104,104),depth:.8,id:'healer-2'};
const beside={...padPickBounds(115,96,123,104),depth:.4,id:'healer-3'};
assert.equal(front.right-front.left,24);
assert.equal(front.bottom-front.top,28);
assert.equal(pickScreenTarget([behind,front],89,100)?.id,'healer-1');
assert.equal(pickScreenTarget([front,beside],111,100)?.id,'healer-3');
assert.equal(pickScreenTarget([front],100,117),undefined);

assert.equal(arenaPixelRatio(1920,1080,1),1);
assert.equal(arenaPixelRatio(3840,2160,2),.5);
assert.equal(arenaPixelRatio(3840,2160,2,.6),.3);
assert.equal(arenaPixelRatio(400,800,2),1.5);

assert(softwareRenderer('ANGLE (Google, Vulkan Device (SwiftShader Device))'));
assert(softwareRenderer('llvmpipe (LLVM 20.1.0, 256 bits)'));
assert(!softwareRenderer('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060, D3D11)'));

for(const rate of [30,50,60,120,144]){
 const pace=createArenaFramePacer();
 let rendered=0,last=0;
 for(let frame=1;frame<=rate*4;frame++){
  // Firefox may round frame timestamps to whole milliseconds.
  const now=Math.round(frame*1000/rate);
  rendered+=Number(pace(now,now-last));
  last=now;
 }
 if(rate<=60)assert.equal(rendered,rate*4);
 else assert(Math.abs(rendered-240)<=3);
}
