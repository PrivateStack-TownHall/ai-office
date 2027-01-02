@echo off
setlocal
for %%I in ("%~dp0..\..\..") do set "AI_OFFICE_ROOT=%%~fI"
pushd "%AI_OFFICE_ROOT%\applications\backend"
set "SNAPSHOT=.data\firestore-export"
if exist "%SNAPSHOT%\firebase-export-metadata.json" (
  call firebase.cmd emulators:start --only firestore --project demo-ai-office --import "%SNAPSHOT%" --export-on-exit "%SNAPSHOT%"
) else (
  call firebase.cmd emulators:start --only firestore --project demo-ai-office --export-on-exit "%SNAPSHOT%"
)
popd
