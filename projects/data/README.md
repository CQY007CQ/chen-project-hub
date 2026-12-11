# 数据与可视化

放以数据文件或图表为主产物的项目：清洗脚本加结果数据、统计口径说明、可视化图表。判断依据是访问者的主要目的为获取数据或图表，程序本身不是重点；分析代码如果能独立复用、有测试和指标，放 `algorithm` 更合适。

目前尚无项目。新项目通过 `bash scripts/new-project.sh data <项目名>` 创建，原始数据、清洗结果与字段说明置于 `data/`，README 注明来源、采集时间、许可与可公开性。不可公开的数据不应提交，应改为生成脚本配合脱敏样例。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。空分类不生成空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

新项目在仓库根目录通过 `bash scripts/new-project.sh data <项目名>` 创建，原始数据与清洗结果均置于 `data/`，README 注明数据来源、采集时间、字段含义与可公开性，不可公开的数据不应提交。完成 README 后执行一次 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
