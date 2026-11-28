@echo off
chcp 65001 >nul
title NAJDIYAH 8 - Stop All Services
color 0C

echo ======================================================================
echo   منظومة نَجْدِيّة الذكية - NAJDIYAH 8 | إيقاف جميع الخدمات بأمان
echo ======================================================================
echo.

echo [1/2] إيقاف خادم FastAPI (Port 8000)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo [2/2] إيقاف خادم Next.js (Port 3000)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo.
echo [تم] تم إيقاف جميع خدمات NAJDIYAH 8 بأمان.
timeout /t 2 /nobreak >nul
