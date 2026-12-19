import {createJad,queueJad,stepJad,JAD_HP,HEALER_HP,PLAYER_HP,PLAYER_PRAYER} from './jad-engine.mjs';
import {TICK_MS} from './simulation-time.mjs';

const $=id=>document.getElementById(id);
const prayerButtons=[...$('prayers').querySelectorAll('button')];
const healerButtons=Array.from({length:4},(_,index)=>{
 const id=index+1;
 const button=document.createElement('button');
 button.type='button';
 button.append(`Healer ${id}`,document.createElement('small'));
 button.onclick=()=>send({type:'target',target:id});
 $('healers').append(button);
 return button;
});

let state,running=false,elapsed=0,last=performance.now(),renderedLog='';

function meter(id,label,value,max){
 $(id).max=max;
 $(id).value=value;
 $(label).textContent=`${value}/${max}`;
}

function render(){
 meter('jad-hp','jad-value',state.jadHp,JAD_HP);
 meter('player-hp','hp-value',state.hp,PLAYER_HP);
 meter('prayer-points','prayer-value',state.prayer,PLAYER_PRAYER);
 const active=state.status==='active';
 const {attack}=state;
 let effect='idle',tell='Ready',detail='Start when ready.';
 if (!active){
  tell=state.status==='won'?'Jad defeated':'You fell';
  detail='Reset to practice again.';
 }else if(attack&&state.tick<attack.release){
  effect=attack.style;
  tell=attack.style==='magic'?'Rears up':'Stomps';
  detail=attack.style==='magic'?'Magic wind-up':'Ranged wind-up';
 }else if(attack&&state.tick<attack.impact){
  effect='release';
  tell=attack.style==='magic'?'Fireball launched':'Boulder falling';
  detail='Protection checked';
 }else if(state.tick){
  tell='Watch for the next attack';
  detail='';
 }
 $('cue').dataset.effect=effect;
 $('tell').textContent=tell;
 if($('timing').textContent!==detail)$('timing').textContent=detail;
 for(const button of prayerButtons){
  button.setAttribute('aria-pressed',String(state.protect===button.dataset.prayer));
  button.disabled=!active||state.prayer===0;
 }
 $('target-jad').disabled=!active;
 $('target-jad').setAttribute('aria-pressed',String(state.target==='jad'));
 $('target-label').textContent=`Targeting ${state.target==='jad'?'Jad':`healer ${state.target}`}`;
 $('food').firstChild.textContent=`Eat shark (${state.food}) `;
 $('food').disabled=!active||state.food===0;
 $('potion').firstChild.textContent=`Prayer potion (${state.potions}) `;
 $('potion').disabled=!active||state.potions===0;
 $('healer-area').hidden=!state.healers.length;
 state.healers.forEach((healer,i)=>{
  const button=healerButtons[i];
  button.disabled=!active||healer.hp===0;
  button.setAttribute('aria-pressed',String(state.target===healer.id));
  button.lastElementChild.textContent=healer.hp?`${healer.hp}/${HEALER_HP} HP · ${healer.tagged?'Tagged':'Untouched'}`:'Defeated';
 });
 $('toggle').textContent=running?'Pause':state.tick?'Resume':'Start';
 $('toggle').disabled=!active;
 $('step').disabled=!active;
 $('summary').textContent=`Tick ${state.tick} · ${state.blocked} blocked · ${state.missed} missed`;
 const log=state.log.join('\n');
 if(log!==renderedLog){
  renderedLog=log;
  $('log').replaceChildren(...state.log.map(entry=>{
   const item=document.createElement('li');
   item.textContent=entry;
   return item;
  }));
 }
}

function send(action){queueJad(state,action);}
function reset(){
 state=createJad(Number($('seed').value),$('phase').value);
 running=false;
 elapsed=0;
 last=performance.now();
 render();
}

function toggle(){
 if(state.status!=='active')return;
 running=!running;
 last=performance.now();
 render();
}

for(const button of prayerButtons)button.onclick=()=>send({type:'prayer',style:button.dataset.prayer});
$('target-jad').onclick=()=>send({type:'target',target:'jad'});
$('food').onclick=()=>send({type:'food'});
$('potion').onclick=()=>send({type:'potion'});
$('phase').onchange=reset;
$('reset').onclick=reset;
$('toggle').onclick=toggle;
$('step').onclick=()=>{
 running=false;
 elapsed=0;
 stepJad(state);
 render();
};
const shortcuts={
 '1':{type:'prayer',style:'magic'},'2':{type:'prayer',style:'ranged'},'3':{type:'prayer',style:'melee'},
 a:{type:'target',target:'jad'},e:{type:'food'},p:{type:'potion'},
};
document.addEventListener('keydown',event=>{
 if(event.repeat||event.altKey||event.ctrlKey||event.metaKey||['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName))return;
 if(event.code==='Space'&&event.target.tagName!=='BUTTON'){event.preventDefault();toggle();return;}
 const action=shortcuts[event.key.toLowerCase()];
 if(action){event.preventDefault();send(action);}
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&running){running=false;render();}
 last=performance.now();
});

function frame(now){
 if(running){
  elapsed+=Math.min(100,now-last)*Number($('speed').value);
  if(elapsed>=TICK_MS){
   elapsed-=TICK_MS;
   stepJad(state);
   if(state.status!=='active')running=false;
   render();
  }
 }
 last=now;
 requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
