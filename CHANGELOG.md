# Changelog

## Simulator lobby and encounter corrections

- Placed gear and its presets beside Starting Inventory, with all-slot search and clear-equipment buttons in the top corners.

- Added editable starting equipment with gear presets, a clear-equipment tile, and a separate inventory reset. Lobby bosses reuse Boss Atlas rankings, artwork, tags, and effects.
- Added a paused start, immediate boss aggression, immediate prayer depletion feedback, persistent resource bars, boss speech, and depth-independent true tiles.
- Moved spellbook switching to the tab context menu and autocast to Combat Options.
- Loaded the native Giant Mole lair and restored skeletal animation playback for Scurrius and the Moons. Adjusted encounter projectiles, hazards, boss pursuit, Brutus telegraphs, Cerberus soul movement, and Hunllef audio and distance-based projectile timing.


## Unreleased

- Arranged lobby bosses in concentric rings with 8, 10, then 12 slots and scaled imported statues in proportion to their in-game models.
- Fixed imported boss portraits blinking when the Scim setup screen updates.
- Restored right-click clearing for equipment and inventory slots in the Scim setup screen.
- Moved the imported fights’ lobby and homepage links into their in-fight Menu.
- Added browser history and shareable URLs for the main planner pages and raid selections.
- Fixed black screens in imported fights by loading the OpenScim cache from its own runtime path and browser database.
- Integrated the OpenScim fights into Scim’s boss ring, encounter picker, and equipment setup panel. Fortis Colosseum uses a Manticore statue and Sol Heredit has a separate entry.
- Serve imported fights from a dedicated static path so the Scim lobby fallback cannot intercept their launch links.
- Added local OpenScim practice routes for Fortis Colosseum, Araxxor, Alchemical Hydra, Doom of Mokhaiotl, Maggot King, Phosani’s Nightmare, Corrupted Hunllef, and Mad Angel. The Scim lobby opens the OpenScim version of Mad Angel.
- Use the equipped melee attack type to break DPS ties and evaluate ranged weapon and necklace upgrades together within the raid budget.
- Improved raid setup search with style-specific candidates, exhaustive combinations for small pools, coordinated budget and switch exchanges, and a lower-switch alternative when close in combat time. Added a repeatable TFA worker benchmark.
- Search compact raid loadouts for required phase coverage when fully geared setups exceed the switch allowance.
- Prefer fewer gear switches at equal raid DPS and show items worn in every setup separately from carried switches.
- Kept raid-wide Best Setup gear relevant to the equipped attack style and made the report identify a single recommended setup per phase.
- Fixed raid-wide ranged ammo discovery, added Dragon defender as a conditional unlock, and refined affordable upgrades across shared gear setups at the switch limit.
- Raid-wide Gear Planner searches rank equipment by sustained DPS and recommend one separate special attack per setup. Shared weapons use one purchase and the Rondache must beat the raw DPS gain from alternative off-hands.
- Fixed Gear Planner include and exclude searches, added reward capes to Raid-wide Best Setup, and moved equipment-grid previews above the raid purchase table.
- Added phase-specific combat style requirements to raid-wide Gear Planner searches, with coverage-first time estimates, suggested encounters per loadout, and a shared switch limit.
- Fixed background startup for the Gear Planner’s raid-wide searches and enabled the existing foreground fallback on worker initialization errors.

- Delayed Mad Angel’s Smite by two ticks, extended sweeps to their diagonal arena halves, and added arena-wide explosions for missed blasts and a fast return flight for successful counters.
- Mad Angel’s sweep kicks up dust on impact, and the blast landing shadow is circular.
- Restored Mad Angel’s sweep telegraph and blast landing shadow in the 3D renderer.
- Ported Mad Angel's legacy combat and private-server cache presentation to Scim, including native Ardeaglais terrain, animations, graphics, and sounds.
- Arranged all Scim boss selectors in a ring around the lobby spawn, with the hardest encounters ahead.
- Added an original Mad Angel encounter to Scim with a custom arena, parry timing, sweep dodges, and ground hazards.
- Corrected the capitalization of Elite Void Mage and Elite Void Melee on the Progression Route.
- Exported full quests and skill level targets as automatically tracked RuneLite Goal Tracker tasks.
- Added a RuneLite Goal Tracker JSON export for the selected Progression Route and corrected the task list field used by the importer.
- Replaced the homepage Boss Atlas button’s decorative characters with the supplied icon.
- Added a Come Raid With Me homepage link to Scim’s desktop and mobile menus.

- Applied cache textures to new encounter terrain, scenery and models where the local cache defines them.
- Expanded casting to 73 supported combat and self-target spells, including nine thrall summons with native models and animations, with combination runes, rune-providing staves, weapon requirements, and target checks.
- Expanded native weapon specials to 34 player clips with 35 cast and impact effects, plus individual hitsplats and support for instant boosts, burns, delayed damage, healing and stat drains.

- Added Cerberus, Araxxor, and Mad Angel practice with cache models, arenas, and their major attack phases.
- Added separate Blood Moon, Blue Moon, and Eclipse Moon practice arenas with moving glyphs and encounter-specific specials.

- Added Obor, Corporeal Beast, and Vorkath practice with cache models and arenas. Vorkath includes acid, fireball, and Zombified Spawn phases, plus antifire supplies and Crumble Undead.

- Added Brutus practice with his field, directional charge and stomps, animations, and cache sounds.
- Added Crystalline and Corrupted Hunllef practice with selectable perfected weapons and armour tier, cache room and boss models, rotating attacks and protection, damaging floors, and tornadoes.

- Added solo Scurrius practice with cache models, animations, projectiles, debris, sounds, and sewer terrain.
- Replaced Sarachnis placeholders with cache models, animations, projectiles, and the Forthos Dungeon arena.
- Added twelve cache-backed weapon special animations and spot effects, plus healing and boss stat drains for supported specials.

- Added Gear Planner combat level imports and temporary practice level overrides.
- Added inventory-side Hitpoints, Prayer and special energy bars, with food and potion recovery previews, plus health bars for attacked encounter adds.
- Added cache icons for four spellbooks and inventory rune stacks with preset support. Standard elemental spells and Ancient combat spells consume carried runes.

- Fixed rainbow colors on Jad by separating WebGPU shaders for RGB scenery and RGBA animated models.

- Required Ctrl-drag to reorder prayers and preserved keyboard reordering.

- Smooth-shaded the player, equipment, bosses, healers, and cache model preview.

- Stopped using per-frame WebGPU completion callbacks to pace the arena and separated browser cadence from rendered FPS in Settings.

- Added a shared Performance render setting and an adapter and fallback readout. Detected software graphics now start at a smaller 3D resolution.
- Reduced shared arena draw and layout work, and skipped redundant collision tests during route searches.

- Added icon grids for common food, potions, and equipment in the lobby, using the arena inventory layout and scale.
- Added Marlin, Halibut, Anglerfish, other common food, and individual super stat potions to combat inventory.
- Limited high-DPI render targets and queued WebGPU frames so rendering load has less impact on combat and UI feedback.

- Added a persistent Simplified floor option for Jad practice that hides the decorative lava lines.

- Culled Fight Cave scenery by section, improved frame pacing, and added adaptive render scale for sustained frame-rate drops.
- Gave each living Jad healer a padded click target based on its animated position and native model bounds.

- Replaced the fixed arena model with a female avatar assembled from native Gear Planner wearables, with live equipment swaps and cache animation playback.

- Added Compare buttons to each Best Setup result to preview its gear and attack setup.

- Added Equip comparison to apply the current comparison gear and attack setup to the active Gear Planner loadout.

- Added a direct Gear Planner practice link and a 28-slot starting inventory editor with named presets.
- Added Ctrl-drag inventory swaps, immediate mouse-down item feedback, and right-click menu dismissal when the pointer leaves.

- Blend Jad?s fireball texture with per-pixel alpha and retry WebGPU on reload after an automatic fallback.

- Added the fireball?s mottled surface and a continuous fade on the boulder trail, using the OSRS Wiki animation clip as reference.

- Made cursor action tooltips update on pointer movement and kept prayer buttons stable across simulation ticks.
- Added right-click actions for arena targets, ground tiles, inventory items, and prayers.
- Show actual Yt-HurKot healing on Jad, including healing from tagged healers within four tiles.

- Fixed depth writes from Jad's translucent projectile faces so the fireball layers and boulder trail can blend.

- Aligned Jad's ranged and magic tells to a three-tick wind-up, locked protection at release, and rendered the layered cache fireball and falling boulder.
- Added RuneLite-style action tooltips and animated cache click crosses for arena attacks and movement.
- Added native TzTok-Jad and Yt-HurKot models and animations, cache projectile and healing effects, and playable Fight Cave terrain and collision. Jad starts engaged, and tagged healers must be moved out of healing range. Added optional text cues in Settings.
- Set the default sound-effects volume to 50%.
- Centered hitsplats on the struck model, placed their dark outline behind the white digits, and removed the inventory hover box.
- Raised the arena camera's follow point to the player's upper chest.
- Added cache sound effects for arena attacks, hits, protection prayers, equipment, supplies, and boss cues, with an independent volume control.
- Added separate queued-on, active, and queued-off prayer highlights and a 250 ms inventory click dim.
- Adopted the bundled Oldschool-SDK gameframe assets, desktop tab strip and mobile tab rails, scaled panel coordinates, and minimap orb placement in the shared arena.
- Capped the combat log width, moved resource orbs to the upper-right arena edge, and used the cache's dedicated orb icons. Resource, tab, prayer, inventory, and equipment icons follow the UI scale setting.
- Improved directional lighting and smoothed shading across item model faces in inventory and worn equipment icons.
- Removed the prayer tile highlight on hover. Inventory and equipment thumbnails now use each item's cache camera settings, front-facing depth, and item-specific lighting. Potion icons change as doses are consumed.
- Show a circle behind active prayers, with no gold border. Protection prayers use the prayer-panel artwork so their inactive icons have no circle.
- Fit the inventory and worn gear in the sidebar at default scale. Fixed clipped prayer icons and gave each protection prayer its own icon in the panel.
- Sized the combat sidebar from the UI scale setting and available height. Moved resources into the sidebar header, enlarged prayer icons, arranged worn gear by body position, and exposed weapon attack styles as direct buttons.
- Grouped the four resource orbs in a compact HUD beside the arena. Active protection prayers display the corresponding overhead sprite above the player.
- Centered inventory icons and removed cropping caused by the smaller equipment icon viewport.
- Fixed the Giant Mole arena tick failing when native animations were loaded. The walk animation now follows the boss movement used by the renderer.
- Reworked the combat HUD with Inventory, Worn Equipment, Combat Options, Prayers, Spellbook, and Settings panels; added interactive Hitpoints, Prayer, Run, and Special orbs with cache-sourced icons.
- Replaced plain damage circles with locally decoded OSRS cache hitsplat sprites for damage, blocked hits, poison, and healing; added local cache icon export for the player orbs.
- Replaced the themed custom HUD with the resizable OSRS gameframe arrangement from the supplied screenshots: native stone side panel, two rows of cache tab tiles/icons, native chat background, and cache orb plaques. Minimap rendering remains intentionally omitted for encounter practice.
- Added local inventory thumbnails rendered from cache item definitions and 3D models for Gear Planner equipment and common supplies; no runtime image requests were added.
- Added selectable Sarachnis to the shared arena. The 600 ms loop includes her four-attack web cycle, six-tick bind, two-tile reposition, Aranea boots interaction, 66%/33% spawn waves, and heal-on-successful-attack behavior.
- Special-attack energy costs now come from the Gear Planner calculator for its supported weapon specials, expanding beyond the former hand-listed weapons.
- Expanded spell selection and filtering from eight to twenty Standard elemental combat spells: strikes, bolts, blasts, waves, and surges. Added level/rune checks and inventory rune stocks for each tier.
- Melee attacks now route and resolve from two tiles with Longrange styles and Polearms, including wall-edge checks between the player and target.
- NPC attacks now roll OSRS-style attack and player defence rolls using NPC stats, player Defence/Magic levels, equipped defensive bonuses, defensive stances, and active defence prayers. Jad projectiles lock their hit roll with the protection prayer at release; the Mole and healer melee attacks use the same roll path.
- Smoothed enemy facing with continuous, frame-rate-independent angle interpolation. Mole and Jad turn toward the player without snapping, including after movement and burrow relocation.
- Added a shared encounter lobby and fullscreen combat client for Giant Mole and TzTok-Jad. Existing `jad.html` links forward to the common arena.
- Added Gear Planner loadout import, equipment swapping, combat-stat recalculation, starter consumables, prayer management and reordering, Standard combat spell filtering and casting, and selected weapon special attacks.
- Added persistent key rebinding, interface scaling, optional tick metronome, and movement-path marker.
- Moved Jad attack cues, healer targeting, and projectile prayer checks to the shared 600 ms encounter engine; added direct regression tests for loadout stats and both arena encounters.
- Documented that the shared first playable kit supports subsets of OSRS content; comprehensive combat parity, additional spellbooks/items, native equipment visuals, live-validated Jad timings, and the long-term encounters remain open roadmap work.
- Added a ranged TzTok-Jad practice encounter with attack tells, projectile prayer checks, four taggable healers, and a healer checkpoint.
- Added a playable local Giant Mole lair mode. The encounter uses cached floor elevations, blocked tiles and wall edges, including melee checks across walls.
- Added placed object export and collision overlays to the Cache Explorer. The movement validator can now check directional wall edges across the whole actor footprint.
- An engaged Giant Mole tries a cardinal step when the player walks underneath it and resumes melee when their tiles are side-adjacent. NPC pursuit uses the south-west footprint anchor, and player routes break closest-tile ties in OSRS world-coordinate order.
- Players can walk under Giant Mole and other NPCs unless their movement blocking is explicitly enabled. Shift-click targets the ground through the model.
- Giant Mole pursues the player one tile per tick after being attacked, respects its 3×3 footprint, and drops aggression on burrow. Chase steps use the native walk animation.
- Player movement uses consistent route priorities, corner clipping, and nearest-reachable fallback. Running follows both route steps visually. The browser and tests now load the same encounter engine.
- Rendered the twelve cache floor overlay shapes with all four rotations and separate colors for overlay and underlay faces.
- Added local cache terrain export and a four-plane height and paint preview in the Native Cache Explorer.
- Giant Mole tracks the player's rendered position while the player moves around it.
- Walking, running, and turning take priority over standing player attack poses.
- The arena camera follows the rendered player with OSRS-style lag behind the true tile.

## v0.2.6 Native Mole Animations

- Added native Giant Mole idle, attack, defend, burrow, emergence, and death playback. The local cache export also includes the walk sequence for future NPC movement.
- Kept the 600 ms combat engine and existing burrow outcomes. The renderer plays the departure at the old tile and the emergence at the destination.
- Added regression coverage for the exported sequences, model transforms, timing, and restart.
- Added standing development instructions and a simulator roadmap.

## v0.2.5 Mole Rotation Hotfix

- Validated baseline for this repository. Giant Mole uses the native static mesh, with procedural emergence and death feedback.

## Scim-based simulator integration

- Added the Scim UI, WebGL renderer, cache setup and encounter workflow as a pinned local source tree. The main launcher serves the Scim build alongside the existing site.
- Added Gear Planner export to native Scim equipment presets.

## All Quests

- Filled eight gaps in the quest catalogue, including the November 2026 Quest Month releases and Shades of Mort'ton.
- Alphabetized quest names by ignoring a leading A or The, and made Recipe for Disaster searchable by its full title.

## Scim encounter additions

- Added standalone TzTok-Jad practice in the native Fight Caves arena, with four Yt-HurKot healers, cache-backed attack cues, and Gear Planner presets.
