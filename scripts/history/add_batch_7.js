const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch7Translations = {
  // 图 1: 模型下线通知
  "GPT-OSS will be removed from Antigravity on November 30, 2026.": "GPT-OSS 将于 2026 年 11 月 30 日从 Antigravity 中下线。",
  "GPT-OSS will be removed from Antigravity on November 30, 2026": "GPT-OSS 将于 2026 年 11 月 30 日从 Antigravity 中下线",

  // 图 2: 音频与媒体控制
  "Record Audio": "录制音频",
  "Record audio": "录制音频",
  "Stop Recording": "停止录音",
  "Stop recording": "停止录音",
  "Voice Input": "语音输入",
  "Audio Input": "音频输入",

  // 图 3: 消息发送与提示词提交
  "Send Message": "发送消息",
  "Send message": "发送消息",
  "Send": "发送",
  "Submit": "提交",
  "Submit Prompt": "提交提示词",
  "Stop Generating": "停止生成",
  "Stop Response": "停止响应"
};

Object.assign(dict.exact, batch7Translations);

if (!dict.phrases) dict.phrases = {};
const phraseList = [
  "GPT-OSS will be removed from Antigravity on November 30, 2026.",
  "Record Audio",
  "Stop Recording",
  "Send Message",
  "Submit Prompt",
  "Stop Generating"
];

for (const p of phraseList) {
  if (batch7Translations[p]) {
    dict.phrases[p] = batch7Translations[p];
  }
}

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 7 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
