import * as gear from '../gear-planner/gear-planner-engine.mjs';

const monsters=gear.getMonsters();
const jad=monsters.find(npc=>npc.id===3127);
const healer=monsters.find(npc=>npc.id===3128);
export const JAD_HP=jad.skills.hp;
export const HEALER_HP=healer.skills.hp;
export const PLAYER_HP=99;
export const PLAYER_PRAYER=70;
const HEALER_THRESHOLD=150;
const HEALER_COUNT=4;
const PRAYERS=['magic','ranged','melee'];
// Practice timings. Prayer is read at release, before projectile travel.
const TELL_TICKS=3;
const FLIGHT_TICKS=2;
const HEAL_TICKS=4;
const HEAL_AMOUNT=5;

function makePracticeBuild(){
 const player=gear.createEmptyPlayer();
 player.skills.rng=99;
 player.skills.hp=PLAYER_HP;
 player.skills.prayer=PLAYER_PRAYER;
 player.skills.def=99;
 player.equipment.weapon=gear.equipment.find(item=>item.name==='Rune crossbow');
 player.equipment.ammo=gear.equipment.find(item=>item.name==='Runite bolts');
 player.style=gear.getCombatStylesForCategory(player.equipment.weapon.category).find(style=>style.stance==='Rapid');
 function distribution(npc){
  const target=structuredClone(npc);
  target.inputs=gear.createMonsterInputs(npc.id);
  target.inputs.monsterCurrentHp=npc.skills.hp;
  Object.assign(player,gear.calculateEquipmentBonusesFromGear(player,target));
  return new gear.PlayerVsNPCCalc(player,target);
 }
 const calculator=distribution(jad);
 return {speed:calculator.getAttackSpeed(),jad:calculator.getDistribution().asHistogram(),
  healer:distribution(healer).getDistribution().asHistogram()};
}

let practiceBuild;
function log(state,message){
 state.log.unshift(`${state.tick} · ${message}`);
 if(state.log.length>10)state.log.pop();
}

function random(state,stream='seed'){
 state[stream]=(Math.imul(state[stream],1664525)+1013904223)>>>0;
 return state[stream]/4294967296;
}

function spawnHealers(state){
 state.healers=Array.from({length:HEALER_COUNT},(_,i)=>({id:i+1,hp:HEALER_HP,tagged:false,next:state.tick+3+i}));
 state.healersSpawned=true;
 state.healersRestored=false;
 state.waves++;
 log(state,'Four healers arrive. Tag all four to stop their healing.');
}

export function createJad(seed=42,phase='full'){
 const state={seed:seed>>>0,styleSeed:(seed^0xa831d279)>>>0,tick:0,status:'active',
  hp:PLAYER_HP,prayer:PLAYER_PRAYER,protect:null,drain:0,food:8,potions:3,foodReady:0,potionReady:0,
  jadHp:phase==='healers'?HEALER_THRESHOLD-1:JAD_HP,healers:[],healersSpawned:false,healersRestored:false,waves:0,
  attack:null,nextJad:3,nextPlayer:1,target:'jad',commands:[],log:[],projectiles:[],blocked:0,missed:0,
  build:practiceBuild??=makePracticeBuild()};
 if(phase==='healers')spawnHealers(state);
 return state;
}

export function queueJad(state,action){
 if(state.status!=='active')return;
 const validPrayer=action.type==='prayer'&&PRAYERS.includes(action.style);
 const validTarget=action.type==='target'&&(action.target==='jad'||state.healers.some(h=>h.id===action.target&&h.hp>0));
 if(validPrayer||validTarget||action.type==='food'||action.type==='potion')state.commands.push(action);
}

function processInput(state){
 for(const action of state.commands.splice(0)){
  if(action.type==='prayer'&&state.prayer>0)state.protect=state.protect===action.style?null:action.style;
  if(action.type==='target')state.target=action.target;
  if(action.type==='food'&&state.food&&state.hp<PLAYER_HP&&state.tick>=state.foodReady){
   state.food--;
   state.hp=Math.min(PLAYER_HP,state.hp+20);
   state.foodReady=state.tick+3;
   state.nextPlayer=Math.max(state.nextPlayer,state.tick)+3;
   log(state,'Ate a shark.');
  }
  if(action.type==='potion'&&state.potions&&state.prayer<PLAYER_PRAYER&&state.tick>=state.potionReady){
   state.potions--;
   state.prayer=Math.min(PLAYER_PRAYER,state.prayer+24);
   state.potionReady=state.tick+3;
   log(state,'Drank a prayer potion.');
  }
 }
}

function damagePlayer(state,amount){
 state.hp=Math.max(0,state.hp-amount);
 if(!state.hp){state.status='lost';log(state,'You fell.');}
}

function jadAttack(state){
 if(state.tick===state.nextJad){
  const style=random(state,'styleSeed')<.5?'magic':'ranged';
  state.attack={style,release:state.tick+TELL_TICKS,impact:state.tick+TELL_TICKS+FLIGHT_TICKS};
  state.nextJad+=jad.speed;
 }
 if(state.attack?.release===state.tick){
  const {style,impact}=state.attack;
  const protectedAtRelease=state.protect===style;
  const max=style==='magic'?95:jad.maxHit;
  const damage=protectedAtRelease?0:Math.floor(random(state)*(max+1));
  state.projectiles.push({style,impact,damage,protectedAtRelease});
 }
 for(const projectile of state.projectiles.filter(hit=>hit.impact===state.tick)){
  if(projectile.protectedAtRelease){
   state.blocked++;
   log(state,`Blocked Jad's ${projectile.style} attack.`);
  }else{
   state.missed++;
   log(state,`Missed ${projectile.style} prayer · ${projectile.damage} damage.`);
   damagePlayer(state,projectile.damage);
  }
 }
 state.projectiles=state.projectiles.filter(hit=>hit.impact>state.tick);
}

function playerAttack(state){
 if(state.tick<state.nextPlayer)return;
 const target=state.healers.find(h=>h.id===state.target&&h.hp>0);
 const distribution=target?state.build.healer:state.build.jad;
 let roll=random(state),damage=0;
 for(const hit of distribution){
  roll-=hit.value;
  if(roll<=0){damage=Number(hit.name);break;}
 }
 state.nextPlayer=state.tick+state.build.speed;
 if(target){
  if(!target.tagged){
   target.tagged=true;
   target.next=state.tick+3;
   log(state,`Healer ${target.id} is targeting you.`);
  }
  target.hp=Math.max(0,target.hp-damage);
  if(!target.hp){state.target='jad';log(state,`Healer ${target.id} defeated.`);}
  return;
 }
 state.target='jad';
 state.jadHp=Math.max(0,state.jadHp-damage);
 if(!state.jadHp){state.status='won';log(state,'Jad defeated.');return;}
 if(state.jadHp<HEALER_THRESHOLD&&(!state.healersSpawned||
  state.healersRestored&&state.healers.every(h=>!h.hp)))spawnHealers(state);
}

function healerTurn(state){
 let healed=0,damage=0;
 for(const npc of state.healers){
  if(!npc.hp||state.tick<npc.next)continue;
  if(npc.tagged){
   npc.next=state.tick+healer.speed;
   if(state.protect!=='melee'&&random(state)<.4)damage+=Math.floor(random(state)*(healer.maxHit+1));
  }else{
   npc.next=state.tick+HEAL_TICKS;
   const amount=Math.min(HEAL_AMOUNT,JAD_HP-state.jadHp);
   state.jadHp+=amount;
   healed+=amount;
  }
 }
 if(healed){
  if(state.jadHp===JAD_HP)state.healersRestored=true;
  log(state,`Healers restored ${healed} HP.`);
 }
 if(damage){log(state,`Healers dealt ${damage} damage.`);damagePlayer(state,damage);}
}

export function stepJad(state){
 if(state.status!=='active')return;
 state.tick++;
 processInput(state);
 jadAttack(state);
 if(state.status!=='active')return;
 playerAttack(state);
 if(state.status!=='active')return;
 healerTurn(state);
 if(state.protect&&++state.drain===5){
  state.drain=0;
  if(--state.prayer===0){state.protect=null;log(state,'Prayer depleted.');}
 }
}
