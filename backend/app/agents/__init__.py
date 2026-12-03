"""
NAJDIYAH Intelligence Network agents (منظومة نَجْدِيّة الذكية).

The 5 specialized agents, coordinated by نواة | NAWA (app.orchestrator):
  1. نواة   | NAWA      nawa.NawaAgent                     (main coordinator, routing, workflow stages)
  2. رصد   | RASD      rasd.RasdAgent                     (field intake, privacy protection, image quality gate)
  3. بصيرة  | BASEERAH  damage_detection.BaseerahAgent     (AI damage detection and segmentation)
  4. رواق   | RIWAQ     riwaq.RiwaqAgent                   (damage assessment, severity, scale, temporal, conservation knowledge RAG)
  5. إتقان  | ITQAN     itqan.ItqanAgent                   (quality assurance, specialist review, mapping, unified PDF report)

Backward compatibility bridges:
- SitrAgent points to RasdAgent (merged privacy)
- MizanAgent points to RiwaqAgent (merged damage assessment & temporal)
"""
from .nawa import NawaAgent
from .rasd import RasdAgent
from .damage_detection import DamageDetectionAgent, BaseerahAgent
from .riwaq import RiwaqAgent, MizanAgent
from .itqan import ItqanAgent
from .privacy_protection import PrivacyProtectionAgent, SitrAgent

__all__ = [
    "NawaAgent",
    "RasdAgent",
    "DamageDetectionAgent",
    "BaseerahAgent",
    "RiwaqAgent",
    "MizanAgent",
    "ItqanAgent",
    "PrivacyProtectionAgent",
    "SitrAgent"
]
