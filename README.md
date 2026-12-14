# What's It All About?

An independent fan-curated archive of Georgia Ellery's public creative work.

## Local preview
Run `python -m http.server 8000` from the repository root and open http://localhost:8000. The site reads JSON via fetch, so opening index.html directly may not work.

## Editing
- `index.html`: page structure
- `style.css`: visual design
- `script.js`: rendering and search
- `data/interviews.json`: interview index, with stable IDs and verification status
- `data/albums.json`: record entries linked to interview IDs

## Editorial policy
Verify primary sources before treating leads as facts. Use original summaries and links; do not republish unauthorized photography or entire interviews. Focus on public creative activity, not private life or whereabouts.

## Deployment
In repository Settings → Pages, choose Deploy from a branch, main, / (root), then Save.

## Vol. 02 · 0.2.1

[审查与路线图](docs/ROADMAP.md) · [编辑手册](docs/EDITORIAL.md) · [研究队列](docs/RESEARCH.md) · [版本记录](CHANGELOG.md)

The existing IDs and section anchors still work. Open #the-city for a two-source reading path, #steenz for the original reading list or #laughing-stock for its record page. All reader-facing text is in English. The source language filter describes the linked publication. Translated titles are identified in the reader.

- data/notes.json stores individual observations with speaker, source ID, locator and linked entity IDs.
- data/entities.json holds canonical names, aliases and types. The listening room contributes five additional entities from data/albums.json.
- Graph edges mean co-mention within a note. The timeline uses event_year for creative events and date for publications.

### Maintenance

Use Python 3.10+ with the standard library. Run from the repository root.

~~~sh
python scripts/check.py
python scripts/test_check.py
node --check script.js
python scripts/preview.py
python scripts/check.py --links
~~~

The preview command produces a standalone archive-preview.html for offline review. Keep that generated copy out of source control. HTTP checks cover publication, catalogue and supporting evidence URLs. They flag redirects and transient errors for manual review and fail on 404/410. Dynamic Spotify searches are separate listening aids. A successful request cannot verify the meaning of the article.

For each change, check search with Laughing Stock, Saya Grey and The Seventh Seal. Select Japanese and 2023 together. Confirm that the record detail still opens Steenz when the interview list excludes it. Test translated titles, Back, Escape, mobile widths and a fresh #the-city link before release. Recheck the public Pages URL after merging.
