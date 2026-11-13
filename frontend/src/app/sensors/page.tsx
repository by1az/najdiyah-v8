'use client';

import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../lib/LanguageContext';
import {
  Activity,
  Compass,
  Maximize2,
  Droplets,
  Wind,
  Thermometer,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Battery,
  Wifi,
  Upload,
  Info,
  Terminal,
  RefreshCw
} from 'lucide-react';

export default function SensorsPage() {
  const { language, isRTL, t } = useLanguage();
  const [sensors, setSensors] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const fetchSensors = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/sensors');
      if (res.ok) {
        const data = await res.json();
        setSensors(data.sensors || []);
        setLastRefreshed(new Date().toLocaleTimeString());
      }
    } catch {
      // Handled
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSensors();
    const interval = setInterval(fetchSensors, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-stone-900 via-najdi-dark to-stone-900 rounded-2xl p-6 text-white shadow-lg border border-najdi-gold/30">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold mb-2 border border-blue-500/30">
              <Activity className="w-3.5 h-3.5 animate-pulse" />
              <span>{isRTL ? 'وحدة الاستشعار الجيوتقني وإنترنت الأشياء (IoT)' : 'IoT & Geotechnical Structural Monitoring'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isRTL ? 'مستشعرات السلامة الإنشائية ومراقبة الأساسات' : 'Structural Health Sensors & Foundation Telemetry'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 mt-1 max-w-3xl leading-relaxed">
              {isRTL
                ? 'منظومة مراقبة مستمرة للميلان الهيكلي، اتساع الشروخ، رطوبة القواعد، الاهتزازات المحيطة، والمناخ التراثي الدقيق في حي الطريف بالدرعية.'
                : 'Continuous telemetry gateway monitoring structural tilt, crack displacement, masonry moisture, ambient vibration, and heritage microclimate.'}
            </p>
          </div>

          <button
            onClick={fetchSensors}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs shadow-sm transition flex items-center gap-2 cursor-pointer border border-white/20"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isRTL ? 'تحديث البيانات' : 'Refresh Telemetry'}</span>
          </button>
        </div>
      </div>

      {/* Transparency & Governance Notice */}
      <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">
            {isRTL ? 'إشعار الحوكمة الهندسية والشفافية:' : 'Engineering Governance & Transparency Notice:'}
          </p>
          <p className="text-stone-700 leading-relaxed text-[11px]">
            {isRTL
              ? 'تم تجهيز البنية التقنية وواجهات برمجة التطبيقات (APIs) بالكامل لاستقبال تيارات البيانات الحية (MQTT / REST / LoRaWAN). البيانات المعروضة حالياً هي قراءات معايرة هندسية تجريبية متوافقة مع معايير ICOMOS وDIN 4150 لحين ربط الشبكة الميدانية الرسمية المعتمدة مع هيئة تطوير بوابة الدرعية.'
              : 'The technical gateway and ingestion APIs (MQTT/REST/LoRaWAN) are fully deployed. Telemetry currently displayed represents calibrated baseline simulation adhering to ICOMOS and DIN 4150 standards pending authorized production linking with Diriyah Gate Development Authority field sensors.'}
          </p>
        </div>
      </div>

      {/* Sensor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sensors.map((sensor) => {
          const isWarning = sensor.status === 'warning';
          const isTilt = sensor.sensor_type === 'tiltmeter';
          const isCrack = sensor.sensor_type === 'crack_displacement';
          const isMoisture = sensor.sensor_type === 'masonry_moisture';
          const isVib = sensor.sensor_type === 'accelerometer';

          return (
            <div
              key={sensor.id}
              className={`bg-white rounded-xl border p-4 shadow-xs transition hover:shadow-md ${
                isWarning ? 'border-amber-300 ring-1 ring-amber-300/50' : 'border-najdi-border'
              }`}
            >
              {/* Card Top */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      isTilt
                        ? 'bg-purple-50 text-purple-700'
                        : isCrack
                        ? 'bg-rose-50 text-rose-700'
                        : isMoisture
                        ? 'bg-blue-50 text-blue-700'
                        : isVib
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {isTilt && <Compass className="w-4 h-4" />}
                    {isCrack && <Maximize2 className="w-4 h-4" />}
                    {isMoisture && <Droplets className="w-4 h-4" />}
                    {isVib && <Activity className="w-4 h-4" />}
                    {!isTilt && !isCrack && !isMoisture && !isVib && <Wind className="w-4 h-4" />}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-najdi-dark leading-tight">
                      {isRTL ? sensor.sensor_type_ar : sensor.sensor_type_en}
                    </h3>
                    <span className="text-[10px] text-stone-500 font-mono">
                      {sensor.code}
                    </span>
                  </div>
                </div>

                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                    isWarning
                      ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isRTL
                    ? isWarning ? 'تحت المراقبة' : 'طبيعي ومستقر'
                    : isWarning ? 'Watchlist' : 'Stable'}
                </span>
              </div>

              {/* Location */}
              <div className="py-2.5 space-y-1">
                <span className="text-[10.5px] font-bold text-najdi-brown block">
                  {isRTL ? sensor.building_name_ar : sensor.building_name_en}
                </span>
                <p className="text-[10px] text-stone-500 leading-snug">
                  {isRTL ? sensor.location_description_ar : sensor.location_description_en}
                </p>
              </div>

              {/* Live Reading Big Metric */}
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-100 flex items-baseline justify-between my-2">
                <div>
                  <span className="text-[10px] text-stone-500 block">
                    {isRTL ? 'القراءة اللحظية:' : 'Current Telemetry:'}
                  </span>
                  <span className="text-xl font-bold font-mono text-najdi-dark">
                    {sensor.current_reading}
                  </span>
                </div>
                <span className="text-xs font-semibold text-stone-600">
                  {sensor.unit}
                </span>
              </div>

              {/* Diagnostic notes & battery */}
              <div className="pt-2 text-[10px] text-stone-600 space-y-1.5 border-t border-stone-100">
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">{isRTL ? 'الحد الآمن الأقصى:' : 'Safe Threshold:'}</span>
                  <span className="font-mono font-bold text-stone-700">{sensor.safe_threshold_max} {sensor.unit}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-stone-500">
                    <Battery className="w-3 h-3 text-emerald-600" />
                    <span>{isRTL ? 'البطارية:' : 'Battery:'}</span>
                  </span>
                  <span className="font-mono text-stone-700">{sensor.battery_pct}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Developer & Integration Guide */}
      <div className="bg-white rounded-2xl border border-najdi-border p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-stone-100">
          <Terminal className="w-4 h-4 text-najdi-brown" />
          <h2 className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
            {isRTL ? 'واجهة ربط المستشعرات الخارجية (IoT Integration API):' : 'External IoT Ingestion API Endpoint:'}
          </h2>
        </div>

        <p className="text-xs text-stone-600 leading-relaxed">
          {isRTL
            ? 'تتيح منصة نَجْدِيّة استقبال قراءات المستشعرات الميدانية عبر بروتوكول HTTP POST أو بوابات LoRaWAN عبر النقطة التالية بصيغة JSON:'
            : 'NAJDIYAH accepts live field telemetry via HTTP POST or LoRaWAN gateways at the following endpoint with JSON format:'}
        </p>

        <div className="p-3 rounded-lg bg-stone-900 text-emerald-400 font-mono text-xs overflow-x-auto">
          <code>POST /api/sensors</code>
          <pre className="text-[11px] text-stone-300 mt-2">
{`{
  "sensor_id": "SN-TLT-0824",
  "reading": 0.082,
  "unit": "degrees",
  "timestamp": "${new Date().toISOString()}",
  "battery_pct": 94
}`}
          </pre>
        </div>
      </div>
    </div>
  );
}

