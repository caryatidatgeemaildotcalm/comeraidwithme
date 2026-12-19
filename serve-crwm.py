from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
SCIM_BUILD = ROOT / 'scim' / 'dist'
OPENSCIM_BUILD = ROOT / 'openscim-runtime'
OPENSCIM_ROUTES = frozenset(('colosseum', 'araxxor', 'alchemical-hydra', 'doom-of-mokhaiotl',
                            'maggot-king', 'phosanis-nightmare', 'corrupted-hunllef', 'mad-angel'))


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.mjs': 'text/javascript', '.js': 'text/javascript',
                      '.wasm': 'application/wasm', '.json': 'application/json'}
    def translate_path(self, path):
        local = Path(super().translate_path(path))
        url = urlsplit(path).path
        if url.startswith('/openscim-runtime/') and local.is_relative_to(OPENSCIM_BUILD):
            relative = local.relative_to(OPENSCIM_BUILD)
            built = local
            if built.is_file():
                return str(built)
            if not relative.suffix:
                page = built / 'index.html'
                index = OPENSCIM_BUILD / 'index.html'
                return str(page if page.is_file() else index if index.is_file()
                           else ROOT / 'openscim-encounters.html')
            return str(built)
        if url.startswith('/scim/'):
            relative = local.relative_to(ROOT / 'scim') if local.is_relative_to(ROOT / 'scim') else None
            if relative is None:
                return str(ROOT / 'scim-unavailable.html')
            built = SCIM_BUILD / relative
            index = SCIM_BUILD / 'index.html'
            if built.is_file():
                return str(built)
            if not relative.suffix:
                return str(index if index.is_file() else ROOT / 'scim-unavailable.html')
            return str(built)
        if not local.exists():
            built = SCIM_BUILD / local.relative_to(ROOT)
            if built.is_file():
                return str(built)
        return str(local)

    def send_head(self):
        url = urlsplit(self.path)
        slug = url.path.removeprefix('/scim/').removeprefix('open/').strip('/')
        if url.path.startswith('/scim/') and slug in OPENSCIM_ROUTES:
            self.send_response(302)
            self.send_header('Location', '/openscim-runtime/' + slug + '/' + ('?' + url.query if url.query else ''))
            self.end_headers()
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

if __name__ == '__main__':
    os.chdir(ROOT)
    port = int(os.environ.get('CRWM_PORT', '8000'))
    with ThreadingHTTPServer(('127.0.0.1', port), Handler) as server:
        print(f'ComeRaidWithMe: http://localhost:{port}/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
