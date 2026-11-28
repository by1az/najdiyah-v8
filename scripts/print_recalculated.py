import json

with open(r'C:\Users\sdfra\Desktop\byader\najdiyah-8\NAJDIYAH_8_V2_V3_METRICS_RECALCULATED.json', 'r') as f:
    d = json.load(f)

for mname, mdata in [('V2 Baseline', d['v2_recalculated']), ('V3 Expanded', d['v3_recalculated'])]:
    mf = mdata['model_file']
    print(f'-- {mname} ({mf}) --')
    print(f"Zero-detection images: {mdata['images_with_zero_detections']}/{mdata['total_test_images']}")
    print(f"Sound wall false alarm rate: {mdata['sound_wall_evaluation']['false_alarm_rate_pct']}%")
    for cname, cinfo in mdata['metrics_per_class'].items():
        print(f"  {cname:<20}: TP={cinfo['TP']}, FP={cinfo['FP']}, FN={cinfo['FN']}, Prec={cinfo['Precision_pct']}%, Rec={cinfo['Recall_pct']}%, F1={cinfo['F1_pct']}%")
        if cinfo['TP_confidence_stats']['count'] > 0:
            print(f"    TP Conf: mean={cinfo['TP_confidence_stats']['mean']}, median={cinfo['TP_confidence_stats']['median']}")
        if cinfo['FP_confidence_stats']['count'] > 0:
            print(f"    FP Conf: count={cinfo['FP_confidence_stats']['count']}, mean={cinfo['FP_confidence_stats']['mean']}, median={cinfo['FP_confidence_stats']['median']}")
