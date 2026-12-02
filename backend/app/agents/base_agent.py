import os
import cv2
import numpy as np
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Dict, Any, Optional

def safe_imread(file_path: str, flags: int = cv2.IMREAD_COLOR) -> Optional[np.ndarray]:
    """
    Unicode-safe image reader for Windows and cross-platform environments.
    Bypasses OpenCV C++ path limitations on Arabic / non-ASCII characters.
    """
    if not file_path or not os.path.exists(file_path):
        return None
    try:
        with open(file_path, "rb") as f:
            file_bytes = np.frombuffer(f.read(), dtype=np.uint8)
            return cv2.imdecode(file_bytes, flags)
    except Exception:
        return None

def safe_imwrite(file_path: str, img: np.ndarray, ext: str = ".jpg") -> bool:
    """
    Unicode-safe image writer for Windows and cross-platform environments.
    Bypasses OpenCV C++ path limitations on Arabic / non-ASCII characters.
    """
    if img is None:
        return False
    try:
        os.makedirs(os.path.dirname(os.path.abspath(file_path)), exist_ok=True)
        _, file_ext = os.path.splitext(file_path)
        if file_ext.lower() in [".jpg", ".jpeg", ".png", ".webp", ".bmp"]:
            ext = file_ext.lower()
        success, encoded = cv2.imencode(ext, img)
        if not success:
            return False
        with open(file_path, "wb") as f:
            f.write(encoded.tobytes())
        return True
    except Exception:
        return False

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

    def read_image(self, file_path: str, flags: int = cv2.IMREAD_COLOR) -> Optional[np.ndarray]:
        return safe_imread(file_path, flags)

    def write_image(self, file_path: str, img: np.ndarray, ext: str = ".jpg") -> bool:
        return safe_imwrite(file_path, img, ext)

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


class CompositeAgent(BaseAgent):
    """
    Base class for a NAJDIYAH agent that groups several capability modules.

    Each capability module is an existing BaseAgent implementation (for example the
    image quality gate inside رَصْد | RASD). The composite agent delegates the actual
    computation to the module unchanged and keeps one execution state for the agent
    as a whole, so the network topology reports five agents with live status.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # key -> (module instance, short English label, short Arabic label)
        self.capabilities: Dict[str, Any] = {}

    def register_capability(self, key: str, module: BaseAgent, label_en: str, label_ar: str) -> BaseAgent:
        self.capabilities[key] = {"module": module, "label_en": label_en, "label_ar": label_ar}
        return module

    def run_capability(self, key: str, method: str, *args, **kwargs) -> Any:
        """Calls `method` on a capability module and mirrors its execution state on this agent."""
        module = self.capabilities[key]["module"]
        before = (module.execution_count, module.last_execution_time)
        self.mark_processing()
        try:
            result = getattr(module, method)(*args, **kwargs)
        except Exception as e:
            self.mark_failed(str(e))
            raise
        if (module.execution_count, module.last_execution_time) == before:
            # Helper method that does not track state itself (e.g. schematic generation)
            self.mark_completed("Operational")
        elif module.status == "Failed":
            self.mark_failed(module.last_error or "Capability module failed")
        else:
            self.mark_completed(module.status if module.status != "Processing" else "Operational")
        return result

    def stamp_identity(self, result: Dict[str, Any], capability: str) -> Dict[str, Any]:
        """Labels a module result with this agent's identity and the capability that produced it."""
        if isinstance(result, dict):
            result["agent"] = self.full_identity
            result["agent_en"] = self.english_name
            result["agent_ar"] = self.arabic_name
            result["technical_role"] = self.technical_role
            result["arabic_role"] = self.arabic_role
            result["capability"] = capability
        return result

    def get_info(self) -> Dict[str, Any]:
        info = super().get_info()
        info["capabilities"] = [
            {
                "key": key,
                "name_en": cap["label_en"],
                "name_ar": cap["label_ar"],
                "technical_role": cap["module"].technical_role,
                "description": cap["module"].description,
                "execution_status": cap["module"].status,
                "execution_count": cap["module"].execution_count,
                "last_execution_time": cap["module"].last_execution_time,
            }
            for key, cap in self.capabilities.items()
        ]
        return info
