# 晨的项目库

[![check](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml/badge.svg)](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml)

陈乾源的个人开源项目仓库，放课程作业、实验室项目和可复现的算法演示。仓库同时维护一份项目模板，新项目按模板整理后再放进来，保证别人拿到目录就能看懂、跑起来、验证结果。

仓库最初是为实验室分享整理的。实验室要求每个项目都能公开源码、写清环境与运行结果、交代数据来源，所以我把这几处位置固定下来，做成一份可复制的目录约定：`src/` 放源码，`data/` 放数据，`tests/` 放测试，`docs/images/` 放截图，README 按七个小节写。课程设计、实验和小工具都照这个填，不用每次重想结构。

## 怎么逛这个仓库

仓库分三层：`TEMPLATE/` 是新项目的起点，`projects/` 按六类存放整理好的项目，`scripts/` 和 CI 守住规范。找项目直接进 `projects/` 下任一分类目录，每类自带一份 README，写明收录范围、现有项目和技术要点。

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

在仓库根目录运行 `bash scripts/new-project.sh <分类> <项目名>`，脚本校验分类枚举和命名正则、查全仓库有无同名目录，然后把 `TEMPLATE/` 复制成 `projects/<分类>/<项目名>/`，替换 `package.json` 里的占位名，生成 `project.json` 骨架。分类只有 `web-app`、`game`、`algorithm`、`course`、`tool`、`data` 六种，标准写在 `CATEGORIES.md`。模板自带一个能跑的最小示例，建完先 `npm test`，5 条断言通过说明 Node 环境没问题，再把 `src/` 和 `tests/` 换成真内容。

然后按模板的 README 把七个章节填完：说明项目做什么，写清环境和真实运行命令，把运行结果的具体数字和至少一张真实截图放进来，写清数据和第三方代码的来源。填完跑 `node scripts/check-repo.mjs --only 项目名 --run`，它会检查必备文件和 README 小节、核对 README 里的截图路径是否真实存在、扫描密钥和明文密码，再执行项目的测试命令。

## 项目索引

根 README 和六份分类 README 的项目表格都由脚本生成，数据源是各项目目录里的 `project.json`。`bash scripts/gen-index.sh` 扫描 `projects/<分类>/<项目名>/`，校验 `category` 与目录一致、七个字段非空，再按固定分类顺序重写标记区块；脚本幂等，连跑两次结果相同。两台机器同时加项目，rebase 撞到这块冲突就整段丢掉重新生成，别手工合并表格行。

## 仓库体检

`node scripts/check-repo.mjs` 遍历 `projects/` 下所有项目，检查分类目录、命名正则、`project.json` 字段与目录一致性、README 小节、截图与相对链接是否落地、`package.json` 的 test 脚本、密钥与明文密码模式、单文件体积，跑完输出每项统计和不符项。加 `--run` 顺带执行各项目的 `npm test`，加 `--only 项目名` 只查一个。有问题退出码为 1，可直接接 CI。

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

被 git 跟踪的文件合计 52 MB，两块占大头：`super-schedule` 的 OCR 语言包 19 MB，`changzheng-faith-road` 的单文件 HTML 12 MB。两者都低于 GitHub 单文件 100 MB 硬限制，所以直接入库；`check-repo.mjs` 在单文件超 20 MB 时提醒、超 95 MB 判不通过，避免推送后才发现被拒。以后加同类第三方运行时，先看体积再决定入库还是改成首次运行下载。

三个分类 `course`、`tool`、`data` 目前还没有项目，目录里各有一份分类说明，写清这一类收什么、第一个项目该怎么建，等真有项目放进去就行。`gen-index.sh` 会跳过空分类，不会在索引里留空标题。

许可方面，仓库根目录一份 [MIT License](LICENSE) 覆盖所有项目，各项目 README 的「数据与开源许可」小节会写明这一点；第三方库的许可证在自己的 README 里单独说明，不并进仓库的 MIT。
