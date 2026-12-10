# 晨的项目库

陈乾源的个人开源项目仓库，放课程作业、实验室项目和可复现的算法演示。仓库同时维护一份项目模板，新项目按模板整理后再放进来，保证别人拿到目录就能看懂、跑起来、验证结果。

这个项目库最初是给实验室分享准备的。实验室要求每个项目都要有可公开的源码、完整说明、环境配置、运行结果和数据来源，所以我做了一份固定目录，把这几样东西的位置定死。以后不管是课程设计还是自己写的小工具，都按这个结构整理，省得每次重新想该写什么。

## 目录结构

```text
chen-project-hub/
├─ TEMPLATE/                     可复制的项目模板，新项目从这里开始
│  ├─ README.md                  模板说明，写清每部分该放什么
│  ├─ PROJECT_CHECKLIST.md       提交前逐项核对的清单
│  ├─ src/                       源代码
│  ├─ data/                      数据文件
│  ├─ tests/                     测试脚本
│  └─ docs/images/               运行截图
├─ projects/                     已整理好的项目
│  ├─ travel-route-core/         旅行攻略小程序的路线排序模块
│  ├─ sports-health-tracker/     单文件运动健康追踪器
│  └─ changzheng-faith-road/     单文件 HTML 互动叙事游戏，450 关
├─ scripts/new-project.sh        一键从模板创建新项目目录
└─ LICENSE                       MIT 许可
```

## 如何新增一个项目

先在项目根目录运行 `bash scripts/new-project.sh 项目英文名`，脚本会把 `TEMPLATE/` 复制成 `projects/项目英文名/`。然后按模板的 README 把内容填进去：说明项目做什么，写清环境和运行命令，把真实运行结果和截图放进来，写清数据和第三方代码的来源。填完对照 `PROJECT_CHECKLIST.md` 过一遍，确认能跑、没有账号密码之类的敏感信息，再提交。

模板里的目录可以先空着，但 README、测试脚本和至少一张真实截图是必须有的。没有截图的项目不收，因为别人没法确认它真的跑过。

## 已有项目

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](projects/travel-route-core/) | 旅行攻略小程序的路线排序模块，最近邻加 2-opt，分日排程和顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
| [sports-health-tracker](projects/sports-health-tracker/) | 单文件运动健康追踪器，八个主界面，运动饮食记录、计划教练与篮球排球记分台 | 13 条数据断言 + 64/64 渲染冒烟全过，零第三方依赖 |
| [changzheng-faith-road](projects/changzheng-faith-road/) | 零依赖单文件 HTML 互动叙事游戏，450 关、6302 道史料情境选择题、2698 段剧情对白 | 9000 程 / 36000 选项，37 条结构断言全过 |

## 许可

仓库里的代码统一用 [MIT License](LICENSE)，可以自由学习、修改和再分发。每个项目自己的数据来源和第三方依赖写在各自的 README 里。
