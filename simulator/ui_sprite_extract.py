"""Extract selected local OSRS interface sprites into transparent PNGs."""
import argparse
import json
import struct
import zlib
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache


def decode_sprite(data, sprite_id):
    count = int.from_bytes(data[-2:], 'big')
    if not count:
        raise ValueError(f'Sprite archive {sprite_id} has no frames')
    footer = len(data) - 7 - count * 8
    canvas_w, canvas_h = struct.unpack_from('>HH', data, footer)
    palette_count = data[footer + 4] + 1
    pos = footer + 5
    offsets_x = [struct.unpack_from('>H', data, pos + i * 2)[0] for i in range(count)]
    pos += count * 2
    offsets_y = [struct.unpack_from('>H', data, pos + i * 2)[0] for i in range(count)]
    pos += count * 2
    widths = [struct.unpack_from('>H', data, pos + i * 2)[0] for i in range(count)]
    pos += count * 2
    heights = [struct.unpack_from('>H', data, pos + i * 2)[0] for i in range(count)]
    palette_pos = footer - (palette_count - 1) * 3
    palette = [0] + [int.from_bytes(data[palette_pos + i * 3:palette_pos + i * 3 + 3], 'big') or 1
                     for i in range(palette_count - 1)]
    cursor = 0
    frames = []
    for frame in range(count):
        width, height = widths[frame], heights[frame]
        area = width * height
        flags = data[cursor]
        cursor += 1
        indices = [0] * area
        if flags & 1:
            for x in range(width):
                for y in range(height):
                    indices[y * width + x] = data[cursor]
                    cursor += 1
        else:
            indices[:] = data[cursor:cursor + area]
            cursor += area
        if flags & 2:
            alphas = [0] * area
            if flags & 1:
                for x in range(width):
                    for y in range(height):
                        value = data[cursor]
                        alphas[y * width + x] = value
                        cursor += 1
            else:
                for i, value in enumerate(data[cursor:cursor + area]):
                    alphas[i] = value
                cursor += area
        else:
            alphas = [255 if index else 0 for index in indices]
        rgba = bytearray(canvas_w * canvas_h * 4)
        for y in range(height):
            for x in range(width):
                index = indices[y * width + x]
                color = palette[index] if index < len(palette) else 0
                out = ((y + offsets_y[frame]) * canvas_w + x + offsets_x[frame]) * 4
                rgba[out:out + 4] = bytes((color >> 16 & 255, color >> 8 & 255, color & 255,
                                           max(0, min(255, alphas[y * width + x]))))
        frames.append((width, height, offsets_x[frame], offsets_y[frame], bytes(rgba)))
    return canvas_w, canvas_h, frames


def png(width, height, rgba):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    rows = b''.join(b'\0' + rgba[y * width * 4:(y + 1) * width * 4] for y in range(height))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)) +
            chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def export(cache_path, output, ids=(1358, 1359, 1360, 1629, 127, 128, 129, 197, 201, 203, 204, 440, 515, 516, 517, 518, 519, 520, 521, 522, 900, 901, 902, 903, 904, 905, 906, 907, 908, 909, 910, 1017, 1031, 1032, 1036, 1067, 1068, 1069, 1070, 1071, 1072, 1092, 1610)):
    archives = ArchiveReader(Cache(cache_path))
    manifest = {}
    output.mkdir(parents=True, exist_ok=True)
    for sprite_id in ids:
        frames = archives.files(8, sprite_id)
        data = frames[min(frames)]
        width, height, decoded = decode_sprite(data, sprite_id)
        if sprite_id == 440:
            decoded = decoded[:3]
        for index, (fw, fh, ox, oy, rgba) in enumerate(decoded):
            prefix = 'hitmark' if sprite_id in (1358, 1359, 1360, 1629) else 'interface' if sprite_id in (1017, 1031, 1032, 1036, 1071, 1072) else 'icon'
            file = f'{prefix}-{sprite_id}-{index}.png'
            (output / file).write_bytes(png(width, height, rgba))
            manifest[f'{sprite_id}:{index}'] = dict(file=file, width=width, height=height,
                                                    frameWidth=fw, frameHeight=fh, offsetX=ox, offsetY=oy)
    (output / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')))
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets' / 'ui')
    args = parser.parse_args()
    print(export(args.cache, args.output))
