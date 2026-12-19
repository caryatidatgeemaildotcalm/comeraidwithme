import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getArenaAllowUnboundedFallback, getArenaConfig, setArenaConfig } from '../../../core/constants';
import { SimulationEngine } from '../../../core/SimulationEngine';
import { MAD_ANGEL_KIND } from '../../../encounters/madAngel/assets';
import { MadAngelEncounter } from '../../../encounters/madAngel/MadAngelEncounter';
import { IDENTITY_PROJECTION, SCENE_OPTIONS } from '../../../test/helpers/sceneObservation';
import type { SimulationState } from '../../../types/simulation';
import type { NpcMesh3DCommand, RenderQueue } from '../../core/commands';
import { GROUND_DECAL_DEPTH_BIAS } from '../../graphics/sceneObjectTypes';
import { createMadAngelSceneBuilder } from '../madAngelSceneBuilder';
import type { SceneCompositor } from '../SceneCompositor';

describe('Mad Angel ground cues', () => {
  let restoreArena: () => void;
  beforeEach(() => {
    const arena = getArenaConfig();
    const allowUnbounded = getArenaAllowUnboundedFallback();
    restoreArena = () => setArenaConfig(arena, allowUnbounded);
  });
  afterEach(() => restoreArena());

  it.each(['sweep', 'blast'] as const)('draws a circular shadow only for blast (%s)', (attack) => {
    const tiles: [number, number][] = [[36, 40]];
    const scene = createMadAngelSceneBuilder({ cacheManager: null! }) as SceneCompositor;
    scene['terrainHeights'] = Array.from({ length: 65 }, () => new Int32Array(65).fill(-128));
    const state: SimulationState = {
      ...new SimulationEngine({ encounter: new MadAngelEncounter() }).getState(),
      encounter: { kind: MAD_ANGEL_KIND, state: { attack, impactTick: 5, tiles, enraged: false }, visuals: {} },
    };
    const draw = (is2D: boolean): RenderQueue['commands'] => {
      const queue: RenderQueue = { replayPresentationReady: true, commands: [] };
      scene['renderEncounterEffectsLate'](
        queue,
        IDENTITY_PROJECTION,
        4,
        4,
        state,
        state.mechanicsConfig,
        is2D,
        SCENE_OPTIONS,
      );
      return queue.commands;
    };

    try {
      const meshes = draw(false);
      if (attack === 'sweep') {
        expect(meshes).toEqual([]);
        expect(draw(true)).toEqual([]);
        return;
      }
      expect(meshes).toHaveLength(1);
      const shadow = meshes[0] as NpcMesh3DCommand;
      expect(shadow).toMatchObject({ kind: 'mesh3d', depth: 'read', depthBias: GROUND_DECAL_DEPTH_BIAS });
      const positions = shadow.positions!;
      expect(Array.from(positions.slice(0, 2))).toEqual([36.5, 40.5]);
      expect(positions[2]).toBeCloseTo(1.012);
      for (let i = 0; i < positions.length; i += 3) {
        expect(Math.hypot(positions[i] - 36.5, positions[i + 1] - 40.5)).toBeLessThan(0.371);
      }
      expect(shadow.perVertexAlphas![0]).toBeCloseTo(0.83);
      expect(shadow.perVertexAlphas).toContain(0);
      expect(draw(true)).toMatchObject([{ kind: 'poly2d', points: Array(24).fill(expect.any(Object)) }]);
    } finally {
      scene.dispose();
    }
  });
});
