"""Build a portable HTML preview with figures, styles, scripts, and figure PDFs embedded."""
import argparse
import base64
import mimetypes
import re
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
args = parser.parse_args()
html = (root / 'index.html').read_text()
css = (root / 'style.css').read_text()
css = re.sub(r"^@import[^\n]+\n?", '', css, flags=re.MULTILINE)  # Offline system-font fallbacks.
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
html = html.replace('<script src="script.js" defer></script>', '')
html = html.replace('</body>', '<script>' + (root / 'script.js').read_text() + '</script></body>')
def data_uri(relative):
    path = root / relative
    mime = mimetypes.guess_type(path)[0] or 'application/octet-stream'
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()
html = re.sub(r'src="(assets/[^\"]+)"', lambda m: 'src="' + data_uri(m[1]) + '"', html)
html = re.sub(r'href="(assets/[^\"]+\.pdf)"', lambda m: 'download="' + Path(m[1]).name + '" href="' + data_uri(m[1]) + '"', html)
html = html.replace('href="/', 'href="https://zhilingzhou7.github.io/')
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(html)
print(f'Portable preview: {args.output} ({args.output.stat().st_size / 1048576:.1f} MB)')
