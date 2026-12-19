import {saveScimEquipmentPreset} from './scim-presets.mjs';
import { bestRaidVector, optimizeRaid, optimizeRaidBest, raidCombatSeconds, raidPhaseAssignments, raidPortfolioCost, raidInventorySlots, raidSwitchInventory } from './raid-optimizer.mjs';
import { isRaidRecommendationStyleAllowed, raidRecommendationPhases } from './raid-style-policy.mjs';
import { RAID_NAMES, raidMonsters, atlasTargetKey, targetKey, makeEncounter, raidMetadata, isStyleAllowed, createRaidCalc, targetLabel, encounterLabel, savedTargetIndex } from './raid-model.mjs';
import { spellLevel, resolveMagic, isPowered } from './magic-model.mjs';
import { withBossMetadata, bossSnapshot, baneEffects, normalizeToaSettings } from './boss-data.mjs';
import { encounterMetrics as baseEncounterMetrics } from './special-attack-model.mjs';
// Flat sustained thrall DPS: assume vulnerability unless immunity is explicit.
export function thrallDps(p,m){return p?.gpThrall&&m&&!m.gpUnavailable&&m.immunities?.thralls!==true?0.625:0}
function encounterMetrics(e,p,m,options){const metrics=baseEncounterMetrics(e,p,m,options);const bonus=thrallDps(p,m);return bonus&&Number.isFinite(metrics.dps)?{...metrics,dps:metrics.dps+bonus,ttk:Number.isFinite(metrics.ttk)&&metrics.dps>0?metrics.ttk*metrics.dps/(metrics.dps+bonus):metrics.ttk}:metrics;}

// Curated raid-PvM candidate catalogue; saved equipment retains its engine identity.
const raidNames = new Set(["zombie axe", "abyssal whip", "abyssal tentacle", "abyssal dagger", "abyssal bludgeon", "dragon sword", "dragon scimitar", "dragon dagger", "dragon claws", "burning claws", "dragon warhammer", "dragon hunter lance", "osmumten's fang", "ghrazi rapier", "blade of saeldor", "inquisitor's mace", "scythe of vitur", "soulreaper axe", "noxious halberd", "zamorakian hasta", "zamorakian spear", "voidwaker", "elder maul", "bandos godsword", "saradomin godsword", "arclight", "emberlight", "keris partisan", "keris partisan of breaching", "keris partisan of amascut", "keris partisan of the sun", "dual macuahuitl", "sulphur blades", "rune crossbow", "dragon crossbow", "armadyl crossbow", "zaryte crossbow", "dragon hunter crossbow", "toxic blowpipe", "bow of faerdhinen", "twisted bow", "crystal bow", "eclipse atlatl", "venator bow", "webweaver bow", "scorching bow", "magic shortbow (i)", "trident of the seas", "trident of the swamp", "sanguinesti staff", "tumeken's shadow", "warped sceptre", "accursed sceptre", "eye of ayak", "kodai wand", "ancient sceptre", "nightmare staff", "harmonised nightmare staff", "volatile nightmare staff", "eldritch nightmare staff", "purging staff", "staff of the dead", "toxic staff of the dead", "blue moon spear", "fighter torso", "helm of neitiznot", "neitiznot faceguard", "serpentine helm", "dragon defender", "avernic defender", "barrows gloves", "ferocious gloves", "zaryte vambraces", "tormented bracelet", "confliction gauntlets", "amulet of glory", "amulet of fury", "amulet of blood fury", "amulet of torture", "amulet of rancour", "necklace of anguish", "necklace of rupture", "occult necklace", "salve amulet", "salve amulet (e)", "salve amulet (i)", "salve amulet (ei)", "fire cape", "infernal cape", "ava's accumulator", "ava's assembler", "dizana's quiver", "ardougne cloak 4", "dragon boots", "primordial boots", "pegasian boots", "eternal boots", "aranea boots", "spiked manacles", "guardian boots", "lightbearer", "ultor ring", "magus ring", "venator ring", "bellator ring", "berserker ring", "berserker ring (i)", "archers ring", "archers ring (i)", "seers ring", "seers ring (i)", "brimstone ring", "ring of suffering (i)", "twisted buckler", "dragonfire ward", "odium ward", "malediction ward", "ancient wyvern shield", "arcane spirit shield", "elidinis' ward", "elidinis' ward (f)", "mage's book", "book of darkness", "book of the dead", "unholy book", "dragonfire shield"]);
for(const n of ['combat bracelet','regen bracelet',"ava's attractor",'ring of the gods (i)','warrior ring (i)','dragon gloves','rune gloves','granite gloves','obsidian cape','mythical cape','team cape zero','dragon sq shield','granite shield','toktz-ket-xil','rune defender','blessed spirit shield','spirit shield','book of balance','book of law','book of war','book of darkness','book of the dead']) if(n!=='team cape zero') raidNames.add(n);
for(const n of ['elemental amulet','amulet of air','amulet of water','amulet of earth','amulet of fire','ascension crossbows','arkan blade','crystal pickaxe',"iban's staff (u)",'guthix staff','saradomin staff','zamorak staff'])raidNames.add(n);
for(const n of ['ancient staff','twinflame staff','dragon hunter wand','dawnbringer','dragon pickaxe','rune pickaxe',"iban's staff","slayer's staff",'master wand','staff of air','lava battlestaff','smoke battlestaff','mystic smoke staff','water battlestaff','ancient sceptre','tome of fire','tome of water','tome of earth'])raidNames.add(n);
for(const n of ['salve amulet(i)','salve amulet(ei)','keris partisan of corruption'])raidNames.add(n);
for(const n of ["dharok's greataxe","guthan's warspear","verac's flail","verac's brassard","torag's hammers","ahrim's staff","karil's crossbow","karil's coif"])raidNames.add(n);
function raidEligible(item) {
 const n=item.name.toLowerCase().trim();
 if (/uncharged|broken|inactive|empty/.test((item.version||'').toLowerCase()) && !(/^amulet of glory$|^combat bracelet$/.test(n)&&norm(item.version)==='uncharged')) return false;
 return /^ardougne cloak [1-4]$/.test(n) || n in gloveCosts || raidNames.has(n) || /^(?:torva|oathplate|bandos|blood moon|blue moon|eclipse moon|crystal|masori|armadyl|ancestral|virtus|inquisitor's|obsidian|mixed hide|ahrim's|karil's|dharok's|verac's|guthan's|torag's|bloodbark|infinity|dagon'hai) (?:full helm|helm|helmet|hat|hood|mask|platebody|platelegs|chestplate|chest|body|legs|tassets|chainskirt|plateskirt|chaps|robe top|robe bottom|robetop|robeskirt|leathertop|leatherskirt|top|bottoms|boots|gloves|hauberk|great helm|plateskirt)(?: \(f\))?$/.test(n) || /^(?:elite )?void (?:melee helm|ranger helm|mage helm|knight top|knight robe|knight gloves|top|robe|gloves)$/.test(n) || /^(?:black|guthix|saradomin|zamorak|armadyl|bandos|ancient) (?:d'hide body|d'hide chaps|d'hide boots|d'hide coif|body|chaps|coif|bracers)$/.test(n) || /^imbued (?:saradomin|guthix|zamorak) cape$/.test(n) || /^avernic treads(?: \(.+\))?$/.test(n) || /^(?:holy|unholy|peaceful|honourable|war|ancient) blessing$|^rada's blessing [1-4]$/.test(n);
}
const bannedAmmo=x=>!cleanItem(x)||/^(?:(?:barbed|blunt|bullet|field|training|seeking iron|seeking steel|seeking broad) arrows?|jade bolts(?: \(e\))?)$/i.test(x?.name||'');
const consumableItem=x=>x?.slot==='ammo'&&/arrow|bolt|dart/i.test(x.name)||/^(Rune|Amethyst|Dragon|Adamant) dart$/i.test(x?.name||'');

const norm=x=>String(x||'').toLowerCase().replace(/[’]/g,"'").trim();
const chargedNames=new Set(["zorya's tome",'accursed sceptre','blade of saeldor','bow of faerdhinen','eye of ayak','scythe of vitur','serpentine helm','toxic blowpipe',"tumeken's shadow",'venator bow','warped sceptre','webweaver bow','dragonfire shield','dragonfire ward','ancient wyvern shield','sanguinesti staff','trident of the seas','trident of the swamp','toxic staff of the dead','tome of fire','tome of water','tome of earth']);
function cleanItem(x){const n=norm(x.name),v=norm(x.version);return !(/castle wars|ice arrows?|fire arrows?|\(p(?:\+{1,2})?\)|\(\d+\)$/.test(n)||/(?<!un)poison|\b(?:lit|unlit|broken|locked|used|inactive|empty)\b/.test(v)||/^\(?\d+\)?$/.test(v)&&!/^\(?6\)?$/.test(v)||/partially charged/.test(v)||chargedNames.has(n)&&/uncharged/.test(v));}
const components=new Map(Object.entries({
 'abyssal tentacle':[['Abyssal whip',1],['Kraken tentacle',1]],'amulet of blood fury':[['Amulet of fury',1],['Blood shard',1]],'blade of saeldor':[['Blade of saeldor (inactive)',1],['Crystal shard',100]],'crystal helm':[['Crystal armour seed',1],['Crystal shard',50]],'crystal body':[['Crystal armour seed',3],['Crystal shard',150]],'crystal legs':[['Crystal armour seed',2],['Crystal shard',100]],'emberlight':[['Tormented synapse',1]],'purging staff':[['Tormented synapse',1]],'scorching bow':[['Tormented synapse',1]],'ferocious gloves':[['Hydra leather',1]],'magic shortbow (i)':[['Magic shortbow',1],['Magic shortbow scroll',1]],'neitiznot faceguard':[['Helm of neitiznot',1],['Basilisk jaw',1]],'ring of suffering (i)':[ ['Ring of suffering',1]],'avernic defender':[['Avernic defender hilt',1]],
}));
components.set('crystal bow',[['Crystal weapon seed',1],['Crystal shard',40]]);
components.set('bow of faerdhinen',[['Bow of faerdhinen (inactive)',1],['Crystal shard',100]]);
for(const n of ['berserker','archers','ring of the gods','warrior','seers']){const b=n==='ring of the gods'?n:n+' ring';components.set(b+' (i)',[[b,1]]);raidNames.add(b+' (i)');}
for(const n of ['eldritch','harmonised','volatile'])components.set(n+' nightmare staff',[['Nightmare staff',1],[n+' orb',1]]);
for(const [n,g] of Object.entries({'book of law':'Armadyl','book of darkness':'Ancient','unholy book':'Zamorak','holy book':'Saradomin','book of balance':'Guthix','book of war':'Bandos'})){components.set(n,Array.from({length:4},(_,i)=>[g+' page '+(i+1),1]));raidNames.add(n);}
for(const n of ['pe','pr','et','pe)(et','pr)(et','pr)(pe','max']){const codes=n==='max'?['pe','pr','et']:n.split(')(');components.set('avernic treads ('+n+')',[['Avernic treads',1],...codes.map(c=>[({pe:'Pegasian boots',pr:'Primordial boots',et:'Eternal boots'})[c],1]),['Demon tear',4000*codes.length]]);}
components.set("elidinis' ward (f)",[["Elidinis' ward",1],['Arcane sigil',1],['Soul rune',10000]]);
components.set('toxic staff of the dead',[['Staff of the dead',1],['Magic fang',1]]);
components.set('trident of the seas',[['Uncharged trident',1]]);
components.set('trident of the swamp',[['Uncharged toxic trident',1]]);
components.set('seeking broad arrows',[['Broad arrowhead',1],['Seeking headless arrow',1]]);
const gloveCosts={'leather gloves':50,'bronze gloves':50,'iron gloves':50,'steel gloves':50,'black gloves':100,'mithril gloves':500,'adamant gloves':2000,'rune gloves':5000,'dragon gloves':50000,'barrows gloves':130000};
function unlock(x){const n=norm(x.name);if(n==='arkan blade')return 'The Final Dawn';if(n==='guthix staff'||n==='saradomin staff'||n==='zamorak staff')return 'Mage Arena I';if(n==='dawnbringer')return 'Theatre of Blood — temporary Phase 1 weapon';if(n in gloveCosts)return 'Recipe for Disaster; chest price '+gloveCosts[n].toLocaleString()+' GP';if(/^ardougne cloak [1-4]$|^rada.s blessing [1-4]$/.test(n))return 'Achievement Diary: '+['','Easy','Medium','Hard','Elite'][Number(n.at(-1))];if(/dizana.s quiver/.test(n))return 'Fortis Colosseum';if(/ava.s (attractor|accumulator)/.test(n))return 'Animal Magnetism';if(/ava.s assembler/.test(n))return 'Animal Magnetism + Vorkath’s head';if(/^arclight$/.test(n))return 'Darklight + Ancient shards';if(/^keris partisan/.test(n))return 'Keris partisan unlock';if(/^(elite )?void /.test(n))return 'Pest Control'+(n.startsWith('elite')?' + Elite Void unlock':'');if(/^salve amulet/.test(n))return 'Salve amulet unlock';if(/^imbued .* cape$/.test(n))return 'Mage Arena II';return ({'ancient sceptre':'Ancient staff + Ancient icon','book of the dead':'A Kingdom Divided','dragon defender':'Warriors’ Guild','rune defender':'Warriors’ Guild','fighter torso':'Barbarian Assault','fire cape':'Fight Caves','infernal cape':'Inferno','mythical cape':'Dragon Slayer II'})[n]||null;}
const imbueMethod=/^(?:emir's arena|soul wars|nightmare zone)(?: imbue)?$/i;
const imbueName=n=>String(n||'').replace(/\s*\((?:emir['’]s arena|soul wars|nightmare zone)\)$/i,'').replace(/\s*\((i|ei)\)/gi,' ($1)');
export function imbueIdentity(x){
 const name=norm(imbueName(x?.name)),v=norm(x?.version);
 return /\((?:i|ei)\)$/.test(name)&&(!v||v==='normal'||imbueMethod.test(v)||name==='black mask (i)'&&v==='uncharged')?x.slot+'|'+name:null;
}
export function itemLabel(x){
 const group=imbueIdentity(x),name=(group?imbueName(x.name):x.name).replace(/\s*\(normal\)$/i,'');
 const v=norm(x.version).replace(/^\((.*)\)$/,'$1'),n=norm(name);
 const hide=v==='unpoisoned'||v==='normal'||v==='undamaged'||v==='new'&&/^(?:blood|blue|eclipse) moon\b/.test(n)||group&&imbueMethod.test(v);
 if(n==='broodoo shield (combat)'&&v==='uncharged')return 'Broodoo shield';
 return name+(x.version&&!hide?' ('+String(x.version).replace(/^\((.*)\)$/,'$1')+')':'');
}
// Item families verified against the Wiki collection-log, Leagues and activity tables.
// Do not match generic prefixes such as "ancient", "corrupted", "twisted" or "echo":
// those would unintentionally remove distinct legitimate main-game equipment.
const eventOnlyItems=new Set([
 'gloves of the damned','drygore blowpipe','the dogsword','thousand-dragon ward','thunder khopesh',
 'amulet of the monarchs','emperor ring',"devil's element",'crystal blessing',"nature's reprisal",
 'sunlight spear','sunlit bracers','infernal tecpatl','fang of the hound','shadowflame quadrant',
 "nature's recurve","v's helm","king's barrage",'lithic sceptre','echo axe','echo harpoon','echo pickaxe',
 'demonic sceptre','demonic quill','gauntlet cape','centurion cuirass'
]);
const clueCosmeticItems=new Set([
 'bear feet','mole slippers','frog slippers','demon feet','jester cape','shoulder parrot','highwayman mask',
 'beanie','flared trousers','pirate\'s hat','ring of nature','afro','golden apron',"golden chef's hat",'staff of bob the cat','rain bow','black cane','adamant cane','rune cane','dragon cane',
 'cape of skulls','cabbage round shield','crier bell','gnomish firelighter','clueless scroll',
 'cyclops head','zombie head (treasure trails)','pith helmet','explorer backpack','thieving bag',
 'nunchaku','dual sai','katana','briefcase','sagacious spectacles','top hat','monocle','big pirate hat',
 'deerstalker',"blacksmith's helm",'bucket helm','heavy casket','giant boot',"uri's hat",'left eye patch',
 'fancy tiara','half moon spectacles','ale of the gods','bowl wig','ring of coins','scroll sack',
 'enchanted hat','enchanted top','enchanted robe','hood of darkness','robe top of darkness',
 'robe bottom of darkness','gloves of darkness','boots of darkness','obsidian cape (r)'
]);
export function catalogueExclusionReason(x){
 const n=norm(x?.name),v=norm(x?.version);
 if(!n)return 'missing item';
 if(/^\(?6\)?$/.test(v)||/\(\(?6\)?\)$/.test(n))return 'six-charge variant';
 if(/^accursed sceptre\s*\(a\)/.test(n))return 'autocast variant';
 if(/pete kayer/.test(n+' '+v))return 'Pete Kayer challenge';
 if(/\(bh\)|\bbounty hunter\b|\b(?:morrigan|statius|vesta|zuriel)'s\b/.test(n))return 'Bounty Hunter or Deadman';
 if(/\bemir'?s arena\b/.test(n+' '+v)||/^(?:maoma's|koriff's|saika's|(?:(?:superior|elite) )?calamity|wristbands of the arena)\b/.test(n)||/\(wrapped\)/.test(n)||Number(x.id)===26781)return "Emir's Arena";
 if(/^broodoo shield\b/.test(n)&&!(n==='broodoo shield (combat)'&&v==='uncharged'))return 'duplicate or charged Broodoo shield';
 if(/^ghommal's .*defender\b/.test(n))return 'Ghommal defender variant';
 if(/^(?:crystal|corrupted) (?:helm|body|legs|bow|halberd|staff|dagger) \((?:basic|attuned|perfected)\)$/.test(n)||/\(the gauntlet\)/.test(n)||/^(?:crystal sceptre|corrupted (?:axe|pickaxe|harpoon|sceptre))$/.test(n))return 'Gauntlet-only item';
 if(/^corrupted (?:helm|kiteshield|platebody|platelegs|plateskirt)$/.test(n)||/\(historical\)/.test(n)||/^crystal (?:bow|shield) \(i\)$/.test(n))return 'restricted or historical item';
 if(/^(?:grid|event|during event)$/.test(v)||eventOnlyItems.has(n)||/^(?:echo (?!boots\b)|shattered |trailblazer |raging echoes |demonic (?:pacts |boots |hood |robe |sceptre|quill)|grid master |twisted (?:ancestral |banner|cane|coat|hat|boots|trousers|.*trophy))/.test(n)||/\b(?:trailblazer|shattered relics|raging echoes|demonic pacts|league(?:s)?[- ](?:only|exclusive))\b/.test(n+' '+v))return 'Leagues or temporary-event item';
 if(/^decorative\b/.test(n))return 'decorative equipment';
 if(/^(?:saradomin|zamorak|armadyl|bandos|ancient) (?:bracers|chaps|coif|d'hide (?:body|boots|shield|chaps|coif)|full helm|kiteshield|platebody|platelegs|plateskirt|robe (?:top|legs|bottom)|cloak|crozier|mitre|stole|halo|cape|mjolnir)$/.test(n)||/^imbued (?:saradomin|zamorak|ancient) cape$/.test(n)||/^(?:holy|unholy|honourable|war|ancient) blessing$/.test(n))return 'duplicate god equipment (Guthix retained)';
 if(clueCosmeticItems.has(n)||/\((?:h[1-5]|r|guthix|saradomin|zamorak)\)$/.test(n)||/^(?:mystic (?:hat|robe top|robe bottom|gloves|boots) \((?:dark|light|dusk)\)|(?:black|adamant|rune) (?:helm|full helm|platebody|kiteshield) \(h[1-5]\))$/.test(n)||/\b(?:heraldic|elegant|boater|beret|cavalier|headband|sandwich lady|bob the cat|bob shirt|samurai|musketeer|tuxedo|ankou|mummy|leprechaun|cabbage shield|wolf cloak|wolf mask|crier|dragon mask|demon mask|unicorn mask|imp mask|goblin mask|cat mask|penguin mask|team cape (?:i|x|zero))\b/.test(n)||/^(?:royal (?:crown|gown(?: top| bottom)?|sceptre)|(?:arceuus|hosidius|lovakengj|piscarilius|shayzien) (?:hood|scarf|banner)|(?:black|blue|red|green|white|pink|brown|gold) headband)$/.test(n))return 'cosmetic Treasure Trails reward';
 return null;
}
// Only omit ornamental/cosmetic or deliberately excluded items in recommendations.
// Keep functional upgrades, charged states, set effects and distinct enchanted tiers.
export function allowedRecommendationVariant(x){
 if(!x||catalogueExclusionReason(x))return false;
 const n=norm(x.name),v=norm(x.version);
 if(/\b(?:3rd|third)\s+age\b/.test(n)||/\((?:or|t|g|cr|ornament(?:ed)?|cosmetic|deadman(?: mode)?|beta)\)/.test(n)||/^(?:\(?(?:or|t|g|cr)\)?|trimmed|ornament(?:ed)?|cosmetic|festive|deadman mode)$/.test(v))return false;
 if(/^(?:radiant oathplate|sanguine torva|sanguine scythe of vitur|holy scythe of vitur|holy ghrazi rapier|holy sanguinesti staff|twisted ancestral|frozen abyssal whip|volcanic abyssal whip|blazing blowpipe|dinh's blazing bulwark|magma helm|tanzanite helm|masori assembler|dark infinity|light infinity|gilded)\b/.test(n))return false;
 if(/^(?:amulet of eternal glory|amulet of rancour \(s\)|silver (?:amulet of )?rancour)$/.test(n))return false;
 if(/^(?:.* )max (?:cape|hood)$/.test(n)||n==='dragon hunter crossbow (b)'||n==='dark bow'&&/^(?:blue|green|yellow|white)$/.test(v))return false;
 if(/\bslayer helmet(?:\s*\(i\))?$/.test(n)&&!/^slayer helmet(?:\s*\(i\))?$/.test(n))return false;
 if(/^(?:crystal (?:helm|body|legs)|bow of faerdhinen)\b.*\((?:amlodd|cadarn|crwys|hefin|iorwerth|ithell|meilyr|trahaearn)\)/.test(n))return false;
 return true;
}
// Resolve identical imbuing methods to one representative; the normal/base entry wins.
export function buildImbueAliases(items,isVerified=()=>true){
 const groups=new Map(),aliases=new Map();
 for(const x of items){const k=imbueIdentity(x);if(!k)continue;const a=groups.get(k)||[];a.push(x);groups.set(k,a)}
 for(const a of groups.values()){
  const rank=x=>Number(allowedRecommendationVariant(x))*8+Number(isVerified(x))*4+Number(!imbueMethod.test(norm(x.version))&&!/\((?:emir['’]s arena|soul wars|nightmare zone)\)$/i.test(x.name))*2;
  const rep=[...a].sort((a,b)=>rank(b)-rank(a)||a.id-b.id)[0];
  for(const x of a)aliases.set(x.id,rep.id);
 }
 return aliases;
}
function priceResolver(mapping,prices){const byName=new Map(mapping.map(x=>[norm(x.name),x.id]));const byId=new Set(mapping.map(x=>x.id));const fresh=(id,side)=>{const q=prices[id],t=q?.[side+'Time'],v=q?.[side];return byId.has(id)&&Number.isFinite(v)&&v>0&&Number.isFinite(t)&&Date.now()/1000-t<86400?v:null;};const named=(name,side)=>{const n=norm(name);if(n==='broad arrowhead')return side==='high'?55:null;if(n==='crystal shard'){const seed=fresh(byName.get('enhanced crystal teleport seed'),side);return seed===null?null:seed/150;}return fresh(byName.get(n),side)??(n==='demon tear'?fresh(byName.get('demon tears'),side):null);};return (x,side='high')=>{const n=norm(x.name);if(unlock(x))return null;if(n==='broad arrows')return side==='high'?60:null;const parts=components.get(n);if(parts){if(side==='low')return null;let total=0;for(const [name,count] of parts){const v=named(name,side);if(v===null)return null;total+=v*count;}return total;}if(chargedNames.has(n)&&/charged|active/.test(norm(x.version))){return named(n+' (uncharged)',side)??named(n+' (inactive)',side)??named(n+' (u)',side)??named(n+' (empty)',side)??named(n,side);}return fresh(x.id,side);};}

let engine, requirementDatabase;
const REQUIREMENT_SCHEMA=1;
export function validateRequirements(db){
 if(!db || db.schema!==REQUIREMENT_SCHEMA || !db.items || typeof db.items!=='object' || Array.isArray(db.items) || !Object.keys(db.items).length)throw Error('Invalid equipment requirements database');
 for(const [id,r] of Object.entries(db.items)){
  if(!/^\d+$/.test(id)||typeof r?.name!=='string'||typeof r.slot!=='string'||typeof r.source!=='string'||!r.levels||typeof r.levels!=='object'||Array.isArray(r.levels)||Object.entries(r.levels).some(([k,v])=>!k||!Number.isInteger(v)||v<1||v>99))throw Error('Invalid requirement entry: '+id);
 }
 return db;
}
export function equipmentEligibility(item,levels,db=requirementDatabase){
 if(!item)return {status:'met',missing:[],unknown:[],record:null};
 const record=db?.items?.[String(item.id)];
 if(!record||norm(record.name)!==norm(item.name)||record.slot!==item.slot)return {status:'unverified',missing:[],unknown:['Equipment requirements not verified'],record:null};
 const missing=[],unknown=[];
 for(const [skill,required] of Object.entries(record.levels)){
  const raw=levels?.[skill]??(skill==='Runecrafting'?levels?.Runecraft:undefined);
  const actual=Number(raw);
  if(raw===undefined||raw===null||raw===''||!Number.isInteger(actual)||actual<1||actual>99)unknown.push(skill+' '+required+' (level not supplied)');
  else if(actual<required)missing.push({skill,required,actual});
 }
 return {status:missing.length?'unmet':unknown.length?'unverified':'met',missing,unknown,record};
}
export function loadoutEligibility(equipment,levels,db=requirementDatabase,loadedDart=null){
 const items=[...Object.values(equipment||{}).filter(Boolean),...(loadedDart?[loadedDart]:[])];
 return items.map(item=>({item,...equipmentEligibility(item,levels,db)})).filter(r=>r.status!=='met');
}
const requirementMessage=r=>[...r.missing.map(x=>x.skill+' '+x.actual+'/'+x.required),...r.unknown].join(', ');
const wikiUrl=page=>'https://oldschool.runescape.wiki/w/'+encodeURIComponent(page.replaceAll(' ','_'));
async function getRequirementDatabase(){
 const response=await fetch(new URL('./equipment-requirements.json',import.meta.url),{cache:'no-cache'});
 if(!response.ok)throw Error('Equipment requirements database unavailable (HTTP '+response.status+'). Install equipment-requirements.json beside gear-planner.mjs.');
 return validateRequirements(await response.json());
}
const slots=['head','cape','neck','ammo','weapon','body','shield','legs','hands','feet','ring'];
const specSlotMap={specWeapon:'weapon',specShield:'shield',specAmmo:'ammo'},specSlots=Object.keys(specSlotMap);
// Wiki's Special attacks and Weapons with special attacks catalogue. Exact names
// intentionally avoid admitting same-family non-spec weapons and event variants.
const specialWeaponNames=new Set([
 'abyssal bludgeon','abyssal dagger','abyssal tentacle','abyssal whip','accursed sceptre',
 'ancient godsword','ancient mace','arclight','armadyl crossbow','armadyl godsword',
 'bandos godsword','barrelchest anchor','blisterwood flail','blue moon spear','bone dagger','brine sabre','burning claws',
 'crimson kisten','crystal axe','crystal halberd','crystal halberd (i)','crystal harpoon','crystal pickaxe',
 'dark bow','darklight','dawnbringer',"dinh's bulwark",'dorgeshuun crossbow','dragon 2h sword',
 'dragon axe','dragon felling axe','dragon battleaxe','dragon claws','dragon crossbow','dragon dagger',
 'dragon halberd','dragon harpoon','dragon hasta','dragon knife','dragon longsword','dragon mace',
 'dragon pickaxe','dragon scimitar','dragon spear','dragon sword','dragon thrownaxe','dragon warhammer',
 'dual macuahuitl','eclipse atlatl','elder maul','eldritch nightmare staff','emberlight','excalibur','eye of ayak',
 'granite hammer','granite maul','granite maul (ornate handle)','heavy ballista',
 'infernal axe','infernal harpoon','infernal pickaxe','ivandis flail','keris partisan of corruption','keris partisan of the sun',
 'light ballista','magic comp bow','magic longbow','magic shortbow','magic shortbow (i)','noxious halberd',
 "osmumten's fang",'purging staff','rod of ivandis','rune claws','rune thrownaxe',
 'saradomin godsword','saradomin sword',"saradomin's blessed sword",'scorching bow','seercull','soulreaper axe',
 'staff of balance','staff of light','staff of the dead','sunspear','tonalztics of ralos','toxic blowpipe',
 'toxic staff of the dead','ursine chainmace','voidwaker','volatile nightmare staff','webweaver bow',
 'zamorak godsword','zamorakian hasta','zamorakian spear','zaryte crossbow',"zorya's tome",
]);
const specialShields=new Set(['rondache','ancient wyvern shield','dragonfire shield','dragonfire ward']);
export function specialPickerEligible(x,slot){
 if(!x||!cleanItem(x)||!allowedRecommendationVariant(x))return false;
 const n=norm(x.name),v=norm(x.version);
 if(/\b(?:last man standing|deadman mode|beta)\b/.test(n+' '+v))return false;
 if(slot==='specWeapon')return x.slot==='weapon'&&specialWeaponNames.has(n);
 if(slot==='specShield')return x.slot==='shield'&&specialShields.has(n)&&(n==='rondache'||v==='charged');
 if(slot==='specAmmo'){
  if(x.slot==='ammo'&&/\bbolts?\b/.test(n))return /\bbolts \(e\)$/.test(n);
  if(bannedAmmo(x))return false;
  return x.slot==='ammo'&&searchRelevant(x)||/^(bronze|iron|steel|mithril|adamant|rune|amethyst|dragon) dart$/.test(n)&&x.slot==='weapon';
 }
 return false;
}
const key='osrs-gear-planner-v1';
let saved={},lastPersisted=null;try{lastPersisted=localStorage.getItem(key);saved=JSON.parse(lastPersisted||'{}')}catch{}
function persistState(){const json=JSON.stringify(saved);if(json!==lastPersisted){localStorage.setItem(key,json);lastPersisted=json}}
const el=(tag,text)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;return x};
export async function mount(root,context={}){
 let handoff=null;try{handoff=JSON.parse(sessionStorage.getItem('boss-atlas-open-target')||'null')}catch{}
 root.textContent='Loading Wiki DPS engine and equipment requirements…';
 try{
  [engine, requirementDatabase]=await Promise.all([engine??import('./gear-planner-engine.mjs'),requirementDatabase??getRequirementDatabase()]);
  if(!root.isConnected)return;
  if(handoff?.encounter){
   const target=atlasTargetKey(engine,handoff.encounter,handoff.target||handoff.encounter);
   saved.raid='none';if(target)((saved.raidSettings??={}).none??={}).target=target;
   try{sessionStorage.removeItem('boss-atlas-open-target')}catch{}
  }else if(Object.hasOwn(RAID_NAMES,context.raid)&&saved.lastHostRaid!==context.raid){
   saved.raid=context.raid;
  }
  if(Object.hasOwn(RAID_NAMES,context.raid))saved.lastHostRaid=context.raid;
  persistState();return draw(root,context);
 }catch(err){if(context.gpWorker)throw err;root.textContent='Gear Planner error: '+err.message}
}

// v22 presentation layer: the v21 DPS engine, pricing and optimizer are unchanged.
// Combat gear search filters. Existing loadouts are retained.
const funWeapons=/^(?:cursed goblin (?:hammer|staff|bow)|goblin paint cannon|rubber chicken|boxing gloves|beach boxing gloves|(?:assorted|black|blue|mixed|orange|purple|red|white|yellow) flowers|cursed banana|stale baguette|ham joint|swift blade|goblin paint cannon|carrot sword|rain bow|mouse toy|severed leg|rolling pin|meat tenderiser)$/i;
export function searchRelevant(x){
 if(!x||!slots.includes(x.slot)||bannedAmmo(x)||!allowedRecommendationVariant(x))return false;
 const n=norm(x.name);
 if(x.slot==='weapon'&&funWeapons.test(n))return true;
 if(/\b(?:christmas|halloween|easter|birthday|partyhat|santa hat|santa outfit|snow globe|snowman|bunny ears|trophy|crackers?|pumpkin lantern|nutcracker|prop sword|collection staff|staff of collection|holiday|ornamental flower|balloons?|candy cane|cosmetic|greegree|sled|crate of|crate with|pet rock|painted shield)\b/.test(n)||norm(x.category)==='banner'||/\b(?:last man standing|deadman mode|beta)\b/.test(n+' '+norm(x.version)))return false;
 const effects=/^(?:void (?:knight|ranger|mage|melee)|elite void|crystal (?:helm|body|legs)|(?:blood|blue|eclipse) moon|(?:dharok|guthan|verac|torag|karil|ahrim)'s |justiciar |inquisitor's |obsidian (?:helmet|platebody|platelegs)|black mask|(?:.* )?slayer helmet|salve amulet|ring of (?:recoil|suffering)|berserker necklace|torture|(?:ava's (?:attractor|accumulator|assembler))|dizana's quiver|blessed quiver)/;
 if(effects.test(n))return true;
 if(x.slot==='ammo'&&/\b(?:arrows?|bolts?|darts?|javelins?|tar|ballista)\b/.test(n))return true;
 // Retain real combat modifiers (including negative accuracy/damage only for explicit fun weapons).
 return Object.values(x.offensive||{}).some(v=>Number(v)>0)||['str','ranged_str','magic_str','prayer'].some(k=>Number(x.bonuses?.[k])>0)||/lightbearer|regen bracelet|rondache|blessing|holy wrench|guardian boots/i.test(n)||x.slot==='weapon'&&/^(?:powered staff|powered book|salamander|chinchompas|blaster|bulwark)$/i.test(x.category||'');
}
// Independent OR-style filtering. Hybrid equipment may match several styles.
export function matchesEquipmentStyles(item,selected,engine){
 const styles=new Set(selected);if(styles.size===3)return true;if(!styles.size||!item)return false;
 const o=item.offensive||{},b=item.bonuses||{},n=norm(item.name),matches=new Set();
 if([o.stab,o.slash,o.crush,b.str].some(v=>Number(v)>0))matches.add('Melee');
 if([o.ranged,b.ranged_str].some(v=>Number(v)>0))matches.add('Ranged');
 if([o.magic,b.magic_str].some(v=>Number(v)>0))matches.add('Magic');
 if(item.slot==='weapon'){for(const st of engine?.getCombatStylesForCategory(item.category)||[]){if(['stab','slash','crush'].includes(st.type))matches.add('Melee');else if(st.type==='ranged')matches.add('Ranged');else if(st.type==='magic')matches.add('Magic');}}
 if(/(?:arrows?|bolts?|darts?|javelins?|harpoons?|atlatl dart|avas? |ava.s |quiver|crystal (?:helm|body|legs)|void ranger|eclipse moon|archers ring)/i.test(n))matches.add('Ranged');
 if(/(?:tome of |elemental amulet|amulet of (?:air|water|earth|fire)|void mage|blue moon|seers ring|runes?$)/i.test(n))matches.add('Magic');
 if(/(?:void melee|blood moon|berserker necklace|berserker ring|inquisitor|obsidian (?:helmet|platebody|platelegs)|dharok|guthan|verac|torag|salve amulet)/i.test(n))matches.add('Melee');
 if(/salve amulet.*(?:i\)|ei\)|imbued)/i.test(n)){matches.add('Ranged');matches.add('Magic');}
 if(Number(b.prayer)>0||/^(?:elite )?void knight (?:top|robe|gloves)$|lightbearer|regen bracelet|ring of (?:suffering|the gods|recoil)|rondache|blessing|holy wrench|guardian boots|justiciar|dinh.s bulwark|spirit shield/i.test(n))for(const k of ['Melee','Ranged','Magic'])matches.add(k);
 return [...styles].some(k=>matches.has(k));
}
const slotSpriteIds={head:156,cape:157,neck:158,weapon:159,ring:160,body:161,shield:162,legs:163,hands:164,feet:165,ammo:166};
const prayerRules={0:[4],1:[7],2:[8],3:[9],4:[13],5:[16],6:[26],7:[27],8:[31],9:[34],10:[44],11:[45],12:[60,'knightWaves',65],13:[70,'knightWaves',70],14:[74,'rigour',70],15:[77,'augury',70],16:[1],17:[10],18:[28],19:[62,'deadeye'],20:[63,'mysticVigour'],21:[84,'zeal',0,75,75]};
export function prayerAvailable(id,levels,unlocks){
 const r=prayerRules[id];if(!r)return false;
 const [prayer,unlock,def=0,atk=0,str=0]=r;
 if(![[levels.Prayer,prayer],[levels.Defence,def],[levels.Attack,atk],[levels.Strength,str]].every(([v,req])=>!req||Number.isFinite(Number(v))&&Number(v)>=req)||unlock&&!unlocks[unlock])return false;
 if(id===21&&!unlocks.knightWaves)return false;
 if(id===10&&prayerAvailable(19,levels,unlocks)||id===11&&prayerAvailable(20,levels,unlocks)||id===13&&prayerAvailable(21,levels,unlocks))return false;
 return true;
}
const auxiliaryItems=[
 {id:'prayer:rigour',name:'Dexterous prayer scroll',slot:'prayer',unlockKey:'rigour',prayerId:14,mode:'Ranged',source:'Unlocks Rigour · 74 Prayer, 70 Defence',page:'Rigour'},
 {id:'prayer:augury',name:'Arcane prayer scroll',slot:'prayer',unlockKey:'augury',prayerId:15,mode:'Magic',source:'Unlocks Augury · 77 Prayer, 70 Defence',page:'Augury'},
 {id:'prayer:zeal',name:'Horn of Bran',slot:'prayer',unlockKey:'zeal',prayerId:21,mode:'Melee',source:'Unlocks Zeal · 84 Prayer, 75 Attack, 75 Strength, Piety unlock',page:'Zeal'},
 {id:'heart:imbued',name:'Imbued heart',slot:'boost',mode:'Magic',source:'Reusable Magic boost',page:'Imbued heart'},
 {id:'heart:saturated',name:'Saturated heart',slot:'boost',mode:'Magic',source:'Imbued heart + 150,000 Ancient essence; reusable Magic boost',page:'Saturated heart'}
];
const auxById=id=>auxiliaryItems.find(x=>x.id===id);
export function highestPrayers(mode,levels,unlocks,available=()=>true){
 const pick=ids=>ids.find(id=>available(id)&&prayerAvailable(id,levels,unlocks));
 if(mode==='Melee'){const elite=pick([21,13,12]);return elite!==undefined?[elite]:[pick([8,4,0]),pick([9,5,1])].filter(x=>x!==undefined);}
 const one=pick(mode==='Magic'?[15,20,11,7,3]:[14,19,10,6,2]);return one===undefined?[]:[one];
}
const potionEnumIds={ANCIENT:0,ATTACK:1,FORGOTTEN_BREW:2,IMBUED_HEART:3,MAGIC:4,OVERLOAD:5,OVERLOAD_PLUS:6,RANGING:7,SATURATED_HEART:8,SMELLING_SALTS:9,STRENGTH:10,SUPER_ATTACK:11,SUPER_STRENGTH:12,SUPER_RANGING:13,SUPER_COMBAT:14,SUPER_MAGIC:15,DEFENCE:16,SUPER_DEFENCE:17,MOONLIGHT:18,RUBY_HARVEST:19,BLACK_WARLOCK:20,SAPPHIRE_GLACIALIS:21};
const potionId=(e,k)=>e.Potion?.[k]??potionEnumIds[k];
const heartForPotion=(e,id)=>id===potionId(e,'IMBUED_HEART')?'heart:imbued':id===potionId(e,'SATURATED_HEART')?'heart:saturated':null;
export function potionAvailable(e,id,hasHeart){const heart=heartForPotion(e,id);return typeof e.PotionMap?.[id]?.calculateFn==='function'&&(!heart||hasHeart(heart));}
export function applyPotionSelection(e,p,ids,hasHeart){
 const chosen=[...new Set(ids)].filter(id=>potionAvailable(e,id,hasHeart));
 const boosts=chosen.map(id=>e.PotionMap[id].calculateFn(p.skills));
 p.boosts??={};for(const k of new Set([...Object.keys(p.boosts),...boosts.flatMap(x=>Object.keys(x))]))if(k!=='hp')p.boosts[k]=boosts.length?Math.max(...boosts.map(x=>x[k]??0)):0;
 p.buffs.potions=chosen;return chosen;
}
export function automaticPotions(e,p,mode,hasHeart){
 const names=mode==='Melee'?['SUPER_COMBAT','SUPER_ATTACK','SUPER_STRENGTH','ATTACK','STRENGTH']:mode==='Ranged'?['RANGING']:[...(hasHeart('heart:saturated')?['SATURATED_HEART']:[]),...(hasHeart('heart:imbued')?['IMBUED_HEART']:[]),'FORGOTTEN_BREW','ANCIENT','MAGIC'];
 const stats=mode==='Melee'?['atk','str']:mode==='Ranged'?['ranged']:['magic'];
 const candidates=names.map(k=>potionId(e,k)).filter(id=>potionAvailable(e,id,hasHeart)).map(id=>({id,boost:e.PotionMap[id].calculateFn(p.skills)}));
 const picked=[];for(const stat of stats){const best=[...candidates].sort((a,b)=>(b.boost[stat]??0)-(a.boost[stat]??0))[0];if(best&&(best.boost[stat]??0)>0&&!picked.includes(best.id))picked.push(best.id);}
 return applyPotionSelection(e,p,picked,hasHeart);
}
const prayerNames=['Burst of Strength','Clarity of Thought','Sharp Eye','Mystic Will','Superhuman Strength','Improved Reflexes','Hawk Eye','Mystic Lore','Ultimate Strength','Incredible Reflexes','Eagle Eye','Mystic Might','Chivalry','Piety','Rigour','Augury','Thick Skin','Rock Skin','Steel Skin','Deadeye','Mystic Vigour','Zeal'];
const prayerOptions={Melee:[0,1,4,5,8,9,12,13,21],Ranged:[2,6,10,14,19],Magic:[3,7,11,15,20]};
const prayerGroup=id=>[0,4,8].includes(id)?'strength':[1,5,9].includes(id)?'attack':'combined';
export function toggleOffensivePrayer(ids,id){
 if(ids.includes(id))return ids.filter(x=>x!==id);
 const group=prayerGroup(id);
 return [...ids.filter(x=>group!=='combined'&&prayerGroup(x)!=='combined'&&prayerGroup(x)!==group),id];
}
export function selectedPrayers(mode,levels,unlocks,manual,available=()=>true){
 if(!Array.isArray(manual))return highestPrayers(mode,levels,unlocks,available);
 let ids=[];for(const id of new Set(manual))if(available(id)&&prayerAvailable(id,levels,unlocks))ids=toggleOffensivePrayer(ids,id);
 return ids;
}
export function reductionLabel(k){
 const key=String(k).replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
 const names={dwh:'Dragon Warhammer',dragonwarhammer:'Dragon Warhammer',bgs:'Bandos Godsword',bandosgodsword:'Bandos Godsword',eldermaul:'Elder Maul',arclight:'Arclight',emberlight:'Emberlight',accursed:'Accursed Sceptre',accursedsceptre:'Accursed Sceptre',vulnerability:'Vulnerability',seercull:'Seercull',tonalztics:'Tonalztics of Ralos',tonalzticsofralos:'Tonalztics of Ralos',ayak:'Eye of Ayak',eyeofayak:'Eye of Ayak',boneDagger:'Bone Dagger',bonedagger:'Bone Dagger',tekton:'Tekton',vulnerable:'Vulnerability',markofdarkness:'Mark of Darkness'};
 return names[key]||String(k).replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
}
const gpCSS=`
.gp22{color:var(--text,#e8edf2);font-size:14px;line-height:1.5;min-width:0;overflow-wrap:anywhere}
.gp22 *, .gp22 *:before,.gp22 *:after{box-sizing:border-box}
.gp22 h2,.gp22 h3,.gp22 h4{margin:0 0 8px;line-height:1.3}.gp22 p{margin:6px 0 12px}
.gp22 .gp-muted{color:var(--muted,#a6b3c1);font-size:13px}
.gp22 .gp-header{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 18px}
.gp22 .gp-kicker{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:var(--accent,#aec6dd);font-weight:700}
.gp22 .gp-panel{background:var(--panel,#222831);border:1px solid var(--line,#39434f);border-radius:12px;padding:18px;min-width:0}
.gp22 .gp-combat-skills{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:0 0 12px}.gp22 .gp-combat-skills .gp-label{display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center;font-size:10px;white-space:nowrap}.gp22 .gp-combat-skill-icon{width:24px;height:24px;object-fit:contain;display:block}.gp22 .gp-combat-skills input{width:100%;min-width:0;padding:5px 2px;text-align:center;appearance:textfield;-moz-appearance:textfield}.gp22 .gp-combat-skills input::-webkit-inner-spin-button,.gp22 .gp-combat-skills input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.gp22 .gp-equipment-tabs{margin:0 0 14px}.gp22 .gp-equipment-tabs button{flex:1}.gp22 .gp-prayers-tab>.gp-list-box{margin-top:12px}
.gp22 .gp-layout{display:grid;grid-template-columns:minmax(0,1.06fr) minmax(0,1fr);gap:14px;align-items:start}
.gp22 .gp-segments,.gp22 .gp-actions,.gp22 .gp-presets{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.gp22 button,.gp22 select,.gp22 input:not([type=checkbox]){font:inherit;color:inherit;background:var(--control,#2b3540);border:1px solid var(--line,#39434f);border-radius:7px;padding:9px 11px;min-height:36px}
.gp22 button{cursor:pointer;transition:border-color .15s,background .15s}
.gp22 button:hover:not(:disabled){border-color:var(--accent,#aec6dd)}
.gp22 button:focus-visible,.gp22 select:focus-visible,.gp22 input:focus-visible{outline:2px solid var(--accent,#aec6dd);outline-offset:2px}
.gp22 button:disabled{opacity:.45;cursor:not-allowed}.gp22 .gp-primary,.gp22 .gp-active{background:var(--accent,#aec6dd);color:var(--activeText,#172016);font-weight:700}
.gp22 .gp-segments button{min-width:90px}
.gp22 .gp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-areas:". head ." "cape neck ammo" "weapon body shield" ". legs ." "hands feet ring";gap:7px;margin:12px auto;max-width:540px}
.gp22 .gp-slot{min-height:97px;padding:8px 5px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:3px;background:var(--stripe,#1c222a)}
.gp22 .gp-slot[aria-expanded=true]{border-color:var(--accent,#aec6dd);box-shadow:inset 0 0 0 1px var(--accent,#aec6dd)}
.gp22 .gp-slot[data-state=unmet],.gp22 .gp-slot[data-state=unverified]{border-color:#b58a58}
.gp22 .gp-slot-title{color:var(--muted,#a6b3c1);text-transform:uppercase;letter-spacing:.07em;font-size:10px;font-weight:600}
.gp22 .gp-slot-name{font-size:12px;font-weight:600;line-height:1.25;max-width:100%}
.gp22 .gp-slot-empty{font-size:11px;color:var(--muted,#a6b3c1)}
.gp22 .gp-icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;flex:0 0 36px;font-size:21px;color:var(--muted,#a6b3c1);position:relative}
.gp22 .gp-icon img{width:32px;height:32px;object-fit:contain;image-rendering:pixelated;position:absolute;inset:2px;background:var(--stripe,#1c222a);border-radius:4px}
.gp22 .gp-picker{border:1px solid var(--line,#39434f);border-radius:8px;padding:12px;margin-top:10px;background:var(--bg,#17191c)}
.gp22 [hidden]{display:none!important}
.gp22 .gp-picker-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.gp22 .gp-search{width:100%;margin:8px 0}
.gp22 .gp-result-list{max-height:300px;overflow:auto;display:grid;gap:4px;margin-top:8px}
.gp22 .gp-result-list button{display:flex;align-items:center;text-align:left;gap:8px;width:100%;background:var(--panel,#222831);padding:6px 9px;min-height:44px}
.gp22 .gp-result-text{flex:1;min-width:0}.gp22 .gp-result-text small{display:block;color:var(--muted,#a6b3c1)}
.gp22 .gp-tag{display:inline-block;border:1px solid var(--line,#39434f);border-radius:5px;padding:1px 5px;font-size:10px;color:var(--muted,#a6b3c1);line-height:1.5}
.gp22 .gp-tag[data-state=unmet],.gp22 .gp-tag[data-state=unverified]{color:#edc78d;border-color:#936f43}
.gp22 .gp-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}
.gp22 .gp-fields label,.gp22 .gp-label{display:block;font-size:12px;font-weight:600;color:var(--muted,#a6b3c1);margin-bottom:5px}
.gp22 .gp-fields input:not([type=checkbox]),.gp22 .gp-fields select{width:100%;max-width:100%;min-width:0}
.gp22 .gp-wide{grid-column:1/-1}
.gp22 .gp-target-mechanics{display:grid;gap:7px;padding:10px;border:1px solid var(--border,#3d4b59);border-radius:8px;background:rgba(0,0,0,.12)}
.gp22 .gp-target-mechanics[hidden]{display:none}
.gp22 .gp-mechanic-check{display:flex!important;align-items:center;gap:7px;cursor:pointer;line-height:1.4;margin:0!important}
.gp22 .gp-mechanic-check input{flex:none;width:16px;height:16px;margin:0}
.gp22 .gp-mechanic-slider label{display:flex!important;justify-content:space-between}
.gp22 .gp-mechanic-slider input{width:100%}
.gp22 .gp-mechanic-slider p{font-size:12px;margin:3px 0 0}

.gp22 .gp-loadout-area{display:grid;grid-template-columns:94px minmax(0,1fr);gap:12px;align-items:start}.gp22 .gp-gear-workspace{min-width:0}.gp22 .gp-loadout-nav{display:flex;flex-direction:column;gap:7px;min-width:0}.gp22 .gp-loadout-wrap{position:relative;min-width:0}.gp22 button.gp-loadout-delete{position:absolute;z-index:2;top:3px;right:3px;font-size:11px;line-height:1;min-height:0;padding:3px;border:1px solid #9c4549;background:#632e34;color:#ffc1c4;border-radius:4px}.gp22 .gp-loadout-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0 14px;min-width:0}.gp22 .gp-loadout-toolbar button{flex:1 1 135px;min-height:38px;white-space:normal;font-size:13px;padding:8px 10px}.gp22 button.gp-loadout-add{background:var(--accent,#aec6dd);color:var(--activeText,#172016);font-weight:700}.gp22 .gp-loadout-toolbar button.gp-loadout-rename{border:1px solid var(--line,#39434f);font-weight:600}.gp22 .gp-loadout-form-error{font-size:12px;color:#ffc1c4;margin:4px 0}.gp22 .gp-active-loadout-title{font-size:13px;text-align:center;margin-bottom:2px}.gp22 .gp-add-dialog{max-width:370px}.gp22 .gp-add-dialog label{display:block;font-size:12px;margin:9px 0}.gp22 .gp-add-dialog input[type=text],.gp22 .gp-add-dialog select{display:block;width:100%;margin-top:4px}.gp22 button.gp-loadout-card{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;min-width:0;padding:21px 4px 6px;background:var(--stripe,#1c222a);border:1px solid var(--line,#39434f)}.gp22 button.gp-loadout-selected{border-color:var(--accent,#aec6dd);box-shadow:inset 0 0 0 1px var(--accent,#aec6dd);background:color-mix(in srgb,var(--accent,#aec6dd) 12%,var(--stripe,#1c222a))}.gp22 .gp-mini-label{font-size:10px;font-weight:700;line-height:1.1;max-width:100%;overflow-wrap:anywhere}.gp22 .gp-mini-grid{display:grid;width:100%;max-width:76px;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-areas:". head ." "cape neck ammo" "weapon body shield" ". legs ." "hands feet ring";gap:2px}.gp22 .gp-mini-cell{display:flex;justify-content:center;align-items:center;min-width:0;aspect-ratio:1;border:1px solid var(--line,#39434f);border-radius:3px;background:var(--panel,#222831);overflow:hidden}.gp22 .gp-mini-grid .gp-icon{width:100%;height:100%;flex-basis:auto;font-size:11px}.gp22 .gp-mini-grid .gp-icon img{position:absolute;inset:1px;width:calc(100% - 2px);height:calc(100% - 2px);object-fit:contain;background:var(--panel,#222831)}.gp22 .gp-mini-grid .gp-icon{color:var(--muted,#a6b3c1)}@media(max-width:520px){.gp22 .gp-loadout-area{grid-template-columns:1fr}.gp22 .gp-loadout-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.gp22 .gp-mini-grid{max-width:63px}}
.gp22 .gp-raid-table-scroll{max-width:100%;overflow-x:auto}.gp22 .gp-raid-table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}.gp22 .gp-raid-table th,.gp22 .gp-raid-table td{padding:8px 10px;border-bottom:1px solid var(--line,#39434f);text-align:right;white-space:nowrap;font-size:12px}.gp22 .gp-raid-table th:first-child{text-align:left;position:sticky;left:0;background:var(--panel,#222831)}.gp22 .gp-raid-table .gp-best-dps{color:#6ee7a1;font-weight:700;background:#153a2c}.gp22 .gp-raid-table .gp-raid-current th:first-child{box-shadow:inset 3px 0 0 var(--accent,#aec6dd)}.gp22 button.gp-raid-encounter{background:transparent;border:0;padding:1px 4px;min-height:0;text-align:left;font-size:12px;color:inherit}.gp22 button.gp-raid-encounter:hover{color:var(--accent,#aec6dd);text-decoration:underline}
.gp22 .gp-buff-section{grid-column:1/-1;min-width:0}.gp22 .gp-buff-heading{display:flex;justify-content:space-between;align-items:center;gap:7px;margin-bottom:7px}.gp22 .gp-buff-heading h4{margin:0;font-size:13px}.gp22 .gp-buff-heading button{font-size:11px;min-height:28px;padding:4px 9px}.gp22 .gp-buff-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:5px}.gp22 button.gp-buff{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;min-height:82px;padding:6px 3px;background:var(--stripe,#1c222a);font-size:10px;line-height:1.2;text-align:center}.gp22 button.gp-buff img{width:30px;height:30px;object-fit:contain;image-rendering:pixelated}.gp22 button.gp-buff[aria-pressed=true]{border-color:var(--accent,#aec6dd);background:color-mix(in srgb,var(--accent,#aec6dd) 17%,var(--stripe,#1c222a));box-shadow:inset 0 0 0 1px var(--accent,#aec6dd)}.gp22 .gp-buff-state{font-size:9px;color:var(--muted,#a6b3c1)}.gp22 button.gp-buff[aria-pressed=true] .gp-buff-state{color:var(--accent,#aec6dd);font-weight:700}.gp22 button.gp-buff:disabled{opacity:.43;cursor:not-allowed}.gp22 .gp-buff-summary{font-size:11px;color:var(--muted,#a6b3c1);margin-top:5px}.gp22 button.gp-equip{position:absolute;bottom:3px;left:3px;z-index:2;padding:2px 5px;min-height:0;line-height:1.2;font-size:9px;border-radius:4px;background:var(--accent,#aec6dd);color:var(--activeText,#172016);font-weight:700}.gp22 .gp-suggested-cell .gp-slot{padding-bottom:22px}

.gp22 .gp-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:6px;margin:10px 0 16px}
.gp22 .gp-stat{padding:7px 9px;border-radius:6px;background:var(--stripe,#1c222a);border:1px solid var(--line,#39434f)}
.gp22 .gp-stat strong{display:block;font-size:17px;color:var(--accent,#aec6dd);font-variant-numeric:tabular-nums}
.gp22 .gp-stat small{color:var(--muted,#a6b3c1);font-size:10px}
.gp22 .gp-layout.gp-compare-active{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}@media(max-width:1050px){.gp22 .gp-layout.gp-compare-active{grid-template-columns:minmax(0,1fr)}}.gp22 .gp-equipment-compare{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}.gp22 .gp-equipment-compare.gp-has-preview{grid-template-columns:repeat(2,minmax(0,1fr))}.gp22 .gp-compare-column{min-width:0}.gp22 .gp-compare-column h4{text-align:center}.gp22 .gp-compare-column .gp-grid{width:100%}.gp22 .gp-live-values .gp-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}@media(max-width:600px){.gp22 .gp-live-values .gp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}.gp22 .gp-live-values .gp-metric{min-width:0;padding:8px}.gp22 .gp-live-values .gp-metric strong{font-size:clamp(15px,1.8vw,22px)}.gp22 .gp-metric-delta{display:block;font-size:12px;margin-top:4px}.gp22 .gp-metric-delta.good{color:#81d7a3}.gp22 .gp-metric-delta.bad{color:#f29a9a}.gp22 .gp-preview-info{margin-top:8px}.gp22 .gp-metric-suggested{display:block;font-size:12px;color:var(--muted,#a6b3c1)}.gp22 .gp-compare-column .gp-slot{width:100%;min-width:0;border:1px solid var(--line,#39434f);border-radius:7px}.gp22 .gp-compare-column .gp-slot.gp-changed{border-color:#81d7a3;box-shadow:inset 0 0 0 1px #81d7a355}.gp22 .gp-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(124px,1fr));gap:8px;margin:10px 0}
.gp22 .gp-metric{background:var(--stripe,#1c222a);border:1px solid var(--line,#39434f);border-radius:8px;padding:12px;min-width:0}
.gp22 .gp-metric strong{display:block;color:var(--accent,#aec6dd);font-size:clamp(17px,2vw,24px);font-weight:700;font-variant-numeric:tabular-nums}
.gp22 .gp-metric small{display:block;color:var(--muted,#a6b3c1);font-size:11px}
.gp22 .gp-live{margin-top:12px}.gp22 .gp-warning:not(:empty){padding:10px;border:1px solid #936f43;border-radius:8px;color:#edc78d}
.gp22 details{border:1px solid var(--line,#39434f);border-radius:8px;padding:10px;margin:12px 0}
.gp22 summary{cursor:pointer;font-weight:600;padding:3px 0}
.gp22 .gp-lists{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
.gp22 .gp-list-box{min-width:0;background:var(--stripe,#1c222a);border:1px solid var(--line,#39434f);padding:12px;border-radius:8px}
.gp22 .gp-list-box select{margin-bottom:8px}.gp22 .gp-selected-items{max-height:240px;overflow:auto;margin-top:10px}.gp22 .gp-selected-items .gp-item{padding:4px;background:var(--panel,#222831);border-radius:5px}.gp22 .gp-list-box .gp-result-list{max-height:220px}
.gp22 .gp-lower{margin-top:14px}
.gp22 .gp-budget{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.gp22 .gp-budget input{width:180px;min-width:0;font-size:20px!important;font-weight:600}
.gp22 .gp-report{min-width:0;overflow-x:auto;margin-top:14px}
.gp22 .gp-search-progress{display:grid;gap:8px;padding:13px 14px;border:1px solid var(--line,#39434f);border-radius:8px;background:var(--panel,#222831)}
.gp22 .gp-progress-head{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:var(--muted,#a6b3c1)}
.gp22 .gp-progress-percent{color:var(--accent,#aec6dd);font-weight:700;font-variant-numeric:tabular-nums}
.gp22 .gp-progress-bar{display:block;width:100%;height:13px;border:0;appearance:none;-webkit-appearance:none;accent-color:var(--accent,#aec6dd);background:var(--stripe,#1c222a);border-radius:7px;overflow:hidden}
.gp22 .gp-progress-bar::-webkit-progress-bar{background:var(--stripe,#1c222a);border-radius:7px}
.gp22 .gp-progress-bar::-webkit-progress-value{background:var(--accent,#aec6dd);border-radius:7px}
.gp22 .gp-progress-bar::-moz-progress-bar{background:var(--accent,#aec6dd);border-radius:7px}

.gp22 .gp-report h3{margin-top:22px;color:var(--accent,#aec6dd);font-size:17px}
.gp22 .gp-report h3:first-child{margin-top:0}
.gp22 .gp-report table{border-collapse:collapse;width:100%;font-size:12px;margin:10px 0 18px}
.gp22 .gp-report td,.gp22 .gp-report th{padding:9px 10px;vertical-align:middle;border-bottom:1px solid var(--line,#39434f);text-align:left}
.gp22 .gp-report th{background:var(--head,#2c3643);font-size:11px;white-space:nowrap}
.gp22 .gp-report tr:nth-child(even) td{background:var(--stripe,#1c222a)}
.gp22 .gp-report td{font-variant-numeric:tabular-nums;min-width:75px}.gp22 .gp-report td:has(.gp-item){min-width:180px}
.gp22 .gp-report a{color:var(--accent,#aec6dd)}
.gp22 .gp-table-scroll{overflow-x:auto;max-width:100%;border:1px solid var(--line,#39434f);border-radius:8px}
.gp22 .gp-item{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0}
.gp22 .gp-item button{font-size:10px;padding:3px 7px;min-height:26px;margin-left:auto}
.gp22 .gp-item .gp-icon{width:26px;height:26px;flex-basis:26px;font-size:16px}.gp22 .gp-item .gp-icon img{width:22px;height:22px}
.gp22 .gp-final{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:10px 0}
.gp22 .gp-final-card{padding:10px;background:var(--stripe,#1c222a);border:1px solid var(--line,#39434f);border-radius:7px}
@media(max-width:820px){.gp22 .gp-layout,.gp22 .gp-lists{grid-template-columns:minmax(0,1fr)}}
@media(max-width:440px){.gp22 .gp-panel{padding:11px}.gp22 .gp-fields{grid-template-columns:repeat(2,minmax(0,1fr))}.gp22 .gp-grid{gap:4px}.gp22 .gp-slot{min-height:88px}.gp22 .gp-slot-name{font-size:11px}.gp22 .gp-segments button{min-width:0;flex:1}}

.gp22 .gp-grid{max-width:316px;width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:14px auto}
.gp22 .gp-cell{position:relative;aspect-ratio:1;min-width:0;min-height:0}
.gp22 .gp-slot{width:100%;height:100%;min-height:0;aspect-ratio:1;position:relative;padding:5px 4px 8px;gap:2px;overflow:hidden}
.gp22 .gp-slot .gp-icon{width:34px;height:34px;flex-basis:34px}
.gp22 .gp-slot-name{font-size:10px;line-height:1.12;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gp22 .gp-slot-title{font-size:9px}.gp22 .gp-slot-empty{font-size:10px}
.gp22 .gp-slot .gp-tag{font-size:9px;padding:0 3px}
.gp22 .gp-own{position:absolute;z-index:1;right:3px;bottom:3px;width:21px;height:21px;min-height:0;padding:0;border-radius:5px;font-size:13px;line-height:1;display:grid;place-items:center}
.gp22 .gp-own[data-owned=true]{background:#244b36;color:#c8f4d5;border-color:#497b59}
.gp22 .gp-search-any{display:block;width:min(100%,316px);margin:10px auto}
.gp22 .gp-overlay{position:fixed;inset:0;z-index:2147483000;background:#0009;display:flex;align-items:center;justify-content:center;padding:16px}
.gp22 .gp-picker{width:min(780px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:18px;margin:0;box-shadow:0 18px 80px #0009;border-color:var(--accent,#aec6dd);border-radius:13px}
.gp22 .gp-picker .gp-result-list{max-height:min(57dvh,520px)}
.gp22 .gp-stat{display:grid;grid-template-columns:22px 1fr;align-items:center;gap:2px 5px}
.gp22 .gp-stat img{width:20px;height:20px;object-fit:contain;grid-row:span 2;image-rendering:pixelated}
.gp22 .gp-stat strong{line-height:1}.gp22 .gp-stat small{line-height:1}
.gp22 .gp-lists{grid-template-columns:repeat(3,minmax(0,1fr))}
.gp22 .gp-prayer-row{display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--line,#39434f);padding:6px 0}
.gp22 .gp-prayer-row input{flex:none}.gp22 .gp-prayer-row small{display:block;font-size:11px;color:var(--muted,#a6b3c1)}
.gp22 .gp-prayer-row img{width:25px;height:25px;object-fit:contain;image-rendering:pixelated}
.gp22 .gp-sell{color:#d7f5df;background:#2b6442;border-color:#58946c;font-weight:700}

.gp22 .gp-boss-panel{margin:14px 0;padding:0;min-width:0;container-type:inline-size}
.gp22 .gp-boss-group{margin:0 auto 7px;max-width:464px;min-width:0}
.gp22 .gp-boss-group h5{display:flex;align-items:center;gap:9px;margin:0 0 5px;color:var(--muted,#b6c0cb);font-size:12px;font-weight:600;white-space:nowrap;text-align:center}
.gp22 .gp-boss-group h5:before,.gp22 .gp-boss-group h5:after{content:'';flex:1;height:1px;background:var(--line,#39434f)}
.gp22 .gp-boss-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(37px,1fr));gap:6px 4px;align-items:start}
.gp22 .gp-boss-stat{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px;padding:2px 0;min-width:0;text-align:center;cursor:help;background:none;border:0}
.gp22 .gp-boss-stat[data-wide=true]{grid-column:span 2}
.gp22 .gp-boss-stat[data-extra-wide=true]{grid-column:span 3}
.gp22 .gp-boss-stat:focus-visible{outline:1px solid var(--accent,#aec6dd);border-radius:4px;outline-offset:1px}
.gp22 .gp-boss-stat .gp-stat-icon{flex:0 0 27px;width:27px;height:27px;display:grid;place-items:center;font-size:24px;line-height:1;position:relative}
.gp22 .gp-boss-stat img{position:absolute;inset:0;width:27px;height:27px;object-fit:contain;image-rendering:pixelated}
.gp22 .gp-boss-stat img:not([hidden]){background:var(--panel,#222831)}
.gp22 .gp-boss-stat .gp-icon-modifier{position:absolute;right:-3px;bottom:0;font-size:10px;font-weight:800;color:#25292d;background:#b9c1cb;border-radius:3px;padding:1px 2px;line-height:1}
.gp22 .gp-detail-label{font-size:10px;color:var(--muted,#b6c0cb);line-height:1.15}
.gp22 .gp-boss-stat strong{font-size:13px;line-height:1.12;font-weight:500;display:block;max-width:100%;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.gp22 .gp-boss-stat[data-immune=true] .gp-stat-icon{opacity:.3;filter:grayscale(.65)}
.gp22 .gp-boss-group[data-row-size="6"] .gp-boss-grid{grid-template-columns:repeat(6,minmax(0,1fr))}
.gp22 .gp-boss-group[data-row-size="7"] .gp-boss-grid{grid-template-columns:repeat(7,minmax(0,1fr))}
.gp22 .gp-boss-group[data-row-size="9"] .gp-boss-grid{grid-template-columns:repeat(9,minmax(0,1fr))}
.gp22 .gp-boss-group[data-row-size="11"] .gp-boss-grid{grid-template-columns:repeat(6,minmax(0,1fr))}
.gp22 .gp-boss-group[data-row-size="5"] .gp-boss-grid{grid-template-columns:repeat(5,minmax(0,1fr))}
.gp22 .gp-boss-group[data-row-size="4"] .gp-boss-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
.gp22 .gp-boss-stat .gp-style-icons{display:grid;grid-template-columns:20px;place-items:center;justify-content:center;gap:1px;width:max-content;max-width:100%;height:auto}
.gp22 .gp-boss-stat .gp-style-icon{position:relative;display:grid;place-items:center;width:20px;height:20px;flex:none;font-size:18px}
.gp22 .gp-boss-stat .gp-style-icon img{width:20px;height:20px}
.gp22 .gp-boss-stat .gp-custom-strength img:not([hidden]),.gp22 .gp-boss-stat .gp-layered-defence img:not([hidden]),.gp22 .gp-boss-stat .gp-hit-sprite img:not([hidden]),.gp22 .gp-boss-stat .gp-style-icon img:not([hidden]){background:transparent}
.gp22 .gp-boss-stat img.gp-defence-shield{inset:auto 0 0 auto;width:20px;height:23px;mix-blend-mode:screen}
.gp22 .gp-boss-stat img.gp-defence-item{inset:0 auto auto 0;width:22px;height:22px;filter:drop-shadow(1px 1px 0 #191919)}
/* Ranged defence artwork stays individually recognizable with just a little overlap. */
.gp22 .gp-boss-stat .gp-stat-icon.gp-ranged-defence{width:31px;max-width:100%}
.gp22 .gp-boss-stat .gp-ranged-defence img.gp-defence-shield{width:18px;height:21px}
.gp22 .gp-boss-stat .gp-ranged-defence img.gp-defence-item{width:19px;height:19px}

.gp22 .gp-boss-stat .gp-layered-defence .gp-icon-fallback{position:absolute;inset:0 auto auto 0;font-size:17px;z-index:1}
.gp22 .gp-boss-stat .gp-hit-sprite img{object-fit:contain}
.gp22 .gp-boss-stat[data-immune=partial] .gp-stat-icon{opacity:.65}
.gp22 .gp-boss-stat[data-stat="Attack type"] .gp-stat-icon{width:100%;height:auto;flex:0 0 auto;min-height:27px}
.gp22 .gp-boss-stat .gp-style-icons[data-style-count="1"]{grid-template-columns:27px}
.gp22 .gp-boss-stat .gp-style-icons[data-style-count="1"] .gp-style-icon,.gp22 .gp-boss-stat .gp-style-icons[data-style-count="1"] .gp-style-icon img{width:27px;height:27px}
.gp22 .gp-boss-stat .gp-style-icons[data-style-count="2"]{grid-template-columns:20px;grid-template-rows:repeat(2,20px)}
.gp22 .gp-boss-stat .gp-style-icons[data-style-count="3"]{grid-template-columns:repeat(2,20px);grid-template-rows:repeat(2,20px)}
.gp22 .gp-boss-stat .gp-style-icons[data-style-count="3"] .gp-style-icon:first-child{grid-column:1/-1;justify-self:center}
@container(max-width:360px){.gp22 .gp-boss-group[data-row-size="9"] .gp-boss-grid{grid-template-columns:repeat(5,minmax(0,1fr))}.gp22 .gp-boss-group[data-row-size="7"] .gp-boss-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
@container(max-width:245px){.gp22 .gp-boss-group[data-row-size="6"] .gp-boss-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.gp22 .gp-boss-group[data-row-size="9"] .gp-boss-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.gp22 .gp-boss-panel .gp-boss-note{max-width:464px;margin:7px auto 0;font-size:11px;color:var(--muted,#a6b3c1);line-height:1.3}
.gp22 .gp-boss-note summary{cursor:pointer}
.gp22 .gp-boss-note .gp-muted{margin:4px 0 0;font-size:11px;line-height:1.35}
@media(max-width:360px){.gp22 .gp-boss-grid{grid-template-columns:repeat(auto-fit,minmax(34px,1fr));gap:4px 3px}.gp22 .gp-boss-stat .gp-stat-icon,.gp22 .gp-boss-stat img{width:24px;height:24px}.gp22 .gp-boss-stat .gp-stat-icon{flex-basis:24px}.gp22 .gp-detail-label{font-size:10px;color:var(--muted,#b6c0cb);line-height:1.15}
.gp22 .gp-boss-stat strong{font-size:12px}}
.gp22 .gp-spec-panel{margin:12px 0;padding:11px;border:1px solid var(--line,#39434f);border-radius:8px;background:var(--stripe,#1c222a)}
.gp22 .gp-spec-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:9px 0;max-width:300px}
.gp22 .gp-spec-grid .gp-slot{width:100%;min-width:0;aspect-ratio:1;min-height:0}
.gp22 .gp-spec-grid .gp-slot-title{font-size:10px}.gp22 .gp-spec-panel .gp-muted{font-size:12px}
.gp22 .gp-spec-toggle{display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px}
.gp22 .gp-spec-toggle input{appearance:none;width:36px;height:20px;border-radius:12px;background:#5c6772;position:relative;cursor:pointer;border:none;flex-shrink:0}
.gp22 .gp-spec-toggle input:checked{background:#4b9f70}.gp22 .gp-spec-toggle input:before{content:'';position:absolute;left:2px;top:2px;width:16px;height:16px;background:white;border-radius:50%;transition:transform .1s}.gp22 .gp-spec-toggle input:checked:before{transform:translateX(16px)}
.gp22 .gp-spec-details{font-size:12px;padding:8px 0;color:var(--muted,#a6b3c1);line-height:1.45}.gp22 .gp-spec-details strong{color:var(--text,#eef0f2)}
.gp22 .gp-sale-list{padding:9px;border:1px solid var(--line,#39434f);border-radius:8px;margin:10px 0}
.gp22 .gp-sale-notice{color:#edc78d;font-size:12px;margin:8px 0}
@media(max-width:955px){.gp22 .gp-lists{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:650px){.gp22 .gp-lists{grid-template-columns:minmax(0,1fr)}}
.gp22 .gp-raid-setups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:8px;margin:8px 0 16px}
.gp22 .gp-raid-setups .gp-raid-gear-grid{display:grid;width:100%;height:auto;max-width:108px;margin:8px auto}
.gp22 .gp-raid-gear-spec{display:flex;align-items:center;gap:4px}
@media(max-width:500px){.gp22 .gp-equipment-compare.gp-has-preview{grid-template-columns:minmax(0,1fr)}}
@media(max-width:440px){.gp22 .gp-grid{max-width:290px}.gp22 .gp-slot{min-height:0}.gp22 .gp-slot .gp-icon{width:28px;height:28px;flex-basis:28px}.gp22 .gp-picker{padding:12px}.gp22 .gp-overlay{padding:8px}}

.gp22 .gp-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,.9fr);gap:10px;align-items:start}
.gp22 .gp-layout>.gp-panel{padding:10px;min-width:0}.gp22 .gp-equipment-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}.gp22 .gp-equipment-tabs button{min-width:0;padding:6px 2px;font-size:11px}
.gp22 .gp-loadout-area{display:block}.gp22 .gp-loadout-nav{flex-direction:row;overflow-x:auto;margin-bottom:5px}.gp22 .gp-loadout-wrap{flex:0 0 46px}.gp22 .gp-loadout-nav{display:flex;align-items:start}.gp22 button.gp-loadout-card{box-sizing:border-box;width:46px;height:46px;min-height:46px;padding:3px;justify-content:center;gap:0}.gp22 button.gp-loadout-selected{height:auto;min-height:46px;padding:4px;gap:3px}.gp22 .gp-mini-grid{display:flex;width:34px;height:34px;max-width:34px;align-items:center;justify-content:center}.gp22 .gp-loadout-delete{opacity:0}.gp22 .gp-loadout-wrap:hover .gp-loadout-delete,.gp22 .gp-loadout-wrap:focus-within .gp-loadout-delete{opacity:1}
.gp22 .gp-equipment-compare{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.gp22 .gp-compare-column h4{margin:4px 0;text-align:center}
.gp22 .gp-compare-column .gp-grid{max-width:252px;gap:3px;margin:4px auto;grid-auto-rows:82px}
.gp22 .gp-compare-column .gp-cell{aspect-ratio:auto;min-width:0;min-height:0;height:82px}.gp22 .gp-compare-column .gp-slot{aspect-ratio:auto;padding:2px;gap:1px;height:100%;overflow:hidden}.gp22 .gp-compare-column .gp-slot .gp-icon{width:34px;height:34px;flex-basis:34px}
.gp22 .gp-suggested-cell .gp-slot{height:calc(100% - 19px)}.gp22 .gp-compare-column .gp-slot-name{flex-shrink:0}.gp22 .gp-compare-column .gp-slot-title{flex-shrink:0}.gp22 .gp-preview-actions{position:absolute;bottom:0;left:0;right:0;display:flex;gap:1px}.gp22 .gp-preview-actions button{position:static;min-height:0;flex:1;min-width:0;padding:1px 0;line-height:13px;border-radius:3px;display:grid;place-items:center;height:18px}.gp22 .gp-preview-actions img{width:11px;height:11px;object-fit:contain;image-rendering:pixelated}
.gp22 .gp-spec-panel{padding:3px;margin:4px 0;min-width:0}.gp22 .gp-spec-panel h4{font-size:12px;margin:2px 0}.gp22 .gp-spec-toggle{font-size:11px;justify-content:center}.gp22 .gp-spec-grid{margin:4px 0;gap:3px}.gp22 .gp-spec-panel .gp-cell{height:82px}.gp22 .gp-spec-panel .gp-slot{aspect-ratio:auto}.gp22 .gp-spec-panel .gp-slot-title{font-size:10px}
.gp22 .gp-ownership-tab .gp-lists{grid-template-columns:minmax(0,1fr)}.gp22 .gp-raid-panel .gp-raid-table-scroll{max-height:35vh;overflow:auto}.gp22 .gp-raid-panel .gp-report{max-height:42vh;overflow:auto}.gp22 .gp-upgrade-budget{margin-top:8px}.gp22 .gp-raid-panel table{font-size:11px}.gp22 .gp-raid-panel .gp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(min-width:1100px){.gp22 .gp-layout{align-items:stretch}.gp22 .gp-layout>.gp-panel{max-height:calc(100dvh - 100px);overflow:auto;scrollbar-gutter:stable}}
@media(max-width:1099px){.gp22 .gp-layout{grid-template-columns:repeat(2,minmax(0,1fr))}.gp22 .gp-raid-panel{grid-column:1/-1}}
@media(max-width:820px){.gp22 .gp-layout{grid-template-columns:minmax(0,1fr)}}


.gp22 .gp-picker-style-filters{display:flex;gap:14px;flex-wrap:wrap;padding:6px 0}.gp22 .gp-picker-style-filters label{display:flex;align-items:center;gap:4px}
.gp22 .gp-picker-result-row{display:flex;gap:4px;align-items:stretch}.gp22 .gp-picker-result-row>button:last-child{flex:1;min-width:0}.gp22 .gp-picker-result-row>button.gp-favorite{flex:0 0 30px;display:grid;place-items:center;padding:0;color:#e2bb68;font-size:20px;min-width:0}.gp22 .gp-picker-result-row>button.gp-favorite[aria-pressed=true]{background:#62512a;color:#ffdb81}
.gp22 .gp-optimizer-panel .gp-report{max-width:100%;overflow:auto}.gp22 .gp-optimizer-panel .gp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(min-width:1350px){.gp22{width:calc(100vw - 160px);max-width:none;margin-inline:calc((100% - 100vw + 160px)/2)}.gp22 .gp-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,.95fr) minmax(0,1fr);align-items:stretch}.gp22 .gp-layout>.gp-panel{max-height:calc(100dvh - 100px);overflow:auto}.gp22 .gp-raid-panel{grid-column:auto}}
@media(min-width:821px) and (max-width:1349px){.gp22 .gp-layout{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.gp22 .gp-raid-panel{grid-column:auto}}


/* Only the host dashboard containing the active Gear Planner is compact.
   This stylesheet is removed with the planner root when another tab opens. */
main:has(#gearPlannerRoot .gp22){padding-top:8px;padding-bottom:12px}
main:has(#gearPlannerRoot .gp22) #stats{display:none!important}
main:has(#gearPlannerRoot .gp22) #raidNav{margin:4px 0;gap:5px}
main:has(#gearPlannerRoot .gp22) #raidNav button{min-height:30px;padding:4px 8px}
main:has(#gearPlannerRoot .gp22) #raidHero{flex-direction:row;flex-wrap:wrap;min-height:0;height:auto;padding:3px 10px;margin:5px 0;gap:8px}
main:has(#gearPlannerRoot .gp22) #raidHero img{width:auto;max-width:140px;height:48px;object-fit:contain}
main:has(#gearPlannerRoot .gp22) #raidHero .all-logos{width:auto;flex:0 1 auto;gap:10px}
main:has(#gearPlannerRoot .gp22) #raidHero .all-logos img{width:auto;max-width:88px;height:40px}
main:has(#gearPlannerRoot .gp22) #raidHero h2{margin:0;font-size:16px}
main:has(#gearPlannerRoot .gp22) #raidHero p{margin:0;font-size:12px}
main:has(#gearPlannerRoot .gp22) #nav{margin:5px 0;gap:5px}
main:has(#gearPlannerRoot .gp22) #nav button,main:has(#gearPlannerRoot .gp22) .toolbar button{padding:4px 8px;min-height:0}
main:has(#gearPlannerRoot .gp22) .toolbar{margin:4px 0;gap:6px}
main:has(#gearPlannerRoot .gp22) #welcomeHelp{width:24px;height:24px;font-size:14px;margin:0 0 3px}
.gp22 .gp-header{gap:8px;margin:0 0 6px}
.gp22 .gp-header h2{font-size:18px;margin:0}
.gp22 .gp-header .gp-muted{font-size:11px}
@media(max-width:600px){main:has(#gearPlannerRoot .gp22) #raidHero .all-logos{gap:5px}main:has(#gearPlannerRoot .gp22) #raidHero .all-logos img{max-width:65px;height:32px}main:has(#gearPlannerRoot .gp22) #raidHero img{max-width:100px;height:40px}}


.gp22 .gp-raid-panel{display:flex;flex-direction:column;min-height:0}
.gp22 .gp-raid-panel>h3{margin:0 0 6px;flex:none}
.gp22 .gp-raid-panel .gp-raid-table-scroll{max-height:none;flex:1 1 auto;min-height:0;overflow:auto}
.gp22 .gp-raid-panel .gp-raid-table{height:100%;min-height:100%}
.gp22 .gp-raid-panel .gp-raid-table th,.gp22 .gp-raid-panel .gp-raid-table td{padding:3px 5px}
.gp22 .gp-raid-table thead th{position:sticky;top:0;z-index:1;background:var(--panel,#222831)}
.gp22 .gp-raid-table thead th:first-child{z-index:2}
.gp22 button.gp-raid-encounter{display:grid;place-items:center;width:36px;height:36px;padding:0}
.gp22 .gp-target-thumb{width:32px;height:32px;object-fit:contain;display:block}
.gp22 .gp-target-fallback{font-size:18px;color:var(--muted,#a6b3c1)}
@media(max-width:1349px){.gp22 .gp-raid-panel .gp-raid-table-scroll{max-height:75vh}}


.gp22 .gp-raid-panel{min-width:0;overflow:hidden}
.gp22 .gp-raid-panel .gp-raid-table-scroll{width:100%;min-width:0;max-width:100%;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
.gp22 .gp-raid-panel .gp-raid-table{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0}
.gp22 .gp-raid-table .gp-raid-target-col{width:32px}
.gp22 .gp-raid-panel .gp-raid-table th:first-child{width:32px;min-width:32px;max-width:32px;padding:0;left:0;z-index:1}
.gp22 .gp-raid-panel .gp-raid-table thead th:first-child{z-index:3}
.gp22 .gp-raid-panel .gp-raid-table thead th:not(:first-child){white-space:normal;overflow-wrap:anywhere;line-height:1.2}
.gp22 .gp-raid-panel button.gp-raid-encounter{width:32px;height:32px;margin:0;padding:0;border:0}


/* Square gear and special-attack cells; preview actions do not affect sizing. */
.gp22 .gp-suggested-cell .gp-slot[role=button]{cursor:pointer}.gp22 .gp-compare-column .gp-grid{max-width:228px;grid-auto-rows:auto;grid-template-rows:repeat(5,auto);gap:3px}
.gp22 .gp-compare-column .gp-spec-grid{width:100%;max-width:228px;margin:4px auto;gap:3px;grid-auto-rows:auto}
.gp22 .gp-compare-column .gp-cell,.gp22 .gp-compare-column .gp-spec-panel .gp-cell{height:auto;min-height:0;min-width:0;aspect-ratio:1 / 1;position:relative;align-self:start;width:100%}
.gp22 .gp-compare-column .gp-slot,.gp22 .gp-compare-column .gp-suggested-cell .gp-slot,.gp22 .gp-compare-column .gp-spec-panel .gp-slot{width:100%;height:100%;min-height:0;aspect-ratio:1 / 1;padding:2px;box-sizing:border-box}
.gp22 .gp-compare-column .gp-preview-actions{position:absolute;inset:2px 2px auto 2px;display:flex;justify-content:space-between;gap:0;z-index:2;pointer-events:none}
.gp22 .gp-compare-column .gp-preview-actions button{position:static;flex:none;width:15px;height:15px;min-height:0;min-width:0;padding:1px;display:grid;place-items:center;pointer-events:auto;border-radius:3px;background:var(--panel,#222831)}
.gp22 .gp-compare-column .gp-preview-actions button:disabled{opacity:.35;pointer-events:none}
.gp22 .gp-compare-column .gp-preview-actions img{width:11px;height:11px;object-fit:contain;image-rendering:pixelated}

/* Matching loadout/comparison parameters share rows; common modifiers are centered. */
.gp22 .gp-fields.gp-paired-fields{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 8px;align-items:end;margin-top:8px}
.gp22 .gp-paired-fields .gp-paired-cell{min-width:0;grid-column:auto}
.gp22 .gp-paired-fields select{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box}
.gp22 .gp-fields.gp-shared-fields{display:flex;justify-content:center;text-align:center;margin-top:10px}
.gp22 .gp-shared-fields>.gp-wide{width:min(100%,440px);min-width:0}
.gp22 .gp-shared-fields label{display:flex;align-items:center;justify-content:center;gap:5px}
.gp22 .gp-shared-checks{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap}.gp22 .gp-shared-fields details{text-align:center}
.gp22 .gp-shared-fields details label{display:flex!important;justify-content:center;align-items:center;gap:5px}
`;
// Cache exact raid DPS calculations across redraws and loadout switches.
const raidDpsCache=new Map(),metricsCache=new Map();let cachedCatalogue=null;
export function raidDpsCacheStats(){return {entries:raidDpsCache.size,hits:raidDpsHits,misses:raidDpsMisses}}
let raidDpsHits=0,raidDpsMisses=0;
function cachedRaidDps(e,p,target,sig=null){
 if(sig===null){const {uuid,...combatPlayer}=p;sig=JSON.stringify([combatPlayer,target]);}if(raidDpsCache.has(sig)){raidDpsHits++;return raidDpsCache.get(sig)}
 raidDpsMisses++;const q=structuredClone(p),m=structuredClone(target);
 Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));
 const v=!resolveMagic(e,q,m)?{error:'No compatible unlocked spell'}:(()=>{const dps=encounterMetrics(e,q,m,{withTtk:false,dpsOnly:true}).dps;return Number.isFinite(dps)&&dps>=0?{dps}:{error:'DPS unavailable'}})();
 if(raidDpsCache.size>=2000)raidDpsCache.delete(raidDpsCache.keys().next().value);
 raidDpsCache.set(sig,v);return v;
}
let raidJob=null;
function draw(root,context){
 if(raidJob){raidJob.cancel();raidJob=null}
 const e=engine;const levels={...(context.levels||{}),...Object.fromEntries(Object.entries(saved.levelOverrides||{}).filter(([name])=>['Attack','Strength','Defence','Hitpoints','Ranged','Magic','Prayer'].includes(name)))};const eligibilityMemo=new Map();const eligibility=x=>{const sig=x.id+'|'+x.name+'|'+x.slot;if(!eligibilityMemo.has(sig))eligibilityMemo.set(sig,equipmentEligibility(x,levels));return eligibilityMemo.get(sig)};const eligible=x=>eligibility(x).status==='met';
 root.replaceChildren();const panel=el('div');panel.className='gp22';root.append(panel);
 const css=el('style',gpCSS);panel.append(css);
 const make=(tag,cls,txt)=>{const n=el(tag,txt);n.className=cls;return n};
 const section=(parent,title,cls='gp-panel')=>{const n=make('section',cls);if(title)n.append(el('h3',title));parent.append(n);return n};
 const metricCards=values=>{const grid=make('div','gp-metrics');for(const [label,value] of values){const card=make('div','gp-metric');card.append(el('small',label),el('strong',value));grid.append(card)}return grid};
 const raid=Object.hasOwn(RAID_NAMES,saved.raid)?saved.raid:Object.hasOwn(RAID_NAMES,context.raid)?context.raid:'toa';const raidSaved=(saved.raidSettings??={})[raid]??={};
 const layout=make('div','gp-layout');panel.append(layout);
 const equipmentShell=section(layout,'Your equipment'),config=section(layout,'Encounter & combat');
 const tabBar=make('div','gp-segments gp-equipment-tabs'),equipmentPanel=make('div','gp-gear-tab'),prayersPanel=make('div','gp-prayers-tab'),potionsPanel=make('div','gp-potions-tab'),ownership=make('div','gp-ownership-tab');
 const equipmentTabs=[['Gear',equipmentPanel],['Prayers',prayersPanel],['Potions',potionsPanel],['Include & Exclude',ownership]];const tabNames=equipmentTabs.map(([name])=>name);
 tabBar.setAttribute('role','tablist');tabBar.setAttribute('aria-label','Your equipment');
 const tabButtons={};for(const [name,body] of equipmentTabs){const b=el('button',name);b.type='button';b.id='gp-tab-'+name.toLowerCase().replace(/[^a-z]+/g,'-');body.id='gp-pane-'+name.toLowerCase().replace(/[^a-z]+/g,'-');b.setAttribute('role','tab');b.setAttribute('aria-controls',body.id);body.setAttribute('role','tabpanel');body.setAttribute('aria-labelledby',b.id);tabButtons[name]=b;b.onclick=()=>chooseEquipmentTab(name);b.onkeydown=ev=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)){ev.preventDefault();const next=ev.key==='Home'?tabNames[0]:ev.key==='End'?tabNames.at(-1):tabNames[(tabNames.indexOf(name)+(ev.key==='ArrowLeft'?-1:1)+tabNames.length)%tabNames.length];chooseEquipmentTab(next);tabButtons[next].focus()}};tabBar.append(b);}
 function chooseEquipmentTab(name){saved.equipmentTab=name;for(const [n,body] of equipmentTabs){const selected=n===name;body.hidden=!selected;tabButtons[n].className=selected?'gp-active':'';tabButtons[n].setAttribute('aria-selected',String(selected));tabButtons[n].tabIndex=selected?0:-1;}persistState();}
 const combatSkills=make('div','gp-combat-skills');equipmentShell.append(combatSkills,tabBar,equipmentPanel,prayersPanel,potionsPanel,ownership);chooseEquipmentTab(tabNames.includes(saved.equipmentTab)?saved.equipmentTab:['Buffs','Boosts'].includes(saved.equipmentTab)?'Prayers':'Gear');
 const fields=make('div','gp-fields');config.append(fields);
 let fieldCount=0;
 function field(label,control,parent=fields,wide=false){const wrap=el('div');if(wide)wrap.className='gp-wide';control.id='gp22-field-'+(++fieldCount);const lab=make('label','gp-label',label);lab.htmlFor=control.id;wrap.append(lab,control);parent.append(wrap);return control}
 function select(options,value){const x=el('select');for(const [v,n] of options){const o=el('option',n);o.value=v;x.append(o)}x.value=value;return x}
 const combatModes=['Melee','Ranged','Magic'];
 const loadouts=saved.loadouts??={};
 if(!saved.loadoutMeta||typeof saved.loadoutMeta!=='object'||Array.isArray(saved.loadoutMeta)){saved.loadoutMeta=Object.fromEntries(combatModes.map(n=>[n,{name:n}]));}
 const loadoutMeta=saved.loadoutMeta;
 for(const [id,meta] of Object.entries(loadoutMeta)){if(!meta||typeof meta!=='object')delete loadoutMeta[id];else{meta.name=String(meta.name||meta.mode||id).slice(0,40);delete meta.mode;loadouts[id]??={};}}
 if(!Object.keys(loadoutMeta).length){loadoutMeta.Melee={name:'Melee'};loadouts.Melee??={};}
 const activeId=Object.hasOwn(loadoutMeta,saved.activeLoadout)?saved.activeLoadout:Object.keys(loadoutMeta).find(id=>id===saved.mode)||Object.keys(loadoutMeta)[0];
 saved.activeLoadout=activeId;const load=loadouts[activeId];const controls={};
 const combatKind=st=>st?.type==='magic'?'Magic':st?.type==='ranged'?'Ranged':'Melee';
 function weaponStyles(w){return e.getCombatStylesForCategory(w?.category||e.EquipmentCategory.NONE)||[]}
 function optimizerStyles(w,data){const list=weaponStyles(w),selected=weaponStyles(savedWeapon(data))[weaponStyleIndex(savedWeapon(data),data?.style)];const manual=selected?.stance==='Manual Cast'||(data?.spell!=null&&data.spell!==''&&data.spell!=='auto');return [...new Map(list.filter(st=>st.stance!=='Manual Cast'||manual||!list.some(x=>x.type==='magic'&&x.stance!=='Manual Cast')&&list.every(x=>x.type==='magic')).map(st=>[st.type+'|'+st.stance,st])).values()]}
 function weaponStyleIndex(w,value){const list=weaponStyles(w);if(value!=null&&value!==''&&list[Number(value)]?.type)return Number(value);const magic=list.findIndex(st=>st.type==='magic'&&!/manual cast/i.test(st.stance||''));if(magic>=0&&/staff|wand|sceptre|scepter|trident|tome|dawnbringer|shadow/i.test(w?.category+' '+w?.name)){const auto=list.findIndex(st=>st.type==='magic'&&st.stance==='Autocast');return auto>=0?auto:magic;}return Math.max(0,list.findIndex(st=>st.type));}
 function savedWeapon(data){return data?.weapon==null||data.weapon===''?null:e.equipment[Number(data.weapon)]}
 // Bounded, budget-aware complete loadouts. Engine DPS, not these shortlist
 // estimates, determines the winning combat style.
 function stylePackages(pool,base,price,cap){
  const stat=(x,k)=>{const b=x.bonuses||{},o=x.offensive||{};return k==='Magic'?4*(b.magic_str||0)+(o.magic||0):k==='Ranged'?3*(b.ranged_str||0)+(o.ranged||0):3*(b.str||0)+Math.max(o.stab||0,o.slash||0,o.crush||0)};
  const cost=x=>price(x)??Infinity, out=[], seen=new Set();
  const armor=['body','legs','head','neck','hands','cape','ring','feet','shield'];
  const items=[...new Map([...pool,...Object.values(base).filter(Boolean)].map(x=>[x.id,x])).values()].filter(x=>!excluded.has(x.id)&&eligible(x)&&cost(x)<=cap);
  for(const kind of combatModes){
   const ws=items.filter(x=>x.slot==='weapon'&&optimizerStyles(x,{}).some(t=>combatKind(t)===kind));
   const val=x=>(stat(x,kind)+ (kind==='Magic'?60:0))/Math.max(2,x.speed||4);
   const weapons=[...new Map([...[.1,.35,1].flatMap(f=>ws.filter(x=>cost(x)<=cap*f).sort((a,b)=>val(b)-val(a)).slice(0,4)),...ws.filter(x=>/shadow|trident|sanguinesti|warped sceptre|powered staff|fang|scythe|twisted bow|blowpipe|faerdhinen|eye of ayak/i.test(x.name))].map(x=>[x.id,x])).values()];
   const bySlot=Object.fromEntries(armor.map(k=>[k,items.filter(x=>x.slot===k&&stat(x,kind)>0).sort((a,b)=>stat(b,kind)-stat(a,kind)||cost(a)-cost(b))]));
   for(const w of weapons)for(const fraction of [.5,1]){
    let left=cap*fraction-cost(w);if(left<0)continue;
    const gear=Object.fromEntries(slots.map(k=>[k,null]));gear.weapon=w;
    const open=armor.filter(k=>!(k==='shield'&&w.isTwoHanded));
    for(const [i,k] of open.entries()){const x=bySlot[k].find(x=>cost(x)<=left/(open.length-i));if(x){gear[k]=x;left-=cost(x);}}
    const key=Object.values(gear).map(x=>x?.id).join(',');if(!seen.has(key)){seen.add(key);out.push({gear,kind});}
   }
  }return out;
 }
 function savedKind(data){const w=savedWeapon(data);return combatKind(weaponStyles(w)[weaponStyleIndex(w,data?.style)])}
 const mode=select(combatModes.map(x=>[x,x]),savedKind(load));mode.hidden=true;equipmentPanel.append(mode);
 function switchLoadout(id){if(!Object.hasOwn(loadoutMeta,id))return;generation++;saved.activeLoadout=id;saved.mode=savedKind(loadouts[id]);persistState();draw(root,context);}
 const practice=el('a','Practice in legacy simulator');
 const practiceUrl=new URL('../simulator/',import.meta.url);
 practiceUrl.searchParams.set('loadout',activeId);
 practice.href=practiceUrl.href;
 if(!context.gpWorker)practice.addEventListener('click',persistState);
 const saveForSimulator=el('button','Save simulator preset'),simStatus=el('span');
 saveForSimulator.type='button';
 simStatus.setAttribute('role','status');
 saveForSimulator.onclick=()=>{
  try{
   persistState();
   saveScimEquipmentPreset(localStorage,activeId,loadoutMeta[activeId].name,load,e.equipment);
   simStatus.textContent=' Saved to simulator equipment presets.';
  }catch(error){simStatus.textContent=' '+error.message;}
 };
 const openSimulator=el('a','Open simulator');
 openSimulator.href=new URL('../scim/',import.meta.url).href;
 equipmentPanel.append(practice,saveForSimulator,openSimulator,simStatus);
 const loadoutArea=make('div','gp-loadout-area'),loadoutNav=make('nav','gp-loadout-nav'),gearWorkspace=make('div','gp-gear-workspace');loadoutNav.setAttribute('aria-label','Combat loadouts');loadoutArea.append(loadoutNav,gearWorkspace);equipmentPanel.append(loadoutArea);
 {const raidSelect=field('Raid',select(Object.entries(RAID_NAMES),raid),fields,true);raidSelect.onchange=()=>{generation++;saved.raid=raidSelect.value;persistState();draw(root,context)}}
 const modeOptions=raid==='cox'?[['normal','Normal'],['cm','Challenge mode']]:raid==='tob'?[['normal','Normal'],['entry','Entry mode'],['hard','Hard mode']]:[['normal','Normal']];
 const raidMode=select(modeOptions,raidSaved.mode??'normal');if(modeOptions.length>1){field('Raid mode',raidMode);raidMode.onchange=()=>{generation++;raidSaved.mode=raidMode.value;persistState();draw(root,context)}}
 const monsters=raidMonsters(e,raid,raidMode.value).map(m=>m.gpUnavailable?m:withBossMetadata(raidMetadata(m),e));
 if(!monsters.length){panel.append(el('p','No encounters for this raid in the installed Wiki engine. Update the engine bundle.'));return;}
 const monsterLabel=targetLabel,groups=[...new Set(monsters.map(encounterLabel))];
 const oldIndex=raid==='toa'?Number(saved.boss)||0:0;
 const savedIndex=savedTargetIndex(monsters,raidSaved.target);
 const initialIndex=savedIndex>=0?savedIndex:monsters[oldIndex]?oldIndex:0;
 const encounter=field('Encounter',select(groups.map(g=>[g,g]),encounterLabel(monsters[initialIndex])));
 const targetOptions=group=>monsters.map((m,i)=>[m,i]).filter(([m])=>encounterLabel(m)===group).map(([m,i])=>[String(i),monsterLabel(m)]);
 const boss=field('Target',select(targetOptions(encounter.value),String(initialIndex)));
 const targetPrefs=raidSaved.targetSettings??={};
 // Per-target choices persist independently, including across mode changes.
 function prefs(m){return targetPrefs[targetKey(m)]??={};}
 for(const m of monsters){const prev=m.gpLegacyKeys?.find(k=>targetPrefs[k]);if(prev&&!targetPrefs[targetKey(m)])targetPrefs[targetKey(m)]={...targetPrefs[prev]};}
 const previousTarget=raidSaved.target;
 if(previousTarget&&savedIndex>=0){const m=monsters[savedIndex],p=prefs(m);
  if(m.gpMechanic==='bork'&&p.smorksHp==null){const match=previousTarget.match(/Smork HP (\d+)%/);if(match)p.smorksHp=Number(match[1]);}
  if(m.gpMechanic==='ocellus4'&&/Explosions/.test(previousTarget)){p.explosionDamage??=true;p.dodgeExplosions??=/With Speed-Up/.test(previousTarget);}
  if(m.gpMechanic==='ocellus3'&&/Untethered/.test(previousTarget))p.untethered??=true;
  if(m.gpMechanic==='warden2'&&/Core-ejected/.test(previousTarget))p.coreExposed??=true;
  if(m.gpMechanic==='kephri'&&/Aggressive/.test(previousTarget))p.aggressive??=true;
  if(m.gpMechanic==='zebak'&&/Enraged/.test(previousTarget))p.enraged??=true;
 }
 function number(label,value,min,max,visible=true,parent=fields){const x=el('input');x.type='number';x.min=min;x.max=max;x.value=value;if(visible)return field(label,x,parent);x.hidden=true;return x;}
 const inv=number('Raid level',raidSaved.inv??saved.inv??150,0,600,raid==='toa'),path=number('Path level',raidSaved.path??saved.path??0,0,6,raid==='toa'),party=number('Party size',raidSaved.party??(raid==='toa'?saved.party:1)??1,1,raid==='cox'?100:raid==='tob'?5:8);
 const coxCombat=number('Highest party combat level',raidSaved.combat??126,60,126,raid==='cox'),coxHP=number('Highest party Hitpoints level',raidSaved.hp??99,55,99,raid==='cox');
 const overlyDraining=el('input');overlyDraining.type='checkbox';overlyDraining.checked=!!raidSaved.overlyDraining;
 if(raid==='toa'){const wrap=make('label','gp-mechanic-check gp-wide');overlyDraining.setAttribute('aria-label','Overly Draining');wrap.append(overlyDraining,document.createTextNode(' Overly Draining — special attacks cost 100% energy'));fields.append(wrap);}
 const mechanicRegion=make('div','gp-target-mechanics gp-wide');fields.append(mechanicRegion);
 function renderTargetMechanics(){
  mechanicRegion.replaceChildren();const m=monsters[Number(boss.value)];if(!m)return;
  const settings=prefs(m),kind=m.gpMechanic;
  const change=()=>{persistState();calc()};
  const check=(k,label,help)=>{const wrap=make('label','gp-mechanic-check'),x=el('input');x.type='checkbox';x.checked=!!settings[k];x.setAttribute('aria-label',label);x.onchange=()=>{settings[k]=x.checked;change()};wrap.append(x,document.createTextNode(' '+label));if(help)wrap.title=help;mechanicRegion.append(wrap);return x;};
  if(kind==='mining'){const x=number('Party Mining Level',raidSaved.mining??99*(Number(party.value)||1),1,99*(Number(party.value)||1),true,mechanicRegion);x.onchange=()=>{raidSaved.mining=Math.max(1,Math.min(99*(Number(party.value)||1),Math.trunc(Number(x.value)||1)));x.value=raidSaved.mining;change()};}
  if(kind==='bork'){
   const box=make('div','gp-mechanic-slider'),title=el('label'),x=el('input'),readout=el('strong');x.type='range';x.min='0';x.max='100';x.step='1';x.value=String(settings.smorksHp??100);x.id='gp-smorks-hp';x.setAttribute('aria-label',"Smorks' HP");title.htmlFor=x.id;title.append(document.createTextNode("Smorks' HP: "),readout);
   const update=()=>{settings.smorksHp=Math.max(0,Math.min(100,Number(x.value)||0));readout.textContent=settings.smorksHp+'%';};update();x.oninput=()=>{update();refreshBossStats();persistState()};x.onchange=()=>{update();change()};box.append(title,x,make('p','gp-muted','Armour and magic resistance increase at each 25% HP breakpoint.'));mechanicRegion.append(box);
  }
  if(kind==='ocellus3'){check('backstab','Backstab bonus (+10% damage)','Applied to individual hitsplats.');check('untethered','Untether attack','Disables backstab and melee attacks while airborne.');}
  if(kind==='ocellus4'){check('dodgeExplosions','Dodge void explosions (−3 ticks, minimum 2)','Shortens the attack cooldown; a 5-tick weapon becomes 2-tick.');check('explosionDamage','Void explosions: slower weapons deal proportionally less damage','Uses the Wiki engine’s explosion hit distribution.');}
  if(kind==='verzik2')check('verzikStep','Step-back tick loss (1 tick every 3 melee attacks)','Average extra 1/3 tick per melee attack; models the requested 12-tick rhythm, not exact tile movement.');
  if(kind==='kephri')check('aggressive','Aggressive (final phase)','Switches to Kephri’s unshielded final-phase stats.');
  if(kind==='zebak')check('enraged','Enraged','Uses the enraged Zebak variant.');
  if(kind==='warden2')check('coreExposed','Core exposed','Switches from the shield phase to the exposed core.');
  if(m.gpUnavailable)mechanicRegion.append(make('p','gp-warning',m.gpUnavailable));
  mechanicRegion.hidden=!mechanicRegion.children.length;
 }
 function selectTarget(index){const m=monsters[index];if(!m)return;encounter.value=encounterLabel(m);boss.replaceChildren(...targetOptions(encounter.value).map(([v,n])=>{const o=el('option',n);o.value=v;return o}));boss.value=String(index);renderTargetMechanics();}
 encounter.onchange=()=>{const i=monsters.findIndex(m=>encounterLabel(m)===encounter.value);selectTarget(i);if(raid==='none'){raidSaved.target=targetKey(monsters[i]);persistState();draw(root,context)}else calc()};
 boss.onchange=()=>{renderTargetMechanics();calc()};
 overlyDraining.onchange=()=>{raidSaved.overlyDraining=overlyDraining.checked;calc()};
 const raidSettings=()=>({...normalizeToaSettings({toaInvocationLevel:inv.value,toaPathLevel:path.value,partySize:party.value}),partySize:Math.max(1,Math.min(raid==='cox'?100:raid==='tob'?5:8,Math.trunc(Number(party.value)||1))),mode:raidMode.value,partyMaxCombatLevel:coxCombat.value,partyMaxHpLevel:coxHP.value,partySumMiningLevel:raidSaved.mining??99*(Number(party.value)||1),overlyDraining:overlyDraining.checked});
 const targetFor=(base,reductions,mechanicsOverride)=>{const m=makeEncounter(e,base,{...raidSettings(),defenceReductions:reductions,mechanics:{...prefs(base),...mechanicsOverride}});if(m.gpUnavailable)return m;const result=withBossMetadata(raidMetadata(m),e),override=raidSaved.thrallOverrides?.[targetKey(base)];return typeof override==='boolean'?{...result,immunities:{...result.immunities,thralls:override}}:result};
 function commitRaidSettings(){const r=raidSettings();inv.value=r.toaInvocationLevel;path.value=r.toaPathLevel;party.value=r.partySize;coxCombat.value=Math.max(60,Math.min(126,Number(coxCombat.value)||126));coxHP.value=Math.max(55,Math.min(99,Number(coxHP.value)||99));if(raidSaved.mining!=null)raidSaved.mining=Math.max(1,Math.min(99*r.partySize,Number(raidSaved.mining)||99*r.partySize));}
 const bossStats=make('section','gp-boss-panel');bossStats.setAttribute('aria-label','Boss statistics');config.append(bossStats);
 const slotItems={},slotButtons={},ownedButtons={},slotNames={specWeapon:'Special weapon',specShield:'Special off-hand',specAmmo:'Special ammo',head:'Head',cape:'Cape',neck:'Neck',ammo:'Ammo',weapon:'Weapon',body:'Body',shield:'Off-hand',legs:'Legs',hands:'Hands',feet:'Feet',ring:'Ring'};
 const glyphs={head:'◈',cape:'◒',neck:'◇',ammo:'➶',weapon:'⚔',body:'▣',shield:'⬟',legs:'Ⅱ',hands:'✦',feet:'◩',ring:'○'};
 const wikiImage=f=>'https://oldschool.runescape.wiki/images/'+encodeURIComponent(f.replaceAll(' ','_'));
 const asset=(src,alt='')=>{const img=el('img');img.alt=alt;img.loading='lazy';img.decoding='async';img.onerror=()=>{img.hidden=true};img.src=src;return img};
 const itemIcon=(x,slot)=>{const box=make('span','gp-icon',glyphs[slot]||'◇');if(x){const filename=typeof x.image==='string'&&x.image?x.image.split('/').pop():x.name+'.png';box.append(asset(wikiImage(filename)))}else if(slotSpriteIds[slot]){const sprite=asset('https://osrsclans.cc/api/v1/osrs/sprites/'+slotSpriteIds[slot]+'.png');const label=({neck:'Neck',body:'Body',shield:'Shield',ammo:'Ammo',hands:'Hands',feet:'Feet'})[slot]||slot[0].toUpperCase()+slot.slice(1);let attempt=0;sprite.onerror=()=>{if(attempt++===0)sprite.src=wikiImage(label+' slot.png');else if(attempt===2)sprite.src=wikiImage(label+' slot icon.png');else sprite.hidden=true};box.append(sprite)}return box};
 const loadoutThumbs={};
 for(const [id,meta] of Object.entries(loadoutMeta)){
  const wrap=make('div','gp-loadout-wrap'),button=make('button','gp-loadout-card'+(activeId===id?' gp-loadout-selected':'')),mini=make('span','gp-mini-grid');button.type='button';button.setAttribute('aria-label','Open '+meta.name+' loadout');button.setAttribute('aria-pressed',String(activeId===id));mini.setAttribute('aria-hidden','true');if(activeId===id)button.append(make('span','gp-mini-label',meta.name));button.append(mini);button.title=meta.name+' · '+(savedWeapon(loadouts[id])?.name||'No weapon');button.onclick=()=>{if(activeId!==id)switchLoadout(id)};loadoutThumbs[id]={mini,button};
  const remove=make('button','gp-loadout-delete','🗑');remove.type='button';remove.setAttribute('aria-label','Delete '+meta.name+' loadout');remove.disabled=Object.keys(loadoutMeta).length===1;remove.title=remove.disabled?'Keep at least one loadout':'Delete '+meta.name;remove.onclick=()=>{if(remove.disabled)return;if(typeof globalThis.confirm==='function'&&!globalThis.confirm('Delete loadout "'+meta.name+'"? Its equipment and buff choices will be removed.'))return;const ids=Object.keys(loadoutMeta),next=id===activeId?(ids.find(x=>x!==id)):activeId;delete loadoutMeta[id];delete loadouts[id];switchLoadout(next)};wrap.append(button,remove);loadoutNav.append(wrap);
 }
 const loadoutToolbar=make('div','gp-loadout-toolbar'),addLoadout=make('button','gp-primary gp-loadout-add','+ Add loadout'),renameLoadout=make('button','gp-loadout-rename','Rename loadout');addLoadout.type=renameLoadout.type='button';addLoadout.setAttribute('aria-label','Add loadout');renameLoadout.setAttribute('aria-label','Rename loadout');addLoadout.title='Add another saved loadout';renameLoadout.title='Rename '+loadoutMeta[activeId].name;const clearLoadout=el('button','Clear loadout');clearLoadout.type='button';clearLoadout.onclick=()=>{if(typeof globalThis.confirm==='function'&&!globalThis.confirm('Clear all equipment and special attack slots in this loadout?'))return;for(const slot of [...slots,...specSlots])controls[slot].value='';dart.value='';specToggle.checked=false;delete load.style;styles();delete load.comparison;calc()};loadoutToolbar.append(addLoadout,renameLoadout,clearLoadout);equipmentPanel.insertBefore(loadoutToolbar,loadoutArea);
 const addOverlay=make('div','gp-overlay gp-add-overlay');addOverlay.hidden=true;const addDialog=make('div','gp-picker gp-add-dialog');addDialog.setAttribute('role','dialog');addDialog.setAttribute('aria-modal','true');addDialog.setAttribute('aria-label','Add combat loadout');addOverlay.append(addDialog);panel.append(addOverlay);
 const addName=el('input'),copy=el('input');addName.type='text';addName.maxLength=40;addName.placeholder='e.g. Baba fang';addName.setAttribute('aria-label','Loadout name');copy.type='checkbox';copy.checked=true;copy.setAttribute('aria-label','Copy current loadout');const copyLabel=el('label');copyLabel.append(copy,document.createTextNode(' Copy current equipment and buffs'));
 const addTitle=el('h4','New loadout'),addActions=make('div','gp-actions'),create=make('button','gp-primary','Create loadout'),cancelAdd=el('button','Cancel');create.type=cancelAdd.type='button';
 const addNameLabel=el('label','Name'),formError=make('p','gp-loadout-form-error','');formError.hidden=true;formError.setAttribute('role','alert');addNameLabel.append(addName);addActions.append(create,cancelAdd);addDialog.append(addTitle,addNameLabel,copyLabel,formError,addActions);
 let renaming=false,defaultName='';
 function closeAdd(){addOverlay.hidden=true;(renaming?renameLoadout:addLoadout).focus?.()}
 function nextName(kind){const names=new Set(Object.values(loadoutMeta).map(x=>x.name.toLowerCase()));let i=2;while(names.has((kind+' '+i).toLowerCase()))i++;return names.has(kind.toLowerCase())?kind+' '+i:kind}
 function resetFormError(){formError.hidden=true;formError.textContent=''}
 function openLoadoutEditor(rename){
  renaming=rename;resetFormError();addTitle.textContent=rename?'Rename loadout':'New loadout';addDialog.setAttribute('aria-label',rename?'Rename combat loadout':'Add combat loadout');create.textContent=rename?'Save name':'Create loadout';copyLabel.hidden=rename;defaultName=rename?loadoutMeta[activeId].name:nextName('Loadout');addName.value=defaultName;copy.checked=true;copy.disabled=false;addOverlay.hidden=false;addName.focus?.();addName.select?.();
 }
 addLoadout.onclick=()=>openLoadoutEditor(false);renameLoadout.onclick=()=>openLoadoutEditor(true);
 addName.oninput=resetFormError;
 cancelAdd.onclick=closeAdd;addOverlay.onclick=ev=>{if(ev.target===addOverlay)closeAdd()};addDialog.onkeydown=ev=>{if(ev.key==='Escape'){ev.preventDefault();closeAdd()}if(ev.key==='Enter'&&ev.target===addName){ev.preventDefault();create.onclick()}};
 create.onclick=()=>{
  const name=addName.value.trim().slice(0,40);if(!name){formError.textContent='Enter a loadout name.';formError.hidden=false;return}
  if(Object.entries(loadoutMeta).some(([id,meta])=>(!renaming||id!==activeId)&&meta.name.toLowerCase()===name.toLowerCase())){formError.textContent='A loadout with that name already exists.';formError.hidden=false;return}
  if(renaming){loadoutMeta[activeId].name=name;switchLoadout(activeId);return}
  let id;do{id='loadout-'+(saved.nextLoadoutId=(Number(saved.nextLoadoutId)||0)+1)}while(Object.hasOwn(loadoutMeta,id));loadoutMeta[id]={name};loadouts[id]=copy.checked?structuredClone(load):{};delete loadouts[id].comparison;switchLoadout(id)
 };
 const thumbKeys=new Map();function refreshLoadoutThumbs(){for(const [id,{mini,button}] of Object.entries(loadoutThumbs)){const x=savedWeapon(loadouts[id]);const key=x?x.id+'|'+x.version:'';if(thumbKeys.get(id)!==key){mini.replaceChildren(itemIcon(x,'weapon'));thumbKeys.set(id,key)}button.title=loadoutMeta[id].name+' · '+(x?itemLabel(x):'No weapon');}}
 const searchAny=make('button','gp-search-any gp-primary','Search any equipment slot');searchAny.type='button';searchAny.onclick=()=>openPicker('*');const activeTitle=make('h4','gp-active-loadout-title',loadoutMeta[activeId].name);gearWorkspace.append(activeTitle,searchAny);
 const comparison=make('div','gp-equipment-compare'),startingColumn=make('div','gp-compare-column'),suggestedColumn=make('div','gp-compare-column');startingColumn.append(el('h4','Your gear'));suggestedColumn.append(el('h4','Suggested gear'));const grid=make('div','gp-grid'),suggestedGrid=make('div','gp-grid');startingColumn.append(grid);suggestedColumn.append(suggestedGrid);suggestedColumn.hidden=false;comparison.append(startingColumn,suggestedColumn);gearWorkspace.append(comparison);let preview=null;
 if(!cachedCatalogue||cachedCatalogue.engine!==e){const native=Object.fromEntries(slots.map(slot=>[slot,e.equipment.filter(x=>x.slot===slot&&!bannedAmmo(x)).sort((a,b)=>itemLabel(a).localeCompare(itemLabel(b)))]));cachedCatalogue={engine:e,native,indices:new Map(e.equipment.map((x,i)=>[x,i])),aliases:buildImbueAliases(e.equipment,x=>!!equipmentEligibility(x,levels).record)}}
 const {indices,aliases:aliasMap}=cachedCatalogue;
 const canonicalId=id=>aliasMap.get(id)??id;
 const representative=x=>canonicalId(x.id)===x.id;
 cachedCatalogue.suggestions??=e.equipment.filter(x=>!bannedAmmo(x)&&allowedRecommendationVariant(x)&&representative(x));const suggestedItems=raid==='tob'?cachedCatalogue.suggestions:(cachedCatalogue.nonTob??=cachedCatalogue.suggestions.filter(x=>norm(x.name)!=='dawnbringer'));
 // This set retains the existing API while making ownership and exclusions method-independent.
 class ItemIdSet extends Set{
  add(id){return super.add(canonicalId(id))}
  has(id){return super.has(canonicalId(id))}
  delete(id){return super.delete(canonicalId(id))}
 }

 for(const slot of slots){const items=cachedCatalogue.native[slot];cachedCatalogue.search??={};slotItems[slot]=cachedCatalogue.search[slot]??=items.filter(x=>representative(x)&&searchRelevant(x));const control=el('input');control.type='hidden';control.value=load[slot]??'';control.hidden=true;control.setAttribute('aria-label',slotNames[slot]);controls[slot]=control;equipmentPanel.append(control);const cell=make('div','gp-cell');cell.style.gridArea=slot;const b=make('button','gp-slot');b.type='button';b.setAttribute('aria-label','Choose '+slotNames[slot]);b.setAttribute('aria-expanded','false');b.onclick=()=>openPicker(slot);slotButtons[slot]=b;const own=make('button','gp-own','+');own.type='button';own.hidden=true;own.onclick=()=>{const value=controls[slot].value;if(value==='')return;const x=e.equipment[Number(value)];if(!x)return;included.add(x.id);excluded.delete(x.id);soldIds.delete(x.id);persistLists()};ownedButtons[slot]=own;cell.append(b,own);grid.append(cell)}
 
 const specPanel=make('section','gp-spec-panel'),specGrid=make('div','gp-spec-grid');
 specPanel.append(el('h4','Special attack'));
 const specToggle=el('input');specToggle.type='checkbox';specToggle.checked=!!load.specEnabled;specToggle.setAttribute('aria-label','Use special attacks as soon as available');
 const specToggleLabel=make('label','gp-spec-toggle');specToggleLabel.append(specToggle,document.createTextNode(' Enabled'));specPanel.append(specToggleLabel,specGrid);
 const specItems={};
 for(const slot of specSlots){
  const native=specSlotMap[slot];cachedCatalogue.spec??={};specItems[slot]=cachedCatalogue.spec[slot]??=e.equipment.filter(x=>representative(x)&&specialPickerEligible(x,slot)).sort((a,b)=>itemLabel(a).localeCompare(itemLabel(b)));
  const items=[...specItems[slot]],old=load[slot]!==''&&load[slot]!=null?e.equipment[Number(load[slot])]:null;
  // Retain an existing saved switch even if v31.2 no longer offers it.
  if(old&&!items.includes(old)&&(old.slot===native||slot==='specAmmo'&&/ dart$/i.test(old.name)))items.push(old);
  const control=el('input');control.type='hidden';control.value=load[slot]??'';control.hidden=true;control.setAttribute('aria-label',slotNames[slot]);controls[slot]=control;equipmentPanel.append(control);
  const cell=make('div','gp-cell'),b=make('button','gp-slot');b.type='button';b.setAttribute('aria-label','Choose '+slotNames[slot]);b.setAttribute('aria-expanded','false');b.onclick=()=>openPicker(slot);slotButtons[slot]=b;
  const own=make('button','gp-own','+');own.type='button';own.hidden=true;own.onclick=()=>{const x=controls[slot].value===''?null:e.equipment[Number(controls[slot].value)];if(x){included.add(x.id);excluded.delete(x.id);soldIds.delete(x.id);persistLists()}};ownedButtons[slot]=own;cell.append(b,own);specGrid.append(cell);
 }
 const specOptions=el('details');specOptions.append(el('summary','Special energy, boss regeneration & Rondache'));
 const specFields=make('div','gp-fields');specOptions.append(specFields);config.append(specOptions);
 function specNumber(label,value,min,max,step='1'){const input=el('input');input.type='number';input.min=String(min);input.max=String(max);input.step=step;input.value=value??'';return field(label,input,specFields)}
 const startEnergy=specNumber('Starting special energy (%)',load.specStartEnergy??100,0,100);
 const specEncounterKey=()=>targetKey(monsters[Number(boss.value)]);
 const specOverrides=load.specOverrides??={};for(const m of monsters){const old=m.gpLegacyKeys?.find(k=>specOverrides[k]);if(old&&!specOverrides[targetKey(m)])specOverrides[targetKey(m)]={...specOverrides[old]};}let selectedSpecEncounter=specEncounterKey();
 const defenceCap=specNumber('Defence drain cap (levels; blank = default)',specOverrides[selectedSpecEncounter]?.defenceCap??'',0,10000);
 const regenTicksInput=specNumber('Stat restore interval (ticks; 0 = never)',specOverrides[selectedSpecEncounter]?.regenTicks??'',0,10000);
 const startCharge=specNumber('Rondache starting charges',load.specStartCharge??0,0,20);
 const incomingHits=specNumber('Rondache: eligible incoming hits/minute',load.specIncomingHits??0,0,100,'0.1');
 const mitigated=specNumber('Rondache: average prevented damage/hit',load.specMitigated??2,0,2,'0.1');
 
 const suggestedSpecPanel=make('section','gp-spec-panel'),suggestedSpecGrid=make('div','gp-spec-grid');const suggestedSpecToggle=el('input');suggestedSpecToggle.type='checkbox';suggestedSpecToggle.disabled=false;suggestedSpecToggle.onchange=()=>{comparisonData().specEnabled=suggestedSpecToggle.checked;refreshManualComparison()};const suggestedToggleLabel=make('label','gp-spec-toggle');suggestedToggleLabel.append(suggestedSpecToggle,document.createTextNode(' Enabled'));suggestedSpecPanel.append(el('h4','Special attack'),suggestedToggleLabel,suggestedSpecGrid);startingColumn.append(specPanel);suggestedColumn.append(suggestedSpecPanel);
 function saveSpecControls(){
  load.specEnabled=specToggle.checked;load.specStartCharge=Math.max(0,Math.min(20,Number(startCharge.value)||0));for(const slot of specSlots)load[slot]=controls[slot].value;
  load.specStartEnergy=Math.max(0,Math.min(100,Number(startEnergy.value)||0));load.specIncomingHits=Math.max(0,Number(incomingHits.value)||0);load.specMitigated=Math.max(0,Math.min(2,Number(mitigated.value)||0));
  specOverrides[selectedSpecEncounter]={defenceCap:defenceCap.value,regenTicks:regenTicksInput.value};
  const next=specEncounterKey();if(next!==selectedSpecEncounter){selectedSpecEncounter=next;defenceCap.value=specOverrides[next]?.defenceCap??'';regenTicksInput.value=specOverrides[next]?.regenTicks??'';}
 }
 function attachSpec(p,data,targetKey){
  const item=slot=>data[slot]===null||data[slot]===undefined||data[slot]===''?null:e.equipment[Number(data[slot])]||null;
  const config={enabled:!!data.specEnabled,singleSpecial:!!data.specSingle,startCharge:data.specStartCharge??0,weapon:item('specWeapon'),shield:item('specShield'),ammo:item('specAmmo'),startEnergy:data.specStartEnergy??100,mitigatedPerMinute:(Number(data.specIncomingHits)||0)*Math.min(2,Math.max(0,Number(data.specMitigated??2)||0)),...data.specOverrides?.[targetKey]};
  if(config.enabled){for(const x of [config.weapon,(config.weapon||p.equipment.weapon)?.isTwoHanded&&norm(config.shield?.name)!=='rondache'?null:config.shield,config.ammo])if(x&&!eligible(x))throw Error('Special attack equipment is level locked or unverified: '+itemLabel(x));}
  p.gpSpec=config;return p;
 }

 const overlay=make('div','gp-overlay');overlay.hidden=true;panel.append(overlay);
 const picker=make('div','gp-picker');picker.hidden=true;picker.setAttribute('role','dialog');picker.setAttribute('aria-modal','true');picker.setAttribute('aria-label','Equipment search');overlay.append(picker);overlay.onclick=ev=>{if(ev.target===overlay)closePicker()};
 const pickerHead=make('div','gp-picker-head'),pickerTitle=el('h4'),close=el('button','Close');close.type='button';pickerHead.append(pickerTitle,close);picker.append(pickerHead);
 const search=make('input','gp-search');search.type='search';search.placeholder='Search combat equipment…';search.setAttribute('aria-label','Search equipment');
 const styleFilters=make('div','gp-picker-style-filters');styleFilters.setAttribute('role','group');styleFilters.setAttribute('aria-label','Filter equipment by attack style');const styleChecks={};for(const kind of combatModes){const label=el('label'),x=el('input');x.type='checkbox';x.checked=(saved.searchStyles??combatModes).includes(kind);x.setAttribute('aria-label','Filter '+kind+' gear');styleChecks[kind]=x;label.append(x,document.createTextNode(' '+kind));styleFilters.append(label);x.onchange=()=>{saved.searchStyles=combatModes.filter(k=>styleChecks[k].checked);persistState();updatePicker();};}
 const pickerTools=make('div','gp-actions'),allItems=el('input');allItems.type='checkbox';const allLabel=el('label');allLabel.append(allItems,document.createTextNode(' Include non-raid combat gear'));const clear=el('button','Unequip');clear.type='button';pickerTools.append(allLabel,clear);const count=make('div','gp-muted'),results=make('div','gp-result-list');picker.append(search,styleFilters,pickerTools,count,results);
 let activeSlot=null,editingComparison=false;
 const slotRenderKeys=new Map();function refreshSlots(){for(const slot of [...slots,...specSlots]){const b=slotButtons[slot],x=controls[slot].value===''?null:e.equipment[Number(controls[slot].value)];const status=x?eligibility(x).status:'empty';b.setAttribute('data-state',status);b.title=x?itemLabel(x):'Choose '+slotNames[slot];const renderKey=controls[slot].value+'|'+status;if(slotRenderKeys.get(slot)!==renderKey){slotRenderKeys.set(slot,renderKey);b.replaceChildren(make('span','gp-slot-title',slotNames[slot]),itemIcon(x,specSlotMap[slot]||slot),make('span',x?'gp-slot-name':'gp-slot-empty',x?itemLabel(x):specSlotMap[slot]?'Use normal slot':'Select item'));if(x&&status!=='met'){const badge=make('span','gp-tag',status==='unmet'?'Level locked':'Unverified');badge.setAttribute('data-state',status);badge.title=requirementMessage(eligibility(x));b.append(badge)}}const own=ownedButtons[slot];own.hidden=!x;own.disabled=!!x&&included.has(x.id);own.textContent=x&&included.has(x.id)?'✓':'+';own.setAttribute('data-owned',String(!!x&&included.has(x.id)));own.setAttribute('aria-label',x?'Add '+itemLabel(x)+' to Owned Items':'Add to Owned Items');own.title=x&&included.has(x.id)?'Already in Owned Items':'Add to Owned Items'}}
 function closePicker(){const previous=activeSlot;activeSlot=null;editingComparison=false;overlay.hidden=picker.hidden=true;for(const b of Object.values(slotButtons))b.setAttribute('aria-expanded','false');if(previous==='*')searchAny.focus?.();else if(previous)slotButtons[previous].focus?.()}
 function chooseItem(x){if(!activeSlot||!x&&activeSlot==='*')return;if(editingComparison){const slot=specSlotMap[activeSlot]?activeSlot:x?.slot||activeSlot;const data=comparisonData();data[slot]=x?String(indices.get(x)):'';if(slot==='weapon'){delete data.style;if(x?.isTwoHanded)data.shield='';}if(slot==='shield'&&x&&savedWeapon(data)?.isTwoHanded){data.weapon='';delete data.style}if(specSlotMap[slot]&&x)data.specEnabled=true;closePicker();refreshManualComparison();return}const control=controls[specSlotMap[activeSlot]?activeSlot:x?.slot||activeSlot];if(!control)return;const old=control.value===''?null:e.equipment[Number(control.value)];control.value=x?(old&&canonicalId(old.id)===canonicalId(x.id)?control.value:String(indices.get(x))):'';if(activeSlot==='*'){control.onchange();updatePicker();search.focus?.();search.select?.();}else{closePicker();control.onchange()}}
 function updatePicker(){if(!activeSlot)return;const q=norm(search.value),items=activeSlot==='*'?(cachedCatalogue.allPickerItems??=Object.values(slotItems).flat().sort((a,b)=>itemLabel(a).localeCompare(itemLabel(b)))):(specSlotMap[activeSlot]?specItems[activeSlot]:slotItems[activeSlot]);
 const favorites=new Set(saved.favoriteEquipmentIds||[]);const selectedStyles=combatModes.filter(k=>styleChecks[k].checked);const compactQuery=q.replace(/\s+(?=\()/g,'');const metadata=cachedCatalogue.searchMetadata??=new Map();const meta=x=>{if(!metadata.has(x)){const label=norm(itemLabel(x));metadata.set(x,{label,compact:label.replace(/\s+(?=\()/g,''),styles:combatModes.filter(k=>matchesEquipmentStyles(x,[k],e)),raid:raidEligible(x)})}return metadata.get(x)};const matches=items.filter(x=>(selectedStyles.length===3||selectedStyles.some(k=>meta(x).styles.includes(k)))&&(allItems.checked||meta(x).raid||x.slot==='ammo'||funWeapons.test(x.name)||controls[x.slot].value===String(indices.get(x))||included.has(x.id))&&(!q||meta(x).label.includes(q)||meta(x).compact.includes(compactQuery))).sort((a,b)=>Number(favorites.has(canonicalId(b.id)))-Number(favorites.has(canonicalId(a.id)))||itemLabel(a).localeCompare(itemLabel(b)));
 count.textContent=matches.length+' items'+(matches.length>60?' · first 60 shown; narrow your search':'');results.replaceChildren();for(const x of matches.slice(0,60)){const b=el('button');b.type='button';const r=eligibility(x),body=make('span','gp-result-text',itemLabel(x));const req=Object.entries(r.record?.levels||{}).map(([s,n])=>s+' '+n).join(' · ');body.append(el('small',[slotNames[x.slot],r.status==='met'?req:requirementMessage(r)].filter(Boolean).join(' · ')));const badge=make('span','gp-tag',r.status==='met'?'Eligible':r.status==='unmet'?'Level locked':'Unverified');badge.setAttribute('data-state',r.status);b.append(itemIcon(x,x.slot),body,badge);b.onclick=()=>chooseItem(x);const row=make('div','gp-picker-result-row'),star=make('button','gp-favorite',favorites.has(canonicalId(x.id))?'★':'☆');star.type='button';star.setAttribute('aria-label',(favorites.has(canonicalId(x.id))?'Unfavorite ':'Favorite ')+itemLabel(x));star.setAttribute('aria-pressed',String(favorites.has(canonicalId(x.id))));star.title=favorites.has(canonicalId(x.id))?'Remove favorite':'Favorite item';star.onclick=()=>{const ids=new Set(saved.favoriteEquipmentIds||[]),id=canonicalId(x.id);if(ids.has(id))ids.delete(id);else ids.add(id);saved.favoriteEquipmentIds=[...ids];persistState();updatePicker();};row.append(star,b);results.append(row)}if(!matches.length)results.append(make('p','gp-muted','No matching combat gear.'))}
 function openPicker(slot,compare=false){if(activeSlot===slot&&editingComparison===compare){closePicker();return}editingComparison=compare;activeSlot=slot;overlay.hidden=picker.hidden=false;pickerTitle.textContent=(compare?'Comparison · ':'')+(slot==='*'?'Search all equipment slots':'Choose '+slotNames[slot]);search.value='';allItems.checked=true;clear.hidden=slot==='*';for(const [name,b] of Object.entries(slotButtons))b.setAttribute('aria-expanded',String(name===slot));updatePicker();search.focus?.()}
 search.oninput=updatePicker;allItems.onchange=updatePicker;clear.onclick=()=>chooseItem(null);close.onclick=closePicker;picker.onkeydown=ev=>{if(ev.key==='Escape'){ev.preventDefault();closePicker()}else if(ev.key==='Tab'&&typeof picker.querySelectorAll==='function'){const focusable=[...picker.querySelectorAll('button,input')].filter(x=>!x.disabled&&!x.hidden&&x.getClientRects().length);if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1);if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus()}else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus()}}};
 const combatNames=['Attack','Strength','Defence','Hitpoints','Ranged','Magic','Prayer'];
 for(const name of combatNames){const min=name==='Hitpoints'?10:1;const x=number(({Attack:'ATK',Strength:'STR',Defence:'DEF',Hitpoints:'HP',Ranged:'RNG',Magic:'MAG',Prayer:'PRAY'}[name]),levels[name]??min,min,99,true,combatSkills);{x.setAttribute('aria-label',name);x.title=name;const label=combatSkills.children[combatSkills.children.length-1].children[0];const image=asset(wikiImage(name+' icon.png'),name);image.className='gp-combat-skill-icon';label.prepend(image);}x.onchange=()=>{const value=Math.max(min,Math.min(99,Math.trunc(Number(x.value)||min)));x.value=value;(saved.levelOverrides??={})[name]=value;persistState();draw(root,context);};}

 const prayerFields=make('div','gp-fields'),potionFields=make('div','gp-fields');prayersPanel.append(prayerFields);potionsPanel.append(potionFields);
 const gearFields=make('div','gp-fields gp-paired-fields'),extras=make('div','gp-fields gp-shared-fields');gearWorkspace.append(gearFields,extras);
 const unlocks=saved.prayerUnlocks??={};
 const prayerName=i=>prayerNames[i]||String(e.Prayer?.[i]||i).toLowerCase().replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
 const activeBuffs={prayer:[],potion:[]};
 const prayerTiles=new Map(),potionTiles=new Map();
 function buffSection(label,kind){const box=make('div','gp-buff-section'),head=make('div','gp-buff-heading'),auto=el('button','Auto');auto.type='button';auto.setAttribute('aria-label','Auto-select '+label.toLowerCase());auto.onclick=()=>{load[kind==='prayer'?'manualPrayers':'manualPotions']=null;calc()};head.append(el('h4',label),auto);const grid=make('div','gp-buff-grid'),hint=make('p','gp-buff-summary','');grid.setAttribute('role','group');grid.setAttribute('aria-label',label);box.append(head,grid,hint);(kind==='prayer'?prayerFields:potionFields).append(box);return {auto,grid,hint}}
 const prayerGrid=buffSection('Offensive prayers','prayer'),potionGrid=buffSection('Boost potions','potion');
 function buffImage(name,definition,prayer=false){
  const embedded=typeof definition?.image==='string'?definition.image:definition?.image?.src;
  const file=prayer?name+'.png':/(heart|salts|harvest|warlock|glacialis)$/i.test(name)?name+'.png':name.replace(/\s*\(\d\)$/,'')+'(4).png';
  const sources=[...new Set([embedded&&/^(?:https?:|data:)/i.test(embedded)?embedded:null,wikiImage(file),wikiImage(name+'.png')].filter(Boolean))];const image=asset(sources[0]);let i=0;image.onerror=()=>{if(++i<sources.length)image.src=sources[i];else image.hidden=true};return image;
 }
 function makeBuffTile(kind,id,name,definition){const b=make('button','gp-buff'),state=make('span','gp-buff-state','Off');b.type='button';b.setAttribute('aria-label',name);b.setAttribute('data-buff-id',String(id));b.setAttribute('aria-pressed','false');b.append(buffImage(name,definition,kind==='prayer'),el('span',name),state);b.onclick=()=>{if(b.disabled)return;if(kind==='prayer')load.manualPrayers=toggleOffensivePrayer(load.manualPrayers??activeBuffs.prayer,id);else load.manualPotions=activeBuffs.potion.includes(id)?activeBuffs.potion.filter(x=>x!==id):[...activeBuffs.potion,id];calc()};return {b,state,name}}
 for(const id of new Set(Object.values(prayerOptions).flat()))if(e.Prayer?.[id]){const tile=makeBuffTile('prayer',id,prayerName(id),e.PrayerMap?.[id]);prayerTiles.set(id,tile);prayerGrid.grid.append(tile.b)}
 const potionEntries=Object.entries(e.PotionMap||{}).filter(([id,v])=>Number.isInteger(Number(id))&&typeof v?.calculateFn==='function').sort((a,b)=>Number(a[1].order??a[0])-Number(b[1].order??b[0]));
 for(const [key,def] of potionEntries){const id=Number(key),tile=makeBuffTile('potion',id,def.name||('Potion '+id),def);potionTiles.set(id,tile);potionGrid.grid.append(tile.b)}
 function refreshBuffGrids(p){
  for(const [id,{b}] of prayerTiles)b.hidden=false;activeBuffs.prayer=[...p.prayers];activeBuffs.potion=[...p.buffs.potions];
  const update=(tiles,selected,available,why)=>{for(const [id,{b,state,name}] of tiles){const enabled=available(id),on=enabled&&selected.includes(id);b.disabled=!enabled;b.setAttribute('aria-pressed',String(on));b.title=enabled?(on?'Disable ':'Enable ')+name:why(id);state.textContent=enabled?(on?'On':'Off'):'Locked'}};
  update(prayerTiles,activeBuffs.prayer,id=>prayerAvailable(id,levels,unlocks),id=>'Unavailable: level or permanent prayer unlock required, or replaced by a higher prayer.');
  update(potionTiles,activeBuffs.potion,id=>potionAvailable(e,id,heart=>included.has(heart)),id=>'Add the '+(potionTiles.get(id)?.name||'heart')+' to Owned Items first.');
  for(const [grid,key] of [[prayerGrid,'manualPrayers'],[potionGrid,'manualPotions']]){const auto=!Array.isArray(load[key]);grid.auto.className=auto?'gp-active':'';grid.auto.setAttribute('aria-pressed',String(auto));grid.auto.textContent=auto?'Auto ✓':'Auto';}
  prayerGrid.hint.textContent=Array.isArray(load.manualPrayers)?'Manual: selected prayers stay fixed for calculations and upgrade searches.':'Auto: strongest available offensive prayer(s). Click an icon to customize.';
  potionGrid.hint.textContent=Array.isArray(load.manualPotions)?'Manual: selected boosts stay fixed for calculations and upgrade searches. Overlapping stat boosts do not stack.':'Auto: strongest standard combat boost and owned hearts. Click icons to customize, including raid-specific boosts.';
 }
 const spellbook=select([['standard','Standard'],['ancient','Ancient Magicks'],['arceuus','Arceuus']],load.spellbook??(e.spells[Number(load.spell)]?.spellbook||'standard'));
 const spell=select([], 'auto'),markDarkness=el('input');markDarkness.type='checkbox';markDarkness.checked=!!load.markDarkness;const thrall=el('input');thrall.type='checkbox';thrall.checked=!!load.thrall;thrall.setAttribute('aria-label','Thrall');thrall.title='Adds 0.625 DPS when the target is not immune to thralls';
 const spellHint=make('p','gp-muted'),magicBuffs=load.magicBuffs??={},fragmentUnlocks=saved.magicFragments??={},magicChecks={};markDarkness.setAttribute('aria-label','Mark of Darkness active');
 const magicFields=make('div','gp-wide');extras.append(magicFields);magicFields.hidden=false;{field('Spellbook (assume unlocked)',spellbook,gearFields);field('Spell',spell,gearFields);const markLabel=el('label',' Mark of Darkness');markLabel.append(markDarkness);const thrallLabel=el('label',' Thrall');thrallLabel.append(thrall);const sharedChecks=make('div','gp-shared-checks');sharedChecks.append(markLabel,thrallLabel);magicFields.append(sharedChecks,spellHint);const magicSettings=el('details');magicSettings.append(el('summary','Spell modifiers & elemental fragments'));for(const [k,label,shared] of [['chargeSpell','Charge active (80 Magic)',false],['usingSunfireRunes','Use sunfire runes for fire spells',false],['fragmentOfWind','Wind fragment',true],['fragmentOfWater','Water fragment',true],['fragmentOfEarth','Earth fragment',true],['fragmentOfFire','Fire fragment',true]]){const input=el('input'),row=el('label',label+' ');input.type='checkbox';input.checked=!!(shared?fragmentUnlocks:magicBuffs)[k];input.onchange=()=>{(shared?fragmentUnlocks:magicBuffs)[k]=input.checked;calc()};row.append(input);row.style.display='block';magicSettings.append(row);magicChecks[k]=input}magicFields.append(magicSettings);}
 function rebuildSpells(value=load.spell||'auto'){spell.replaceChildren();for(const [v,n] of [['auto','Auto — best eligible spell'],['','None / built-in weapon spell'],...e.spells.map((sp,i)=>[String(i),sp]).filter(([,sp])=>sp.spellbook===spellbook.value&&sp.max_hit>0&&spellLevel(sp)<Infinity).map(([i,sp])=>[i,sp.name+' · '+spellLevel(sp)+' Magic'])]){const o=el('option',n);o.value=v;spell.append(o);}spell.value=[...spell.options||spell.children].some(o=>o.value===value)?value:'auto';}
 rebuildSpells();
 spellbook.onchange=()=>{rebuildSpells('auto');calc()};markDarkness.onchange=thrall.onchange=()=>{load.thrall=thrall.checked;calc()};
 const dart=field('Blowpipe darts',select([['','None'],...e.equipment.filter(x=>!bannedAmmo(x)&&/^(Bronze|Iron|Steel|Mithril|Adamant|Rune|Amethyst|Dragon) dart$/i.test(x.name)).map(x=>[String(x.id),x.name])],load.dart??''),gearFields);
 const reductionPanel=el('details');reductionPanel.append(el('summary','Defence Reductions'));const reductionFields=make('div','gp-fields');reductionPanel.append(reductionFields);config.append(reductionPanel);const reductions={};for(const [k,v] of Object.entries(e.createMonsterInputs(11778).defenceReductions)){const x=el('input');x.type=typeof v==='boolean'?'checkbox':'number';if(x.type==='checkbox')x.checked=!!load.reductions?.[k];else{x.min=0;x.value=load.reductions?.[k]??0}reductions[k]=field(reductionLabel(k),x,reductionFields)}

 function refreshBossStats(){
  bossStats.replaceChildren();
  const target=monsters[Number(boss.value)];if(!target)return;if(target.gpUnavailable){bossStats.append(make('p','gp-muted',target.gpUnavailable));return;}
  const reductionsNow=Object.fromEntries(Object.entries(reductions).map(([k,x])=>[k,x.type==='checkbox'?x.checked:Number(x.value)||0]));
  const encounter=targetFor(target,reductionsNow),inputs=encounter.inputs;
  const snap=bossSnapshot(e,encounter,inputs,specOverrides[specEncounterKey()]||{}),{base,full,current,metadata,rules,scaling,maxHits,rolls}=snap;
  const label=k=>({atk:'Attack',str:'Strength',def:'Defence',hp:'Hitpoints',ranged:'Ranged',magic:'Magic',magic_str:'Magic damage',ranged_str:'Ranged strength',flat_armour:'Flat armour',light:'Light ranged',standard:'Standard ranged',heavy:'Heavy ranged',maxHit:'Max hit'})[k]||String(k).replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
  const icons={atk:'Attack icon.png',str:'Strength icon.png',def:'Defence icon.png',hp:'Hitpoints icon.png',ranged:'Ranged icon.png',magic:'Magic icon.png',magic_str:'Magic icon.png',ranged_str:'Ranged icon.png',prayer:'Prayer icon.png',stab:'Stab attack icon.png',slash:'Slash attack icon.png',crush:'Crush attack icon.png',light:'Rune dart.png',standard:'Magic shortbow.png',heavy:'Rune crossbow.png',flat_armour:'Defence icon.png',baseHP:'Hitpoints icon.png',baseDef:'Defence icon.png',currentDef:'Defence icon.png',maxHit:'Strength icon.png',scaledMax:'Strength icon.png',cannons:'Dwarf multicannon.png',thralls:'Resurrect Greater Skeleton.png',air:'Wind Strike.png',wind:'Wind Strike.png',water:'Water Strike.png',earth:'Earth Strike.png',fire:'Fire Strike.png',poison:'Poison icon.png',venom:'Venom icon.png'};
  const defenceShield='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACYAAAAsCAYAAAAJpsrIAAABiUlEQVRYR+3WzW2DQBCGYSgj5pSecjN90INTh2/pKaetw9EXMTujZVnmm42lJOI9xGN+rMcbQB6HYXwMv7DxT8Cu17eutZum1zxHut3e85xXrBeFemFIcBtYz4dP05RntpTS92sTltLnZvbEfCl8CcHY2Q1jYleMhkVjYTYXDCsWAUZgALlXjIHJB6HL5SXPy7LkudUJk84V2+u8xs67cq3rcWGvo1b2OdbK3rEnzNP/W7GyZ15jkvvilxk9CyYY6q6UGcn7Wvf7R54tbJ7nPJfJzyMaxmRXM/KzR3LByudYq14YQNSKeXE9MEHJjHZhiMFFYTUU2sBQBBeBHaHQuL6EcSzMgxqGx7jCUAzHwLwo/DUwxOOwTbL7BCAxKFTAEI+TSozEolAFhmK4GiyCQpsNGo8rYVEUqm7UOJyF9aDQ7g7Nj7OQHhRq7tTaOCTActUkBoUOD9DauBLWg0Kug7Q27qdQyH2gVsch+69FURSiDtbqOAvrQSH6BE1x7XgUCp2kHeFiKJz5Bb6AHkvVeS79AAAAAElFTkSuQmCC';
  const strengthIcons={magic_str:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABwAAAAcCAYAAAByDd+UAAABqElEQVRIS7WVsUoEMRCGsxwcgo/ggxwIYulDKFhqIdoowll7INp4lZaCPoR2ogjX+g73CIIsHCt/cpOdJLOZ7Klfk0kW9uOf2bCV+ROqxpemqXwpkH1YhpO9Pp7Z3fbetTu2pPLkoB+hDFzePZuLwx1bO3ko/YWwakhEEi6j85f3z0C6olBOBmIh9jxpoZB/FA4uI7iUp+VJFSETDRdurQeJLH45kPZIqgo3hre2mpuj5VkolQSSDChCl46EwEvrgV2kGcZwmdLSNh0IEoIerUWtzDBNx7FyQQi6pErCMF0MCUFXW0kKnAyIwnw6wGeppQSZeyjL5vWJXZOZCikBbyXICoOXCiJCE4YyUCiUZEBrK8HTgUToyyX/LOTI8+Tk2kr0EuZkgKcEkrRQqKcjIB2P1s3k7dvuIW0/FCIRprMbb62Zh9mV38fcP53a9WPq0gGSWtjfJRKGaegqQNjF5vHCimgFk9mXezmJCEmotW5/dO5rABFxsHvTzlJiFWEOXQYyLdXICmKidMB/NCXCIplPRXQI3VqeFMT3sCWUcKIH6fUop1vC+QFUbBos0UVSNwAAAABJRU5ErkJggg==',ranged_str:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAZCAYAAAAv3j5gAAABVUlEQVRIS92VvVHEMBBGpZASjhqYISJkCCkCCiAgxJEJz5EJCSgAioCMgYwIhhqgBLLTzadlrbW0MrIwCS+xVtLtm9XfWWOMMwE7tBYGiV3TXvqg79bf3csLRyKm7zp0LyrjZCPZvxABxwU2bSuqsuKw1C9n5ofWHezvmpfXDx893jb+e3Ta+y8xTzoxmWRXzcnQ093cm/bs2LdJWi7LTLSOq7jo77xMSgDih+e3YpkyifaERQBJQSxCXFqZMiFUI5EyWV1pZdFgKomTAi3+qbJJkZZYk4BfiRhOGlMqAcpgXqZVg3bFHjHzZLgCdLnzsuxALJPLxzLAr4V8SQJBXCxiZFUg7A+9JO+Hn8PY1zWuJMkmRCCVySUDUrRzbs3e00qVVYnGEhBEIJVt5lckGR/rIAKQhT1zS4pAkNGSgco9kqQiQDJ5EHwvN3RqRID/lf9clLIFqpr2GK9NJ24AAAAASUVORK5CYII='};
  const defenceItems={stab:'Dragon dagger.png',slash:'Dragon scimitar.png',crush:'Dragon mace.png',magic:'Magic icon.png',standard:'Dragon arrow 5.png',heavy:'Dragon bolts 5.png',light:'Dragon dart.png',ranged:'Dragon arrow 5.png'};
  // Exact, visually checked Wiki artwork. Embed PNG bytes to avoid redirects,
  // blocking, failed lazy-load requests and emoji/circle substitutes.
  const rangedDefenceArtwork={standard:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABsAAAAdCAMAAABsU+d6AAAAAXNSR0IArs4c6QAAAJZQTFRFAAAAXhwWUBYUYhwWQBkWmZl5hoZqQjgtrKyIZmRQLi4lZx4ZpaWDPz0wlZV2iIhsNDIprq6KgH9kaGhSm5t7l5Z3eXhgkZByICAZnZx8REQ3j49xYF9LampUOjouTxAIiRwQTBYQaxQNehkNchYNdhYNZxQIbhYNfhkNRg0ISg0IVBAIXhAIOhYUVRkUWhkUNRQQAAABPF6+OQAAAAF0Uk5TAEDm2GYAAADqSURBVHjadc6JjoMgFEZhcbrPvu/7VCsgcN7/5Ua8aQLFEo3J/+mJVXmgmjwM13wxqSzg/gYuKOlyzeMD3FGVtrri+Ynr2w0FKQWvL6hlJArygZPAsHNOakKnM5jDOqeA6kHBG5xtSMmDG4ur9w/8MjU/FnHEgO8DCcmgiGE1y8hJMe7g+7TopCgPoaIY9xjIiDreKHf4WQ0uBKSocjpedPsivijafVHeSqn5BBv4tfg64FJqO01jzLYxkfKi1rTa2FbbrCgIu87w1bnvpJhyJb9qRyv8xxq2hin6G/adtpMWdzqhAhn2nP4BjH0/kgAYrZEAAAAASUVORK5CYII=',heavy:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABwAAAAdCAMAAACOj/wDAAAAAXNSR0IArs4c6QAAAIFQTFRFAAAAAAABn5+UVCgddTkqZzIkXCwgc3JrQiAYcjcoXCQVUCAaayomSR0RVyIVcCwaTiARUiIVezIdYCYYZCgYaSoafjQggjUgdzAdbCwaGgkJdS4qZCgkci4oYCYihYV7RiIYj4+FqamdSiQaYC4iUCYaeToqZDAkazQmbzUmVyogSHCoYQAAAAF0Uk5TAEDm2GYAAAENSURBVHjadZPZcoMwEATVK+MzTkiCnfuywWD+/wMzW4WokgtU7APq6WFfCDeH7C0HbJkOOGDPdECA6h0ePHBPzqqSp2d4qcTeSjJ2PDzyukUBwcM+h1/fO9Bzp8Cxyj9LF2Gh6WKyGdmiJlDApSXIznaiawQibHqHO3zpTOxwWW/Rly4ZxbNALzmFfPkkLglcfTwUNR+fO5L466K3DiHtPYp+v/G7hjE0MIo1kJp9Ln3yzCKYrV0apmtIrFhhtlyBAt4evCXBXsPJPDW0RxK7/mG0vcnWeHt7TiatWikEEVwZbGSnA4EA4DXRFFTrxMHbqdU6SX2H01pwGttPNOaYtY3NmtTmcBZncOaP+Qc+AA5eYR79WQAAAABJRU5ErkJggg==',light:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABcAAAAcCAMAAAC9M9RRAAAAn1BMVEUAAAB4GA18Gg1aWEY8PDCQkIaamo+JiX+TkogVFRFbW1VxcVpdXVempoV2dV1kZFBDQzWEg3qPjnGYmI19fGOWlotiYU1qamKQkHNcXEl3d254eGCPj4V7emJeXkyTknRzc1xIPTBwYExAPzKNjYM0LCI1CQBgEQk8CQBCDQBbEQlIDQlREQlMDQlWEQl0GA1kFQlpFQlwGA1tFQ0AAAGVg+1JAAAAAXRSTlMAQObYZgAAALxJREFUeNqF0seSwjAQBFCbZZcl55yjwZLGI6n//9sQJ2wxVczx1Vy6qxPxIDM6kL0N2X8gcqsOiYf9JgSeTgYSj+czif8227Pkv/udxP+rdR3Cd2OxRGQALo1uD5E6V/jsNKpGhXfOcZYdDzEXlpkyfUWVPVvLlGuFClvrPRvKjUKJAzrHZIhKjhcWBdOj4nhhmqakgmuDcp60VmN1e+g8eBSV7ncVPO6ADYLTh+dIEDxmi+Tt8b6g8X19T0SdJQXxeti4AAAAAElFTkSuQmCC'};
  const hitSprites={maxHit:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAXCAMAAAAm/38fAAAADFBMVEUAAABhAQF/AwPAAAAq4lUxAAAAAXRSTlMAQObYZgAAAIJJREFUeNp1zUEOHFEIA9FXzP3P7GyifPUiRoAoSwZRnt4Rb0SCVHwahwF43BE9KcOPfEMgx6CiZKYrTQkwm9iPHicBP+TrKALfLEOyLx/Nf3+UeQ5szLlsPM5GsXyfaG6WGMagy5lt/ta+sZXurruIHtdd/jlAqN4KKBUUylNBj/EHdUkwkj9CZagAAAAASUVORK5CYII=',scaledMax:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAXCAMAAAAm/38fAAAADFBMVEUAAABhAQF/AwPAAAAq4lUxAAAAAXRSTlMAQObYZgAAAIJJREFUeNp1zUEOHFEIA9FXzP3P7GyifPUiRoAoSwZRnt4Rb0SCVHwahwF43BE9KcOPfEMgx6CiZKYrTQkwm9iPHicBP+TrKALfLEOyLx/Nf3+UeQ5szLlsPM5GsXyfaG6WGMagy5lt/ta+sZXurruIHtdd/jlAqN4KKBUUylNBj/EHdUkwkj9CZagAAAAASUVORK5CYII=',poison:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAXCAMAAAAm/38fAAAADFBMVEUAAAAAPgAAYgAAwACNpoW6AAAAAXRSTlMAQObYZgAAAIJJREFUeNp1zUEOHFEIA9FXzP3P7GyifPUiRoAoSwZRnt4Rb0SCVHwahwF43BE9KcOPfEMgx6CiZKYrTQkwm9iPHicBP+TrKALfLEOyLx/Nf3+UeQ5szLlsPM5GsXyfaG6WGMagy5lt/ta+sZXurruIHtdd/jlAqN4KKBUUylNBj/EHdUkwkj9CZagAAAAASUVORK5CYII=',venom:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAXCAMAAAAm/38fAAAADFBMVEUAAAAULyggSz9AlX5TFwjXAAAAAXRSTlMAQObYZgAAAIJJREFUeNp1zUEOHFEIA9FXzP3P7GyifPUiRoAoSwZRnt4Rb0SCVHwahwF43BE9KcOPfEMgx6CiZKYrTQkwm9iPHicBP+TrKALfLEOyLx/Nf3+UeQ5szLlsPM5GsXyfaG6WGMagy5lt/ta+sZXurruIHtdd/jlAqN4KKBUUylNBj/EHdUkwkj9CZagAAAAASUVORK5CYII=',burn:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABcAAAAXBAMAAAASBMmTAAAAD1BMVEUAAAD4gQDTTgC6AABZAAByQR03AAAAAXRSTlMAQObYZgAAAGxJREFUeNpVUMEJwDAIzMMFkg3ETKAOIK37z9QmEdo7EDzkztO2Qe2HO6rJIhS7+aqRB5m39CPwVE+LQ2zKlCKkC15LhJlllvc1XuQ2SxPuXcRzyVVHH0PNAiagATfYAwkgG6SGe+BS+AF85wEF3Rts3kOvXgAAAABJRU5ErkJggg=='};
  const styleArtwork={atk:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAMAAADzN3VRAAAAFVBMVEUAAAAAAAF1e3x6awlGPC+0qwZVXFpfKXj9AAAAAXRSTlMAQObYZgAAAE5JREFUeNrd0jEOgAAMw8C6bvn/k5EYUZAYmMh6g5dUHECG7uYJmido/gDHdzB3ACBB4e4aoFB3DQ3gohRndCXBjEoESOIMWVYogNfXOgGvAwGJkZCw2wAAAABJRU5ErkJggg==',magic:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAXCAMAAADJPRQhAAAAElBMVEUAAAAbBpIAAAEABv56PQm0qwYDZfXfAAAAAXRSTlMAQObYZgAAAHZJREFUeNp1kUEOAzEIA+Mx/P/LldIlaQU7R48MKFkHgDUA2LORPCqQZMNUkacSaDMYlWGuyGYQ0MdRuWRoZhwH0EzB+3UqYxgrkgMWUFviyTMj4nl3kCC+ZGSEsW3uhm0yZbvMPyVY0NL6Drrg3KbLiTdcfuIPVmkCpSUi/wEAAAAASUVORK5CYII=',ranged:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABcAAAAXCAMAAADX9CSSAAAAElBMVEUAAAAAAAF6PQl1e3wJbAI1Lxvn8OCVAAAAAXRSTlMAQObYZgAAAIJJREFUeNqNj0GOAyAQw7Bh/v/l1Q6QSuXSXJBsRMIYjP/QGZ8gDLDTZl9AxWST1gcA7HPKaDHlvKAwbxFzcsukSHcEWvAKKNVHUOgrKAAOjziVj7hLvnhlVThAwRHhrLWKuwqU4EVWqQQ3b5HrUKv5FmpqG0eQjY2zPoLg51s/CcYfVnwCCbDYPQAAAAAASUVORK5CYII='};
  const glyph={hp:'♥',atk:'⚔',str:'✊',def:'🛡',ranged:'🏹',magic:'✦',stab:'🗡',slash:'⚔',crush:'🔨',light:'➶',standard:'🏹',heavy:'➵',flat_armour:'🛡',size:'▧',speed:'◷',style:'⚔',maxHit:'💥',scaledMax:'💥',baseHP:'♥',baseDef:'🛡',currentDef:'🛡',cap:'⬇',floor:'⤓',regen:'↻',raidRoll:'⚖',raidDamage:'✦',poison:'☠',venom:'✺',burn:'♨',freeze:'❄',cannons:'◉',thralls:'♟',weakness:'✧',air:'🌬',wind:'🌬',water:'💧',earth:'🪨',fire:'🔥',type:'◇',noneType:'⊘'};
  const value=x=>x===null||x===undefined?'—':typeof x==='boolean'?x?'Yes':'No':Array.isArray(x)?x.length?x.map(v=>label(v)).join(', '):'None':typeof x==='object'?Object.entries(x).map(([k,v])=>label(k)+': '+value(v)).join(', '):String(x);
  // All labels and full units live in tooltips, not in the visible stat grid.
  // A compact override shortens only the presentation, never the underlying values.
  const rawStyle=metadata?.attackStyle||full.style||base.style||'Not specified';
  const styleText=Array.isArray(rawStyle)?rawStyle.join(', '):String(rawStyle);
  const styleTypes=[[/melee|stab|slash|crush/i,'atk','Melee'],[/magic/i,'magic','Magic'],[/rang/i,'ranged','Ranged']].filter(([re])=>re.test(styleText));
  const maxHit=maxHits.raw;
  const attackTip=t=>{const k=t.toLowerCase(),baseHit=maxHits.byStyle[k]??maxHits.baseOverall,scaledHit=maxHits.configuredByStyle[k]??maxHits.configuredOverall,overall=Object.hasOwn(maxHits.byStyle,k)?'':' (overall)';return t+' — '+(baseHit==null?'Max hit: Unverified':'Configured max hit'+overall+': '+scaledHit+'; Base max hit'+overall+': '+baseHit)+(scaling.applies&&baseHit!=null?' (standard raid/path damage scaling; mechanics may differ)':'')};
  const withFallback=(parent,url,fallback,cls='')=>{const fb=make('span','gp-icon-fallback',fallback),img=asset(url);if(cls)img.className=cls;img.onload=()=>{fb.hidden=true};img.onerror=()=>{img.hidden=true;fb.hidden=false};parent.append(fb,img);};

  const group=(title,rows,fixed=false)=>{
   if(!rows.length)return;const g=make('div','gp-boss-group'),grid=make('div','gp-boss-grid');g.append(el('h5',title),grid);if(fixed)g.setAttribute('data-row-size',String(rows.length));
   for(const [k,n,v,detail,compact] of rows){
    const text=compact??value(v),tip=n+': '+value(v)+(detail?' — '+detail:'');
    const card=make('div','gp-boss-stat'),icon=make('span','gp-stat-icon',glyph[k]||'◇');
    card.setAttribute('data-stat',n);card.setAttribute('aria-label',tip);card.setAttribute('tabindex','0');
    card.title=tip;icon.setAttribute('aria-hidden','true');
    if(k==='style'){icon.textContent='';const combination=make('span','gp-style-icons');combination.setAttribute('data-style-count',String(styleTypes.length));for(const [,key,styleName] of styleTypes){const part=make('span','gp-style-icon');part.title=attackTip(styleName);part.setAttribute('aria-label',part.title);part.append(asset(styleArtwork[key]));combination.append(part)}if(!styleTypes.length)combination.append(make('span','gp-style-icon','⊘'));icon.append(combination);card.title=tip+' — '+(styleTypes.length?styleTypes.map(([, ,t])=>attackTip(t)).join('; '):'Base max hit: '+value(maxHit));card.setAttribute('aria-label',card.title)}
    else if((title==='Defensive Stats'||title==='Effective Defence Rolls')&&k!=='flat_armour'){icon.textContent='';icon.className+=' gp-layered-defence';if(['standard','heavy','light','ranged'].includes(k))icon.className+=' gp-ranged-defence';const shield=asset(defenceShield);shield.className='gp-defence-shield';icon.append(shield);const embedded=rangedDefenceArtwork[k==='ranged'?'standard':k];if(embedded){const img=asset(embedded);img.className='gp-defence-item';icon.append(img)}else withFallback(icon,wikiImage(defenceItems[k]||icons[k]||'Defence icon.png'),glyph[k]||'◇','gp-defence-item')}
    else if(Object.hasOwn(hitSprites,k)){icon.textContent='';icon.className+=' gp-hit-sprite';icon.append(asset(hitSprites[k]))}
    else if(Object.hasOwn(strengthIcons,k)){icon.textContent='';icon.className+=' gp-custom-strength';withFallback(icon,strengthIcons[k],glyph[k]||'◇')}
    else if(icons[k])icon.append(asset(wikiImage(icons[k])));
    if(k==='fire')icon.style.color='#ff9149';
    if(!fixed&&text.length>7)card.setAttribute('data-wide','true');
    if(!fixed&&text.length>24){card.setAttribute('data-wide','false');card.setAttribute('data-extra-wide','true')}
    if(v==='Immune'||v==='100% resistance')card.setAttribute('data-immune','true');
    else if(v==='Not immune')card.setAttribute('data-immune','false');
    if(k==='burn'&&/^(?:Normal|Weak)$/i.test(String(v)))card.setAttribute('data-immune','partial');
    if(k==='burn'&&/^Strong$/i.test(String(v)))card.setAttribute('data-immune','true');
    card.append(icon);if(k!=='style')card.append(el('strong',text));grid.append(card)
   }
   bossStats.append(g);
  };
  const rows=(obj,keys,bonus=false)=>[...new Set([...keys,...Object.keys(obj||{})])].map(k=>[k,label(k),bonus&&typeof obj?.[k]==='number'&&obj[k]>0?'+'+obj[k]:obj?.[k]]);
  // The three primary rows follow the requested in-game icon order.
  const primarySkills=['hp','atk','str','def','magic','ranged'];
  const defBonuses=current.defensive||full.defensive||{};
  const primaryDef=['stab','slash','crush','magic','standard','heavy','light'];
  const compactBonus=(v)=>typeof v==='number'&&v>=0?'+'+v:v;
  group('Combat Stats',primarySkills.map(k=>[k,k==='hp'?'Max HP':label(k),full.skills?.[k],k==='hp'&&scaling.applies?'Base HP '+base.skills?.hp+'; raid HP '+scaling.raidHpPct+'%, path '+scaling.pathPct+'%, team '+Math.round(scaling.partyFactor*100)+'%; includes encounter rounding':scaling.applies?'Combat skill level; raid level scales the roll, not this level.':undefined]),true);
  group('Defensive Stats',primaryDef.map(k=>[k,label(k)+' defence',compactBonus(defBonuses[k]),scaling.applies&&rolls.defence[k]!=null?'Raw bonus; effective defence roll '+rolls.defence[k].toLocaleString('en-US')+' at raid level '+scaling.raid:undefined]),true);
  const immunities={...base.immunities,...full.immunities};
  const immune=(k,v)=>typeof v==='number'?v+'% resistance':typeof v==='boolean'?v?'Immune':'Not immune':v==null?(k==='burn'&&Object.hasOwn(full.immunities||{},k)?'None listed':'—'):label(v);
  const immunityRow=(k,n)=>{const v=immunities[k];if(k==='thralls'&&typeof v!=='boolean')return [k,n,'Not immune (assumed)','No explicit thrall immunity; calculator assumes susceptibility.','No*'];return [k,n,immune(k,v),undefined,typeof v==='number'?v+'%':typeof v==='boolean'?v?'Yes':'No':null]};
  const w=full.weakness??base.weakness;
  const weak=w?typeof w==='object'&&w.element!=null?(w.element==='air'?'Wind':label(w.element))+(w.severity!=null?' · '+w.severity+'%':''):value(w):Object.hasOwn(full,'weakness')||Object.hasOwn(base,'weakness')?'None':'—';
  const speedText=Number.isFinite(scaling.speed)?scaling.speed+' ticks ('+(scaling.speed*.6).toFixed(1)+' s)':null;
  group('Other',[
   ['size','Size',full.size!=null?full.size+'×'+full.size:null],
   ['speed','Attack speed',speedText,metadata?.key==='zebak'?'Configured auto-attack speed at path '+scaling.path+'; base '+scaling.speedBase+' ticks':metadata?.key==='kephri'&&scaling.path>=2?'Auto-attacks speed up with path level; exact tick intervals not verified. Showing base interval.':undefined,speedText?String(scaling.speed)+(metadata?.key==='kephri'&&scaling.path>=2?'*':''):'—'],
   ['flat_armour','Flat armour',defBonuses.flat_armour,defBonuses.magic_resistance!=null?'Magic resistance: '+defBonuses.magic_resistance:undefined],
   [w?.element?String(w.element).toLowerCase():'weakness','Elemental weakness',weak,undefined,w?.severity!=null?w.severity+'%':w?null:'—'],
   ['style','Attack type',styleText,undefined,'']
  ],true);
  group('Immunities',[
   immunityRow('cannons','Cannon immunity'),immunityRow('thralls','Thrall immunity'),
   immunityRow('poison','Poison immunity'),immunityRow('venom','Venom immunity'),immunityRow('freeze','Freeze immunity'),immunityRow('burn','Burn immunity')
  ],true);
  const bane=baneEffects(full);
  // Type means a combat-relevant susceptibility, not physical species or lore.
  const typeNames={'Demonbane':'Demon','Dragonbane':'Dragon','Ratbane':'Rat','Keris weapons':'Kalphite','Salve amulet / undead effects':'Undead','Gadderhammer':'Shade','Leaf-bladed weapons':'Leafy','Golem-specific weapons':'Golem','Vampyrebane':'Vampyre','Vampyrebane (tier 1)':'Vampyre (tier 1)','Vampyrebane (tier 2)':'Vampyre (tier 2)','Vampyrebane (tier 3)':'Vampyre (tier 3)'};
  const type=bane.length?[...new Set(bane.map(effect=>typeNames[effect]||effect))].join(', '):'---';
  const hitText=maxHits.configuredOverall==null?'Unverified':Object.keys(maxHits.configuredByStyle).length?Object.entries(maxHits.configuredByStyle).map(([k,v])=>v+' '+k).join(' / '):maxHits.configuredOverall;
  const other=[
   ['currentDef','Current Defence',current.skills?.def],
   ['floor','Minimum Defence',rules.cap==null?'Unverified':rules.floor,rules.capStatus,rules.cap==null?'?':String(rules.floor)],
   [bane.length?'type':'noneType','Type',type,bane.length?'Applicable type effects: '+bane.join(', '):'No applicable type-bane weakness'],
   ['maxHit','Max Hit',hitText,'Base max hit: '+value(maxHits.raw)+(scaling.applies?'; configured raid/path damage scaling; mechanic-specific hits may differ':''),maxHits.configuredOverall==null?'—':Object.keys(maxHits.configuredByStyle).length?Object.values(maxHits.configuredByStyle).join('/'):String(maxHits.configuredOverall)]
  ];
  group('Details',other,true);

 }
 const style=field('Attack style',select([], ''),gearFields,true);
 const comparisonControls=gearFields,copyComparison=el('button','Copy your gear to comparison'),resetComparison=el('button','Reset comparison'),equipComparison=el('button','Equip comparison'),compareStyle=field('Comparison attack style',select([], ''),comparisonControls,true),compareDart=field('Comparison blowpipe darts',select([...dart.options].map(o=>[o.value,o.textContent]),''),comparisonControls,true),compareBook=field('Comparison spellbook',select([...spellbook.options].map(o=>[o.value,o.textContent]),'standard'),comparisonControls,true),compareSpell=field('Comparison spell',select([], 'auto'),comparisonControls,true),compareStatus=make('p','gp-muted');copyComparison.type=resetComparison.type=equipComparison.type='button';equipComparison.disabled=true;suggestedColumn.append(copyComparison,equipComparison,resetComparison,compareStatus);
 // Pair related controls in row-major order, independent of unequal column contents.
 const pairedControls=[style,compareStyle,dart,compareDart,spellbook,compareBook,spell,compareSpell];
 const pairedCells=pairedControls.map(control=>[...gearFields.children].find(w=>[...w.children].includes(control)));
 for(const cell of pairedCells)cell.className='gp-paired-cell';
 gearFields.replaceChildren(...pairedCells);

 copyComparison.onclick=()=>{load.comparison=structuredClone(load);delete load.comparison.comparison;load.comparison.comparisonFragments=structuredClone(fragmentUnlocks);refreshManualComparison()};resetComparison.onclick=()=>{delete load.comparison;clearComparison();restoreComparison();refreshRaidComparison();persistState()};
 equipComparison.onclick=()=>{
  if(!preview&&!load.comparison)return;
  const comparison=comparisonData();
  for(const slot of [...slots,...specSlots])load[slot]=comparison[slot]??'';
  if(savedWeapon(load)?.isTwoHanded)load.shield='';
  for(const key of ['style','dart','spellbook','spell','specEnabled','specStartCharge','specStartEnergy']){
   if(Object.hasOwn(comparison,key))load[key]=comparison[key];else delete load[key];
  }
  raidJob?.cancel();
  generation++;
  persistState();
  draw(root,context);
 };
 compareStyle.onchange=()=>{comparisonData().style=compareStyle.value;refreshManualComparison()};compareDart.onchange=()=>{comparisonData().dart=compareDart.value;refreshManualComparison()};compareBook.onchange=()=>{const data=comparisonData();data.spellbook=compareBook.value;data.spell='auto';refreshManualComparison()};compareSpell.onchange=()=>{comparisonData().spell=compareSpell.value;refreshManualComparison()};
 const importGear=el('details');importGear.append(el('summary','Import equipment JSON'));const importText=el('textarea');importText.placeholder='Paste equipment export with item IDs';const importButton=el('button','Import to current loadout'),importStatus=el('p');importButton.type='button';importGear.append(importText,importButton,importStatus);equipmentPanel.append(importGear);
 importButton.onclick=()=>{try{const incoming=JSON.parse(importText.value),source=incoming.equipment??incoming.loadouts?.[0]?.equipment??incoming;const mapped={};const numeric={0:'head',1:'cape',2:'neck',3:'weapon',4:'body',5:'shield',7:'legs',9:'hands',10:'feet',12:'ring',13:'ammo'};for(const [k,v] of Object.entries(source)){const slot=slots.includes(k)?k:numeric[k];if(!slot)continue;const id=Number(v?.id??v?.itemId??v);if(!Number.isInteger(id)||id<=0)continue;const index=e.equipment.findIndex(x=>x.slot===slot&&x.id===id);if(index<0)throw Error('Item '+id+' is missing from the installed equipment catalogue');mapped[slot]=String(index)}if(!Object.keys(mapped).length)throw Error('No recognised equipment IDs');for(const slot of slots)load[slot]=mapped[slot]??'';if(load.weapon&&e.equipment[Number(load.weapon)]?.isTwoHanded)load.shield='';delete load.style;delete load.comparison;persistState();draw(root,context)}catch(err){importStatus.textContent=err.message}};
 const compareBuffs=el('details');compareBuffs.append(el('summary','Comparison prayers, potions & buffs'));suggestedColumn.append(compareBuffs);
 let comparisonBuffPlayer=null;const compareChecks=[];function compCheck(name,read,write){const label=el('label'),input=el('input');input.type='checkbox';input.setAttribute('aria-label',name);label.style.display='block';label.append(input,document.createTextNode(' '+name));compareBuffs.append(label);input.onchange=()=>{write(comparisonData(),input.checked);refreshManualComparison()};compareChecks.push({input,read});}
 for(const [key,name] of [['thrall','Comparison Thrall'],['markDarkness','Comparison Mark of Darkness']])compCheck(name,d=>!!d[key],(d,v)=>d[key]=v);
 for(const [key,name] of [['chargeSpell','Charge'],['usingSunfireRunes','Sunfire runes']])compCheck(name,d=>!!d.magicBuffs?.[key],(d,v)=>(d.magicBuffs??={})[key]=v);
 for(const key of ['fragmentOfWind','fragmentOfWater','fragmentOfEarth','fragmentOfFire'])compCheck(key.replace('fragmentOf','Fragment of '),d=>!!(d.comparisonFragments??fragmentUnlocks)[key],(d,v)=>(d.comparisonFragments??=structuredClone(fragmentUnlocks))[key]=v);
 for(const [label,key,tiles] of [['Prayers','manualPrayers',prayerTiles],['Potions','manualPotions',potionTiles]]){const auto=el('button','Auto '+label);auto.type='button';auto.onclick=()=>{comparisonData()[key]=null;refreshManualComparison()};compareBuffs.append(auto);for(const [id,tile] of tiles)compCheck(tile.name,d=>{const p=comparisonBuffPlayer;return !!(key==='manualPrayers'?p?.prayers:p?.buffs?.potions)?.includes(id)},(d,v)=>{const p=playerForSavedLoadout(activeId,d).player,old=d[key]??(key==='manualPrayers'?p?.prayers:p?.buffs?.potions)??[];d[key]=v?(key==='manualPrayers'?toggleOffensivePrayer(old,id):[...new Set([...old,id])]):old.filter(x=>x!==id)});}
 const live=section(config,'Combat metrics','gp-live');const output=make('div','gp-live-values');const eligibilityOutput=make('div','gp-warning');live.append(output,eligibilityOutput);let current=null,generation=0;
 const scan=el('button','Find DPS upgrades');scan.type='button';const bestSetup=make('button','gp-primary','Best Setup');bestSetup.type='button';const sell=el('input');sell.type='checkbox';sell.checked=!!saved.creditSales;const sellLabel=el('label');sellLabel.append(sell,document.createTextNode(' Credit sale of replaced equipment (if you intend to sell it)'));
 const actionsPanel=section(layout,'Upgrade budget','gp-panel gp-optimizer-panel');const raidComparison=section(layout,'Raid-wide DPS','gp-panel gp-raid-panel');const raidComparisonScroll=make('div','gp-raid-table-scroll');raidComparison.append(raidComparisonScroll);
 
 const budgetRow=make('div','gp-budget');const budget=el('input');budget.type='number';budget.min='0';budget.step='0.1';budget.value=String(saved.budgetMillions??10);budget.id='gp22-budget';const budgetLabel=make('label','gp-label','Budget (million GP)');budgetLabel.htmlFor=budget.id;const budgetInput=el('div');budgetInput.append(budgetLabel,budget);const presets=make('div','gp-presets');for(const n of [10,25,50,100,250,500]){const b=el('button',n+'m');b.type='button';b.onclick=()=>{budget.value=String(n);budget.onchange()};presets.append(b)}budgetRow.append(budgetInput,presets);actionsPanel.append(budgetRow,sellLabel,make('p','gp-muted','Ammunition operating costs are separate. Skill requirements are checked; quest, diary and activity unlocks are advisory.'));
 const actionButtons=make('div','gp-actions');const route=el('button','Generate Upgrade Path');route.type='button';actionButtons.append(route,scan,bestSetup);actionsPanel.append(actionButtons);
 const raidRoute=make('button','gp-primary','Generate raid-wide upgrade path');raidRoute.type='button';
 const raidBest=make('button','gp-primary','Raid-wide Best Setup');raidBest.type='button';
 if(raid!=='none')actionButtons.append(raidRoute,raidBest);
 const switchWrap=make('div','gp-switch-settings');
 if(raid!=='none')actionsPanel.append(switchWrap);
 const maxSwitch=field('Maximum gear-switch slots',el('input'),switchWrap);
 maxSwitch.type='number';maxSwitch.min='0';maxSwitch.max='28';maxSwitch.step='1';
 maxSwitch.value=String(raidSaved.maxSwitches??8);
 const switchNote=make('p','gp-muted');switchWrap.append(switchNote);
 const inventoryCount=value=>Math.min(28,Math.max(0,Math.floor(Number(value)||0)));
 function syncRaidInventory(){
  const maximum=inventoryCount(maxSwitch.value),reserved=inventoryCount(reserve.value);
  maxSwitch.value=String(maximum);reserve.value=String(reserved);
  const switchLimit=Math.min(maximum,28-reserved);
  if(raid!=='none'){
   Object.assign(raidSaved,{maxSwitches:maximum,reservedSlots:reserved});
   switchNote.textContent='Raid-wide searches can use up to '+switchLimit+' gear-switch slots, leaving at least '+(28-switchLimit)+' slots for supplies.';
   persistState();
  }
  return {switchLimit,reserved};
 }

 const fightSettings=el('details');fightSettings.append(el('summary','Raid-wide search settings'));const raidFightChecks=[];const selectedFights=(raidSaved.fights??={});
 for(const [i,m] of monsters.entries()){if(raid==='none'&&encounterLabel(m)!==encounter.value)continue;const row=el('label'),x=el('input');x.type='checkbox';const legacy=m.gpLegacyKeys?.find(k=>Object.hasOwn(selectedFights,k));x.checked=!m.gpUnavailable&&(selectedFights[targetKey(m)]??(legacy?selectedFights[legacy]:(raid==='none'?encounterLabel(m)===encounter.value:!m.gpAlternate)));x.disabled=!!m.gpUnavailable;raidFightChecks[i]=x;row.append(x,document.createTextNode(' '+monsterLabel(m)));row.style.display='block';x.onchange=()=>{selectedFights[targetKey(m)]=x.checked;persistState();};const weight=el('input');weight.type='number';weight.min='0';weight.max='10';weight.step='0.1';weight.value=String(raidSaved.fightWeights?.[targetKey(m)]??1);weight.title='Encounter importance × attack uptime (1 = full uptime)';weight.style.width='55px';weight.onchange=()=>{(raidSaved.fightWeights??={})[targetKey(m)]=Math.max(0,Number(weight.value)||0);persistState()};const immunity=select([['auto','Thrall: auto'],['immune','Immune'],['susceptible','Susceptible']],typeof raidSaved.thrallOverrides?.[targetKey(m)]==='boolean'?(raidSaved.thrallOverrides[targetKey(m)]?'immune':'susceptible'):'auto');immunity.onchange=()=>{const values=raidSaved.thrallOverrides??={};if(immunity.value==='auto')delete values[targetKey(m)];else values[targetKey(m)]=immunity.value==='immune';calc()};row.append(weight,immunity);fightSettings.append(row)}if(raid!=='none')actionsPanel.append(fightSettings);
 const weightMode=field('Raid encounter weighting',select([['equal','Estimated combat time'],['hp','Extra weight for high-HP encounters']],raidSaved.weightMode??'equal'),fightSettings);weightMode.onchange=()=>{raidSaved.weightMode=weightMode.value;persistState()};
 const reserve=field('Reserved inventory slots',el('input'),fightSettings);
 reserve.type='number';reserve.min='0';reserve.max='28';reserve.step='1';reserve.value=String(raidSaved.reservedSlots??0);
 maxSwitch.onchange=reserve.onchange=syncRaidInventory;
 syncRaidInventory();
 const operating=field('Extra operating cost (GP per 1,000 attacks)',el('input'),fightSettings);operating.type='number';operating.min='0';operating.value=String(raidSaved.extraOperating??0);operating.title='Enter estimated runes, charges and degradation not included in ammunition estimate';operating.onchange=()=>{raidSaved.extraOperating=Math.max(0,Number(operating.value)||0);persistState()};
 const depth=field('Search depth',select([['normal','Standard'],['deep','Deep (slower)'],['all','All eligible candidates (very slow)']],raidSaved.depth??'normal'),fightSettings);depth.onchange=()=>{raidSaved.depth=depth.value;persistState()};
 
 let renderedRaidResult=null;const report=make('div','gp-report');report.setAttribute('aria-live','polite');actionsPanel.append(report);
 function persistBudget(){saved.budgetMillions=Math.max(0,Number(budget.value)||0);saved.creditSales=sell.checked;persistState()}
 budget.onchange=sell.onchange=()=>{persistBudget();clearComparison();if(current)displayMetrics(metricsFor(current.p,current.m));if(report.textContent){if(raidJob){raidJob.cancel();raidJob=null}generation++;restoreRaidActions();if(lastSuggestionRun!=='raid'){report.replaceChildren();renderedRaidResult=null;}else restoreComparison();}};

 // Account-wide ownership and exclusions, with equivalent imbues sharing one ID.
 const included=new ItemIdSet(saved.includedIds||[]), excluded=new ItemIdSet(saved.excludedIds||[]),soldIds=new ItemIdSet(saved.soldIds||[]);for(const id of excluded)included.delete(id);for(const id of included)soldIds.delete(id);saved.includedIds=[...included];saved.excludedIds=[...excluded];saved.soldIds=[...soldIds];
 const choices=cachedCatalogue.choices??=[...auxiliaryItems,...new Map(e.equipment.filter(x=>slots.includes(x.slot)&&!bannedAmmo(x)&&representative(x)).map(x=>[x.id,x])).values()].sort((a,b)=>itemLabel(a).localeCompare(itemLabel(b)));
 const lists=make('div','gp-lists');ownership.append(lists);
 function persistLists(){saved.includedIds=[...included];saved.excludedIds=[...excluded];saved.soldIds=[...soldIds];persistState();refreshLists();calc();if(activeSlot)updatePicker();}
 const refreshers=[];function refreshLists(){for(const f of refreshers)f();}
 function listEditor(title,description,target,opposite){
 const box=make('div','gp-list-box');lists.append(box);box.append(el('h4',title),make('p','gp-muted',description));
 const input=make('input','gp-search');input.type='search';input.placeholder='Search gear, hearts or prayer scrolls…';input.setAttribute('aria-label','Search '+title.toLowerCase());
 const resultList=make('div','gp-result-list');resultList.hidden=true;const selected=make('div','gp-selected-items');const resultsHint=make('div','gp-muted','Search by name to add an item.');box.append(input,resultsHint,resultList,selected);
 function find(){resultList.replaceChildren();const q=norm(input.value);resultList.hidden=!q;if(!q){resultsHint.textContent='Search by name to add an item.';return}const compactQuery=q.replace(/\s+(?=\()/g,'');const matches=choices.filter(x=>{
  if(target.has(x.id)||!(auxById(x.id)||searchRelevant(x)))return false;
  const label=norm(itemLabel(x));return label.includes(q)||label.replace(/\s+(?=\()/g,'').includes(compactQuery);
 });resultsHint.textContent=matches.length+' matches'+(matches.length>40?' · first 40 shown':'');
 for(const x of matches.slice(0,40)){const row=el('button');row.type='button';row.append(itemIcon(x,x.slot),make('span','gp-result-text',itemLabel(x)),make('span','gp-tag','Add +'));row.onclick=()=>{target.add(x.id);opposite.delete(x.id);if(target===included)soldIds.delete(x.id);input.value='';persistLists();input.focus?.()};resultList.append(row)}}
 function refresh(){selected.replaceChildren(make('p','gp-muted',target.size+' selected'));for(const id of target){const x=choices.find(x=>x.id===id),row=make('div','gp-item');const remove=el('button','Remove');remove.type='button';remove.onclick=()=>{target.delete(id);persistLists()};row.append(itemIcon(x,x?.slot),el('span',x?itemLabel(x)+(target===included&&!auxById(x.id)&&!eligible(x)?' — '+requirementMessage(eligibility(x)):''):String(id)),remove);selected.append(row)}find()}
 input.oninput=find;refreshers.push(refresh);refresh();
 }
 listEditor('Include / Owned Items','Owned gear, prayer unlock items and reusable hearts. Hearts are only applied to your actual loadout when explicitly owned; prayer scrolls must be unlocked separately.',included,excluded);
 listEditor('Exclude Items','Never proposed as upgrades. Existing equipped items are not forcibly removed.',excluded,included);
 const prayerPanel=make('div','gp-list-box');prayersPanel.append(prayerPanel);prayerPanel.append(el('h4','Unlocked Prayers'),make('p','gp-muted','Check permanent unlocks you have obtained. Skill levels are checked separately.'));
 const unlockDefs=[['knightWaves','Chivalry / Piety','Knight Waves','60 / 70 Prayer · 65 / 70 Defence','Piety'],['deadeye','Deadeye','Royal Titans · prayer scroll','62 Prayer','Deadeye'],['mysticVigour','Mystic Vigour','Royal Titans · prayer scroll','63 Prayer','Mystic Vigour'],['preserve','Preserve','Torn prayer scroll','55 Prayer · tracking only','Preserve'],['rigour','Rigour','Dexterous prayer scroll','74 Prayer · 70 Defence','Rigour'],['augury','Augury','Arcane prayer scroll','77 Prayer · 70 Defence','Augury'],['zeal','Zeal','Horn of Bran · Piety unlock','84 Prayer · 75 Attack / Strength','Zeal']];
 const prayerChecks={};for(const [id,name,source,req,page] of unlockDefs){const label=make('label','gp-prayer-row'),input=el('input');input.type='checkbox';input.checked=!!unlocks[id];input.setAttribute('aria-label','Unlocked '+name);prayerChecks[id]=input;const detail=el('span'),a=el('a',name);a.href=wikiUrl(page);a.target='_blank';a.rel='noopener noreferrer';detail.append(a,el('small',source+' · '+req));label.append(input,asset(wikiImage(page+'.png')),detail);prayerPanel.append(label);input.onchange=()=>{unlocks[id]=input.checked;if(id==='zeal'&&input.checked){unlocks.knightWaves=true;prayerChecks.knightWaves.checked=true}if(id==='knightWaves'&&!input.checked){unlocks.zeal=false;prayerChecks.zeal.checked=false}persistState();calc()}}
 function styles(){const w=controls.weapon.value===''?null:e.equipment[Number(controls.weapon.value)];const list=e.getCombatStylesForCategory(w?.category||e.EquipmentCategory.NONE)||[];style.replaceChildren();for(const [i,s] of list.entries()){const o=el('option',s.name+' / '+s.type+(s.type==='magic'?' · '+s.stance:''));o.value=i;style.append(o)}style.value=String(weaponStyleIndex(w,load.style));return list}
 function optimizerBuffs(p,data,independent=false){const kind=combatKind(p.style),changed=independent||kind!==savedKind(data);const config=changed?{...data,manualPrayers:null,manualPotions:null}:data;if(changed&&kind==='Magic')p.gpMagic={book:'standard',selection:'auto'};return applyBuffs(p,p.gpExtras||[],config,kind);}
 function applyBuffs(p,planned=[],buffLoad=load,combatMode=mode.value){
 p.gpThrall=!!buffLoad.thrall;const u={...unlocks};for(const id of planned){const a=auxById(id);if(a?.unlockKey)u[a.unlockKey]=true;}
 p.prayers=selectedPrayers(combatMode,levels,u,buffLoad.manualPrayers,i=>!!e.Prayer[i]);
 const hasHeart=id=>included.has(id)||planned.includes(id);
 p.buffs.markOfDarknessSpell=combatMode==='Magic'&&buffLoad.spellbook==='arceuus'&&!!buffLoad.markDarkness&&Number(p.skills.magic)>=59;
 if(combatMode==='Magic'){for(const k of ['fragmentOfWind','fragmentOfWater','fragmentOfEarth','fragmentOfFire'])p.buffs[k]=!!(buffLoad.comparisonFragments??fragmentUnlocks)[k];p.buffs.chargeSpell=Number(p.skills.magic)>=80&&!!buffLoad.magicBuffs?.chargeSpell;p.buffs.usingSunfireRunes=!!buffLoad.magicBuffs?.usingSunfireRunes;}
 if(Array.isArray(buffLoad.manualPotions))applyPotionSelection(e,p,buffLoad.manualPotions,hasHeart);else automaticPotions(e,p,combatMode,hasHeart);return p;
 }
 function playerForSavedLoadout(id,override=null){
  const data=override||loadouts[id]||{},kind=savedKind(data),p=e.createEmptyPlayer();
  const mapping={atk:'Attack',str:'Strength',def:'Defence',hp:'Hitpoints',magic:'Magic',ranged:'Ranged',prayer:'Prayer',mining:'Mining',herblore:'Herblore',farming:'Farming'};
  for(const [k,n] of Object.entries(mapping))p.skills[k]=Number(levels[n]??(k==='hp'?10:1));
  p.buffs.onSlayerTask=false;p.buffs.kandarinDiary=false;p.buffs.soulreaperStacks=0;
  for(const slot of slots){const value=data[slot];p.equipment[slot]=value==null||value===''?null:e.equipment[Number(value)]||null;}
  if(!override&&!Object.values(p.equipment).some(Boolean))return {error:'Empty loadout'};
  if(p.equipment.weapon?.isTwoHanded&&p.equipment.shield)return {error:'Two-handed weapon conflicts with off-hand'};
  let activeDart=null;if(/blowpipe/i.test(p.equipment.weapon?.name||'')){activeDart=e.equipment.find(x=>x.id===Number(data.dart));if(!data.dart||!activeDart)return {error:'Select valid blowpipe darts'};p.equipment.weapon={...p.equipment.weapon,itemVars:{...p.equipment.weapon.itemVars,blowpipeDartId:Number(data.dart)}};}
  const invalid=loadoutEligibility(p.equipment,levels,requirementDatabase,activeDart);if(invalid.length&&!override)return {error:'Equipment requirements not met or unverified'};
  const styles=weaponStyles(p.equipment.weapon);
  p.style=styles[weaponStyleIndex(p.equipment.weapon,data.style)];if(!p.style)return {error:'No compatible attack style'};
  if(p.style.type==='ranged'&&e.ammoApplicability(p.equipment.weapon?.id,p.equipment.ammo?.id)===2)return {error:'Select compatible ammunition'};
  p.gpMagic={book:data.spellbook||e.spells[Number(data.spell)]?.spellbook||'standard',selection:data.spell??'auto'};p.spell=null;p.buffs.markOfDarknessSpell=kind==='Magic'&&p.gpMagic.book==='arceuus'&&!!data.markDarkness&&Number(p.skills.magic)>=59;
  applyBuffs(p,[],data,kind);attachSpec(p,data,specEncounterKey());return {player:p};
 }
 let lastRaidTable=null;
 function refreshRaidComparison(){
  const ids=Object.keys(loadoutMeta).flatMap(id=>loadouts[id]?.comparison?[id,id+'::comparison']:[id]),baseId=id=>id.split('::')[0],dataFor=id=>id.endsWith('::comparison')?loadouts[baseId(id)].comparison:loadouts[id],table=make('table','gp-raid-table'),thead=el('thead'),header=el('tr'),tbody=el('tbody');
  const targetHeader=el('th');targetHeader.setAttribute('aria-label','Target');targetHeader.title='Target';header.append(targetHeader);const columns=el('colgroup'),targetColumn=make('col','gp-raid-target-col');columns.append(targetColumn);for(const id of ids)columns.append(el('col'));table.append(columns);table.style.minWidth=String(32+ids.length*76)+'px';const activeBoss=Number(boss.value),prepared=ids.map(id=>{try{return playerForSavedLoadout(baseId(id),id.endsWith('::comparison')?dataFor(id):null)}catch(err){return {error:err.message}}});
  const rosterKey=(raid==='none'?encounter.value+'|':'')+JSON.stringify(ids.map(id=>[id,loadoutMeta[baseId(id)].name,savedKind(dataFor(id))]));const previous=lastRaidTable?.key===rosterKey?lastRaidTable:null;const nextRows=[];const playerKeys=prepared.map(({player,error})=>{if(!player)return JSON.stringify(error);const {uuid,gpSpec,...rest}=player;return JSON.stringify(rest)});
  for(const id of ids){const th=el('th',loadoutMeta[baseId(id)].name+(id.endsWith('::comparison')?' (comparison)':''));th.title=savedKind(dataFor(id));header.append(th)}thead.append(header);table.append(thead,tbody);
  for(const [index,base] of monsters.entries()){
   if(raid==='none'&&encounterLabel(base)!==encounter.value)continue;
   const old=previous?.rows[nextRows.length],row=old?.row??el('tr');row.className=index===activeBoss?'gp-raid-current':'';if(!old){const cell=el('th'),pick=make('button','gp-raid-encounter'),label=encounterLabel(base)===monsterLabel(base)?monsterLabel(base):encounterLabel(base)+' · '+monsterLabel(base);pick.type='button';pick.title=label;pick.setAttribute('aria-label',label);const imageName=typeof base.image==='string'&&base.image?base.image.split('/').pop():(base.gpWikiPage||base.name)+'.png';const img=asset(wikiImage(imageName),label),fallback=make('span','gp-target-fallback','?');img.className='gp-target-thumb';fallback.hidden=true;let attempted=false;img.onerror=()=>{const alternative=(base.gpWikiPage||base.name)+'.png';if(!attempted&&alternative!==imageName){attempted=true;img.src=wikiImage(alternative);return;}img.hidden=true;fallback.hidden=false;};pick.append(img,fallback);pick.onclick=()=>{selectTarget(index);calc()};cell.append(pick);row.append(cell);}
   let m;try{m=targetFor(base,index===activeBoss?load.reductions:undefined);}catch(err){const cells=ids.map((id,i)=>{const td=old?.cells[i]??el('td');td.textContent='—';td.title=err.message;td.className='';if(!old)row.append(td);return td});nextRows.push({row,cells});if(!previous)tbody.append(row);continue;}
   const targetSignature=JSON.stringify(m);const values=prepared.map(({player,error},loadIndex)=>{if(!player)return {error};try{const p={...player};if(m.gpUnavailable)return {error:m.gpUnavailable};attachSpec(p,dataFor(ids[loadIndex])||{},targetKey(base));return cachedRaidDps(e,p,m,playerKeys[loadIndex]+'|'+JSON.stringify(p.gpSpec)+'|'+targetSignature)}catch(err){return {error:err.message}}});
   const best=Math.max(-Infinity,...values.map(x=>x.dps??-Infinity));const cells=values.map((v,i)=>{const td=old?.cells[i]??el('td'),value=v.dps==null?'—':v.dps.toFixed(4),highlight=!v.error&&best>0&&Math.abs(v.dps-best)<1e-8;if(td.textContent!==value)td.textContent=value;td.className=highlight?'gp-best-dps':'';td.title=v.error|| (highlight?'Highest DPS among saved loadouts for this encounter':'');if(!old)row.append(td);return td});nextRows.push({row,cells});if(!previous)tbody.append(row);
  }
  if(!previous){const scrollLeft=raidComparisonScroll.scrollLeft||0,scrollTop=raidComparisonScroll.scrollTop||0;raidComparisonScroll.replaceChildren(table);raidComparisonScroll.scrollLeft=scrollLeft;raidComparisonScroll.scrollTop=scrollTop;}lastRaidTable={key:rosterKey,rows:nextRows};
 }
 
 function previewItem(p,slot){return specSlotMap[slot]?p?.gpSpec?.[({specWeapon:'weapon',specShield:'shield',specAmmo:'ammo'})[slot]]:p?.equipment?.[slot];}
 function renderSuggested(p=null,m=null){emptyPreviewRendered=!p;equipComparison.disabled=!p&&!load.comparison;
  suggestedSpecToggle.checked=!!p?.gpSpec?.enabled;
  for(const [target,keys] of [[suggestedGrid,slots],[suggestedSpecGrid,specSlots]]){target.replaceChildren();for(const slot of keys){const x=previewItem(p,slot),equipped=controls[slot].value===''?null:e.equipment[Number(controls[slot].value)];const matching=!!p&&x?.id===equipped?.id&&(!x||!/blowpipe/i.test(x.name)||specSlotMap[slot]||x.itemVars?.blowpipeDartId==Number(dart.value));const cell=make('div','gp-cell gp-suggested-cell');if(!specSlotMap[slot])cell.style.gridArea=slot;const b=make('div','gp-slot'+(p&&!matching?' gp-changed':''));b.title=(x?itemLabel(x):'Empty')+' · Click to edit comparison';b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label','Choose comparison '+slotNames[slot]);b.onclick=()=>openPicker(slot,true);b.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();b.onclick()}};b.append(make('span','gp-slot-title',slotNames[slot]),itemIcon(x,specSlotMap[slot]||slot),make('span',x?'gp-slot-name':'gp-slot-empty',x?itemLabel(x):'—'));cell.append(b);
   const actions=make('div','gp-preview-actions'),equip=make('button','gp-equip'),exclude=make('button','gp-exclude');equip.append(asset('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAfCAYAAAD5h919AAACYElEQVRIS2NkIBkw/ofQ/xkhNHGAJMUgS+7ducmwcOZ0hsbuCSRZRrRCkCWbV81gOHP6BsPhM9cYbE20SLKMKEUQwPi/vrSAQfDfOwbmrx8Y1t/8wbBv/y7aWATykQ33fTBv0tGvDPVtU2hhEQgw/j8zNQvMMsmeRrQlIABViCslYYo7ObqDxfbt34mkFlMdBCDEGUGc91vLwVxB706IOBTsOr0TTLuZujM4W5kw7D12hgHZRzAxkLqf9+8z+IZlgOVgANlcsEUwzc9F9cCpylfhF5g//8J7BiMzKzB72fyFDDbWNmA2DBw5eoQhKjEezH506y5c3+YHbAwmphoMkq8vgfkgR6EFHSoAuVhDWxXMvnH1NkP5xFawy2FgwoQ5YMvffHgJlgf5DjsABx0EyMrKYlj2+PETOLuxKofBMtAXzIZZBvI9JC/BAHocIQBOCRgAOQBkYXZqJIOHqz1YDGQBCIB8MnX2crwWwABBBQjA+B/kK24xKQZBbl5wnNCsZKCbRSDrQAkEBBART1UfQVLl3NmTGd5//czw+ekrpPgBAcKWEVQAsgSUITvzq8F5BtkiWJIHZWhCluGVhACIRUdXbQdnUFimhbGtwzxpYxEsbkBxRXWLQHGDmZwh9ZOcmjJDcmruELQIu6shvsUuhwrwSkIArroGBgjJQwBeSVhCeHzhFg5XQ3wka6BGMEHglIAAiEEggM8iEMAujwA4JSCAUMrClSIxAU4JCIBYhN8QYtQQYRGsXYDbEGLU4LWI2GAhFLwQgFUQ2RIQIMYiEMBnGYYASCOcCQeYGlEBYT0AJs9vL5bdNloAAAAASUVORK5CYII='));exclude.append(asset('data:image/webp;base64,UklGRioDAABXRUJQVlA4WAoAAAAQAAAAlwAAlwAAQUxQSFcAAAABDzD/ERECbttIgiTlnzTv/2fmrSs7ov8T0NGx9+9HHsd4X6JDRwzhb1eM4RJWgHBpigoPf3cIo4RRwihhih5CpnDJsRXCpTHCyd+GyD+X6KUx6tT7twMAVlA4IKwCAABQHwCdASqYAJgAPi0ShkKhoQ1HoqYMAWJYm7gwAP4Bk4WgXg/9pf6XCAP4B+Gf6gf2D1B/AP61/APoz5TPZrtj/ygL9V/AC4tc1+IfgT4eF2OUfhr+xX+C6vXa3t7+wH+Qz/yBM+Gv8B+AHzl9/hBv4DGQII0q9w+74tIk7OZ1nV4WA/J58bnmqcejEc3V+e1dp9fKsWRJLQtXeqRhxDk2V+7Fr1YzasGKdz/bBQoKTF3v1/x2x0fV6oK7oeXNPY6prAb4qXSBKmryqK88232rGEfHT89+YcuaoKs4oad2Vwqn2UeVWXEEVaL92VkrgqQwHI8Gghkc4RWo6tc/rZS6g5JgAP78DuudHuzpv4nCr1r/31AX2esZYIrGa9YeqSiLaQMPP//fUbUrE1WzGy5BBsW1bDD5tb4VduBe+Ip3c/rDMY+fDs0sIBbefvWRkKJbH3Kp/i5VZLutmBM/nxoaI/6BJq+vho/5B8FL8P3ID1/Z1pTJtC2Ug2lC0E1B9EP8qiNSgOGp39dVVZwsGEzB8/eVsS81qmyYiiNF/32jkGYobWbp6ThLPzY/8dLUYhEgg3aKSr3Axsza8b/GrzSf+7qae27j+X/Db97eNxN3dnsBbmBA2RauPE03OELYKUNAGiubaB4YYotz2MLJCj7I9QqFwb1T0rzasjfg9UIfUJewt3W6xidmLzE7ZQ1/77gcZn9LFTuYX8Qqn8Jg1tpyxOCftY8hjJtRdd1nnMf90ZzRSDbl9dr9cL9ncFMJ54ZE6/sv1AFfM2Uo2pCsLJdzvDni4Bp7fV+sBRimp/q6qpuP0FXQRSyi8mQY7vNNSi0DTfAC9lG0819j10lxPkwjwNmTIOJHPBjrCT82kI3Z2p/hV9diRJK2lmGRvaBABLP//xOILnUIAAAAAAA='));equip.title='Equip '+(x?itemLabel(x):'suggestion');exclude.title='Exclude '+(x?itemLabel(x):'suggestion');equip.type=exclude.type='button';equip.disabled=!x||matching;exclude.disabled=!x||excluded.has(x?.id);equip.setAttribute('aria-label','Equip suggested '+slotNames[slot]+': '+(x?itemLabel(x):'None'));exclude.setAttribute('aria-label','Exclude suggested '+slotNames[slot]+': '+(x?itemLabel(x):'None'));equip.onclick=()=>{if(!equip.disabled)equipSuggested(p,m,slot)};exclude.onclick=()=>{if(exclude.disabled)return;excluded.add(x.id);included.delete(x.id);persistLists();if(lastSuggestionRun==='raid')runRaidUpgrade();else runScan(lastSuggestionRun==='path');};actions.append(equip,exclude);cell.append(actions);target.append(cell);
  }}
 }
 let lastSuggestionRun=raidSaved.upgradeResult?.mode===raidMode.value?'raid':'scan';
 let emptyPreviewRendered=false;
 function clearComparison(){preview=null;equipComparison.disabled=!load.comparison;if(!emptyPreviewRendered){renderSuggested();emptyPreviewRendered=true;}suggestedColumn.title='Click equipment to customize comparison';}
 function comparisonFromPlayer(player){
  const data=structuredClone(load);
  delete data.comparison;
  data.comparisonFragments=structuredClone(fragmentUnlocks);
  if(!player)return data;
  for(const slot of [...slots,...specSlots]){
   const item=previewItem(player,slot);
   const index=item?e.equipment.findIndex(candidate=>candidate.id===item.id&&candidate.version===item.version):-1;
   data[slot]=index<0?'':String(index);
  }
  data.specEnabled=!!player.gpSpec?.enabled;
  data.specStartCharge=player.gpSpec?.startCharge??0;
  data.specStartEnergy=player.gpSpec?.startEnergy??data.specStartEnergy;
  data.style=String(weaponStyles(player.equipment.weapon).findIndex(style=>style.type===player.style.type&&style.stance===player.style.stance&&style.name===player.style.name));
  data.dart=String(player.equipment.weapon?.itemVars?.blowpipeDartId??'');
  data.spellbook=player.gpMagic?.book??data.spellbook;
  data.spell=player.gpMagic?.selection??data.spell;
  return data;
 }
 function comparisonData(){return load.comparison??=comparisonFromPlayer(preview)}
 function refreshCompareFields(data){const options=weaponStyles(savedWeapon(data));compareStyle.replaceChildren(...options.map((st,i)=>{const o=el('option',st.name+' / '+st.type);o.value=String(i);return o}));compareStyle.value=String(weaponStyleIndex(savedWeapon(data),data.style));compareDart.value=data.dart??'';compareBook.value=data.spellbook||'standard';compareSpell.replaceChildren(...[['auto','Auto — best eligible spell'],['','None / built-in weapon spell'],...e.spells.map((sp,i)=>[String(i),sp]).filter(([,sp])=>sp.spellbook===compareBook.value&&sp.max_hit>0&&spellLevel(sp)<Infinity).map(([i,sp])=>[i,sp.name])].map(([v,n])=>{const o=el('option',n);o.value=v;return o}));compareSpell.value=data.spell??'auto';try{comparisonBuffPlayer=playerForSavedLoadout(activeId,data).player}catch{comparisonBuffPlayer=null}for(const {input,read} of compareChecks)input.checked=read(data)}
 function refreshManualComparison(updateRaid=true){const data=comparisonData();refreshCompareFields(data);persistState();const display={equipment:Object.fromEntries(slots.map(slot=>[slot,data[slot]==null||data[slot]===''?null:e.equipment[Number(data[slot])]])),gpSpec:{enabled:!!data.specEnabled,weapon:data.specWeapon?e.equipment[Number(data.specWeapon)]:null,shield:data.specShield?e.equipment[Number(data.specShield)]:null,ammo:data.specAmmo?e.equipment[Number(data.specAmmo)]:null},style:weaponStyles(savedWeapon(data))[weaponStyleIndex(savedWeapon(data),data.style)]};preview=display;renderSuggested(display,current?.m);compareStatus.textContent='';try{const result=playerForSavedLoadout(activeId,data);if(!result.player)throw Error(result.error);const m=targetFor(monsters[Number(boss.value)],load.reductions);const q=result.player;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));if(!resolveMagic(e,q,m))throw Error('Choose a compatible spell');showComparison(q,m);if(loadoutEligibility(q.equipment,levels,requirementDatabase,/blowpipe/i.test(q.equipment.weapon?.name||'')?e.equipment.find(x=>x.id===Number(data.dart)):null).length)compareStatus.textContent='Hypothetical comparison: equipment requirements not met or unverified.'}catch(err){compareStatus.textContent='Comparison: '+err.message;if(current)displayMetrics(metricsFor(current.p,current.m));}if(updateRaid)refreshRaidComparison()}
 function restoreComparison(){if(load.comparison){refreshManualComparison(false);return}const cache=raidSaved.upgradeResult,idx=cache?.mode===raidMode.value?cache.ids.indexOf(activeId):-1;if(idx>=0){try{const q=structuredClone(cache.result.players[idx]),m=targetFor(monsters[Number(boss.value)],load.reductions);q.gpThrall=!!load.thrall;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));if(resolveMagic(e,q,m)){showComparison(q,m);return}}catch{}}refreshCompareFields(load);}

 function* specProposals(p,raidAmmo){
  const base=p.gpSpec||{},weapon=base.weapon;const available=k=>(specItems[k]||[]).filter(x=>eligible(x)&&!excluded.has(x.id));
  for(const w of available('specWeapon')){
   if(w.id===weapon?.id)continue;
   if(/blowpipe/i.test(w.name)){
    const darts=raidAmmo?raidAmmo(w):[/ dart$/i.test(base.ammo?.name||'')?base.ammo:null];
    for(const a of darts){if(!p.equipment.weapon?.itemVars?.blowpipeDartId&&!a)continue;const q=structuredClone(p);q.gpSpec={...base,enabled:true,weapon:w,ammo:a};yield q;}
    continue;
   }
   const bolts=raidAmmo?[]:available('specAmmo').filter(x=>/bolts \(e\)$/i.test(x.name)&&e.ammoApplicability(w.id,x.id)===0);
   const ammo=raidAmmo?[null,...raidAmmo(w)]:bolts.length?bolts:[null];
   for(const a of ammo){const q=structuredClone(p);q.gpSpec={...base,enabled:true,weapon:w,ammo:a};yield q;}
  }
  // Shield Bash is only a proposed switch, never a replacement to normal gear.
  for(const shield of available('specShield').filter(x=>norm(x.name)==='rondache'&&x.id!==base.shield?.id&&(raidAmmo||x.id!==p.equipment.shield?.id))){
   const q=structuredClone(p);q.gpSpec={...base,enabled:true,shield,startCharge:20};yield q;
  }
 }
 function addedSpecItems(before,after){const old=new Set(Object.values(before.gpSpec||{}).filter(x=>x&&typeof x==='object'&&x.id!=null).map(x=>x.id));return [after.gpSpec?.weapon,after.gpSpec?.shield,after.gpSpec?.ammo].filter(x=>x&&!old.has(x.id));}
 async function optimizeSpecPreview(p,{score,price,owned,budget,active=()=>true,rounds=2,allowed=()=>true}){
  let current=p,spent=0,lastYield=performance.now();const changes=[];for(let i=0;i<rounds;i++){let best=null,base=score(current),enabledBase=base,count=0;if(!current.gpSpec?.enabled){try{enabledBase=score({...structuredClone(current),gpSpec:{...current.gpSpec,enabled:true}})}catch{}}for(const q of specProposals(current)){if(!allowed(q))continue;if(!active())return {player:current,spent,changes};if(++count%12===0&&!context.gpWorker&&performance.now()-lastYield>=14){lastYield=performance.now();await new Promise(r=>setTimeout(r,0));}const items=addedSpecItems(current,q);if(!items.length)continue;let cost=0,valid=true;for(const x of items){if(owned(x)||Object.values(current.equipment).some(y=>y?.id===x.id))continue;const v=price(x);if(v==null||!Number.isFinite(v)){valid=false;break}if(!consumableItem(x))cost+=v;}if(!valid||spent+cost>budget)continue;let value;try{value=score(q)}catch{continue}const gain=value-base;if(!(gain>1e-8)||!(value>enabledBase+1e-8))continue;const rank=cost<=0?1e6+gain:gain*1e6/cost;if(!best||rank>best.rank||rank===best.rank&&gain>best.gain)best={player:q,cost,gain,rank,items};}if(!best)break;current=best.player;spent+=best.cost;changes.push(best);}
  return {player:current,spent,changes};
 }
 function specResultSummary(result){if(!result.changes.length)return;const box=make('div','gp-spec-result');box.append(el('h4','Special attack upgrades'));for(const r of result.changes)box.append(el('p',r.items.map(itemLabel).join(' + ')+' · +'+r.gain.toFixed(4)+' DPS · '+r.cost.toLocaleString()+' GP'));report.append(box);}
 function metricsFor(p,m){const {uuid,...combatPlayer}=p;const sig=JSON.stringify([combatPlayer,m]);if(metricsCache.has(sig))return metricsCache.get(sig);const value=encounterMetrics(e,p,m,context.gpWorker?{withTtk:false}:undefined);if(metricsCache.size>=128)metricsCache.delete(metricsCache.keys().next().value);metricsCache.set(sig,value);return value;}
 function displayMetrics(actual,suggested=null){const grid=make('div','gp-metrics');for(const [label,k,fmt] of [['DPS','dps',v=>v.toFixed(4)],['Accuracy','accuracy',v=>v.toFixed(2)+'%'],['Max Hit','max',v=>String(v)],['TTK','ttk',v=>v>=60?Math.floor(v/60)+'m '+(v%60).toFixed(1)+'s':v.toFixed(1)+'s']]){const card=make('div','gp-metric');const a=actual[k],b=suggested?.[k],format=v=>v==null||!Number.isFinite(v)?'—':fmt(v);card.append(el('small',label),el('strong',format(a)));if(k==='ttk')card.title=actual.spec?'Expected encounter time with special attacks; lower is better':'Average time to kill from the Wiki DPS engine; lower is better';if(suggested){card.append(make('span','gp-metric-suggested','Suggested: '+format(b)));const pct=Number.isFinite(a)&&a!==0&&a!=null&&b!=null&&Number.isFinite(b)?100*(b-a)/a:null;const good=pct!==null&&(k==='ttk'?pct<0:pct>0),bad=pct!==null&&(k==='ttk'?pct>0:pct<0);card.append(make('span','gp-metric-delta'+(good?' good':bad?' bad':''),pct===null?'—':(pct>0?'+':'')+pct.toFixed(2)+'%'));}grid.append(card);}output.replaceChildren(grid);}
 function equipSuggested(p,m,slot){
  const x=previewItem(p,slot);if(!x)return;
  let index=e.equipment.findIndex(y=>y.id===x.id&&y.version===x.version);if(index<0)index=e.equipment.findIndex(y=>y.id===x.id);if(index<0)return;
  controls[slot].value=String(index);
  if(specSlotMap[slot]){specToggle.checked=true;if(slot==='specShield')startCharge.value=String(norm(x.name)==='rondache'?p.gpSpec?.startCharge??20:0);if(slot==='specWeapon'&&controls.specAmmo.value!==''){const a=e.equipment[Number(controls.specAmmo.value)];if(!/blowpipe/i.test(x.name)&&e.ammoApplicability(x.id,a?.id)!==0)controls.specAmmo.value='';}}
  if(slot==='shield'){const w=e.equipment[Number(controls.weapon.value)];if(controls.weapon.value!==''&&w?.isTwoHanded){controls.weapon.value='';delete load.style;styles()}}
  if(slot==='weapon'){if(x.isTwoHanded)controls.shield.value='';if(/blowpipe/i.test(x.name)&&x.itemVars?.blowpipeDartId!=null)dart.value=String(x.itemVars.blowpipeDartId);const chosen=weaponStyles(x).findIndex(st=>st.type===p.style?.type&&st.stance===p.style.stance&&st.name===p.style.name);if(chosen>=0)load.style=String(chosen);else delete load.style;styles()}
  calc();if(!load.comparison&&m)showComparison(p,m);
 }
 function showComparison(p,m){preview=p;renderSuggested(p,m);if(!load.comparison){const data={...load,weapon:p.equipment.weapon?String(e.equipment.findIndex(x=>x.id===p.equipment.weapon.id&&x.version===p.equipment.weapon.version)):'',style:String(weaponStyles(p.equipment.weapon).findIndex(st=>st.name===p.style.name&&st.type===p.style.type&&st.stance===p.style.stance)),dart:String(p.equipment.weapon?.itemVars?.blowpipeDartId??load.dart??''),spellbook:p.gpMagic?.book??load.spellbook,spell:p.gpMagic?.selection??load.spell};refreshCompareFields(data)}
 suggestedColumn.title='Suggested prayers: '+(p.prayers.map(prayerName).join(' + ')||'None')+' · Potions: '+(p.buffs.potions||[]).map(id=>e.PotionMap[id]?.name||String(id)).join(' + ');if(current&&m&&!m.gpUnavailable)displayMetrics(metricsFor(current.p,current.m),metricsFor(p,m));}
 function calc(keepReport=false){if(raidJob){raidJob.cancel();raidJob=null;}clearComparison();current=null;generation++;if(keepReport!==true&&!(lastSuggestionRun==='raid'&&raidSaved.upgradeResult?.mode===raidMode.value&&renderedRaidResult===raidSaved.upgradeResult)){report.replaceChildren();renderedRaidResult=null;}eligibilityOutput.replaceChildren();saveSpecControls();bestSetup.disabled=scan.disabled=route.disabled=true;raidBest.disabled=raidRoute.disabled=true;try{refreshBossStats();const p=e.createEmptyPlayer();const mapping={atk:'Attack',str:'Strength',def:'Defence',hp:'Hitpoints',magic:'Magic',ranged:'Ranged',prayer:'Prayer',mining:'Mining',herblore:'Herblore',farming:'Farming'};for(const [k,n] of Object.entries(mapping))p.skills[k]=Number(levels[n]??(k==='hp'?10:1));p.buffs.onSlayerTask=false;p.buffs.kandarinDiary=false;p.buffs.soulreaperStacks=0;for(const slot of slots){load[slot]=controls[slot].value;p.equipment[slot]=load[slot]===''?null:e.equipment[Number(load[slot])]}if(p.equipment.weapon?.isTwoHanded&&p.equipment.shield){p.equipment.shield=null;controls.shield.value=load.shield=''}
 load.spell=spell.value;load.spellbook=spellbook.value;load.markDarkness=markDarkness.checked;load.thrall=thrall.checked;load.dart=dart.value;load.reductions=Object.fromEntries(Object.entries(reductions).map(([k,x])=>[k,x.type==='checkbox'?x.checked:Math.max(0,Number(x.value)||0)]));
 const attackStyles=weaponStyles(p.equipment.weapon);const selectedStyle=attackStyles[Number(style.value)];mode.value=combatKind(selectedStyle);load.style=style.value;activeTitle.textContent=loadoutMeta[activeId].name+' · '+mode.value;magicFields.hidden=false;applyBuffs(p);load.prayer=p.prayers.join(',');load.potions=p.buffs.potions;refreshBuffGrids(p);
 p.gpMagic={book:load.spellbook,selection:load.spell};p.spell=null;p.buffs.markOfDarknessSpell=mode.value==='Magic'&&load.spellbook==='arceuus'&&load.markDarkness&&Number(p.skills.magic)>=59;if(/blowpipe/i.test(p.equipment.weapon?.name||'')){if(!load.dart)throw Error('Select loaded blowpipe darts');p.equipment.weapon={...p.equipment.weapon,itemVars:{...p.equipment.weapon.itemVars,blowpipeDartId:Number(load.dart)}}}const list=weaponStyles(p.equipment.weapon);const selected=list[weaponStyleIndex(p.equipment.weapon,style.value)];if(!selected)throw Error('No valid attack style for this weapon');p.style=selected;load.style=style.value;const base=monsters[Number(boss.value)];const m=targetFor(base,load.reductions);thrall.title=m.gpUnavailable?'Target unavailable':m.immunities?.thralls===true?'Target is immune to thralls — no DPS bonus':m.immunities?.thralls===false?'Adds 0.625 DPS to this loadout':'Thrall immunity not listed — assuming not immune; adds 0.625 DPS';if(m.gpUnavailable){displayMetrics({dps:null,accuracy:null,max:null,ttk:null});eligibilityOutput.textContent=m.gpUnavailable;return;}if(p.style.type==='ranged'&&e.ammoApplicability(p.equipment.weapon?.id,p.equipment.ammo?.id)===2)throw Error('Select compatible ammunition');Object.assign(p,e.calculateEquipmentBonusesFromGear(p,m));if(!resolveMagic(e,p,m)){throw Error('Choose a compatible spell, casting style and Magic level (or built-in attack for a powered weapon).')}spellHint.textContent=mode.value==='Magic'?'Active attack: '+(p.spell?.name||'Built-in weapon spell')+(p.spell?.element===m.weakness?.element?' · matching elemental weakness':''):'';attachSpec(p,load,specEncounterKey());const actualMetrics=metricsFor(p,m);const activeDart=/blowpipe/i.test(p.equipment.weapon?.name||'')?e.equipment.find(x=>x.id===Number(load.dart)):null;
 const invalid=loadoutEligibility(p.equipment,levels,requirementDatabase,activeDart);
 if(/blowpipe/i.test(p.equipment.weapon?.name||'')&&!activeDart)throw Error('Select a valid loaded blowpipe dart');
 if(invalid.length){
  eligibilityOutput.append(el('strong','Hypothetical DPS only — upgrades disabled until starting gear is eligible.'));
  for(const r of invalid){const row=el('p');const a=el('a',itemLabel(r.item));a.href=wikiUrl(r.item.name);a.target='_blank';a.rel='noopener noreferrer';row.append(a,document.createTextNode(' — '+requirementMessage(r)));eligibilityOutput.append(row);}
 }else{current={p,m,dps:actualMetrics.dps};bestSetup.disabled=scan.disabled=route.disabled=false;}displayMetrics(actualMetrics); }catch(err){output.textContent=err.message}finally{raidBest.disabled=raidRoute.disabled=false;bestSetup.disabled=!monsters[Number(boss.value)]||!!monsters[Number(boss.value)]?.gpUnavailable;refreshSlots();refreshLoadoutThumbs();try{if(!context.gpWorker){refreshRaidComparison();restoreComparison();if(raidSaved.upgradeResult?.mode===raidMode.value&&lastSuggestionRun==='raid'&&renderedRaidResult!==raidSaved.upgradeResult)renderRaidResult(raidSaved.upgradeResult)}}catch(err){lastRaidTable=null;raidComparisonScroll.textContent='Raid comparison unavailable: '+err.message;}Object.assign(saved,{mode:mode.value,raid});Object.assign(raidSaved,{target:targetKey(monsters[Number(boss.value)]),mode:raidMode.value,inv:Number(inv.value),path:Number(path.value),party:Number(party.value),combat:Number(coxCombat.value),hp:Number(coxHP.value),mining:raidSaved.mining});if(raid==='toa')Object.assign(saved,{boss:Number(boss.value),inv:Number(inv.value),path:Number(path.value),party:Number(party.value)});persistState()}}
 async function runScan(sequential=false,independent=false){
 if(!independent&&!current)return;const independentMonster=independent?targetFor(monsters[Number(boss.value)],load.reductions):null;if(independent&&(!independentMonster||independentMonster.gpUnavailable))return;lastSuggestionRun=independent?'best':sequential?'path':'scan';delete load.comparison;clearComparison();if(current)displayMetrics(metricsFor(current.p,current.m));persistBudget();const token=++generation;let p=independent?playerForSavedLoadout(activeId,{thrall:load.thrall,spellbook:'standard',spell:'auto'}).player:structuredClone(current.p);if(independent){p.equipment=Object.fromEntries(slots.map(k=>[k,null]));p.gpSpec={enabled:false};p.gpExtras=[];p.gpMagic={book:'standard',selection:'auto'};p.style=weaponStyles(null)[0];Object.assign(p,e.calculateEquipmentBonusesFromGear(p,independentMonster));}const m=independent?independentMonster:current.m;const scores=new Map();function combatDps(q){optimizerBuffs(q,load,independent);if(!isStyleAllowed(m,q.style.type)||norm(q.equipment.weapon?.name)==='dawnbringer'&&!(/verzik vitur/i.test(m.name)&&/phase 1/i.test(m.version))||!resolveMagic(e,q,m))return -Infinity;if(!q.gpSpec?.enabled&&!Object.values(m.inputs?.defenceReductions||{}).some(Boolean))return createRaidCalc(e,q,structuredClone(m)).getDps()+thrallDps(q,m);const sig=JSON.stringify([Object.values(q.equipment).map(x=>[x?.id,x?.itemVars]),q.style,q.spell?.name,q.prayers,q.buffs.potions,q.boosts,q.gpExtras,q.gpSpec]);if(scores.has(sig))return scores.get(sig);const v=encounterMetrics(e,q,m,{fast:true,withTtk:false,dpsOnly:true}).dps;if(scores.size<25000)scores.set(sig,v);return v;}let dps=combatDps(p);bestSetup.disabled=scan.disabled=route.disabled=true;raidBest.disabled=raidRoute.disabled=true;
 const progressBox=make('div','gp-search-progress'),progressHead=make('div','gp-progress-head'),progressPhase=el('span','Loading GE prices'),progressPercent=make('span','gp-progress-percent',''),progressBar=make('progress','gp-progress-bar');
 progressBox.setAttribute('aria-live','off');progressBar.max=100;progressBar.setAttribute('aria-label',sequential?'Upgrade path search progress':'Equipment search progress');
 progressHead.append(progressPhase,progressPercent);progressBox.append(progressHead,progressBar);report.replaceChildren(progressBox);
 let lastProgress=0,lastYield=Date.now();
 const active=()=>token===generation&&root.isConnected;
 function updateProgress(percent,phase){if(!active())return false;
  if(phase)progressPhase.textContent=phase;
  const value=Math.max(lastProgress,Math.min(100,Math.floor(percent)));
  if(value!==lastProgress||progressPercent.textContent===''){lastProgress=value;progressBar.value=value;progressPercent.textContent=value+'%';}
  return true;
 }
 async function paintProgress(percent,phase){if(!updateProgress(percent,phase))return false;lastYield=Date.now();await new Promise(r=>setTimeout(r,0));return active();}
 try{
 const base='https://prices.runescape.wiki/api/v1/osrs/';const responses=await Promise.all(['latest','mapping'].map(x=>fetch(base+x,{cache:'no-store'})));if(responses.some(r=>!r.ok))throw Error('Wiki price request failed');const [latest,mapping]=await Promise.all(responses.map(r=>r.json()));if(!(await paintProgress(5,'Preparing equipment')))return;const map=new Map(mapping.map(x=>[x.id,x]));const prices=latest.data;const inventory=new ItemIdSet();const sold=new ItemIdSet();const owned=x=>inventory.has(x.id)||(!sold.has(x.id)&&!soldIds.has(x.id)&&(included.has(x.id)||!!context.gear?.[x.name]));const resolvePrice=priceResolver(mapping,prices);const namedPrice=name=>{const item=mapping.find(x=>norm(x.name)===norm(name));return item?resolvePrice(item):null;};
 const auxPrice=x=>{if(included.has(x.id))return 0;if(x.id==='heart:saturated'){const essence=namedPrice('Ancient essence'),heart=included.has('heart:imbued')?0:namedPrice('Imbued heart');return essence===null||heart===null?null:essence*150000+heart;}return namedPrice(x.name);};
 const extrasCost=q=>{let cost=0;for(const id of q.gpExtras||[]){const v=auxPrice(auxById(id));if(v===null)return Infinity;cost+=v;}return cost;};
 const buy=x=>auxById(x.id)?auxPrice(x):resolvePrice(x);const fixedSwitchIds=new Set([p.gpSpec?.weapon,p.gpSpec?.shield,p.gpSpec?.ammo].filter(Boolean).map(x=>canonicalId(x.id)));const sale=x=>soldIds.has(x.id)||fixedSwitchIds.has(canonicalId(x.id))?null:resolvePrice(x,'low');let tested=0,skipped=0;const credit=!independent&&sell.checked;
 const allowedTypes=['stab','slash','crush','ranged','magic'];
 function optimizeBaseline(){dps=-Infinity; for(const st of optimizerStyles(p.equipment.weapon,load)){if(!allowedTypes.includes(st.type))continue;const q=structuredClone(p);q.style=st;try{Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));const v=combatDps(q);if(v>dps){dps=v;p=q;}}catch{}}if(!Number.isFinite(dps))throw Error("No compatible attack style");}
 if(!independent)optimizeBaseline();const originalDps=dps;for(const x of [...Object.values(p.equipment),p.gpSpec?.weapon,p.gpSpec?.shield,p.gpSpec?.ammo])if(x)inventory.add(x.id);
 const rawCandidates=suggestedItems.map(item=>[indices.get(item),item]).filter(([,item])=>!excluded.has(item.id)&&(independent||raidEligible(item)||included.has(item.id)));
 const candidates=rawCandidates.filter(([,item])=>eligible(item));
 const rawAmmoPool=[...new Map(suggestedItems.filter(x=>x.slot==='ammo'&&!bannedAmmo(x)&&!excluded.has(x.id)&&(/arrow|bolt|atlatl dart/i.test(x.name)||included.has(x.id))).map(x=>[x.id,x])).values()];const ammoPool=rawAmmoPool.filter(eligible);
 const rawDarts=suggestedItems.filter(x=>/^(Rune|Amethyst|Dragon|Adamant) dart$/i.test(x.name)&&!bannedAmmo(x)&&!excluded.has(x.id));const darts=rawDarts.filter(eligible);
 const compatible=(w,a)=>e.ammoApplicability(w?.id,a?.id)!==2;
 const recovery=x=>/assembler/i.test(x?.name||'')?.8:/accumulator/i.test(x?.name||'')?.72:/attractor/i.test(x?.name||'')?.6:0;
 const devices=suggestedItems.filter(x=>x.slot==='cape'&&!bannedAmmo(x)&&eligible(x)&&!excluded.has(x.id)&&(owned(x)||x.id===p.equipment.cape?.id)&&recovery(x)>0).sort((a,b)=>recovery(b)-recovery(a));
 let strongest=recovery(devices[0]);
 const ammoCost=q=>{if(q.style.type!=='ranged')return null;const w=q.equipment.weapon;const a=dartItem(q)||(e.ammoApplicability(w?.id,q.equipment.ammo?.id)===0?q.equipment.ammo:null);if(!a)return null;const unit=buy(a);return unit===null?null:unit*(1-strongest);};
 const costCells=q=>{const c=ammoCost(q);return c===null?['—','—']:[c.toFixed(2),Math.round(c*1000).toLocaleString()];};
 const dartItem=q=>/blowpipe/i.test(q.equipment.weapon?.name||'')?e.equipment.find(x=>x.id===q.equipment.weapon?.itemVars?.blowpipeDartId):undefined;const validLoadout=q=>(!/blowpipe/i.test(q.equipment.weapon?.name||'')||!!dartItem(q))&&loadoutEligibility(q.equipment,levels,requirementDatabase,dartItem(q)).length===0;
 if(dartItem(p))inventory.add(dartItem(p).id);
 function configurations(item){const q=structuredClone(p);q.equipment[item.slot]=structuredClone(item);if(item.slot==='weapon'&&item.isTwoHanded)q.equipment.shield=null;
 if(item.slot!=='weapon'&&item.slot!=='ammo')return [q];
 if(/blowpipe/i.test(q.equipment.weapon?.name||'')){if(item.slot==='ammo')return [];q.equipment.ammo=null;return darts.map(d=>{const r=structuredClone(q);r.equipment.weapon.itemVars={...r.equipment.weapon.itemVars,blowpipeDartId:d.id};return r;});}
 if(item.slot==='ammo')return e.ammoApplicability(q.equipment.weapon?.id,item.id)===0?[q]:[];
 const applicable=ammoPool.filter(a=>e.ammoApplicability(item.id,a.id)===0);const shortlist=[...new Map([...applicable.filter(a=>owned(a)||/\(e\)$/i.test(a.name)),...applicable.sort((a,b)=>(b.bonuses?.ranged_str||0)-(a.bonuses?.ranged_str||0)).slice(0,4)].map(a=>[a.id,a])).values()];return (shortlist.length?shortlist:[null]).filter(a=>compatible(item,a)).map(a=>{const r=structuredClone(q);r.equipment.ammo=a;return r;});}
 const startingAmmo=(dartItem(p)||p.equipment.ammo)?.name||'None';
 function optimizeAmmo(){if(p.style.type!=='ranged'||!p.equipment.weapon)return;let best=p,bestDps=dps;for(const q of configurations(p.equipment.weapon)){for(const st of e.getCombatStylesForCategory(q.equipment.weapon.category)||[]){if(st.type!=='ranged'||!compatible(q.equipment.weapon,q.equipment.ammo))continue;try{q.style=st;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));const v=combatDps(q);if(v>bestDps+1e-8){bestDps=v;best=structuredClone(q);}}catch{skipped++;}}}p=best;dps=bestDps;}
 optimizeAmmo();const initialDps=dps;const optimizedAmmo=(dartItem(p)||p.equipment.ammo)?.name||'None';const initialAmmoCosts=costCells(p);const packageDiagnostics=new Map();
 const setupCap=Math.max(0,Number(budget.value)||0)*1e6;
 const fullSetups=stylePackages(candidates.map(([,x])=>x),p.equipment,x=>owned(x)?0:buy(x),setupCap);
 
 // Explicit synergy packages, evaluated with the same engine and cost rules as singles.
 function* packages(){
 for(const {gear,kind} of fullSetups)for(const q of configurations(gear.weapon)){
  for(const k of slots)if(k!=='weapon'&&k!=='ammo')q.equipment[k]=gear[k];
  if(kind!=='Ranged')q.equipment.ammo=null;
  yield {q,label:'Complete '+kind+' setup: '+gear.weapon.name,fullStyle:kind};
 }
 const find=name=>candidates.map(([,x])=>x).filter(x=>(norm(x.name)===name||norm(x.name)===name.replace(/^elite void (top|robe)$/,"elite void knight $1"))).sort((a,b)=>Number(owned(b))-Number(owned(a))||(buy(a)??Infinity)-(buy(b)??Infinity))[0];
 const defs=[];
 {
 for(const w of ['bow of faerdhinen','crystal bow'])for(let mask=1;mask<8;mask++)defs.push([w,...['crystal helm','crystal body','crystal legs'].filter((_,i)=>mask&(1<<i))]);
 defs.push(['eclipse atlatl','eclipse moon helm','eclipse moon chestplate','eclipse moon tassets']);
 }
 for(const helm of ['melee','ranger','mage'])for(const top of ['void knight top','elite void top'])for(const robe of ['void knight robe','elite void robe'])defs.push(['void '+helm+' helm',top,robe,'void knight gloves']);
 {
 defs.push(['dual macuahuitl','blood moon helm','blood moon chestplate','blood moon tassets'],["inquisitor's mace","inquisitor's great helm","inquisitor's hauberk","inquisitor's plateskirt"],["inquisitor's great helm","inquisitor's hauberk","inquisitor's plateskirt"]);
 for(const names of [["dharok's greataxe","dharok's helm","dharok's platebody","dharok's platelegs"],["guthan's warspear","guthan's helm","guthan's platebody","guthan's chainskirt"],["verac's flail","verac's helm","verac's brassard","verac's plateskirt"],["torag's hammers","torag's helm","torag's platebody","torag's platelegs"]])defs.push(names);
 }
 defs.push(['blue moon spear','blue moon helm','blue moon chestplate','blue moon tassets'],["ahrim's staff","ahrim's hood","ahrim's robetop","ahrim's robeskirt"]);
 defs.push(["karil's crossbow","karil's coif","karil's leathertop","karil's leatherskirt"]);
 for(const names of defs){const items=names.map(find);const label=names.join(' + ');if(items.some(x=>!x)){packageDiagnostics.set(label,'Unavailable catalogue pieces: '+names.filter((_,i)=>!items[i]).join(', '));continue;}const w=items.find(x=>x.slot==='weapon');for(const q of w?configurations(w):[structuredClone(p)]){for(const x of items)if(x.slot!=='weapon')q.equipment[x.slot]=structuredClone(x);if(q.equipment.weapon?.isTwoHanded)q.equipment.shield=null;yield {q,label};}}
 }
 function scorePlayer(q){if(!validLoadout(q))return null;let best=null;for(const st of optimizerStyles(q.equipment.weapon,independent?{}:load)){if(!allowedTypes.includes(st.type)||st.type==='ranged'&&!compatible(q.equipment.weapon,q.equipment.ammo))continue;try{const r=structuredClone(q);r.style=st;Object.assign(r,e.calculateEquipmentBonusesFromGear(r,m));const value=combatDps(r);if(Number.isFinite(value)&&(!best||value>best.value))best={player:r,value,bestStyle:st.name+' / '+st.type};}catch{skipped++;}}return best;}
 async function evaluate(includeCheaperAmmo=false,from=5,to=99,phase='Searching gear'){if(!updateProgress(from,phase))return null;const free=[],paid=[],unknown=[],ammunition=[];let visited=0;
 const pool=[...candidates,...ammoPool.map(x=>[-1,x])];
 if(/blowpipe/i.test(p.equipment.weapon?.name||''))pool.push([-1,p.equipment.weapon]);
 pool.push([-2,{slot:"package",id:-2}]);
 for(const [position,[i,item]] of pool.entries()){if(!active())return null;
 const fraction=()=>from+(to-from)*position/pool.length;
 if(Date.now()-lastYield>=60&&!(await paintProgress(fraction())))return null;
 const slot=item.slot;if(slot!=="package"&&!slots.includes(slot)||slot==='shield'&&p.equipment.weapon?.isTwoHanded||excluded.has(item.id))continue;
 if(canonicalId(item.id)===canonicalId(p.equipment[slot]?.id)&&!(slot==='weapon'&&/blowpipe/i.test(item.name)))continue;
 for(const entry of (slot==="package"?packages():configurations(item).map(q=>({q})))){const {q,label,fullStyle}=entry;if(!validLoadout(q))continue;if(++visited%80===0&&!(await paintProgress(fraction())))return null;
 const styles=(optimizerStyles(q.equipment.weapon,load)).filter(st=>allowedTypes.includes(st.type));
 try{let value=-Infinity,bestStyle='',bestPlayer=null;for(const st of styles){q.style=st;if(st.type==='ranged'&&!compatible(q.equipment.weapon,q.equipment.ammo))continue;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));const v=combatDps(q);tested++;if(v>value){value=v;bestStyle=st.name+' / '+st.type;bestPlayer=structuredClone(q);}}
 const gain=value-dps;if(label){const missing=slots.filter(k=>q.equipment[k]?.id!==p.equipment[k]?.id).map(k=>q.equipment[k]).filter(x=>x&&!owned(x)&&!consumableItem(x)&&buy(x)===null);const gross=slots.filter(k=>q.equipment[k]?.id!==p.equipment[k]?.id).map(k=>q.equipment[k]).filter(x=>x&&!owned(x)&&!consumableItem(x)).reduce((sum,x)=>sum+(buy(x)??0),0);const previous=packageDiagnostics.get(label);if(typeof previous!=='object'||value>previous.value)packageDiagnostics.set(label,{value,gain,gross,missing:missing.map(x=>x.name)});}if(!Number.isFinite(gain)||(!includeCheaperAmmo&&gain<=1e-8))continue;
 const items=slots.filter(k=>q.equipment[k]&&q.equipment[k].id!==p.equipment[k]?.id).map(k=>q.equipment[k]);const d=dartItem(q);if(d&&d.id!==dartItem(p)?.id)items.push(d);if(!items.length)continue;
 let price=0,proceeds=0;const sales=[];for(const x of items){const consumable=x.slot==='ammo'&&/arrow|bolt|dart/i.test(x.name)||x===d;if(consumable||owned(x))continue;const unit=buy(x);if(unit===null){price=null;break;}price+=unit;const old=p.equipment[x.slot];if(credit&&!consumable&&old&&owned(old)&&!excluded.has(old.id)){const v=sale(old);if(v!==null){proceeds+=v;sales.push(old);}}}
 const row={fullStyle,item:items.length===1?items[0]:{name:items.map(x=>x.name).join(' + ')},items,sales,i,slot,gain,value,bestStyle,price,proceeds,player:bestPlayer,net:null,score:null};if(items.every(consumableItem)){row.net=null;const c=ammoCost(bestPlayer),oldCost=ammoCost(p);row.operatingDelta=c===null||oldCost===null?null:(c-oldCost)*1000;row.score=row.operatingDelta>0?gain*1e6/row.operatingDelta:null;if(gain>1e-8||includeCheaperAmmo&&row.operatingDelta<0)ammunition.push(row);continue;}if(gain<=1e-8)continue;if(price===null)unknown.push(row);else{row.net=price-proceeds;if(row.net<=0)free.push(row);else{row.score=gain*1e6/row.net;paid.push(row);}}
 }catch{skipped++;}}
 }
 // Permanent unlocks and reusable boosts compete with gear using the same DPS-per-GP ranking.
 for(const item of auxiliaryItems.filter(x=>!excluded.has(x.id)&&!(x.unlockKey?Array.isArray(load.manualPrayers):Array.isArray(load.manualPotions)))){
 const planned=p.gpExtras||[];if(planned.includes(item.id))continue;
 if(item.unlockKey){if(unlocks[item.unlockKey]||!prayerAvailable(item.prayerId,levels,{...unlocks,[item.unlockKey]:true}))continue;}
 else {if(included.has('heart:saturated')||planned.includes('heart:saturated')||included.has(item.id))continue;if(item.id==='heart:imbued'&&included.has('heart:imbued'))continue;}
 const q=structuredClone(p);q.gpExtras=[...planned.filter(id=>item.slot!=='boost'||!id.startsWith('heart:')),item.id];applyBuffs(q,q.gpExtras);
 const r=scorePlayer(q);if(!r||r.value<=dps+1e-8)continue;
 const gain=r.value-dps,cost=extrasCost(q),before=extrasCost(p),net=Number.isFinite(cost)&&Number.isFinite(before)?cost-before:null;
 const row={...r,item,items:[item],sales:[],i:-1,slot:item.slot,gain,value:r.value,price:net,net,score:net>0?gain*1e6/net:null};
 if(net===null)unknown.push(row);else if(net<=0)free.push(row);else paid.push(row);
 }
 if(token!==generation||!root.isConnected)return null;const equivalent=r=>JSON.stringify([r.slot,r.item.name.toLowerCase().replace(/ \([1-8]\)$/,''),r.item.bonuses,r.item.offensive,r.item.defensive,r.item.speed,r.item.category,r.item.isTwoHanded,r.value]);
 const seen=new Set();paid.sort((a,b)=>b.score-a.score);for(const rows of [free,paid,unknown]){for(let i=0;i<rows.length;){const k=equivalent(rows[i]);if(seen.has(k))rows.splice(i,1);else{seen.add(k);i++;}}}if(!updateProgress(to))return null;return {free,paid,unknown,ammunition};}
 function saleControls(items){const box=make('div','gp-sale-list');for(const x of new Map(items.filter(Boolean).map(x=>[x.id,x])).values()){const v=sale(x);if(!Number.isFinite(v)||v<=0||consumableItem(x))continue;const row=make('div','gp-item'),b=make('button','gp-sell','Sell');b.type='button';b.title='Mark sold: remove from Owned Items and saved loadouts. This does not execute a GE trade.';b.setAttribute('aria-label','Sell '+itemLabel(x));b.disabled=soldIds.has(x.id);b.onclick=()=>{if(soldIds.has(x.id))return;included.delete(x.id);soldIds.add(x.id);for(const savedLoad of Object.values(loadouts)){for(const slot of [...slots,...specSlots]){const ix=savedLoad[slot];if(ix!==''&&ix!=null&&canonicalId(e.equipment[Number(ix)]?.id)===canonicalId(x.id))savedLoad[slot]=''}}for(const slot of [...slots,...specSlots]){const ix=controls[slot].value;if(ix!==''&&canonicalId(e.equipment[Number(ix)]?.id)===canonicalId(x.id))controls[slot].value=''}saved.includedIds=[...included];saved.soldIds=[...soldIds];persistState();refreshLists();styles();calc(true);b.disabled=true;b.textContent='Sold ✓';if(report.querySelectorAll)for(const other of report.querySelectorAll('.gp-sell'))if(other.getAttribute('aria-label')===b.getAttribute('aria-label')){other.disabled=true;other.textContent='Sold ✓'}if(!report.querySelector?.('.gp-sale-notice')){report.prepend(make('p','gp-sale-notice','Sale marked in your planner. Update your budget and equip purchases before recalculating; the report below is the original plan.'))}};row.append(itemIcon(x,x.slot),el('span',itemLabel(x)+' · '+v.toLocaleString()+' GP'),b);box.append(row)}return box}
 function appendSales(items){const box=saleControls(items);if(box.children.length)report.append(el('h3','Recommended sales'),make('p','gp-muted','Mark items sold only after selling them in-game. This updates the planner, not the Grand Exchange.'),box)}
 function itemControls(items){const box=el('div');for(const x of new Map(items.filter(Boolean).map(x=>[x.id,x])).values()){const row=make('div','gp-item');const b=el('button','Exclude');b.type='button';b.title='Exclude '+x.name+' and recalculate';b.disabled=excluded.has(x.id);b.onclick=()=>{excluded.add(x.id);included.delete(x.id);persistLists();runScan(sequential);};row.append(itemIcon(x,x.slot),el('span',itemLabel(x)),b);box.append(row);}return box;}
 function requirements(items){const box=el('span'), entries=new Map();const add=(label,page)=>entries.set(label,page);for(const x of items){if(auxById(x.id)){add(x.name,x.name);add(x.source,x.page);continue;}const req=unlock(x);const n=norm(x.name);const ring=n.match(/^(archers ring|berserker ring|warrior ring|seers ring|ring of suffering|ring of the gods|tyrannical ring|treasonous ring|granite ring) \(i\)/);if(ring){const base=x.name.split(' (i)')[0];add(base,base);add('Grand Exchange','Grand Exchange');add('Imbue via Nightmare Zone, Soul Wars or Emir’s Arena','Imbue');if(ring[1]==='ring of the gods')add('Holy wrench','Holy wrench');continue;}if(!req){add(x.name,x.name);continue;}const sources={
 'ava’s assembler':[],
 'ancient sceptre':[['Ancient staff (Desert Treasure I)','Ancient staff'],['Ancient icon (1/50 from Phantom Muspah)','Ancient icon'],['Secrets of the North','Secrets of the North']],
 'arclight':[['Darklight (Shadow of the Storm)','Darklight'],['3 Ancient shards (Catacombs of Kourend; rate varies by monster)','Ancient shard']],
 'dragon defender':[['Warriors’ Guild basement cyclopes (1/100; rune defender required)','Dragon defender']],
 'rune defender':[['Warriors’ Guild cyclopes (1/50; adamant defender required)','Rune defender']],
 'fighter torso':[['Barbarian Assault (375 points in each role + Penance Queen kill)','Fighter torso']],
 'fire cape':[['TzHaar Fight Cave (guaranteed on completion)','TzHaar Fight Cave']],
 'infernal cape':[['Inferno (guaranteed on completion)','Inferno']],
 'mythical cape':[['Dragon Slayer II','Dragon Slayer II'],['Myths’ Guild shop','Mythical cape']]
};let detailed=sources[n];if(/ava.s assembler/.test(n))detailed=[["Ava's accumulator (Animal Magnetism)","Ava's accumulator"],["Vorkath's head (1/50 from Vorkath; guaranteed on kill 50)","Vorkath's head"],['Dragon Slayer II','Dragon Slayer II'],['75 mithril arrows','Mithril arrow']];else if(/^keris partisan/.test(n)){detailed=[['Keris partisan (Beneath Cursed Sands)','Beneath Cursed Sands']];const jewel={'keris partisan of breaching':'Breach of the Scarab','keris partisan of corruption':'Eye of the Corruptor','keris partisan of the sun':'Jewel of the Sun','keris partisan of amascut':'Jewel of Amascut'}[n];if(jewel)detailed.push([jewel+' (1/50 base per specific jewel; improves with raid completions and duplicate protection)','Chest (Tombs of Amascut)']);}else if(/dizana.s quiver/.test(n))detailed=[['Fortis Colosseum (guaranteed on completion)','Fortis Colosseum']];else if(/^salve amulet/.test(n)){detailed=[['Haunted Mine','Haunted Mine']];if(/\(e|\(ei/.test(n))detailed.push(['Tarn’s Lair','Lair of Tarn Razorlor']);if(/\(i\)|\(ei\)/.test(n))detailed.push(['Imbue','Imbue']);}else if(/^(elite )?void /.test(n)){detailed=[['Pest Control','Pest Control']];if(n.startsWith('elite'))detailed.push(['Western Provinces hard diary','Western Provinces Diary']);}if(detailed?.length){for(const [label,page] of detailed)add(label,page);continue;}for(let part of req.split(/; | \+ /)){let page=part; if(part==='Elite Void unlock'){part='Western Provinces hard diary';page='Western Provinces Diary';}else if(part.startsWith('Achievement Diary:')){page=/^rada/i.test(x.name)?'Kourend & Kebos Diary':'Ardougne Diary';part=page+' — '+part.split(': ')[1];}else if(part.startsWith('chest price')){page='Culinaromancer’s Chest';}else if(part==='Keris partisan unlock'||part==='Salve amulet unlock'){page=x.name;}else if(part==='Fight Caves'){page='TzHaar Fight Cave';}add(part,page);}}const minimums=new Map();const extraUnlocks=new Map();for(const x of items){const r=eligibility(x).record;if(!r)continue;for(const [skill,level] of Object.entries(r.levels))minimums.set(skill,Math.max(minimums.get(skill)||0,level));if(r.unlock&&!unlock(x))for(const note of r.unlock.split('; '))extraUnlocks.set(note,x.name);}for(const [note,page] of extraUnlocks)add(note,page);
 const aliases={"Nightmare Zone":"Nightmare Zone","Soul Wars":"Soul Wars","Emir’s Arena":"Emir's Arena","Ava's accumulator":"Ava's accumulator","Animal Magnetism":"Animal Magnetism","Vorkath's head":"Vorkath's head","Vorkath":"Vorkath","Dragon Slayer II":"Dragon Slayer II","Ancient staff":"Ancient staff","Desert Treasure I":"Desert Treasure I","Ancient icon":"Ancient icon","Phantom Muspah":"Phantom Muspah","Secrets of the North":"Secrets of the North","Darklight":"Darklight","Shadow of the Storm":"Shadow of the Storm","Ancient shards":"Ancient shard","Catacombs of Kourend":"Catacombs of Kourend","Warriors’ Guild":"Warriors' Guild","cyclopes":"Cyclops","rune defender":"Rune defender","adamant defender":"Adamant defender","Barbarian Assault":"Barbarian Assault","Penance Queen":"Penance Queen","TzHaar Fight Cave":"TzHaar Fight Cave","Inferno":"Inferno","Myths’ Guild":"Myths' Guild","Keris partisan":"Keris partisan","Beneath Cursed Sands":"Beneath Cursed Sands","Breach of the Scarab":"Breach of the Scarab","Eye of the Corruptor":"Eye of the Corruptor","Jewel of the Sun":"Jewel of the Sun","Jewel of Amascut":"Jewel of Amascut","Fortis Colosseum":"Fortis Colosseum"};
 const link=(label,page)=>{const a=el('a',label);a.href='https://oldschool.runescape.wiki/w/'+encodeURIComponent(page.replaceAll('’',"'").replaceAll(' ','_'));a.target='_blank';a.rel='noopener noreferrer';box.append(a);};
 let first=true;for(const [label,page] of entries){if(!first)box.append(document.createTextNode('; '));first=false;if(label==='75 mithril arrows'){box.append(document.createTextNode(label));continue;}const names=Object.keys(aliases).sort((a,b)=>b.length-a.length);let pos=0,found=false;while(pos<label.length){let next=-1,key=null;for(const name of names){const i=label.indexOf(name,pos);if(i>=0&&(next<0||i<next)){next=i;key=name;}}if(next<0){if(!found)link(label.slice(pos),page);else box.append(document.createTextNode(label.slice(pos)));break;}if(next>pos)box.append(document.createTextNode(label.slice(pos,next)));link(key,aliases[key]);found=true;pos=next+key.length;}}if(minimums.size){if(entries.size)box.append(document.createTextNode(' · '));box.append(document.createTextNode('Levels: '));let i=0;for(const [skill,level] of minimums){if(i++)box.append(document.createTextNode(', '));link(skill+' '+level,skill);}}return box;}
 function showEligibility(){
 const list=[...new Map([...rawCandidates.map(([,x])=>x),...rawAmmoPool,...rawDarts].map(x=>[x.id,x])).values()].map(item=>({item,...eligibility(item)}));
 const blocked=list.filter(x=>x.status!=='met');const details=el('details');
 details.append(el('summary','Equipment eligibility — '+blocked.length+' unavailable / '+list.length+' checked'));
 details.append(el('p','These items were not simulated: '+blocked.filter(x=>x.status==='unmet').length+' below required levels; '+blocked.filter(x=>x.status==='unverified').length+' unverified. Ownership does not waive skill requirements. Quest/activity unlocks are advisory.'));
 const table=el('table'),head=el('tr');for(const label of ['Item','Status','Required levels / missing information'])head.append(el('th',label));table.append(head);
 for(const r of blocked.sort((a,b)=>a.item.name.localeCompare(b.item.name))){const row=el('tr'),cell=el('td'),a=el('a',itemLabel(r.item));a.href=wikiUrl(r.item.name);a.target='_blank';a.rel='noopener noreferrer';cell.append(a);row.append(cell,el('td',r.status==='unmet'?'Train skills':'Unverified'),el('td',requirementMessage(r)));table.append(row);}details.append(table);report.append(details);
 }
 function showAmmo(rows){if(p.style.type!=='ranged'&&!rows.length)return;report.append(el('h3','Ammunition alternatives — operating expense, not free equipment'));const toggle=el('input');toggle.type='checkbox';const label=el('label');label.append(toggle,document.createTextNode(' Show all ammunition alternatives'));report.append(label);const t=el('table'),h=el('tr');for(const n of ['Ammo','DPS','DPS change','GP/shot','GP/1,000 shots','Extra GP/1,000 shots','DPS gain / 1m extra GP'])h.append(el('th',n));t.append(h);const render=()=>{t.replaceChildren(h);const visible=toggle.checked?rows:rows.filter(r=>r.operatingDelta===null||!rows.some(a=>a!==r&&a.operatingDelta!==null&&a.operatingDelta<=r.operatingDelta&&a.value>=r.value-1e-8&&(a.operatingDelta<r.operatingDelta||a.value>r.value+1e-8)));for(const r of [...visible].sort((a,b)=>(b.score??-Infinity)-(a.score??-Infinity))){const tr=el('tr');const cell=el('td');cell.append(itemControls([r.item]));tr.append(cell);for(const n of [r.value.toFixed(4),r.gain.toFixed(4),...costCells(r.player),r.operatingDelta===null?'Unknown':Math.round(r.operatingDelta).toLocaleString(),r.score===null?'—':r.score.toPrecision(5)])tr.append(el('td',String(n)));t.append(tr);}};toggle.onchange=render;render();report.append(rows.length?t:el('p','No higher-DPS or cheaper compatible ammunition alternatives found.'));}
 async function crossPairs(remaining){
 const pool=candidates.map(([,item])=>item).filter(item=>['head','cape','neck','body','shield','legs','hands','feet','ring'].includes(item.slot)&&item.id!==p.equipment[item.slot]?.id&&!(item.slot==='shield'&&p.equipment.weapon?.isTwoHanded)&&(owned(item)||buy(item)!==null));
 const unique=[...new Map(pool.map(x=>[x.id,x])).values()];let best=null,count=0;
 function cost(item){const old=p.equipment[item.slot];const proceeds=credit&&!owned(item)&&old&&!excluded.has(old.id)&&owned(old)?sale(old):0;return {net:owned(item)?0:proceeds===null?Infinity:buy(item)-proceeds,sale:proceeds>0?old:null};}
 const costs=new Map(unique.map(x=>[x.id,cost(x)]));
 // Probe the actual engine for the next melee max-hit threshold, keeping weapon and style fixed.
 const thresholds=[];
 if(combatKind(p.style)==='Melee')for(const st of optimizerStyles(p.equipment.weapon,load)){
 if(!allowedTypes.includes(st.type))continue;
 try{const q=structuredClone(p);q.style=st;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));const base=q.bonuses.str;const max=createRaidCalc(e,structuredClone(q),structuredClone(m)).getMax();let need=Infinity;
 for(let n=1;n<=32;n++){q.bonuses.str=base+n;if(createRaidCalc(e,structuredClone(q),structuredClone(m)).getMax()>max){need=n;break;}}thresholds.push({type:st.type,need});}catch{}
 }
 const delta=(x,key,group)=>Number(x[group]?.[key]||0)-Number(p.equipment[x.slot]?.[group]?.[key]||0);
 const promising=(x,y)=>combatKind(p.style)!=='Melee'||!thresholds.length||['ranged','magic'].some(t=>delta(x,t,'offensive')+delta(y,t,'offensive')>0)||['ranged_str','magic_str'].some(t=>delta(x,t,'bonuses')+delta(y,t,'bonuses')>0)||thresholds.some(t=>delta(x,'str','bonuses')+delta(y,'str','bonuses')>=t.need||delta(x,t.type,'offensive')+delta(y,t.type,'offensive')>0)||[x,y].some(z=>/void|moon|inquisitor|crystal|obsidian|salve|slayer|dharok|verac|guthan|torag|karil|ahrim/i.test(z.name));
 // Keep a small cost/stat frontier per slot; this is a heuristic, not exhaustive.
 const shortlist=slots.flatMap(slot=>{const group=unique.filter(x=>x.slot===slot&&Number.isFinite(costs.get(x.id).net)&&costs.get(x.id).net<=remaining);const cheap=[...group].sort((a,b)=>costs.get(a.id).net-costs.get(b.id).net).slice(0,4);const metrics=[['bonuses','str'],['bonuses','ranged_str'],['bonuses','magic_str'],...allowedTypes.map(t=>['offensive',t])];const bestStats=metrics.flatMap(([g,k])=>[...group].filter(x=>delta(x,k,g)>0).sort((a,b)=>delta(b,k,g)-delta(a,k,g)||costs.get(a.id).net-costs.get(b.id).net).slice(0,3));return [...new Set([...cheap,...bestStats,...group.filter(owned)])];});
 function consider(items){const net=items.reduce((v,x)=>v+costs.get(x.id).net,0);if(net>remaining)return;const sales=items.map(x=>costs.get(x.id).sale).filter(Boolean);const q=structuredClone(p);for(const x of items)q.equipment[x.slot]=structuredClone(x);
 for(const st of optimizerStyles(q.equipment.weapon,load)){if(!allowedTypes.includes(st.type))continue;try{q.style=st;if(st.type==='ranged'&&e.ammoApplicability(q.equipment.weapon?.id,q.equipment.ammo?.id)===2)continue;Object.assign(q,e.calculateEquipmentBonusesFromGear(q,m));const value=combatDps(q);const gain=value-dps;if(!Number.isFinite(gain)||gain<=1e-8)continue;const score=net<=0?null:gain*1e6/net;if(!best||(net<=0?(best.net>0||gain>best.gain):best.net>0&&score>best.score))best={item:{name:items.map(x=>x.name).join(' + ')},items,sales,slot:items[0].slot,net,score,gain,value,bestStyle:st.name+' / '+st.type,player:structuredClone(q)};}catch{skipped++;}}
 }
 async function progress(){return paintProgress(lastProgress,'Evaluating equipment packages');}
 for(let a=0;a<shortlist.length;a++)for(let b=a+1;b<shortlist.length;b++){const x=shortlist[a],y=shortlist[b];if(x.slot===y.slot||!promising(x,y))continue;consider([x,y]);if(++count%100===0&&!(await progress()))return null;}
 return best;
 }

 if(independent){
  if(budget.value.trim()===''||!Number.isFinite(setupCap)||Number(budget.value)<0)throw Error('Enter a valid non-negative budget');
  let best=null;const byStyle=new Map();let n=0;
  for(const {q,fullStyle} of packages()){
   const r=scorePlayer(q);if(!r)continue;
   const cost=Object.values(r.player.equipment).filter(x=>x&&!owned(x)&&!consumableItem(x)).reduce((sum,x)=>sum+(buy(x)??Infinity),0);
   if(cost<=setupCap){const a={...r,cost,kind:combatKind(r.player.style)};if(!best||a.value>best.value)best=a;if(!byStyle.has(a.kind)||a.value>byStyle.get(a.kind).value)byStyle.set(a.kind,a);}
   if(++n%12===0&&!(await paintProgress(Math.min(98,5+n/Math.max(1,fullSetups.length)*85),'Comparing complete setups')))return;
  }
  if(!active())return;report.replaceChildren(el('h3','Best Setup — owned gear + budget'));if(!best){report.append(el('p','No eligible complete setup found.'));return;}
  const spec=await optimizeSpecPreview(best.player,{score:q=>combatDps(q),price:buy,owned,budget:Math.max(0,setupCap-best.cost),active});if(!active())return;
  showComparison(spec.player,m);report.append(el('p',best.kind+' · '+best.value.toFixed(4)+' DPS before special attacks · '+best.cost.toLocaleString()+' GP in gear purchases'));
  for(const result of [...byStyle.values()].sort((a,b)=>b.value-a.value)){
   const row=el('div');
   const compare=el('button','Compare');
   compare.type='button';
   compare.setAttribute('aria-label','Compare '+result.kind+' setup');
   compare.onclick=()=>{
    load.comparison=comparisonFromPlayer(result===best?spec.player:result.player);
    refreshManualComparison();
   };
   row.append(el('h4',result.kind+' ? '+result.value.toFixed(4)+' DPS ? '+result.cost.toLocaleString()+' GP'),itemControls(Object.values(result.player.equipment).filter(Boolean)),compare);
   report.append(row);
  }
  specResultSummary(spec);return;
 }
 if(sequential){
 const millions=Number(budget.value);const start=Math.round(millions*1000000);if(budget.value.trim()===''||!Number.isFinite(millions)||millions<0||!Number.isSafeInteger(start))throw Error('Enter a valid non-negative budget in millions of GP');let remaining=start;const steps=[];let reason='Safety limit reached (30 upgrades)',lastRows=null;
 // Search hypothetical final configurations without mutating ownership or spending GP.
 let baseline=structuredClone(p); const originalBaseline=structuredClone(p), baselineIds=new Set(Object.values(baseline.equipment).filter(Boolean).map(x=>x.id));
 const signature=q=>JSON.stringify(slots.map(k=>q.equipment[k]?.id??null).concat(dartItem(q)?.id??null,[...(q.gpExtras||[])].sort()));
 let unlockSpent=0; const unlockSteps=[];
 function totalCost(q){if(!validLoadout(q))return Infinity;let cost=unlockSpent+extrasCost(q);const ids=new ItemIdSet(Object.values(q.equipment).filter(Boolean).map(x=>x.id));for(const x of Object.values(q.equipment)){if(!x||owned(x)||consumableItem(x))continue;const v=buy(x);if(v===null)return Infinity;cost+=v;}if(credit)for(const x of Object.values(originalBaseline.equipment)){if(x&&!ids.has(x.id)&&!consumableItem(x)&&!excluded.has(x.id))cost-=sale(x)??0;}return cost;}

 // First evaluate the best untradeable upgrades, including complete Void packages.
 const unlockedSlots=new Set();
 for(let round=0;round<slots.length;round++){
 const rows=await evaluate(false,5+22*round/slots.length,5+22*(round+1)/slots.length,'Evaluating unlocks');if(!rows||token!==generation||!root.isConnected)return;
 const options=[...rows.unknown,...rows.free].map(r=>{const items=r.items.filter(x=>!consumableItem(x));const missing=items.filter(x=>!owned(x));const fee=missing.reduce((n,x)=>n+(gloveCosts[norm(x.name)]||0),0);return {...r,items,missing,fee};}).filter(r=>r.items.length&&r.items.every(x=>unlock(x))&&unlockSpent+r.fee<=start);
 options.sort((a,b)=>b.gain-a.gain||a.fee-b.fee);const r=options[0];if(!r)break;
 for(const x of r.items){unlockedSlots.add(x.slot);inventory.add(x.id);if(recovery(x)>strongest){strongest=recovery(x);devices.unshift(x);}}
 unlockSpent+=r.fee;unlockSteps.push({...r,remaining:start-unlockSpent,spent:unlockSpent});p=r.player;dps=r.value;
 }
 baseline=structuredClone(p);const unlockedDps=dps;
 let best={player:baseline,value:unlockedDps,cost:totalCost(baseline)},beam=[best];const seen=new Set([signature(baseline)]);
 for(let depth=0;depth<12&&beam.length;depth++){
 const next=[];for(const [branch,state] of beam.entries()){p=state.player;dps=state.value;packageDiagnostics.clear();const rows=await evaluate(false,27+51*(depth+branch/beam.length)/12,27+51*(depth+(branch+1)/beam.length)/12,'Optimizing loadouts');if(!rows||token!==generation||!root.isConnected)return;
 for(const r of [...rows.free,...rows.paid]){const cost=totalCost(r.player),key=signature(r.player);if(cost>start||!Number.isFinite(cost)||seen.has(key))continue;seen.add(key);const candidate={player:r.player,value:r.value,cost};next.push(candidate);if(candidate.value>best.value+1e-8||Math.abs(candidate.value-best.value)<1e-8&&cost<best.cost)best=candidate;}}
 // Preserve a high-DPS branch and cheaper alternatives for future budget allocations.
 const selected=[];for(const fraction of [1,.35,.7]){const cap=start*fraction;const pick=next.filter(x=>x.cost<=cap&&!selected.includes(x)).sort((a,b)=>b.value-a.value||a.cost-b.cost)[0];if(pick)selected.push(pick);}beam=selected;if(!(await paintProgress(27+51*(depth+1)/12,'Optimizing loadouts')))return;
 }
 // Final budget redistribution: test cheaper single-slot substitutes, then reinvest.
 for(let pass=0;pass<2;pass++){
 if(!updateProgress(78+7*pass,'Reallocating budget'))return;const anchor=best;const alternatives=[];p=anchor.player;dps=anchor.value;
 for(const [slotIndex,slot] of slots.filter(k=>k!=='ammo').entries()){if(Date.now()-lastYield>=60&&!(await paintProgress(78+7*pass+2*slotIndex/(slots.length-1))))return;const old=p.equipment[slot];if(!old||owned(old)||!(buy(old)>0))continue;
 const pool=candidates.map(([,x])=>x).filter(x=>x.slot===slot&&x.id!==old.id&&!excluded.has(x.id)&&(owned(x)||buy(x)!==null));
 for(const x of pool){for(const q of configurations(x)){const cost=totalCost(q);if(!Number.isFinite(cost)||cost>=anchor.cost||cost>start)continue;const r=scorePlayer(q);if(r)alternatives.push({...r,cost});}}
 }
 const seeds=[];for(const fraction of [.05,.15,.3]){const pick=alternatives.filter(x=>anchor.cost-x.cost>=start*fraction&&!seeds.some(y=>signature(y.player)===signature(x.player))).sort((a,b)=>b.value-a.value||a.cost-b.cost)[0];if(pick)seeds.push(pick);}
 for(const [seedIndex,seed] of seeds.entries()){p=seed.player;dps=seed.value;const rows=await evaluate(false,80+7*pass+5*seedIndex/seeds.length,80+7*pass+5*(seedIndex+1)/seeds.length,'Reallocating budget');if(!rows||token!==generation||!root.isConnected)return;for(const r of [...rows.free,...rows.paid]){const cost=totalCost(r.player);if(cost<=start&&Number.isFinite(cost)&&(r.value>best.value+1e-8||Math.abs(r.value-best.value)<1e-8&&cost<best.cost))best={player:r.player,value:r.value,cost};}}
 if(best===anchor)break;
 }
 // Purchase only target items. Reprice each intermediate configuration from original ownership.
 if(!(await paintProgress(92,'Finalizing purchase path')))return;const target=best.player;
 // Rebuild the unlock route using only items retained in the selected final configuration.
 const retained=new Set(Object.values(target.equipment).filter(Boolean).map(x=>x.id));
 let oldUnlocks=unlockSteps.splice(0);unlockSpent=0;
 const isVoid=x=>/^(elite )?void /i.test(x.name);
 const voidRows=oldUnlocks.filter(r=>r.items.some(x=>isVoid(x)&&retained.has(x.id)));
 if(voidRows.length){const items=[...new Map(voidRows.flatMap(r=>r.items).filter(x=>isVoid(x)&&retained.has(x.id)).map(x=>[x.id,x])).values()];const missing=[...new Map(voidRows.flatMap(r=>r.missing).filter(x=>isVoid(x)&&retained.has(x.id)).map(x=>[x.id,x])).values()];oldUnlocks=oldUnlocks.map(r=>({...r,items:r.items.filter(x=>!isVoid(x)),missing:r.missing.filter(x=>!isVoid(x))}));oldUnlocks.push({items,missing});for(const r of voidRows)for(const x of r.missing)if(isVoid(x)&&!retained.has(x.id))inventory.delete(x.id);}

 p=structuredClone(originalBaseline);dps=initialDps;
 for(const r of oldUnlocks){const items=r.items.filter(x=>retained.has(x.id));for(const x of r.missing)if(!retained.has(x.id))inventory.delete(x.id);if(!items.length)continue;
 const q=structuredClone(p);for(const x of items)q.equipment[x.slot]=structuredClone(x);if(q.equipment.weapon?.isTwoHanded)q.equipment.shield=null;
 const result=scorePlayer(q);if(!result)throw Error('Could not reconstruct retained unlocks');const missing=r.missing.filter(x=>retained.has(x.id));const fee=missing.reduce((n,x)=>n+(gloveCosts[norm(x.name)]||0),0);unlockSpent+=fee;unlockSteps.push({...r,...result,items,missing,fee,gain:result.value-dps});p=result.player;dps=result.value;
 }
 devices.splice(0,devices.length,...suggestedItems.filter(x=>x.slot==='cape'&&!bannedAmmo(x)&&eligible(x)&&!excluded.has(x.id)&&owned(x)&&recovery(x)>0).sort((a,b)=>recovery(b)-recovery(a)));strongest=recovery(devices[0]);
 baseline=structuredClone(p);const retainedUnlockDps=dps;
 let priorCost=totalCost(baseline);remaining=start-priorCost;
 for(let step=0;step<slots.length+2&&signature(p)!==signature(target);step++){
 const changed=slots.filter(k=>p.equipment[k]?.id!==target.equipment[k]?.id||k==='weapon'&&dartItem(p)?.id!==dartItem(target)?.id);for(const kind of ['prayer','heart'])if((p.gpExtras||[]).find(id=>id.startsWith(kind+':'))!==(target.gpExtras||[]).find(id=>id.startsWith(kind+':')))changed.push(kind==='prayer'?'gpPrayer':'gpHeart');const groups=changed.filter(k=>k!=='ammo').map(k=>[k]);groups.push(changed);let choices=[];
 for(const group of groups){const q=structuredClone(p);for(const k of group){if(k==='gpPrayer'||k==='gpHeart'){const prefix=k==='gpPrayer'?'prayer:':'heart:';q.gpExtras=[...(q.gpExtras||[]).filter(id=>!id.startsWith(prefix)),...(target.gpExtras||[]).filter(id=>id.startsWith(prefix))];}else q.equipment[k]=structuredClone(target.equipment[k]);}applyBuffs(q,q.gpExtras||[]);if(group.includes('weapon'))q.equipment.ammo=structuredClone(target.equipment.ammo);if(q.equipment.weapon?.isTwoHanded)q.equipment.shield=null;const result=scorePlayer(q);if(!result)continue;const cost=totalCost(result.player);if(cost>start||!Number.isFinite(cost))continue;const gain=result.value-dps,net=cost-priorCost;if(gain<=1e-8&&group!==changed)continue;const items=slots.filter(k=>result.player.equipment[k]&&result.player.equipment[k].id!==p.equipment[k]?.id).map(k=>result.player.equipment[k]);items.push(...(result.player.gpExtras||[]).filter(id=>!(p.gpExtras||[]).includes(id)).map(auxById));choices.push({...result,items,item:{name:items.map(x=>x.name).join(' + ')||'Final ammunition / equipment adjustment'},gain,net,score:net>0?gain*1e6/net:null,cost});}
 choices.sort((a,b)=>Number(b.net<=0)-Number(a.net<=0)||(a.net<=0&&b.net<=0?b.gain-a.gain:(b.score??-Infinity)-(a.score??-Infinity)));const chosen=choices[0];if(!chosen)throw Error('Could not construct affordable final purchase route');chosen.purchased=chosen.items.filter(x=>!owned(x)&&!consumableItem(x));p=chosen.player;dps=chosen.value;priorCost=chosen.cost;remaining=start-priorCost;steps.push({...chosen,remaining,spent:priorCost});
 }
 if(signature(p)!==signature(target))throw Error('Final purchase route did not reach selected loadout');
 const specResult=await optimizeSpecPreview(p,{score:q=>encounterMetrics(e,q,m,{fast:true,withTtk:false,dpsOnly:true}).dps,price:buy,owned,budget:remaining,active});if(!active())return;p=specResult.player;remaining-=specResult.spent;dps=combatDps(p);
 reason='Best final loadout found by bounded search (12 rounds, up to 3 branches, plus bounded budget redistribution); only final equipment and permanent boosts purchased';packageDiagnostics.clear();lastRows=await evaluate(true,94,99,'Finalizing purchase path');if(!lastRows||!active()||!(await paintProgress(100,'Complete')))return;
 report.replaceChildren(el('h3','Budget-optimized final loadout and purchase path'),metricCards([['Starting DPS',initialDps.toFixed(4)],['Final DPS',dps.toFixed(4)],['Improvement',initialDps>0?((dps/initialDps-1)*100).toFixed(2)+'%':'—'],['Net spent (GP)',(start-remaining).toLocaleString()],['Remaining (GP)',remaining.toLocaleString()]]),el('p',reason+(p.gpSpec?.enabled?'. Special switches searched using remaining budget; expected encounter DPS used for ranking.':'')+'. Ammunition costs excluded from equipment budget; estimates assume strongest owned or recommended Ava device is active and dropped ammo is not collected. Base equipment levels checked; quest and activity unlocks are not verified; resale excludes tax. Assumes credited sales happen before purchases.'));
 const finalEquipmentIds=new ItemIdSet(Object.values(p.equipment).filter(Boolean).map(x=>x.id));if(credit)appendSales(Object.values(originalBaseline.equipment).filter(x=>x&&!finalEquipmentIds.has(x.id)&&!excluded.has(x.id)&&!consumableItem(x)&&sale(x)!==null));
 const t=el('table'),h=el('tr');for(const n of ['Step','Item','Source','Style','DPS','Gain','Net GP','DPS / 1m GP','Cumulative net GP','Remaining GP','Ammo GP/shot','Ammo GP/1,000 shots'])h.append(el('th',n));t.append(h);for(const [i,r] of steps.entries()){const tr=el('tr');tr.append(el('td',String(i+1)));const itemCell=el('td');itemCell.append(itemControls(r.items||[r.item]));const sourceCell=el('td');sourceCell.append(requirements(r.items||[r.item]));tr.append(itemCell,sourceCell);for(const n of [r.bestStyle,r.value.toFixed(4),r.gain.toFixed(4),r.net.toLocaleString(),r.score===null?'Free / net credit':r.score.toPrecision(5),r.spent.toLocaleString(),r.remaining.toLocaleString(),...costCells(r.player)])tr.append(el('td',String(n)));t.append(tr);}const ut=el('table'),uh=el('tr');for(const n of ['Unlock / owned upgrade','Source','DPS gain','Fixed GP cost','Status'])uh.append(el('th',n));ut.append(uh);for(const r of unlockSteps){const tr=el('tr');const itemCell=el('td'),reqCell=el('td');itemCell.append(itemControls(r.items));reqCell.append(requirements(r.items));tr.append(itemCell,reqCell);for(const n of [r.gain.toFixed(4),r.fee.toLocaleString(),r.missing.length?'Requires unlock: '+r.missing.map(x=>x.name).join(', '):'Already owned'])tr.append(el('td',String(n)));ut.append(tr);}report.append(el('h3','Priority untradeable upgrades'),el('p',`Before unlocks: ${initialDps.toFixed(4)} DPS; after priority upgrades: ${retainedUnlockDps.toFixed(4)} DPS. Fixed unlock costs: ${unlockSpent.toLocaleString()} GP. Final route assumes these unlocks are completed.`),unlockSteps.length?ut:el('p','No improving eligible untradeable upgrades found.'),el('h3','Final equipment & permanent upgrades'),t);if(mode.value==='Ranged')report.append(el('h3','Starting ammunition optimization'),el('p',`${startingAmmo} → ${optimizedAmmo} | DPS ${originalDps.toFixed(4)} → ${initialDps.toFixed(4)} | GP/shot ${initialAmmoCosts[0]} | GP/1,000 shots ${initialAmmoCosts[1]}. Operating costs are separate.`));const advanced=el('details');advanced.append(el('summary','Advanced diagnostics'),el('h3','Equipment package diagnostics (final loadout)')); for(const [name,r] of packageDiagnostics)advanced.append(el('p',name+' — '+(typeof r==='string'?r:`DPS ${Number.isFinite(r.value)?r.value.toFixed(4):'unavailable'}; gain ${Number.isFinite(r.gain)?r.gain.toFixed(4):'—'}; ${r.missing.length?'Missing price/unlock: '+r.missing.join(', '):'Gross additional purchase cost '+Math.round(r.gross).toLocaleString()+' GP (before resale)'}`)));if(mode.value==='Ranged'){const [shot,thousand]=costCells(p);report.append(el('h3','Final ammunition costs'),el('p',`Weapon: ${p.equipment.weapon?.name||'None'} | Ammo: ${(dartItem(p)||p.equipment.ammo)?.name||'None'} | Recovery device: ${devices[0]?.name||'None'} | GP/shot: ${shot} | GP/1,000 shots: ${thousand}`));}report.append(el('h3','Simulated final equipment'));if(p.gpExtras?.length)report.append(el('p','Permanent upgrades included: '+p.gpExtras.map(id=>auxById(id).name).join(', ')));const finalGrid=make('div','gp-final');report.append(finalGrid);for(const slot of slots){const row=make('div','gp-final-card');row.append(make('div','gp-slot-title',slotNames[slot]));if(p.equipment[slot])row.append(itemControls([p.equipment[slot],slot==='weapon'?dartItem(p):null]));else row.append(el('span','None'));finalGrid.append(row);}
 advanced.append(el('h3','Potential temporary purchases'));const finalIds=new Set(Object.values(p.equipment).filter(Boolean).map(x=>x.id));if(dartItem(p))finalIds.add(dartItem(p).id);for(const id of p.gpExtras||[])finalIds.add(id);const temporary=steps.flatMap(r=>(r.purchased||[]).filter(x=>!finalIds.has(x.id)&&!(x.slot==='ammo'&&/arrow|bolt|dart/i.test(x.name))&&!/^(Rune|Amethyst|Dragon|Adamant) dart$/i.test(x.name)&&!included.has(x.id)&&!context.gear?.[x.name]&&buy(x)!==null));if(!temporary.length)advanced.append(el('p','No potential temporary purchases identified.'));else for(const x of new Map(temporary.map(x=>[x.id,x])).values())advanced.append(el('p',x.name+' — replaced before the final loadout; review whether this intermediate purchase is worthwhile.'));
 advanced.append(el('h3','Empty-slot diagnostics'));for(const slot of slots.filter(x=>!p.equipment[x])){const options=candidates.filter(([,x])=>x.slot===slot);const missing=(lastRows?.unknown||[]).filter(r=>(r.slot===slot||r.items?.some(x=>x.slot===slot))).sort((a,b)=>b.gain-a.gain);let message=slot==='ammo'?'No ammunition equipped; may not be required by this weapon.':slot==='shield'&&p.equipment.weapon?.isTwoHanded?'Occupied by two-handed weapon.':missing.length?'Unpriced DPS improvements: '+missing.slice(0,5).map(r=>r.item.name+' (+'+r.gain.toFixed(4)+' DPS)').join(', '):'No affordable positive single-item or shortlisted breakpoint pair improvement found; '+options.length+' catalogue entries.';advanced.append(el('p',slot+': '+message));}
 specResultSummary(specResult);showComparison(p,m);showAmmo(lastRows?.ammunition||[]);showEligibility();report.append(advanced);report.append(el('h3','Unpriced / unlock opportunities (not assumed free)'));for(const r of (lastRows?.unknown||[]).sort((a,b)=>b.gain-a.gain).slice(0,25)){const row=el('div');const items=r.items||[r.item];row.append(itemControls(items),el('span',' +'+r.gain.toFixed(4)+' DPS; '),requirements(items));if(items.some(x=>!owned(x)&&buy(x)===null&&!consumableItem(x)&&!unlock(x)))row.append(el('span',' Price needs verification'));report.append(row);};return;
 }
 const result=await evaluate();if(!result||!active()||!(await paintProgress(100,'Complete')))return;const {free,paid,unknown,ammunition}=result;const cap=Math.max(0,Number(budget.value)||0)*1e6;const alternatives=[...free,...paid].filter(r=>r.fullStyle&&r.net<=cap).sort((a,b)=>b.value-a.value);const baseRecommendation=[...free].sort((a,b)=>b.gain-a.gain)[0]||paid.find(r=>r.net<=cap);const recommended=alternatives[0]&&alternatives[0].value>(baseRecommendation?.value??dps)&&alternatives[0].fullStyle!==combatKind(p.style)?alternatives[0]:baseRecommendation;const specOnly=await optimizeSpecPreview(p,{score:q=>encounterMetrics(e,q,m,{fast:true,withTtk:false,dpsOnly:true}).dps,price:buy,owned,budget:cap,active,rounds:1});if(!active())return;const specRank=specOnly.changes[0]?.rank??-Infinity,gearRank=recommended?(recommended.net<=0?1e6+recommended.gain:recommended.score):-Infinity;const pickSpec=!recommended?.fullStyle&&specRank>gearRank;const specResult=pickSpec?specOnly:await optimizeSpecPreview(recommended?.player||p,{score:q=>encounterMetrics(e,q,m,{fast:true,withTtk:false,dpsOnly:true}).dps,price:buy,owned,budget:Math.max(0,cap-Math.max(0,recommended?.net||0)),active});if(!active())return;showComparison(specResult.player,m);report.replaceChildren(el('p',`Optimized baseline: ${dps.toFixed(4)} DPS. Compared ${tested} configurations; ${skipped} calculation errors. Prices older than 24 hours excluded. Curated raid-PvM catalogue (${candidates.length} entries). Base equipment levels checked; quest and activity unlocks are advisory.`));
 function table(title,rows){report.append(el('h3',title));if(!rows.length){report.append(el('p','None found'));return}const t=el('table');const h=el('tr');for(const n of ['Item','Source','Slot','Best attack style','New DPS','DPS gain','Net GP','DPS / 1m GP','Ammo GP/shot','Ammo GP/1,000 shots'])h.append(el('th',n));t.append(h);for(const r of rows.slice(0,50)){const tr=el('tr');const cell=el('td');cell.append(itemControls(r.items||[r.item]));if(r.net!==null&&r.sales?.length){const saleBox=saleControls(r.sales);if(saleBox.children.length)cell.append(saleBox)}const sourceCell=el('td');sourceCell.append(requirements(r.items||[r.item]));tr.append(cell,sourceCell);for(const n of [r.slot,r.bestStyle,r.value.toFixed(4),r.gain.toFixed(4),r.net===null?'—':r.net.toLocaleString(),r.score===null?'—':Number(r.score.toPrecision(5)).toString(),...costCells(r.player)])tr.append(el('td',n));t.append(tr)}report.append(t);if(rows.length>50)report.append(el('p',`Showing 50 of ${rows.length}`));}
 specResultSummary(specResult);table('Complete combat-style alternatives within budget',combatModes.map(k=>alternatives.find(r=>r.fullStyle===k)).filter(Boolean));table('Owned / non-positive net cost improvements',free);table('Purchasable upgrades — DPS per million GP',paid);table('Unpriced or unverified upgrades (not ranked)',unknown);showAmmo(ammunition);showEligibility();
 }catch(err){if(token===generation)report.textContent='Upgrade scan failed: '+err.message}finally{if(token===generation){bestSetup.disabled=false;scan.disabled=route.disabled=!current;raidBest.disabled=raidRoute.disabled=false}}
 }
 if(typeof MutationObserver!=='undefined'){const observer=new MutationObserver(()=>{for(const table of report.querySelectorAll('table')){if(table.parentElement?.classList.contains('gp-table-scroll'))continue;const wrap=make('div','gp-table-scroll');table.parentElement.insertBefore(wrap,table);wrap.append(table)}});observer.observe(report,{childList:true,subtree:true});}
 function restoreRaidActions(){
  raidBest.disabled=raidRoute.disabled=false;
  scan.disabled=route.disabled=!current;
  const target=monsters[Number(boss.value)];
  bestSetup.disabled=!target||!!target.gpUnavailable;
 }
 async function runRaidUpgrade(independent=false){
  if(raid==='none')return;
  const millions=Number(budget.value),cap=Math.round(millions*1e6);const {switchLimit,reserved}=syncRaidInventory();
  if(budget.value.trim()===''||!Number.isSafeInteger(cap)||cap<0){report.textContent='Enter a valid non-negative budget.';return}
  lastSuggestionRun='raid';renderedRaidResult=null;if(!independent)delete load.comparison;persistBudget();clearComparison();const token=++generation;raidBest.disabled=raidRoute.disabled=bestSetup.disabled=scan.disabled=route.disabled=true;
  const status=el('p','Preparing raid loadouts…'),bar=el('progress');bar.max=100;bar.value=0;bar.setAttribute('aria-label','Raid search progress');const cancel=el('button','Cancel');cancel.type='button';cancel.onclick=()=>{if(raidJob){raidJob.cancel();raidJob=null}generation++;report.textContent='Raid optimization cancelled.';restoreRaidActions()};report.replaceChildren(status,bar,cancel);
  const active=()=>generation===token&&panel.isConnected;
  let lastPaint=0;const progress=async(f,label)=>{if(!active())return false;const now=performance.now();if(now-lastPaint>=(context.gpWorker?80:14)||f>=1||lastPaint===0){lastPaint=now;bar.value=Math.min(100,Math.floor(f*100));status.textContent=label;if(!context.gpWorker)await new Promise(r=>setTimeout(r,0));}return active()};
  if(typeof Worker==='function'&&!context.gpWorker){try{
   const snapshot=localStorage.getItem(key);const worker=new Worker(new URL('./gear-planner-worker.mjs',import.meta.url),{type:'module'});
   status.textContent='Searching in background…';
   const answer=await new Promise((resolve,reject)=>{
    const job={cancel:()=>{worker.terminate();resolve(null)}};
    raidJob=job;
    worker.onmessage=({data})=>{
     if(data.progress!=null){if(active())bar.value=data.progress;else job.cancel();return}
     worker.terminate();
     resolve(data);
    };
    worker.onerror=err=>{worker.terminate();reject(Error(err.message||'Worker unavailable'))};
    worker.postMessage({state:snapshot,context:{levels:context.levels,gear:context.gear,raid:context.raid},raid,independent});
   });
   if(!answer||!active())return;
   raidJob=null;
   if(answer.initializationError)throw Error(answer.initializationError);
   if(answer.error){
    report.textContent=answer.error;
   }else{
    raidSaved.upgradeResult=answer.result;
    persistState();
    renderRaidResult(answer.result);
    if(!load.comparison)restoreComparison();
   }
   restoreRaidActions();
   return;
  }catch(err){raidJob=null;if(!active())return;status.textContent='Background search unavailable; continuing cooperatively…';}}
  try{
   let ids=[],players=[];const invalid=[];const blankData={spell:'auto',spellbook:'standard',thrall:!!load.thrall};
   const blank=independent?playerForSavedLoadout(activeId,blankData).player:null;
   if(independent){if(!blank)throw Error('Could not create a fresh setup');ids=['best-setup-1'];players=[blank];}
   else for(const id of Object.keys(loadoutMeta)){const r=playerForSavedLoadout(id);if(r.player){ids.push(id);players.push(r.player)}else invalid.push(loadoutMeta[id].name+': '+r.error)}
   if(!players.length)throw Error('Equip at least one valid combat loadout before optimizing the raid.');
   for(const p of players)p.gpSpec={enabled:false};
   // Avoid overweighting variants of the same encounter. Allow explicit
   // fight selection for optional rooms and alternate phases.
   const chosenTargets=monsters.filter((m,i)=>!m.gpUnavailable&&raidFightChecks[i]?.checked);
   if(!chosenTargets.length)throw Error('Select at least one encounter for the raid upgrade path.');
   const targets=chosenTargets.flatMap(base=>raidRecommendationPhases(base).map(phase=>{
    const target=targetFor(base,targetKey(base)===specEncounterKey()?load.reductions:undefined,phase.mechanics);
    return {...target,gpLabel:phase.label,gpRecommendationStyles:phase.styles,gpHpFraction:phase.hpFraction,
     gpTimeWeight:raidSaved.fightWeights?.[targetKey(base)]??1};
   }));
   const hp=targets.map(t=>Math.max(1,(Number(t.inputs?.monsterCurrentHp)||Number(t.skills?.hp)||1)-(Number(t.gpStopHp)||0))*t.gpHpFraction);
   const mean=hp.reduce((a,b)=>a+b,0)/hp.length;
   const weights=targets.map((t,i)=>hp[i]*(weightMode.value==='hp'?hp[i]/mean:1)*t.gpTimeWeight);
   const base='https://prices.runescape.wiki/api/v1/osrs/';
   const rs=await Promise.all(['latest','mapping'].map(x=>fetch(base+x,{cache:'no-store'})));if(rs.some(x=>!x.ok))throw Error('Wiki GE prices unavailable.');
   const [latest,mapping]=await Promise.all(rs.map(r=>r.json()));if(!(await progress(.01,'Preparing candidate equipment')))return;
   const resolvePrice=priceResolver(mapping,latest.data),named=n=>{const x=mapping.find(x=>norm(x.name)===norm(n));return x?resolvePrice(x):null};
   const ownedIds=new ItemIdSet([...included,...(independent?[]:players.flatMap(p=>Object.values(p.equipment).filter(Boolean).map(x=>x.id)))]);
   if(!independent)for(const data of Object.values(loadouts))for(const slot of specSlots){const x=data[slot]==null||data[slot]===''?null:e.equipment[Number(data[slot])];if(x)ownedIds.add(x.id)}
   const owned=x=>ownedIds.has(x.id)||!!context.gear?.[x.name]&&!soldIds.has(x.id);
   const priceCache=new Map();const price=x=>{if(priceCache.has(x.id))return priceCache.get(x.id);const value=uncachedPrice(x);priceCache.set(x.id,value);return value};const uncachedPrice=x=>{if(owned(x))return 0;if(norm(x.name)==='ancient sceptre')return named('Ancient staff');if(x.id==='heart:saturated'){const ess=named('Ancient essence'),h=ownedIds.has('heart:imbued')?0:named('Imbued heart');return ess===null||h===null?null:h+150000*ess}
    if(auxById(x.id))return named(x.name);
    if(norm(x.name)==='dawnbringer')return raid==='tob'?0:null;
    const fee=gloveCosts[norm(x.name)];if(fee!=null)return fee;
    // Reward capes and defenders can be suggested as conditional unlocks.
    if(unlock(x)&&(!independent||x.slot==='cape'||/^(?:rune|dragon) defender$/.test(norm(x.name))))return 0;return resolvePrice(x);
   };
   const inventoryLimit=switchLimit;
   const costOf=portfolio=>{
    const inventory=raidInventorySlots(portfolio,x=>canonicalId(x.id));
    if(inventory>inventoryLimit)return {cost:Infinity,inventory};
    return {...raidPortfolioCost(portfolio,{owned,price,canonical:x=>canonicalId(x.id),consumable:consumableItem,extraItem:auxById}),inventory};
   };
   if(!Number.isFinite(costOf(players).cost))throw Error('Starting loadouts exceed the gear-switch limit. Adjust the loadouts, switch limit, or reserved slots.');
   const pool=suggestedItems.filter(x=>{
    if(norm(x.name)==='rondache'||!eligible(x)||excluded.has(x.id))return false;
    if(consumableItem(x)||owned(x))return true;
    return (raidEligible(x)||independent&&depth.value==='all')&&price(x)!==null&&price(x)<=cap;
   });
   const isEligibleGear=eligible;const ammoOptions=new Map();const ammoFor=w=>{const id=w?.id;if(!ammoOptions.has(id))ammoOptions.set(id,ammos.filter(x=>e.ammoApplicability(id,x.id)===0).sort((a,b)=>(b.bonuses?.ranged_str||0)-(a.bonuses?.ranged_str||0)));return ammoOptions.get(id)};const ammos=pool.filter(x=>x.slot==='ammo'&&!bannedAmmo(x)),darts=pool.filter(x=>/^(Adamant|Rune|Amethyst|Dragon) dart$/i.test(x.name));
   const gearValue=(x,kind,type)=>{const b=x.bonuses||{},o=x.offensive||{};return kind==='Melee'?(b.str||0)*3+(type?(o[type]||0):Math.max(o.stab||0,o.slash||0,o.crush||0)):kind==='Ranged'?(b.ranged_str||0)*3+(o.ranged||0):((b.magic_str||0)*4+(o.magic||0));};
   function supportsRaidStyle(item,style,weapon){
    if(item.slot==='weapon')return true;
    const kind=combatKind(style),n=norm(item.name),b=item.bonuses||{};
    if(item.slot==='ammo')return item.bonuses?.prayer>0||style.type==='ranged'&&e.ammoApplicability(weapon?.id,item.id)===0;
    if(/^(?:elite )?void knight (?:top|robe|gloves)$/.test(n))return true;
    const strength=kind==='Melee'?b.str:kind==='Ranged'?b.ranged_str:b.magic_str;
    return strength>0||item.offensive?.[style.type]>0||kind==='Ranged'&&/ava.s |quiver/.test(n)||kind==='Magic'&&/^(?:tome of |elemental amulet|amulet of (?:air|water|earth|fire))/.test(n);
   }
   function gearQuality(p){
    const kind=combatKind(p.style);
    return Object.values(p.equipment).filter(Boolean).reduce((sum,item)=>sum+gearValue(item,kind,p.style.type),0);
   }
   const sharedShortlist=combatModes.flatMap(kind=>{const types=kind==='Melee'?['stab','slash','crush']:kind==='Ranged'?['ranged']:['magic'];
    return slots.filter(s=>s!=='ammo').flatMap(slot=>{
     const group=pool.filter(x=>x.slot===slot&&(slot!=='weapon'||(e.getCombatStylesForCategory(x.category)||[]).some(st=>types.includes(st.type)))&&(slot==='weapon'||gearValue(x,kind)>0||/void|crystal|moon|salve|inquisitor/i.test(x.name)));
     const cost=x=>price(x)??Infinity;
     const v=x=>gearValue(x,kind)/(slot==='weapon'?Math.max(2,x.speed||4):1);
     const top=[...group].sort((a,b)=>v(b)-v(a)).slice(0,(slot==='weapon'?20:6)*(depth.value==='deep'?3:1));
     const value=[...group].sort((a,b)=>v(b)/Math.max(.05,(cost(b)||0)/1e6)-v(a)/Math.max(.05,(cost(a)||0)/1e6)).slice(0,(slot==='weapon'?12:4)*(depth.value==='deep'?3:1));
     const tiers=[.05,.25,1].flatMap(f=>group.filter(x=>cost(x)<=cap*f).sort((a,b)=>v(b)-v(a)).slice(0,3));
     const signature=slot==='weapon'?group.filter(x=>/fang|scythe|twisted bow|dragon hunter|blowpipe|faerdhinen|atlatl|zaryte|dawnbringer|pickaxe|keris|demonbane|arclight|emberlight|scorching bow|purging staff|twinflame|harmonised|eye of ayak|zorya/i.test(x.name)):group.filter(x=>/salve amulet|tome of|void|crystal|moon|dragon defender|inquisitor/i.test(x.name));
     return depth.value==='all'?group:[...new Map([...top,...value,...tiers,...signature,...group.filter(owned)].map(x=>[x.id,x])).values()];
    });
   });const shortlists=players.map(()=>sharedShortlist);const complete=players.map(p=>independent?[...new Map([0,.25,.5,1].flatMap(f=>stylePackages(pool,p.equipment,x=>owned(x)?0:price(x),cap*f)).map(t=>[Object.values(t.gear).map(x=>x?.id).join(','),t])).values()]:stylePackages(pool,p.equipment,x=>owned(x)?0:price(x),cap));
   const rangedNecks=pool.filter(x=>x.slot==='neck'&&gearValue(x,'Ranged')>0).sort((a,b)=>gearValue(b,'Ranged')-gearValue(a,'Ranged')||price(a)-price(b));
   const rangedWeapons=[...new Map(sharedShortlist.filter(x=>x.slot==='weapon'&&(e.getCombatStylesForCategory(x.category)||[]).some(st=>st.type==='ranged')).map(x=>[x.id,x])).values()];
   const find=n=>pool.find(x=>norm(x.name)===n||norm(x.name)===n.replace(/^elite void (top|robe)$/,'elite void knight $1'));
   function* moves(p,i,portfolio,full=true,refining=false,paired=false){
    const kind=combatKind(p.style),types=kind==='Melee'?['stab','slash','crush']:kind==='Ranged'?['ranged']:['magic'];
    const data=independent?blankData:loadouts[ids[i]], gear=refining?pool.filter(x=>x.slot!=='ammo'&&(!consumableItem(x))):shortlists[i]||sharedShortlist;
    const candidates=[...new Map([...gear,...(kind==='Ranged'?ammoFor(p.equipment.weapon).filter((x,j)=>j<2||/ruby|diamond/i.test(x.name)&&/\(e\)$/.test(x.name)):[]),...portfolio.flatMap(q=>Object.values(q.equipment)).filter(x=>x&&!excluded.has(x.id)&&eligible(x))].map(x=>[x.id,x])).values()];
    function* configure(items,replacement=null){
     const q={...p,equipment:{...(replacement||p.equipment)}};for(const x of items)q.equipment[x.slot]=x;
     if(q.equipment.weapon?.isTwoHanded)q.equipment.shield=null;
     const w=q.equipment.weapon,styles=optimizerStyles(w,data);
     if(!styles.length)return;
     let options=[q];if(items.some(x=>x.slot==='weapon')&&!styles.some(st=>st.type==='ranged'))q.equipment.ammo=null;
     if(items.some(x=>x.slot==='weapon'||x.slot==='ammo')&&styles.some(st=>st.type==='ranged')){
      if(/blowpipe/i.test(w?.name||''))options=darts.map(d=>{const r={...q,equipment:{...q.equipment}};r.equipment.ammo=null;r.equipment.weapon={...w,itemVars:{...w.itemVars,blowpipeDartId:d.id}};return r});
       else{const a=ammoFor(w),best=items.some(x=>x.slot==='ammo')?[q.equipment.ammo]:[...new Map([...a.slice(0,2),...a.filter(x=>/ruby|diamond/i.test(x.name)&&/\(e\)$/.test(x.name))].map(x=>[x.id,x])).values()];options=(best.length?best:[null]).map(ammo=>({...q,equipment:{...q.equipment,ammo}}));}
     }
     for(const r of options){
      const dart=/blowpipe/i.test(r.equipment.weapon?.name||'')?e.equipment.find(x=>x.id===r.equipment.weapon?.itemVars?.blowpipeDartId):null;
      if(/blowpipe/i.test(r.equipment.weapon?.name||'')&&!dart||Object.values(r.equipment).some(x=>x&&!isEligibleGear(x))||dart&&!isEligibleGear(dart))continue;
      for(const st of styles){
       if(st.type==='ranged'&&e.ammoApplicability(w?.id,r.equipment.ammo?.id)===2)continue;
       if(st.type==='magic'&&isPowered(w)&&/cast/i.test(st.stance||'')&&r.gpMagic?.selection==='auto')continue;
       if(independent&&!replacement&&items.some(item=>!supportsRaidStyle(item,st,w)))continue;
       const equipment={...r.equipment};
       if(independent)for(const slot of slots){if(equipment[slot]&&!supportsRaidStyle(equipment[slot],st,w))equipment[slot]=null;}
       const candidate={...r,equipment,buffs:structuredClone(r.buffs),boosts:{...r.boosts},style:st};optimizerBuffs(candidate,data,independent);yield candidate;
      }
     }
    }
    if(paired){
     for(const weapon of rangedWeapons){
      if(weapon.id===p.equipment.weapon?.id)continue;
      // An expensive necklace can block an affordable weapon upgrade.
      const left=cap-price(weapon);
      const necks=new Set([1,.5,.15].flatMap(f=>rangedNecks.filter(neck=>price(neck)<=left*f).slice(0,2)));
      for(const neck of necks)yield*configure([weapon,neck]);
     }
     return;
    }
    for(const item of candidates){if(item.id===p.equipment[item.slot]?.id&&item.slot!=='weapon'||item.slot==='shield'&&p.equipment.weapon?.isTwoHanded)continue;yield*configure([item]);}
    if(full)for(const {gear} of (complete[i]||complete[0]))yield*configure(Object.values(gear).filter(Boolean),gear);
    const packages=['melee','ranger','mage'].flatMap(helm=>[['void '+helm+' helm','elite void top','elite void robe','void knight gloves'],['void '+helm+' helm','void knight top','void knight robe','void knight gloves']]);
    for(const w of ['bow of faerdhinen','crystal bow'])packages.push([w,'crystal helm','crystal body','crystal legs']);
    packages.push(['dual macuahuitl','blood moon helm','blood moon chestplate','blood moon tassets'],["inquisitor's mace","inquisitor's great helm","inquisitor's hauberk","inquisitor's plateskirt"]);
    packages.push(['blue moon spear','blue moon helm','blue moon chestplate','blue moon tassets'],["ahrim's staff","ahrim's hood","ahrim's robetop","ahrim's robeskirt"]);
    if(full)for(const names of packages){const items=names.map(find);if(items.every(Boolean))yield*configure(items)}
    for(const x of auxiliaryItems){
     if(excluded.has(x.id)||price(x)===null||p.gpExtras?.includes(x.id)||x.unlockKey&&(unlocks[x.unlockKey]||Array.isArray(data.manualPrayers)||!prayerAvailable(x.prayerId,levels,{...unlocks,[x.unlockKey]:true}))||!x.unlockKey&&Array.isArray(data.manualPotions))continue;
     const q=structuredClone(p);q.gpExtras=[...(q.gpExtras||[]).filter(id=>x.unlockKey||!id.startsWith('heart:')),x.id];applyBuffs(q,q.gpExtras,data,kind);yield q;
    }
   }
   function* sharedMoves(portfolio){
    if(portfolio.length<2)return;
    for(const item of pool){
     if(!['head','cape','neck','body','shield','legs','hands','feet','ring'].includes(item.slot))continue;
     const compatible=portfolio.filter(p=>!(item.slot==='shield'&&p.equipment.weapon?.isTwoHanded)&&supportsRaidStyle(item,p.style,p.equipment.weapon));
     if(compatible.length<2)continue;
     yield portfolio.map(p=>compatible.includes(p)&&p.equipment[item.slot]?.id!==item.id?{...p,equipment:{...p.equipment,[item.slot]:item}}:p);
    }
   }
   function* pairedMoves(portfolio){
    for(const [i,p] of portfolio.entries()){
     if(p.style.type!=='ranged')continue;
     for(const q of moves(p,i,portfolio,false,false,true))yield portfolio.map((player,j)=>i===j?q:player);
    }
   }
   function evaluate(p,target,i,special=false){
    if(!isRaidRecommendationStyleAllowed(target,p.style.type)||!isStyleAllowed(target,p.style.type)||norm(p.equipment.weapon?.name)==='dawnbringer'&&!(/verzik vitur/i.test(target.name)&&/phase 1/i.test(target.version)))return 0;
    const q=structuredClone(p),spellScore={};Object.assign(q,e.calculateEquipmentBonusesFromGear(q,target));if(!resolveMagic(e,q,target,q.gpMagic,spellScore))return 0;
    const proposal=q.gpSpec;
    const data=independent?blankData:loadouts[ids[i]]||{};
    attachSpec(q,{...data,specEnabled:false},target.gpTargetKey||targetKey(target));
    if(special){
     q.gpSpec={...q.gpSpec,...proposal};
     const metrics=encounterMetrics(e,q,target,{fast:true,withTtk:false,dpsOnly:true});
     return (proposal.shield?metrics.spec?.rondacheUses:metrics.spec?.weaponUses)>0?metrics.dps:0;
    }
    if(!q.gpSpec?.enabled&&!Object.values(target.inputs?.defenceReductions||{}).some(Boolean)){const dps=spellScore.dps??createRaidCalc(e,q,structuredClone(target)).getDps();return dps+thrallDps(q,target)}return encounterMetrics(e,q,target,{fast:true,withTtk:false,dpsOnly:true}).dps;
   }
   const result=independent?await optimizeRaidBest({seed:blank,targets,evaluate,moves,sharedMoves,pairedMoves,qualityOf:gearQuality,costOf,budget:cap,maxSwitches:switchLimit,weights,depth:depth.value,progress:(f,label)=>progress(.02+.98*f,label)}):await optimizeRaid({players,targets,evaluate,moves,costOf,budget:cap,weights,combine:depth.value!=='normal',rounds:depth.value==='normal'?Math.min(14,Math.max(6,ids.length*4)):30,progress:(f,label)=>progress(.02+.98*f,label)});
   if(independent&&result){ids=result.players.map((_,i)=>'best-setup-'+(i+1));players=result.players.map(()=>structuredClone(blank));}
   if(!result||!active())return;
   const specialGains=new Map();
   const assignments=raidPhaseAssignments(result.vectors,result.best);
   for(const [i,p] of result.players.entries()){
    const phases=targets.map((target,j)=>({target,j})).filter(({j})=>assignments[j]===i);
    if(!phases.length)continue;
    const portfolio=q=>result.players.map((player,j)=>j===i?q:player);
    const relevantWork=phases.map(({j})=>weights[j]);
    const sustained=phases.map(({j})=>result.vectors[i][j]);
    const baseline=raidCombatSeconds(sustained,relevantWork);
    const shieldless={...p,equipment:{...p.equipment,shield:null}};
    const shieldlessDps=phases.map(({target})=>evaluate(shieldless,target,i));
    let rawShieldGain=0;
    if(!p.equipment.weapon?.isTwoHanded){
     for(const shield of pool.filter(x=>x.slot==='shield')){
      const q={...p,equipment:{...p.equipment,shield}};
      if(costOf(portfolio(q)).cost>cap)continue;
      const dps=phases.map(({target},j)=>Math.max(shieldlessDps[j],evaluate(q,target,i)));
      if(dps.some((d,j)=>d>0&&!(shieldlessDps[j]>0))){rawShieldGain=Infinity;break;}
      rawShieldGain=Math.max(rawShieldGain,raidCombatSeconds(shieldlessDps,relevantWork)-raidCombatSeconds(dps,relevantWork));
     }
    }
    const seed={...p,gpSpec:{singleSpecial:true}};
    let winner=null,checked=0;
    const proposals=specProposals(seed,w=>/blowpipe/i.test(w.name)
     ?[null,...darts.slice().sort((a,b)=>(b.bonuses?.ranged_str||0)-(a.bonuses?.ranged_str||0)).slice(0,1)]
     :(e.getCombatStylesForCategory(w.category)||[]).some(style=>style.type==='ranged')
      ?ammoFor(w).filter((x,j)=>j<2||/ruby|diamond/i.test(x.name)&&/\(e\)$/.test(x.name)):[]);
    for(const q of proposals){
     if(++checked%12===0&&!(await progress(.99,'Comparing special attacks · setup '+(i+1))))return;
     const cost=costOf(portfolio(q));if(cost.cost>cap)continue;
     const dps=phases.map(({target},j)=>Math.max(sustained[j],evaluate(q,target,i,true)));
     const gain=baseline-raidCombatSeconds(dps,relevantWork);
     if(gain<=1e-6||q.gpSpec.shield&&gain<=rawShieldGain+1e-6)continue;
     if(!winner||gain>winner.gain+1e-6||Math.abs(gain-winner.gain)<=1e-6&&cost.cost<winner.cost.cost)winner={q,gain,cost};
    }
    if(winner){
     result.players[i]=winner.q;Object.assign(result,winner.cost);
     const special=winner.q.gpSpec.weapon||winner.q.gpSpec.shield,id=canonicalId(special.id);
     specialGains.set(id,(specialGains.get(id)||0)+winner.gain);
    }
   }
   const ranked=[],rankItems=new Map(result.acquisitions);
   for(const [i,p] of result.players.entries())for(const slot of [...slots,...specSlots]){const x=previewItem(p,slot);if(x&&x.id!==previewItem(players[i],slot)?.id&&!consumableItem(x)&&!rankItems.has(canonicalId(x.id)))rankItems.set(canonicalId(x.id),{item:x,cost:0})}
   for(const {item,cost} of rankItems.values()){
    const vs=result.players.map((player,i)=>{const q=structuredClone(player);let changed=false;for(const slot of slots){if(q.equipment[slot]&&canonicalId(q.equipment[slot].id)===canonicalId(item.id)){q.equipment[slot]=players[i].equipment[slot];changed=true;}}for(const slot of ['weapon','shield','ammo'])if(q.gpSpec?.[slot]&&canonicalId(q.gpSpec[slot].id)===canonicalId(item.id)){q.gpSpec[slot]=players[i].gpSpec?.[slot];changed=true}if(q.gpExtras?.includes(item.id)){q.gpExtras=q.gpExtras.filter(id=>id!==item.id);changed=true}if(!changed)return result.vectors[i];if(q.equipment.weapon?.isTwoHanded)q.equipment.shield=null;if(q.equipment.weapon?.id!==player.equipment.weapon?.id)q.style=players[i].style;optimizerBuffs(q,independent?blankData:loadouts[ids[i]],independent);return targets.map(t=>{try{return evaluate(q,t,i)}catch{return 0}})});
    const without=bestRaidVector(vs);
    const coverage=result.best.filter((d,j)=>d>0&&!(without[j]>0)).length;
    const gain=Math.max(0,raidCombatSeconds(without,weights)-raidCombatSeconds(result.best,weights.map((work,j)=>without[j]>0?work:0)))+(specialGains.get(canonicalId(item.id))||0);
    ranked.push({item,cost,gain,coverage,rank:cost?gain*1e6/cost:1e6+gain});
   }
   ranked.sort((a,b)=>b.coverage-a.coverage||b.rank-a.rank||b.gain-a.gain);
   const ammoPrices=Object.fromEntries(ammos.concat(darts).map(x=>[x.id,resolvePrice(x)])),ownedRecovery=e.equipment.filter(owned).map(x=>/assembler/i.test(x?.name||'')?.8:/accumulator/i.test(x?.name||'')?.72:/attractor/i.test(x?.name||'')?.6:0).filter(Boolean);
   raidSaved.upgradeResult={scoring:'time',separateSpecials:true,styleMatched:true,mode:raidMode.value,independent,switchLimit,reserved,ids,players,targets,result:{...result,acquisitions:undefined},ranked,cap,invalid,ammoPrices,ownedRecovery,weights};persistState();if(!context.gpWorker){renderRaidResult(raidSaved.upgradeResult);if(!load.comparison)restoreComparison();}

  }catch(err){if(active())report.textContent=(independent?'Raid-wide Best Setup':'Raid upgrade path')+' failed: '+err.message}
  finally{if(active()){restoreRaidActions()}}
 }

 function renderRaidResult(snapshot){const {ids,players,targets,result,ranked,cap,invalid,ammoPrices,ownedRecovery,independent=false,switchLimit}=snapshot;renderedRaidResult=snapshot;
   if(!snapshot.separateSpecials){report.textContent='Run the raid search again to get sustained-DPS setups and separate special attack recommendations.';return;}
   if(independent&&!snapshot.styleMatched){report.textContent='Run Raid-wide Best Setup again to refresh the setup gear and phase assignments.';return;}
   const timeScored=snapshot.scoring==='time';
   const uncovered=targets.filter((_,j)=>!(result.best[j]>0));
   const time=raidCombatSeconds(result.best,snapshot.weights);
   const cards=[['Budget',(cap/1e6).toFixed(2)+'m GP'],['Final purchases',(result.cost/1e6).toFixed(2)+'m GP'],['Remaining',((cap-result.cost)/1e6).toFixed(2)+'m GP'],['Phases covered',(targets.length-uncovered.length)+' / '+targets.length]];
   if(timeScored)cards.push([uncovered.length?'Covered phases only':'Estimated combat time',(time/60).toFixed(1)+' min']);
   report.replaceChildren(el('h3',independent?'Raid-wide Best Setup':'Raid-wide gear upgrade path'),metricCards(cards));
   if(uncovered.length)report.append(make('p','gp-warning','Uncovered phases: '+uncovered.map(monsterLabel).join(', ')+(independent?'  Check the budget, available styles and switch allowance.':'  Add a loadout for a missing style or run Raid-wide Best Setup.')));
   report.append(make('p','gp-muted', timeScored
    ?'Search prioritizes phase coverage, then weighted combat time. Time estimates use sustained DPS and approximate HP splits for some phases. Special attacks are evaluated after the equipment is chosen. Shared purchases are counted once.'
    :'This saved result uses weighted DPS. Run the search again for phase coverage and time estimates.'));
   if(independent){
    report.append(el('p',result.players.length+' suggested loadout(s) · '+result.inventory+' / '+switchLimit+' gear-switch slots · '+(28-result.inventory)+' slots available for supplies.'));
    if(ranked.some(({item,cost})=>cost===0&&unlock(item)))report.append(make('p','gp-muted','Unowned reward gear requires the unlock listed in the purchase table.'));
    const {setupIndex,items,sharedItems}=raidSwitchInventory(result.players,x=>canonicalId(x.id));
    const details=el('details');
    details.append(el('summary','Gear carried while wearing Setup '+(setupIndex+1)+' · '+items.length+' slots'));
    for(const item of items)details.append(el('p',itemLabel(item)));
    if(!items.length)details.append(el('p','No additional gear switches required.'));
    report.append(details);
    if(sharedItems.length)report.append(make('p','gp-muted','Worn in every setup (0 switch slots): '+sharedItems.map(itemLabel).join(', ')));
   }else if(Number.isFinite(result.inventory)){
    const allowance=switchLimit===undefined?' slots':' / '+switchLimit+' allowed slots';
    report.append(el('p','Estimated switch inventory: '+result.inventory+allowance+'.'));
   }
   if(result.combinations)report.append(el('p','Search evaluated '+result.combinations.toLocaleString()+' shortlisted portfolios.'));
   if(invalid.length)report.append(make('p','gp-warning','Excluded loadouts: '+invalid.join('; ')));
   const t=el('table'),h=el('tr');for(const n of ['Acquisition','Source','Cost (GP)',timeScored?'Contribution':'Overall DPS contribution',timeScored?'Seconds / 1m GP':'DPS / 1m GP'])h.append(el('th',n));t.append(h);
   for(const {item,cost,gain,rank,coverage} of ranked){const tr=el('tr'),cell=el('td'),link=el('a',itemLabel(item));link.href=wikiUrl(item.name);link.target='_blank';cell.append(link);const exclude=el('button','Exclude');exclude.type='button';exclude.onclick=()=>{excluded.add(item.id);included.delete(item.id);persistLists();runRaidUpgrade(independent)};cell.append(exclude);tr.append(cell,el('td',item.source||unlock(item)||(norm(item.name)==='dawnbringer'?'Verzik phase 1 raid weapon':'Grand Exchange')),el('td',cost.toLocaleString()),el('td',timeScored?(coverage?coverage+' phase(s) covered':gain.toFixed(1)+' s saved'):gain.toFixed(4)),el('td',cost===0?'Free':timeScored&&coverage?'—':rank.toFixed(timeScored?1:4)));t.append(tr)}
   const assignments=raidPhaseAssignments(result.vectors,result.best);
   const setupName=i=>independent?'Setup '+(i+1)+' · '+combatKind(result.players[i].style):loadoutMeta[ids[i]]?.name||ids[i];
   const matrix=el('table'),mh=el('tr');
   for(const name of ['Encounter',...(!independent?['Starting best DPS']:[]),...result.players.map((_,i)=>setupName(i)),independent?'Use this setup':'Best change'])mh.append(el('th',name));
   matrix.append(mh);
   for(const [j,target] of targets.entries()){
    const tr=el('tr'),assigned=assignments[j];tr.append(el('th',monsterLabel(target)));
    if(!independent)tr.append(el('td',result.initial[j].toFixed(4)));
    for(const [i,v] of result.vectors.entries()){
     const td=el('td',v[j]>0?v[j].toFixed(3):'—');if(i===assigned)td.className='gp-best-dps';tr.append(td);
    }
    const detail=independent?(assigned<0?'Uncovered':setupName(assigned)):result.initial[j]>0?((result.best[j]/result.initial[j]-1)*100).toFixed(1)+'%':assigned>=0?'New coverage':'—';
    tr.append(el('td',detail));matrix.append(tr);
   }
   function setupGrid(p){
    const grid=make('div','gp-mini-grid gp-raid-gear-grid');
    for(const slot of slots){
     const item=previewItem(p,slot),cell=make('div','gp-mini-cell');
     cell.style.gridArea=slot;cell.title=slotNames[slot]+': '+(item?itemLabel(item):'Empty');
     cell.setAttribute('role','img');cell.setAttribute('aria-label',cell.title);
     cell.append(itemIcon(item,slot));grid.append(cell);
    }
    return grid;
   }
   const setupCards=make('div','gp-raid-setups');
   report.append(el('h3','Gear suggestions'),setupCards);
   const recovery=x=>/assembler/i.test(x?.name||'')?.8:/accumulator/i.test(x?.name||'')?.72:/attractor/i.test(x?.name||'')?.6:0;
   const strongest=Math.max(0,...ownedRecovery,...result.players.map(q=>recovery(q.equipment.cape)));
   for(const [i,p] of result.players.entries()){
    if(!independent&&!loadoutMeta[ids[i]])continue;const box=section(setupCards,independent?'Setup '+(i+1)+' · '+combatKind(p.style):loadoutMeta[ids[i]].name,'gp-panel');
    box.append(setupGrid(p));
    const specialItems=p.gpSpec?.enabled?specSlots.filter(slot=>previewItem(p,slot)):[];
    if(specialItems.length){
     const special=make('div','gp-raid-gear-spec');special.append(el('span','Special attack: '+itemLabel(previewItem(p,specialItems[0]))));
     for(const slot of specialItems){const item=previewItem(p,slot),icon=itemIcon(item,specSlotMap[slot]);icon.title=itemLabel(item);icon.setAttribute('role','img');icon.setAttribute('aria-label',slotNames[slot]+': '+icon.title);special.append(icon);}
     box.append(special);
    }else box.append(make('p','gp-muted','No beneficial special attack within the budget and switch limit.'));
    box.append(el('p',p.style.name+' / '+p.style.type+(p.gpExtras?.length?' · '+p.gpExtras.map(id=>auxById(id)?.name).join(', '):'')));
    const assigned=targets.filter((_,j)=>assignments[j]===i);
    if(assigned.length)box.append(el('p','Use for '+assigned.map(monsterLabel).join(', ')));
    if(p.style.type==='ranged'){
     const w=p.equipment.weapon,ammo=/blowpipe/i.test(w?.name||'')?e.equipment.find(x=>x.id===w.itemVars?.blowpipeDartId):e.ammoApplicability(w?.id,p.equipment.ammo?.id)===0?p.equipment.ammo:null;
     if(ammo){const unit=ammoPrices[ammo.id]??null,shot=unit==null?null:unit*(1-strongest);box.append(el('p','Ammunition: '+itemLabel(ammo)+' · '+(shot==null?'Price unavailable':shot.toFixed(2)+' GP/shot · '+Math.round(shot*1000).toLocaleString()+' GP/1,000 shots')+' ('+Math.round(strongest*100)+'% assumed Ava recovery; operating expense)'))}
    }
    const b=el('button',independent?'Create loadout from setup':'Equip suggested loadout');b.type='button';b.onclick=()=>{let id=ids[i];if(independent){do{id='loadout-'+(saved.nextLoadoutId=(Number(saved.nextLoadoutId)||0)+1)}while(Object.hasOwn(loadoutMeta,id));loadoutMeta[id]={name:nextName('Raid setup '+(i+1)+' '+combatKind(p.style))};loadouts[id]={spellbook:p.gpMagic?.book||'standard',spell:p.gpMagic?.selection??'auto',thrall:!!p.gpThrall};}const data=loadouts[id];for(const s of [...slots,...specSlots]){const x=previewItem(p,s),n=x?e.equipment.findIndex(y=>y.id===x.id&&y.version===x.version):-1;data[s]=n<0?'':String(n)}data.specEnabled=!!p.gpSpec?.enabled;data.specSingle=!!p.gpSpec?.singleSpecial;data.specStartCharge=p.gpSpec?.startCharge??0;data.style=String((e.getCombatStylesForCategory(p.equipment.weapon?.category||e.EquipmentCategory.NONE)||[]).findIndex(st=>st.name===p.style.name&&st.stance===p.style.stance&&st.type===p.style.type));if(p.equipment.weapon?.itemVars?.blowpipeDartId)data.dart=String(p.equipment.weapon.itemVars.blowpipeDartId);persistState();delete data.comparison;switchLoadout(id)};box.append(b);
   }
   if(independent&&result.alternative){
    const alternative=result.alternative,altAssignments=raidPhaseAssignments(alternative.vectors,alternative.best);
    const gap=raidCombatSeconds(alternative.best,snapshot.weights)-time;
    const details=el('details'),cards=make('div','gp-raid-setups');
    details.append(el('summary','Fewer switches · '+alternative.inventory+' slots · '+Math.max(0,gap).toFixed(1)+' s slower'),el('p','Estimated equipment purchases '+(alternative.cost/1e6).toFixed(2)+'m GP. This alternative uses sustained attacks.'),cards);
    for(const [i,p] of alternative.players.entries()){
     const card=section(cards,'Setup '+(i+1)+' · '+combatKind(p.style),'gp-panel');
     const assigned=targets.filter((_,j)=>altAssignments[j]===i);
     card.append(setupGrid(p),el('p','Use for '+assigned.map(monsterLabel).join(', ')));
    }
    report.append(details);
   }
   report.append(el('h3',timeScored?'Equipment purchases and raid contribution':'Equipment purchases and marginal DPS contribution'),t,el('h3','Recommended DPS by encounter'),matrix);
   report.append(make('p','gp-muted','Additional rune, charge and degradation allowance: '+Math.max(0,Number(operating.value)||0).toLocaleString()+' GP/1,000 attacks (manual estimate; not included in purchase budget).'));
 }
 raidRoute.onclick=()=>runRaidUpgrade(false);raidBest.onclick=()=>runRaidUpgrade(true);
 bestSetup.onclick=()=>runScan(false,true);scan.onclick=()=>runScan(false);route.onclick=()=>runScan(true);
 for(const [slot,x] of Object.entries(controls))x.onchange=()=>{if(slot==='weapon'){delete load.style;styles()}calc()};for(const x of [style,spell,dart,...Object.values(reductions),specToggle,startEnergy,startCharge,defenceCap,regenTicksInput,incomingHits,mitigated])x.onchange=calc;for(const x of [inv,path,party,coxCombat,coxHP]){x.oninput=()=>{refreshBossStats()};x.onchange=()=>{commitRaidSettings();renderTargetMechanics();calc()}}commitRaidSettings();renderTargetMechanics();styles();calc();
 if(context.gpWorker)return runRaidUpgrade;
}

export const cataloguePolicy={raidEligible,bannedAmmo};
