# 晨的项目库

[![check](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml/badge.svg)](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml)

陈乾源的个人开源项目仓库，收录课程作业、实验室项目与可复现的算法演示。仓库维护一套项目模板，新项目依模板整理后入库，使每个项目都具备可独立阅读的说明、可复现的运行步骤与可核对的指标数据。

仓库中的多数项目以 AI 编程助手作为协作工具完成：初版由模型生成，随后逐轮修改、补充测试并修复问题，最终代码与结论经本人复核后才入库。各项目的 README 记录了具体实现、数据来源与第三方许可证，测试脚本可用于复核文中的数字。

仓库最初用于实验室的项目分享。实验室要求各项目公开源码、说明运行环境与结果、标注数据来源，因此相关文件的位置被固定为统一约定：`src/` 存放源码，`data/` 存放数据，`tests/` 存放测试，`docs/images/` 存放运行截图，README 按七个小节撰写。课程设计、实验与工具类项目沿用同一结构，无需为每个项目重新设计目录。

## 仓库分层

仓库分为三层：`TEMPLATE/` 提供新项目的初始结构，`projects/` 按六类存放已入库的项目，`scripts/` 与 GitHub Actions 负责维护规范一致性。各分类目录下均附一份 README，说明该分类的收录范围、现有项目与技术要点，可作为阅读入口。

## 在线浏览

仓库根目录的 `index.html` 是作品集导航页，按分类列出五个项目，每张卡片提供在线运行、源码目录与 README 三个入口。启用 GitHub Pages（Source 设为 `main` 分支根目录）后，访问 `https://cqy007cq.github.io/chen-project-hub/` 即可浏览，页面内的应用链接会直接运行仓库中的单文件实现。

该页面不引用任何外部资源，本地双击打开同样可用，区别在于 `file://` 协议下 Service Worker 无法注册，`super-schedule` 的离线能力不生效，其余功能正常。卡片区块位于 `LANDING_PROJECTS` 标记之间，由 `gen-index.sh` 从各项目 `project.json` 生成，新增项目后执行脚本即可，无需手工编辑。

## 目录结构

```text
chen-project-hub/
├─ TEMPLATE/                     项目模板，新增项目时复制
│  ├─ README.md                  模板说明，逐节写明应放置的内容
│  ├─ PROJECT_CHECKLIST.md       提交前逐项核对的检查清单
│  ├─ package.json               示例依赖清单，创建时替换为项目名
│  ├─ project.json               索引元数据，七个字段，创建时生成骨架
│  ├─ src/main.js                最小可运行示例
│  ├─ data/sample.json           示例数据
│  ├─ tests/test.js              示例测试，5 条断言
│  └─ docs/images/               运行截图目录
├─ projects/                     已入库项目，按六类分目录，各分类附 README.md
│  ├─ web-app/                   浏览器应用与 PWA
│  ├─ game/                      互动叙事与小游戏
│  ├─ algorithm/                 算法演示与评分模型
│  ├─ course/                    课程设计与实验代码
│  ├─ tool/                      命令行脚本与轻界面工具
│  └─ data/                      数据集整理与可视化
├─ index.html                    作品集导航页，GitHub Pages 的入口
├─ CATEGORIES.md                 七个分类的收录标准与判定依据
├─ scripts/new-project.sh        按分类创建项目目录，接受两个参数
├─ scripts/gen-index.sh          由各项目 project.json 生成索引区块
├─ scripts/check-repo.mjs        仓库结构检查，含元数据校验与敏感信息扫描
├─ .github/workflows/check.yml   CI，推送后执行检查与全部测试
├─ .github/ISSUE_TEMPLATE/       Issue 表单，Bug 反馈与功能建议
└─ LICENSE                       MIT 许可
```

## 新增项目流程

在仓库根目录执行 `bash scripts/new-project.sh <分类> <项目名>`。脚本校验分类枚举与命名正则、检查全仓库是否存在同名目录，随后将 `TEMPLATE/` 复制为 `projects/<分类>/<项目名>/`，替换 `package.json` 中的占位名并生成 `project.json` 骨架。分类限定为 `web-app`、`miniprogram`、`game`、`algorithm`、`course`、`tool`、`data` 七种，判定标准见 `CATEGORIES.md`。模板包含一个可运行的最小示例，创建后先执行 `npm test`，5 条断言通过即可确认 Node 环境正常，再将 `src/` 与 `tests/` 中的示例替换为项目代码。

随后按模板 README 的七个小节撰写内容：说明项目目标，列出环境与真实运行命令，给出运行结果的具体数字与至少一张真实截图，标注数据及第三方代码的来源。完成后执行 `node scripts/check-repo.mjs --only <项目名> --run`，该命令检查必备文件与 README 小节、核验截图路径是否存在、扫描密钥与明文密码，并运行项目自身的测试。

## 项目索引

根 README 与七份分类 README 的项目表格均由脚本生成，数据源为各项目的 `project.json`。`bash scripts/gen-index.sh` 扫描 `projects/<分类>/<项目名>/`，校验 `category` 与目录一致、七个字段非空，按固定分类顺序重写标记区块；脚本幂等，连续执行两次结果一致。多台机器并行添加项目时，若 rebase 在该区块产生冲突，应丢弃区块内容后重新生成，不应手工合并表格行。

## 仓库体检

`node scripts/check-repo.mjs` 遍历 `projects/` 下全部项目，检查分类目录、命名正则、`project.json` 的七个字段与 `category` 一致性、`updated` 是否为 `YYYY-MM-DD`、README 七个二级小节是否齐全、截图与相对链接的有效性、`package.json` 的 `name` 与目录名是否一致及其 test 脚本、密钥与明文密码模式、单文件体积，输出逐项统计与不合规条目。附加 `--run` 参数会执行各项目的 `npm test`；`miniprogram` 分类例外，只校验 `app.js` 的语法、`app.json` 与 `project.config.json` 的 JSON 合法性以及 `allcheck.sh` 的 shell 语法，因为小程序的全量回归依赖真实第三方 Key，并会比对被脱敏替换过的文档。`--only <项目名>` 限定单个项目。存在不合规项时退出码为 1，可直接接入 CI。

根索引、七份分类索引与导航页是否与元数据同步也在检查范围内：脚本先备份、运行一次生成逻辑比对、再还原，过期即判不通过。

同一套检查在 GitHub Actions 中执行：`.github/workflows/check.yml` 在每次推送与 PR 时运行结构检查与全部测试，合并前即可看到未通过的项目。

三个工具脚本配有自测，执行 `bash scripts/self-test.sh` 可验证 `new-project.sh` 的参数校验与生成结果、`check-repo.mjs` 对合规与不合规项目的判定、`gen-index.sh` 连续执行两次结果一致。自测会临时创建 `projects/tool/zz-selftest-<pid>/` 并在结束后删除，不改动已入库项目。该步骤在 CI 中位于结构检查之前，脚本改动导致的问题会先被报告。

## 已有项目

下表由 `scripts/gen-index.sh` 依据各项目的 `project.json` 生成，按分类分组，区块内容不应手工修改。新增或修改项目后执行一次脚本即可更新。

<!-- BEGIN:PROJECT_INDEX -->
### web-app · 网页应用

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [music-score-counter](projects/web-app/music-score-counter/) | 单文件音乐比赛计分器，音协均分与去极值综合均分，生成可复制可打印的统计表 | 五组样例数据出五行成绩表，18 条断言全过，390 视口八列零横向溢出 |
| [sports-health-tracker](projects/web-app/sports-health-tracker/) | 单文件运动健康追踪器，运动饮食记录、计划教练与篮球排球记分台共八个主界面 | 13 条数据断言与 64/64 渲染冒烟全过，零第三方依赖 |
| [super-schedule](projects/web-app/super-schedule/) | 纯前端课程表 PWA，周/日课表、PDF 与 OCR 解析导入、本地存储与离线安装 | 结构检查 18/18、PDF 导入回归 51/51、浏览器冒烟 17/17、OCR 画布 10/10 字符、扫描件 PDF 解析 9/10 门课 |

### miniprogram · 微信小程序

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-guide-mini](projects/miniprogram/travel-guide-mini/) | 微信原生小程序旅行攻略生成器，主包五个分包，端上行程排序、分日排程与顺路度评分 | allcheck 3164 项断言通过、61 个回归步骤，372 城数据健康，主包 598 KB gzip、五个分包均在 2 MB 内 |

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

被 git 跟踪的文件合计 52 MB，占比最大的两项是 `super-schedule` 的 OCR 语言包 19 MB 与 `changzheng-faith-road` 的单文件 HTML 12 MB。两者均低于 GitHub 单文件 100 MB 的上限，因此随仓库提交；`check-repo.mjs` 在单文件超过 20 MB 时提示、超过 95 MB 时判定不通过，避免推送后才发现被拒。后续引入同类第三方运行时，应先评估体积，再决定随仓库提交或改为首次运行时下载。

`course`、`tool`、`data` 三个分类目前尚无项目，目录中附有分类说明，写明收录范围与首个项目的创建方式。`gen-index.sh` 会跳过空分类，不在索引中生成空标题。

仓库根目录的 [MIT License](LICENSE) 覆盖全部项目，各项目 README 的「数据与开源许可」小节重申该许可；第三方库的许可证在各项目 README 中单独说明，不并入仓库的 MIT 许可。
