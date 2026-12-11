# 算法演示

这个分类放核心交付物是函数与数字的项目：路线优化、排序打分、调度排程、数据结构演示。判据是别人拿走这个目录是为了调用或复现一套计算过程，能跑出指标，而不是为了看界面；带界面的算法项目按主要交付物判定，界面只是演示壳子的放这里。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](travel-route-core/) | 旅行攻略小程序的路线排序模块，最近邻贪心加 2-opt、带权分日排程与顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh algorithm <项目名>`，脚本会建好目录和 `project.json` 骨架，填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
