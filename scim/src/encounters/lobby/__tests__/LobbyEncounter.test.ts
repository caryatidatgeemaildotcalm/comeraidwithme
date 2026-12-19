import { describe, expect, it } from 'vitest';
import type { Encounter } from '../../../core/encounters/types';
import { SimulationEngine } from '../../../core/SimulationEngine';
import { VARDORVIS_NPC_ID } from '../../../npcs/vardorvis/vardorvis';
import { SOL_NPC_ID } from '../../../npcs/colosseum/constants';
import { MANTICORE_NPC_ID } from '../../../npcs/colosseum/manticore';
import { createProjection3D } from '../../../render/projections/Projection3D';
import { createUnusedPlayerControlOps } from '../../../test/helpers/playerControlStubs';
import { canonicalEncounterKind, ENCOUNTER_CATALOG, VARDORVIS_KIND } from '../../catalog';
import { OPEN_SCIM_BOSSES } from '../../openScim';
import { encounterDefaultCamera } from '../../presentationModules';
import { LobbyEncounter } from '../LobbyEncounter';
import { LOBBY_BOSS_NPCS, LOBBY_CENTER, LOBBY_NPC_ENCOUNTERS } from '../metadata';

function statueCenter(boss: (typeof LOBBY_BOSS_NPCS)[number]): { x: number; y: number } {
  return { x: boss.position[0] + 1.5, y: boss.position[1] + 1.5 };
}

describe('lobby statue layout', () => {
  const walkable = new LobbyEncounter().getArenaConfig().walkableTiles ?? new Set<string>();
  const isWalkable = (x: number, y: number) => walkable.has(`${x},${y}`);

  it('has one selectable statue for each registered boss family', () => {
    const expected = ENCOUNTER_CATALOG.filter((entry) => entry.registered && entry.kind !== 'lobby').map(
      (entry) => entry.kind,
    );
    expected.push(...OPEN_SCIM_BOSSES.map((boss) => boss.kind));
    const kinds = LOBBY_BOSS_NPCS.map((boss) => LOBBY_NPC_ENCOUNTERS[boss.actorId].encounterKind);
    expect(kinds.map(canonicalEncounterKind).sort()).toEqual(expected.sort());
    expect(LOBBY_BOSS_NPCS.every((boss) => boss.available)).toBe(true);
  });

  it('gives Fortis Colosseum and Sol Heredit separate statues', () => {
    const statueFor = (kind: string) => LOBBY_BOSS_NPCS.find((boss) => LOBBY_NPC_ENCOUNTERS[boss.actorId].encounterKind === kind);
    expect(statueFor('colosseum')?.npcTypeId).toBe(MANTICORE_NPC_ID);
    expect(statueFor('sol_heredit')?.npcTypeId).toBe(SOL_NPC_ID);
  });

  it('fills the eight-slot inner ring before using the ten-slot outer ring', () => {
    const distance = (boss: (typeof LOBBY_BOSS_NPCS)[number]) => {
      const center = statueCenter(boss);
      return Math.round(Math.hypot(center.x - LOBBY_CENTER.x, center.y - LOBBY_CENTER.y));
    };
    const rings = new Map([7, 12].map((radius) => [radius, LOBBY_BOSS_NPCS.filter((boss) => distance(boss) === radius)]));
    expect(LOBBY_BOSS_NPCS).toHaveLength(16);
    for (const [radius, bosses] of rings) {
      expect(bosses).toHaveLength(8);
      const slots = radius === 7 ? 8 : 10;
      const bearings = bosses.map((boss) => {
        const center = statueCenter(boss);
        const angle = Math.atan2(center.x - LOBBY_CENTER.x, center.y - LOBBY_CENTER.y);
        const slot = angle * slots / (2 * Math.PI) + 0.5;
        expect(slot).toBeCloseTo(Math.round(slot), 9);
        return (Math.round(slot) + slots) % slots;
      });
      expect(new Set(bearings).size).toBe(bosses.length);
    }
    const ahead = [...(rings.get(7) ?? [])].sort((a, b) => b.position[1] - a.position[1]).slice(0, 2);
    expect(ahead.map((boss) => LOBBY_NPC_ENCOUNTERS[boss.actorId].encounterKind).sort()).toEqual(['colosseum', 'zuk']);
  });

  it('turns every statue to face the center', () => {
    for (const boss of LOBBY_BOSS_NPCS) {
      const center = statueCenter(boss);
      // OSRS angles: 0 south, 512 west, 1024 north, 1536 east. Facing the center points back along
      // the statue's offset from it.
      const toward = Math.atan2(center.x - LOBBY_CENTER.x, center.y - LOBBY_CENTER.y);
      const expected = Math.round((((toward / (2 * Math.PI)) * 2048) % 2048) + 2048) % 2048;
      expect(boss.facingAngle, boss.actorId).toBe(expected);
    }
  });

  it('blocks each statue, keeps the north pathway open between Inferno and Colosseum, and reaches every statue', () => {
    for (const boss of LOBBY_BOSS_NPCS) {
      const center = statueCenter(boss);
      expect(isWalkable(Math.floor(center.x), Math.floor(center.y)), boss.actorId).toBe(false);
    }
    // The north pathway runs from the center to the arena edge between Inferno and Colosseum.
    for (let y = 26; y <= 40; y++) expect(isWalkable(31, y), `north pathway tile 31,${y}`).toBe(true);

    const start = new LobbyEncounter().getDefaultPlayerStart();
    const reached = new Set([`${start[0]},${start[1]}`]);
    const queue: [number, number][] = [start];
    while (queue.length > 0) {
      const [x, y] = queue.shift() as [number, number];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const key = `${x + dx},${y + dy}`;
        if (!walkable.has(key) || reached.has(key)) continue;
        reached.add(key);
        queue.push([x + dx, y + dy]);
      }
    }
    for (const boss of LOBBY_BOSS_NPCS) {
      const center = statueCenter(boss);
      const beside = [...reached].some((key) => {
        const [x, y] = key.split(',').map(Number);
        return Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y) < 3.5;
      });
      expect(beside, `${boss.actorId} reachable from the start tile`).toBe(true);
    }
  });

  it('shows every statue in the default lobby camera', () => {
    const camera = encounterDefaultCamera('lobby');
    const [startX, startY] = new LobbyEncounter().getDefaultPlayerStart();
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
    ]) {
      const projection = createProjection3D(
        { ...viewport, dpr: 1 },
        { yaw: camera.yaw, pitch: camera.pitch, fovScale: camera.zoom, targetX: startX + 0.5, targetY: startY + 0.5 },
      );
      for (const boss of LOBBY_BOSS_NPCS) {
        const center = statueCenter(boss);
        const screen = projection.tileToScreen({ x: center.x, y: center.y, level: 0 });
        expect(screen, boss.actorId).not.toBeNull();
        const x = (screen?.x ?? Number.NaN) / viewport.width;
        const y = (screen?.y ?? Number.NaN) / viewport.height;
        expect(x, `${boss.actorId} at ${viewport.width}x${viewport.height}`).toBeGreaterThan(0.05);
        expect(x, `${boss.actorId} at ${viewport.width}x${viewport.height}`).toBeLessThan(0.95);
        expect(y, `${boss.actorId} at ${viewport.width}x${viewport.height}`).toBeGreaterThan(0);
        expect(y, `${boss.actorId} at ${viewport.width}x${viewport.height}`).toBeLessThan(1);
      }
    }
  });

  it('opens Vardorvis from his statue, with the copy of his encounter', () => {
    const vardorvis = LOBBY_BOSS_NPCS.find((boss) => boss.npcTypeId === VARDORVIS_NPC_ID);
    expect(vardorvis).toMatchObject({ actorId: 'lobby-npc-5', available: true });
    expect(LOBBY_NPC_ENCOUNTERS['lobby-npc-5']).toEqual({
      encounterKind: VARDORVIS_KIND,
      displayName: 'Vardorvis',
      description: 'Face Vardorvis in Awakened mode from the opening or start at a later phase.',
    });
  });
});

describe('LobbyEncounter', () => {
  describe('interface methods', () => {
    const encounter = new LobbyEncounter();

    it('getDefaultPlayerStart returns lobby start position', () => {
      expect(encounter.getDefaultPlayerStart()).toEqual([31, 25]);
    });

    it('getIntroConfig returns teleport animation config', () => {
      const config = encounter.getIntroConfig();
      expect(config).not.toBeNull();
      expect(config!.facingAngle).toBe(1024);
      expect(config!.animationSeqId).toBe(12152);
    });

    it('kind is lobby', () => {
      expect(encounter.kind).toBe('lobby');
    });
  });

  it('creates no NPCs', () => {
    const encounter = new LobbyEncounter();

    expect(encounter.createNpcs([31, 25])).toEqual([]);
  });

  it('resolveHazards returns an empty list', () => {
    const encounter = new LobbyEncounter();

    const result = encounter.resolveHazards(
      {
        tick: 1,
        playerPos: [31, 25],
        world: {} as never,
        tickEvents: {} as never,
        logEvent: () => {},
        grantNextAttackSpeedup: () => {},
        spawnNpc: () => {},
        despawnNpc: () => {},
        ...createUnusedPlayerControlOps(),
      },
      {},
    );

    expect(result).toEqual([]);
  });

  it('takes no part in the NPC band: no band hooks and no per-NPC adapters', () => {
    const encounter: Encounter = new LobbyEncounter();

    expect([
      encounter.prepareNpcBand,
      encounter.moveNpc,
      encounter.resolveNpcLocalEffects,
      encounter.processNpcTick,
      encounter.completeNpcBand,
    ]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it('default mechanics config has infiniteHealth disabled', () => {
    const encounter = new LobbyEncounter();

    expect(encounter.getDefaultMechanicsConfig()).toEqual({ infiniteHealth: false });
  });

  it('processPostTick returns an empty list', () => {
    const encounter = new LobbyEncounter();

    const result = encounter.processPostTick(
      {
        tick: 1,
        playerPos: [31, 25],
        world: {} as never,
        tickEvents: {} as never,
        logEvent: () => {},
        grantNextAttackSpeedup: () => {},
        spawnNpc: () => {},
        despawnNpc: () => {},
        ...createUnusedPlayerControlOps(),
      },
      {},
    );

    expect(result).toEqual([]);
  });

  it('returns fresh encounter state objects each call', () => {
    const encounter = new LobbyEncounter();

    const stateOne = encounter.getSnapshot().state;
    const stateTwo = encounter.getSnapshot().state;

    expect(stateOne).not.toBe(stateTwo);
    (stateOne as Record<string, unknown>).marker = 1;
    expect((stateTwo as Record<string, unknown>).marker).toBeUndefined();
  });

  it('returns fresh encounter visuals objects each call', () => {
    const encounter = new LobbyEncounter();

    const visualsOne = encounter.getSnapshot().visuals;
    const visualsTwo = encounter.getSnapshot().visuals;

    expect(visualsOne).not.toBe(visualsTwo);
    expect(visualsOne).toEqual({});
    expect(visualsTwo).toEqual({});

    (visualsOne as Record<string, unknown>).marker = 42;
    expect(visualsOne).toEqual({ marker: 42 });
    expect(visualsTwo).toEqual({});
  });
  it('SimulationEngine advances 10 ticks with LobbyEncounter without crashing', () => {
    const engine = new SimulationEngine({ encounter: new LobbyEncounter(), objTypeLoader: null });

    for (let i = 0; i < 10; i += 1) {
      expect(() => engine.advanceTick([31, 25])).not.toThrow();
    }

    const state = engine.getState();
    expect(state.currentTick).toBe(10);
    expect(state.npcs).toEqual([]);
    expect(state.isAlive).toBe(true);
  });
});
