@echo off
REM SATYAM GAMING ZONE - Quick Setup Script (Windows)

color 0A
title SATYAM GAMING ZONE - Setup

echo.
echo ========================================
echo  SATYAM GAMING ZONE - Setup Script
echo ========================================
echo.

REM Check if Node.js is installed
node -v >nul 2>&1
if errorlevel 1 (
    echo [X] Node.js is not installed!
    echo     Download from: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo [OK] Node.js version:
node -v

echo [OK] npm version:
npm -v
echo.

REM Install dependencies
echo [..] Installing dependencies...
call npm install

if errorlevel 1 (
    echo [X] Failed to install dependencies
    echo.
    pause
    exit /b 1
)

echo [OK] Dependencies installed!
echo.

REM Check if installation succeeded
if not exist node_modules (
    echo [X] Installation failed
    echo.
    pause
    exit /b 1
)

echo ========================================
echo  Setup Complete!
echo ========================================
echo.
echo Next steps:
echo.
echo 1. Run development server:
echo    npm run dev
echo.
echo 2. Open browser:
echo    http://localhost:3000
echo.
echo 3. To build for production:
echo    npm run build
echo    npm start
echo.
echo Happy gaming! [RUN]
echo.
pause
