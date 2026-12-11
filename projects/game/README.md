# 互动游戏

这个分类放有剧情、关卡或积分循环的项目，包括互动叙事、文字冒险和小游戏。判据是玩法里存在推进关系：答题解锁下一段、过关进入下一关、分数累积决定结局，而不是单纯的展示或计算。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [changzheng-faith-road](changzheng-faith-road/) | 零依赖单文件 HTML 互动叙事游戏，450 关史料情境选择与剧情对白 | 450 关 / 9000 程 / 450 张引文卡 / 368 个篇目；42 条结构断言与 2252 项界面回归全过 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh game <项目名>`，脚本会建好目录和 `project.json` 骨架，填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
