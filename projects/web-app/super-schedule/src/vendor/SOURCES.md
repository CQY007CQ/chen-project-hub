# src/vendor 第三方库来源与许可证

本目录存放项目运行所需的第三方前端库和语言资源，均为未修改的原样分发副本，只做了放进 `src/vendor/` 的路径调整。各文件所属库、版本、许可证和下载来源如下。仓库整体是 MIT，但这些第三方库不适用 MIT，各自沿用原许可证。

## PDF.js

`pdf.min.js`、`pdf.worker.min.js`、`pdf.worker.bundle.js`、`cmaps/*.bcmap` 来自 Mozilla 的 PDF.js，版本 3.11.174，许可证 Apache License 2.0。下载来源是 npm 包 `pdfjs-dist@3.11.174`，取 `build/pdf.min.js`、`build/pdf.worker.min.js` 和 `cmaps/` 目录。`cmaps` 是中日韩字形的 CMaps 映射表，用于让 PDF 里的中文正确取字，缺失会导致中文显示成方块。

许可证全文见 <https://www.apache.org/licenses/LICENSE-2.0>，原始版权声明保留在 `pdf.min.js` 文件头（Copyright 2023 Mozilla Foundation）。

## Tesseract.js

`ocr/tesseract.min.js`、`ocr/worker.min.js` 来自 Tesseract.js 5.1.1，许可证 Apache License 2.0。这两个文件是加载器与 worker 运行时，负责在浏览器里调用 WebAssembly 版本的光学字符识别。原始文件头部提示许可证信息见同名 `*.LICENSE.txt`，本目录未随带该文本文件，许可证归属仍为 Apache License 2.0。

## Tesseract WebAssembly 核心

`ocr/tesseract-core-lstm.wasm`、`ocr/tesseract-core-lstm.wasm.js`、`ocr/tesseract-core-simd-lstm.wasm`、`ocr/tesseract-core-simd-lstm.wasm.js` 来自 tesseract.js-core，许可证 Apache License 2.0。带 `simd` 的是启用 SIMD 指令集的版本，浏览器不支持时会回落到普通版本。两个 `.wasm.js` 是内联了 wasm 的加载包装。

## 简体中文识别语言数据

`ocr/chi_sim.traineddata.gz` 来自 Tesseract 官方训练数据仓库 `tessdata_fast`，语言为简体中文 `chi_sim`，许可证 Apache License 2.0。下载来源 <https://github.com/tesseract-ocr/tessdata_fast>。这份数据负责把 PDF 里渲染出来的位图文字识别成文本，是课表解析能用的关键资源，体积约 19 MB。

## 许可证全文获取方式

Apache License 2.0 全文见 <https://www.apache.org/licenses/LICENSE-2.0>。若需要随仓库分发完整许可证文本，可从上述各库的 npm 包或 GitHub 仓库中取得 `LICENSE` 文件放入本目录。
