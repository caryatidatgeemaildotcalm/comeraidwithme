"""Export native encounter models, animations, effects and arena regions."""
import argparse
from functools import partial
import json
import subprocess
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache, Cursor, decode
from jad_extract import animated_models as decode_actor, npc as decode_npc, spot_effect as decode_effect
from location_extract import decode_object
from terrain_extract import export_region
from player_wearable_extract import texture_uv
from ui_sprite_extract import decode_sprite, png

animated_models = partial(decode_actor, include_textures=True)
npc = partial(decode_npc, include_textures=True)
spot_effect = partial(decode_effect, include_textures=True)


def export_sarachnis(archives):
    clips = dict(idle=8320, walk=8319, melee=8147, ranged=4410, death=8318)
    actors = {}
    for name, models, scale in (
        ('boss', [37292], 190), ('melee', [37291], 80), ('magic', [37290], 80),
    ):
        actors[name] = dict(scale=scale, **animated_models(archives, models, clips))
    actors['effects'] = dict(ranged=spot_effect(archives, 1682), impact=spot_effect(archives, 1683))
    arena = export_region(archives, 28, 154, True)
    arena['locations'] = [row for row in arena['locations'] if row[3] == 0 and row[1] >= 35 and 31 <= row[2] <= 56]
    return [('sarachnis-native', actors), ('forthos-dungeon', arena), ('forthos-models', scenery(archives, arena))]


def export_scurrius(archives):
    clips = dict(idle=10687, walk=10690, feedingIdle=10688, melee=10692,
                 ranged=10694, feedingRanged=10695, magic=10696, feedingMagic=10697,
                 stomp=10698, feedingStomp=10699, summon=10700, feedingSummon=10702,
                 enrage=10704, death=10705)
    actors = dict(boss=dict(scale=90, **animated_models(archives, [50146, 50145, 50144, 50147], clips)),
                  rat=animated_models(archives, [50154], dict(idle=4932, walk=4931, melee=4933, death=4935)))
    actors['effects'] = {name: spot_effect(archives, id_) for name, id_ in
                         dict(magic=2640, magicImpact=2641, ranged=2642, rangedImpact=2643, debris=2644, magicCast=2638, feedingMagicCast=2639).items()}
    arena = export_region(archives, 51, 154, True)
    arena['locations'] = [row for row in arena['locations'] if row[3] == 0 and 23 <= row[1] <= 48 and row[2] <= 25]
    return [('scurrius-native', actors), ('scurrius-sewers', arena), ('scurrius-sewer-models', scenery(archives, arena))]


def export_brutus(archives):
    clips = dict(idle=13781, walk=13782, melee=13783, death=13784, stomp=13785,
                 charge=13778, huff=13780)
    native = dict(boss=dict(scale=170, **npc(archives, 15626, clips)),
                  effects={'stomp': spot_effect(archives, 3588)})
    arena = window(archives, 3232, 3256)
    return [('brutus-native', native), ('brutus-field', arena), ('brutus-field-models', scenery(archives, arena))]



def export_cerberus(archives):
    clips = dict(idle=4484, walk=4488, melee=4491, ranged=4490, magic=4492, lava=4493, ghosts=4494, death=4495)
    ghosts = {style: dict(scale=140, **animated_models(archives, [id_], dict(idle=8526, walk=8527, attack=seq)))
              for style, id_, seq in [('melee', 29266, 8528), ('ranged', 29267, 8530), ('magic', 29268, 8529)]}
    native = dict(boss=npc(archives, 5862, clips), ghosts=ghosts,
                  effects={key: spot_effect(archives, id_) for key, id_ in
                           dict(ranged=1245, rangedImpact=1244, magic=1242, magicImpact=1243, lava=1247).items()})
    arena = export_region(archives, 19, 19, True)
    arena['locations'] = [row for row in arena['locations'] if row[3] == 0 and 8 <= row[1] <= 44 and 10 <= row[2] <= 53]
    return [('cerberus-native', native), ('cerberus-lair', arena), ('cerberus-lair-models', scenery(archives, arena))]


def export_araxxor(archives):
    clips = dict(idle=11473, walk=11474, melee=11480, ranged=11493, magic=11479, death=11481,
                 ball=11476, spray=11478, leak=11477, cleave=11487, enrage=11488)
    minions = {}
    for style, npc_id, egg_id, seq in [('mirrorback',13671,13670,11500), ('ruptura',13673,13672,11504), ('acidic',13675,13674,11498)]:
        minions[style] = npc(archives, npc_id, dict(idle=9137, walk=9138, attack=seq, death=11502))
        minions[style+'-egg'] = npc(archives, egg_id, dict(idle=11507, walk=11507, death=11508))
    native = dict(boss=npc(archives, 13668, clips), **minions,
                  effects={key: spot_effect(archives, id_) for key, id_ in
                           dict(ranged=1621, magic=1622, magicImpact=1625, acid=2924, acidImpact=2923,
                                rupture=2925).items()})
    arena = export_region(archives, 56, 153, True)
    arena['locations'] = [row for row in arena['locations'] if row[3] == 0 and 28 <= row[1] and 7 <= row[2] <= 47]
    return [('araxxor-native', native), ('araxxor-lair', arena), ('araxxor-lair-models', scenery(archives, arena))]


def export_mad_angel(archives):
    clips = dict(idle=4588, walk=4588, melee=4589, smite=4590, enragedSmite=8543,
                 left=14433, right=14429, leftFollow=14434, rightFollow=14430,
                 enragedLeft=14440, enragedRight=14437, enragedLeftFollow=14441, enragedRightFollow=14438,
                 blast=14443, death=14448)
    native = dict(boss=npc(archives, 16305, clips),
                  effects={key: spot_effect(archives, id_) for key, id_ in
                           dict(smite=4011, enragedSmite=4012, smiteImpact=4013,
                                blast=4015, blastImpact=4016).items()})
    arena = window(archives, 2512, 2192)
    return [('mad-angel-native', native), ('ardeaglais', arena), ('ardeaglais-models', scenery(archives, arena))]


def export_moon(archives, name, npc_id, x, y, idle, melee, magic, death):
    clips = dict(idle=idle, walk=idle, melee=melee, magic=magic, death=death)
    native = dict(boss=npc(archives, npc_id, clips), effects={'glyph': spot_effect(archives, 2747)})
    if name == 'blood-moon':
        native['jaguar'] = npc(archives, 13021, dict(idle=12491, walk=12491, attack=12490, death=12492))
        native['effects']['bloodPool'] = spot_effect(archives, 2750)
    if name == 'blue-moon':
        native['ice'] = spot_effect(archives, 2759)
        native['effects']['storm'] = spot_effect(archives, 2752)
        native['effects']['spikes'] = spot_effect(archives, 2771)
    if name == 'eclipse-moon':
        native['clone'] = npc(archives, npc_id, clips)
        native['effects']['shield'] = spot_effect(archives, 2772)
    arena = window(archives, x-29, y-29)
    arena['locations'] = [row for row in arena['locations'] if 12 <= row[1] <= 49 and 13 <= row[2] <= 48]
    return [(name+'-native', native), (name+'-arena', arena), (name+'-models', scenery(archives, arena))]


def export_obor(archives):
    clips = dict(idle=4650, walk=4649, melee=4652, ranged=4652, death=4653)
    native = dict(boss=dict(scale=175, **npc(archives, 7416, clips)), effects={})
    arena = export_region(archives, 48, 153, True)
    arena['locations'] = [row for row in arena['locations'] if row[3] == 0 and 5 <= row[1] <= 31 and row[2] <= 27]
    return [('obor-native', native), ('obor-lair', arena), ('obor-lair-models', scenery(archives, arena))]


def export_corporeal(archives):
    clips = dict(idle=1678, walk=1684, melee=1683, weak=1679, drain=1680, spread=1681, stomp=1682, death=1676)
    native = dict(boss=dict(scale=300, **npc(archives, 319, clips)),
                  core=animated_models(archives, [11069], dict(idle=1688, walk=1688)),
                  effects={key: spot_effect(archives, id_) for key, id_ in
                           dict(weak=314, drain=315, spread=316, stomp=318, core=319, splash=1836).items()})
    arena = export_region(archives, 46, 68, True)
    arena['locations'] = [[id_, x, y, 0, shape, rotation] for id_, x, y, plane, shape, rotation in arena['locations'] if plane == 2]
    arena['planes'][0] = arena['planes'][2]
    arena['planes'][1] = [[0, 0, 0, 0, 0, 0] for _ in arena['planes'][1]]
    return [('corporeal-beast-native', native), ('corporeal-beast-lair', arena), ('corporeal-beast-lair-models', scenery(archives, arena))]


def export_vorkath(archives):
    clips = dict(idle=7948, walk=7947, death=7949, melee=7951, ranged=7952,
                 bomb=7960, freeze=7954, acid=7957, barrage=7952)
    native = dict(boss=dict(scale=104, **npc(archives, 8061, clips)),
                  spawn=animated_models(archives, [35025], dict(idle=7888, walk=7887)),
                  effects={key: spot_effect(archives, id_) for key, id_ in
                           dict(ranged=1477, rangedImpact=1478, magic=1479, magicImpact=1480,
                                bomb=1481, dragonfire=1482, acid=1483, spawn=1484, barrage=2266).items()})
    arena = export_region(archives, 35, 63, True)
    arena['locations'] = [row for row in arena['locations'] if row[3] == 0 and 14 <= row[1] <= 49 and 12 <= row[2] <= 52]
    return [('vorkath-native', native), ('vorkath-crater', arena), ('vorkath-crater-models', scenery(archives, arena))]


def export_hunllef(archives, corrupted):
    name = 'corrupted-hunllef' if corrupted else 'hunllef'
    clips = dict(idle=8417, walk=8416, attack=8419, stomp=8420, death=8421,
                 tornado=8418, toMagic=8754, toRanged=8755)
    boss = npc(archives, 9035 if corrupted else 9021, clips)
    torn = npc(archives, 9039 if corrupted else 9025, dict(idle=8423, walk=8423))
    effects = {key: spot_effect(archives, id_ + int(corrupted)) for key, id_ in
               dict(magic=1707, magicImpact=1709, ranged=1711, disable=1713, disableImpact=1715).items()}
    arena = export_region(archives, 30 if corrupted else 29, 88, True)
    room_x = 48
    arena['locations'] = [[id_, x, y, 0, shape, rotation] for id_, x, y, plane, shape, rotation in arena['locations']
                          if plane in (0, 1) and x >= room_x and y >= 46]
    arena['planes'][0] = arena['planes'][1]
    arena['planes'][1] = [[0, 0, 0, 0, 0, 0] for _ in arena['planes'][1]]
    return [(name+'-native', dict(boss=boss, tornado=torn, effects=effects)), (name+'-room', arena),
            (name+'-room-models', scenery(archives, arena))]


def window(archives, start_x, start_y):
    regions = {(x, y): export_region(archives, x, y, True)
               for x in range(start_x // 64, (start_x + 63) // 64 + 1)
               for y in range(start_y // 64, (start_y + 63) // 64 + 1)}
    data = dict(format='crwm-terrain-v1', size=64, region=[start_x // 64, start_y // 64],
                planes=[[] for _ in range(4)], locations=[], objects={}, overlays={}, underlays={})
    for x in range(start_x, start_x + 64):
        for y in range(start_y, start_y + 64):
            region = regions[x // 64, y // 64]
            for level, plane in enumerate(data['planes']):
                plane.append(region['planes'][level][x % 64 * 64 + y % 64])
    for (rx, ry), region in regions.items():
        for key in ('objects', 'underlays', 'overlays'):
            data[key].update(region[key])
        for id_, x, y, plane, shape, rotation in region['locations']:
            tx, ty = rx * 64 + x - start_x, ry * 64 + y - start_y
            if plane == 0 and 0 <= tx < 64 and 0 <= ty < 64:
                data['locations'].append([id_, tx, ty, plane, shape, rotation])
    return data

def scenery(archives, arena):
    definitions = archives.files(2, 6)
    objects = {id_: decode_object(definitions[id_], id_, include_models=True) for id_ in sorted({row[0] for row in arena['locations']})}
    models = {id_: decode(archives.cache.group(7, id_), id_, include_textures=True) for id_ in sorted({id_ for obj in objects.values() for id_, _ in obj['models']})}
    return dict(objects=objects, models=models)


def attach_texture_ids(asset, available):
    ids = set()

    def visit(value):
        if not isinstance(value, dict):
            return
        models = value.get('models')
        if models:
            for model in models.values() if isinstance(models, dict) else models:
                for index, (material, basis) in model.get('textures', {}).items():
                    model['textures'][index] = [material, texture_uv(model['vertices'], model['faces'][index], basis)]
                    ids.add(material)
        for paint in value.get('overlays', {}).values():
            if 'texture' in paint:
                ids.add(paint['texture'])
        for key, child in value.items():
            if key not in {'models', 'overlays', 'underlays', 'objects', 'clips', 'groups'}:
                visit(child)

    visit(asset)
    asset['textureIds'] = sorted(ids.intersection(available))
    return asset['textureIds']


def export_textures(archives, output, ids, definitions):
    root = output / 'region-textures'
    root.mkdir(parents=True, exist_ok=True)
    for id_ in sorted(ids):
        sprite_id = Cursor(definitions[id_], 0).u16()
        files = archives.files(8, sprite_id)
        width, height, frames = decode_sprite(files[min(files)], sprite_id)
        (root / f'{id_}.png').write_bytes(png(width, height, frames[0][4]))


def bake_animaya(archives, assets, extractor):
    by_id = {}
    def collect(value):
        if not isinstance(value, dict):
            return
        for clip in value.get('clips', {}).values():
            if 'animaya' in clip:
                by_id.setdefault(clip['id'], []).append(clip)
        for key, child in value.items():
            if key not in ('models', 'groups', 'clips', 'objects'):
                collect(child)
    for _, asset in assets:
        collect(asset)
    inputs = {}
    for id_, (clip, *_) in by_id.items():
        group, file, start, end = clip['animaya']
        animation = archives.files(22, group)[file]
        skeleton = archives.cache.group(1, int.from_bytes(animation[1:3], 'big'))
        inputs[id_] = dict(animation=animation.hex(), skeleton=skeleton.hex(), start=start, end=end)
    if not inputs:
        return
    data = subprocess.run(['node', str(Path(__file__).with_name('animaya_extract.mjs')), str(extractor)],
                          input=json.dumps(inputs), text=True, stdout=subprocess.PIPE, check=True)
    for id_, skin in json.loads(data.stdout).items():
        for clip in by_id[int(id_)]:
            del clip['animaya']
            clip['skin'] = skin


def export(cache_path, output, extractor):
    archives = ArchiveReader(Cache(cache_path))
    mole = export_region(archives, 27, 81, True)
    assets = [('mole-lair', mole), ('mole-lair-models', scenery(archives, mole))]
    assets += export_sarachnis(archives) + export_scurrius(archives) + export_brutus(archives)
    assets += export_mad_angel(archives) + export_araxxor(archives) + export_cerberus(archives) + export_obor(archives) + export_corporeal(archives) + export_vorkath(archives)
    for moon in (
        ('blood-moon', 13011, 1390, 9630, 10999, 11004, 11000, 11005),
        ('blue-moon', 13013, 1438, 9678, 11006, 11014, 11007, 11015),
        ('eclipse-moon', 13012, 1486, 9630, 11016, 11023, 11018, 11024),
    ):
        assets += export_moon(archives, *moon)
    for corrupted in (False, True):
        assets += export_hunllef(archives, corrupted)
    bake_animaya(archives, assets, extractor)
    definitions = archives.files(9, 0)
    textures = set()
    for name, asset in assets:
        textures.update(attach_texture_ids(asset, definitions))
        file = output / f'{name}.json'
        file.write_text(json.dumps(asset, separators=(',', ':')) + '\n', encoding='utf-8')
        print(file, file.stat().st_size)
    export_textures(archives, output, textures, definitions)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets')
    parser.add_argument('--extractor', type=Path, required=True, help='Path to the supplied osrscachereader directory')
    args = parser.parse_args()
    export(args.cache, args.output, args.extractor)
