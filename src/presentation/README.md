# presentation

终端交互层。只负责字符串输入输出，不直接修改图形字段。

- `cli.ts`：REPL 与 **composition root**；创建 `EditorSession`、`SvgReader`、`SvgWriter` 和 `CommandDispatcher`。
- `CommandDispatcher.ts`：唯一按命令名分派的位置；把 token 转成 Command，并统一输出 `error:` 行。
- `parser/CommandParser.ts`：双引号、转义、整行 `#` 注释的分词。
- `format/TreeFormatter.ts` / `format/ShowFormatter.ts`：通过 `ShapeVisitor` 生成 `tree` / `show` 输出。
- `HelpText.ts`：帮助文本。

`presentation` 可依赖 `application` / `domain`；只有组合根 `cli.ts` 直接依赖 `infrastructure`
以注入具体 SVG 实现。其余表现层代码面向端口或应用命令。
