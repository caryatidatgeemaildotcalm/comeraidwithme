// Bounded coordinate search over final loadouts, with a pooled acquisition
// budget. It never assumes that a temporary simulated purchase was made.
export const playerSignature=p=>JSON.stringify([Object.entries(p.equipment).map(([slot,x])=>[slot,x?.id,x?.itemVars]),p.style?.type,p.style?.stance,p.gpMagic,p.gpExtras||[],p.prayers,p.buffs?.potions,p.boosts,p.gpSpec]);
export function raidPortfolioCost(players,{owned,price,canonical=x=>x.id,consumable=()=>false,extraItem=()=>null}){
 const acquisitions=new Map();
 for(const p of players)for(const x of [...Object.values(p.equipment),p.gpSpec?.weapon,p.gpSpec?.shield,p.gpSpec?.ammo,...(p.gpExtras||[]).map(extraItem)]){
  if(!x||consumable(x)||owned(x))continue;
  const id=canonical(x);if(acquisitions.has(id))continue;
  const cost=price(x);if(cost===null||cost===undefined||!Number.isFinite(cost)||cost<0)return {cost:Infinity,acquisitions};
  acquisitions.set(id,{item:x,cost});
 }
 // Saturated heart already contains an imbued heart. If both are suggested
 // for different loadouts, one saturated heart can serve both.
 if(acquisitions.has('heart:saturated')&&acquisitions.has('heart:imbued'))acquisitions.delete('heart:imbued');
 return {cost:[...acquisitions.values()].reduce((n,x)=>n+x.cost,0),acquisitions};
}
export function bestRaidVector(vectors){
 return vectors[0]?.map((_,i)=>Math.max(0,...vectors.map(v=>Number.isFinite(v[i])?v[i]:0)))||[];
}
export function raidPhaseAssignments(vectors,best=bestRaidVector(vectors)){
 return best.map((d,j)=>d>0?vectors.findIndex(v=>v[j]===d):-1);
}
export function raidCombatSeconds(dps,work=[]){
 return dps.reduce((sum,d,i)=>d>0?sum+(work[i]??1)/d:sum,0);
}
export function raidObjective(best,work=[]){
 const coverage=best.filter(d=>d>0).length;
 // The fractional time score cannot outweigh even one newly covered phase.
 return coverage+.5/(1+raidCombatSeconds(best,work)/60);
}
export async function optimizeRaid({players,targets,evaluate,moves,costOf,budget,rounds=10,weights=[],combine=false,progress=async()=>true}){
 const cache=new Map();
 const vector=(p,i,sig=i+'|'+playerSignature(p))=>{if(cache.has(sig))return cache.get(sig);
  const v=targets.map((m,k)=>{try{const d=evaluate(p,m,i,k);return Number.isFinite(d)&&d>0?d:0}catch{return 0}});
  if(cache.size<12000)cache.set(sig,v);return v;
 };
 let portfolio=players.map(p=>structuredClone(p)),vectors=portfolio.map((p,i)=>vector(p,i)),initial=bestRaidVector(vectors),best=initial,score=raidObjective(best,weights),cost=costOf(portfolio).cost;
 const initialVectors=vectors.map(x=>[...x]);let evaluated=0;
 for(let round=0;round<rounds;round++){
  if(!(await progress(round/rounds,'Searching loadouts · round '+(round+1))))return null;
  let chosen=null;const seen=new Set();
  for(let i=0;i<portfolio.length;i++){
   const currentSig=i+'|'+playerSignature(portfolio[i]);const otherBest=targets.map((_,j)=>Math.max(0,...vectors.filter((_,k)=>k!==i).map(v=>v[j])));
   for(const proposal of moves(portfolio[i],i,portfolio)){
    const sig=i+'|'+playerSignature(proposal);if(seen.has(sig)||sig===currentSig)continue;seen.add(sig);
    const next=[...portfolio];next[i]=proposal;
    const acquisition=costOf(next);if(acquisition.cost>budget||!Number.isFinite(acquisition.cost))continue;
    const v=vector(proposal,i,sig),vs=[...vectors];vs[i]=v;const candidate=v.map((d,j)=>Math.max(d,otherBest[j])),objective=raidObjective(candidate,weights);
    evaluated++;if(evaluated%35===0&&!(await progress((round+(i+.5)/portfolio.length)/rounds,'Evaluating raid equipment · '+evaluated.toLocaleString()+' loadouts')))return null;
    const gain=objective-score;if(gain<=1e-10)continue;
    const delta=acquisition.cost-cost;
    // Prioritize free improvements, then value per incremental GP. Costs
    // released from discarded simulated gear are available immediately.
    const coverage=Math.floor(objective),saved=raidCombatSeconds(best,weights)-raidCombatSeconds(candidate,weights);
    const rank=delta<=0?Infinity:saved/(delta/1e6);
    if(!chosen||coverage>chosen.coverage||coverage===chosen.coverage&&(rank>chosen.rank||rank===chosen.rank&&objective>chosen.score))chosen={portfolio:next,vectors:vs,best:candidate,score:objective,cost:acquisition.cost,rank,coverage};
   }
  }
  if(!chosen)break;
  ({portfolio,vectors,best,score,cost}=chosen);
 }
 // Enumerate a bounded Cartesian product of the best individual alternatives.
 // This includes coordinated swaps and is exact only within the generated shortlist.
 let combinations=0;
 if(combine){
  const groups=[];
  for(let i=0;i<portfolio.length;i++){
   const options=[{p:portfolio[i],v:vectors[i],score:raidObjective(vectors[i],weights)}],seen=new Set([playerSignature(portfolio[i])]);
   for(const p of moves(portfolio[i],i,portfolio)){
    const sig=playerSignature(p);if(seen.has(sig))continue;seen.add(sig);
    const v=vector(p,i),score=raidObjective(v,weights);
    options.push({p,v,score});options.sort((a,b)=>b.score-a.score);if(options.length>5)options.pop();
    if(++evaluated%35===0&&!(await progress(.99,'Preparing combined switch search · '+evaluated)))return null;
   }
   groups.push([{p:portfolio[i],v:vectors[i]},...options.filter(x=>x.p!==portfolio[i]).slice(0,3)]);
  }
  const count=groups.reduce((n,g)=>n*g.length,1);
  if(count<=65536){
   let winner={portfolio,vectors,best,score,cost};
   async function walk(i,ps,vs){
    if(i===groups.length){
     const c=costOf(ps).cost,b=bestRaidVector(vs),s=raidObjective(b,weights);combinations++;
     if(c<=budget&&(s>winner.score+1e-10||Math.abs(s-winner.score)<1e-10&&c<winner.cost))winner={portfolio:[...ps],vectors:[...vs],best:b,score:s,cost:c};
     return combinations%100!==0||await progress(.99,'Checking coordinated portfolios · '+combinations+'/'+count);
    }
    for(const option of groups[i])if(!(await walk(i+1,[...ps,option.p],[...vs,option.v])))return false;
    return true;
   }
   if(!(await walk(0,[],[])))return null;
   ({portfolio,vectors,best,score,cost}=winner);
  }
 }
 if(!(await progress(1,'Raid optimization complete')))return null;
 return {players:portfolio,vectors,initialVectors,initial,best,score,cost,...costOf(portfolio),evaluated,combinations};
}

// The least populated worn setup leaves the most switches in inventory.
function raidSwitchPacking(players,canonical=x=>x.id){
 const carried=new Map();
 let setupIndex=0, smallestWorn=null;
 for(const [i,p] of players.entries()){
  const worn=new Set();
  for(const item of Object.values(p.equipment||{})){
   if(!item)continue;
   const id=canonical(item);
   worn.add(id);
   carried.set(id,item);
  }
  if(smallestWorn===null||worn.size<smallestWorn.size){
   smallestWorn=worn;
   setupIndex=i;
  }
  if(p.gpSpec?.enabled){
   for(const item of [p.gpSpec.weapon,p.gpSpec.shield,p.gpSpec.ammo]){
    if(item)carried.set(canonical(item),item);
   }
  }
 }
 return {setupIndex,carried,worn:smallestWorn??new Set()};
}

export function raidSwitchInventory(players,canonical=x=>x.id){
 const {setupIndex,carried,worn}=raidSwitchPacking(players,canonical);
 const items=[];
 for(const [id,item] of carried){
  if(!worn.has(id))items.push(item);
 }
 const wornBySetup=players.map(p=>new Set(Object.values(p.equipment||{}).filter(Boolean).map(canonical)));
 const sharedItems=players.length>1?[...worn].filter(id=>wornBySetup.every(gear=>gear.has(id))).map(id=>carried.get(id)):[];
 return {setupIndex,items,sharedItems};
}

export function raidInventorySlots(players,canonical){
 const {carried,worn}=raidSwitchPacking(players,canonical);
 return carried.size-worn.size;
}

// Independent raid setup search. A portfolio is charged once per unique
// acquisition and is constrained by its maximum carried switch occupancy.
// All inputs are hypothetical candidates, never the player's equipped gear.
export async function optimizeRaidBest({seed,moves,sharedMoves=()=>[],pairedMoves=()=>[],qualityOf=()=>0,targets,evaluate,costOf,budget,maxSwitches=8,weights=[],depth='normal',progress=async()=>true}){
 const limit=Math.max(0,Math.min(28,Math.floor(Number(maxSwitches)||0)));
 const cache=new Map(),zero=targets.map(()=>0);let evaluated=0,combinations=0;
 const bestBySwitch=new Map();
 const objective=v=>raidObjective(v,weights);
 const allowed=c=>Number.isFinite(c.cost)&&c.cost<=budget&&c.inventory<=limit;
 function candidate(p){
  if(!p.equipment?.weapon)return null;
  const sig=playerSignature(p);if(cache.has(sig))return cache.get(sig);
  const c=costOf([p]);if(!allowed(c))return null;
  const v=targets.map(t=>{try{const d=evaluate(p,t,0);return Number.isFinite(d)&&d>0?d:0}catch{return 0}});
  const row={p,sig,v,score:objective(v),quality:qualityOf(p),cost:c.cost};cache.set(sig,row);evaluated++;return row;
 }
 function state(rows,cost=costOf(rows.map(r=>r.p))){
  if(!allowed(cost))return null;
  const ps=rows.map(r=>r.p);
  const vectors=rows.map(r=>r.v),best=bestRaidVector(vectors),assignments=raidPhaseAssignments(vectors,best);
  const quality=assignments.reduce((sum,i,j)=>sum+(i<0?0:rows[i].quality*(weights[j]??1)),0);
  const result={rows,players:ps,vectors,best,score:objective(best),quality,...cost};
  const previous=bestBySwitch.get(cost.inventory);
  if(!previous||compare(result,previous)<0)bestBySwitch.set(cost.inventory,result);
  return result;
 }
 const compare=(a,b)=>b.score-a.score||a.inventory-b.inventory||a.rows.length-b.rows.length||b.quality-a.quality||a.cost-b.cost;
 const width=depth==='normal'?8:16;
 let seedRows=[],visitedSeeds=0;
 for(const p of moves(seed,0,[],true)){
  const r=candidate(p);if(r?.v.some(d=>d>0))seedRows.push(r);
  if(++visitedSeeds%40===0&&!(await progress(.02,'Evaluating independent setup candidates · '+evaluated)))return null;
 }
 seedRows=[...new Map(seedRows.map(r=>[r.sig,r])).values()];
 if(!seedRows.length)throw Error('No affordable eligible weapon setup found. Increase budget or mark owned equipment.');
 // Retain diverse strong alternatives rather than just the globally best
 // single target. A cheap seed can enable a stronger shared portfolio.
 function shortlist(rows,n=3){
  const keep=new Map();function add(xs){for(const r of xs)keep.set(r.sig,r);}
  for(const f of [0,.15,.4,.7,1]){
   const group=rows.filter(r=>r.cost<=budget*f);
   add([...group].sort((a,b)=>b.score-a.score||b.quality-a.quality||a.cost-b.cost).slice(0,n*2));
   for(let j=0;j<targets.length;j++)add([...group].sort((a,b)=>b.v[j]-a.v[j]||b.quality-a.quality||a.cost-b.cost).filter(r=>r.v[j]>0).slice(0,n));
  }return [...keep.values()];
 }
 let pool=shortlist(seedRows);
 let best=pool.map(r=>state([r])).filter(Boolean).sort(compare)[0];
 if(!best)throw Error('No setup fits the budget and switch allowance.');
 if(seedRows.length<=10){
  for(let mask=1;mask<2**seedRows.length;mask++){
   const s=state(seedRows.filter((_,i)=>mask&(1<<i)));combinations++;
   if(s&&compare(s,best)<0)best=s;
   if(mask%100===0&&!(await progress(.04,'Checking all compact candidate combinations')))return null;
  }
 }
 // Generate real one-item switches around promising anchors. This is
 // especially important for small allowances where separate full sets
 // would be infeasible. Skip expensive full-set regeneration here.
 const anchors=[...new Map([best.rows[0],...targets.map((_,j)=>[...pool].sort((a,b)=>b.v[j]-a.v[j]||a.cost-b.cost)[0]),...pool.sort((a,b)=>b.score-a.score).slice(0,3)].filter(Boolean).map(r=>[r.sig,r])).values()].slice(0,depth==='normal'?5:9);
 const shared=new Map(pool.map(r=>[r.sig,r]));
 for(let i=0;i<anchors.length;i++){
  const a=anchors[i],neighbors=[];
  if(!(await progress(.06+.22*i/anchors.length,'Finding gear-sharing alternatives '+(i+1)+'/'+anchors.length)))return null;
  let visited=0;
  for(const p of moves(a.p,0,[a.p],false)){
   if(++visited%80===0&&!(await progress(.06+.22*i/anchors.length,'Evaluating shared equipment · '+evaluated)))return null;
   const c=costOf([a.p,p]);if(!allowed(c))continue;
   const r=candidate(p);if(r?.v.some(d=>d>0))neighbors.push(r);
  }
  for(const r of shortlist(neighbors,2))shared.set(r.sig,r);
 }
 pool=[...shared.values()];
 // One setup suffices for each target; additional redundant setups cannot
 // improve the objective. Explore only portfolios that add coverage/DPS.
 let beam=pool.map(r=>state([r])).filter(Boolean).sort(compare).slice(0,width);
 if(compare(beam[0],best)<0)best=beam[0];
 const rounds=Math.max(1,Math.min(targets.length,limit+3,depth==='normal'?10:16));
 for(let round=1;round<rounds;round++){
  if(!(await progress(.28+.53*round/rounds,'Optimizing shared switch inventory · pass '+round)))return null;
  const next=[],seen=new Set();
  for(const current of beam)for(const r of pool){
   if(current.rows.some(a=>a.sig===r.sig)||!r.v.some((d,j)=>d>current.best[j]+1e-9))continue;
   const rows=[...current.rows,r],key=rows.map(x=>x.sig).sort().join('\n');if(seen.has(key))continue;seen.add(key);combinations++;
   const s=state(rows);if(s&&s.score>current.score+1e-9){next.push(s);if(compare(s,best)<0)best=s;}
   if(combinations%250===0){next.sort(compare);next.splice(width*3);if(!(await progress(.28+.53*round/rounds,'Checking portfolios · '+combinations)))return null;}
  }
  if(!next.length)break;beam=next.sort(compare).slice(0,width);
 }
 // Fully geared candidates can crowd out weapon-only combinations that fit
 // tight switch limits. Establish coverage with minimal kits before refining.
 if(best.best.some(d=>d===0)){
  const lean=seedRows.filter(r=>Object.entries(r.p.equipment).every(([slot,item])=>!item||slot==='weapon'||slot==='ammo'));
  const few=new Map(shortlist(lean,2).map(r=>[r.sig,r]));
  for(const j of targets.keys())for(const r of lean.filter(r=>r.v[j]>0).sort((a,b)=>a.cost-b.cost||b.v[j]-a.v[j]).slice(0,3))few.set(r.sig,r);
  const options=[...few.values()];
  let partial=options.map(r=>state([r])).filter(Boolean);
  for(let round=1;round<rounds&&partial.length;round++){
   const seen=new Set(),next=[];
   for(const current of partial)for(const r of options){
    if(!r.v.some((d,j)=>d>0&&current.best[j]===0))continue;
    const rows=[...current.rows,r],key=rows.map(x=>x.sig).sort().join('\n');
    if(seen.has(key))continue;seen.add(key);
    const s=state(rows);if(!s)continue;
    if(compare(s,best)<0)best=s;
    next.push(s);
   }
   if(!(await progress(.82,'Checking compact setups for missing phases')))return null;
   if(best.best.every(d=>d>0))break;
   partial=next.sort(compare).slice(0,width*2);
  }
 }
 // Repeat single-slot improvements and try equipment shared by several
 // setups in one move, so intermediate states need no extra switch slot.
 const passes=depth==='normal'?6:10;
 for(let pass=0;pass<passes;pass++){
  const before=best;
  let visited=0;
  const bridges=[];
  const covered=before.best.filter(d=>d>0).length;
  const refine=async(ps,bridgeType)=>{
   if(++visited%80===0&&!(await progress(.83+.15*pass/passes,'Refining shared loadouts · '+evaluated)))return false;
   const cost=costOf(ps);if(!allowed(cost))return true;
   const rows=ps.map(candidate);
   if(rows.some(r=>!r)||new Set(rows.map(r=>r.sig)).size!==rows.length)return true;
   const s=state(rows,cost);if(compare(s,best)<0)best=s;
   if((bridgeType==='shared'||bridgeType==='cheaper'&&cost.cost<before.cost)&&s.best.filter(d=>d>0).length===covered){
    const key=rows.map(r=>r.sig).sort().join('\n');
    if(!bridges.some(bridge=>bridge.key===key)){bridges.push({...s,key});bridges.sort(compare);bridges.splice(3);}
   }
   return true;
  };
  for(const ps of sharedMoves(best.players))if(!await refine(ps,'shared'))return null;
  for(let i=0;i<best.rows.length;i++){
   const anchor=best.players;
   for(const p of moves(anchor[i],i,anchor,false,true)){
    const ps=[...anchor];ps[i]=p;
    if(!await refine(ps,'cheaper'))return null;
   }
  }
  if(best===before){
   for(const ps of pairedMoves(before.players))if(!await refine(ps))return null;
   for(const type of new Set(before.players.map(p=>p.style.type))){
    const candidates=seedRows.filter(r=>r.p.style.type===type);
    const sorted=[...candidates].sort((a,b)=>a.cost-b.cost||b.score-a.score);
    for(const r of [...sorted.slice(0,2),...sorted.sort((a,b)=>b.score-a.score||a.cost-b.cost).slice(0,2)]){
     for(const [i,p] of before.players.entries()){
      if(p.style.type!==type)continue;
      const ps=[...before.players];ps[i]=r.p;
      if(!await refine(ps,'cheaper'))return null;
     }
    }
   }
   for(const bridge of bridges){
    for(const ps of pairedMoves(bridge.players))if(!await refine(ps))return null;
    for(const [i,p] of bridge.players.entries()){
     for(const next of moves(p,i,bridge.players,false,true)){
      const ps=[...bridge.players];ps[i]=next;
      if(!await refine(ps))return null;
     }
    }
   }
   if(best===before)break;
  }
 }
 // Remove redundant sets (including zero-contribution alternatives).
 for(let i=best.rows.length-1;i>=0&&best.rows.length>1;i--){const s=state(best.rows.filter((_,j)=>i!==j));if(s&&s.score>=best.score-1e-9)best=s;}
 if(!(await progress(1,'Raid-wide Best Setup complete')))return null;
 const seconds=raidCombatSeconds(best.best,weights);
 const alternative=best.best.every(d=>d>0)?[...bestBySwitch.values()].filter(s=>s.inventory<best.inventory&&s.best.every(d=>d>0)&&raidCombatSeconds(s.best,weights)<=seconds*1.05).sort((a,b)=>a.inventory-b.inventory||compare(a,b))[0]:null;
 return {...best,rows:undefined,alternative:alternative?{players:alternative.players,vectors:alternative.vectors,best:alternative.best,inventory:alternative.inventory,cost:alternative.cost}:null,initial:zero,initialVectors:best.players.map(()=>[...zero]),evaluated,combinations};
}
