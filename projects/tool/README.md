# 工具与脚本

收录命令行脚本与轻界面工具：批量文件处理、格式转换、数据抓取、本地服务。判断依据是入口是否明确，一条命令或一个按钮即可完成既定任务，使用者调整参数后可直接复用。一次性使用后即废弃的临时脚本不予收录。

目前尚无项目。新项目的登记方式见下节。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。空分类不生成空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh tool <项目名> <独立仓库地址>` 完成登记，脚本只创建 `project.json` 骨架。源码与测试放在独立仓库，从 `TEMPLATE/` 复制初始结构；填好元数据后执行 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
