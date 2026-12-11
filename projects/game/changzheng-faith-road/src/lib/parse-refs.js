/**
 * 从单文件 HTML 里读出史实卡（引文条）数据，同样不执行页面脚本。
 *
 * 引文条在三处出现：开头的 var REFS={...} 字面量、后段逐条追加的 REFS["id"]={...}
 * 语句、以及 Object.assign(REFS,{...}) 批量补充。这里按括号配对切块后再读字段，
 * 字段名是带引号的 "k"/"t"/"s"/"b"/"n"/"a"/"c"，所以取值用带引号的键名匹配。
 */

const { findBlockEnd, topLevelSpans } = require("./parse-levels.js");

/** 把字面量里的转义还原成实际字符 */
function unescape(s) {
  return s.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

/** 读一个引文条对象里的七个字段，缺的留空串 */
function readRef(text) {
  const out = { k: "", t: "", s: "", b: "", n: "", a: "", c: "" };
  const re = /"(k|t|s|b|n|a|c)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const key = m[1];
    if (out[key] === "") out[key] = unescape(m[2]);
  }
  return out;
}

/** 关号后跟一个对象字面量时，读出这一段的对象文本 */
function objectAt(src, braceIndex) {
  const end = findBlockEnd(src, braceIndex);
  if (end < 0) return null;
  return src.slice(braceIndex, end + 1);
}

/**
 * 把 { "key": {...}, "key2": {...} } 拆成 [{ key, text }]。
 * 键写在花括号外面，所以取值靠每个值块前面那一段文本的最后一条 "key": 声明。
 */
function entries(body) {
  const spans = topLevelSpans(body, 0);
  const out = [];
  let prevEnd = 1;
  for (const span of spans) {
    const head = body.slice(prevEnd, span.start);
    const m = head.match(/["']([A-Za-z0-9_-]+)["']\s*:\s*$/);
    if (m) out.push({ key: m[1], text: span.text });
    prevEnd = span.end;
  }
  return out;
}

/**
 * 解析全部引文条，返回 { byId, ids, titles, repeated, maxRepeat }。
 * byId 里每一项是 { id, k, t, s, b, n, a, c }。
 */
function parseRefs(src) {
  const byId = {};

  const baseAt = src.indexOf("var REFS=");
  if (baseAt >= 0) {
    const brace = src.indexOf("{", baseAt);
    const body = objectAt(src, brace);
    if (body) {
      for (const e of entries(body)) byId[e.key] = { id: e.key, ...readRef(e.text) };
    }
  }

  const appendRe = /REFS\["([a-z0-9]+)"\]\s*=\s*\{/g;
  let m;
  while ((m = appendRe.exec(src)) !== null) {
    const brace = appendRe.lastIndex - 1;
    const body = objectAt(src, brace);
    if (body) byId[m[1]] = { id: m[1], ...readRef(body) };
  }

  const assignRe = /Object\.assign\(REFS,\s*\{/g;
  while ((m = assignRe.exec(src)) !== null) {
    const brace = assignRe.lastIndex - 1;
    const body = objectAt(src, brace);
    if (!body) continue;
    for (const e of entries(body)) byId[e.key] = { id: e.key, ...readRef(e.text) };
  }

  const ids = Object.keys(byId);
  const counts = {};
  for (const id of ids) counts[byId[id].t] = (counts[byId[id].t] || 0) + 1;
  const titles = Object.keys(counts).length;
  let maxRepeat = 0;
  let maxTitle = "";
  for (const t of Object.keys(counts)) {
    if (counts[t] > maxRepeat) {
      maxRepeat = counts[t];
      maxTitle = t;
    }
  }
  const repeated = Object.keys(counts).filter((t) => counts[t] > 1).length;

  return { byId, ids, counts, titles, repeated, maxRepeat, maxTitle };
}

module.exports = { parseRefs };
