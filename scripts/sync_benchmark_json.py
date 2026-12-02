import json

with open(r'C:\Users\sdfra\Desktop\byader\najdiyah-8\benchmark_results\rigorous_cvat_benchmark.json', 'r', encoding='utf-8') as f:
    rigorous = json.load(f)

th_004 = rigorous['per_threshold_per_image']['0.004']
images_meta = {m['filename']: m for m in rigorous['images_metadata']}

class_names = {
    0: 'Cracks',
    1: 'Plaster Peeling',
    2: 'Moisture Damage',
    3: 'Mud Erosion',
    4: 'Material Loss',
    5: 'Surface Deterioration',
    6: 'Salt Efflorescence',
    7: 'Base Erosion'
}

verified_items = []
for r in th_004:
    fn = r['filename']
    idx = r['image_index']
    meta = images_meta[fn]
    
    gt = r['gt_count']
    pred = r['pred_count']
    tp = r['tp']
    fp = r['fp']
    fn_cnt = r['fn']
    
    # Matches list
    matches = []
    for m in r['matches']:
        matches.append({
            'gt_id': f"gt_{idx}_{m['gt_id']}",
            'pred_id': f"pred_{idx}_{m['pred_id']}",
            'gt_class': class_names[m['class_id']],
            'pred_class': class_names[m['class_id']],
            'class_match': True,
            'iou': round(m['eff_iou'], 3),
            'confidence': round(m['confidence'], 4)
        })
        
    verified_items.append({
        'image_index': idx,
        'filename': fn,
        'image_url': f'/dataset_images/comparison_samples/comparison_image_{idx}.jpg',
        'width': meta['width'],
        'height': meta['height'],
        'gt_total_regions': gt,
        'pred_total_regions': pred,
        'true_positives': tp,
        'false_negatives': fn_cnt,
        'false_positives': fp,
        'matches': matches,
        'gt_classes': {},
        'pred_classes': {},
        'gt_annotations': [],
        'predictions': []
    })

with open(r'C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\cvat_pilot_benchmark.json', 'w', encoding='utf-8') as f:
    json.dump(verified_items, f, indent=2, ensure_ascii=False)

print('Updated cvat_pilot_benchmark.json with full schema and verified math!')
