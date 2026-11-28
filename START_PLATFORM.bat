@echo off
chcp 65001 >nul
title NAJDIYAH 8 - Start All Services
color 0A

echo ======================================================================
echo   منظومة نَجْدِيّة الذكية - NAJDIYAH 8 | تشغيل المنصة بالكامل
echo   At-Turaif District, Diriyah - UNESCO World Heritage #1329
echo ======================================================================
echo.

cd /d "%~dp0"

:: 1. Start Backend in separate window
echo [1/2] تشغيل خادم الذكاء الاصطناعي (Backend - FastAPI) على المنفذ 8000...
start "NAJDIYAH Backend (Port 8000)" cmd /k "cd /d "%~dp0backend" && set PYTHONPATH=%~dp0 && python run.py"

:: 2. Start Frontend in separate window
echo [2/2] تشغيل الواجهة التفاعلية (Frontend - Next.js) على المنفذ 3000...
start "NAJDIYAH Frontend (Port 3000)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ======================================================================
echo   جاري تشغيل الخدمات في الخلفية:
echo   - Backend:  http://127.0.0.1:8000 (API & Docs: /docs)
echo   - Frontend: http://localhost:3000
echo ======================================================================
timeout /t 5 /nobreak >nul
start http://localhost:3000
