# 微信小程序

收录微信原生小程序项目：使用 WXML、WXSS、JS 与 `app.json` 组织页面与分包，由微信开发者工具编译运行。此类项目的交付物是完整的小程序源码，通常还带一套 Node 侧的构建与回归工具链，用来在不开 IDE 的情况下检查语法、数据、事件绑定与业务断言。

`travel-guide-mini` 是旅行攻略生成器「晨的旅行助手」，主包加三个数据分包和一个 AI 分包，页面覆盖首页、行程、地图、今日、我的与帮助；配套 `allcheck.sh` 把语法检查、JSON 合法性、数据健康、单测链、WXML 结构与事件配对串成一条命令。仓库里保存的是可公开版本，第三方 Key 与云环境 ID 已全部替换为占位符。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-guide-mini](https://github.com/CQY007CQ/travel-guide-mini) | 微信原生小程序旅行攻略生成器，主包五个分包，端上行程排序、分日排程与顺路度评分 | allcheck 3164 项断言通过、61 个回归步骤，372 城数据健康，主包 598 KB gzip、五个分包均在 2 MB 内 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh miniprogram <项目名> <独立仓库地址>` 完成登记，脚本只创建 `project.json` 骨架。源码与测试放在独立仓库，从 `TEMPLATE/` 复制初始结构；填好元数据后执行 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
