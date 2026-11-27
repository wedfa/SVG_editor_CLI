# SVG Badge & Outline（VSCode 扩展）

软件设计 PJ1 Phase 2 第一部分：VSCode 插件实践。两个功能都通过 VSCode 的公开扩展点接入，**不修改 SVG 文件本身**。

| 需求 | 实现 | 入口 |
|---|---|---|
| A.1 SVG 文件标记 | Explorer 中 `.svg` 文件右侧显示 `[]` 徽标，其他文件与目录无徽标 | `src/decorations/svgFileDecorationProvider.ts` |
| A.2 SVG 大纲 | 原生 Outline 展示完整元素层级，节点显示 `标签名#id`；点击定位源码；编辑后自动更新；不完整 XML 退化为部分/空大纲且不崩溃 | `src/outline/svgOutlineProvider.ts` |

设计说明与作业要求的分析见 [docs/analysis.md](docs/analysis.md)，AI 协作记录见 [docs/ai-log.md](docs/ai-log.md)。

## 目录结构

```text
vscode-extension/
├── src/
│   ├── extension.ts                        # 入口：只做注册
│   ├── core/svgOutline.ts                  # 纯函数：XML 文本 → 元素树（含偏移）
│   ├── core/outlineSymbols.ts              # 纯函数：元素树 → 与 VSCode 无关的大纲节点
│   ├── core/fileDecoration.ts              # 纯函数：路径 → 是否 SVG
│   ├── decorations/svgFileDecorationProvider.ts
│   └── outline/svgOutlineProvider.ts       # 适配器：大纲节点 → vscode.DocumentSymbol
├── test/                                   # node:test，16 项，不依赖 VSCode
├── fixtures/                               # 演示与验收用样例
│   ├── example.svg                         # 正常嵌套 SVG（含 id 与无 id 元素）
│   ├── plain.txt                           # 用于证明非 SVG 文件不加徽标
│   └── broken.svg                          # 不完整 XML，用于异常输入演示
└── .vscode/launch.json                     # 按 F5 直接启动扩展开发宿主
```

## 安装与启动

前置：VSCode **1.90+**、Node.js **22.18+**（本机为 Node 24）。

### 方式一：F5 调试启动（推荐）

```bash
cd vscode-extension
npm install          # 安装 typescript、@types/node、@types/vscode
npm run compile      # 输出到 out/（F5 时也会自动执行）
```

然后用 VSCode **打开 `vscode-extension` 目录**，按 <kbd>F5</kbd>。会弹出「扩展开发宿主」窗口，并自动把 `fixtures` 作为工作区打开。

若没有弹出窗口，检查「运行和调试」面板中的配置是否为 **运行扩展（SVG 标记与大纲）**；该配置已随仓库提交（`.vscode/launch.json`）。

### 方式二：命令行启动

```bash
code --extensionDevelopmentPath="<绝对路径>/vscode-extension" "<绝对路径>/vscode-extension/fixtures"
```

### 常见问题：PowerShell 禁止运行脚本

在 PowerShell 里执行 `npm install` 可能报 `无法加载文件 …npm.ps1，因为在此系统上禁止运行脚本`（ExecutionPolicy 限制）。三种解法任选：

```powershell
# 1) 临时绕过（只对当前窗口生效，最省事）
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
npm install

# 2) 直接调用 npm.cmd，不走 .ps1
npm.cmd install

# 3) 永久改为 RemoteSigned（仅当前用户，推荐）
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

F5 的编译任务已在 Windows 上改用 `npm.cmd`，不受该策略影响。

### 方式三：打包安装

```bash
npx @vscode/vsce package           # 生成 svg-explorer-badge-0.1.0.vsix
code --install-extension svg-explorer-badge-0.1.0.vsix
```

安装后无需重启即可生效（若 Explorer 未刷新，右键一次目录或重启窗口）。

## 自动化测试

```bash
npm test        # 编译后运行 16 项测试
npm run typecheck
```

覆盖范围（对应任务书「至少覆盖嵌套分组、无 id 元素、编辑更新、不完整 XML」）：

| 覆盖点 | 用例 |
|---|---|
| 嵌套分组 | 层级、顺序、`标签名#id`、根 svg |
| 无 id 元素 | 只显示标签名；`<text>` 内容作为 detail |
| 编辑更新 | 改 id、增删节点后重新计算得到新大纲；不缓存旧结果 |
| 不完整 XML | 截断开始标签、未闭合祖先、悬空结束标签、空文档、纯文本 |
| 定位正确性 | `rect#start` 的选区落在第 3 行标签名上 |
| 边界 | 注释 / CDATA / DOCTYPE / 处理指令、自闭合、多顶层元素、大小写后缀与 `.svgz` 等非 SVG |

测试不依赖 VSCode：核心解析与范围换算都是纯函数，`DocumentSymbol` 的生成被隔离在薄适配器中。

## 人工验收与截图（必须由人完成）

仓库中**不放伪造截图**，请按下表实际操作并保存：

| # | 操作 | 期望 | 保存为 |
|---|---|---|---|
| 1 | 扩展开发宿主中打开 `fixtures` | `example.svg` 右侧有 `[]`；`plain.txt` 与目录没有 | `docs/images/vscode-svg-badge.png` |
| 2 | 打开 `example.svg`，左下「大纲」展开并点击 `rect#start` | 层级为 `svg → g#flow → rect#start / g#nested → text`；光标定位到第 3 行 | `docs/images/vscode-svg-outline.png` |
| 3 | 在大纲中点击 `text` | 光标定位到第 5 行；节点名为 `text`（无 id） | 可并入 #2 |
| 4 | 把 `g id="flow"` 改成 `g id="renamed"`，停手 1 秒 | 大纲节点自动变为 `g#renamed` | `docs/images/vscode-svg-outline-update.png` |
| 5 | 打开 `fixtures/broken.svg`，或随意删除若干闭合标签 | 扩展不崩溃，显示部分大纲或空大纲；恢复编辑后可再次出现 | `docs/images/vscode-svg-broken.png` |

截图后把实际文件名回填到本节与 `docs/analysis.md`（截图未提交时相关链接指向的路径尚不存在）。

## 设计要点

- **只注册，不接管**：扩展只把 provider 交给 VSCode，何时调用、画在哪个位置、用什么主题色由宿主决定。
- **按扩展名匹配**：大纲用 `{ pattern: '**/*.svg' }` 选择器，不依赖文件被识别成哪种语言（不同 VSCode 版本对 `.svg` 的 language id 可能不同）。
- **不缓存**：文本变化后 VSCode 会重新调用 `provideDocumentSymbols`，每次都用当前文本重新解析，所以「编辑更新」不需要额外事件。
- **手写扫描器而非 XML 库**：`fast-xml-parser` 之类的库不保留元素偏移，无法满足「点击定位到源码」；同时库对不完整 XML 通常直接抛错，与「编辑中途大纲可以暂时为空但不能崩溃」冲突。
- **徽标 2 字符上限**：VSCode 规定 `FileDecoration.badge` 最多两个字符，故用 `[]`；三个字符以上的方案会被宿主忽略。
- **异常输入**：解析器返回部分结构，provider 外层再兜一层 `try/catch`，最坏情况是空大纲。

## 已知限制

- 文件装饰接口是同步的，渲染时无法可靠判断资源类型；名称为 `xxx.svg` 的**目录**在极少数情况下可能被误加徽标（Explorer 正常只对文件调用 provider）。
- 大纲只展示元素层级，不校验 SVG 规范，也不解析命名空间与 `defs` 引用关系。
- 超大文档受 `MAX_OUTLINE_NODES`（5000）限制，超出部分不进入大纲，避免拖垮扩展宿主。
- 扩展在 `onStartupFinished` 时激活；若文件在扩展激活**之前**就已打开，大纲可能要重新打开该文件（或重载窗口）才会出现。这是激活时序问题，不是解析失败。
- 扩展在 `onStartupFinished` 时激活；如果文件在扩展激活**之前**就已经打开，大纲可能要等重新打开该文件（或重新加载窗口）才会出现。这是激活时序问题，不是解析失败。

## 运行截图

以下截图来自扩展开发宿主的实际运行（文件在 docs/images/ 中）：

![Explorer 中的 SVG 徽标](docs/images/vscode-svg-badge.png)

*图 1：fixtures 中 example.svg 与 broken.svg 右侧显示 []，plain.txt 与目录没有标记。*

![原生大纲与源码定位](docs/images/vscode-svg-outline.png)

*图 2：大纲层级为 svg → g#flow → rect#start / g#nested → text；点击 rect#start 后光标定位到第 3 行。*

![编辑后大纲更新](docs/images/vscode-svg-outline-update.png)

*图 3：把 id="flow" 改为 id="renamed" 后，大纲自动刷新为 g#renamed。*

![不完整 XML](docs/images/vscode-svg-broken.png)

*图 4：broken.svg 中被截断的 XML 不会让扩展崩溃，仍显示部分结构。*

## 与任务书对照

| 任务书要求 | 落地位置 |
|---|---|
| 非 SVG 文件与目录不加标记 | `isSvgPath()` 只判断文件名后缀，provider 只对 `file` scheme 生效 |
| 节点至少显示标签名，有 id 显示 `标签名#id` | `displayName()` |
| 点击定位到源码 | `selectionRange` 取开始标签的标签名 |
| 编辑后大纲更新 | 无缓存 + VSCode 自动重调 provider |
| 不完整 XML 不崩溃 | 扫描器容错 + provider 的 `try/catch` |
| 测试覆盖四类情况 | `test/` 下 16 项，见上表 |
