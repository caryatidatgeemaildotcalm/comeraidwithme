// Soft, turbulent particles. One scheduler per Atlas; only visible effects run.
const effectStrength={D:.20,C:.32,B:.45,A:.57,S:.70,SS:.84,SSS:1};
const effectColors={D:'#9da8b4',C:'#a5beef',B:'#319dff',A:'#28aaff',S:'#ffd75a',SS:'#ffb600',SSS:'#ffcf30',tfa:'#45a987',cox:'#c7d83d',tob:'#e44748',toa:'#ed8b38'};
export function createEffects(){
 const active=new Set(),brushes=new Map();let frame=0,last=0;
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const rand=(a,b)=>a+Math.random()*(b-a);
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 function brush(color,kind){
  const key=color+kind;if(brushes.has(key))return brushes.get(key);
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),pic=g.createImageData(64,64),[r,b,z]=rgb(color);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const dx=(x-31.5)/31.5,dy=(y-31.5)/31.5,d=Math.hypot(dx,dy);
   const turbulence=.78+.10*Math.sin(dx*9+dy*11)+.09*Math.sin(dx*19-dy*13)+.05*Math.cos(dx*29+dy*23);
   const fall=Math.max(0,1-d);let a=kind==='smoke'?Math.pow(fall,1.9)*turbulence:Math.pow(fall,2.5);
   const core=kind==='fire'?Math.pow(fall,3)*.76:0,i=(y*64+x)*4;
   pic.data[i]=Math.round(r+(255-r)*core);pic.data[i+1]=Math.round(b+(250-b)*core);pic.data[i+2]=Math.round(z+(218-z)*core);pic.data[i+3]=Math.round(255*a);
  }g.putImageData(pic,0,0);brushes.set(key,c);return c;
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries){const e=entry.target._baEffect;if(e)e.visible=entry.isIntersecting}schedule()},{rootMargin:'40px'}):null;
 function particle(e,type,prewarm=false){
  const side=Math.random()<.5?-1:1,fire=type==='fire',ember=type==='ember',strength=e.strength;
  const life=fire?rand(.65,1.6):ember?rand(.65,1.9):rand(1.7,3.9);
  return {color:e.colors[side<0?0:Math.min(1,e.colors.length-1)],type,life,age:prewarm?rand(0,life):0,x:64+side*rand(e.rank?10:20,e.rank?21:34),y:fire||ember?rand(85,98):rand(68,96),vx:side*rand(1,9),vy:fire?rand(20,40)*(.65+strength*.45):ember?rand(27,53):rand(10,19),phase:rand(0,6.28),freq:rand(1.4,3.6),size:fire?rand(10,21):ember?rand(1,2.4):rand(17,33),drift:rand(3,12)};
 }
 function render(e,dt){
  const ctx=e.ctx,high=e.strength>=effectStrength.S;ctx.clearRect(0,0,128,128);
  e.smokeBudget+=dt*(5+e.strength*13);e.emberBudget+=high?dt*(e.strength*3):0;
  for(const [budget,type] of [['smokeBudget','smoke'],['emberBudget','ember']])while(e[budget]>=1){e[budget]--;e.particles.push(particle(e,type))}
  e.particles=e.particles.filter(p=>p.age<p.life);
  for(const p of e.particles){
   p.age+=dt;const t=Math.min(p.age/p.life,1),fade=Math.sin(Math.PI*t),fire=p.type==='fire',ember=p.type==='ember';
   const curl=Math.sin(p.phase+p.age*p.freq)*p.drift*(.3+t*.7)+Math.sin(p.phase*2+p.age*1.3)*p.drift*.35;
   const x=p.x+p.vx*p.age+curl,y=p.y-p.vy*p.age;
   const size=p.size*(fire?1.15-t*.52:ember?1:0.72+t*.9);
   ctx.globalCompositeOperation=p.type==='smoke'?'source-over':'lighter';
   ctx.globalAlpha=fade*(fire?(.22+e.strength*.29):ember?(.45+e.strength*.3):(.11+e.strength*.23))*(e.rank?.75:1)*(ember?1:.5);
   if(ember){ctx.fillStyle=p.color==='#f05aab'?'#ffe2f5':'#fff1b0';ctx.shadowColor=p.color;ctx.shadowBlur=4;ctx.beginPath();ctx.arc(x,y,size*.65,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
   else{ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(p.phase+p.age*1.4)*.4);const h=size*(fire?2.0:1.28);ctx.drawImage(brush(p.color,p.type),-size/2,-h/2,size,h);ctx.restore()}
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 }
 function schedule(){if(!frame&&!reduced&&[...active].some(e=>e.visible&&e.canvas.isConnected))frame=requestAnimationFrame(tick)}
 function tick(now){frame=0;const dt=last?Math.min(.065,(now-last)/1000):.033;if(last&&now-last<30){frame=requestAnimationFrame(tick);return}last=now;for(const e of active){if(!e.canvas.isConnected){observer?.unobserve(e.canvas);active.delete(e);continue}if(e.visible)render(e,dt)}schedule()}
 function make(rank,theme='',isRank=false){
  const canvas=document.createElement('canvas');canvas.className='ba-particle-effect';canvas.setAttribute('aria-hidden','true');
  const strength=effectStrength[rank]||0;if(!strength||typeof canvas.getContext!=='function')return canvas;
  canvas.width=canvas.height=128;let ctx;try{ctx=canvas.getContext('2d')}catch{return canvas}if(!ctx)return canvas;
  const high=strength>=effectStrength.S,e={canvas,ctx,strength,colors:Array.isArray(theme)?theme:[effectColors[theme]||(/^#[0-9a-f]{6}$/i.test(theme)?theme:effectColors[rank])],rank:isRank,visible:!observer,particles:[],smokeBudget:0,emberBudget:0};
  for(let i=0;i<Math.round(9+strength*17);i++)e.particles.push(particle(e,'smoke',true));
  canvas._baEffect=e;active.add(e);render(e,0);observer?.observe(canvas);
  if(!observer&&!reduced)setTimeout(schedule,0);return canvas;
 }
 function clear(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;for(const e of active)observer?.unobserve(e.canvas);active.clear()}
 return {make,clear};
}
