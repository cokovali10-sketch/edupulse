@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === EduPulse Launcher ===
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install Node.js 22+ from https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)
if not exist ".next" (
  echo Building EduPulse...
  call npm run build
)
start "" http://localhost:3000
echo Starting EduPulse on http://localhost:3000 ...
call npm start
pause
