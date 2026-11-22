[English](README_EN.md) | [简体中文](README.md)

# 🌐 Antigravity 深度纯中文本地化工具 (v2.0.0)

专为 **Google Antigravity** 打造的端到端、无侵入式桌面端界面汉化工具。基于 Electron 双进程深度劫持引擎与高阶动态模式翻译器，实现客户端 **100% 地道纯中文支持**，并提供**官方版本更新后的自动化增量迁移能力**。

---

## 🌟 核心特性

- 🎯 **100% 纯中文体验**：严格践行纯中文规范，杜绝 `(Default)`、`(Verbose)`、`(Rules)` 等中英括号对照残留。
- ⚡ **双进程物理层覆盖**：
  - **主进程**：原生应用菜单（Menu）、窗口标题栏、系统托盘（Tray）全局递归劫持与映射。
  - **渲染进程**：注入高性能轻量级 DOM 实时汉化引擎，支持 **Shadow DOM 递归穿透** 与动态浮层（Portal / Dropdown / Tooltip）持续监听。
- 🧠 **高阶动态模式翻译引擎**：
  - **问候语正交矩阵**：全量覆盖任意前缀、任意用户名与任务提问（如 `Hey ganghuai, what should we build today?`）。
  - **用量与配额刷新**：倒计时动态参数化（`Resets in 6d 17h` -> `6 天 17 小时后重置`）、百分比（`94% left` -> `剩余 94%`）。
  - **快捷键气泡分离**：智能剥离单按键与组合按键（`Send Message Enter`、`Select Model (Ctrl+M)`）。
  - **模型通知与下线通告**：美式日期自动重组为中文年月日（`将于 2026 年 11 月 30 日从 Antigravity 中下线`）。
- 🛡️ **DOM 安全铁律**：严禁覆写通用父容器 textContent，严格收敛于叶子 TextNode 与专用安全容器，彻底根治"样式擦除/CSS 裸露"缺陷。
- 🔄 **官方版本更新增量迁移体系**：内置文本快照提取、跨版本 Diff 对比与自动化补丁重构工具链，官方升级后 1 分钟恢复汉化。
- 🧪 **自动化质量闭环**：内置 93 项单元测试与 52 项 ASAR 解包断言，100% 自动化回归测试保障。

---

## 🚀 极速使用指南（适合所有用户）

只需简单 3 步，即可一键将 Antigravity 切换为纯中文界面：

### 第 1 步：完全退出 Antigravity
确保任务栏右下角系统托盘中的 Antigravity 已完全退出（或在任务管理器中结束相关进程）。

### 第 2 步：双击运行部署脚本
在当前项目目录下，找到并双击运行：
👉 **`apply_patch.bat`**

> [!NOTE]
> 脚本具备纯 7 位 ASCII 编码容错，内置进程安全关闭、自动备份官方原版（`app.asar.bak`）、失败自动重试机制。

### 第 3 步：启动客户端
打开 Antigravity，即可畅享全新、地道的纯中文界面！

---

## 🛠️ 开发者与进阶指南

如果您想参与词条贡献、自定义规则或手动构建：

### 1. 环境准备
确保本机安装了 Node.js（推荐 v18+）：
```bash
cd antigravity-localizer
npm install
```

### 2. 命令速查表

| 命令 | 说明 |
| :--- | :--- |
| `npm run build` | 解包 `app.asar`，注入汉化核心与词典，重新打包生成 `app.asar.patched` |
| `npm run install` | 构建并自动替换安装（如遇占用会自动调用部署脚本） |
| `npm test` | 一键运行 **93 项单元测试** 与 **52 项 ASAR 解包断言**（全绿保障） |
| `npm run version` | 检测当前 Antigravity 安装版本、备份版本与打补丁状态 |
| `npm run extract` | 自动扫描客户端所有 JS 代码，提取自然语言文本快照至 `snapshots/` |
| `npm run diff` | 对比不同版本的快照差集，自动生成增量 Markdown 差异报告 |
| `npm run upgrade` | 官方升级后的自动化增量重构与部署 |
| `npm run restore` | 一键无损还原为官方原版英文环境 |

---

## 🔄 官方版本升级后的无痛更新指南

当 Antigravity 官方发布新版本覆盖更新后，汉化补丁可能会被重置为英文。使用以下流程可秒级恢复：

```mermaid
flowchart LR
    A["1. 版本检测<br/>(npm run version)"] --> B["2. 提取新版文本快照<br/>(npm run extract)"]
    B --> C["3. 差异对比<br/>(npm run diff)"]
    C --> D["4. 增量录入新词条<br/>(查看 diff 报告)"]
    D --> E["5. 一键升级构建<br/>(npm run upgrade)"]
```

1. **检测当前版本**：
   ```bash
   npm run version
   ```
   工具会自动比对当前安装的客户端版本号（例如 `2.34.0`）与上次打补丁的版本号。

2. **提取文本快照**：
   ```bash
   npm run extract
   ```
   工具会自动解包提取新版中所有自然语言字符串并保存至 `snapshots/strings-<版本号>.json`。

3. **对比文本差异**：
   ```bash
   npm run diff
   ```
   自动对比新旧版本快照，生成 `snapshots/diff-report-<旧版>-<新版>.md` 报告，精准列出新版新增的待翻译字符串。

4. **录入新词（若有）**：
   将新增的 UI 文本补充进 `src/i18n/zh-CN.json`（或动态正则 `src/runtime-translator.js`）。

5. **一键构建并部署**：
   ```bash
   npm run upgrade
   ```
   或直接双击 `apply_patch.bat` 完成上线！

---

## 📁 项目目录结构

```
antigravity-localizer/
├── .gitignore                    # Git 忽略配置（过滤 node_modules、app.asar.patched 等）
├── package.json                  # 项目依赖与丰富 scripts 指令
├── README.md                     # 本说明文档
├── patch-meta.json               # 补丁与版本元数据
├── apply_patch.bat               # Windows 一键免安装部署脚本（纯 7 位 ASCII）
├── apply_patch.ps1               # PowerShell 部署脚本
├── src/                          # 核心源码
│   ├── cli.js                    # 统一 CLI 工具入口
│   ├── patcher.js                # 核心 ASAR 打包与注入引擎
│   ├── runtime-translator.js     # DOM 运行时汉化注入引擎 (含 Shadow DOM 穿透)
│   └── i18n/
│       └── zh-CN.json            # 1360+ 纯中文词典 (exact / phrases / placeholders)
├── tools/                        # 版本管理与快照对比工具链
│   ├── version-check.js          # 版本检测
│   ├── extract-strings.js        # 文本快照提取器
│   └── diff-strings.js           # 跨版本文本差异分析器
├── snapshots/                    # 各版本文本快照目录
│   └── strings-2.34.0.json       # 当前版本 7,676 条类自然语言文本快照
├── tests/                        # 规范化自动化测试套件
│   ├── test-all.js               # 一键全量回归测试套件 (覆盖 10 个测试维度)
│   ├── verify-bundle.js          # ASAR 解包断言测试 (52 项断言)
│   └── suites/                   # 历史批次测试套件归档
└── scripts/                      # 开发维护与词典增量历史脚本归档
    └── history/
        └── add_batch_*.js
```

---

## ❓ 常见问题排查 (FAQ)

### Q1: 运行 `apply_patch.bat` 提示 "File locked by running process"？
- **原因**：Antigravity 仍在后台运行，或者包含后台常驻语言服务进程（`language_server.exe`）。
- **解决**：打开任务管理器，强制结束所有 `Antigravity.exe` 和 `language_server.exe` 进程，然后重新运行脚本。脚本本身也自带 6 次自动重试机制。

### Q2: 想要临时恢复成官方原版英文界面怎么办？
- **方式一**：在本项目目录下运行 `npm run restore`；
- **方式二**：直接找到 Antigravity 资源目录 `C:\Users\<用户名>\AppData\Local\Programs\antigravity\resources\`，删除当前 `app.asar`，并将备份文件 `app.asar.bak` 重命名为 `app.asar`。

### Q3: 汉化会破坏我的代码、终端输出或 API 请求吗？
- **完全不会**。
  - 运行时引擎严格建立了黑名单标签与类名隔离机制：对 `<pre>`、`<code>`、`<textarea>`、Monaco 编辑器（`.monaco-editor`）、语法高亮类（`.hljs`、`.token`）完全绕道，绝不触碰；
  - 网络通信与后端 RPC 保持原始英文字符流传输，仅在前端视图层与系统原生菜单层进行安全渲染转换。

---

## 📄 开源许可

本项目遵循 [MIT License](LICENSE)。欢迎提交 Issue 与 Pull Request 共同完善汉化体验！
