from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db, Inspection
from ..schemas import NetworkTopology
from ..orchestrator import MasterOrchestrator, NETWORK_NAME, ORCHESTRATOR_NAME, ORCHESTRATOR_ROLE, najdiyah_orchestrator

router = APIRouter(prefix="/api/agents", tags=["NAJDIYAH Intelligence Network & Agents"])
orchestrator = najdiyah_orchestrator

@router.get("/", response_model=NetworkTopology)
@router.get("/status", response_model=NetworkTopology)
def get_agents_status(db: Session = Depends(get_db)):
    """
    Returns live topology and execution status of the NAJDIYAH Intelligence Network:
    نواة | NAWA and the 5 specialized AI agents:
    1 نواة NAWA, 2 رصد RASD, 3 بصيرة BASEERAH, 4 رواق RIWAQ, 5 إتقان ITQAN.
    Merged capabilities are listed under 'capabilities'.
    """
    topology = orchestrator.get_network_topology(db)
    return topology

@router.get("/{agent_id}")
def get_agent_detail(agent_id: int, db: Session = Depends(get_db)):
    """
    Returns the specification and execution state of a single agent (agent_id 1..5).
    """
    topology = orchestrator.get_network_topology(db)
    agents = topology["agents"]
    found = next((a for a in agents if a["id"] == agent_id), None)
    if not found:
        return {"error": f"Agent with ID {agent_id} not found."}
    return found
