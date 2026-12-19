"""Export named spell icons from the local cache using gameval SpriteID aliases."""
import argparse
import json
import re
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache
from ui_sprite_extract import decode_sprite, png

CLASSES = (
    ('Standard', 'Magicon', 'Magicoff'),
    ('Standard', 'Magicon2', 'Magicoff2'),
    ('Lunar', 'LunarMagicOn', 'LunarMagicOff'),
    ('Arceuus', 'MagicNecroOn', 'MagicNecroOff'),
)
ANCIENT_TELEPORTS = {'PADDEWWA', 'SENNTISTEN', 'KHARYRLL', 'LASSAR',
                     'DAREEYAK', 'CARRALLANGAR', 'ANNAKARL', 'GHORROCK'}


def aliases(source, name):
    section = re.search(r'class '+name+r'\s*\{(.*?)\n\s*\}', source, re.S)[1]
    ids = {}
    for key, value in re.findall(r'int\s+(\w+)\s*=\s*(\w+);', section):
        ids[key] = int(value) if value.isdigit() else ids[value]
    return ids


def export(cache, source, output):
    reader = ArchiveReader(Cache(cache))
    source = source.read_text(encoding='utf-8')
    catalogue = {book: [] for book in ('Standard', 'Ancient', 'Lunar', 'Arceuus')}
    output.mkdir(parents=True, exist_ok=True)
    written = set()
    groups, _ = reader.reference(8)
    for book, on, off in CLASSES:
        active, disabled = aliases(source, on), aliases(source, off)
        for key, sprite in active.items():
            if key.startswith('_') or not re.fullmatch(r'[A-Z][A-Z_0-9]+', key):
                continue
            target = book
            if book == 'Standard' and (
                re.fullmatch(r'(ICE|BLOOD|SHADOW|SMOKE)_(BURST|RUSH|BLITZ|BARRAGE)', key)
                or key.split('_')[0] in ANCIENT_TELEPORTS
            ):
                target = 'Ancient'
            if any(entry[0] == key for entry in catalogue[target]):
                continue
            icons = []
            for icon in [sprite, disabled.get(key)]:
                if icon is None or icon not in groups:
                    continue
                if icon not in written:
                    files = reader.files(8, icon)
                    width, height, frames = decode_sprite(files[min(files)], icon)
                    (output / f'{icon}.png').write_bytes(png(width, height, frames[0][4]))
                    written.add(icon)
                icons.append(icon)
            if icons and icons[0] == sprite:
                catalogue[target].append([key, *icons])
    (output / 'catalogue.json').write_text(json.dumps(catalogue, separators=(',', ':')), encoding='utf-8')
    return {book: len(entries) for book, entries in catalogue.items()}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('sprite_ids', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets' / 'ui' / 'spells')
    args = parser.parse_args()
    print(export(args.cache, args.sprite_ids, args.output))
