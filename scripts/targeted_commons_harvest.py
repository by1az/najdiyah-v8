import urllib.request
import urllib.parse
import json
import time

def query_commons(search_term, limit=40):
    params = {
        'action': 'query',
        'format': 'json',
        'generator': 'search',
        'gsrsearch': search_term,
        'gsrnamespace': '6',
        'gsrlimit': str(limit),
        'prop': 'imageinfo',
        'iiprop': 'url|size|extmetadata'
    }
    url = f"https://commons.wikimedia.org/w/api.php?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={'User-Agent': 'NajdiyahDatasetResearcher/2.4 (heritage-ai-saudi; contact@najdiyah.org)'})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            pages = data.get('query', {}).get('pages', {})
            return list(pages.values())
    except Exception as e:
        print(f"Error querying {search_term}: {e}")
        return []

targeted_queries = [
    'Ushaiger Heritage Village',
    'Ushaiqer Saudi',
    'Al Ghat heritage Saudi',
    'Sadus mud Saudi',
    'Masmak Fortress Riyadh',
    'Masmak Fort',
    'Diriyah heritage ruins',
    'Shaqra Saudi heritage',
    'Traditional mud house Saudi Arabia',
    'Earthen architecture Najd',
    'Najran mud architecture',
    'Rijal Almaa heritage Saudi',
    'Dumat al-Jandal mud fortress',
    'Al Ula old town mud ruins'
]

candidates = []
seen_titles = set()

for q in targeted_queries:
    print(f"Targeted search: {q}...")
    res = query_commons(q, 25)
    for p in res:
        title = p.get('title', '')
        if title in seen_titles:
            continue
        seen_titles.add(title)
        ii = p.get('imageinfo', [{}])[0]
        meta = ii.get('extmetadata', {})
        lic = meta.get('LicenseShortName', {}).get('value', 'Unknown')
        artist = meta.get('Artist', {}).get('value', 'Unknown')
        w = ii.get('width', 0)
        h = ii.get('height', 0)
        url = ii.get('url', '')
        desc = meta.get('ImageDescription', {}).get('value', '')
        date = meta.get('DateTimeOriginal', {}).get('value', '')
        cat = meta.get('Categories', {}).get('value', '')
        
        candidates.append({
            'title': title,
            'url': url,
            'width': w,
            'height': h,
            'license': lic,
            'artist': artist,
            'date': date,
            'description': desc[:200] if desc else '',
            'categories': cat[:200] if cat else '',
            'query_tag': q
        })
    time.sleep(0.5)

print(f"\nTotal targeted candidates retrieved: {len(candidates)}")
with open('candidates_commons_targeted.json', 'w', encoding='utf-8') as f:
    json.dump(candidates, f, ensure_ascii=False, indent=2)

print("Saved candidates_commons_targeted.json successfully.")

