"""
NAJDIYAH Intelligence Network agents (منظومة نَجْدِيّة الذكية).

Six agents, coordinated by نَواة | NAJDIYAH CORE (app.orchestrator):
  1. رَصْد   | RASD      rasd.RasdAgent                     (field intake + image quality gate)
  2. سِتْر   | SITR      privacy_protection.SitrAgent       (privacy protection)
  3. بَصيرة  | BASEERAH  damage_detection.BaseerahAgent     (damage detection)
  4. مِيزان  | MIZAN     mizan.MizanAgent                   (damage severity analysis + temporal monitoring)
  5. رِواق   | RIWAQ     conservation_knowledge.RiwaqAgent  (conservation knowledge, RAG)
  6. إتْقان  | ITQAN     itqan.ItqanAgent                   (specialist review + heritage maps + unified report)

SitrAgent, BaseerahAgent and RiwaqAgent are aliases of PrivacyProtectionAgent,
DamageDetectionAgent and ConservationKnowledgeAgent. Nothing is imported here so that
importing one agent module does not load the heavy models of the others.

The original implementation classes (FieldIntelligenceAgent, ImageQualityAgent,
DamageAnalysisAgent, TemporalMonitoringAgent, ExpertReviewAgent, HeritageMappingAgent)
stay importable from their modules; the merged agents wrap them as capability modules.
"""
