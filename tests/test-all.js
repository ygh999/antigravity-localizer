/**
 * Antigravity 汉化全量自动化测试套件 (All-in-One Test Runner)
 * 用法: node tests/test-all.js
 *
 * 覆盖模块:
 * 1. 核心导航与基础词典 (Batch 1~2)
 * 2. 对话排序与显示设置 (Batch 3)
 * 3. 复制命令动态解析与时间范围 (Batch 4)
 * 4. 配额用量倒计时、百分比与上下文面板 (Batch 5)
 * 5. 模型订阅权限通告与作用域预设 (Batch 6)
 * 6. 模型下线通知与按键气泡分离 (Batch 7)
 * 7. 模型选择器与带括号快捷键 (Batch 8)
 * 8. 实时语音模式与意见反馈上半部分 (Batch 9)
 * 9. 意见反馈下半部分、动态邮箱与法律条款 (Batch 10)
 * 10. ASAR 生产包解包验证断言 (verify-bundle)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const dictPath = path.join(rootDir, 'src', 'i18n', 'zh-CN.json');
const translatorPath = path.join(rootDir, 'src', 'runtime-translator.js');

const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
const translatorCode = fs.readFileSync(translatorPath, 'utf8');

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

let totalPassed = 0;
let totalFailed = 0;

function runSuite(suiteName, cases, allowPartialRegex) {
  console.log(`\n▶ [套件] ${suiteName}`);
  let suitePassed = 0;
  let suiteFailed = 0;

  for (const tc of cases) {
    const res = testEnv.translateString(tc);
    let ok = false;
    if (allowPartialRegex) {
      // 允许特定白名单标识符（如品牌名 Antigravity、用户邮箱、数字）
      const stripped = res.replace(allowPartialRegex, '');
      ok = res !== tc && !/[a-zA-Z]/.test(stripped);
    } else {
      ok = res !== tc;
    }

    if (ok) {
      suitePassed++;
      totalPassed++;
      console.log(`  [PASS] "${tc}" => "${res}"`);
    } else {
      suiteFailed++;
      totalFailed++;
      console.error(`  ❌ [FAIL] "${tc}" => "${res}"`);
    }
  }

  console.log(`  小计: 通过 ${suitePassed} / ${cases.length}`);
}

console.log('========================================================');
console.log('      Antigravity 深度汉化全量自动化回归测试');
console.log('========================================================');

// 套件 1: 导航与高危操作区
runSuite('1. 核心导航与高危操作区', [
  'Workspace',
  'Create Project',
  'Command Palette',
  'Skills & Rules',
  'Custom Agents',
  'External Browser',
  'Clear',
  'This will permanently delete the project and all of its conversations.',
  'To confirm, type',
  'I understand the consequences, delete this project',
  'Delete Permanently',
  'Local Checkout',
  'New Worktree'
]);

// 套件 2: 欢迎语全量正交矩阵
runSuite('2. 欢迎语正交矩阵', [
  'Hey ganghuai, what should we build today?',
  'Welcome back, ganghuai. Where should we pick up?',
  'Good to see you, ganghuai. What\'s next?'
]);

// 套件 3: 显示选项与对话排序
runSuite('3. 显示选项与对话排序', [
  'Display Options',
  'Group By',
  'Sort Conversations',
  'Sort Projects',
  'Auto Pin',
  'Archived Only',
  'Last Updated',
  'Last Prompt',
  'Custom Order',
  'New Conversation in Project',
  'Replace with New',
  'Show Archived',
  'Pinned Only',
  'All Conversations'
]);

// 套件 4: 动态指令解析与相对时间
runSuite('4. 动态指令解析与相对时间', [
  'Status',
  'Copy Project Name',
  'Copy Conversation Name',
  'Copy Conversation ID',
  'Show in File Explorer',
  'Last 7 days',
  'Last 30 days',
  'Last 14 days',
  'Subtitles',
  'Decorations',
  'Pull Requests'
]);

// 套件 5: 配额倒计时、百分比与上下文面板
runSuite('5. 配额倒计时与上下文面板', [
  'Thinking effort',
  'View Usage',
  'Resets in 6d 17h',
  'Resets in 3h 48m',
  '94% left',
  '100% left',
  '50% used',
  'Add Context',
  'Files',
  'Mentions',
  'Actions',
  'Google Drive'
], /Google/g);

// 套件 6: 模型权限通告与预设作用域
runSuite('6. 模型权限通告与预设作用域', [
  'Gemini 4 Hydrogen is currently available to paid Pro and Ultra subscribers.',
  'Gemini 4 Carbon is currently available to Ultra plan subscribers.',
  'Only this conversation uses this preset.',
  'Only this project uses this preset.',
  'Your This Computer setting'
], /Gemini\s*4\s*(Hydrogen|Carbon)|Pro|Ultra/gi);

// 套件 7: 模型下线通知与按键气泡
runSuite('7. 模型下线通知与按键气泡', [
  'GPT-OSS will be removed from Antigravity on November 30, 2026.',
  'Record Audio Ctrl+M',
  'Send Message Enter',
  'Submit Prompt Enter',
  'Stop Generating'
], /Antigravity|GPT-OSS|Ctrl\+[A-Za-z0-9]|Enter/gi);

// 套件 8: 模型选择器与带括号快捷键
runSuite('8. 模型选择器与带括号快捷键', [
  'Select Model',
  'Select Model Ctrl+M',
  'Select Model (Ctrl+M)',
  'Select Model Ctrl+/',
  'Select Model (Ctrl+/)',
  'Select Model Ctrl+...',
  'Change Model',
  'Switch Model'
]);

// 套件 9: 语音模式与意见反馈上半部分
runSuite('9. 语音模式与意见反馈上半部分', [
  'Start Voice mode',
  'Stop Voice mode',
  'Voice mode',
  'Feedback Type',
  'Bug Report',
  'Feature Request',
  'Auth and Billing',
  'Remote Control Issue',
  'General Feedback',
  'Description',
  'Steps to reproduce the issue',
  'Expected behavior',
  'Actual behavior',
  'Any error messages',
  'Any relevant information',
  'Submit Feedback'
]);

// 套件 10: 意见反馈下半部分、动态邮箱与法律条款
runSuite('10. 意见反馈下半部分、动态邮箱与法律条款', [
  'Describe the bug you encountered...',
  'Describe the feature you would like to see...',
  'Describe your auth or billing issue...',
  'Describe your Remote Control issue...',
  'Enter your feedback here...',
  'Please list the steps to reproduce the issue',
  'Steps to Reproduce',
  'Attach a screenshot (optional)',
  'Attach Antigravity server logs',
  'Screenshot must be under 10 MB',
  'Attaching logs requires an email address',
  'Send feedback as ygh6660106@gmail.com',
  'Send feedback as user@example.com',
  'Visit',
  'Legal Help',
  'to ask for content changes for legal reasons.',
  'Visit Legal Help to ask for content changes for legal reasons.'
], /Antigravity|ygh6660106@gmail\.com|user@example\.com|MB/gi);

// 套件 11: 模型思考程度动态模式与多模型权限
runSuite('11. 模型思考程度动态模式与多模型权限', [
  'Gemini 3.8 Flash Low',
  'Gemini 3.8 Flash High',
  'Gemini 3.8 Flash Medium',
  'Gemini 4 Neon is currently available to paid Pro and Ultra subscribers.',
  'Gemini 4 Argon is currently available to paid Pro and Ultra subscribers.'
], /Gemini|Flash|Pro|Ultra|Neon|Argon|Carbon|Hydrogen/gi);

console.log('\n========================================================');
console.log(`[单元测试总结] 全部用例: ${totalPassed + totalFailed} | 通过: ${totalPassed} | 失败: ${totalFailed}`);
console.log('========================================================\n');

// 运行解包断言测试
console.log('▶ [生产断言] 正在运行 ASAR 补丁包完整性验证 (verify-bundle.js)...');
const verifyProc = spawnSync('node', [path.join(__dirname, 'verify-bundle.js')], {
  stdio: 'inherit',
  cwd: rootDir
});

if (verifyProc.status !== 0 || totalFailed > 0) {
  console.error('\n❌ 测试套件执行未完全通过，请检查错误！');
  process.exit(1);
} else {
  console.log('\n🎉 所有单元测试与 ASAR 解包断言 100% 全部通过！');
}
