# SVG Editor CLI

软件设计 PJ1：TypeScript + Node.js 的命令行 SVG 编辑器。核心设计为 **Command 模式**（命令对象、undo/redo）与 **Composite 模式**（`<g>` 与叶子图形统一操作）。

当前已实现实验要求的第一阶段完整命令集；插件化 `box` 类型不在本阶段范围内。

## 快速开始

要求 Node.js **22.18+**（当前使用 Node 24，直接运行 `.ts`）。

```bash
npm install        # 安装 TypeScript 类型与 fast-xml-parser
npm run cli        # 启动 REPL
npm test           # 28 个领域/命令/SVG/解析测试
npm run typecheck  # tsc --noEmit
npm run build      # 输出到 dist/
```

也可以直接运行 `node src/presentation/cli.ts`，不依赖编译步骤。

一个最小示例：

```text
$ npm run cli
svg-editor 0.1 — type 'help' for commands

svg> init 400 200
canvas 400x200 created
svg> create g flow
g#flow created
svg> create rect start 30 70 120 60 #4a90d9 in flow
rect#start created in g#flow
svg> create line edge 150 100 250 100 black in flow
line#edge created in g#flow
svg> create rect end 250 70 120 60 #f5a623 in flow
rect#end created in g#flow
svg> tree
svg (400x200)
└── g#flow
    ├── rect#start  x=30 y=70 w=120 h=60 fill=#4a90d9
    ├── line#edge   (150,100) -> (250,100) stroke=black
    └── rect#end    x=250 y=70 w=120 h=60 fill=#f5a623
svg> save flow.svg
saved to flow.svg (4 elements)
```

## 已实现命令

- 文档：`init`、`read`、`save`、`canvas`
- 编辑：`create`（rect / circle / ellipse / line / text / g，支持 `in <containerId>`）、`delete`、`move`、`scale`、`set`、`group`、`ungroup`、`addto`、`front`、`back`
- 历史：`undo`、`redo`
- 显示：`tree`、`show`、`help`
- REPL：整行 `#` 注释、双引号文本、`exit` / `quit`

行为约定：

- 一条编辑命令 = 一个 undo 单元；
- `init` / `read` / `save` / 带参数的 `canvas` 会清空历史并暂时禁用 undo/redo，直到下一次编辑命令；
- 所有错误统一输出 `error: ...`，命令失败不改变文档；
- 读入外部 SVG 时缺失 id 自动补全并打印 `warning:`；
- SVG 保存/读取保持元素顺序、样式和文本内容。

## 目录结构

```text
SVG_editor_CLI/
├── doc/
│   ├── README.md              # 架构方案、过程记录、一致性与质量保证
│   └── diagrams/              # 组件图与类图的 PlantUML 源文件
├── src/
│   ├── domain/                # Shape/Group/叶子、CanvasDocument、ShapeIndex、ShapeFactory
│   ├── application/           # Command 接口、CommandManager、13 个命令、撤销快照、端口
│   ├── infrastructure/svg/    # SvgReader / SvgWriter（实现端口）
│   ├── presentation/          # CLI、解析器、分发器、显示格式化器
│   └── shared/                # 错误、数字格式、树工具
├── test/                      # Node 内置测试与 SVG fixture
├── package.json
└── tsconfig.json
```

## 两种设计模式

| 模式 | 角色 | 落点 |
|---|---|---|
| **Command** | Command / ConcreteCommand / Invoker / Receiver | `application/Command.ts`、`application/commands/*`、`CommandManager`、`Shape` / `CanvasDocument` |
| **Composite** | Component / Leaf / Composite | `Shape`、`Rect` / `Circle` / `Ellipse` / `Line` / `Text`、`Group` |

`Group` 本身也是 `Shape`，所以 `move` / `scale` / `delete` / `set` 等命令对 `<g>` 与叶子图形使用同一接口；`Group.append()` 维护父引用并拒绝成环。`ShapeFactory` 是唯一的“类型名 → 类”分派点，`CommandDispatcher` 是唯一的“命令名 → 实现”分派点。

## 质量保证

- 28 个测试覆盖：Composite 递归、命令 undo/redo、结构变更顺序恢复、解析器引号/注释、SVG 自动 id 与 round-trip、分发器错误路径；
- `npm run typecheck` 通过；
- 使用真实 CLI transcript 验证了 `init` / `create` / `group` / `tree` / `show` / `save` / `read` / 错误输出；
- 详细设计说明见 [doc/README.md](doc/README.md)。

## Phase 2 第一部分：VSCode 扩展

`vscode-extension/` 是 Phase 2 第一部分的独立工程（与 CLI 无代码耦合），提供 .svg 文件徽标与原生大纲：

- 功能、安装/启动与测试：见 [vscode-extension/README.md](vscode-extension/README.md)
- 职责划分、Decorator / Adapter 分析、Phase 1 复用评估：见 [vscode-extension/docs/analysis.md](vscode-extension/docs/analysis.md)

扩展独立构建（`cd vscode-extension && npm install && npm test`），不影响 CLI 的测试与构建。

## Phase 2 第二部分：CLI 插件式重构

CLI 已重构为「内核 + 四个扩展点 + 插件 + 装配」：

- 四个扩展点：**ShapeProvider**（六种内置图形 + box）、**Command**（内置命令 + stats/dir）、**TreeDecorator**（modified-star / (box)）、**AttributeHandler**（box 的 fill / label）。
- 两种装配方式：默认代码装配；`--config plugins.config.json` 配置装配；`--builtins-only` 回到 Phase 1 能力用于基线对照。
- 架构、扩展点清单、加载器契约、依赖图与 ADR：[doc/README.md](doc/README.md)
- Phase 1 原始方案（归档）：[doc/phase1-architecture.md](doc/phase1-architecture.md)

```bash
node src/presentation/cli.ts                            # 代码装配 + 全部插件
node src/presentation/cli.ts --config plugins.config.json   # 配置装配
node src/presentation/cli.ts --builtins-only            # Phase 1 基线
```

## 已知边界

- 不实现 `box` 插件类型（实验文档明确为后续插件化阶段目标）；
- 不解析 SVG 的 CSS、`transform`、`use`、`defs` 等高级特性；读取时未知元素会给出 warning；
- 不实现结构路径寻址，所有命令通过 id 定位；
- CLI 当前仅支持交互式 REPL，不支持单命令参数模式。
