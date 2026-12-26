@echo off
title DriveNow - KEEP THIS WINDOW OPEN
cd /d "%~dp0"
if not exist "setup-logs" mkdir setup-logs

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist "server\node_modules\express" (
  echo Installing server packages... ^(this can take a minute^)
  pushd server
  call npm install --no-fund --no-audit > "..\setup-logs\server-install.log" 2>&1
  popd
  if not exist "server\node_modules\express" (
    echo Server package installation FAILED. Details: setup-logs\server-install.log
    type "setup-logs\server-install.log"
    pause
    exit /b 1
  )
)

if not exist "server\.env" (
  pushd server
  node db\configure.js
  if errorlevel 1 (
    popd
    echo Setup stopped. Run start-drivenow.bat again when ready.
    pause
    exit /b 1
  )
  call npm run db:setup > "..\setup-logs\db-setup.log" 2>&1
  if errorlevel 1 (
    del .env
    popd
    type "setup-logs\db-setup.log"
    echo Database setup failed. Run this file again.
    pause
    exit /b 1
  )
  popd
)

echo.
echo ==========================================================
echo   DriveNow is starting at  http://localhost:4000
echo   Admin:    admin@drivenow.com / Admin1234
echo   Customer: ahmet@example.com  / Demo1234
echo   KEEP THIS WINDOW OPEN. Close it to stop DriveNow.
echo ==========================================================
echo.
start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:4000"
cd server
node src\server.js
echo.
echo DriveNow stopped.
pause
