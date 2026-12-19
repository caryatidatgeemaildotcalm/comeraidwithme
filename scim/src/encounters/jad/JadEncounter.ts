import type { NpcActor } from '../../core/actors/NpcActor';
import type { ArenaConfig } from '../../core/arena/ArenaConfig';
import { ACTIVE_ENCOUNTER_OUTCOME, type EncounterOutcome } from '../../core/encounters/outcome';
import type { EncounterSnapshot } from '../../core/encounters/snapshot';
import type {
  Encounter,
  EncounterCompletionOwnership,
  EncounterContext,
  EncounterNpcDefeat,
} from '../../core/encounters/types';
import { isNpcInMeleeRange } from '../../core/combat/npcAttackRequest';
import { emitEncounterVisual } from '../../core/events/encounterVisual';
import { standardNpcCombatMove } from '../../core/npcCombatMovement';
import { NpcDefinitionCollection } from '../../core/npcs';
import { createInfernoActor } from '../../npcs/inferno/actors';
import { createJad, jadDefinition, LIVE_JAD_EXECUTION, removeJadIfDue } from '../../npcs/inferno/jad';
import { createJadHealer, jadHealerDefinition } from '../../npcs/inferno/jadHealer';
import { mulberry32 } from '../../core/rng';
import type { Coordinate } from '../../types/simulation';
import { JAD_HEALER_NPC_ID, JAD_HEALER_POSITIONS, JAD_ID, JAD_NPC_ID, JAD_PLAYER_START, JAD_POSITION } from './arena';

const JAD_HP = 250;
const HEALER_THRESHOLD = 150;

// The shared Jad decision, cue and release stages also drive JalTok-Jad.
// See docs/encounters/jad-facts-spec.md for Fight Caves overrides.
export const FIGHT_CAVES_JAD_EXECUTION = {
  ...LIVE_JAD_EXECUTION,
  attackRange: 12,
  initialDelayTicks: 1,
  profiles: {
    magic: {
      ...LIVE_JAD_EXECUTION.profiles.magic,
      attack: { ...LIVE_JAD_EXECUTION.profiles.magic.attack, maxHit: 95 },
    },
    range: {
      ...LIVE_JAD_EXECUTION.profiles.range,
      attack: { ...LIVE_JAD_EXECUTION.profiles.range.attack, maxHit: 97 },
    },
    melee: {
      ...LIVE_JAD_EXECUTION.profiles.melee,
      attack: { ...LIVE_JAD_EXECUTION.profiles.melee.attack, maxHit: 97 },
    },
  },
} satisfies typeof LIVE_JAD_EXECUTION;

export class JadEncounter implements Encounter {
  readonly kind = 'jad';
  private outcome: EncounterOutcome = ACTIVE_ENCOUNTER_OUTCOME;
  private healedToFull = false;
  private batch = 0;
  private seed = 42;
  private random = mulberry32(this.seed);

  private readonly definitions = new NpcDefinitionCollection([
    jadDefinition.register({
      execution: FIGHT_CAVES_JAD_EXECUTION,
      shouldSpawnHealers: (hp, previousBatch, { world }) =>
        hp < HEALER_THRESHOLD &&
        (!previousBatch ||
          (this.healedToFull && !world.getNpcs().some((npc) => npc.alive && jadHealerDefinition.isActor(npc)))),
      spawnHealers: (parentId, ctx) => {
        this.healedToFull = false;
        const batch = ++this.batch;
        JAD_HEALER_POSITIONS.forEach((position, index) => {
          const id = 'fight-caves-healer-' + batch + '-' + index;
          const base = createInfernoActor('jad_healer', id, position);
          const formulaStats = base.formulaStats!;
          const actor: NpcActor = {
            ...base,
            npcTypeId: JAD_HEALER_NPC_ID,
            archetypeId: 'fight_caves_jad_healer',
            vitals: { hp: 60, maxHp: 60 },
            formulaStats: {
              ...formulaStats,
              levels: { attack: 140, strength: 100, defence: 60, ranged: 120, magic: 120 },
              offensive: { atk: 0, ranged: 0, magic: 0, str: 0, rangedStr: 0, magicStr: 0 },
              defensive: {
                stab: 0,
                slash: 0,
                crush: 0,
                rangedLight: 100,
                rangedStandard: 100,
                rangedHeavy: 100,
                magic: 100,
              },
              attributes: [],
            },
          };
          ctx.spawnNpc(
            createJadHealer({ id, position, spawnTick: ctx.tick, parentId, firstTurnTick: ctx.tick + 1 }, actor),
          );
        });
      },
    }),
    jadHealerDefinition.register({
      canSupport: (healer, jad) =>
        healer.combat.targetId === null
          ? isNpcInMeleeRange(healer, jad)
          : Math.max(
              jad.position[0] - healer.position[0],
              healer.position[0] - jad.position[0] - jad.size + 1,
              jad.position[1] - healer.position[1],
              healer.position[1] - jad.position[1] - jad.size + 1,
              0,
            ) <= 4,
      sampleHeal: () => 5,
      presentHeal: (jad, ctx) => {
        if (jad.vitals.hp === jad.vitals.maxHp) this.healedToFull = true;
        emitEncounterVisual(ctx.tickEvents, {
          animations: [],
          projectiles: [],
          graphics: [
            {
              spotAnimId: 444,
              target: { kind: 'actor', actorId: jad.id, size: jad.size, position: [...jad.position] },
              height: 0,
              delayCycles: 0,
            },
          ],
        });
      },
      melee: { formulaStyle: 'melee_crush', attackKind: 'melee_crush', impactDelayTicks: 0, maxHit: 14 },
    }),
  ]);

  getDefaultPlayerStart(): Coordinate {
    return [...JAD_PLAYER_START];
  }
  getIntroConfig() {
    return null;
  }
  getNpcDefinitions() {
    return this.definitions;
  }

  createNpcs(): NpcActor[] {
    const base = createInfernoActor('jad', JAD_ID, JAD_POSITION);
    const actor: NpcActor = {
      ...base,
      npcTypeId: JAD_NPC_ID,
      role: 'boss',
      archetypeId: 'fight_caves_jad',
      vitals: { hp: JAD_HP, maxHp: JAD_HP },
      formulaStats: {
        levels: { attack: 640, strength: 960, defence: 480, ranged: 960, magic: 480 },
        offensive: { atk: 0, ranged: 0, magic: 60, str: 0, rangedStr: 0, magicStr: 0 },
        defensive: { stab: 0, slash: 0, crush: 0, rangedLight: 0, rangedStandard: 0, rangedHeavy: 0, magic: 0 },
        attributes: [],
      },
    };
    actor.combat.attackRange = FIGHT_CAVES_JAD_EXECUTION.attackRange;
    return [createJad({ id: JAD_ID, position: JAD_POSITION, spawnTick: 0, targetId: 'player' }, actor)];
  }

  reset(seeds?: Record<string, unknown>) {
    if (typeof seeds?.jad === 'number') this.seed = seeds.jad;
    this.random = mulberry32(this.seed);
    this.outcome = ACTIVE_ENCOUNTER_OUTCOME;
    this.healedToFull = false;
    this.batch = 0;
  }
  getSeeds() {
    return { jad: this.seed };
  }
  resolveHazards() {
    return [];
  }

  moveNpc(actor: NpcActor, ctx: EncounterContext) {
    if (actor.id !== JAD_ID) return this.definitions.move(actor, { ...ctx, random: this.random });
    const player = ctx.world.getPlayer();
    if (!player?.alive || jadDefinition.getState(actor)?.pendingAttack) return [];
    return standardNpcCombatMove(actor, { ...ctx, random: this.random }, player);
  }

  removeNpcIfDue(actor: NpcActor, ctx: EncounterContext) {
    removeJadIfDue(actor, ctx);
  }
  processNpcTick(actor: NpcActor, ctx: EncounterContext) {
    return this.definitions.tick(actor, { ...ctx, random: this.random });
  }

  onNpcDefeated(defeat: EncounterNpcDefeat, ctx: EncounterContext, ownership: EncounterCompletionOwnership) {
    if (defeat.npcId !== JAD_ID || ownership !== 'encounter-owned') return;
    for (const npc of ctx.world.getNpcs()) {
      if (jadHealerDefinition.isActor(npc)) ctx.despawnNpc(npc.id);
    }
    this.outcome = {
      phase: 'resolving',
      decisiveTick: defeat.tick,
      completionTick: defeat.tick + 6,
      primaryActorId: JAD_ID,
      completionActorIds: [JAD_ID],
    };
  }

  processPostTick(ctx: EncounterContext) {
    if (this.outcome.phase === 'resolving' && ctx.tick >= this.outcome.completionTick) {
      this.outcome = { ...this.outcome, phase: 'victory' };
    }
    return [];
  }

  getSnapshot(): EncounterSnapshot {
    return { kind: 'jad', state: {}, visuals: {} };
  }
  getOutcome() {
    return this.outcome;
  }
  getDefaultMechanicsConfig() {
    return {};
  }
  getArenaConfig(): ArenaConfig {
    return {
      bounds: { minX: 0, minY: 0, maxX: 63, maxY: 63, width: 64, height: 64 },
      walkableTiles: null,
      collisionMap: null,
    };
  }
  getNpcDamageSourceLabel() {
    return 'JadAttack';
  }
}
