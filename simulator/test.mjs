import assert from 'node:assert/strict';import {create,step,command,profile,weapons,path} from './engine.mjs';
import './mole-animation.test.mjs';
import './player-wearable.test.mjs';
import './arena-view.test.mjs';
import './arena-layout.test.mjs';
import './arena-sounds.test.mjs';
import './terrain-mesh.test.mjs';
import './pathfinding.test.mjs';
import './region-collision.test.mjs';
import './lair-arena.test.mjs';
import './jad-engine.test.mjs';
import './jad-native.test.mjs';
import './shared-encounter.test.mjs';
import './sarachnis-encounter.test.mjs';
import './scurrius-encounter.test.mjs';
import './brutus-encounter.test.mjs';
import './hunllef-encounter.test.mjs';
import './vorkath-encounter.test.mjs';
import './cave-bosses.test.mjs';
import './later-encounters.test.mjs';
import './combat-expansion.test.mjs';
for(const w of weapons){let p=profile(w);assert(p.max>0&&p.speed>0&&p.dps>0);assert(Math.abs(p.hist.reduce((a,b)=>a+b.value,0)-1)<1e-6);}
let s=create();command(s,{type:'move',x:8,y:8});step(s);assert.equal(s.player.x,5);command(s,{type:'run'});step(s);assert.equal(s.player.x,6);assert(path({x:9,y:8},(x,y)=>x===14&&y===8,{...s.boss,blocksPlayerMovement:true}).every(([x,y])=>!(x>=10&&x<13&&y>=7&&y<10)));
function fight(){let s=create(42);command(s,{type:'pray'});for(let i=0;i<5000&&s.status==='active';i++){if(!s.attack)command(s,{type:'attack'});if(s.player.prayer<20)command(s,{type:'pot'});step(s);}return s;}
let a=fight(),b=fight();assert.deepEqual(a,b);assert.equal(a.status,'won');assert.equal(a.damage,200);assert.equal(a.player.hp,99);console.log('PASS: four calculator profiles, normalized distributions, run/walk, explicit footprint blocking, deterministic fight, protection and victory.');
