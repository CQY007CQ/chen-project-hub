# 晨的项目库

陈乾源的个人开源项目仓库，放课程作业、实验室项目和可复现的算法演示。仓库同时维护一份项目模板，新项目按模板整理后再放进来，保证别人拿到目录就能看懂、跑起来、验证结果。

这个项目库最初是给实验室分享准备的。实验室要求每个项目都要有可公开的源码、完整说明、环境配置、运行结果和数据来源，所以我做了一份固定目录，把这几样东西的位置定死。以后不管是课程设计还是自己写的小工具，都按这个结构整理，省得每次重新想该写什么。

## 目录结构

```text
chen-project-hub/
├─ TEMPLATE/                     可复制的项目模板，新项目从这里开始
│  ├─ README.md                  模板说明，写清每部分该放什么
│  ├─ PROJECT_CHECKLIST.md       提交前逐项核对的清单
│  ├─ package.json               示例依赖文件，创建时自动换成项目名
│  ├─ src/main.js                能跑的最小示例
│  ├─ data/sample.json           示例数据
│  ├─ tests/test.js              示例测试，5 条断言
│  └─ docs/images/               运行截图
├─ projects/                     已整理好的项目
│  ├─ travel-route-core/         旅行攻略小程序的路线排序模块
│  ├─ sports-health-tracker/     单文件运动健康追踪器
│  └─ changzheng-faith-road/     单文件 HTML 互动叙事游戏，450 关
├─ scripts/new-project.sh        一键从模板创建新项目目录
├─ scripts/check-repo.mjs        仓库体检，检查目录规范和敏感信息
├─ .github/workflows/check.yml   CI，推送后自动跑检查与全部测试
└─ LICENSE                       MIT 许可
```

## 如何新增一个项目

先在项目根目录运行 `bash scripts/new-project.sh 项目英文名`，脚本会把 `TEMPLATE/` 复制成 `projects/项目英文名/`，并把 `package.json` 里的占位名换成真实项目名。模板里带了一个能跑的最小示例，创建完先进目录执行 `npm test` 确认环境正常，看到 5 条断言通过说明 Node 没问题，再把 `src/` 和 `tests/` 换成自己的内容。

然后按模板的 README 把七个章节填完：说明项目做什么，写清环境和真实运行命令，把运行结果的具体数字和至少一张真实截图放进来，写清数据和第三方代码的来源。填完跑 `node scripts/check-repo.mjs --only 项目名 --run`，它会检查必备文件和 README 小节、核对 README 里的截图路径是否真实存在、扫描密钥和明文密码，再执行项目的测试命令。

## 仓库体检

`node scripts/check-repo.mjs` 会遍历 `projects/` 下所有项目，输出每个项目的源码、测试、截图数量和不符合规范的地方。加 `--run` 会把每个项目的 `npm test` 也跑一遍，加 `--only 项目名` 只检查一个。有问题时退出码为 1，可以直接接进 CI。

同一个检查也在 GitHub Actions 里跑：`.github/workflows/check.yml` 在每次推送和 PR 时执行结构检查和全部测试，所以合并前就能看到哪个项目没通过。

## 已有项目

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](projects/travel-route-core/) | 旅行攻略小程序的路线排序模块，最近邻加 2-opt，分日排程和顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
| [sports-health-tracker](projects/sports-health-tracker/) | 单文件运动健康追踪器，八个主界面，运动饮食记录、计划教练与篮球排球记分台 | 13 条数据断言 + 64/64 渲染冒烟全过，零第三方依赖 |
| [changzheng-faith-road](projects/changzheng-faith-road/) | 零依赖单文件 HTML 互动叙事游戏，450 关、6302 道史料情境选择题、2698 段剧情对白 | 9000 程 / 36000 选项，37 条结构断言全过 |

## 许可

仓库里的代码统一用 [MIT License](LICENSE)，可以自由学习、修改和再分发。每个项目自己的数据来源和第三方依赖写在各自的 README 里。
