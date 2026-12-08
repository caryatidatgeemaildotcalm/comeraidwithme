# Atlas maintenance, based on the user's verified raid-wide build

## Verification
- All 82 mapped inventory images returned valid PNG data.
- All 16 checked animated GLB addresses returned GLB files with animation channels.
- Both audio URLs and all three Moon video URLs returned successful range responses with valid media headers.
- All selectors, previous/next wraparound, viewer disposal, music source addresses,
  all mapped drop rows and Moon video/model switches passed a DOM integration test.
- Snakeling's camera targets the measured center of the animated morph frames
  rather than the bind pose: (-0.012, 0.60, 0.05) m, with 4.4m orbit distance.
- JavaScript syntax and rebuilt preview script checked.
- All 17 original planner files were byte-identical to the supplied archive.
- A full graphical rendering check was not possible in the local environment
  because its Chromium executable was unavailable. Remote media rendering
  still depends on browser/network/WebGL support.

## Sources
- Item inventory images and rare reward tables: corresponding OSRS Wiki pages.
- https://oldschool.runescape.wiki/w/The_Mimic
- https://oldschool.runescape.wiki/w/Hespori
- https://oldschool.runescape.wiki/w/Blood_Rush_(music_track)
- https://oldschool.runescape.wiki/w/Call_of_the_Tlati
- https://oldschool.runescape.wiki/w/Phoenix
- https://oldschool.runescape.wiki/w/Pet_Snakeling
- https://oldschool.runescape.wiki/w/TzRek-Jad
- https://oldschool.runescape.wiki/w/Nid
- NPC model/animation manifests: https://osrsclans.cc/api/v1/osrs/npcs/{id}/models
- Blood, Blue and Eclipse Moon published idle loops: their respective OSRS Wiki pages.
