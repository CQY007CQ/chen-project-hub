# 晨的项目库

[![check](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml/badge.svg)](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml)

陈乾源的个人开源项目仓库，放课程作业、实验室项目和可复现的算法演示。仓库同时维护一份项目模板，新项目按模板整理后再放进来，保证别人拿到目录就能看懂、跑起来、验证结果。

这个项目库最初是给实验室分享准备的。实验室要求每个项目都要有可公开的源码、完整说明、环境配置、运行结果和数据来源，所以我做了一份固定目录，把这几样东西的位置定死。以后不管是课程设计还是自己写的小工具，都按这个结构整理，省得每次重新想该写什么。

## 怎么逛这个仓库

仓库分三层：`TEMPLATE/` 是新项目的起点，`projects/` 按六类存放已经整理好的项目，`scripts/` 和 CI 负责把规范守住。想找项目直接进 `projects/` 下任意一个分类目录，每个分类都有一份自己的 README，写清这一类收什么、现在有哪几个项目、点进去各是什么，不用先回到首页再翻。

## 目录结构

```text
chen-project-hub/
├─ TEMPLATE/                     可复制的项目模板，新项目从这里开始
│  ├─ README.md                  模板说明，写清每部分该放什么
│  ├─ PROJECT_CHECKLIST.md       提交前逐项核对的清单
│  ├─ package.json               示例依赖文件，创建时自动换成项目名
│  ├─ project.json               索引元数据，七个字段，创建时生成骨架
│  ├─ src/main.js                能跑的最小示例
│  ├─ data/sample.json           示例数据
│  ├─ tests/test.js              示例测试，5 条断言
│  └─ docs/images/               运行截图
├─ projects/                     已整理好的项目，按六类分目录，每类各带一份 README.md
│  ├─ web-app/                   浏览器里直接跑的应用
│  ├─ game/                      互动叙事与小游戏
│  ├─ algorithm/                 算法演示与评分模型
│  ├─ course/                    课程设计与实验配套代码
│  ├─ tool/                      命令行脚本与轻界面工具
│  └─ data/                      数据集整理与可视化
├─ CATEGORIES.md                 六个分类的准入标准与判定依据
├─ scripts/new-project.sh        按分类一键创建项目目录，两参数
├─ scripts/gen-index.sh          从各项目 project.json 生成根索引区块
├─ scripts/check-repo.mjs        仓库体检，检查目录规范、project.json 与敏感信息
├─ .github/workflows/check.yml   CI，推送后自动跑检查与全部测试
└─ LICENSE                       MIT 许可
```

## 如何新增一个项目

先在项目根目录运行 `bash scripts/new-project.sh <分类> <项目名>`，脚本会校验分类和项目名、确认全仓库没有同名目录，再把 `TEMPLATE/` 复制成 `projects/<分类>/<项目名>/`，把 `package.json` 里的占位名换成真实项目名，并生成一份 `project.json` 骨架。分类只有 `web-app`、`game`、`algorithm`、`course`、`tool`、`data` 六种，判定依据写在 `CATEGORIES.md` 里。模板里带了一个能跑的最小示例，创建完先进目录执行 `npm test` 确认环境正常，看到 5 条断言通过说明 Node 没问题，再把 `src/` 和 `tests/` 换成自己的内容。

然后按模板的 README 把七个章节填完：说明项目做什么，写清环境和真实运行命令，把运行结果的具体数字和至少一张真实截图放进来，写清数据和第三方代码的来源。填完跑 `node scripts/check-repo.mjs --only 项目名 --run`，它会检查必备文件和 README 小节、核对 README 里的截图路径是否真实存在、扫描密钥和明文密码，再执行项目的测试命令。

## 项目索引

根 README 的项目表格不手写，来源是每个项目目录里的 `project.json`。跑 `bash scripts/gen-index.sh` 会扫描 `projects/<分类>/<项目名>/`，校验分类与目录一致、字段不为空，然后按固定分类顺序重写下面那个标记区块。两台机器同时加不同项目时，rebase 遇到这块冲突直接整段丢掉再重新生成，不要手工合并表格行。

## 仓库体检

`node scripts/check-repo.mjs` 会遍历 `projects/` 下所有项目，输出每个项目的源码、测试、截图数量和不符合规范的地方。加 `--run` 会把每个项目的 `npm test` 也跑一遍，加 `--only 项目名` 只检查一个。有问题时退出码为 1，可以直接接进 CI。

同一个检查也在 GitHub Actions 里跑：`.github/workflows/check.yml` 在每次推送和 PR 时执行结构检查和全部测试，所以合并前就能看到哪个项目没通过。

三个工具脚本本身也有自测，跑 `bash scripts/self-test.sh` 会验证 `new-project.sh` 的参数校验和生成结果、`check-repo.mjs` 对合格与不合格项目的判定、`gen-index.sh` 连续执行两次结果一致。自测会临时建一个 `projects/tool/zz-selftest-<pid>/` 再删掉，不改动已入库项目。CI 里这一步放在结构检查之前，脚本改坏了会先报出来。

## 已有项目

下面这张表由 `scripts/gen-index.sh` 从每个项目的 `project.json` 生成，按分类分组，不要手改区块里的内容。新增或修改项目后跑一次脚本即可。

<!-- BEGIN:PROJECT_INDEX -->
### web-app · 网页应用

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [music-score-counter](projects/web-app/music-score-counter/) | 单文件音乐比赛计分器，音协均分与去极值综合均分，生成可复制可打印的统计表 | 五组样例数据出五行成绩表，18 条断言全过，390 视口八列零横向溢出 |
| [sports-health-tracker](projects/web-app/sports-health-tracker/) | 单文件运动健康追踪器，运动饮食记录、计划教练与篮球排球记分台共八个主界面 | 13 条数据断言与 64/64 渲染冒烟全过，零第三方依赖 |
| [super-schedule](projects/web-app/super-schedule/) | 纯前端课程表 PWA，周/日课表、PDF 与 OCR 解析导入、本地存储与离线安装 | 结构检查 18/18、PDF 导入回归 51/51、浏览器冒烟 17/17、OCR 画布 10/10 字符、扫描件 PDF 解析 9/10 门课 |

### game · 互动游戏

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [changzheng-faith-road](projects/game/changzheng-faith-road/) | 零依赖单文件 HTML 互动叙事游戏，450 关史料情境选择与剧情对白 | 450 关 / 9000 程 / 450 张引文卡 / 368 个篇目；42 条结构断言与 2252 项界面回归全过 |

### algorithm · 算法演示

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](projects/algorithm/travel-route-core/) | 旅行攻略小程序的路线排序模块，最近邻贪心加 2-opt、带权分日排程与顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
<!-- END:PROJECT_INDEX -->

## 体积与许可

仓库目前跟踪的文件合计 52 MB，其中两块占大头：`super-schedule` 的 OCR 语言包 19 MB，`changzheng-faith-road` 的单文件 HTML 12 MB。两个文件都低于 GitHub 单文件 100 MB 的硬限制，所以直接入库；`check-repo.mjs` 会在单文件超过 20 MB 时提醒、超过 95 MB 时直接判不通过，避免推送后才发现被拒。以后再加这类第三方运行时，先看体积再决定是入库还是改成首次运行下载。

三个分类 `course`、`tool`、`data` 目前还没有项目，目录里各有一份分类说明，写清这一类收什么、第一个项目该怎么建，等真有项目放进去就行。`gen-index.sh` 会跳过空分类，不会在索引里留空标题。

许可方面，仓库根目录一份 [MIT License](LICENSE) 覆盖所有项目，各项目 README 的「数据与开源许可」小节会写明这一点；第三方库的许可证在自己的 README 里单独说明，不并进仓库的 MIT。
