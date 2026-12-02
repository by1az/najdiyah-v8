"""
NAJDIYAH Intelligence Network agents (منظومة نَجْدِيّة الذكية).

Five agents. نَواة | NAWA (app.orchestrator) is agent 1, the main coordinator; the other four
are specialists it runs in order:

  1. نَواة   | NAWA      orchestrator.MasterOrchestrator   (coordination, routing, stage tracking, unified result)
  2. رَصْد   | RASD      rasd.RasdAgent                    (field intake + quality/completeness gate + privacy)
  3. بَصيرة  | BASEERAH  damage_detection.BaseerahAgent    (damage detection)
  4. رِواق   | RIWAQ     riwaq.RiwaqAgent                  (measurement + severity + temporal + map + conservation knowledge)
  5. إتْقان  | ITQAN     itqan.ItqanAgent                  (quality assurance + specialist review + audit + PDF report)

Migration note (agents that no longer exist as separate agents):
  - SITR  (privacy)                   -> capability "privacy" of RASD   (privacy_protection.PrivacyProtectionAgent)
  - MIZAN (severity + temporal)       -> capabilities "severity" and "temporal" of RIWAQ
  - mapping (formerly in ITQAN)       -> capability "mapping" of RIWAQ
  - MI'YAR, WASL, DALEEL (older)      -> already capability modules before this change

Nothing is imported here so that importing one agent module does not load the heavy models
of the others. The capability modules (FieldIntelligenceAgent, ImageQualityAgent,
PrivacyProtectionAgent, DamageAnalysisAgent, TemporalMonitoringAgent,
ConservationKnowledgeAgent, HeritageMappingAgent, ExpertReviewAgent, QualityAssuranceModule)
stay importable from their modules; the agents wrap them.
"""
