const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch8Translations = {
  // 模型与模式选择
  "Select Model": "选择模型",
  "Select model": "选择模型",
  "Change Model": "切换模型",
  "Change model": "切换模型",
  "Switch Model": "切换模型",
  "Switch model": "切换模型",
  "Choose Model": "选择模型",
  "Choose model": "选择模型",
  "Select Project": "选择项目",
  "Select Workspace": "选择工作区",
  "Select Folder": "选择文件夹",
  "Select File": "选择文件",
  "Select Mode": "选择模式",
  "Select Mode...": "选择模式..."
};

Object.assign(dict.exact, batch8Translations);

if (!dict.phrases) dict.phrases = {};
const phraseList = [
  "Select Model",
  "Change Model",
  "Switch Model",
  "Choose Model",
  "Select Project",
  "Select Workspace"
];

for (const p of phraseList) {
  if (batch8Translations[p]) {
    dict.phrases[p] = batch8Translations[p];
  }
}

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 8 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
