#!/usr/bin/env node
/**
 * 从游戏源码导出关卡索引，写到 data/levels.json。
 * 只导出结构信息（关 id、章节名、每程程名、题数与剧情程数），不含题干与讲评正文，
 * 免得同一份内容在仓库里存两遍。跑法：node src/export-levels.js
 */

const fs = require("fs");
const path = require("path");
const { parseLevels, summarize, findBlockEnd } = require("./lib/parse-levels.js");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "src", "changzheng-faith-road.html");
const OUT = path.join(ROOT, "data", "levels.json");

/** 章节名表：DEMO_CAP={id:"标题　日期"}，覆盖不到的部分再从章节卡里读 */
function parseCaptions(src) {
  const at = src.indexOf("DEMO_CAP={");
  if (at < 0) return {};
  const open = at + "DEMO_CAP=".length;
  const end = findBlockEnd(src, open);
  const body = src.slice(open + 1, end);
  const out = {};
  const re = /([a-z0-9]+):"([^"]*)"/g;
  let m;
  while ((m = re.exec(body)) !== null) out[m[1]] = m[2];
  return out;
}

function captionFromCard(src, id) {
  const at = src.indexOf('id="s-' + id + '"');
  if (at < 0) return "";
  const chunk = src.slice(at, at + 1200);
  const name = (chunk.match(/class="chapter-name">([^<]*)</) || [])[1] || "";
  const date = (chunk.match(/class="chapter-date">([^<]*)</) || [])[1] || "";
  if (!name) return "";
  return date ? name + "　" + date : name;
}

const src = fs.readFileSync(SRC, "utf8");
const levels = parseLevels(src);
const caps = parseCaptions(src);
const stats = summarize(levels);

const payload = {
  source: "src/changzheng-faith-road.html",
  generatedBy: "src/export-levels.js",
  stats: {
    levelCount: stats.levelCount,
    roundCount: stats.roundCount,
    storyRounds: stats.storyRounds,
    quizRounds: stats.quizRounds,
    questionCount: stats.questionCount,
    choiceCount: stats.choiceCount
  },
  levels: levels.map((lv) => ({
    id: lv.id,
    caption: caps[lv.id] || captionFromCard(src, lv.id),
    rounds: lv.roundCount,
    storyRounds: lv.rounds.filter((r) => r.hasBeat).length,
    questions: lv.rounds.filter((r) => r.choiceCount > 0 && !r.hasBeat).length,
    stages: lv.rounds.map((r) => r.stage)
  }))
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 1) + "\n", "utf8");
const kb = Math.round(fs.statSync(OUT).size / 1024);
console.log(`已导出 ${levels.length} 关到 ${path.relative(ROOT, OUT)}（${kb} KB）`);
console.log(
  `程 ${stats.roundCount} · 剧情程 ${stats.storyRounds} · 答题程 ${stats.quizRounds} · 选项 ${stats.choiceCount}`
);
