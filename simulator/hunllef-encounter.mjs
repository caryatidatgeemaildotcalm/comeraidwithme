import * as gear from '../gear-planner/gear-planner-engine.mjs';
import {containsTile,footprintCollision,playerRoute} from './pathfinding.mjs';
import {createKit} from './player-kit.mjs';

export const HUNLLEF=gear.getMonsters().find(npc=>npc.id===9021);
export const CORRUPTED_HUNLLEF=gear.getMonsters().find(npc=>npc.id===9035);
export const HUNLLEF_ROOM={playerSpawn:[56,3],bossSpawn:[54,5],floorOrigin:[50,2],bounds:[50,2,61,13]};
export const isHunllef=encounter=>encounter==='hunllef'||encounter==='corrupted-hunllef';
const tiers=['none','basic','attuned','perfected'];
const weapons=['bow','staff','halberd'];
const items=new Map(gear.equipment.map(item=>[item.name,item]));
const styleClass=style=>style==='ranged'||style==='magic'?style:'melee';
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>[x+i%w,y+Math.floor(i/w)]);
const offsetSquares=[rect(2,2,6,6),rect(4,2,6,6),rect(2,4,6,6),rect(4,4,6,6)];
const patternGroups=[
 [rect(0,0,6,6),rect(6,0,6,6),rect(0,6,6,6),rect(6,6,6,6),...offsetSquares],
 [...offsetSquares,rect(0,8,12,4),rect(0,0,12,4),rect(0,0,4,12),rect(8,0,4,12),
  [...rect(0,0,12,3),...rect(0,9,12,3)],[...rect(0,0,3,12),...rect(9,0,3,12)]],
 [[...rect(0,0,4,4),...rect(8,0,4,4),...rect(0,8,4,4),...rect(8,8,4,4)],
  [...rect(0,0,3,3),...rect(9,0,3,3),...rect(0,9,3,3),...rect(9,9,3,3),...rect(4,4,4,4)],
  [...rect(1,1,4,4),...rect(7,1,4,4),...rect(1,7,4,4),...rect(7,7,4,4)],
  rect(0,0,12,12).filter(([x,y])=>Math.min(x,y,11-x,11-y)<2),rect(3,3,6,6)],
];

export function gauntletKit(encounter,params,skills,preparedInventory){
 const prefix=encounter==='hunllef'?'Crystal':'Corrupted';
 const picked=weapons.includes(params.get('crystalWeapon'))?params.get('crystalWeapon'):'bow';
 const switchWeapon=weapons.find(weapon=>weapon!==picked&&weapon===params.get('crystalSwitch'))??weapons.find(weapon=>weapon!==picked);
 const armor=tiers.includes(params.get('crystalArmour'))?params.get('crystalArmour'):'attuned';
 const weapon=items.get(prefix+' '+picked+' (perfected)');
 const swap=items.get(prefix+' '+switchWeapon+' (perfected)');
 const equipment={...gear.createEmptyPlayer().equipment,weapon};
 for(const [slot,type] of [['head','helm'],['body','body'],['legs','legs']])equipment[slot]=items.get(prefix+' '+type+' ('+armor+')')??null;
 const loadout={equipment,skills,style:picked==='bow'?1:0};
 const kit=createKit(loadout,encounter,undefined,preparedInventory);
 for(let i=0;i<kit.inventory.length;i++)if(kit.inventory[i]?.kind==='gear')kit.inventory[i]=null;
 const space=kit.inventory.indexOf(null);
 kit.inventory[space>=0?space:27]={kind:'gear',item:swap};
 return kit;
}

export function createHunllefActors(arena,corrupted,seed){
 const [x,y]=arena.bossSpawn;
 const {skills,size}=corrupted?CORRUPTED_HUNLLEF:HUNLLEF;
 return {boss:{id:'boss',x,y,size,hp:skills.hp,maxHp:skills.hp,next:0,engaged:false},
  healers:[],hunllef:{corrupted,style:'ranged',protect:['melee','ranged','magic'][seed%3],hits:0,attacks:0,cycle:0,
   tornadoAt:8+seed%4,tornadoes:[],shots:[],floor:null,firstWarning:0,lastDisable:-20,stompReady:0}};
}

export function protectHunllef(state,style){
 const h=state.hunllef;
 if(!h||!style)return false;
 const kind=styleClass(style),blocked=h.protect===kind;
 if(!blocked&&++h.hits===6){h.protect=kind;h.hits=0;}
 return blocked;
}

function stageFor(fraction){return fraction>2/3?0:fraction>1/3?1:2;}
function armourTotal(kit){
 return ['head','body','legs'].reduce((sum,slot)=>{
  const name=kit?.equipment[slot]?.name??'';
  return sum+Math.max(0,tiers.findIndex(tier=>name.endsWith('('+tier+')')));
 },0);
}
function interpolate(anchors,armour){
 const segment=Math.min(2,Math.floor(armour/3));
 return Math.round(anchors[segment]+(anchors[segment+1]-anchors[segment])*(armour-segment*3)/3);
}
function damageFor(state,style,random){
 const {kit,hunllef}=state;
 const armour=armourTotal(kit);
 const prayed=kit?.protect===style;
 const maxima=hunllef.corrupted?(prayed?[16,13,10,8]:[68,55,45,35]):prayed?[12,10,8,6]:[51,41,34,26];
 return Math.floor(random(state)*(interpolate(maxima,armour)+1));
}
function tornadoHit(state,random){
 const {kit,hunllef}=state,armour=armourTotal(kit);
 const low=interpolate(hunllef.corrupted?[15,14,10,7]:[10,10,7,5],armour);
 const high=interpolate(hunllef.corrupted?[30,25,20,15]:[20,16,13,10],armour);
 return low+Math.floor(random(state)*(high-low+1));
}
function advanceFloor(state,events,random,damagePlayer){
 const {hunllef:h,boss,player,tick,arena}=state;
 if(!h.firstWarning)h.firstWarning=tick+7;
 if(tick<h.firstWarning)return;
 if(!h.floor||tick>=h.floor.end){
  const fraction=boss.hp/boss.maxHp,stage=stageFor(fraction);
  const group=patternGroups[stage];
  const [warning,duration]=(h.corrupted?(fraction>=.9?[[8,14],[5,10],[3,6]]:[[7,12],[5,10],[3,6]]):[[9,12],[6,11],[4,8]])[stage];
  const [x,y]=arena.floorOrigin;
  const tiles=group[Math.floor(random(state)*group.length)].map(([i,j])=>[x+i,y+j]);
  h.floor={tiles,active:tick+warning,end:tick+warning+duration};
 }
 if(tick>=h.floor.active&&h.floor.tiles.some(([x,y])=>x===player.x&&y===player.y)){
  const damage=10+Math.floor(random(state)*11);
  damagePlayer(damage,'Hunllef floor hit '+damage,events);
 }
}
function spawnTornadoes(state,random){
 const {hunllef:h,arena,player,tick,boss}=state;
 const stage=stageFor(boss.hp/boss.maxHp);
 const [ix,iy,ax,ay]=arena.bounds,candidates=[];
 for(let x=ix;x<=ax;x++)for(let y=iy;y<=ay;y++){
  if(Math.max(Math.abs(x-player.x),Math.abs(y-player.y))>=3&&!arena.tileBlocked(x,y)&&!containsTile(boss,boss.size,x,y))candidates.push([x,y]);
 }
 const count=stage+1+Number(h.corrupted);
 const tornadoes=[];
 for(let i=0;i<count&&candidates.length;i++){
  const [[x,y]]=candidates.splice(Math.floor(random(state)*candidates.length),1);
  tornadoes.push({id:tick+'-'+i,x,y,start:tick+3,end:tick+23,lastHit:0});
 }
 h.tornadoes.push(...tornadoes);
}
function advanceTornadoes(state,events,random,damagePlayer){
 const {hunllef:h,player,tick,arena}=state;
 h.tornadoes=h.tornadoes.filter(tornado=>tornado.end>tick);
 const canStep=footprintCollision(arena.size,1,arena.tileBlocked,arena.edgeBlocked);
 for(const tornado of h.tornadoes){
  if(tick<tornado.start||state.status!=='active')continue;
  const hits=()=>tornado.x===player.x&&tornado.y===player.y;
  if(!hits()){
   const step=playerRoute(tornado,(x,y)=>x===player.x&&y===player.y,arena.size,canStep)[0];
   if(step)[tornado.x,tornado.y]=step;
  }
  if(hits()&&tick>=tornado.lastHit+2){
   tornado.lastHit=tick;
   const rolled=tornadoHit(state,random);
   damagePlayer(rolled,'Hunllef tornado hit '+rolled,events);
  }
 }
}
export function stepHunllefArena(state,events,random,damagePlayer){
 const {hunllef:h,boss,player,tick,kit}=state;
 if(!boss.engaged)return;
 advanceFloor(state,events,random,damagePlayer);
 advanceTornadoes(state,events,random,damagePlayer);
 if(h.transition===tick)events.sounds.push('hunllef-change');
 for(const shot of h.shots){
  if(shot.tick!==tick||state.status!=='active')continue;
  const damage=damageFor(state,shot.style,random);
  events.sounds.push(shot.disable?'hunllef-disable-hit':shot.style==='ranged'?'hunllef-ranged-hit':'hunllef-magic-hit');
  if(shot.disable&&kit){
   kit.prayers=[];kit.protect=null;kit.prayerOn={};
   player.protect=false;
   state.log.unshift('Hunllef disabled your prayers');
  }
  damagePlayer(damage,'Hunllef '+shot.style+' hit '+damage,events);
 }
 h.shots=h.shots.filter(shot=>shot.tick>tick);
 if(state.status!=='active'||tick<boss.next)return;
 if(containsTile(boss,boss.size,player.x,player.y)&&tick>=h.stompReady){
  h.stompReady=tick+5;
  boss.next=tick+5;
  h.shots.push({style:'stomp',tick:tick+2});
  events.bossAnimation='stomp';
  events.sounds.push('hunllef-stomp');
  return;
 }
 if(h.attacks===h.tornadoAt){
  spawnTornadoes(state,random);
  h.tornadoAt+=8+Math.floor(random(state)*4);
  boss.next=tick+5;
  events.bossAnimation='tornado';
  events.sounds.push('hunllef-tornado');
  if(++h.cycle===4){h.cycle=0;h.style=h.style==='magic'?'ranged':'magic';h.transition=tick+2;}
  return;
 }
 const style=h.style;
 const disable=style==='magic'&&tick>=h.lastDisable+20&&random(state)<.25;
 if(disable)h.lastDisable=tick;
 const distance=Math.max(0,boss.x-player.x,player.x-boss.x-boss.size+1,
  boss.y-player.y,player.y-boss.y-boss.size+1);
 const launchCycles=19,arrivalCycles=launchCycles+35+distance*5;
 h.shots.push({style,tick:tick+1+Math.floor(arrivalCycles/30),disable});
 events.bossAnimation='attack';
 events.hunllefProjectile=disable?'disable':style;
 events.hunllefProjectileTiming={delay:launchCycles*20,flight:(arrivalCycles-launchCycles)*20};
 events.sounds.push(disable?'hunllef-disable':'hunllef-'+style);
 h.attacks++;
 if(++h.cycle===4){h.cycle=0;h.style=style==='magic'?'ranged':'magic';h.transition=tick+2;}
 boss.next=tick+5;
}
