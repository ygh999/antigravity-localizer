/**
 * 全自动增量词条翻译补全器
 * 用法: node tools/auto-translate.js [version]
 *
 * 多通道自适应翻译策略:
 * 1. 若配置了 GEMINI_API_KEY / GOOGLE_API_KEY，优先使用 Gemini API 批量高质量精翻
 * 2. 否则先试探 Google Translate 通道；若遇限流(429)或不可达，自动秒切至国内直连友好的 MyMemory 通道
 * 3. 严格执行纯中文清洗与专有名词保护，自动合入 src/i18n/zh-CN.json
 * 4. 完全离线时优雅跳过，不影响已有全量词典的无缝重打包
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const tls = require('tls');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const snapshotsDir = path.join(rootDir, 'snapshots');
const dictPath = path.join(rootDir, 'src', 'i18n', 'zh-CN.json');

const PROTECTED_TERMS = [
  'Antigravity', 'Gemini', 'Claude', 'GPT-OSS', 'GPT', 'OpenAI',
  'Google', 'GitHub', 'Windows', 'macOS', 'Linux', 'WSL', 'SSH',
  'Passkey', 'WebAuthn', 'OAuth', 'MCP', 'Chrome', 'Chromium',
  'URL', 'QR', 'JSON', 'Token', 'API'
];

let cachedProxyConfig;
function getProxyConfig() {
  if (cachedProxyConfig !== undefined) return cachedProxyConfig;
  let proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy || '';
  if (!proxyUrl && process.platform === 'win32') {
    try {
      const out = execSync(
        'reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" /v ProxyEnable',
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      );
      if (/0x1\b/.test(out)) {
        const srvOut = execSync(
          'reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" /v ProxyServer',
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
        );
        const m = srvOut.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i);
        if (m) {
          proxyUrl = m[1].trim();
          if (proxyUrl.includes('=')) {
            const httpsMatch = proxyUrl.match(/https=([^;]+)/i) || proxyUrl.match(/http=([^;]+)/i);
            proxyUrl = httpsMatch ? httpsMatch[1] : '';
          }
          if (proxyUrl && !/^https?:\/\//i.test(proxyUrl)) {
            proxyUrl = 'http://' + proxyUrl;
          }
        }
      }
    } catch (e) {
      // 忽略注册表读取失败
    }
  }
  if (proxyUrl) {
    try {
      const u = new URL(proxyUrl);
      cachedProxyConfig = { host: u.hostname, port: parseInt(u.port, 10) || 80 };
      return cachedProxyConfig;
    } catch (e) {}
  }
  cachedProxyConfig = null;
  return null;
}

function requestWithOptionalProxy(urlStr, options = {}, body = null, timeoutMs = 10000) {
  const u = new URL(urlStr);
  const proxy = getProxyConfig();

  const doRequest = (createConnection) => new Promise((resolve, reject) => {
    const reqOpts = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: timeoutMs
    };
    if (createConnection) reqOpts.createConnection = createConnection;

    const req = https.request(reqOpts, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error('Invalid JSON response'));
          }
        } else {
          reject(new Error(`HTTP ${res.statusCode}`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Request timeout')));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });

  if (!proxy) {
    return doRequest(null);
  }

  return new Promise((resolve, reject) => {
    const tunnelReq = http.request({
      host: proxy.host,
      port: proxy.port,
      method: 'CONNECT',
      path: `${u.hostname}:${u.port || 443}`,
      timeout: timeoutMs
    });
    tunnelReq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`Proxy CONNECT HTTP ${res.statusCode}`));
        return;
      }
      doRequest(() => tls.connect({ socket, servername: u.hostname }))
        .then(resolve)
        .catch(reject);
    });
    tunnelReq.on('timeout', () => tunnelReq.destroy(new Error('Proxy timeout')));
    tunnelReq.on('error', () => {
      // 代理不可用时自动回退直连
      doRequest(null).then(resolve).catch(reject);
    });
    tunnelReq.end();
  });
}

function httpsPostJson(urlStr, payload, timeoutMs = 15000) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  return requestWithOptionalProxy(
    urlStr,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': body.length
      }
    },
    body,
    timeoutMs
  );
}

function httpsGetJson(urlStr, timeoutMs = 8000) {
  return requestWithOptionalProxy(
    urlStr,
    {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
      }
    },
    null,
    timeoutMs
  );
}

function protectTerms(text) {
  const tokens = [];
  let protectedText = text;
  for (const term of PROTECTED_TERMS) {
    const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    protectedText = protectedText.replace(re, (match) => {
      const token = `XTERM${tokens.length}X`;
      tokens.push(match);
      return token;
    });
  }
  return { protectedText, tokens };
}

function restoreTerms(text, tokens) {
  let out = text;
  for (let i = 0; i < tokens.length; i++) {
    const re = new RegExp(`X\\s*TERM\\s*${i}\\s*X`, 'gi');
    out = out.replace(re, tokens[i]);
  }
  return out;
}

function sanitizeChineseTranslation(orig, trans) {
  if (!trans || typeof trans !== 'string') return null;
  let cleaned = trans.trim();
  // 清理多余的英文注释括号残留
  cleaned = cleaned.replace(/\s*[（(][A-Za-z0-9\s.,'’\-!?]+[）)]\s*$/g, (m) => {
    const inner = m.slice(1, -1).trim();
    if (PROTECTED_TERMS.some((t) => t.toLowerCase() === inner.toLowerCase())) {
      return m;
    }
    return '';
  });
  // 清理中文全角标点前的多余空白
  cleaned = cleaned.replace(/\s+([。，！？；：、…])/g, '$1');
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
  if (!/[\u4e00-\u9fff]/.test(cleaned) || cleaned === orig.trim()) {
    return null;
  }
  // 反义安全拦截：若原文明显为肯定语义（不含否定词根），防止劣质机翻出现反义词
  const origHasNegation = /\b(not|no|never|none|cannot|can't|won't|don't|didn't|unable|invalid|unauthorized|unavailable|insecure|failed|error|missing|abort|aborted|violation|destroyed)\b/i.test(orig);
  if (!origHasNegation && /(不安全|不可用|无效|未找到|禁止|无法)/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

async function translateViaGemini(items, apiKey) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = `你是 Google Antigravity 桌面客户端的资深中文本地化专家。
请将以下 JSON 数组中的英文 UI 文本批量翻译为地道、简洁的简体中文。

严格要求：
1. 纯中文原则：绝对不要输出中英对照括号（例如禁止写 "确认退出 (Confirm Quit)"）。
2. 专有名词保持英文原样：Antigravity, Gemini, Claude, GPT, WSL, SSH, Passkey, Windows, macOS, Linux, GitHub, MCP, Chrome, URL, QR, Token。
3. 保留原有占位符（如 %s, {0}, ... 省略号）。
4. 仅返回合法的 JSON 对象，键为原始英文，值为对应的中文译文，不要附加任何解释。

待翻译列表：
${JSON.stringify(items, null, 2)}`;

  const res = await httpsPostJson(endpoint, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1
    }
  });

  const text = res?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty Gemini response');
  return JSON.parse(text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
}

async function translateBatchViaGoogleFree(items) {
  const results = {};
  const BATCH_SIZE = 20;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    const sep = '\n###SEP###\n';
    const protectedBatch = batch.map(protectTerms);
    const joined = protectedBatch.map((p) => p.protectedText).join(sep);

    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=${encodeURIComponent(joined)}`;
    const data = await httpsGetJson(url, 6000);
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Unexpected Google Translate response');
    }
    const rawJoined = data[0].map((seg) => (seg && seg[0] ? seg[0] : '')).join('');
    const parts = rawJoined.split(/\n?\s*###\s*SEP\s*###\s*\n?/i);
    if (parts.length !== batch.length) {
      throw new Error('Google batch split mismatch');
    }
    for (let j = 0; j < batch.length; j++) {
      results[batch[j]] = restoreTerms(parts[j], protectedBatch[j].tokens);
    }
  }

  return results;
}

async function translateSingleViaMyMemory(text) {
  const { protectedText, tokens } = protectTerms(text);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(protectedText)}&langpair=en|zh-CN`;
  const data = await httpsGetJson(url, 8000);
  if (data && data.quotaFinished) {
    throw new Error('MyMemory quota finished');
  }
  const raw = data?.responseData?.translatedText;
  if (!raw || typeof raw !== 'string') return null;
  if (/MYMEMORY WARNING/i.test(raw)) {
    throw new Error('MyMemory rate limited');
  }
  return restoreTerms(raw, tokens);
}

async function translateBatchViaMyMemory(items) {
  const results = {};
  const CONCURRENCY = 5;
  let index = 0;
  let quotaExceeded = false;

  async function worker() {
    while (index < items.length && !quotaExceeded) {
      const current = items[index++];
      try {
        results[current] = await translateSingleViaMyMemory(current);
      } catch (err) {
        if (/quota|rate limited/i.test(err.message)) {
          quotaExceeded = true;
          break;
        }
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function runAutoTranslate(versionArg) {
  let version = versionArg;
  if (!version) {
    if (!fs.existsSync(snapshotsDir)) return { addedCount: 0, skipped: true };
    const files = fs.readdirSync(snapshotsDir)
      .filter((f) => f.startsWith('pending-ui-') && f.endsWith('.json'))
      .sort();
    if (files.length === 0) return { addedCount: 0, skipped: true };
    version = files[files.length - 1].replace('pending-ui-', '').replace('.json', '');
  }

  const pendingPath = path.join(snapshotsDir, `pending-ui-${version}.json`);
  if (!fs.existsSync(pendingPath)) {
    return { addedCount: 0, skipped: true };
  }

  const pendingData = JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
  const rawItems = (pendingData.items || []).map((x) => (typeof x === 'string' ? x : x.text));
  if (rawItems.length === 0) {
    return { addedCount: 0, skipped: false };
  }

  const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
  dict.exact = dict.exact || {};

  const toTranslate = [];
  const seen = new Set();
  for (const raw of rawItems) {
    const key = raw.trim();
    if (!key || seen.has(key) || dict.exact[key]) continue;
    seen.add(key);
    toTranslate.push(key);
  }

  if (toTranslate.length === 0) {
    return { addedCount: 0, skipped: false };
  }

  console.log(`\n🌐 正在为 v${version} 自动补全 ${toTranslate.length} 条新增 UI 词条...`);

  let rawMap = {};
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  if (apiKey) {
    try {
      console.log('   通道 [1/3]: Gemini AI 高质量翻译中...');
      rawMap = await translateViaGemini(toTranslate, apiKey);
    } catch (e) {
      console.warn(`   ⚠️ Gemini API 失败 (${e.message})，切换在线翻译备选通道...`);
    }
  }

  if (Object.keys(rawMap).length === 0) {
    try {
      console.log('   通道 [Google]: 尝试批量翻译...');
      rawMap = await translateBatchViaGoogleFree(toTranslate);
    } catch (e) {
      console.log(`   通道 [Google] 受限 (${e.message})，自动切换国内直连通道 [MyMemory]...`);
      try {
        rawMap = await translateBatchViaMyMemory(toTranslate);
      } catch (e2) {
        console.warn(`   ⚠️ 当前处于离线状态 (${e2.message})，将使用已有全量词典继续无缝构建。`);
        return { addedCount: 0, offline: true };
      }
    }
  }

  let addedCount = 0;
  const addedEntries = [];
  for (const key of toTranslate) {
    const cleaned = sanitizeChineseTranslation(key, rawMap[key]);
    if (cleaned) {
      dict.exact[key] = cleaned;
      addedCount++;
      addedEntries.push({ key, value: cleaned });
    }
  }

  if (addedCount > 0) {
    fs.writeFileSync(dictPath, JSON.stringify(dict, null, 2) + '\n', 'utf8');
    console.log(`✅ 已自动合入 ${addedCount} 条纯中文新词条至 src/i18n/zh-CN.json！`);
    for (const e of addedEntries.slice(0, 10)) {
      console.log(`   + "${e.key}" => "${e.value}"`);
    }
    if (addedEntries.length > 10) {
      console.log(`   ... 及另外 ${addedEntries.length - 10} 条`);
    }

    pendingData.items = (pendingData.items || []).filter((item) => {
      const k = (typeof item === 'string' ? item : item.text).trim();
      return !dict.exact[k];
    });
    pendingData.autoTranslatedAt = new Date().toISOString();
    pendingData.autoTranslatedCount = addedCount;
    fs.writeFileSync(pendingPath, JSON.stringify(pendingData, null, 2), 'utf8');
  } else {
    console.log('ℹ️ 本次未获取到有效在线译文，继续使用现有全量词典构建。');
  }

  return { addedCount, addedEntries };
}

if (require.main === module) {
  const ver = process.argv[2];
  runAutoTranslate(ver).catch((err) => {
    console.warn(`⚠️ 自动翻译阶段发生异常 (${err.message})，不影响后续构建。`);
  });
}

module.exports = {
  runAutoTranslate,
  sanitizeChineseTranslation,
  protectTerms,
  restoreTerms
};
