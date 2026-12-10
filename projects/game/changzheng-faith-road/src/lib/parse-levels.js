/**
 * 从单文件 HTML 里读出关卡数据，不执行页面脚本、不依赖浏览器。
 *
 * 游戏把 450 关的每程写成 LV["id"]={...} 的对象字面量，里面的字符串带 <span class='q'> 这类
 * 单引号属性，所以扫描时只在双引号上切换字符串状态，反斜杠转义单独记一位。
 * 切块用括号配对，不用正则惰性匹配——题目正文里同样有 ] 和 } 的字面量。
 */

/** 从 { [ ( 的起始位置找到配对的结束位置，返回结束字符的下标 */
function findBlockEnd(src, openIndex) {
  const stack = [];
  let inString = false;
  let escaped = false;
  for (let i = openIndex; i < src.length; i++) {
    const ch = src[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{" || ch === "[" || ch === "(") stack.push(ch);
    else if (ch === "}" || ch === "]" || ch === ")") {
      stack.pop();
      if (stack.length === 0) return i;
    }
  }
  return -1;
}

/** 取数组或对象里的顶层元素区间（不含分隔用的逗号） */
function topLevelSpans(src, openIndex) {
  const end = findBlockEnd(src, openIndex);
  const spans = [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  let start = -1;
  for (let i = openIndex + 1; i < end; i++) {
    const ch = src[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{" || ch === "[" || ch === "(") {
      if (depth === 0) start = i;
      depth++;
      continue;
    }
    if (ch === "}" || ch === "]" || ch === ")") {
      depth--;
      if (depth === 0 && start >= 0) {
        spans.push({ start, end: i + 1, text: src.slice(start, i + 1) });
        start = -1;
      }
    }
  }
  return spans;
}

/** 取字符串字段的值，字段缺失返回空串；只处理双引号字符串 */
function stringField(text, key) {
  const at = text.indexOf(key + ':"');
  if (at < 0) return "";
  const begin = at + key.length + 2;
  let out = "";
  let escaped = false;
  for (let i = begin; i < text.length; i++) {
    const ch = text[i];
    if (escaped) {
      out += ch === "n" ? "\n" : ch;
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') return out;
    out += ch;
  }
  return "";
}

/** 数数组里有多少个顶层元素 */
function countTopLevel(src, openIndex) {
  return topLevelSpans(src, openIndex).length;
}

/**
 * 解析整份 HTML。
 * 每关返回 id、程数、以及每程的程名、正文长度、是否剧情程、选项数与正确项位置。
 */
function parseLevels(src) {
  const levels = [];
  const re = /LV\["([a-z0-9]+)"\]\s*=\s*\{/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const id = m[1];
    const objStart = re.lastIndex - 1;
    const objEnd = findBlockEnd(src, objStart);
    if (objEnd < 0) throw new Error(`关卡 ${id} 的对象没有闭合`);
    const body = src.slice(objStart, objEnd + 1);
    const roundsAt = body.indexOf("rounds:[");
    if (roundsAt < 0) throw new Error(`关卡 ${id} 没有 rounds`);
    const roundsOpen = roundsAt + "rounds:".length;
    const rounds = [];
    for (const el of topLevelSpans(body, roundsOpen)) {
      const t = el.text;
      const stage = stringField(t, "stage");
      const story = stringField(t, "story");
      const hasBeat = t.indexOf("beat:[") >= 0;
      let beatLines = 0;
      if (hasBeat) {
        const beatAt = t.indexOf("beat:[");
        beatLines = topLevelSpans(t, beatAt + "beat:".length).length;
      }
      let choiceCount = 0;
      let okIndex = -1;
      let okCount = 0;
      let feedbackCount = 0;
      let answerWithStory = 0;
      const choicesAt = t.indexOf("choices:[");
      if (choicesAt >= 0) {
        const spans = topLevelSpans(t, choicesAt + "choices:".length);
        choiceCount = spans.length;
        spans.forEach((c, idx) => {
          if (c.text.indexOf("ok:true") >= 0) {
            okCount++;
            if (okIndex < 0) okIndex = idx;
            if (stringField(c.text, "story").length > 0) answerWithStory++;
          } else if (stringField(c.text, "fb").length > 0) {
            feedbackCount++;
          }
        });
      }
      rounds.push({
        stage,
        storyLength: story.replace(/<[^>]+>/g, "").length,
        story: story,
        hasBeat,
        beatLines,
        choiceCount,
        okCount,
        okIndex,
        feedbackCount,
        answerWithStory
      });
    }
    levels.push({ id, roundCount: rounds.length, rounds });
  }
  return levels;
}

/** 汇总成统计指标 */
function summarize(levels) {
  const stats = {
    levelCount: levels.length,
    roundCount: 0,
    quizRounds: 0,
    storyRounds: 0,
    questionCount: 0,
    choiceCount: 0,
    okPosition: [0, 0, 0, 0],
    emptyStory: 0,
    noAnswer: 0,
    badChoiceCount: 0
  };
  for (const lv of levels) {
    for (const r of lv.rounds) {
      stats.roundCount++;
      if (r.hasBeat) stats.storyRounds++;
      if (r.storyLength === 0) stats.emptyStory++;
      if (r.choiceCount > 0) {
        /* 剧情程也带一份 choices，用来在播完对白后按正确项计入信仰值，
           玩家并不作答。答题程才算真正的题目。 */
        if (!r.hasBeat) {
          stats.quizRounds++;
          stats.questionCount++;
        }
        stats.choiceCount += r.choiceCount;
        if (r.hasBeat) continue;
        if (r.choiceCount !== 4) stats.badChoiceCount++;
        if (r.okCount < 1) stats.noAnswer++;
        else if (r.okIndex >= 0 && r.okIndex < 4) stats.okPosition[r.okIndex]++;
      }
    }
  }
  return stats;
}

module.exports = { parseLevels, summarize, findBlockEnd, topLevelSpans, stringField };
