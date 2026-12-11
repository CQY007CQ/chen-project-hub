# 算法演示

放核心交付物是函数和数字的项目：路线优化、排序打分、调度排程、数据结构。判断看别人拿走这个目录要做什么，如果要调函数、复现指标、改参数跑对比，就放这里；界面只是把结果画出来的壳子。

`travel-route-core` 是旅行规划的路线模块。`geo.js` 用 haversine 算大圆距离，`tsp.js` 跑最近邻贪心加 2-opt，`day-plan.js` 按带权游标把景点分到每天，`route-score.js` 算当天相邻点平均间距给顺路分。17 个北京景点从原始顺序 134.3 km 降到 101.1 km。测试只断言行为：起点不动、远郊不混进市区日、估算坐标不计分。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](travel-route-core/) | 旅行攻略小程序的路线排序模块，最近邻贪心加 2-opt、带权分日排程与顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh algorithm <项目名>`，脚本会建好目录和 `project.json` 骨架，填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
