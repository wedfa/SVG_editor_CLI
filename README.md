# SVG Editor CLI

软件设计 PJ1 的 TypeScript 命令行 SVG 编辑器。当前仓库处于 **第一步：项目骨架**，重点是把目录边界、核心抽象和两种设计模式（Command、Composite）搭好，后续再逐步填入解析、SVG 读写和全部命令。

## 快速开始

要求 Node.js **22.18+**（直接运行 `.ts`，无需先编译；本机为 Node 24）。

```bash
# 运行 REPL（骨架阶段仅实现 help / exit / quit）
npm run cli

# 运行领域层与命令层测试
npm test
```

类型检查与构建需要安装开发依赖：

```bash
npm install
npm run typecheck
npm run build
```

## 目录结构

```text
SVG_editor_CLI/
├── doc/
│   └── README.md              # 架构方案、模式说明、变化点与后续计划
├── src/
│   ├── domain/                # 领域模型：不依赖 CLI / XML / 历史栈
│   │   ├── shapes/            # Composite 的叶子：Rect / Circle / Ellipse / Line / Text
│   │   ├── CanvasDocument.ts  # 画布尺寸 + 根 Group + id 索引
│   │   ├── Group.ts           # Composite 的 Composite，实现统一操作
│   │   ├── Shape.ts           # Composite 的 Component，抽象基类
│   │   ├── ShapeContainer.ts  # 父容器能力接口
│   │   ├── ShapeIndex.ts      # 全树 id 唯一性索引
│   │   └── ShapeVisitor.ts    # 显示/序列化的统一遍历入口
│   ├── application/           # 用例与命令编排：Command 模式
│   │   ├── commands/          # Create / Move / Delete 三个基础命令
│   │   ├── Command.ts         # Command 接口与编辑/文档命令分类
│   │   ├── CommandManager.ts  # Invoker：undo/redo 栈与 IO 锁定
│   │   └── EditorSession.ts   # 当前文档 + 历史栈的会话边界
│   ├── infrastructure/        # SVG 读写（下一阶段实现）
│   ├── presentation/          # REPL 入口、命令解析与显示（逐步实现）
│   └── shared/                # 错误类型等跨层共享内容
├── test/                      # Node.js 内置测试
├── package.json
├── tsconfig.json
└── README.md
```

## 两种设计模式的落点

| 模式 | 角色 | 当前代码 |
|---|---|---|
| **Command** | Command | `Command` / `EditCommand` / `DocumentCommand` 接口 |
| | ConcreteCommand | `CreateShapeCommand`、`MoveShapeCommand`、`DeleteShapeCommand` |
| | Invoker | `CommandManager`（undo/redo、IO 后锁定） |
| | Receiver | `Shape`、`Group`、`CanvasDocument` |
| **Composite** | Component | `Shape` |
| | Leaf | `Rect`、`Circle`、`Ellipse`、`Line`、`Text` |
| | Composite | `Group` |
| | Client | `MoveShapeCommand` 等只面向 `Shape`，不关心子节点数量 |

`Group.move()` / `Group.scale()` 会把操作递归到所有子孙；`Group.append()` 维护父引用并阻断成环，因此一棵子树可以在命令层被当作单个图形处理。

## 当前完成度

- ✅ 目录与 TypeScript / Node 运行基线
- ✅ Composite 领域模型与全树 id 索引
- ✅ Command 接口、undo/redo 管理器、三个基础命令
- ✅ REPL 外壳、帮助文本、测试
- ⬜ 命令解析与分发（下一阶段）
- ⬜ SVG `read` / `save`
- ⬜ `scale`、`set`、`group`、`ungroup`、`addto`、`front` / `back` 等命令
- ⬜ `tree` / `show` 输出与全部错误消息对齐

详细架构说明见 [doc/README.md](doc/README.md)。
