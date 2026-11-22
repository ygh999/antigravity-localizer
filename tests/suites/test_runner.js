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
  'Workspace',
  'Create Project',
  'Command Palette',
  'Command Palette   Ctrl+Shift+P',
  'Command Palette\tCtrl+Shift+P',
  'Skills & Rules 15 >',
  'Skills & Rules',
  'Custom Agents 0 v',
  'Custom Agents',
  'No custom agents yet.',
  'No MCP servers yet. Use Add to browse the store.',
  'External Browser',
  'Clear',
  'Archive Conversation Ctrl+Alt+A',
  'Archive Conversation',
  'Contrast',
  'Strong',
  'Font',
  'Preset',
  'Default Light',
  'Background',
  'Foreground',
  'Accent',
  'Code Preview >',
  'Code Preview',
  'Hey ganghuai, what should we build today?',
  'Welcome back, ganghuai. Where should we pick up?',
  "Good to see you, ganghuai. What's next?",
  'including 3 active conversations.',
  'including',
  '永久删除 google-tool including 3 active conversations.',
  'This will permanently delete the project and all of its conversations.',
  'To confirm, type',
  'I understand the consequences, delete this project',
  'Delete Permanently',
  'Build me a web app',
  'Add a Gemini feature to my app',
  'Bring over my setup from other Agentic Developer Tools',
  'Local Checkout',
  'New Worktree',
  'Worktrees are available for Git repositories'
];

console.log('--- TEST RESULTS ---');
let fails = 0;
for (const tc of testCases) {
  const res = testEnv.translateString(tc);
  const ok = res !== tc;
  if (!ok) fails++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] "${tc}" => "${res}"`);
}
console.log(`\nTotal: ${testCases.length}, Fails: ${fails}`);
