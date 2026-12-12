# 数据与可视化

放以数据文件或图表为主产物的项目：清洗脚本加结果数据、统计口径说明、可视化图表。判断依据是访问者的主要目的为获取数据或图表，程序本身不是重点；分析代码如果能独立复用、有测试和指标，放 `algorithm` 更合适。

目前尚无项目。新项目的登记方式见下节。

## 现有项目

下表由 `bash scripts/gen-index.sh` 依据各项目的 `project.json` 生成，与仓库根 README 的索引同源，不应手工修改。空分类不生成空标题。

<!-- BEGIN:CATEGORY_PROJECTS -->
这个分类目前还没有项目。
<!-- END:CATEGORY_PROJECTS -->

## 新增项目

在仓库根目录执行 `bash scripts/new-project.sh data <项目名> <独立仓库地址>` 完成登记，脚本只创建 `project.json` 骨架。源码与测试放在独立仓库，从 `TEMPLATE/` 复制初始结构；填好元数据后执行 `bash scripts/gen-index.sh`，本目录与根 README 的索引同步更新。分类标准见仓库根目录的 `CATEGORIES.md`。
