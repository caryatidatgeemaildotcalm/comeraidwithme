import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {attackSounds,prayerSound} from './arena-sounds.mjs';
import {command,create,step} from './engine.mjs';
import {createKit,PRAYERS,SPELLS} from './player-kit.mjs';

const effects=JSON.parse(readFileSync(new URL('./sound-effects.json',import.meta.url),'utf8'));
for(const name of Object.keys(effects)){
 assert(existsSync(new URL(`./assets/sounds/${name}.wav`,import.meta.url)),name);
}
for(const prayer of PRAYERS)assert(prayerSound(prayer) in effects,prayer.name);
for(const spell of SPELLS){
 const [cast,impact]=attackSounds({type:'magic'},null,spell.name,false);
 assert(cast in effects,cast);
 if(!spell.self)assert(impact.name in effects,impact.name);
}

const state=create(42,undefined,[],null,{kit:createKit(null,'mole')});
command(state,{type:'prayer',id:'melee'});
assert.deepEqual(step(state).sounds,['prayer-melee']);
command(state,{type:'prayer',id:'melee'});
assert.deepEqual(step(state).sounds,['prayer-off']);
const potion=state.kit.inventory.findIndex(item=>item?.name==='Prayer potion');
command(state,{type:'supply',index:potion});
assert.deepEqual(step(state).sounds,['drink']);
command(state,{type:'supply',index:potion});
assert.deepEqual(step(state).sounds,[]);
