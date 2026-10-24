# infrastructure / svg

SVG 的读写适配器，实现 application 层定义的端口：

- `SvgReader.ts`：XML → `CanvasDocument`；
  - 缺失 id 时按 `标签名+序号` 自动补全，并返回警告；
  - 先扫描全部显式 id，再分配自动 id，避免与后出现的 id 冲突；
  - XML 标签只映射为构造参数，图形类型分派统一交给 `domain/ShapeFactory`。
- `SvgWriter.ts`：`CanvasDocument` → SVG 文本；通过 `ShapeVisitor` 序列化，
  负责属性/文本转义、数字格式化和文件写出。

依赖方向：`infrastructure → application/ports + domain + shared`。
`application` 不知道 fast-xml-parser 或文件系统的存在；只有 `cli.ts` 组合根会实例化这两个适配器。
