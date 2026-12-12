# 互动游戏

收录具备推进关系的玩法：剧情解锁、关卡递进、分数累积至结局。此类项目的骨架是一套关卡或分支数据结构，外加一个负责播放与状态管理的运行时，界面复杂度不构成判定条件。

`changzheng-faith-road` 是零依赖的单文件叙事游戏。450 关的关卡和题库以 `LV` 数据块内嵌在 HTML 里，`VN` 播放器负责对白与选项渲染，选项顺序在 `paint()` 里按存档洗牌，`export-levels.js` 把关卡索引导出成 JSON 供测试比对。这类项目分支多、体量大，靠结构断言和界面回归验证，不靠人工逐关点。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [changzheng-faith-road](https://github.com/CQY007CQ/changzheng-faith-road) | 零依赖单文件 HTML 互动叙事游戏，450 关史料情境选择与剧情对白 | 450 关 / 9000 程 / 450 张引文卡 / 368 个篇目；42 条结构断言与 2252 项界面回归全过 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh game <项目名> <独立仓库地址>` 完成登记，脚本只创建 `project.json` 骨架。源码与测试放在独立仓库，从 `TEMPLATE/` 复制初始结构；填好元数据后执行 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
