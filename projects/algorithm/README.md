# 算法演示

收录核心交付物为函数与指标的项目：路线优化、排序打分、调度排程、数据结构。判断依据是使用者的调用方式，需要调函数、复现指标、修改参数做对比的归入此类；界面仅承担结果展示时不影响归类。

`travel-route-core` 是旅行规划的路线模块。`geo.js` 用 haversine 算大圆距离，`tsp.js` 跑最近邻贪心加 2-opt，`day-plan.js` 按带权游标把景点分到每天，`route-score.js` 算当天相邻点平均间距给顺路分。17 个北京景点从原始顺序 134.3 km 降到 101.1 km。测试只断言行为：起点不动、远郊不混进市区日、估算坐标不计分。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](https://github.com/CQY007CQ/travel-route-core) | 旅行攻略小程序的路线排序模块，最近邻贪心加 2-opt、带权分日排程与顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh algorithm <项目名> <独立仓库地址>` 完成登记，脚本只创建 `project.json` 骨架。源码与测试放在独立仓库，从 `TEMPLATE/` 复制初始结构；填好元数据后执行 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
