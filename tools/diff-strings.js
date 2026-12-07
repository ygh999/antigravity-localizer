/**
 * 版本间文本差异对比器 (真实引擎覆盖率校验版)
 * 用法: node tools/diff-strings.js [<新版本号> <旧版本号>]
 *
 * 改进点:
 * 1. 直接复用 runtime-translator.js 与主进程菜单词典判断真实覆盖状态（含正则、忽略大小写、标点剥离、短语）
 * 2. 区分高优先级 UI 文案与底层技术文本，消除误报噪声
 * 3. 输出 snapshots/pending-ui-{newVer}.json 供自动增量翻译流水线消费
 */

const fs = require('fs');
const path = require('path');
const { isUiCandidate } = require('./extract-strings');

const rootDir = path.resolve(__dirname, '..');
const snapshotsDir = path.join(rootDir, 'snapshots');
const dictPath = path.join(rootDir, 'src', 'i18n', 'zh-CN.json');
const translatorPath = path.join(rootDir, 'src', 'runtime-translator.js');

function loadSnapshot(version) {
  const p = path.join(snapshotsDir, `strings-${version}.json`);
  if (!fs.existsSync(p)) {
    console.error(`❌ 未找到快照文件: ${p}`);
    console.error(`   请先运行: npm run extract`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function createTranslatorEvaluator() {
  const dict = fs.existsSync(dictPath)
    ? JSON.parse(fs.readFileSync(dictPath, 'utf8'))
    : { exact: {}, phrases: {}, placeholders: {} };

  const translatorCode = fs.readFileSync(translatorPath, 'utf8');
  const testEnv = {};
  const wrapped = `
const window = { Element: {} };
const document = { readyState: 'complete', body: {} };
class MutationObserver { observe() {} }
${translatorCode.replace('(function() {', '').replace('})();', '')}
testEnv.translateString = translateString;
testEnv.PLACEHOLDER_MAP = PLACEHOLDER_MAP;
`;
  const fn = new Function('__I18N_DICTIONARY__', 'testEnv', wrapped);
  fn(dict, testEnv);

  const exactKeys = new Set(Object.keys(dict.exact || {}));
  const placeholderKeys = new Set(Object.keys(dict.placeholders || {}));

  return function evaluate(text) {
    if (!text) return { covered: false };
    if (placeholderKeys.has(text)) {
      return { covered: true, translation: dict.placeholders[text] };
    }
    const trans = testEnv.translateString(text);
    if (trans !== text) {
      return { covered: true, translation: trans };
    }
    if (exactKeys.has(text)) {
      return { covered: true, translation: dict.exact[text] };
    }
    return { covered: false };
  };
}

function compareVersions(a, b) {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function runDiff(newVerArg, oldVerArg) {
  let newVer = newVerArg;
  let oldVer = oldVerArg;

  if (!newVer || !oldVer) {
    if (!fs.existsSync(snapshotsDir)) {
      console.error('❌ snapshots/ 目录不存在。请先运行 npm run extract');
      process.exit(1);
    }
    const versions = fs.readdirSync(snapshotsDir)
      .filter(f => f.startsWith('strings-') && f.endsWith('.json'))
      .map(f => f.replace('strings-', '').replace('.json', ''))
      .sort(compareVersions);

    if (versions.length < 2) {
      console.error('❌ 需要至少两个版本快照才能对比。');
      return null;
    }

    newVer = newVer || versions[versions.length - 1];
    oldVer = oldVer || versions[versions.length - 2];
  }

  console.log('========================================================');
  console.log('  Antigravity 汉化工具 — 智能版本文本差异对比');
  console.log('========================================================\n');
  console.log(`旧版本: ${oldVer}`);
  console.log(`新版本: ${newVer}\n`);

  const oldSnap = loadSnapshot(oldVer);
  const newSnap = loadSnapshot(newVer);
  const evaluate = createTranslatorEvaluator();

  const oldSet = new Set(oldSnap.strings || []);
  const newSet = new Set(newSnap.strings || []);

  // 建立 string -> 所属文件反查表
  const fileLookup = new Map();
  for (const [file, list] of Object.entries(newSnap.byFile || {})) {
    for (const s of list) {
      if (!fileLookup.has(s)) fileLookup.set(s, []);
      fileLookup.get(s).push(file);
    }
  }

  const newUiSet = new Set(newSnap.uiStrings || []);

  const added = [...newSet].filter(s => !oldSet.has(s));
  const removed = [...oldSet].filter(s => !newSet.has(s));
  const unchanged = [...newSet].filter(s => oldSet.has(s));

  const addedCovered = [];
  const pendingUi = [];
  const pendingInternal = [];

  for (const s of added) {
    const res = evaluate(s);
    if (res.covered) {
      addedCovered.push({ text: s, translation: res.translation });
    } else {
      const files = fileLookup.get(s) || [''];
      const isUi = newUiSet.has(s) || files.some(f => isUiCandidate(s, f));
      if (isUi) {
        pendingUi.push({ text: s, files });
      } else {
        pendingInternal.push({ text: s, files });
      }
    }
  }

  console.log('--- 统计摘要 ---');
  console.log(`旧版字符串总数: ${oldSet.size}`);
  console.log(`新版字符串总数: ${newSet.size}`);
  console.log(`未变化:         ${unchanged.length}`);
  console.log(`新增总计:       ${added.length}`);
  console.log(`  ├─ 已自动覆盖: ${addedCovered.length}`);
  console.log(`  ├─ 待译 UI 文案: ${pendingUi.length}`);
  console.log(`  └─ 内部技术文本: ${pendingInternal.length} (通常无需翻译)`);
  console.log(`删除:           ${removed.length}\n`);

  // 保存机器可读的待翻译清单供 auto-translate.js 使用
  const pendingJsonPath = path.join(snapshotsDir, `pending-ui-${newVer}.json`);
  fs.writeFileSync(
    pendingJsonPath,
    JSON.stringify(
      {
        oldVersion: oldVer,
        newVersion: newVer,
        generatedAt: new Date().toISOString(),
        items: pendingUi
      },
      null,
      2
    ),
    'utf8'
  );

  // 生成人类可读报告
  const reportLines = [];
  reportLines.push(`# 版本差异报告: ${oldVer} → ${newVer}`);
  reportLines.push(`生成时间: ${new Date().toISOString()}`);
  reportLines.push('');
  reportLines.push(`## 统计`);
  reportLines.push(`- 旧版字符串: ${oldSet.size}`);
  reportLines.push(`- 新版字符串: ${newSet.size}`);
  reportLines.push(`- 未变化: ${unchanged.length}`);
  reportLines.push(`- 新增: ${added.length}（已自动覆盖: ${addedCovered.length}，待译 UI 文案: ${pendingUi.length}，内部技术文本: ${pendingInternal.length}）`);
  reportLines.push(`- 删除: ${removed.length}`);
  reportLines.push('');

  if (pendingUi.length > 0) {
    reportLines.push(`## ⚠️ 待翻译的新增 UI 文案 (${pendingUi.length})`);
    reportLines.push('');
    reportLines.push('以下文案高概率在客户端界面中可见且尚未被词典/正则覆盖（可运行 `npm run upgrade` 自动补译）：');
    reportLines.push('');
    for (const item of pendingUi.sort((a, b) => a.text.localeCompare(b.text))) {
      reportLines.push(`- \`${item.text}\` _(${item.files[0]})_`);
    }
    reportLines.push('');
  }

  if (addedCovered.length > 0) {
    reportLines.push(`## ✅ 已自动覆盖的新增文本 (${addedCovered.length})`);
    reportLines.push('');
    for (const item of addedCovered.sort((a, b) => a.text.localeCompare(b.text))) {
      reportLines.push(`- \`${item.text}\` → \`${item.translation}\``);
    }
    reportLines.push('');
  }

  if (pendingInternal.length > 0) {
    reportLines.push(`## ℹ️ 已过滤的内部技术/日志文本 (${pendingInternal.length})`);
    reportLines.push('');
    for (const item of pendingInternal.slice(0, 80)) {
      reportLines.push(`- \`${item.text}\``);
    }
    if (pendingInternal.length > 80) {
      reportLines.push(`- ... 及另外 ${pendingInternal.length - 80} 条`);
    }
    reportLines.push('');
  }

  const reportPath = path.join(snapshotsDir, `diff-report-${oldVer}-${newVer}.md`);
  fs.writeFileSync(reportPath, reportLines.join('\n'), 'utf8');
  console.log(`📄 差异报告已保存: ${reportPath}`);

  if (pendingUi.length === 0) {
    console.log('\n✅ 新版本所有 UI 文案均已被现有词典与动态引擎覆盖，无需补录任何汉字，可直接无缝升级！');
  } else {
    console.log(`\n⚠️ 发现 ${pendingUi.length} 条真正新增的待译 UI 文案（前 10 条预览）:`);
    for (const item of pendingUi.slice(0, 10)) {
      console.log(`  - "${item.text}"`);
    }
    console.log('\n👉 运行 npm run upgrade 或双击 apply_patch.bat 可自动完成增量翻译与重打包。');
  }

  return {
    oldVer,
    newVer,
    addedCount: added.length,
    coveredCount: addedCovered.length,
    pendingUi,
    pendingJsonPath,
    reportPath
  };
}

if (require.main === module) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  runDiff(args[0], args[1]);
}

module.exports = { runDiff };
