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
  'Thinking effort',
  'Thinking effort ⓘ',
  'Controls how much time and quota the model spends reasoning before responding. Higher effort improves accuracy on hard problems, at the cost of slower responses and higher quota use.',

  // 图 2
  'Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 30, 2026.',

  // 图 3
  'Gemini 4 Carbon is currently available to Ultra plan subscribers.',

  // 图 4
  'Model',
  'Notice',
  'Notice ⓘ',
  'Unavailable',
  'Unavailable ⓘ',
  'View Usage',
  'View Usage >',
  'Resets in 6d 17h',
  'Resets in 3h 48m',
  'Resets in 6d 12h',
  '94% left',
  '90% left',
  '66% left',
  '100% left',
  '5h limit',

  // 图 5
  'Add Context',
  'Files',
  'Mentions',
  'Actions',
  'Drive',
  'Set up',

  // 聚类同级
  'Experimental',
  'Recent Files',
  'Active File',
  'Google Drive'
];

console.log('--- TEST BATCH 5 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res.replace(/Sonnet|Gemini|Claude|GPT|Pro|Ultra|Google|Carbon|Argon|Hydrogen|Neon/g, ''));
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
