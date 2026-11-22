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
  'Select Model',
  'Select Model Ctrl+M',
  'Select Model (Ctrl+M)',
  'Select Model Ctrl+O',
  'Select Model ⓘ',
  'Change Model',
  'Switch Model',
  'Select Project',
  'Select Workspace'
];

console.log('--- TEST SELECT MODEL ---');
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  console.log(`"${tc}" => "${res}"`);
}
