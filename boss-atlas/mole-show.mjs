// Set this to the exact GitHub Pages audio path relative to the application, or select a local file in the preview.
export const giantMoleSong='./songs/11 - 8LACK 5H33P.flac';
export function moleShow(holder, audio, backButton){
 const layer=document.createElement('div');layer.className='ba-mole-show';layer.setAttribute('aria-hidden','true');
 const text=document.createElement('div');text.className='ba-mole-text';text.setAttribute('aria-label','I LOVE THE GIANT MOLE!!!!!!!!');
 text.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 132" role="img" aria-hidden="true"><defs><linearGradient id="moleMetal" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fff4fa"/><stop offset=".24" stop-color="#f28ac0"/><stop offset=".43" stop-color="#fff0f8"/><stop offset=".56" stop-color="#ba4384"/><stop offset=".78" stop-color="#ffc1df"/><stop offset="1" stop-color="#dc6da9"/></linearGradient></defs><g font-family="system-ui,sans-serif" font-size="87" font-weight="900" text-anchor="middle"><text x="600" y="103" textLength="1160" lengthAdjust="spacingAndGlyphs" fill="#8d3568" stroke="#8d3568" stroke-width="5">I LOVE THE GIANT MOLE!!!!!!!!</text><text x="600" y="95" textLength="1160" lengthAdjust="spacingAndGlyphs" fill="url(#moleMetal)" stroke="#eda9ce" stroke-width="1">I LOVE THE GIANT MOLE!!!!!!!!</text></g></svg>';
 const yay=holder.querySelector('.ba-mole-yay');const canvas=document.createElement('canvas');layer.append(canvas,text);holder.append(layer);const ctx=canvas.getContext('2d');
 let raf=0,last=0,particles=[],glitter=[],burst=false,done=false,stopped=false,started=false;let prevHeart=0,prevStar=0,collapse=null,postAudioTime=0;
 const rand=(a,b)=>a+Math.random()*(b-a);
 // Continuous three-axis tumbling, with independent, randomized oscillators.
 const phases=Array.from({length:8},()=>rand(0,Math.PI*2));
 const rates=Array.from({length:8},()=>rand(.75,1.3));
 let motionClock=0;
 const movement=(t,dt)=>{
  if(t>=144||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const fast=t>=41,beat=fast?Math.exp(-((t-41)*190/60%1)*6):0;
  motionClock+=dt*(fast?2.2:1);
  const wave=(i,f)=>Math.sin(motionClock*f*rates[i]+phases[i]);
  const swayX=(wave(0,.71)+.32*wave(1,1.59))/1.32;
  const swayY=(wave(2,.94)+.24*wave(3,2.13))/1.24;
  const x=swayX*innerWidth*.125,y=swayY*innerHeight*(fast?.29:.23);
  const rx=(wave(4,1.32)+.25*wave(1,2.6))*(fast?28:21);
  const ry=(wave(5,1.05)+.3*wave(3,2.21))*(fast?35:26);
  const rz=(wave(6,.83)+.35*wave(7,1.97))*(fast?10:7);
  const scale=.93+.055*wave(7,1.11)+.12*beat;
  for(const [k,v] of Object.entries({'x':x+'px','y':y+'px','rx':rx+'deg','ry':ry+'deg','r':rz+'deg','scale':String(scale)}))text.style.setProperty('--mole-'+k,v);
 };
  const resize=()=>{canvas.width=innerWidth;canvas.height=innerHeight};resize();window.addEventListener('resize',resize);
 const spawn=(kind,x,y,explode=false)=>{
  const rise=rand(1.2,2.3),apex=-rand(75,230),launch=2*(apex-y)/rise;
  particles.push({kind,x,y,vx:explode?rand(-280,280):rand(-15,15),vy:explode?launch:kind==='star'?(canvas.height+120)/rand(7,10):rand(35,95),gravity:explode?-launch/rise:0,size:kind==='heart'?rand(15,72):rand(24,78),angle:rand(-.8,.8),spin:rand(-.55,.55),hue:rand(0,360),life:0,explode});
 };
 // Pre-render glow glyphs once. Compositing bitmaps is much cheaper than per-frame shadowed text.
 const sprites=new Map();
 const sprite=(kind,hue)=>{const key=kind==='star'?'star':'heart'+hue;if(sprites.has(key))return sprites.get(key);
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.font='80px serif';g.textAlign='center';g.textBaseline='middle';g.shadowBlur=kind==='star'?18:10;g.shadowColor=kind==='star'?'#fff':'#ffb6da';g.fillStyle=kind==='star'?'#fff':`hsl(${hue},85%,82%)`;g.fillText(kind==='star'?'★':'♥',64,64);sprites.set(key,c);return c;
 };
 const sparkleSprite=hue=>{
  const key='sparkle'+hue;if(sprites.has(key))return sprites.get(key);
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const glow=g.createRadialGradient(32,32,1,32,32,30);
  glow.addColorStop(0,`hsla(${hue},100%,85%,.95)`);glow.addColorStop(.4,`hsla(${hue},100%,65%,.36)`);glow.addColorStop(1,`hsla(${hue},100%,65%,0)`);
  g.fillStyle=glow;g.fillRect(0,0,64,64);
  g.beginPath();for(const [i,[x,y]] of [[32,3],[36,27],[58,32],[36,37],[32,61],[28,37],[6,32],[28,27]].entries())i?g.lineTo(x,y):g.moveTo(x,y);g.closePath();
  g.fillStyle=`hsl(${hue},100%,82%)`;g.fill();g.fillStyle='#fff';g.fillRect(30,30,4,4);
  sprites.set(key,c);return c;
 };
  const drawParticle=(p)=>{if(p.y<-p.size*2||p.y>canvas.height+p.size*2)return;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);const sz=p.size*1.6;ctx.drawImage(sprite(p.kind,320+Math.floor((p.hue%30)/10)*10),-sz/2,-sz/2,sz,sz);ctx.restore()};
  const finish=()=>{if(done)return;done=true;audio.dataset.moleFinished='true';layer.remove();if(backButton)backButton.hidden=false;cancelAnimationFrame(raf);window.removeEventListener('resize',resize)};
 const frame=now=>{if(stopped||!holder.isConnected){dispose();return}const dt=Math.min(.05,Math.max(0,(now-last)/1000||0));last=now;if(audio.ended||audio.currentTime>=171)postAudioTime+=dt;const t=Math.max(audio.currentTime,Math.min(audio.currentTime,171)+postAudioTime),advance=!audio.paused||audio.ended||audio.currentTime>=171;if(!started&&!audio.paused){started=true;if(backButton)backButton.hidden=true;layer.classList.add('ba-mole-active')}if(!started){raf=requestAnimationFrame(frame);return}
 if(yay){const beat=t>=41&&t<144?Math.exp(-((t-41)*190/60%1)*6):0;yay.style.setProperty('--yay-hue',String((t*150)%360));yay.style.setProperty('--yay-glow',String(7+beat*24)+'px');yay.style.setProperty('--yay-stroke',String(2.5+beat*3)+'px')}
 if(t>=171){if(backButton)backButton.hidden=false;if(!audio.paused)audio.pause()}
 text.classList.toggle('ba-mole-fast',t>=41&&t<144);if(advance)movement(t,dt);
 if(t>=34&&t<144&&t-prevHeart>.09){prevHeart=t;for(let i=0;i<2;i++)spawn('heart',rand(0,canvas.width),rand(-90,-35))}
 if(t>=144&&!collapse){
  const r=text.getBoundingClientRect();collapse={x:r.left+r.width/2,y:r.top+r.height/2,scale:Number(text.style.getPropertyValue('--mole-scale'))||1};
 }
 if(collapse&&!burst){
  const progress=Math.min(1,Math.max(0,(t-144)/.5));
  text.style.setProperty('--mole-scale',String(collapse.scale*(1-progress)**2));
  if(progress>=1){
   burst=true;text.style.visibility='hidden';
   for(let i=0;i<125;i++)spawn('star',collapse.x,collapse.y,true);
  }
 }
 if(t>=144.5&&t<160&&t-prevStar>.10){prevStar=t;for(let i=0;i<2;i++)spawn('star',rand(0,canvas.width),rand(-90,-40))}
 ctx.clearRect(0,0,canvas.width,canvas.height);for(const p of particles){if(advance){p.life+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;if(p.explode){if(!p.descending){p.vy+=p.gravity*dt;if(p.vy>=0){p.vy=(canvas.height-p.y)/rand(10,15);p.vx*=.18;p.descending=true}}if(p.x<0||p.x>canvas.width)p.vx*=-1}if(Math.random()<Math.min(1,dt*6))for(let k=0;k<1;k++)glitter.push({x:p.x+rand(-p.size*.35,p.size*.35),y:p.y+rand(-5,5),hue:(p.hue+t*180+k*60)%360,life:rand(.45,1.15),size:rand(9,23)})}drawParticle(p)}particles=particles.filter(p=>p.y<canvas.height+p.size+40);for(const g of glitter){if(advance)g.life-=dt;ctx.globalAlpha=Math.min(1,Math.max(0,g.life*1.35));const hue=Math.floor(((g.hue+t*120)%360)/15)*15;ctx.drawImage(sparkleSprite(hue),g.x-g.size/2,g.y-g.size/2,g.size,g.size)}ctx.globalAlpha=1;ctx.shadowBlur=0;glitter=glitter.filter(g=>g.life>0);if(t>=171&&burst&&particles.length===0&&glitter.length===0){finish();return}raf=requestAnimationFrame(frame)};
 function dispose(){if(stopped)return;stopped=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);layer.remove();audio.pause();if(backButton)backButton.hidden=false}
 audio.loop=false;audio.addEventListener('ended',()=>{if(audio.currentTime<144)finish()},{once:true});raf=requestAnimationFrame(frame);return dispose;
}
