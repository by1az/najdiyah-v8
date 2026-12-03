"""
Backward-compatibility bridge for MIZAN.
All damage assessment, severity, measurement, and temporal capabilities
are now fully merged inside RIWAQ (Agent 4: رواق | RIWAQ).
"""
from .riwaq import RiwaqAgent

MizanAgent = RiwaqAgent
__all__ = ["MizanAgent", "RiwaqAgent"]
