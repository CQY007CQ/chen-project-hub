# 网页应用

收录可在浏览器中直接运行的项目：单文件 HTML 工具、纯前端应用，以及注册了 Service Worker 的 PWA。此类项目的交付物为单个 HTML 文件，或一个 `index.html` 配合若干本地脚本，运行不依赖额外环境。项目内部可能包含算法实现，但算法服务于界面，核心价值体现在交互、渲染与本地数据管理。

三个项目的侧重不同。`super-schedule` 是课程表 PWA，主要工作量在解析链路：pdf.js 抽取 PDF 文本层，按行聚类后以正则识别周次区间与教室号，扫描件转由 Tesseract 中文 OCR 处理；Service Worker 缓存全部静态资源，断网可用。`sports-health-tracker` 将八个界面压缩进单个 HTML，运动记录、饮食库、训练计划、动作库与比分台共用一份 localStorage 状态，测试通过 Node 的 `vm` 模块与 DOM 桩直接驱动源码。`music-score-counter` 是现场计分工具，难点在分数文本的容错解析与八列成绩表的打印排版。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [music-score-counter](https://github.com/CQY007CQ/music-score-counter) | 单文件音乐比赛计分器，音协均分与去极值综合均分，生成可复制可打印的统计表 | 五组样例数据出五行成绩表，18 条逻辑断言与 45 项场景检查全过，390 视口八列零横向溢出 |
| [sports-health-tracker](https://github.com/CQY007CQ/sports-health-tracker) | 单文件运动健康追踪器，运动饮食记录、计划教练与篮球排球记分台共八个主界面 | 13 条数据断言与 64/64 渲染冒烟全过，零第三方依赖 |
| [super-schedule](https://github.com/CQY007CQ/super-schedule) | 纯前端课程表 PWA，周/日课表、PDF 与 OCR 解析导入、本地存储与离线安装 | 结构检查 18/18、PDF 导入回归 51/51、浏览器冒烟 17/17、OCR 画布 10/10 字符、扫描件 PDF 解析 9/10 门课 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh web-app <项目名> <独立仓库地址>` 完成登记，脚本只创建 `project.json` 骨架。源码与测试放在独立仓库，从 `TEMPLATE/` 复制初始结构；填好元数据后执行 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
