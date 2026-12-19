import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {createCacheRegion} from './fight-cave.mjs';
import {VORKATH_ROOM} from './vorkath-encounter.mjs';
import {equipment} from '../gear-planner/gear-planner-engine.mjs';
import {beginEncounter,command,create,mole,step} from './engine.mjs';
import {advanceSpecialDamage,applyCombatSpecial} from './combat-specials.mjs';
import {
 createKit,decodeEquipment,encodeEquipment,decodeInventory,decodePracticeSkills,encodeInventory,inventoryRunes,
 LOADOUT_KEY,plannerKit,readPlannerSkills,spellAvailable,specialCost,useRunes,
} from './player-kit.mjs';

const storage={getItem:key=>key===LOADOUT_KEY?'{"levelOverrides":{"Hitpoints":77,"Ranged":84}}':null};
const levels=readPlannerSkills(storage);
const manual=decodePracticeSkills('{"hp":81,"prayer":55,"magic":120}');
const kit=plannerKit(new Map(),null,null,'mole',undefined,levels,manual);
assert.equal(kit.skills.hp,81);
assert.equal(kit.skills.prayer,55);
assert.equal(kit.skills.ranged,84);
assert.equal(kit.skills.magic,99);
kit.inventory.fill(null);
kit.inventory[0]={kind:'rune',name:'Mystery',quantity:100};
assert.equal(decodeInventory(encodeInventory(kit.inventory))[0],null);
kit.inventory[0]={kind:'rune',name:'Dust',quantity:2};
kit.inventory[1]={kind:'rune',name:'Chaos',quantity:1};
assert.equal(spellAvailable(kit,'Crumble Undead'),true);
assert.equal(useRunes(kit,'Crumble Undead',mole),false);
assert.deepEqual(inventoryRunes(kit),{Dust:2,Chaos:1});
assert(useRunes(kit,'Crumble Undead',{attributes:['undead']}));
assert.deepEqual(inventoryRunes(kit),{});
kit.inventory[0]={kind:'rune',name:'Earth',quantity:10};
kit.inventory[1]={kind:'rune',name:'Astral',quantity:4};
kit.inventory[2]={kind:'rune',name:'Death',quantity:2};
const state=create(42,undefined,[],null,{kit});
command(state,{type:'selectSpell',name:'Vengeance'});
const spell=step(state);
assert(spell.sounds.includes('vengeance-cast'));
assert(kit.vengeance);
assert.deepEqual(inventoryRunes(kit),{});

kit.inventory[0]={kind:'rune',name:'Fire',quantity:10};
kit.inventory[1]={kind:'rune',name:'Blood',quantity:5};
kit.inventory[2]={kind:'rune',name:'Cosmic',quantity:1};
command(state,{type:'selectSpell',name:'Resurrect Greater Ghost'});
assert(!step(state).sounds.includes('resurrect-greater-ghost-cast'));
assert.deepEqual(inventoryRunes(kit),{Fire:10,Blood:5,Cosmic:1});
kit.inventory[3]={kind:'gear',item:equipment.find(item=>item.id===25818)};
command(state,{type:'selectSpell',name:'Resurrect Greater Ghost'});
assert(step(state).sounds.includes('resurrect-greater-ghost-cast'));
assert.equal(kit.thrall.power,3);
assert.equal(state.player.prayer,49);
assert.deepEqual(inventoryRunes(kit),{});

const battleaxe=createKit(null,'mole','Dragon battleaxe');
const f=create(42,undefined,[],null,{kit:battleaxe});
command(f,{type:'special'});
const rampage=step(f);
assert.equal(rampage.playerSpecial,'rampage');
assert.equal(battleaxe.special,0);
assert.equal(battleaxe.boosts.str,19);
assert.equal(battleaxe.boosts.atk,-9);

const claws=createKit(null,'mole','Burning claws');
assert.equal(specialCost(claws),35);
const c=create(42,undefined,[],null,{kit:claws});
const splats=[4,4,8].map(damage=>({damage,accurate:true}));
applyCombatSpecial(c,c.boss,mole,16,splats,()=>.01);
assert.equal(c.boss.burns.length,3);
c.tick=4;
assert.deepEqual(advanceSpecialDamage(c,c.boss),{damage:1,kind:'burn'});
c.tick=5;
assert.deepEqual(advanceSpecialDamage(c,c.boss),{damage:1,kind:'burn'});

const sgs=createKit(null,'mole','Saradomin godsword');
const g=create(42,undefined,[],null,{kit:sgs});
g.player.hp=70;g.player.prayer=60;
applyCombatSpecial(g,g.boss,mole,30,[{damage:30,accurate:true}],()=>.01);
assert.equal(g.player.hp,85);
assert.equal(g.player.prayer,67);
const hammer=equipment.find(item=>item.name==='Dragon warhammer');
sgs.equipment.weapon=hammer;
applyCombatSpecial(g,g.boss,mole,1,[{damage:1,accurate:true}],()=>.01);
assert.equal(g.boss.specialStats.skills.def,mole.skills.def-Math.floor(mole.skills.def*.3));
for(const name of ['Dragon axe','Dragon harpoon','Dragon pickaxe']){
 sgs.equipment.weapon=equipment.find(item=>item.name===name);
 assert.equal(specialCost(sgs),null);
}
console.log('PASS: practice level overrides, atomic rune stacks, self casts, thrall requirements, instant specials, burns, healing and drains.');

const emptyEquipment=decodeEquipment(encodeEquipment({}));
assert.equal(plannerKit(new Map(),null,null,'mole',undefined,levels,null,emptyEquipment).equipment.weapon,null);
const terrain=JSON.parse(readFileSync(new URL('./assets/vorkath-crater.json',import.meta.url)));
const vorkath=create(42,undefined,[],createCacheRegion(terrain,VORKATH_ROOM),{encounter:'vorkath',kit:createKit(null,'vorkath')});
beginEncounter(vorkath);
assert.equal(vorkath.tick,0);
assert(vorkath.boss.engaged);
assert(step(vorkath).vorkathProjectiles.length);
command(vorkath,{type:'attack'});
let strike;
for(let i=0;i<5&&!strike;i++)strike=step(vorkath).strike;
assert.equal(strike?.target,'boss');

const emptyPrayer=create(42,undefined,[],null,{kit:createKit(null,'mole')});
command(emptyPrayer,{type:'prayer',id:'melee'});
step(emptyPrayer);
emptyPrayer.player.prayer=0;
assert(step(emptyPrayer).sounds.includes('prayer-off'));
assert.equal(emptyPrayer.kit.protect,null);
command(emptyPrayer,{type:'prayer',id:'melee'});
assert.deepEqual(step(emptyPrayer).sounds,[]);

for(const encounter of ['scurrius','blood-moon','blue-moon','eclipse-moon']){
 const {boss}=JSON.parse(readFileSync(new URL('./assets/'+encounter+'-native.json',import.meta.url)));
 const {skin,frames}=boss.clips.idle;
 assert(frames.length>1);
 assert(boss.models.some(model=>model.weights?.length));
 const bones=inflateSync(Buffer.from(skin.data,'base64'));
 const frameSize=(skin.bones*12+skin.alpha.length)*4;
 assert.equal(bones.length,frameSize*frames.length);
 assert(!bones.subarray(0,frameSize).equals(bones.subarray(frameSize,2*frameSize)));
}
console.log('PASS: blank equipment, immediate boss engagement, native Vorkath combat, depleted prayers and skeletal cache clips.');
