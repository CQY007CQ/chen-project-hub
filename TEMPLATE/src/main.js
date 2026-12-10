/**
 * 模板示例入口：读 data/sample.json，输出基本统计。
 * 新项目把这个文件替换成真正的入口即可，命令保持不变。
 */
const fs = require("fs");
const path = require("path");

function load(name) {
  const file = path.join(__dirname, "..", "data", name);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function summarize(items) {
  const list = Array.isArray(items) ? items : [];
  const total = list.reduce((sum, it) => sum + (Number(it.value) || 0), 0);
  return { count: list.length, total: Math.round(total * 100) / 100 };
}

if (require.main === module) {
  const data = load("sample.json");
  const res = summarize(data.items);
  console.log("样本条数：" + res.count);
  console.log("数值合计：" + res.total);
}

module.exports = { load, summarize };
