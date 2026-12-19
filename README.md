# ComeRaidWithMe

Run `Launch-ComeRaidWithMe.bat` and open http://localhost:8000/. Use the PvM Simulator link on the homepage to open the simulator on the same origin as the Gear Planner.

The simulator is based on [Scim.GG](https://github.com/scimgg/scimgg), pinned at `cb45b804f6aa1498354ccaf84b28de4ac9e8b3b1`. Its MIT license and third-party notices are in [scim](scim/). The setup process generates the local cache and assets.

## Build the simulator

With Node.js 24, run these commands from the repository root on Windows.

```powershell
npm.cmd --prefix scim run check:lockfile
npm.cmd --prefix scim ci
npm.cmd --prefix scim run setup
npm.cmd --prefix scim run build
```

The launcher serves the build at `/scim/`. Gear Planner's **Save simulator preset** saves the current equipment and ammunition into the simulator's custom presets. Saving the loadout again updates its equipment while retaining the inventory in that preset. The earlier practice lobby is available at `/simulator/` for encounters pending migration.

## Develop an encounter

Use Scim's [contribution guide](scim/CONTRIBUTING.md) and [encounter architecture](scim/docs/architecture/encounters.md). Start from comparable implementations in `scim/src/encounters/` and cite the upstream revision when referencing implementation techniques. Record sourced mechanics and open questions in `scim/docs/encounters/`. Capture measured game behavior as test fixtures and keep sequencing in the encounter module. Use the upstream UI harness for changes to the interface and run the upstream typecheck, tests and build before shipping. Use the same workflow when porting existing practice encounters.
## OpenScim encounters

Run `node prepare-openscim.mjs` once to prepare the pinned OpenScim client and its public cache locally. Start ComeRaidWithMe with `Launch-ComeRaidWithMe.bat`, open the Simulator, and use any imported boss's statue or its entry in the encounter picker. The Scim setup panel lets you edit gear and inventory before starting the fight. OpenScim runs the fight under `/openscim-runtime/` and shares the Gear Planner's equipment presets on the same origin.

The encounter code is from [OpenScim revision `5a61ccb`](https://github.com/realkadera/OpenScim/tree/5a61ccb20997f035d79eceb71b1a654b403126f5) under its MIT option. The build includes the upstream license. Its game media is prepared by OpenScim's asset tooling.
