#!/usr/bin/env node
// 总测试入口：数据完整性检查 + 渲染冒烟测试。零第三方依赖，clone 后可直跑。
// 用法：node tests/test.js
const { spawnSync } = require("child_process");
const path = require("path");

const html = path.join(__dirname, "..", "src", "sports-health.html");
let fail = 0;
for (const name of ["test_data.js", "smoke.js"]) {
  console.log("\n────────── " + name + " ──────────");
  const r = spawnSync(process.execPath, [path.join(__dirname, name), html], { stdio: "inherit" });
  if (r.status !== 0) fail++;
}
console.log("\n════════════════════════════════════");
console.log(fail === 0 ? "全部测试通过（退出码 0）" : "有 " + fail + " 个测试未通过（退出码 1）");
process.exit(fail === 0 ? 0 : 1);
