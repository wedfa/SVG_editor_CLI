# presentation / parser

本目录预留给命令解析与分发（下一阶段实现）：

- `CommandParser.ts`：把一行 REPL 输入切分为命令名与参数，处理双引号、`#` 注释和 `in <containerId>`；
- `CommandDispatcher.ts`：只在此处按命令名分派，是架构上允许的两处按名字分派之一；
- `TreeFormatter.ts` / `ShapeFormatter.ts`：通过 `ShapeVisitor` 输出树与属性明细，不向领域模型写 `if (type === ...)`。

CLI 只依赖这些组件，不直接操作 `Shape` 子类。
