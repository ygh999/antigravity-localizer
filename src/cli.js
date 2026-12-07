#!/usr/bin/env node

/**
 * Antigravity 汉化工具 CLI
 */

const fs = require('fs');
const path = require('path');
const { AntigravityPatcher } = require('./patcher');
const { parseCliArgs } = require('./path-resolver');
const { runExtract } = require('../tools/extract-strings');
const { runDiff } = require('../tools/diff-strings');
const { runAutoTranslate } = require('../tools/auto-translate');

const rootDir = path.resolve(__dirname, '..');
const snapshotsDir = path.join(rootDir, 'snapshots');
const metaPath = path.join(rootDir, 'patch-meta.json');

function compareVersions(a, b) {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function getPreviousSnapshotVersion(currentVersion) {
  if (!fs.existsSync(snapshotsDir)) return null;
  const versions = fs.readdirSync(snapshotsDir)
    .filter(f => f.startsWith('strings-') && f.endsWith('.json'))
    .map(f => f.replace('strings-', '').replace('.json', ''))
    .filter(v => v !== currentVersion)
    .sort(compareVersions);
  return versions.length > 0 ? versions[versions.length - 1] : null;
}

async function runSeamlessUpgrade(patcher, flags) {
  const status = patcher.checkStatus();
  if (!status.exists) {
    throw new Error(`未找到 Antigravity 安装资源包: ${status.asarPath}`);
  }

  let meta = {};
  if (fs.existsSync(metaPath)) {
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
  }

  const installedVersion = status.installedVersion || 'unknown';
  const prevPatchedVersion = meta.lastPatchedVersion;
  const currentSnapshotPath = path.join(snapshotsDir, `strings-${installedVersion}.json`);
  const versionChanged = prevPatchedVersion && prevPatchedVersion !== installedVersion;
  const needSnapshot = versionChanged || !fs.existsSync(currentSnapshotPath);

  console.log(`[无缝升级引擎] 当前客户端版本: v${installedVersion}${prevPatchedVersion ? ` (上次补丁: v${prevPatchedVersion})` : ''}`);

  // 1. 先同步锁定官方原版备份（避免覆盖老版本备份或拿旧备份误用）
  patcher.ensureCleanBackup();

  // 2. 若版本变化或尚未建立当前版本快照，则自动提取、对比并尝试自动补译新 UI 词条
  if (needSnapshot) {
    console.log('\n[阶段 1/3] 提取干净官方文本快照...');
    runExtract(status.asarPath);

    const compareTarget = (prevPatchedVersion && fs.existsSync(path.join(snapshotsDir, `strings-${prevPatchedVersion}.json`)))
      ? prevPatchedVersion
      : getPreviousSnapshotVersion(installedVersion);

    if (compareTarget) {
      console.log('\n[阶段 2/3] 智能对比版本文本差异...');
      const diffResult = runDiff(installedVersion, compareTarget);

      if (diffResult && diffResult.pendingUi && diffResult.pendingUi.length > 0 && !flags.noTranslate) {
        await runAutoTranslate(installedVersion);
      }
    } else {
      console.log('\n[阶段 2/3] 当前为首个本地版本快照，跳过跨版本差异对比。');
    }
  } else {
    console.log('\n[阶段 1~2/3] 快照已为最新，直接进入词典注入构建...');
  }

  // 3. 重新构建并安装
  console.log('\n[阶段 3/3] 注入全量纯中文引擎与最新词典...');
  await patcher.buildPatchedBundle();
  const installed = patcher.installPatched();
  if (!installed) {
    // 退出码 2 表示构建已就绪但目标文件暂时被占锁，交给调用脚本（apply_patch.bat/ps1）接管重试
    process.exit(2);
  }
}

async function main() {
  const { command, positional, flags } = parseCliArgs(process.argv);
  const patcher = new AntigravityPatcher(flags.asar);

  console.log(`========================================================`);
  console.log(`      Antigravity 桌面端深度汉化工具 (v2.1.0)`);
  console.log(`========================================================\n`);

  switch (command) {
    case 'status': {
      const status = patcher.checkStatus();
      console.log(`资源路径: ${status.asarPath}`);
      console.log(`资源存在: ${status.exists ? '是' : '否'}`);
      console.log(`当前版本: ${status.installedVersion || '未知'}${status.isCurrentlyPatched ? ' (已汉化)' : ' (官方原版)'}`);
      console.log(`原始备份: ${status.hasBackup ? `已存在 (v${status.backupVersion || '未知'})` : '尚未备份'}`);
      console.log(`就绪补丁: ${status.hasPatched ? '已构建 (app.asar.patched)' : '未构建'}`);
      break;
    }

    case 'build': {
      await patcher.buildPatchedBundle();
      break;
    }

    case 'install': {
      await patcher.buildPatchedBundle();
      const installed = patcher.installPatched();
      if (!installed) process.exit(2);
      break;
    }

    case 'upgrade': {
      await runSeamlessUpgrade(patcher, flags);
      break;
    }

    case 'restore': {
      const ok = patcher.restoreOriginal();
      if (!ok) process.exit(2);
      break;
    }

    case 'version': {
      require('child_process').execSync(
        `node "${path.join(__dirname, '..', 'tools', 'version-check.js')}"${flags.asar ? ` --asar "${flags.asar}"` : ''}`,
        { stdio: 'inherit' }
      );
      break;
    }

    case 'extract': {
      runExtract(flags.asar || positional[1]);
      break;
    }

    case 'diff': {
      runDiff(positional[1], positional[2]);
      break;
    }

    case 'translate': {
      await runAutoTranslate(positional[1]);
      break;
    }

    default: {
      console.log(`用法: node src/cli.js [upgrade | install | build | restore | status | version | extract | diff | translate] [--asar <path>]`);
      break;
    }
  }
}

main().catch((err) => {
  console.error('\n❌ 执行出错:', err.message);
  process.exit(1);
});
