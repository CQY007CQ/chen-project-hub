# 网页应用

放浏览器打开就能用的东西：单文件 HTML 工具、纯前端应用、装了 Service Worker 的 PWA。这类项目的交付物是一份能直接双击打开的 HTML，或者一个 `index.html` 带几个本地脚本，使用者不用装环境。项目里也会有算法，但算法是给界面用的，价值落在交互、渲染和本地数据管理上。

三个项目侧重不同。`super-schedule` 是课程表 PWA，重活在解析：pdf.js 抽 PDF 文本层，按行聚类，正则认周次区间和教室号，扫描件落到 Tesseract 中文 OCR；Service Worker 缓存整套静态资源，断网也能用。`sports-health-tracker` 把八个界面压进一个 HTML，运动记录、饮食库、训练计划、动作库、比分台共用一份 localStorage 状态，测试用 Node 的 `vm` 加 DOM 桩直接驱动源码。`music-score-counter` 是现场计分工具，难点在分数文本的容错解析和八列成绩表的打印排版。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。

<!-- BEGIN:CATEGORY_PROJECTS -->
| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [music-score-counter](music-score-counter/) | 单文件音乐比赛计分器，音协均分与去极值综合均分，生成可复制可打印的统计表 | 五组样例数据出五行成绩表，18 条断言全过，390 视口八列零横向溢出 |
| [sports-health-tracker](sports-health-tracker/) | 单文件运动健康追踪器，运动饮食记录、计划教练与篮球排球记分台共八个主界面 | 13 条数据断言与 64/64 渲染冒烟全过，零第三方依赖 |
| [super-schedule](super-schedule/) | 纯前端课程表 PWA，周/日课表、PDF 与 OCR 解析导入、本地存储与离线安装 | 结构检查 18/18、PDF 导入回归 51/51、浏览器冒烟 17/17、OCR 画布 10/10 字符、扫描件 PDF 解析 9/10 门课 |
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh web-app <项目名>`，脚本会建好目录和 `project.json` 骨架，填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
