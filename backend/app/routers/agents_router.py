from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db, Inspection
from ..orchestrator import MasterOrchestrator, NETWORK_NAME, ORCHESTRATOR_NAME, ORCHESTRATOR_ROLE

router = APIRouter(prefix="/api/agents", tags=["NAJDIYAH Intelligence Network & Agents"])
orchestrator = MasterOrchestrator()

@router.get("/")
def get_agents_status(db: Session = Depends(get_db)):
    """
    Returns live topology and execution status of the NAJDIYAH Intelligence Network:
    نَواة | NAJDIYAH CORE and the 9 specialized AI agents.
    """
    topology = orchestrator.get_network_topology(db)
    return topology

@router.get("/{agent_id}")
def get_agent_detail(agent_id: int, db: Session = Depends(get_db)):
    """
    Returns detailed architectural specification, input/output schemas, and execution history for a single agent.
    """
    topology = orchestrator.get_network_topology(db)
    agents = topology["agents"]
    found = next((a for a in agents if a["id"] == agent_id), None)
    if not found:
        return {"error": f"Agent with ID {agent_id} not found."}
    return found
