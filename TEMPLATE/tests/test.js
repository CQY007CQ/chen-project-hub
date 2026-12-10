#!/usr/bin/env node
/**
 * 模板示例测试：验证入口能读数据、统计结果正确。
 * 新项目替换成真实测试，保持「node tests/test.js 全过退出码 0」这个约定。
 */
const path = require("path");
const { summarize } = require(path.join(__dirname, "..", "src", "main.js"));

let pass = 0;
let fail = 0;
const ck = (name, cond, extra) => {
  if (cond) pass++;
  else {
    fail++;
    console.log("  ✗ " + name + (extra ? "  → " + extra : ""));
  }
};

const r1 = summarize([{ value: 1 }, { value: 2 }, { value: 0.5 }]);
ck("条数统计正确", r1.count === 3, String(r1.count));
ck("合计保留两位小数", r1.total === 3.5, String(r1.total));
ck("空数组不抛异常", summarize([]).count === 0);
ck("非数组输入按空处理", summarize(null).total === 0);
ck("非法数值按 0 计", summarize([{ value: "x" }, { value: 4 }]).total === 4);

console.log((fail === 0 ? "全部通过" : "有失败项") + "：" + pass + " 通过 / " + fail + " 失败");
process.exit(fail === 0 ? 0 : 1);
