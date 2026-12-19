# PvM Simulator

## Shared encounter client

The arena gameframe uses the local Oldschool-SDK snapshot in `crwm-sdk-sources.zip` (`osrs-sdk.zip`, revision `04fdaee`). Its tab artwork, equipment and inventory panels, compass, orb layers, and Plain 11 font are bundled in `assets/sdk-ui`. The same archive contains the upstream license. The arena applies the SDK desktop and mobile tab positions, with an additional fit limit for small browser viewports. The minimap draws this simulator’s encounter geometry. Gear Planner loadouts, the Standard spellbook, and the simulator's practice controls remain available.

Run `Launch-ComeRaidWithMe.bat` from the project root and open `/simulator/`. Choose Giant Mole, TzTok-Jad, or Sarachnis in the lobby. The shared full-window client has a lobby return link and browser fullscreen control. `jad.html` redirects to the shared client for older bookmarks.

The arena tries WebGPU first and reports the active renderer, frame rate, and render scale in Settings. The 3D buffer stays within a 1080p pixel budget and can scale down further under sustained load. WebGPU checks for sustained queue stalls without waiting for a completion callback on every frame. The readout shows arena draws and browser callbacks separately, and combat and interface updates continue during rendering stalls. Settings offers Auto and Performance render quality in every encounter. Auto starts at a reduced resolution if it detects software graphics. Performance starts at half the usual 3D buffer dimensions while the HUD keeps its selected scale. The renderer readout identifies software mode when detected and shows the adapter and fallback reason when the browser provides them. The local launcher uses a secure-context loopback origin. An unavailable adapter or GPU error can trigger WebGL 2 fallback. A reload retries WebGPU unless the URL explicitly includes `webgl`.

Use **Practice this loadout** in Gear Planner or select a saved loadout in the simulator lobby. A second loadout can supply inventory switches. Edit the 28 starting slots before opening an encounter. Use the Food, Potions, and Equipment icon grids or search the full catalogue. The setup inventory uses the arena’s panel art, proportions, and UI scale. Choose a dose count before adding a potion. Save a named preset to keep the inventory and linked loadouts in this browser. Hold Ctrl while dragging between slots to swap them in the lobby or arena. Loadouts and account levels come from the Gear Planner's browser storage on the same origin, so open both apps with the same host and port. The gear panel changes equipment and attack style; the inventory panel uses carried gear and supported supplies. The combat calculator uses imported stats, equipment, prayers, weapon effects, and damage distributions.

The shared panels provide equipment, inventory, reorderable prayer, filtered spell, and settings panels. Settings include control rebinding, 50–200% interface scale, sound effect volume, tick metronome, and a movement path marker. `F1`–`F5` open panels, `Space` pauses, `X` uses a special, `R` toggles run, `1`–`3` select protection prayers, `E` eats, and `P` drinks a prayer potion. These can be rebound in Settings.

The arena plays local cache audio after the first click or keypress. `sound-effects.json` maps simulator cues to index 4 of the supplied LIVE cache. Some Sarachnis cues use the cache's shared spider sounds. To rebuild the WAV files, run `python simulator/sound_extract.py <cache.zip-or-LIVE-directory> <JagFx-launcher>` with JagFx CLI 3.0.0. The exporter also accepts `--all --output <directory>` for numeric exports of the full sound-effect index. [JagFx CLI](https://github.com/XsyeTopz-Enterprises/JagFx/releases/tag/v3.0.0)

The first playable kit supports twenty Standard elemental combat spells (strikes, bolts, blasts, waves, and surges), calculator-supported weapon special costs and damage, a starter set of consumables, and the prayers available from the calculator. NPC accuracy uses attack and defence rolls against the imported levels, armor, stance, and active defensive prayers. Melee Longrange styles and Polearms have two-tile reach, with wall-edge checks. It is a shared simulation interface, not complete live-client parity. Non-damaging spells, charged god spells, spellbooks beyond Standard, items without implemented special effects, precise per-item ranged attack distance, live validation of encounter stats and timings, and other encounters are still follow-up work. Jad's attacks and healer behavior use the shared 600 ms encounter engine.

Run `node simulator/test.mjs` and `python simulator/terrain_extract_test.py` for regression checks. The browser UI was exercised against a local server with synthetic Gear Planner browser-storage data. No external dependency install is needed for the local client.

## Female player appearance

The arena assembles a female player from the cache's identity kits and female wearable definitions. Worn gear and held weapon and shield meshes follow the equipment state. The renderer uses cache recolors, textures, body-part masking, and shared legacy animation clips. Rings and ammunition without wearable meshes have no visible part. Catalogue items without female models in the supplied cache are reported in Settings.

Regenerate the local player manifest, mesh archives, and textures with `python simulator/player_wearable_extract.py <cache.zip-or-LIVE-directory>`. The exporter reads the installed Gear Planner catalogue with Node.

## TzTok-Jad practice

Choose TzTok-Jad from the lobby or open `/simulator/arena.html?encounter=jad`. Jad starts engaged in the Fight Cave. Watch the native stomp and magic wind-up. Both attacks release three ticks after the tell starts, and the simulator checks protection at release. Settings offers optional text cues and a Simplified floor toggle that hides the raised lava lines to reduce rendering cost. The preference persists in this browser. All four Yt-HurKots use cache models and animations. Tag and lure them clear of Jad, since they can heal even while engaged with the player within four tiles. If they heal Jad to full and are then killed, they can return at the next threshold.

The cave floor, rock meshes, collision, NPCs, and effects come from the supplied LIVE cache. Regenerate them with `python simulator/jad_extract.py <cache.zip-or-LIVE-directory>`. The encounter uses fixed practice spawns. The three-tick tell is cross-checked against the supplied Inferno Trainer, and the protection check follows the OSRS Fight Cave guide. Distance-dependent impact timing still needs a live-game comparison. [OSRS Wiki Fight Cave guide](https://oldschool.runescape.wiki/w/Fight_Cave). The preceding Fight Cave waves are roadmap work.

## Sarachnis

Choose Sarachnis from the lobby. She attacks on a four-tick cycle, binds the player for six ticks every four standard attacks, and moves up to two tiles during the web attack. Aranea boots prevent the bind and reposition. Sarachnis heals on successful attacks and summons a melee and magic spawn as her health crosses 66% and 33%. Select the magic spawn to focus attacks on it. Attack and defence rolls use the same shared combat code as the other encounters. Her exact target priorities, web destination selection, and live combat stats still need validation.

## v0.2.6 Native Mole Animations

Run `Launch-ComeRaidWithMe.bat` from the project root and open `/simulator/`. The bundled animation data uses the local LIVE cache and the supplied OpenRune Extractor sequence names and frame decoding rules. The simulator plays idle, walk, melee attack, defend, burrow, emergence, and death.

To regenerate the animation data, run `python simulator/mole_extract.py <cache.zip-or-LIVE-directory>` from the project root. The ZIP must contain the `LIVE/main_file_cache.*` files. The exporter uses the Python standard library. Run `node simulator/test.mjs` to verify the asset, pose transforms, animation timing, and combat baseline.

### Encounter movement

The player routes around blocked terrain and NPCs with explicit movement blocking, with one step per 600 ms tick when walking and up to two when running. If a clicked ground tile is blocked, the player moves to a nearby reachable tile. Shift-click to walk under Giant Mole when its model covers the tile. Giant Mole starts neutral, uses direct chase steps after a hit, and disengages on burrow. Its chase respects the full 3×3 footprint.

For the playable lair, export region 27,81 with `--locations` and open the JSON using **Load local lair** on the simulator page. Player movement, the Mole's footprint, and melee reach use the loaded ground-plane collision. Orange outlines indicate static object blockers and wall edges. The simulator chooses reachable burrow destinations within the loaded region. **Use prototype arena** returns to the original board.

An engaged Mole tries one random cardinal step per tick while the player is underneath it after a ground click. The step has to clear terrain and can leave part of the Mole overlapping the player. Melee can resume from an adjacent tile. The simulator's attack command is its supported red-click interaction and suppresses this step while the player remains underneath.

## Local terrain preview

From the project root, run `python simulator/terrain_extract.py <cache.zip-or-LIVE-directory> 27 81 --output mole-lair.json`. Region `27,81` contains the Giant Mole spawn. Open `/simulator/asset-viewer.html`, choose the export, and select one of the four planes. The preview displays cache heights, overlay shapes and rotations, and flat paint colors. The export also retains tile flags for future collision work.

Add `--locations` to include placed objects and their base collision definitions. In the Explorer, use **Placed object outlines** and **Collision** to inspect rotated footprints, wall edges, and terrain blocking. The collision layer resolves bridge flags and shows the static cache layout. Object meshes, textures, and interactive state changes such as opening doors are future work.

Run `python simulator/terrain_extract_test.py` for terrain decoder regressions and `node simulator/test.mjs` for preview and simulator regressions.

## v0.1.0 foundation prototype

From the comeraidwithme directory run `python -m http.server 8000`, then open http://localhost:8000/simulator/ (or the new link on index.html). Do not open via file://. No external rendering dependency is required. Run `node simulator/test.mjs` with Node 20+.

The renderer uses a lightweight canvas 3D coordinate projection, not Three.js/WebGL. The simulation is separate from rendering. The original gear engine supplies weapon damage distributions, attack speed and DPS; NPC 5779 supplies HP, footprint, speed and max hit. Four weapon-only presets and shared combat level are supported. Seeded randomness and tick commands permit deterministic tests; there is no exported replay UI yet.

Not a mechanically verified OSRS replica: arena layout, burrow chance/locations, NPC stationary behavior, incoming damage (uniform roll without defence), prayer drain, food timing and pathfinding are approximations. No full equipment import, run energy, projectile timing, authentic models/animations, or advanced encounters. Browser interaction has not been tested in this build. Do not use this prototype to learn exact encounter timing yet.

## v0.2.0 preview
From the simulator directory run `npm install` then `npm run setup` (requires Node.js and internet once). Serve the parent comeraidwithme directory with `python -m http.server 8000` and open http://localhost:8000/simulator/. Use `?webgl` to force WebGL 2. WebGPU requires a supported browser and secure context (localhost qualifies). Middle drag/arrow keys orbit; wheel zoom; left click moves or attacks. Space pauses. Tab hiding pauses. Existing simulator-bundle.js is retained as legacy code. Models are placeholders. This preview has not been browser-tested; the dependency could not be downloaded in the build environment. No authentic context menu, animations, worker, or asset decoder yet.

## v0.2.1 Native Cache Explorer
After npm install and npm run setup, serve the project root with Python HTTP server and open /simulator/asset-viewer.html. The bundled static Giant Mole geometry was extracted from the supplied LIVE cache (models 12076, 12075, 12074, 12077). No full cache is bundled. To regenerate locally: `python cache_extract.py /path/to/cache.zip`. To export other known index-7 IDs: `python cache_extract.py /path/to/cache.zip --models 123 456 --output other.json`, then select the JSON in the viewer. The extractor supports raw, BZIP2 and GZIP groups and four static geometry layouts; only FF FE is validated on the Mole. No general NPC search, texture/alpha rendering, animation, or index 25 support yet. The combat arena still uses placeholders. Browser/GPU testing is pending. The dependency JARs are not redistributed.
