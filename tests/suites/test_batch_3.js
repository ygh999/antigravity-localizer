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
  'Display Options',
  
  // 图 2
  'Group By',
  'Sort Conversations',
  'Sort Projects',
  'Display',
  'Auto Pin',
  'Archived Only',

  // 图 3
  'Last Updated',
  'Last Prompt',
  'Custom Order',

  // 图 4
  'Create New Project',

  // 图 5
  'New Project',
  'SSH Host...',
  'SSH Host',

  // 图 6
  'Conversation Name',
  'Conversation ID',
  'Project Name',

  // 图 7
  'New Conversation in Project',
  '新建对话 in Project',

  // 图 8
  'Replace with New',

  // 聚类同级
  'Alphabetical',
  'Show Archived',
  'Hide Archived',
  'Pinned Only',
  'All Conversations',
  'Connect to SSH Host...',
  'Project ID'
];

console.log('--- TEST BATCH 3 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res.replace(/SSH|ID|Git/g, '')); // 排除专业缩写
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
