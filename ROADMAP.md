# Development roadmap

Scim is the simulator for all new encounter work. Mad Angel uses the legacy combat rules and the private-server cache's Ardeaglais arena, model, animations, graphics, and sounds.
The Scim lobby has one selectable statue for each registered boss family, arranged by difficulty around the spawn.

TzTok-Jad practice has native NPC animations and effects plus Fight Cave scenery and collision. The default kit can complete the encounter by tagging and drawing all four healers away. Jad snapshots protection at projectile release after a three-tick tell. Live comparisons for distance-dependent projectile impact timing and the preceding Fight Cave waves remain open.

Native Giant Mole idle, walk, attack, defend, burrow, emergence, and death playback is implemented. Verify the arena tick and animation transitions together when changing the shared renderer.

The shared HUD uses the bundled Oldschool-SDK gameframe and resize coordinates. Its minimap reflects the simulator's encounter tiles. Inventory and equipment use the bundled model-rendered atlas. Inventory icon rendering fidelity is still open.

1. Build a shared encounter client around a tested OSRS-like 600 ms combat loop. The Mole and Jad now use the same UI, movement, player kit, and encounter command flow. Keep each encounter's mechanics in encounter-specific modules.
2. Current client milestone: choose Mole, Jad, Sarachnis, solo Scurrius, Brutus, Obor, Corporeal Beast, Vorkath, either Hunllef, Cerberus, Araxxor, Mad Angel, or any of the three Moons from the lobby; fullscreen shared client in the cache-backed resizable OSRS gameframe layout; Inventory, Worn Equipment, Combat Options, Prayers, Spellbook, and Settings tabs; cache-derived item thumbnails, chat panel, minimap, player orbs, and hitsplats. Gear Planner launch links, loadouts, inventory presets, slot swaps, starter consumables, prayer selection/reordering, temporary combat levels, inventory rune stacks, Standard, Ancient, Lunar, and Arceuus casting from carried runes, supported specials, key rebinds, metronome, and path marker work. Continue expanding item/spell coverage and validate mechanics against OSRS.
3. Improve parity in layers: live-validated ticks and damage rolls; per-item ranged reach; projectile, collision, and pathfinding edge cases; supplies, run energy, and equipment effects. NPC accuracy now compares attack and defence rolls using skills, armor, stance, and prayers. Melee Longrange styles and Polearms can attack from two tiles. Validate encounter-specific stats and edge cases against live OSRS. The player now uses cache-backed female wearables that update with equipment swaps. Expand item-specific player animation coverage. Expand supported spells, prayer books, and specials.
4. Finish NPC cache decoding for authentic models and animations, extend cache terrain with multi-region coverage and live-game comparisons, and evaluate WebGPU with WebGL fallback against stable 60 FPS.
5. Implement mechanically distinct encounters incrementally: Sarachnis, Scurrius, and TzTok-Jad now use the shared client; validate both against live encounter behavior and then add Fight Caves, Colosseum, Inferno, Chambers of Xeric, Theatre of Blood, Tombs of Amascut, and the fourth raid with Ocellus. Validate each encounter before moving on; the shared UI does not imply the encounter mechanics are complete.

The new practice encounters need live-game parity checks for tick timing, damage, hazard geometry, and audio cues. Continue expanding weapon special effects and castable spells across all four books.

## Encounter reference footage

The practice encounters have gameplay references for [Giant Mole](https://www.youtube.com/watch?v=Tl1aNgoO2hs), [Jad](https://www.youtube.com/watch?v=4eG3sigC4rw), [Sarachnis](https://www.youtube.com/watch?v=4R_N5pRa3VE), [Scurrius](https://www.youtube.com/watch?v=BFfuABHzq4k), [Brutus](https://www.youtube.com/watch?v=U-Njc7q6cIs), [Obor](https://www.youtube.com/watch?v=6kF1MV6GGA4), [Corporeal Beast](https://www.youtube.com/watch?v=Z-eny2uOBOU), [Vorkath](https://www.youtube.com/watch?v=oiMaE1lIieo), [Crystalline Hunllef](https://www.youtube.com/watch?v=vNXblQ3VM90), [Corrupted Hunllef](https://www.youtube.com/watch?v=6twm5s6DZHg), [Cerberus](https://www.youtube.com/watch?v=-HMKjSXsOT0), [Araxxor](https://www.youtube.com/watch?v=wAh52jaG8X0), [Mad Angel](https://www.youtube.com/watch?v=tvDagTd-sqs), and [Blood, Blue, and Eclipse Moon](https://www.youtube.com/watch?v=UlLZ4L9etsI).

The current corrections use native sequence IDs and cross-check mechanics against OpenRune encounter scripts and published guides. Full runs compared frame by frame remain open, particularly the Moon special phases, Mad Angel's sweep and blast patterns, Cerberus soul positions, and projectile timing by distance.

## Scim-based simulator

Eight OpenScim encounters are available from the shared Scim boss ring and encounter picker. The Scim setup panel prepares the loadout, and the pinned OpenScim runtime starts the fight under `/openscim-runtime/` on the same origin as the Gear Planner.

The main entry point launches the pinned Scim build. The Gear Planner writes named custom equipment presets to its local storage format. Port the earlier encounters through Scim's encounter registry in evidence-backed slices, starting with TzTok-Jad. Jad wave 63 is available in Scim. Native Giant Mole and the remaining legacy encounters are pending ports. Keep native-rendering and replay checks with each port.

## Gear Planner verification

The 1,200m TFA worker benchmark uses fixed price inputs and checks Ocellus melee and ranged coverage at two and eight switches. Compare identical equipped gear, phase settings, prayers, and ammunition against external calculators before attributing a DPS difference to the search. Establish additional fixed-budget fixtures for TOA, TOB, and COX as their optimization cases are verified.
