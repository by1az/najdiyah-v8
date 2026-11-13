import json
import re

with open('screened_candidates_full.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

accepted = data['accepted_candidates']
print(f"Total accepted before deep classification: {len(accepted)}")

# Regions / Locality classifier
regions_def = {
    'NAJD_SHAQRA_USHAIGER': ['ushaiger', 'ushaiqer', 'shaqra', 'أشيقر', 'شقراء'],
    'NAJD_AL_GHAT_SUDAIR': ['al-ghat', 'al ghat', 'ghat', 'sudair', 'سدير', 'الغاط'],
    'NAJD_DIRIYAH_TURAIF': ['diriyah', 'turaif', 'at-turaif', 'wadi hanifa', 'salwa', 'الدرعية', 'طريف'],
    'NAJD_RIYADH_CENTRAL': ['masmak', 'murabba', 'deera', 'dira', 'المصمك', 'المربع', 'الديرة'],
    'NAJD_SADUS_HURAYMILA': ['sadus', 'huraymila', 'thadiq', 'dharmah', 'سدوس', 'حريملاء', 'ثادق', 'ضرما'],
    'NAJD_AL_KHARJ': ['kharj', 'al-kharj', 'yamama', 'الخرج', 'اليمامة'],
    'SOUTHERN_NAJRAN_EARTHEN': ['najran', 'saadan', 'aan', 'نجران', 'قصر العان'],
    'SOUTHERN_ASIR_VERNACULAR': ['asir', 'rijal almaa', 'al-namas', 'رجال ألمع', 'عسير', 'النماص'],
    'NORTHERN_DUMAT_JANDAL': ['dumat', 'marid', 'jawf', 'دومة الجندل', 'مارد', 'الجوف'],
    'HEJAZ_AL_ULA_OLD_TOWN': ['al ula', 'al-ula', 'العلا', 'الديرة القديمة']
}

curated = []
candidate_quarantine = []

# Existing manifest image titles/urls to avoid duplicates
with open('data/heritage_dataset/metadata_manifest.json', 'r', encoding='utf-8') as f:
    manifest = json.load(f)
existing_filenames = {img['filename'] for img in manifest['images']}
existing_urls = {img['source_url'] for img in manifest['images']}

id_counter = 100

for item in accepted:
    title = item['title'].lower()
    desc = item['raw_description'].lower()
    query = item['query_provenance'].lower()
    full_text = f"{title} {desc} {query}"
    
    # Check if duplicate of active manifest
    if item['filename'] in existing_filenames or item['source_url'] in existing_urls:
        continue
        
    matched_region = None
    for reg, keywords in regions_def.items():
        if any(kw in full_text for kw in keywords):
            matched_region = reg
            break
            
    if not matched_region:
        # Put in quarantine
        candidate_quarantine.append({
            'candidate_id': f"CAND_QUARANTINE_{len(candidate_quarantine)+1:03d}",
            'item': item,
            'reason': 'Geographic locality or specific heritage architectural identity cannot be confirmed unambiguously from metadata alone.'
        })
        continue
        
    # Damage pattern potential
    potential_damage = []
    if any(k in full_text for k in ['crack', 'fracture', 'fissure', 'شرخ', 'شق']):
        potential_damage.append('crack')
    if any(k in full_text for k in ['erod', 'ruin', 'decay', 'loss', 'abrasion', 'collapse', 'انهيار', 'تآكل', 'أطلال']):
        potential_damage.append('erosion_and_material_loss')
    if any(k in full_text for k in ['plaster', 'render', 'flake', 'peel', 'coating', 'لياسة', 'نورة', 'تقشر']):
        potential_damage.append('surface_coating_deterioration')
    if any(k in full_text for k in ['stain', 'damp', 'moisture', 'water', 'dark', 'wet', 'رطوبة', 'بلل', 'بقع']):
        potential_damage.append('moisture_indicator')
    if any(k in full_text for k in ['intact', 'restored', 'sound', 'facade', 'gate', 'wall', 'tower', 'سليم', 'مرمم']):
        potential_damage.append('sound_surface')
        
    # Default to sound_surface and visual evaluation if no damage keyword
    if not potential_damage:
        potential_damage = ['sound_surface', 'erosion_and_material_loss']
        
    id_counter += 1
    curated.append({
        'candidate_id': f"NAJDI_EXP_CAND_{id_counter:03d}",
        'title': item['title'],
        'filename': item['filename'],
        'source_url': item['source_url'],
        'direct_image_url': item['direct_image_url'],
        'resolution': f"{item['width']}x{item['height']}",
        'width': item['width'],
        'height': item['height'],
        'license_type': item['license_type'],
        'photographer_author': item['photographer_or_author'],
        'date_captured': item['date_captured'],
        'region_classification': matched_region,
        'potential_classes': potential_damage,
        'verification_status': 'verified_open_source_unscreened_raw',
        'quarantine_status': 'candidate_pool_eligible',
        'human_expert_review': 'pending_human_expert'
    })

print(f"Curated geographically verified candidates: {len(curated)}")
print(f"Quarantined unverified location candidates: {len(candidate_quarantine)}")

# Breakdown of curated by region
reg_counts = {}
for c in curated:
    r = c['region_classification']
    reg_counts[r] = reg_counts.get(r, 0) + 1

print("\nRegional Distribution of Candidate Pool:")
for r, cnt in reg_counts.items():
    print(f"  {r}: {cnt}")

with open('curated_expansion_candidates.json', 'w', encoding='utf-8') as f:
    json.dump({
        'curated_candidates': curated,
        'quarantined_candidates': candidate_quarantine,
        'regional_breakdown': reg_counts
    }, f, ensure_ascii=False, indent=2)

print("Saved curated_expansion_candidates.json successfully.")

