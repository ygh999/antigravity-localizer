@echo off
setlocal EnableExtensions
title Antigravity Localizer - One-Click Installer

echo ========================================================
echo       Antigravity Localization Patch Installer
echo ========================================================
echo.

rem 1. Locate project root (supports running from repo root or antigravity-localizer/)
set "PROJECT_DIR="
if exist "%~dp0src\cli.js" set "PROJECT_DIR=%~dp0"
if not defined PROJECT_DIR if exist "%~dp0antigravity-localizer\src\cli.js" set "PROJECT_DIR=%~dp0antigravity-localizer\"

set "PATCHED="
if defined PROJECT_DIR if exist "%PROJECT_DIR%app.asar.patched" set "PATCHED=%PROJECT_DIR%app.asar.patched"
if not defined PATCHED if exist "%~dp0app.asar.patched" set "PATCHED=%~dp0app.asar.patched"
if not defined PATCHED if exist "%~dp0antigravity-localizer\app.asar.patched" set "PATCHED=%~dp0antigravity-localizer\app.asar.patched"

rem 2. Dynamically locate the current user's Antigravity app.asar
set "TARGET="
if "%~1"=="" goto DETECT_TARGET
if exist "%~1\resources\app.asar" set "TARGET=%~1\resources\app.asar"
if not defined TARGET if exist "%~1\app.asar" set "TARGET=%~1\app.asar"
if not defined TARGET if exist "%~1" set "TARGET=%~1"

:DETECT_TARGET
if not defined TARGET if exist "%LOCALAPPDATA%\Programs\antigravity\resources\app.asar" set "TARGET=%LOCALAPPDATA%\Programs\antigravity\resources\app.asar"
if not defined TARGET if exist "%LOCALAPPDATA%\Programs\Antigravity\resources\app.asar" set "TARGET=%LOCALAPPDATA%\Programs\Antigravity\resources\app.asar"
if not defined TARGET if exist "%USERPROFILE%\AppData\Local\Programs\antigravity\resources\app.asar" set "TARGET=%USERPROFILE%\AppData\Local\Programs\antigravity\resources\app.asar"
if not defined TARGET if exist "%LOCALAPPDATA%\antigravity\resources\app.asar" set "TARGET=%LOCALAPPDATA%\antigravity\resources\app.asar"
if not defined TARGET if exist "%ProgramFiles%\Antigravity\resources\app.asar" set "TARGET=%ProgramFiles%\Antigravity\resources\app.asar"
if not defined TARGET if exist "%ProgramFiles(x86)%\Antigravity\resources\app.asar" set "TARGET=%ProgramFiles(x86)%\Antigravity\resources\app.asar"

if defined TARGET goto TARGET_FOUND

echo [WARN] Could not auto-detect Antigravity installation in standard paths.
echo        Expected default: %LOCALAPPDATA%\Programs\antigravity\resources\app.asar
echo.
set /p "TARGET=Please paste path to Antigravity app.asar (or press Enter to exit): "

:TARGET_FOUND
if not defined TARGET (
    echo [ERROR] No target app.asar path provided.
    pause
    exit /b 1
)

set "TARGET=%TARGET:"=%"

if not exist "%TARGET%" (
    echo [ERROR] Target file not found: "%TARGET%"
    pause
    exit /b 1
)

for %%I in ("%TARGET%") do set "RESOURCES_DIR=%%~dpI"
set "BACKUP=%RESOURCES_DIR%app.asar.bak"

echo [INFO] Target app.asar : "%TARGET%"
echo [INFO] Backup location : "%BACKUP%"
echo.

rem 3. Stop running Antigravity processes to unlock app.asar
echo Stopping Antigravity processes...
taskkill /f /im Antigravity.exe >nul 2>&1
taskkill /f /im antigravity.exe >nul 2>&1
taskkill /f /im language_server.exe >nul 2>&1
timeout /t 2 /nobreak >nul

rem 4. Smart Build & Upgrade via Node.js if source project is available
if not defined PROJECT_DIR goto FALLBACK_COPY

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [WARN] Node.js not found in PATH. Looking for prebuilt app.asar.patched...
    goto FALLBACK_COPY
)

pushd "%PROJECT_DIR%"

if exist "node_modules\@electron\asar" goto RUN_UPGRADE
echo [INFO] First-time setup: installing dependencies via npm...
call npm install --no-audit --no-fund
if %errorlevel% neq 0 (
    echo [WARN] npm install failed. Checking for prebuilt app.asar.patched...
    popd
    goto FALLBACK_COPY
)

:RUN_UPGRADE
echo [INFO] Running auto-upgrade and patch builder...
echo.
node src\cli.js upgrade --asar "%TARGET%"
set "CLI_EXIT=%errorlevel%"
if exist "%PROJECT_DIR%app.asar.patched" set "PATCHED=%PROJECT_DIR%app.asar.patched"
popd

if %CLI_EXIT% equ 0 goto SUCCESS
if %CLI_EXIT% equ 2 (
    echo.
    echo [INFO] Retrying file replacement via batch installer...
    goto COPY_PATCHED
)

echo.
echo [ERROR] Patch builder failed with exit code %CLI_EXIT%.
pause
exit /b %CLI_EXIT%

:FALLBACK_COPY
if not defined PATCHED (
    echo.
    echo [ERROR] Cannot find app.asar.patched and Node.js is not available to build it!
    echo.
    echo To use one-click build and auto-update, please install Node.js 18+:
    echo   https://nodejs.org/
    echo Then double-click apply_patch.bat again.
    echo.
    pause
    exit /b 1
)

:COPY_PATCHED
if not exist "%BACKUP%" (
    echo Creating backup: "%BACKUP%" ...
    copy /y "%TARGET%" "%BACKUP%" >nul
)

echo Replacing app.asar with localized version...
set "RETRY=0"
:RETRY_LOOP
copy /y "%PATCHED%" "%TARGET%" >nul 2>&1
if %errorlevel% equ 0 goto SUCCESS

set /a RETRY+=1
if %RETRY% leq 6 (
    echo File locked by running process, retrying ^(%RETRY%/6^)...
    taskkill /f /im Antigravity.exe >nul 2>&1
    taskkill /f /im antigravity.exe >nul 2>&1
    taskkill /f /im language_server.exe >nul 2>&1
    timeout /t 1 /nobreak >nul
    goto RETRY_LOOP
)

echo.
echo [ERROR] Failed to replace app.asar because the file is still in use.
echo Please close Antigravity completely in Task Manager and run this script again.
pause
exit /b 1

:SUCCESS
echo.
echo ========================================================
echo  [SUCCESS] Antigravity localization patch applied!
echo  You can now start Antigravity to enjoy the Chinese UI!
echo ========================================================
echo.
pause
exit /b 0
