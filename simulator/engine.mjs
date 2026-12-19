import * as gear from '../gear-planner/gear-planner-engine.mjs';
import {canMeleeTile,canMeleeTileWithin,canTravelLine,containsTile,footprintCollision,npcChaseStep,npcStepAside,playerRoute} from './pathfinding.mjs';
import {advanceKit,advanceRun,clearDepletedPrayers,buildFor,kitCommand,npcDamage,selectedStyle,specialCost,useRunes} from './player-kit.mjs';
import {createJadActors,HEALER,JAD,jadHealersAfterHit,stepJadArena} from './jad-encounter.mjs';
import {createMoonActors,MOONS,MOON_ROOM,moonDamage,moonAfterHit,queueBrazier,stepMoonArena} from './moons-encounter.mjs';
import {createMadAngelActors,MAD_ANGEL,MAD_ANGEL_ROOM,stepMadAngelArena,angelPunish} from './mad-angel-encounter.mjs';
import {createAraxxorActors,ARAXXOR,ARAXXOR_ROOM,stepAraxxorArena,redirectAraxxor} from './araxxor-encounter.mjs';
import {createCerberusActors,CERBERUS,CERBERUS_ROOM,stepCerberusArena} from './cerberus-encounter.mjs';
import {createVorkathActors,VORKATH,VORKATH_ROOM,stepVorkathArena,vorkathDamage} from './vorkath-encounter.mjs';
import {CORPOREAL,CORPOREAL_ROOM,OBOR,OBOR_ROOM,checkCorporealCore,createCaveBossActors,stepCorporealArena,stepOborArena} from './cave-bosses.mjs';
import {CORRUPTED_HUNLLEF,HUNLLEF,HUNLLEF_ROOM,createHunllefActors,protectHunllef,stepHunllefArena} from './hunllef-encounter.mjs';
import {BRUTUS,BRUTUS_ROOM,createBrutusActors,stepBrutusArena} from './brutus-encounter.mjs';
import {createScurriusActors,SCURRIUS,SCURRIUS_ROOM,stepScurriusArena} from './scurrius-encounter.mjs';
import {createSarachnisActors,initialSarachnisSpawn,SARACHNIS,sarachnisAfterHit,stepSarachnisArena} from './sarachnis-encounter.mjs';
import {advanceThrall} from './thrall.mjs';
import {applySpellEffects,triggerDeathCharge} from './combat-spells.mjs';
import {advanceSpecialDamage,applyCombatSpecial,effectiveNpc,specialAnimation,trackSoulreaper} from './combat-specials.mjs';
import {attackSounds} from './arena-sounds.mjs';
export {TICK_MS} from './simulation-time.mjs';
export const SIZE=18;
export const mole=gear.getMonsters().find(m=>m.id===5779);
const encounters={
 mole:{monster:mole,death:'mole-death'},
 jad:{monster:JAD,create:createJadActors,step:stepJadArena,death:'jad-death'},
 sarachnis:{monster:SARACHNIS,create:createSarachnisActors,step:stepSarachnisArena,death:'spider-death',playerSpawn:initialSarachnisSpawn()},
 scurrius:{monster:SCURRIUS,room:SCURRIUS_ROOM,create:createScurriusActors,step:stepScurriusArena,death:'scurrius-death'},
 brutus:{monster:BRUTUS,room:BRUTUS_ROOM,create:createBrutusActors,step:stepBrutusArena,death:'brutus-death'},
 obor:{monster:OBOR,room:OBOR_ROOM,create:arena=>createCaveBossActors(arena,OBOR),step:stepOborArena,death:'obor-death'},
 'corporeal-beast':{monster:CORPOREAL,room:CORPOREAL_ROOM,create:arena=>createCaveBossActors(arena,CORPOREAL),step:stepCorporealArena,death:'corp-death'},
 vorkath:{monster:VORKATH,room:VORKATH_ROOM,create:createVorkathActors,step:stepVorkathArena,death:'vorkath-death'},
 cerberus:{monster:CERBERUS,room:CERBERUS_ROOM,create:createCerberusActors,step:stepCerberusArena,death:'cerberus-death'},
 araxxor:{monster:ARAXXOR,room:ARAXXOR_ROOM,create:createAraxxorActors,step:stepAraxxorArena,death:'araxxor-death'},
 'mad-angel':{monster:MAD_ANGEL,room:MAD_ANGEL_ROOM,create:createMadAngelActors,step:stepMadAngelArena,death:'angel-death'},
 hunllef:{monster:HUNLLEF,room:HUNLLEF_ROOM,create:(arena,seed)=>createHunllefActors(arena,false,seed),step:stepHunllefArena,death:'hunllef-death'},
 'corrupted-hunllef':{monster:CORRUPTED_HUNLLEF,room:HUNLLEF_ROOM,create:(arena,seed)=>createHunllefActors(arena,true,seed),step:stepHunllefArena,death:'hunllef-death'},
 ...Object.fromEntries(Object.entries(MOONS).map(([id,monster])=>[id,{
  monster,room:MOON_ROOM,create:arena=>createMoonActors(arena,id),step:stepMoonArena,death:id+'-death',
 }])),
};
export function encounterId(id){return Object.hasOwn(encounters,id)?id:'mole';}
export function encounterMonster(id){return encounters[encounterId(id)].monster;}
export function encounterName(id){return encounterMonster(id).name;}
export const weapons=['Abyssal whip','Dragon scimitar',"Osmumten's fang",'Dragon longsword'];
export function profile(name=weapons[0],level=99){const p=gear.createEmptyPlayer();for(const k of ['atk','str','def','hp','prayer'])p.skills[k]=level;p.buffs.onSlayerTask=false;p.equipment.weapon=gear.equipment.find(x=>x.name===name);p.style=gear.getCombatStylesForCategory(p.equipment.weapon.category).find(s=>['stab','slash','crush'].includes(s.type));const m=structuredClone(mole);m.inputs=gear.createMonsterInputs(m.id);m.inputs.monsterCurrentHp=m.skills.hp;Object.assign(p,gear.calculateEquipmentBonusesFromGear(p,m));const c=new gear.PlayerVsNPCCalc(p,m);return {name,level,speed:c.getAttackSpeed(),max:c.getMax(),dps:c.getDps(),hist:c.getDistribution().asHistogram()};}
export function create(seed=42,build=profile(),blockedTiles=[],arena=null,options={}){
 const encounter=encounterId(options.encounter);
 const spec=encounters[encounter];
 if(!arena&&spec.room)arena={...spec.room,size:64,tileBlocked:()=>false};
 const [x,y]=arena?.playerSpawn??spec.playerSpawn??[3,8];
 const [bx,by]=arena?.bossSpawn??[10,7];
 const kit=options.kit??null;
 const actors=spec.create?.(arena,seed)??{
  boss:{id:'boss',x:bx,y:by,size:MOLE_SIZE,hp:mole.skills.hp,maxHp:mole.skills.hp,next:0,engaged:false},
  healers:[],
 };
 if(kit)build=buildFor(kit,spec.monster,actors.boss.hp);
 return {seed:seed>>>0,movementSeed:(seed^0x9e3779b9)>>>0,build,tick:0,
  player:{x,y,hp:build.level,prayer:build.prayerLevel??build.level,protect:false,run:true,food:12,pots:4,next:0,stunUntil:0},
  ...actors,arena,encounter,kit,buildVersion:kit?.version,route:[],attackTarget:'boss',
  blockedTiles:blockedTiles.map(tile=>[...tile]),target:null,attack:false,queue:[],log:[],damage:0,status:'active',drain:0};
}
function rng(s,stream='seed'){s[stream]=(Math.imul(1664525,s[stream])+1013904223)>>>0;return s[stream]/4294967296;}
export function log(s,msg){s.log.unshift(`${s.tick}: ${msg}`);s.log=s.log.slice(0,80);}
export function beginEncounter(state){
 if(state.status!=='active'||state.started)return;
 state.started=true;
 state.boss.engaged=true;
 state.boss.next=Math.max(state.boss.next,state.tick+1);
 if(state.brutus)state.brutus.unreachedAt=state.tick;
}
export function command(s,c){if(s.status==='active')s.queue.push(c);}

const BURROW_SPOTS = [[2,2],[12,2],[2,12],[12,12]];
export const MOLE_SIZE = 3;

function terrainBlocked(state, x, y) {
 return state.arena?.tileBlocked(x,y)||state.blockedTiles.some(([tx,ty]) => tx===x && ty===y);
}

export function path(player, goal, boss, blocked = () => false, near, arena) {
 const size=arena?.size??SIZE;
 const blocker = boss?.blocksPlayerMovement === true ? boss : null;
 const canStep = footprintCollision(size,1,(x,y)=>
  blocked(x,y)||(blocker!==null&&containsTile(blocker,blocker.size??MOLE_SIZE,x,y)),arena?.edgeBlocked);
 return playerRoute(player,goal,size,canStep,near);
}

function rangedReach(state,target,x,y,range){
 const tx=Math.max(target.x,Math.min(x,target.x+target.size-1));
 const ty=Math.max(target.y,Math.min(y,target.y+target.size-1));
 if(x===tx&&y===ty||Math.max(Math.abs(tx-x),Math.abs(ty-y))>range)return false;
 if(!state.arena)return true;
 const canSee=footprintCollision(state.arena.size,1,(cx,cy)=>!containsTile(target,target.size,cx,cy)&&terrainBlocked(state,cx,cy),state.arena.edgeBlocked);
 return canTravelLine(x,y,tx,ty,canSee);
}

function hitPlayer(state,hit,message,events,attacker='boss'){
 state.player.hp=Math.max(0,state.player.hp-hit);
 if(hit&&state.kit?.vengeance&&!state.vorkath&&!/^(Poison|Venom)/.test(message)){
  const source=attacker==='boss'?state.boss:state.healers.find(add=>add.id===attacker);
  if(source?.hp){
   state.kit.vengeance=false;
   const recoil=Math.min(source.hp,Math.floor(hit*.75));
   source.hp-=recoil;state.damage+=recoil;
   events.vengeance={target:source.id,damage:recoil};
   if(!source.hp)triggerDeathCharge(state,events.sounds);
  }
 }
 log(state,message);
 events.incoming=true;
 events.incomingDamage+=hit;
 if(hit>0)events.sounds.push(state.player.hp?'player-hit':'player-death');
 if(state.autoRetaliate&&state.player.hp&&!state.attack&&!state.target&&state.boss.hp&&!state.queue.some(cmd=>cmd.type==='attack')){
  command(state,{type:'attack',target:attacker});
 }
 if(!state.player.hp){state.status='lost';log(state,'You died');}
}

function finishVictory(state,events){
 state.status='won';
 const {monster,death}=encounters[state.encounter];
 events.sounds.push(death);
 if(state.encounter!=='jad')for(const add of state.healers)add.hp=0;
 log(state,monster.name+' defeated');
}

export function step(state) {
 const events = {playerSteps:[],moleStep:null,burrowFrom:null,incoming:false,incomingDamage:0,strike:null,sounds:[]};
 if(state.status!=='active')return events;
 state.tick++;
 const {player,boss,arena,kit}=state;
 const size=arena?.size??SIZE;
 for(const cmd of state.queue.splice(0)){
  if(kitCommand(state,cmd,events.sounds))continue;
  if(cmd.type==='brazier'&&queueBrazier(state,cmd))continue;
  const {type,x,y}=cmd;
  if(type==='move'&&Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<size&&y<size){
   state.target=[x,y];
   state.attack=false;
   if(kit){kit.casting=null;kit.selectedSpell=null;}
  }
  if(type==='attack'){
   const selected=cmd.target??'boss';
   if(selected!=='boss'&&!state.healers.some(npc=>npc.id===selected&&npc.hp))continue;
   state.attack=true;state.target=null;state.attackTarget=selected;
   if(kit){kit.casting=kit.selectedSpell;kit.selectedSpell=null;}
  }
  if(type==='run')player.run=!player.run;
  if(type==='auto-retaliate')state.autoRetaliate=!state.autoRetaliate;
  if(type==='pray'){
   if(kit)kitCommand(state,{type:'prayer',id:'melee'},events.sounds);
   else player.protect=!player.protect&&player.prayer>0;
  }
  if(type==='eat'&&player.food&&player.hp<state.build.level&&state.tick>=(player.eatNext||0)){
   player.food--;
   player.hp=Math.min(state.build.level,player.hp+20);
   player.next=Math.max(player.next,state.tick)+3;
   player.eatNext=state.tick+3;
   log(state,'Ate shark');
   events.sounds.push('eat');
  }
  if(type==='pot'&&player.pots&&player.prayer<state.build.level&&state.tick>=(player.potNext||0)){
   player.pots--;
   player.prayer=Math.min(state.build.level,player.prayer+7+Math.floor(state.build.level/4));
   player.potNext=state.tick+3;
   log(state,'Drank prayer potion');
   events.sounds.push('drink');
  }
 }
 if(kit){
  if(kit.animationCue){events.playerSpecial=kit.animationCue;kit.animationCue=null;}
  if(kit.spellAnimationCue){events.playerSpell=kit.spellAnimationCue;kit.spellAnimationCue=null;}
  if(kit.version!==state.buildVersion){state.build=buildFor(kit,encounters[state.encounter].monster,boss.hp);state.buildVersion=kit.version;}
  const hadPrayer=Boolean(kit.protect||kit.prayers.length);
  advanceKit(state);
  if(kit.poison&&state.tick>=kit.poison.next){
   hitPlayer(state,kit.poison.damage,'Poison hit '+kit.poison.damage,events);
   kit.poison.next+=30;
   if(--kit.poison.damage<=0)kit.poison=null;
   if(state.status!=='active')return events;
  }
  if(hadPrayer&&!player.prayer)events.sounds.push('prayer-off');
  player.protect=kit.protect==='melee';
 }else if(player.protect&&++state.drain>=5){
  state.drain=0;
  if(--player.prayer<=0)player.protect=false;
 }

 if(kit){
  for(const unit of [boss,...state.healers]){
   if(!unit.hp)continue;
   const {damage,kind}=advanceSpecialDamage(state,unit);
   if(!damage)continue;
   const reduced=vorkathDamage(state,unit,null,damage);
   const dealt=Math.min(unit.hp,state.moon?moonDamage(state,unit,reduced,{max:reduced}):reduced);
   if(dealt<=0)continue;
   unit.hp-=dealt;state.damage+=dealt;
   (events.periodicHits??=[]).push({target:unit.id,damage:dealt,kind});
   if(!unit.hp)triggerDeathCharge(state,events.sounds);
  }
  if(!boss.hp){finishVictory(state,events);return events;}
 }
 const blocked=(x,y)=>terrainBlocked(state,x,y);
 advanceThrall(state,rng,blocked,(target,amount)=>{
  if(state.moon&&state.moon.phase!=='normal'&&target===boss)return 0;
  if(state.hunllef?.protect===kit.thrall.style)return 0;
  const damage=Math.min(target.hp,vorkathDamage(state,target,null,amount));
  target.hp-=damage;state.damage+=damage;
  if(!target.hp)triggerDeathCharge(state,events.sounds);
  return damage;
 },events);
 if(!boss.hp){finishVictory(state,events);return events;}
 const unit=state.attackTarget==='boss'?boss:state.healers.find(npc=>npc.id===state.attackTarget&&npc.hp);
 if(!unit)state.attack=false;
 const attackStyle=kit?.casting?'magic':kit?selectedStyle(kit).type:null;
 const meleeRange=kit&&(selectedStyle(kit).stance==='Longrange'||kit.equipment.weapon?.category==='Polearm')?2:1;
 const inRange=(x,y)=>attackStyle==='ranged'||attackStyle==='magic'?
  rangedReach(state,unit,x,y,attackStyle==='magic'?10:selectedStyle(kit).stance==='Longrange'?9:7):
  canMeleeTileWithin(x,y,unit,unit.size,meleeRange,arena?.edgeBlocked);
 let route=[];
 if(state.attack)route=path(player,inRange,boss,blocked,undefined,arena);
 else if(state.target){
  const [tx,ty]=state.target;
  route=path(player,(x,y)=>x===tx&&y===ty,boss,blocked,state.target,arena);
  state.target=route.at(-1)??null;
 }
 const steps=state.tick<player.stunUntil?[]:route.slice(0,player.run?2:1);
 state.route=route.slice(steps.length);
 if(steps.length)[player.x,player.y]=steps.at(-1);
 advanceRun(state,player.run&&steps.length>0);
 events.playerSteps=steps;
 if(state.target&&player.x===state.target[0]&&player.y===state.target[1])state.target=null;

 if(state.attack&&inRange(player.x,player.y)&&state.tick>=player.next){
  const override=kit?.casting;
  const cost=kit?.armed?specialCost(kit):null;
  const spec=cost!==null&&kit.special>=cost&&!override;
  const npc=unit!==boss?(unit.monster??HEALER):encounters[state.encounter].monster;
  const attack=kit?buildFor(kit,effectiveNpc(npc,unit),unit.hp,override,spec):state.build;
  const spell=override??(attackStyle==='magic'?kit?.preferredSpell:null);
  if(attack.ammoReady===false||(spell&&!useRunes(kit,spell,npc))){
   log(state,attack.ammoReady===false?'No compatible ammunition':'The selected spell needs more runes or Magic levels');
   state.attack=false;
   if(kit)kit.casting=null;
  }else{
  if(spec){kit.special-=cost;kit.armed=false;}
  player.next=state.tick+attack.speed;
  let roll=rng(state),hit=0,splats;
  if(attack.outcomes?.length){
   const result=attack.outcomes.find(entry=>(roll-=entry.probability)<=0)??attack.outcomes.at(-1);
   splats=result.hitsplats;
   hit=splats.reduce((sum,splat)=>sum+splat.damage,0);
  }else for(const entry of attack.hist){
   if((roll-=entry.value)<=0){hit=Number(entry.name);break;}
  }
  const rolled=hit;
  if(kit)trackSoulreaper(state,spec);
  if(unit===boss&&!boss.engaged&&state.encounter==='sarachnis')boss.next=state.tick+Math.ceil(SARACHNIS.speed/2)+1;
  if(!boss.engaged&&state.brutus)state.brutus.unreachedAt=state.tick;
  boss.engaged=true;
  unit.engaged=true;
  if(kit?.thrall)kit.thrall.target=unit.id;
  if(override){kit.casting=null;state.attack=false;}
  if(unit===boss&&protectHunllef(state,attackStyle))hit=0;
  if(unit===boss&&state.angel)hit=angelPunish(state,attack,hit);
  hit=vorkathDamage(state,unit,spell,hit);
  if(state.moon)hit=moonDamage(state,unit,hit,attack);
  if(state.araxxor)hit=redirectAraxxor(state,unit,hit,events);
  const dealt=Math.min(unit.hp,hit);
  unit.hp-=dealt;
  if(state.moon)moonAfterHit(state,unit,dealt,events);
  if(spec)applyCombatSpecial(state,unit,npc,hit,splats,rng);
  if(spell)applySpellEffects(state,unit,npc,spell,dealt,splats?.some(splat=>splat.accurate)??hit>0,rng);
  if(!unit.hp)triggerDeathCharge(state,events.sounds);
  const soundStyle=attackStyle?{type:attackStyle,name:kit?selectedStyle(kit).name:null}:null;
  events.sounds.push(...attackSounds(soundStyle,kit?.equipment.weapon,spell,spec));
  if(dealt>0&&unit.hp&&attackStyle!=='magic'){
   const impact=state.encounter==='mole'?'mole-hit':state.encounter==='sarachnis'?'spider-hit':'attack-impact';
   events.sounds.push({name:impact,delay:.12});
  }
  events.strike={target:unit.id,damage:dealt,style:attackStyle,special:spec?specialAnimation(kit.equipment.weapon):null};
  if(splats?.length>1&&hit===rolled){
   let remaining=dealt;
   events.strike.splats=splats.map(splat=>{const part=Math.min(remaining,splat.damage);remaining-=part;return part;});
  }
  state.damage+=dealt;
  log(state,`You hit ${dealt}`);
  if(state.encounter==='sarachnis'&&unit===boss){
   const before=state.sarachnis.spawns;
   sarachnisAfterHit(state);
   if(state.sarachnis.spawns!==before&&boss.hp)events.sounds.push('spider-spawn');
  }
  if(state.encounter==='corporeal-beast'&&unit===boss&&dealt>=32)checkCorporealCore(state,events,rng);
  if(!boss.hp){finishVictory(state,events);return events;}
  if(state.encounter==='jad')jadHealersAfterHit(state);
  if(state.encounter==='mole'&&boss.hp<100&&hit>0&&rng(state)<.25){
   const canFit=footprintCollision(size,MOLE_SIZE,(x,y)=>blocked(x,y)||(x===player.x&&y===player.y));
   const spots=(arena?.burrowSpots??BURROW_SPOTS).filter(([x,y])=>(x!==boss.x||y!==boss.y)&&canFit(x,y,0,0));
   if(spots.length){
    events.burrowFrom=[boss.x,boss.y];
    events.sounds.push('mole-burrow',{name:'mole-emerge',delay:.48});
    [boss.x,boss.y]=spots[Math.floor(rng(state)*spots.length)];
    boss.engaged=false;
    state.attack=false;
    log(state,'Mole burrowed — find it again');
    return events;
   }
  }
  }
 }
 const encounterStep=encounters[state.encounter].step;
 if(encounterStep){
  encounterStep(state,events,rng,(hit,message,_events,attacker)=>hitPlayer(state,hit,message,events,attacker));
  if(clearDepletedPrayers(state))events.sounds.push('prayer-off');
  if(!boss.hp&&state.status==='active')finishVictory(state,events);
  return events;
 }
 if(!boss.engaged)return events;
 const overlapping=containsTile(boss,MOLE_SIZE,player.x,player.y);
 // Attack is the supported red-click interaction. It suppresses step-aside if still underneath.
 if(overlapping&&state.attack)return events;
 // A large NPC can take several steps to clear a tile it already overlaps.
 const canMoleStep=footprintCollision(size,MOLE_SIZE,(x,y)=>blocked(x,y)||(!overlapping&&x===player.x&&y===player.y),arena?.edgeBlocked);
 events.moleStep=state.tick<(boss.boundUntil??0)?null:overlapping
  ? npcStepAside(boss,Math.floor(rng(state,'movementSeed')*4),canMoleStep)
  : npcChaseStep(boss,MOLE_SIZE,player,canMoleStep);
 if(events.moleStep)[boss.x,boss.y]=events.moleStep;
 if(canMeleeTile(player.x,player.y,boss,MOLE_SIZE,arena?.edgeBlocked)&&state.tick>=boss.next){
  boss.next=state.tick+mole.speed;
  events.sounds.push('mole-attack');
  const hit=player.protect?0:kit?npcDamage(effectiveNpc(mole,boss),kit,'melee',()=>rng(state)):Math.floor(rng(state)*(mole.maxHit+1));
  hitPlayer(state,hit,player.protect?'Melee blocked':`Mole hit ${hit}`,events);
 }
 return events;
}
