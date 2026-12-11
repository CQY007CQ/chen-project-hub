# 课程项目

放某一门课的一次具体任务：实验报告的配套代码、课程设计、随堂作业。目录名带课程缩写和实验序号，作业和实验能对上号。课程里长出来的东西如果已经能独立用，比如一个自洽的命令行工具或一版可视化，就归到 `tool`、`web-app`、`data`，不必按课程名归档。

目前尚无项目。首个项目通过 `bash scripts/new-project.sh course <项目名>` 创建，名称建议采用 `ds-lab03-huffman` 的形式；若实验有固定目录要求，应在 README 中说明评分口径与教师提供样例的存放位置。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。空分类不生成空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

新项目在仓库根目录通过 `bash scripts/new-project.sh course <项目名>` 创建，名称建议采用 `ds-lab03-huffman` 的形式，使目录名对应课程与实验序号。完成 README 后执行一次 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
