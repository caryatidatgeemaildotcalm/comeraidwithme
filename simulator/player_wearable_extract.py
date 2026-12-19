"""Export female player wearables and legacy animations from the local LIVE cache."""

import argparse
import gzip
import json
from collections import Counter, defaultdict
from pathlib import Path
import subprocess

from cache_archives import ArchiveReader
from cache_extract import Cache, Cursor, decode
from item_icon_extract import item_icon_fields
from mole_extract import sequence
from ui_sprite_extract import decode_sprite, png

SLOT_IDS = dict(head=0, cape=1, neck=2, weapon=3, body=4, shield=5, legs=7, hands=9, feet=10)
# Selected female identity kits from config archive 3, keyed by player appearance slot.
BASE_KITS = {4: 56, 6: 61, 7: 71, 8: 48, 9: 67, 10: 79}
SEQUENCES = dict(idle=808, walk=819, run=824, punch=422, slash=390, stab=386,
                 crush=401, whip=1658, bow=426, crossbow=4230, cast=1167, thrown=7617)


def kit_models(data):
    reader = Cursor(data, 0)
    while (opcode := reader.u8()) != 0:
        if opcode == 1:
            reader.u8()
        elif 60 <= opcode < 70:
            reader.u16()
        elif 70 <= opcode < 80:
            reader.u16()
            reader.u16()
        elif opcode == 2:
            return [reader.u16() for _ in range(reader.u8())]
        elif opcode == 5:
            return [reader.u16() * 65536 + reader.u16() for _ in range(reader.u8())]
        else:
            raise ValueError(f'Unexpected identity-kit opcode {opcode}')
    raise ValueError('Identity kit has no meshes')


def texture_uv(vertices, face, basis):
    if not basis or any(index >= len(vertices) for index in basis):
        return [0, 0, 1, 0, 0, 1]
    origin, b, c = (vertices[i] for i in basis)
    def difference(end):
        return [v - o for v, o in zip(end, origin)]
    def dot(a, b):
        return sum(x * y for x, y in zip(a, b))
    u, v = difference(b), difference(c)
    uu, vv, uv = dot(u, u), dot(v, v), dot(u, v)
    determinant = uu * vv - uv * uv
    if not determinant:
        return [0, 0, 1, 0, 0, 1]
    coords = []
    for index in face[:3]:
        p = difference(vertices[index])
        pu, pv = dot(p, u), dot(p, v)
        coords.extend((round((pu * vv - pv * uv) / determinant, 5),
                       round((pv * uu - pu * uv) / determinant, 5)))
    return coords


def export(archives, catalogue, output):
    output.mkdir(parents=True, exist_ok=True)
    defaults = {slot: kit_models(archives.files(2, 3)[kit]) for slot, kit in BASE_KITS.items()}
    definitions = archives.files(2, 10)
    model_ids = {model for models in defaults.values() for model in models}
    missing, items, texture_ids = [], {}, set()
    worn_by_name, worn_by_icon = defaultdict(list), defaultdict(list)
    definitions = {item_id: item_icon_fields(data) for item_id, data in definitions.items()}

    def female_ids(fields):
        return [mid for mid in fields['femaleModels'] if mid > 0 and mid not in (65535, 4294967295)]

    for fields in definitions.values():
        if female_ids(fields):
            worn_by_name[fields['name'].casefold()].append(fields)
            worn_by_icon[fields['model']].append(fields)

    normal_by_name = {(name, slot): item_id for item_id, name, slot, version in catalogue if version == 'Normal'}
    for item_id, name, slot, version in catalogue:
        if slot not in SLOT_IDS:
            continue
        fields = definitions.get(item_id)
        if fields and not female_ids(fields):
            # Inactive and broken objects can point at an appearance alias, or
            # share their catalogue name with the wearable version.
            linked = definitions.get(fields['linkedItem'])
            normal = definitions.get(normal_by_name.get((name, slot)))
            if version == 'Broken' and normal and female_ids(normal):
                fields = normal
            elif linked and female_ids(linked):
                fields = linked
            else:
                matches = worn_by_name[name.casefold()]
                if not matches and fields['model'] > 0:
                    matches = [match for match in worn_by_icon[fields['model']]
                               if match['recolors'] == fields['recolors'] and
                               match['retextures'] == fields['retextures']]
                distinct = {json.dumps([match[key] for key in ('femaleModels', 'femaleOffset',
                                                              'recolors', 'retextures', 'hideSlots')]): match
                            for match in matches}
                if len(distinct) == 1:
                    fields = next(iter(distinct.values()))
        if not fields or not (ids := female_ids(fields)):
            missing.append([item_id, name, slot])
            continue
        model_ids.update(ids)
        texture_ids.update(fields['retextures'].values())
        items[item_id] = [SLOT_IDS[slot], ids, fields['femaleOffset'],
                          [slot for slot in fields['hideSlots'] if slot < 12],
                          fields['recolors'], fields['retextures']]

    chunks = {}
    for model_id in sorted(model_ids):
        model = decode(archives.cache.group(7, model_id), model_id, True, True)
        del model['signature']
        for index, (material, basis) in model.get('textures', {}).items():
            model['textures'][index] = [material, texture_uv(model['vertices'], model['faces'][index], basis)]
            texture_ids.add(material)
        chunks.setdefault(model_id // 2048, {})[model_id] = model
    for key, chunk in chunks.items():
        data = json.dumps(chunk, separators=(',', ':')).encode()
        (output / f'models-{key}.json.gz').write_bytes(gzip.compress(data, mtime=0))

    textures = archives.files(9, 0)
    texture_files = {}
    for texture_id in sorted(texture_ids):
        if texture_id not in textures:
            continue
        sprite_id = Cursor(textures[texture_id], 0).u16()
        sprite = archives.files(8, sprite_id)
        width, height, frames = decode_sprite(sprite[min(sprite)], sprite_id)
        filename = f'texture-{texture_id}.png'
        (output / filename).write_bytes(png(width, height, frames[0][4]))
        texture_files[texture_id] = filename

    clips = {name: sequence(archives, sequence_id) for name, sequence_id in SEQUENCES.items()}
    manifest = dict(base=defaults, items=items, textures=texture_files, clips=clips, missing=missing)
    (output / 'female.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n',
                                       encoding='utf-8', newline='\n')
    print(f'{len(items):,} female wearables, {len(model_ids):,} unique meshes in {len(chunks)} archives, '
          f'{len(texture_files)} textures, {len(missing)} catalogue items without female models.')
    print(Counter(slot for _, _, slot in missing))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets' / 'player' / 'wearables')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    catalogue = subprocess.check_output(
        ['node', '--input-type=module', '-e',
         'import {equipment} from "./gear-planner/gear-planner-engine.mjs";'
         'console.log(JSON.stringify([...new Map(equipment.map(i=>[i.id,[i.id,i.name,i.slot,i.version]])).values()]));'],
        cwd=root, encoding='utf-8')
    export(ArchiveReader(Cache(args.cache)), json.loads(catalogue), args.output)


if __name__ == '__main__':
    main()
