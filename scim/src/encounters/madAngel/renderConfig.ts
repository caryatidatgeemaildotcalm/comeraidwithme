import type { AuthoredEncounterRenderConfig } from '../../render/scene/encounterRenderConfig';
import { MAD_ANGEL_CLIPS, MAD_ANGEL_EFFECTS, MAD_ANGEL_ID, MAD_ANGEL_NPC_ID, MAD_ANGEL_POSITION } from './assets';

export const MAD_ANGEL_RENDER_CONFIG: AuthoredEncounterRenderConfig = {
  locRender: { bounds: { minX: 0, minY: 0, maxX: 63, maxY: 63 }, marginTiles: 0, levels: [0] },
  primaryNpc: {
    actorId: MAD_ANGEL_ID,
    npcTypeId: MAD_ANGEL_NPC_ID,
    basePosition: MAD_ANGEL_POSITION,
    size: 3,
    deathSeqId: 14448,
  },
  preloadNpcTypes: [
    {
      npcTypeId: MAD_ANGEL_NPC_ID,
      idleSeqId: 4588,
      walkSeqId: 4588,
      deathSeqId: 14448,
      attackClips: MAD_ANGEL_CLIPS,
      bossDeathAnimationEnabled: true,
    },
  ],
  spotAnimIds: Object.values(MAD_ANGEL_EFFECTS),
};
