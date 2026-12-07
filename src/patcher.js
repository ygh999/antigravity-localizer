/**
 * Antigravity 核心补丁引擎 (Patcher Engine)
 */

const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');
const { resolveAsarPath } = require('./path-resolver');

const PRELOAD_MARKER_START = '// === [ANTIGRAVITY_LOCALIZER_PRELOAD_START] ===';
const PRELOAD_LEGACY_MARKER = '/**\n * Antigravity';
const MENU_MARKER_START = '// === [ANTIGRAVITY_LOCALIZER_MENU_START] ===';

function getAsarVersion(asarFilePath) {
  if (!asarFilePath || !fs.existsSync(asarFilePath)) return null;
  try {
    const pkgBuf = asar.extractFile(asarFilePath, 'package.json');
    const pkg = JSON.parse(pkgBuf.toString('utf8'));
    return pkg.version || 'unknown';
  } catch (e) {
    return null;
  }
}

function isPatchedAsar(asarFilePath) {
  if (!asarFilePath || !fs.existsSync(asarFilePath)) return false;
  try {
    const preload = asar.extractFile(asarFilePath, 'dist/preload.js').toString('utf8');
    return (
      preload.includes(PRELOAD_MARKER_START) ||
      preload.includes('Antigravity 深度 DOM 实时汉化引擎')
    );
  } catch (e) {
    return false;
  }
}

class AntigravityPatcher {
  constructor(asarPath) {
    this.asarPath = resolveAsarPath(asarPath);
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
    const installedVersion = exists ? getAsarVersion(this.asarPath) : null;
    const backupVersion = hasBackup ? getAsarVersion(this.backupPath) : null;
    const isCurrentlyPatched = exists ? isPatchedAsar(this.asarPath) : false;

    return {
      asarPath: this.asarPath,
      exists,
      hasBackup,
      hasPatched,
      installedVersion,
      backupVersion,
      isCurrentlyPatched
    };
  }

  /**
   * 确保 app.asar.bak 始终保存的是当前安装版本的官方干净原版
   * 若官方客户端已自动更新（app.asar 为未打补丁的新版，且与旧备份版本不同），则自动更新备份。
   */
  ensureCleanBackup() {
    if (!fs.existsSync(this.asarPath)) return;

    const targetPatched = isPatchedAsar(this.asarPath);
    const targetVer = getAsarVersion(this.asarPath);
    const hasBackup = fs.existsSync(this.backupPath);

    if (!targetPatched) {
      const backupVer = hasBackup ? getAsarVersion(this.backupPath) : null;
      const backupPatched = hasBackup ? isPatchedAsar(this.backupPath) : false;

      if (!hasBackup || backupPatched || (targetVer && backupVer && targetVer !== backupVer)) {
        try {
          if (hasBackup && targetVer && backupVer && targetVer !== backupVer) {
            console.log(`🔄 检测到官方原版已更新 (${backupVer} → ${targetVer})，正在同步更新原始备份 app.asar.bak ...`);
          } else {
            console.log(`正在创建官方原版备份: ${this.backupPath}`);
          }
          fs.copyFileSync(this.asarPath, this.backupPath);
          console.log(`✅ 官方原版备份已就绪 (v${targetVer || 'unknown'})`);
        } catch (err) {
          console.log(`ℹ️ 原始备份将在部署脚本运行时创建: ${this.backupPath}`);
        }
      } else {
        console.log(`ℹ️ 官方原版备份已存在且版本一致: v${backupVer || 'unknown'}`);
      }
    } else if (hasBackup) {
      const backupVer = getAsarVersion(this.backupPath);
      console.log(`ℹ️ 当前 app.asar 已汉化，保留原版备份 (v${backupVer || 'unknown'})`);
    } else {
      console.warn(`⚠️ 当前 app.asar 已包含补丁且缺少 app.asar.bak，将自动清洗旧补丁后重新注入`);
    }
  }

  /**
   * 选择最干净的解包源文件：
   * 1. 若当前 app.asar 未打补丁，直接基于它构建；
   * 2. 若当前 app.asar 已打补丁且存在同版本干净的 app.asar.bak，优先基于 app.asar.bak 构建；
   * 3. 否则基于 app.asar 构建并剥离旧注入标记。
   */
  getCleanSourceAsar() {
    if (!fs.existsSync(this.asarPath)) {
      throw new Error(`未找到 Antigravity 资源包: ${this.asarPath}`);
    }

    if (!isPatchedAsar(this.asarPath)) {
      return this.asarPath;
    }

    if (fs.existsSync(this.backupPath) && !isPatchedAsar(this.backupPath)) {
      const targetVer = getAsarVersion(this.asarPath);
      const backupVer = getAsarVersion(this.backupPath);
      if (!targetVer || !backupVer || targetVer === backupVer) {
        console.log(`    使用干净官方备份作为源包: ${this.backupPath} (v${backupVer})`);
        return this.backupPath;
      }
    }

    return this.asarPath;
  }

  async buildPatchedBundle() {
    if (!fs.existsSync(this.asarPath)) {
      throw new Error(`未找到 Antigravity 资源包: ${this.asarPath}`);
    }

    // 先确保原版备份同步（在解包和替换之前锁定干净官方版）
    this.ensureCleanBackup();
    const sourceAsar = this.getCleanSourceAsar();

    console.log(`[1/5] 准备临时解包目录...`);
    if (fs.existsSync(this.stagingDir)) {
      fs.rmSync(this.stagingDir, { recursive: true, force: true });
    }
    fs.mkdirSync(this.stagingDir, { recursive: true });

    console.log(`[2/5] 正在从 app.asar 解包 ...`);
    asar.extractAll(this.asarPath, this.stagingDir);

    // 若存在干净的原版备份且与当前包不同路径，用干净备份覆写将被注入的核心文件，确保幂等无污染
    if (sourceAsar !== this.asarPath) {
      for (const relFile of ['dist/preload.js', 'dist/menu.js', 'dist/tray.js', 'dist/main.js']) {
        try {
          const cleanBuf = asar.extractFile(sourceAsar, relFile);
          fs.writeFileSync(path.join(this.stagingDir, relFile), cleanBuf);
        } catch (e) {
          // 文件不存在时略过
        }
      }
    }

    // 版本检测与元数据记录
    const packageJsonPath = path.join(this.stagingDir, 'package.json');
    let currentVersion = 'unknown';
    if (fs.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        currentVersion = pkg.version || 'unknown';
        console.log(`    检测到 Antigravity 版本: ${currentVersion}`);

        const metaPath = path.join(this.rootDir, 'patch-meta.json');
        let meta = {};
        if (fs.existsSync(metaPath)) {
          try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
        }

        if (meta.lastPatchedVersion && meta.lastPatchedVersion !== currentVersion) {
          console.log(`    🔄 版本变更记录: ${meta.lastPatchedVersion} → ${currentVersion}`);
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

    console.log(`✅ 汉化包构建完成: ${this.patchedOutputPath} (v${currentVersion})`);
    return this.patchedOutputPath;
  }

  injectTranslations() {
    const dictPath = path.join(this.rootDir, 'src', 'i18n', 'zh-CN.json');
    const dictContent = fs.readFileSync(dictPath, 'utf8');
    const dictObj = JSON.parse(dictContent);

    // 1. 注入 preload.js (DOM 运行时汉化引擎)
    const preloadPath = path.join(this.stagingDir, 'dist', 'preload.js');
    if (fs.existsSync(preloadPath)) {
      const translatorTemplate = fs.readFileSync(path.join(this.rootDir, 'src', 'runtime-translator.js'), 'utf8');
      const translatorCode = translatorTemplate.replace('__I18N_DICTIONARY__', dictContent);

      const originalPreload = fs.readFileSync(preloadPath, 'utf8');
      let cleanPreload = originalPreload;
      if (cleanPreload.includes(PRELOAD_MARKER_START)) {
        cleanPreload = cleanPreload.substring(0, cleanPreload.indexOf(PRELOAD_MARKER_START)).trim();
      } else if (cleanPreload.includes(PRELOAD_LEGACY_MARKER)) {
        cleanPreload = cleanPreload.substring(0, cleanPreload.indexOf(PRELOAD_LEGACY_MARKER)).trim();
      }
      const updatedPreload = cleanPreload + '\n\n' + PRELOAD_MARKER_START + '\n' + translatorCode;
      fs.writeFileSync(preloadPath, updatedPreload, 'utf8');
      console.log('  -> 已向 preload.js 注入深度 DOM 实时汉化引擎 (含 Shadow DOM 穿透)');
    }

    // 2. 汉化 menu.js (主菜单 + 全词典动态劫持)
    const menuPath = path.join(this.stagingDir, 'dist', 'menu.js');
    if (fs.existsSync(menuPath)) {
      let menuCode = fs.readFileSync(menuPath, 'utf8');
      if (menuCode.includes(MENU_MARKER_START)) {
        menuCode = menuCode.substring(0, menuCode.indexOf(MENU_MARKER_START)).trim();
      }

      menuCode = menuCode
        .replace("label: 'New Window'", "label: '新建窗口'")
        .replace("label: 'Docs'", "label: '官方文档'")
        .replace("label: item.label || 'Actual Size'", "label: '重置缩放'")
        .replace("label: item.label || 'Zoom In'", "label: '放大'")
        .replace("label: item.label || 'Zoom Out'", "label: '缩小'")
        .replace("label: 'Connect to WSL'", "label: '连接至 WSL'")
        .replace("label: 'Reopen Locally'", "label: '以本地模式重新打开'");

      const exactJson = JSON.stringify(dictObj.exact || {});
      const menuLocalizerInjection = `${MENU_MARKER_START}
// Antigravity 全局菜单深度本地化劫持 (含全词典联动)
(function() {
  const origSet = electron_1.Menu.setApplicationMenu;
  const origBuildFromTemplate = electron_1.Menu.buildFromTemplate;
  const origTraySetContextMenu = electron_1.Tray && electron_1.Tray.prototype ? electron_1.Tray.prototype.setContextMenu : null;

  const BASE_LABEL_MAP = {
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
    'Quit': '退出 Antigravity',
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

  const EXACT_DICT = ${exactJson};
  const LABEL_MAP = Object.assign({}, EXACT_DICT, BASE_LABEL_MAP);
  const LOWER_LABEL_MAP = Object.create(null);
  for (const k of Object.keys(LABEL_MAP)) {
    LOWER_LABEL_MAP[k.toLowerCase()] = LABEL_MAP[k];
  }

  function cleanMenuLabel(label) {
    if (!label) return '';
    return label.replace(/^&/, '').replace(/\\s*\\(&[A-Za-z]\\)$/, '').trim();
  }

  function resolveMenuLabel(raw) {
    if (!raw || typeof raw !== 'string') return raw;
    if (LABEL_MAP[raw]) return LABEL_MAP[raw];
    const cleaned = cleanMenuLabel(raw);
    if (LABEL_MAP[cleaned]) return LABEL_MAP[cleaned];
    const lower = cleaned.toLowerCase();
    if (LOWER_LABEL_MAP[lower]) return LOWER_LABEL_MAP[lower];
    if (cleaned.endsWith('...')) {
      const base = cleaned.slice(0, -3).trim();
      const hit = LABEL_MAP[base] || LOWER_LABEL_MAP[base.toLowerCase()];
      if (hit) return hit + '...';
    }
    return raw;
  }

  function translateTemplateItems(items) {
    if (!Array.isArray(items)) return items;
    return items.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const cloned = Object.assign({}, item);
      if (cloned.label) {
        cloned.label = resolveMenuLabel(cloned.label);
      }
      if (Array.isArray(cloned.submenu)) {
        cloned.submenu = translateTemplateItems(cloned.submenu);
      }
      return cloned;
    });
  }

  function translateMenu(m) {
    if (!m || !m.items) return;
    for (const item of m.items) {
      if (item.label) {
        item.label = resolveMenuLabel(item.label);
      }
      if (item.submenu) {
        translateMenu(item.submenu);
      }
    }
  }

  if (typeof origBuildFromTemplate === 'function') {
    electron_1.Menu.buildFromTemplate = function(template) {
      return origBuildFromTemplate.call(electron_1.Menu, translateTemplateItems(template));
    };
  }

  electron_1.Menu.setApplicationMenu = function(menu) {
    if (menu) translateMenu(menu);
    return origSet.call(electron_1.Menu, menu);
  };

  if (typeof origTraySetContextMenu === 'function') {
    electron_1.Tray.prototype.setContextMenu = function(menu) {
      if (menu) translateMenu(menu);
      return origTraySetContextMenu.call(this, menu);
    };
  }
})();
`;
      menuCode += '\n\n' + menuLocalizerInjection;
      fs.writeFileSync(menuPath, menuCode, 'utf8');
      console.log('  -> 已更新 menu.js 原生菜单与全词典全局劫持汉化');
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
    this.ensureCleanBackup();
  }

  installPatched() {
    this.ensureCleanBackup();

    if (!fs.existsSync(this.patchedOutputPath)) {
      throw new Error('未找到已生成的 app.asar.patched，请先执行构建。');
    }

    try {
      fs.copyFileSync(this.patchedOutputPath, this.asarPath);
      console.log(`🎉 汉化补丁替换成功！重启 Antigravity 即可看到全新中文界面。`);
      return true;
    } catch (err) {
      if (err.code === 'EBUSY' || err.code === 'EPERM') {
        console.warn(`⚠️ Antigravity 正在运行中，文件被系统锁定，无法直接写入。`);
        console.warn(`💡 请关闭 Antigravity 后双击运行 apply_patch.bat，或直接点击任务栏退出后再试。`);
        return false;
      }
      throw err;
    }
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
$localAppData = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { [Environment]::GetFolderPath('LocalApplicationData') }
$targetAsar = Join-Path $localAppData "Programs\\antigravity\\resources\\app.asar"
$backupAsar = Join-Path $localAppData "Programs\\antigravity\\resources\\app.asar.bak"
if (-not (Test-Path $backupAsar)) {
    Write-Host "[ERROR] Backup not found: $backupAsar" -ForegroundColor Red
    Exit 1
}
Write-Host "Stopping Antigravity and restoring original app.asar..." -ForegroundColor Yellow
Stop-Process -Name "Antigravity" -Force -ErrorAction SilentlyContinue
Stop-Process -Name "language_server" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
try {
    Copy-Item -Path $backupAsar -Destination $targetAsar -Force -ErrorAction Stop
    Write-Host "[SUCCESS] Restored original Antigravity app.asar!" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Restore failed: $_" -ForegroundColor Red
    Exit 1
}
`;
        fs.writeFileSync(ps1Path, ps1Content, 'utf8');

        const restoreBatPath = path.join(this.rootDir, 'restore_backup.bat');
        const batContent = `@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0restore_backup.ps1"\r\npause\r\n`;
        fs.writeFileSync(restoreBatPath, batContent, 'ascii');

        console.warn(`⚠️ Antigravity 正在运行中，已生成通用一键还原脚本: ${restoreBatPath}`);
        return false;
      }
      throw err;
    }
  }
}

module.exports = {
  AntigravityPatcher,
  getAsarVersion,
  isPatchedAsar
};
