// Cache region Y increases north. Loc angles are west, north, east, south.
const CARDINAL = [[-1,0],[0,1],[1,0],[0,-1]];
const DIAGONAL = [[-1,1],[1,1],[1,-1],[-1,-1]];
const WALL_DIAGONAL = 9;
const GROUND_DECOR = 22;

export function placementWallEdges(x,y,shape,rotation) {
 if (shape>3) return [];
 const directions = shape===1||shape===3 ? [DIAGONAL[rotation]] :
  shape===2 ? [CARDINAL[rotation],CARDINAL[(rotation+1)%4]] : [CARDINAL[rotation]];
 return directions.map(([dx,dy])=>[x,y,x+dx,y+dy]);
}

export function compileRegionCollision(data,level) {
 const {size,planes}=data;
 const tileKey=(x,y)=>y*size+x;
 const bridged=(x,y)=>(planes[1][x*size+y][5]&2)!==0;
 const terrainTiles=new Set(), objectTiles=new Set(), wallKeys=new Set(), walls=[], placements=[];
 for(let x=0;x<size;x++)for(let y=0;y<size;y++){
  const source=level+Number(bridged(x,y));
  if((planes[source]?.[x*size+y]?.[5]&1)!==0)terrainTiles.add(tileKey(x,y));
 }
 function wallKey(x,y,tx,ty){
  const a=`${x},${y}`,b=`${tx},${ty}`;
  return a<b?`${a}|${b}`:`${b}|${a}`;
 }
 for(const [id,x,y,plane,shape,rotation] of data.locations??[]){
  if(plane-Number(bridged(x,y))!==level)continue;
  const type=data.objects[id];
  const [width,length]=rotation%2?[type.length,type.width]:[type.width,type.length];
  const edges=placementWallEdges(x,y,shape,rotation);
  placements.push({id,x,y,width,length,edges});
  const blocksArea=shape===GROUND_DECOR?type.blockWalk===1:type.blockWalk!==0&&shape>=WALL_DIAGONAL;
  if(blocksArea){
   const w=shape===GROUND_DECOR?1:width;
   const l=shape===GROUND_DECOR?1:length;
   for(let tx=x;tx<Math.min(x+w,size);tx++)for(let ty=y;ty<Math.min(y+l,size);ty++)objectTiles.add(tileKey(tx,ty));
  }
  if(type.blockWalk!==0)for(const edge of edges){
   const key=wallKey(...edge);
   if(wallKeys.has(key))continue;
   wallKeys.add(key);
   walls.push(edge);
  }
 }
 return {terrainTiles,objectTiles,walls,placements,
  tileBlocked:(x,y)=>x>=0&&y>=0&&x<size&&y<size&&(terrainTiles.has(tileKey(x,y))||objectTiles.has(tileKey(x,y))),
  edgeBlocked:(x,y,tx,ty)=>wallKeys.has(wallKey(x,y,tx,ty))};
}
