// ================= AURELION — Codex (rules, strategy, multiplayer) =================
const CODEX = [
{id:'overview', title:'Welcome to Aurelion: After the Sundering', body:`
<p><b>Aurelion: After the Sundering</b> is a grand-strategy space conquest game for 2–6 rulers. You expand across a hex galaxy, build fleets, research technology, trade, vote in the Galactic Council, and fight for the ancient Throne World, <b>Aurelion</b>.</p>
<p><b>Victory:</b> the first ruler to reach the victory-point goal (default 10 VP) wins immediately.</p>
<h4>Ways to score</h4>
<ul><li><b>Public objectives</b>: revealed one per round. Stage I = 1 VP, Stage II = 2 VP.</li>
<li><b>Secret objectives</b>: you start with two, hidden from others. 1 VP each.</li>
<li><b>Seize Aurelion first</b>: 1 VP, and it opens the Galactic Council.</li>
<li><b>Dominion mandate</b>: +1 VP if you hold Aurelion when you play it.</li>
<li><b>Relic Fragments</b>: every 3 found while exploring = 1 VP.</li>
<li><b>Council edicts</b>, such as Monument of the Throne.</li></ul>
<p><b>Game length:</b> Aurelion keeps the strategic depth of a huge tabletop epic but runs much faster. A 4-player Standard game (10 VP) takes about 75–100 minutes. Skirmish (8 VP) is under an hour.</p>
<p>You may score at most <b>one public</b> and <b>one secret</b> objective in each Status Phase. The Dominion mandate lets you score an extra public objective during the Action Phase.</p>`},
{id:'galaxy', title:'The Sundering: History of the Galaxy', body:'__GALAXY__'},
{id:'round', title:'The Game Round', body:`
<p>Each round has up to four phases:</p>
<ol><li><b>Strategy Phase</b>: starting with the Speaker, each ruler picks a Mandate card. With 4 or fewer players, everyone picks two. Mandates nobody picks gain +1 trade good as a bonus for whoever takes them next round.</li>
<li><b>Action Phase</b>: rulers take turns in <b>initiative order</b> (lowest Mandate number goes first). On your turn you take ONE action. Turns continue until everyone has passed.</li>
<li><b>Status Phase</b>: score objectives, reveal a new public objective, draw Action cards, gain 2 command tokens, remove board tokens, repair ships and ready planets.</li>
<li><b>Council Phase</b>: only after someone has seized Aurelion. Two edicts are voted on each round.</li></ol>`},
{id:'board', title:'Using the 3D Board', body:`<ul><li><b>One finger:</b> drag to pan around the galaxy.</li><li><b>Two fingers:</b> pinch to zoom toward that spot, and twist to rotate.</li><li><b>Double-tap a system</b> to fly in close.</li><li><b>Side buttons:</b> ⟲ ⟳ rotate, ⤒ ⤓ tilt, ＋ － zoom. ⌖ resets the view.</li><li>Labels show more detail as you zoom in. You can switch to the flat 2D map on the Rulers tab.</li></ul>`},
{id:'actions', title:'Your Turn: Actions', body:`
<p>On your turn choose one:</p>
<ul><li><b>Tactical action</b>: spend 1 tactic token to activate a system, then move, fight, invade and produce there (details below).</li>
<li><b>Strategic action</b>: play your Mandate's <i>primary</i> ability. Every other ruler may then follow the <i>secondary</i> ability, usually by spending 1 strategy token.</li>
<li><b>Component action</b>: play an Action card marked "Action".</li>
<li><b>Pass</b>: only after you have used all of your Mandates. Once you pass, you are done for the round, but you can still follow other rulers' secondaries.</li></ul>
<p><b>Trading</b> is free and can happen during your turn: send trade goods or commodities, or offer a <b>Trade Pact</b> (both sides swap commodities, and each converts what it receives into trade goods).</p>`},
{id:'tactical', title:'Tactical Action, Step by Step', body:`
<ol><li><b>Activate</b>: place a command token from your tactic pool on any system that doesn't already hold one of your tokens.</li>
<li><b>Move</b>: move ships into the activated system from any systems in range that <i>don't</i> hold your token. Carriers and other ships with capacity can bring Interceptors and ground forces from their own starting system. The number of non-Interceptor ships you can have in a system is limited by your <b>fleet pool</b>.</li>
<li><b>Bulwark fire</b>: enemy Bulwarks in the system (or adjacent ones, with range upgrades) fire at your arriving ships.</li>
<li><b>Space combat</b>: if enemy ships are present, a battle is fought.</li>
<li><b>Exploration</b>: the first ships to enter an uncharted system reveal a Discovery.</li>
<li><b>Invasion</b>: Dreadnoughts bombard, then you land Troops and Walkers on planets. Defending Bulwarks fire at landing forces. Then ground combat. Land on an empty planet and you simply take it.</li>
<li><b>Production</b>: if you have a Shipyard in the system, build units, paying resources.</li></ol>
<p>A newly captured planet comes in exhausted. It can be spent again after the next Status Phase.</p>`},
{id:'tokens', title:'Command Tokens', body:`
<p>You have three pools:</p>
<ul><li><b>Tactic</b>: spent to activate systems. Your main currency of action.</li>
<li><b>Fleet</b>: the maximum number of non-Interceptor ships allowed in any one system. Tokens here are never spent.</li>
<li><b>Strategy</b>: spent to follow other rulers' Mandate secondaries.</li></ul>
<p>Each Status Phase you gain 2 tokens (3 with Logistic Core) to place however you like. All tokens on the board return to the box at that time.</p>`},
{id:'economy', title:'Resources, Influence & Trade', body:`
<p>Every planet shows <b>resources</b> (⬢) and <b>influence</b> (✦). <b>Exhaust</b> a planet to spend one of those values, not both. Exhausted planets are readied in the Status Phase, or after the Council once it convenes.</p>
<ul><li>Resources pay for production, technology and some objectives.</li>
<li>Influence pays for votes, the Herald secondary and some objectives.</li>
<li><b>Trade goods</b> (TG) count as either one.</li>
<li><b>Commodities</b> are worthless to you. Give them away and they become trade goods for the receiver. Refill them with the Cartel mandate.</li></ul>
<p>Payment is automatic: the game exhausts the best mix of planets to avoid wasting value, then dips into your trade goods.</p>`},
{id:'movement', title:'Movement, Anomalies & Rift Gates', body:`
<p>Each ship moves up to its Move value in hexes. Ships cannot pass <i>through</i> systems containing enemy ships.</p>
<ul><li><b>Debris Belt</b>: ships cannot enter or pass through it (unless they have Phase Hulls).</li>
<li><b>Dust Veil</b>: ships must stop when entering, and ships starting there move only 1. Defenders inside get +1 to combat rolls.</li>
<li><b>Collapsar</b>: moving out of or through it gives +1 move, but each ship rolls a die and is destroyed on 1–3.</li>
<li><b>Pulsar</b>: impassable.</li>
<li><b>Rift Gates (σ and τ)</b>: systems with the same gate symbol are adjacent to each other.</li></ul>
<p>Uncharted systems hide their planets until a fleet enters or moves next to them. The first fleet to enter claims a Discovery.</p>`},
{id:'combat', title:'Combat', body:`
<p>Every unit has a combat value. Roll a ten-sided die for each unit (some roll several dice). A roll <b>equal to or higher</b> than the value is a hit.</p>
<ol><li><b>Combat cards</b> may be played at the start.</li>
<li><b>Flak</b>: before round 1, Escorts roll special dice that can only hit Interceptors.</li>
<li><b>Rounds</b>: both sides roll at the same time, then assign hits. The game assigns hits for you: Interceptors first, then Sustain Damage on capital ships, then the cheapest ships.</li>
<li><b>Sustain Damage</b>: Dreadnoughts, Flagships, Bastions and Walkers can ignore one hit by becoming damaged. Damaged units are repaired in the Status Phase.</li>
<li><b>Retreat</b>: after each round, the attacker may withdraw to an adjacent system holding their ships or planets. The defender fights on.</li></ol>
<p><b>Ground combat</b> works the same way, using ground values. <b>Bombardment</b> hits defending ground forces before the landing, unless a Bulwark shields the planet. Ground forces left in space with no surviving ships are lost.</p>`},
{id:'production', title:'Production & Structures', body:`
<p>A <b>Shipyard</b> produces up to <i>(planet resources + 2)</i> units per activation. Troops and Interceptors come two per cost (Vrex get three Interceptors). Ground units appear on the Shipyard's planet. Ships appear in space.</p>
<p><b>Bulwarks</b> are planetary cannons. They fire at enemy ships entering their system, fire at invaders landing on their planet, and shield their planet from bombardment.</p>
<p>Structures are built with the <b>Foundry</b> mandate. Each unit type has a supply limit.</p>`},
{id:'tech', title:'Technology', body:`
<p>Technologies come in four colors: <span style="color:#4fd07a">Genetics</span>, <span style="color:#4aa8ff">Drive</span>, <span style="color:#ff5a4f">Arms</span> and <span style="color:#ffd23f">Cyber</span>. Advanced techs need you to already own techs of certain colors.</p>
<p><b>Planet specialties</b>: each planet you control with a colored specialty counts as an owned tech of that color for meeting requirements.</p>
<p>Research mostly comes from the <b>Archive</b> mandate (one free tech, plus a second for 6 resources) or by following it (4 resources). Unit upgrades (◆) improve every unit of that type.</p>`},
{id:'council', title:'Aurelion & the Galactic Council', body:`
<p>Aurelion sits at the galaxy's heart. It's worth 1 resource and 6 influence, and ancient <b>Warden Constructs</b> guard it: two warships and three sentinels. Defeat them and land troops to seize it.</p>
<p>The first ruler to take Aurelion gains 1 VP, and from then on a Council Phase follows every Status Phase. In the Council, two <b>edicts</b> are voted on. Each ruler (starting left of the Speaker) exhausts planets to cast votes equal to their influence. <b>Laws</b> stay in force. <b>Directives</b> happen once. <b>Elections</b> reward one ruler. The Speaker breaks ties.</p>`},
{id:'mandates', title:'The Eight Mandates', body:'__MANDATES__'},
{id:'units', title:'Units', body:'__UNITS__'},
{id:'factions', title:'The Sixteen Species', body:'__FACTIONS__'},
{id:'species', title:'How Species Shape Play', body:`<p>Every species changes the rules for itself in five ways:</p><ul><li><b>Two abilities</b>: always on.</li><li><b>A weakness</b>: always on, and it shapes how you should play.</li><li><b>A species technology</b>: only that species can research it, and it needs prerequisites like any other tech.</li><li><b>A flagship</b>: a unique capital ship with its own effect.</li><li><b>A Legacy power</b>: once per game, unlocked at 3 VP, used as your action. Timing it well often decides the game.</li></ul><p>Read your rivals' dossiers too. Knowing that the Cinder Legion can never retreat, or that the Ny'thal ignore your Bulwarks, is half the battle.</p>`},
{id:'techlist', title:'Technology List', body:'__TECHS__'},
{id:'objlist', title:'Objectives', body:'__OBJS__'},
{id:'cards', title:'Action Cards, Edicts & Discoveries', body:'__CARDS__'},
{id:'strategy', title:'Strategy Guide', body:`
<h4>Opening (Rounds 1–2)</h4>
<ul><li>Expand fast. Send Carriers with 2–4 Troops to the nearest planets. Every planet you hold is both money and points.</li>
<li>Take <b>Archive</b> or <b>Cartel</b> early. Tech compounds, and trade goods spend like anything.</li>
<li>Explore uncharted systems for Discoveries. Relic Fragments are hidden VP.</li></ul>
<h4>Midgame</h4>
<ul><li>Read the public objectives every round and plan two rounds ahead. "Spend" objectives drain your treasury, so save for them.</li>
<li>Build a second Shipyard away from home so you can produce at the front.</li>
<li>Your <b>fleet pool</b> limits every battle. Feed it tokens before a big push.</li>
<li>Bulwarks are cheap insurance. Three of them make a planet a nightmare to invade.</li></ul>
<h4>Aurelion</h4>
<ul><li>The Wardens hit on 6 and absorb damage. Bring at least two Dreadnoughts (or a lot of Cruisers) and 5+ ground forces.</li>
<li>Holding Aurelion is worth 6 influence in the Council and fuels the Dominion mandate.</li></ul>
<h4>Combat tips</h4>
<ul><li>Escorts shred Interceptor swarms with Flak. Bring them against the Vrex.</li>
<li>Sustain units soak hits. Lead with Dreadnoughts so cheaper ships survive.</li>
<li>Targeting Matrix plus Overcharge can win a battle in the first round.</li>
<li>Retreat early from a losing fight. Ships are VP you haven't scored yet.</li></ul>
<h4>Diplomacy (multiplayer)</h4>
<ul><li>Trade Pacts benefit both sides. Make them with neighbors you don't plan to attack.</li>
<li>Use Envoy to lock the leader out of a key system for a round.</li>
<li>Votes are currency: trade them for trade goods or promises.</li></ul>`},
{id:'multi', title:'Multiplayer: Pass & Play and LAN', body:`
<h4>Pass &amp; Play</h4>
<p>Set two or more seats to <b>Human</b>. When it's another human's decision, the screen hides your private cards and shows a "Pass the device" screen. Hand it over and tap to continue.</p>
<h4>LAN lobby (same Wi-Fi)</h4>
<ol><li>The host sets seats to <b>LAN player</b> and taps <b>Host LAN lobby</b>.</li>
<li>For each LAN seat, the host taps <b>Create invite</b> and shares the code with that player (Share button, text message, or QR).</li>
<li>The guest opens Aurelion, taps <b>Join LAN game</b>, pastes the invite and taps <b>Generate reply</b>. They send the reply code back.</li>
<li>The host pastes the reply into that seat. When every seat shows <b>Connected</b>, tap <b>Start</b>.</li></ol>
<p>The connection runs device to device over WebRTC, and the host's device runs the game. Codes are only used once to make the connection. If a device drops, the host can create a new invite for that seat; the game continues from the host's save.</p>
<p><i>Note:</i> some embedded web previews block WebRTC. LAN works best in a normal browser tab, or in the app build.</p>`},
];
