// Same tie order as the supplied SDK, with south increasing on the arena's Y axis.
const DIRECTIONS = [[-1,0],[1,0],[0,1],[0,-1],[-1,1],[1,1],[-1,-1],[1,-1]];
const NEAR_RADIUS = 10;
const NEAR_ROUTE_LIMIT = 100;

export function containsTile(origin, width, x, y) {
 return x >= origin.x && x < origin.x + width && y >= origin.y && y < origin.y + width;
}

function axisGap(a, lengthA, b, lengthB) {
 return Math.max(0, b - (a + lengthA - 1), a - (b + lengthB - 1));
}

export function meleeAdjacent(a, sizeA, b, sizeB) {
 return axisGap(a.x, sizeA, b.x, sizeB) + axisGap(a.y, sizeA, b.y, sizeB) === 1;
}

export function canMeleeTile(x,y,npc,width,edgeBlocked){
 if(!meleeAdjacent({x,y},1,npc,width))return false;
 const tx=Math.max(npc.x,Math.min(x,npc.x+width-1));
 const ty=Math.max(npc.y,Math.min(y,npc.y+width-1));
 return !edgeBlocked?.(x,y,tx,ty);
}

export function canMeleeTileWithin(x,y,npc,width,reach,edgeBlocked){
 if(reach<=1)return canMeleeTile(x,y,npc,width,edgeBlocked);
 const tx=Math.max(npc.x,Math.min(x,npc.x+width-1));
 const ty=Math.max(npc.y,Math.min(y,npc.y+width-1));
 let cx=x,cy=y,steps=Math.max(Math.abs(tx-x),Math.abs(ty-y));
 if(!steps||steps>reach)return false;
 for(let i=0;i<steps;i++){
  const nx=cx+Math.sign(tx-cx),ny=cy+Math.sign(ty-cy);
  if(edgeBlocked?.(cx,cy,nx,ny))return false;
  if(nx!==cx&&ny!==cy&&(edgeBlocked?.(cx,cy,nx,cy)||edgeBlocked?.(cx,cy,cx,ny)))return false;
  cx=nx;cy=ny;
 }
 return true;
}

export function footprintCollision(size, width, blocked, edgeBlocked = () => false) {
 function fits(x, y) {
  if (x < 0 || y < 0 || x + width > size || y + width > size) return false;
  for (let tx = x; tx < x + width; tx++) for (let ty = y; ty < y + width; ty++) {
   if (blocked(tx, ty)) return false;
  }
  return true;
 }
 function clearSide(x,y,dx,dy) {
  const edgeX=x+(dx>0?width-1:0),edgeY=y+(dy>0?width-1:0);
  for(let offset=0;offset<width;offset++){
   const fromX=dx?edgeX:x+offset,fromY=dy?edgeY:y+offset;
   if(edgeBlocked(fromX,fromY,fromX+dx,fromY+dy))return false;
  }
  return true;
 }
 return (x,y,dx,dy) => {
  if(!fits(x+dx,y+dy))return false;
  if(!dx||!dy)return (!dx&&!dy)||clearSide(x,y,dx,dy);
  if(!fits(x+dx,y)||!fits(x,y+dy))return false;
  const cornerX=x+(dx>0?width-1:0),cornerY=y+(dy>0?width-1:0);
  return clearSide(x,y,dx,0)&&clearSide(x,y,0,dy)&&
   clearSide(x,y+dy,dx,0)&&clearSide(x+dx,y,0,dy)&&
   !edgeBlocked(cornerX,cornerY,cornerX+dx,cornerY+dy);
 };
}

export function playerRoute(start, goal, size, canStep, near) {
 const startId = start.y * size + start.x;
 const queue = [startId];
 const parents = new Int32Array(size * size).fill(-1);
 const depths = new Uint16Array(size * size);
 parents[startId] = startId;
 let end = -1;
 for (let i = 0; i < queue.length; i++) {
  const id = queue[i], x = id % size, y = Math.floor(id / size);
  if (goal(x,y)) { end = id; break; }
  for (const [dx,dy] of DIRECTIONS) {
   const next=id+dy*size+dx;
   if(parents[next]!==-1||!canStep(x,y,dx,dy))continue;
   parents[next] = id;
   depths[next] = depths[id] + 1;
   queue.push(next);
  }
 }
 if (end === -1 && near) {
  const [tx,ty] = near;
  let score = Infinity, steps = NEAR_ROUTE_LIMIT;
  // Equal candidates use the lowest world X, then the lowest world Y (south).
  for (let x = Math.max(0,tx-NEAR_RADIUS); x <= Math.min(size-1,tx+NEAR_RADIUS); x++) {
   for (let y = Math.min(size-1,ty+NEAR_RADIUS); y >= Math.max(0,ty-NEAR_RADIUS); y--) {
    const id = y*size+x;
    if (parents[id] === -1 || depths[id] >= NEAR_ROUTE_LIMIT) continue;
    const distance = (x-tx)**2 + (y-ty)**2;
    if (distance < score || (distance === score && depths[id] < steps)) {
     end = id;
     score = distance;
     steps = depths[id];
    }
   }
  }
 }
 const path = [];
 for (let id = end; id !== -1 && id !== startId; id = parents[id]) path.push([id%size,Math.floor(id/size)]);
 return path.reverse();
}

function npcMeleeDestination(npc,width,player) {
 // OpenRune's naive destination for a square NPC chasing a 1×1 target.
 // Convert the arena's north-west anchor to a south-west anchor with north-positive Z.
 const sourceZ=1-width-npc.y;
 const dx=npc.x-player.x, dz=sourceZ+player.y;
 const diagonal=dx+dz, anti=dx-dz;
 let x,z;
 if(anti<0&&diagonal<1-width){
  x=-width;
  z=diagonal>=-width?Math.min(diagonal+width,0):anti>-width?-width-anti:0;
 }else if(diagonal>=1-width&&anti<=0){
  x=anti>=-1?Math.min(anti+1,0):diagonal<1?Math.max(diagonal-1,1-width):0;
  z=1;
 }else if(anti>0&&diagonal>1-width){
  x=1;
  z=anti<=1?1-anti:diagonal<1?Math.max(diagonal-1,1-width):0;
 }else{
  x=diagonal>-width?Math.min(diagonal+width,0):anti<width?Math.max(anti-width,1-width):0;
  z=-width;
 }
 return [player.x+x,player.y-z+1-width];
}

export function npcStepAside(npc, direction, canStep) {
 const [dx,dy]=DIRECTIONS[direction];
 return canStep(npc.x,npc.y,dx,dy)?[npc.x+dx,npc.y+dy]:null;
}

export function npcChaseStep(npc, width, player, canStep) {
 if (meleeAdjacent(npc,width,player,1) || containsTile(npc,width,player.x,player.y)) return null;
 const [x,y]=npcMeleeDestination(npc,width,player);
 const dx=Math.sign(x-npc.x), dy=Math.sign(y-npc.y);
 // OpenRune combat movement tries the direct step, then X, then Y.
 if ((dx || dy) && canStep(npc.x,npc.y,dx,dy)) return [npc.x+dx,npc.y+dy];
 if (dx && dy) {
  if (canStep(npc.x,npc.y,dx,0)) return [npc.x+dx,npc.y];
  if (canStep(npc.x,npc.y,0,dy)) return [npc.x,npc.y+dy];
 }
 return null;
}
export function canTravelLine(x,y,tx,ty,canStep){
 const dx=tx-x,dy=ty-y,steps=Math.max(Math.abs(dx),Math.abs(dy));
 const fromX=x,fromY=y;
 for(let i=1;i<=steps;i++){
  const nx=fromX+Math.round(dx*i/steps),ny=fromY+Math.round(dy*i/steps);
  if(!canStep(x,y,nx-x,ny-y))return false;
  x=nx;y=ny;
 }
 return true;
}
