import os
import json
import pandas as pd
from pathlib import Path
from sqlalchemy.orm import Session
from ..database import User, Building, Facade, Inspection, DamageDetection, ConservationRecommendation, AuditLog, init_db, SessionLocal
from ..auth import get_password_hash
from ..config import ENVIRONMENT, BASE_DIR

DEFAULT_USERS = [
    {
        "username": "specialist_sarah",
        "email": "sarah.otaibi@najdiyah.heritage.gov.sa",
        "full_name": "Dr. Sarah Al-Otaibi",
        "role": "specialist",
        "password": "HeritagePreserve2026!#"
    },
    {
        "username": "field_ahmed",
        "email": "ahmed.ghamdi@najdiyah.heritage.gov.sa",
        "full_name": "Eng. Ahmed Al-Ghamdi",
        "role": "field_worker",
        "password": "FieldInsp2026!#"
    },
    {
        "username": "supervisor_nasser",
        "email": "nasser.dossary@najdiyah.heritage.gov.sa",
        "full_name": "Arch. Nasser Al-Dossary",
        "role": "supervisor",
        "password": "SuperDiriyah2026!#"
    },
    {
        "username": "admin_turki",
        "email": "turki.saud@najdiyah.heritage.gov.sa",
        "full_name": "Turki Al-Saud",
        "role": "admin",
        "password": "MasterHeritageAdmin2026!#"
    }
]

def load_at_turaif_assets() -> list:
    starter_csv = BASE_DIR.parent / "data" / "starter_database" / "at_turaif_assets.csv"
    buildings = []
    if starter_csv.exists():
        try:
            df = pd.read_csv(starter_csv, encoding='utf-8')
            for _, row in df.iterrows():
                aid = str(row['asset_id']).strip()
                name_en = str(row['name_en']).strip()
                name_ar = str(row['name_ar']).strip()
                desc = str(row['description_verified_or_cautious']).strip()
                asset_type = str(row['asset_type_en']).strip()
                
                # Maintain authentic coordinates if valid, else central At-Turaif centroid
                lat = float(row['latitude']) if pd.notna(row['latitude']) and str(row['latitude']).strip() != "" else 24.7340
                lng = float(row['longitude']) if pd.notna(row['longitude']) and str(row['longitude']).strip() != "" else 46.5740
                
                buildings.append({
                    "code": f"TURAIF-{aid}",
                    "name_en": name_en,
                    "name_ar": name_ar,
                    "district": "At-Turaif District, Diriyah",
                    "lat": lat,
                    "lng": lng,
                    "architectural_description": f"[{aid}] {desc} (Typology: {asset_type}). Source: {row['source_name']}.",
                    "current_condition": "Fair",
                    "responsible_specialist": "Dr. Sarah Al-Otaibi",
                    "facades": [
                        {"name": f"{name_en} - North Elevation", "orientation": "North", "material_type": "Sun-dried Adobe Mudbrick with Fermented Tibn Render"},
                        {"name": f"{name_en} - South Elevation", "orientation": "South", "material_type": "Multi-leaf Mudbrick on Limestone Base"}
                    ]
                })
        except Exception as e:
            print(f"Error loading assets from CSV: {e}")
    return buildings

TURAIF_BUILDINGS = [
    {
        "code": "TURAIF-SALWA-01",
        "name_en": "Salwa Palace (Qasr Salwa)",
        "name_ar": "قصر سلوى",
        "district": "At-Turaif District, Diriyah",
        "lat": 24.7342,
        "lng": 46.5746,
        "architectural_description": "The largest palace in At-Turaif and seat of the first Saudi State government. Comprises monumental five-story earthen structures, limestone rubble base courses, decorative triangular crenellations (shurfat), and traditional palm-trunk ceiling joists.",
        "current_condition": "Fair",
        "responsible_specialist": "Eng. Bayader Al-Gharbi",
        "facades": [
            {"name": "North Royal Courtyard Wall", "orientation": "North", "material_type": "Sun-dried Adobe Mudbrick with Fermented Tibn Render"},
            {"name": "South Defensive Bastion Elevation", "orientation": "South", "material_type": "Multi-leaf Mudbrick on Limestone Base"},
            {"name": "East Ceremonial Entrance Gate", "orientation": "East", "material_type": "Earthen Masonry with Carved Gypsum Inlays"}
        ]
    },
    {
        "code": "TURAIF-SAAD-02",
        "name_en": "Saad bin Saud Palace",
        "name_ar": "قصر سعد بن سعود",
        "district": "At-Turaif District, Diriyah",
        "lat": 24.7338,
        "lng": 46.5752,
        "architectural_description": "Exemplary Najdi courtyard palace known for its monumental hypostyle portico, round earthen-limestone pillars, and intricate interior Nourah lime plaster mouldings.",
        "current_condition": "Good",
        "responsible_specialist": "Eng. Tariq Al-Husseini",
        "facades": [
            {"name": "Central Inner Courtyard Colonnade", "orientation": "Interior", "material_type": "Cylindrical Earthen Mudbrick Columns"},
            {"name": "West Perimeter Façade", "orientation": "West", "material_type": "Sun-dried Mudbrick with Nourah Wash"}
        ]
    },
    {
        "code": "TURAIF-MOUDHI-03",
        "name_en": "Subalah of Moudhi",
        "name_ar": "سبالة موضي",
        "district": "At-Turaif District, Diriyah",
        "lat": 24.7332,
        "lng": 46.5741,
        "architectural_description": "Historic two-story charity endowment hospice built by Moudhi bint Abi Wahtan, wife of Imam Muhammad bin Saud. Features thick thermal mud walls, narrow ventilation slits, and inner earthen lightwells.",
        "current_condition": "Deteriorated",
        "responsible_specialist": "Eng. Bayader Al-Gharbi",
        "facades": [
            {"name": "Southern Street Elevation", "orientation": "South", "material_type": "Exposed Adobe Mudbrick with Weathered Render"},
            {"name": "Inner Lightwell Wall", "orientation": "Interior", "material_type": "Mud Render on Liben Substrate"}
        ]
    },
    {
        "code": "TURAIF-BATH-04",
        "name_en": "At-Turaif Historic Bathhouse (Hammam)",
        "name_ar": "حمام طريف التاريخي",
        "district": "At-Turaif District, Diriyah",
        "lat": 24.7345,
        "lng": 46.5758,
        "architectural_description": "Traditional earthen public bathhouse incorporating hydraulic lime plaster, hypocaust heating channels, and dome apertures glazed for natural illumination.",
        "current_condition": "Fair",
        "responsible_specialist": "Eng. Tariq Al-Husseini",
        "facades": [
            {"name": "Main Caldarium Enclosure Wall", "orientation": "North", "material_type": "Water-resistant Hydraulic Lime on Stone/Earthen Substrate"},
            {"name": "Exterior Service Entrance", "orientation": "East", "material_type": "Sun-dried Mudbrick with Straw Binder"}
        ]
    },
    {
        "code": "TURAIF-OMAR-05",
        "name_en": "Prince Omar bin Saud Palace",
        "name_ar": "قصر الأمير عمر بن سعود",
        "district": "At-Turaif District, Diriyah",
        "lat": 24.7330,
        "lng": 46.5760,
        "architectural_description": "Imposing residence exhibiting classic Najdi earthen defensive architecture with tapered walls, corner towers, and timber lintels constructed of desert tamarisk (athal).",
        "current_condition": "Fair",
        "responsible_specialist": "Eng. Bayader Al-Gharbi",
        "facades": [
            {"name": "South Corner Watchtower", "orientation": "South", "material_type": "Tapered Adobe Brickwork"},
            {"name": "Upper Terrace Parapet", "orientation": "North", "material_type": "Mud Plaster with Triangular Openings (Meshrafeeyat)"}
        ]
    },
    {
        "code": "TURAIF-MOSQUE-06",
        "name_en": "Imam Mohammad bin Saud Mosque",
        "name_ar": "جامع الإمام محمد بن سعود",
        "district": "At-Turaif District, Diriyah",
        "lat": 24.7339,
        "lng": 46.5740,
        "architectural_description": "Grand congregational mosque characterized by a spacious hypostyle prayer hall, stone column drums clad in earthen render, and a stepped minaret base.",
        "current_condition": "Good",
        "responsible_specialist": "Eng. Tariq Al-Husseini",
        "facades": [
            {"name": "Qibla Wall and Mihrab Exterior", "orientation": "West", "material_type": "Limestone Foundation with Hand-applied Tibn Plaster"},
            {"name": "North Sahn Courtyard Arcade", "orientation": "North", "material_type": "Earthen Clad Limestone Masonry"}
        ]
    }
]

DEFAULT_USERS = [
    {
        "username": "inspector_shouq",
        "email": "shouq.field@najdiyah.heritage.sa",
        "full_name": "Eng. Shouq Al-Anazi",
        "role": "field_employee",
        "password": "Password123!"
    },
    {
        "username": "inspector_khalid",
        "email": "khalid.field@najdiyah.heritage.sa",
        "full_name": "Eng. Shouq Al-Anazi (Legacy alias)",
        "role": "field_employee",
        "password": "Password123!"
    },
    {
        "username": "specialist_bayader",
        "email": "bayader.algharbi@najdiyah.heritage.sa",
        "full_name": "Eng. Bayader Al-Gharbi",
        "role": "heritage_specialist",
        "password": "Password123!"
    },
    {
        "username": "specialist_sarah",
        "email": "sarah.otaibi@najdiyah.heritage.sa",
        "full_name": "Eng. Bayader Al-Gharbi (Legacy alias)",
        "role": "heritage_specialist",
        "password": "Password123!"
    },
    {
        "username": "supervisor_yara",
        "email": "yara.supervisor@najdiyah.heritage.sa",
        "full_name": "Eng. Yara Al-Dokheen",
        "role": "supervisor",
        "password": "Password123!"
    },
    {
        "username": "admin",
        "email": "admin@najdiyah.heritage.sa",
        "full_name": "Najdiyah System Administrator",
        "role": "admin",
        "password": "Password123!"
    }
]

def seed_database(db: Session = None):
    close_at_end = False
    if db is None:
        init_db()
        db = SessionLocal()
        close_at_end = True

    try:
        # Seed Users (Strictly prohibited in production mode)
        if ENVIRONMENT == "production":
            print("[SECURITY NOTICE] Production mode detected: Skipping default demo user seeding to prevent static credentials.")
        else:
            for u_data in DEFAULT_USERS:
                existing = db.query(User).filter(User.username == u_data["username"]).first()
                if not existing:
                    user = User(
                        username=u_data["username"],
                        email=u_data["email"],
                        full_name=u_data["full_name"],
                        role=u_data["role"],
                        hashed_password=get_password_hash(u_data["password"]),
                        is_seed_account=True,
                        must_change_password=True
                    )
                    db.add(user)
                else:
                    # Ensure existing development seed accounts are correctly flagged
                    if not existing.is_seed_account:
                        existing.is_seed_account = True
                        existing.must_change_password = True
            db.commit()

        # Seed Buildings & Facades
        all_buildings_to_seed = TURAIF_BUILDINGS + load_at_turaif_assets()
        for b_data in all_buildings_to_seed:
            existing = db.query(Building).filter(Building.code == b_data["code"]).first()
            if not existing:
                building = Building(
                    code=b_data["code"],
                    name_en=b_data["name_en"],
                    name_ar=b_data["name_ar"],
                    district=b_data["district"],
                    lat=b_data["lat"],
                    lng=b_data["lng"],
                    architectural_description=b_data["architectural_description"],
                    current_condition=b_data["current_condition"],
                    responsible_specialist=b_data["responsible_specialist"]
                )
                db.add(building)
                db.flush()

                for f_data in b_data.get("facades", []):
                    facade = Facade(
                        building_id=building.id,
                        name=f_data["name"],
                        orientation=f_data["orientation"],
                        material_type=f_data["material_type"],
                        notes="Registered in At-Turaif GIS conservation inventory."
                    )
                    db.add(facade)
        db.commit()
        print("Database seeded successfully with At-Turaif buildings and users.")
    finally:
        if close_at_end:
            db.close()

if __name__ == "__main__":
    seed_database()

