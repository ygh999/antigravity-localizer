/**
 * 版本检测与元数据管理
 * 用法: node tools/version-check.js [--asar <path>]
 */

const fs = require('fs');
const path = require('path');
const { resolveAsarPath, parseCliArgs } = require('../src/path-resolver');
const { getAsarVersion, isPatchedAsar } = require('../src/patcher');

const metaPath = path.join(__dirname, '..', 'patch-meta.json');

function getMeta() {
  if (!fs.existsSync(metaPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch (e) {
    return {};
  }
}

function main() {
  const { flags } = parseCliArgs(process.argv);
  const asarPath = resolveAsarPath(flags.asar);
  const backupPath = path.join(path.dirname(asarPath), 'app.asar.bak');

  console.log('========================================================');
  console.log('  Antigravity 汉化工具 — 版本检测');
  console.log('========================================================\n');

  const exists = fs.existsSync(asarPath);
  const installedVersion = exists ? getAsarVersion(asarPath) : null;
  const backupVersion = fs.existsSync(backupPath) ? getAsarVersion(backupPath) : null;
  const currentlyPatched = exists ? isPatchedAsar(asarPath) : false;
  const meta = getMeta();

  console.log(`安装资源路径:     ${asarPath}`);
  console.log(`当前安装版本:     ${installedVersion || '未检测到'}${currentlyPatched ? ' (已汉化)' : (exists ? ' (官方原版)' : '')}`);
  console.log(`原版备份版本:     ${backupVersion || '无备份'}`);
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
    console.log('👉 建议: 双击 apply_patch.bat 或运行 npm run upgrade 进行首次汉化');
    return;
  }

  if (meta.lastPatchedVersion === installedVersion && currentlyPatched) {
    console.log('✅ 状态: 版本一致且汉化补丁生效中');
    return;
  }

  if (meta.lastPatchedVersion === installedVersion && !currentlyPatched) {
    console.log('⚠️ 状态: 版本一致但当前为官方原版（可能被修复/重装覆盖）');
    console.log('👉 建议: 双击 apply_patch.bat 或运行 npm run upgrade 恢复汉化');
    return;
  }

  console.log(`🔄 状态: 检测到客户端已更新 (${meta.lastPatchedVersion} → ${installedVersion})`);
  console.log('👉 建议: 运行 npm run upgrade 或直接双击 apply_patch.bat，即可全自动完成提取、增量翻译与重打包！');
}

main();
