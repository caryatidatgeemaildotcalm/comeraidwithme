export const DESKTOP_TABS=[
 ['combat','combat','Combat Options'],['','stats','Stats'],['','quests','Quests'],
 ['inventory','inventory','Inventory'],['equipment','equipment','Worn Equipment'],
 ['prayer','prayer','Prayers'],['magic','standard_spellbook','Spellbook'],
 ['','empty',''],['','friends','Friends'],['','account','Account'],['','clanchat','Clan Chat'],
 ['settings','settings','Settings'],['','emotes','Emotes'],['','music','Music'],
];
export const MOBILE_TABS=[0,5,6,12,10,8,9,3,4,1,2,13,11,7];

export function arenaLayout(width,height,requestedScale,mobile){
 const mapScale=Math.min(Math.min(1,height/500)*requestedScale,Math.max(1,width-120)/210);
 const mapHeight=180*mapScale;
 const remainingHeight=Math.max(1,height-mapHeight);
 const maximum=requestedScale*(mobile&&width>600?1.1:1);
 const widthLimit=mobile?Math.max(1,width-30)/253:width/231;
 const tabScale=Math.min(maximum,remainingHeight/(mobile?252:323),widthLimit);
 const panelScale=tabScale*.915;
 const railTop=170*mapScale+(height-170*mapScale-252*tabScale)/2;
 const tabPositions=Array.from({length:14},(_,index)=>{
  if(mobile)return[
   index<7?15:width-15-33*tabScale,
   railTop+index%7*36*tabScale,
  ];
  return[width-231*tabScale+index%7*33*tabScale,height-72*tabScale+Math.floor(index/7)*36*tabScale];
 });
 return {
  mapScale,tabScale,panelScale,tabPositions,
  panelTop:mobile?railTop:height-323*tabScale,
  panelLeft:mobile?15+33*tabScale:width-188*tabScale,
  panelRight:mobile?width-15-33*tabScale-204*panelScale:width-188*tabScale,
 };
}
