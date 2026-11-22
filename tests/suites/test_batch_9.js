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
  'Start Voice mode',
  'Stop Voice mode',
  'Voice mode',

  // 图 2
  'Feedback Type',
  'Bug Report',
  'Feature Request',
  'Auth and Billing',
  'Remote Control Issue',
  'General Feedback',
  'Description',
  'Please describe the issue in detail. The more actionable your feedback, the quicker our team can address your request. Some helpful information includes:',
  'Steps to reproduce the issue',
  '• Steps to reproduce the issue',
  'Expected behavior',
  '• Expected behavior',
  'Actual behavior',
  '• Actual behavior',
  'Any error messages',
  '• Any error messages',
  'Any relevant information',
  '• Any relevant information',

  // 聚类同级
  'Submit Feedback',
  'Feedback submitted successfully',
  'Attach screenshot',
  'Include logs'
];

console.log('--- TEST BATCH 9 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res);
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
