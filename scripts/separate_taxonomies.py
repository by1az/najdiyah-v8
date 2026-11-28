import os
import sys
import csv
import json
from pathlib import Path

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    tax_csv = base_dir / "data" / "damage_taxonomy" / "najdiyah_damage_types.csv"
    
    # Official Damage Taxonomy definitions
    damage_types = []
    with open(tax_csv, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for r in reader:
            damage_types.append(r)
            
    # Task B: Dedicated Damage Taxonomy Mapping (8 classes, index 0 to 7)
    damage_mapping = []
    for idx, d in enumerate(damage_types):
        damage_mapping.append({
            "Damage_Class_ID": idx,
            "Damage_Type_ID": d["damage_type_id"],
            "Class_Code": d["code"],
            "Name_Ar": d["name_ar"],
            "Name_En": d["name_en"],
            "Hex_Color": d["color_hex"],
            "Description_Ar": d["description_ar"],
            "Primary_Visual_Features": "خطوط شقوق وتفرعات" if d["code"] == "cracks" else
                                       "انفصال وتقشر رقائق اللياسة" if d["code"] == "plaster_peeling" else
                                       "تعتيم لوني وبقع مائية صاعدة" if d["code"] == "moisture_damage" else
                                       "انحسار وأخاديد تفتت الطين" if d["code"] == "mud_erosion" else
                                       "فجوة وتجويف وسقوط مادي" if d["code"] == "material_loss" else
                                       "تفتت وهشاشة سطحية" if d["code"] == "surface_deterioration" else
                                       "تبلور أملاح وقشور بيضاء" if d["code"] == "salt_efflorescence" else
                                       "تآكل وتجويف أسفل الجدار عند الأرض",
            "Detection_Modality_Target": "YOLO Neural Supervised" if d["code"] in ["cracks", "plaster_peeling", "mud_erosion", "material_loss", "base_erosion"] else "Multispectral / Color Analysis (OpenCV + Neural)",
            "Model_Scope": "Damage Detection Task (Task B - Strictly No Architectural Elements)"
        })
        
    out_csv = base_dir / "NAJDIYAH_8_DAMAGE_CLASS_MAPPING.csv"
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=damage_mapping[0].keys())
        writer.writeheader()
        writer.writerows(damage_mapping)
        
    print(f"Generated {out_csv} with {len(damage_mapping)} dedicated damage classes.")
    for dm in damage_mapping:
        print(f"  Class {dm['Damage_Class_ID']}: {dm['Damage_Type_ID']} - {dm['Class_Code']} ({dm['Name_Ar']})")

if __name__ == "__main__":
    main()
