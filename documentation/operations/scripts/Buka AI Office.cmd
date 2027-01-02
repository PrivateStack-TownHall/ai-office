@echo off
setlocal
for %%I in ("%~dp0..\..\..") do set "AI_OFFICE_ROOT=%%~fI"
cd /d "%AI_OFFICE_ROOT%"
if not exist "applications\frontend\dist\index.html" call npm run build
findstr /x /c:"AI_OFFICE_FIREBASE_PROJECT=demo-ai-office" "applications\backend\.env" >nul 2>nul
if not errorlevel 1 (
  powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8187 -State Listen -ErrorAction SilentlyContinue) {exit 0}; exit 1"
  if errorlevel 1 start "AI Office - Firestore" /min "%ComSpec%" /d /c call "%AI_OFFICE_ROOT%\Buka Firestore Lokal.cmd"
)
start "" /min node "%AI_OFFICE_ROOT%\applications\backend\src\office-server.cjs"
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:42817/
