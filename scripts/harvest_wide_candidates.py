import urllib.request
import urllib.parse
import json
import time

headers = {'User-Agent': 'NajdiyahDatasetHarvester/2.4 (heritage-ai-saudi; contact@najdiyah.org)'}

def search_files(term, limit=40):
    url = f"https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch={urllib.parse.quote(term)}&gsrnamespace=6&gsrlimit={limit}&prop=imageinfo&iiprop=url|size|extmetadata"
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            return list(data.get('query', {}).get('pages', {}).values())
    except Exception as e:
        print(f"Error on {term}: {e}")
        return []

queries = [
    # Najd heritage villages & towns
    '"Ushaiger"',
    '"Ushayqir"',
    '"Al-Ghat" OR "Al Ghat"',
    '"Sadus" Saudi',
    '"Shaqra" Saudi',
    '"Sudair" heritage OR mud',
    '"Al-Kharj" mud OR palace OR heritage',
    '"Huraymila" Saudi',
    '"Dharmah" Saudi mud OR heritage',
    '"Thadiq" Saudi',
    # Riyadh historical structures
    '"Masmak" fortress OR fort',
    '"Murabba Palace" Riyadh',
    '"At-Turaif" Diriyah',
    '"Diriyah" mudbrick OR mud',
    # Wider Saudi earthen & vernacular architecture
    '"Najran" mud OR palace',
    '"Dumat al-Jandal" fortress OR mud',
    '"Rijal Almaa"',
    '"Al Ula" mud OR "old town"',
    '"Tayma" Saudi mud OR stone',
    'Saudi earthen architecture'
]

all_items = {}

for q in queries:
    print(f"Searching: {q}")
    res = search_files(q, 35)
    for p in res:
        title = p.get('title')
        if title not in all_items:
            p['searched_query'] = q
            all_items[title] = p
    time.sleep(0.5)

print(f"\nTotal raw unique items gathered: {len(all_items)}")

with open('all_harvested_raw.json', 'w', encoding='utf-8') as f:
    json.dump(list(all_items.values()), f, ensure_ascii=False)

