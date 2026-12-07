/**
 * 文本快照提取器 (JS 词法扫描增强版)
 * 用法: node tools/extract-strings.js [--asar <path>]
 *
 * 特点:
 * 1. 自动识别干净的官方原版 app.asar（若当前已打补丁，则自动读取同版本 app.asar.bak 或剥离注入代码）
 * 2. 使用正规 JS 词法状态机提取字符串字面量，彻底杜绝反引号跨行匹配导致的 JS 代码碎片噪声
 * 3. 智能识别面向用户的原生 UI 模块（menu/tray/wizard/consent/updater 等）并区分内部技术文本
 */

const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');
const { resolveAsarPath, parseCliArgs } = require('../src/path-resolver');
const { getAsarVersion, isPatchedAsar } = require('../src/patcher');

const snapshotsDir = path.join(__dirname, '..', 'snapshots');
const metaPath = path.join(__dirname, '..', 'patch-meta.json');

const UI_FILE_RE = /^(dist\/(menu|tray|main|preload|loadingOverlay|provisionSplash|updater|deviceChooser|externalUrl|customWindowControls|webauthn|webviewPopupSecurity)\.js|dist\/ideInstall\/(wizard|wizardHtml|constants)\.js|dist\/remote\/(disconnectedPage|sshPrompts|sshErrorText|hostQuestions)\.js|dist\/computer\/(appConsent|permissionGuide|computerTray|desktopTrayController|overlay)\.js)$/i;
const SKIP_DIR_RE = /^dist\/(__mocks__|proto|test|vendor|computerActuator)\//i;
const NON_UI_FILE_RE = /^dist\/(chromePaths|qrEncoder|guestFrameBridge|guestFileAttachment|guestWebMcpController|chromeCookieImportIpc)\b/i;

/**
 * 精准判定字符串是否为有价值的自然语言 UI 文本
 */
function isNaturalLanguage(str) {
  if (!str || typeof str !== 'string') return false;
  const trimmed = str.trim();
  if (trimmed.length < 2 || trimmed.length > 350) return false;

  // 排除纯数字、纯标点、纯空白
  if (/^\d+$/.test(trimmed)) return false;
  if (!/[a-zA-Z]/.test(trimmed)) return false;

  // 排除含明显 JS 源码特征的多行或代码片段
  if (/[\r\n]/.test(trimmed)) {
    if (/(=>|;\s*$|\b(const|let|var|function|return|await|async|throw|catch)\b|===|!==)/.test(trimmed)) {
      return false;
    }
  }
  if (/(=>|function\s*\(|return\s+|typeof\s+|instanceof\s+|===|!==|\?\.\s*[a-zA-Z])/.test(trimmed)) return false;
  if (/^\s*[\{\}\[\]\(\);,&|:]/.test(trimmed)) return false;

  // 排除路径、URL、协议、文件扩展名
  if (/^[\/\\~.]/.test(trimmed)) return false;
  if (/^(https?|wss?|file|chrome|devtools|antigravity|mailto|data):/i.test(trimmed)) return false;
  if (/^[a-zA-Z0-9_.-]+\.(js|ts|json|html|css|png|jpg|svg|ico|exe|dll|asar|bak|log|md|txt|sh|bat|ps1)$/i.test(trimmed)) return false;

  // 排除代码标识符 (camelCase / PascalCase 无空格单体 / snake_case / kebab-case / 全大写常量)
  if (!/\s/.test(trimmed)) {
    if (/^[A-Z0-9_]{2,}$/.test(trimmed)) return false; // CONST_NAME
    if (/^[a-z]+[A-Z][a-zA-Z0-9]*$/.test(trimmed)) return false; // camelCase
    if (/^[a-z0-9]+([_-][a-z0-9]+)+$/i.test(trimmed)) return false; // snake_case / kebab-case
    if (/^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9_]+)+$/.test(trimmed)) return false; // foo.bar.baz
    if (/^--?[a-zA-Z0-9-]+$/.test(trimmed)) return false; // CLI flags
    if (/^[a-z0-9]+:[a-z0-9:-]+$/i.test(trimmed)) return false; // IPC channel
  }

  // 排除 CSS / HTML / SQL / 日志标签
  if (/^<[a-zA-Z!/]/.test(trimmed)) return false;
  if (/^(on[A-Z]|data-|aria-)/.test(trimmed)) return false;
  if (/^(true|false|null|undefined|NaN|Infinity|utf8|utf-8|hex|base64|binary|ascii)$/i.test(trimmed)) return false;
  if (/^\[(ComputerUse|desktopHost|Actuator|Remote|Updater|Auth|Browser|Main|Tray)\]/i.test(trimmed)) return false;
  if (/^(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|PRAGMA)\s+/i.test(trimmed)) return false;

  return true;
}

/**
 * 进一步判断是否为高度面向终端用户的 UI 文案（适合作为待翻译对象）
 */
function isUiCandidate(str, normFilePath) {
  if (!isNaturalLanguage(str)) return false;
  const trimmed = str.trim();

  // 来自明确的原生 UI 模块（菜单/托盘/向导/权限提示/断连页）
  const inUiFile = UI_FILE_RE.test(normFilePath);

  if (NON_UI_FILE_RE.test(normFilePath)) return false;

  // 排除技术日志（以冒号结尾的 console.error 前缀）、ERR_ 错误码及程序子路径（如 Google/Chrome Beta）
  if (/^ERR_[A-Z0-9_]+/i.test(trimmed)) return false;
  if (/:\s*$/.test(trimmed) && /^(Error|Failed|Cannot|Unable|Warning)\b/i.test(trimmed)) return false;
  if (/^[A-Za-z0-9._-]+\/[A-Za-z0-9._\-\s]+$/.test(trimmed) && !inUiFile) return false;
  if (/\b(CTAP2|CBOR|CDP|CableCrypter|caBLEv2|webContents|WebContentsView|isolate|isolated world)\b/.test(trimmed)) return false;

  // 如果包含内部调试关键字或括号占位模板且不在 UI 文件里，降低权重
  if (!inUiFile && /\$\{[^}]+\}/.test(trimmed)) return false;
  if (!inUiFile && /^[a-z]+(\s+[a-z0-9_]+)*$/.test(trimmed) && !/\s/.test(trimmed)) {
    // 非 UI 文件里的单个全小写单词大多是方法名、事件名、属性键（如 'click', 'close', 'change'）
    return false;
  }

  // 含有空格的自然英文短语（至少含一个 2 字母以上单词，且首字母大写或句子形式）
  if (/\s/.test(trimmed) && /^[A-Z]/.test(trimmed)) {
    // 排除纯技术报错堆栈前缀
    if (/^(Error|Failed|Cannot|Invalid|Missing|Unexpected)\s+[a-z_]+\(/i.test(trimmed)) return false;
    return true;
  }

  // 在明确 UI 文件中出现的大写开头词组或带省略号的菜单项
  if (inUiFile && /^[A-Z][a-zA-Z0-9\s&.,'’\-!?()…/]+$/.test(trimmed)) {
    return true;
  }

  return false;
}

/**
 * 剥离我们自己注入到 preload.js / menu.js 的汉化代码块，保证只分析官方代码
 */
function stripInjectedCode(code, normPath) {
  if (normPath === 'dist/preload.js') {
    const markers = ['// === [ANTIGRAVITY_LOCALIZER_PRELOAD_START] ===', '/**\n * Antigravity'];
    for (const m of markers) {
      const idx = code.indexOf(m);
      if (idx !== -1) return code.slice(0, idx);
    }
  }
  if (normPath === 'dist/menu.js') {
    const markers = ['// === [ANTIGRAVITY_LOCALIZER_MENU_START] ===', '// Antigravity 全局菜单深度本地化劫持'];
    for (const m of markers) {
      const idx = code.indexOf(m);
      if (idx !== -1) return code.slice(0, idx);
    }
  }
  return code;
}

/**
 * 正规 JS 词法状态机提取字符串字面量
 * 正确处理注释、正则表达式字面量、转义字符与模板字符串，绝不发生跨行误吞源码
 */
function extractStringsFromJS(code) {
  const strings = new Set();
  const len = code.length;
  let i = 0;
  let lastSignificantChar = ';';

  const REGEX_PREV_CHARS = new Set(['(', '=', ',', ':', '[', '!', '&', '|', '?', '{', '}', ';', '\n', '\r', '+', '-', '*', '/', '%', '^', '~', '<', '>']);

  function unescapeBasic(raw) {
    return raw
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\`/g, '`')
      .replace(/\\\\/g, '\\');
  }

  while (i < len) {
    const ch = code[i];

    // 空白符
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i++;
      continue;
    }

    // 注释或除法或正则
    if (ch === '/') {
      const next = code[i + 1];
      if (next === '/') {
        i += 2;
        while (i < len && code[i] !== '\n') i++;
        continue;
      }
      if (next === '*') {
        i += 2;
        while (i < len && !(code[i] === '*' && code[i + 1] === '/')) i++;
        i += 2;
        continue;
      }
      // 判断是否为正则字面量
      if (REGEX_PREV_CHARS.has(lastSignificantChar)) {
        i++;
        let inClass = false;
        while (i < len) {
          const rc = code[i];
          if (rc === '\\') {
            i += 2;
            continue;
          }
          if (rc === '[') inClass = true;
          else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) {
            i++;
            while (i < len && /[a-zA-Z]/.test(code[i])) i++;
            break;
          } else if (rc === '\n' || rc === '\r') {
            // 非法未闭合正则，及时止损
            break;
          }
          i++;
        }
        lastSignificantChar = ')';
        continue;
      }
    }

    // 单引号或双引号字符串
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      const start = i;
      let valid = true;
      while (i < len) {
        const sc = code[i];
        if (sc === '\\') {
          i += 2;
          continue;
        }
        if (sc === '\n' || sc === '\r') {
          valid = false;
          break;
        }
        if (sc === quote) {
          break;
        }
        i++;
      }
      if (valid && i < len && code[i] === quote) {
        const raw = code.slice(start, i);
        const val = unescapeBasic(raw);
        if (isNaturalLanguage(val)) {
          strings.add(val);
        }
        i++;
      }
      lastSignificantChar = ')';
      continue;
    }

    // 反引号模板字符串 (仅收集无动态插值的纯静态短文本)
    if (ch === '`') {
      i++;
      const start = i;
      let hasExpr = false;
      let depth = 0;
      while (i < len) {
        const tc = code[i];
        if (tc === '\\') {
          i += 2;
          continue;
        }
        if (tc === '$' && code[i + 1] === '{') {
          hasExpr = true;
          depth = 1;
          i += 2;
          while (i < len && depth > 0) {
            if (code[i] === '\\') { i += 2; continue; }
            if (code[i] === '{') depth++;
            else if (code[i] === '}') depth--;
            i++;
          }
          continue;
        }
        if (tc === '`') {
          break;
        }
        i++;
      }
      if (!hasExpr && i < len && code[i] === '`') {
        const raw = code.slice(start, i);
        const val = unescapeBasic(raw);
        if (isNaturalLanguage(val)) {
          strings.add(val);
        }
      }
      if (i < len) i++;
      lastSignificantChar = ')';
      continue;
    }

    lastSignificantChar = ch;
    i++;
  }

  return strings;
}

function selectCleanAsar(targetAsar) {
  const backupPath = path.join(path.dirname(targetAsar), 'app.asar.bak');
  if (!isPatchedAsar(targetAsar)) {
    return targetAsar;
  }
  if (fs.existsSync(backupPath) && !isPatchedAsar(backupPath)) {
    const tv = getAsarVersion(targetAsar);
    const bv = getAsarVersion(backupPath);
    if (!tv || !bv || tv === bv) {
      return backupPath;
    }
  }
  return targetAsar;
}

function runExtract(explicitAsarPath) {
  const targetAsar = resolveAsarPath(explicitAsarPath);

  console.log('========================================================');
  console.log('  Antigravity 汉化工具 — 智能文本快照提取');
  console.log('========================================================\n');

  if (!fs.existsSync(targetAsar)) {
    console.error('❌ 未找到 app.asar: ' + targetAsar);
    process.exit(1);
  }

  const sourceAsar = selectCleanAsar(targetAsar);
  const version = getAsarVersion(sourceAsar) || 'unknown';

  console.log(`源包路径: ${sourceAsar}${sourceAsar !== targetAsar ? ' (干净官方备份)' : ''}`);
  console.log(`检测版本: ${version}\n`);

  const fileList = asar.listPackage(sourceAsar);
  const jsFiles = fileList.filter(f => {
    const norm = f.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!norm.endsWith('.js') || !norm.startsWith('dist/')) return false;
    if (SKIP_DIR_RE.test(norm)) return false;
    return true;
  });

  console.log(`有效 JS 模块数: ${jsFiles.length}`);

  const allStrings = new Set();
  const uiStrings = new Set();
  const fileStringMap = {};

  for (const jsFile of jsFiles) {
    try {
      const cleanPath = jsFile.replace(/\\/g, '/').replace(/^\/+/, '');
      const rawCode = asar.extractFile(sourceAsar, cleanPath).toString('utf8');
      const code = stripInjectedCode(rawCode, cleanPath);
      const strings = extractStringsFromJS(code);

      if (strings.size > 0) {
        fileStringMap[cleanPath] = [...strings];
        for (const s of strings) {
          allStrings.add(s);
          if (isUiCandidate(s, cleanPath)) {
            uiStrings.add(s);
          }
        }
      }
    } catch (e) {
      // 跳过无法读取的文件
    }
  }

  console.log(`提取自然语言字符串: ${allStrings.size} 条`);
  console.log(`其中高可信 UI 文案: ${uiStrings.size} 条\n`);

  if (!fs.existsSync(snapshotsDir)) {
    fs.mkdirSync(snapshotsDir, { recursive: true });
  }

  const sanitizedAsarPath = process.env.USERPROFILE
    ? sourceAsar.replace(process.env.USERPROFILE, '%USERPROFILE%')
    : sourceAsar;

  const snapshotData = {
    version,
    extractedAt: new Date().toISOString(),
    asarPath: sanitizedAsarPath,
    totalStrings: allStrings.size,
    totalUiStrings: uiStrings.size,
    totalFiles: jsFiles.length,
    strings: [...allStrings].sort(),
    uiStrings: [...uiStrings].sort(),
    byFile: fileStringMap
  };

  const snapshotPath = path.join(snapshotsDir, `strings-${version}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshotData, null, 2), 'utf8');
  console.log(`✅ 快照已保存: ${snapshotPath}`);

  let meta = {};
  if (fs.existsSync(metaPath)) {
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
  }
  meta.lastSnapshotVersion = version;
  meta.lastSnapshotAt = new Date().toISOString();
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');

  return snapshotData;
}

if (require.main === module) {
  const { flags, positional } = parseCliArgs(process.argv);
  runExtract(flags.asar || positional[0]);
}

module.exports = {
  runExtract,
  extractStringsFromJS,
  isNaturalLanguage,
  isUiCandidate
};
