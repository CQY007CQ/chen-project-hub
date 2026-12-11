# 工具与脚本

放命令行脚本和轻界面小工具：批量改文件、格式转换、数据抓取、本地起服务。判断标准是有明确入口，一条命令或一个按钮就能跑完，别人改个参数就能用。一次性用完就丢的临时脚本不收。

现在还没有项目。新项目用 `bash scripts/new-project.sh tool <项目名>`，源码放 `src/`，依赖的外部命令写进 README 的环境说明并附 `--version` 输出，随项目用的数据放 `data/` 并写清来源。命令行工具在 README 里列清子命令和参数，别让人读源码猜。

## 现有项目

下面这张表由 `bash scripts/gen-index.sh` 从各项目的 `project.json` 生成，和仓库根 README 里的索引同源，不要手改。空分类不会留空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh tool <项目名>`，源码放 `src/`，脚本要依赖的外部命令写进 README 的环境说明，随项目用到的数据放 `data/` 并写清来源。填完 README 后跑一次 `bash scripts/gen-index.sh`，这个目录和根 README 的索引会一起更新。分类的完整准入标准写在仓库根的 `CATEGORIES.md`。
