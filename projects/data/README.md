# 数据与可视化

放以数据文件或图表为主产物的项目：清洗脚本加结果数据、统计口径说明、可视化图表。判断标准是别人来这个目录主要为了拿数据或图，程序本身不是重点；分析代码如果能独立复用、有测试和指标，放 `algorithm` 更合适。

现在还没有项目。新项目用 `bash scripts/new-project.sh data <项目名>`，原始数据、清洗后的数据、字段说明都放 `data/`，README 写清来源、采集时间、许可和能否公开。不能公开的数据别提交，改成生成脚本加脱敏样例。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。空分类不会留空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh data <项目名>`，原始数据与清洗后的数据都放 `data/`，README 里写清数据来源、采集时间、字段含义和是否可公开，不能公开的数据不要提交。填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
