import type { Coordinate } from '../../types/simulation';

// Private-server cache IDs lifted from the workspace's simulator/boss_asset_extract.py
// and simulator/sound-effects.json. The legacy map window starts at local (16, 16).
export const MAD_ANGEL_KIND = 'mad_angel';
export const MAD_ANGEL_ID = 'mad-angel';
export const MAD_ANGEL_NPC_ID = 16305;
export const MAD_ANGEL_MAP_SQUARE = { x: 39, y: 34 };
// The cathedral nave is inside the pews and perimeter walls in the cache's map locs.
export const MAD_ANGEL_START: Coordinate = [40, 39];
export const MAD_ANGEL_POSITION: Coordinate = [34, 38];
export const MAD_ANGEL_BOUNDS = { minX: 33, maxX: 41, minY: 35, maxY: 44, width: 9, height: 10 };
export const MAD_ANGEL_CLIPS = {
  melee: 4589,
  smite: 4590,
  enragedSmite: 8543,
  left: 14433,
  right: 14429,
  leftFollow: 14434,
  rightFollow: 14430,
  enragedLeft: 14440,
  enragedRight: 14437,
  enragedLeftFollow: 14441,
  enragedRightFollow: 14438,
  blast: 14443,
};
export const MAD_ANGEL_EFFECTS = {
  smite: 4011,
  enragedSmite: 4012,
  smiteImpact: 4013,
  blast: 4015,
  blastImpact: 4016,
  // Shared short ground-dust graphic from the cache.
  sweepDust: 2953,
};
export const MAD_ANGEL_REBOUND_SOUND = 12056;
