# 第一部分分析（A.3）

> 对应任务书「第一部分 A.3 分析与提交」。示例截图待人工补充，见 [../README.md](../README.md) 的「人工验收与截图」一节。

## 1. VSCode 与插件各自的职责

| 关注点 | VSCode（宿主） | 本扩展（插件） |
|---|---|---|
| 进程与生命周期 | 启动、加载扩展、调用 activate / deactivate、统一释放 Disposable | 在 activate 中完成注册，其余生命周期交给宿主 |
| UI 渲染 | Explorer 行、原生 Outline 视图、图标、主题色、点击行为 | 不接触任何 UI 元素，只返回数据对象（FileDecoration、DocumentSymbol） |
| 文件内容 | 打开、缓冲、保存、光标与选区 | 只读 TextDocument.getText()，从不修改文件（A.1「不修改文件名或内容」天然满足） |
| 刷新时机 | 决定何时调用 provider（文件系统事件、文本变化、视图可见性） | 不做缓存、不加监听，每次调用都按传入文档重新计算 |
| 失败边界 | 扩展抛错只影响该扩展 | 内部 try/catch 兜底，最坏退化为空大纲而不是崩溃 |

**注册与调用的过程**（控制反转）：

1. 宿主依据 package.json 的 activationEvents（本扩展为 onStartupFinished）决定何时加载模块并调用 activate(context)；
2. activate 实例化 provider，并用 vscode.window.registerFileDecorationProvider、vscode.languages.registerDocumentSymbolProvider 把**回调对象**交给宿主；注册返回的 Disposable 放入 context.subscriptions；
3. 宿主自己维护 provider 列表，并在需要时调用它们：
   - Explorer 每次渲染文件条目时调用 provideFileDecoration(uri)；
   - 文档打开或内容变化时，对匹配 DocumentSelector 的 provider 调用 provideDocumentSymbols(document)；
   - 用户点击大纲节点时，宿主用返回的 selectionRange 移动编辑器光标；
4. 扩展停用或卸载时，宿主 dispose() 掉 context.subscriptions 中的全部注册。

~~~mermaid
sequenceDiagram
  participant H as VSCode 宿主
  participant E as 扩展 activate()
  participant D as SvgFileDecorationProvider
  participant O as SvgOutlineProvider
  H->>E: 依据 activationEvents 加载并调用 activate(context)
  E->>H: registerFileDecorationProvider(new D())
  E->>H: registerDocumentSymbolProvider(selector, new O())
  Note over H: 扩展不再被直接调用，等待宿主回调
  H->>D: provideFileDecoration(uri)
  D-->>H: FileDecoration(badge="[]") 或 undefined
  H->>O: provideDocumentSymbols(document)
  O-->>H: DocumentSymbol[]（嵌套）
  Note over H: 渲染 Explorer 与 Outline，处理点击定位与刷新
~~~

## 2. 文件装饰与 Decorator、Adapter 的对应与差异

### 2.1 与经典 Decorator 的对照

经典 Decorator（如 Java 的 BufferedInputStream 包 FileInputStream）有三个特征：**与被装饰者实现同一接口**、**持有被装饰者并在调用中转发**、**可层层嵌套且对客户端透明**。

| 角色 | 经典 Decorator | 本实现（FileDecorationProvider） |
|---|---|---|
| Component | InputStream | vscode.Uri / 文件资源节点（宿主定义，插件不能改） |
| ConcreteComponent | FileInputStream | Explorer 中的某个文件 |
| Decorator | BufferedInputStream | SvgFileDecorationProvider |
| Client | 业务代码 | VSCode Explorer 渲染器 |

**相同点**：都在**不修改原对象**的前提下，为同一目标附加额外的表现信息；且装饰是可叠加的——多个扩展可以同时给同一文件提供装饰，效果类似多条装饰链。

**差异**：

1. **不包装、不转发**。Decorator 必须持有被装饰对象并通过它转发同名方法；本实现既不持有 Uri 也不转发任何行为，只是根据 Uri **新建**一个描述对象 FileDecoration。
2. **不实现同一接口**。FileDecorationProvider 不是 Uri 的同级类型，装饰结果根本不在文件资源对象的位置上，客户端拿到的仍是原来的 Uri。
3. **装饰不参与业务调用链**。它只影响渲染，不会改变读文件的结果；经典 Decorator 会改变后续调用的行为（例如多了一层缓冲）。
4. **组合权在宿主**。多个 provider 的结果如何合并、冲突时取哪一个由 VSCode 决定，扩展无法控制顺序或嵌套层次；经典 Decorator 的嵌套顺序完全由客户端代码决定。
5. **无类型扩展**。Decorator 让被装饰者「看起来仍是同一类型」，本实现的徽标是纯展示数据，没有类型层面的等价关系。

因此：**文件装饰符合 Decorator 的「意图」，但实现形态更接近宿主主导的「旁挂元数据」（side-channel metadata）**，不能按 GoF 的结构特征直接套用。

### 2.2 与 Adapter 的对照

Adapter 解决**接口不匹配**：客户端期待 Target，现有对象只提供 Adaptee，于是写一个 Adapter 实现 Target 并调用 Adaptee。

| 角色 | Adapter | 本实现 |
|---|---|---|
| Target | 客户端定义的接口 | vscode.DocumentSymbolProvider / vscode.FileDecorationProvider（**宿主**定义） |
| Adaptee | 已有的、接口不兼容的对象 | 我们的 OutlineNode 树 / Uri.fsPath |
| Adapter | 包装 Adaptee 并实现 Target | SvgOutlineProvider / SvgFileDecorationProvider |
| Client | 业务代码 | VSCode 的 Outline 视图与 Explorer |

对应关系是成立的：任务要求「把 XML 解析结果放进原生大纲」，本质是把自定义数据结构**适配**成宿主认可的 DocumentSymbol（outlineProvider.ts 中的 toDocumentSymbols 就是显式的类型转换层）。

**差异**：

1. **适配器由宿主调用**。经典 Adapter 由客户端代码直接 new 出来使用；这里适配器注册给宿主，调用时机由宿主决定（观察者 + 控制反转）。
2. **可无状态现算**。对象适配器通常持有 Adaptee 实例；本实现的 provider 不持有文档，每次从 document 现算，避免缓存失效问题。
3. **不改变可用接口**。Adapter 让旧对象「能用」；文件装饰并不让 Uri 获得新能力，只是产出渲染数据——这一半更接近装饰意图，所以单看 FileDecorationProvider，它是「装饰意图 + 适配实现」的混合体。

### 2.3 结论

- SvgOutlineProvider：**Adapter**（把自定义树适配成宿主的 DocumentSymbol），且是「端口/适配器」风格（宿主是内核，插件是适配器）。
- SvgFileDecorationProvider：**装饰意图，适配形态**。用 Decorator 解释「为什么要做」，用 Adapter 解释「是怎么接进去的」；两者都不完全吻合，差异集中在「不包装、不转发、组合权在宿主」。

## 3. Phase 1 代码的复用可能性

Phase 1（svg-editor-cli）与扩展的目标不同：CLI 需要**严格校验**（read 必须拒绝非法 SVG）与**领域语义**（形状、几何、命令）；扩展需要**容错**（编辑中途不完整）与**源码位置**（点击定位）。逐模块评估：

| Phase 1 模块 | 是否复用 | 原因 |
|---|---|---|
| src/infrastructure/svg/SvgReader.ts | 否 | 基于 fast-xml-parser 的 preserveOrder 解析：① 只保留键值，**不保留字符偏移**，无法生成 selectionRange；② 解析前先 XMLValidator.validate，编辑中途的半成品会被判非法并抛 SvgEditorError，与「大纲可暂时为空但不能崩溃」冲突；③ 强依赖 CanvasDocument、ShapeFactory、DocumentReader 端口，迁进扩展会把领域层一起拖进来 |
| src/domain/（Shape / Group / ShapeFactory / ShapeVisitor） | 否 | 模型只覆盖 6 种图形且要求完整几何参数（rect 需要 4 个数值）；大纲要显示**任意标签**（defs、linearGradient、use 等）、无 id 节点与源码范围。Shape 没有 offset 概念，构造时即校验，无法表达「标签还没写完」的中间状态 |
| src/shared/shapeTree.ts（collectSubtree） | 思路可用 | 深度优先遍历的做法一致，但输入是 Shape 树；扩展的解析器本身就以树的形式产出，无需二次遍历 |
| src/presentation/format/TreeFormatter.ts | 否 | 输出的是终端方块字符树（├── / └──），原生大纲由宿主渲染，格式与刷新机制都不同 |
| src/presentation/parser/CommandParser.ts | 否 | CLI 命令语法（双引号、# 注释），与 XML 无关 |
| src/shared/errors.ts 与 error: 输出约定 | 否 | 终端协议；扩展没有标准输出通道，错误走控制台日志 |
| 测试组织方式（node:test + fixtures） | 是 | 直接沿用：test/*.test.ts + fixtures/，保持同一套工具链与命名风格 |

**可复用的知识而非代码**：标签/属性白名单（SVG_GEOMETRY_ARGUMENTS）、缺 id 补全策略，以及「读入失败要整条拒绝还是降级」的取舍经验。这些在扩展里被重写，因为约束从「文档一致性」变成了「编辑体验」。

**为什么不做统一**：如果把 XML 解析抽成两端共享的独立包，需要同时满足「保留偏移」与「严格校验后建模」，结果会是一个既要容错又要严格的复杂模块；而 CLI 的严格性恰好是它正确性的来源（非法 SVG 不能静默进入领域模型）。当前选择是：**共享设计经验、不共享实现**。若后续要复用，建议拆出只做「带偏移的容错 tokenizer」的独立模块，让 CLI 在其上做严格校验、扩展在其上做大纲——这属于 Phase 2 第二部分的插件化议题，不在本阶段改动范围内。
