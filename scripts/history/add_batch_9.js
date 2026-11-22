const fs = require('fs');
const path = require('path');

const dictPath = path.join(__dirname, 'src', 'i18n', 'zh-CN.json');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

const batch9Translations = {
  // 图 1: 语音模式
  "Start Voice mode": "开启语音模式",
  "Start Voice Mode": "开启语音模式",
  "Stop Voice mode": "退出语音模式",
  "Stop Voice Mode": "退出语音模式",
  "End Voice mode": "结束语音模式",
  "Enter Voice mode": "进入语音模式",

  // 图 2: 意见反馈面板
  "Feedback Type": "反馈类型",
  "Bug Report": "问题反馈",
  "Feature Request": "功能建议",
  "Auth and Billing": "账号与账单",
  "Remote Control Issue": "远程控制问题",
  "General Feedback": "常规建议",
  "Description": "详细描述",
  "Please describe the issue in detail. The more actionable your feedback, the quicker our team can address your request. Some helpful information includes:": "请详细描述您遇到的问题。反馈内容越具体明确，我们的团队就能越快处理您的请求。建议包含以下有用信息：",
  "Please describe the issue in detail. The more actionable your feedback, the quicker our team can address your request. Some helpful information includes": "请详细描述您遇到的问题。反馈内容越具体明确，我们的团队就能越快处理您的请求。建议包含以下有用信息",
  "Steps to reproduce the issue": "复现问题的步骤",
  "Expected behavior": "预期行为",
  "Actual behavior": "实际行为",
  "Any error messages": "任何错误提示信息",
  "Any relevant information": "任何其他相关信息",
  "• Steps to reproduce the issue": "• 复现问题的步骤",
  "• Expected behavior": "• 预期行为",
  "• Actual behavior": "• 实际行为",
  "• Any error messages": "• 任何错误提示信息",
  "• Any relevant information": "• 任何其他相关信息",

  // 聚类同级表单元素
  "Submit Feedback": "提交反馈",
  "Feedback submitted successfully": "反馈提交成功",
  "Feedback submitted": "反馈已提交",
  "Attach screenshot": "添加截图",
  "Include logs": "包含运行日志",
  "Send Logs": "发送日志",
  "Describe your issue or suggestion here...": "请在此详细描述您的问题或建议...",
  "Describe your issue...": "请描述您的问题...",
  "Submitting...": "正在提交..."
};

Object.assign(dict.exact, batch9Translations);

if (!dict.phrases) dict.phrases = {};
const phraseList = [
  "Please describe the issue in detail. The more actionable your feedback, the quicker our team can address your request. Some helpful information includes:",
  "Steps to reproduce the issue",
  "Expected behavior",
  "Actual behavior",
  "Any error messages",
  "Any relevant information",
  "Start Voice mode",
  "Stop Voice mode",
  "Feedback Type",
  "Bug Report",
  "Feature Request",
  "Auth and Billing",
  "Remote Control Issue",
  "General Feedback",
  "Submit Feedback"
];

for (const p of phraseList) {
  if (batch9Translations[p]) {
    dict.phrases[p] = batch9Translations[p];
  }
}

if (!dict.placeholders) dict.placeholders = {};
dict.placeholders["Describe your issue or suggestion here..."] = "请在此详细描述您的问题或建议...";
dict.placeholders["Describe your issue..."] = "请描述您的问题...";

fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2), 'utf8');
console.log('✅ Batch 9 translations added. Total exact:', Object.keys(dict.exact).length, 'Total phrases:', Object.keys(dict.phrases).length);
