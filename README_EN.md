[English](README_EN.md) | [简体中文](README.md)

# 🌐 Antigravity Deep Chinese Localization Tool (v2.0.0)

An end-to-end, non-intrusive desktop UI localization tool tailored for **Google Antigravity**. Powered by an Electron dual-process deep interception engine and an advanced dynamic pattern translator, it delivers **100% native Chinese interface support** with **automated incremental migration across official client updates**.

---

## 🌟 Core Highlights

- 🎯 **100% Pure Chinese Experience**: Strictly follows pure localization principles without unsightly bilingual parentheses like `(Default)`, `(Verbose)`, or `(Rules)`.
- ⚡ **Dual-Process Physical Coverage**:
  - **Main Process**: Global recursive interception and mapping for native Application Menu, Window title bar, and System Tray.
  - **Renderer Process**: Injected lightweight real-time DOM localization engine featuring **Shadow DOM recursive penetration** and continuous listening for dynamic overlays (Portal / Dropdown / Tooltip).
- 🧠 **Advanced Dynamic Pattern Engine**:
  - **Greeting Matrix**: Exhaustive coverage for combinations of prefixes, user names, and queries (e.g. `Hey [username], what should we build today?`).
  - **Usage & Quota Refreshes**: Dynamic parameterization of countdowns (`Resets in 6d 17h` -> `6 天 17 小时后重置`) and percentages (`94% left` -> `剩余 94%`).
  - **Keybinding Bubble Separation**: Automatically isolates single keys and combos (`Send Message Enter`, `Select Model (Ctrl+M)`).
  - **Model Notices & Deprecation Warnings**: Automatically converts US date formats to standard Chinese dates (`将于 2026 年 11 月 30 日从 Antigravity 中下线`).
- 🛡️ **DOM Safety Guardrails**: Strictly forbids rewriting parent container `textContent`, targeting only leaf text nodes (`nodeType === 3`) and whitelisted safe containers to prevent CSS stripping and layout breakage.
- 🔄 **Incremental Update System**: Built-in string snapshot extractor, cross-version diff analyzer, and automated rebuild workflow to restore translations within one minute after official updates.
- 🧪 **Automated Quality Assurance**: Backed by 93 unit test cases and 52 ASAR unpacking verification assertions with 100% pass guarantee.

---

## 🚀 Quick Start (For All Users)

Switch Antigravity to Chinese in 3 simple steps:

### Step 1: Fully Exit Antigravity
Make sure Antigravity is completely closed in the system tray and Task Manager.

### Step 2: Run Deployment Script
In this project directory, double-click:
👉 **`apply_patch.bat`**

> [!NOTE]
> The batch script uses pure 7-bit ASCII encoding for maximum shell compatibility, automatically shuts down running instances, backs up original files (`app.asar.bak`), and includes retry routines.

### Step 3: Launch Antigravity
Open Antigravity and enjoy the fully localized interface!

---

## 🛠️ Developer & Advanced Guide

To customize translations, add dynamic rules, or build manually:

### 1. Prerequisites
Ensure Node.js (v18+) is installed:
```bash
cd antigravity-localizer
npm install
```

### 2. Command Reference

| Command | Description |
| :--- | :--- |
| `npm run build` | Unpacks `app.asar`, injects localization engine and dictionaries, and builds `app.asar.patched` |
| `npm run install` | Builds and applies the patch directly (falls back to deployment script if locked) |
| `npm test` | Runs **93 unit test cases** and **52 ASAR package assertions** |
| `npm run version` | Displays installed client version, backup status, and patch metadata |
| `npm run extract` | Scans client JS bundles and saves natural-language string snapshot to `snapshots/` |
| `npm run diff` | Compares snapshots between two versions and outputs an incremental Markdown diff report |
| `npm run upgrade` | Automatically rebuilds and installs patch after client updates |
| `npm run restore` | Restores original official English environment without data loss |

---

## 🔄 Updating After Official Client Releases

When an official Antigravity update resets the client to English, follow this workflow:

```mermaid
flowchart LR
    A["1. Check Version<br/>(npm run version)"] --> B["2. Extract Snapshot<br/>(npm run extract)"]
    B --> C["3. Analyze Diff<br/>(npm run diff)"]
    C --> D["4. Add New Words<br/>(Review diff report)"]
    D --> E["5. Rebuild & Apply<br/>(npm run upgrade)"]
```

1. **Check version**:
   ```bash
   npm run version
   ```
   Compares the newly installed version (e.g. `2.34.0`) against the previous patched version.

2. **Extract string snapshot**:
   ```bash
   npm run extract
   ```
   Unpacks the new client bundle and saves all natural language strings to `snapshots/strings-<version>.json`.

3. **Compare diff**:
   ```bash
   npm run diff
   ```
   Generates `snapshots/diff-report-<old>-<new>.md`, highlighting any newly introduced English text.

4. **Add missing translations (if any)**:
   Add new keys into `src/i18n/zh-CN.json` or add regex patterns into `src/runtime-translator.js`.

5. **Rebuild and apply**:
   ```bash
   npm run upgrade
   ```
   Or double-click `apply_patch.bat` to finish!

---

## 📁 Directory Structure

```
antigravity-localizer/
├── .gitignore                    # Ignores node_modules, app.asar.patched, logs
├── package.json                  # Dependencies and full scripts suite
├── README.md                     # Chinese documentation
├── README_EN.md                  # English documentation
├── patch-meta.json               # Patch metadata and version tracking
├── apply_patch.bat               # Windows ASCII deployment script
├── apply_patch.ps1               # PowerShell deployment script
├── src/                          # Core source code
│   ├── cli.js                    # Unified CLI entry point
│   ├── patcher.js                # ASAR unpack / inject / pack engine
│   ├── runtime-translator.js     # DOM runtime injection engine (Shadow DOM support)
│   └── i18n/
│       └── zh-CN.json            # 1360+ Chinese dictionary entries
├── tools/                        # Version management and diff tools
│   ├── version-check.js          # Version detection tool
│   ├── extract-strings.js        # Natural language string snapshot extractor
│   └── diff-strings.js           # Cross-version diff comparator
├── snapshots/                    # Version snapshots directory
│   └── strings-2.34.0.json       # Extracted string snapshot for current version
├── tests/                        # Automated test suites
│   ├── test-all.js               # Unified test runner across 10 test suites
│   ├── verify-bundle.js          # Production bundle assertion test (52 assertions)
│   └── suites/                   # Historical batch test suites
└── scripts/                      # Historical dev & dictionary maintenance scripts
    └── history/
        └── add_batch_*.js
```

---

## ❓ Frequently Asked Questions (FAQ)

### Q1: "File locked by running process" error when running `apply_patch.bat`?
- **Cause**: Antigravity or its background language server (`language_server.exe`) is still running.
- **Solution**: Open Task Manager, end all `Antigravity.exe` and `language_server.exe` processes, then rerun the script. The script includes automated retry routines.

### Q2: How do I restore the original English client?
- **Method 1**: Run `npm run restore` in this directory.
- **Method 2**: Go to `C:\Users\<User>\AppData\Local\Programs\antigravity\resources\`, delete `app.asar`, and rename `app.asar.bak` back to `app.asar`.

### Q3: Will localization break code blocks, terminal outputs, or API calls?
- **No**.
  - The runtime engine uses strict blacklists: `<pre>`, `<code>`, `<textarea>`, Monaco Editor (`.monaco-editor`), and syntax token classes (`.hljs`, `.token`) are completely ignored.
  - Network requests and background RPC communication remain untouched; translation is performed strictly at the UI display layer.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE). Contributions, issues, and pull requests are warmly welcome!
