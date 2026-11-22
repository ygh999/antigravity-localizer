/**
 * 版本间文本差异对比器
 * 用法: node diff-strings.js <新版本号> <旧版本号>
 * 示例: node diff-strings.js 1.2.0 1.1.0
 *
 * 对比 snapshots/ 目录下两个版本的文本快照，
 * 生成变更报告：新增 / 删除 / 仅在新版出现的字符串。
 * 重点标注尚未被 zh-CN.json 覆盖的新增字符串。
 */

const fs = require('fs');
const path = require('path');

const snapshotsDir = path.join(__dirname, '..', 'snapshots');
const dictPath = path.join(__dirname, '..', 'src', 'i18n', 'zh-CN.json');

function loadSnapshot(version) {
  const p = path.join(snapshotsDir, `strings-${version}.json`);
  if (!fs.existsSync(p)) {
    console.error(`❌ 未找到快照文件: ${p}`);
    console.error(`   请先运行: node extract-strings.js`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function loadDict() {
  if (!fs.existsSync(dictPath)) return { exact: {}, phrases: {}, placeholders: {} };
  return JSON.parse(fs.readFileSync(dictPath, 'utf8'));
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    // 自动查找 snapshots/ 下最近的两个版本
    if (!fs.existsSync(snapshotsDir)) {
      console.error('❌ snapshots/ 目录不存在。请先运行 node extract-strings.js');
      process.exit(1);
    }
    const files = fs.readdirSync(snapshotsDir)
      .filter(f => f.startsWith('strings-') && f.endsWith('.json'))
      .sort();

    if (files.length < 2) {
      console.error('❌ 需要至少两个版本快照才能对比。');
      console.error('用法: node diff-strings.js <新版本号> <旧版本号>');
      process.exit(1);
    }

    const newVer = files[files.length - 1].replace('strings-', '').replace('.json', '');
    const oldVer = files[files.length - 2].replace('strings-', '').replace('.json', '');
    console.log(`自动选择: 新版 ${newVer}, 旧版 ${oldVer}\n`);
    args[0] = newVer;
    args[1] = oldVer;
  }

  const [newVer, oldVer] = args;

  console.log('========================================================');
  console.log('  Antigravity 汉化工具 — 版本文本差异对比');
  console.log('========================================================\n');
  console.log(`旧版本: ${oldVer}`);
  console.log(`新版本: ${newVer}\n`);

  const oldSnap = loadSnapshot(oldVer);
  const newSnap = loadSnapshot(newVer);
  const dict = loadDict();

  const oldSet = new Set(oldSnap.strings);
  const newSet = new Set(newSnap.strings);

  // 计算差集
  const added = [...newSet].filter(s => !oldSet.has(s));
  const removed = [...oldSet].filter(s => !newSet.has(s));
  const unchanged = [...newSet].filter(s => oldSet.has(s));

  // 检查新增字符串是否已被词典覆盖
  const allDictKeys = new Set([
    ...Object.keys(dict.exact || {}),
    ...Object.keys(dict.phrases || {}),
    ...Object.keys(dict.placeholders || {})
  ]);

  const addedCovered = added.filter(s => allDictKeys.has(s));
  const addedUncovered = added.filter(s => !allDictKeys.has(s));

  console.log('--- 统计摘要 ---');
  console.log(`旧版字符串总数: ${oldSet.size}`);
  console.log(`新版字符串总数: ${newSet.size}`);
  console.log(`未变化:         ${unchanged.length}`);
  console.log(`新增:           ${added.length} (已覆盖: ${addedCovered.length}, 待翻译: ${addedUncovered.length})`);
  console.log(`删除:           ${removed.length}`);
  console.log('');

  // 生成报告
  const reportLines = [];
  reportLines.push(`# 版本差异报告: ${oldVer} → ${newVer}`);
  reportLines.push(`生成时间: ${new Date().toISOString()}`);
  reportLines.push('');
  reportLines.push(`## 统计`);
  reportLines.push(`- 旧版字符串: ${oldSet.size}`);
  reportLines.push(`- 新版字符串: ${newSet.size}`);
  reportLines.push(`- 未变化: ${unchanged.length}`);
  reportLines.push(`- 新增: ${added.length} (已覆盖: ${addedCovered.length}, 待翻译: ${addedUncovered.length})`);
  reportLines.push(`- 删除: ${removed.length}`);
  reportLines.push('');

  if (addedUncovered.length > 0) {
    reportLines.push(`## ⚠️ 待翻译的新增字符串 (${addedUncovered.length})`);
    reportLines.push('');
    reportLines.push('以下字符串在新版中出现但尚未被词典覆盖，需要判断是否需要翻译：');
    reportLines.push('');
    for (const s of addedUncovered.sort()) {
      reportLines.push(`- \`${s}\``);
    }
    reportLines.push('');
  }

  if (addedCovered.length > 0) {
    reportLines.push(`## ✅ 已覆盖的新增字符串 (${addedCovered.length})`);
    reportLines.push('');
    for (const s of addedCovered.sort()) {
      reportLines.push(`- \`${s}\` → \`${dict.exact[s] || dict.phrases[s] || dict.placeholders[s]}\``);
    }
    reportLines.push('');
  }

  if (removed.length > 0) {
    reportLines.push(`## 🗑️ 已删除的字符串 (${removed.length})`);
    reportLines.push('');
    reportLines.push('以下字符串在新版中不再出现，可考虑从词典中清理：');
    reportLines.push('');
    for (const s of removed.sort().slice(0, 100)) {
      const hasTranslation = allDictKeys.has(s);
      reportLines.push(`- \`${s}\`${hasTranslation ? ' (词典中有对应翻译)' : ''}`);
    }
    if (removed.length > 100) {
      reportLines.push(`- ... 及另外 ${removed.length - 100} 条`);
    }
    reportLines.push('');
  }

  const reportPath = path.join(snapshotsDir, `diff-report-${oldVer}-${newVer}.md`);
  fs.writeFileSync(reportPath, reportLines.join('\n'), 'utf8');
  console.log(`📄 差异报告已保存: ${reportPath}`);

  if (addedUncovered.length > 0) {
    console.log('');
    console.log(`⚠️ 有 ${addedUncovered.length} 条新增字符串尚未被词典覆盖。`);
    console.log('   请查看报告，将需要翻译的条目添加到 src/i18n/zh-CN.json');
    console.log('');
    console.log('前 10 条待翻译字符串预览:');
    for (const s of addedUncovered.slice(0, 10)) {
      console.log(`  "${s}"`);
    }
    if (addedUncovered.length > 10) {
      console.log(`  ... 及另外 ${addedUncovered.length - 10} 条`);
    }
  } else if (added.length > 0) {
    console.log('\n✅ 所有新增字符串均已被词典覆盖，可直接重新构建。');
  } else {
    console.log('\n✅ 未检测到文本变更，可直接重新应用补丁。');
  }
}

main();
