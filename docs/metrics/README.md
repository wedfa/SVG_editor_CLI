# 指标（Phase 2）

本目录的数字全部由 [scripts/metrics.mjs](../../scripts/metrics.mjs) 从 git 历史生成，不手工填写。

## 生成方式

```bash
# 仓库尚未打 final / p2 tag 时，可直接用提交 SHA
node scripts/metrics.mjs fe52ce3 HEAD

# tag 就绪后的标准用法
node scripts/metrics.mjs final p2
```

输出写入 [generated.md](generated.md)，包含：

1. 行数按「内核 / 装配处 / 插件 / Phase 1 继承代码」拆分的增量；
2. 当前每个 CLI 源文件的行数与近似圈复杂度；
3. VSCode 扩展单独统计（不混入 CLI 重构增量）。

## 口径

- 范围：CLI 取 src/**；vscode-extension/** 单独列出；test/、scripts/ 与依赖包、构建产物不计入。
- 行数：git show 的原始行数（含空行与注释）。
- 圈复杂度：近似计数，统计 if/for/while/case/catch、&&、||、?? 与三元 ? 的出现次数，
  用于观察增量趋势，不替代正式复杂度工具。
- 基线：Phase 1 收尾提交 fe52ce3（若仓库已按任务书打 final tag，则用 final）。

## 文件职责

| 类别 | 目录 | 职责 |
|---|---|---|
| 内核 | src/kernel/ | 扩展点接口、四个注册表与 PluginContext；不含任何具体实现 |
| 装配处 | src/assembly/ | 代码装配、配置加载器、运行时与默认选择；不属于内核 |
| 插件 | src/plugins/ | 内置图形、内置命令、box、box 属性、stats、dir、树标签 |
| Phase 1 继承 | src/application/、src/domain/、src/infrastructure/、src/presentation/、src/shared/ | 领域模型、命令对象、SVG 读写、CLI 外壳；Phase 2 只做了接口与依赖调整 |

插件清单：

| 插件包 | 扩展点贡献 |
|---|---|
| src/plugins/builtin | shapes: rect/circle/ellipse/line/text/g |
| src/plugins/commands-builtin | commands: Phase 1 的 19 条命令 |
| src/plugins/box | shapes: box；decorators: box-type-label |
| src/plugins/box-attributes | attributes: box-attributes |
| src/plugins/stats | commands: stats |
| src/plugins/dir | commands: dir（含 DirectoryLister 适配器） |
| src/plugins/tree-star | decorators: modified-star |
