const fs = require('fs');
const path = require('path');

const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'i18n', 'zh-CN.json'), 'utf8'));
let translatorCode = fs.readFileSync(path.join(__dirname, 'src', 'runtime-translator.js'), 'utf8');

const testEnv = {};
const wrapped = `
const window = { Element: {} };
const document = { readyState: 'complete', body: {} };
class MutationObserver {
  observe() {}
}
${translatorCode.replace('(function() {', '').replace('})();', '')}
testEnv.translateString = translateString;
testEnv.cleanKey = cleanKey;
testEnv.translateDynamicPatterns = translateDynamicPatterns;
`;

const fn = new Function('__I18N_DICTIONARY__', 'testEnv', wrapped);
fn(dict, testEnv);

const testCases = [
  // 图 1
  'Status',
  'Status ✓',

  // 图 2
  'Copy Project Name',
  'Copy 项目名称',
  'Show in File Explorer',

  // 图 3
  'Last 7 days',
  'Last 30 days',
  'Today',
  'Yesterday',
  'Older',

  // 图 4
  'Subtitles',
  'Decorations',
  'Pull Requests',
  'Pull Requests ✓',

  // 聚类同级
  'Copy Conversation Name',
  'Copy 对话名称',
  'Copy Conversation ID',
  'Copy 对话 ID',
  'Show in Finder',
  'Reveal in File Explorer',
  'Open in File Explorer',
  'Last 14 days',
  'Branches',
  'Git Status'
];

console.log('--- TEST BATCH 4 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res.replace(/SSH|ID|Git|PR/g, ''));
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
