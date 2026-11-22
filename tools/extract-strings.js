/**
 * 文本快照提取器
 * 用法: node extract-strings.js [asar-path]
 *
 * 从 app.asar 中解包所有 JS 文件，提取"类自然语言"字符串字面量，
 * 生成版本化的文本快照文件 snapshots/strings-{version}.json
 *
 * 用途: 版本升级时，对比新旧快照找出新增/修改/删除的 UI 文本。
 */

const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');

const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local');
const defaultAsarPath = path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar');
const asarPath = process.argv[2] || defaultAsarPath;

const snapshotsDir = path.join(__dirname, '..', 'snapshots');
const metaPath = path.join(__dirname, '..', 'patch-meta.json');

// 判断字符串是否为"类自然语言"（需要翻译的 UI 文本）
function isNaturalLanguage(str) {
  if (!str || str.length < 2 || str.length > 500) return false;

  // 排除纯数字、纯标点、纯空白
  if (/^\d+$/.test(str)) return false;
  if (/^[^a-zA-Z\u4e00-\u9fff]+$/.test(str)) return false;

  // 排除文件路径、URL、代码标识符
  if (/^[\/\\]/.test(str)) return false;
  if (/^https?:\/\//.test(str)) return false;
  if (/^[a-z][a-zA-Z0-9]*\.[a-z]/.test(str)) return false;  // foo.bar 形式
  if (/^[A-Z_]{3,}$/.test(str)) return false;  // 全大写常量
  if (/[{}()=>]/.test(str) && str.length < 20) return false;  // 短代码片段

  // 排除 CSS 类名、HTML 标签
  if (/^\.[a-z]/.test(str)) return false;
  if (/^<[a-z]/.test(str)) return false;

  // 排除事件名、属性名
  if (/^on[A-Z]/.test(str)) return false;
  if (/^data-/.test(str)) return false;
  if (/^aria-/.test(str)) return false;

  // 排除常见代码字面量
  if (/^(true|false|null|undefined|NaN|Infinity)$/.test(str)) return false;

  // 必须包含至少一个英文字母或中文字符
  if (!/[a-zA-Z\u4e00-\u9fff]/.test(str)) return false;

  // 包含空格或大写开头的短语，更可能是 UI 文本
  return true;
}

// 从 JS 源码中提取所有字符串字面量
function extractStringsFromJS(code) {
  const strings = new Set();

  // 匹配单引号字符串
  const singleQuoteRe = /'([^'\\]|\\.)*'/g;
  // 匹配双引号字符串
  const doubleQuoteRe = /"([^"\\]|\\.)*"/g;

  let match;

  while ((match = singleQuoteRe.exec(code)) !== null) {
    const raw = match[0].slice(1, -1);
    const unescaped = raw.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    if (isNaturalLanguage(unescaped)) {
      strings.add(unescaped);
    }
  }

  while ((match = doubleQuoteRe.exec(code)) !== null) {
    const raw = match[0].slice(1, -1);
    const unescaped = raw.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    if (isNaturalLanguage(unescaped)) {
      strings.add(unescaped);
    }
  }

  return strings;
}

function main() {
  console.log('========================================================');
  console.log('  Antigravity 汉化工具 — 文本快照提取');
  console.log('========================================================\n');

  if (!fs.existsSync(asarPath)) {
    console.error('❌ 未找到 app.asar: ' + asarPath);
    process.exit(1);
  }

  // 获取版本号
  let version = 'unknown';
  try {
    const pkgBuf = asar.extractFile(asarPath, 'package.json');
    const pkg = JSON.parse(pkgBuf.toString('utf8'));
    version = pkg.version || 'unknown';
  } catch (e) {
    console.warn('⚠️ 无法读取版本号，使用 "unknown"');
  }

  console.log(`目标文件: ${asarPath}`);
  console.log(`检测版本: ${version}\n`);

  // 列出所有文件
  const fileList = asar.listPackage(asarPath);
  const jsFiles = fileList.filter(f => {
    const norm = f.replace(/\\/g, '/');
    return norm.endsWith('.js') && (norm.startsWith('/dist/') || norm.startsWith('dist/'));
  });

  console.log(`JS 文件数: ${jsFiles.length}`);

  const allStrings = new Set();
  const fileStringMap = {};

  for (const jsFile of jsFiles) {
    try {
      const cleanPath = jsFile.replace(/^[/\\]+/, '');
      const code = asar.extractFile(asarPath, cleanPath).toString('utf8');
      const strings = extractStringsFromJS(code);
      fileStringMap[cleanPath] = [...strings];
      for (const s of strings) {
        allStrings.add(s);
      }
    } catch (e) {
      // 跳过无法读取的文件
    }
  }

  console.log(`提取到类自然语言字符串: ${allStrings.size} 条\n`);

  // 保存快照
  if (!fs.existsSync(snapshotsDir)) {
    fs.mkdirSync(snapshotsDir, { recursive: true });
  }

  const snapshotData = {
    version,
    extractedAt: new Date().toISOString(),
    asarPath,
    totalStrings: allStrings.size,
    totalFiles: jsFiles.length,
    strings: [...allStrings].sort(),
    byFile: fileStringMap
  };

  const snapshotPath = path.join(snapshotsDir, `strings-${version}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshotData, null, 2), 'utf8');
  console.log(`✅ 快照已保存: ${snapshotPath}`);

  // 更新元数据
  let meta = {};
  if (fs.existsSync(metaPath)) {
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
  }
  meta.lastSnapshotVersion = version;
  meta.lastSnapshotAt = new Date().toISOString();
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');

  console.log(`\n提示: 使用 node diff-strings.js ${version} <旧版本号> 对比差异`);
}

main();
