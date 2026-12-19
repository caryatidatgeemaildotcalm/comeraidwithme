import {getMonsters} from '../gear-planner/gear-planner-engine.mjs';
import {containsTile} from './pathfinding.mjs';
import {npcAttack} from './player-kit.mjs';
import {effectiveNpc} from './combat-specials.mjs';

const monsters=getMonsters();
const find=id=>monsters.find(npc=>npc.id===id);
export const MOONS={'blood-moon':find(13011),'blue-moon':find(13013),'eclipse-moon':find(13012)};
export const MOON_ROOM={bossSpawn:[29,30],playerSpawn:[29,35],bounds:[17,19,46,48]};
const jaguar={...MOONS['blood-moon'],id:13021,name:'Blood jaguar',size:1,skills:{...MOONS['blood-moon'].skills,hp:25}};
const ice={...MOONS['blue-moon'],id:13025,name:'Frozen weapons',size:1,skills:{...MOONS['blue-moon'].skills,hp:72}};
const clone={...MOONS['eclipse-moon'],id:13019,name:'Eclipse Moon clone',size:1,skills:{...MOONS['eclipse-moon'].skills,hp:500}};
const offsets=[[3,-2],[0,-2],[-2,0],[-2,3],[0,5],[3,5],[5,3],[5,0]];
const jaguars=[[3,-4],[0,-4],[-4,0],[-4,3],[0,7],[3,7],[7,3],[7,0]];
const phases={
 'blood-moon':[{type:'jaguars',length:53},{type:'rain',length:31}],
 'blue-moon':[{type:'storm',length:50},{type:'freeze',length:58}],
 'eclipse-moon':[{type:'rays',length:55},{type:'clones',length:55}],
};
export const isMoon=id=>Object.hasOwn(MOONS,id);
export const MOON_BRAZIERS=[[20,30],[43,30]];
const nextRoll=(state,rng,n)=>Math.floor(rng(state)*n);

function nativeTile(boss,[x,y]){return [boss.x+x,boss.y+4-y];}
function glyphTile(boss,focus){
 const [x,y]=nativeTile(boss,offsets[focus]);
 return [x,y-1];
}
function onGlyph(state){
 const [x,y]=glyphTile(state.boss,state.moon.focus);
 return containsTile({x,y},2,state.player.x,state.player.y);
}

export function createMoonActors(arena,encounter){
 const [x,y]=arena.bossSpawn;
 return {boss:{id:'boss',x,y,size:5,hp:500,maxHp:500,next:0,engaged:false},healers:[],
  moon:{name:encounter,focus:1,entered:0,ends:0,phase:'normal',curse:0,chain:null,pools:[],brazier:[true,true],tempests:[],shield:null,serial:0}};
}

function spawn(state,style,monster,x,y,hp){
 const unit={id:style+'-'+(++state.moon.serial),x,y,size:monster.size??1,style,monster,hp,maxHp:hp,next:state.tick+2};
 state.healers.push(unit);
 return unit;
}
function focus(state,events,index){
 const {moon,boss,tick}=state;
 const phase=index===0||index===4?phases[moon.name][index===0?0:1]:null;
 moon.focus=index;
 moon.phase=phase?.type??'normal';
 moon.entered=tick;
 moon.ends=tick+(phase?.length??(moon.name==='eclipse-moon'&&index===5?17:moon.name==='blue-moon'&&index===1?24:12));
 moon.chain=null;moon.pools=[];moon.tempests=[];moon.shield=null;moon.burn=1;moon.lightSide=null;
 for(const unit of state.healers)unit.hp=0;
 if(moon.weapon){
  state.kit.equipment.weapon=moon.weapon;
  state.kit.style=moon.style;
  state.kit.version++;
  moon.weapon=null;
 }
 boss.next=tick+(moon.name==='blue-moon'&&index===1?15:moon.name==='eclipse-moon'&&index===5?8:3);
 if(phase){
  events.bossAnimation='magic';
  events.sounds.push(moon.name+'-special');
 }
 if(moon.phase==='storm')moon.brazier=[true,true];
 if(moon.phase==='jaguars'){
  const [x,y]=nativeTile(boss,jaguars[1]);
  spawn(state,'jaguar',jaguar,x,y,25);
  const [gx,gy]=glyphTile(boss,1);
  moon.jaguarGlyph=[gx,gy];
 }
 if(moon.phase==='clones'){
  state.player.x=boss.x+2;
  state.player.y=boss.y+2;
  events.playerSteps=[[state.player.x,state.player.y]];
 }
}
function rollChain(state,events,random,damagePlayer){
 const {moon,boss,kit,player,tick}=state;
 if(tick>=boss.next){
  boss.next=tick+6;moon.chain={start:tick,miss:false};
  events.bossAnimation='melee';events.sounds.push(moon.name+'-melee');
 }
 const chain=moon.chain;
 if(!chain||tick-chain.start>2)return;
 const index=tick-chain.start;
 if(!onGlyph(state))return;
 const source=effectiveNpc(MOONS[moon.name],boss);
 const roll=chain.miss?{hit:false,damage:0}:npcAttack({...source,maxHit:[4,8,20][index]},kit,'melee',()=>random(state));
 if(!roll.hit)chain.miss=true;
 if(moon.name==='eclipse-moon')boss.hp=Math.max(1,boss.hp-1);
 else if(moon.name==='blue-moon'||index===2)boss.hp=Math.max(1,boss.hp-Math.max(1,Math.floor(boss.hp/125)));
 const damage=roll.damage;
 if(damage){
  damagePlayer(damage,source.name+' hit '+damage,events);
  moon.curse+=moon.name==='eclipse-moon'?damage*[1,2,5][index]:[2,4,10][index];
  if(moon.name==='blood-moon'){
   const heal=Math.min(500-boss.hp,index===2?30+nextRoll(state,random,21):damage*(index+1));
   boss.hp+=heal;
   events.moonHealing=heal;
  }
 }
}
export function moonDamage(state,unit,hit,attack){
 const {moon,boss,player}=state;
 if(!moon)return hit;
 if(unit===boss&&moon.phase!=='normal')return 0;
 if(unit.style==='ice')return Math.max(hit,Math.max(6,attack.max));
 if(unit.style==='clone'){
  unit.intercepted=true;
  return Math.max(hit,attack.max);
 }
 return hit;
}
export function moonAfterHit(state,unit,hit,events){
 const {moon,boss,player,kit}=state;
 if(!moon||unit===boss)return;
 if(unit.style==='jaguar'&&hit>0&&kit)player.hp=Math.max(player.hp,Math.min(kit.skills.hp,player.hp+Math.max(1,Math.floor(hit/3))));
 if(unit.style==='clone'&&hit>0){
  const damage=Math.min(boss.hp,hit);
  boss.hp-=damage;
  state.damage+=damage;
  events.moonRedirect=damage;
 }
 if(unit.style==='ice'&&!unit.hp&&moon.weapon){
  kit.equipment.weapon=moon.weapon;
  kit.style=moon.style;
  kit.version++;
  moon.weapon=null;
  state.log.unshift('You retrieve your weapon from the ice.');
 }
}
export function queueBrazier(state,{x,y}){
 if(state.moon?.phase!=='storm')return false;
 const side=MOON_BRAZIERS.findIndex(([tx,ty])=>tx===x&&ty===y);
 if(side<0)return false;
 state.moon.lightSide=side;
 state.target=[x+(side===0?1:-1),y];
 state.attack=false;
 return true;
}
function updateJaguars(state,events,random,damagePlayer,elapsed){
 const {moon,boss,player,tick}=state;
 const [gx,gy]=moon.jaguarGlyph;
 const own=state.healers.find(unit=>unit.hp&&unit.style==='jaguar');
 if(!own&&elapsed<46&&elapsed%6===1){
  const [x,y]=nativeTile(boss,jaguars[1]);
  spawn(state,'jaguar',jaguar,x,y,25);
 }
 if(elapsed>=7&&elapsed<=43&&elapsed%6===1){
  moon.pools.push({x:gx,y:gy,start:tick+2,end:tick+5});
  (events.moonEffects??=[]).push({type:'bloodPool',x:gx,y:gy,ticks:4});
 }
 if(own&&elapsed>=10&&elapsed<=40&&elapsed%6===4){
  const inCircle=containsTile({x:gx,y:gy},2,player.x,player.y);
  if(!inCircle&&!moon.pools.some(pool=>pool.x===player.x&&pool.y===player.y)){
   const damage=4+nextRoll(state,random,5);
   damagePlayer(damage,'Blood jaguar hit '+damage,events,own.id);
   boss.hp=Math.min(500,boss.hp+damage*2);
  }
  (events.healerActions??={})[own.id]='attack';
 }
}
function updateRain(state,events,random,elapsed){
 if(elapsed<7||elapsed>25)return;
 const {moon,player,boss,tick,arena}=state;
 const center=[boss.x+2,boss.y+2];
 const distance=Math.max(3,Math.abs(player.x-center[0]),Math.abs(player.y-center[1]));
 const available=[];
 for(let dx=-distance;dx<=distance;dx++)for(let dy=-distance;dy<=distance;dy++){
  const x=center[0]+dx,y=center[1]+dy;
  if(Math.max(Math.abs(dx),Math.abs(dy))===distance&&!arena.tileBlocked(x,y))available.push([x,y]);
 }
 for(let i=0;i<10&&available.length;i++){
  const [[x,y]]=available.splice(nextRoll(state,random,available.length),1);
  moon.pools.push({x,y,start:tick+4,end:tick+5});
  (events.moonEffects??=[]).push({type:'bloodPool',x,y,ticks:5});
 }
}
function updateStorm(state,events,random,damagePlayer,elapsed){
 const {moon,tick,player,arena}=state;
 if(elapsed===7){moon.brazier=[false,false];state.log.unshift('Relight the braziers to stop Blue Moon healing.');}
 const side=moon.lightSide;
 if(side!=null){
  const [x,y]=MOON_BRAZIERS[side];
  if(Math.abs(player.x-x)+Math.abs(player.y-y)<=1){
   moon.brazier[side]=true;
   moon.lightSide=null;
   events.sounds.push('blue-brazier');
  }
 }
 if(elapsed>7&&elapsed%10===0&&moon.brazier.includes(false)){
  const before=state.boss.hp;
  state.boss.hp=Math.min(500,before+moon.brazier.filter(lit=>!lit).length*10);
  events.moonHealing=state.boss.hp-before;
 }
 if(elapsed>5&&elapsed%4===0){
  const x=player.x+nextRoll(state,random,7)-3,y=player.y+nextRoll(state,random,5)-2;
  if(!arena.tileBlocked(x,y)){
   moon.pools.push({x,y,start:tick+1,end:tick+4});
   (events.moonEffects??=[]).push({type:'storm',x,y,ticks:4});
  }
 }
}
function updateIce(state,events,random,damagePlayer,elapsed){
 const {moon,kit,player,boss,tick,arena}=state;
 if(elapsed===8&&kit?.equipment.weapon){
  moon.weapon=kit.equipment.weapon;
  moon.style=kit.style;
  kit.equipment.weapon=null;
  kit.style=0;kit.version++;
  const x=boss.x+(player.x<boss.x?7:-3),y=boss.y+2;
  spawn(state,'ice',ice,x,y,72);
  state.log.unshift('Break the ice to recover your weapon.');
 }
 if(elapsed>8&&elapsed<51&&elapsed%5===0){
  for(let i=-1;i<=1;i++){
   const x=player.x+i,y=player.y;
   if(arena.tileBlocked(x,y))continue;
   moon.pools.push({x,y,start:tick+3,end:tick+4});
   (events.moonEffects??=[]).push({type:'spikes',x,y,ticks:4});
  }
 }
 if(elapsed===51&&moon.weapon){
  const damage=Math.floor(player.hp/3)+8;
  damagePlayer(damage,'Frozen weapons exploded',events);
  kit.equipment.weapon=moon.weapon;
  kit.style=moon.style;
  kit.version++;moon.weapon=null;
  for(const unit of state.healers)unit.hp=0;
 }
}
function eclipseShieldCovers(boss,player,x,y){
 let entry=0,exit=1;
 for(const [origin,end,low] of [[boss.x+2.5,player.x+.5,x],[boss.y+2.5,player.y+.5,y]]){
  const delta=end-origin;
  if(delta===0){if(origin<low||origin>low+2)return false;continue;}
  const a=(low-origin)/delta,b=(low+2-origin)/delta;
  entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  if(entry>exit)return false;
 }
 return true;
}
function updateRays(state,events,random,damagePlayer,elapsed){
 const {moon,boss,player}=state;
 if(elapsed>=52){moon.shield=null;return;}
 const directions=[[-1,0],[0,1],[1,0],[0,-1]];
 let dx=5,dy=-2;
 for(let i=0;i<=Math.min(36,elapsed-10);i++){
  if(i%10>=7)continue;
  const [x,y]=directions[Math.floor(i/10)];
  dx+=x;dy+=y;
 }
 const [x,y]=nativeTile(boss,[dx,dy+1]);
 moon.shield=[x,y];
 if(elapsed>=11&&elapsed<=47&&(elapsed-11)%3===0&&!eclipseShieldCovers(boss,player,x,y)){
  const damage=1+nextRoll(state,random,10);
  damagePlayer(damage,'Eclipse Moon ray hit '+damage,events);
 }
}
function updateClones(state,events,random,damagePlayer,elapsed){
 const {moon,boss,healers,player,tick}=state;
 if(elapsed>=4&&elapsed<53&&(elapsed-4)%7===0){
  for(const unit of healers)unit.hp=0;
  const positions=[[0,2],[2,0],[4,2],[2,4],[-1,2],[2,5]];
  const [x,y]=positions[nextRoll(state,random,positions.length)];
  const phantom=spawn(state,'clone',clone,boss.x+x,boss.y+y,boss.hp);
  phantom.attackAt=tick+4;
 }
 const active=healers.find(unit=>unit.hp&&unit.style==='clone');
 if(active?.attackAt===tick&&!active.intercepted){
  const damage=10+nextRoll(state,random,6);
  damagePlayer(damage,'Eclipse Moon clone hit '+damage,events,active.id);
  (events.healerActions??={})[active.id]='attack';
 }
}
export function stepMoonArena(state,events,random,damagePlayer){
 const {moon,boss,player,tick}=state;
 if(!boss.engaged)return;
 if(!moon.entered)focus(state,events,1);
 if(tick>=moon.ends)focus(state,events,(moon.focus+1)%8);
 const elapsed=tick-moon.entered;
 moon.pools=moon.pools.filter(pool=>pool.end>tick);
 if(moon.pools.some(pool=>pool.x===player.x&&pool.y===player.y&&pool.start===tick)){
  const damage=moon.phase==='rain'?9:moon.phase==='jaguars'?6:8;
  damagePlayer(damage,'Moon hazard hit '+damage,events);
 }
 if(state.status!=='active')return;
 if(moon.phase==='normal'){
  rollChain(state,events,random,damagePlayer);
  if(onGlyph(state))moon.burn=1;
  else if(elapsed>3&&(!moon.chain||tick-moon.chain.start>2)){
   damagePlayer(moon.burn,'The moon glyph burns you',events);
   if(moon.name==='blood-moon')boss.hp=Math.min(500,boss.hp+moon.burn);
   moon.burn=Math.min(16,moon.burn*2);
  }
  if(tick%5===0)moon.curse=Math.max(0,moon.curse-2);
  if(moon.curse>=18&&tick%5===0){
   damagePlayer(2,'Moon curse hit 2',events);
   moon.curse-=4;
  }
 }else{
  const actions={jaguars:updateJaguars,rain:updateRain,storm:updateStorm,freeze:updateIce,rays:updateRays,clones:updateClones};
  actions[moon.phase](state,events,random,damagePlayer,elapsed);
 }
}

export function moonMarker(state){
 const {moon,boss}=state;
 if(!moon||!boss.hp||!boss.engaged)return null;
 if(moon.phase==='normal')return glyphTile(boss,moon.focus);
 if(moon.phase==='jaguars')return moon.jaguarGlyph;
 return null;
}
