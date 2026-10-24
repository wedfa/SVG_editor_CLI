# 架构方案（第一步：项目骨架）

> 本文档随实现持续更新。当前版本只覆盖“目录与基础文件”阶段，已落地的设计模式骨架和未实现项会明确区分。

## 0. 当前阶段的范围

第一步只建立可编译、可运行、可测试的骨架：

- 分层目录与依赖方向；
- Composite 模式的 `Shape` / `Group` / 叶子类型；
- Command 模式的接口、Invoker 与三个基础命令；
- CLI 外壳与测试基线。

命令解析、SVG 读写、剩余编辑命令和显示格式不在本阶段实现。

## 1. 模块划分

| 模块 | 目录 | 职责 | 不负责 |
|---|---|---|---|
| 表现层 | `src/presentation/` | REPL 输入输出、命令解析与分发、`tree` / `show` 格式化 | 不直接改图形字段，不实现撤销逻辑 |
| 应用层 | `src/application/` | 将用户意图封装为 Command，维护 undo/redo 栈，协调文档会话 | 不解析 XML，不打印终端输出 |
| 领域层 | `src/domain/` | `Shape` 树、几何语义、Composite 操作、id 唯一性、画布文档 | 不依赖 readline、文件系统、XML 或命令栈 |
| 基础设施层 | `src/infrastructure/` | SVG 文本 ↔ 领域对象的转换 | 不依赖表现层，不持有全局文档状态 |
| 共享层 | `src/shared/` | 错误码与跨层基础类型 | 不包含业务规则 |

### 组件 / 包图

```plantuml
@startuml
skinparam componentStyle rectangle
skinparam packageStyle rectangle

package "presentation" {
  [cli.ts]
  [CommandParser / Dispatcher\n（下一阶段）]
  [TreeFormatter / ShapeFormatter\n（下一阶段）]
}

package "application" {
  [EditorSession]
  [CommandManager]
  [CreateShapeCommand]
  [MoveShapeCommand]
  [DeleteShapeCommand]
}

package "domain" {
  [Shape / Group]
  [Rect / Circle / Ellipse / Line / Text]
  [CanvasDocument]
  [ShapeIndex]
}

package "infrastructure / svg" {
  [SvgReader\n（下一阶段）]
  [SvgWriter\n（下一阶段）]
}

package "shared" {
  [errors.ts]
}

[cli.ts] --> [CommandParser / Dispatcher\n（下一阶段）]
[cli.ts] --> [EditorSession]
[cli.ts] ..> [SvgReader\n（下一阶段）] : composition root
[cli.ts] ..> [SvgWriter\n（下一阶段）] : composition root

[CommandParser / Dispatcher\n（下一阶段）] --> [CreateShapeCommand]
[CommandParser / Dispatcher\n（下一阶段）] --> [MoveShapeCommand]
[CommandParser / Dispatcher\n（下一阶段）] --> [DeleteShapeCommand]
[CommandParser / Dispatcher\n（下一阶段）] --> [EditorSession]

[EditorSession] --> [CommandManager]
[EditorSession] --> [CanvasDocument]
[CreateShapeCommand] --> [Shape / Group]
[CreateShapeCommand] --> [CanvasDocument]
[MoveShapeCommand] --> [Shape / Group]
[DeleteShapeCommand] --> [Shape / Group]
[DeleteShapeCommand] --> [CanvasDocument]

[CanvasDocument] --> [ShapeIndex]
[Shape / Group] --> [errors.ts]
[Rect / Circle / Ellipse / Line / Text] --> [Shape / Group]
[SvgReader\n（下一阶段）] --> [Shape / Group]
[SvgWriter\n（下一阶段）] --> [Shape / Group]

[TreeFormatter / ShapeFormatter\n（下一阶段）] --> [Shape / Group]
@enduml
```

## 2. 设计模式的选择

### 2.1 Command 模式（必须项）

命令模式把“用户想做什么”从“具体怎么改模型”中解耦。CLI 负责解析文本，应用层负责把意图变成一个 `Command` 对象，`CommandManager` 负责执行与历史。

| 角色 | 代码 | 说明 |
|---|---|---|
| Command | `application/Command.ts` 的 `CommandBase` / `EditCommand` / `DocumentCommand` | 统一 `execute()`；编辑命令额外有 `undo()` |
| ConcreteCommand | `CreateShapeCommand`、`MoveShapeCommand`、`DeleteShapeCommand` | 每个命令自己保存撤销所需状态 |
| Invoker | `CommandManager` | 维护 undo/redo 栈，处理 IO 命令后的历史锁定 |
| Receiver | `Shape`、`Group`、`CanvasDocument` | 实际执行几何与文档修改 |
| Client | 后续的 `CommandDispatcher` | 只按命令名创建命令，不执行修改 |

落地要点：

1. **一个编辑命令 = 一个 undo 单元。** `CommandManager.execute()` 只在命令成功后入栈；
2. **命令对象自己拥有撤销状态。** 删除命令保存父容器和原下标，创建命令保存挂载位置；`CommandManager` 不需要知道图形字段；
3. **文档命令与编辑命令分离。** `DocumentCommand` 没有 `undo()`，执行成功后清空历史并锁定，直到下一条编辑命令成功才解禁；
4. **表现层不写业务。** `presentation` 只负责字符串与命令之间的转换，不直接调用 `rect.x = ...`；
5. **解析与执行分离。** 后续 `CommandParser` 先把一行文本变成参数对象，`CommandDispatcher` 再创建 Command，因此所有错误都能在命令执行前或执行中以统一方式处理。

当前已实现三个基础命令，其余命令将按同一接口补齐；`scale`、`set` 等需要“旧值”的命令会在命令内部保存字段快照，而不是把快照塞进 `CommandManager`。

### 2.2 Composite 模式（必须项）

Composite 让容器和叶子共享同一套操作，这是 `group`、`move`、`scale`、`delete` 对 `<g>` 与普通图形一视同仁的基础。

| 角色 | 代码 | 说明 |
|---|---|---|
| Component | `domain/Shape.ts` 的抽象类 `Shape` | 声明 `move` / `scale` / `setAttribute` / `accept` / `geometry` |
| Leaf | `Rect`、`Circle`、`Ellipse`、`Line`、`Text` | 实现自己的几何计算 |
| Composite | `Group` | 保存子节点；`move` / `scale` 递归；实现 `ShapeContainer` |
| Client | `MoveShapeCommand`、后续格式化器 | 面向 `Shape` 编程，不关心节点是否有子节点 |

关键不变量：

- `Group` 同时是一个 `Shape`，因此可以继续嵌套，也可以作为 `group` / `addto` 的目标；
- 每个节点只有一个父容器，`append()` 会先从旧父节点摘除；
- `append()` 会拒绝把容器放进自己的后代，避免树变成环；
- `ShapeIndex` 在整棵树上维护 id 唯一性，而不是只检查当前层的 children；
- 所有对子树的修改都通过 `Shape` 多态完成，命令层不出现 `switch (tag)`。

样式属性（`fill` / `stroke` / `stroke-width`）统一放在 `Shape` 基类，几何属性由叶子自己解释；`setAttribute()` 使用模板方法，因此不会出现“按图形类型散落分派”的代码。

### 2.3 其他辅助结构

- **Visitor**：`ShapeVisitor` 只定义遍历协议，后续 `TreeFormatter`、`SvgWriter` 各自实现，避免把输出格式塞进领域类；
- **Factory（下一阶段）**：图形工厂将是架构中仅有的两处“按名字分派”之一，另一处是命令分发。两处都会在实现时标明为插件化前的临时分支点。

## 3. 依赖方向规则

```text
presentation ──► application ──► domain ──► shared
      │                 │
      └────► infrastructure ──► domain
```

| 规则 | 是否允许 | 理由 |
|---|---|---|
| `presentation → application/domain` | 允许 | 表现层需要创建命令、显示结果 |
| `presentation → infrastructure` | 仅限 `cli.ts` 组装入口 | 组合根负责注入具体 IO；其余表现层代码只依赖抽象 |
| `application → domain` | 允许 | 命令的 Receiver 是领域对象 |
| `application → infrastructure` | 不允许 | 应用层不应该知道文件/XML；需要 IO 时通过端口接口注入（后续加入） |
| `infrastructure → domain` | 允许 | 读写器需要构造/遍历图形 |
| `domain → 其他业务层` | 不允许 | 保证领域模型可独立测试、可被 CLI/插件复用 |
| `domain → shared` | 允许 | 共享错误类型 |
| `shared → 任何上层` | 不允许 | 共享层必须保持最底层 |

违反以上方向的依赖视为待处理项；每次提交前用目录结构和 `import` 抽样检查。

## 4. 变化点假设

| 变化点 | 可能发生的变化 | 当前预留 / 决策 |
|---|---|---|
| 图形类型扩展 | 增加 `box`、插件图形、第三方类型 | `Shape` 多态 + `ShapeVisitor`；后续加 `ShapeProvider` 注册表；工厂是唯一类型名分派点 |
| 复合图形语义 | `box` 需要 `data-kind` 回读、`set fill` 传播到子 rect | `Group` 可继续扩展；插件阶段用组合模板与注册表承载，不把插件字段塞进内核 |
| 撤销粒度 | `set` / `group` / `addto` 的撤销需要保存旧值和原位置 | 每个命令持有自己的快照/上下文；`CommandManager` 保持通用 |
| SVG 读写格式 | 命名空间、转义、缺 id 自动补全、格式差异 | `infrastructure/svg` 隔离；领域层不接触 XML |
| id 策略 | 读入外部 SVG 时自动生成 `rect1` 等 id，插件子部件派生 id | `ShapeIndex` 负责唯一性；生成策略放在读入/工厂层，后续明确保留前缀 |
| 容器变换表示 | 直接改子节点坐标 vs 写 SVG `transform` | 当前选择递归修改几何，保证 `scale` / save 行为一致；若未来需要保留 `transform` 语义，在 `Group` 内封装变更，不影响命令 |
| CLI 交互形态 | 从 REPL 扩展到脚本回放、agent 工具调用 | 解析器与命令对象分离；REPL 只负责 I/O |
| 内存/历史规模 | 大文档的 undo 占用 | 通用 `CommandManager` 可替换为快照/压缩策略，命令接口不变 |

对暂不预留的地方也做明确取舍：本阶段不实现插件加载、不实现结构路径寻址、不实现 `<use>` / CSS，以避免在尚未确定语义时过度抽象。

## 5. 过程记录（骨架阶段）

1. **先定边界，再写代码。** 把 `Shape` 树放在 domain，把“命令对象 + 历史栈”放在 application，把 XML 与终端分别放到 infrastructure / presentation。这样 `Group` 和命令可以独立测试，不依赖 REPL。
2. **拒绝贫血模型。** 几何字段全部私有，通过构造函数与 `move` / `scale` / `setAttribute` 修改；避免 `public x` 数据袋加过程式 `switch(tag)`。
3. **用多态替代类型分支。** 叶子和 `Group` 都实现 `accept` / `move` / `scale`；命令只接收 `Shape`。目前唯一的 `switch` 是各叶子内部处理自身属性名，不涉及图形类型分派。
4. **把撤销状态放回命令。** `CommandManager` 只维护两个栈和 IO 锁，避免出现“撤销 God Object”。
5. **为下一步留出可验证接口。** 先写 `ShapeIndex` 与 `Group` 的结构不变量测试，再补命令测试；后续加入解析器和 SVG 读写时，可以用同一批树结构断言回归。

后续迭代记录（AI 建议、发现问题与纠正）将在实现过程中继续追加。

## 6. 一致性自查

**当前（骨架阶段）结论：**

1. **模块划分**：实际目录与上表一致；`src/infrastructure` 与 `src/presentation` 的部分文件是本阶段刻意留下的说明/入口，不是空实现。
2. **依赖方向**：`domain` 只依赖 `shared`；`application` 只依赖 `domain` / `shared`；`presentation/cli.ts` 目前只依赖 Node 内置模块，尚未接基础设施。完整实现后需再次逐项对照。

完整实现完成后，本节将按“实际目录 vs 方案”“实际 import vs 规则”重新核对，并把修订写入本节。

## 7. 质量保证手段（当前）

- 领域测试：嵌套 `Group` 的递归 `move` / `scale`、重新挂载、成环拒绝、样式与几何属性分离；
- 命令测试：create / move / delete 的 execute → undo → redo，以及 IO 后历史锁定；
- CLI 冒烟：使用管道输入验证 `help`、`exit` 和 EOF 正常退出；
- 后续补齐：每条 transcript 的 golden test、SVG round-trip 测试、错误消息逐条对照、`tsc --noEmit` 与构建验证。

## 8. 下一阶段拆分

1. `CommandParser` + `CommandDispatcher` + `ShapeFactory`：打通 `init` / `create` / `move` / `tree` 的最小闭环；
2. `SvgWriter` / `SvgReader`：save / read 与 round-trip；
3. 补齐编辑命令：`scale` / `set` / `group` / `ungroup` / `addto` / `front` / `back`；
4. 显示格式与错误信息对齐；完整回归测试与文档定稿。
