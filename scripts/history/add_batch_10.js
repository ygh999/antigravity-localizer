const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch10Translations = {
  // 占位符
  "Describe the bug you encountered...": "请描述您遇到的问题...",
  "Describe the bug you encountered": "请描述您遇到的问题",
  "Please list the steps to reproduce the issue": "请列出复现此问题的步骤",
  "Please list the steps to reproduce the issue.": "请列出复现此问题的步骤。",
  "Describe your feature request...": "请描述您的功能建议...",
  "Describe your feature request": "请描述您的功能建议",

  // 标题
  "Steps to Reproduce": "复现步骤",
  "Steps to reproduce": "复现步骤",

  // 附件与日志操作
  "Attach a screenshot (optional)": "添加截图（可选）",
  "Attach a screenshot": "添加截图",
  "Attach screenshot (optional)": "添加截图（可选）",
  "Attach Antigravity server logs": "附加 Antigravity 服务端日志",
  "Attach server logs": "附加服务端日志",
  "Attach client logs": "附加客户端日志",

  // 法律条款与帮助
  "Visit Legal Help to ask for content changes for legal reasons.": "如因法律原因请求更改内容，请访问法律帮助。",
  "Visit Legal Help to ask for content changes for legal reasons": "如因法律原因请求更改内容，请访问法律帮助",
  "Legal Help": "法律帮助",
  "Visit Legal Help": "访问法律帮助",
  "to ask for content changes for legal reasons.": "如因法律原因请求更改内容。",
  "to ask for content changes for legal reasons": "如因法律原因请求更改内容",
  "to ask for content changes": "请求更改内容",
  "for legal reasons": "出于法律原因",
  "for legal reasons.": "出于法律原因。"
};

Object.assign(dict.exact, batch10Translations);

if (!dict.phrases) dict.phrases = {};
const phraseList = [
  "Visit Legal Help to ask for content changes for legal reasons.",
  "Describe the bug you encountered...",
  "Please list the steps to reproduce the issue",
  "Attach a screenshot (optional)",
  "Attach a screenshot",
  "Attach Antigravity server logs",
  "Steps to Reproduce",
  "Legal Help",
  "to ask for content changes for legal reasons."
];

for (const p of phraseList) {
  if (batch10Translations[p]) {
    dict.phrases[p] = batch10Translations[p];
  }
}

if (!dict.placeholders) dict.placeholders = {};
dict.placeholders["Describe the bug you encountered..."] = "请描述您遇到的问题...";
dict.placeholders["Please list the steps to reproduce the issue"] = "请列出复现此问题的步骤";
dict.placeholders["Describe your feature request..."] = "请描述您的功能建议...";

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 10 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
