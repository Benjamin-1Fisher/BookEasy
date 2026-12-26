"""Serve the BookEasy marketing site locally with the joining form in test mode."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent / 'dist'
JOIN = ROOT / 'bookeasy/join/index.html'


class Preview(SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(unquote(urlsplit(self.path).path))).resolve()
        if path == JOIN or path == JOIN.parent:
            page = JOIN.read_text(encoding='utf-8').replace(
                'id="studio-contact"', 'id="studio-contact" data-preview', 1
            ).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(page)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return BytesIO(page)
        return super().send_head()

    def end_headers(self):
        # Also prevent native form submissions when JavaScript is disabled.
        self.send_header('Content-Security-Policy', "form-action 'none'; connect-src 'self'")
        super().end_headers()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=4388)
    port = parser.parse_args().port
    with ThreadingHTTPServer(('127.0.0.1', port), partial(Preview, directory=str(ROOT))) as server:
        print(f'http://127.0.0.1:{port}/bookeasy/', flush=True)
        server.serve_forever()
