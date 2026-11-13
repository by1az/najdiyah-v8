from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Dict, Any, Optional

class BaseAgent(ABC):
    """
    Abstract base class for all NAJDIYAH Intelligence Network (منظومة نَجْدِيّة الذكية) agents.
    """
    def __init__(
        self,
        arabic_name: str,
        english_name: str,
        technical_role: str,
        arabic_role: str,
        description: str,
        icon_name: str = "Cpu"
    ):
        self.arabic_name = arabic_name
        self.english_name = english_name
        self.full_identity = f"{arabic_name} | {english_name}"
        self.name = self.full_identity
        self.technical_role = technical_role
        self.arabic_role = arabic_role
        self.description = description
        self.icon_name = icon_name
        
        # Real execution state tracking
        self.status = "Operational" # Operational, Processing, Awaiting input, Requires specialist review, Failed, Not yet configured
        self.last_execution_time: Optional[str] = None
        self.execution_count: int = 0
        self.last_error: Optional[str] = None

    def mark_processing(self):
        self.status = "Processing"
        self.last_execution_time = datetime.now(timezone.utc).isoformat()

    def mark_completed(self, next_state: str = "Operational"):
        self.status = next_state
        self.execution_count += 1
        self.last_execution_time = datetime.now(timezone.utc).isoformat()

    def mark_failed(self, error: str):
        self.status = "Failed"
        self.last_error = error
        self.last_execution_time = datetime.now(timezone.utc).isoformat()

    def get_info(self) -> Dict[str, Any]:
        return {
            "full_identity": self.full_identity,
            "arabic_name": self.arabic_name,
            "english_name": self.english_name,
            "technical_role": self.technical_role,
            "arabic_role": self.arabic_role,
            "description": self.description,
            "icon_name": self.icon_name,
            "execution_status": self.status,
            "execution_count": self.execution_count,
            "last_execution_time": self.last_execution_time,
            "last_error": self.last_error
        }

    @abstractmethod
    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Execute agent task and return structured JSON dictionary."""
        pass
