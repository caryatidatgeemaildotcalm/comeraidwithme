import type { AuthoredEncounterRenderConfig } from '../../render/scene/encounterRenderConfig';
import { JAD_HEALER_NPC_ID, JAD_ID, JAD_NPC_ID, JAD_POSITION } from './arena';

// NPC and sequence definitions in the pinned OSRS cache, also exported by simulator/jad_extract.py.
export const JAD_RENDER_CONFIG: AuthoredEncounterRenderConfig = {
  locRender: { bounds: { minX: 0, minY: 0, maxX: 63, maxY: 63 }, marginTiles: 0, levels: [0] },
  primaryNpc: {
    actorId: JAD_ID,
    npcTypeId: JAD_NPC_ID,
    basePosition: [...JAD_POSITION],
    size: 5,
    deathSeqId: 2654,
  },
  preloadNpcTypes: [
    {
      npcTypeId: JAD_NPC_ID,
      idleSeqId: 2650,
      walkSeqId: 2651,
      deathSeqId: 2654,
      attackClips: { range: 2652, melee: 2655, magic: 2656, defend: 2653 },
      bossDeathAnimationEnabled: true,
    },
    {
      npcTypeId: JAD_HEALER_NPC_ID,
      idleSeqId: 2636,
      walkSeqId: 2634,
      deathSeqId: 2638,
      attackClips: { melee: 2637, heal: 2639, defend: 2635 },
    },
  ],
  spotAnimIds: [444, 447, 448, 449, 450, 451],
};
