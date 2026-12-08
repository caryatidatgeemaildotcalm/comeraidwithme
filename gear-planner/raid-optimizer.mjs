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
export function raidObjective(best,initial,weights=[]){
 return best.reduce((sum,d,i)=>sum+Math.max(0,d)*(weights[i]??1),0);
}
export async function optimizeRaid({players,targets,evaluate,moves,costOf,budget,rounds=10,weights=[],combine=false,progress=async()=>true}){
 const cache=new Map();
 const vector=(p,i,sig=i+'|'+playerSignature(p))=>{if(cache.has(sig))return cache.get(sig);
  const v=targets.map((m,k)=>{try{const d=evaluate(p,m,i,k);return Number.isFinite(d)&&d>0?d:0}catch{return 0}});
  if(cache.size<12000)cache.set(sig,v);return v;
 };
 let portfolio=players.map(p=>structuredClone(p)),vectors=portfolio.map((p,i)=>vector(p,i)),initial=bestRaidVector(vectors),best=initial,score=raidObjective(best,initial,weights),cost=costOf(portfolio).cost;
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
    const v=vector(proposal,i,sig),vs=[...vectors];vs[i]=v;const candidate=v.map((d,j)=>Math.max(d,otherBest[j])),objective=raidObjective(candidate,initial,weights);
    evaluated++;if(evaluated%35===0&&!(await progress((round+(i+.5)/portfolio.length)/rounds,'Evaluating raid equipment · '+evaluated.toLocaleString()+' loadouts')))return null;
    const gain=objective-score;if(gain<=1e-10)continue;
    const delta=acquisition.cost-cost;
    // Prioritize free improvements, then value per incremental GP. Costs
    // released from discarded simulated gear are available immediately.
    const rank=delta<=0?1e6+gain:gain/Math.max(delta/1e6,.001);
    if(!chosen||rank>chosen.rank+1e-12||rank===chosen.rank&&objective>chosen.score)chosen={portfolio:next,vectors:vs,best:candidate,score:objective,cost:acquisition.cost,rank};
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
   const options=[{p:portfolio[i],v:vectors[i],score:raidObjective(vectors[i],initial,weights)}],seen=new Set([playerSignature(portfolio[i])]);
   for(const p of moves(portfolio[i],i,portfolio)){
    const sig=playerSignature(p);if(seen.has(sig))continue;seen.add(sig);
    const v=vector(p,i),score=raidObjective(v,initial,weights);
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
     const c=costOf(ps).cost,b=bestRaidVector(vs),s=raidObjective(b,initial,weights);combinations++;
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

export function raidSwitchInventory(players,canonical){
 const {setupIndex,carried,worn}=raidSwitchPacking(players,canonical);
 const items=[];
 for(const [id,item] of carried){
  if(!worn.has(id))items.push(item);
 }
 return {setupIndex,items};
}

export function raidInventorySlots(players,canonical){
 const {carried,worn}=raidSwitchPacking(players,canonical);
 return carried.size-worn.size;
}

// Independent raid setup search. A portfolio is charged once per unique
// acquisition and is constrained by its maximum carried switch occupancy.
// All inputs are hypothetical candidates, never the player's equipped gear.
export async function optimizeRaidBest({seed,moves,targets,evaluate,costOf,budget,maxSwitches=8,weights=[],depth='normal',progress=async()=>true}){
 const limit=Math.max(0,Math.min(28,Math.floor(Number(maxSwitches)||0)));
 const cache=new Map(),zero=targets.map(()=>0);let evaluated=0,combinations=0;
 const objective=v=>raidObjective(v,zero,weights);
 const required=targets.map(t=>!!(t.gpRequiredStyle||t.gpRequiresDirectDamage));
 const coverage=v=>({requiredCovered:v.filter((d,j)=>required[j]&&d>1e-9).length,covered:v.filter(d=>d>1e-9).length});
 const allowed=c=>Number.isFinite(c.cost)&&c.cost<=budget&&c.inventory<=limit;
 function candidate(p){
  if(!p.equipment?.weapon)return null;
  const sig=playerSignature(p);if(cache.has(sig))return cache.get(sig);
  const c=costOf([p]);if(!allowed(c))return null;
  const v=targets.map(t=>{try{const d=evaluate(p,t,0);return Number.isFinite(d)&&d>0?d:0}catch{return 0}});
  const row={p,sig,v,score:objective(v),...coverage(v),cost:c.cost,inventory:c.inventory};cache.set(sig,row);evaluated++;return row;
 }
 function state(rows){
  const ps=rows.map(r=>r.p),cost=costOf(ps);if(!allowed(cost))return null;
  const best=bestRaidVector(rows.map(r=>r.v));return {rows,players:ps,vectors:rows.map(r=>r.v),best,score:objective(best),...coverage(best),...cost};
 }
 const compare=(a,b)=>b.requiredCovered-a.requiredCovered||b.covered-a.covered||b.score-a.score||a.cost-b.cost||a.inventory-b.inventory||a.rows.length-b.rows.length;
 const width=depth==='normal'?8:16;
 let seedRows=[],visitedSeeds=0;
 for(const p of moves(seed,0,[],true)){
  const r=candidate(p);if(r&&r.covered>0)seedRows.push(r);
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
   add([...group].sort((a,b)=>b.requiredCovered-a.requiredCovered||b.covered-a.covered||b.score-a.score||a.cost-b.cost).slice(0,n*2));
   for(let j=0;j<targets.length;j++)add([...group].sort((a,b)=>b.v[j]-a.v[j]||a.cost-b.cost).filter(r=>r.v[j]>0).slice(0,n));
    const masks=new Map();
   for(const r of group){const key=r.v.map((d,j)=>required[j]&&d>1e-9?'1':'0').join('');const old=masks.get(key);if(!old||r.cost<old.cost||r.cost===old.cost&&r.score>old.score)masks.set(key,r)}
   add(masks.values());
  }return [...keep.values()];
 }
 let pool=shortlist(seedRows);
 let best=pool.map(r=>state([r])).filter(Boolean).sort(compare)[0];
 if(!best)throw Error('No setup fits the budget and switch allowance.');
 // Generate real one-item switches around promising anchors. This is
 // especially important for small allowances where separate full sets
 // would be infeasible. Skip expensive full-set regeneration here.
 const anchors=[...new Map([best.rows[0],...targets.map((_,j)=>j).sort((a,b)=>Number(required[b])-Number(required[a])).map(j=>[...pool].sort((a,b)=>b.v[j]-a.v[j]||a.cost-b.cost)[0]),...pool.sort((a,b)=>b.score-a.score).slice(0,3)].filter(Boolean).map(r=>[r.sig,r])).values()].slice(0,depth==='normal'?5:9);
 const shared=new Map(pool.map(r=>[r.sig,r]));
 for(let i=0;i<anchors.length;i++){
  const a=anchors[i],neighbors=[];
  if(!(await progress(.06+.22*i/anchors.length,'Finding gear-sharing alternatives '+(i+1)+'/'+anchors.length)))return null;
  let visited=0;
  for(const p of moves(a.p,0,[a.p],false)){
   if(++visited%80===0&&!(await progress(.06+.22*i/anchors.length,'Evaluating shared equipment · '+evaluated)))return null;
   const c=costOf([a.p,p]);if(!allowed(c))continue;
   const r=candidate(p);if(r&&r.covered>0)neighbors.push(r);
  }
  for(const r of shortlist(neighbors,2))shared.set(r.sig,r);
 }
 pool=[...shared.values()];
 // One setup suffices for each target; additional redundant setups cannot
 // improve the objective. Explore only portfolios that add coverage/DPS.
 function selectBeam(states){
  const sorted=states.sort(compare),keep=sorted.slice(0,width),masks=new Map(),kept=new Set(keep);
  for(const s of sorted){const key=s.best.map((d,j)=>required[j]&&d>1e-9?'1':'0').join('');const old=masks.get(key);
   if(!old)masks.set(key,{best:s,cheap:s,compact:s});
   else{if(s.cost<old.cheap.cost||s.cost===old.cheap.cost&&compare(s,old.cheap)<0)old.cheap=s;if(s.inventory<old.compact.inventory||s.inventory===old.compact.inventory&&compare(s,old.compact)<0)old.compact=s}
  }
  for(const {best,cheap,compact} of masks.values())for(const s of [best,cheap,compact])if(!kept.has(s)&&keep.length<width*3){keep.push(s);kept.add(s)}
  return keep;
 }
 let beam=selectBeam(pool.map(r=>state([r])).filter(Boolean));
 if(compare(beam[0],best)<0)best=beam[0];
 const rounds=Math.max(1,Math.min(targets.length,limit+3,depth==='normal'?10:16));
 for(let round=1;round<rounds;round++){
  if(!(await progress(.28+.53*round/rounds,'Optimizing shared switch inventory · pass '+round)))return null;
  const next=[],seen=new Set();
  for(const current of beam)for(const r of pool){
   if(current.rows.some(a=>a.sig===r.sig)||!r.v.some((d,j)=>d>current.best[j]+1e-9))continue;
   const rows=[...current.rows,r],key=rows.map(x=>x.sig).sort().join('\n');if(seen.has(key))continue;seen.add(key);combinations++;
   const s=state(rows);if(s&&compare(s,current)<0){next.push(s);if(compare(s,best)<0)best=s;}
   if(combinations%250===0){const kept=selectBeam(next);next.splice(0,next.length,...kept);if(!(await progress(.28+.53*round/rounds,'Checking portfolios · '+combinations)))return null;}
  }
  if(!next.length)break;beam=selectBeam(next);
 }
 // Refine each chosen setup via individual item alternatives, keeping GP
 // and the switch cap strict even when a two-handed weapon changes slots.
 for(let pass=0;pass<(depth==='normal'?1:2);pass++)for(let i=0;i<best.rows.length;i++){
  const anchor=best,base=anchor.rows[i];let visited=0;
  for(const p of moves(base.p,0,anchor.players,false)){
   if(++visited%80===0&&!(await progress(.83+.15*i/anchor.rows.length,'Refining shared loadouts · '+evaluated)))return null;
   const ps=[...anchor.players];ps[i]=p;if(!allowed(costOf(ps)))continue;
   const r=candidate(p);if(!r)continue;const rows=[...anchor.rows];rows[i]=r;
   if(new Set(rows.map(x=>x.sig)).size!==rows.length)continue;
   const s=state(rows);if(s&&compare(s,best)<0)best=s;
  }
 }
 // Remove redundant sets (including zero-contribution alternatives).
 for(let i=best.rows.length-1;i>=0&&best.rows.length>1;i--){const s=state(best.rows.filter((_,j)=>i!==j));if(s&&s.requiredCovered===best.requiredCovered&&s.covered===best.covered&&s.score>=best.score-1e-9)best=s;}
 if(!(await progress(1,'Raid-wide Best Setup complete')))return null;
 return {...best,rows:undefined,initial:zero,initialVectors:best.players.map(()=>[...zero]),evaluated,combinations};
}
