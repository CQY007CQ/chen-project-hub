# 互动游戏

放有推进关系的玩法：剧情解锁、关卡递进、分数累积到结局。这类项目的骨架是一套关卡或分支数据结构，外面套一个能把它播出来的运行时，界面可以很轻。

`changzheng-faith-road` 是零依赖的单文件叙事游戏。450 关的关卡和题库以 `LV` 数据块内嵌在 HTML 里，`VN` 播放器负责对白与选项渲染，选项顺序在 `paint()` 里按存档洗牌，`export-levels.js` 把关卡索引导出成 JSON 供测试比对。这类项目分支多、体量大，靠结构断言和界面回归验证，不靠人工逐关点。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [changzheng-faith-road](changzheng-faith-road/) | 零依赖单文件 HTML 互动叙事游戏，450 关史料情境选择与剧情对白 | 450 关 / 9000 程 / 450 张引文卡 / 368 个篇目；42 条结构断言与 2252 项界面回归全过 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh game <项目名>`，脚本会建好目录和 `project.json` 骨架，填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
