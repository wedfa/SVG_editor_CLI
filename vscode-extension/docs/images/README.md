# 截图存放说明

本目录用于存放**人工**在扩展开发宿主中实际拍摄的截图。仓库不提交伪造截图。

| 文件名 | 对应任务书 | 拍摄要求 |
|---|---|---|
| vscode-svg-badge.png | A.1 文件标记 | Explorer 中 example.svg 右侧可见 []；同目录的 plain.txt 与文件夹没有徽标 |
| vscode-svg-outline.png | A.2 大纲与定位 | 左下大纲显示 svg → g#flow → rect#start / g#nested → text；点击 rect#start 后光标在第 3 行 |
| vscode-svg-outline-update.png | A.2 编辑更新 | 修改 g id 后大纲节点自动变化 |
| vscode-svg-broken.png | A.2 异常输入 | 打开 broken.svg 或删掉闭合标签，扩展不崩溃（部分/空大纲） |

截图放入本目录后，请同步更新 ../../README.md 的「人工验收与截图」表格与 [../analysis.md](../analysis.md)。
