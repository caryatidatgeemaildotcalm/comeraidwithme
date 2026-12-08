// Explv TMS layout: z8 tile (0,0) is game square (15,19).
// Approximate surface access coordinates; not arena-instance coordinates.
export const locations={
'Zulrah':[2205,3048],'Vorkath':[2272,4052],'King Black Dragon':[3067,3859],'Corporeal Beast':[3203,3681],'Giant Mole':[2985,3378],'Dagannoth Kings':[2521,3739],'Dagannoth Rex':[2521,3739],'Dagannoth Prime':[2521,3739],'Dagannoth Supreme':[2521,3739],'Barrows':[3565,3306],'Callisto':[3291,3848],"Vet'ion":[3222,3788],'Venenatis':[3321,3794],'Chaos Elemental':[3281,3915],'Scorpia':[3232,3949],'General Graardor':[2882,3765],"K'ril Tsutsaroth":[2882,3765],'Commander Zilyana':[2882,3765],"Kree'arra":[2882,3765],'Nex':[2882,3765],'The Nightmare':[3735,3232],"Phosani's Nightmare":[3735,3232],'Alchemical Hydra':[1311,3807],'Tempoross':[3035,2850],'Wintertodt':[1630,3982],'Kraken':[2280,3611],'Chambers of Xeric':[1245,3560],'Theatre of Blood':[3660,3216],'Tombs of Amascut':[3345,2725],'The Fractured Archive':[3169,3172],'Grotesque Guardians':[3428,3538],'Cerberus':[2884,3397],'Skotizo':[1663,3673],'Sarachnis':[1663,3577],'Kalphite Queen':[3226,3108],'TzTok-Jad':[2857,3167],'TzKal-Zuk':[2857,3167]
};
export function project(x,y,z){const scale=4*2**(z-8);return [(x-960)*scale,-(y-1216)*scale]}
export function mountMap(host,entries,makePin,open){
 const el=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls||''});
 const controls=el('div','ba-map-controls'), viewport=el('div','ba-map'), tiles=el('div','ba-map-layer'), markers=el('div','ba-map-layer'), missing=el('div','ba-map-missing');
 viewport.append(tiles,markers);host.append(controls,viewport,missing);
 let x=2500,y=3380,z=5,frame=0,drag=null;
 const button=(label,action)=>{const b=el('button');b.textContent=label;b.onclick=action;controls.append(b);return b};
 const zoom=(d)=>{z=Math.max(3,Math.min(9,z+d));draw()};
 button('−',()=>zoom(-1));button('+',()=>zoom(1));button('Reset map',()=>{x=2500;y=3380;z=5;draw()});
 const note=el('span');note.textContent='Drag to pan · zoom to separate nearby locations · pins mark approximate access points';controls.append(note);
 const source=el('a');source.href='https://explv.github.io/';source.target='_blank';source.rel='noopener';source.textContent='Map: Explv / Jagex';controls.append(source);
 const groups=new Map(), unknown=[];
 for(const item of entries){const loc=locations[item.name];if(!loc){unknown.push(item);continue} const k=loc.join(',');if(!groups.has(k))groups.set(k,{loc,items:[]});groups.get(k).items.push(item)}
 const namedUnmapped={'Shellbane Gryphon':'Great Conch · north of fairy ring CJQ','Mad Angel':'Ardeaglais, southern Wyrmscraig','Maggot King':'Vampyrium · forest east of Sangvesti'};
 const directory=el('details','ba-map-directory'),heading=el('summary');heading.textContent='Find a boss on the map ('+(entries.length-unknown.length)+' mapped)';directory.append(heading);for(const item of [...entries].sort((a,b)=>a.name.localeCompare(b.name))){const b=el('button');b.textContent=item.name+(locations[item.name]?'':' · '+(namedUnmapped[item.name]||'location unverified'));b.onclick=()=>{if(locations[item.name]){[x,y]=locations[item.name];z=7;draw()}else open(item)};directory.append(b)}missing.append(directory);const details=el('details');const sum=el('summary');sum.textContent=unknown.length+' bosses awaiting location verification';details.append(sum);for(const item of unknown){const b=el('button');b.textContent=item.name;b.onclick=()=>open(item);details.append(b)}missing.append(details);
 const cache=new Map();
 function draw(){
  if(!viewport.isConnected)return;
  const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;
  const [cx,cy]=project(x,y,z),ox=w/2-cx,oy=h/2-cy;
  const native=Math.min(8,z),size=256*2**(z-native),visible=new Set();
  for(let col=Math.floor(-ox/size);col<=Math.floor((w-ox)/size);col++){for(let row=Math.floor((-oy)/size);row<=Math.floor((h-oy)/size);row++){const tms=-row-1;if(col<0||tms<0)continue;const key=[native,col,tms].join('/');visible.add(key);let im=cache.get(key);if(!im){im=el('img','ba-map-tile');im.alt='';im.draggable=false;im.src='https://raw.githubusercontent.com/Explv/osrs_map_tiles/master/0/'+key+'.png';im.onerror=()=>{im.style.visibility='hidden'};cache.set(key,im);tiles.append(im)}Object.assign(im.style,{left:ox+col*size+'px',top:oy+row*size+'px',width:size+'px',height:size+'px'})}}
  for(const [key,im] of cache)if(!visible.has(key)){im.remove();cache.delete(key)}
  markers.replaceChildren();for(const {loc,items} of groups.values()){const [px,py]=project(...loc,z), left=px+ox, top=py+oy;if(left<-60||left>w+60||top<-60||top>h+60)continue;
   const stack=el('div','ba-map-stack');stack.style.left=left+'px';stack.style.top=top+'px';const first=makePin(items[0]);first.onclick=()=>open(items[0]);stack.append(first);
   if(items.length>1){const more=el('button','ba-map-more');more.textContent='+'+(items.length-1);more.title='Other bosses at this entrance';const list=el('div','ba-map-stack-list');list.hidden=true;for(const item of items.slice(1)){const pin=makePin(item);pin.onclick=()=>open(item);list.append(pin)}more.onclick=()=>{list.hidden=!list.hidden};stack.append(more,list)}markers.append(stack)}
 }
 viewport.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;drag={x:e.clientX,y:e.clientY,cx:x,cy:y};viewport.setPointerCapture(e.pointerId)});
 viewport.addEventListener('pointermove',e=>{if(!drag)return;const s=4*2**(z-8);x=drag.cx-(e.clientX-drag.x)/s;y=drag.cy+(e.clientY-drag.y)/s;cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)});
 for(const event of ['pointerup','pointercancel'])viewport.addEventListener(event,()=>{drag=null});
 viewport.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1:-1)},{passive:false});
 const ro=new ResizeObserver(draw);ro.observe(viewport);requestAnimationFrame(draw);return ()=>{ro.disconnect();cancelAnimationFrame(frame)};
}
// Additional surface access anchors (approximate, rather than instance coordinates).
// Underground/other-plane bosses use the relevant surface entry region.
Object.assign(locations,{
 'The Mimic':[1825,3686],'Obor':[3095,3494],'Bryophyta':[3236,3459],
 'Hespori':[1247,3725],'Zalcano':[3298,6055],'Abyssal Sire':[3039,4834],
 'Thermonuclear Smoke Devil':[2404,3069],'The Gauntlet':[3274,6063],'The Corrupted Gauntlet':[3274,6063],
 'Phantom Muspah':[2845,3945],'Artio':[3276,3667],"Calvar'ion":[3186,3660],'Spindel':[3215,3687],
 'Chaos Fanatic':[2979,3845],'Crazy Archaeologist':[2979,3712],'Deranged Archaeologist':[3697,3852],
 'The Whisperer':[3005,3506],'Duke Sucellus':[2845,3945],'The Leviathan':[3165,3161],'Vardorvis':[3600,3015],
 'Scurrius':[3236,3459],'Sol Heredit':[1770,3090],'Moons of Peril':[1440,3110],
 'Araxxor':[3625,3320],'Amoxliatl':[1380,3005],'The Hueycoatl':[1395,3283],
 'Branda the Fire Queen':[3006,3150],'Eldric the Ice King':[3006,3150],'Royal Titans':[3006,3150],
 'Yama':[1455,3670],'Doom of Mokhaiotl':[1405,2885],'Gemstone Crab':[1475,2850],
 'Shellbane Gryphon':[3130,3060],'Brutus':[3255,3270],'Demonic Brutus':[3255,3270],
 'Maggot King':[3665,3075]
});
// Surface connections for isolated-map locations.
locations['Zalcano']=[2285,3245];locations['The Gauntlet']=[2285,3245];locations['The Corrupted Gauntlet']=[2285,3245];locations['Abyssal Sire']=[3103,3564];
// Verified Prifddinas entrance coordinate; remote islands require a newer tile source.
locations.Zalcano=[3274,6055];locations['The Gauntlet']=[3264,6075];locations['The Corrupted Gauntlet']=[3264,6075];
delete locations['Shellbane Gryphon'];
delete locations['Maggot King'];
