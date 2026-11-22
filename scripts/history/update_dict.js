const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

// 1. 新增/确保 exact 词条
const exactAdditions = {
  // 顶栏与菜单
  "Workspace": "工作区",
  "Workspaces": "工作区",
  "Create Project": "创建项目",
  "Command Palette": "命令面板",
  "New Conversation": "新建对话",
  "Archive Conversation": "归档对话",
  "Archive This Conversation": "归档当前会话",
  "Mark Unread": "标为未读",
  "Mark as Unread": "标为未读",
  "Mark Read": "标为已读",
  "Mark as Read": "标为已读",
  "Split": "分屏",
  "Split Right": "向右分屏",
  "Split Down": "向下分屏",
  "Split Left": "向左分屏",
  "Split Up": "向上分屏",
  "Review": "代码审查",
  "Open File": "打开文件",
  "Side Question": "快速提问",
  "Search or enter a URL": "搜索或输入网址",

  // 外观与主题
  "Chat": "对话",
  "Contrast": "对比度",
  "Strong": "强对比",
  "Font": "字体",
  "System UI": "系统默认",
  "Preset": "预设主题",
  "Default Light": "默认浅色",
  "Default Dark": "默认深色",
  "Background": "背景色",
  "Foreground": "前景色",
  "Accent": "强调色",
  "Code Preview": "代码预览",
  "Code Preview >": "代码预览 >",
  "Default": "默认模式",
  "Verbose": "详细模式",

  // 自定义与扩展
  "Skills & Rules": "技能与规则",
  "Custom Agents": "自定义智能体",
  "No custom agents yet.": "暂无自定义智能体。",
  "MCP Servers": "MCP 服务器",
  "No MCP servers yet. Use Add to browse the store.": "暂无 MCP 服务器。点击“添加”浏览扩展商店。",

  // 引导与欢迎
  "Local Checkout": "本地代码检出",
  "New Worktree": "新建工作树",
  "Worktrees are available for Git repositories": "工作树功能仅适用于 Git 仓库",
  "Build me a web app": "帮我构建一个 Web 应用",
  "Add a Gemini feature to my app": "为我的应用添加 Gemini 功能",
  "Bring over my setup from other Agentic Developer Tools": "从其他智能体开发工具迁移我的配置",
  "what should we build today?": "今天我们构建什么？",
  "where should we pick up?": "我们从哪里继续？",
  "what's next?": "接下来想做些什么？",
  "what are we working on today?": "今天我们要做些什么？",
  "how can I help you today?": "今天有什么我可以帮您的？",

  // 浏览器与设置
  "External Browser": "外部浏览器",
  "Clear": "清空",
  "Change voice...": "更换音色...",
  "更换音色...": "更换音色...",

  // 高危操作区与删除确认
  "This will permanently delete the project and all of its conversations.": "这将永久删除此项目及其所有对话。",
  "This will permanently delete the project and all of its conversations": "这将永久删除此项目及其所有对话",
  "To confirm, type": "请输入以下内容以确认：",
  "Type the name to confirm": "输入名称以确认",
  "I understand the consequences, delete this project": "我已知晓后果，删除此项目",
  "Delete All": "全部删除",
  "Delete all": "全部删除",
  "Delete Permanently": "永久删除",
  "Delete permanently": "永久删除"
};

// 2. 清洗带有英文括号的翻译，改为纯中文
const parenFixes = {
  "Submit Prompt (Alternate to Enter)": "提交提示词（回车备用键）",
  "Inter": "Inter",
  "Google Sans": "Google Sans",
  "Choose the active Gemini model (e.g., Gemini Flash, Gemini Pro, Gemini Next)": "选择当前生效的 Gemini 模型（例如 Gemini Flash、Gemini Pro、Gemini Next）",
  "Configure allowed and denied URLs for the browser subagent (invoked with /browser). Requires": "配置浏览器子代理（通过 /browser 触发）允许和禁止访问的网址规则。"
};

Object.assign(dict.exact, exactAdditions);
Object.assign(dict.exact, parenFixes);

// 3. 扩充 phrases，确保长短语、菜单项与折叠标题优先匹配
if (!dict.phrases) dict.phrases = {};
const phraseAdditions = {
  "Archive Conversation": "归档对话",
  "Command Palette": "命令面板",
  "Create Project": "创建项目",
  "New Conversation": "新建对话",
  "Skills & Rules": "技能与规则",
  "Custom Agents": "自定义智能体",
  "No custom agents yet": "暂无自定义智能体",
  "No MCP servers yet": "暂无 MCP 服务器",
  "Mark Unread": "标为未读",
  "Mark as Unread": "标为未读",
  "Split Right": "向右分屏",
  "Split Down": "向下分屏",
  "Split Left": "向左分屏",
  "Split Up": "向上分屏",
  "Search or enter a URL": "搜索或输入网址",
  "External Browser": "外部浏览器",
  "Local Checkout": "本地代码检出",
  "New Worktree": "新建工作树",
  "Worktrees are available for Git repositories": "工作树功能仅适用于 Git 仓库",
  "Build me a web app": "帮我构建一个 Web 应用",
  "Add a Gemini feature to my app": "为我的应用添加 Gemini 功能",
  "Bring over my setup from other Agentic Developer Tools": "从其他智能体开发工具迁移我的配置",
  "what should we build today": "今天我们构建什么",
  "where should we pick up": "我们从哪里继续",
  "What's next": "接下来想做些什么",
  "what's next": "接下来想做些什么",
  "Default Light": "默认浅色",
  "Default Dark": "默认深色",
  "Code Preview": "代码预览"
};

Object.assign(dict.phrases, phraseAdditions);

// 4. placeholders 补充
if (!dict.placeholders) dict.placeholders = {};
dict.placeholders["Search or enter a URL"] = "搜索或输入网址";

// 保存更新后的字典
fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ zh-CN.json 字典更新成功，当前总词目数: exact =', Object.keys(dict.exact).length, ', phrases =', Object.keys(dict.phrases).length);
