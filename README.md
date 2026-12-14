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
