'use client';

import React from 'react';
import {
  Library,
  BookOpen,
  ShieldCheck,
  FileCheck2,
  AlertTriangle,
  Globe,
  ExternalLink,
  Layers,
  Info
} from 'lucide-react';

export default function KnowledgeBasePage() {
  const documents = [
    {
      title: 'UNESCO World Heritage Dossier #1329: At-Turaif District in ad-Dir\'iyah',
      authority: 'UNESCO World Heritage Committee',
      reference: 'Decision 34 COM 8B.24',
      summary: 'Comprehensive statement of Outstanding Universal Value (OUV) identifying Najdi earthen mud-brick palaces, fortified walls, and historic urban fabric as exceptional testimony to traditional earthen architecture in the Arabian Peninsula.',
      keyAspects: [
        'Preservation of sun-dried adobe mudbricks (liben) using local Diriyah wadi silt',
        'Traditional roof drainage via carved tamarisk waterspouts (marazib)',
        'Periodic maintenance of sacrificial mud-straw render (tin wa tibn)'
      ]
    },
    {
      title: 'Saudi Heritage Commission: Manual for Preservation of Historic Najdi Adobe',
      authority: 'Saudi Heritage Commission (هيئة التراث)',
      reference: 'Technical Standards Series #04',
      summary: 'Official engineering and material specifications for restoring historic earthen monuments across Riyadh and the central Najd region.',
      keyAspects: [
        'Mandatory straw binder (tibn) fermentation period of 3 to 5 days',
        'Slaked lime wash (Nourah) aged for minimum 90 days before application',
        'Strict prohibition against Portland cement and synthetic resin coatings'
      ]
    },
    {
      title: 'ICOMOS-ISCEAH Charter on the Conservation of Earthen Architectural Heritage',
      authority: 'International Scientific Committee on Earthen Architectural Heritage',
      reference: 'ICOMOS General Assembly Resolution',
      summary: 'Global conservation doctrine establishing principles of material compatibility, reversibility of interventions, and minimal intervention.',
      keyAspects: [
        'Interventions must remain chemically and physically compatible with earthen fabric',
        'Preservation of historical stratigraphy and authentic craftsmanship',
        'Structural shoring must not impart damaging stresses onto brittle earthen masonry'
      ]
    }
  ];

  const comparativeBenchmarks = [
    {
      name: 'Move Solutions – MyMove At-Turaif System',
      scope: 'Local Structural Monitoring',
      description: 'Continuous geotechnical tiltmeters, dynamic wireless displacement sensors, and vibrometers installed at Salwa Palace foundations.',
      complementaryRole: 'NAJDIYAH complements IoT tiltmeters by providing high-resolution photographic computer vision and multi-class surface damage mapping.'
    },
    {
      name: 'CyArk Digital Heritage Documentation',
      scope: 'Global 3D LiDAR & Photogrammetry',
      description: 'Millimeter-accurate 3D terrestrial laser scanning and photogrammetric mesh generation for historic monuments worldwide.',
      complementaryRole: 'NAJDIYAH provides rapid, lightweight smartphone field inspection and AI-assisted defect tracking between periodic high-cost 3D LiDAR scans.'
    },
    {
      name: 'ArcGIS Survey123 Heritage Workflows',
      scope: 'Global GIS Inspection Intake',
      description: 'Mobile GIS form builder used for spatial damage logging and infrastructure surveys.',
      complementaryRole: 'NAJDIYAH embeds specialized multi-agent computer vision models trained specifically on Najdi earthen defects, face anonymization, and cited UNESCO conservation retrieval.'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div className="flex items-center gap-2">
          <Library className="w-5 h-5 text-najdi-green" />
          <h1 className="text-xl font-bold text-najdi-dark">
            Heritage Knowledge Base &amp; Comparative Benchmarks (قاعدة المعرفة والتوثيق)
          </h1>
        </div>
        <p className="text-xs text-najdi-muted mt-1">
          Official UNESCO conservation specifications, Saudi Heritage Commission earthen restoration standards, and comparative institutional systems
        </p>
      </div>

      {/* Official Guidelines Section */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-najdi-green" />
          <span>Core Approved Restoration Standards &amp; Manuals</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {documents.map((doc, idx) => (
            <div
              key={idx}
              className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-3 flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-mono font-bold bg-najdi-sand/30 text-najdi-brown px-2 py-0.5 rounded">
                  {doc.reference}
                </span>
                <h3 className="text-sm font-bold text-najdi-dark mt-2 leading-snug">
                  {doc.title}
                </h3>
                <span className="text-[11px] text-najdi-gold font-semibold block mt-1">
                  {doc.authority}
                </span>
                <p className="text-xs text-gray-700 mt-2 leading-relaxed">
                  {doc.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-najdi-border text-[11px] text-gray-600">
                <span className="font-bold text-najdi-dark block mb-1">Key Principles:</span>
                <ul className="list-disc pl-4 space-y-1">
                  {doc.keyAspects.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 13: Local & Global Comparative Benchmarks */}
      <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-najdi-border">
          <Globe className="w-5 h-5 text-najdi-green" />
          <div>
            <h2 className="text-base font-bold text-najdi-dark">
              Comparative Review of Local and Global Heritage Platforms
            </h2>
            <span className="text-xs text-najdi-muted">
              Technical review of existing infrastructure &amp; complementary innovation opportunities
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
          {comparativeBenchmarks.map((b, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-najdi-border bg-najdi-cream/30 space-y-2 text-xs">
              <span className="text-[10px] uppercase font-bold text-najdi-brown block tracking-wider">
                {b.scope}
              </span>
              <h3 className="font-bold text-sm text-najdi-dark">{b.name}</h3>
              <p className="text-gray-700 leading-relaxed">{b.description}</p>
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-emerald-900 mt-2">
                <span className="font-bold block text-[11px]">NAJDIYAH Complementary Value:</span>
                <p className="text-[11px] mt-0.5">{b.complementaryRole}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

