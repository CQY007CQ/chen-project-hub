# 晨的课表

一个纯前端的课程表 PWA，把周课表、日课表、学期周次、PDF 课表导入和本地存储放进一套不需要服务器的静态页面里。打开网页就能用，可添加到手机桌面离线打开，课程数据只存在浏览器本地。仓库里附了零依赖的结构检查、浏览器冒烟脚本和真实运行截图，照命令敲就能复现结果。

## 项目信息

这是陈乾源的个人项目，没有小组成员，界面、解析逻辑、测试和截图都由本人完成。所属方向是前端应用，具体是移动端优先的日程与课表工具，当前状态为持续维护，收录的是 v41 版本。

项目起点很实际：学校教务和企业微信导出的课表只能看不能改，换周、单双周、教室变更都得自己记。所以做的第一件事是把课表变成可编辑的本地数据，第二件事是把导入做顺，让 PDF 里的课程名、周次、教室、教师能被自动拆出来，不用一门门手敲。整个过程从早期的静态截图复刻，迭代到带解析器、带离线缓存、带主题和背景的完整应用，一共 41 个发布版本。收录进这个项目库时做了两处整理：把作者本人的真实课表换成虚构的示例课程，把线上托管用的分享码从资源地址里去掉，其余代码保持线上版本原样。

## 功能与创新点

应用的主线是三块：看课表、导课表、管课表。看的部分有周视图和日视图两套版式，周视图按节次铺网格，同一时段的课自动并排，不在当前周的课置灰并标注「非本周」，日视图按时间轴列出当天的课与空档。导的部分支持学校导出的 PDF 课表，先解析成预览列表让人逐条核对、就地改错，确认后再写入；没有 PDF 时可以粘贴文字，按「周三 1-2 课程名 1-16周 教室 教师」的格式批量解析。管的部分包括手动加课、编辑、删除、清空、载入示例，以及学期设置（学年学期名、第一周周一日期、当前周手动覆盖），周次由起始日期推算，跨学期换周不用改代码。

| 核心能力 | 实现位置 | 说明 |
| --- | --- | --- |
| 周课表渲染 | `src/app.js` 的 `renderWeek` | 按节次高度铺网格，同段课程并排分组，非本周课程置灰 |
| 日课表渲染 | `src/app.js` 的 `renderDay` | 时间轴列当天课程与空档，支持全屏 |
| PDF 课表解析 | `src/app.js` 的解析模块 + `src/vendor/pdf.min.js` | 提取文本层后按行聚类，识别课程名、周次区间、教室号、教师 |
| 扫描件 OCR 兜底 | `src/vendor/ocr/`（Tesseract） | 没有文本层的 PDF 或图片走中文 OCR，按需加载 19 MB 语言包 |
| 文字批量导入 | `src/app.js` 的文本解析分支 | 一行一门课，空格、制表符、逗号都能当分隔符 |
| 周次与单双周 | `src/app.js` 的周次解析与 `weekDate` | 支持 `1-16`、`1-8,10-16`、`1-16单周` 等写法，越界周次自动收敛 |
| 本地存储 | `src/app.js` 的 `loadState` / `saveState` | 全部状态存 localStorage，键名 `super-schedule-v1`，读写失败会向调用方返回结果 |
| 离线与更新 | `src/sw.js` | 外壳资源缓存优先，导航走 network-first，版本号变化时换新缓存 |

技术上有几处明确的取舍。整个应用不做构建，源码就是浏览器直接执行的文件，改完刷新即生效，代价是没有模块打包，多文件靠 `<script>` 顺序加载。解析器不依赖外部服务，PDF 文本层用 pdf.js 的本地副本，扫描件用 Tesseract WASM，两条路径都离线可用，代价是首次 OCR 要下载约 19 MB 的中文字库，所以做成按需触发而不是启动预载。课程数据的存储放在 localStorage 而不是 IndexedDB，因为课表体量只有几十条，键值读写更快也更好调试，代价是背景照片这类大对象要自己压缩后再存，超配额时得回滚。测试分成两层：结构层用 Node 内置模块直接读源码做断言，不装任何依赖；渲染层用 Playwright 起真实浏览器，按用户路径点按钮、载入示例、切视图，把白屏和选择器失效这类问题挡在提交前。

配色和主题是另一个细节。9 套课程色板按课程名做语义分配，同名课程跨周次保持同色，遇到色位冲突时按占用情况重排；3 套界面主题（默认、蓝色、暖色）只改 CSS 变量，不动布局。背景照片导入后先压缩成 JPEG 再存本地，并自动叠一层浅色遮罩保证文字可读。

教室号的兜底有一条容易越界的规则。课表里有些格只印校区名（像「体育馆」）而把房间号排在表格最右侧独立列，所以解析器在找不到房号时会在本格纵向范围内再找一次。这个「本格」必须严格按列宽的一半来切：早先按 0.9 倍列宽圈范围，列宽 72pt 时把紧邻的右列也圈了进来，「体育馆」那格就吸到了隔壁星期四的 A101，教室变成了「体育馆 A101」。现在半宽取 0.5 倍，同列文字以列心为中心，半列宽足够容纳而不会跨列。回归里除了断言教室「包含」预期房号，还额外钉了一条「不能多出邻列的房号」，把这类串行挡住。

## 目录结构

```text
super-schedule/
├─ src/
│  ├─ index.html                 页面结构、资源地址生成与版本自检
│  ├─ app.js                     全部交互逻辑：渲染、解析、存储、加课、主题
│  ├─ styles.css                 版式与主题变量
│  ├─ sw.js                      Service Worker，外壳缓存与版本切换
│  ├─ manifest.json              PWA 清单，图标与启动路径
│  ├─ version.json               版本自检文件，供页面比对缓存新旧
│  ├─ icon-192.png               桌面图标
│  ├─ icon-512.png               高清图标，兼作 maskable
│  ├─ apple-touch-icon.png       iOS 添加到桌面图标
│  └─ vendor/
│     ├─ pdf.min.js              pdf.js 主库
│     ├─ pdf.worker.min.js       PDF 解析 worker
│     ├─ pdf.worker.bundle.js    worker 打包副本
│     ├─ cmaps/                  5 个中文字体映射文件
│     ├─ ocr/                    Tesseract 主库、worker、WASM 核心与中文语言包
│     ├─ SOURCES.md              第三方库的版本、来源与许可证清单
│     └─ LICENSE-APACHE-2.0.txt  Apache 2.0 许可证全文，覆盖上面四个库
├─ data/
│  └─ README.md                  数据说明，本项目不附带课表数据集
├─ tests/
│  ├─ test.js                    结构与合规检查，18 条断言，零第三方依赖
│  ├─ test-pdf-import.js         PDF 导入回归，51 条断言，直接用 src/vendor 里的 pdf.js
│  ├─ make-sample-pdf.py        生成矢量课表 PDF 固件的脚本，只用标准库
│  ├─ make-scan-pdf.js          生成扫描件（纯像素、无文本层）课表 PDF 的脚本
│  ├─ test-ocr-pdf.js           扫描件整链路回归：上传 -> OCR -> 解析成课程
│  ├─ fixtures/
│  │  ├─ sample-schedule.pdf     矢量样本，10 门虚构课程，有文本层
│  │  └─ sample-schedule-scan.pdf  扫描件样本，同一张表但只有像素
│  ├─ serve.js                   静态服务器，托管 src/ 供预览
│  ├─ smoke-browser.js           浏览器冒烟 17 项，同时负责生成截图
│  └─ smoke-ocr.js               OCR 兜底冒烟：画布出字交给 Tesseract 识别
├─ docs/images/
│  ├─ first-run-empty.png        首次打开的空状态
│  ├─ week-view.png              周课表
│  ├─ day-view.png               日课表
│  ├─ add-course.png             加课弹层
│  ├─ settings.png               设置页
│  └─ pdf-import.png             PDF 解析后的预览列表
├─ package.json                  依赖与脚本入口
├─ project.json                  仓库索引元数据
└─ README.md
```

## 环境与运行

需要 Node.js 18 或更高版本，系统不限，macOS、Linux、Windows 的命令一致。只用浏览器看课表的话不需要装任何东西，起一个静态服务器就能用，因为 Service Worker 不允许在 `file://` 协议下注册，直接双击 `index.html` 会失去离线能力，其余功能正常。所有命令都在项目根目录执行，路径由脚本自己解析，clone 下来不用改。

```bash
node --version                 # 需要 >= 18，测试时用的是 v22.23.4
cd projects/web-app/super-schedule

# 起静态服务器预览，浏览器打开 http://127.0.0.1:8123/
node tests/serve.js

# 结构与合规检查 18 条 + PDF 导入回归 51 条，都不需要安装依赖
npm test

# 只跑其中一层
npm run test:static
npm run test:pdf

# 浏览器冒烟（首次需要装依赖和浏览器）
npm install
npx playwright install chromium
npm run test:browser

# OCR 兜底链路（同样需要浏览器，跑一次 1 秒内）
npm run test:ocr

# 扫描件 PDF 的整条导入链路（要跑 OCR 与表格重建，约 2 秒，不进 CI）
npm run test:ocr-pdf

# 需要重做扫描件样本时
npm run make:scan-pdf

# 重新生成 docs/images/ 里的截图
npm run shots
```

浏览器冒烟脚本默认用 Playwright 自带的 Chromium。`npx playwright install chromium` 要下载一百多 MB，网络受限时会长时间没有进度，这时把 `CHROMIUM_PATH` 指向本机已有的 Chromium 可执行文件即可跳过下载，脚本会直接用它启动；既没装浏览器也没设这个变量时，脚本会打印提示并返回退出码 2，不会误报成测试失败。本机 Playwright 缓存里已经有 Chromium 时，用下面这条命令自动找到它。

```bash
# 使用本机 Playwright 缓存中的 Chromium（无需下载）
CHROMIUM_PATH="$(ls -d ~/Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/*.app/Contents/MacOS/* 2>/dev/null | head -1)" npm run test:browser
```

有系统 Chrome 的话也可以直接指向它。

```bash
CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:browser
```

数据随源码提供，不需要申请接口或配置密钥。项目不读取任何环境变量，也不访问外部网络：解析用的 pdf.js 和 OCR 运行时都是 `src/vendor/` 里的本地副本，版本自检请求的是同目录的 `version.json`。

## 运行结果

结构检查 18 条断言全部通过，覆盖文件完整性、三个文件的 JS 语法、版本号一致性、Service Worker 缓存清单、第三方资源体积、节次与配色等常量规模，以及分享码、真实课程、教师姓名、凭证等红线扫描。PDF 导入回归 51 条断言全部通过，用一份自制样本 PDF 走完解析、周次换算和节次识别的边界写法，样本能解析出 10 门课。浏览器冒烟在同一份代码上跑 17 项，从空状态开始，加载示例课表、切周视图与日视图、开加课弹层、刷新验证数据仍在，最后把仓库里的样本 PDF 真实上传一遍，等预览列表出现 10 行再收尾，全部通过，控制台没有报错也没有 404 资源。

| 输入 | 输出 | 指标 |
| --- | --- | --- |
| `npm test` | 结构检查 | 18 / 18 通过 |
| `node tests/test-pdf-import.js` | PDF 导入回归 | 51 / 51 通过，样本解析出 10 门课 |
| `npm run test:browser` | 浏览器冒烟 | 17 / 17 通过，零 JS 报错、零 404 |
| 上传 `tests/fixtures/sample-schedule.pdf` | 解析预览 | 10 行待确认记录，字段可直接改 |
| `npm run test:ocr` | OCR 兜底链路 | 10 / 10 字符命中，合计约 0.6 秒（实测 570–586 ms） |
| `npm run test:ocr-pdf` | 扫描件整链路 | 样本无文本层，解析出 9 / 10 门课，课程名命中 8 / 9，约 2 秒 |
| 载入示例课表 | 周视图渲染 | 18 门课，覆盖 5 个星期，2 门非本周课置灰 |
| 点周三日期 | 日视图渲染 | 当天 4 门课，按 1-2、3-4、5-6、7-8 节排开 |
| 刷新页面 | 本地存储恢复 | 18 门课与视图状态全部保留 |

| 源码规模 | 数值 | 来源 |
| --- | --- | --- |
| `src/app.js` | 2619 行 / 123109 字节 | `wc -l`、`wc -c` |
| `src/index.html` | 460 行 / 23809 字节 | 同上 |
| `src/styles.css` | 559 行 / 29533 字节 | 同上 |
| `src/sw.js` | 135 行 / 4712 字节 | 同上 |
| 节次表 | 12 节，08:00–22:30 | `src/app.js` 的 `PERIODS` |
| 课程配色 | 9 套 | `src/app.js` 的 `COLORS` |
| 界面主题 | 3 套 | `src/app.js` 的 `THEMES` |
| 默认总周数 | 20 周 | `src/app.js` 的 `DEFAULT_STATE` |
| 第三方资源 | 35 MB，16 个文件 | `src/vendor/` |
| 许可证文本 | 1 份 Apache-2.0 全文 | `src/vendor/LICENSE-APACHE-2.0.txt` |

第一次打开是空状态，没有任何预填课程，提示导入 PDF 或点右上角加课。截图里的课程是代码内置的示例课表，课程名、教师、教室都是虚构的。

![首次打开的空状态](docs/images/first-run-empty.png)

载入示例课表后的周视图。同一时段的课并排，第 14 周里标着 `1-10` 周的两门课按规则置灰并注明「非本周」，日期条上今天标黑。

![周课表](docs/images/week-view.png)

点日期条上的某一天进入日视图，当天课程按节次排在时间轴上，右上角可以切回周视图或全屏。

![日课表](docs/images/day-view.png)

加课与编辑共用同一个弹层，课程名、教师、教室、星期、节次、周次和颜色都在这一层里改。

![加课弹层](docs/images/add-course.png)

设置页负责学期设置、PDF 导入、文字解析、示例与清空、课程管理，顶部是添加到桌面的入口。

![设置页](docs/images/settings.png)

把 `tests/fixtures/sample-schedule.pdf` 交给设置页的导入入口后，解析结果先落在预览卡里，每行都能改课程名、周次、星期、节次、教室和教师，确认没问题再保存到课表。截图里前两门课标着「时间冲突」，是因为示例课表已经占用了同一时段，属于提示而非错误。

![PDF 解析预览](docs/images/pdf-import.png)

同一张表还有一份扫描件版本 `tests/fixtures/sample-schedule-scan.pdf`，页面里只有像素、文本层为空，应用会自动落到 OCR 兜底：先用 Tesseract 逐格识别，再按网格重建课程。`npm run test:ocr-pdf` 实测解析出 9 门课、课程名命中 8 个，耗时约 2 秒；漏掉的是「体育与健康」那格，它的教室只写了「体育馆」没有门牌号，属于 OCR 版式里最容易与邻格混淆的情况，所以这个脚本只做回归、不作为质量门槛，也不接进 CI。

## 数据与开源许可

项目不附带课程表数据集。课表内容由使用者自己录入或从自己的课表 PDF 导入，存在浏览器 localStorage 的 `super-schedule-v1` 键里，不上传、不联网、不写服务器。作者的真实课表、教师姓名和上课教室都不在仓库里，代码里那段示例课表是虚构课程，只用来演示界面和截图。仓库里唯一的课表 PDF 是 `tests/fixtures/sample-schedule.pdf`，由 `tests/make-sample-pdf.py` 生成，课程名、教师、教室全是虚构的，只用来给解析链路做回归固件，不代表真实课表的排版难度。真实课表属于个人信息，不放进仓库。

项目不使用模型，也不涉及训练。解析全部是本地规则：PDF 文本层用 pdf.js 抽文字，再按行聚类、词典匹配、正则识别周次与教室号；扫描件走 Tesseract 的中文 LSTM 模型做 OCR 兜底，模型文件随仓库提供，不做任何微调；`npm run test:ocr` 会在浏览器里画一张已知文字的画布交给同一套配置识别，用来确认 worker、WASM 和中文语言包都还能正常加载。

第三方代码放在 `src/vendor/`，来源和许可如下，逐文件的版本号与下载出处写在同目录的 `SOURCES.md` 里。pdf.js 3.11.174 来自 Mozilla 的 pdf.js 项目，Apache-2.0 许可，可商用，保留原始版权声明。Tesseract.js 5.1.1 及其 WASM 核心来自 tesseract.js 项目，Apache-2.0 许可。中文识别模型 `chi_sim.traineddata.gz` 来自 tessdata_fast 仓库，Apache-2.0 许可。这些库都只做运行时调用，没有修改源码，也没有二次分发修改版。Apache 2.0 全文随仓库放在 `src/vendor/LICENSE-APACHE-2.0.txt`，原文取自 Apache 基金会官方地址，分发时保留该文本与原库的版权声明即可。项目自身的代码用 MIT 许可，见仓库根目录的 `LICENSE`，可以自由学习、修改和再分发。

仓库里不包含账号、密码、Token、私钥、云环境 ID 或个人信息，线上托管用的分享码已经从资源地址和 PWA 清单里移除。结构检查会扫描源码并在命中分享码、真实课程、教师姓名、凭证模式时失败，所以后续改代码不会把这些东西悄悄带进来。

## 后续计划

- [ ] 把解析器从「按行聚类」升级到按表格坐标聚类，改善多栏课表把相邻课程串行的概率
- [ ] 给日视图补一个「今天剩余课程」的小组件，方便在首页直接看下一节课
