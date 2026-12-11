# 课程项目

这个分类放带课程名或实验编号的作业与实验配套代码，判据是它服务某一门课的一次具体任务，别人看目录能对上课程和实验序号。课程里做的项目如果已经脱离课程语境、能独立当工具用，就归到对应的 `web-app`、`algorithm` 或 `tool`，不必留在这里。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。空分类不会留空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh course <项目名>`，项目名建议带上课程缩写与序号，例如 `ds-lab03-huffman`，从目录名就能看出是哪门课的第几次实验。填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
