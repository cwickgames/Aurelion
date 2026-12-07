# Aurelion: After the Sundering — 3D Art Prompt Pack (for Unreal Engine 5)

Everything here is original to Aurelion: After the Sundering. Use these prompts with a text-to-3D tool (Meshy, Tripo, Rodin, CSM, Luma Genie) to get base meshes, or with an image model (Midjourney, Flux, DALL·E, Firefly) for concept art that you then model or image-to-3D. Import the results into UE5.

**Global style line.** Add it to the end of every prompt so the set matches:

> stylized sci-fi tabletop miniature, clean readable silhouette, hand-painted PBR textures, slight bevels, high contrast faction color accents, game-ready low-poly (5k–15k tris), centered, neutral grey background, no text, no logos

**Import specs for UE5:** FBX/GLB, +X forward, 1 unit = 1 cm, pivot at the hull center. Textures: BaseColor, Normal, ORM packed (R=AO, G=Roughness, B=Metallic). Add a **faction tint mask** (a grayscale map where white = recolorable) so every ship mesh can be recolored per faction with one master material.

---

## 1. Ship hulls (8 base meshes, recolored per faction)

| Unit | Prompt |
|---|---|
| Interceptor | tiny arrowhead strike fighter, notched twin tail, single glowing blue engine, cockpit bubble, 1.5 m scale feel |
| Escort | slim diamond-shaped picket frigate, four swept fins, twin flak turrets on the dorsal spine, two blue engines |
| Cruiser | long narrow warship with two forward-swept wing pylons, central spine of armor plates, three engines, sensor mast |
| Carrier | wide flat-decked transport carrier, open launch bay at the bow, cargo pods along both flanks, four engines, docking lights |
| Dreadnought | massive wedge-shaped capital battleship, three heavy turrets in a triangle, layered armor skirts, six engines, command tower |
| Bastion | moon-sized spherical battle station, equatorial ring with weapon batteries, a glowing red primary cannon eye, docking spires |
| Warden Construct (neutral) | ancient hexagonal guardian drone, obsidian and gold, single crimson eye at the center, floating segmented armor plates |
| Generic flagship base | long ornate command vessel, crown-like dorsal fins, ceremonial spires, a large glowing core visible through hull gaps |

## 2. Faction flagships and style variants

For each faction, combine its **style** with a hull above (for example "Vrex Brood Dreadnought: …").

| Faction | Colors | Style keywords | Flagship prompt |
|---|---|---|---|
| Solari Concord | gold, ivory, sky blue | graceful sweeping sail-fins, polished gold trim, sun-disc emblems, cathedral elegance | *Radiant Accord*: majestic golden flagship with solar sail wings fanned like a sunburst, a glowing sun core at the prow |
| Vrex Brood | acid green, black chitin, amber glow | organic ribbed carapace, insect mandibles, glowing bioluminescent sacs, hive-cell textures | *Broodmother*: bloated living carrier-beast with hexagonal hive cells along its back birthing small fighters, mandible prow |
| Kethari Forgeclans | burnt orange, iron grey, furnace red | brutalist riveted slabs, chimney vents, molten seams, anvil silhouettes | *Anvil of Kett*: blocky hammer-headed siege ship, glowing furnace mouth, three huge bombard cannons on chain mounts |
| Ny'thal Drift | violet, pearl, black | translucent crystal shards, floating disconnected pieces, violet mist trailing | *Silent Choir*: cluster of levitating crystal spires orbiting a dark central eye, faint violet fog |
| Orrin Syndicate | teal enamel, gold, white | luxury yacht lines, holographic ad panels, gold filigree, coin-ring motifs | *Golden Margin*: sleek teal mega-yacht with a rotating golden ring of cargo vaults, a holographic ticker band |
| Cinder Legion | black, ember red, ash grey | jagged blade hulls, molten red cracks, banners of flame, spiked prows | *The Pyre*: jagged black warship shaped like a flaming sword, a molten core visible through armor cracks, trailing ember particles |
| Aegis Remnant | gunmetal, white, cyan | hexagonal armor tiles, angular geometry, cyan circuit lines, robotic precision | *Last Directive*: angular gunmetal fortress-ship with layered hexagonal shield plates and a cyan sensor halo |
| Thal'iss Current | ocean blue, coral pink, sea-foam | flooded water-filled hulls, manta-ray and nautilus shapes, bioluminescent spots | *Leviathan Song*: giant manta-shaped vessel with a spiral nautilus shell aft, glowing water visible inside the hull |
| Velkari Skyborn | sky cyan, white, storm grey | sail-wing hulls, feathered fins, storm-glass canopies, gas-giant moss textures | *Tempest Wing*: swept-wing flagship with huge feathered solar sails and a lightning-crackling prow |
| Kaas'tor Mycelium | mushroom tan, cream, glowing lime | pulpy fungal hulls, spore caps, drifting filaments, bioluminescent gills | *The Sporemother*: bloated mushroom-capped carrier releasing glowing spore clouds, root tendrils trailing |
| Iridane Lattice | magenta, rose quartz, white light | faceted crystal hulls, prismatic refraction, no visible engines, light beams | *Refractor*: towering crystal spire ship splitting starlight into rainbow lances |
| Grell Salvagers | olive, rust, hazard yellow | mismatched welded hull plates, exposed wiring, painted clan glyphs, junk antennae | *Patchwork Leviathan*: huge ship welded from three different wrecks, sparks and patched holes everywhere |
| Tzar'khet Ascendancy | jade, gold, obsidian | scaled armor plates, fang-shaped prows, sun-reflective gold inlays | *Coldheart*: reptilian serpent-shaped dreadnought with scale armor and a glowing amber eye-slit bridge |
| Hesperine Accord | ivory, silver, black | mirrored panels, masked figureheads, filigree, elegant asymmetry | *Masquerade*: elegant ivory yacht-warship with a giant porcelain mask figurehead and mirrored stealth panels |
| Brontar Colossi | bronze, basalt black, magma orange | hulls carved from living stone, glowing magma veins, monolithic shapes | *Moving Mountain*: a flying mountain fortress, rough rock hull with magma rivers and carved giant faces |
| Nhal'Vesh Umbral Pact | wine red, void black, pale violet | light-absorbing black hulls, event-horizon halos, gravitational distortion | *Maw of Nhal*: crescent black vessel ringed with a violet accretion halo, space visibly warping around it |

## 3. Ground forces and structures

- **Troops:** squad of 3 armored infantry on a hex base, faction-colored shoulder plates, rifles, heroic poses, 28 mm miniature style
- **Walker:** bipedal war-mech, twin shoulder cannons, armored cockpit, heavy feet, faction stripes
- **Shipyard:** orbital construction ring with scaffold arms, a half-built ship inside, crane drones, work lights
- **Bulwark:** planetary defense cannon tower, dome base with radiator fins, a long barrel aimed at the sky, shield emitter crown

## 4. Planets and celestial objects (UE materials + sphere meshes)

Build these as material instances on one sphere mesh with a separate atmosphere shell (Fresnel).

- **Forge world:** volcanic orange-red rock, glowing lava fissures, ash clouds, cratered highlands
- **Verdant world:** green continents and blue oceans, swirling white clouds, a thin cyan atmosphere
- **Harmonic world:** violet and lilac gas-banded surface, ancient city lights on the night side, aurora rings
- **Barren world:** grey-blue rock, cold craters, a thin haze
- **Aurelion (Throne World):** golden banded planet with a double ring system, a crown-shaped megastructure on the north pole, warm god-rays
- **Debris Belt:** dense asteroid field of brown and grey rocks with ice chunks (use Niagara mesh particles)
- **Dust Veil:** volumetric purple-magenta nebula cloud (Niagara or volumetric fog with noise)
- **Collapsar:** black hole with an orange accretion disk and gravitational lensing (a refraction material)
- **Pulsar:** blinding blue-white neutron star with two rotating light beams
- **Rift Gate σ / τ:** circular stone-and-energy portal ring, swirling cyan (σ) or magenta (τ) vortex

## 5. Board and environment

- **Hex tile:** thin glowing hex frame plate, holographic grid floor, subtle edge light, tileable
- **Galaxy backdrop:** deep space skybox with layered purple, blue and teal nebulae, dense starfield, a distant galactic core glow (8K HDRI)
- **War room:** dark command bridge around a holographic hex star map table, gold trim, faction banners, cinematic lighting (main-menu scene)

## 5b. Species portraits (image model)

One per species, for the dossier cards: *dramatic bust portrait of a [species description from its dossier], wearing [faction colors] regalia, cinematic rim light, deep-space nebula background, painterly sci-fi concept art, 4:5 vertical*. For example: "dramatic bust portrait of a ten-meter silicon stone giant with glowing magma veins, bronze and basalt regalia…" for the Brontar.

## 6. 2D UI art (image model prompts)

- **Mandate cards (8):** ornate sci-fi tarot-style card frame, a central glyph for the theme (herald trumpet-spire, envoy linked hands, cartel coin, foundry factory, muster star banner, archive scholar cap, insight all-seeing eye, dominion crown), gold filigree border, deep navy background, number in the corner
- **Faction emblems (16):** as below, plus feathered wing pair (Velkari), mushroom cap with spores (Kaas'tor), faceted prism gem (Iridane), cog with wrench (Grell), slit-pupil eye in a diamond (Tzar'khet), porcelain mask (Hesperine), twin mountain peaks (Brontar), black hole with a ring (Nhal'Vesh). Original eight: flat vector heraldic emblem, a single bold color on black: sun crown (Solari), hive-cell cluster with mandibles (Vrex), anvil and hammer (Kethari), crystal eye (Ny'thal), diamond coin ring (Orrin), flame in a shield (Cinder), hex shield circuit (Aegis), nautilus spiral wave (Thal'iss)
- **Action card art:** painterly sci-fi illustration, cinematic, dramatic lighting. One per card, for example "Overcharge Weapons: warship cannons glowing white-hot about to fire"
- **App icon:** golden ringed planet with a crown silhouette in front of a purple nebula, bold and simple, 1024×1024

## 7. Getting it into Unreal

1. **Base meshes:** generate each hull in a text-to-3D tool using the prompts above, then clean it up in Blender (decimate to budget, fix normals, set the pivot).
2. **Master material:** use one `M_Ship` with parameters for FactionColor, EmissiveColor and DamageAmount (lerp in a scorch texture). Make 8 material instances, one per faction.
3. **Hex board:** spawn tiles from the game's map data (axial q,r → world X = 173·(q + r/2), Y = 150·r for 100 cm hexes).
4. **Data:** the HTML game's `NT_DATA` block (units, techs, factions, mandates) is plain JSON-like data. Copy it into UE DataTables so both versions share the same rules.
5. **Mobile:** use the Mobile Forward renderer, baked lighting for the war-room scene, Niagara GPU sprites capped at a low count, and target 30–60 fps on a Pixel 9-class phone.
