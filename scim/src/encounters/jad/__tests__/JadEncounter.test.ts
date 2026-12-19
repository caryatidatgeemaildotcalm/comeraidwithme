import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../../../core/SimulationEngine';
import { enqueueEnginePendingHit } from '../../../test/helpers/pendingHits';
import { JAD_ID, JAD_PLAYER_START } from '../arena';
import { JadEncounter } from '../JadEncounter';

function run() {
  const encounter = new JadEncounter();
  const engine = new SimulationEngine({ encounter, startPos: [...JAD_PLAYER_START] });
  engine.setMechanicsConfig({ infiniteHealth: true });
  const world = engine['worldState'];
  const tick = () => engine.advanceTick([...JAD_PLAYER_START]);
  const hit = (damage: number) => {
    enqueueEnginePendingHit(engine, {
      sourceId: 'player',
      targetId: JAD_ID,
      style: 'range',
      attackKind: 'range_arrow',
      launchTick: world.tick,
      impactTick: world.tick + 1,
      rolledDamage: damage,
      accuracySucceeded: true,
    });
    tick();
  };
  const healers = () => world.getNpcs().filter((npc) => npc.npcTypeId === 3128 && npc.alive);
  return { encounter, engine, world, tick, hit, healers };
}

describe('Fight Caves Jad', () => {
  it('uses the Fight Caves Jad and releases the first projectile three ticks after its cue', () => {
    const { engine, world, tick } = run();
    expect(world.getNpc(JAD_ID)).toMatchObject({ npcTypeId: 3127, role: 'boss', vitals: { hp: 250 } });
    tick();
    expect(engine.getLastTickEvents()).toContainEqual(
      expect.objectContaining({ type: 'zuk_jad_cue', sourceId: JAD_ID }),
    );
    tick();
    tick();
    expect(world.pendingHits.some((hit) => hit.sourceId === JAD_ID)).toBe(false);
    tick();
    expect(engine.getLastTickEvents()).toContainEqual(
      expect.objectContaining({ type: 'zuk_attack', sourceId: JAD_ID }),
    );
  });

  it('summons four healers below 150 HP and starts with none in a new run', () => {
    const { hit, healers } = run();
    hit(100);
    expect(healers()).toHaveLength(0);
    hit(1);
    expect(healers()).toHaveLength(4);
    hit(1);
    expect(healers()).toHaveLength(4);
    expect(run().healers()).toHaveLength(0);
  });

  it('ends the practice fight when Jad dies', () => {
    const { hit, tick, encounter, healers } = run();
    hit(101);
    hit(149);
    for (let i = 0; i < 10; i++) tick();
    expect(encounter.getOutcome().phase).toBe('victory');
    expect(healers()).toHaveLength(0);
  });
});
