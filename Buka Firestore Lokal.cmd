@echo off
setlocal
cd /d "%~dp0"
set "SNAPSHOT=applications\backend\.data\firestore-export"
if exist "%SNAPSHOT%\firebase-export-metadata.json" (
  call firebase.cmd emulators:start --only firestore --project demo-ai-office --import "%SNAPSHOT%" --export-on-exit "%SNAPSHOT%"
) else (
  call firebase.cmd emulators:start --only firestore --project demo-ai-office --export-on-exit "%SNAPSHOT%"
)
