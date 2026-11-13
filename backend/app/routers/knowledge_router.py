from typing import Optional, List
from fastapi import APIRouter, Query
from ..knowledge_base.at_turaif_data import search_knowledge_base, CONSERVATION_KNOWLEDGE_ENTRIES

router = APIRouter(prefix="/api/knowledge", tags=["Conservation Knowledge & RAG Citations"])

@router.get("/")
def get_all_knowledge_entries():
    return {
        "source": "UNESCO At-Turaif Dossier & Saudi Heritage Commission Adobe Guidelines",
        "total_entries": len(CONSERVATION_KNOWLEDGE_ENTRIES),
        "entries": CONSERVATION_KNOWLEDGE_ENTRIES
    }

@router.get("/search")
def search_knowledge(
    q: Optional[str] = Query(None, description="Keywords such as cracks, moisture, tibn, mudbrick, lime"),
    damage_class: Optional[str] = Query(None, description="Cracks, Visible Moisture Indicator, Erosion, Loss of Earthen Material, Surface Coating Deterioration")
):
    results = search_knowledge_base(query=q, damage_class=damage_class)
    return {
        "query": q,
        "damage_class": damage_class,
        "results_count": len(results),
        "results": results
    }

