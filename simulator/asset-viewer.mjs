import {modelCorners,smoothModelNormals} from './model-normals.mjs';
import * as THREE from './vendor/three/build/three.module.js';
import {buildRegionMarkers,buildTerrainGeometry,validateTerrain} from './terrain-mesh.mjs';
import {compileRegionCollision} from './region-collision.mjs';
const $=id=>document.getElementById(id), canvas=$('view');
async function main(){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,forceWebGL:new URLSearchParams(location.search).has('webgl')});
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x171b20);const camera=new THREE.PerspectiveCamera(40,1,.01,100);scene.add(new THREE.HemisphereLight(0xffffff,0x75634e,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);
 const root=new THREE.Group();scene.add(root);const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});let data,angle=.7,pitch=.35,dist=4,drag=null;
 const markerMaterial=new THREE.LineBasicMaterial({vertexColors:true});
 function clearPreview(){
  for(const mesh of [...root.children]){root.remove(mesh);mesh.geometry.dispose();}
 }
 function framePreview(){
  root.scale.setScalar(1);
  root.position.set(0,0,0);
  root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(root);
  const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
  const scale=2/Math.max(size.x,size.y,size.z,1);
  root.scale.setScalar(scale);
  root.position.copy(center.multiplyScalar(-scale));
 }
 function build(){
  clearPreview();
  if(data.format==='crwm-terrain-v1'){
   const plane=Number($('plane').value);
   const {geometry,painted}=buildTerrainGeometry(data,plane);
   const [x,y]=data.region;
   const showObjects=$('placements').checked,showCollision=$('collision').checked;
   if(painted){
    root.add(new THREE.Mesh(geometry,mat));
   }else geometry.dispose();
   $('counts').textContent=painted?`Region ${x}, ${y} · Plane ${plane} · ${painted} painted tiles`:`Region ${x}, ${y} · Plane ${plane} · No painted tiles`;
   if(showObjects||showCollision){
    const flags=compileRegionCollision(data,plane);
    const markers=buildRegionMarkers(data,plane,flags,showObjects,showCollision);
    if(markers.attributes.position.count)root.add(new THREE.LineSegments(markers,markerMaterial));
    else markers.dispose();
    if(showObjects)$('counts').textContent+=` · ${flags.placements.length} objects`;
    if(showCollision){
     const blocked=new Set([...flags.terrainTiles,...flags.objectTiles]).size;
     $('counts').textContent+=` · ${blocked} blocked tiles · ${flags.walls.length} wall edges`;
    }
   }
   if(root.children.length)framePreview();
   return;
  }
  const selected=$('model').value;let nv=0,nf=0;for(const m of data.models){if(selected!=='all'&&String(m.id)!==selected)continue;const pos=[],colors=[];nv+=m.vertices.length;nf+=m.faces.length;for(const f of m.faces){const h=f[3],c=new THREE.Color().setHSL(((h>>10)+.5)/64,(((h>>7)&7)+.5)/8,(h&127)/127,THREE.SRGBColorSpace);for(const i of [f[0],f[2],f[1]]){const v=m.vertices[i];pos.push(v[0],-v[1],v[2]);colors.push(c.r,c.g,c.b);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));smoothModelNormals(g,modelCorners(m),m.vertices.length)();root.add(new THREE.Mesh(g,mat));}framePreview();$('counts').textContent=`${nv} source vertices · ${nf} triangles`;}
 function load(d){
  const terrain=d?.format==='crwm-terrain-v1';
  if(terrain)validateTerrain(d);
  else if(!Array.isArray(d?.models)||!d.models.length)throw Error('Expected a mesh or terrain export');
  data=d;
  $('componentControl').hidden=terrain;
  $('planeControl').hidden=!terrain;
  $('placementControl').hidden=!terrain||!data.locations;
  $('collisionControl').hidden=!terrain;
  $('placements').checked=terrain&&!!data.locations;
  $('collision').checked=false;
  $('meshNote').hidden=terrain;
  $('terrainNote').hidden=!terrain;
  if(terrain){
   $('plane').value='0';
   pitch=.85;
   dist=4;
  }else $('model').replaceChildren(new Option('All components','all'),...d.models.map(m=>new Option(`Model ${m.id}`,m.id)));
  build();
 }
 const res=await fetch('./assets/mole.json');if(!res.ok)throw Error('Missing bundled mesh');const bundled=await res.json();load(bundled);for(const id of ['model','plane','placements','collision'])$(id).onchange=build;$('bundled').onclick=()=>{load(bundled);$('file').value='';$('status').textContent='Bundled Giant Mole mesh';};$('wire').onchange=()=>mat.wireframe=$('wire').checked;$('file').onchange=async()=>{try{const file=$('file').files[0];if(!file)return;load(JSON.parse(await file.text()));$('status').textContent=file.name;}catch(e){$('status').textContent=e.message;}};
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};canvas.onpointermove=e=>{if(drag){angle-=(e.clientX-drag[0])*.01;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-drag[1])*.01));drag=[e.clientX,e.clientY];}};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;canvas.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(2,Math.min(12,dist+e.deltaY*.005));},{passive:false});
 let frames=0,start=performance.now(),w=0,h=0,last=0;$('status').textContent='WebGL 2';function frame(now){requestAnimationFrame(frame);if(now-last<1000/60-1)return;last=now;const r=canvas.getBoundingClientRect();if(w!==r.width||h!==r.height){w=r.width;h=r.height;renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}camera.position.set(dist*Math.cos(pitch)*Math.sin(angle),dist*Math.sin(pitch),dist*Math.cos(pitch)*Math.cos(angle));camera.lookAt(0,0,0);renderer.render(scene,camera);frames++;if(now-start>=1000){$('fps').textContent=`${(frames*1000/(now-start)).toFixed(1)} FPS · ${((now-start)/frames).toFixed(1)} ms/frame`;frames=0;start=now;}}requestAnimationFrame(frame);
}main().catch(e=>$('status').textContent=`Startup failed: ${e.message}. Check browser console.`);
