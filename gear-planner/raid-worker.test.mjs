import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads';
import {equipment} from './gear-planner-engine.mjs';
import {raidCombatSeconds,raidPhaseAssignments} from './raid-optimizer.mjs';

function runWorker(maxSwitches,paired=false){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:{maxSwitches,paired}});
  worker.once('message',resolve);worker.once('error',reject);
  worker.once('exit',code=>{if(code!==0)reject(Error('Benchmark worker exited with status '+code));});
 });
}

if(isMainThread){
test('1,200m TFA benchmark covers both Ocellus styles at two and eight switches',async t=>{
 let previousTime=Infinity;
 // Upper bounds from the previous optimizer on this exact price fixture.
 for(const [maxSwitches,baselineSeconds] of [[2,5816.67],[8,3559.63]]){
  const response=await runWorker(maxSwitches);
  assert.ok(response?.result,JSON.stringify(response));
  const {result,targets,weights,switchLimit}=response.result;
  assert.equal(switchLimit,maxSwitches);
  assert.ok(result.cost<=1200e6&&result.inventory<=maxSwitches);
  assert.equal(targets.filter(phase=>/^Ocellus P[34]/.test(phase.gpLabel)).length,4);
  assert.ok(result.best.every(dps=>dps>0));
  const assignments=raidPhaseAssignments(result.vectors,result.best);
  for(const [i,phase] of targets.entries()){
   if(!/^Ocellus P[34]/.test(phase.gpLabel))continue;
   const style=result.players[assignments[i]].style.type;
   if(phase.gpRecommendationStyles.includes('melee'))assert.ok(['stab','slash','crush'].includes(style));
   else assert.equal(style,'ranged');
  }
  const seconds=raidCombatSeconds(result.best,weights);
  t.diagnostic(`${maxSwitches}-switch limit: ${seconds.toFixed(2)} modeled seconds, ${result.inventory} switches, ${result.cost.toLocaleString()} GP`);
  assert.ok(seconds<=baselineSeconds,`Expected at most ${baselineSeconds} modeled seconds, got ${seconds}`);
  assert.ok(seconds<=previousTime);
  previousTime=seconds;
 }
});
test('TFA compares an affordable Ascension and Anguish pairing against a blowpipe and Rupture',async()=>{
 const response=await runWorker(8,true);
 assert.ok(response?.result,JSON.stringify(response));
 const {result}=response.result;
 assert.ok(result.players.some(p=>p.equipment.weapon?.name==='Ascension crossbows'&&p.equipment.neck?.name==='Necklace of anguish'),JSON.stringify(result.players.map(p=>[p.equipment.weapon?.name,p.equipment.neck?.name]))+' · '+result.cost);
 assert.ok(result.players.some(p=>p.style.type==='crush'&&p.equipment.legs?.name==='Bandos tassets'));
 assert.ok(result.cost<=345e6);
});
}
else{
 const {maxSwitches,paired}=workerData;
 const names=/^(?:ascension crossbows|toxic blowpipe|webweaver bow|necklace of anguish|amulet of (?:torture|fury)|primordial boots|avernic treads|pegasian boots|eternal boots|masori|inquisitor|ferocious gloves|zaryte vambraces|venator ring|ultor ring|spiked manacles|abyssal whip|osmumten|sanguinesti staff)/i;
 const pairNames=/^(?:ascension crossbows|toxic blowpipe|necklace of anguish|necklace of rupture|inquisitor's mace|bandos tassets|oathplate legs)$/i;
 const mapping=[...equipment.filter(item=>(paired?pairNames:names).test(item.name)),{id:999991,name:'Demon tear'},{id:999992,name:'Hydra leather'}];
 const prices={'Ascension crossbows':280e6,'Necklace of rupture':160e6,'Oathplate legs':30e6,'Avernic treads':100e6,'Demon tear':1000,'Hydra leather':10e6};
 const data=Object.fromEntries(mapping.map(({id,name})=>[id,{high:prices[name]??8e6,highTime:Date.now()/1000}]));
 globalThis.fetch=async url=>String(url).startsWith('file:')?new Response(await readFile(url)):Response.json(String(url).endsWith('mapping')?mapping:{data});
 await import('./gear-planner-worker.mjs');
 globalThis.postMessage=message=>{if(!Object.hasOwn(message,'progress'))parentPort.postMessage(message);};
 await globalThis.onmessage({data:{raid:'tfa',independent:true,
  state:JSON.stringify({raid:'tfa',lastHostRaid:'tfa',budgetMillions:paired?345:1200,raidSettings:{tfa:{maxSwitches}}}),
  context:{raid:'tfa',levels:{Attack:99,Strength:99,Defence:99,Hitpoints:99,Prayer:99,Ranged:99,Magic:99}},
 }});
}
