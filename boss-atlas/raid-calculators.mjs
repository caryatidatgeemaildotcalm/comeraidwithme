// Pure estimates; team probability is at least one tradeable unique.
const cap=(v,a,b)=>Math.min(b,Math.max(a,Number.isFinite(+v)?+v:a));
export const raidThemes={toa:'#ed8b38',cox:'#c7d83d',tob:'#e44748',tfa:'#45a987'};
export const bossGlow={
'Alchemical Hydra':'#169e98',
'The Mimic':'#e9bd42','Obor':'#87776a','Bryophyta':'#429b55','Giant Mole':'#ff8fbd','Tempoross':'#579fa9','Wintertodt':'#f08e32','Barrows':'#e83bc8','Dagannoth Kings':'#5684b9','Sarachnis':'#ffffff','Kalphite Queen':'#a4b44d','Hespori':'#43b640','Skotizo':'#9754df','Zalcano':'#f53b4a','King Black Dragon':'#ff8c35','Kraken':'#8dd4ff','Abyssal Sire':'#a3b34f','Cerberus':'#ec3248','The Gauntlet':'#44e3ed','Zulrah':'#159f94','Vorkath':'#79c9ff','General Graardor':'#cbb58c',"K'ril Tsutsaroth":'#e33a38','Commander Zilyana':'#e8c752',"Kree'arra":'#99a9bc','The Nightmare':'#43c9c4',"Phosani's Nightmare":'#cc4672','The Corrupted Gauntlet':'#e64040','Corporeal Beast':'#cbbd9c','Artio':'#936545','Callisto':'#a55140',"Calvar'ion":'#9d54df',"Vet'ion":'#ffb82d','Chaos Elemental':'#a252e8','Spindel':'#ffffff','Venenatis':'#e33743','Chaos Fanatic':'#a45ce9','Crazy Archaeologist':'#42bde8','Deranged Archaeologist':'#9d5540','Scorpia':'#510d1c','TzTok-Jad':'#a7192b','TzKal-Zuk':'#d43c1e','The Whisperer':'#7960ac','Duke Sucellus':['#90d8ff','#91c944'],'The Leviathan':'#505765','Vardorvis':'#b21d36','Sol Heredit':'#ffe86b','Moons of Peril':'#e83b43','Araxxor':'#3c8d78','Amoxliatl':'#a2dfff','The Hueycoatl':'#639d83','Branda the Fire Queen':'#ff8b31','Eldric the Ice King':'#9edfff','Royal Titans':['#9ddfff','#ff8b31'],'Yama':['#ff8b31','#59308c'],'Doom of Mokhaiotl':'#ed3448','Shellbane Gryphon':'#ffffff','Demonic Brutus':'#97172b','Maggot King':'#a6b829'};
export const raidCalcSources={toa:'Chest (Tombs of Amascut)',cox:'Ancient chest',tob:'Monumental chest',tfa:'Chest (The Fractured Archive)'};
export function raidOdds(id,config={}){
 const n=Math.round(cap(config.team??(id==='cox'?3:4),1,id==='cox'?100:id==='tob'?5:8));
 let team=0,personal=0,points=0,detail='',mode='',expected=0;
 if(id==='toa'){
  const level=Math.round(cap(config.level??300,0,600)/5)*5;
  const scaled=level<=310?level:level<=430?310+(level-310)/3:350+(level-430)/6;
  // Calibrated to about 20k effective reward points at 300 solo. Team HP scaling is an estimate.
  points=Math.round(Math.min(59000*n,9090.91*(1+.004*level)*Math.pow(n,.90)));
  const eligible=level<50?1/50:level<150?(14+10/50)/24:1;
  team=Math.min(.55,points/(100*(10500-20*scaled)))*eligible;
  personal=team/n;mode=level<150?'Entry':level<300?'Normal':'Expert';
  detail=mode+' · ~'+points.toLocaleString()+' team points · deathless, typical path estimate';
 }else if(id==='cox'){
  const cm=!!config.cm,layout=cm?'Full':(['Normal','Large','Full'].includes(config.layout)?config.layout:'Normal');
  const rooms={Normal:5,Large:8,Full:11}[layout];
  // Normal solo baseline: 30k, comprising Olm/support ~18k and 5 rooms ~2.4k each.
  const raw=(18000+2400*rooms)*n*(cm?1.3:1);
  points=Math.round(Math.max(0,raw-.5*.4*(raw/n)*.5)+(cm?5000*n:0));
  let remaining=points,none=1,noPersonal=1;for(let i=0;i<6&&remaining>0;i++){const p=Math.min(570000,remaining)/867600;none*=1-p;noPersonal*=1-p/n;expected+=p;remaining-=570000;}
  team=1-none;personal=1-noPersonal;detail=layout+' · ~'+points.toLocaleString()+' points · 0.5 team deaths, mid-raid'+(cm?', timed CM assumed':'');
 }else if(id==='tob'){
  const max=18*n+14;team=(1/(config.hard?7.7:9.1))*(max-2)/max;personal=team/n;detail='Equal MVP share · 0.5 total team deaths · no skipped rooms';
 }else if(id==='tfa'){
  const denominators=[0,16,17,12.5,10.5,9.5,8.5,8,7.5];team=1/denominators[n];personal=team/n;detail='Equal contribution · deathless · November 18 rates';
 }
 return {team,personal,points,detail,mode,expected:expected||team,teamSize:n};
}
