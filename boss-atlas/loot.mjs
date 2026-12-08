// Rates are chance per team completion, not personal chance. Reference: raid reward chests.
export const raidWeights={
 cox:{'Dexterous prayer scroll':14,'Arcane prayer scroll':14,'Twisted buckler':4,'Dragon hunter crossbow':4,"Dinh's bulwark":3,'Ancestral hat':4,'Ancestral robe top':4,'Ancestral robe bottom':4,'Dragon claws':3,'Elder maul':2,'Kodai insignia':2,'Twisted bow':2},
 tob:{'Avernic defender hilt':8,'Ghrazi rapier':2,'Sanguinesti staff':2,'Justiciar faceguard':2,'Justiciar chestguard':2,'Justiciar legguards':2,'Scythe of Vitur':1},
 tfa:{'Rondache':5,"Zorya's tome":4,'Horn of Bran':3,'Ascension crossbows':2,'Obligator':1},
 toa:{"Osmumten's fang":70,'Lightbearer':70,"Elidinis' ward":30,'Masori mask':20,'Masori body':20,'Masori chaps':20,"Tumeken's shadow":10}
};
export const fraction=p=>p>0?'1/'+(1/p).toLocaleString('en-US',{maximumFractionDigits:2}):'Not obtainable at this setting';
export function uniqueRate(id,name,odds,config){
 let w={...raidWeights[id]};if(!w[name])return null;
 if(id==='cox'&&config.cm){w['Dexterous prayer scroll']=12;w['Arcane prayer scroll']=12}
 if(id==='tob'&&config.hard)w['Avernic defender hilt']=7; // current Monumental chest table: 18 total, not 16
 if(id==='toa'){
  const level=Number(config.level),step=Math.min(500,Math.max(300,level));const anchors=[[300,70,70],[350,60,60],[400,40,50],[450,40,40],[500,30,35]];
  for(let i=1;i<anchors.length;i++)if(step<=anchors[i][0]){const a=anchors[i-1],b=anchors[i],t=(step-a[0])/(b[0]-a[0]);w["Osmumten's fang"]=Math.round(a[1]+t*(b[1]-a[1]));w.Lightbearer=Math.round(a[2]+t*(b[2]-a[2]));break}
  // raidOdds already applies total eligibility; normalize individual effective weights to it.
  for(const k of Object.keys(w))if(level<50||(level<150&&!["Osmumten's fang",'Lightbearer'].includes(k)))w[k]/=50;
 }
 const total=Object.values(w).reduce((a,b)=>a+b,0);return odds.team*w[name]/total;
}
export const specialLootRates={"Jewel of Amascut": "1/50–1/16.7", "Jewel of the Sun": "1/50–1/16.7", "Breach of the Scarab": "1/50–1/16.7", "Eye of the Corruptor": "1/50–1/16.7", "Sanguine dust": "1/275 Hard Mode Only", "Metamorphic dust": "1/400 Challenge Mode Only", "Twisted ancestral colour kit": "1/75 Challenge Mode", "Orion": "1/750", "Archivist's folio (inert)": "1/15", "Fragment of whispering wind": "1/14 any fragment; duplicate protection", "Fragment of deep water": "1/14 any fragment; duplicate protection", "Fragment of living earth": "1/14 any fragment; duplicate protection", "Fragment of burning fire": "1/14 any fragment; duplicate protection", "Torn prayer scroll": "2 × 1/33 per chest", "Holy ornament kit": "1/100 Hard Mode", "Sanguine ornament kit": "1/100 Hard Mode"};
export const petUnlocks={toa:['Ancient remnant','Remnant of Ba-Ba','Remnant of Kephri','Remnant of Zebak','Remnant of Akkha'],cox:['Metamorphic dust'],tob:['Sanguine dust'],tfa:[]};
export const petUnlockRate=(id,name)=>id==='toa'?'Deathless Level 450+ with all invocations for respective boss.':specialLootRates[name];
export const bossLoot={
 "The Mimic": [
  [
    "Ring of 3rd Age",
    "Elite: 6/250 first attempt; 6/264 retry. Master: 6/228 first attempt; 6/240 retry."
  ],
  [
    "3rd Age full helmet",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age platebody",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age platelegs",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age plateskirt",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age kiteshield",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age range coif",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age range top",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age range legs",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age vambraces",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age mage hat",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age robe top",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age robe",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age amulet",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age longsword",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age bow",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age wand",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age cloak",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age druidic robe top",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age druidic robe bottoms",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age druidic cloak",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age druidic staff",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age pickaxe",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ],
  [
    "3rd Age axe",
    "Elite: 1/5,750 first attempt; 1/6,072 retry. Master: 1/5,244 first attempt; 1/5,520 retry."
  ]
],
 "Obor": [
  [
   "Hill giant club",
   "1/118"
  ]
 ],
 "Bryophyta": [
  [
   "Bryophyta's essence",
   "1/118"
  ]
 ],
 "Giant Mole": [
  [
   "Baby Mole",
   "1/3,000",
   "gold"
  ]
 ],
 "Grotesque Guardians": [
  [
   "Granite hammer",
   "1/750"
  ],
  [
   "Granite ring",
   "1/500"
  ],
  [
   "Granite gloves",
   "1/500"
  ],
  [
   "Black tourmaline core",
   "1/1,000"
  ],
  [
   "Jar of stone",
   "1/5,000"
  ],
  [
   "Noon",
   "1/3,000",
   "gold"
  ]
 ],
 "Tempoross": [
  [
   "Fish barrel",
   "1/400"
  ],
  [
   "Tackle box",
   "1/400"
  ],
  [
   "Tome of water (empty)",
   "1/1,600"
  ],
  [
   "Big harpoonfish",
   "1/1,600",
   "gold"
  ],
  [
   "Tiny tempor",
   "1/8,000",
   "gold"
  ],
  [
   "Dragon harpoon",
   "1/8,000"
  ]
 ],
 "Wintertodt": [
  [
   "Tome of fire (empty)",
   "1/1,000"
  ],
  [
   "Dragon axe",
   "1/10,000"
  ],
  [
   "Phoenix",
   "1/5,000",
   "gold"
  ],
  [
   "Bruma torch",
   "1/150",
   "gold"
  ],
  [
   "Warm gloves",
   "1/150",
   "gold"
  ],
  [
   "Pyromancer hood",
   "1/150",
   "gold"
  ],
  [
   "Pyromancer garb",
   "1/150",
   "gold"
  ],
  [
   "Pyromancer robe",
   "1/150",
   "gold"
  ],
  [
   "Pyromancer boots",
   "1/150",
   "gold"
  ]
 ],
 "Sarachnis": [
  [
   "Sarachnis cudgel",
   "1/384"
  ],
  [
   "Sraracha",
   "1/3,000",
   "gold"
  ],
  [
   "Jar of eyes",
   "1/2,000"
  ]
 ],
 "Kalphite Queen": [
  [
   "Dragon chainbody",
   "1/128"
  ],
  [
   "Dragon pickaxe",
   "1/400"
  ],
  [
   "Kq head",
   "1/128",
   "gold"
  ],
  [
   "Kalphite princess",
   "1/3,000",
   "gold"
  ],
  [
   "Jar of sand",
   "1/2,000"
  ]
 ],
 "Hespori": [
  [
   "Bottomless compost bucket",
   "1/35"
  ],
  [
   "White lily seed",
   "1/16"
  ],
  ["Attas seed", "1/3 per kill (1–2 seeds)", "gold"],
  ["Iasor seed", "1/3 per kill (1–2 seeds)", "gold"],
  ["Kronos seed", "1/3 per kill (1–2 seeds)", "gold"]
 ],
 "Skotizo": [
  [
   "Dark claw",
   "1/25",
   "gold"
  ],
  [
   "Jar of darkness",
   "1/200"
  ],
  [
   "Skotos",
   "1/65",
   "gold"
  ],
  [
   "Uncut onyx",
   "1/1,000"
  ]
 ],
 "Zalcano": [
  [
   "Crystal tool seed",
   "39/8,000 base; contribution dependent"
  ],
  [
   "Zalcano shard",
   "1/750–1/1,500"
  ],
  [
   "Smolcano",
   "1/2,250 base; contribution dependent",
   "gold"
  ]
 ],
 "King Black Dragon": [
  [
   "Draconic visage",
   "1/5,000"
  ],
  [
   "Dragon pickaxe",
   "1/1,000"
  ],
  [
   "Kbd heads",
   "1/128",
   "gold"
  ],
  [
   "Prince black dragon",
   "1/3,000",
   "gold"
  ]
 ],
 "Kraken": [
  [
   "Trident of the seas (full)",
   "1/200"
  ],
  [
   "Kraken tentacle",
   "1/400"
  ],
  [
   "Jar of dirt",
   "1/1,000"
  ],
  [
   "Pet kraken",
   "1/3,000",
   "gold"
  ]
 ],
 "Abyssal Sire": [
  [
   "Unsired",
   "1/100",
   "gold"
  ],
  [
   "Abyssal bludgeon",
   "Each sequential component 1/206 per kill (1/198 after orphan)"
  ],
  [
   "Abyssal dagger",
   "1/492 per kill (1/473 after orphan)"
  ],
  [
   "Abyssal orphan",
   "1/2,560 per kill",
   "gold"
  ],
  [
   "Jar of miasma",
   "1/984 per kill (1/946 after orphan)"
  ]
 ],
 "Thermonuclear Smoke Devil": [
  [
   "Occult necklace",
   "1/350"
  ],
  [
   "Smoke battlestaff",
   "1/512"
  ],
  [
   "Pet smoke devil",
   "1/3,000",
   "gold"
  ],
  [
   "Jar of smoke",
   "1/2,000"
  ]
 ],
 "The Gauntlet": [
  [
   "Enhanced crystal weapon seed",
   "1/2,000"
  ],
  [
   "Crystal armour seed",
   "1/120"
  ],
  [
   "Crystal weapon seed",
   "1/120"
  ],
  [
   "Youngllef",
   "1/2,000",
   "gold"
  ]
 ],
 "The Corrupted Gauntlet": [
  [
   "Enhanced crystal weapon seed",
   "1/400"
  ],
  [
   "Crystal armour seed",
   "1/50"
  ],
  [
   "Crystal weapon seed",
   "1/50"
  ],
  [
   "Youngllef",
   "1/800",
   "gold"
  ]
 ],
 "Zulrah": [
  [
   "Tanzanite fang",
   "1/1,024"
  ],
  [
   "Magic fang",
   "1/1,024"
  ],
  [
   "Serpentine visage",
   "1/1,024"
  ],
  [
   "Uncut onyx",
   "1/1,024"
  ],
  [
   "Pet Snakeling",
   "1/4,000",
   "gold"
  ],
  [
   "Tanzanite mutagen",
   "1/6,553.6",
   "gold"
  ],
  [
   "Magma mutagen",
   "1/6,553.6",
   "gold"
  ],
  [
   "Jar of swamp",
   "1/3,000"
  ]
 ],
 "Cerberus": [
  [
   "Primordial crystal",
   "1/512"
  ],
  [
   "Pegasian crystal",
   "1/512"
  ],
  [
   "Eternal crystal",
   "1/512"
  ],
  [
   "Smouldering stone",
   "1/512"
  ],
  [
   "Hellpuppy",
   "1/3,000",
   "gold"
  ],
  [
   "Jar of souls",
   "1/2,000"
  ]
 ],
 "Vorkath": [
  [
   "Dragonbone necklace",
   "1/1,000"
  ],
  [
   "Draconic visage",
   "1/5,000"
  ],
  [
   "Skeletal visage",
   "1/5,000"
  ],
  [
   "Vorkath head",
   "1/50; guaranteed at 50 KC",
   "gold"
  ],
  [
   "Vorki",
   "1/3,000",
   "gold"
  ],
  [
   "Jar of decay",
   "1/3,000"
  ]
 ],
 "General Graardor": [
  [
   "Bandos chestplate",
   "1/381"
  ],
  [
   "Bandos tassets",
   "1/381"
  ],
  [
   "Bandos boots",
   "1/381"
  ],
  [
   "Bandos hilt",
   "1/508"
  ],
  [
   "Pet general graardor",
   "1/5,000",
   "gold"
  ]
 ],
 "K'ril Tsutsaroth": [
  [
   "Zamorakian spear",
   "1/127"
  ],
  [
   "Staff of the dead",
   "1/508"
  ],
  [
   "Zamorak hilt",
   "1/508"
  ],
  [
   "Steam battlestaff",
   "1/127"
  ],
  [
   "Pet k'ril tsutsaroth",
   "1/5,000",
   "gold"
  ]
 ],
 "Commander Zilyana": [
  [
   "Armadyl crossbow",
   "1/508"
  ],
  [
   "Saradomin hilt",
   "1/508"
  ],
  [
   "Saradomin sword",
   "1/127"
  ],
  [
   "Saradomin light",
   "1/254"
  ],
  [
   "Pet zilyana",
   "1/5,000",
   "gold"
  ]
 ],
 "Kree'arra": [
  [
   "Armadyl helmet",
   "1/381"
  ],
  [
   "Armadyl chestplate",
   "1/381"
  ],
  [
   "Armadyl chainskirt",
   "1/381"
  ],
  [
   "Armadyl hilt",
   "1/508"
  ],
  [
   "Pet kree'arra",
   "1/5,000",
   "gold"
  ]
 ],
 "The Nightmare": [
  [
   "Inquisitor’s mace",
   "1/750–1/428.7 team"
  ],
  [
   "Inquisitor's great helm",
   "1/420–1/240.1 team"
  ],
  [
   "Inquisitor's hauberk",
   "1/420–1/240.1 team"
  ],
  [
   "Inquisitor's plateskirt",
   "1/420–1/240.1 team"
  ],
  [
   "Nightmare staff",
   "1/300–1/171.5 team"
  ],
  [
   "Eldritch orb",
   "1/960–1/548.7 team"
  ],
  [
   "Harmonised orb",
   "1/960–1/548.7 team"
  ],
  [
   "Volatile orb",
   "1/960–1/548.7 team"
  ],
  [
   "Little nightmare",
   "1/800–1/4,000 according to team size",
   "gold"
  ]
 ],
 "Corporeal Beast": [
  [
   "Spirit shield",
   "1/64"
  ],
  [
   "Holy elixir",
   "1/171"
  ],
  [
   "Arcane sigil",
   "1/1,365"
  ],
  [
   "Spectral sigil",
   "1/1,365"
  ],
  [
   "Elysian sigil",
   "1/4,095"
  ],
  [
   "Pet dark core",
   "1/5,000",
   "gold"
  ]
 ],
 "Alchemical Hydra": [
  [
   "Hydra leather",
   "1/512"
  ],
  [
   "Hydra's claw",
   "1/1,001"
  ],
  [
   "Hydra's eye",
   "1/181"
  ],
  [
   "Hydra's fang",
   "1/181"
  ],
  [
   "Hydra's heart",
   "1/181"
  ],
  [
   "Ikkle hydra",
   "1/3,000",
   "gold"
  ],
  [
   "Jar of chemicals",
   "1/2,000"
  ]
 ],
 "Nex": [
  [
   "Torva full helm",
   "1/258 team"
  ],
  [
   "Torva platebody",
   "1/258 team"
  ],
  [
   "Torva platelegs",
   "1/258 team"
  ],
  [
   "Zaryte vambraces",
   "1/172 team"
  ],
  [
   "Nihil horn",
   "1/258 team"
  ],
  [
   "Nexling",
   "1/500 team roll; personal chance scales with contribution",
   "gold"
  ]
 ],
 "Phantom Muspah": [
  [
   "Venator shard",
   "1/100"
  ],
  [
   "Ancient icon",
   "1/50",
   "gold"
  ],
  [
   "Muphin",
   "1/2,500",
   "gold"
  ]
 ],
 "Chaos Elemental": [
  [
   "Dragon pickaxe",
   "1/256"
  ],
  [
   "Dragon 2h sword",
   "1/128"
  ],
  [
   "Pet chaos elemental",
   "1/300",
   "gold"
  ]
 ],
 "Artio": [
  [
   "Claws of callisto",
   "1/618"
  ],
  [
   "Tyrannical ring",
   "1/716"
  ],
  [
   "Dragon pickaxe",
   "1/358"
  ],
  [
   "Callisto cub",
   "1/2,800",
   "gold"
  ]
 ],
 "Callisto": [
  [
   "Claws of callisto",
   "1/196 (solo)"
  ],
  [
   "Tyrannical ring",
   "1/512 (solo)"
  ],
  [
   "Dragon pickaxe",
   "1/256 (solo)"
  ],
  [
   "Callisto cub",
   "1/1,500 (solo)",
   "gold"
  ]
 ],
 "Calvar'ion": [
  [
   "Skull of vet’ion",
   "1/618"
  ],
  [
   "Ring of the gods",
   "1/716"
  ],
  [
   "Dragon pickaxe",
   "1/358"
  ],
  [
   "Vet'ion jr.",
   "1/2,800",
   "gold"
  ]
 ],
 "Vet'ion": [
  [
   "Skull of vet’ion",
   "1/196 (solo)"
  ],
  [
   "Ring of the gods",
   "1/512 (solo)"
  ],
  [
   "Dragon pickaxe",
   "1/256 (solo)"
  ],
  [
   "Vet'ion jr.",
   "1/1,500 (solo)",
   "gold"
  ]
 ],
 "Spindel": [
  [
   "Fangs of venenatis",
   "1/618"
  ],
  [
   "Treasonous ring",
   "1/716"
  ],
  [
   "Dragon pickaxe",
   "1/358"
  ],
  [
   "Venenatis spiderling",
   "1/2,800",
   "gold"
  ]
 ],
 "Venenatis": [
  [
   "Fangs of venenatis",
   "1/196 (solo)"
  ],
  [
   "Treasonous ring",
   "1/512 (solo)"
  ],
  [
   "Dragon pickaxe",
   "1/256 (solo)"
  ],
  [
   "Venenatis spiderling",
   "1/1,500 (solo)",
   "gold"
  ]
 ],
 "Chaos Fanatic": [
  [
   "Odium shard 1",
   "1/256"
  ],
  [
   "Malediction shard 1",
   "1/256"
  ],
  [
   "Pet chaos elemental",
   "1/1,000",
   "gold"
  ]
 ],
 "Crazy Archaeologist": [
  [
   "Odium shard 2",
   "1/256"
  ],
  [
   "Malediction shard 2",
   "1/256"
  ],
  [
   "Fedora",
   "1/128"
  ]
 ],
 "Deranged Archaeologist": [
  [
   "Runite limbs",
   "5/131"
  ],
  [
   "Steel ring",
   "1/44"
  ]
 ],
 "Scorpia": [
  [
   "Odium shard 3",
   "1/256"
  ],
  [
   "Malediction shard 3",
   "1/256"
  ],
  [
   "Scorpia's offspring",
   "1/2,000",
   "gold"
  ]
 ],
 "TzTok-Jad": [
  [
   "Fire cape",
   "Guaranteed on completion",
   "gold"
  ],
  [
   "Tzrek-jad",
   "1/200; task bonus applies",
   "gold"
  ]
 ],
 "TzKal-Zuk": [
  [
   "Infernal cape",
   "Guaranteed on completion",
   "gold"
  ],
  [
   "Jal-nib-rek",
   "1/100; task bonus applies",
   "gold"
  ]
 ],
 "The Whisperer": [
  [
   "Bellator vestige",
   "1/512 effective (3 hidden rolls, each 3/512)"
  ],
  [
   "Siren's staff",
   "1/512"
  ],
  [
   "Virtus mask",
   "1/1,536"
  ],
  [
   "Virtus robe top",
   "1/1,536"
  ],
  [
   "Virtus robe bottom",
   "1/1,536"
  ],
  [
   "Wisp",
   "1/2,500",
   "gold"
  ]
 ],
 "Duke Sucellus": [
  [
   "Magus vestige",
   "1/720 effective (3 hidden rolls, each 3/720)"
  ],
  [
   "Eye of the duke",
   "1/720",
   "gold"
  ],
  [
   "Virtus mask",
   "1/2,160"
  ],
  [
   "Virtus robe top",
   "1/2,160"
  ],
  [
   "Virtus robe bottom",
   "1/2,160"
  ],
  [
   "Baron",
   "1/2,500",
   "gold"
  ]
 ],
 "The Leviathan": [
  [
   "Venator vestige",
   "1/768 effective (3 hidden rolls, each 3/768)"
  ],
  [
   "Leviathan’s lure",
   "1/768",
   "gold"
  ],
  [
   "Virtus mask",
   "1/2,304"
  ],
  [
   "Virtus robe top",
   "1/2,304"
  ],
  [
   "Virtus robe bottom",
   "1/2,304"
  ],
  [
   "Lil’viathan",
   "1/2,500",
   "gold"
  ]
 ],
 "Vardorvis": [
  [
   "Ultor vestige",
   "1/1,088 effective (3 hidden rolls, each 3/1,088)"
  ],
  [
   "Executioner’s axe head",
   "1/1,088",
   "gold"
  ],
  [
   "Virtus mask",
   "1/3,264"
  ],
  [
   "Virtus robe top",
   "1/3,264"
  ],
  [
   "Virtus robe bottom",
   "1/3,264"
  ],
  [
   "Butch",
   "1/3,000",
   "gold"
  ]
 ],
 "Scurrius": [
  [
   "Scurrius spine",
   "1/33 (solo)",
   "gold"
  ],
  [
   "Scurry",
   "1/3,000 (solo/MVP)",
   "gold"
  ]
 ],
 "Sol Heredit": [
  [
   "Echo crystal"
  ],
  [
   "Sunfire fanatic helm"
  ],
  [
   "Sunfire fanatic cuirass"
  ],
  [
   "Sunfire fanatic chausses"
  ],
  [
   "Tonalztics of Ralos"
  ],
  [
   "Dizana's quiver",
   null,
   "gold"
  ],
  [
   "Smol Heredit",
   null,
   "gold"
  ]
 ],
 "Araxxor": [
  [
   "Araxyte fang",
   "1/600"
  ],
  [
   "Noxious point",
   "1/200 (sequential pieces)"
  ],
  [
   "Noxious blade",
   "1/200 (sequential pieces)"
  ],
  [
   "Noxious pommel",
   "1/200 (sequential pieces)"
  ],
  [
   "Araxyte head",
   "1/250",
   "gold"
  ],
  [
   "Jar of venom",
   "1/1,500"
  ],
  [
   "Nid",
   "1/3,000; 1/1,500 if body destroyed",
   "gold"
  ]
 ],
 "Amoxliatl": [
  [
   "Glacial temotli",
   "1/100"
  ],
  [
   "Moxi",
   "1/3,000",
   "gold"
  ]
 ],
 "The Hueycoatl": [
  [
   "Dragon hunter wand",
   "1/105 team"
  ],
  [
   "Tome of earth (empty)",
   "1/90 team"
  ],
  [
   "Hueycoatl hide",
   "11/315 team (3 hides)"
  ],
  [
   "Huberte",
   "1/400 team; contribution adjusts personal chance",
   "gold"
  ]
 ],
 "Royal Titans": [
  [
   "Deadeye prayer scroll",
   "1/75 when looting Eldric"
  ],
  [
   "Mystic vigour prayer scroll",
   "1/75 when looting Branda"
  ],
  [
   "Desiccated page",
   "Guaranteed 10–19; additional rolls possible"
  ],
  [
   "Bran",
   "1/3,000 loot; 1/1,500 sacrifice",
   "gold"
  ]
 ],
 "Yama": [
  [
   "Oathplate helm",
   "1/600 (solo)"
  ],
  [
   "Oathplate chestplate",
   "1/600 (solo)"
  ],
  [
   "Oathplate legs",
   "1/600 (solo)"
  ],
  [
   "Soulflame horn",
   "1/300 (solo)"
  ],
  [
   "Yami",
   "1/2,500 (solo)",
   "gold"
  ]
 ],
 "Doom of Mokhaiotl": [
  [
   "Mokhaiotl cloth",
   null,
   "gold"
  ],
  [
   "Eye of Ayak (uncharged)"
  ],
  [
   "Avernic treads"
  ],
  [
   "Dom",
   null,
   "gold"
  ]
 ],
 "Shellbane Gryphon": [
  [
   "Belle's folly (tarnished)",
   "1/75"
  ],
  [
   "Jar of feathers",
   "1/2,000"
  ],
  [
   "Gryphon feather",
   "Guaranteed, 7–10",
   "gold"
  ],
  [
   "Gull",
   "1/3,000",
   "gold"
  ]
 ],
 "Gemstone Crab": [],
 "Brutus": [
  [
   "Beef",
   "1/1,000",
   "gold"
  ]
 ],
 "Demonic Brutus": [
  [
   "Brutus slippers",
   "Guaranteed",
   "gold"
  ],
  [
   "Beef",
   "~1/400",
   "gold"
  ]
 ],
 "Maggot King": [
  [
   "Crimson kisten",
   "1/520"
  ],
  [
   "Elder venator fang",
   "1/340",
   "gold"
  ],
  [
   "Maggot marquess",
   "1/3,500; ~1/1,502 with Take-eggs",
   "gold"
  ]
 ],
 "Mad Angel": [
  [
   "Hallowfell",
   "1/127"
  ],
  [
   "Aggy",
   "1/2,000",
   "gold"
  ]
 ],
 "Phosani's Nightmare": [
  [
   "Inquisitor's mace",
   "31/35,000"
  ],
  [
   "Inquisitor's great helm",
   "1/700"
  ],
  [
   "Inquisitor's hauberk",
   "1/700"
  ],
  [
   "Inquisitor's plateskirt",
   "1/700"
  ],
  [
   "Nightmare staff",
   "69/35,000"
  ],
  [
   "Eldritch orb",
   "1/1,600"
  ],
  [
   "Harmonised orb",
   "1/1,600"
  ],
  [
   "Volatile orb",
   "1/1,600"
  ],
  [
   "Little nightmare",
   "1/1,400",
   "gold"
  ],
  [
   "Parasitic egg",
   "1/200",
   "gold"
  ],
  [
   "Slepey tablet",
   "1/25; guaranteed at 25 KC",
   "gold"
  ]
 ],
 "Branda the Fire Queen": [
  [
   "Deadeye prayer scroll",
   "1/75 when looting Eldric"
  ],
  [
   "Mystic vigour prayer scroll",
   "1/75 when looting Branda"
  ],
  [
   "Desiccated page",
   "Guaranteed 10–19; additional rolls possible"
  ],
  [
   "Bran",
   "1/3,000 loot; 1/1,500 sacrifice",
   "gold"
  ]
 ],
 "Eldric the Ice King": [
  [
   "Deadeye prayer scroll",
   "1/75 when looting Eldric"
  ],
  [
   "Mystic vigour prayer scroll",
   "1/75 when looting Branda"
  ],
  [
   "Desiccated page",
   "Guaranteed 10–19; additional rolls possible"
  ],
  [
   "Bran",
   "1/3,000 loot; 1/1,500 sacrifice",
   "gold"
  ]
 ],
 "Ahrim the Blighted": [
  [
   "Ahrim's hood",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Ahrim's robetop",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Ahrim's robeskirt",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Ahrim's staff",
   "Shared Barrows chest; varies with brothers killed"
  ]
 ],
 "Dharok the Wretched": [
  [
   "Dharok's helm",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Dharok's platebody",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Dharok's platelegs",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Dharok's greataxe",
   "Shared Barrows chest; varies with brothers killed"
  ]
 ],
 "Guthan the Infested": [
  [
   "Guthan's helm",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Guthan's platebody",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Guthan's chainskirt",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Guthan's warspear",
   "Shared Barrows chest; varies with brothers killed"
  ]
 ],
 "Karil the Tainted": [
  [
   "Karil's coif",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Karil's leathertop",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Karil's leatherskirt",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Karil's crossbow",
   "Shared Barrows chest; varies with brothers killed"
  ]
 ],
 "Torag the Corrupted": [
  [
   "Torag's helm",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Torag's platebody",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Torag's platelegs",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Torag's hammers",
   "Shared Barrows chest; varies with brothers killed"
  ]
 ],
 "Verac the Defiled": [
  [
   "Verac's helm",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Verac's brassard",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Verac's plateskirt",
   "Shared Barrows chest; varies with brothers killed"
  ],
  [
   "Verac's flail",
   "Shared Barrows chest; varies with brothers killed"
  ]
 ],
 "Blood Moon": [
  [
   "Blood moon helm",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Blood moon chestplate",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Blood moon tassets",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Dual macuahuitl",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ]
 ],
 "Blue Moon": [
  [
   "Blue moon helm",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Blue moon chestplate",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Blue moon tassets",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Blue moon spear",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ]
 ],
 "Eclipse Moon": [
  [
   "Eclipse moon helm",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Eclipse moon chestplate",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Eclipse moon tassets",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ],
  [
   "Eclipse atlatl",
   "Shared Lunar chest; 1/56 for a set piece, duplicate protection"
  ]
 ],
 "Dagannoth Rex": [
  [
   "Berserker ring",
   "1/128"
  ],
  [
   "Warrior ring",
   "1/128"
  ],
  [
   "Dragon axe",
   "1/128"
  ],
  [
   "Pet dagannoth rex",
   "1/5,000",
   "gold"
  ]
 ],
 "Dagannoth Prime": [
  [
   "Seers ring",
   "1/128"
  ],
  [
   "Mud battlestaff",
   "1/128"
  ],
  [
   "Dragon axe",
   "1/128"
  ],
  [
   "Pet dagannoth prime",
   "1/5,000",
   "gold"
  ]
 ],
 "Dagannoth Supreme": [
  [
   "Archers ring",
   "1/128"
  ],
  [
   "Seercull",
   "1/128"
  ],
  [
   "Dragon axe",
   "1/128"
  ],
  [
   "Pet dagannoth supreme",
   "1/5,000",
   "gold"
  ]
 ],
 "Barrows": [
  [
   "Ahrim's hood",
   null
  ],
  [
   "Ahrim's robetop",
   null
  ],
  [
   "Ahrim's robeskirt",
   null
  ],
  [
   "Ahrim's staff",
   null
  ],
  [
   "Dharok's helm",
   null
  ],
  [
   "Dharok's platebody",
   null
  ],
  [
   "Dharok's platelegs",
   null
  ],
  [
   "Dharok's greataxe",
   null
  ],
  [
   "Guthan's helm",
   null
  ],
  [
   "Guthan's platebody",
   null
  ],
  [
   "Guthan's chainskirt",
   null
  ],
  [
   "Guthan's warspear",
   null
  ],
  [
   "Karil's coif",
   null
  ],
  [
   "Karil's leathertop",
   null
  ],
  [
   "Karil's leatherskirt",
   null
  ],
  [
   "Karil's crossbow",
   null
  ],
  [
   "Torag's helm",
   null
  ],
  [
   "Torag's platebody",
   null
  ],
  [
   "Torag's platelegs",
   null
  ],
  [
   "Torag's hammers",
   null
  ],
  [
   "Verac's helm",
   null
  ],
  [
   "Verac's brassard",
   null
  ],
  [
   "Verac's plateskirt",
   null
  ],
  [
   "Verac's flail",
   null
  ]
 ]
};
export function delveOdds(name,depth){const d=Math.max(1,Math.min(250,Math.floor(+depth||1))),table={'Mokhaiotl cloth':[0,2500,2000,1350,810,765,720,630,540],'Eye of Ayak (uncharged)':[0,0,2000,1350,810,765,720,630,540],'Avernic treads':[0,0,0,1350,810,765,720,630,540],'Dom':[0,0,0,0,0,1000,750,500,250]}[name];if(!table)return null;let none=1;for(let i=1;i<=d;i++){const den=table[Math.min(i,9)-1];if(den)none*=1-1/den}return 1-none}
export function colosseumOdds(name,waves){const w=Math.max(0,Math.min(12,Math.floor(+waves||0)));if(name==="Dizana's quiver")return w===12?1:0;if(name==='Smol Heredit')return w===12?1/200:0;let none=1;for(let i=4;i<=w;i++){const rate=1/(180-14*i);let weight=name==='Echo crystal'?(i<7?.4:6/16):name==='Tonalztics of Ralos'?(i<7?0:1/16):name.startsWith('Sunfire fanatic')?(i<7?.6:9/16)/3:0;none*=1-rate*weight}return 1-none}
export const barrowsBrothers=['Ahrim the Blighted','Dharok the Wretched','Guthan the Infested','Karil the Tainted','Torag the Corrupted','Verac the Defiled'];
export function barrowsOdds(n){return n>0?{any:1-(1-1/(450-58*n))**(n+1),piece:(n+1)/(450-58*n)/(4*n)}:{any:0,piece:0}}
