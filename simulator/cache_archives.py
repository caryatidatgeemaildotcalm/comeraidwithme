"""Read named and multi-file JS5 cache groups."""

from functools import lru_cache
import struct

from cache_extract import Cursor


class ArchiveReader:
    def __init__(self, cache):
        self.cache = cache

    @lru_cache(maxsize=None)
    def reference(self, index):
        data = self.cache.group(255, index)
        cursor = Cursor(data, 0)
        protocol = cursor.u8()
        if protocol not in (5, 6, 7):
            raise ValueError(f'Unexpected index protocol {protocol}')
        if protocol >= 6:
            cursor.p += 4
        flags = cursor.u8()

        def number():
            if protocol == 7 and data[cursor.p] >= 128:
                value = struct.unpack_from('>I', data, cursor.p)[0]
                cursor.p += 4
                return value & 0x7fffffff
            return cursor.u16()

        def ids(count):
            result = []
            current = 0
            for _ in range(count):
                current += number()
                result.append(current)
            return result

        count = number()
        groups = ids(count)
        names = {}
        if flags & 1:
            hashes = struct.unpack_from(f'>{count}I', data, cursor.p)
            names = dict(zip(hashes, groups))
            cursor.p += count * 4
        cursor.p += count * (8 +
                             (64 if flags & 2 else 0) +
                             (8 if flags & 4 else 0) +
                             (4 if flags & 8 else 0))
        counts = [number() for _ in groups]
        return {group: ids(size) for group, size in zip(groups, counts)}, names

    def group_by_name(self, index, name_hash):
        _, names = self.reference(index)
        try:
            return names[name_hash]
        except KeyError:
            raise ValueError(f'Named group {name_hash:#x} is missing from index {index}') from None

    @lru_cache(maxsize=None)
    def files(self, index, group):
        groups, _ = self.reference(index)
        ids = groups[group]
        data = self.cache.group(index, group)
        if len(ids) == 1:
            return {ids[0]: data}
        chunks = data[-1]
        end = len(data) - 1 - chunks * len(ids) * 4
        if end < 0 or not chunks:
            raise ValueError(f'Invalid file table for {index}/{group}')
        files = [bytearray() for _ in ids]
        position = 0
        table = iter(struct.iter_unpack('>i', data[end:-1]))
        for _ in range(chunks):
            size = 0
            for file in files:
                size += next(table)[0]
                if size < 0 or position + size > end:
                    raise ValueError(f'Invalid file size for {index}/{group}')
                file.extend(data[position:position + size])
                position += size
        if position != end:
            raise ValueError(f'Incomplete file table for {index}/{group}')
        return dict(zip(ids, files))
