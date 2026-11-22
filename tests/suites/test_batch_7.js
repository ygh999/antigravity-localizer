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
  'GPT-OSS will be removed from Antigravity on November 30, 2026.',
  'Claude Sonnet will be removed from Antigravity on December 15, 2026.',

  // 图 2
  'Record Audio Ctrl+M',
  'Record Audio',
  'Stop Recording',

  // 图 3
  'Send Message Enter',
  'Send Message',
  'Submit Prompt Enter',
  'Stop Generating'
];

console.log('--- TEST BATCH 7 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res.replace(/GPT-OSS|Claude|Sonnet|Antigravity|Ctrl\+M|Enter/g, ''));
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
