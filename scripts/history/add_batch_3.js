const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch3Translations = {
  // 1. 图 1: 显示选项
  "Display Options": "显示选项",

  // 2. 图 2 & 图 3: 排序、分组、过滤与视图
  "Group By": "分组方式",
  "Sort Conversations": "对话排序",
  "Sort Projects": "项目排序",
  "Display": "显示",
  "Auto Pin": "自动固定",
  "Archived Only": "仅已归档",
  "Last Updated": "最近更新",
  "Last Prompt": "最近提问",
  "Custom Order": "自定义顺序",
  "Alphabetical": "按字母排序",
  "Show Archived": "显示已归档",
  "Hide Archived": "隐藏已归档",
  "Pinned Only": "仅已固定",
  "All Conversations": "全部对话",
  "Filter": "筛选",

  // 3. 图 4 & 图 5: 项目创建与主机连接
  "Create New Project": "创建新项目",
  "New Project": "新建项目",
  "SSH Host...": "SSH 主机...",
  "SSH Host": "SSH 主机",
  "Connect to SSH Host...": "连接至 SSH 主机...",
  "Connect to SSH Host": "连接至 SSH 主机",
  "Remote Host...": "远程主机...",
  "Remote Host": "远程主机",

  // 4. 图 6: 元数据字段
  "Conversation Name": "对话名称",
  "Conversation ID": "对话 ID",
  "Project Name": "项目名称",
  "Project ID": "项目 ID",

  // 5. 图 7: 复合新建对话与项目操作
  "New Conversation in Project": "在项目中新建对话",
  "New Conversation in Project...": "在项目中新建对话...",
  "New Conversation in Workspace": "在工作区中新建对话",
  "in Project": "在项目中",
  "in project": "在项目中",
  "In Project": "在项目中",

  // 6. 图 8: 替换/覆盖
  "Replace with New": "替换为新对话",
  "Replace with new": "替换为新对话",
  "Replace with New...": "替换为新对话...",
  "Replace Existing": "替换现有",
  "Keep Both": "保留两者",
  "Overwrite": "覆盖",
  "Overwrite Existing": "覆盖现有"
};

Object.assign(dict.exact, batch3Translations);

if (!dict.phrases) dict.phrases = {};
// 优先长短语
const phraseList = [
  "New Conversation in Project",
  "New Conversation in Workspace",
  "Display Options",
  "Sort Conversations",
  "Sort Projects",
  "Create New Project",
  "Connect to SSH Host",
  "Replace with New",
  "Last Updated",
  "Last Prompt",
  "Custom Order",
  "Archived Only",
  "Conversation Name",
  "Conversation ID",
  "Project Name",
  "Project ID",
  "Group By",
  "Auto Pin",
  "SSH Host"
];

for (const p of phraseList) {
  if (batch3Translations[p]) {
    dict.phrases[p] = batch3Translations[p];
  }
}

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 3 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
