# 晨的项目库

[![check](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml/badge.svg)](https://github.com/CQY007CQ/chen-project-hub/actions/workflows/check.yml)

> **班级归属**：本仓库是 [26130426 项目合集](https://github.com/CQY007CQ/26130426) 中陈乾源的项目库。班里每位同学各有自己的项目库仓库，彼此并列同级，合在一起由班级总库登记入口。本仓库在合集中的登记信息见 `members/CQY007CQ/member.json`。

陈乾源的个人开源项目目录。每个项目占一个独立 GitHub 仓库，本仓库只保存分类索引与元数据，不存放源码、测试或截图。

仓库中的多数项目以 AI 编程助手作为协作工具完成：初版由模型生成，随后逐轮修改、补充测试并修复问题，最终代码与结论经本人复核后才入库。各项目的源码、运行说明、数据来源与测试结果保存在各自的独立仓库中。

拆分前所有项目集中在本仓库，按统一模板整理：`src/` 存源码，`data/` 存数据，`tests/` 存测试，`docs/images/` 存截图，README 按七个章节编写。项目数量增加后改为一项目一仓库，模板保留在 `TEMPLATE/`，供新项目建库时复制。

## 仓库分层

在 26130426 项目合集的三层结构里，本仓库处于中间层：上层是班级总库 `26130426`，本仓库是陈乾源的项目库，下层是各项目的独立仓库。班级总库只记录本仓库的地址与项目数量，不复制这里的内容。

本仓库内部按三部分组织：`projects/` 存各项目的元数据与分类说明，`scripts/` 与 GitHub Actions 维护索引一致性，`TEMPLATE/` 提供独立仓库的初始结构。分类目录下各有一份 README，说明收录范围与现有项目；项目名链接到各自的独立仓库。

## 在线浏览

仓库根目录的 `index.html` 是作品集导航页，按分类列出全部项目，每张卡片提供在线运行、源码与说明三个入口。源码链接指向独立仓库，浏览器项目另附其 Pages 地址。启用本仓库的 GitHub Pages（Source 设为 `main` 分支根目录）后，访问 `https://cqy007cq.github.io/chen-project-hub/` 即可浏览。

该页面不引用任何外部资源，本地双击打开同样可用。卡片区块位于 `LANDING_PROJECTS` 标记之间，由 `gen-index.sh` 从各项目 `project.json` 生成，新增项目后执行脚本即可，无需手工编辑。在线运行链接指向各独立仓库的 Pages，需在对应仓库开启 Pages 后生效。

## 目录结构

```text
chen-project-hub/                  只存目录，不存项目代码
├─ README.md                       仓库说明 + 自动生成的分类索引
├─ index.html                      作品集导航页，GitHub Pages 入口
├─ CATEGORIES.md                   七个分类的收录标准与判定依据
├─ TEMPLATE/                       独立仓库的项目模板
│  ├─ README.md                    模板说明，逐节写明应放置的内容
│  ├─ PROJECT_CHECKLIST.md         提交前逐项核对的检查清单
│  ├─ package.json / project.json  依赖清单与索引元数据
│  └─ src/ data/ tests/ docs/      最小可运行示例与目录骨架
├─ projects/                       项目元数据，每个项目只留 project.json
│  ├─ web-app/ game/ algorithm/    有项目的分类，各附 README 与项目目录
│  ├─ miniprogram/                 同上
│  └─ course/ tool/ data/          空分类，只附 README
├─ scripts/new-project.sh          登记新项目，接受分类、项目名、仓库地址
├─ scripts/gen-index.sh            由 project.json 生成三处索引区块
├─ scripts/check-repo.mjs          元数据体检，含 repo 校验与密钥扫描
├─ .github/workflows/check.yml     CI，推送后执行脚本自测与索引检查
├─ .github/ISSUE_TEMPLATE/         Issue 表单，Bug 反馈与功能建议
└─ LICENSE                         MIT 许可
```

## 新增项目流程

每个项目的源码与测试保存在独立仓库，本仓库只做登记。先在 GitHub 建好独立仓库，再在仓库根目录执行 `bash scripts/new-project.sh <分类> <项目名> <仓库地址>`。脚本校验分类、命名与全仓库重名，然后创建 `projects/<分类>/<项目名>/project.json` 骨架，其中 `repo` 指向独立仓库。分类限定为 `web-app`、`miniprogram`、`game`、`algorithm`、`course`、`tool`、`data` 七种，判定标准见 `CATEGORIES.md`。

独立仓库从 `TEMPLATE/` 复制初始结构，按模板 README 的七个小节撰写说明：项目目标、环境命令、运行结果的具体数字与真实截图、数据与第三方代码来源。填完本仓库的 `project.json` 后执行 `bash scripts/gen-index.sh && node scripts/check-repo.mjs --only <项目名>`，索引与导航页随之更新。项目自身的测试由独立仓库的 CI 执行，本仓库不重复运行。

## 项目索引

根 README、七份分类 README 与导航页的项目表格均由脚本生成，数据源为各项目的 `project.json`。`bash scripts/gen-index.sh` 扫描 `projects/<分类>/<项目名>/`，校验 `category` 与目录一致、字段非空，按固定分类顺序重写标记区块；脚本幂等，连续执行两次结果一致。项目名链接到 `repo` 指向的独立仓库，浏览器项目的「打开应用」链接指向该独立仓库的 Pages 地址。多台机器并行添加项目时，若 rebase 在该区块产生冲突，应丢弃区块内容后重新生成，不应手工合并表格行。

## 仓库体检

`node scripts/check-repo.mjs` 遍历 `projects/` 下的项目目录，检查分类目录合法、命名正则、`project.json` 字段完整且与目录一致、`updated` 为 `YYYY-MM-DD`、`repo` 指向 `https://github.com/<owner>/<项目名>`、项目目录里没有混入源码或截图，并扫描元数据中的密钥与凭据模式。项目源码的检查与测试已移至各独立仓库的 CI，本仓库不再重复。`--only <项目名>` 限定单个目录，存在不合规项时退出码为 1。

根索引、七份分类索引与导航页是否与元数据同步也在检查范围内：脚本先备份、运行一次生成逻辑比对、再还原，过期即判不通过。GitHub Actions 在每次推送与 PR 时执行脚本自测、结构检查与索引幂等检查，合并前即可看到结果。

`bash scripts/self-test.sh` 验证 `new-project.sh` 的参数校验与元数据生成、`check-repo.mjs` 对合规与不合规项目的判定、`gen-index.sh` 的幂等性。自测会临时创建 `projects/tool/zz-selftest-<pid>/` 并在结束后删除，不改动已登记项目。

## 已有项目

下表由 `scripts/gen-index.sh` 依据各项目的 `project.json` 生成，按分类分组，区块内容不应手工修改。新增或修改项目后执行一次脚本即可更新。

<!-- BEGIN:PROJECT_INDEX -->
### web-app · 网页应用

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [music-score-counter](https://github.com/CQY007CQ/music-score-counter) | 单文件音乐比赛计分器，音协均分与去极值综合均分，生成可复制可打印的统计表 | 五组样例数据出五行成绩表，18 条逻辑断言与 45 项场景检查全过，390 视口八列零横向溢出 |
| [sports-health-tracker](https://github.com/CQY007CQ/sports-health-tracker) | 单文件运动健康追踪器，运动饮食记录、计划教练与篮球排球记分台共八个主界面 | 13 条数据断言与 64/64 渲染冒烟全过，零第三方依赖 |
| [super-schedule](https://github.com/CQY007CQ/super-schedule) | 纯前端课程表 PWA，周/日课表、PDF 与 OCR 解析导入、本地存储与离线安装 | 结构检查 18/18、PDF 导入回归 51/51、浏览器冒烟 17/17、OCR 画布 10/10 字符、扫描件 PDF 解析 9/10 门课 |

### miniprogram · 微信小程序

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-guide-mini](https://github.com/CQY007CQ/travel-guide-mini) | 微信原生小程序旅行攻略生成器，主包五个分包，端上行程排序、分日排程与顺路度评分 | allcheck 3164 项断言通过、61 个回归步骤，372 城数据健康，主包 598 KB gzip、五个分包均在 2 MB 内 |

### game · 互动游戏

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [changzheng-faith-road](https://github.com/CQY007CQ/changzheng-faith-road) | 零依赖单文件 HTML 互动叙事游戏，450 关史料情境选择与剧情对白 | 450 关 / 9000 程 / 450 张引文卡 / 368 个篇目；42 条结构断言与 2252 项界面回归全过 |

### algorithm · 算法演示

| 项目 | 说明 | 运行结果 |
| --- | --- | --- |
| [travel-route-core](https://github.com/CQY007CQ/travel-route-core) | 旅行攻略小程序的路线排序模块，最近邻贪心加 2-opt、带权分日排程与顺路度评分 | 17 个景点，134.3 km 优化到 101.1 km，33 条断言全过 |
<!-- END:PROJECT_INDEX -->

## 体积与许可

本仓库只保存元数据与索引，体积可以忽略。各项目的源码、截图与第三方运行时随其独立仓库分发，单文件体积与许可要求在项目 README 中说明。

`course`、`tool`、`data` 三个分类目前尚无项目，目录中附有分类说明，写明收录范围与首个项目的创建方式。`gen-index.sh` 会跳过空分类，不在索引中生成空标题。

本仓库与全部项目均以 [MIT License](LICENSE) 发布；第三方库的许可证在各项目 README 中单独说明，不并入 MIT 许可。
