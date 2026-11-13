import sys
import os

# Add backend directory to sys.path
backend_dir = os.path.join(os.path.dirname(__file__), '..', 'backend')
sys.path.insert(0, os.path.abspath(backend_dir))

from app.agents.field_intelligence import FieldIntelligenceAgent
from app.agents.privacy_protection import PrivacyProtectionAgent
from app.agents.image_quality import ImageQualityAgent
from app.agents.damage_detection import DamageDetectionAgent
from app.agents.damage_analysis import DamageAnalysisAgent
from app.agents.conservation_knowledge import ConservationKnowledgeAgent
from app.agents.heritage_mapping import HeritageMappingAgent
from app.agents.temporal_monitoring import TemporalMonitoringAgent
from app.agents.expert_review import ExpertReviewAgent

agents = [
    FieldIntelligenceAgent(),
    PrivacyProtectionAgent(),
    ImageQualityAgent(),
    DamageDetectionAgent(),
    DamageAnalysisAgent(),
    ConservationKnowledgeAgent(),
    HeritageMappingAgent(),
    TemporalMonitoringAgent(),
    ExpertReviewAgent()
]

print(f"Successfully instantiated all {len(agents)} agents:")
for i, a in enumerate(agents, 1):
    print(f"  {i}. {a.name} ({a.__class__.__name__})")

