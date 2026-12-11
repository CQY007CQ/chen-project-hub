# 工具与脚本

收录命令行脚本与轻界面工具：批量文件处理、格式转换、数据抓取、本地服务。判断依据是入口是否明确，一条命令或一个按钮即可完成既定任务，使用者调整参数后可直接复用。一次性使用后即废弃的临时脚本不予收录。

目前尚无项目。新项目通过 `bash scripts/new-project.sh tool <项目名>` 创建，源码置于 `src/`，所依赖的外部命令写入 README 的环境说明并附 `--version` 输出，随项目使用的数据置于 `data/` 并注明来源。命令行工具应在 README 中列明子命令与参数，避免使用者通过阅读源码推断用法。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。空分类不生成空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

新项目在仓库根目录通过 `bash scripts/new-project.sh tool <项目名>` 创建，源码置于 `src/`，所依赖的外部命令写入 README 的环境说明，随项目使用的数据置于 `data/` 并注明来源。完成 README 后执行一次 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
