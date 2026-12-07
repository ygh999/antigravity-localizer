[English](README_EN.md) | [简体中文](README.md)

# 🌐 Antigravity 深度纯中文本地化工具 (v2.1.0)

专为 **Google Antigravity** 打造的端到端、无侵入式桌面端界面汉化工具。基于 Electron 双进程深度劫持引擎与高阶动态模式翻译器，实现客户端 **100% 地道纯中文支持**，并提供**零配置一键双击部署**与**官方版本更新后的全自动无缝增量迁移能力**。

---

## 🌟 核心特性

- 🎯 **100% 纯中文体验**：严格践行纯中文规范，杜绝 `(Default)`、`(Verbose)`、`(Rules)` 等中英括号对照残留。
- 🖱️ **真正开箱即用（双击即成功）**：`apply_patch.bat` / `apply_patch.ps1` 全自动探测当前用户的 Antigravity 安装目录（不含任何本机硬编码路径），自动安装缺失依赖、自动检测版本、自动构建 `app.asar.patched` 并安全替换，无需预先手动 `npm run build`。
- ⚡ **双进程物理层覆盖**：
  - **主进程**：原生应用菜单（`setApplicationMenu` / `buildFromTemplate`）、窗口标题栏、系统托盘（`Tray`）全局全词典动态劫持与映射。
  - **渲染进程**：注入高性能轻量级 DOM 实时汉化引擎，支持 **Shadow DOM 递归穿透** 与动态浮层（Portal / Dropdown / Tooltip）持续监听。
- 🧠 **高阶动态模式翻译引擎**：
  - **问候语正交矩阵**：全量覆盖任意前缀、任意用户名与任务提问（如 `Hey ganghuai, what should we build today?`）。
  - **用量与配额刷新**：倒计时动态参数化（`Resets in 6d 17h` -> `6 天 17 小时后重置`）、百分比（`94% left` -> `剩余 94%`）。
  - **快捷键气泡分离**：智能剥离单按键与组合按键（`Send Message Enter`、`Select Model (Ctrl+M)`）。
  - **模型通知与下线通告**：美式日期自动重组为中文年月日（`将于 2026 年 11 月 30 日从 Antigravity 中下线`）。
- 🛡️ **DOM 安全铁律**：严禁覆写通用父容器 textContent，严格收敛于叶子 TextNode 与专用安全容器，彻底根治"样式擦除/CSS 裸露"缺陷。
- 🔄 **官方版本更新全自动无缝迁移**：
  - **词法级精准提取**：内置 JS 词法状态机扫描器与实时引擎覆盖校验，精准分离待译 UI 文案与内部技术文本。
  - **自动增量补译**：`npm run upgrade`（或直接双击 `apply_patch.bat`）自动同步新版官方备份、对比差集、调用 AI / 在线多通道自动补全新增词条并重打包，无需手工对照报告补录汉字。
- 🧪 **自动化质量闭环**：内置 **121 项单元测试**与 **53 项 ASAR 解包断言**，100% 自动化回归测试保障。

---

## 🚀 极速使用指南（适合所有用户）

只需简单 3 步，即可一键将 Antigravity 切换为纯中文界面：

### 第 1 步：完全退出 Antigravity
确保任务栏右下角系统托盘中的 Antigravity 已完全退出（或在任务管理器中结束相关进程）。

### 第 2 步：双击运行部署脚本
在当前项目目录下，找到并双击运行：
👉 **`apply_patch.bat`**（或右键使用 PowerShell 运行 `apply_patch.ps1`）

> [!NOTE]
> - 脚本完全基于环境变量自动定位当前用户的 Antigravity 安装目录（不含任何本机硬编码路径，也可直接把 `app.asar` 拖拽到 `apply_patch.bat` 上指定路径）。
> - 若本机未预先构建 `app.asar.patched` 且已安装 Node.js 18+，脚本会自动安装依赖、检测版本变化、自动补译新词条并实时生成适配当前版本的汉化包后完成替换。
> - 脚本具备纯 7 位 ASCII 编码容错，内置进程安全关闭、自动同步官方原版备份（`app.asar.bak`）、失败自动重试机制。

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
| `npm run upgrade` | **一键无缝升级**：自动更新原版备份 → 提取新快照 → 差异筛查 → 自动补译新词 → 构建并安装 |
| `npm run build` | 从干净官方源解包 `app.asar`，注入汉化核心与词典，重新打包生成 `app.asar.patched` |
| `npm run install` | 构建并自动替换安装（如遇占用会提示关闭或双击 `apply_patch.bat`） |
| `npm test` | 一键运行 **121 项单元测试** 与 **53 项 ASAR 解包断言**（全绿保障） |
| `npm run version` | 检测当前 Antigravity 安装版本、备份版本与打补丁状态 |
| `npm run extract` | 词法级扫描客户端官方包，提取干净自然语言与 UI 快照至 `snapshots/` |
| `npm run diff` | 结合实时引擎真实覆盖率对比快照差集，产出精准待译列表与报告 |
| `npm run translate` | 自动调用 Gemini API 或免 Key 在线通道补全增量 UI 词条至 `zh-CN.json` |
| `npm run restore` | 一键无损还原为官方原版英文环境 |

---

## 🔄 官方版本升级后的无缝更新指南

当 Antigravity 官方发布新版本覆盖更新后，无需手动查阅大段源码或手工录入汉字：

- **最简方式（推荐）**：直接退出客户端并双击 **`apply_patch.bat`**，或运行：
  ```bash
  npm run upgrade
  ```
  工具会自动完成全流水线：**同步新版官方原版备份 → 词法级提取干净快照 → 结合现有 1400+ 词典与动态正则校验覆盖率 → 若发现全新 UI 英文自动在线补译合入词典 → 重新打包并安装上线**。
- 如需自定义提示词与更高精翻质量，可预先配置环境变量 `GEMINI_API_KEY`；若处于完全离线环境，流水线会自动跳过在线翻译并无缝延续现有全部词条与动态规则完成重打包。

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
