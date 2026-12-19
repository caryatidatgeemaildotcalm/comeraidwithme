export function bindInventoryInput(grid,{hasItem,select,swap,pressOnDown=false}){
 const slotAt=element=>element?.closest('button[data-slot-index]');
 const indexOf=button=>Number(button.dataset.slotIndex);
 let drag;
 function clear(){
  if(!drag)return;
  drag.source.classList.remove('drag-source');
  drag.target?.classList.remove('drag-target');
  drag=null;
 }
 grid.addEventListener('pointerdown',event=>{
  const button=slotAt(event.target);
  if(!button||event.button!==0||!event.isPrimary)return;
  const index=indexOf(button);
  if(event.ctrlKey&&hasItem(index)){
   event.preventDefault();
   button.setPointerCapture(event.pointerId);
   drag={id:event.pointerId,source:button,x:event.clientX,y:event.clientY,target:null};
  }else if(pressOnDown&&!event.ctrlKey&&event.pointerType!=='touch'){
   select?.(index);
  }
 });
 function dropTarget(event){
  const pastThreshold=Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>=5;
  const target=event.ctrlKey&&pastThreshold?slotAt(document.elementFromPoint(event.clientX,event.clientY)):null;
  return target&&grid.contains(target)&&target!==drag.source?target:null;
 }
 grid.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const next=dropTarget(event);
  if(drag.target===next)return;
  drag.target?.classList.remove('drag-target');
  drag.target=next;
  next?.classList.add('drag-target');
  drag.source.classList.toggle('drag-source',!!next);
 });
 grid.addEventListener('pointerup',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const target=dropTarget(event);
  if(target)swap(indexOf(drag.source),indexOf(target));
  clear();
 });
 for(const event of ['pointercancel','lostpointercapture'])grid.addEventListener(event,e=>{if(drag?.id===e.pointerId)clear();});
 window.addEventListener('blur',clear);
 grid.addEventListener('click',event=>{
  const button=slotAt(event.target);
  if(!button||event.ctrlKey)return;
  // Physical mouse presses already activated on pointerdown. Keyboard,
  // touch, and context-menu actions still arrive through native click.
  if(!pressOnDown||event.detail===0||event.pointerType==='touch'||event.sourceCapabilities?.firesTouchEvents)select?.(indexOf(button));
 });
}
