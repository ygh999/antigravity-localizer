const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch5Translations = {
  // 图 1: 思考强度
  "Thinking effort": "思考程度",
  "Controls how much time and quota the model spends reasoning before responding. Higher effort improves accuracy on hard problems, at the cost of slower responses and higher quota use.": "控制模型在响应前用于思考推理的时间和配额。更高的思考程度能提高处理复杂问题的准确性，但会降低响应速度并消耗更多配额。",
  "Controls how much time and quota the model spends reasoning before responding. Higher effort improves accuracy on hard problems, at the cost of slower responses and higher quota use": "控制模型在响应前用于思考推理的时间和配额。更高的思考程度能提高处理复杂问题的准确性，但会降低响应速度并消耗更多配额",

  // 图 2: 方案变动通知
  "Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 30, 2026.": "Sonnet 5.5 现已在付费的 Pro 和 Ultra 方案中可用。自 2026 年 11 月 30 日起，您当前的方案将不再支持第三方模型访问。",
  "Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 30, 2026": "Sonnet 5.5 现已在付费的 Pro 和 Ultra 方案中可用。自 2026 年 11 月 30 日起，您当前的方案将不再支持第三方模型访问",

  // 图 3: 模型限制通知
  "Gemini 4 Carbon is currently available to Ultra plan subscribers.": "Gemini 4 Carbon 目前仅对 Ultra 方案订阅者可用。",
  "Gemini 4 Carbon is currently available to Ultra plan subscribers": "Gemini 4 Carbon 目前仅对 Ultra 方案订阅者可用",

  // 图 4: 模型选择与用量统计
  "Model": "模型",
  "Notice": "通知",
  "Unavailable": "不可用",
  "View Usage": "查看用量",
  "View Usage >": "查看用量 >",
  "5h limit": "5 小时配额",
  "5-hour limit": "5 小时配额",
  "Weekly limit": "每周配额",
  "Daily limit": "每日配额",
  "Monthly limit": "每月配额",
  "Experimental": "实验性",
  "Deprecated": "已弃用",
  "Preview": "预览版",

  // 图 5: 添加上下文
  "Add Context": "添加上下文",
  "Files": "文件",
  "Mentions": "提及",
  "Actions": "操作",
  "Drive": "云端硬盘",
  "Google Drive": "Google 云端硬盘",
  "Set up": "配置",
  "Setup": "配置",
  "Recent Files": "最近文件",
  "Active File": "当前文件"
};

Object.assign(dict.exact, batch5Translations);

if (!dict.phrases) dict.phrases = {};
// 优先长短语
const phraseList = [
  "Controls how much time and quota the model spends reasoning before responding. Higher effort improves accuracy on hard problems, at the cost of slower responses and higher quota use.",
  "Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 30, 2026.",
  "Gemini 4 Carbon is currently available to Ultra plan subscribers.",
  "Thinking effort",
  "View Usage",
  "5h limit",
  "5-hour limit",
  "Add Context",
  "Google Drive",
  "Recent Files",
  "Active File"
];

for (const p of phraseList) {
  if (batch5Translations[p]) {
    dict.phrases[p] = batch5Translations[p];
  }
}

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 5 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
