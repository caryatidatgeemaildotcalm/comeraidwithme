// Boss art filenames are from the installed Wiki DPS dataset; raid rewards and
// pet forms are from the OSRS Wiki. Difficulty is an editorial learner rating.
const b=(name,icon,rank,types=[],wiki=name,render=null)=>({name,icon,types,wiki,render});
export const bosses=[
 b('The Mimic',4300,2),b('Obor',4301,1),b('Bryophyta',4302,1),b('Giant Mole',4303,1,['Group']),b('Grotesque Guardians',4304,3,['Slayer']),b('Tempoross',4305,1,['Skilling','Group']),b('Wintertodt',4306,1,['Skilling','Group']),b('Barrows',4307,2),b('Dagannoth Kings',4308,3,['Group']),b('Sarachnis',4309,2,['Group']),b('Kalphite Queen',4310,3,['Group']),b('Hespori',4311,1,['Skilling']),b('Skotizo',4312,2),b('Zalcano',4313,2,['Skilling','Group']),b('King Black Dragon',4314,2,['Group','Wilderness access']),b('Kraken',4315,1,['Slayer']),b('Abyssal Sire',4316,3,['Slayer']),b('Thermonuclear Smoke Devil',4317,2,['Slayer']),b('The Gauntlet',4318,3),b('Zulrah',4319,3),b('Cerberus',4320,3,['Slayer']),b('Vorkath',4321,3),b('General Graardor',4322,3,['Group']),b("K'ril Tsutsaroth",4323,3,['Group']),b('Commander Zilyana',4324,3,['Group']),b("Kree'arra",4325,3,['Group']),b('The Nightmare',4326,4,['Group']),b('Corporeal Beast',4327,4,['Group']),b('Alchemical Hydra',4329,3,['Slayer']),b('Nex',4331,4,['Group']),b('The Corrupted Gauntlet',4335,4),b("Phosani's Nightmare",4326,5),b('Phantom Muspah',4339,3),b('Chaos Elemental',6353,2,['Wilderness','Group']),b('Artio',6354,2,['Wilderness']),b('Callisto',6354,3,['Wilderness','Group']),b("Calvar'ion",6355,2,['Wilderness']),b("Vet'ion",6355,3,['Wilderness','Group']),b('Spindel',6356,2,['Wilderness']),b('Venenatis',6356,3,['Wilderness','Group']),b('Chaos Fanatic',6357,1,['Wilderness']),b('Crazy Archaeologist',6358,1,['Wilderness']),b('Deranged Archaeologist',6359,1),b('Scorpia',6360,2,['Wilderness','Group']),b('TzTok-Jad',6361,3),b('TzKal-Zuk',6362,5),b('The Whisperer',6363,4),b('Duke Sucellus',6364,3),b('The Leviathan',6365,4),b('Vardorvis',6366,4),b('Scurrius',6367,1,['Group']),b('Sol Heredit',6368,5),b('Moons of Peril',6369,2),b('Araxxor',6370,3,['Slayer']),b('Amoxliatl',6371,2),b('The Hueycoatl',6372,2,['Group']),b('Branda the Fire Queen',6373,2,['Group']),b('Eldric the Ice King',6374,2,['Group']),b('Royal Titans',6375,2,['Group']),b('Yama',6376,4,['Group']),b('Doom of Mokhaiotl',6377,4),b('Gemstone Crab',6378,1,['Group']),b('Shellbane Gryphon',6379,2,['Slayer']),b('Brutus',6382,1),b('Demonic Brutus',6382,2),b('Maggot King',8368,3),b('Mad Angel',8369,3)
];
const e=(name,wiki,render,summary,phases=[],sprite=null)=>({name,wiki,render,summary,phases,sprite,types:['Raid encounter']});
export const raids=[
 {id:'toa',name:'Tombs of Amascut',icon:4338,mega:"Tumeken's shadow",megaId:27275,pet:"Tumeken's guardian",forms:["Elidinis' guardian","Tumeken's damaged guardian","Elidinis' damaged guardian","Zebo","Kephriti","Babi","Akkhito"],lootPage:'Chest (Tombs of Amascut)',drops:["Osmumten's fang","Lightbearer","Elidinis' ward","Masori mask","Masori body","Masori chaps"],special:['Thread of Elidinis','Jewel of Amascut','Ancient remnant','Remnant of Zebak','Remnant of Kephri','Remnant of Ba-Ba','Remnant of Akkha'],qol:[['Thread of Elidinis','Adds a fourth rune type to the divine rune pouch.']],encounters:[
 e('Wardens','Wardens',"Tumeken's Warden (level-489).png",'Coordinate positioning, protection prayers and damage windows.',[['Phase 1','Manage the obelisk and orb attacks.'],['Phase 2','Switch protection prayers and attack the exposed core during vulnerability windows.'],['Phase 3','Respond to floor patterns and move away from dangerous tiles.'],['Enrage','Keep moving as usable arena space shrinks.']]),
 e('Ba-Ba','Ba-Ba','Ba-Ba.png','Avoid falling rocks, deal with baboons and climb past rolling boulders during transitions.'),
 e('Kephri','Kephri','Kephri.png','Avoid dung trails and telegraphed attacks; prioritize dangerous scarab adds during shield phases.'),
 e('Zebak','Zebak','Zebak.png','Switch prayers from projectile cues, dodge waves and use jugs to clear acid for safe rock cover.'),
 e('Akkha','Akkha','Akkha.png','Switch styles and prayers, follow memory patterns, handle shadows and dodge orbs during the final phase.',['Combat','Shadows','Final stand'].map(x=>[x,'Review the phase-specific movement and prayer cues in the encounter guide.']))]},
 {id:'cox',name:'Chambers of Xeric',icon:4328,mega:'Twisted bow',megaId:20997,pet:'Olmlet',forms:['Puppadile','Tektiny','Enraged Tektiny','Vanguard','Vasa Minirio','Vespina','Flying Vespina'],lootPage:'Ancient chest',drops:['Dexterous prayer scroll','Arcane prayer scroll','Twisted buckler','Dragon hunter crossbow',"Dinh's bulwark",'Ancestral hat','Ancestral robe top','Ancestral robe bottom','Dragon claws','Elder maul','Kodai insignia'],special:['Torn prayer scroll','Metamorphic dust','Twisted ancestral colour kit'],qol:[['Dexterous prayer scroll','Unlocks Rigour once requirements are met.'],['Arcane prayer scroll','Unlocks Augury once requirements are met.']],encounters:[
 e('Great Olm','Great Olm','Great Olm.png','Learn head turning and hand roles, then coordinate movement, attacks and special mechanics.',[['Hands','Assign mage and melee hand roles; respond to crystals, lightning and portals.'],['Head','Finish the head while avoiding falling crystals and reacting to healing pools.']]),
 e('Thieving','Chambers of Xeric/Strategies','Chambers of Xeric thieving room.png','Collect grubs and fill the scavenger trough.'),
 e('Crabs','Chambers of Xeric/Strategies','Jewelled crab.png','Redirect the crystal beam with crab colours.'),
 e('Tightrope','Tightrope','Deathly ranger.png','Clear opponents and coordinate safe passage across the rope.'),
 e('Ice Demon','Ice demon','Ice demon.png','Prepare kindling, light braziers and fight the demon after thawing it.'),
 e('Guardians','Guardian (Chambers of Xeric)','Guardian.png','Use a pickaxe and move away from the falling rocks.'),
 e('Skeletal Mystics','Skeletal Mystic','Skeletal mystic (1).png','Position carefully and protect against the mystics’ attacks.'),
 e('Lizardman Shamans','Lizardman shaman','Lizardman shaman (1).png','Dodge jumping attacks, acid and summoned spawns.'),
 e('Tekton','Tekton','Tekton.png','Attack during safe windows, dodge his swings and avoid projectiles while he returns to the anvil.'),
 e('Vasa','Vasa Nistirio','Vasa Nistirio.png','Handle teleport and crystal phases; destroy healing crystals promptly.'),
 e('Vespula','Vespula','Vespula.png','Manage the portal and grubs while maintaining damage windows.'),
 e('Muttadiles','Muttadile','Muttadile.png','Manage the meat tree and avoid close-range damage, especially from the large Muttadile.'),
 e('Vanguards','Vanguard','Vanguard (melee).png','Balance damage across all three Vanguards so their health does not reset.')]},
 {id:'tob',name:'Theatre of Blood',icon:4330,mega:'Scythe of Vitur',megaId:22325,pet:"Lil' Zik",forms:['Lil’ Maiden','Lil’ Bloat','Lil’ Nylo','Lil’ Sot','Lil’ Xarp'],lootPage:'Monumental chest',drops:['Avernic defender hilt','Ghrazi rapier','Sanguinesti staff','Justiciar faceguard','Justiciar chestguard','Justiciar legguards'],special:['Sanguine dust','Holy ornament kit','Sanguine ornament kit'],qol:[],encounters:[
 e('Verzik','Verzik Vitur','Verzik Vitur (final form).png','Coordinate Dawnbringer attacks, movement and tanking throughout the encounter.',[['Phase 1','Use Dawnbringer and preserve safe pillar cover.'],['Phase 2','Time attacks and step away to avoid bouncing damage; handle Nylocas.'],['Phase 3','Assign tank movement, avoid tornadoes, and coordinate special mechanics.']]),
 e('Maiden','The Maiden of Sugadinti','The Maiden of Sugadinti.png','Avoid blood pools, freeze or kill the spawning Nylocas before they reach Maiden.'),
 e('Bloat','Pestilent Bloat','Pestilent Bloat.png','Keep out of line of sight while Bloat walks, avoid falling hands and attack when it stops.'),
 e('Nylocas','Nylocas Vasilias','Nylocas Vasilias (melee).png','Assign each combat style, protect pillars during waves and match the boss colour.'),
 e('Sotetseg','Sotetseg','Sotetseg.png','Switch protection prayers from orb cues, share the large orb and coordinate the maze.'),
 e('Xarpus','Xarpus','Xarpus.png','Stand on exhumed spots, place poison carefully and avoid attacking while Xarpus faces you.')]},
 {id:'tfa',name:'The Fractured Archive',icon:8370,mega:'Obligator',megaId:34715,pet:'Orion',forms:[],lootPage:'Chest (The Fractured Archive)',drops:["Zorya's tome",'Rondache','Ascension crossbows','Horn of Bran','Ascension shards'],special:["Archivist's folio (inert)",'Fragment of whispering wind','Fragment of deep water','Fragment of living earth','Fragment of burning fire'],qol:[["Archivist's folio",'Charge with Ascension shards for a teleport to the raid lobby.'],['Elemental fragments','Each raises the corresponding elemental spell base max hit by two.']],encounters:[
 e('Ocellus','Ocellus','Ocellus.png','Learn the distinct phase mechanics and agree on tank assignments before the run.',[['Phase 1','Watch the floor cracks and prayer-switch cues.'],['Phase 2','Navigate the portals and quadrant layout.'],['Phase 3','Practice parries, void pools, void rifts and tank swaps; destroy charged rifts in time.'],['Phase 4','Review the wind-like attack and void explosion sequence in the strategy guide.']],8360),
 e('Archive Guardian','Archive Guardian','Archive Guardian.png','When airborne, use ranged, magic or a weapon that can reach it. Learn both airborne and grounded patterns.',[],8361),
 e('Bork and the Smorks','Bork','Bork.png','Prioritize the Smorks and learn how their health changes the Bork encounter.',[],8367),
 e('Ezekiel','Ezekiel','Ezekiel.png','Review the encounter-specific attack cues and team positioning before the fight.',[],8365),
 e('Moia','Moia','Moia.png','Practice the encounter-specific patterns and coordinate team movement.',[],8366),
 e('Dreadnoth the Jellied','Dreadnoth the Jellied','Dreadnoth the Jellied.png','Prepare for the jelly adds and encounter-specific positioning.',[],8362),
 e("Dagon'Hai Trio","Dagon'hai Trio","Dagon'hai Elder.png",'Coordinate target selection across the Elder and the two monks.',[],8364),
 e('Xarth','Xarth','Xarth.png','Track the corpses and review the fight-specific response sequence.',[],8363)]}
];
export const fixedRates={
 'Thread of Elidinis':'1/10 initially; up to 3/10 after 15 completions',
 'Olmlet':'1/53 conditional on receiving a unique',
 'Baby Mole':'1/3,000','Baron':'1/2,500','Butch':'1/3,000','Aggy':'1/2,000','Beef':'1/1,000'
};
export const bossDetails={
 'Giant Mole':{pet:'Baby Mole',drops:['Mole claw','Mole skin'],qol:[['Falador hard diary','Unlocks the mole locator via the Falador shield and noted claws/skins.']],summary:'Bring a light source and follow the mole when it burrows; protection prayers can block its melee attacks.'},
 'Obor':{drops:['Hill giant club','Giant key'],summary:'Avoid standing close without melee protection and bring enough food for knockback attacks.'},
 'Bryophyta':{drops:["Bryophyta's essence"],summary:'Kill the growthlings and use the appropriate tool before continuing to damage Bryophyta.'},
 'Vorkath':{pet:'Vorki',drops:['Dragonbone necklace','Draconic visage','Skeletal visage','Vorkath head'],summary:'Watch the acid phase and the frozen spawn; bring crumble undead and appropriate dragonfire protection.'},
 'Zulrah':{pet:'Snakeling',drops:['Tanzanite fang','Magic fang','Serpentine visage','Uncut onyx'],summary:'Learn rotations, safe tiles, venom management and ranged/magic gear switches.',forms:['Magma snakeling','Tanzanite snakeling']},
 'Duke Sucellus':{pet:'Baron',drops:['Magus vestige','Eye of the duke','Virtus mask','Virtus robe top','Virtus robe bottom'],summary:'Prepare ingredients, avoid eye and floor attacks, and time attacks between his slams.'},
 'Vardorvis':{pet:'Butch',drops:['Ultor vestige','Executioner’s axe head'],summary:'Dodge axes, switch prayer when the head appears and react to the captcha.'},
 'Mad Angel':{pet:'Aggy'},'Brutus':{pet:'Beef'},
 'Scurrius':{pet:'Scurry',drops:['Scurrius spine'],summary:'Practice prayer switches and attack timing, dodge falling debris and kill summoned rats.'},
 'Nex':{pet:'Nexling',drops:['Torva full helm','Torva platebody','Torva platelegs','Zaryte vambraces','Nihil horn'],summary:'Coordinate phase calls, movement and minion targets with your team.'},
 'Royal Titans':{pet:'Bran',drops:['Desiccated page','Deadeye prayer scroll','Mystic vigour prayer scroll'],summary:'Swap between the two titans and handle their elemental summons.'}
};

// Non-raid encounters: independently ranked, shared encounter rewards.
const member=(name,summary,drops)=>({name,wiki:name,render:name+'.png',summary,drops,types:[]});
export const collections={
 'Dagannoth Kings':{
  sharedChest:false,
  lootPage:'Dagannoth Kings',
  summary:'Fight the three Dagannoth Kings in the deepest part of Waterbirth Island Dungeon. Each has a different combat style, weakness, unique loot and pet.',
  encounters:[
   {...member('Dagannoth Rex','Rex uses melee and is vulnerable to Magic. Lure him to a safe spot at the edge of the island so he cannot reach you.', ['Berserker ring','Warrior ring','Dragon axe','Dagannoth bones']),icon:4333,pet:'Pet Dagannoth Rex',types:['Group']},
   {...member('Dagannoth Prime','Prime attacks with powerful Magic. Keep Protect from Magic active when he is attacking and use Ranged weapons against him.', ['Seers ring','Mud battlestaff','Dragon axe','Dagannoth bones']),icon:4334,pet:'Pet Dagannoth Prime',types:['Group']},
   {...member('Dagannoth Supreme','Supreme attacks with Ranged and is vulnerable to Melee. Position carefully to avoid drawing Rex or Prime into the fight.', ['Archers ring','Seercull','Dragon axe','Dagannoth bones']),icon:4332,pet:'Pet Dagannoth Supreme',types:['Group']}
  ]
 },
 'Barrows':{
  lootPage:'Chest (Barrows)',
  summary:'Defeat the six brothers and navigate the tunnels to the shared reward chest.',
  encounters:[
   member('Ahrim the Blighted','Ahrim attacks with Magic and can lower Strength. Protect from Magic and use ranged attacks or another suitable style.',["Ahrim's hood","Ahrim's robetop","Ahrim's robeskirt","Ahrim's staff"]),
   member('Dharok the Wretched','His melee damage grows as his health falls. Keep Protect from Melee active and avoid letting him hit you at low health.',["Dharok's helm","Dharok's platebody","Dharok's platelegs","Dharok's greataxe"]),
   member('Guthan the Infested','Guthan can heal himself when his melee attacks deal damage. Use Magic and Protect from Melee to prevent healing.',["Guthan's helm","Guthan's platebody","Guthan's chainskirt","Guthan's warspear"]),
   member('Karil the Tainted','Karil attacks rapidly with ranged and can lower Agility. Use Protect from Missiles and attack with an effective style.',["Karil's coif","Karil's leathertop","Karil's leatherskirt","Karil's crossbow"]),
   member('Torag the Corrupted','Torag uses melee and can drain run energy. Protect from Melee and exploit his low Magic defence.',["Torag's helm","Torag's platebody","Torag's platelegs","Torag's hammers"]),
   member('Verac the Defiled','Verac can bypass armour and protection prayers. Maintain sufficient health even when Protect from Melee is active.',["Verac's helm","Verac's brassard","Verac's plateskirt","Verac's flail"])
  ]
 },
 'Moons of Peril':{
  lootPage:'Lunar chest',
  summary:'Challenge the three Moons in Neypotzli, then collect your rewards from the Lunar chest. Supplies can be gathered within the dungeon.',
  encounters:[
   {...member('Blood Moon','Use slash attacks and strong melee defence. Follow the active protective glyph; the boss heals when its attacks damage you.',['Blood Moon helm','Blood Moon chestplate','Blood Moon tassets','Dual macuahuitl']),phases:[['Normal attacks','Follow the glyph and use defensive armour to reduce healing caused by incoming damage.'],['Blood rain','Move away from blood pools and return to safety.'],['Blood jaguars','Attack the jaguar and step back to avoid its attack before returning.']]},
   {...member('Blue Moon','Use crush attacks and follow the protective glyph. Multi-hit weapons benefit from her negative flat armour.',['Blue Moon helm','Blue Moon chestplate','Blue Moon tassets','Blue Moon spear']),phases:[['Normal attacks','Attack from the active glyph using a crush weapon.'],['Weapon freeze','Break the ice around your weapon to retrieve it.'],['Braziers','Relight the braziers while avoiding the moving hazards.']]},
   {...member('Eclipse Moon','Use stab attacks, preferably with strong individual hits to overcome flat armour. Follow the protective glyph.',['Eclipse Moon helm','Eclipse Moon chestplate','Eclipse Moon tassets','Eclipse atlatl']),phases:[['Normal attacks','Attack from the protective glyph.'],['Moving shield','Stay behind the rotating shield to avoid the damaging rays.'],['Clones','Face the attacking clones promptly to counter their attacks.']]}
  ]
 }
};
