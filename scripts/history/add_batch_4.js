const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch4Translations = {
  // 1. 图 1: 分组选项
  "Status": "状态",

  // 2. 图 2: 项目上下文菜单及复制命令
  "Copy Project Name": "复制项目名称",
  "Copy Conversation Name": "复制对话名称",
  "Copy Conversation ID": "复制对话 ID",
  "Copy Project ID": "复制项目 ID",
  "Copy Path": "复制路径",
  "Copy Full Path": "复制完整路径",
  "Copy Relative Path": "复制相对路径",
  "Show in File Explorer": "在资源管理器中显示",
  "Show in Explorer": "在资源管理器中显示",
  "Show in Finder": "在访达中显示",
  "Reveal in File Explorer": "在资源管理器中显示",
  "Reveal in Finder": "在访达中显示",
  "Open in File Explorer": "在资源管理器中打开",

  // 3. 图 3: 时间跨度与分组
  "Last 7 days": "最近 7 天",
  "Last 14 days": "最近 14 天",
  "Last 30 days": "最近 30 天",
  "Today": "今天",
  "Yesterday": "昨天",
  "This Week": "本周",
  "Last Week": "上周",
  "This Month": "本月",
  "Last Month": "上月",
  "Older": "更早",

  // 4. 图 4: 视图修饰与显示子菜单
  "Subtitles": "副标题",
  "Decorations": "状态标记",
  "Pull Requests": "拉取请求",
  "Worktree": "工作树",
  "Worktrees": "工作树",
  "Branches": "分支",
  "Branch": "分支",
  "Commits": "提交",
  "Issues": "问题",
  "Git Status": "Git 状态",
  "Badges": "角标",
  "Icons": "图标",
  "Avatars": "头像",
  "Timestamps": "时间戳"
};

Object.assign(dict.exact, batch4Translations);

if (!dict.phrases) dict.phrases = {};
// 优先长短语
const phraseList = [
  "Copy Project Name",
  "Copy Conversation Name",
  "Copy Conversation ID",
  "Copy Project ID",
  "Show in File Explorer",
  "Show in Explorer",
  "Show in Finder",
  "Reveal in File Explorer",
  "Reveal in Finder",
  "Open in File Explorer",
  "Last 7 days",
  "Last 14 days",
  "Last 30 days",
  "Pull Requests",
  "Git Status"
];

for (const p of phraseList) {
  if (batch4Translations[p]) {
    dict.phrases[p] = batch4Translations[p];
  }
}

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 4 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
