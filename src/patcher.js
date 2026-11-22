/**
 * Antigravity 核心补丁引擎 (Patcher Engine)
 */

const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');

function getDefaultAsarPath() {
  const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local');
  return path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar');
}

class AntigravityPatcher {
  constructor(asarPath) {
    this.asarPath = asarPath || getDefaultAsarPath();
    this.resourcesDir = path.dirname(this.asarPath);
    this.rootDir = path.resolve(__dirname, '..');
    this.backupPath = path.join(this.resourcesDir, 'app.asar.bak');
    this.patchedOutputPath = path.join(this.rootDir, 'app.asar.patched');
    this.stagingDir = path.join(this.rootDir, 'temp_staging');
  }

  checkStatus() {
    const exists = fs.existsSync(this.asarPath);
    const hasBackup = fs.existsSync(this.backupPath);
    const hasPatched = fs.existsSync(this.patchedOutputPath);

    return {
      asarPath: this.asarPath,
      exists,
      hasBackup,
      hasPatched,
    };
  }

  async buildPatchedBundle() {
    if (!fs.existsSync(this.asarPath)) {
      throw new Error(`未找到 Antigravity 资源包: ${this.asarPath}`);
    }

    console.log(`[1/5] 准备临时解包目录...`);
    if (fs.existsSync(this.stagingDir)) {
      fs.rmSync(this.stagingDir, { recursive: true, force: true });
    }
    fs.mkdirSync(this.stagingDir, { recursive: true });

    console.log(`[2/5] 正在从 app.asar 解包 ...`);
    asar.extractAll(this.asarPath, this.stagingDir);

    // 版本检测与元数据记录
    const packageJsonPath = path.join(this.stagingDir, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        const currentVersion = pkg.version || 'unknown';
        console.log(`    检测到 Antigravity 版本: ${currentVersion}`);

        const metaPath = path.join(this.rootDir, 'patch-meta.json');
        let meta = {};
        if (fs.existsSync(metaPath)) {
          try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
        }

        if (meta.lastPatchedVersion && meta.lastPatchedVersion !== currentVersion) {
          console.warn(`    ⚠️ 版本变更: ${meta.lastPatchedVersion} → ${currentVersion}`);
          console.warn(`       建议运行 node extract-strings.js && node diff-strings.js 检查新增文本`);
        }

        meta.lastPatchedVersion = currentVersion;
        meta.lastPatchedAt = new Date().toISOString();
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
      } catch (e) {
        // 版本检测失败不影响构建流程
      }
    }

    console.log(`[3/5] 正在注入全量汉化核心组件与字典...`);
    this.injectTranslations();

    console.log(`[4/5] 正在重新打包生成 app.asar.patched ...`);
    if (fs.existsSync(this.patchedOutputPath)) {
      fs.unlinkSync(this.patchedOutputPath);
    }
    await asar.createPackage(this.stagingDir, this.patchedOutputPath);

    console.log(`[5/5] 清理临时解包目录...`);
    fs.rmSync(this.stagingDir, { recursive: true, force: true });

    console.log(`✅ 汉化包构建完成: ${this.patchedOutputPath}`);
    return this.patchedOutputPath;
  }

  injectTranslations() {
    const dictPath = path.join(this.rootDir, 'src', 'i18n', 'zh-CN.json');
    const dictContent = fs.readFileSync(dictPath, 'utf8');

    // 1. 注入 preload.js (DOM 运行时汉化引擎)
    const preloadPath = path.join(this.stagingDir, 'dist', 'preload.js');
    if (fs.existsSync(preloadPath)) {
      const translatorTemplate = fs.readFileSync(path.join(this.rootDir, 'src', 'runtime-translator.js'), 'utf8');
      const translatorCode = translatorTemplate.replace('__I18N_DICTIONARY__', dictContent);

      const originalPreload = fs.readFileSync(preloadPath, 'utf8');
      let cleanPreload = originalPreload;
      const marker = '/**\n * Antigravity';
      if (cleanPreload.includes(marker)) {
        cleanPreload = cleanPreload.substring(0, cleanPreload.indexOf(marker)).trim();
      }
      const updatedPreload = cleanPreload + '\n\n' + translatorCode;
      fs.writeFileSync(preloadPath, updatedPreload, 'utf8');
      console.log('  -> 已向 preload.js 注入深度 DOM 实时汉化引擎 (含 Shadow DOM 穿透)');
    }

    // 2. 汉化 menu.js (主菜单)
    const menuPath = path.join(this.stagingDir, 'dist', 'menu.js');
    if (fs.existsSync(menuPath)) {
      let menuCode = fs.readFileSync(menuPath, 'utf8');
      menuCode = menuCode
        .replace("label: 'New Window'", "label: '新建窗口'")
        .replace("label: 'Docs'", "label: '官方文档'")
        .replace("label: item.label || 'Actual Size'", "label: '重置缩放'")
        .replace("label: item.label || 'Zoom In'", "label: '放大'")
        .replace("label: item.label || 'Zoom Out'", "label: '缩小'")
        .replace("label: 'Connect to WSL'", "label: '连接至 WSL'")
        .replace("label: 'Reopen Locally'", "label: '以本地模式重新打开'");

      const menuLocalizerInjection = `
// Antigravity 全局菜单深度本地化劫持
(function() {
  const origSet = electron_1.Menu.setApplicationMenu;
  const LABEL_MAP = {
    'File': '文件',
    'Edit': '编辑',
    'View': '视图',
    'Window': '窗口',
    'Help': '帮助',
    'Workspace': '工作区',
    'Workspaces': '工作区',
    'New Window': '新建窗口',
    'New File': '新建文件',
    'Open File...': '打开文件...',
    'Open Folder...': '打开文件夹...',
    'Save': '保存',
    'Save As...': '另存为...',
    'Undo': '撤销',
    'Redo': '重做',
    'Cut': '剪切',
    'Copy': '复制',
    'Paste': '粘贴',
    'Select All': '全选',
    'Reload': '重新加载',
    'Force Reload': '强制重新加载',
    'Toggle Developer Tools': '切换开发者工具',
    'Actual Size': '实际大小',
    'Zoom In': '放大',
    'Zoom Out': '缩小',
    'Toggle Full Screen': '切换全屏',
    'Minimize': '最小化',
    'Close Window': '关闭窗口',
    'Docs': '官方文档',
    'Connect to WSL': '连接至 WSL',
    'Reopen Locally': '以本地模式重新打开',
    'About Antigravity': '关于 Antigravity',
    'Services': '服务',
    'Hide Antigravity': '隐藏 Antigravity',
    'Hide Others': '隐藏其他',
    'Show All': '显示全部',
    'Quit Antigravity': '退出 Antigravity',
    'New Conversation': '新建对话',
    'Create Project': '创建项目',
    'Command Palette': '命令面板',
    'Command Palette...': '命令面板...',
    'Archive Conversation': '归档对话',
    'Mark Unread': '标为未读',
    'Mark as Unread': '标为未读',
    'Split': '分屏',
    'Split Right': '向右分屏',
    'Split Down': '向下分屏',
    'Split Left': '向左分屏',
    'Split Up': '向上分屏',
    'Settings': '设置',
    'Preferences': '偏好设置',
    'Settings...': '设置...',
    'Preferences...': '偏好设置...',
    'Check for Updates...': '检查更新...',
    'Check for Updates': '检查更新'
  };
  function cleanMenuLabel(label) {
    if (!label) return '';
    return label.replace(/^&/, '').replace(/\s*\(&[A-Za-z]\)$/, '').trim();
  }
  function translateMenu(m) {
    if (!m || !m.items) return;
    for (const item of m.items) {
      if (item.label) {
        if (LABEL_MAP[item.label]) {
          item.label = LABEL_MAP[item.label];
        } else {
          const cleaned = cleanMenuLabel(item.label);
          if (LABEL_MAP[cleaned]) {
            item.label = LABEL_MAP[cleaned];
          }
        }
      }
      if (item.submenu) {
        translateMenu(item.submenu);
      }
    }
  }
  electron_1.Menu.setApplicationMenu = function(menu) {
    if (menu) translateMenu(menu);
    return origSet.call(electron_1.Menu, menu);
  };
})();
`;
      menuCode += '\n\n' + menuLocalizerInjection;
      fs.writeFileSync(menuPath, menuCode, 'utf8');
      console.log('  -> 已更新 menu.js 原生菜单与全局劫持汉化');
    }

    // 3. 汉化 tray.js & main.js (托盘与右键菜单)
    const trayPath = path.join(this.stagingDir, 'dist', 'tray.js');
    if (fs.existsSync(trayPath)) {
      let trayCode = fs.readFileSync(trayPath, 'utf8');
      trayCode = trayCode.replace("'No' +", "'暂无' +").replace("' running'", "' 运行中'");
      fs.writeFileSync(trayPath, trayCode, 'utf8');
      console.log('  -> 已更新 tray.js 系统托盘文本');
    }

    const mainPath = path.join(this.stagingDir, 'dist', 'main.js');
    if (fs.existsSync(mainPath)) {
      let mainCode = fs.readFileSync(mainPath, 'utf8');
      mainCode = mainCode
        .replace("label: 'No agents running'", "label: '暂无正在运行的智能体'")
        .replace("label: 'Quit'", "label: '退出 Antigravity'");
      fs.writeFileSync(mainPath, mainCode, 'utf8');
      console.log('  -> 已更新 main.js 主进程托盘与窗口菜单');
    }
  }

  backupOriginal() {
    if (!fs.existsSync(this.backupPath)) {
      try {
        console.log(`正在创建原始备份: ${this.backupPath}`);
        fs.copyFileSync(this.asarPath, this.backupPath);
        console.log(`✅ 备份已成功创建`);
      } catch (err) {
        console.log(`ℹ️ 原始备份将在应用脚本运行时创建: ${this.backupPath}`);
      }
    } else {
      console.log(`ℹ️ 原始备份已存在: ${this.backupPath}`);
    }
  }

  installPatched() {
    this.backupOriginal();

    if (!fs.existsSync(this.patchedOutputPath)) {
      throw new Error('未找到已生成的 app.asar.patched，请先执行构建。');
    }

    try {
      fs.copyFileSync(this.patchedOutputPath, this.asarPath);
      fs.unlinkSync(this.patchedOutputPath);
      console.log(`🎉 汉化补丁替换成功！重启 Antigravity 即可看到全新中文界面。`);
      return true;
    } catch (err) {
      if (err.code === 'EBUSY' || err.code === 'EPERM') {
        console.warn(`⚠️ Antigravity 正在运行中，文件被系统锁定，无法直接写入。`);
        this.generateInstallBat();
        return false;
      }
      throw err;
    }
  }

  generateInstallBat() {
    const batPath = path.join(this.rootDir, 'apply_patch.bat');
    const batContent = `@echo off
title Antigravity Localizer
echo ========================================================
echo       Antigravity Localization Patch Installer
echo ========================================================
echo.
echo Stopping Antigravity processes...
taskkill /f /im Antigravity.exe >nul 2>&1
taskkill /f /im language_server.exe >nul 2>&1
timeout /t 2 /nobreak >nul

set "TARGET=${this.asarPath}"
set "BACKUP=${this.backupPath}"
set "PATCHED=${this.patchedOutputPath}"

if not exist "%PATCHED%" set "PATCHED=%~dp0app.asar.patched"

if not exist "%PATCHED%" (
    echo [ERROR] Cannot find app.asar.patched!
    pause
    exit /b 1
)

if not exist "%BACKUP%" (
    echo Backing up original app.asar to app.asar.bak ...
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
`;
    fs.writeFileSync(batPath, batContent.replace(/\n/g, '\r\n'), 'ascii');

    const ps1Path = path.join(this.rootDir, 'apply_patch.ps1');
    const ps1Content = `Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "      Antigravity Localization Patch Installer" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

$targetAsar = "${this.asarPath}"
$backupAsar = "${this.backupPath}"
$sourcePatched = "${this.patchedOutputPath}"

if (-not (Test-Path $sourcePatched)) {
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
`;
    fs.writeFileSync(ps1Path, ps1Content.replace(/\n/g, '\r\n'), 'ascii');

    const workspaceRoot = path.resolve(this.rootDir, '..');
    if (fs.existsSync(workspaceRoot) && workspaceRoot !== this.rootDir) {
      try {
        fs.writeFileSync(path.join(workspaceRoot, 'apply_patch.bat'), batContent.replace(/\n/g, '\r\n'), 'ascii');
        fs.writeFileSync(path.join(workspaceRoot, 'apply_patch.ps1'), ps1Content.replace(/\n/g, '\r\n'), 'ascii');
      } catch (e) {}
    }

    console.log(`💡 已为您生成纯净 ASCII 免报错部署脚本: ${batPath}`);
    console.log(`👉 关闭 Antigravity 后双击运行 apply_patch.bat 即可秒级完成汉化！`);
  }

  restoreOriginal() {
    if (!fs.existsSync(this.backupPath)) {
      throw new Error(`未找到备份文件: ${this.backupPath}`);
    }

    try {
      fs.copyFileSync(this.backupPath, this.asarPath);
      console.log(`✅ 已成功还原为官方原版 app.asar！`);
      return true;
    } catch (err) {
      if (err.code === 'EBUSY' || err.code === 'EPERM') {
        const ps1Path = path.join(this.rootDir, 'restore_backup.ps1');
        const ps1Content = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Host "正在还原官方原版资源包..." -ForegroundColor Yellow
Stop-Process -Name "Antigravity" -Force -ErrorAction SilentlyContinue
Stop-Process -Name "language_server" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
try {
    Copy-Item -Path "${this.backupPath}" -Destination "${this.asarPath}" -Force -ErrorAction Stop
    Write-Host "[成功] 已成功还原官方原版！" -ForegroundColor Green
} catch {
    Write-Host "[错误] 还原失败: $_" -ForegroundColor Red
}
`;
        fs.writeFileSync(ps1Path, ps1Content, 'utf8');

        const restoreBatPath = path.join(this.rootDir, 'restore_backup.bat');
        const batContent = `@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0restore_backup.ps1"\r\npause\r\n`;
        fs.writeFileSync(restoreBatPath, batContent, 'ascii');

        const workspaceRoot = path.resolve(this.rootDir, '..');
        if (fs.existsSync(workspaceRoot) && workspaceRoot !== this.rootDir) {
          try {
            fs.writeFileSync(path.join(workspaceRoot, 'restore_backup.ps1'), ps1Content, 'utf8');
            fs.writeFileSync(path.join(workspaceRoot, 'restore_backup.bat'), batContent, 'ascii');
          } catch (e) {}
        }

        console.warn(`⚠️ Antigravity 正在运行中，已生成一键还原脚本: ${restoreBatPath}`);
        return false;
      }
      throw err;
    }
  }
}

module.exports = { AntigravityPatcher };
