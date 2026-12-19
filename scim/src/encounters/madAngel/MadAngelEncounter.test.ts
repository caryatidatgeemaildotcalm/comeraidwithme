import { describe, expect, it } from 'vitest';
import { isEncounterVisualEvent } from '../../core/events/encounterVisual';
import { SimulationEngine } from '../../core/SimulationEngine';
import { enqueueEnginePendingHit } from '../../test/helpers/pendingHits';
import { type Coordinate, PrayerType } from '../../types/simulation';
import {
  MAD_ANGEL_BOUNDS,
  MAD_ANGEL_EFFECTS,
  MAD_ANGEL_ID,
  MAD_ANGEL_KIND,
  MAD_ANGEL_NPC_ID,
  MAD_ANGEL_START,
} from './assets';
import { MadAngelEncounter } from './MadAngelEncounter';

function run(seed: number, start: Coordinate = MAD_ANGEL_START) {
  const encounter = new MadAngelEncounter();
  const engine = new SimulationEngine({ encounter, startPos: [...start] });
  encounter.reset({ angel: seed });
  const tick = (target: Coordinate = start) => engine.advanceTick([...target]);
  const state = () => {
    const snapshot = engine.getState().encounter;
    if (snapshot.kind !== MAD_ANGEL_KIND) throw new Error('Expected Mad Angel');
    return snapshot.state;
  };
  const hit = (damage: number) => {
    const launchTick = engine.getState().currentTick;
    enqueueEnginePendingHit(engine, {
      sourceId: 'player',
      targetId: MAD_ANGEL_ID,
      style: 'range',
      attackKind: 'range_arrow',
      launchTick,
      impactTick: launchTick + 1,
      rolledDamage: damage,
      accuracySucceeded: true,
    });
  };
  return { engine, tick, state, hit };
}

describe('Mad Angel', () => {
  it('starts with the native NPC and pursues a player out of melee range', () => {
    const fight = run(0);
    const opening = fight.engine.getState().npcs[0];
    expect(opening).toMatchObject({ npcTypeId: MAD_ANGEL_NPC_ID, hp: 755, size: 3 });
    fight.tick();
    expect(fight.engine.getState().npcs[0].position).not.toEqual(opening.position);
  });

  it('checks Smite prayer on impact and rewards an activation on that tick', () => {
    const perfect = run(1);
    const unprotected = run(1);
    for (const fight of [perfect, unprotected]) {
      fight.hit(405);
      fight.tick();
      expect(fight.state()).toMatchObject({ enraged: true, attack: 'smite', impactTick: 7 });
      const before = fight.engine.getState().playerHP;
      for (let i = 0; i < 5; i++) fight.tick();
      expect(fight.engine.getState().playerHP).toBe(before);
    }
    perfect.engine.queueProtectionPrayer(PrayerType.ProtectMagic);
    const before = perfect.engine.getState().playerHP;
    perfect.tick();
    unprotected.tick();
    expect(perfect.engine.getState().playerHP).toBe(before);
    expect(unprotected.engine.getState().playerHP).toBe(before - 40);
    expect(perfect.state().impactTick).toBe(11);
  });

  it('raises dust on the affected tiles at impact before aiming the next swing', () => {
    const fight = run(0, [35, 35]);
    fight.hit(405);
    fight.tick();
    const first = fight.state();
    expect(first).toMatchObject({ attack: 'sweep', impactTick: 4 });
    const boss = fight.engine.getState().npcs[0];
    expect(boss.facingAngle).toBe(0);
    const cleave = fight.engine
      .getLastTickEvents()
      .filter(isEncounterVisualEvent)
      .flatMap((event) => event.animations)
      .find(({ clipId }) => /^enraged(Right|Left)$/.test(clipId));
    expect(cleave).toBeDefined();
    const [bx, by] = boss.position;
    const west = cleave?.clipId === 'enragedRight';
    const expected: Coordinate[] = [];
    const { minX, maxX, minY, maxY } = MAD_ANGEL_BOUNDS;
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        if (west ? x + y <= bx + by + 2 : y - x <= by - bx) expected.push([x, y]);
      }
    }
    expect(first.tiles).toEqual(expected);
    const dust = () =>
      fight.engine
        .getLastTickEvents()
        .filter(isEncounterVisualEvent)
        .flatMap((event) => event.graphics.filter((graphic) => graphic.spotAnimId === MAD_ANGEL_EFFECTS.sweepDust));
    expect(dust()).toEqual([]);
    for (let i = 0; i < 3; i++) fight.tick();
    expect(dust().map(({ target }) => target)).toEqual(first.tiles.map((position) => ({ kind: 'tile', position })));
    expect(fight.state()).toMatchObject({ attack: 'sweep', impactTick: 7 });
    expect(fight.state().tiles).not.toEqual(first.tiles);
  });

  it('reflects an intercepted blast into the boss and launches the next bounce', () => {
    const fight = run(2);
    fight.hit(405);
    fight.tick();
    expect(fight.state()).toMatchObject({ attack: 'blast', impactTick: 5 });
    const [tile] = fight.state().tiles;
    for (let i = 0; i < 4; i++) fight.tick(tile);
    expect(fight.engine.getState().playerPosition).toEqual(tile);
    expect(fight.engine.getState().npcs[0].hp).toBeLessThan(350);
    expect(fight.state()).toMatchObject({ attack: 'blast', impactTick: null, tiles: [] });
    const projectiles = () =>
      fight.engine
        .getLastTickEvents()
        .filter(isEncounterVisualEvent)
        .flatMap((event) => event.projectiles);
    expect(projectiles()).toMatchObject([
      {
        spotAnimId: MAD_ANGEL_EFFECTS.blast,
        sourcePosition: tile,
        target: { kind: 'actor', actorId: MAD_ANGEL_ID },
        endDelayCycles: 24,
      },
    ]);
    fight.tick(tile);
    expect(fight.state()).toMatchObject({ attack: 'blast', impactTick: 10 });
    expect(projectiles()).toMatchObject([{ target: { kind: 'tile' } }]);
  });

  it('hits the player once and plays an explosion on every arena tile when a blast is missed', () => {
    const fight = run(2);
    fight.hit(405);
    fight.tick();
    const [target] = fight.state().tiles;
    const [x, y] = MAD_ANGEL_START;
    const away: Coordinate = target[0] === x && target[1] === y ? [x, y + 1] : [x, y];
    const hp = fight.engine.getState().playerHP;
    for (let i = 0; i < 4; i++) fight.tick(away);
    expect(fight.engine.getState().playerHP).toBe(hp - 32);
    const impacts = fight.engine
      .getLastTickEvents()
      .filter(isEncounterVisualEvent)
      .flatMap((event) => event.graphics.filter((graphic) => graphic.spotAnimId === MAD_ANGEL_EFFECTS.blastImpact));
    expect(impacts).toHaveLength(MAD_ANGEL_BOUNDS.width * MAD_ANGEL_BOUNDS.height);
    expect(new Set(impacts.map(({ target }) => JSON.stringify(target))).size).toBe(impacts.length);
  });

  it('completes after the boss is defeated', () => {
    const { engine, hit, tick } = run(0);
    hit(755);
    for (let i = 0; i < 8; i++) tick();
    expect(engine.getEncounterOutcome().phase).toBe('victory');
  });
});
