import assert from 'node:assert/strict';
import {command,create,step} from './engine.mjs';
import {createKit} from './player-kit.mjs';
import {SARACHNIS,sarachnisAfterHit} from './sarachnis-encounter.mjs';

let state=create(9,undefined,[],null,{encounter:'sarachnis',kit:createKit(null,'sarachnis')});
assert.equal(state.boss.hp,SARACHNIS.skills.hp);
assert.deepEqual([state.player.x,state.player.y],[2,8]);
state.boss.hp=264;sarachnisAfterHit(state);
assert.equal(state.healers.length,2);
assert.equal(state.healers[0].monster.skills.hp,30);
state.boss.hp=132;sarachnisAfterHit(state);
assert.equal(state.healers.length,4);

state=create(9,undefined,[],null,{encounter:'sarachnis',kit:createKit(null,'sarachnis')});
state.boss.engaged=true;state.boss.attackCount=4;state.boss.next=1;
const start=[state.boss.x,state.boss.y],player=[state.player.x,state.player.y];
const web=step(state);
assert.ok(state.player.stunUntil>state.tick);
assert.ok(web.bossStep);
assert.notDeepEqual([state.boss.x,state.boss.y],start);
assert.ok(Math.hypot(state.boss.x-start[0],state.boss.y-start[1])<=2*Math.SQRT2);
command(state,{type:'move',x:1,y:1});step(state);
assert.deepEqual([state.player.x,state.player.y],player);

state=create(9,undefined,[],null,{encounter:'sarachnis',kit:createKit(null,'sarachnis')});
state.boss.engaged=true;state.boss.attackCount=4;state.boss.next=1;
state.kit.equipment.feet={name:'Aranea boots'};
const bootsStart=[state.boss.x,state.boss.y];
const avoided=step(state);
assert.equal(state.player.stunUntil,0);
assert.equal(avoided.bossStep,undefined);
assert.deepEqual([state.boss.x,state.boss.y],bootsStart);
console.log('PASS: Sarachnis thresholds, spawn targets, six-tick web bind, reposition and Aranea boots immunity.');
