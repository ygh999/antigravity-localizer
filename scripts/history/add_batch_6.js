const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch6Translations = {
  // 图 1 & 图 2: 模型可用性说明
  "Gemini 4 Hydrogen is currently available to paid Pro and Ultra subscribers.": "Gemini 4 Hydrogen 目前仅对付费 Pro 和 Ultra 订阅者可用。",
  "Gemini 4 Hydrogen is currently available to paid Pro and Ultra subscribers": "Gemini 4 Hydrogen 目前仅对付费 Pro 和 Ultra 订阅者可用",
  "Gemini 4 Neon is currently available to paid Pro and Ultra subscribers.": "Gemini 4 Neon 目前仅对付费 Pro 和 Ultra 订阅者可用。",
  "Gemini 4 Neon is currently available to paid Pro and Ultra subscribers": "Gemini 4 Neon 目前仅对付费 Pro 和 Ultra 订阅者可用",
  "Gemini 4 Argon is currently available to paid Pro and Ultra subscribers.": "Gemini 4 Argon 目前仅对付费 Pro 和 Ultra 订阅者可用。",
  "Gemini 4 Argon is currently available to paid Pro and Ultra subscribers": "Gemini 4 Argon 目前仅对付费 Pro 和 Ultra 订阅者可用",

  // 图 3: 预设应用作用域
  "Only this conversation uses this preset.": "仅当前对话使用此预设。",
  "Only this conversation uses this preset": "仅当前对话使用此预设",
  "Only this project uses this preset.": "仅当前项目使用此预设。",
  "Only this project uses this preset": "仅当前项目使用此预设",
  "This Conversation": "当前对话",
  "This Project": "当前项目",
  "This Workspace": "当前工作区",

  // 图 4: 本机设置与其他作用域设置
  "Your This Computer setting": "您的本机设置",
  "Your Project setting": "您的项目设置",
  "Your Workspace setting": "您的工作区设置",
  "Your Global setting": "您的全局设置",
  "This Computer": "本机"
};

Object.assign(dict.exact, batch6Translations);

if (!dict.phrases) dict.phrases = {};
// 优先长短语
const phraseList = [
  "Gemini 4 Hydrogen is currently available to paid Pro and Ultra subscribers.",
  "Gemini 4 Neon is currently available to paid Pro and Ultra subscribers.",
  "Gemini 4 Argon is currently available to paid Pro and Ultra subscribers.",
  "Only this conversation uses this preset.",
  "Only this project uses this preset.",
  "Your This Computer setting",
  "This Conversation",
  "This Computer"
];

for (const p of phraseList) {
  if (batch6Translations[p]) {
    dict.phrases[p] = batch6Translations[p];
  }
}

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 6 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
