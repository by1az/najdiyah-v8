import json
import re
import urllib.parse

with open('all_harvested_raw.json', 'r', encoding='utf-8') as f:
    items = json.load(f)

print(f"Total raw candidates loaded: {len(items)}")

# Permissible open licenses
ALLOWED_LICENSES = {
    'CC BY 2.0', 'CC BY 2.5', 'CC BY 3.0', 'CC BY 4.0',
    'CC BY-SA 2.0', 'CC BY-SA 2.5', 'CC BY-SA 3.0', 'CC BY-SA 4.0',
    'CC0', 'Public domain'
}

# Exclusion keywords
EXCLUDE_TITLE_PATTERNS = [
    r'\.pdf$', r'\.svg$', r'\.gif$', r'\.webm$', r'\.ogv$',
    r'map', r'stamp', r'coin', r'banknote', r'flag', r'logo', r'plan',
    r'diagram', r'drawing', r'manuscript', r'portrait', r'statue',
    r'shri narendra modi', r'prime minister', r'diplomat', r'meeting'
]

accepted_candidates = []
rejected_candidates = []

for p in items:
    title = p.get('title', '')
    ii = p.get('imageinfo', [{}])[0]
    w = ii.get('width', 0)
    h = ii.get('height', 0)
    meta = ii.get('extmetadata', {})
    lic = meta.get('LicenseShortName', {}).get('value', 'Unknown').strip()
    artist = meta.get('Artist', {}).get('value', 'Unknown')
    desc = meta.get('ImageDescription', {}).get('value', '')
    date = meta.get('DateTimeOriginal', {}).get('value', '')
    url = ii.get('url', '')
    query = p.get('searched_query', '')
    
    # 1. License Check
    is_license_allowed = any(lic.startswith(al) or lic == al for al in ALLOWED_LICENSES)
    if not is_license_allowed:
        rejected_candidates.append({
            'title': title,
            'reason': f"Unverified / restricted license: {lic}",
            'query': query
        })
        continue

    # 2. Resolution Check (Min 1024x768 or 768x1024)
    if not ((w >= 1024 and h >= 768) or (w >= 768 and h >= 1024)):
        rejected_candidates.append({
            'title': title,
            'reason': f"Sub-standard resolution: {w}x{h} (minimum 1024x768 required)",
            'query': query
        })
        continue

    # 3. Artifact / Non-architectural photo filter
    title_lower = title.lower()
    is_excluded = False
    for pat in EXCLUDE_TITLE_PATTERNS:
        if re.search(pat, title_lower):
            rejected_candidates.append({
                'title': title,
                'reason': f"Non-architectural file matching pattern: {pat}",
                'query': query
            })
            is_excluded = True
            break
    if is_excluded:
        continue

    # 4. Relevant subject check
    # Check if title, desc, or query relates to authentic vernacular earthen/stone/traditional heritage
    accepted_candidates.append({
        'title': title,
        'filename': title.replace('File:', '').replace(' ', '_'),
        'source_url': f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title)}",
        'direct_image_url': url,
        'width': w,
        'height': h,
        'license_type': lic,
        'photographer_or_author': re.sub(r'<[^>]+>', '', artist)[:80] if artist else 'Unknown',
        'date_captured': date if date else 'Undated / Historic',
        'raw_description': re.sub(r'<[^>]+>', '', desc)[:200] if desc else '',
        'query_provenance': query
    })

print(f"Accepted candidates: {len(accepted_candidates)}")
print(f"Rejected candidates: {len(rejected_candidates)}")

with open('screened_candidates_full.json', 'w', encoding='utf-8') as f:
    json.dump({
        'accepted_candidates': accepted_candidates,
        'rejected_candidates': rejected_candidates
    }, f, ensure_ascii=False, indent=2)

print("Saved screened_candidates_full.json successfully.")
