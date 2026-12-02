@echo off
chcp 65001 >nul
title NAJDIYAH v8 - منصة نجدية الموحدة | التوأم الرقمي ثلاثي الأبعاد
echo ======================================================================
echo   منظومة نَجْدِيّة الذكية - NAJDIYAH v8 ^| تشغيل المنصة بالكامل برابط موحد
echo   حي الطريف التاريخي، الدرعية - التراث العالمي (UNESCO #1329)
echo ======================================================================
echo.

cd /d "%~dp0"

echo [1/3] جاري تشغيل محرك التحليل والوكلاء الستة (Backend - FastAPI)...
start "NAJDIYAH Backend" /b cmd /c "cd /d "%~dp0backend" && set PYTHONPATH=%~dp0backend && python run.py"

echo [2/3] جاري تشغيل الواجهة والتوأم الرقمي ثلاثي الأبعاد (Frontend - Next.js)...
start "NAJDIYAH Frontend" /b cmd /c "cd /d "%~dp0frontend" && npm run dev"

echo [3/3] جاري فتح المنصة على الرابط الموحد...
timeout /t 5 /nobreak >nul
start http://localhost:3000

echo.
echo ======================================================================
echo   المنصة تعمل الآن بالكامل على الرابط الموحد:
echo   http://localhost:3000
echo.
echo   الروابط المتاحة عبر الرابط الموحد:
echo   - لوحة التحكم والواجهة:               http://localhost:3000
echo   - استوديو التوأم الرقمي ثلاثي الأبعاد: http://localhost:3000/digital-twin
echo   - تحليل التلف وخريطة التلف المدمجة:   http://localhost:3000/analysis
echo   - توثيق الـ API (Swagger UI):          http://localhost:3000/docs
echo   - حالة النظام (Health Check):          http://localhost:3000/health
echo ======================================================================
pause
