"""Build a portable read-only HTML copy without changing the Pages files."""
import json
import sys
from pathlib import Path

from check import ROOT, load, validate

data = load()
validate(data)
target = Path(sys.argv[1] if len(sys.argv) > 1 else 'archive-preview.html')
if target.resolve() == (ROOT / 'index.html').resolve() or target.suffix != '.html':
    sys.exit('Choose a new HTML preview path.')
page = (ROOT / 'index.html').read_text(encoding='utf8')
css = (ROOT / 'style.css').read_text(encoding='utf8')
js = (ROOT / 'script.js').read_text(encoding='utf8')
payload = json.dumps(data, ensure_ascii=False).replace('<', r'\u003c')
page = page.replace('<link rel="stylesheet" href="style.css?v=0.2.1">', f'<style>{css}</style>')
page = page.replace('<script src="script.js?v=0.2.1" defer></script>', '')
page = page.replace('</body>', f'<script>window.archiveData={payload};\n{js}</script></body>')
target.write_text(page, encoding='utf8')
print(target)
