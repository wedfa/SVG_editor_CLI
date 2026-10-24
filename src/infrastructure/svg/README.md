# infrastructure / svg

本目录预留给 SVG 的读取与写入实现（下一阶段实现）：

- `SvgReader.ts`：XML → `CanvasDocument`，负责补全缺失 id 并输出警告；
- `SvgWriter.ts`：`CanvasDocument` → SVG 文本，负责转义与格式化；
- 两个类都只依赖 `domain`，不允许反向依赖 `presentation` 或 `application`。

IO 与模型隔离，因此命令层、测试和未来插件都不需要接触 XML API。
