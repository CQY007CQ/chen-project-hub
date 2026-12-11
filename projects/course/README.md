# 课程项目

放某一门课的一次具体任务：实验报告的配套代码、课程设计、随堂作业。目录名带课程缩写和实验序号，作业和实验能对上号。课程里长出来的东西如果已经能独立用，比如一个自洽的命令行工具或一版可视化，就归到 `tool`、`web-app`、`data`，不必按课程名归档。

现在还没有项目。第一个项目进来时用 `bash scripts/new-project.sh course <项目名>`，名字建议形如 `ds-lab03-huffman`；如果实验有固定目录要求，在 README 里说明评分口径，以及老师给的输入样例放在哪。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。空分类不会留空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh course <项目名>`，项目名建议带上课程缩写与序号，例如 `ds-lab03-huffman`，从目录名就能看出是哪门课的第几次实验。填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
