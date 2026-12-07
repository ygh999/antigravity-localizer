param(
    [string]$AsarPath = ""
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "      Antigravity Localization Patch Installer" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Locate project directory
$projectDir = $null
if (Test-Path (Join-Path $PSScriptRoot "src\cli.js")) {
    $projectDir = $PSScriptRoot
} elseif (Test-Path (Join-Path $PSScriptRoot "antigravity-localizer\src\cli.js")) {
    $projectDir = Join-Path $PSScriptRoot "antigravity-localizer"
}

# 2. Dynamically locate current user's Antigravity app.asar
$localAppData = $env:LOCALAPPDATA
if (-not $localAppData) {
    $localAppData = [Environment]::GetFolderPath('LocalApplicationData')
}

$targetCandidates = @()
if ($AsarPath) {
    if (Test-Path (Join-Path $AsarPath "resources\app.asar")) {
        $targetCandidates += (Join-Path $AsarPath "resources\app.asar")
    } elseif (Test-Path (Join-Path $AsarPath "app.asar")) {
        $targetCandidates += (Join-Path $AsarPath "app.asar")
    } else {
        $targetCandidates += $AsarPath
    }
}

$targetCandidates += @(
    (Join-Path $localAppData "Programs\antigravity\resources\app.asar"),
    (Join-Path $localAppData "Programs\Antigravity\resources\app.asar"),
    (Join-Path $localAppData "antigravity\resources\app.asar"),
    (Join-Path ${env:ProgramFiles} "Antigravity\resources\app.asar")
)
if (${env:ProgramFiles(x86)}) {
    $targetCandidates += (Join-Path ${env:ProgramFiles(x86)} "Antigravity\resources\app.asar")
}

$targetAsar = $null
foreach ($candidate in $targetCandidates) {
    if ($candidate -and (Test-Path $candidate)) {
        $targetAsar = $candidate
        break
    }
}

if (-not $targetAsar) {
    Write-Host "[WARN] Could not auto-detect Antigravity installation." -ForegroundColor Yellow
    $inputPath = Read-Host "Please enter full path to Antigravity app.asar"
    if ($inputPath) {
        $targetAsar = $inputPath.Trim('"')
    }
}

if (-not $targetAsar -or -not (Test-Path $targetAsar)) {
    Write-Host "[ERROR] Target app.asar not found: $targetAsar" -ForegroundColor Red
    Exit 1
}

$resourcesDir = Split-Path -Parent $targetAsar
$backupAsar = Join-Path $resourcesDir "app.asar.bak"

Write-Host "[INFO] Target app.asar : $targetAsar" -ForegroundColor Gray
Write-Host "[INFO] Backup location : $backupAsar" -ForegroundColor Gray
Write-Host ""

# 3. Stop running Antigravity processes
Write-Host "Stopping Antigravity processes..." -ForegroundColor Yellow
Stop-Process -Name "Antigravity" -Force -ErrorAction SilentlyContinue
Stop-Process -Name "antigravity" -Force -ErrorAction SilentlyContinue
Stop-Process -Name "language_server" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

# 4. Smart Build & Upgrade via Node.js if available
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($projectDir -and $nodeCmd) {
    Push-Location $projectDir
    try {
        if (-not (Test-Path "node_modules\@electron\asar")) {
            Write-Host "[INFO] Installing dependencies via npm..." -ForegroundColor Cyan
            npm install --no-audit --no-fund
        }

        Write-Host "[INFO] Running auto-upgrade and patch builder..." -ForegroundColor Cyan
        & node "src\cli.js" "upgrade" "--asar" $targetAsar
        $cliExit = $LASTEXITCODE
        if ($cliExit -eq 0) {
            Write-Host ""
            Write-Host "========================================================" -ForegroundColor Green
            Write-Host " [SUCCESS] Antigravity localization patch applied!" -ForegroundColor Green
            Write-Host " You can now start Antigravity to enjoy the localized UI!" -ForegroundColor Green
            Write-Host "========================================================" -ForegroundColor Green
            Exit 0
        } elseif ($cliExit -ne 2) {
            Write-Host "[ERROR] Patch builder failed with exit code $cliExit." -ForegroundColor Red
            Exit $cliExit
        }
    } finally {
        Pop-Location
    }
}

# 5. Fallback: copy prebuilt app.asar.patched
$patchedCandidates = @()
if ($projectDir) {
    $patchedCandidates += (Join-Path $projectDir "app.asar.patched")
}
$patchedCandidates += @(
    (Join-Path $PSScriptRoot "app.asar.patched"),
    (Join-Path $PSScriptRoot "antigravity-localizer\app.asar.patched")
)

$sourcePatched = $null
foreach ($path in $patchedCandidates) {
    if (Test-Path $path) {
        $sourcePatched = $path
        break
    }
}

if (-not $sourcePatched) {
    Write-Host "[ERROR] Cannot find app.asar.patched and Node.js is unavailable to build it." -ForegroundColor Red
    Write-Host "Please install Node.js 18+ (https://nodejs.org/) and run this script again." -ForegroundColor Yellow
    Exit 1
}

if (-not (Test-Path $backupAsar)) {
    Write-Host "Backing up original app.asar to app.asar.bak ..." -ForegroundColor Green
    Copy-Item -Path $targetAsar -Destination $backupAsar -Force
}

Write-Host "Replacing app.asar..." -ForegroundColor Green
$success = $false
for ($i = 1; $i -le 6; $i++) {
    try {
        Copy-Item -Path $sourcePatched -Destination $targetAsar -Force -ErrorAction Stop
        $success = $true
        break
    } catch {
        Write-Host "Waiting for file release (Attempt $i/6)..." -ForegroundColor Yellow
        Stop-Process -Name "Antigravity" -Force -ErrorAction SilentlyContinue
        Stop-Process -Name "language_server" -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 1
    }
}

if ($success) {
    $appliedItem = Get-Item $targetAsar
    Write-Host ""
    Write-Host "========================================================" -ForegroundColor Green
    Write-Host " [SUCCESS] Antigravity localization patch applied!" -ForegroundColor Green
    Write-Host " Package size: $($appliedItem.Length) bytes" -ForegroundColor Green
    Write-Host " You can now start Antigravity to enjoy the localized UI!" -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "[ERROR] Failed to replace app.asar. Please ensure Antigravity is fully closed." -ForegroundColor Red
    Exit 1
}
