import { SOL_NPC_ID } from '../../npcs/colosseum/constants';
import { DUKE_NPC_ID } from '../../npcs/duke/duke';
import { OLMLET_NPC_ID } from '../../npcs/olm/constants';
import { VARDORVIS_NPC_ID } from '../../npcs/vardorvis/vardorvis';
import { ZULRAH_RANGED_NPC_ID } from '../../npcs/zulrah/constants';
import { VARDORVIS_KIND } from '../catalog';
import { MAD_ANGEL_NPC_ID } from '../madAngel/assets';
import { OPEN_SCIM_BOSSES } from '../openScim';

export interface PortalDefinition {
  position: [number, number];
  encounterKind: string;
  displayName: string;
  locId: number;
}

export interface LobbyBossNpcDefinition {
  actorId: `lobby-npc-${number}`;
  npcTypeId: number;
  position: [number, number];
  facingAngle: number;
  available?: boolean;
  /** Scales the drawn statue only; its tile footprint and center stay fixed. */
  displaySize?: number;
  /** Fraction of the NPC's in-game model size. */
  displayScale?: number;
  /** Optional optical focus of the light, in tiles forward from the footprint; does not move the NPC. */
  beamFocusForward?: number;
  /**
   * Model-space depth, in OSRS units below the model origin (model space is `+Y` down), past which
   * the NPC's geometry is hidden in game. The statue stands on the floor by its lowest geometry
   * above this depth instead of its lowest geometry overall.
   */
  hiddenBelowModelY?: number;
}

export interface LobbyEncounterCard {
  encounterKind: string;
  displayName: string;
  description: string;
}

export const LOBBY_CENTER = { x: 31.5, y: 25.5 };
const INNER_RING_SLOTS = 8;
const INNER_RING_RADIUS = 7;
const RING_SPACING = 5;

// Slots start just west of north and continue clockwise. Boss Atlas difficulty puts
// Inferno and Colosseum at the front, and Jad and Mad Angel toward the back.
const preferredStatueOrder = [0, 15, 13, 11, 2, 10, 5, 7, 6, 8, 12, 4, 3, 9, 14, 1];
const statues: Array<Omit<LobbyBossNpcDefinition, 'actorId' | 'position' | 'facingAngle' | 'available'>> = [
  { npcTypeId: 7706, displaySize: 2.9 },
  { npcTypeId: 14176, displaySize: 2.75 },
  { npcTypeId: SOL_NPC_ID },
  { npcTypeId: ZULRAH_RANGED_NPC_ID, displaySize: 2.7, hiddenBelowModelY: 384 },
  { npcTypeId: DUKE_NPC_ID, displaySize: 2.15, beamFocusForward: 0.44 },
  { npcTypeId: VARDORVIS_NPC_ID },
  { npcTypeId: 3127, displaySize: 2.6 },
  { npcTypeId: OLMLET_NPC_ID, displaySize: 3 },
  { npcTypeId: MAD_ANGEL_NPC_ID, displaySize: 2.8 },
  ...OPEN_SCIM_BOSSES.map(({ npcTypeId }) => ({ npcTypeId, displayScale: 0.6 })),
];

const placements = new Map<number, { radius: number; angle: number }>();
const statueOrder = [...new Set([...preferredStatueOrder, ...statues.keys()])];
let start = 0;
let capacity = INNER_RING_SLOTS;
let radius = INNER_RING_RADIUS;
while (start < statueOrder.length) {
  const members = statueOrder.slice(start, start + capacity);
  members.forEach((statueIndex, index) => {
    const slot = Math.floor(index * capacity / members.length);
    placements.set(statueIndex, { radius, angle: ((slot - 0.5) / capacity) * 2 * Math.PI });
  });
  start += capacity;
  capacity += 2;
  radius += RING_SPACING;
}
export const LOBBY_BRAZIER_RADIUS = radius - RING_SPACING + 2.5;

export const LOBBY_BOSS_NPCS: LobbyBossNpcDefinition[] = statues.map((statue, index) => {
  const placement = placements.get(index);
  if (!placement) throw new Error(`Missing lobby placement for statue ${index}`);
  const { angle, radius } = placement;
  return {
    ...statue,
    actorId: `lobby-npc-${index}`,
    position: [
      LOBBY_CENTER.x + radius * Math.sin(angle) - 1.5,
      LOBBY_CENTER.y + radius * Math.cos(angle) - 1.5,
    ],
    facingAngle: (Math.round((angle * 1024) / Math.PI) + 2048) % 2048,
    available: true,
  };
});

export const LOBBY_PORTALS: PortalDefinition[] = [
  {
    position: [5, 6],
    encounterKind: 'yama_p3',
    displayName: 'Yama - Phase 3',
    locId: 11833,
  },
];

export const LOBBY_NPC_ENCOUNTERS: Record<string, LobbyEncounterCard> = {
  ...Object.fromEntries(OPEN_SCIM_BOSSES.map((boss, i) => [`lobby-npc-${9 + i}`, {
    encounterKind: boss.kind,
    displayName: boss.title,
    description: `Practise ${boss.title}.`,
  }])),
  'lobby-npc-7': {
    encounterKind: 'great_olm',
    displayName: 'Great Olm',
    description: 'Practise Great Olm and its hand and head phases.',
  },
  'lobby-npc-8': {
    encounterKind: 'mad_angel',
    displayName: 'Mad Angel',
    description: 'Fight the Mad Angel in Ardeaglais and practise sweeps, Smite, and rebounding blasts.',
  },
  'lobby-npc-6': {
    encounterKind: 'jad',
    displayName: 'TzTok-Jad',
    description: 'Practise wave 63 of the Fight Caves with four healers.',
  },
  'lobby-npc-0': {
    // The Zuk statue opens the whole Inferno, set to start at wave 69 (its retired `zuk` kind).
    encounterKind: 'zuk',
    displayName: 'The Inferno',
    description:
      'Start from any wave. Each cleared wave leads straight into the next, through to TzKal-Zuk at wave 69.',
  },
  'lobby-npc-1': {
    encounterKind: 'yama_p3',
    displayName: 'Yama (Phase 3)',
    description: 'The third and final phase of the Yama fight.',
  },
  'lobby-npc-2': {
    encounterKind: 'sol_heredit',
    displayName: 'Sol Heredit',
    description: 'Practise the final fight of the Fortis Colosseum.',
  },
  'lobby-npc-3': {
    encounterKind: 'zulrah',
    displayName: 'Zulrah',
    description: 'Zulrah at Zul-Andra: all four rotations, with its ranged, magic, jad and tail phases.',
  },
  'lobby-npc-4': {
    encounterKind: 'duke',
    displayName: 'Duke Sucellus',
    description: 'Face Duke Sucellus in Awakened mode from the opening or start at a later phase.',
  },
  'lobby-npc-5': {
    encounterKind: VARDORVIS_KIND,
    displayName: 'Vardorvis',
    description: 'Face Vardorvis in Awakened mode from the opening or start at a later phase.',
  },
};
