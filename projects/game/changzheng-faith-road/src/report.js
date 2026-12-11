#!/usr/bin/env node
/**
 * 关卡数据报表 —— 跑一遍就能看到整份素材的规模：多少关、多少程、多少题、剧情程占比。
 * 不依赖浏览器，也不改任何文件。跑法：node src/report.js
 */

const fs = require("fs");
const path = require("path");
const { parseLevels, summarize } = require("./lib/parse-levels.js");
const { parseRefs } = require("./lib/parse-refs.js");

const SRC = path.join(__dirname, "changzheng-faith-road.html");
const src = fs.readFileSync(SRC, "utf8");
const levels = parseLevels(src);
const stats = summarize(levels);
const refs = parseRefs(src);

const beats = levels.reduce(
  (a, lv) => a + lv.rounds.filter((r) => r.hasBeat).reduce((b, r) => b + r.beatLines, 0),
  0
);
const storyChars = levels.reduce(
  (a, lv) => a + lv.rounds.filter((r) => r.hasBeat).reduce((b, r) => b + r.storyLength, 0),
  0
);
const roundsPerLevel = {};
for (const lv of levels) roundsPerLevel[lv.roundCount] = (roundsPerLevel[lv.roundCount] || 0) + 1;

console.log("《长征：信仰之路》关卡数据报表");
console.log("源码：" + path.relative(path.join(__dirname, ".."), SRC));
console.log("体积：" + (fs.statSync(SRC).size / 1048576).toFixed(2) + " MB");
console.log("");
console.log("关卡数          " + stats.levelCount);
console.log("总程数          " + stats.roundCount);
console.log("剧情程          " + stats.storyRounds + "（每程至少两句对白，共 " + beats + " 句）");
console.log("答题程          " + stats.quizRounds);
console.log("选项总数        " + stats.choiceCount);
console.log(
  "引文卡          " +
    refs.ids.length +
    "（不同篇目 " +
    refs.titles +
    "，重复最多 " +
    refs.maxTitle +
    " " +
    refs.maxRepeat +
    " 次）"
);
console.log("剧情程正文      " + storyChars + " 字");
console.log("每关程数        " + Object.keys(roundsPerLevel).map((k) => k + " 程 × " + roundsPerLevel[k] + " 关").join("，"));
console.log("程数是否统一    " + (levels.every((l) => l.roundCount === 20) ? "是，统一 20 程/关" : "否"));
console.log("");
console.log("前 8 关：");
levels.slice(0, 8).forEach((lv) => {
  const caption = (lv.rounds[0] && lv.rounds[0].stage) || "";
  const q = lv.rounds.filter((r) => r.choiceCount > 0 && !r.hasBeat).length;
  const s = lv.rounds.filter((r) => r.hasBeat).length;
  console.log("  " + lv.id.padEnd(5) + " 题 " + String(q).padStart(2) + " · 剧情 " + String(s).padStart(2) + " · " + caption);
});
