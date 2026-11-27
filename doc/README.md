# 架构方案（Phase 2 插件化重构）

> 本文档对应第二部分「CLI 插件式重构」。Phase 1 的原始设计已归档到 [phase1-architecture.md](phase1-architecture.md)。
>
> 相关文档：第一部分 VSCode 扩展见 [../vscode-extension/docs/analysis.md](../vscode-extension/docs/analysis.md)；扩展点清单与 ADR 在本文件 §3、§8。

## 1. 目标与结果

把 Phase 1 的单体 CLI 重构为「内核 + 扩展点 + 插件 + 装配」：

- 内核只依赖接口，不认任何具体图形、命令、标签或属性语义；
- 四个扩展点各至少有一个插件实现，且默认装配与 Phase 1 行为一致；
- 同一个插件支持两种装入方式：代码装配（默认）与配置装配（--config）；
- 新增插件时内核与既有插件的 diff 为 0。

## 2. 目录与分层

```text
src/
├── kernel/                 # 内核：扩展点接口与注册表，只有抽象
│   ├── extensions/         # ShapeProvider / Command / TreeDecorator / AttributeHandler
│   ├── ShapeRegistry.ts
│   ├── CommandRegistry.ts
│   ├── TreeDecoratorRegistry.ts
│   ├── AttributeHandlerRegistry.ts
│   └── PluginContext.ts    # 插件唯一的注册入口
├── assembly/               # 装配处（不属于内核）
│   ├── codeAssembly.ts     # 方式 A：组合根显式实例化插件
│   ├── PluginLoader.ts     # 方式 B：按配置加载、校验、事务回滚
│   ├── runtime.ts          # 选择装配方式并组装 Runtime
│   └── selection.ts        # 默认装配方式与默认插件集合
├── plugins/                # 插件实现（可独立启停）
│   ├── builtin/            # 六种内置图形
│   ├── commands-builtin/   # Phase 1 内置命令
│   ├── box/                # box 图形 + (box) 树标签
│   ├── box-attributes/     # box 的 fill / label 语义
│   ├── stats/              # 命令插件：stats
│   ├── dir/                # 命令插件：dir（含文件系统适配器）
│   └── tree-star/          # 树标签插件：modified-star
├── application/ domain/ infrastructure/ presentation/   # 沿用 Phase 1
```

依赖方向：presentation → application → domain；kernel 只依赖 domain 与 application 的公开抽象；plugins 依赖 kernel 接口与领域抽象；assembly 依赖所有插件（只有装配处知道具体实现）。

## 3. 扩展点清单

| 扩展点 | 接口 | 内核调用位置 | 已有实现 | 禁用时的行为 | 违约时报错 |
|---|---|---|---|---|---|
| ShapeProvider | [ShapeProvider.ts](../src/kernel/extensions/ShapeProvider.ts) | 读回：SvgReader.buildShapes；创建：BuiltinCommandsPlugin.create 调用 ShapeRegistry.create | 六种内置图形、box | box 缺失时 data-kind="box" 的 g 降级为普通 g | duplicate-shape-provider；unknown-shape-type（unknown shape type: <t> (is the plugin loaded?)） |
| Command | [Command.ts](../src/kernel/extensions/Command.ts) | CommandDispatcher.dispatch | 19 条内置命令、stats、dir | 未加载的命令得到 error: unknown command: <name> | duplicate-command |
| TreeDecorator | [TreeDecorator.ts](../src/kernel/extensions/TreeDecorator.ts) | TreeFormatter.tagsFor（formatDocument / appendChildren 调用） | modified-star、(box) | 无标签，tree 输出与 Phase 1 逐字节一致 | duplicate-tree-decorator |
| AttributeHandler | [AttributeHandler.ts](../src/kernel/extensions/AttributeHandler.ts) | SetAttributeCommand.execute | box 的 fill / label | 回落 Phase 1 白名单；未定义属性 error: unknown attribute: <attr> | duplicate-attribute-handler；多个命中时 ambiguous-attribute-handler |

### 3.1 ShapeProvider

- 职责：一种图形类型的创建（CLI 参数）与读回（XML 元素），以及是否容器、是否认领某个元素。
- 认领顺序：显式 claimsElement 优先，再按 xmlTag 默认匹配，因此 box 可以声明 xmlTag=g 而只认领 data-kind="box"。
- 创建：create(id, args)，参数校验与报错保持 Phase 1 语义。
- 读回：restore(element, id, children)，children 仅在 provider.container 为真时解析。

### 3.2 Command

- 职责：命令名到实现的注册；内核只做解析、查表、调用与错误包装。
- help：内置插件提供整块 HELP_TEXT，其他插件声明 helpLines，由 CommandRegistry.helpText() 统一追加，禁用插件时帮助文本不变。

### 3.3 TreeDecorator

- 职责：给树行尾追加标签；渲染器只按注册顺序拼接。
- 输入：document、shape、isRoot；实例可以在字段中自行维护状态（如 dirty 指纹表）。

### 3.4 AttributeHandler

- 职责：定义「对某类图形设置某个属性」的语义，可以修改子部件。
- 契约：handles 不修改文档；apply 失败由内核回滚；多个处理器同时命中时内核拒绝（见 ADR-1）。

## 4. 两种装配方式

### 4.1 方式 A：代码装配（默认）

组合根显式实例化插件；接入新插件只改 [codeAssembly.ts](../src/assembly/codeAssembly.ts) 一处：

```ts
new BoxPlugin().activate(context);
new StatsPlugin().activate(context);
new DirPlugin(new NodeDirectoryLister()).activate(context);
```

打开方式：

```bash
node src/presentation/cli.ts                       # 默认：代码装配 + 全部插件
node src/presentation/cli.ts --builtins-only       # 代码装配，只装内置插件（Phase 1 基线）
```

### 4.2 方式 B：配置装配

只修改仓库根 [plugins.config.json](../plugins.config.json)：

```json
{
  "plugins": [
    { "module": "./src/plugins/builtin/BuiltinShapesPlugin.ts" },
    { "module": "./src/plugins/box/BoxPlugin.ts" },
    { "module": "./src/plugins/stats/StatsPlugin.ts" },
    { "module": "./src/plugins/box-attributes/BoxAttributePlugin.ts" },
    { "module": "./src/plugins/tree-star/TreeStarPlugin.ts" }
  ]
}
```

打开方式：

```bash
node src/presentation/cli.ts --config plugins.config.json
```

### 4.3 加载器契约

- 顺序：按配置数组顺序加载；enabled=false 完全跳过；options 作为 activate 的第二参数传入。
- 解析：相对模块路径以配置文件目录为基准；模块用动态 import 加载，default 导出必须是 { activate(ctx) }。
- 清单：读取插件同目录 package.json 的 contributes（shapes / commands / decorators / attributes），缺省为空。
- 事务：每次激活前对四个注册表做快照，失败时整体回滚，保留已成功插件。
- 四类失败输出（均以 error: 开头并继续启动）：
  - error: plugin not found: <module>
  - error: plugin has no default export: <module>
  - error: plugin manifest mismatch: <name> (declared: …, registered: …)
  - error: plugin failed to activate: <name> (<reason>)
- 重复注册：error: duplicate registration: <category>/<name>。
- 配置语法/结构非法：error: invalid plugin config。

加载器不硬编码任何具体插件名，也没有 import / switch 分支；新增插件只改配置文件。

## 5. 模块依赖图

源文件：[diagrams/plugin-architecture.puml](diagrams/plugin-architecture.puml)。

```plantuml
@startuml
skinparam componentStyle rectangle

package "presentation" {
  [cli.ts] --> [CommandDispatcher]
}

package "kernel" {
  [PluginContext] --> [ShapeRegistry]
  [PluginContext] --> [CommandRegistry]
  [PluginContext] --> [TreeDecoratorRegistry]
  [PluginContext] --> [AttributeHandlerRegistry]
}

package "assembly" {
  [runtime.ts] --> [PluginContext]
  [runtime.ts] --> [codeAssembly]
  [runtime.ts] --> [PluginLoader]
}

package "plugins" {
  [builtin shapes]
  [builtin commands]
  [box]
  [stats]
  [dir]
  [tree-star]
}

[CommandDispatcher] --> [CommandRegistry]
[SvgReader] --> [ShapeRegistry]
[SetAttributeCommand] --> [AttributeHandlerRegistry]
[TreeFormatter] --> [TreeDecoratorRegistry]

[codeAssembly] ..> [builtin shapes]
[codeAssembly] ..> [box]
[codeAssembly] ..> [stats]
[PluginLoader] ..> [plugins] : 按配置动态加载

[plugins] ..> [PluginContext] : activate(ctx)
@enduml
```

与 Phase 1 的差异：

| Phase 1 | Phase 2 |
|---|---|
| ShapeFactory 按类型 switch | ShapeRegistry 注册表 + 插件 provider |
| CommandDispatcher 内含 19 条命令分支 | 内核只查表；命令实现在插件中 |
| TreeFormatter 直接输出标签 | TreeDecorator 扩展点，渲染器不认标签 |
| set 直接调用 shape.setAttribute | AttributeHandler 优先，回落到白名单 |
| 组合根直接 new 全部实现 | 代码装配 / 配置装配两种方式 |

## 6. dir 的目录访问适配器

| 适配器角色 | 实现 |
|---|---|
| Target（客户端期望的接口） | [DirectoryLister.ts](../src/plugins/dir/DirectoryLister.ts)：list(path) => DirectoryEntry[] |
| Adaptee（已有的、接口不兼容的实现） | node:fs 的 readdirSync（Dirent） |
| Adapter | [NodeDirectoryLister.ts](../src/plugins/dir/NodeDirectoryLister.ts)：把 Dirent 映射为 DirectoryEntry |
| Client | [DirPlugin.ts](../src/plugins/dir/DirPlugin.ts)：排序、格式化、错误处理 |

- 插件命令只依赖 DirectoryLister；测试替身可覆盖混合文件/目录、空目录、隐藏项、读取失败与稳定排序。
- 真实适配器用临时目录验证；符号链接不跟随，按普通文件显示。
- 目录访问与 SVG 文档无关：未执行 init/read 时可用，且不改变文档、dirty 或 undo 历史。

## 7. 行为契约

- 一次编辑命令 = 一个 undo 单元；set 即使经处理器修改多个子部件，也只有一个快照。
- 处理器抛错时用同一快照回滚，execute 抛出即不入历史栈。
- tree 在没有任何装饰器时与 Phase 1 逐字节一致（测试覆盖）。
- stats 不进入 undo 栈；dir 不改变任何文档状态。
- 禁用可选插件（--builtins-only）时，命令集合与输出回到 Phase 1。

## 8. ADR

### ADR-1 属性扩展点契约

- 处理器接口使用 shape 对象而不是 id：内核已经定位图形，避免处理器重复查表；处理器只能调用公开 API（children、setAttribute），不触碰内部字段。
- 多个处理器同时命中时**拒绝**：error: multiple handlers for attribute: <attr> (<names>)，不做优先级覆盖，避免未定义行为。
- 一次 set 是一个 undo 单元：执行前对目标子树做属性快照，undo 恢复全部子部件；redo 重新执行处理器。
- 处理器部分修改后抛错：用同一快照回滚并重新抛出；命令未入历史栈。

### ADR-2 box 的读回降级

- 未安装 box 插件：data-kind="box" 的 g 由内置分组 provider 认领，降级为普通 g，子节点照常保留。
- 已安装但结构不完整（不是恰好一个 rect + 一个 text）：整份读入拒绝（invalid-box），不产生不完整对象，保持原文档。
- 重复 id 在全局 id 收集阶段就拒绝，不依赖降级消除。

### ADR-3 dirty 语义与祖先传播

- 采用「内容与上次保存基线不一致」：保存基线指纹表在 init/read/save 时重建，undo 回到保存点后 * 消失。
- 新建节点没有基线指纹，立即标记 *。
- 不向普通容器祖先传播；只有根行代表整篇文档的脏状态。
- 同一行多个标签按插件注册顺序拼接，单空格分隔，例如 (box) *。

### ADR-4 配置清单校验时机

- 先激活、再对比 contributes 与本次实际注册的类别/名称集合；不一致则回滚该插件的全部注册并报 manifest mismatch。
- 这样校验覆盖运行期真实行为，而不是只比对静态声明；回滚保证失败插件不会留下半套能力。

### ADR-5 读回时的元素认领

- provider 可显式声明 claimsElement；内核先让显式认领者匹配，再按 xmlTag 默认匹配。
- 因此 box 可以复用 g 标签同时只认领 data-kind="box"，普通 g 不受影响。

## 9. 测试与验证

```bash
node node_modules/typescript/bin/tsc -p tsconfig.test.json   # 0 error
node test/all.test.ts                                         # 69 项通过
```

覆盖：四个扩展点的注册/调用/缺省行为、box 创建与读回、stats/dir 命令、dir 适配器替身与真实文件系统、modified-star 状态机、属性处理器事务与回滚、加载器四类失败路径与重复注册回滚、双装配插件集合一致。

Phase 1 基线：--builtins-only 只装内置插件，帮助、tree 与命令集合与 Phase 1 一致（专项测试）。

## 10. 交付验证脚本与标签

@@@bash
# 指标：行数按内核/装配处/插件拆分 + 圈复杂度增量（数字来自 git 历史）
node scripts/metrics.mjs final p2        # 输出 docs/metrics/generated.md；无 tag 时可用提交 SHA

# 双装配一致性 + Phase 1 基线对比
node scripts/verify-assembly.mjs
@@@

- 转录输入在 doc/transcript/（基础会话、box 会话、stats+dir 会话），期望输出在 expected/，
  Phase 1 基线输出在 baseline/；三份会话在代码装配与配置装配下逐字节一致，cli-1 的
  --builtins-only 输出与 Phase 1 基线逐字节一致。
- 标签：final 打在 Phase 1 收尾提交（fe52ce3），p2 打在 Phase 2 收尾提交。
- 未实现：可选拓展任务（diamond 等）。
