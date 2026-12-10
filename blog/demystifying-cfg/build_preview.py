"""Build a portable HTML preview with local LaTeX rendering and all assets embedded."""
import argparse
import base64
import mimetypes
import re
from urllib.parse import urlsplit
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
args = parser.parse_args()
html = (root / 'index.html').read_text()

def data_uri(path):
    mime = mimetypes.guess_type(path)[0] or 'application/octet-stream'
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()

def inline_styles(match):
    path = root / urlsplit(match[1]).path
    css = re.sub(r"^@import[^\n]+\n?", '', path.read_text(), flags=re.MULTILINE)
    def embed_url(m):
        relative = m[1].strip('\"\'')
        if relative.startswith(('data:', 'https:', 'http:', '#')):
            return m[0]
        return 'url("' + data_uri(path.parent / relative) + '")'
    css = re.sub(r'url\(([^)]+)\)', embed_url, css)
    return '<style>' + css + '</style>'

html = re.sub(r'<link rel="stylesheet" href="([^\"]+)">', inline_styles, html)
scripts = []
def inline_script(match):
    code = (root / urlsplit(match[1]).path).read_text().replace('</script', '<\\/script')
    scripts.append('<script>' + code + '</script>')
    return ''
html = re.sub(r'<script src="([^\"]+)" defer></script>', inline_script, html)
html = html.replace('</body>', ''.join(scripts) + '</body>')
html = re.sub(r'src="(assets/[^\"]+)"', lambda m: 'src="' + data_uri(root / urlsplit(m[1]).path) + '"', html)
html = re.sub(r'href="(assets/[^\"]+\.pdf)"', lambda m: 'download="' + Path(m[1]).name + '" href="' + data_uri(root / urlsplit(m[1]).path) + '"', html)
html = html.replace('href="/', 'href="https://zhilingzhou7.github.io/')
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(html)
print(f'Portable preview: {args.output} ({args.output.stat().st_size / 1048576:.1f} MB)')
