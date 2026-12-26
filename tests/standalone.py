"""Check the portable BookEasy site without making any network requests."""
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlsplit

root = Path(__file__).resolve().parents[1] / 'dist'
origin = 'https://bookeasy.example'
checked = set()


def verify(file, ref):
    if not ref or ref.startswith(('#', 'data:', 'mailto:', 'tel:')):
        return
    result = urlsplit(urljoin(origin + '/' + file.relative_to(root).as_posix(), ref))
    assert result.netloc == 'bookeasy.example', (file, 'external asset', ref)
    local = root / unquote(result.path.lstrip('/'))
    if local.is_dir():
        local = local / 'index.html'
    assert local.is_file(), (file, 'missing', ref)
    checked.add(local)


class Links(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.file = file

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'canonical':
            return
        for key in ['src', 'href', 'poster']:
            ref = attrs.get(key)
            if tag == 'a' and ref and ref.startswith('https://'):
                continue
            verify(self.file, ref)
        for item in attrs.get('srcset', '').split(','):
            if item.strip():
                verify(self.file, item.split()[0])


for file in root.rglob('*.html'):
    Links(file).feed(file.read_text(encoding='utf-8'))
for file in root.rglob('*.css'):
    for match in re.finditer(r'url\(\s*["\x27]?([^"\x27)\s]+)', file.read_text(encoding='utf-8')):
        verify(file, match.group(1))
for slug in ('basic', 'plus', 'premium', 'premium/about', 'premium/gallery', 'premium/services'):
    page = root / 'b' / slug / 'index.html'
    html = page.read_text(encoding='utf-8')
    assert 'noindex' in html and "form-action 'none'" in html and "connect-src 'none'" in html, slug
    assert '/bookeasy/sandbox/week.js' in html, slug
print(f'Checked {len(checked)} local resources and six isolated booking routes.')
