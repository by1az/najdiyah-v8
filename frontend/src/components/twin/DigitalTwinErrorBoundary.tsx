'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Box, Home } from 'lucide-react';
import Link from 'next/link';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  isRTL?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class DigitalTwinErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('DigitalTwinErrorBoundary caught an error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      const isRTL = this.props.isRTL ?? true;
      return (
        <div className="w-full min-h-[500px] h-full bg-stone-950 border border-stone-800 rounded-2xl flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="w-16 h-16 rounded-2xl bg-amber-950/80 border border-amber-600/60 flex items-center justify-center text-amber-400 mb-4 shadow-xl">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <h3 className="text-lg font-bold text-white mb-2">
            {isRTL
              ? 'استوديو التوأم الرقمي: وضع الحماية وتدارك العرض'
              : 'Digital Twin Studio: Safe Recovery Mode'}
          </h3>

          <p className="text-xs text-stone-400 max-w-md mx-auto mb-4 leading-relaxed">
            {isRTL
              ? 'حدث استثناء غير متوقع أثناء تهيئة مسرّع الرسوم ثلاثي الأبعاد أو معالجة بيانات الفحص. تم تفعيل وضع الأمان التلقائي لمنع توقف المنصة.'
              : 'An unexpected exception occurred while initializing 3D WebGL acceleration or processing inspection telemetry. Safe mode is activated to protect platform state.'}
          </p>

          {this.state.error && (
            <div className="bg-stone-900 border border-stone-800 rounded-xl p-3 max-w-lg w-full mb-6 text-left font-mono text-[11px] text-amber-300/80 overflow-x-auto">
              <span className="text-stone-500 block mb-1">{isRTL ? 'تفاصيل الخطأ المسجل:' : 'Error Trace:'}</span>
              {this.state.error.message || String(this.state.error)}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={this.handleReset}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold rounded-xl transition shadow-lg active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isRTL ? 'إعادة تشغيل الاستوديو' : 'Restart Studio'}</span>
            </button>

            <Link
              href="/analysis"
              className="flex items-center gap-2 px-4 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 text-xs font-semibold rounded-xl transition"
            >
              <Box className="w-4 h-4 text-amber-400" />
              <span>{isRTL ? 'العودة لخريطة التلف 2D' : 'Back to 2D Map'}</span>
            </Link>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
