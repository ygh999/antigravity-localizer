/**
 * 版本检测与元数据管理
 * 用法: node version-check.js
 *
 * 功能:
 * 1. 读取当前安装的 Antigravity 版本号
 * 2. 与上次打补丁时的版本号对比
 * 3. 判断是否需要执行增量迁移
 */

const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');

const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local');
const asarPath = path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar');
const metaPath = path.join(__dirname, '..', 'patch-meta.json');
const backupPath = path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar.bak');

function getInstalledVersion() {
  if (!fs.existsSync(asarPath)) {
    console.error('❌ 未找到 Antigravity 安装: ' + asarPath);
    return null;
  }

  try {
    const pkgBuf = asar.extractFile(asarPath, 'package.json');
    const pkg = JSON.parse(pkgBuf.toString('utf8'));
    return pkg.version || 'unknown';
  } catch (e) {
    console.warn('⚠️ 无法读取 app.asar 中的 package.json:', e.message);
    return null;
  }
}

function getBackupVersion() {
  if (!fs.existsSync(backupPath)) return null;
  try {
    const pkgBuf = asar.extractFile(backupPath, 'package.json');
    const pkg = JSON.parse(pkgBuf.toString('utf8'));
    return pkg.version || 'unknown';
  } catch (e) {
    return null;
  }
}

function getMeta() {
  if (!fs.existsSync(metaPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch (e) {
    return {};
  }
}

function main() {
  console.log('========================================================');
  console.log('  Antigravity 汉化工具 — 版本检测');
  console.log('========================================================\n');

  const installedVersion = getInstalledVersion();
  const backupVersion = getBackupVersion();
  const meta = getMeta();

  console.log(`当前安装版本:     ${installedVersion || '未检测到'}`);
  console.log(`备份版本:         ${backupVersion || '无备份'}`);
  console.log(`上次补丁版本:     ${meta.lastPatchedVersion || '从未打补丁'}`);
  console.log(`上次补丁时间:     ${meta.lastPatchedAt || '-'}`);
  console.log(`上次快照版本:     ${meta.lastSnapshotVersion || '无快照'}`);
  console.log('');

  if (!installedVersion) {
    console.log('⚠️ 无法检测到安装版本，请确认 Antigravity 已安装。');
    return;
  }

  if (!meta.lastPatchedVersion) {
    console.log('📋 状态: 从未打过汉化补丁');
    console.log('👉 建议: 运行 node src/cli.js install 进行首次汉化');
    return;
  }

  if (meta.lastPatchedVersion === installedVersion) {
    console.log('✅ 状态: 版本一致，补丁应仍然有效');
    console.log('   如果汉化失效（例如官方更新覆盖了文件），请重新运行:');
    console.log('   node src/cli.js install');
    return;
  }

  console.log(`⚠️ 状态: 检测到版本变更 ${meta.lastPatchedVersion} → ${installedVersion}`);
  console.log('');
  console.log('建议执行以下步骤:');
  console.log('  1. node extract-strings.js          — 提取新版文本快照');
  console.log('  2. node diff-strings.js             — 对比新旧版本差异');
  console.log('  3. 根据 diff 报告更新 src/i18n/zh-CN.json 和 src/runtime-translator.js');
  console.log('  4. node src/cli.js install           — 重新构建并安装');
  console.log('');
  console.log('或者，如果确信词典无需更新，可直接重新构建:');
  console.log('  node src/cli.js install');
}

main();
