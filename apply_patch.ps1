Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "      Antigravity Localization Patch Installer" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

$targetAsar = "C:\Users\ygh\AppData\Local\Programs\antigravity\resources\app.asar"
$backupAsar = "C:\Users\ygh\AppData\Local\Programs\antigravity\resources\app.asar.bak"

$candidates = @(
    (Join-Path $PSScriptRoot "antigravity-localizer\app.asar.patched"),
    (Join-Path $PSScriptRoot "app.asar.patched")
)

$sourcePatched = $null
foreach ($path in $candidates) {
    if (Test-Path $path) {
        $sourcePatched = $path
        break
    }
}

if (-not $sourcePatched) {
    Write-Host "[ERROR] Cannot find app.asar.patched" -ForegroundColor Red
    Exit 1
}

Write-Host "Stopping Antigravity processes..." -ForegroundColor Yellow
Stop-Process -Name "Antigravity" -Force -ErrorAction SilentlyContinue
Stop-Process -Name "language_server" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

if (-not (Test-Path $backupAsar)) {
    if (Test-Path $targetAsar) {
        Write-Host "Backing up original app.asar to app.asar.bak ..." -ForegroundColor Green
        Copy-Item -Path $targetAsar -Destination $backupAsar -Force
    }
}

Write-Host "Replacing app.asar..." -ForegroundColor Green
$success = $false
for ($i = 1; $i -le 5; $i++) {
    try {
        Copy-Item -Path $sourcePatched -Destination $targetAsar -Force -ErrorAction Stop
        $success = $true
        break
    } catch {
        Write-Host "Waiting for file release (Attempt $i/5)..." -ForegroundColor Yellow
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
}
