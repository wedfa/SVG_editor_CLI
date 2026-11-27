# AI 协作记录（第一部分）

> 作业要求「记录对 AI 建议的检查与修正」。下表是本次实现中真实发生的检查点：AI 给出的初始建议、验证方式、以及最终采用的修正。

| # | AI 的初始建议 | 检查方式 | 结论与修正 |
|---|---|---|---|
| 1 | 在 package.json 的 contributes 里声明文件装饰（fileDecorations） | 对照 VSCode 扩展清单文档与 API 列表 | **该 contribution point 不存在**；文件装饰只能用 vscode.window.registerFileDecorationProvider 编程注册。改为在 activate 中注册 |
| 2 | 徽标文字用 [SVG] 或 SVG | 查 FileDecoration.badge 的文档 | 徽标最多 **2 个字符**，超长会被宿主忽略；改为 []，并加测试断言长度不超过 2 |
| 3 | 用仓库已有的 fast-xml-parser 解析 SVG，再遍历节点生成大纲 | 读 SvgReader.ts 的实现并验证其输出 | 该库不输出字符偏移，且 XMLValidator 对不完整 XML 直接报错，**无法满足「点击定位」与「编辑中途不崩溃」**；改为手写带偏移的容错扫描器 |
| 4 | 用 @vscode/test-electron 跑大纲集成测试 | 检查本机环境与依赖下载条件 | 集成测试需要下载并启动 VSCode，且当前运行环境禁止子进程 spawn；**改为纯函数核心 + 依赖注入 + node:test**，IDE 效果由人工截图验证（见 README） |
| 5 | 文档选择器用 language: xml | 查 VSCode 内置语言与 .svg 的默认关联 | 不同版本对 .svg 的 language id 可能不一致（用户也可改）；改为按扩展名 pattern: **/*.svg，不依赖语言识别 |
| 6 | 大纲符号按容器/叶子分别用 SymbolKind.Class / SymbolKind.Field | 观察原生大纲对 XML 的呈现 | 宿主对 XML 无约定，细分反而与预期图标不一致；统一用 SymbolKind.Object |
| 7 | 监听 onDidChangeTextDocument 手动刷新大纲 | 查 DocumentSymbolProvider 的刷新机制 | 宿主在文本变化后会自动重新调用 provider；**再加监听会重复刷新**，故不加，改为每次现算（无缓存） |
| 8 | selectionRange 取整个开始标签，方便「选中整行」 | 在文档里推演光标位置 | 会把光标放到小于号，且属性跨行时选区跨多行；改为**只覆盖标签名**，光标落在标签名首字符，定位更精确 |
| 9 | 测试里用 import assert from node:assert/strict | 编译为 CommonJS 后运行 | 无 esModuleInterop 时取到的 default 为 undefined；改为 import { strict as assert } from node:assert |
| 10 | 在扩展目录直接 npm install | 本机执行 | 当前沙箱不允许向中文路径写文件（EPERM），属**本机验证环境限制**；构建产物临时输出到 ASCII 目录验证，仓库内配置保持标准写法，人工按 README 执行 npm install 即可 |

## 说明

- 第 1、2、5—9 条属于**约束检查后的修正**；第 3、4 条属于**建议本身不可行**；第 10 条只是验证环境差异，没有修改交付内容。
- 所有修正都落在代码或测试中：
  - 徽标 2 字符限制：test/decoration.test.ts
  - 不完整 XML：test/outline.test.ts
  - 编辑更新：test/symbols.test.ts
  - 选择器与适配层：src/outline/svgOutlineProvider.ts
- 验证结果：tsc 编译无错误；node:test 共 16 项全部通过（见 README「自动化测试」）。
