import unittest

from terrain_extract import decode_paint, decode_tiles, name_hash
from location_extract import decode_locations, decode_object


class TerrainDecoderTest(unittest.TestCase):
    def test_placement_deltas_and_rotation(self):
        data = bytes.fromhex('ffff 04 43 2b 02 00 00 02 90c6 58 00 00')
        self.assertEqual(decode_locations(data), [[32770, 1, 2, 0, 10, 3],
                                                  [32770, 1, 3, 0, 0, 0],
                                                  [32772, 3, 5, 1, 22, 0]])

    def test_object_definition_and_medium_transforms(self):
        data = bytes.fromhex('02 526f636b00 0e02 0f03 11 61 1984ffff01008225008228 00')
        self.assertEqual(decode_object(data, 42), dict(name='Rock', width=2, length=3, blockWalk=0))
        self.assertEqual(decode_object(bytes.fromhex('1b00'), 43)['blockWalk'], 1)

    def test_tile_opcodes_and_plane_heights(self):
        base = bytes.fromhex('0007 0080 0032 0055 0001 20')
        empty_tiles = bytes.fromhex('0001 01') * 4095
        upper = bytes.fromhex('0000') + empty_tiles
        planes = decode_tiles(base + empty_tiles + upper * 3 + b'\x00', 27, 81)
        self.assertEqual(planes[0][0], [256, 4, 128, 1, 1, 1])
        self.assertEqual([plane[0][0] for plane in planes], [256, 496, 736, 976])
        self.assertEqual(planes[3][-1], [0, 0, 0, 0, 0, 0])

    def test_unsigned_colors_and_overlay_texture(self):
        self.assertEqual(decode_paint(bytes.fromhex('01 ff8899 00'), False), {'rgb': 0xff8899})
        self.assertEqual(decode_paint(bytes.fromhex('01 ff00ff 02 10 05 07 abcdef 00'), True),
                         {'rgb': 0xff00ff, 'texture': 16, 'showUnderlay': True, 'secondaryRgb': 0xabcdef})
        self.assertEqual(name_hash('m27_81'), 0xbcdb3ee6)


if __name__ == '__main__':
    unittest.main()
