/**
 * Backward compatibility bridge for MIZAN.
 * Damage assessment, severity rating, and scale-honest measurement are now
 * an integral capability of Agent 4: رواق | RIWAQ.
 */
export {
  analyzeSeverityAndZoning,
  type Severity,
  type ScaleReference,
  type AnalyzedDetection,
  type MizanResult,
  SEVERITY_AR
} from './riwaq';
