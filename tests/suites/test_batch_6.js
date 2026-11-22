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
  'Gemini 4 Hydrogen is currently available to paid Pro and Ultra subscribers.',

  // 图 2
  'Gemini 4 Neon is currently available to paid Pro and Ultra subscribers.',
  'Gemini 4 Argon is currently available to paid Pro and Ultra subscribers.',

  // 图 3
  'Only this conversation uses this preset.',
  'Only this conversation uses this preset',
  'This Conversation',
  'This Conversation ⓘ',
  'Only this project uses this preset.',
  'This Project',
  'This Project ⓘ',

  // 图 4
  'Your This Computer setting',
  'This Computer',
  'Your Project setting',
  'Your Workspace setting',
  'Your Global setting'
];

console.log('--- TEST BATCH 6 CASES ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc && !/[a-zA-Z]/.test(res.replace(/Gemini|Pro|Ultra|Hydrogen|Neon|Argon/g, ''));
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
