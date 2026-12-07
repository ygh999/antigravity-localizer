const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');

const patchedAsar = path.resolve(__dirname, '..', 'app.asar.patched');

const preload = asar.extractFile(patchedAsar, 'dist/preload.js').toString('utf8');
const menu = asar.extractFile(patchedAsar, 'dist/menu.js').toString('utf8');

const assertions = [
  // 1. 正则矩阵断言
  { name: '快捷键拆分正则', ok: preload.includes('Ctrl|Alt|Shift|Cmd|Meta') },
  { name: '角标折叠正则', ok: preload.includes('badgeMatch') },
  { name: '欢迎语全量正交矩阵', ok: preload.includes('greetingFullMatch') },
  { name: '问候语变体 Hey/where should we pick up', ok: preload.includes('where should we pick up') },
  { name: '问候语变体 what should we build today', ok: preload.includes('what should we build today') },
  
  // 2. 词条断言
  { name: 'Archive Conversation 词条', ok: preload.includes('Archive Conversation') && preload.includes('归档对话') },
  { name: 'Command Palette 词条', ok: preload.includes('Command Palette') && preload.includes('命令面板') },
  { name: 'Workspace 词条', ok: preload.includes('Workspace') && preload.includes('工作区') },
  { name: 'Contrast/Strong 词条', ok: preload.includes('Contrast') && preload.includes('对比度') && preload.includes('强对比') },
  { name: 'Font/Preset/Default Light 词条', ok: preload.includes('Default Light') && preload.includes('默认浅色') },
  { name: 'Skills & Rules 词条', ok: preload.includes('Skills & Rules') && preload.includes('技能与规则') },
  { name: 'Custom Agents 词条', ok: preload.includes('Custom Agents') && preload.includes('自定义智能体') },
  { name: 'External Browser 词条', ok: preload.includes('External Browser') && preload.includes('外部浏览器') },
  { name: '高危操作区永久删除长句', ok: preload.includes('这将永久删除此项目及其所有对话') },

  // 3. Batch 3 新增词条断言
  { name: 'Display Options 词条', ok: preload.includes('Display Options') && preload.includes('显示选项') },
  { name: 'Sort Conversations/Projects 词条', ok: preload.includes('Sort Conversations') && preload.includes('对话排序') },
  { name: 'Last Updated/Prompt 词条', ok: preload.includes('Last Updated') && preload.includes('最近更新') },
  { name: 'Create New Project 词条', ok: preload.includes('Create New Project') && preload.includes('创建新项目') },
  { name: 'New Project/SSH Host 词条', ok: preload.includes('New Project') && preload.includes('新建项目') && preload.includes('SSH 主机') },
  { name: 'Conversation Name/ID 词条', ok: preload.includes('Conversation Name') && preload.includes('对话名称') },
  { name: 'New Conversation in Project 词条与半中半英修复', ok: preload.includes('New Conversation in Project') && preload.includes('在项目中新建对话') },
  { name: 'Replace with New 词条', ok: preload.includes('Replace with New') && preload.includes('替换为新对话') },

  // 4. Batch 4 新增词条断言
  { name: 'Status 词条', ok: preload.includes('Status') && preload.includes('状态') },
  { name: 'Copy Project Name / Copy 命令动态解析', ok: preload.includes('Copy Project Name') && preload.includes('复制项目名称') },
  { name: 'Show in File Explorer 词条', ok: preload.includes('Show in File Explorer') && preload.includes('在资源管理器中显示') },
  { name: 'Last 7 days / 动态相对时间区间', ok: preload.includes('Last 7 days') && preload.includes('最近 7 天') },
  { name: 'Subtitles / Decorations 词条', ok: preload.includes('Subtitles') && preload.includes('副标题') && preload.includes('状态标记') },
  { name: 'Pull Requests 词条', ok: preload.includes('Pull Requests') && preload.includes('拉取请求') },

  // 5. Batch 5 新增词条断言
  { name: 'Thinking effort 词条与长句', ok: preload.includes('Thinking effort') && preload.includes('思考程度') && preload.includes('控制模型在响应前用于思考推理的时间和配额') },
  { name: 'Sonnet 5.5 / 第三方模型通知长句', ok: preload.includes('Third-party model access will no longer be available') && preload.includes('您当前的方案将不再支持第三方模型访问') },
  { name: 'Gemini 4 Carbon / 方案权限通知长句', ok: preload.includes('is currently available to') && preload.includes('方案订阅者可用') },
  { name: 'Model / Notice / Unavailable 状态词条', ok: preload.includes('Unavailable') && preload.includes('不可用') && preload.includes('Notice') && preload.includes('通知') },
  { name: 'View Usage 词条', ok: preload.includes('View Usage') && preload.includes('查看用量') },
  { name: 'Resets in / 配额重置倒计时正则', ok: preload.includes('resetsInMatch') && preload.includes('后重置') },
  { name: '配额剩余百分比正则 (left/used)', ok: preload.includes('pctLeftMatch') && preload.includes('剩余 ') },
  { name: 'Add Context / Files / Mentions / Actions 词条', ok: preload.includes('Add Context') && preload.includes('添加上下文') && preload.includes('Files') && preload.includes('Mentions') },
  { name: 'Drive / Set up 词条', ok: preload.includes('Drive') && preload.includes('云端硬盘') && preload.includes('Set up') },

  // 6. Batch 6 新增词条与通用正则断言
  { name: 'Gemini 4 Hydrogen / paid Pro and Ultra 订阅权限正则', ok: preload.includes('is currently available to') && preload.includes('付费 Pro 和 Ultra 订阅者可用') },
  { name: 'Only this conversation/project uses this preset 词条与正则', ok: preload.includes('Only this conversation uses this preset') && preload.includes('仅当前对话使用此预设') },
  { name: 'Your This Computer setting 词条与正则', ok: preload.includes('Your This Computer setting') && preload.includes('您的本机设置') },

  // 7. Batch 7 新增词条与通用正则断言
  { name: 'GPT-OSS will be removed / 模型下线通知动态正则', ok: preload.includes('will be removed from Antigravity on') && preload.includes('从 Antigravity 中下线') },
  { name: 'Record Audio / Send Message 词条与单按键快捷键分离正则', ok: preload.includes('Record Audio') && preload.includes('录制音频') && preload.includes('Enter') },

  // 8. Batch 8 新增词条断言
  { name: 'Select Model / Change Model 词条与带括号快捷键正则', ok: preload.includes('Select Model') && preload.includes('选择模型') && preload.includes('切换模型') },

  // 9. Batch 9 新增词条断言
  { name: 'Start Voice mode 词条', ok: preload.includes('Start Voice mode') && preload.includes('开启语音模式') },
  { name: '意见反馈页面全量词条与说明长句', ok: preload.includes('Feedback Type') && preload.includes('反馈类型') && preload.includes('Bug Report') && preload.includes('问题反馈') && preload.includes('复现问题的步骤') },

  // 10. Batch 10 意见反馈下半部分断言
  { name: 'Describe the bug you encountered 占位符与词条', ok: preload.includes('Describe the bug you encountered') && preload.includes('请描述您遇到的问题') },
  { name: 'Steps to Reproduce 词条与占位符', ok: preload.includes('Steps to Reproduce') && preload.includes('复现步骤') && preload.includes('请列出复现此问题的步骤') },
  { name: 'Attach screenshot / server logs 词条', ok: preload.includes('Attach a screenshot') && preload.includes('添加截图') && preload.includes('附加 Antigravity 服务端日志') },
  { name: 'Send feedback as [email] 动态正则', ok: preload.includes('feedbackEmailMatch') && preload.includes('身份发送反馈') },
  { name: 'Visit Legal Help 法律条款词条与正则', ok: preload.includes('Visit Legal Help') && preload.includes('法律帮助') && preload.includes('如因法律原因请求更改内容') },

  // 11. menu.js 菜单劫持断言
  { name: 'menu.js Workspace 劫持', ok: menu.includes("'Workspace': '工作区'") },
  { name: 'menu.js cleanMenuLabel', ok: menu.includes('cleanMenuLabel') },
  { name: 'menu.js 全词典与 buildFromTemplate 动态劫持', ok: menu.includes('EXACT_DICT') && menu.includes('buildFromTemplate') },

  // 12. 三大核心界面补全断言
  { name: '模型与用量 AI Credit Overages / Per-model breakdown 词条', ok: preload.includes('AI Credit Overages') && preload.includes('Per-model breakdown') },
  { name: '外观与主题 Theme Preset / UI Density / Reduce Motion 词条', ok: preload.includes('Theme Preset') && preload.includes('UI Density') && preload.includes('Reduce Motion') },
  { name: '模型选择 Context Window / Max effort / 空白规范化正则', ok: preload.includes('Context Window') && preload.includes('Max effort') && preload.includes('modelBadgeMatch') },

  // 13. 实机截图补全断言
  { name: '节日装饰 Seasonal touches / Hide snow 词条与动态正则', ok: preload.includes('Hide Seasonal Touches') && preload.includes('Hide snow') && preload.includes('holidayThroughMatch') },
  { name: '发送队列 Alt+Enter / Queues after the turn 词条与前置正则', ok: preload.includes('Queues after the turn') && preload.includes('prefixComboMatch') },
  { name: 'API Keys / 浏览器操作权限 / 隐藏姓名与邮箱词条', ok: preload.includes('Browser Actuation Permissions') && preload.includes('your Google AI Studio key') && preload.includes('Hide name and email') }
];

console.log('--- BUILD INTEGRITY VERIFICATION ---');
let fails = 0;
for (const a of assertions) {
  if (!a.ok) fails++;
  console.log(`[${a.ok ? 'PASS' : 'FAIL'}] ${a.name}`);
}
console.log(`\nVerification completed: Total ${assertions.length}, Fails: ${fails}`);
if (fails > 0) process.exit(1);
