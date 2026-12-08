// Direct encounter unlocks only. Quest prerequisites are intentionally not expanded.
// Each row is [label, optional Wiki page]. Empty list means no special unlock.
const quest=(name,page=name)=>[name,page];
const slayer=(level,task)=>[[level+' Slayer','Slayer'],[task,'Slayer task']];
const wild=(tier,boss)=>[[tier+' Wilderness Diary OR '+boss+' boss Slayer task','Wilderness Diary']];
const gwd=(skill)=>[['Troll Stronghold (defeat Dad) OR Easy Combat Achievements','God Wars Dungeon'],['60 Strength or Agility for dungeon access','God Wars Dungeon'],[skill],['Faction kill count or ecumenical key','God Wars Dungeon']];
const dt2=()=>[quest('Desert Treasure II – The Fallen Empire','Desert Treasure II - The Fallen Empire')];
const varlamore=()=>[quest('Children of the Sun')];
export const bossRequirements={
 'The Mimic':[['Enable Mimic encounters at Watson’s house','The Mimic'],['Mimic casket from an elite or master clue','Mimic']],
 'Obor':[['Giant key (per attempt)','Giant key']],
 'Bryophyta':[['Mossy key (per attempt)','Mossy key']],
 'Giant Mole':[],
 'Grotesque Guardians':[...slayer(75,'Gargoyle or Grotesque Guardians task'),['Brittle key (one-time rooftop unlock)','Brittle key'],quest('Priest in Peril')],
 'Tempoross':[['35 Fishing','Fishing']],
 'Wintertodt':[['50 Firemaking','Firemaking']],
 'Barrows':[quest('Priest in Peril')],
 'Dagannoth Kings':[],
 'Sarachnis':[],
 'Kalphite Queen':[],
 'Hespori':[['65 Farming (boostable)','Farming'],['Grown Hespori seed','Hespori seed']],
 'Skotizo':[['Dark totem (per attempt)','Dark totem']],
 'Zalcano':[quest('Song of the Elves')],
 'King Black Dragon':[],
 'Kraken':slayer(87,'Cave kraken or Kraken task'),
 'Abyssal Sire':slayer(85,'Abyssal demon or Abyssal Sire task'),
 'Thermonuclear Smoke Devil':slayer(93,'Smoke devil or Thermonuclear Smoke Devil task'),
 'The Gauntlet':[quest('Song of the Elves')],
 'The Corrupted Gauntlet':[quest('Song of the Elves'),['One regular Gauntlet completion','The Gauntlet']],
 'Zulrah':[['Regicide progressed to Port Tyras','Regicide']],
 'Cerberus':slayer(91,'Hellhound or Cerberus task'),
 'Vorkath':[quest('Dragon Slayer II')],
 'General Graardor':gwd('70 Strength'),
 "K'ril Tsutsaroth":gwd('70 Hitpoints'),
 'Commander Zilyana':gwd('70 Agility'),
 "Kree'arra":gwd('70 Ranged'),
 'The Nightmare':[quest('Priest in Peril')],
 "Phosani's Nightmare":[quest('Priest in Peril')],
 'Corporeal Beast':[],
 'Alchemical Hydra':slayer(95,'Hydra or Alchemical Hydra task'),
 'Nex':[quest('The Frozen Door (miniquest)','The Frozen Door'),['Ancient essence kill count or ecumenical key (or other eligible bypass)','Nex']],
 'Phantom Muspah':[quest('Secrets of the North')],
 'Chaos Elemental':[],
 'Artio':wild('Hard','Callisto'),
 'Callisto':wild('Medium','Callisto'),
 "Calvar'ion":wild('Hard',"Vet'ion"),
 "Vet'ion":wild('Medium',"Vet'ion"),
 'Spindel':wild('Hard','Venenatis'),
 'Venenatis':wild('Medium','Venenatis'),
 'Chaos Fanatic':[],
 'Crazy Archaeologist':[],
 'Deranged Archaeologist':[quest('Bone Voyage')],
 'Scorpia':[],
 'TzTok-Jad':[],
 'TzKal-Zuk':[['Sacrifice a Fire cape once to unlock the Inferno','Inferno']],
 'The Whisperer':dt2(),
 'Duke Sucellus':dt2(),
 'The Leviathan':dt2(),
 'Vardorvis':dt2(),
 'Scurrius':[],
 'Sol Heredit':varlamore(),
 'Moons of Peril':[quest('Perilous Moons')],
 'Araxxor':slayer(92,'Araxyte or Araxxor task'),
 'Amoxliatl':[quest('The Heart of Darkness')],
 'The Hueycoatl':varlamore(),
 'Branda the Fire Queen':[],
 'Eldric the Ice King':[],
 'Royal Titans':[],
 'Yama':[quest('A Kingdom Divided'),['Accept the initial pact with Yama','Yama']],
 'Doom of Mokhaiotl':[quest('The Final Dawn')],
 'Gemstone Crab':varlamore(),
 'Shellbane Gryphon':[...slayer(51,'Gryphon or Shellbane gryphon task'),quest('Troubled Tortugans'),['60 Combat for gryphon Slayer assignment','Shellbane gryphon']],
 'Brutus':[quest('The Ides of Milk')],
 'Demonic Brutus':[quest('The Ides of Milk'),...dt2(),['Abyssal potato (per attempt)','Abyssal potato']],
 'Maggot King':[quest('The Blood Moon Rises')],
 'Mad Angel':[quest('Fallen From Grace')],
 'Tombs of Amascut':[quest('Beneath Cursed Sands')],
 'Chambers of Xeric':[],
 'Theatre of Blood':[quest('Priest in Peril')],
 'The Fractured Archive':[quest('Start The Fractured Archive miniquest','The Fractured Archive (miniquest)'),['110 Combat','The Fractured Archive (miniquest)']]
};
// Explicit inheritance keeps encounters consistent with their shared unlock.
export function requirementsFor(name,parent=null){
 if(Object.hasOwn(bossRequirements,name))return bossRequirements[name];
 if(parent&&Object.hasOwn(bossRequirements,parent))return bossRequirements[parent];
 return null;
}
