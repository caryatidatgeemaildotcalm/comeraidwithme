export const CONSUMABLES={
 Shark:{icons:[385],heal:20},
 Marlin:{icons:[32352],heal:24},
 Halibut:{icons:[32336],heal:20,combo:true},
 Anglerfish:{icons:[13441],heal:anglerHealing,overheal:true},
 'Cooked karambwan':{icons:[3144],heal:18,combo:true},
 'Manta ray':{icons:[391],heal:22},
 'Dark crab':{icons:[11936],heal:22},
 Monkfish:{icons:[7946],heal:16},
 'Saradomin brew':{icons:[6691,6689,6687,6685],brew:true},
 'Prayer potion':{icons:[143,141,139,2434],prayer:7},
 'Super restore':{icons:[3030,3028,3026,3024],prayer:8,restore:true},
 'Super combat potion':{icons:[12701,12699,12697,12695],boosts:{atk:[.15,5],str:[.15,5],def:[.15,5]}},
 'Ranging potion':{icons:[173,171,169,2444],boosts:{ranged:[.1,4]}},
 'Magic potion':{icons:[3046,3044,3042,3040],boosts:{magic:[0,4]}},
 'Super attack':{icons:[149,147,145,2436],boosts:{atk:[.15,5]}},
 'Super strength':{icons:[161,159,157,2440],boosts:{str:[.15,5]}},
 'Super defence':{icons:[167,165,163,2442],boosts:{def:[.15,5]}},
 'Antifire potion':{icons:[2458,2456,2454,2452],antifire:1},
 'Super antifire potion':{icons:[21987,21984,21981,21978],antifire:2},
 'Anti-venom+':{icons:[12919,12917,12915,12913],antivenom:300},
 'Stamina potion':{icons:[12631,12629,12627,12625],stamina:true},
};

const anglerTiers=[[93,22],[90,17],[80,16],[75,15],[70,13],[60,12],
 [50,11],[40,8],[30,7],[25,6],[20,4]];
function anglerHealing(hitpoints){
 return anglerTiers.find(([level])=>hitpoints>=level)?.[1]??3;
}
