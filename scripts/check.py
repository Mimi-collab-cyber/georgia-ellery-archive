"""Offline integrity checks. Add --links for a separate HTTP audit."""
import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
FILES = ('interviews', 'albums', 'entities', 'notes')
KINDS = set('artist album track ep book art film place fashion instrument series'.split())
RELATIONS = set('pick production comparison credit influence live collaboration writing history fashion'.split())


def load():
    return {key: json.loads((ROOT / 'data' / (key + '.json')).read_text(encoding='utf8'))
            for key in FILES}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def strings(row, *keys):
    for key in keys:
        value = row.get(key)
        require(isinstance(value, str) and value.strip(), f'{row.get("id")}: missing {key}')


def bilingual(row, field):
    value = row.get(field)
    require(isinstance(value, dict), f'{row["id"]}: missing {field}')
    for lang in ('zh', 'en'):
        require(isinstance(value.get(lang), str) and value[lang].strip(),
                f'{row["id"]}: missing {field}.{lang}')


def validate(data):
    html = (ROOT / 'index.html').read_text(encoding='utf8')
    ids = set(re.findall(r' id="([^"]+)"', html)) | {'title'}
    for key in FILES:
        require(isinstance(data[key], list) and data[key], f'{key}: expected nonempty list')
        for row in data[key]:
            strings(row, 'id')
            value = row['id']
            require(re.fullmatch('[a-z][a-z0-9-]*', value), f'Invalid ID {value}')
            require(value not in ids, f'Duplicate or reserved ID {value}')
            ids.add(value)
    for anchor in re.findall(r'href="#([^"]+)"', html):
        require(anchor in ids, f'Missing target {anchor}')

    urls = set()

    def add_url(url):
        parts = urlsplit(url)
        require(parts.scheme == 'https' and parts.hostname and '.' in parts.hostname
                and not parts.username and not re.search(r'[\s\\]', url), f'Bad link {url}')
        urls.add(url)

    sources = {s['id']: s for s in data['interviews']}
    for key, s in sources.items():
        strings(s, 'title', 'author', 'publisher', 'url', 'checked', 'date')
        require(s['status'] == 'verified', f'Unverified source {key}')
        require(s['language'] in ('en', 'zh', 'ja', 'fr', 'es'), key)
        require(s['format'] in ('column', 'interview'), key)
        published = date.fromisoformat(s['date'])
        require(published.year == s['year'] and published <= date.fromisoformat(s['checked']), key)
        bilingual(s, 'summary')
        require(s['url'] not in urls, f'Duplicate publication {key}')
        add_url(s['url'])
    entities = {x['id']: x for x in data['entities'] + data['albums']}
    for key, x in entities.items():
        strings(x, 'name' if 'name' in x else 'title')
        require(x['type'] in KINDS, key)
        require(isinstance(x['aliases'], list)
                and all(isinstance(a, str) and a.strip() for a in x['aliases']), key)
    covered, used = set(), set()
    for n in data['notes']:
        key = n['id']
        strings(n, 'voice', 'relation', 'source_id')
        require(n['source_id'] in sources and n['relation'] in RELATIONS, key)
        for field in ('locator', 'text'):
            bilingual(n, field)
        links = n['entity_ids']
        require(isinstance(links, list) and links and len(links) == len(set(links))
                and set(links) <= entities.keys(), f'{key}: bad entity reference')
        if 'event_year' in n:
            year = n['event_year']
            require(type(year) is int and 1900 <= year <= sources[n['source_id']]['year'], key)
        if 'reference' in n:
            add_url(n['reference'])
        covered.add(n['source_id'])
        used.update(links)
    require(covered == sources.keys(), f'Sources without notes {sources.keys() - covered}')
    require(used == entities.keys(), f'Orphans {entities.keys() - used}')
    for a in data['albums']:
        strings(a, 'artist', 'title', 'catalog')
        artist = entities[a['artist_id']]
        require(a['type'] == 'album' and a['status'] == 'verified' and artist['type'] == 'artist'
                and artist['name'] == a['artist'] and type(a['year']) is int, a['id'])
        require(any(n['source_id'] == a['source_id'] and
                    {a['id'], a['artist_id']} <= set(n['entity_ids']) for n in data['notes']),
                f'Unlinked record {a["id"]}')
        add_url(a['catalog'])
    return sorted(urls)


def probe(url):
    request = Request(url, headers={'User-Agent': 'GE-Archive-LinkCheck/0.2'})
    try:
        with urlopen(request, timeout=12) as response:
            response.read(256)
            return ('redirect' if response.geturl() != url else 'ok',
                    str(response.status) + ' ' + response.geturl())
    except HTTPError as err:
        return ('missing' if err.code in (404, 410) else 'review', str(err.code))
    except (URLError, OSError, ValueError) as err:
        return 'review', str(err)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--links', action='store_true')
    try:
        data = load()
        urls = validate(data)
    except (KeyError, TypeError, ValueError, OSError) as error:
        sys.exit(f'Invalid archive: {error}')
    print({k: len(v) for k, v in data.items()}, len(urls), 'reference URLs')
    if args.parse_args().links:
        missing = False
        for url in urls:
            status, reason = probe(url)
            print(status, url, reason, flush=True)
            missing |= status == 'missing'
        sys.exit(int(missing))
