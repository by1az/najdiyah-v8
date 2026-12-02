import json

with open(r'C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\cvat_deep_audit.json', 'r', encoding='utf-8') as f:
    audit_data = json.load(f)

formatted = []
for item in audit_data:
    gt_classes = {}
    for g in item['gt_items']:
        name = g['class_name_en']
        gt_classes[name] = gt_classes.get(name, 0) + 1
        
    pred_classes = {}
    for p in item['pred_items']:
        name = p['class_name_en']
        pred_classes[name] = pred_classes.get(name, 0) + 1

    w_str, h_str = item['dimensions'].split('x')
    w, h = int(w_str), int(h_str)
    fn = item['filename']

    formatted.append({
        'image_index': item['image_index'],
        'filename': fn,
        'image_url': f'/dataset_images/{fn}',
        'width': w,
        'height': h,
        'gt_total_regions': item['num_gt'],
        'pred_total_regions': item['num_pred'],
        'true_positives': item['true_positives'],
        'false_negatives': item['false_negatives'],
        'false_positives': item['false_positives'],
        'matches': item['matches'],
        'gt_classes': gt_classes,
        'pred_classes': pred_classes,
        'gt_annotations': [
            {
                'class_id': g['class_id'],
                'class_name_en': g['class_name_en'],
                'class_name_ar': g['class_name_ar'],
                'color': g['color'],
                'polygon_points': g['pts_norm']
            } for g in item['gt_items']
        ],
        'predictions': [
            {
                'id': p['pred_id'],
                'class_id': p['class_id'],
                'class_name_en': p['class_name_en'],
                'class_name_ar': p['class_name_ar'],
                'color': p['color'],
                'confidence': p['confidence'],
                'bbox_pixels': p['box_pixel'],
                'bbox_norm': p['box_norm'],
                'polygon_points': p['pts_norm']
            } for p in item['pred_items']
        ]
    })

out_path = r'C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\cvat_pilot_benchmark.json'
with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(formatted, f, ensure_ascii=False, indent=2)

print('Successfully updated cvat_pilot_benchmark.json with deep audit telemetry!')
