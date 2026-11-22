#!/usr/bin/env node

/**
 * Antigravity 汉化工具 CLI
 */

const { AntigravityPatcher } = require('./patcher');

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'install';

  const patcher = new AntigravityPatcher();

  console.log(`========================================================`);
  console.log(`      Antigravity 桌面端深度汉化工具 (v1.0.0)`);
  console.log(`========================================================\n`);

  switch (command) {
    case 'status': {
      const status = patcher.checkStatus();
      console.log(`资源路径: ${status.asarPath}`);
      console.log(`资源存在: ${status.exists ? '是' : '否'}`);
      console.log(`原始备份: ${status.hasBackup ? '已存在 (.bak)' : '尚未备份'}`);
      console.log(`就绪补丁: ${status.hasPatched ? '已构建 (app.asar.patched)' : '未构建'}`);
      break;
    }

    case 'build': {
      await patcher.buildPatchedBundle();
      break;
    }

    case 'install': {
      await patcher.buildPatchedBundle();
      patcher.installPatched();
      break;
    }

    case 'restore': {
      patcher.restoreOriginal();
      break;
    }

    default: {
      if (command === 'version') {
        // 委派给独立脚本
        require('child_process').execSync('node ' + require('path').join(__dirname, '..', 'tools', 'version-check.js'), { stdio: 'inherit' });
      } else if (command === 'extract') {
        require('child_process').execSync('node ' + require('path').join(__dirname, '..', 'tools', 'extract-strings.js'), { stdio: 'inherit' });
      } else if (command === 'diff') {
        const diffArgs = args.slice(1).join(' ');
        require('child_process').execSync('node ' + require('path').join(__dirname, '..', 'tools', 'diff-strings.js') + ' ' + diffArgs, { stdio: 'inherit' });
      } else if (command === 'upgrade') {
        // 自动检测版本变更 → 更新备份 → 重新构建 → 安装
        console.log('[升级模式] 检测版本变更并重新构建汉化补丁...\n');
        await patcher.buildPatchedBundle();
        patcher.installPatched();
      } else {
        console.log(`用法: node src/cli.js [install | build | restore | status | version | extract | diff | upgrade]`);
      }
      break;
    }
  }
}

main().catch((err) => {
  console.error('\n❌ 执行出错:', err.message);
  process.exit(1);
});
