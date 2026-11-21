@echo off
chcp 65001 >nul
title NAJDIYAH v5 - منصة نجدية الموحدة
echo ========================================================
echo   NAJDIYAH v5 ^| منصة نجدية لحفظ التراث العمراني
echo   تشغيل المنصة بالكامل برابط موحد
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] جاري تشغيل محرك التحليل والوكلاء الستة (Backend)...
start /b cmd /c "cd /d "%~dp0backend" && set PYTHONPATH=%~dp0backend && python run.py"

echo [2/3] جاري تشغيل الواجهة الموحدة والثيم التراثي (Frontend)...
start /b cmd /c "cd /d "%~dp0frontend" && npm run dev"

echo [3/3] فتح المنصة في المتصفح...
timeout /t 3 /nobreak >nul
start http://localhost:3000

echo.
echo ========================================================
echo   المنصة تعمل الآن بالكامل على الرابط الموحد:
echo   http://localhost:3000
echo ========================================================
pause
