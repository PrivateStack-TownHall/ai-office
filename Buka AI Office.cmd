@echo off
setlocal
cd /d "%~dp0"
if not exist "applications\frontend\public\AI-Office.html" (
  call node "%~dp0applications\frontend\build.cjs"
)
findstr /x /c:"AI_OFFICE_FIREBASE_PROJECT=demo-ai-office" "applications\backend\.env" >nul 2>nul
if not errorlevel 1 (
  powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8187 -State Listen -ErrorAction SilentlyContinue) {exit 0}; exit 1"
  if errorlevel 1 start "AI Office - Firestore" /min "%ComSpec%" /d /c call ".\Buka Firestore Lokal.cmd"
)
start "" /min node "%~dp0applications\backend\src\office-server.cjs"
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:42817/
