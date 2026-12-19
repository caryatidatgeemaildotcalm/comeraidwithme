import assert from 'node:assert/strict';
import {create} from './engine.mjs';
import {createKit} from './player-kit.mjs';
import {checkCorporealCore,stepCorporealArena,stepOborArena} from './cave-bosses.mjs';

const obor=create(42,undefined,[],null,{encounter:'obor',kit:createKit(null,'obor')});
obor.boss.engaged=true;
Object.assign(obor.player,{x:obor.boss.x-1,y:obor.boss.y});
obor.kit.protect='melee';
const incoming=[];
const events={sounds:[],playerSteps:[]};
stepOborArena(obor,events,()=>.01,(damage,message)=>incoming.push({damage,message}));
assert.equal(incoming[0].damage,0);
assert.equal(obor.boss.next,6);
assert.equal(events.playerSteps.length,3);
assert.equal(obor.player.next,2);

const corp=create(42,undefined,[],null,{encounter:'corporeal-beast',kit:createKit(null,'corporeal-beast')});
corp.boss.engaged=true;corp.boss.hp=1500;
const effects={sounds:[]};
checkCorporealCore(corp,effects,()=>.01);
assert.equal(corp.healers.length,1);
assert(effects.corporealCore);
corp.tick=2;
stepCorporealArena(corp,effects,()=>.01,damage=>incoming.push({damage}));
assert.equal(incoming.at(-1).damage,5);
assert.equal(corp.boss.hp,1505);
assert.equal(corp.healers[0].maxHp,25);
console.log('PASS: Obor knockback and defence, Corporeal Beast core spawn and healing.');
