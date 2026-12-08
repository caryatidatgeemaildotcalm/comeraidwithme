# Gear Planner v32.1: boss data and modeling

## Boss statistics and scaling

The established icon-only Combat Stats and Defensive Stats rows are
retained. Other displays size, attack speed, flat armour, elemental
weakness and attack style. Cannon, thrall, poison, venom, freeze and burn
immunities are grouped together. Details contains only Current Defence,
Minimum Defence, Type and Max Hit. Offensive strength bonuses and internal
attack/defence rolls have not been removed from calculations.

Type denotes a combat-relevant bane attribute rather than physical
species. Without one, the display is "---". Unavailable information
is marked unverified rather than inferred from a monster's name.

Raid encounter lists use canonical monsters from the deployed OSRS Wiki
DPS calculator. The catalogue follows the requested encounter grouping and contains 13
ToA targets, 21 CoX targets, 11 ToB targets and 25 TFA targets. Two are
selectable explanatory entries rather than calculated combat targets.
Theatre of Blood offers Entry, Normal and Hard modes. Chambers of Xeric
offers Normal and Challenge Mode. Relevant team-size settings are passed
to the native scaling engine. ToA raid level and path level affect HP
and rolls rather than incorrectly increasing base skill levels. The
planner honors the user's custom ToA rule: the maximum Defence drain is
20 levels from the configured starting Defence. This is a deliberate
planner policy, not a claim that all Wiki-specified encounter caps are
20. Manual reductions reproduce the order and integer rounding of the
Wiki calculator with that custom floor.

Archive team HP tables are stored explicitly for flying/grounded Archive
Guardian, Ezekiel, Bork, the Smorks, Moia, Dreadnoth, Xarth and Ocellus
phases 1/3, and available Undead Binder sizes. Missing or unverified
team-size tables retain engine base HP. TFA defence floors use 60% of base
Defence where applicable and a floor of 150 for Ocellus P3/P4. Verzik's
native no-drain rule and Sotetseg's floor of 100 are retained.
Where no specific regeneration interval is known, the model uses the
standard NPC interval as an estimate; manual overrides remain available.

## Magic and phase mechanics

Standard, Ancient and Arceuus combat spells are filtered by spellbook,
Magic level (including modeled boosts), attack style, and autocast
compatibility. Explicit spell choices are respected. Auto evaluates
eligible spells against each phase. Built-in weapon attacks do not
inherit a previously selected manual spell. The native Wiki engine
evaluates elemental weakness, damage and accuracy modifiers, equipment,
demonbane/dragonbane/undead effects and its supported raid phase rules.
Charge, Mark of Darkness, sunfire runes and the TFA fragment settings
are integrated. The spellbook selection assumes it is unlocked;
quest completion and rune inventory are not independently audited.

Added planner safeguards include Nylo style immunity in Vasilias and
Prinkipas phase rows, Ezekiel earth-spell guaranteed accuracy at 75+
Magic attack bonus, Archive Guardian immunity to Eye of Ayak defence
bonus drain, and Tekton's first hammer/maul and minimum BGS drain rules.
The existing expected-value special attack simulation, energy recovery,
Rondache charge simulation, and defence drain mechanics are retained.
The native engine supplies supported Olm, Guardian mining, Vespula,
Dawnbringer, Bork/Smork and Ocellus damage rules. For manual and special
attack rules, the planner may supplement the installed engine.

## Raid-wide optimization

A bounded shared-budget search maximizes the combined normalized best
DPS across selected encounters. Each encounter has equal objective
weight; variants selected by the user count independently. Candidate
moves include individual slots, styles, ammunition, named gear sets and
permanent prayer/heart unlocks. Equipment eligibility uses the verified
requirements database; unknown gear is not assumed equippable. Each
unique final acquisition is counted once across every saved loadout.
Starting equipment and owned items are available without a new purchase.
Intermediate candidates do not consume budget. Untradeable unlocks
remain conditional and known fixed fees are included. Resale is not
credited in the raid-wide route to avoid assuming gear can be sold while
another loadout still needs it. Ranged ammo operating costs are separate
from capital equipment cost and use the strongest available/recommended
Ava device under the existing assumptions. Magic rune and charge
consumption is not included in equipment budget.

This is a heuristic, not an exhaustive global optimization guarantee.
The objective is encounter DPS, not a guaranteed minimum total raid
completion time. Values assume sustained attack uptime in the selected
phase unless a native engine mechanic supplies a damage restriction.
Complete raid timelines, inter-phase transitions, running/downtime,
other players' DPS, movement, healing, mechanics requiring timed player
interactions (e.g. the full Dagon'hai fight), and all possible incoming
damage patterns are not simulated. Some encounter variants still need
specific phase mechanics, immunity details, max-hit or regeneration
verification. The generic Bosses tab has deliberately not been added;
that is the next feature after the requested boss list is provided.

## Reference sources
- https://oldschool.runescape.wiki/w/Tombs_of_Amascut
- https://oldschool.runescape.wiki/w/Chambers_of_Xeric/Strategies
- https://oldschool.runescape.wiki/w/Theatre_of_Blood/Strategies
- https://oldschool.runescape.wiki/w/The_Fractured_Archive/Strategies
- https://oldschool.runescape.wiki/w/Archive_Guardian
- https://oldschool.runescape.wiki/w/Ezekiel
- https://oldschool.runescape.wiki/w/Bork
- https://oldschool.runescape.wiki/w/Moia
- https://oldschool.runescape.wiki/w/Dreadnoth_the_Jellied
- https://oldschool.runescape.wiki/w/Xarth
- https://oldschool.runescape.wiki/w/Ocellus
- https://oldschool.runescape.wiki/w/Combat_spells
- https://oldschool.runescape.wiki/w/Autocast
- https://oldschool.runescape.wiki/w/Tekton
- https://github.com/weirdgloop/osrs-dps-calc
- https://prices.runescape.wiki/api/v1/osrs/mapping
- https://prices.runescape.wiki/api/v1/osrs/latest

Underlying game data and DPS mechanics are from the Wiki calculator.
The existing engine and its license are not replaced by this update.

## v32.1 encounter-specific settings

The ordered encounter/target catalogue is independent from canonical engine
NPC names and mode suffixes. ToB mode still controls actual NPC IDs and
scaling; CoX Challenge Mode still passes its mode flag to engine scaling.
Older saved target keys and defence-cap overrides are migrated when a
matching target is present. Target controls and selections persist locally.
The same target settings are used by current DPS, TTK, single-target
upgrades, raid comparisons and shared-budget optimization.

- **Overly Draining:** ToA raid-wide policy. Energy-consuming weapon
  specials cost 100% instead of their ordinary cost. Non-energy shield
  mechanics and Soulreaper stacks are not converted into energy costs.
  Liquid adrenaline is not simulated separately.
- **Bork:** the slider controls the actual upstream phase input. Smorks'
  remaining HP above 75%, 75–51%, 50–26% and 25% or less give flat
  armour 8, 10, 12, 14 and magic resistance 0, 2, 4, 6 respectively.
  Bork (Stunned) uses the engine's separate stunned distribution.
- **Ocellus P3:** optional backstab multiplies each individual hitsplat
  by 1.1 with integer rounding, using the engine distribution. Untether
  disables backstab and melee; the native airborne phase stats apply.
- **Ocellus P4:** independent damage and cooldown switches. Damage uses
  the installed Wiki engine's native explosion formula: 2 / base attack
  speed times damage with its existing rounding. The dodge switch
  subtracts three ticks from the effective attack cooldown, with a
  minimum of two ticks. Thus a six-tick weapon becomes three ticks,
  not two. The damage and speed options can be tested independently.
  The P3/P4 shared HP pool is not counted twice: P3 TTK ends at the
  25% threshold; P4 begins at that threshold. Normal TTK uses the
  native static hit-distribution recurrence (with a phase HP boundary).
  The special attack simulation tracks the threshold and current HP.
  These represent sustained selected-condition combat, not a timeline
  of alternating Ocellus attacks or void-explosion windows.
- **Verzik P2:** optional one lost tick per three melee attacks, modeled
  as an average 1/3 tick per attack (including melee weapons used in
  the special attack model). Ranged/magic attacks are unaffected.
  This is the requested average step-back assumption, not a tick-by-
  tick movement, attack-pattern or bounce simulator.
- **Guardians:** Party Mining Level is a numeric input shown only for
  Guardian; the total party Mining levels go into the native CoX
  monster scaling. It is distinct from the player's Mining skill.
- **Kephri, Zebak, Warden P2:** additional toggles use canonical NPC
  variants for final Kephri phase, enraged Zebak, and exposed core.

### Unavailable targets
Warden P1 is not directly attackable; Obelisk is the phase-one damage
target. The installed engine and available Wiki stat block do not
provide a dependable combat stat block for the attackable inert
guardian add (the separately documented NPC 16657 is noncombat).
Both requested entries are selectable and show an explanation rather
than inaccurate DPS/TTK, and cannot be selected for gear optimization.
Inert Guardian needs verified HP, Defence, bonuses and weakness data.

### Additional mechanic references
- https://oldschool.runescape.wiki/w/Tombs_of_Amascut/Strategies
- https://oldschool.runescape.wiki/w/Bork
- https://oldschool.runescape.wiki/w/The_Fractured_Archive/Strategies
- https://oldschool.runescape.wiki/w/Ocellus
- https://oldschool.runescape.wiki/w/Inert_Guardian
- https://oldschool.runescape.wiki/w/Theatre_of_Blood/Strategies
- https://oldschool.runescape.wiki/w/Guardian_(Chambers_of_Xeric)
- https://github.com/weirdgloop/osrs-dps-calc
