# 项目分类

仓库里的项目统一放在 `projects/<分类>/<项目名>/` 下面，分类只有下面七种。不允许临时发明新分类，也不允许把项目直接放在 `projects/` 根下。

| 分类目录 | 收录什么 | 典型判断依据 |
| --- | --- | --- |
| [`web-app`](projects/web-app/) | 能直接在浏览器里跑的应用，含单文件 HTML 工具和 PWA | 有 `index.html` 或单文件 HTML，主要内容是界面与交互 |
| [`miniprogram`](projects/miniprogram/) | 微信小程序原生项目，含页面、分包与 Node 工具链 | 有 `app.json`、`project.config.json` 和 `pages/` |
| [`game`](projects/game/) | 互动叙事、小游戏、可视化玩法 | 有剧情、关卡、积分循环 |
| [`algorithm`](projects/algorithm/) | 算法与数据结构演示、路线优化、评分模型 | 核心是可测的函数与断言，输出数字指标 |
| [`course`](projects/course/) | 课程设计、实验报告配套代码 | 有课程名或实验编号 |
| [`tool`](projects/tool/) | 命令行脚本、数据处理小工具 | 有可执行入口，无界面或界面很轻 |
| [`data`](projects/data/) | 数据集整理、统计分析与可视化 | 主要产物是数据文件或图表 |

## 怎么判定

判定依据是交付物形态与入口类型，与项目规模无关。入口为单个 HTML 文件、使用者以点击操作完成交互的，归 `web-app` 或 `game`；入口为函数或命令、使用者通过调整参数获取指标的，归 `algorithm` 或 `tool`；交付物主要为数据文件与图表的，归 `data`；目录名可对应课程与实验编号的，归 `course`。同一项目同时符合两类时，以检索者预期进入的目录为准。路线排序模块服务于小程序，但交付物是可测的排序与评分函数，归 `algorithm`；单文件计分器的交付物为界面与打印排版，归 `web-app`。

无法判定时应向仓库维护者确认，不应归入相近的分类。

## 命名规则

项目名只用小写字母、数字和连字符，正则 `^[a-z0-9]+(-[a-z0-9]+)*$`。它同时是索引里的标识和提交信息里的路径，等于全仓库的唯一键，重名会让 `gen-index.sh` 和 `check-repo.mjs` 一起报错，所以不同分类下也不允许重名。入库前先确认：

```bash
find projects -maxdepth 2 -type d -name '<项目名>'
```

## 变更分类

新增或调整分类属于规范变更，单独提交一次 `chore(repo):`，不夹在项目提交里。移动已有项目用 `git mv`，一次一个，改完立刻更新所有引用它的相对路径。macOS 文件系统默认大小写不敏感，批量改名容易在远端生成重复条目或让别人的本地副本冲突，因此改名同样应逐个进行。

## 每个项目自带的 project.json

总库的 `projects/<分类>/<项目名>/` 只放一份 `project.json`，源码与测试在 `repo` 指向的独立仓库。根 README、分类 README 与导航页的索引由 `scripts/gen-index.sh` 从这份文件生成，不手写表格行。字段固定为：

```json
{
  "name": "music-score-counter",
  "category": "web-app",
  "summary": "一句话说明项目做什么",
  "result": "一句话写真实运行结果，带数字",
  "entry": "src/music-score-counter.html",
  "test": "node tests/test.js",
  "updated": "2026-12-11",
  "repo": "https://github.com/CQY007CQ/music-score-counter"
}
```

`category` 必须与所在分类目录一致，`repo` 必须是独立仓库地址且仓库名与目录名相同，`test` 记录独立仓库里的测试命令，`result` 里的数字必须与该仓库 README 的运行结果一致。
