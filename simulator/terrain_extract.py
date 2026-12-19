"""Export terrain tiles and paint definitions from a local OSRS LIVE cache."""

import argparse
import json
import math
from pathlib import Path

from cache_extract import Cache, Cursor
from cache_archives import ArchiveReader
from location_extract import export_locations


REGION_SIZE = 64


def name_hash(name):
    value = 0
    for char in name:
        value = (31 * value + ord(char)) & 0xffffffff
    return value


def noise(x, y):
    value = x + 57 * y
    value ^= value << 13
    return ((value * (15731 * value * value + 789221) + 1376312589) >> 19) & 255


def smooth_noise(x, y):
    corners = sum(noise(x + dx, y + dy) for dx in (-1, 1) for dy in (-1, 1))
    sides = noise(x - 1, y) + noise(x + 1, y) + noise(x, y - 1) + noise(x, y + 1)
    return corners // 16 + sides // 8 + noise(x, y) // 4


def interpolated_noise(x, y, scale):
    def interpolate(a, b, offset):
        weight = (65536 - int(math.cos(math.pi * offset / scale) * 65536)) >> 1
        return ((a * (65536 - weight)) >> 16) + ((b * weight) >> 16)

    x, dx = divmod(x, scale)
    y, dy = divmod(y, scale)
    low = interpolate(smooth_noise(x, y), smooth_noise(x + 1, y), dx)
    high = interpolate(smooth_noise(x, y + 1), smooth_noise(x + 1, y + 1), dx)
    return interpolate(low, high, dy)


def ground_height(x, y):
    x += 932731
    y += 556238
    coarse = interpolated_noise(x + 45365, y + 91923, 4) - 128
    medium = (interpolated_noise(x + 10294, y + 37821, 2) - 128) >> 1
    fine = (interpolated_noise(x, y, 1) - 128) >> 2
    return 8 * max(10, min(60, 35 + int((coarse + medium + fine) * .3)))


def decode_tiles(data, region_x, region_y):
    cursor = Cursor(data, 0)
    planes = []
    for plane in range(4):
        tiles = []
        for x in range(REGION_SIZE):
            for y in range(REGION_SIZE):
                underlay = overlay = shape = rotation = flags = 0
                previous = planes[-1][len(tiles)][0] if plane else 0
                while True:
                    opcode = cursor.u16()
                    if opcode == 0:
                        height = previous + 240 if plane else ground_height(region_x * 64 + x, region_y * 64 + y)
                        break
                    if opcode == 1:
                        value = cursor.u8()
                        height = previous + (0 if value == 1 else value * 8)
                        break
                    if opcode <= 49:
                        overlay = cursor.u16()
                        shape, rotation = divmod(opcode - 2, 4)
                    elif opcode <= 81:
                        flags = opcode - 49
                    else:
                        underlay = opcode - 81
                tiles.append([height, underlay, overlay, shape, rotation, flags])
        planes.append(tiles)
    # Recent region files can append metadata after the four tile planes.
    return planes


def decode_paint(data, overlay):
    cursor = Cursor(data, 0)
    paint = {}
    while (opcode := cursor.u8()) != 0:
        if opcode == 1 or (overlay and opcode == 7):
            rgb = (cursor.u16() << 8) | cursor.u8()
            paint['rgb' if opcode == 1 else 'secondaryRgb'] = rgb
        elif overlay and opcode == 2:
            paint['texture'] = cursor.u8()
        elif overlay and opcode == 5:
            paint['showUnderlay'] = True
        elif not (overlay and opcode == 8):
            raise ValueError(f'Unknown terrain paint opcode {opcode}')
    return paint


def export_region(archives, x, y, include_locations=False):
    groups, names = archives.reference(5)
    if names:
        group = archives.group_by_name(5, name_hash(f'm{x}_{y}'))
        data = archives.cache.group(5, group)
    else:
        group = (x << 8) | y
        if group not in groups or 0 not in groups[group]:
            raise ValueError(f'No terrain file for region {x},{y}')
        data = archives.files(5, group)[0]
    planes = decode_tiles(data, x, y)
    paints = {}
    for name, column, config in [('underlays', 1, 1), ('overlays', 2, 4)]:
        ids = {tile[column] for plane in planes for tile in plane} - {0}
        files = archives.files(2, config) if ids else {}
        paints[name] = {id_: decode_paint(files[id_ - 1], column == 2) for id_ in sorted(ids)}
    result = dict(format='crwm-terrain-v1', region=[x, y], size=REGION_SIZE, planes=planes, **paints)
    if include_locations:
        if names:
            location_group = archives.group_by_name(5, name_hash(f'l{x}_{y}'))
            locations = archives.cache.group(5, location_group)
        else:
            locations = archives.files(5, group).get(1, b'\x00')
        result.update(export_locations(archives, locations))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('region_x', type=int)
    parser.add_argument('region_y', type=int)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--locations', action='store_true', help='Include placed objects and their collision definitions')
    args = parser.parse_args()
    if not all(0 <= coordinate <= 255 for coordinate in (args.region_x, args.region_y)):
        parser.error('region coordinates must be between 0 and 255')
    region = export_region(ArchiveReader(Cache(args.cache)), args.region_x, args.region_y, args.locations)
    args.output.write_text(json.dumps(region, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    print(f'Exported four planes of region {args.region_x},{args.region_y} to {args.output}')


if __name__ == '__main__':
    main()
