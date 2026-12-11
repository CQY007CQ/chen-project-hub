#!/usr/bin/env node
/**
 * 关卡数据自测 —— 直接跑：node tests/test.js
 *
 * 检查的是数据层，不是画面：450 关是否都在、每程是否都有正文、每道题是否都有正确答案与讲评、
 * 随仓库提供的 levels.json 是否和源码对得上、以及仓库里有没有不该出现的东西。
 * 失败时退出码为 1。
 */

const fs = require("fs");
const path = require("path");
const { parseLevels, summarize } = require("../src/lib/parse-levels.js");
const { parseRefs } = require("../src/lib/parse-refs.js");

const ROOT = path.join(__dirname, "..");
const SRC_PATH = path.join(ROOT, "src", "changzheng-faith-road.html");
const DATA_PATH = path.join(ROOT, "data", "levels.json");

let pass = 0;
let fail = 0;
const failures = [];
const ck = (name, cond, extra) => {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    failures.push(name + (extra ? "：" + extra : ""));
    console.log(`  ✗ ${name}${extra ? "：" + extra : ""}`);
  }
};

const exists = fs.existsSync(SRC_PATH);
if (!exists) {
  console.error(`找不到源码：${SRC_PATH}`);
  process.exit(1);
}
const src = fs.readFileSync(SRC_PATH, "utf8");
const sizeMB = fs.statSync(SRC_PATH).size / 1048576;
const levels = parseLevels(src);
const stats = summarize(levels);

console.log("\n[1] 文件与页面结构");
ck("源码文件存在且大于 1 MB", sizeMB > 1, sizeMB.toFixed(1) + " MB");
ck("文件以 <!DOCTYPE html> 开头", src.trimStart().slice(0, 15).toLowerCase() === "<!doctype html>");
const count = (re) => (src.match(re) || []).length;
ck("div 标签开闭数量一致", count(/<div\b/g) === count(/<\/div>/g), `${count(/<div\b/g)} / ${count(/<\/div>/g)}`);
ck("section 标签开闭数量一致", count(/<section\b/g) === count(/<\/section>/g), `${count(/<section\b/g)} / ${count(/<\/section>/g)}`);
ck("script 标签开闭数量一致", count(/<script\b/g) === count(/<\/script>/g), `${count(/<script\b/g)} / ${count(/<\/script>/g)}`);

console.log("\n[2] 关卡与程");
ck("关卡数 450", stats.levelCount === 450, "实际 " + stats.levelCount);
const ids = levels.map((l) => l.id);
ck("关卡 id 唯一", new Set(ids).size === ids.length, `去重后 ${new Set(ids).size}`);
ck("关卡 id 只用小写字母和数字", ids.every((id) => /^[a-z0-9]+$/.test(id)));
ck("每关都是 20 程", levels.every((l) => l.roundCount === 20));
ck("总程数 9000", stats.roundCount === 9000, "实际 " + stats.roundCount);

console.log("\n[3] 题目");
ck("答题程 6302", stats.quizRounds === 6302, "实际 " + stats.quizRounds);
ck("每道题都是 4 个选项", stats.badChoiceCount === 0, "异常 " + stats.badChoiceCount + " 题");
ck("每道题至少有一个正确项", stats.noAnswer === 0, "缺正确项 " + stats.noAnswer + " 题");
const quiz = [];
for (const lv of levels) for (const r of lv.rounds) if (r.choiceCount > 0 && !r.hasBeat) quiz.push(r);
ck(
  "每个错误选项都写了讲评",
  quiz.every((r) => r.feedbackCount >= r.choiceCount - r.okCount),
  `不满足 ${quiz.filter((r) => r.feedbackCount < r.choiceCount - r.okCount).length} 题`
);
ck(
  "正确选项都带后续叙事",
  quiz.every((r) => r.answerWithStory >= 1),
  `缺 ${quiz.filter((r) => r.answerWithStory < 1).length} 题`
);
ck("每个程都有正文", stats.emptyStory === 0, "空正文 " + stats.emptyStory + " 程");

console.log("\n[4] 剧情程");
ck("剧情程 2698", stats.storyRounds === 2698, "实际 " + stats.storyRounds);
const beats = [];
for (const lv of levels) for (const r of lv.rounds) if (r.hasBeat) beats.push(r);
ck("每个剧情程至少两句对白", beats.every((r) => r.beatLines >= 2), `单句 ${beats.filter((r) => r.beatLines < 2).length} 程`);
ck(
  "剧情程对白总数不少于 5000 句",
  beats.reduce((a, r) => a + r.beatLines, 0) >= 5000,
  "实际 " + beats.reduce((a, r) => a + r.beatLines, 0) + " 句"
);

console.log("\n[5] 选项顺序");
ck("素材层正确项全部排在第一位（渲染时洗牌）", stats.okPosition[0] === 6302, "第一位 " + stats.okPosition[0] + " 题");
ck("源码里按存档记下洗牌顺序", src.indexOf("state.shuf") >= 0 && src.indexOf("state.shuf[key]=_ord.slice()") >= 0);

console.log("\n[6] 数据文件一致性");
const dataExists = fs.existsSync(DATA_PATH);
ck("data/levels.json 存在", dataExists);
if (dataExists) {
  const data = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  ck("levels.json 关卡数一致", data.levels.length === stats.levelCount, `${data.levels.length} / ${stats.levelCount}`);
  ck("levels.json 关卡顺序与源码一致", data.levels.map((l) => l.id).join(",") === ids.join(","));
  ck(
    "levels.json 题数合计一致",
    data.levels.reduce((a, l) => a + l.questions, 0) === stats.quizRounds,
    data.levels.reduce((a, l) => a + l.questions, 0) + " / " + stats.quizRounds
  );
  ck(
    "levels.json 每关程名与源码一致",
    data.levels.every((l, i) => l.stages.join("|") === levels[i].rounds.map((r) => r.stage).join("|"))
  );
  ck("levels.json 每关都有章节名", data.levels.every((l) => l.caption && l.caption.length > 0));
}

console.log("\n[7] 内嵌素材与外部依赖");
const imgs = count(/data:image\//g);
ck("内嵌图片 36 张", imgs === 36, "实际 " + imgs);
const remote = src.match(/https?:\/\/(?!www\.w3\.org)[^\s"'<>)]+/g) || [];
ck("没有外部资源引用（字体或 CDN）", remote.length === 0, [...new Set(remote)].slice(0, 3).join(" "));

console.log("\n[8] 敏感信息");
const secretPatterns = [
  [/sk-[A-Za-z0-9]{20,}/g, "OpenAI 风格密钥"],
  [/ghp_[A-Za-z0-9]{30,}/g, "GitHub 个人令牌"],
  [/github_pat_[A-Za-z0-9_]{30,}/g, "GitHub 细粒度令牌"],
  [/AKIA[0-9A-Z]{16}/g, "云厂商访问密钥"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, "私钥"],
  [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "邮箱"],
  [/\/Users\/[A-Za-z0-9._-]+/g, "本机绝对路径"],
  [/password\s*[:=]\s*["'][^"']+["']/gi, "明文口令"]
];
for (const [re, label] of secretPatterns) {
  const hit = src.match(re);
  ck(`没有${label}`, !hit, hit ? [...new Set(hit)].slice(0, 2).join(" ") : "");
}

console.log("\n[9] 引文卡与史实素材");
const refs = parseRefs(src);
ck("引文卡条数与关卡数一致", refs.ids.length === stats.levelCount, `${refs.ids.length} / ${stats.levelCount}`);
const noRef = ids.filter((id) => !refs.byId[id]);
ck("每关都有引文卡", noRef.length === 0, "缺 " + noRef.length + " 关：" + noRef.slice(0, 5).join(","));
const incomplete = refs.ids.filter((id) => {
  const r = refs.byId[id];
  return !r.t || !r.s || !r.b || !r.n;
});
ck("每张卡都有篇名、来源、正文与笺注", incomplete.length === 0, "不全 " + incomplete.length + " 条");
ck("不同篇目不少于 300 个", refs.titles >= 300, "实际 " + refs.titles + " 个");
ck(
  "单一篇目重复不超过 15 次",
  refs.maxRepeat <= 15,
  `最多是《${refs.maxTitle}》${refs.maxRepeat} 次`
);

console.log(`\n结果：通过 ${pass} 条，失败 ${fail} 条`);
if (fail > 0) {
  console.log("失败项：");
  failures.forEach((f) => console.log("  - " + f));
  process.exit(1);
}
