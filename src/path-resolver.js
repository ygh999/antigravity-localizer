/**
 * 通用 Antigravity 安装路径与命令行参数解析器
 * 不包含任何硬编码本机用户名或绝对盘符路径，适用于任意用户的 Windows / macOS / Linux 环境。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * 获取所有可能的 Antigravity app.asar 候选路径
 */
function getAsarCandidates() {
  const candidates = [];

  if (process.env.ANTIGRAVITY_ASAR_PATH) {
    candidates.push(process.env.ANTIGRAVITY_ASAR_PATH);
  }

  if (process.platform === 'win32') {
    const localAppData =
      process.env.LOCALAPPDATA ||
      path.join(process.env.USERPROFILE || os.homedir(), 'AppData', 'Local');
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    candidates.push(
      path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar'),
      path.join(localAppData, 'Programs', 'Antigravity', 'resources', 'app.asar'),
      path.join(localAppData, 'antigravity', 'resources', 'app.asar'),
      path.join(programFiles, 'Antigravity', 'resources', 'app.asar'),
      path.join(programFiles, 'antigravity', 'resources', 'app.asar'),
      path.join(programFilesX86, 'Antigravity', 'resources', 'app.asar')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Antigravity.app/Contents/Resources/app.asar',
      path.join(os.homedir(), 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app.asar')
    );
  } else {
    candidates.push(
      '/usr/lib/antigravity/resources/app.asar',
      '/opt/Antigravity/resources/app.asar',
      path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources', 'app.asar')
    );
  }

  // 去重
  return [...new Set(candidates)];
}

/**
 * 自动解析当前用户的 app.asar 路径
 * @param {string} [explicitPath] 用户显式指定的路径（可以是 app.asar 文件或安装目录）
 * @returns {string}
 */
function resolveAsarPath(explicitPath) {
  if (explicitPath) {
    let resolved = path.resolve(explicitPath);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      const direct = path.join(resolved, 'app.asar');
      const underResources = path.join(resolved, 'resources', 'app.asar');
      if (fs.existsSync(direct)) return direct;
      if (fs.existsSync(underResources)) return underResources;
    }
    return resolved;
  }

  const candidates = getAsarCandidates();
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  // 未找到时返回平台标准默认路径以便上层展示明确提示
  return candidates[0];
}

/**
 * 解析通用 CLI 参数
 */
function parseCliArgs(argv) {
  const args = argv.slice(2);
  const positional = [];
  const flags = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--asar' && i + 1 < args.length) {
      flags.asar = args[++i];
    } else if (arg.startsWith('--asar=')) {
      flags.asar = arg.slice('--asar='.length);
    } else if (arg === '--no-translate') {
      flags.noTranslate = true;
    } else if (arg === '--force-build') {
      flags.forceBuild = true;
    } else if (arg === '--quiet') {
      flags.quiet = true;
    } else if (!arg.startsWith('--')) {
      positional.push(arg);
    }
  }

  return {
    command: positional[0] || 'install',
    positional,
    flags
  };
}

module.exports = {
  getAsarCandidates,
  resolveAsarPath,
  parseCliArgs
};
