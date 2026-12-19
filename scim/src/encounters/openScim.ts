import type { EncounterPresentation } from './presentationModules';

// NPC forms used by OpenScim's encounter presentations at 5a61ccb.
export const OPEN_SCIM_BOSSES = [
  { kind: 'araxxor', title: 'Araxxor', npcTypeId: 13668 },
  { kind: 'alchemical_hydra', title: 'Alchemical Hydra', npcTypeId: 8615 },
  { kind: 'doom_of_mokhaiotl', title: 'Doom of Mokhaiotl', npcTypeId: 14707 },
  { kind: 'maggot_king', title: 'Maggot King', npcTypeId: 15742 },
  { kind: 'phosanis_nightmare', title: 'Phosani’s Nightmare', npcTypeId: 11153 },
  { kind: 'corrupted_hunllef', title: 'Corrupted Hunllef', npcTypeId: 9036 },
  { kind: 'colosseum', title: 'Fortis Colosseum', npcTypeId: 12818 },
] as const;

export function openScimKind(kind: string): string | undefined {
  if (kind === 'mad_angel') return kind;
  return OPEN_SCIM_BOSSES.find((boss) => boss.kind === kind)?.kind;
}

// The portrait renderer keeps the live model while its configuration stays the same object.
const presentations = new Map<string, EncounterPresentation>(OPEN_SCIM_BOSSES.map((boss) => [
  boss.kind,
  {
    title: boss.title,
    portrait: { npcTypeId: boss.npcTypeId, framing: { yaw: -25, pitch: -12, focusHeight: 0.5, span: 0.9 } },
  },
]));

export function openScimPresentation(kind: string): EncounterPresentation | undefined {
  return presentations.get(kind);
}
