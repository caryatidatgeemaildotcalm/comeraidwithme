import { MAD_ANGEL_KIND } from '../../encounters/madAngel/assets';
import { packHsl } from '../../rs/util/ColorUtil';
import type { SimulationState } from '../../types/simulation';
import type { Projection2D } from '../core/camera';
import type { NpcMesh3DCommand, RenderQueue } from '../core/commands';
import { rgba } from '../core/types';
import { GROUND_DECAL_DEPTH_BIAS } from '../graphics/sceneObjectTypes';
import { configureEncounterScene } from './encounterSceneBuilder';
import { SceneCompositor, Z_LAYERS } from './SceneCompositor';
import type { SceneBuilderFactory } from './sceneBuilderFactory';

const SHADOW_RADIUS = 0.37;
const SHADOW_HSL = packHsl(0, 0, 18);
const SHADOW_EDGE = Array.from({ length: 24 }, (_, index) => {
  const angle = (index * Math.PI) / 12;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

class MadAngelSceneCompositor extends SceneCompositor {
  protected override renderEncounterEffectsLate(
    queue: RenderQueue,
    projection: Projection2D,
    _tick: number,
    _interpolatedTick: number,
    state: SimulationState,
    _mechanicsConfig: SimulationState['mechanicsConfig'],
    is2D: boolean,
  ) {
    if (state.encounter.kind !== MAD_ANGEL_KIND || state.encounter.state.attack !== 'blast') return;
    const tile = state.encounter.state.tiles[0];
    if (!tile) return;
    const [x, y] = tile;
    if (!is2D) {
      if (this.terrainHeights) queue.commands.push(this.buildShadow(x, y));
      return;
    }
    const [sw, se, ne, nw] = projection.tilePolygonScreen({ x, y });
    if (!sw || !se || !ne || !nw) return;
    queue.commands.push({
      kind: 'poly2d',
      points: SHADOW_EDGE.map((edge) => {
        const u = 0.5 + edge.x * SHADOW_RADIUS;
        const v = 0.5 + edge.y * SHADOW_RADIUS;
        return {
          x: (sw.x * (1 - u) + se.x * u) * (1 - v) + (nw.x * (1 - u) + ne.x * u) * v,
          y: (sw.y * (1 - u) + se.y * u) * (1 - v) + (nw.y * (1 - u) + ne.y * u) * v,
        };
      }),
      fill: rgba(0.07, 0.07, 0.07, 0.66),
      zIndex: Z_LAYERS.WAVE,
    });
  }

  private buildShadow(x: number, y: number): NpcMesh3DCommand {
    const positions: number[] = [];
    const alphas: number[] = [];
    const normals: number[] = [];
    const vertex = (direction: (typeof SHADOW_EDGE)[number], fraction: number, alpha: number) => {
      const px = x + 0.5 + direction.x * SHADOW_RADIUS * fraction;
      const py = y + 0.5 + direction.y * SHADOW_RADIUS * fraction;
      positions.push(px, py, -this.resolveSurfaceHeight(px, py) / 128 + 0.012);
      normals.push(0, 0, 1);
      alphas.push(alpha);
    };
    for (const [index, a] of SHADOW_EDGE.entries()) {
      const b = SHADOW_EDGE[(index + 1) % SHADOW_EDGE.length];
      vertex(a, 0, 0.83);
      vertex(a, 0.56, 0.62);
      vertex(b, 0.56, 0.62);
      vertex(a, 0.56, 0.62);
      vertex(a, 1, 0);
      vertex(b, 1, 0);
      vertex(a, 0.56, 0.62);
      vertex(b, 1, 0);
      vertex(b, 0.56, 0.62);
    }
    return {
      kind: 'mesh3d',
      meshId: `mad-angel-blast-shadow-${x}-${y}`,
      materialId: 'tile-outline',
      modelMatrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      positions: Float32Array.from(positions),
      normals: Float32Array.from(normals),
      perVertexHslColors: new Float32Array(alphas.length).fill(SHADOW_HSL),
      perVertexAlphas: Float32Array.from(alphas),
      blend: 'normal',
      depth: 'read',
      depthBias: GROUND_DECAL_DEPTH_BIAS,
      transparentOrder: 'first',
      zIndex: Z_LAYERS.WAVE,
    };
  }
}

export const createMadAngelSceneBuilder: SceneBuilderFactory = (options) =>
  configureEncounterScene(new MadAngelSceneCompositor(), options);
