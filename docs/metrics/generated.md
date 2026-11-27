# 指标（脚本生成）

- 生成命令：node scripts/metrics.mjs fe52ce3 HEAD
- 对比：fe52ce3 = fe52ce3 → HEAD = c6938ce
- 范围：CLI（src/**）按内核 / 装配处 / 插件 / Phase 1 继承代码拆分；VSCode 扩展单独列出。
- 行数含空行与注释；圈复杂度为近似计数（见脚本注释）。

## 1. 行数与复杂度增量

| 类别 | 基线文件 | 基线行数 | 当前文件 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| kernel | 0 | 0 | 9 | 383 | +383 | 0 | 25 | +25 |
| assembly | 0 | 0 | 5 | 367 | +367 | 0 | 102 | +102 |
| plugins | 0 | 0 | 10 | 1006 | +1006 | 0 | 152 | +152 |
| core | 43 | 2983 | 51 | 3431 | +448 | 383 | 380 | -3 |
| **合计** | 43 | 2983 | 75 | 5187 | +2204 | 383 | 659 | +276 |

## 2. 当前文件清单（CLI）

| 文件 | 类别 | 行数 | 复杂度（近似） |
|---|---|---:|---:|
| src/application/Command.ts | core | 27 | 1 |
| src/application/CommandManager.ts | core | 80 | 6 |
| src/application/commands/AddToGroupCommand.ts | core | 56 | 6 |
| src/application/commands/CreateShapeCommand.ts | core | 49 | 3 |
| src/application/commands/DeleteShapeCommand.ts | core | 62 | 5 |
| src/application/commands/GroupShapesCommand.ts | core | 128 | 19 |
| src/application/commands/index.ts | core | 13 | 0 |
| src/application/commands/InitCanvasCommand.ts | core | 25 | 0 |
| src/application/commands/MoveShapeCommand.ts | core | 40 | 2 |
| src/application/commands/ReadSvgCommand.ts | core | 30 | 0 |
| src/application/commands/ReorderShapeCommand.ts | core | 46 | 4 |
| src/application/commands/ResizeCanvasCommand.ts | core | 23 | 0 |
| src/application/commands/SaveSvgCommand.ts | core | 37 | 4 |
| src/application/commands/ScaleShapeCommand.ts | core | 39 | 4 |
| src/application/commands/SetAttributeCommand.ts | core | 80 | 7 |
| src/application/commands/UngroupCommand.ts | core | 87 | 9 |
| src/application/EditorSession.ts | core | 62 | 2 |
| src/application/ports/DocumentReader.ts | core | 14 | 0 |
| src/application/ports/DocumentWriter.ts | core | 9 | 0 |
| src/application/ShapeState.ts | core | 39 | 7 |
| src/assembly/codeAssembly.ts | assembly | 35 | 1 |
| src/assembly/PluginLoader.ts | assembly | 243 | 87 |
| src/assembly/runtime.ts | assembly | 63 | 14 |
| src/assembly/selection.ts | assembly | 15 | 0 |
| src/assembly/shapeAssembly.ts | assembly | 11 | 0 |
| src/domain/CanvasDocument.ts | core | 81 | 3 |
| src/domain/Group.ts | core | 103 | 13 |
| src/domain/Shape.ts | core | 123 | 7 |
| src/domain/ShapeContainer.ts | core | 15 | 1 |
| src/domain/ShapeIndex.ts | core | 67 | 8 |
| src/domain/shapes/Circle.ts | core | 69 | 3 |
| src/domain/shapes/Ellipse.ts | core | 80 | 4 |
| src/domain/shapes/Line.ts | core | 82 | 4 |
| src/domain/shapes/Rect.ts | core | 80 | 4 |
| src/domain/shapes/Text.ts | core | 68 | 3 |
| src/domain/ShapeVisitor.ts | core | 19 | 0 |
| src/infrastructure/svg/SvgReader.ts | core | 258 | 70 |
| src/infrastructure/svg/SvgWriter.ts | core | 117 | 10 |
| src/kernel/AttributeHandlerRegistry.ts | kernel | 49 | 2 |
| src/kernel/CommandRegistry.ts | kernel | 72 | 10 |
| src/kernel/extensions/AttributeHandler.ts | kernel | 17 | 0 |
| src/kernel/extensions/Command.ts | kernel | 42 | 2 |
| src/kernel/extensions/ShapeProvider.ts | kernel | 36 | 2 |
| src/kernel/extensions/TreeDecorator.ts | kernel | 21 | 0 |
| src/kernel/PluginContext.ts | kernel | 23 | 0 |
| src/kernel/ShapeRegistry.ts | kernel | 76 | 7 |
| src/kernel/TreeDecoratorRegistry.ts | kernel | 47 | 2 |
| src/plugins/box-attributes/BoxAttributePlugin.ts | plugins | 48 | 6 |
| src/plugins/box/BoxPlugin.ts | plugins | 79 | 9 |
| src/plugins/builtin/BuiltinShapesPlugin.ts | plugins | 186 | 8 |
| src/plugins/commands-builtin/BuiltinCommandsPlugin.ts | plugins | 405 | 99 |
| src/plugins/dir/DirectoryLister.ts | plugins | 12 | 0 |
| src/plugins/dir/DirPlugin.ts | plugins | 76 | 5 |
| src/plugins/dir/NodeDirectoryLister.ts | plugins | 18 | 1 |
| src/plugins/stats/StatsPlugin.ts | plugins | 63 | 8 |
| src/plugins/support/createArguments.ts | plugins | 38 | 8 |
| src/plugins/tree-star/TreeStarPlugin.ts | plugins | 81 | 8 |
| src/presentation/cli.ts | core | 107 | 19 |
| src/presentation/CommandDispatcher.ts | core | 48 | 5 |
| src/presentation/format/ShowFormatter.ts | core | 60 | 3 |
| src/presentation/format/TreeFormatter.ts | core | 143 | 15 |
| src/presentation/HelpText.ts | core | 38 | 0 |
| src/presentation/parser/CommandParser.ts | core | 91 | 24 |
| src/shared/errors.ts | core | 36 | 0 |
| src/shared/format.ts | core | 8 | 2 |
| src/shared/shapeTree.ts | core | 22 | 2 |

## 3. VSCode 扩展（单独统计，不计入 CLI）

| 文件 | 行数 | 复杂度（近似） |
|---|---:|---:|
| vscode-extension/src/core/fileDecoration.ts | 17 | 2 |
| vscode-extension/src/core/outlineSymbols.ts | 73 | 7 |
| vscode-extension/src/core/svgOutline.ts | 276 | 76 |
| vscode-extension/src/decorations/svgFileDecorationProvider.ts | 19 | 2 |
| vscode-extension/src/extension.ts | 22 | 0 |
| vscode-extension/src/outline/svgOutlineProvider.ts | 76 | 8 |
| vscode-extension/test/decoration.test.ts | 36 | 2 |
| vscode-extension/test/outline.test.ts | 151 | 2 |
| vscode-extension/test/symbols.test.ts | 100 | 2 |
