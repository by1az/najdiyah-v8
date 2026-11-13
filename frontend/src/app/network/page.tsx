'use client';

import React from 'react';
import Link from 'next/link';
import { AgentHubVisualization } from '../../components/AgentHubVisualization';
import {
  Cpu,
  Shield,
  Activity,
  Layers,
  ArrowRight,
  Camera,
  CheckCircle2,
  Lock,
  Workflow
} from 'lucide-react';

export default function NetworkPage() {
  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              NAJDIYAH Intelligence Network (منظومة نَجْدِيّة الذكية)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            Nine specialized AI agents orchestrated by <b>نَواة | NAJDIYAH CORE</b> for holistic At-Turaif earthen preservation
          </p>
        </div>

        <Link
          href="/inspect"
          className="inline-flex items-center gap-2 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
        >
          <Camera className="w-4 h-4 text-najdi-gold" />
          <span>Trigger Live Inspection Pipeline</span>
        </Link>
      </div>

      {/* Main Interactive Hub Visualization */}
      <AgentHubVisualization />

      {/* Orchestration Workflow Blueprint */}
      <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-najdi-border">
          <Workflow className="w-5 h-5 text-najdi-green" />
          <h2 className="text-base font-bold text-najdi-dark">
            Sequential Multi-Agent Execution Pipeline (آلية عمل المنظومة)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Phase A: Intake & Gating */}
          <div className="p-4 rounded-xl border border-najdi-border bg-najdi-cream/30 space-y-2">
            <div className="flex items-center justify-between font-bold text-najdi-brown uppercase tracking-wider text-[10px]">
              <span>Phase 1: Field Intake &amp; Gating</span>
              <span>Agents 1 - 3</span>
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>1. رَصْد | RASD:</b> Smartphone field capture, GPS coordinate intake &amp; offline queue.
              </div>
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>2. سِتْر | SITR:</b> Local face detection and selective Gaussian blurring (Saudi PDPL).
              </div>
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>3. مِعْيار | MI’YAR:</b> Laplacian blur, exposure extremes, and resolution quality gating.
              </div>
            </div>
          </div>

          {/* Phase B: Detection & Analysis */}
          <div className="p-4 rounded-xl border border-najdi-border bg-najdi-cream/30 space-y-2">
            <div className="flex items-center justify-between font-bold text-najdi-green uppercase tracking-wider text-[10px]">
              <span>Phase 2: Vision &amp; Reasoning</span>
              <span>Agents 4 - 6</span>
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>4. بَصيرة | BASEERAH:</b> Ridge morphology, HSV moisture indicators &amp; texture erosion.
              </div>
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>5. مِيزان | MIZAN:</b> Surface area %, crack metric estimation &amp; preliminary severity triage.
              </div>
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>6. رِواق | RIWAQ:</b> Semantic RAG retrieval over UNESCO At-Turaif and Saudi restoration standards.
              </div>
            </div>
          </div>

          {/* Phase C: Spatial, Temporal & Review */}
          <div className="p-4 rounded-xl border border-najdi-border bg-najdi-cream/30 space-y-2">
            <div className="flex items-center justify-between font-bold text-najdi-dark uppercase tracking-wider text-[10px]">
              <span>Phase 3: Spatial, Temporal &amp; Sign-Off</span>
              <span>Agents 7 - 9</span>
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>7. دَليل | DALEEL:</b> PostGIS GeoJSON mapping with standardized damage color palette.
              </div>
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>8. وَصْل | WASL:</b> Longitudinal ORB keypoint alignment and defect progression delta %.
              </div>
              <div className="p-2 bg-white rounded border border-najdi-border font-medium">
                <b>9. إتْقان | ITQAN:</b> Specialist classification override, recommendation approval &amp; audit logging.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

