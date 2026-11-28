'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Eye,
  EyeOff,
  Filter,
  Layers,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Building2,
  FileCheck2,
  Lock,
  ArrowRight,
  ExternalLink,
  Save,
  Clock,
  UserCheck,
  LogIn,
  AlertCircle
} from 'lucide-react';

interface PolygonData {
  polygon_id: string;
  class_id: number;
  class_name: string;
  points_normalized: [number, number][];
  is_ambiguous?: boolean;
  is_visual_indicator_only?: boolean;
  annotation_status?: string;
  notes?: string;
  audit_notes?: string;
  version?: number;
  history?: any[];
}

interface ImageMetadata {
  image_id: string;
  filename: string;
  relative_path: string;
  source_origin: string;
  source_url: string;
  license_type: string;
  building_name: string;
  location_district: string;
  is_at_turaif_ground_truth: boolean;
  resolution_width: number;
  resolution_height: number;
  date_captured_or_acquired: string;
  annotated_damage_classes: string[];
  polygons: PolygonData[];
  split_assignment: string;
  image_status: string;
  provenance_status: string;
  license_status: string;
  annotation_status: string;
  expert_review_status: string;
  expert_reviewer_notes?: string;
}

interface CurrentUser {
  id: number;
  username: string;
  full_name: string;
  role: string;
  email: string;
}

const CLASS_COLORS: Record<string, { stroke: string; fill: string; nameAr: string }> = {
  sound_surface: { stroke: '#10B981', fill: 'rgba(16, 185, 129, 0.25)', nameAr: 'سطح سليم (سليم)' },
  crack: { stroke: '#EF4444', fill: 'rgba(239, 68, 68, 0.3)', nameAr: 'شروخ وتصدعات' },
  surface_coating_deterioration: { stroke: '#F59E0B', fill: 'rgba(245, 158, 11, 0.3)', nameAr: 'تدهور قشرة اللياسة' },
  erosion_and_material_loss: { stroke: '#8B5CF6', fill: 'rgba(139, 92, 246, 0.3)', nameAr: 'نحر وتآكل وانفصال كتلي' },
  moisture_indicator: { stroke: '#06B6D4', fill: 'rgba(6, 182, 212, 0.35)', nameAr: 'مؤشر بصري للرطوبة' }
};


// Specialist decisions are signed by the server (session + role check) and kept in this browser.
const DECISIONS_KEY = 'najdiyah_dataset_review_decisions';
const POLY_STATUS: Record<string, string> = { approved: 'expert_approved', rejected: 'expert_rejected', uncertain: 'expert_uncertain_sample', needs_correction: 'flagged_needs_correction' };
function loadDecisions(): any[] {
  try { return JSON.parse(localStorage.getItem(DECISIONS_KEY) || '[]'); } catch { return []; }
}
function saveDecision(d: any) {
  try { localStorage.setItem(DECISIONS_KEY, JSON.stringify([...loadDecisions(), d])); } catch {}
}
function applyDecisions(images: any[]): any[] {
  const decisions = loadDecisions();
  return images.map((img) => {
    let out = { ...img, polygons: img.polygons.map((p: any) => ({ ...p })) };
    for (const d of decisions.filter((x) => x.image_id === img.image_id)) {
      if (d.kind === 'image') {
        out.expert_review_status = d.expert_review_status;
        out.expert_reviewer_notes = `${d.reviewer_notes || ''} (${d.reviewed_by})`.trim();
      } else if (d.kind === 'polygon') {
        out.polygons = out.polygons.map((p: any) => p.polygon_id === d.polygon_id
          ? { ...p, annotation_status: POLY_STATUS[d.action] || p.annotation_status, class_id: d.class_id ?? p.class_id, audit_notes: `${d.reviewer_notes || ''} (${d.reviewed_by})` }
          : p);
      }
    }
    return out;
  });
}

export default function DatasetExpertReviewPage() {
  const router = useRouter();
  const [images, setImages] = useState<ImageMetadata[]>([]);
  const [selectedImage, setSelectedImage] = useState<ImageMetadata | null>(null);
  const [selectedPolygon, setSelectedPolygon] = useState<PolygonData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [filterSplit, setFilterSplit] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterDistrict, setFilterDistrict] = useState<string>('all');
  const [visiblePolygons, setVisiblePolygons] = useState<Record<string, boolean>>({});
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Authenticated User Session State
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [sessionLoading, setSessionLoading] = useState<boolean>(true);

  // Review Form States
  const [polyDecision, setPolyDecision] = useState<string>('approved');
  const [polyClassId, setPolyClassId] = useState<number>(0);
  const [polyNotes, setPolyNotes] = useState<string>('');
  const [imgDecision, setImgDecision] = useState<string>('approved');
  const [imgNotes, setImgNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const canReview = currentUser && ['heritage_specialist', 'supervisor', 'admin'].includes(currentUser.role);

  useEffect(() => {
    checkSession();
    fetchImages();
  }, []);

  const checkSession = async () => {
    setSessionLoading(true);
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
      } else {
        setCurrentUser(null);
      }
    } catch (err) {
      setCurrentUser(null);
    } finally {
      setSessionLoading(false);
    }
  };

  const fetchImages = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dataset/review/images');
      if (res.ok) {
        const data = applyDecisions(await res.json());
        setImages(data);
        if (data.length > 0 && !selectedImage) {
          selectImage(data[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load dataset images', err);
    } finally {
      setLoading(false);
    }
  };

  const selectImage = (img: ImageMetadata) => {
    setSelectedImage(img);
    const vis: Record<string, boolean> = {};
    img.polygons.forEach(p => {
      vis[p.polygon_id] = true;
    });
    setVisiblePolygons(vis);
    if (img.polygons.length > 0) {
      selectPolygon(img.polygons[0]);
    } else {
      setSelectedPolygon(null);
    }
    setImgDecision(img.expert_review_status || 'pending_human_expert');
    setImgNotes(img.expert_reviewer_notes || '');
  };

  const selectPolygon = (poly: PolygonData) => {
    setSelectedPolygon(poly);
    setPolyClassId(poly.class_id);
    setPolyDecision(
      poly.annotation_status === 'expert_approved' ? 'approved' :
      poly.annotation_status === 'expert_rejected' ? 'rejected' :
      poly.annotation_status === 'expert_uncertain_sample' ? 'uncertain' :
      poly.annotation_status?.includes('flagged') ? 'needs_correction' : 'approved'
    );
    setPolyNotes(poly.audit_notes || poly.notes || '');
  };

  const togglePolygonVis = (polyId: string) => {
    setVisiblePolygons(prev => ({ ...prev, [polyId]: !prev[polyId] }));
  };

  const handlePolygonReviewSubmit = async () => {
    if (!selectedImage || !selectedPolygon) return;
    if (!currentUser) {
      setFeedbackMsg({ text: 'يجب تسجيل الدخول كمهندس ترميم مختص لحفظ المراجعة.', type: 'error' });
      return;
    }
    if (!canReview) {
      setFeedbackMsg({ text: `دورك الحالي (${currentUser.role}) لا يملك صلاحية اعتماد أو تعديل الأقنعة.`, type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/dataset/review/polygon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_id: selectedImage.image_id,
          polygon_id: selectedPolygon.polygon_id,
          action: polyDecision,
          class_id: polyClassId,
          reviewer_notes: polyNotes
        })
      });

      const data = await res.json();

      if (res.ok) {
        saveDecision(data);
        setFeedbackMsg({ text: `تم تسجيل قرار المختص للقناع ${selectedPolygon.polygon_id} بنجاح باسم (${currentUser.full_name})`, type: 'success' });
        await fetchImages();
      } else if (res.status === 401) {
        setFeedbackMsg({ text: 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.', type: 'error' });
        setTimeout(() => router.push('/login'), 2000);
      } else if (res.status === 403) {
        setFeedbackMsg({ text: `عملية محظورة: ${data.detail}`, type: 'error' });
      } else {
        setFeedbackMsg({ text: data.detail || 'فشل في حفظ المراجعة', type: 'error' });
      }
    } catch (err) {
      setFeedbackMsg({ text: 'خطأ في الاتصال بالخادم', type: 'error' });
    } finally {
      setSubmitting(false);
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  const handleImageReviewSubmit = async () => {
    if (!selectedImage) return;
    if (!currentUser) {
      setFeedbackMsg({ text: 'يجب تسجيل الدخول كمهندس ترميم مختص لاعتماد الصورة.', type: 'error' });
      return;
    }
    if (!canReview) {
      setFeedbackMsg({ text: `دورك الحالي (${currentUser.role}) لا يملك صلاحية توثيق واعتماد الصور.`, type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/dataset/review/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_id: selectedImage.image_id,
          expert_review_status: imgDecision,
          reviewer_notes: imgNotes
        })
      });

      const data = await res.json();

      if (res.ok) {
        saveDecision(data);
        setFeedbackMsg({ text: `تم اعتماد تقييم الصورة ${selectedImage.image_id} بنجاح باسم (${currentUser.full_name})`, type: 'success' });
        await fetchImages();
      } else if (res.status === 401) {
        setFeedbackMsg({ text: 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجدداً.', type: 'error' });
        setTimeout(() => router.push('/login'), 2000);
      } else if (res.status === 403) {
        setFeedbackMsg({ text: `عملية محظورة: ${data.detail}`, type: 'error' });
      } else {
        setFeedbackMsg({ text: data.detail || 'فشل في حفظ تقييم الصورة', type: 'error' });
      }
    } catch (err) {
      setFeedbackMsg({ text: 'خطأ في الاتصال بالخادم', type: 'error' });
    } finally {
      setSubmitting(false);
      setTimeout(() => setFeedbackMsg(null), 5000);
    }
  };

  const toggleAllOverlays = (show: boolean) => {
    if (!selectedImage) return;
    const nextVis: Record<string, boolean> = {};
    selectedImage.polygons.forEach(p => {
      nextVis[p.polygon_id] = show;
    });
    setVisiblePolygons(nextVis);
  };

  const filteredImages = images.filter(img => {
    if (filterSplit !== 'all' && img.split_assignment !== filterSplit) return false;
    if (filterStatus !== 'all' && img.expert_review_status !== filterStatus) return false;
    if (filterDistrict !== 'all' && !(img.location_district.includes(filterDistrict) || img.building_name.includes(filterDistrict))) return false;
    if (filterClass !== 'all' && !img.annotated_damage_classes.includes(filterClass)) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6 space-y-6 dir-rtl" dir="rtl">
      {/* Header Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-xl">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                حزمة المراجعة الفنية البشرية وتجميد البيانات
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Version: v2.2-frozen-review-ready
                </span>
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                مراجعة واعتماد مستقل للصور الحقيقية (28) والأقنعة المتعددة الأضلاع (53) بواسطة خبير الترميم قبل أي تدريب
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-slate-950/80 p-2 rounded-xl border border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg font-mono">
            <Lock className="w-3.5 h-3.5" />
            تجميد مشفر SHA-256
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5" />
            حظر التدريب الآلي بدون اعتماد بشري
          </div>
        </div>
      </div>

      {/* User Session Banner */}
      <div className="p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-900 border-slate-800 text-xs">
        <div className="flex items-center gap-2.5">
          <UserCheck className="w-5 h-5 text-amber-400" />
          {sessionLoading ? (
            <span className="text-slate-400">جاري التحقق من جلسة المستخدم...</span>
          ) : currentUser ? (
            <div>
              <span className="text-slate-300 font-semibold">{currentUser.full_name}</span>
              <span className="mx-2 text-slate-600">•</span>
              <span className="font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                {currentUser.role}
              </span>
              <span className="mx-2 text-slate-600">•</span>
              {canReview ? (
                <span className="text-emerald-400 font-medium">مخوّل للمراجعة الفنية والاعتماد</span>
              ) : (
                <span className="text-rose-400 font-medium">مشاهد فقط (غير مصرح باعتماد الأقنعة)</span>
              )}
            </div>
          ) : (
            <div className="text-slate-400">
              أنت تتصفح بصفة <span className="text-amber-400 font-semibold">مشاهد عام (Public Viewer)</span>. لا يمكنك حفظ قرارات المراجعة دون تسجيل الدخول.
            </div>
          )}
        </div>

        {!currentUser && !sessionLoading && (
          <Link
            href="/login"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 transition text-xs shadow-sm"
          >
            <LogIn className="w-3.5 h-3.5" />
            تسجيل الدخول للاعتماد
          </Link>
        )}
      </div>

      {feedbackMsg && (
        <div className={`p-4 rounded-xl text-sm font-medium border flex items-center gap-2 ${
          feedbackMsg.type === 'success' ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800' : 'bg-red-950/50 text-red-300 border-red-800'
        }`}>
          {feedbackMsg.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          {feedbackMsg.text}
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Image Selection & Filtering (3 Cols) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <Filter className="w-4 h-4 text-amber-400" />
                تصفية العينات ({filteredImages.length} من {images.length})
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">التقسيم الإحصائي (Split):</label>
                <select
                  value={filterSplit}
                  onChange={(e) => setFilterSplit(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
                >
                  <option value="all">الكل (كافة العينات الـ 28)</option>
                  <option value="train">تدريب (Train) - 15 صورة</option>
                  <option value="val">تحقق (Val) - 4 صور</option>
                  <option value="test">اختبار نهائي (Test) - 8 صور</option>
                  <option value="archive_documentation_only">أرشيف توثيقي فقط (1 صورة بانورامية مستبعدة)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">حالة اعتماد المختص:</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
                >
                  <option value="all">كافة الحالات</option>
                  <option value="pending_human_expert">بانتظار مراجعة الخبير</option>
                  <option value="approved">معتمد رسمياً</option>
                  <option value="needs_correction">يحتاج تعديلاً وتدقيقاً</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">فئة التلف المرصودة:</label>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
                >
                  <option value="all">كافة الفئات (All Classes)</option>
                  <option value="sound_surface">0 - أسطح سليمة (sound_surface)</option>
                  <option value="crack">1 - شروخ وتصدعات (crack)</option>
                  <option value="surface_coating_deterioration">2 - تدهور قشرة اللياسة (surface_coating)</option>
                  <option value="erosion_and_material_loss">3 - نحر وفقدان مادي (erosion)</option>
                  <option value="moisture_indicator">4 - مؤشر رطوبة بصري (moisture)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">الموقع الجغرافي / الحي التراثي:</label>
                <select
                  value={filterDistrict}
                  onChange={(e) => setFilterDistrict(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200"
                >
                  <option value="all">كافة المواقع الجغرافية</option>
                  <option value="الطريف">حي الطريف التاريخي - الدرعية</option>
                  <option value="سدوس">بلدة سدوس التاريخية</option>
                  <option value="أشيقر">قرية أشيقر التراثية</option>
                  <option value="المصمك">حي الديرة - قلعة المصمك</option>
                  <option value="المربع">حي المربع التاريخي</option>
                  <option value="الدرعية">الدرعية القديمة وبساتين وادي حنيفة</option>
                </select>
              </div>
            </div>

            {/* Thumbnail Scroll List */}
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredImages.map((img) => {
                const isSelected = selectedImage?.image_id === img.image_id;
                const hasDubious = img.polygons.some(p => p.annotation_status?.includes('flagged'));
                return (
                  <button
                    key={img.image_id}
                    onClick={() => selectImage(img)}
                    className={`w-full text-right p-3 rounded-xl border transition-all flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/50 text-white shadow-lg shadow-amber-500/5'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-amber-400/90">{img.image_id}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-mono uppercase ${
                        img.split_assignment === 'train' ? 'bg-blue-500/20 text-blue-400' :
                        img.split_assignment === 'val' ? 'bg-purple-500/20 text-purple-400' :
                        img.split_assignment === 'test' ? 'bg-emerald-500/20 text-emerald-400' :
                        'bg-slate-700/50 text-slate-300 border border-slate-600/40'
                      }`}>
                        {img.split_assignment === 'archive_documentation_only' ? 'ARCHIVE ONLY' : img.split_assignment}
                      </span>
                    </div>

                    <div className="text-xs font-medium truncate text-slate-200">{img.building_name}</div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                      <span>الأقنعة: {img.polygons.length}</span>
                      {hasDubious && (
                        <span className="text-[10px] text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> مشكوك فيه
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Column: High-Res Interactive Canvas & Overlay Inspector (6 Cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            {selectedImage ? (
              <>
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="font-bold text-white text-base flex items-center gap-2">
                      <span>{selectedImage.building_name}</span>
                      <span className="text-xs text-slate-400 font-mono">({selectedImage.image_id})</span>
                    </h2>
                    <p className="text-xs text-slate-400">{selectedImage.location_district} • دقة: {selectedImage.resolution_width} × {selectedImage.resolution_height} px</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleAllOverlays(false)}
                      className="px-2 py-1 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 text-xs flex items-center gap-1"
                      title="عرض الصورة الأصلية مجردة (إخفاء الأقنعة)"
                    >
                      <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      <span>صورة أصلية</span>
                    </button>
                    <button
                      onClick={() => toggleAllOverlays(true)}
                      className="px-2 py-1 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 text-xs flex items-center gap-1"
                      title="إظهار كافة طبقات الأقنعة"
                    >
                      <Layers className="w-3.5 h-3.5 text-amber-400" />
                      <span>كل الأقنعة</span>
                    </button>
                    <div className="h-4 w-px bg-slate-800 mx-1" />
                    <button
                      onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 2.5))}
                      className="p-1.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700"
                      title="تكبير"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.75))}
                      className="p-1.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700"
                      title="تصغير"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setZoomLevel(1)}
                      className="p-1.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700"
                      title="إعادة ضبط الحجم"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Canvas Container with Polygon Overlay */}
                <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-black flex items-center justify-center min-h-[460px] max-h-[580px]">
                  <div
                    className="relative transition-transform duration-150 inline-block"
                    style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                  >
                    <img
                      src={`/dataset_images/${selectedImage.filename}`}
                      alt={selectedImage.building_name}
                      className="max-w-full max-h-[540px] object-contain block select-none pointer-events-none"
                    />

                    {/* SVG Polygons Overlay */}
                    <svg
                      className="absolute inset-0 w-full h-full pointer-events-auto"
                      viewBox="0 0 1000 1000"
                      preserveAspectRatio="none"
                    >
                      {selectedImage.polygons.map((poly) => {
                        const isVis = visiblePolygons[poly.polygon_id] ?? true;
                        if (!isVis) return null;
                        const isPolySelected = selectedPolygon?.polygon_id === poly.polygon_id;
                        const colorInfo = CLASS_COLORS[poly.class_name] || { stroke: '#CBD5E1', fill: 'rgba(203, 213, 225, 0.2)' };
                        const pointsStr = poly.points_normalized
                          .map(([nx, ny]) => `${nx * 1000},${ny * 1000}`)
                          .join(' ');

                        return (
                          <g key={poly.polygon_id} onClick={() => selectPolygon(poly)} className="cursor-pointer">
                            <polygon
                              data-testid="canvas-polygon"
                              points={pointsStr}
                              stroke={isPolySelected ? '#FFFFFF' : colorInfo.stroke}
                              strokeWidth={isPolySelected ? '4' : '2.5'}
                              strokeDasharray={poly.annotation_status?.includes('flagged') ? '6,4' : undefined}
                              fill={colorInfo.fill}
                              className="transition-all hover:opacity-90"
                            />
                            {poly.points_normalized.length > 0 && (
                              <circle
                                cx={poly.points_normalized[0][0] * 1000}
                                cy={poly.points_normalized[0][1] * 1000}
                                r={isPolySelected ? 6 : 4}
                                fill={colorInfo.stroke}
                                stroke="#FFF"
                                strokeWidth="1.5"
                              />
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* Layers Controls */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-amber-400" />
                      طبقات الأقنعة المسجلة في هذه العينة:
                    </span>
                    <span className="text-[11px] text-slate-400">انقر على القناع لتحديده وتدقيقه</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedImage.polygons.map((poly) => {
                      const isVis = visiblePolygons[poly.polygon_id] ?? true;
                      const isSelected = selectedPolygon?.polygon_id === poly.polygon_id;
                      const colorInfo = CLASS_COLORS[poly.class_name] || { stroke: '#CBD5E1', fill: '#CBD5E1', nameAr: poly.class_name };
                      const isFlagged = poly.annotation_status?.includes('flagged');

                      return (
                        <div
                          key={poly.polygon_id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                            isSelected
                              ? 'bg-slate-800 border-amber-500/80 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 overflow-hidden cursor-pointer" onClick={() => selectPolygon(poly)}>
                            <span
                              className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: colorInfo.stroke }}
                            />
                            <div className="truncate">
                              <div className="font-mono text-[11px] font-bold truncate text-slate-200">{poly.polygon_id}</div>
                              <div className="text-[11px] text-slate-400 truncate">{colorInfo.nameAr}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {isFlagged && (
                              <span title="قناع مشكوك فيه يتطلب تدقيقاً" className="p-1 bg-amber-500/20 text-amber-400 rounded">
                                <AlertTriangle className="w-3.5 h-3.5" />
                              </span>
                            )}
                            <button
                              onClick={() => togglePolygonVis(poly.polygon_id)}
                              className="p-1 text-slate-400 hover:text-slate-100 rounded"
                            >
                              {isVis ? <Eye className="w-4 h-4 text-emerald-400" /> : <EyeOff className="w-4 h-4 text-slate-600" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Provenance Card */}
                <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">المصدر والملكية:</span>
                    <a
                      href={selectedImage.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-400 hover:underline flex items-center gap-1 text-[11px]"
                    >
                      فتح رابط المصدر الأصلي <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="text-slate-300 font-mono text-[11px]">{selectedImage.source_origin}</div>
                  <div className="text-slate-400 flex items-center gap-2 pt-1 border-t border-slate-800/80">
                    <span>الترخيص:</span>
                    <span className="text-emerald-400 font-mono bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 text-[10px]">
                      {selectedImage.license_type}
                    </span>
                    <span className="text-slate-500 text-[10px]">تاريخ الالتقاط: {selectedImage.date_captured_or_acquired}</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-20 text-slate-500">اختر صورة لبدء المراجعة الفنية</div>
            )}
          </div>
        </div>

        {/* Right Column: Specialist Decision Panel & Polygon Editor (3 Cols) */}
        <div className="lg:col-span-3 space-y-4">
          {/* Reviewer Identity Card (Server-bound, Read-only) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-amber-400" />
                هوية المراجع الرسمية (Server Authenticated):
              </span>
            </div>
            {currentUser ? (
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs font-bold text-white">{currentUser.full_name}</div>
                <div className="text-[11px] font-mono text-amber-400">{currentUser.username} ({currentUser.role})</div>
                <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/60">
                  مستخرجة ومحققة تلقائياً من توقيع JWT
                </div>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-slate-950 border border-red-900/40 text-xs text-red-400">
                غير مسجل الدخول. يرجى الدخول لاتخاذ قرارات الاعتماد.
              </div>
            )}
          </div>

          {/* Polygon Decision Panel */}
          {selectedPolygon && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
              <div className="border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-amber-400 block font-mono">{selectedPolygon.polygon_id}</span>
                <span className="text-sm font-semibold text-white">قرار المختص للقناع المحدد</span>
              </div>

              {/* Class Selector */}
              <div className="space-y-1 text-xs">
                <label className="text-slate-400 block">فئة التلف المصنفة (Class):</label>
                <select
                  disabled={!canReview}
                  value={polyClassId}
                  onChange={(e) => setPolyClassId(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 disabled:opacity-50"
                >
                  <option value={0}>0 - سطح سليم (sound_surface)</option>
                  <option value={1}>1 - شروخ وتصدعات (crack)</option>
                  <option value={2}>2 - تدهور قشرة اللياسة (surface_coating_deterioration)</option>
                  <option value={3}>3 - نحر وتآكل وفقد مادي (erosion_and_material_loss)</option>
                  <option value={4}>4 - مؤشر بصري للرطوبة (moisture_indicator)</option>
                </select>
              </div>

              {/* Decision Radio Grid */}
              <div className="space-y-1.5 text-xs">
                <label className="text-slate-400 block">القرار الفني الهندسي:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canReview}
                    onClick={() => setPolyDecision('approved')}
                    className={`p-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      polyDecision === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> اعتماد
                  </button>

                  <button
                    type="button"
                    disabled={!canReview}
                    onClick={() => setPolyDecision('needs_correction')}
                    className={`p-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      polyDecision === 'needs_correction'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> يحتاج تعديل
                  </button>

                  <button
                    type="button"
                    disabled={!canReview}
                    onClick={() => setPolyDecision('uncertain')}
                    className={`p-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      polyDecision === 'uncertain'
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" /> غير مؤكد
                  </button>

                  <button
                    type="button"
                    disabled={!canReview}
                    onClick={() => setPolyDecision('rejected')}
                    className={`p-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      polyDecision === 'rejected'
                        ? 'bg-red-500/20 text-red-300 border-red-500'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" /> رفض واستبعاد
                  </button>
                </div>
              </div>

              {/* Justification & Notes */}
              <div className="space-y-1 text-xs">
                <label className="text-slate-400 block">المبرر الهندسي وتوجيهات الترميم:</label>
                <textarea
                  rows={3}
                  disabled={!canReview}
                  value={polyNotes}
                  onChange={(e) => setPolyNotes(e.target.value)}
                  placeholder="سجل ملاحظة التدقيق الفني..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 disabled:opacity-50"
                />
              </div>

              {/* Version History Preview */}
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 text-[11px] space-y-1">
                <div className="text-slate-400 flex items-center justify-between">
                  <span>إصدار القناع:</span>
                  <span className="font-mono text-amber-400">v{selectedPolygon.version || 1}</span>
                </div>
                <div className="text-slate-500">
                  السجل: {selectedPolygon.history?.length || 0} تعديلات سابقة مسجلة
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !canReview}
                onClick={handlePolygonReviewSubmit}
                className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 transition-all"
              >
                <Save className="w-4 h-4" />
                حفظ مراجعة القناع
              </button>
            </div>
          )}

          {/* Independent Image Review Card */}
          {selectedImage && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-slate-300">مراجعة أصل الصورة وتوثيق المعلم</span>
                <p className="text-[11px] text-slate-500">اعتماد مستقل للصورة بمعزل عن أقنعتها</p>
              </div>

              <div className="space-y-1 text-xs">
                <label className="text-slate-400 block">حالة الصورة:</label>
                <select
                  disabled={!canReview}
                  value={imgDecision}
                  onChange={(e) => setImgDecision(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 disabled:opacity-50"
                >
                  <option value="pending_human_expert">قيد المراجعة</option>
                  <option value="approved">معتمدة ومطابقة للمعلم التراثي</option>
                  <option value="needs_review">تحتاج توثيقاً إضافياً</option>
                  <option value="rejected">مستبعدة (عدم ملاءمة أو ترخيص)</option>
                </select>
              </div>

              <div className="space-y-1 text-xs">
                <label className="text-slate-400 block">ملاحظات التوثيق المكاني والحقوقي:</label>
                <textarea
                  rows={2}
                  disabled={!canReview}
                  value={imgNotes}
                  onChange={(e) => setImgNotes(e.target.value)}
                  placeholder="ملاحظات حول صحة المعلم والترخيص..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 disabled:opacity-50"
                />
              </div>

              <button
                type="button"
                disabled={submitting || !canReview}
                onClick={handleImageReviewSubmit}
                className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
                حفظ اعتماد الصورة
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
