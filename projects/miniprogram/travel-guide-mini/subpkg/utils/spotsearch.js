/* 「按标签找景点」运行时检索引擎（utils/spotsearch.js）
 *
 * 设计（30 年检索视角，呼应"用更多词条标注 + 高效精确锁定目标词条对应的景点"）：
 *  - 倒排索引：从 D.CITIES 全量景点构建「标签 → 景点」反向映射；查询只对命中集合打分，
 *    复杂度 O(命中数) 而非 O(全量)，万级景点也毫秒级返回。
 *  - 词库同源：标注用 tagSpot() 与解析 query 用 parseQueryTags() 共用 utils/spot-tags.js，
 *    保证"标了 A 就能搜到 A"，杜绝语义漂移。
 *  - BM25 风格加权打分：命中标签权重之和 + 命中维度数加成 + 命中率加成，
 *    越贴合用户目标词条（跨主题/人群/季节多维度命中）分越高，精确"锁定"目标。
 *  - 文本兜底：query 无任何识别标签时（如"故宫""西湖"），退化为景点名/语料子串匹配，直达具体景点。
 *  - 纯数据 + 正则 + 轻量计算，无平台专属 API；Node（测试）与小程序两端通用。
 */

const T = require("../../utils/spot-tags.js");

let _cache = null; // { index, coordMap, cityNames, total }，构建一次后跨页复用

/* 城市范围归一：库里「成都 / 成都市」「杭州 / 杭州市」双写，后者 experiences 为空。
 * 旧实现直接 e.city === scopeCity → 传带后缀的规范别名时 0 结果（AI cityOf 常返回带后缀名）。
 * 精确名优先（吉林市这类本身带后缀的真实城市不受影响），再去/补后缀；不伪造不存在的城市。 */
function canonScopeCity(name, D) {
  const s = String(name || "").trim();
  if (!s || !D || !Array.isArray(D.CITIES)) return s;
  buildIndex(D);
  const dataNames = _cache.cityWithData;
  if (dataNames.has(s)) return s;
  const stripped = s.replace(/(市|地区|自治州|盟)$/, "");
  if (stripped && stripped !== s && dataNames.has(stripped)) return stripped;
  if (dataNames.has(s + "市")) return s + "市";
  return s; // 无数据变体时不猜测，原样返回
}

/* 把深链 city 参数落到当前页已有的范围选项上（只匹配真实城市/省份选项，不碰「全部城市」）。 */
function scopeOfCity(city, options, D) {
  const target = canonScopeCity(city, D);
  if (!target) return null;
  const opts = Array.isArray(options) ? options : [];
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    if (!o || o.type === "all" || !o.k) continue;
    if (canonScopeCity(o.k, D) === target) return o;
  }
  return null;
}

/* SPOT_COORDS[city] = [[name,lat,lon], ...] → { name:[lat,lon] }，便于 O(1) 取坐标 */
function coordMapOf(D) {
  const m = {};
  const SC = (D && D.SPOT_COORDS) || {};
  for (const city in SC) {
    const arr = SC[city];
    if (!Array.isArray(arr)) continue;
    const cm = {};
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (Array.isArray(e) && e.length >= 3) cm[e[0]] = [e[1], e[2]];
    }
    m[city] = cm;
  }
  return m;
}

/* 构建倒排索引（全量景点 → 标签 → 景点入口）。Memoized。 */
function buildIndex(D) {
  if (_cache) return _cache;
  const CITIES = (D && D.CITIES) || [];
  const index = {};
  const coordMap = coordMapOf(D);
  const cityNames = new Set();
  const cityWithData = new Set();
  let total = 0;
  for (let ci = 0; ci < CITIES.length; ci++) {
    const c = CITIES[ci];
    if (!c || !c.name) continue;
    cityNames.add(c.name);
    const exps = c.experiences || [];
    const cm = coordMap[c.name] || {};
    let hasIndexEntry = false;
    for (let ei = 0; ei < exps.length; ei++) {
      const exp = exps[ei];
      if (!exp || !exp.name) continue;
      const tags = T.tagSpot(exp, c);
      if (!tags.length) continue;
      const co = cm[exp.name];
      const entry = {
        city: c.name,
        province: c.province || "",
        name: exp.name,
        note: (exp.note || "").slice(0, 60),
        allTags: tags,
        lat: co ? co[0] : null,
        lon: co ? co[1] : null
      };
      for (let ti = 0; ti < tags.length; ti++) {
        (index[tags[ti]] || (index[tags[ti]] = [])).push(entry);
        hasIndexEntry = true;
      }
      total++;
    }
    if (hasIndexEntry) cityWithData.add(c.name);
  }
  _cache = { index, coordMap, cityNames, cityWithData, total };
  return _cache;
}

/* 后台预热索引（页面 onShow 时调用，避免首次搜索卡顿） */
function prefetch(D) {
  try { buildIndex(D); } catch (e) {}
  return _cache;
}

function toResult(e, matched) {
  const reasons = [];
  for (let i = 0; i < matched.length && reasons.length < 4; i++) {
    const t = T.TAG_BY_KEY[matched[i]];
    reasons.push(t ? t.label : matched[i]);
  }
  return {
    name: e.name,
    city: e.city,
    province: e.province,
    tags: e.allTags,
    matched: matched,
    reasons: reasons,
    note: e.note || "",
    lat: e.lat,
    lon: e.lon,
    hasCoord: !!(e.lat != null && e.lon != null)
  };
}

/* 文本兜底检索：query 无识别标签时，按子串命中景点名/语料 */
function textSearch(opts, D) {
  const q = String(opts.text || "").trim().toLowerCase();
  if (!q) {
    return {
      query: "", qTags: [], results: [], total: 0, mode: "empty",
      hint: (opts.city || opts.province)
        ? "该范围内没找到匹配，换个说法或扩大范围"
        : "点上方标签，或输入想找的景点名 / 关键词，如：雪山 / 古镇 / 免费"
    };
  }
  const CITIES = D.CITIES || [];
  const scopeCity = canonScopeCity(opts.city || "", D);
  const scopeProv = opts.province || "";
  const scored = [];
  for (let ci = 0; ci < CITIES.length; ci++) {
    const c = CITIES[ci];
    if (!c || !c.name) continue;
    if (scopeCity && c.name !== scopeCity) continue;
    if (scopeProv && c.province !== scopeProv) continue;
    const exps = c.experiences || [];
    for (let ei = 0; ei < exps.length; ei++) {
      const exp = exps[ei];
      if (!exp || !exp.name) continue;
      const name = exp.name.toLowerCase();
      const note = (exp.note || "").toLowerCase();
      let s = 0;
      if (name.indexOf(q) >= 0) s += 10;
      else if (note.indexOf(q) >= 0) s += 3;
      if (!s) continue;
      const co = (_cache.coordMap[c.name] || {})[exp.name];
      scored.push({
        e: {
          city: c.name, province: c.province || "", name: exp.name,
          note: (exp.note || "").slice(0, 60),
          allTags: T.tagSpot(exp, c),
          lat: co ? co[0] : null, lon: co ? co[1] : null
        },
        s: s, matched: []
      });
    }
  }
  scored.sort((a, b) => b.s - a.s);
  const limit = opts.limit || 80;
  const out = scored.slice(0, limit).map(x => toResult(x.e, x.matched));
  return {
    query: opts.text, qTags: [], results: out, total: scored.length, mode: "text",
    hint: scored.length ? "" : "没找到，换个关键词试试"
  };
}

/* 主入口
 * opts = { text, tags, city, province, limit, D }
 *  - tags：来自标签 chip 的显式 tag key 数组（优先于 text 解析）
 *  - text：自由文案，经 parseQueryTags 解析为目标标签；若无识别标签则走文本兜底
 *  - city / province：范围限定（空 = 全部）
 * 返回 { query, qTags, results, total, mode, hint } */
function searchSpots(opts) {
  opts = opts || {};
  const D = opts.D || null;
  if (!D) {
    return { query: opts.text || "", qTags: (opts.tags || []).slice(), results: [], total: 0, mode: "empty", hint: "数据未就绪，请稍后重试" };
  }
  buildIndex(D);

  let qTags = (opts.tags && opts.tags.length) ? opts.tags.slice() : [];
  if (opts.text && !qTags.length) qTags = T.parseQueryTags(opts.text);
  qTags = Array.from(new Set(qTags));

  // 文本兜底：无任何识别标签
  if (!qTags.length) return textSearch(opts, D);

  const scopeCity = canonScopeCity(opts.city || "", D);
  const scopeProv = opts.province || "";
  const seen = new Set();
  const cand = [];
  // 倒排索引取候选并集（只遍历与 query 标签相关的景点）
  for (let i = 0; i < qTags.length; i++) {
    const list = _cache.index[qTags[i]] || [];
    for (let j = 0; j < list.length; j++) {
      const e = list[j];
      const key = e.city + "\u0000" + e.name;
      if (seen.has(key)) continue;
      seen.add(key);
      if (scopeCity && e.city !== scopeCity) continue;
      if (scopeProv && e.province !== scopeProv) continue;
      cand.push(e);
    }
  }

  // BM25 风格加权打分（含 IDF：稀有/特定标签比常见标签更有区分度，精确"锁定"目标）
  const N = _cache.total || 1;
  const idfOf = (tag) => {
    const df = (_cache.index[tag] || []).length || 1;
    return Math.log((N + 1) / (df + 1)) + 1; // 平滑 IDF，必为正
  };
  const scored = [];
  for (let i = 0; i < cand.length; i++) {
    const e = cand[i];
    let matched = [];
    for (let k = 0; k < qTags.length; k++) if (e.allTags.indexOf(qTags[k]) >= 0) matched.push(qTags[k]);
    if (!matched.length) continue;
    let s = 0;
    const dims = {};
    for (let k = 0; k < matched.length; k++) {
      const t = T.TAG_BY_KEY[matched[k]];
      if (!t) continue;
      s += t.w * idfOf(matched[k]); // 权重 × IDF：稀有目标词条权重被放大
      dims[t.dim] = 1;
    }
    s += (matched.length - 1) * 40;                         // 跨标签命中强加成（同时命中多个目标）
    s += Math.round((matched.length / qTags.length) * 30);  // 命中率加成
    scored.push({ e: e, matched: matched, s: s });
  }
  scored.sort((a, b) => (b.s - a.s) || (b.matched.length - a.matched.length));

  const limit = opts.limit || 80;
  const out = scored.slice(0, limit).map(x => toResult(x.e, x.matched));
  const scopeTx = scopeCity ? ("「" + scopeCity + "」内") : (scopeProv ? ("「" + scopeProv + "」内") : "");
  return {
    query: opts.text || qTags.join(" / "),
    qTags: qTags,
    results: out,
    total: scored.length,
    mode: "tag",
    hint: scored.length
      ? ("已从 " + scopeTx + "全部景点中为你锁定 " + scored.length + " 个最贴合的")
      : "没找到同时符合这些标签的景点，试着少选一两个标签"
  };
}

module.exports = {
  buildIndex: buildIndex,
  prefetch: prefetch,
  canonScopeCity: canonScopeCity,
  scopeOfCity: scopeOfCity,
  searchSpots: searchSpots
};
