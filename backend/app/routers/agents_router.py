from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db, Inspection
from ..schemas import NetworkTopology
from ..orchestrator import MasterOrchestrator, NETWORK_NAME, ORCHESTRATOR_NAME, ORCHESTRATOR_ROLE, najdiyah_orchestrator

router = APIRouter(prefix="/api/agents", tags=["NAJDIYAH Intelligence Network & Agents"])
# Shared network instance, so execution counts reflect the pipelines actually run by the other routers
orchestrator = najdiyah_orchestrator

@router.get("/", response_model=NetworkTopology)
@router.get("/status", response_model=NetworkTopology)
def get_agents_status(db: Session = Depends(get_db)):
    """
    Returns live topology and execution status of the NAJDIYAH Intelligence Network:
    نَواة | NAJDIYAH CORE and the 6 specialized AI agents:
    1 رَصْد RASD, 2 سِتْر SITR, 3 بَصيرة BASEERAH, 4 مِيزان MIZAN, 5 رِواق RIWAQ, 6 إتْقان ITQAN.
    Merged agents list their capability modules under "capabilities".
    """
    topology = orchestrator.get_network_topology(db)
    return topology

@router.get("/{agent_id}")
def get_agent_detail(agent_id: int, db: Session = Depends(get_db)):
    """
    Returns the specification and execution state of a single agent (agent_id 1..6).
    """
    topology = orchestrator.get_network_topology(db)
    agents = topology["agents"]
    found = next((a for a in agents if a["id"] == agent_id), None)
    if not found:
        return {"error": f"Agent with ID {agent_id} not found."}
    return found
