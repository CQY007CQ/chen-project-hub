# 数据与可视化

这个分类放以数据文件或图表为主要产物的项目：数据集清洗、统计分析、可视化报告。判据是别人来这里主要想拿到数据或图，而不是拿一套能跑的程序；如果项目的主体是可复用的分析代码，考虑放 `algorithm`。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。空分类不会留空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh data <项目名>`，原始数据与清洗后的数据都放 `data/`，README 里写清数据来源、采集时间、字段含义和是否可公开，不能公开的数据不要提交。填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
