"""Export the Fight Cave and legacy TzTok-Jad assets from a local LIVE cache."""

import argparse
import json
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache, Cursor, decode
from location_extract import decode_object
from mole_extract import sequence
from terrain_extract import export_region


def npc(archives, npc_id, sequences, include_textures=False):
    cursor = Cursor(archives.files(2, 9)[npc_id], 0)
    if cursor.u8() != 61:
        raise ValueError(f'NPC {npc_id} does not start with its model list')
    ids = [cursor.u16() * 65536 + cursor.u16() for _ in range(cursor.u8())]
    return animated_models(archives, ids, sequences, include_textures)


def animated_models(archives, ids, sequences, include_textures=False):
    models = [decode(archives.cache.group(7, model_id), model_id, include_groups=True, include_textures=include_textures)
              for model_id in ids]
    groups = {model['id']: dict(vertices=model.pop('groups'), faces=model.pop('faceGroups'))
              for model in models}
    return dict(models=models, groups=groups,
                clips={name: sequence(archives, seq) for name, seq in sequences.items()})


def spot_effect(archives, effect_id, include_textures=False):
    cursor = Cursor(archives.files(2, 13)[effect_id], 0)
    model_id, seq_id = None, None
    width, height = 128, 128
    recolors = {}
    while (opcode := cursor.u8()) != 0:
        if opcode == 3:
            model_id = cursor.u16() * 65536 + cursor.u16()
        elif opcode in (1, 2, 4, 5, 6):
            value = cursor.u16()
            if opcode == 1:
                model_id = value
            elif opcode == 2:
                seq_id = value
            elif opcode == 4:
                width = value
            elif opcode == 5:
                height = value
        elif opcode in (40, 41):
            mapping = {cursor.u16(): cursor.u16() for _ in range(cursor.u8())}
            if opcode == 40:
                recolors = mapping
        elif opcode in (7, 8):
            cursor.u8()
        else:
            raise ValueError(f'Unsupported effect opcode {opcode} on {effect_id}')
    if model_id is None:
        raise ValueError(f'Effect {effect_id} has no model')
    asset = animated_models(archives, [model_id], {'idle': seq_id} if seq_id is not None else {}, include_textures)
    if seq_id is None:
        asset['clips']['idle'] = dict(id=-1, durations=[1], frames=[[]])
    for face in asset['models'][0]['faces']:
        face[3] = recolors.get(face[3], face[3])
    return dict(id=effect_id, scale=[width, height], **asset)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets')
    args = parser.parse_args()
    archives = ArchiveReader(Cache(args.cache))
    actors = dict(
        jad=npc(archives, 3127, dict(idle=2650, walk=2651, ranged=2652, defend=2653,
                                    death=2654, melee=2655, magic=2656)),
        healer=npc(archives, 3128, dict(idle=2636, walk=2634, attack=2637,
                                       defend=2635, death=2638, heal=2639)),
        effects={name: spot_effect(archives, effect_id) for name, effect_id in
                 dict(heal=444, magic=448, magicMiddle=449, magicTail=450,
                      ranged=451, magicLaunch=447).items()},
    )
    # NPC 3128 uses 35/128 scale and recolors 908 to 148 (its light chest patch).
    actors['healer']['scale'] = 35
    for model in actors['healer']['models']:
        for face in model['faces']:
            if face[3] == 908:
                face[3] = 148

    cave = export_region(archives, 37, 79, True)
    visible_ids = {row[0] for row in cave['locations'] if row[3] == 0}
    definitions = archives.files(2, 6)
    objects = {object_id: decode_object(definitions[object_id], object_id, include_models=True)
               for object_id in sorted(visible_ids)}
    ids = {model_id for definition in objects.values()
           for model_id, _ in definition['models']}
    cave_models = {model_id: decode(archives.cache.group(7, model_id), model_id)
                   for model_id in sorted(ids)}
    args.output.mkdir(parents=True, exist_ok=True)
    for name, data in [('jad-native', actors), ('fight-cave', cave),
                       ('fight-cave-models', dict(objects=objects, models=cave_models))]:
        path = args.output / f'{name}.json'
        path.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf-8')
        print(f'Wrote {path.name} ({path.stat().st_size:,} bytes)')


if __name__ == '__main__':
    main()
