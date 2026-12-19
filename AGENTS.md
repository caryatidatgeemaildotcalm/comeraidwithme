# ComeRaidWithMe development

ComeRaidWithMe is a personal OSRS PvM simulator. The validated starting point is v0.2.5 Mole Rotation Hotfix. The immediate milestone is native Giant Mole animation playback using the supplied OSRS cache and OpenRune decoder sources.

- Work autonomously through source inspection, implementation, regression tests, debugging, and verification. Ask for input only for genuine blockers or significant product decisions.
- Maintain Git history, `ROADMAP.md`, and `CHANGELOG.md`. Preserve previously validated behavior, keep dependencies local, and retain `Launch-ComeRaidWithMe.bat`.
- Use authentic OSRS models, animations, terrain, equipment, and interfaces. Target accurate combat, collision, pathfinding, and 600 ms game ticks.
- Use WebGPU as the primary renderer with a WebGL fallback and target a stable 60 FPS.
- Expand to Giant Mole, Sarachnis, Jad, Vorkath, Corrupted Hunllef, the Colosseum, the Inferno, and all four raids, including Ocellus.
- Integrate with the existing gear planner and DPS calculator.

Run the simulator regression suite from the project root with `node simulator/test.mjs`.
