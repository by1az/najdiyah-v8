from typing import Dict, Any, List, Optional, Tuple
from .base_agent import BaseAgent

COLOR_LEGEND = {
    "Cracks": "#E63946",                           # Red - التشققات
    "Visible Moisture Indicator": "#2563EB",        # Blue - آثار الرطوبة
    "Erosion": "#9333EA",                          # Purple - التآكل والتفتت السطحي
    "Loss of Earthen Material": "#7C3AED",          # Purple variant - فقدان المادة والتجويف
    "Surface Coating Deterioration": "#F97316",    # Orange - تساقط الطلاء واللياسة
    "Sound Heritage Surface": "#10B981",            # Green - سليم
    "Reviewed and Resolved": "#10B981"              # Green - معتمد
}

ARCHITECTURAL_ZONES = [
    {"id": "base", "name_en": "Limestone Rubble Base Foundation", "name_ar": "الأساس والرداء الحجري", "zone_name_en": "Limestone Rubble Base Foundation", "zone_name_ar": "الأساس والرداء الحجري", "y_range": [0.75, 1.00]},
    {"id": "lower", "name_en": "Lower Earthen Mudbrick Courses", "name_ar": "المداميك الطينية السفلية", "zone_name_en": "Lower Earthen Mudbrick Courses", "zone_name_ar": "المداميك الطينية السفلية", "y_range": [0.50, 0.75]},
    {"id": "mid", "name_en": "Mid-Wall Masonry Plane", "name_ar": "وسط واجهة الجدار الطيني", "zone_name_en": "Mid-Wall Masonry Plane", "zone_name_ar": "وسط واجهة الجدار الطيني", "y_range": [0.25, 0.50]},
    {"id": "upper", "name_en": "Upper Parapet & Roof Timber Waterspouts (Marazib)", "name_ar": "الشرفات العلوية ومرازيب الأثل", "zone_name_en": "Upper Parapet & Roof Timber Waterspouts (Marazib)", "zone_name_ar": "الشرفات العلوية ومرازيب الأثل", "y_range": [0.00, 0.25]},
]

class HeritageMappingAgent(BaseAgent):
    """
    Capability module of AGENT 6: إتْقان | ITQAN (see itqan.py), formerly the separate DALEEL agent
    Heritage Mapping Module | وحدة الخرائط التراثية
    Converts architectural deterioration detections into structured GeoJSON feature collections
    for interactive Leaflet visualization and generates authentic 2D Façade Elevation Schematics.
    
    Technical Updates:
    - Removed arbitrary pseudo-random coordinate jitter offsets.
    - Anchors points strictly to documented building and façade coordinates.
    - Generates 2D architectural elevation mappings projecting defects onto building wall elevations.
    - Links each defect directly to damage class, severity, and conservation method.
    """
    def __init__(self):
        super().__init__(
            arabic_name="إتْقان",
            english_name="ITQAN",
            technical_role="Heritage Mapping Module",
            arabic_role="وحدة الخرائط التراثية",
            description="Transforms architectural deterioration detections into standard GeoJSON layers and 2D facade elevation maps with unified color legends.",
            icon_name="MapPin"
        )

    def calculate_elevation_zone(self, bbox: Optional[List[int]], img_height: int = 600) -> Dict[str, Any]:
        """
        Determines the architectural zone on the façade based on vertical normalized coordinate.
        (0.0 = top of wall parapet, 1.0 = base foundation).
        """
        if not bbox or len(bbox) < 4:
            return ARCHITECTURAL_ZONES[1] # Default to lower wall

        y_center = (bbox[1] + (bbox[3] / 2.0)) / max(img_height, 1)
        y_clamped = max(0.0, min(1.0, y_center))

        for zone in ARCHITECTURAL_ZONES:
            if zone["y_range"][0] <= y_clamped <= zone["y_range"][1]:
                return {
                    "zone_id": zone["id"],
                    "zone_name_en": zone["name_en"],
                    "zone_name_ar": zone["name_ar"],
                    "y_normalized": round(y_clamped, 3)
                }

        return {
            "zone_id": "mid",
            "zone_name_en": "Mid-Wall Masonry Plane",
            "zone_name_ar": "وسط واجهة الجدار الطيني",
            "y_normalized": round(y_clamped, 3)
        }

    def generate_facade_schematic(
        self,
        building_code: str,
        facade_name: str,
        detections: List[Dict[str, Any]],
        img_dims: Tuple[int, int] = (800, 600)
    ) -> Dict[str, Any]:
        """
        Generates a 2D architectural elevation schematic projecting detected defects
        onto the elevation plane of the historic wall.
        """
        w_img, h_img = img_dims
        schematic_defects = []

        for det in detections:
            bbox = det.get("bbox", [100, 100, 100, 100])
            cls_name = det.get("damage_class", "Cracks")
            norm_x = round(bbox[0] / max(w_img, 1), 3)
            norm_y = round(bbox[1] / max(h_img, 1), 3)
            norm_w = round(bbox[2] / max(w_img, 1), 3)
            norm_h = round(bbox[3] / max(h_img, 1), 3)

            zone_info = self.calculate_elevation_zone(bbox, h_img)

            schematic_defects.append({
                "damage_id": det.get("id"),
                "damage_class": cls_name,
                "damage_class_ar": det.get("damage_class_ar"),
                "color": COLOR_LEGEND.get(cls_name, "#E63946"),
                "normalized_bbox": [norm_x, norm_y, norm_w, norm_h],
                "architectural_zone": zone_info,
                "preliminary_severity": det.get("preliminary_severity", "Moderate"),
                "affected_area_percentage": det.get("affected_area_percentage", 0.0),
                "confidence": det.get("confidence", 0.85)
            })

        return {
            "building_code": building_code,
            "facade_name": facade_name,
            "canvas_aspect_ratio": "4:3",
            "architectural_zones": ARCHITECTURAL_ZONES,
            "projected_defects": schematic_defects,
            "legend": COLOR_LEGEND
        }

    def generate_geojson(self, buildings: List[Dict[str, Any]], inspections: List[Dict[str, Any]]) -> Dict[str, Any]:
        features = []

        # 1. Building features (Anchored strictly to verified GPS coordinates)
        for b in buildings:
            features.append({
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [b["lng"], b["lat"]]
                },
                "properties": {
                    "entity_type": "building",
                    "building_id": b["id"],
                    "code": b["code"],
                    "name_en": b["name_en"],
                    "name_ar": b["name_ar"],
                    "district": b.get("district", "At-Turaif"),
                    "condition": b.get("current_condition", "Fair"),
                    "marker_color": "#1B4332",
                    "facades_count": len(b.get("facades", []))
                }
            })

        # 2. Damage Inspection points (Anchored to verified inspection GPS, no random jitter)
        for insp in inspections:
            b_lat = insp.get("gps_lat")
            b_lng = insp.get("gps_lng")
            if b_lat is None or b_lng is None:
                continue

            dets = insp.get("detections", [])
            for det in dets:
                cls_name = det.get("damage_class", "Cracks")
                color = COLOR_LEGEND.get(cls_name, "#8C533C")
                if det.get("specialist_corrected") and insp.get("status") == "Approved":
                    color = COLOR_LEGEND["Reviewed and Resolved"]

                # Calculate zone on wall
                bbox = det.get("bbox")
                zone = self.calculate_elevation_zone(bbox, 600)

                features.append({
                    "type": "Feature",
                    "geometry": {
                        "type": "Point",
                        "coordinates": [b_lng, b_lat]
                    },
                    "properties": {
                        "entity_type": "damage_record",
                        "damage_id": det.get("id"),
                        "inspection_id": insp.get("id"),
                        "inspection_code": insp.get("inspection_code"),
                        "building_name": insp.get("building_name", "At-Turaif"),
                        "facade_name": insp.get("facade_name", "Historic Elevation"),
                        "architectural_zone": zone["zone_name_ar"],
                        "architectural_zone_en": zone["zone_name_en"],
                        "damage_class": cls_name,
                        "damage_class_ar": det.get("damage_class_ar", cls_name),
                        "severity": det.get("preliminary_severity", "Moderate"),
                        "affected_area_percentage": det.get("affected_area_percentage", 0.0),
                        "is_uncertain": det.get("is_uncertain", False),
                        "color": color,
                        "photo_url": insp.get("privacy_image_path") or insp.get("original_image_path"),
                        "timestamp": insp.get("created_at")
                    }
                })

        return {
            "type": "FeatureCollection",
            "crs": {
                "type": "name",
                "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}
            },
            "features": features,
            "legend": COLOR_LEGEND
        }

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            buildings = context.get("buildings", [])
            inspections = context.get("inspections", [])

            geojson_data = self.generate_geojson(buildings, inspections)

            # Generate 2D schematic if inspection detections are provided
            schematic = None
            if "current_inspection" in context:
                insp = context["current_inspection"]
                schematic = self.generate_facade_schematic(
                    building_code=insp.get("building_code", "TURAIF"),
                    facade_name=insp.get("facade_name", "Main Elevation"),
                    detections=insp.get("detections", [])
                )

            self.mark_completed("Operational")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "features_count": len(geojson_data.get("features", [])),
                "geojson": geojson_data,
                "facade_schematic": schematic,
                "color_palette_standard": "At-Turaif UNESCO Harmonized Palette"
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise
