# 架构方案（PJ1 实现版）

> 本文档对应已完成的第一阶段命令行版本。`box` 插件类型、结构路径寻址、CSS/transform 解析不在本阶段范围。
>
> 可渲染的详细图源：[组件图](diagrams/current-architecture.puml) · [领域类图](diagrams/domain-class.puml) · [命令类图](diagrams/command-class.puml)。下面同时给出一份可在 GitHub/Gitee 直接渲染的 Mermaid 组件图。

## 0. 完成范围

- 六种内置图形：`rect`、`circle`、`ellipse`、`line`、`text`、`g`；
- 全部编辑命令：`create`、`delete`、`move`、`scale`、`set`、`group`、`ungroup`、`addto`、`front`、`back`；
- 文档与显示：`init`、`read`、`save`、`canvas`、`tree`、`show`、`help`；
- 撤销重做：一条编辑命令一个 undo 单元，文档命令后清空并锁定历史；
- SVG 读写：缺 id 自动补全、warning、顺序/样式/文本 round-trip；
- REPL：双引号参数、整行 `#` 注释、统一 `error:` 输出；
- 自动化测试 28 项与 `tsc --noEmit` 检查。

## 1. 模块划分

| 模块 | 目录 | 职责 | 不负责 |
|---|---|---|---|
| 表现层 | `src/presentation/` | REPL、分词、命令分发、`tree` / `show` 格式化、组合根 | 不直接改图形字段，不实现撤销逻辑 |
| 应用层 | `src/application/` | Command 对象、undo/redo 栈、编辑快照、文档会话、IO 端口 | 不解析 XML，不打印终端输出 |
| 领域层 | `src/domain/` | Shape 树、几何语义、Composite 规则、id 索引、画布文档、图形工厂 | 不依赖 readline、文件系统、XML、命令栈 |
| 基础设施层 | `src/infrastructure/svg/` | SVG ↔ 领域对象；实现 application 端口 | 不依赖 presentation，不持有会话状态 |
| 共享层 | `src/shared/` | 错误码、数字格式、树遍历工具 | 不包含业务规则 |

### 组件图

```mermaid
flowchart TB
  subgraph P["presentation"]
    CLI["cli.ts<br/>composition root"]
    DISP["CommandDispatcher"]
    PARSER["CommandParser"]
    FMT["TreeFormatter / ShowFormatter"]
  end

  subgraph A["application"]
    SESSION["EditorSession"]
    MANAGER["CommandManager"]
    CMDS["Command interfaces<br/>EditCommand / DocumentCommand"]
    CONCRETE["13 concrete commands<br/>edit + init/read/save/canvas"]
    STATE["ShapeState<br/>undo snapshots"]
    PORTS["DocumentReader / DocumentWriter"]
  end

  subgraph D["domain"]
    TREE["Shape tree<br/>Shape + Group + leaves"]
    FACTORY["ShapeFactory"]
    DOC["CanvasDocument"]
    INDEX["ShapeIndex"]
    VISITOR["ShapeVisitor"]
  end

  subgraph I["infrastructure / svg"]
    READER["SvgReader"]
    WRITER["SvgWriter"]
  end

  CLI --> DISP
  CLI --> SESSION
  CLI --> READER
  CLI --> WRITER
  DISP --> PARSER
  DISP --> CONCRETE
  DISP --> FMT
  DISP --> SESSION
  SESSION --> MANAGER
  SESSION --> DOC
  MANAGER --> CMDS
  CONCRETE --> STATE
  CONCRETE --> TREE
  CONCRETE --> DOC
  CONCRETE --> PORTS
  FACTORY --> TREE
  DOC --> TREE
  DOC --> INDEX
  INDEX --> TREE
  TREE -.-> VISITOR
  READER -.->|implements| PORTS
  WRITER -.->|implements| PORTS
  READER --> FACTORY
  READER --> DOC
  WRITER --> TREE
```

> 详细版本见 [current-architecture.puml](diagrams/current-architecture.puml)。

## 2. 设计模式的选择

### 2.1 Command 模式（必须项）

| 角色 | 代码 | 说明 |
|---|---|---|
| Command | `application/Command.ts` | `CommandBase.execute()`；`EditCommand.undo()`；`DocumentCommand` 无 undo |
| ConcreteCommand | `application/commands/` | 13 个命令类 |
| Invoker | `application/CommandManager.ts` | undo/redo 栈、IO 后锁定、redo 清空 |
| Receiver | `Shape`、`Group`、`CanvasDocument`、`EditorSession` | 实际执行几何/文档修改 |
| Client | `presentation/CommandDispatcher.ts` | 只把 token 变成命令，不执行修改 |

编辑命令与撤销策略：

| 命令 | 撤销方式 |
|---|---|
| `create` | 保存新建图形与父容器，undo 摘除并注销 id |
| `delete` | 保存父容器和原下标，undo 插回原位置 |
| `move` / `scale` / `set` | 保存 `ShapeState` 属性快照，undo 精确恢复 |
| `group` | 保存每个图形的原父容器/下标，undo 先移除新组再逐项恢复 |
| `ungroup` | 保存组位置与子节点，undo 重新收编 |
| `addto` | 保存原父容器/下标 |
| `front` / `back` | 保存原 z-order 下标 |

关键点：

1. 一条编辑命令成功执行后才入 undo 栈，失败不改变历史；
2. `DocumentCommand` 执行成功后清空两栈并锁定历史，直到下一条编辑命令成功；
3. `CommandManager` 不持有图形字段，不变成撤销 God Object；
4. 命令对象拥有自己的撤销上下文，复杂命令可安全重做。

### 2.2 Composite 模式（必须项）

| 角色 | 代码 |
|---|---|
| Component | `domain/Shape.ts` |
| Leaf | `Rect`、`Circle`、`Ellipse`、`Line`、`Text` |
| Composite | `domain/Group.ts` |
| Client | 所有编辑命令、格式化器、SVG 读写器 |

统一操作：

- `Group` 继承 `Shape`，因此可以继续嵌套，也可以作为 `in` / `addto` / `group` 的目标；
- `Group.move()` / `Group.scale()` 递归到全部子孙；
- `Group.append()` 自动从旧父容器摘除，并拒绝把容器放进自己的后代；
- `ShapeIndex` 在整个文档范围维护 id 唯一性；
- 样式属性由 `Shape` 基类维护，几何属性由叶子多态处理，避免按图形类型 `switch`；
- 显示与序列化通过 `ShapeVisitor`，不把格式逻辑写进领域类。

### 2.3 辅助结构

- **Visitor**：`TreeFormatter`、`ShowFormatter`、`SvgShapeSerializer` 都实现 `ShapeVisitor`；
- **Factory**：`ShapeFactory` 是唯一的“类型名 → 类”分派点；
- **Ports & Adapters**：`DocumentReader` / `DocumentWriter` 定义在 application，`SvgReader` / `SvgWriter` 在 infrastructure 实现；
- **Snapshot/Memento**：`ShapeState` 为 `move` / `scale` / `set` 提供严格撤销。

## 3. 依赖方向规则

```text
presentation ──► application ──► domain ──► shared
      │                 │
      └────► infrastructure ◄── ports
                     │
                     └────────► domain
```

| 规则 | 是否允许 | 理由 |
|---|---|---|
| `presentation → application/domain` | 允许 | 解析命令、显示结果 |
| `presentation → infrastructure` | 仅 `cli.ts` 组合根 | 只有组合根注入具体 SVG 适配器 |
| `application → domain` | 允许 | 命令的 Receiver 是领域对象 |
| `application → infrastructure` | **禁止** | 只依赖 `ports` 接口 |
| `infrastructure → application/ports` | 允许 | 适配器实现端口（依赖倒置） |
| `infrastructure → domain` | 允许 | 构造/遍历图形 |
| `domain → 上层` | **禁止** | 保证领域模型可独立测试 |
| `所有层 → shared` | 允许 | 错误、纯工具函数 |
| `shared → 上层` | **禁止** | 保持最底层 |

## 4. 变化点假设

| 变化点 | 可能变化 | 预留 / 决策 |
|---|---|---|
| 图形类型增加 | `box`、第三方插件类型 | `ShapeFactory` 统一构造；后续替换为 ShapeProvider 注册表 |
| 复合图形语义 | `box` 的 `data-kind`、子部件 id 派生、set 传播 | 领域模型支持任意 Group 子树；插件阶段再引入模板与注册表 |
| 撤销实现 | 更复杂属性、层级操作 | 每个命令自带撤销上下文；通用快照放在 `ShapeState` |
| SVG 特性扩展 | CSS、transform、use、defs | 读写在 infrastructure 内演进，不污染命令/领域层 |
| 缺 id 策略 | 前缀、保留 id、生成规则变化 | 先收集显式 id 再分配；`ShapeIndex` 负责最终唯一性 |
| 容器变换表示 | 改子节点坐标 vs 写 transform | 当前递归修改几何，保证 scale/save 行为一致；若改用 transform，应在 Group 内封装 |
| 交互通道扩展 | 脚本、agent、GUI | 解析器与命令对象分离，REPL 只负责 I/O |
| 历史规模 | 大文档撤销占用 | Invoker/命令接口稳定，可替换快照策略 |

明确不预留：插件加载、结构路径寻址、CSS/transform 完整语义——超出第一阶段目标，提前抽象会固化错误假设。

## 5. 过程记录

1. **先搭边界**：领域模型、命令、IO、CLI 分离；每层可以单独测试。第一步只提交骨架，后续按命令族逐步补齐。
2. **拒绝贫血模型**：几何字段私有，通过 `move` / `scale` / `setAttribute` 修改；命令层不出现 `switch(tag)`。
3. **发现并修复 group undo 顺序 bug**：最初 undo 时先恢复兄弟节点、最后移除新组，导致新组占位使兄弟顺序变成 `a,c,b`。修复为先把新组从父容器摘出，再恢复各图形原下标；测试覆盖 `a,b,c` 顺序。
4. **发现浮点撤销问题**：`move` 早期用 `-dx/-dy` 反向移动，长链操作可能积累误差；改为 `ShapeState` 快照撤销，`scale` / `set` 同样使用快照。
5. **遵守“仅两处按名字分派”**：`SvgReader` 初版按 XML tag 写 `switch`，后来改为声明式“标签 → 属性参数”映射并统一调用 `ShapeFactory`，使类型分派只剩 ShapeFactory 一处、命令分派只剩 CommandDispatcher 一处。
6. **读入 id 冲突**：自动补 id 前先扫描所有显式 id，再按 `tag+序号` 分配，避免自动生成的 id 与后出现的显式 id 冲突。
7. **注释与颜色冲突**：解析器只把整行首 `#` 当注释，因此 `create rect r 0 0 10 10 #ffffff` 中的颜色保留；引号内 `#` 也不会被截断。
8. **测试运行**：Node 测试使用单入口 `test/all.test.ts`，避免 Windows 沙箱下测试 runner 为多文件 spawn 子进程的 EPERM 问题。

## 6. 一致性自查

**模块划分**：实际目录与第 1 节一致。`src/infrastructure/svg` 已从占位变为 `SvgReader` / `SvgWriter`；`src/presentation` 增补了 `CommandDispatcher`、`CommandParser` 和 `format/`。

**依赖方向**：

- `domain` 只 import `domain` 和 `shared`；
- `application` 只 import `application` / `domain` / `shared`，不 import infrastructure / presentation；
- `infrastructure/svg` import `application/ports`、`domain`、`shared`，不 import presentation；
- `presentation` 中只有 `cli.ts` 直接 import `infrastructure/svg`；`CommandDispatcher` 面向 application 命令和 formatter；
- 抽样检查通过，未见反向依赖。

**与原始方案的偏差**：原始方案把 ShapeFactory 预留在 application；实现时移到 domain，使 SvgReader 和 CLI 共用同一个唯一类型分派点，并保持 infrastructure 不依赖 application 具体实现。

## 7. 质量保证手段

- 28 个自动化测试：
  - Composite 递归/成环/重挂载；
  - 命令 create/move/delete/scale/set/group/ungroup/addto/reorder 的撤销重做；
  - 解析器引号、转义、注释、颜色；
  - SVG 自动 id、viewBox 回退、round-trip、转义；
  - 分发器错误消息、IO 历史锁、read/save 端口。
- `npm run typecheck` 通过；
- 手工过完整 transcript：`init` → `create ... in` → `tree` → `group` → `undo` → `redo` → `save` → `read` → 错误路径；
- 实际保存与读回 `demo.svg` 验证 XML 合法性和路径行为；
- 所有错误走统一 `error:` 前缀，命令失败不改变状态。

## 8. 后续可扩展

1. `ShapeProvider` 插件注册表与 `box` 类型；
2. 完整 SVG `transform` / CSS / `<use>` 支持；
3. 结构路径寻址与更丰富的显示；
4. `final` tag、远程仓库推送与提交历史整理（当前仍需完成）。
