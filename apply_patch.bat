@echo off
title Antigravity Localizer
echo ========================================================
echo       Antigravity Localization Patch Installer
echo ========================================================
echo.
echo Stopping Antigravity processes...
taskkill /f /im Antigravity.exe >nul 2>&1
taskkill /f /im language_server.exe >nul 2>&1
timeout /t 2 /nobreak >nul

set "TARGET=C:\Users\ygh\AppData\Local\Programs\antigravity\resources\app.asar"
set "BACKUP=C:\Users\ygh\AppData\Local\Programs\antigravity\resources\app.asar.bak"
set "PATCHED=%~dp0antigravity-localizer\app.asar.patched"

if not exist "%PATCHED%" set "PATCHED=%~dp0app.asar.patched"

if not exist "%PATCHED%" (
    echo [ERROR] Cannot find app.asar.patched!
    echo Please make sure app.asar.patched exists.
    pause
    exit /b 1
)

if not exist "%BACKUP%" (
    echo Creating backup: app.asar.bak ...
    copy /y "%TARGET%" "%BACKUP%" >nul
)

echo Replacing app.asar with localized version...
set RETRY=0
:RETRY_LOOP
copy /y "%PATCHED%" "%TARGET%" >nul 2>&1
if %errorlevel% equ 0 goto SUCCESS

set /a RETRY+=1
if %RETRY% leq 5 (
    echo File in use, retrying in 1s (%RETRY%/5)...
    timeout /t 1 /nobreak >nul
    goto RETRY_LOOP
)

echo.
echo [ERROR] Failed to replace app.asar.
echo Please close Antigravity completely and run this script again.
pause
exit /b 1

:SUCCESS
echo.
echo ========================================================
echo  [SUCCESS] Antigravity localization patch applied!
echo  You can now start Antigravity to enjoy the UI!
echo ========================================================
echo.
pause
