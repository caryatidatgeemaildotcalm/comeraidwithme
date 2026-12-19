"""Decode placed map objects and the definition fields used for collision."""

from cache_extract import Cursor


def short_smart(cursor):
    return cursor.u8() if cursor.b[cursor.p] < 128 else cursor.u16() - 32768


def decode_locations(data):
    cursor = Cursor(data, 0)
    object_id = -1
    locations = []
    while True:
        delta = 0
        part = short_smart(cursor)
        while part == 32767:
            delta += part
            part = short_smart(cursor)
        delta += part
        if delta == 0:
            return locations
        object_id += delta
        position = 0
        while (delta := short_smart(cursor)) != 0:
            position += delta - 1
            plane = position >> 12
            if plane > 3:
                raise ValueError(f'Invalid plane in placement for object {object_id}')
            shape, rotation = divmod(cursor.u8(), 4)
            locations.append([object_id, (position >> 6) & 63, position & 63, plane, shape, rotation])


# Fixed-length fields unused by the collision preview, from the supplied ObjectLoader.
SKIP_LENGTHS = {
    18: 0, 19: 1, 21: 0, 22: 0, 23: 0, 24: 2, 28: 1, 29: 1, 39: 1, 42: 2,
    61: 2, 62: 0, 64: 0, 65: 2, 66: 2, 67: 2, 68: 2, 69: 1, 70: 2, 71: 2,
    72: 2, 73: 0, 74: 0, 75: 1, 78: 4, 81: 1, 82: 2, 89: 0, 90: 0, 91: 1,
    93: 6, 94: 0, 95: 1, 96: 1,
}
LIST_ITEM_LENGTHS = {1: 3, 5: 2, 6: 5, 7: 4, 40: 4, 41: 4}


def read_string(cursor):
    end = cursor.b.index(0, cursor.p)
    value = cursor.b[cursor.p:end].decode('cp1252', errors='replace')
    cursor.p = end + 1
    return value


def decode_object(data, object_id, include_models=False):
    cursor = Cursor(data, 0)
    result = dict(name='', width=1, length=1, blockWalk=2)
    if include_models:
        result.update(models=[], offset=[0, 0, 0], scale=[128, 128, 128], recolors={}, mirror=False)
    while (opcode := cursor.u8()) != 0:
        if opcode == 2:
            result['name'] = read_string(cursor)
        elif opcode in (14, 15):
            result['width' if opcode == 14 else 'length'] = cursor.u8()
        elif opcode in (17, 27):
            result['blockWalk'] = 0 if opcode == 17 else 1
        elif include_models and opcode in (1, 5, 6, 7):
            for _ in range(cursor.u8()):
                model_id = cursor.u16()
                if opcode in (6, 7):
                    model_id = model_id * 65536 + cursor.u16()
                result['models'].append([model_id, cursor.u8() if opcode in (1, 6) else 10])
        elif include_models and opcode in (65, 66, 67, 70, 71, 72):
            value = cursor.u16()
            if opcode in (65, 66, 67):
                result['scale'][opcode - 65] = value
            else:
                result['offset'][opcode - 70] = value if value < 32768 else value - 65536
        elif include_models and opcode == 40:
            for _ in range(cursor.u8()):
                original, replacement = cursor.u16(), cursor.u16()
                result['recolors'][original] = replacement
        elif include_models and opcode == 62:
            result['mirror'] = True
        elif opcode in SKIP_LENGTHS:
            cursor.p += SKIP_LENGTHS[opcode]
        elif opcode in LIST_ITEM_LENGTHS:
            count = cursor.u8()
            cursor.p += count * LIST_ITEM_LENGTHS[opcode]
        elif 30 <= opcode <= 34 or opcode in (100, 101, 102):
            cursor.p += {100: 2, 101: 13, 102: 15}.get(opcode, 0)
            read_string(cursor)
        elif opcode in (77, 92, 97, 98):
            width = 3 if opcode in (97, 98) else 2
            cursor.p += 4 + (width if opcode in (92, 98) else 0)
            count = cursor.u8()
            cursor.p += width * (count + 1)
        elif opcode == 79:
            cursor.p += 6
            count = cursor.u8()
            cursor.p += 2 * count
        elif opcode == 249:
            for _ in range(cursor.u8()):
                is_string = cursor.u8() == 1
                cursor.p += 3
                if is_string:
                    read_string(cursor)
                else:
                    cursor.p += 4
        else:
            raise ValueError(f'Unsupported opcode {opcode} on object {object_id} at byte {cursor.p - 1}')
    return result


def export_locations(archives, data):
    locations = decode_locations(data)
    files = archives.files(2, 6)
    definitions = {id_: decode_object(files[id_], id_) for id_ in sorted({row[0] for row in locations})}
    return dict(locations=locations, objects=definitions)
