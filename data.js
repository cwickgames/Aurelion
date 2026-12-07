// ================= AURELION — original game content =================
const NT_DATA = (function(){
const COLORS = { G:'#4fd07a', B:'#4aa8ff', R:'#ff5a4f', Y:'#ffd23f' };
const COLOR_NAMES = { G:'Genetics', B:'Drive', R:'Arms', Y:'Cyber' };
const TRAITS = { forge:{name:'Forge', color:'#ff8a3d', desc:'Industrial worlds rich in ore.'},
                 verdant:{name:'Verdant', color:'#6ad36a', desc:'Living worlds with vast biospheres.'},
                 harmonic:{name:'Harmonic', color:'#c58cff', desc:'Ancient cultural centers.'} };

// ---------- UNITS ----------
// combat: hit on d10 >= value. dice: dice rolled per combat round.
const UNITS = {
  interceptor:{name:'Interceptor', cls:'ship', fighter:true, cost:1, per:2, combat:9, dice:1, move:0, cap:0, limit:14,
    desc:'Cheap strike craft. Must ride in a ship with capacity (or stay with a Shipyard, up to 3).'},
  escort:{name:'Escort', cls:'ship', cost:1, per:1, combat:8, dice:1, move:2, cap:0, flak:[9,2], limit:8,
    desc:'Picket ship. Flak: before the first combat round, rolls dice against enemy Interceptors only.'},
  cruiser:{name:'Cruiser', cls:'ship', cost:2, per:1, combat:7, dice:1, move:2, cap:0, limit:8,
    desc:'Fast and reliable line ship.'},
  carrier:{name:'Carrier', cls:'ship', cost:3, per:1, combat:9, dice:1, move:1, cap:4, limit:4,
    desc:'Transports Interceptors and ground forces. The backbone of every invasion.'},
  dread:{name:'Dreadnought', cls:'ship', cost:4, per:1, combat:5, dice:1, move:1, cap:1, sustain:true, bombard:[5,1], limit:5,
    desc:'Capital ship. Sustain Damage: can absorb one hit before being destroyed. Bombards planets.'},
  bastion:{name:'Bastion', cls:'ship', cost:12, per:1, combat:3, dice:3, move:2, cap:6, sustain:true, bombard:[3,3], limit:2, req:'annihilator',
    desc:'A moon-sized battle station. Requires Annihilator Arrays.'},
  flagship:{name:'Flagship', cls:'ship', cost:8, per:1, combat:5, dice:2, move:1, cap:3, sustain:true, limit:1,
    desc:'Your faction\'s unique command vessel.'},
  troop:{name:'Troops', cls:'ground', cost:1, per:2, ground:8, limit:20, desc:'Infantry. Captures and holds planets.'},
  walker:{name:'Walker', cls:'ground', cost:2, per:1, ground:6, sustain:true, limit:4, desc:'Armored war-mech. Sustain Damage.'},
  shipyard:{name:'Shipyard', cls:'struct', limit:3, desc:'Builds units. Production = planet resources + 2.'},
  bulwark:{name:'Bulwark', cls:'struct', cannon:[6,1], limit:6, desc:'Planetary defense cannon. Shields its planet from bombardment and fires at enemy ships entering the system.'},
};
const SHIP_ORDER = ['flagship','bastion','dread','carrier','cruiser','escort','interceptor'];

// Unit upgrades (technology) — applied on top of base stats
const UPGRADES = {
  escort2:{unit:'escort', combat:7, flak:[8,3]},
  cruiser2:{unit:'cruiser', combat:6, move:3, cap:1},
  carrier2:{unit:'carrier', cap:6, move:2},
  dread2:{unit:'dread', combat:4, move:2},
  interceptor2:{unit:'interceptor', combat:8},
  troop2:{unit:'troop', ground:7},
  bulwark2:{unit:'bulwark', cannon:[5,1], range:1},
  shipyard2:{unit:'shipyard', prod:2},
};

// ---------- TECHNOLOGY ----------
// req: {G:n,...} count of owned techs of each color
const TECHS = [
  {id:'crops', name:'Symbiotic Crops', c:'G', req:{}, desc:'Status phase: gain 1 trade good.'},
  {id:'rebirth', name:'Vital Rebirth', c:'G', req:{G:1}, desc:'When your Troops die in ground combat, roll a die for each: on 7+ it returns to your home planet.'},
  {id:'uplift', name:'Neural Uplift', c:'G', req:{G:2}, desc:'Status phase: draw 1 additional Action card.'},
  {id:'gaia', name:'Gaia Engines', c:'G', req:{G:3}, desc:'Each planet you control produces +1 resource.'},
  {id:'sails', name:'Ion Sails', c:'B', req:{}, desc:'Escorts and Cruisers get +1 movement.'},
  {id:'phase', name:'Phase Hulls', c:'B', req:{B:1}, desc:'Your ships can move into and through Debris Belts.'},
  {id:'fold', name:'Fold Drive', c:'B', req:{B:2}, desc:'All your ships get +1 movement.'},
  {id:'weave', name:'Rift Weaving', c:'B', req:{B:3}, desc:'Ignore Dust Veil movement limits and Collapsar destruction rolls.'},
  {id:'plating', name:'Reactive Plating', c:'R', req:{}, desc:'At the end of each combat, repair all your damaged units in that system.'},
  {id:'matrix', name:'Targeting Matrix', c:'R', req:{R:1}, desc:'+1 to your space combat rolls in the first round of each combat.'},
  {id:'siege', name:'Siege Doctrine', c:'R', req:{R:2}, desc:'Your bombardment ignores Bulwark shields and hits on 1 less.'},
  {id:'annihilator', name:'Annihilator Arrays', c:'R', req:{R:3}, desc:'Unlocks the Bastion battle station.'},
  {id:'logistic', name:'Logistic Core', c:'Y', req:{}, desc:'Status phase: gain 1 additional command token.'},
  {id:'scanners', name:'Deep Scanners', c:'Y', req:{Y:1}, desc:'Your Bulwarks fire +1 die each and reach adjacent systems.'},
  {id:'ledger', name:'Quantum Ledger', c:'Y', req:{Y:2}, desc:'Technology costs you 2 fewer resources.'},
  {id:'overmind', name:'Sentient Overmind', c:'Y', req:{Y:3}, desc:'Status phase: gain 2 trade goods and draw 1 Action card.'},
  // unit upgrades
  {id:'escort2', name:'Escort Mk II', c:'R', unit:true, req:{R:1}, desc:'Escort: combat 7, Flak 8 ×3.'},
  {id:'cruiser2', name:'Cruiser Mk II', c:'G', unit:true, req:{G:1,Y:1}, desc:'Cruiser: combat 6, move 3, capacity 1.'},
  {id:'carrier2', name:'Carrier Mk II', c:'B', unit:true, req:{B:2}, desc:'Carrier: capacity 6, move 2.'},
  {id:'dread2', name:'Dreadnought Mk II', c:'B', unit:true, req:{B:2,Y:1}, desc:'Dreadnought: combat 4, move 2.'},
  {id:'interceptor2', name:'Interceptor Mk II', c:'G', unit:true, req:{G:1,B:1}, desc:'Interceptor: combat 8.'},
  {id:'troop2', name:'Troops Mk II', c:'G', unit:true, req:{G:2}, desc:'Troops: ground combat 7.'},
  {id:'bulwark2', name:'Bulwark Mk II', c:'Y', unit:true, req:{R:1,Y:1}, desc:'Bulwark: cannon 5, reaches adjacent systems.'},
  {id:'shipyard2', name:'Shipyard Mk II', c:'Y', unit:true, req:{Y:2}, desc:'Shipyards produce +2 units.'},
];

// ---------- FACTIONS (see factions.js) ----------
const _F = (typeof NT_FACTIONS!=='undefined') ? {NT_FACTIONS, NT_FTECHS, NT_LORE} : require('./factions.js');
const FACTIONS = _F.NT_FACTIONS; const LORE=_F.NT_LORE;
_F.NT_FTECHS.forEach(t=>TECHS.push(Object.assign({unique:true},t)));

// ---------- MANDATES (strategy cards) ----------
const MANDATES = [
  {n:1, id:'herald', name:'Herald', color:'#ffcf5a',
   primary:'Become Speaker. Gain 2 command tokens.',
   secondary:'Spend 3 influence to gain 1 command token (no strategy token needed).'},
  {n:2, id:'envoy', name:'Envoy', color:'#7fd6ff',
   primary:'Choose a system: every other player places a command token there (it is locked to them). Ready 2 of your planets.',
   secondary:'Spend a strategy token: ready up to 2 of your exhausted planets.'},
  {n:3, id:'cartel', name:'Cartel', color:'#3fe0b0',
   primary:'Gain 3 trade goods and refill your commodities.',
   secondary:'Spend a strategy token: refill your commodities.'},
  {n:4, id:'foundry', name:'Foundry', color:'#ff9a4a',
   primary:'Build 1 Shipyard or Bulwark on a planet you control, plus 1 extra Bulwark.',
   secondary:'Spend a strategy token: build 1 Bulwark on a planet you control.'},
  {n:5, id:'muster', name:'Muster', color:'#ff6060',
   primary:'Remove 1 of your command tokens from the board (back to your tactic pool). Place 2 free Troops on your home planet.',
   secondary:'Spend a strategy token: place 1 free Troop on your home planet.'},
  {n:6, id:'archive', name:'Archive', color:'#5fa8ff',
   primary:'Research 1 technology for free. You may research a second for 6 resources.',
   secondary:'Spend a strategy token and 4 resources: research 1 technology.'},
  {n:7, id:'insight', name:'Insight', color:'#c28bff',
   primary:'Draw 2 Action cards and take 2 trade goods from the player with the most victory points (if not you).',
   secondary:'Spend a strategy token: draw 1 Action card.'},
  {n:8, id:'dominion', name:'Dominion', color:'#ffe680',
   primary:'Score 1 public objective now if you meet it. If you control Aurelion, gain 1 VP; otherwise draw a secret objective.',
   secondary:'Spend a strategy token: draw 1 secret objective.'},
];

// ---------- OBJECTIVES ----------
// kind: 'have' checked; 'spend' requires paying
const OBJ1 = [
  {id:'frontier', name:'Frontier Claims', text:'Control 5 planets outside your home system.', vp:1},
  {id:'works', name:'Grand Works', text:'Spend 7 resources.', vp:1, spend:{res:7}},
  {id:'tongues', name:'Silver Tongues', text:'Spend 7 influence.', vp:1, spend:{inf:7}},
  {id:'treasury', name:'Open the Treasury', text:'Spend 5 trade goods.', vp:1, spend:{tg:5}},
  {id:'scholars', name:'Scholars of the Void', text:'Own 3 technologies beyond your starting ones.', vp:1},
  {id:'picket', name:'Picket Line', text:'Have ships in 4 different systems.', vp:1},
  {id:'pathfinders', name:'Pathfinders', text:'Control planets of 2 different traits.', vp:1},
  {id:'outposts', name:'Outposts', text:'Have 2 structures outside your home system.', vp:1},
  {id:'armada', name:'Armada', text:'Have 2 Dreadnoughts (or a Bastion) on the board.', vp:1},
  {id:'charted', name:'Star Charters', text:'Have ships in or control planets in 2 anomaly or Rift Gate systems.', vp:1},
];
const OBJ2 = [
  {id:'dominionworlds', name:'Dominion of Worlds', text:'Control 10 planets outside your home system.', vp:2},
  {id:'monument', name:'Raise a Monument', text:'Spend 16 resources.', vp:2, spend:{res:16}},
  {id:'hegemony', name:'Hegemony', text:'Spend 16 influence.', vp:2, spend:{inf:16}},
  {id:'polymath', name:'Polymath', text:'Own 2 technologies in each of 3 colors.', vp:2},
  {id:'invader', name:'Breach the Gates', text:'Control a planet in another player\'s home system.', vp:2},
  {id:'triad', name:'Triad of Worlds', text:'Control 2 planets of each trait.', vp:2},
  {id:'ironfleet', name:'Iron Fleet', text:'Have 4 Dreadnoughts, or a Bastion and a Flagship.', vp:2},
  {id:'heart', name:'Heart of the Galaxy', text:'Have ships in Aurelion and 2 systems adjacent to it.', vp:2},
];
const SECRETS = [
  {id:'kingslayer', name:'Kingslayer', text:'Destroy an enemy Flagship.', ev:true},
  {id:'crushing', name:'Crushing Victory', text:'Win a space combat in which you destroyed 3+ enemy ships.', ev:true},
  {id:'beachhead', name:'Beachhead', text:'Win a ground combat as the invader.', ev:true},
  {id:'veilhold', name:'Lord of the Veil', text:'Control a planet in, or have ships in, a Dust Veil.'},
  {id:'fortress', name:'Fortress World', text:'Have 4 Bulwarks on the board.'},
  {id:'hoard', name:'Dragon\'s Hoard', text:'Have 9 trade goods.'},
  {id:'arsenal', name:'Arsenal', text:'Own 2 unit-upgrade technologies.'},
  {id:'specialist', name:'Specialist', text:'Control planets with 3 different technology specialties.'},
  {id:'encircle', name:'Encirclement', text:'Have ships adjacent to 2 other players\' home systems.'},
  {id:'relic', name:'Relic Hunter', text:'Hold 2 Relic Fragments.'},
  {id:'throne', name:'Throne Guard', text:'Have 3+ ships in the Aurelion system.'},
  {id:'scorched', name:'Scorched Sky', text:'Destroy the last enemy ship in a system using Bulwark cannon fire.', ev:true},
  {id:'dualfront', name:'Two Fronts', text:'Control planets in 6 different systems.'},
  {id:'mogul', name:'Mogul', text:'Control planets with a combined 12 resources.'},
];

// ---------- ACTION CARDS ----------
// when: 'action' (component action), 'combat' (start of a combat you are in), 'hit' (auto cancel), 'vote'
const ACTIONS = [
  {id:'overcharge', name:'Overcharge Weapons', when:'combat', n:4, text:'Start of combat: +1 to all your combat rolls this combat.'},
  {id:'evasive', name:'Evasive Maneuvers', when:'hit', n:4, text:'When your ships are hit: cancel 1 hit.'},
  {id:'repairs', name:'Emergency Repairs', when:'action', n:2, text:'Action: repair all your damaged units.'},
  {id:'windfall', name:'Windfall', when:'action', n:3, text:'Action: gain 2 trade goods.'},
  {id:'requisition', name:'Requisition', when:'action', n:3, text:'Action: gain 1 command token in your tactic pool.'},
  {id:'deploy', name:'Rapid Deployment', when:'action', n:2, text:'Action: place 2 Troops on a planet you control that has a Shipyard.'},
  {id:'insider', name:'Insider Deal', when:'action', n:2, text:'Action: draw 2 Action cards.'},
  {id:'theft', name:'Covert Theft', when:'action', n:2, text:'Action: steal up to 2 trade goods from the richest other player.'},
  {id:'sabotage', name:'Sabotage Cell', when:'action', n:2, text:'Action: destroy 1 enemy Bulwark adjacent to (or in) a system with your ships.'},
  {id:'surge', name:'Jump Surge', when:'action', n:2, text:'Action: your next tactical action this round gives all ships +1 movement.'},
  {id:'ambush', name:'Ambush', when:'combat', n:2, text:'Start of combat: roll 1 die per Cruiser/Escort you have (max 3); each 7+ destroys an enemy ship.'},
  {id:'warcry', name:'War Cry', when:'combat', n:2, text:'Start of a ground combat: +2 to your ground rolls.', ground:true},
  {id:'bribe', name:'Bribery', when:'vote', n:3, text:'Council: +3 votes on one edict.'},
  {id:'veto', name:'Veto', when:'vote', n:1, text:'Council: discard the current edict before voting.'},
  {id:'scav', name:'Scavenged Schematics', when:'action', n:2, text:'Action: research a technology for 3 fewer resources (pay the rest).'},
  {id:'beacon', name:'Distress Beacon', when:'action', n:2, text:'Action: place 1 Cruiser in your home system for free.'},
];

// ---------- COUNCIL EDICTS (agendas) ----------
const EDICTS = [
  {id:'census', name:'Stellar Census', type:'directive', forT:'Each player gains 1 command token.', againstT:'Each player loses 1 trade good.'},
  {id:'tribute', name:'Throne Tribute', type:'elect', forT:'Elected player gains 3 trade goods.'},
  {id:'charter', name:'Shipwright Charter', type:'law', forT:'All Shipyards produce +1 unit.', againstT:'Each player loses 1 trade good.'},
  {id:'martial', name:'Martial Law', type:'law', forT:'Defenders get +1 to ground combat rolls.', againstT:'Each player places 1 Troop on their home planet.'},
  {id:'grant', name:'Research Grant', type:'elect', forT:'Elected player researches 1 technology for free.'},
  {id:'markets', name:'Open Markets', type:'law', forT:'Every commodity value is +1.', againstT:'Nothing happens.'},
  {id:'demil', name:'Demilitarized Throne', type:'law', forT:'No ships may move into Aurelion.', againstT:'The controller of Aurelion gains 2 trade goods.'},
  {id:'unity', name:'Seed of Unity', type:'directive', forT:'The player(s) with the fewest VP gain 1 VP.', againstT:'Each player draws 1 Action card.'},
  {id:'mining', name:'Mining Rights', type:'elect', forT:'Elected player gains 1 trade good per Forge planet they control (+1).'},
  {id:'disarm', name:'Disarmament', type:'directive', forT:'Each player destroys 1 of their non-fighter ships (cheapest).', againstT:'Each player places 2 Troops on their home planet.'},
  {id:'monument', name:'Monument of the Throne', type:'elect', forT:'Elected player gains 1 VP.'},
  {id:'embargo', name:'Trade Embargo', type:'law', forT:'Players may not trade with each other.', againstT:'Each player gains 1 trade good.'},
  {id:'conscript', name:'Conscription', type:'directive', forT:'Each player places 2 Troops on their home planet.', againstT:'Each player gains 1 trade good.'},
  {id:'sanction', name:'Tech Sanctions', type:'law', forT:'Archive secondary costs 6 resources instead of 4.', againstT:'Each player gains 1 command token.'},
];

// ---------- DISCOVERIES (exploration, first ship to enter an uncharted system) ----------
const DISCOVERIES = [
  {id:'cache', name:'Relic Cache', n:4, text:'Gain 2 trade goods.'},
  {id:'fragment', name:'Relic Fragment', n:6, text:'Gain a Relic Fragment. Every 3 Fragments = 1 VP.'},
  {id:'derelict', name:'Derelict Escort', n:3, text:'A drifting Escort joins your fleet here.'},
  {id:'colonists', name:'Lost Colonists', n:3, text:'Place 1 Troop on a planet here (claiming it if empty).'},
  {id:'archive', name:'Data Archive', n:3, text:'Draw 1 Action card.'},
  {id:'map', name:'Ancient Star Map', n:2, text:'Gain 1 command token.'},
  {id:'pirates', name:'Pirate Ambush', n:3, text:'Your cheapest ship here is destroyed (if not your last).'},
  {id:'nothing', name:'Cold Silence', n:4, text:'Nothing but static.'},
];

// ---------- PLANET NAMES ----------
const PLANET_NAMES = ['Veyra','Morrow','Ostrel','Cinna','Daleth','Ixion Reach','Quell','Sabre','Tolva','Umbra Minor','Wrenfall','Yssa','Zephyrine','Brisk','Carthen','Dunmere','Elkari','Fenwick','Gallow','Hespera','Iolan','Jarra','Kyrie','Lumen','Marrow','Nadir','Orchid','Pell','Quorra','Rook','Sable Deep','Thorne','Ulric','Vantage','Wyvern','Xanthe','Yarrow','Zenith','Aster','Bellwether','Corvid','Drift','Ember','Fathom','Glint','Halo','Ione','Juniper','Kestrel','Lark','Mire','Nocturne','Oberon IV','Pyx','Riven','Solace','Tamber','Vesper'];
const THRONE = {name:'Aurelion', res:1, inf:6, trait:null, desc:'The Throne World. Ancient Warden constructs still guard it. The first to seize it gains 1 VP and opens the Galactic Council.'};

return {LORE, COLORS, COLOR_NAMES, TRAITS, UNITS, SHIP_ORDER, UPGRADES, TECHS, FACTIONS, MANDATES, OBJ1, OBJ2, SECRETS, ACTIONS, EDICTS, DISCOVERIES, PLANET_NAMES, THRONE};
})();
if (typeof module!=='undefined') module.exports = NT_DATA;
