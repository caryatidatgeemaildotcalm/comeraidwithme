"""Export legacy Giant Mole sequences from a local OSRS LIVE cache."""

import argparse
import json
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache, Cursor, decode


def frame(archives, group, file):
    data = archives.files(0, group)[file]
    header = Cursor(data, 0)
    skeleton_id, count = header.u16(), header.u8()
    skeleton = Cursor(archives.cache.group(1, skeleton_id), 0)
    size = skeleton.u8()
    types = [skeleton.u8() for _ in range(size)]
    lengths = [skeleton.u8() for _ in types]
    labels = [[skeleton.u8() for _ in range(length)] for length in lengths]
    values = Cursor(data, 3 + count)
    transforms = []
    previous = -1
    for slot in range(count):
        mask = header.u8()
        if not mask:
            continue
        kind = types[slot]
        if kind:
            for pivot in range(slot - 1, previous, -1):
                if types[pivot] == 0:
                    transforms.append([0, labels[pivot], 0, 0, 0])
                    break
        default = 128 if kind == 3 else 0
        xyz = [values.smart() if mask & axis else default for axis in (1, 2, 4)]
        transforms.append([kind, labels[slot], *xyz])
        previous = slot
    if values.p != len(data):
        raise ValueError(f'Invalid legacy frame {group}/{file}')
    return transforms


def sequence(archives, sequence_id):
    data = archives.files(2, 12)[sequence_id]
    cursor = Cursor(data, 0)
    animaya = None
    start, end = 0, 0
    while (opcode := cursor.u8()) != 0:
        if opcode == 1:
            count = cursor.u16()
            durations = [cursor.u16() for _ in range(count)]
            files = [cursor.u16() for _ in range(count)]
            groups = [cursor.u16() for _ in range(count)]
            if count:
                return dict(id=sequence_id, durations=durations,
                            frames=[frame(archives, group, file) for group, file in zip(groups, files)])
        elif opcode == 13:
            animaya = (cursor.u16(), cursor.u16())
        elif opcode == 14:
            for _ in range(cursor.u16()):
                cursor.p += 2
                if cursor.u16():
                    cursor.p += 4
        elif opcode == 15:
            start, end = cursor.u16(), cursor.u16()
        elif opcode == 18:
            cursor.p = data.index(0, cursor.p) + 1
        elif opcode in (2, 6, 7, 19):
            cursor.p += 2
        elif opcode in (3, 17):
            count = cursor.u8()
            cursor.p += count
        elif opcode in (5, 8, 9, 10, 11, 16):
            cursor.p += 1
        elif opcode != 4:
            raise ValueError(f'Unexpected opcode {opcode} before frames in sequence {sequence_id}')
    if animaya is not None and end > start:
        return dict(id=sequence_id, durations=[1]*(end-start),
                    frames=list(range(end-start)), animaya=[*animaya, start, end])
    return dict(id=sequence_id, durations=[1], frames=[[]])



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path,
                        default=Path(__file__).parent / 'assets' / 'mole-animation.json')
    args = parser.parse_args()
    cache = Cache(args.cache)
    archives = ArchiveReader(cache)
    # Sequence names from the supplied OpenRune Extractor animationNames.json.
    sequences = dict(idle=3309, death=3310, defend=3311, attack=3312,
                     walk=3313, burrow=3314, emerge=3315)
    models = {}
    for model_id in (12076, 12075, 12074, 12077):
        model = decode(cache.group(7, model_id), model_id, include_groups=True)
        if all(group < 0 for group in model['groups']):
            raise ValueError(f'Model {model_id} has no vertex groups')
        models[model_id] = dict(vertices=model['groups'], faces=model['faceGroups'])
    clips = {name: sequence(archives, sequence_id) for name, sequence_id in sequences.items()}
    args.output.write_text(json.dumps(dict(groups=models, clips=clips), separators=(',', ':')) + '\n',
                           encoding='utf-8', newline='\n')
    print({name: (len(clip['frames']), sum(clip['durations']) * 20) for name, clip in clips.items()})


if __name__ == '__main__':
    main()
