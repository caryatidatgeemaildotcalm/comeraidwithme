// The client follows the rendered player by 1/16 per 20 ms cycle. Use the
// equivalent decay at the browser's frame rate and convert the snap distance to tiles.
const CAMERA_SNAP_DISTANCE = 500 / 128;

export function followPlayer(center, position, elapsedMs) {
 const dx = position.x - center.x, dz = position.z - center.z;
 const blend = Math.max(Math.abs(dx), Math.abs(dz)) > CAMERA_SNAP_DISTANCE
  ? 1 : 1 - (15 / 16) ** (elapsedMs / 20);
 center.x += dx * blend;
 center.z += dz * blend;
}

export function moleFacingYaw(boss, player, currentYaw = 0) {
 // Cache geometry faces negative Z. Use the rendered centers of both actors.
 const dx=boss.x-player.x, dz=boss.z-player.z;
 return dx||dz ? Math.atan2(dx,dz) : currentYaw;
}

// Damp the shortest angular distance in continuous time so turning stays
// smooth and frame-rate independent, including across the +/- PI boundary.
export function smoothAngle(current, target, elapsedMs, response = 12) {
 const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
 const blend = 1 - Math.exp(-response * Math.max(0, elapsedMs) / 1000);
 return current + delta * blend;
}

export function samplePlayerRoute(from, steps, progress) {
 if (!steps.length) return {x:from[0]+.5,z:from[1]+.5,dx:0,dz:0};
 const time = progress * steps.length;
 const segment = Math.min(Math.floor(time),steps.length-1);
 const [x,y] = segment ? steps[segment-1] : from;
 const [tx,ty] = steps[segment];
 const dx = tx-x, dz = ty-y;
 return {x:x+.5+dx*(time-segment),z:y+.5+dz*(time-segment),dx,dz};
}

export const PLAYER_ATTACK_MS = 780;
const TURN_POSE_THRESHOLD = Math.PI / 45;
export const PLAYER_POSES = {idle:0, walk:1, run:2, attack:11};

export function playerPose(distance, progress, turn, attackElapsedMs, attackDuration=PLAYER_ATTACK_MS) {
 if (distance && progress < 1) return distance > 1 ? PLAYER_POSES.run : PLAYER_POSES.walk;
 // The supplied actor clips are unnamed. Use the known walk clip for a standing turn.
 if (Math.abs(turn) >= TURN_POSE_THRESHOLD) return PLAYER_POSES.walk;
 return attackElapsedMs < attackDuration ? PLAYER_POSES.attack : PLAYER_POSES.idle;
}

// A small screen-space floor keeps tiny NPCs clickable when the camera zooms out.
export function padPickBounds(left,top,right,bottom,{minWidth=24,minHeight=28,padding=3}={}){
 const x=(left+right)/2,y=(top+bottom)/2;
 const halfWidth=Math.max(minWidth/2,(right-left)/2+padding);
 const halfHeight=Math.max(minHeight/2,(bottom-top)/2+padding);
 return {x,y,left:x-halfWidth,top:y-halfHeight,right:x+halfWidth,bottom:y+halfHeight};
}

export function pickScreenTarget(targets,x,y){
 let best,nearest=Infinity;
 for(const target of targets){
  if(x<target.left||x>target.right||y<target.top||y>target.bottom)continue;
  const distance=(x-target.x)**2+(y-target.y)**2;
  if(distance<nearest||distance===nearest&&target.depth<best.depth){
   best=target;
   nearest=distance;
  }
 }
 return best;
}

// Keep high-DPI and large windows within a 1080p pixel budget at full quality.
export function arenaPixelRatio(width,height,dpr,quality=1){
 const limit=Math.sqrt((1920*1080)/Math.max(1,width*height));
 return Math.min(dpr,1.5,limit)*quality;
}

export function softwareRenderer(name){
 return /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|warp adapter/i.test(name);
}

// Keep 60 Hz and slower browser callbacks one-to-one. A render deadline is
// only useful when the display is consistently faster than that.
export function createArenaFramePacer(){
 const interval=1000/60;
 let average=interval,deadline=0;
 return (now,delta)=>{
  average=average*.9+Math.min(50,Math.max(1,delta))*.1;
  if(average>=15){
   deadline=now+interval;
   return true;
  }
  if(now+1.25<deadline)return false;
  deadline=Math.max(now-interval,deadline)+interval;
  return true;
 };
}
