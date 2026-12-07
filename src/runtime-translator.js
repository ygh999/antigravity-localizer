/**
 * Antigravity 深度 DOM 实时汉化引擎 (Injected into preload.js)
 * 支持：Shadow DOM 递归穿透、动态模式正则矩阵、快捷键自动剥离、角标数字分离、智能标点剥离、长句短语多重匹配、属性与选项全量监听
 */
(function() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const DICTIONARY = __I18N_DICTIONARY__;

  const EXACT_MAP = new Map(Object.entries(DICTIONARY.exact || {}));
  // 建立不区分大小写的辅助映射
  const LOWER_EXACT_MAP = new Map();
  for (const [k, v] of Object.entries(DICTIONARY.exact || {})) {
    LOWER_EXACT_MAP.set(k.toLowerCase(), v);
  }

  // 按匹配短语长度降序排列，优先匹配最长词句
  const PHRASE_LIST = Object.entries(DICTIONARY.phrases || {}).sort((a, b) => b[0].length - a[0].length);
  const PLACEHOLDER_MAP = new Map(Object.entries(DICTIONARY.placeholders || {}));

  const IGNORED_TAGS = new Set([
    'SCRIPT', 'STYLE', 'PRE', 'CODE', 'TEXTAREA', 'NOSCRIPT', 'SVG', 'PATH'
  ]);

  function isIgnored(node) {
    if (!node) return true;
    if (node.nodeType === 1) {
      if (IGNORED_TAGS.has(node.tagName)) return true;
      if (node.isContentEditable) return true;
      if (node.classList && (
        node.classList.contains('monaco-editor') ||
        node.classList.contains('hljs') ||
        node.classList.contains('code-block') ||
        node.classList.contains('token')
      )) {
        return true;
      }
    }
    return false;
  }

  function cleanKey(str) {
    if (!str) return '';
    return str.trim()
      .replace(/^[•\-\*.,，。:：\s]+/, '')
      .replace(/[:：.。,，(（)）ⓘℹ?？>›»→…✓✔☑\s]+$/, '')
      .trim();
  }

  // 动态模式翻译器（处理动态问候语、快捷键后缀、折叠项角标、配额用量、时间差、轮数等）
  function translateDynamicPatterns(text) {
    if (!text || !text.trim()) return text;
    const trimmed = text.trim();

    // 复制指令动态解析与中英混排修复：Copy Project Name / Copy 项目名称 / Copy 对话名称
    const copyMatch = trimmed.match(/^Copy\s+(.+)$/i);
    if (copyMatch) {
      const target = copyMatch[1].trim();
      const transTarget = translateString(target);
      return `复制${transTarget}`;
    }

    // 动态相对时间区间：Last X days / Past X weeks / Last X months
    const timeSpanMatch = trimmed.match(/^(Last|Past)\s+(\d+)\s+(day|week|month|year)s?$/i);
    if (timeSpanMatch) {
      const num = timeSpanMatch[2];
      const unit = timeSpanMatch[3].toLowerCase();
      const unitMap = { day: '天', week: '周', month: '个月', year: '年' };
      return `最近 ${num} ${unitMap[unit] || unit}`;
    }

    // 配额刷新倒计时变体：Resets in 6d 17h / Refreshes in 3h 48m / Usage resets in 1d / Quota resets in 5h
    const resetsInMatch = trimmed.match(/^(?:(?:Usage|Quota|Limit)\s+)?(?:Resets?|Refreshes?|Refills?|Recharges?)\s+in\s+(.+)$/i);
    if (resetsInMatch) {
      const rawTime = resetsInMatch[1].trim();
      const timeChn = rawTime
        .replace(/(\d+)\s*d(?:ays?)?/gi, '$1 天 ')
        .replace(/(\d+)\s*h(?:ours?|rs?)?/gi, '$1 小时 ')
        .replace(/(\d+)\s*m(?:inutes?|ins?)?/gi, '$1 分钟 ')
        .replace(/(\d+)\s*s(?:econds?|ecs?)?/gi, '$1 秒')
        .replace(/\s+/g, ' ')
        .trim();
      return `${timeChn}后重置`;
    }

    // 配额周期/定点重置：Resets every 5 hours / Resets at 3:00 PM / Resets on Monday
    const resetsEveryMatch = trimmed.match(/^(?:Resets?|Refreshes?)\s+every\s+(\d+)\s+(minute|hour|day|week|month)s?\.?$/i);
    if (resetsEveryMatch) {
      const unitMap = { minute: '分钟', hour: '小时', day: '天', week: '周', month: '个月' };
      return `每 ${resetsEveryMatch[1]} ${unitMap[resetsEveryMatch[2].toLowerCase()] || resetsEveryMatch[2]}重置`;
    }
    const resetsAtOnMatch = trimmed.match(/^(?:Usage\s+|Quota\s+)?(?:Resets?|Refreshes?)\s+(at|on)\s+(.+?)\.?$/i);
    if (resetsAtOnMatch) {
      return `将于 ${resetsAtOnMatch[2].trim()} 重置`;
    }

    // 配额剩余量与已用量：94% left / 94% remaining / 50% used / Used 50% / Remaining: 94%
    const pctLeftMatch = trimmed.match(/^([\d.]+%)\s+(?:left|remaining)$/i);
    if (pctLeftMatch) {
      return `剩余 ${pctLeftMatch[1]}`;
    }
    const pctRemainingPrefixMatch = trimmed.match(/^Remaining:?\s*([\d.]+%)$/i);
    if (pctRemainingPrefixMatch) {
      return `剩余 ${pctRemainingPrefixMatch[1]}`;
    }
    const pctUsedMatch = trimmed.match(/^([\d.]+%)\s+used$/i);
    if (pctUsedMatch) {
      return `已用 ${pctUsedMatch[1]}`;
    }
    const pctUsedPrefixMatch = trimmed.match(/^Used:?\s*([\d.]+%)$/i);
    if (pctUsedPrefixMatch) {
      return `已用 ${pctUsedPrefixMatch[1]}`;
    }

    // 额度数量提示：500 credits remaining / 100 credits left / 120 / 500 credits
    const creditsLeftMatch = trimmed.match(/^([\d,.]+)\s+(?:AI\s+)?credits?\s+(left|remaining|available)\.?$/i);
    if (creditsLeftMatch) {
      return `剩余 ${creditsLeftMatch[1]} 额度`;
    }
    const creditsRatioMatch = trimmed.match(/^([\d,.]+)\s*\/\s*([\d,.]+)\s+(?:AI\s+)?credits?$/i);
    if (creditsRatioMatch) {
      return `${creditsRatioMatch[1]} / ${creditsRatioMatch[2]} 额度`;
    }

    // 模型方案订阅权限提示（全量兼容带 paid、带 plan、不带 plan 等所有组合变体）：
    // 例如：Gemini 4 Carbon is currently available to Ultra plan subscribers.
    // 例如：Gemini 4 Hydrogen is currently available to paid Pro and Ultra subscribers.
    const planSubMatch = trimmed.match(/^(.+?)\s+is\s+(?:currently\s+)?available\s+(?:only\s+)?to\s+(.+?)\s+subscribers\.?$/i);
    if (planSubMatch) {
      const model = planSubMatch[1].trim();
      let target = planSubMatch[2].trim();
      let targetChn = target
        .replace(/^paid\s+/i, '付费 ')
        .replace(/\s+and\s+/gi, ' 和 ')
        .replace(/\s+plan$/i, ' 方案')
        .replace(/\s+plans$/i, ' 方案')
        .trim();
      return `${model} 目前仅对${targetChn}订阅者可用。`;
    }

    // 升级解锁方案长句：Upgrade to [Plan] to receive/get/unlock ...
    const upgradeToPlanMatch = trimmed.match(/^Upgrade to\s+(?:a\s+|an\s+)?(.+?)\s+(?:plan\s+)?to\s+(?:receive|get|unlock|access)\s+higher\s+rate\s+limits\.?$/i);
    if (upgradeToPlanMatch) {
      return `升级至 ${upgradeToPlanMatch[1].trim()} 方案以获取更高的调用速率上限。`;
    }
    const requiresPlanMatch = trimmed.match(/^(?:Requires|Available\s+on)\s+(?:a\s+|an\s+)?(.+?)\s*(plan|plans|subscription)\.?$/i);
    if (requiresPlanMatch) {
      return `需要 ${requiresPlanMatch[1].trim()} 订阅方案`;
    }

    // 预设作用域提示：Only this [scope] uses this preset.
    const presetScopeMatch = trimmed.match(/^Only\s+this\s+(conversation|project|workspace)\s+uses\s+this\s+preset\.?$/i);
    if (presetScopeMatch) {
      const scope = presetScopeMatch[1].toLowerCase();
      const scopeMap = { conversation: '对话', project: '项目', workspace: '工作区' };
      return `仅当前${scopeMap[scope] || scope}使用此预设。`;
    }

    // 作用域设置提示：Your [Scope] setting
    const yourSettingMatch = trimmed.match(/^Your\s+(This Computer|Project|Workspace|Global)\s+setting$/i);
    if (yourSettingMatch) {
      const scope = yourSettingMatch[1].toLowerCase();
      const scopeMap = { 'this computer': '本机', project: '项目', workspace: '工作区', global: '全局' };
      return `您的${scopeMap[scope] || scope}设置`;
    }

    // 第三方模型变动通知长句：[Model] is now available on paid [Plan] plans...
    const thirdPartyMatch = trimmed.match(/^(.+?)\s+is now available on paid\s+(.+?)\s+plans\.\s+Third-party model access will no longer be available on your current plan starting on\s+(.+?)\.?$/i);
    if (thirdPartyMatch) {
      return `${thirdPartyMatch[1]} 现已在付费的 ${thirdPartyMatch[2]} 方案中可用。自 ${thirdPartyMatch[3]} 起，您当前的方案将不再支持第三方模型访问。`;
    }

    // 模型下线/弃用通知长句：[Model] will be removed/deprecated/retired from Antigravity on [Date]
    const removedMatch = trimmed.match(/^(.+?)\s+(?:will be|is being)\s+(removed|deprecated|retired|sunset)(?:\s+from\s+Antigravity)?\s+on\s+(.+?)\.?$/i);
    if (removedMatch) {
      const model = removedMatch[1].trim();
      const action = removedMatch[2].toLowerCase();
      const dateStr = removedMatch[3].trim();
      let dateChn = dateStr;
      const monthMap = {
        january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
        july: 7, august: 8, september: 9, october: 10, november: 11, december: 12
      };
      const dMatch = dateStr.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
      if (dMatch) {
        const m = monthMap[dMatch[1].toLowerCase()] || dMatch[1];
        dateChn = `${dMatch[3]} 年 ${m} 月 ${dMatch[2]} 日`;
      }
      const actionChn = action === 'deprecated' ? '弃用' : '从 Antigravity 中下线';
      return `${model} 将于 ${dateChn} ${actionChn}。`;
    }

    // 修复局部半中半英断裂（例如：新建对话 in Project）
    if (/新建对话\s+in\s+Project/i.test(trimmed)) {
      return trimmed.replace(/新建对话\s+in\s+Project/gi, '在项目中新建对话');
    }
    if (/^in\s+Project$/i.test(trimmed)) {
      return '在项目中';
    }

    // 1. 快捷键气泡/菜单项后缀分离：
    // 支持组合键（Ctrl+Alt+A, Ctrl+M, Ctrl+/, Ctrl+..., (Ctrl+/)）与单按键（Enter, Return, Esc, Tab, Space）
    const shortcutMatch = trimmed.match(/^(.+?)\s+(\(?((?:(?:Ctrl|Alt|Shift|Cmd|Meta)\+[A-Za-z0-9\+\-\/\,\.\;\:\'\"\[\]\\=\`\?\…\.]+)|Enter|Return|Esc|Escape|Space|Tab|Backspace|Delete)\)?)$/i);
    if (shortcutMatch) {
      const label = shortcutMatch[1].trim();
      const shortcut = shortcutMatch[2].trim();
      const transLabel = translateString(label);
      if (transLabel !== label) {
        return `${transLabel} ${shortcut}`;
      }
    }

    // 1b. 前置快捷键气泡分离：
    // 例如：Alt+Enter Sends immediately / Ctrl+Enter Queues after the turn / Enter Sends immediately
    const prefixComboMatch = trimmed.match(/^((?:Ctrl|Alt|Shift|Cmd|Meta|Option)\+(?:Enter|Return|[A-Za-z0-9\+\-\/\,\.\;\:\'\"\[\]\\=\`\?]+))\s+(.+)$/i);
    if (prefixComboMatch) {
      const shortcut = prefixComboMatch[1].trim();
      const actionText = prefixComboMatch[2].trim();
      const transAction = translateString(actionText);
      if (transAction !== actionText) {
        return `${shortcut} ${transAction}`;
      }
    }
    const prefixEnterMatch = trimmed.match(/^(Enter|Return)\s+(Queues after the turn|Sends immediately|On empty prompt, sends next in queue|Sends next in queue|to send|to submit|submits)$/i);
    if (prefixEnterMatch) {
      const keyName = prefixEnterMatch[1].trim();
      const actionText = prefixEnterMatch[2].trim();
      const transAction = translateString(actionText);
      if (transAction !== actionText) {
        return `${keyName} ${transAction}`;
      }
    }

    // 1c. 节日限定外观描述动态日期：Small holiday details through Jan 1
    const holidayThroughMatch = trimmed.match(/^Small holiday details through\s+([A-Za-z]+)\s+(\d{1,2})\.?$/i);
    if (holidayThroughMatch) {
      const monthAbbrMap = {
        jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
        may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
        sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
      };
      const m = monthAbbrMap[holidayThroughMatch[1].toLowerCase()] || holidayThroughMatch[1];
      return `在 ${m} 月 ${holidayThroughMatch[2]} 日前展示节日限定视觉细节`;
    }

    // 1d. 订阅用户基础限额提示长句：[Plan] users receive the minimum base limits on Antigravity. You can upgrade to [Target] or above to receive higher rate limits.
    const baseLimitsMatch = trimmed.match(/^(.+?)\s+users receive the minimum base limits on Antigravity\.\s*You can upgrade to\s+(.+?)\s+or above to receive higher rate limits\.?$/i);
    if (baseLimitsMatch) {
      return `${baseLimitsMatch[1].trim()} 用户在 Antigravity 上享有基础最低限额。您可以升级至 ${baseLimitsMatch[2].trim()} 或更高方案以获取更高的调用速率上限。`;
    }

    // 2. 折叠标题带数量角标/箭头：[标题] [数字] [可选箭头]（例如 Skills & Rules 15 >, Custom Agents 0 v, Settings 2 >）
    const badgeMatch = trimmed.match(/^(.+?)\s+(\d+)\s*([>›»→vV^]?)$/);
    if (badgeMatch) {
      const title = badgeMatch[1].trim();
      const count = badgeMatch[2];
      const arrow = badgeMatch[3] || '';
      const transTitle = translateString(title);
      if (transTitle !== title) {
        return `${transTitle} ${count}${arrow ? ' ' + arrow : ''}`;
      }
    }

    // 3. 欢迎语正交矩阵（全量覆盖任意前缀、任意用户名、任意后缀的所有组合）：
    // 例如：Hey ganghuai, what should we build today? / Welcome back, ganghuai. Where should we pick up? / Good to see you, ganghuai. What's next?
    const greetingFullMatch = trimmed.match(/^(Good to see you|Welcome back|Hey|Hello|Hi|Good morning|Good afternoon|Good evening)[,\s]+([^.?!,]+?)[.,?!，。？！\s]+(what's next|where should we pick up|what should we build today|what are we working on today|how can I help you today)\??$/i);
    if (greetingFullMatch) {
      const prefix = greetingFullMatch[1].toLowerCase();
      const name = greetingFullMatch[2].trim();
      const suffix = greetingFullMatch[3].toLowerCase();

      let pChn = '很高兴见到你';
      if (prefix.includes('welcome back')) pChn = '欢迎回来';
      else if (prefix.includes('hey') || prefix === 'hi' || prefix === 'hello') pChn = '嗨';
      else if (prefix.includes('morning')) pChn = '早上好';
      else if (prefix.includes('afternoon')) pChn = '下午好';
      else if (prefix.includes('evening')) pChn = '晚上好';

      let sChn = '接下来想做些什么？';
      if (suffix.includes('pick up')) sChn = '我们从哪里继续？';
      else if (suffix.includes('build')) sChn = '今天我们构建什么？';
      else if (suffix.includes('working on')) sChn = '今天我们要做些什么？';
      else if (suffix.includes('help')) sChn = '今天有什么我可以帮您的？';

      return `${pChn}，${name}。${sChn}`;
    }

    // 4. 欢迎语无用户名变体：
    // 例如：Hey, what should we build today? / Welcome back. Where should we pick up? / Good to see you. What's next?
    const greetingNoNameMatch = trimmed.match(/^(Good to see you|Welcome back|Hey|Hello|Hi|Good morning|Good afternoon|Good evening)[.,?!，。？！\s]+(what's next|where should we pick up|what should we build today|what are we working on today|how can I help you today)\??$/i);
    if (greetingNoNameMatch) {
      const prefix = greetingNoNameMatch[1].toLowerCase();
      const suffix = greetingNoNameMatch[2].toLowerCase();

      let pChn = '很高兴见到你';
      if (prefix.includes('welcome back')) pChn = '欢迎回来';
      else if (prefix.includes('hey') || prefix === 'hi' || prefix === 'hello') pChn = '嗨';
      else if (prefix.includes('morning')) pChn = '早上好';
      else if (prefix.includes('afternoon')) pChn = '下午好';
      else if (prefix.includes('evening')) pChn = '晚上好';

      let sChn = '接下来想做些什么？';
      if (suffix.includes('pick up')) sChn = '我们从哪里继续？';
      else if (suffix.includes('build')) sChn = '今天我们构建什么？';
      else if (suffix.includes('working on')) sChn = '今天我们要做些什么？';
      else if (suffix.includes('help')) sChn = '今天有什么我可以帮您的？';

      return `${pChn}。${sChn}`;
    }

    // 5. 欢迎语单句前缀带用户名：Good to see you, [Name]. / Welcome back, [Name].
    const greetingNameMatch = trimmed.match(/^(Good to see you|Welcome back)[,\s]*([^.?!,]+?)[.,?!，。？！\s]*$/i);
    if (greetingNameMatch) {
      const prefix = greetingNameMatch[1].toLowerCase();
      const name = greetingNameMatch[2].trim();
      const pChn = prefix.includes('welcome back') ? '欢迎回来' : '很高兴见到你';
      return `${pChn}，${name}。`;
    }

    // 6. 欢迎语单句后缀：what should we build today? / where should we pick up? / what's next?
    const greetingSuffixMatch = trimmed.match(/^(what's next|where should we pick up|what should we build today|what are we working on today|how can I help you today)\??$/i);
    if (greetingSuffixMatch) {
      const suffix = greetingSuffixMatch[1].toLowerCase();
      if (suffix.includes('pick up')) return '我们从哪里继续？';
      if (suffix.includes('build')) return '今天我们构建什么？';
      if (suffix.includes('working on')) return '今天我们要做些什么？';
      if (suffix.includes('help')) return '今天有什么我可以帮您的？';
      return '接下来想做些什么？';
    }

    // 7. 配额用量提示：You have used [status] of your [quota] limit, it will fully refresh in [time].
    const limitMatch = trimmed.match(/^You have used\s+(.+?)\s+of your\s+(.+?)\s+limit,\s*it will fully refresh in\s+(.+?)\.?$/i);
    if (limitMatch) {
      const [, status, limitType, timeStr] = limitMatch;
      
      let limitChn = limitType;
      if (/weekly/i.test(limitType)) limitChn = '每周配额';
      else if (/5-hour/i.test(limitType)) limitChn = '5 小时配额';
      else if (/daily/i.test(limitType)) limitChn = '每日配额';
      else if (/monthly/i.test(limitType)) limitChn = '每月配额';
      else limitChn = `${limitType} 配额`;

      let statusChn = '部分';
      if (/some/i.test(status)) statusChn = '部分';
      else if (/all/i.test(status)) statusChn = '全部';
      else if (/none/i.test(status)) statusChn = '0';
      else statusChn = status;

      const timeChn = timeStr
        .replace(/(\d+)\s*days?/gi, '$1 天')
        .replace(/(\d+)\s*hours?/gi, '$1 小时')
        .replace(/(\d+)\s*minutes?/gi, '$1 分钟')
        .replace(/(\d+)\s*seconds?/gi, '$1 秒')
        .replace(/,\s*/g, ' ')
        .trim();

      return `您已使用 ${limitChn} 的${statusChn}用量，将在 ${timeChn} 后完全重置。`;
    }

    // 8. 刷新时间片段：it will fully refresh in [time]
    const refreshMatch = trimmed.match(/it will fully refresh in\s+([^.]+)\.?$/i);
    if (refreshMatch) {
      const timeChn = refreshMatch[1]
        .replace(/(\d+)\s*days?/gi, '$1 天')
        .replace(/(\d+)\s*hours?/gi, '$1 小时')
        .replace(/(\d+)\s*minutes?/gi, '$1 分钟')
        .replace(/(\d+)\s*seconds?/gi, '$1 秒')
        .replace(/,\s*/g, ' ')
        .trim();
      return text.replace(refreshMatch[0], `将在 ${timeChn} 后完全刷新`);
    }

    // 9. 当前方案：Your Plan: [Plan Name] / Current Plan: [Plan Name]
    const planMatch = trimmed.match(/^(?:Your|Current)\s+Plan:\s*(.+)$/i);
    if (planMatch) {
      const rawPlan = planMatch[1].trim();
      const transPlan = EXACT_MAP.get(rawPlan) || LOWER_EXACT_MAP.get(rawPlan.toLowerCase()) || rawPlan;
      return `当前方案：${transPlan}`;
    }

    // 9b. 字号与缩放动态值：Font size: 14px / Zoom: 100%
    const fontSizeColonMatch = trimmed.match(/^Font\s+size:\s*(\d+\s*px)$/i);
    if (fontSizeColonMatch) {
      return `字体大小：${fontSizeColonMatch[1].replace(/\s+/g, '')}`;
    }
    const zoomColonMatch = trimmed.match(/^(?:Zoom|Scale):\s*(\d+%)$/i);
    if (zoomColonMatch) {
      return `缩放比例：${zoomColonMatch[1]}`;
    }

    // 10. 对话轮数：Turn X of Y
    const turnMatch = trimmed.match(/^Turn\s+(\d+)\s+of\s+(\d+)$/i);
    if (turnMatch) {
      return `第 ${turnMatch[1]} 轮，共 ${turnMatch[2]} 轮`;
    }

    // 11. 轮数总计：X turns / X turn
    const turnsMatch = trimmed.match(/^(\d+)\s+turns?$/i);
    if (turnsMatch) {
      return `${turnsMatch[1]} 轮对话`;
    }

    // 12. 相对时间：X (seconds|minutes|hours|days|weeks|months|years) ago
    const timeAgoMatch = trimmed.match(/^(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i);
    if (timeAgoMatch) {
      const num = timeAgoMatch[1];
      const unit = timeAgoMatch[2].toLowerCase();
      const unitMap = { second: '秒', minute: '分钟', hour: '小时', day: '天', week: '周', month: '个月', year: '年' };
      return `${num} ${unitMap[unit] || unit}前`;
    }

    // 13. 刚刚：just now
    if (/^just now$/i.test(trimmed)) {
      return '刚刚';
    }

    // 14. 智能体运行数：X agents running
    const agentMatch = trimmed.match(/^(\d+)\s+agents?\s+running$/i);
    if (agentMatch) {
      return `${agentMatch[1]} 个智能体运行中`;
    }

    // 15. 文件变更数：X files changed
    const fileMatch = trimmed.match(/^(\d+)\s+files?\s+changed$/i);
    if (fileMatch) {
      return `${fileMatch[1]} 个文件发生变更`;
    }

    // 16. Token 计数：X tokens
    const tokenMatch = trimmed.match(/^([\d,.]+)\s*tokens?$/i);
    if (tokenMatch) {
      return `${tokenMatch[1]} Token`;
    }

    // 17. 版本号：Version X.Y.Z
    const versionMatch = trimmed.match(/^Version\s+([\d.]+)$/i);
    if (versionMatch) {
      return `版本 ${versionMatch[1]}`;
    }

    // 18. 明细展开折叠按钮：Show X breakdown(s) / Hide X breakdown(s)
    const showBreakdownMatch = trimmed.match(/^Show\s+(\d+)\s+breakdowns?$/i);
    if (showBreakdownMatch) {
      return `显示 ${showBreakdownMatch[1]} 项明细`;
    }
    const hideBreakdownMatch = trimmed.match(/^Hide\s+(\d+)\s+breakdowns?$/i);
    if (hideBreakdownMatch) {
      return `隐藏 ${hideBreakdownMatch[1]} 项明细`;
    }
    const breakdownCountMatch = trimmed.match(/^(\d+)\s+breakdowns?$/i);
    if (breakdownCountMatch) {
      return `${breakdownCountMatch[1]} 项明细`;
    }

    // 19. 项目删除与活跃对话统计：including X active conversation(s)
    const incActiveMatch = trimmed.match(/^[,\s\(（]*including\s+(\d+)\s+active\s+conversations?[\.\s\)）]*$/i);
    if (incActiveMatch) {
      return `（包含 ${incActiveMatch[1]} 个活跃对话）`;
    }

    // 20. 复合项目删除长句：[前缀] including X active conversation(s)
    const fullIncMatch = trimmed.match(/^(.+?)[,\s\(（]*including\s+(\d+)\s+active\s+conversations?[\.\s\)）]*$/i);
    if (fullIncMatch) {
      const prefix = fullIncMatch[1].trim();
      const count = fullIncMatch[2];
      let prefixChn = prefix;
      if (/^Permanently delete\s+(.+)$/i.test(prefix)) {
        const proj = prefix.replace(/^Permanently delete\s+/i, '');
        prefixChn = `永久删除 ${proj}`;
      }
      return `${prefixChn}（包含 ${count} 个活跃对话）`;
    }

    // 21. 通用 including X conversation(s)
    const incConvMatch = trimmed.match(/^including\s+(\d+)\s+conversations?\.?$/i);
    if (incConvMatch) {
      return `（包含 ${incConvMatch[1]} 个对话）`;
    }

    // 22. Markdown 服务条款链接模式
    const termsMdMatch = trimmed.match(/^By using this app, you agree to its\s+\[Terms of Service\]\((.+?)\)\.?$/i);
    if (termsMdMatch) {
      return `使用此应用即表示您同意其 [服务条款](${termsMdMatch[1]})。`;
    }

    // 23. 独立单词 including
    if (/^[,\s\(（]*including[,\s\)）:\.]*$/i.test(trimmed)) {
      return '包含';
    }

    // 24. 动态邮箱反馈复选框：Send feedback as [email]
    const feedbackEmailMatch = trimmed.match(/^Send feedback as\s+(.+)$/i);
    if (feedbackEmailMatch) {
      return `以 ${feedbackEmailMatch[1]} 身份发送反馈`;
    }

    // 25. 法律条款整句变体（忽略标点与多余空格）
    const legalHelpMatch = trimmed.match(/^Visit\s+Legal Help\s+to ask for content changes for legal reasons\.?$/i);
    if (legalHelpMatch) {
      return '如因法律原因请求更改内容，请访问法律帮助。';
    }

    // 26. 模型与思考程度模式：[Model Name] (Low|Medium|High|Minimal|Max|Maximum|Auto|Off|Default)
    const modelEffortMatch = trimmed.match(/^(.+?)\s+\(?(Low|Medium|High|Minimal|Max|Maximum|Auto|Off|Default)\)?$/i);
    if (modelEffortMatch) {
      const modelPart = modelEffortMatch[1].trim();
      const effortPart = modelEffortMatch[2].toLowerCase();
      const effortMap = {
        low: '低', medium: '中', high: '高',
        minimal: '极简', max: '最高', maximum: '最高',
        auto: '自动', off: '关闭', default: '默认'
      };
      if (EXACT_MAP.has(modelPart) || /^(?:Gemini|Claude|GPT|DeepSeek|Llama|Sonnet|Opus|Haiku|o\d)/i.test(modelPart)) {
        const transModel = translateString(modelPart);
        return `${transModel} ${effortMap[effortPart] || effortPart}`;
      }
    }

    // 26b. 思考程度标签变体：Thinking effort: High / Thinking: High / Effort: Medium
    const effortPrefixMatch = trimmed.match(/^(?:Thinking(?:\s+effort)?|Reasoning(?:\s+effort)?|Effort):\s*(Low|Medium|High|Minimal|Max|Maximum|Auto|Off|Default)$/i);
    if (effortPrefixMatch) {
      const effortMap = {
        low: '低', medium: '中', high: '高',
        minimal: '极简', max: '最高', maximum: '最高',
        auto: '自动', off: '关闭', default: '默认'
      };
      return `思考程度：${effortMap[effortPrefixMatch[1].toLowerCase()] || effortPrefixMatch[1]}`;
    }

    // 26c. 模型状态徽章后缀分离：[Model Name] (New|Beta|Preview|Recommended|Experimental|Deprecated|Fast)
    const modelBadgeMatch = trimmed.match(/^(.+?)\s+\(?(New|Beta|Preview|Recommended|Experimental|Deprecated|Legacy)\)?$/i);
    if (modelBadgeMatch) {
      const modelPart = modelBadgeMatch[1].trim();
      const badgePart = modelBadgeMatch[2].toLowerCase();
      const badgeMap = {
        new: '最新', beta: '测试版', preview: '预览版',
        recommended: '推荐', experimental: '实验性',
        deprecated: '已弃用', legacy: '旧版'
      };
      if (/^(?:Gemini|Claude|GPT|DeepSeek|Llama|Sonnet|Opus|Haiku|o\d)/i.test(modelPart)) {
        return `${modelPart}（${badgeMap[badgePart] || badgePart}）`;
      }
    }

    // 27. 超链接切分独立子片段（Legal Help 区域）
    if (/^Visit$/i.test(trimmed)) {
      return '访问';
    }
    if (/^to ask for content changes for legal reasons\.?$/i.test(trimmed)) {
      return '以了解因法律原因申请内容变更的相关信息。';
    }

    return text;
  }

  function translateString(text) {
    if (!text || !text.trim()) return text;
    const trimmed = text.trim();
    const normalized = trimmed.replace(/\s+/g, ' ');

    // 1. 严格全词匹配（同时兼容中间多空格/换行规范化）
    if (EXACT_MAP.has(trimmed)) {
      return text.replace(trimmed, EXACT_MAP.get(trimmed));
    }
    if (normalized !== trimmed && EXACT_MAP.has(normalized)) {
      return text.replace(trimmed, EXACT_MAP.get(normalized));
    }

    // 2. 剥离尾部标点符号（如冒号、括号、句号、提示符号 ⓘ）后二次匹配
    const cleaned = cleanKey(normalized);
    if (cleaned) {
      if (EXACT_MAP.has(cleaned)) {
        const trans = EXACT_MAP.get(cleaned);
        return normalized === trimmed ? text.replace(cleaned, trans) : text.replace(trimmed, trans);
      }
      if (LOWER_EXACT_MAP.has(cleaned.toLowerCase())) {
        const trans = LOWER_EXACT_MAP.get(cleaned.toLowerCase());
        return normalized === trimmed ? text.replace(cleaned, trans) : text.replace(trimmed, trans);
      }
    }

    // 3. 忽略大小写的全词匹配
    const lowerNorm = normalized.toLowerCase();
    if (LOWER_EXACT_MAP.has(lowerNorm)) {
      return text.replace(trimmed, LOWER_EXACT_MAP.get(lowerNorm));
    }

    // 4. 动态正则模式匹配（快捷键、角标、问候语、配额、思考程度等）
    const dynamicResult = translateDynamicPatterns(normalized);
    if (dynamicResult !== normalized) {
      return text.replace(trimmed, dynamicResult);
    }

    // 5. 安全长短语多重替换
    let result = text;
    let modified = false;

    // 内嵌模式安全正则替换（项目删除等活跃会话数量统计）
    if (/including\s+(\d+)\s+active\s+conversations?/i.test(result)) {
      result = result.replace(/[,\s\(（]*including\s+(\d+)\s+active\s+conversations?[\.\s\)）]*/gi, '（包含 $1 个活跃对话）');
      modified = true;
    }
    for (let i = 0; i < PHRASE_LIST.length; i++) {
      const [eng, chn] = PHRASE_LIST[i];
      if (result.includes(eng)) {
        result = result.replaceAll(eng, chn);
        modified = true;
      }
    }
    return modified ? result : text;
  }

  function translateTextNode(textNode) {
    if (!textNode || textNode.nodeType !== 3) return;
    const parent = textNode.parentNode;
    if (!parent || isIgnored(parent)) return;

    const original = textNode.nodeValue;
    if (!original || !original.trim()) return;

    // 防止二次处理自身已翻译的内容
    if (textNode.__translatedValue && textNode.__translatedValue === original) {
      return;
    }

    const translated = translateString(original);
    if (translated !== original) {
      textNode.__translatedValue = translated;
      textNode.nodeValue = translated;
    }
  }

  function translateAttributes(element) {
    if (!element || element.nodeType !== 1) return;
    if (isIgnored(element)) return;

    // 下拉框选项 <option>
    if (element.tagName === 'OPTION') {
      const optText = element.text;
      const trans = translateString(optText);
      if (trans !== optText) element.text = trans;
    }

    // Placeholder
    if (element.hasAttribute('placeholder')) {
      const ph = element.getAttribute('placeholder');
      if (PLACEHOLDER_MAP.has(ph)) {
        element.setAttribute('placeholder', PLACEHOLDER_MAP.get(ph));
      } else {
        const trans = translateString(ph);
        if (trans !== ph) element.setAttribute('placeholder', trans);
      }
    }

    // Title
    if (element.hasAttribute('title')) {
      const title = element.getAttribute('title');
      const trans = translateString(title);
      if (trans !== title) element.setAttribute('title', trans);
    }

    // Aria-label
    if (element.hasAttribute('aria-label')) {
      const aria = element.getAttribute('aria-label');
      const trans = translateString(aria);
      if (trans !== aria) element.setAttribute('aria-label', trans);
    }

    // data-tooltip / data-title / data-placeholder
    for (const attr of ['data-tooltip', 'data-title', 'data-placeholder']) {
      if (element.hasAttribute(attr)) {
        const val = element.getAttribute(attr);
        const trans = translateString(val);
        if (trans !== val) element.setAttribute(attr, trans);
      }
    }

    // 按钮类 input 的 value
    if (element.tagName === 'INPUT') {
      const inputType = (element.getAttribute('type') || '').toLowerCase();
      if ((inputType === 'button' || inputType === 'submit' || inputType === 'reset') && element.value) {
        const trans = translateString(element.value);
        if (trans !== element.value) element.value = trans;
      }
    }
  }

  function walkNode(rootNode) {
    if (!rootNode) return;
    if (isIgnored(rootNode)) return;

    if (rootNode.nodeType === 3) {
      translateTextNode(rootNode);
      return;
    }

    if (rootNode.nodeType === 1) {
      translateAttributes(rootNode);

      // 深度 Shadow DOM 递归穿透
      if (rootNode.shadowRoot) {
        walkNode(rootNode.shadowRoot);
        observeRoot(rootNode.shadowRoot);
      }

      // 针对欢迎语专用类名容器 (.home-greeting-title) 进行定向安全处理
      if (rootNode.classList && rootNode.classList.contains('home-greeting-title')) {
        const full = rootNode.textContent ? rootNode.textContent.trim() : '';
        if (
          /Good to see you/i.test(full) ||
          /Welcome back/i.test(full) ||
          /what should we build today/i.test(full) ||
          /Where should we pick up/i.test(full) ||
          /What's next/i.test(full) ||
          /^Hey\s+/i.test(full)
        ) {
          const trans = translateString(full);
          if (trans !== full) {
            rootNode.textContent = trans;
            return;
          }
        }
      }


      let child = rootNode.firstChild;
      while (child) {
        walkNode(child);
        child = child.nextSibling;
      }
    }
  }

  let pendingNodes = [];
  let isFrameScheduled = false;

  function scheduleBatch() {
    if (isFrameScheduled) return;
    isFrameScheduled = true;

    requestAnimationFrame(() => {
      isFrameScheduled = false;
      const nodes = pendingNodes;
      pendingNodes = [];
      for (let i = 0; i < nodes.length; i++) {
        walkNode(nodes[i]);
      }
    });
  }

  const observedRoots = new WeakSet();

  function observeRoot(root) {
    if (!root || observedRoots.has(root)) return;
    observedRoots.add(root);

    const observer = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'childList') {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const added = m.addedNodes[j];
            if (!isIgnored(added)) {
              pendingNodes.push(added);
            }
          }
        } else if (m.type === 'characterData') {
          translateTextNode(m.target);
        } else if (m.type === 'attributes') {
          translateAttributes(m.target);
        }
      }
      if (pendingNodes.length > 0) {
        scheduleBatch();
      }
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label', 'data-tooltip', 'data-title', 'data-placeholder'],
    });
  }

  // 动态劫持 attachShadow 实现对后续所有 Shadow DOM 的无缝自动接管
  if (typeof Element !== 'undefined' && Element.prototype.attachShadow) {
    const originalAttachShadow = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function(init) {
      const shadow = originalAttachShadow.call(this, init);
      observeRoot(shadow);
      walkNode(shadow);
      return shadow;
    };
  }

  function init() {
    const rootTarget = document.documentElement || document.body;
    if (!rootTarget) {
      document.addEventListener('DOMContentLoaded', init);
      return;
    }
    walkNode(rootTarget);
    observeRoot(rootTarget);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
