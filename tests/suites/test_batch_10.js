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
testEnv.PLACEHOLDER_MAP = PLACEHOLDER_MAP;
`;

const fn = new Function('__I18N_DICTIONARY__', 'testEnv', wrapped);
fn(dict, testEnv);

const testCases = [
  // 占位符
  'Describe the bug you encountered...',
  'Please list the steps to reproduce the issue',

  // 标题
  'Steps to Reproduce',
  'Steps to reproduce',

  // 附件
  'Attach a screenshot (optional)',
  'Attach a screenshot',
  'Attach Antigravity server logs',

  // 动态邮箱复选框
  'Send feedback as ygh6660106@gmail.com',
  'Send feedback as user@example.com',

  // 底部法律条款
  'Visit Legal Help to ask for content changes for legal reasons.',
  'Visit Legal Help to ask for content changes for legal reasons',
  'Legal Help'
];

console.log('--- TEST BATCH 10 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res.replace(/Antigravity|ygh6660106@gmail\.com|user@example\.com/g, ''));
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
