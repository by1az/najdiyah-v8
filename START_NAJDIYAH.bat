@echo off
chcp 65001 >nul
title NAJDIYAH Platform Launcher - UNESCO At-Turaif #1329
color 0A

echo ======================================================================
echo    منظومة نَجْدِيّة للتشخيص والترميم الذكي للمباني الطينية
echo    NAJDIYAH | Institutional AI Earthen Heritage Conservation
echo    UNESCO World Heritage Site #1329 - At-Turaif District, Diriyah
echo ======================================================================
echo.

:: 1. التحقق من بيئة بايثون
echo [1/5] جاري التحقق من بيئة بايثون (Python 3.12)...
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [خطأ] لم يتم العثور على بايثون في متغيرات النظام PATH!
    echo يرجى التأكد من تثبيت Python 3.12 وإضافته إلى PATH.
    echo.
    pause
    exit /b 1
)
python --version
echo [تم] بايثون متوفر ويعمل بنجاح.
echo.

:: 2. التحقق من بيئة Node.js / npm
echo [2/5] جاري التحقق من بيئة Node.js و npm...
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [خطأ] لم يتم العثور على npm أو Node.js في النظام!
    echo يرجى التأكد من تثبيت Node.js v18+ وإضافته إلى PATH.
    echo.
    pause
    exit /b 1
)
echo [تم] Node.js و npm متوفران.
echo.

:: 3. التحقق من المجلدات ونماذج الرؤية الحاسوبية
echo [3/5] جاري التحقق من مجلدات التخزين ونماذج الرؤية الحاسوبية...
if not exist "%~dp0backend\storage\uploads" mkdir "%~dp0backend\storage\uploads"
if not exist "%~dp0backend\storage\processed" mkdir "%~dp0backend\storage\processed"
if not exist "%~dp0backend\storage\reports" mkdir "%~dp0backend\storage\reports"

if exist "%~dp0backend\models\yolov8n-seg.pt" (
    echo [تم] نموذج التعلم العميق YOLOv8-Seg متوفر محلياً.
) else (
    echo [تنبيه] نموذج yolov8n-seg.pt غير موجود؛ سيعتمد النظام على خوارزميات الرؤية الحاسوبية المتقدمة لـ OpenCV.
)
echo [تم] مجلدات التخزين وقاعدة البيانات جاهزة محلياً.
echo.

:: 4. تشغيل خادم بايثون (FastAPI Backend)
echo [4/5] جاري تشغيل محرك الذكاء الاصطناعي (Backend) على المنفذ 8000...
start "NAJDIYAH Backend (Port 8000)" cmd /k "cd /d \"%~dp0backend\" && title NAJDIYAH Backend (Port 8000) && python run.py"

:: انتظار استجابة الخادم
echo [..] جاري التحقق من جاهزية محرك التشخيص (انتظار Health Check)...
powershell -NoProfile -Command "$ready = $false; for ($i=0; $i -lt 30; $i++) { try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/health' -TimeoutSec 2; if ($r.status -eq 'healthy') { $ready = $true; break } } catch {} Start-Sleep -Seconds 1 }; if (-not $ready) { exit 1 }"
if %errorlevel% neq 0 (
    echo.
    echo [خطأ حرج] تعذر تشغيل خادم بايثون بعد 30 ثانية!
    echo يرجى فحص نافذة 'NAJDIYAH Backend' المفتوحة لمعرفة سبب الخطأ.
    echo.
    pause
    exit /b 1
)
echo [تم] خادم الذكاء الاصطناعي جاهز ويعمل بنجاح (http://127.0.0.1:8000).
echo.

:: 5. تشغيل الواجهة التفاعلية (Frontend)
echo [5/5] جاري تشغيل الواجهة التفاعلية (Frontend Next.js)...
start "NAJDIYAH Frontend (Port 3000)" cmd /k "cd /d \"%~dp0frontend\" && title NAJDIYAH Frontend (Port 3000) && npm run dev"

echo [..] جاري انتظار إقلاع الواجهة على المنفذ 3000...
powershell -NoProfile -Command "$ready = $false; for ($i=0; $i -lt 35; $i++) { try { $client = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 3000); if ($client.Connected) { $client.Close(); $ready = $true; break } } catch {} Start-Sleep -Seconds 1 }; if (-not $ready) { exit 1 }"
if %errorlevel% neq 0 (
    echo [تنبيه] الواجهة قيد الإقلاع؛ جاري فتح المتصفح مباشرة...
) else (
    echo [تم] الواجهة التفاعلية جاهزة تماماً (http://localhost:3000).
)
echo.

:: 6. فتح المتصفح تلقائياً
echo ======================================================================
echo    تم تشغيل منظومة نَجْدِيّة بالكامل بنجاح على Windows 11!
echo ======================================================================
echo.
echo    [رابط الواجهة]:        http://localhost:3000
echo    [محرك الذكاء الاصطناعي]: http://localhost:8000/docs
echo    [حساب أخصائي الترميم]:  specialist_bayader
echo    [كلمة المرور]:          Password123!
echo.
echo    جاري فتح المنصة في متصفحك الافتراضي...
echo ======================================================================
start http://localhost:3000

echo.
echo اضغط أي مفتاح لإيقاف تشغيل المنصة وإغلاق الخوادم...
pause >nul

echo [..] جاري إيقاف الخوادم بأمان...
taskkill /FI "WINDOWTITLE eq NAJDIYAH Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq NAJDIYAH Frontend*" /T /F >nul 2>&1
echo [تم] تم إيقاف جميع الخوادم بنجاح.

