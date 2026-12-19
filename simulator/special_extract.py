"""Export player special attack clips and spot effects from a supplied cache."""
import argparse
import json
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache
from jad_extract import animated_models, spot_effect
from mole_extract import sequence

# Legacy sequence and spot effect IDs from RuneLite gamevals and the local cache.
SPECIALS = {
    'arkan': (12297, 3337),
    'ayak': (12394, 3364),
    'bludgeon': (3299, None),
    'ballista': (7222, 344),
    'ralos': (10914, None),
    'webweaver': (9964, None),
    'knife': (8194, 1630),
    'saradomin-sword': (1132, 1209),
    'blessed-sword': (1133, 1745),
    'burning-claws': (11140, 2814),
    'scorching-bow': (11133, 2806),
    'emberlight': (11138, 2810),
    'scimitar': (1872, 347),
    'dragon-sword': (7515, 1369),
    'dragon-halberd': (1203, 478),
    'crystal-halberd': (1203, 1232),
    'rampage': (1056, 246),
    'quick-smash': (1667, None),
    'eldritch': (8548, 1762),
    'volatile': (8546, 1760),
    'snapshot': (1074, 256),
    'whip': (1669, 341),
    'puncture': (1062, 252),
    'cleave': (1058, 248),
    'warhammer': (1378, 1292),
    'claws': (7514, 1171),
    'elder-maul': (11124, 2804),
    'blowpipe': (876, 1043),
    'abyssal-dagger': (3300, 1283),
    'voidwaker': (11275, 2834),
    'armadyl': (7644, 1206),
    'bandos': (7642, 1208),
    'saradomin': (7640, 1207),
    'zamorak': (7638, 1205),
}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets' / 'player' / 'specials.json')
    args = parser.parse_args()
    reader = ArchiveReader(Cache(args.cache))
    clips, effects = {}, {}
    for name, (seq, spot) in SPECIALS.items():
        try:
            clips[name] = sequence(reader, seq)
            if spot is not None:
                effects[name] = spot_effect(reader, spot)
        except (KeyError, ValueError) as error:
            print(f'{name}: {error}')
    impacts = {name: spot_effect(reader, id_) for name, id_ in {'voidwaker': 2363, 'elder-maul': 2805, 'ayak': 3365, 'eldritch': 1761, 'volatile': 1759}.items()}
    thralls = {
        'ghost': (41988, dict(idle=894, walk=10792, attack=11101, death=11595, spawn=9047)),
        'skeleton': (41989, dict(idle=13670, walk=13671, attack=13672, death=13674, spawn=9048)),
        'zombie': (41985, dict(idle=13675, walk=13676, attack=13681, death=13680)),
    }
    thrall_assets = {name: animated_models(reader, [model], clips) for name, (model, clips) in thralls.items()}
    (args.output.parent / 'thralls.json').write_text(json.dumps(thrall_assets, separators=(',', ':'))+'\n', encoding='utf-8')
    args.output.write_text(json.dumps(dict(clips=clips, effects=effects, impacts=impacts), separators=(',', ':'))+'\n', encoding='utf-8')
    print(f'{len(clips)} clips, {len(effects)} spot effects')
