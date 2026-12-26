@echo off
title DriveNow - reset demo data
cd /d "%~dp0server"
echo This deletes all DriveNow data and restores the demo data.
pause
call npm run db:setup
pause
