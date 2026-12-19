import {compileRegionCollision} from './region-collision.mjs';
import {canMeleeTile,footprintCollision,playerRoute} from './pathfinding.mjs';

const MOLE_REGION = [27,81];
const CACHE_SPAWN = [31,5];

function reachable(start,size,canStep){
 const tiles=[];
 playerRoute({x:start[0],y:start[1]},(x,y)=>{tiles.push([x,y]);return false;},size,canStep);
 return tiles;
}

function nearest(tiles,x,y){
 let best, distance=Infinity;
 for(const tile of tiles){
  const score=(tile[0]-x)**2+(tile[1]-y)**2;
  if(score<distance){best=tile;distance=score;}
 }
 return best;
}

export function createLairArena(data,moleSize){
 if(data.region[0]!==MOLE_REGION[0]||data.region[1]!==MOLE_REGION[1]||!data.locations?.length){
  throw new Error('Load a Giant Mole lair export for region 27,81 with placed objects');
 }
 const {size}=data;
 const flags=compileRegionCollision(data,0);
 // Exported coordinates run north. Arena coordinates run south.
 const cacheY=y=>size-1-y;
 const tileBlocked=(x,y)=>flags.tileBlocked(x,cacheY(y));
 const edgeBlocked=(x,y,tx,ty)=>flags.edgeBlocked(x,cacheY(y),tx,cacheY(ty));
 const bossSpawn=[CACHE_SPAWN[0],cacheY(CACHE_SPAWN[1])-moleSize+1];
 const moleWalk=footprintCollision(size,moleSize,tileBlocked,edgeBlocked);
 if(!moleWalk(...bossSpawn,0,0))throw new Error('The cache marks the Mole spawn as blocked');
 const walk=footprintCollision(size,1,tileBlocked,edgeBlocked);
 const [bx,by]=bossSpawn;
 const playerTiles=reachable(bossSpawn,size,walk);
 const playerSpawn=nearest(playerTiles.filter(([x,y])=>Math.max(Math.abs(x-bx),Math.abs(y-by))>=4),bx-6,by+1);
 const reachableTiles=new Set(playerTiles.map(([x,y])=>`${x},${y}`));
 function canApproach(x,y){
  const npc={x,y};
  for(let i=0;i<moleSize;i++){
   const sides=[[x-1,y+i],[x+moleSize,y+i],[x+i,y-1],[x+i,y+moleSize]];
   if(sides.some(([tx,ty])=>reachableTiles.has(`${tx},${ty}`)&&canMeleeTile(tx,ty,npc,moleSize,edgeBlocked)))return true;
  }
  return false;
 }
 const anchors=reachable(bossSpawn,size,moleWalk)
  .filter(([x,y])=>Math.max(Math.abs(x-bx),Math.abs(y-by))>=8&&canApproach(x,y));
 const burrowSpots=[...new Set([[-12,-12],[12,-12],[-12,12],[12,12]]
  .map(([dx,dy])=>nearest(anchors,bx+dx,by+dy)).filter(Boolean))];
 if(!playerSpawn||!burrowSpots.length)throw new Error('The lair export is missing reachable spawn or burrow tiles');
 function heightAt(x,z){
  const north=size-z;
  const left=Math.floor(x),bottom=Math.floor(north);
  const height=(tx,ty)=>data.planes[0][Math.max(0,Math.min(size-1,tx))*size+Math.max(0,Math.min(size-1,ty))][0]/128;
  const u=x-left,v=north-bottom;
  return (height(left,bottom)*(1-u)+height(left+1,bottom)*u)*(1-v)+
   (height(left,bottom+1)*(1-u)+height(left+1,bottom+1)*u)*v;
 }
 return {size,tileBlocked,edgeBlocked,playerSpawn,bossSpawn,burrowSpots,heightAt,flags};
}
