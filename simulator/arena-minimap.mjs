const TILE_PIXELS=4;
const CENTER=76;

export function createMinimap(canvas,compass){
 const context=canvas.getContext('2d');
 const tiles=document.createElement('canvas');
 const terrain=tiles.getContext('2d');
 let previous,previousTick,previousAngle;
 return (state,angle,defaultSize)=>{
  if(state===previous&&state.tick===previousTick&&angle===previousAngle)return;
  if(state!==previous){
   const size=state.arena?.size??defaultSize;
   tiles.width=tiles.height=size*TILE_PIXELS;
   const blocked=new Set(state.blockedTiles.map(tile=>tile.join(',')));
   for(let x=0;x<size;x++){
    for(let y=0;y<size;y++){
     terrain.fillStyle=state.arena?.tileBlocked(x,y)||blocked.has(`${x},${y}`)?'#55514b':
      (x+y)%2?'#8d8068':'#9b8b70';
     terrain.fillRect(x*TILE_PIXELS,y*TILE_PIXELS,TILE_PIXELS,TILE_PIXELS);
    }
   }
  }
  previous=state;previousTick=state.tick;previousAngle=angle;
  context.fillStyle='#101110';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.save();
  context.translate(CENTER,CENTER);
  context.rotate(angle);
  context.imageSmoothingEnabled=false;
  const px=(state.player.x+.5)*TILE_PIXELS,py=(state.player.y+.5)*TILE_PIXELS;
  context.drawImage(tiles,-px,-py);
  context.fillStyle='#f4d632';
  for(const npc of [state.boss,...state.healers]){
   if(npc.hp<=0)continue;
   const half=(npc.size??1)/2;
   context.fillRect((npc.x+half)*TILE_PIXELS-px-1,(npc.y+half)*TILE_PIXELS-py-1,3,3);
  }
  context.restore();
  context.fillStyle='#fff';
  context.fillRect(CENTER-1,CENTER-1,3,3);
  compass.style.setProperty('--camera-angle',`${angle}rad`);
 };
}
