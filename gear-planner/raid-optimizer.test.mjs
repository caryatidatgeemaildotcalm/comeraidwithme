import assert from 'node:assert/strict';
import test from 'node:test';
import * as engine from './gear-planner-engine.mjs';
import { raidMonsters } from './raid-model.mjs';
import { optimizeRaidBest, raidCombatSeconds, raidInventorySlots, raidObjective, raidPhaseAssignments, raidPortfolioCost, raidSwitchInventory } from './raid-optimizer.mjs';
import { isRaidRecommendationStyleAllowed, raidRecommendationPhases } from './raid-style-policy.mjs';

function phases(raid,label) {
 const rows=raidMonsters(engine,raid).filter(target=>target.gpLabel===label);
 assert.equal(rows.length,1);
 return raidRecommendationPhases(rows[0]).map(phase=>phase.styles);
}
test('recommendations resolve the style requirements against the installed raid catalogue',()=>{
 assert.deepEqual(phases('toa','Akkha'),[['ranged','magic'],['melee']]);
 assert.deepEqual(phases('toa','Warden P2'),[['ranged'],['magic'],['melee']]);
 assert.deepEqual(phases('tob','Nylocas Vasilias (Magic)'),[['magic']]);
 assert.deepEqual(phases('cox','Glowing Crystal'),[['melee']]);
 assert.deepEqual(phases('cox','Mage Vanguard'),[['ranged']]);
 assert.deepEqual(phases('tfa','Archive Guardian (Flying)'),[['ranged','magic']]);
 assert.deepEqual(phases('tfa','Archive Guardian (Grounded)'),[null]);
 assert.deepEqual(phases('tfa','Moia'),[['ranged','magic'],['melee','ranged']]);
 assert.deepEqual(phases('tfa','Ocellus P4'),[['melee'],['ranged']]);
 assert.equal(isRaidRecommendationStyleAllowed({gpRecommendationStyles:['melee']},'crush'),true);
 assert.equal(isRaidRecommendationStyleAllowed({gpRecommendationStyles:['magic']},'slash'),false);
});

test('raid candidates prioritize coverage over DPS and estimate time from HP',()=>{
 assert.ok(raidObjective([1,1],[100,100])>raidObjective([1000,0],[100,100]));
 assert.equal(raidCombatSeconds([2,5],[100,500]),150);
 // Improving the higher-HP fight saves more actual time.
 assert.ok(raidObjective([2,4],[100,500])>raidObjective([4,2],[100,500]));
});

test('every covered phase has one recommended setup, including tied DPS',()=>{
 assert.deepEqual(raidPhaseAssignments([[3,2,0],[3,4,0]]),[0,1,-1]);
});

test('best setup spends switches on required styles and reports partial coverage at zero switches',async()=>{
 const targets=['melee','ranged','magic'];
 const players=targets.map(type=>({style:{type},equipment:{weapon:{id:type}}}));
 const run=maxSwitches=>optimizeRaidBest({
  seed:{equipment:{}},targets,maxSwitches,budget:3,weights:[100,100,100],
  evaluate:(player,target)=>player.style.type===target?(target==='melee'?1000:1):0,
  moves:()=>players,costOf:portfolio=>({cost:portfolio.length,inventory:portfolio.length-1}),
 });
 assert.deepEqual((await run(2)).best,[1000,1,1]);
 assert.equal((await run(0)).best.filter(d=>d>0).length,1);
});

test('a weapon shared by ordinary and special attacks has one purchase and one carried copy',()=>{
 const main={id:1},shared={id:2};
 const setups=[{equipment:{weapon:main},gpSpec:{enabled:true,weapon:shared}},{equipment:{weapon:shared},gpSpec:{enabled:true,weapon:shared}}];
 const {cost,acquisitions}=raidPortfolioCost(setups,{owned:()=>false,price:()=>100});
 assert.equal(cost,200);
 assert.equal(acquisitions.size,2);
 assert.equal(raidInventorySlots(setups),1);
});

test('best setup refines multiple slots and can upgrade shared boots at the switch cap',async()=>{
 const common={id:3},upgraded={id:4},neck={id:5},hands={id:6};
 const initial=['melee','ranged'].map(type=>({style:{type},equipment:{weapon:{id:type},feet:common}}));
 const withGear=(p,gear)=>({...p,equipment:{...p.equipment,...gear}});
 const result=await optimizeRaidBest({
  seed:{equipment:{}},targets:['melee','ranged'],maxSwitches:1,budget:5,
  costOf:portfolio=>({...raidPortfolioCost(portfolio,{owned:()=>false,price:()=>1}),inventory:raidInventorySlots(portfolio)}),
  evaluate:({style,equipment},target)=>style.type===target?1+Number(equipment.feet===upgraded)+Number(!!equipment.neck)+Number(!!equipment.hands):0,
  moves:(p,_,__,full)=>full?initial:[],
  sharedMoves:portfolio=>[...Object.entries({feet:upgraded,neck,hands})].map(([slot,x])=>portfolio.map(p=>withGear(p,{[slot]:x}))),
 });
 assert.deepEqual(result.best,[4,4]);
 assert.equal(result.inventory,1);
 assert.equal(result.cost,5);
});

test('equally effective boots are shared across styles and only the weapons use a switch',async()=>{
 const rangedBoots={id:31092},meleeBoots={id:31091},sharedBoots={id:31097};
 const initial=[{style:{type:'melee'},equipment:{weapon:{id:1},feet:meleeBoots}},{style:{type:'ranged'},equipment:{weapon:{id:2},feet:rangedBoots}}];
 const result=await optimizeRaidBest({
  seed:{equipment:{}},targets:['melee','ranged'],maxSwitches:2,budget:4,
  costOf:portfolio=>({...raidPortfolioCost(portfolio,{owned:()=>false,price:()=>1}),inventory:raidInventorySlots(portfolio)}),
  evaluate:(p,target)=>p.style.type===target?1:0,
  moves:(_p,_i,_portfolio,full)=>full?initial:[],
  sharedMoves:portfolio=>[portfolio.map(p=>({...p,equipment:{...p.equipment,feet:sharedBoots}}))],
 });
 assert.equal(result.inventory,1);
 const packing=raidSwitchInventory(result.players);
 assert.deepEqual(packing.sharedItems,[sharedBoots]);
 assert.deepEqual(packing.items.map(x=>x.id),[2]);
});

test('weapon-only coverage survives when full loadouts cannot fit the switch cap',async()=>{
 const kits=['ranged','melee'].flatMap(type=>{
  const core={style:{type},equipment:{weapon:{id:type},...(type==='ranged'?{ammo:{id:'bolts'}}:{})}};
  return [core,...Array.from({length:10},(_,index)=>({...core,equipment:{...core.equipment,feet:{id:`${type}-boots-${index}`},hands:{id:`${type}-gloves-${index}`}}}))];
 });
 const targets=['ranged','ranged','melee','melee'];
 const result=await optimizeRaidBest({
  seed:{equipment:{}},targets,maxSwitches:2,budget:100,
  costOf:portfolio=>({cost:100,inventory:raidInventorySlots(portfolio)}),
  evaluate:(p,target)=>p.style.type===target?(p.equipment.feet?10:1):0,
  moves:(_p,_i,_portfolio,full)=>full?kits:[],
 });
 assert.deepEqual(result.best,[1,1,1,1]);
 assert.equal(result.inventory,2);
});

test('a temporary downgrade can release GP for a better two-slot exchange',async()=>{
 const weapon={id:1},neck={id:2},cheap={id:3},upgrade={id:4};
 const starting={style:{type:'melee'},equipment:{weapon,neck}};
 const moves=(p,_i,_portfolio,full)=>full?[starting]:[
  {...p,equipment:{...p.equipment,neck:cheap}},
  {...p,equipment:{...p.equipment,weapon:upgrade}},
 ];
 const result=await optimizeRaidBest({
  seed:{equipment:{}},moves,targets:['boss'],maxSwitches:0,budget:10,
  costOf:ps=>({...raidPortfolioCost(ps,{owned:()=>false,price:x=>({1:3,2:7,3:1,4:9})[x.id]}),inventory:raidInventorySlots(ps)}),
  evaluate:p=>p.equipment.weapon.id===4?20:p.equipment.neck.id===2?10:8,
 });
 assert.deepEqual(result.best,[20]);
 assert.equal(result.cost,10);
});

test('the optimizer keeps a full-coverage alternative within five percent using fewer switches',async()=>{
 const melee={style:{type:'melee'},equipment:{weapon:{id:1}}};
 const ranged={style:{type:'ranged'},equipment:{weapon:{id:2}}};
 const rangedWithShield={...ranged,equipment:{...ranged.equipment,shield:{id:3}}};
 const result=await optimizeRaidBest({
  seed:{equipment:{}},targets:['melee','ranged'],budget:3,maxSwitches:2,weights:[100,100],
  costOf:ps=>({...raidPortfolioCost(ps,{owned:()=>false,price:()=>1}),inventory:raidInventorySlots(ps)}),
  evaluate:(p,target)=>p.style.type===target?(p.equipment.shield?10.5:10):0,
  moves:(_p,_i,_ps,full)=>full?[melee,ranged,rangedWithShield]:[],
 });
 assert.deepEqual(result.best,[10,10.5]);
 assert.equal(result.inventory,2);
 assert.equal(result.alternative.inventory,1);
 assert.deepEqual(result.alternative.best,[10,10]);
});
