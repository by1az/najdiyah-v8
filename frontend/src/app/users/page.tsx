'use client';

import React from 'react';
import {
  Users,
  Shield,
  CheckCircle2,
  Lock,
  UserCheck,
  Building2,
  FileText
} from 'lucide-react';

export default function UserManagementPage() {
  const users = [
    {
      name: 'Eng. Bayader Al-Gharbi',
      nameAr: 'م. بيادر الغربي',
      role: 'Lead Heritage Specialist (كبير أخصائيي حفظ التراث)',
      email: 'bayader.algharbi@najdiyah.heritage.sa',
      access: 'Full Review, Classification Override & Conservation Approval',
      status: 'Active'
    },
    {
      name: 'Eng. Shouq Al-Anazi',
      nameAr: 'م. شوق العنزي',
      role: 'Field Inspector (فاحص ميداني)',
      email: 'shouq.field@najdiyah.heritage.sa',
      access: 'Mobile Field Inspection Intake, GPS Logging & Offline Sync',
      status: 'Active'
    },
    {
      name: 'Eng. Yara Al-Dokheen',
      nameAr: 'م. يارا الدخين',
      role: 'Site Supervisor (مشرف مواقع)',
      email: 'yara.supervisor@najdiyah.heritage.sa',
      access: 'Site Oversight, Monitoring Priorities & Executive Reports',
      status: 'Active'
    },
    {
      name: 'System Administrator',
      nameAr: 'مدير النظام',
      role: 'System Administrator (مدير النظام)',
      email: 'admin@najdiyah.heritage.sa',
      access: 'User Management, Model Configuration & System Audits',
      status: 'Active'
    }
  ];

  const permissionsMatrix = [
    { permission: 'Submit Field Inspections & Photos', field: true, specialist: true, supervisor: true, admin: true },
    { permission: 'Acquire & Log GPS Coordinates', field: true, specialist: true, supervisor: true, admin: true },
    { permission: 'Store Offline Drafts & Sync Queue', field: true, specialist: true, supervisor: true, admin: true },
    { permission: 'Review AI Damage Detections & Masks', field: false, specialist: true, supervisor: true, admin: true },
    { permission: 'Override AI Severity & Classification', field: false, specialist: true, supervisor: false, admin: true },
    { permission: 'Approve / Reject Conservation Protocols', field: false, specialist: true, supervisor: false, admin: true },
    { permission: 'Export Official Signed PDF Reports', field: false, specialist: true, supervisor: true, admin: true },
    { permission: 'Register & Edit Monument Façades', field: false, specialist: false, supervisor: true, admin: true },
    { permission: 'Manage Users & Security Policies', field: false, specialist: false, supervisor: false, admin: true },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-najdi-green" />
          <h1 className="text-xl font-bold text-najdi-dark">
            User Roles &amp; Role-Based Access Control (RBAC) (إدارة المستخدمين والصلاحيات)
          </h1>
        </div>
        <p className="text-xs text-najdi-muted mt-1">
          Strict authorization boundaries ensuring conservation decisions remain restricted to verified heritage specialists
        </p>
      </div>

      {/* Authorized Personnel Table */}
      <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-najdi-green" />
          <span>Registered Heritage Conservation Personnel</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
              <tr>
                <th className="py-2.5 px-3">Staff Name</th>
                <th className="py-2.5 px-3">Assigned Role</th>
                <th className="py-2.5 px-3">Official Email</th>
                <th className="py-2.5 px-3">Access Level</th>
                <th className="py-2.5 px-3">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-najdi-border/60">
              {users.map((u, i) => (
                <tr key={i} className="hover:bg-najdi-cream/30 transition-colors">
                  <td className="py-3 px-3 font-bold text-najdi-dark">
                    {u.name}
                    <span className="block text-[10px] text-najdi-brown font-semibold">{u.nameAr}</span>
                  </td>
                  <td className="py-3 px-3 font-semibold text-najdi-green">
                    {u.role}
                  </td>
                  <td className="py-3 px-3 font-mono text-najdi-muted">
                    {u.email}
                  </td>
                  <td className="py-3 px-3 text-gray-700">
                    {u.access}
                  </td>
                  <td className="py-3 px-3">
                    <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded">
                      {u.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
          <Shield className="w-4 h-4 text-najdi-gold" />
          <span>Institutional Permissions &amp; Responsibility Matrix</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
              <tr>
                <th className="py-2.5 px-3">Platform Capability / Action</th>
                <th className="py-2.5 px-3 text-center">Field Employee</th>
                <th className="py-2.5 px-3 text-center">Heritage Specialist</th>
                <th className="py-2.5 px-3 text-center">Supervisor</th>
                <th className="py-2.5 px-3 text-center">Administrator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-najdi-border/60">
              {permissionsMatrix.map((p, idx) => (
                <tr key={idx} className="hover:bg-najdi-cream/20">
                  <td className="py-3 px-3 font-medium text-najdi-dark">{p.permission}</td>
                  <td className="py-3 px-3 text-center">
                    {p.field ? <CheckCircle2 className="w-4 h-4 text-emerald-600 inline" /> : <Lock className="w-3.5 h-3.5 text-gray-300 inline" />}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {p.specialist ? <CheckCircle2 className="w-4 h-4 text-emerald-600 inline" /> : <Lock className="w-3.5 h-3.5 text-gray-300 inline" />}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {p.supervisor ? <CheckCircle2 className="w-4 h-4 text-emerald-600 inline" /> : <Lock className="w-3.5 h-3.5 text-gray-300 inline" />}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {p.admin ? <CheckCircle2 className="w-4 h-4 text-emerald-600 inline" /> : <Lock className="w-3.5 h-3.5 text-gray-300 inline" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

