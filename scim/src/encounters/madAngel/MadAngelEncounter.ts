import type { NpcActor } from '../../core/actors/NpcActor';
import type { ArenaConfig } from '../../core/arena/ArenaConfig';
import { isNpcInMeleeRange, resolveAttackRequest } from '../../core/combat/npcAttackRequest';
import { getWalkableTiles, isWalkableTile } from '../../core/constants';
import { ACTIVE_ENCOUNTER_OUTCOME, type EncounterOutcome } from '../../core/encounters/outcome';
import type { EncounterSnapshot } from '../../core/encounters/snapshot';
import type {
  Encounter,
  EncounterCompletionOwnership,
  EncounterContext,
  EncounterEngineRules,
  EncounterNpcDefeat,
  EncounterTickResult,
  EnvironmentalDamage,
} from '../../core/encounters/types';
import { type EncounterVisualBatch, emitEncounterVisual } from '../../core/events/encounterVisual';
import { standardNpcCombatMove } from '../../core/npcCombatMovement';
import { mulberry32 } from '../../core/rng';
import { getMonsterFormulaStats } from '../../data/monsterData';
import { type Coordinate, PrayerType } from '../../types/simulation';
import {
  MAD_ANGEL_BOUNDS,
  MAD_ANGEL_EFFECTS,
  MAD_ANGEL_ID,
  MAD_ANGEL_KIND,
  MAD_ANGEL_NPC_ID,
  MAD_ANGEL_POSITION,
  MAD_ANGEL_START,
} from './assets';

type Sweep = { kind: 'sweep'; swing: number; side: number; direction: Coordinate; impact: number };
type Smite = { kind: 'smite'; impacts: number[] };
type Blast =
  | { kind: 'blast'; phase: 'outbound'; bounce: number; tile: Coordinate; impact: number }
  | { kind: 'blast'; phase: 'return'; bounce: number; launchTick: number };
type Special = Sweep | Smite | Blast;
type Punish = 'minimum' | 'maximum';

export interface MadAngelState {
  readonly enraged: boolean;
  readonly attack: Special['kind'] | null;
  readonly impactTick: number | null;
  readonly tiles: readonly Coordinate[];
}

const SPECIALS = ['sweep', 'smite', 'blast'] as const;
const BOSS_HP = 755;
const FALLBACK_TILES = new Set<string>();
for (let x = MAD_ANGEL_BOUNDS.minX; x <= MAD_ANGEL_BOUNDS.maxX; x++) {
  for (let y = MAD_ANGEL_BOUNDS.minY; y <= MAD_ANGEL_BOUNDS.maxY; y++) FALLBACK_TILES.add(`${x},${y}`);
}
const MELEE_PLAN = {
  formulaStyle: 'melee_slash',
  damageType: 'melee',
  attackKind: 'melee_slash',
  impactDelayTicks: 0,
  sourceDeathPolicy: 'cancel-before-impact',
} as const;

function sweepPosition(boss: NpcActor, tile: Coordinate, sweep: Sweep) {
  const [dx, dy] = sweep.direction;
  const x = tile[0] - boss.position[0] - 1;
  const y = tile[1] - boss.position[1] - 1;
  return {
    forward: x * dx + y * dy,
    side: (x * dy - y * dx) * sweep.side,
    distance: Math.max(Math.abs(x), Math.abs(y)),
  };
}

function sweepHits(boss: NpcActor, tile: Coordinate, sweep: Sweep) {
  const { forward, side } = sweepPosition(boss, tile, sweep);
  // The inclusive diagonal through the footprint separates the swing side from the safe half.
  return forward + side >= 0;
}

export class MadAngelEncounter implements Encounter {
  readonly kind = MAD_ANGEL_KIND;
  private outcome: EncounterOutcome = ACTIVE_ENCOUNTER_OUTCOME;
  private special: Special | null = null;
  private enraged = false;
  private opening = 0;
  private meleeCount = 0;
  private order = 0;
  private nextAttack = 0;
  private punish: Punish | null = null;
  private seed = 42;
  private random = mulberry32(this.seed);
  private tiles: Coordinate[] = [];

  getDefaultPlayerStart(): Coordinate {
    return [...MAD_ANGEL_START];
  }
  getIntroConfig() {
    return null;
  }
  getArenaConfig(): ArenaConfig {
    return { bounds: MAD_ANGEL_BOUNDS, walkableTiles: FALLBACK_TILES, collisionMap: null };
  }
  refineArenaConfig(config: ArenaConfig): ArenaConfig {
    const walkableTiles = new Set([...FALLBACK_TILES].filter((tile) => config.walkableTiles?.has(tile) ?? true));
    return { bounds: MAD_ANGEL_BOUNDS, walkableTiles, collisionMap: config.collisionMap };
  }
  getDefaultMechanicsConfig() {
    return {};
  }
  getSeeds() {
    return { angel: this.seed };
  }
  getOutcome() {
    return this.outcome;
  }
  getNpcDamageSourceLabel() {
    return 'Mad Angel';
  }
  resolveHazards() {
    return [];
  }

  reset(seeds?: Record<string, unknown>) {
    if (typeof seeds?.angel === 'number') this.seed = seeds.angel;
    this.random = mulberry32(this.seed);
    this.outcome = ACTIVE_ENCOUNTER_OUTCOME;
    this.special = null;
    this.enraged = false;
    this.opening = 0;
    this.meleeCount = 0;
    this.order = this.seed % SPECIALS.length;
    this.nextAttack = 0;
    this.punish = null;
    this.tiles = [];
  }

  createNpcs(): NpcActor[] {
    return [
      {
        kind: 'npc',
        id: MAD_ANGEL_ID,
        npcTypeId: MAD_ANGEL_NPC_ID,
        archetypeId: MAD_ANGEL_KIND,
        role: 'boss',
        alive: true,
        facing: 1536,
        size: 3,
        history: new Map(),
        alwaysShowHealthBar: true,
        position: [...MAD_ANGEL_POSITION],
        previousPosition: [...MAD_ANGEL_POSITION],
        vitals: { hp: BOSS_HP, maxHp: BOSS_HP },
        formulaStats: getMonsterFormulaStats(MAD_ANGEL_NPC_ID, { hitpoints: BOSS_HP }) ?? {
          levels: { attack: 150, strength: 230, defence: 175, ranged: 250, magic: 150 },
          offensive: { atk: 200, str: 11, ranged: 64, rangedStr: 6, magic: 280, magicStr: 180 },
          defensive: {
            stab: 60,
            slash: 80,
            crush: 40,
            rangedLight: 205,
            rangedStandard: 185,
            rangedHeavy: 165,
            magic: 185,
          },
          attributes: ['golem'],
        },
        combat: {
          attackSpeed: 1,
          attackRange: 1,
          attackStyle: 'melee',
          nextActionTick: 0,
          targetId: 'player',
          lastAttackTick: null,
          animations: { idle: 4588, walk: 4588, run: null, attack: null, death: 14448 },
        },
      },
    ];
  }

  getEngineRules(): EncounterEngineRules {
    return {
      consumePlayerGuaranteedMaxHit: () => {
        if (this.punish !== 'maximum') return false;
        this.punish = null;
        return true;
      },
      playerMinimumHit: (max) => {
        if (this.punish !== 'minimum') return 0;
        this.punish = null;
        return Math.ceil(max / 2);
      },
    };
  }

  moveNpc(actor: NpcActor, ctx: EncounterContext) {
    const player = ctx.world.getPlayer();
    if (
      actor.id !== MAD_ANGEL_ID ||
      !player?.alive ||
      this.special ||
      ctx.tick < this.nextAttack ||
      this.meleeCount >= 3 ||
      this.opening > 0
    )
      return [];
    return standardNpcCombatMove(actor, { ...ctx, random: this.random }, player);
  }

  processNpcTick(actor: NpcActor, ctx: EncounterContext): EncounterTickResult {
    const result: EncounterTickResult = { environmentalDamages: [] };
    const player = ctx.world.getPlayer();
    if (actor.id !== MAD_ANGEL_ID || !actor.alive || !player?.alive || this.outcome.phase !== 'active') return result;
    if (!this.special && !this.enraged && actor.vitals.hp <= 350) {
      this.enraged = true;
      this.opening = 3;
      const text = 'The Mad Angel becomes enraged';
      ctx.tickEvents.emit({
        type: 'overhead_text',
        anchor: { kind: 'actor', actorId: actor.id },
        overheadText: text,
        overheadCycle: 100,
      });
      ctx.tickEvents.emit({ type: 'game_message', kind: 'game', segments: [{ text }] });
    }
    if (ctx.tick < this.nextAttack || (this.special && this.special.kind !== 'blast')) return result;
    if (!this.special && (this.meleeCount === 3 || this.opening > 0)) {
      this.beginSpecial(actor, ctx);
      return result;
    }
    if (this.special?.kind === 'blast' && (this.special.phase === 'return' || this.special.impact === ctx.tick)) {
      return result;
    }
    if (!isNpcInMeleeRange(actor, player)) return result;
    const maxHit = player.activePrayer === PrayerType.ProtectMelee ? 5 : 31;
    const attack = resolveAttackRequest({
      attacker: actor,
      target: player,
      plan: { ...MELEE_PLAN, maxHit },
      random: this.random,
    });
    if (attack) result.npcAttacks = [{ ...attack, prayerReduction: { type: 'bypass' } }];
    if (!this.special) this.meleeCount++;
    this.nextAttack = ctx.tick + (this.enraged && !this.special ? 4 : 6);
    this.cue(ctx, 'melee');
    return result;
  }

  processPostTick(ctx: EncounterContext): EnvironmentalDamage[] {
    if (this.outcome.phase === 'resolving' && ctx.tick >= this.outcome.completionTick) {
      this.outcome = { ...this.outcome, phase: 'victory' };
    }
    const boss = ctx.world.getNpc(MAD_ANGEL_ID);
    const player = ctx.world.getPlayer();
    const special = this.special;
    if (!boss?.alive || !player?.alive || !special || this.outcome.phase !== 'active') return [];
    if (special.kind === 'smite') {
      if (special.impacts[0] !== ctx.tick) return [];
      const prayed = player.activePrayer === PrayerType.ProtectMagic;
      const perfect = prayed && player.prayerState.prayerActivationTicks[PrayerType.ProtectMagic] === ctx.tick;
      if (perfect) {
        this.punish = 'maximum';
        ctx.grantNextAttackSpeedup(player.id, 20);
      }
      this.impact(ctx, MAD_ANGEL_EFFECTS.smiteImpact, [ctx.playerPos]);
      const [, ...impacts] = special.impacts;
      this.special = impacts.length ? { ...special, impacts } : null;
      if (!this.special) this.nextAttack = ctx.tick + 3;
      return [
        {
          baseDamage: perfect ? 0 : prayed ? 10 : 40,
          attackType: 'magic',
          prayerReduction: { type: 'bypass' },
          source: 'Mad Angel smite',
        },
      ];
    }
    if (special.kind === 'blast' && special.phase === 'return') {
      if (ctx.tick >= special.launchTick) this.aimBlast(boss, ctx, special.bounce);
      return [];
    }
    if (ctx.tick !== special.impact) return [];
    if (special.kind === 'sweep') {
      this.impact(ctx, MAD_ANGEL_EFFECTS.sweepDust, this.tiles);
      const hit = this.tiles.some(([x, y]) => x === ctx.playerPos[0] && y === ctx.playerPos[1]);
      const { forward, side, distance } = sweepPosition(boss, ctx.playerPos, special);
      if (!hit && side < 0 && forward >= 0 && distance <= 3 && this.punish !== 'maximum') this.punish = 'minimum';
      const swing = special.swing + 1;
      if (swing < (this.enraged ? 6 : 4)) this.aimSweep(boss, ctx, swing, -special.side);
      else this.endSpecial(ctx.tick);
      return hit
        ? [
            {
              baseDamage: player.activePrayer === PrayerType.ProtectMelee ? [12, 17] : [24, 29],
              attackType: 'melee',
              prayerReduction: { type: 'bypass' },
              source: 'Mad Angel sweep',
            },
          ]
        : [];
    }
    const onTarget = special.tile[0] === ctx.playerPos[0] && special.tile[1] === ctx.playerPos[1];
    this.impact(ctx, MAD_ANGEL_EFFECTS.blastImpact, onTarget ? [special.tile] : this.arenaTiles());
    if (onTarget) {
      ctx.tickEvents.emit({ type: 'mad_angel_rebound' });
      emitEncounterVisual(ctx.tickEvents, {
        animations: [],
        graphics: [],
        projectiles: [
          {
            spotAnimId: MAD_ANGEL_EFFECTS.blast,
            sourcePosition: special.tile,
            target: { kind: 'actor', actorId: boss.id, size: boss.size, position: [...boss.position] },
            startDelayCycles: 0,
            endDelayCycles: 24,
            slope: 16,
            startOffset: 0,
            startHeight: 0,
            endHeight: 120,
          },
        ],
      });
      ctx.applyNpcImpact?.({
        attackerId: boss.id,
        targetId: boss.id,
        creditedToId: player.id,
        style: 'typeless',
        attackKind: 'typeless',
        rolledDamage: [18, 22],
        accuracySucceeded: true,
        sourceDeathPolicy: 'cancel-before-impact',
      });
    }
    if (!boss.alive || special.bounce >= 2) this.endSpecial(ctx.tick);
    else if (onTarget) {
      this.tiles = [];
      this.special = { kind: 'blast', phase: 'return', bounce: special.bounce + 1, launchTick: ctx.tick + 1 };
    } else this.aimBlast(boss, ctx, special.bounce + 1);
    return onTarget
      ? []
      : [
          {
            baseDamage: player.activePrayer === PrayerType.ProtectMagic ? 16 : 32,
            attackType: 'magic',
            prayerReduction: { type: 'bypass' },
            source: 'Mad Angel blast',
          },
        ];
  }

  private beginSpecial(boss: NpcActor, ctx: EncounterContext) {
    this.meleeCount = 0;
    if (this.opening > 0) this.opening--;
    const kind = SPECIALS[this.order++ % SPECIALS.length];
    if (kind === 'sweep') this.aimSweep(boss, ctx, 0, this.random() < 0.5 ? 1 : -1);
    else if (kind === 'blast') {
      this.aimBlast(boss, ctx, 0);
      this.nextAttack = ctx.tick + 3;
    } else {
      const delays = this.enraged ? [6, 10, 12] : [6];
      const clip = this.enraged ? 'enragedSmite' : 'smite';
      this.special = { kind, impacts: delays.map((delay) => ctx.tick + delay) };
      this.cue(ctx, clip, {
        graphics: [
          {
            spotAnimId: MAD_ANGEL_EFFECTS[clip],
            target: { kind: 'attached', actorId: boss.id },
            delayCycles: 0,
            height: 0,
          },
        ],
      });
    }
  }

  private arenaTiles(select?: (tile: Coordinate) => boolean): Coordinate[] {
    const tiles: Coordinate[] = [];
    const hasWalkability = getWalkableTiles() !== null;
    const { minX, maxX, minY, maxY } = MAD_ANGEL_BOUNDS;
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const tile: Coordinate = [x, y];
        if ((!hasWalkability || isWalkableTile(x, y)) && (select?.(tile) ?? true)) tiles.push(tile);
      }
    }
    return tiles;
  }

  private aimSweep(boss: NpcActor, ctx: EncounterContext, swing: number, side: number) {
    const dx = ctx.playerPos[0] - boss.position[0] - 1;
    const dy = ctx.playerPos[1] - boss.position[1] - 1;
    const direction: Coordinate = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy) || 1];
    boss.facing = (Math.round((Math.atan2(-direction[0], -direction[1]) * 1024) / Math.PI) + 2048) % 2048;
    const sweep: Sweep = { kind: 'sweep', swing, side, direction, impact: ctx.tick + (this.enraged ? 3 : 4) };
    this.special = sweep;
    this.tiles = this.arenaTiles((tile) => sweepHits(boss, tile, sweep));
    const name = side > 0 ? 'Right' : 'Left';
    const windup = this.enraged ? `enraged${name}` : name.toLowerCase();
    const clip = swing ? `${windup}Follow` : windup;
    this.cue(ctx, clip);
  }

  private aimBlast(boss: NpcActor, ctx: EncounterContext, bounce: number) {
    const [px, py] = ctx.playerPos;
    const [bx, by] = boss.position;
    const candidates = this.arenaTiles(
      ([x, y]) =>
        Math.max(Math.abs(x - px), Math.abs(y - py)) <= 5 &&
        !(x >= bx && x < bx + boss.size && y >= by && y < by + boss.size),
    );
    const tile = candidates[Math.floor(this.random() * candidates.length)] ?? [...ctx.playerPos];
    const flight = this.enraged ? 4 : 5;
    this.special = { kind: 'blast', phase: 'outbound', bounce, tile, impact: ctx.tick + flight };
    this.tiles = [tile];
    this.cue(ctx, 'blast', {
      projectiles: [
        {
          spotAnimId: MAD_ANGEL_EFFECTS.blast,
          sourcePosition: [bx + 1, by + 1],
          target: { kind: 'tile', position: tile },
          startDelayCycles: 0,
          endDelayCycles: flight * 30,
          slope: 28,
          startOffset: 0,
          startHeight: 120,
          endHeight: 0,
        },
      ],
    });
  }

  private endSpecial(tick: number) {
    this.special = null;
    this.tiles = [];
    this.nextAttack = tick + 2;
  }

  private cue(ctx: EncounterContext, clip: string, effects: Partial<EncounterVisualBatch> = {}) {
    emitEncounterVisual(ctx.tickEvents, {
      animations: [{ actorId: MAD_ANGEL_ID, clipId: clip, delayCycles: 0 }],
      projectiles: effects.projectiles ?? [],
      graphics: effects.graphics ?? [],
    });
  }

  private impact(ctx: EncounterContext, spotAnimId: number, tiles: readonly Coordinate[]) {
    emitEncounterVisual(ctx.tickEvents, {
      animations: [],
      projectiles: [],
      graphics: tiles.map((position) => ({
        spotAnimId,
        target: { kind: 'tile', position },
        delayCycles: 0,
        height: 0,
      })),
    });
  }

  onNpcDefeated(defeat: EncounterNpcDefeat, _ctx: EncounterContext, ownership: EncounterCompletionOwnership) {
    if (defeat.npcId !== MAD_ANGEL_ID) return;
    this.endSpecial(defeat.tick);
    if (ownership !== 'encounter-owned') return;
    this.outcome = {
      phase: 'resolving',
      decisiveTick: defeat.tick,
      completionTick: defeat.tick + 6,
      primaryActorId: MAD_ANGEL_ID,
      completionActorIds: [MAD_ANGEL_ID],
    };
  }

  getSnapshot(): EncounterSnapshot {
    const special = this.special;
    return {
      kind: MAD_ANGEL_KIND,
      state: {
        enraged: this.enraged,
        attack: special?.kind ?? null,
        impactTick:
          special?.kind === 'smite' ? special.impacts[0] : special && 'impact' in special ? special.impact : null,
        tiles: this.tiles,
      },
      visuals: {},
    };
  }
}
