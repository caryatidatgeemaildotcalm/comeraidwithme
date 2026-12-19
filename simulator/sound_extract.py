"""Render index-4 sound effects from the supplied cache with JagFx CLI."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
import wave

from cache_archives import ArchiveReader
from cache_extract import Cache


def export(cache_path, decoder, output, effects):
    archives = ArchiveReader(Cache(cache_path))
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='crwm-sound-') as temp:
        patch = Path(temp) / 'effect.synth'
        rendered = Path(temp) / 'effect.wav'
        for name, sound_id in effects.items():
            files = archives.files(4, sound_id)
            patch.write_bytes(files[min(files)])
            subprocess.run([str(decoder), '--input', str(patch), '--output', str(rendered)],
                           check=True, stdout=subprocess.DEVNULL)
            with wave.open(str(rendered), 'rb') as wav:
                if not wav.getnframes():
                    raise ValueError(f'Empty sound effect {sound_id} ({name})')
            (output / f'{name}.wav').write_bytes(rendered.read_bytes())
            rendered.unlink()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('decoder', type=Path, help='Path to JagFx CLI 3.0.0 launcher')
    parser.add_argument('--output', type=Path, default=Path(__file__).parent / 'assets' / 'sounds')
    parser.add_argument('--all', action='store_true', help='Export the full index by numeric sound ID')
    args = parser.parse_args()
    if args.all:
        groups, _ = ArchiveReader(Cache(args.cache)).reference(4)
        effects = {str(sound_id): sound_id for sound_id in groups}
    else:
        effects = json.loads(Path(__file__).with_name('sound-effects.json').read_text())
    export(args.cache, args.decoder.resolve(), args.output, effects)
    print(f'Exported {len(effects)} cache sound effects.')
