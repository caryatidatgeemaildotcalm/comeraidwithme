import {modelCatalog} from './model-catalog.mjs';
const modelBase='https://osrsclans.cc/api/v1/osrs/npcs/';
const modelSlug=name=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const modelLink=entry=>'https://osrsclans.cc/resources/models/npcs/'+modelSlug(entry.cacheName)+'-'+entry.id;
let viewerPromise;
function loadViewer(){
 if(typeof customElements==='undefined')return Promise.reject(new Error('Custom elements unavailable'));
 if(customElements.get('model-viewer'))return Promise.resolve();
 if(!viewerPromise)viewerPromise=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.type='module';s.src='https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';
  const timer=setTimeout(()=>reject(new Error('3D viewer timed out')),12000);
  s.onerror=()=>{clearTimeout(timer);reject(new Error('3D viewer unavailable'))};
  customElements.whenDefined('model-viewer').then(()=>{clearTimeout(timer);resolve()});document.head.append(s);
 }).catch(e=>{viewerPromise=null;throw e});
 return viewerPromise;
}
const isId=v=>Number.isInteger(Number(v))&&Number(v)>0&&Number(v)<65535;
function idleSequence(data){
 // Accept only fields explicitly identified as idle or standing, not arbitrary attacks.
 const seen=new Set();
 function visit(v){
  if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);
  for(const [k,n] of Object.entries(v)){
   const normalized=k.toLowerCase().replace(/[^a-z]/g,'');
   if(/^(idle|idleanimation|idleanimationid|idlesequence|idlesequenceid|standanimation|standanimationid|standinganimation|standinganimationid|standsequence|standsequenceid)$/.test(normalized)){
    if(isId(n))return Number(n);
    if(n&&typeof n==='object')for(const id of [n.sequence_id,n.sequenceId,n.animation_id,n.animationId,n.id])if(isId(id))return Number(id);
   }
  }
  const label=[v.name,v.label,v.title,v.role,v.type,v.animation_name,v.sequence_name].filter(s=>typeof s==='string').join(' ');
  if(/\b(idle|ready|standing|stand)\b/i.test(label)&&!/(attack|walk|death|run|block|combat idle transition)/i.test(label))
   for(const n of [v.sequence_id,v.sequenceId,v.animation_id,v.animationId,v.id])if(isId(n))return Number(n);
  for(const n of Object.values(v)){const result=visit(n);if(result!==null)return result}
  return null;
 }return visit(data);
}
async function getIdle(entry,signal){
 if(isId(entry.idle))return entry.idle;
 for(const path of [entry.id+'/models',String(entry.id)]){
  try{const r=await fetch(modelBase+path,{signal});if(!r.ok)continue;const result=idleSequence(await r.json());if(result!==null)return result}catch(e){if(signal.aborted)throw e}
 }
 return null;
}
function modelElement(label){
 const el=document.createElement('model-viewer');
 for(const [k,v] of Object.entries({'alt':label,'camera-controls':'','camera-orbit':'45deg 65deg auto','field-of-view':'30deg','touch-action':'pan-y','autoplay':'','interaction-prompt':'none','shadow-intensity':'0.6','exposure':'1.1','loading':'eager'}))el.setAttribute(k,v);
 return el;
}
export function createBossModelPanel(boss,poster){
 const panel=document.createElement('div');panel.className='ba-model-panel';
 const entry=modelCatalog[boss.name];if(!entry){const note=document.createElement('p');note.className='ba-model-status';note.textContent='Model ID not verified; static render.';panel.append(poster,note);return panel}
 const status=document.createElement('p');status.className='ba-model-status';status.textContent='Loading idle model…';
 const fallback=document.createElement('div');fallback.className='ba-model-fallback';fallback.append(poster);
 const source=document.createElement('a');source.href=modelLink(entry);source.target='_blank';source.rel='noopener noreferrer';source.textContent='Model source: OSRS Clans';
 panel.append(status,fallback,source);
 let disposed=false,cancel,timeout,viewer,clip,modeButton,mode='model';
 const release=()=>{
  cancel?.abort();clearTimeout(timeout);viewer?.remove();viewer=null;
  if(clip){clip.pause();clip.removeAttribute('src');clip.load();clip.remove();clip=null}
 };
 panel.stopModel=()=>{disposed=true;release()};
 // Use the published loop only when the provider has no baked animated model.
 const showClip=()=>{
  if(disposed||!panel.isConnected)return;
  release();mode='clip';fallback.hidden=false;status.textContent='Loading published idle animation…';
  const el=document.createElement('video');clip=el;el.className='ba-idle-clip';el.muted=true;el.defaultMuted=true;el.loop=true;el.autoplay=true;el.playsInline=true;el.preload='metadata';el.setAttribute('aria-label',boss.name+' idle animation');
  el.addEventListener('loadeddata',()=>{if(clip!==el||disposed)return;fallback.hidden=true;status.textContent='Looping idle animation · Mod Hend / OSRS Wiki';el.play().catch(()=>{el.controls=true})},{once:true});
  el.addEventListener('error',()=>{if(clip!==el||disposed)return;el.remove();clip=null;fallback.hidden=false;status.textContent='Idle video unavailable; select 3D model or view source.'},{once:true});
  el.src=entry.idleVideo;panel.insertBefore(el,source);
  source.href=entry.idleVideoPage;source.textContent='Idle animation source: OSRS Wiki';
  if(modeButton)modeButton.textContent='Show rotatable 3D model';
 };
 const start=async()=>{
  if(disposed||!panel.isConnected)return;
  release();mode='model';const request=new AbortController();cancel=request;fallback.hidden=false;status.textContent=entry.idleVideo?'Loading static 3D model…':'Loading idle model…';source.href=modelLink(entry);source.textContent='Model source: OSRS Clans';
  if(modeButton)modeButton.textContent='Show looping idle animation';
  const initTimeout=setTimeout(()=>{request.abort();if(cancel===request&&!disposed)status.textContent='Idle model request timed out; showing static render.'},15000);
  const current=()=>!disposed&&cancel===request&&!request.signal.aborted&&panel.isConnected;
  try{
   const [sequence]=await Promise.all([entry.idleVideo?Promise.resolve(null):getIdle(entry,request.signal),loadViewer()]);
   if(!current())return;
   const el=modelElement(boss.name+' — idle animation');viewer=el;
   if(boss.pet){el.setAttribute('field-of-view','20deg');el.setAttribute('camera-orbit','45deg 65deg '+(entry.petCamera?.zoom||'85%'));if(entry.petCamera?.target)el.setAttribute('camera-target',entry.petCamera.target)}
   el.addEventListener('load',()=>{
    if(!current()||viewer!==el)return;
    clearTimeout(timeout);fallback.hidden=true;
    // Snakeling's animated morph bounds have measured center (-0.012, 0.60, 0.05)m.
    // Use the animated center rather than the substantially lower bind-pose center.
    if(boss.pet&&entry.petCamera?.target)el.jumpCameraToGoal?.();
    status.textContent=el.availableAnimations?.length?'Idle animation · drag to rotate, scroll to zoom':entry.idleVideo?'Static 3D · looping idle video available':'Static 3D · idle animation unavailable';el.play?.()
   },{once:true});
   const fail=()=>{if(!current()||viewer!==el)return;clearTimeout(timeout);el.remove();viewer=null;fallback.hidden=false;status.textContent='3D model could not be loaded; showing static render.'};
   el.addEventListener('error',fail,{once:true});
   el.setAttribute('src',entry.animationUrl||modelBase+entry.id+(sequence===null?'.glb':'/animations/'+sequence+'.glb'));panel.insertBefore(el,source);timeout=setTimeout(fail,18000);
  }catch{if(current())status.textContent='Idle model unavailable; showing static render.'}finally{clearTimeout(initTimeout)}
 };
 if(entry.idleVideo){
  modeButton=document.createElement('button');modeButton.type='button';modeButton.className='ba-model-mode';modeButton.textContent='Show rotatable 3D model';modeButton.onclick=()=>{if(mode==='clip')start();else showClip()};panel.append(modeButton);
  mode='clip';setTimeout(showClip,0);
 }else if(typeof customElements!=='undefined')setTimeout(start,0);
 else status.textContent='Idle viewer requires a browser.';
 return panel;
}
export {idleSequence,modelCatalog};
export function createObjectModelPanel(name,id,poster,kind='objects'){
 const panel=document.createElement('div');panel.className='ba-model-panel';
 const status=document.createElement('p');status.className='ba-model-status';status.textContent=id?'Loading 3D model…':'3D asset not mapped; static render.';
 panel.append(poster,status);let disposed=false,viewer,timer;panel.stopModel=()=>{disposed=true;clearTimeout(timer);viewer?.remove()};
 if(id&&typeof customElements!=='undefined')setTimeout(async()=>{try{await loadViewer();if(disposed||!panel.isConnected)return;viewer=modelElement(name);viewer.addEventListener('load',()=>{clearTimeout(timer);poster.hidden=true;status.textContent='Drag to rotate'},{once:true});const fail=()=>{viewer?.remove();poster.hidden=false;status.textContent='3D model unavailable; static render.'};viewer.addEventListener('error',fail,{once:true});viewer.setAttribute('src','https://osrsclans.cc/api/v1/osrs/'+kind+'/'+id+'.glb');panel.append(viewer);timer=setTimeout(fail,15000)}catch{status.textContent='3D viewer unavailable; static render.'}},0);return panel
}
