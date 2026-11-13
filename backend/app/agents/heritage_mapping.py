from typing import Dict, Any, List
from .base_agent import BaseAgent

COLOR_LEGEND = {
    "Cracks": "#E63946",
    "Visible Moisture Indicator": "#1D3557",
    "Erosion": "#E76F51",
    "Loss of Earthen Material": "#C85A17",
    "Surface Coating Deterioration": "#E9C46A",
    "Reviewed and Resolved": "#2A9D8F"
}

class HeritageMappingAgent(BaseAgent):
    """
    AGENT 7: دَليل | DALEEL
    Heritage Mapping Agent | وكيل الخرائط التراثية
    Converts inspection findings into structured GeoJSON feature collections for
    interactive Leaflet/MapLibre visualization, strictly adhering to the At-Turaif
    damage color palette and preserving geospatial linkages to high-resolution photographs.
    """
    def __init__(self):
        super().__init__(
            arabic_name="دَليل",
            english_name="DALEEL",
            technical_role="Heritage Mapping Agent",
            arabic_role="وكيل الخرائط التراثية",
            description="Transforms architectural deterioration detections into standard GeoJSON layers with color legends.",
            icon_name="MapPin"
        )

    def generate_geojson(self, buildings: List[Dict[str, Any]], inspections: List[Dict[str, Any]]) -> Dict[str, Any]:
        features = []

        # 1. Building Polygon / Point features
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
                    "marker_color": "#1B4332" # Najdiyah Dark Heritage Green
                }
            })

        # 2. Damage Inspection points with slight spatial offset around parent building coordinates
        for insp in inspections:
            b_lat = insp.get("gps_lat")
            b_lng = insp.get("gps_lng")
            if b_lat is None or b_lng is None:
                continue

            for det in insp.get("detections", []):
                cls_name = det.get("damage_class", "Cracks")
                # Offset slightly so overlapping damages are distinguishable on map
                det_id = det.get("id", 1)
                offset_lat = ((det_id % 7) - 3) * 0.00004
                offset_lng = (((det_id * 3) % 7) - 3) * 0.00004

                color = COLOR_LEGEND.get(cls_name, "#8C533C")
                if det.get("specialist_corrected") and insp.get("status") == "Approved":
                    color = COLOR_LEGEND["Reviewed and Resolved"]

                features.append({
                    "type": "Feature",
                    "geometry": {
                        "type": "Point",
                        "coordinates": [b_lng + offset_lng, b_lat + offset_lat]
                    },
                    "properties": {
                        "entity_type": "damage_record",
                        "damage_id": det.get("id"),
                        "inspection_id": insp.get("id"),
                        "inspection_code": insp.get("inspection_code"),
                        "building_name": insp.get("building_name", "At-Turaif"),
                        "damage_class": cls_name,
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
            self.mark_completed("Operational")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "geojson": geojson_data,
                "total_mapped_features": len(geojson_data["features"]),
                "color_legend": COLOR_LEGEND
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise

