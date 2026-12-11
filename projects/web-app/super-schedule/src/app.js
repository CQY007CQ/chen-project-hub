/* 晨的课表 — 纯前端复刻版
 * 支持：周/日课表、周次与单双周、PDF 课表解析导入、文字解析、手动加课、本地保存
 */
'use strict';

const $ = (id) => document.getElementById(id);
const ASSET_VERSION = '41';
function assetUrl(path) {
  const u = new URL(path, document.baseURI);
  u.searchParams.set('v', ASSET_VERSION);
  if (location.protocol !== 'file:' && window.__SHARECODE__) u.searchParams.set('sharecode', window.__SHARECODE__);
  return u.href;
}
function loadScript(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = resolve;
    s.onerror = () => reject(new Error('组件加载失败：' + url.split('/').pop().split('?')[0]));
    document.head.appendChild(s);
  });
}
let pdfReadyPromise = null;
let ocrReadyPromise = null;
// 解析过程中的可读提示（例如某一页有节次标记却没识别到课程），在预览里告诉用户，
// 避免"导入成功但少了几门课"却完全没有线索。
let parseNotes = [];
const WEEK_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WEEK_SHORT = ['一', '二', '三', '四', '五', '六', '日'];
const WEEK_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PERIODS = [
  { n: 1, s: '08:00', e: '08:45' }, { n: 2, s: '08:55', e: '09:40' },
  { n: 3, s: '10:10', e: '10:55' }, { n: 4, s: '11:05', e: '11:50' },
  { n: 5, s: '14:00', e: '14:45' }, { n: 6, s: '14:55', e: '15:40' },
  { n: 7, s: '16:10', e: '16:55' }, { n: 8, s: '17:05', e: '17:50' },
  { n: 9, s: '19:00', e: '19:45' }, { n: 10, s: '19:55', e: '20:40' },
  { n: 11, s: '20:50', e: '21:35' }, { n: 12, s: '21:45', e: '22:30' }
];
const COLORS = {
  teal:     { bg: '#eafaf9', c: '#4ab5a4', line: '#b0efe3' },
  purple:   { bg: '#f1ecfd', c: '#987fd2', line: '#cdbcf7' },
  lavender: { bg: '#edf0fe', c: '#7f8bd6', line: '#c9d3fc' },
  blue:     { bg: '#eaf1fd', c: '#6f93d0', line: '#bdd2f7' },
  yellow:   { bg: '#fdf7e9', c: '#c3a052', line: '#f4e0b4' },
  green:    { bg: '#eefbe8', c: '#6fb45e', line: '#c4ecb4' },
  pink:     { bg: '#fdeef4', c: '#d084a8', line: '#f6cadd' },
  orange:   { bg: '#fdf3e9', c: '#d08f4e', line: '#f7d3b3' },
  gray:     { bg: '#f4f5f7', c: '#a8adb4', line: '#e3e5e9' }
};
const COLOR_KEYS = Object.keys(COLORS);
const STORAGE_KEY = 'super-schedule-v1';

const DEFAULT_STATE = {
  term: '2026-2027 第1学期',
  startDate: '2026-09-07',
  totalWeeks: 20,
  currentWeekOverride: null,
  viewWeek: 12,
  selectedDay: 2,
  tab: 'schedule',
  scheduleView: 'week',
  selectedDate: '',
  periodCount: 12,
  showInactive: true,
  theme: 'default',
  // 个性换肤的背景照片（压缩后的 data URL），空字符串表示不用背景
  background: '',
  courses: [],
  // 用户手动选过的课程配色（课名 → 颜色键），自动撞色消解不会覆盖它们
  colorLocks: {},
  // 颜色方案版本：老数据为 0，启动时做一次同名统一 + 撞色消解
  colorScheme: 2,
  setupDone: false
};
let state = loadState();
let formColor = 'purple';
let editingId = null;
let previewCourses = [];

/* ---------------- 示例课表（虚构课程，仅用于演示界面） ----------------
   仓库版本刻意不含作者本人真实课表：课程名、教师与教室全部为虚构，
   只保留「每天 1-8 节、含 1-10 周短学期课」这一形状，用来演示渲染效果。 */
const DEMO_COURSES = [
  { name: '示例课程 A', day: 0, start: 1, end: 2, weeks: '1-16', room: '教学楼 A101', teacher: '', color: 'teal' },
  { name: '示例课程 B', day: 0, start: 3, end: 4, weeks: '1-10', room: '教学楼 B202', teacher: '', color: 'lavender' },
  { name: '示例课程 C', day: 0, start: 5, end: 6, weeks: '1-16', room: '教学楼 C305', teacher: '张示例', color: 'blue' },
  { name: '示例课程 D', day: 0, start: 7, end: 8, weeks: '1-16', room: '教学楼 A208', teacher: '李示例', color: 'blue' },

  { name: '示例课程 C', day: 1, start: 1, end: 2, weeks: '1-16', room: '教学楼 D112', teacher: '张示例', color: 'purple' },
  { name: '示例课程 D', day: 1, start: 3, end: 4, weeks: '1-16', room: '教学楼 C501', teacher: '李示例', color: 'blue' },
  { name: '示例课程 E', day: 1, start: 5, end: 6, weeks: '1-16', room: '教学楼 B112', teacher: '', color: 'yellow' },
  { name: '示例课程 F', day: 1, start: 7, end: 8, weeks: '1-16', room: '教学楼 A505', teacher: '王示例', color: 'pink' },

  { name: '示例课程 G', day: 2, start: 1, end: 2, weeks: '1-16', room: '教学楼 B505', teacher: '', color: 'lavender' },
  { name: '示例课程 D', day: 2, start: 3, end: 4, weeks: '1-16', room: '教学楼 C501', teacher: '李示例', color: 'blue' },
  { name: '示例课程 E', day: 2, start: 5, end: 6, weeks: '1-16', room: '教学楼 B112', teacher: '', color: 'yellow' },
  { name: '示例课程 F', day: 2, start: 7, end: 8, weeks: '1-16', room: '教学楼 A505', teacher: '王示例', color: 'pink' },

  { name: '示例课程 A', day: 3, start: 1, end: 2, weeks: '1-16', room: '教学楼 A101', teacher: '', color: 'teal' },
  { name: '示例课程 C', day: 3, start: 3, end: 4, weeks: '1-16', room: '教学楼 C305', teacher: '张示例', color: 'purple' },
  { name: '示例课程 H', day: 3, start: 5, end: 6, weeks: '1-16', room: '体育馆 1 号场', teacher: '', color: 'green' },
  { name: '示例课程 G', day: 3, start: 7, end: 8, weeks: '1-16', room: '未排地点', teacher: '', color: 'pink' },

  { name: '示例课程 I', day: 6, start: 1, end: 4, weeks: '1-16', room: '教学楼 D404', teacher: '赵示例', color: 'orange' },
  { name: '示例课程 E', day: 6, start: 5, end: 6, weeks: '1-10', room: '教学楼 B112', teacher: '', color: 'yellow' }
];

/* ---------------- 工具函数 ---------------- */
function normalizeCourse(c) {
  const start = Math.min(PERIODS.length, Math.max(1, parseInt(c.start, 10) || 1));
  const end = Math.min(PERIODS.length, Math.max(start, parseInt(c.end, 10) || start));
  return {
    id: String(c.id || uid()),
    name: String(c.name || '未命名课程'),
    teacher: String(c.teacher || ''),
    room: String(c.room || ''),
    day: Math.min(6, Math.max(0, parseInt(c.day, 10) || 0)),
    start, end,
    weeks: String(c.weeks || '1-16'),
    color: COLORS[c.color] ? c.color : 'purple'
  };
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.courses)) {
        data.courses = ensureUniqueIds(data.courses.map(normalizeCourse));
      }
      // 兼容旧版本：tab 曾用 week/day 表示主视图
      if (data.tab === 'week' || data.tab === 'day') {
        data.scheduleView = data.tab;
        data.tab = 'schedule';
      }
      const loaded = Object.assign({}, DEFAULT_STATE, data);
      // 老数据没有 colorScheme 字段：置 0，让 init 跑一次颜色纠偏
      // （以前「高等数学」和「线性代数」都被分到紫色）
      if (!('colorScheme' in data)) loaded.colorScheme = 0;
      // 背景只接受本应用生成的压缩图片，避免历史脏数据把页面样式弄坏
      if (typeof loaded.background !== 'string' || !/^data:image\/(?:jpeg|png|webp);base64,/.test(loaded.background)) loaded.background = '';
      return loaded;
    }
  } catch (e) { /* 忽略损坏的本地数据 */ }
  return Object.assign({}, DEFAULT_STATE);
}
function periodAt(n) {
  return PERIODS[Math.min(PERIODS.length - 1, Math.max(0, (parseInt(n, 10) || 1) - 1))];
}
function saveState() {
  // 返回是否真的写进去了：背景照片较大时可能超配额，调用方据此回滚并提示
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch (e) { return false; }
}
/* 课程 id 必须唯一。批量导入时 Date.now() 往往落在同一毫秒，
   光靠 4 位随机有碰撞风险（id 一重复，点卡片会 find 到另一条记录，
   表现为「卡片在周二、详情写周三」，编辑保存也会改到别的课）。
   序号挂在函数上而不是模块变量：loadState() 在顶层就先跑了一次，
   那时模块级 let 还在暂时性死区，取到会直接抛错。 */
function uid() {
  uid.seq = (uid.seq || 0) + 1;
  return 'c' + Date.now().toString(36) + (uid.seq % 1679616).toString(36).padStart(4, '0')
    + Math.random().toString(36).slice(2, 5);
}
/* 修历史数据里已经重复的 id：只在加载/导入时跑，不动用户的其它字段 */
function ensureUniqueIds(list) {
  const seen = new Set();
  (list || []).forEach((c) => {
    while (!c.id || seen.has(c.id)) c.id = uid();
    seen.add(c.id);
  });
  return list;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
function parseDate(str) {
  const m = String(str || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function fmtDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function mondayOf(d) { const x = new Date(d); const w = (x.getDay() + 6) % 7; return addDays(x, -w); }
function currentWeek() {
  if (state.currentWeekOverride) return state.currentWeekOverride;
  return Math.max(1, weekOfDate(new Date()));
}
function weekOfDate(d) {
  const start = parseDate(state.startDate) || mondayOf(new Date());
  const diff = Math.round((mondayOf(d) - mondayOf(start)) / 86400000);
  // 不把下限钳到 1：学期开始前的日期必须算出 0（或负数），否则会被当成第 1 周，
  // 首页翻到开学前的那几天会错误地显示第一周的课。
  return Math.floor(diff / 7) + 1;
}
function weekDate(week, dayIndex) {
  // 与 weekOfDate 保持同一基准（都从「起始日期所在周的周一」算），
  // 否则起始日期不是周一时，日期条会整体错位几天。
  const start = parseDate(state.startDate);
  const base = start ? mondayOf(start) : mondayOf(new Date());
  return addDays(base, (week - 1) * 7 + dayIndex);
}
function parseWeeks(text) {
  const set = new Set();
  if (!text) return set;
  let s = String(text).replace(/第|周次|周/g, '').replace(/[，,、]/g, ',').replace(/[~—－–至到]/g, '-').replace(/\s/g, '');
  let parity = 'all';
  if (/(单周|单)$/.test(s)) { parity = 'odd'; s = s.replace(/(单周|单)$/, ''); }
  else if (/(双周|双)$/.test(s)) { parity = 'even'; s = s.replace(/(双周|双)$/, ''); }
  s = s.replace(/单周|双周/g, '');
  s.split(',').forEach((part) => {
    const m = part.match(/^(\d{1,2})(?:-(\d{1,2}))?$/);
    if (!m) return;
    const a = +m[1], b = m[2] ? +m[2] : a;
    for (let w = Math.min(a, b); w <= Math.max(a, b); w++) {
      if (parity === 'odd' && w % 2 === 0) continue;
      if (parity === 'even' && w % 2 === 1) continue;
      set.add(w);
    }
  });
  return set;
}
function isActive(course, week) { return parseWeeks(course.weeks).has(week); }
/* 周次集合 → 紧凑文本，例如 [1..8,10,12..14] → "1-8,10,12-14" */
function weeksToText(set) {
  const arr = [...set].filter((n) => n > 0).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < arr.length;) {
    let j = i;
    while (j + 1 < arr.length && arr[j + 1] === arr[j] + 1) j++;
    out.push(j > i ? `${arr[i]}-${arr[j]}` : String(arr[i]));
    i = j + 1;
  }
  return out.join(',');
}
/* 合并「同名 + 同天 + 同节次 + 同地点」的重复记录。
   重复导入同一份 PDF 时，只要周次写法有一点差异（1-16 / 5-18）就会绕过
   isSameCourse 存成两条，两张卡在同一格里重叠——点开看到的是另一条的星期，
   用户会以为「上课时间识别错了」。周次取并集，其余字段补空。 */
function mergeDuplicateCourses(list) {
  const kept = [];
  list.forEach((c) => {
    const same = kept.find((k) => k.name === c.name && +k.day === +c.day
      && +k.start === +c.start && +k.end === +c.end
      && String(k.room || '').trim() === String(c.room || '').trim());
    if (!same) { kept.push(c); return; }
    const weeks = new Set([...parseWeeks(same.weeks), ...parseWeeks(c.weeks)]);
    if (weeks.size) same.weeks = weeksToText(weeks);
    if (!same.teacher && c.teacher) same.teacher = c.teacher;
    same.color = same.color || c.color;
  });
  return kept;
}
function timesConflict(a, b) {
  if (+a.day !== +b.day) return false;
  if (a.start > b.end || b.start > a.end) return false;
  const aw = parseWeeks(a.weeks), bw = parseWeeks(b.weeks);
  return [...aw].some((w) => bw.has(w));
}
function courseConflicts(course, ignoreId) {
  return state.courses.filter((other) => !(ignoreId && other.id === ignoreId) && timesConflict(course, other));
}
/* 同一门课占同一个格子：名称/星期/起始节次都相同就算同一条，不再要求周次写法一致。
   以前要连周次集合都一样才合并，「1-16」和「5-18」会被存成两条，
   两张卡在同一格里重叠，点开看到的是另一条的星期，看着像「时间识别错了」。
   周次差异在合并时取并集。 */
function isSameCourse(a, b) {
  if (!(a && b)) return false;
  if (a.name !== b.name || +a.day !== +b.day || +a.start !== +b.start || +a.end !== +b.end) return false;
  // 教室号不同就是两条课（同一门课分两批上，周次不同、教室不同，合并会丢掉一半教室）。
  // 只到校区（「本部」）或干脆没有教室的，视为同一条，导入时补全即可。
  const num = (v) => (String(v || '').match(/[A-Za-z]{0,3}\d{3,6}[A-Za-z]?/) || [''])[0];
  const na = num(a.room), nb = num(b.room);
  if (na && nb && na !== nb) return false;
  return true;
}
function previewConflicts(i) {
  const c = previewCourses[i];
  if (!c) return [];
  return state.courses.concat(previewCourses.filter((_, j) => j !== i))
    .filter((other) => !isSameCourse(c, other) && timesConflict(c, other));
}
function courseStyle(course, active) {
  const base = active ? (COLORS[course.color] || COLORS.purple) : COLORS.gray;
  return `--bg:${base.bg};--c:${base.c};--line:${base.line}`;
}
/* 卡片文案交给浏览器自然换行：只在中文与字母/数字/括号之间给断行点，
   保证 A(1)、(1-2节)、楼号这类整体不被拆散，@ 紧跟名称末行，地点另起一行 */
function cardBreakHtml(text) {
  return esc(String(text || '').trim())
    .replace(/([\u4e00-\u9fa5])(?=[A-Za-z0-9(（])/g, '$1<wbr>')
    .replace(/([)）A-Za-z0-9])(?=[\u4e00-\u9fa5])/g, '$1<wbr>')
    .replace(/(本部|东区|西区|东网球场|西网球场|体育馆)(?=[A-Za-z0-9])/g, '$1<wbr>');
}
function cardLabelHtml(course, compact) {
  const name = cardBreakHtml(course.name);
  const room = String(course.room || '').trim();
  // 校区 / 教室号分行显示，窄列里教室号不会被折行挤掉；
  // compact 用于同格多门课的小卡片：一行只放得下教室号，校区留给详情页
  const m = room.match(/^(校本部|本部|东区|西区|南校区|北校区|新校区|东网球场|西网球场|体育馆|[东南西北]操场)\s*(.+)$/);
  const roomHtml = m
    ? (compact ? '<span class="rc">' + esc(m[2]) + '</span>'
      : esc(m[1]) + '<br><span class="rc">' + esc(m[2]) + '</span>')
    : esc(room);
  // 名称超出卡片高度时按行截断；地点单独成块固定在底部，任何高度都不会被裁掉
  const nameHtml = name
    ? '<span class="cn">' + name + '\u2060<span class="at">@</span></span>'
    : '<span class="cn"><span class="at">@</span></span>';
  return nameHtml + (roomHtml ? '<span class="cr">' + roomHtml + '</span>' : '');
}
/* 同一个格子里可能同时存在多门课：周次不同的两门课（如 1-8 周的安全课和
   9-16 周的心理课），或者真的撞课。它们的时间范围完全重叠，
   以前都用 left:1px;right:1px 绝对定位，后画的整张盖住先画的，
   看起来就像「这门课根本没显示」。
   这里把竖直方向重叠的课归成一组，一组画成一张卡片、内部上下分行，
   每门课各占一行——列只有 47px 宽，并排两列会把课程名和教室号都裁掉。 */
function packOverlaps(items) {
  const list = items.slice().sort((a, b) => a.top - b.top || b.height - a.height);
  const groups = [];
  let cur = null;
  list.forEach((it) => {
    const bottom = it.top + it.height;
    if (!cur || it.top >= cur.bottom) {
      cur = { items: [], bottom: 0 };
      groups.push(cur);
    }
    cur.items.push(it);
    cur.bottom = Math.max(cur.bottom, bottom);
  });
  return groups;
}
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2200);
}
async function copyText(text, successMsg) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  toast(successMsg);
}
function todayIndex() { return (new Date().getDay() + 6) % 7; }
function visibleDays() { return 7; }
/* ---------------- 渲染：周课表 ---------------- */
function renderWeek() {
  const week = state.viewWeek;
  $('weekLabel').textContent = '第' + week + '周';
  $('termLabel').textContent = state.term;
  $('weekLabel').style.color = week !== currentWeek() ? 'var(--red)' : '';

  // 日期条
  const todayStr = fmtDate(new Date());
  let dateHtml = `<div class="month-tag"><span>${weekDate(week, 0).getMonth() + 1}</span><span>月</span></div>`;
  const days = visibleDays();
  for (let d = 0; d < days; d++) {
    const dt = weekDate(week, d);
    const cls = ['day-head'];
    // 只有“今天”标黑，其余日期不做填充，避免切周后同列被误标
    if (fmtDate(dt) === todayStr) cls.push('today', 'selected');
    dateHtml += `<div class="${cls.join(' ')}" data-day="${d}"><div class="day-name">${WEEK_SHORT[d]}</div><div class="day-num">${dt.getDate()}</div></div>`;
  }
  $('dateBar').innerHTML = dateHtml;
  renderBackBtns();

  // 无课程时显示空状态，不预填任何示例数据
  if (!state.courses.length) {
    $('grid').style.minHeight = ''; // 清掉上次渲染留下的高度，否则空状态被撑到课表高度
    $('grid').innerHTML = `<div class="grid-empty">
      <div class="empty-icon">📚</div>
      <div class="empty-title">还没有课程</div>
      <div class="empty-sub">导入 PDF 课表，或点击右上角 + 手动添加</div>
      <label class="empty-btn file-btn">导入 PDF 课表<input type="file" class="file-input" accept="application/pdf,.pdf" data-import></label>
    </div>`;
    return;
  }

  // 网格：只读取一次节次高度，避免每张卡片触发 getComputedStyle 造成布局抖动
  const rh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rh')) || 68;
  // 「显示 N 节」只用来少滚屏，不能把更晚的课直接吞掉——有课排在第 N 节之后时
  // 网格自动延长到那门课，否则用户看到的就是「这门课根本没导入」。
  const lastUsed = state.courses.reduce((m, c) => Math.max(m, Number(c.end) || 0), 0);
  const total = Math.min(PERIODS.length, Math.max(state.periodCount || 12, lastUsed));
  $('grid').style.minHeight = total * rh + 'px';
  let timeHtml = '';
  PERIODS.slice(0, total).forEach((p) => {
    timeHtml += `<div class="time-slot"><div class="pn">${p.n}</div><div class="tm">${p.s}</div><div class="tm">${p.e}</div></div>`;
  });
  let html = `<div class="time-col">${timeHtml}</div>`;
  const columns = Array.from({ length: days }, () => '');
  for (let d = 0; d < days; d++) {
    let cells = '';
    for (let i = 0; i < total; i++) cells += '<div class="cell"></div>';
    const list = state.courses.filter((c) => Number(c.day) === d && Number(c.start) <= total)
      .sort((a, b) => a.start - b.start || a.end - b.end);
    const cards = [];
    list.forEach((c) => {
      const active = isActive(c, week);
      if (!active && state.showInactive === false) return;
      cards.push({
        c,
        active,
        top: (c.start - 1) * rh + 3,
        height: (Math.min(c.end, total) - c.start + 1) * rh - 6
      });
    });
    packOverlaps(cards).forEach((group) => {
      // 只有一门课：照旧铺满整列
      if (group.items.length === 1) {
        const it = group.items[0];
        const c = it.c;
        columns[d] += `<div class="course-card${it.active ? '' : ' inactive'} rows-${Math.min(6, c.end - c.start + 1)}" style="${courseStyle(c, it.active)};left:1px;right:1px;top:${it.top}px;height:${it.height}px" data-id="${c.id}">
        ${it.active ? '' : '<div class="card-badge">非本周</div>'}
        <div class="card-name">${cardLabelHtml(c)}</div>
      </div>`;
        return;
      }
      // 多门课挤在同一格：一张卡片，内部按课数等分上下排，每门课各占一行，
      // 点哪一行就打开哪一门课的详情
      const top = Math.min(...group.items.map((x) => x.top));
      const bottom = Math.max(...group.items.map((x) => x.top + x.height));
      const n = group.items.length;
      const rowH = (bottom - top) / n;
      const rows = Math.max(1, Math.min(6, Math.round(rowH / rh) + 1));
      const ordered = group.items.slice().sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0));
      let inner = '';
      ordered.forEach((it, i) => {
        const c = it.c;
        // 一行只放得下两三个字，把周次单独占一行标出来，
        // 用户不用点开也能看出「这两门课周次不同」
        const wk = String(c.weeks || '').replace(/周$/, '').trim();
        inner += `<div class="course-card${it.active ? '' : ' inactive'} rows-${rows}" style="${courseStyle(c, it.active)};left:0;right:0;top:calc(${(i * 100 / n).toFixed(3)}% + 1px);height:calc(${(100 / n).toFixed(3)}% - 2px)" data-id="${c.id}">
          ${wk ? `<div class="card-weeks">${esc(wk)}周</div>` : (it.active ? '' : '<div class="card-badge">非本周</div>')}
          <div class="card-name">${cardLabelHtml(c, true)}</div>
        </div>`;
      });
      columns[d] += `<div class="card-stack" style="top:${top}px;height:${bottom - top}px">${inner}</div>`;
    });
    html += `<div class="day-col">${cells}${columns[d]}</div>`;
  }
  $('grid').innerHTML = html;
}

/* ---------------- 左右滑动切换周次 ---------------- */
let swipeLastAt = 0;
let swipeBusy = false;
function maxWeek() {
  return Math.max(25, state.totalWeeks || 25);
}
function gridShift(x, animate, opacity) {
  const g = $('grid');
  if (!g) return;
  g.style.transition = animate ? 'transform .18s cubic-bezier(.22,.8,.28,1), opacity .18s ease-out' : 'none';
  g.style.transform = x ? `translate3d(${x}px,0,0)` : '';
  g.style.opacity = x ? String(opacity == null ? 1 - Math.min(Math.abs(x) / 320, .5) : opacity) : '';
}
function switchWeekBy(delta, animate) {
  const next = Math.min(maxWeek(), Math.max(1, state.viewWeek + delta));
  if (next === state.viewWeek) {
    gridShift(0, true);
    toast(delta > 0 ? '已经是最后一周' : '已经是第一周');
    return;
  }
  const top = $('gridScroll') ? $('gridScroll').scrollTop : 0;
  state.viewWeek = next;
  saveState();
  renderWeek();
  if ($('gridScroll')) $('gridScroll').scrollTop = top;
  if (animate) {
    gridShift(delta > 0 ? 30 : -30, false, .55);
    requestAnimationFrame(() => gridShift(0, true));
  } else {
    gridShift(0, false);
  }
}
function bindWeekSwipe() {
  const el = $('gridScroll');
  if (!el) return;
  let sx = 0, sy = 0, tracking = false, axis = '', width = 0;

  el.addEventListener('touchstart', (e) => {
    if (swipeBusy || e.touches.length !== 1 || state.tab !== 'schedule' || state.scheduleView !== 'week') {
      tracking = false;
      return;
    }
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY;
    tracking = true; axis = '';
    width = el.clientWidth || 360;
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    if (!tracking) return;
    const t = e.touches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (!axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      if (axis === 'y') { tracking = false; gridShift(0, false); return; }
    }
    if (axis !== 'x') return;
    swipeLastAt = Date.now();
    const edge = (dx > 0 && state.viewWeek <= 1) || (dx < 0 && state.viewWeek >= maxWeek());
    const x = dx * (edge ? 0.16 : 0.42);
    const limit = width * 0.4;
    gridShift(Math.max(-limit, Math.min(limit, x)), false);
  }, { passive: true });

  const finish = (e) => {
    if (!tracking) return;
    tracking = false;
    if (axis !== 'x') return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    swipeLastAt = Date.now();
    const pass = Math.abs(dx) > Math.min(64, width * 0.18) && Math.abs(dx) > Math.abs(dy) * 1.15;
    if (!pass) { gridShift(0, true); return; }
    const dir = dx < 0 ? 1 : -1;
    swipeBusy = true;
    gridShift(dir * -Math.max(70, width * 0.22), true, .35);
    setTimeout(() => {
      switchWeekBy(dir, true);
      swipeBusy = false;
    }, 150);
  };

  el.addEventListener('touchend', finish, { passive: true });
  el.addEventListener('touchcancel', () => { tracking = false; gridShift(0, true); swipeBusy = false; }, { passive: true });

  // 滑动后抑制误触，避免松手时把课程卡当成点击
  el.addEventListener('click', (e) => {
    if (Date.now() - swipeLastAt < 320) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

/* 切回本周 / 切回今天 浮动按钮 */
function renderBackBtns() {
  const cw = currentWeek();
  const isToday = state.viewWeek === cw && state.selectedDay === todayIndex();
  const weekBtn = $('weekBackBtn');
  const dayBtn = $('dayBackBtn');
  if (weekBtn) weekBtn.classList.toggle('hidden', state.viewWeek === cw || state.tab !== 'schedule' || state.scheduleView !== 'week');
  if (dayBtn) dayBtn.classList.toggle('hidden', isToday || state.tab !== 'schedule' || state.scheduleView !== 'day');
}

/* ---------------- 渲染：日课表 ---------------- */
function renderDay() {
  const week = state.viewWeek;
  const day = state.selectedDay;
  const dt = weekDate(week, day);
  $('weekLabel').textContent = '第' + week + '周';
  $('weekLabel').style.color = week !== currentWeek() ? 'var(--red)' : '';
  $('dayTitle').textContent = `${dt.getMonth() + 1}月${dt.getDate()}日 ${WEEK_NAMES[day]}`;
  renderBackBtns();

  const list = state.courses.filter((c) => Number(c.day) === day).sort((a, b) => a.start - b.start);
  // 空状态按「实际会画出来的课」判断：非本周课被隐藏时也不能留一片空白
  const shown = list.filter((c) => state.showInactive !== false || isActive(c, week));
  let html = shown.length ? '' : `<div class="day-empty">${list.length ? '这一天的课程都不在本周' : '这一天没有课程'}</div>`;
  list.forEach((c) => {
    const active = isActive(c, week);
    if (!active && state.showInactive === false) return;
    html += `<div class="day-row">
      <div class="day-time">
        <span>${periodAt(c.start).s}</span><span class="dash"></span><span>${periodAt(c.end).e}</span>
      </div>
      <div class="day-card ${active ? '' : 'inactive'}" style="${courseStyle(c, active)}" data-id="${c.id}">
        <div class="dc-top">
          <div class="dc-name">${esc(c.name)}</div>
          <div class="dc-badge">第${c.start}-${c.end}节</div>
        </div>
        <div class="dc-bottom">
          <span>${esc(c.room || '未排地点')}</span>
          <span class="dc-teacher">${esc(c.teacher || '')}</span>
        </div>
      </div>
    </div>`;
  });
  $('dayScroll').innerHTML = html;
}

/* ---------------- 渲染：首页（今日课程） ---------------- */
function renderHome() {
  const today = new Date();
  // 日期条：以今天为基准前后连续 5 周，可横向滑动
  const base = addDays(mondayOf(today), -7);
  const lastDay = addDays(base, 34);
  let sel = parseDate(state.selectedDate) || today;
  // 选中的日期滑出日期条范围时（隔一两天再打开很常见）回到今天，
  // 否则列表在显示某天的课、日期条上却没有任何选中项。
  // 必须按「日期字符串」比较：base/lastDay 继承了当前时分秒，
  // 而 parseDate 出来的是 00:00，直接用 Date 比会把日期条第一天误判成越界，
  // 点第一天就跳回今天。
  const selStr = fmtDate(sel);
  if (selStr < fmtDate(base) || selStr > fmtDate(lastDay)) {
    sel = today;
    state.selectedDate = fmtDate(today);
  }
  let bar = '';
  for (let i = 0; i < 35; i++) {
    const d = addDays(base, i);
    const ds = fmtDate(d);
    const cls = ['hd-chip'];
    if (ds === state.selectedDate) cls.push('selected');
    if (ds === fmtDate(today)) cls.push('today');
    bar += `<div class="${cls.join(' ')}" data-date="${ds}"><span>${WEEK_EN[(d.getDay() + 6) % 7]}</span><b>${String(d.getDate()).padStart(2, '0')}</b><i class="dot"></i></div>`;
  }
  $('homeDateBar').innerHTML = bar;

  const week = weekOfDate(sel);
  const dayIdx = (sel.getDay() + 6) % 7;
  const list = state.courses
    .filter((c) => Number(c.day) === dayIdx && isActive(c, week))
    .sort((a, b) => a.start - b.start);

  let html = list.length ? '' : `<div class="home-empty">${fmtDate(sel) === fmtDate(today) ? '今天' : '这一天'}没有课程<br>点右上角进入课表查看整周安排</div>`;
  list.forEach((c) => {
    html += `<div class="home-row">
      <div class="home-time">
        <span class="hp">${c.start}-${c.end}节</span>
        <span>${periodAt(c.start).s}</span>
        <span>${periodAt(c.end).e}</span>
      </div>
      <div class="home-card" data-id="${c.id}">
        <div class="hc-name">${esc(c.name)}</div>
        <div class="hc-meta">上课地点：<span>${esc(c.room || '未排地点')}</span></div>
        <div class="hc-meta">上课老师：<span>${esc(c.teacher || '—')}</span></div>
      </div>
    </div>`;
  });
  $('homeList').innerHTML = html;

  // 选中日期滚动到可见位置（等元素真正显示后再计算）
  requestAnimationFrame(centerHomeChip);
}
function centerHomeChip() {
  const barEl = $('homeDateBar');
  if (!barEl || barEl.offsetParent === null) return;
  const chip = barEl.querySelector('.hd-chip.selected');
  if (!chip) return;
  barEl.scrollLeft = chip.offsetLeft - barEl.clientWidth / 2 + chip.offsetWidth / 2;
}

/* ---------------- 渲染：设置页 ---------------- */
function setAppIcons() {
  const src = assetUrl('icon-192.png');
  document.querySelectorAll('img[data-app-icon]').forEach((img) => { if (img.getAttribute('src') !== src) img.src = src; });
}
function renderSettings() {
  setAppIcons();
  // 正在输入时不要覆盖，否则点了别处的按钮会把没保存的字冲掉
  if (document.activeElement !== $('termInput')) $('termInput').value = state.term;
  if (document.activeElement !== $('startDateInput')) $('startDateInput').value = state.startDate;
  const cw = currentWeek();
  $('weekCalcHint').textContent = `按此日期计算，当前是第${cw}周${state.currentWeekOverride ? '（当前周已手动修改）' : ''}。`;
  const list = state.courses;
  $('courseCount').textContent = `共 ${list.length} 门`;
  if (!list.length) {
    $('courseManageList').innerHTML = '<div class="empty-tip">暂无课程，先导入 PDF 或手动添加吧。</div>';
  } else {
    $('courseManageList').innerHTML = list.map((c) => `
      <div class="manage-item" style="--c:${(COLORS[c.color] || COLORS.purple).c}">
        <div class="manage-swatch"></div>
        <div class="manage-info"><b>${esc(c.name)}</b><span>${WEEK_NAMES[c.day]} 第${c.start}-${c.end}节 · ${esc(c.weeks)}周 · ${esc(c.room || '')}</span></div>
        <button class="manage-del" data-id="${c.id}" title="删除">×</button>
      </div>`).join('');
    $('courseManageList').querySelectorAll('.manage-del').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = state.courses.find((x) => x.id === btn.dataset.id);
        if (c && confirm(`删除「${c.name}」？`)) {
          state.courses = state.courses.filter((x) => x.id !== btn.dataset.id);
          saveState(); renderAll(); toast('已删除');
        }
      });
    });
  }
}

/* ---------------- 总体渲染 / Tab ---------------- */
const ICON_TO_DAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="4" y="4.6" width="16" height="15" rx="3.2"/><path d="M4 9.6h16M8.6 4.6v15"/></svg>';
const ICON_TO_WEEK = '<span class="week-glyph">周</span>';

function updateViewVisibility() {
  const tab = ['home', 'schedule', 'settings'].includes(state.tab) ? state.tab : 'schedule';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  $('app').dataset.tab = tab;
  $('homeView').classList.toggle('hidden', tab !== 'home');
  $('weekView').classList.toggle('hidden', !(tab === 'schedule' && state.scheduleView === 'week'));
  $('dayView').classList.toggle('hidden', !(tab === 'schedule' && state.scheduleView === 'day'));
  $('settingsView').classList.toggle('hidden', tab !== 'settings');

  const isSettings = tab === 'settings';
  $('weekTitleBtn').classList.toggle('plain', isSettings);
  $('weekLabel').textContent = isSettings ? '设置' : '第' + state.viewWeek + '周';
  $('weekLabel').style.color = isSettings ? '' : (state.viewWeek !== currentWeek() ? 'var(--red)' : '');
  $('termLabel').textContent = state.term;
  $('viewToggleBtn').innerHTML = state.scheduleView === 'week' ? ICON_TO_DAY : ICON_TO_WEEK;
  renderBackBtns();
}
/* 只重画当前可见视图：数据变更时不再一次性重建首页/日课表/设置三个隐藏视图 */
function currentViewName() {
  if (state.tab === 'home') return 'home';
  if (state.tab === 'settings') return 'settings';
  return state.scheduleView === 'day' ? 'day' : 'week';
}
function renderCurrentView() {
  const name = currentViewName();
  if (name === 'home') renderHome();
  else if (name === 'day') renderDay();
  else if (name === 'settings') renderSettings();
  else renderWeek();
  updateViewVisibility();
}
function renderAll() { renderCurrentView(); }
function switchTab(tab) {
  const next = ['home', 'schedule', 'settings'].includes(tab) ? tab : 'schedule';
  state.tab = next;
  saveState();
  // 切换视图时只渲染目标视图，且数据未变时复用已渲染内容
  renderCurrentView();
  if (next === 'home') requestAnimationFrame(centerHomeChip);
  $('main').scrollTop = 0;
}

/* ---------------- 周次弹层 ---------------- */
function renderWeekGrid() {
  const cw = currentWeek();
  let html = '';
  for (let w = 1; w <= 25; w++) {
    const cls = ['week-cell'];
    if (w === state.viewWeek) cls.push('selected');
    if (w === cw) cls.push('current');
    html += `<div class="${cls.join(' ')}" data-week="${w}">${w === cw ? '本周' : w}</div>`;
  }
  $('weekGrid').innerHTML = html;
}

/* ---------------- 课表设置抽屉 ---------------- */
const THEMES = ['default', 'blue', 'warm'];
function drawerCaption() {
  return `课表设置（${String(state.term).replace(/\s+/, '学年 ')}）`;
}
function openDrawer() {
  $('drawerCap').textContent = drawerCaption();
  $('drawerPeriods').textContent = state.periodCount + ' 节';
  const sw = $('drawerInactive');
  sw.checked = state.showInactive !== false;
  sw.closest('.switch').classList.toggle('on', sw.checked);
  $('drawerMask').classList.add('show');
  $('drawer').classList.add('show');
  $('drawer').setAttribute('aria-hidden', 'false');
}
function closeDrawer() {
  $('drawerMask').classList.remove('show');
  $('drawer').classList.remove('show');
  $('drawer').setAttribute('aria-hidden', 'true');
}
function applyTheme() {
  document.body.classList.remove('theme-blue', 'theme-warm');
  if (state.theme === 'blue') document.body.classList.add('theme-blue');
  if (state.theme === 'warm') document.body.classList.add('theme-warm');
}

/* ---------------- 个性换肤：主题面板 + 背景照片 ---------------- */
function applyBackground() {
  const phone = document.querySelector('.phone');
  const on = !!state.background;
  if (phone) phone.classList.toggle('has-bg', on);
  if (on) document.documentElement.style.setProperty('--bg-image', 'url("' + state.background + '")');
  else document.documentElement.style.removeProperty('--bg-image');
}
function renderSkin() {
  document.querySelectorAll('#themeOptions .theme-opt').forEach((b) => {
    b.classList.toggle('selected', b.dataset.theme === state.theme);
  });
  const wrap = $('bgPreviewWrap');
  wrap.hidden = !state.background;
  if (state.background) $('bgPreview').src = state.background;
}
function openSkinSheet() {
  closeDrawer();
  renderSkin();
  openSheet('skin');
}
function setTheme(theme) {
  if (!THEMES.includes(theme)) return;
  state.theme = theme;
  applyTheme();
  saveState();
  renderSkin();
  toast({ default: '已切换为默认主题', blue: '已切换为浅蓝主题', warm: '已切换为暖米主题' }[theme]);
}
/* 手机照片动辄好几 MB，直接塞 localStorage 会超配额。
   先按最长边 1400 缩放，再逐步降 JPEG 质量 / 尺寸，压到 800KB 以内。 */
function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        try {
          const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
          if (!iw || !ih) throw new Error('empty image');
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext && canvas.getContext('2d');
          if (!ctx) throw new Error('no canvas');
          let maxSide = 1400;
          const draw = () => {
            const scale = Math.min(1, maxSide / Math.max(iw, ih));
            canvas.width = Math.max(1, Math.round(iw * scale));
            canvas.height = Math.max(1, Math.round(ih * scale));
            // JPEG 不支持透明，先用白底铺平，避免透明 PNG 变黑块
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
          };
          draw();
          let q = 0.82, out = canvas.toDataURL('image/jpeg', q);
          while (out.length > 800000 && q > 0.45) { q -= 0.12; out = canvas.toDataURL('image/jpeg', q); }
          while (out.length > 800000 && maxSide > 640) {
            maxSide = Math.round(maxSide * 0.75);
            draw(); q = 0.7;
            out = canvas.toDataURL('image/jpeg', q);
          }
          resolve(out);
        } catch (e) { reject(e); }
      };
      im.onerror = () => reject(new Error('decode failed'));
      im.src = fr.result;
    };
    fr.onerror = () => reject(new Error('read failed'));
    fr.readAsDataURL(file);
  });
}
async function setBackgroundFromFile(file) {
  if (!file) return;
  if (!/^image\//.test(file.type || '')) { toast('请选择图片文件'); return; }
  if (file.size > 25 * 1024 * 1024) { toast('照片太大，请选择 25MB 以内的图片'); return; }
  toast('正在处理照片…');
  try {
    const data = await compressPhoto(file);
    const prev = state.background;
    state.background = data;
    if (!saveState()) {
      state.background = prev;
      saveState();
      applyBackground(); renderSkin();
      toast('本机存储空间不足，请换一张小一点的照片');
      return;
    }
    applyBackground(); renderSkin();
    toast('背景照片已应用');
  } catch (e) {
    toast('照片读取失败，请换一张试试');
  }
}
function clearBackground() {
  state.background = '';
  saveState();
  applyBackground(); renderSkin();
  toast('已清除背景照片');
}
/* 弹层层级：越靠后打开的越高，但固定顺序避免「详情→编辑」时被上一个盖住 */
const SHEET_Z = { week: 62, setup: 64, detail: 66, install: 68, add: 70, skin: 72 };
function openSheet(name) {
  // 同一时刻只允许一个弹层。详情点「编辑课程」会连续开关两个弹层，
  // 上一个收起时 visibility 要等 0.26s 动画结束才隐藏，
  // 在部分安卓 WebView 里会盖住新弹层，用户看到的就是「点了没反应」。
  Object.keys(SHEET_Z).forEach((n) => {
    if (n === name) return;
    const bar = $(n + 'Backdrop'), sheet = $(n + 'Sheet');
    if (bar) { bar.classList.remove('show'); bar.style.zIndex = ''; }
    if (sheet) { sheet.classList.remove('show'); sheet.style.zIndex = ''; }
  });
  const backdrop = $(name + 'Backdrop'), sheet = $(name + 'Sheet');
  if (backdrop) { backdrop.style.zIndex = SHEET_Z[name] - 1; backdrop.classList.add('show'); }
  if (sheet) { sheet.style.zIndex = SHEET_Z[name]; sheet.classList.add('show'); }
}
function closeSheet(name) {
  $(name + 'Backdrop').classList.remove('show');
  $(name + 'Sheet').classList.remove('show');
  // 首次引导弹窗一旦关闭就不再重复弹出
  if (name === 'setup' && !state.setupDone) {
    state.setupDone = true;
    saveState();
  }
}
['week', 'add', 'detail', 'setup', 'install', 'skin'].forEach((name) => {
  $(name + 'Backdrop').addEventListener('click', () => closeSheet(name));
});

/* ---------------- 添加到手机桌面 ---------------- */
let deferredPrompt = null;
let installPlatform = 'android';
const INSTALL_STEPS = {
  ios: [
    '用 <b>Safari</b> 打开课表网址（微信 / QQ 内置浏览器不支持）',
    '点击屏幕底部中间的「分享」按钮 <b>↗</b>',
    '在列表中下滑，选择「添加到主屏幕」',
    '点右上角「添加」，桌面就会出现晨的课表图标'
  ],
  android: [
    '用 <b>Chrome / Edge</b> 打开课表网址',
    '点击浏览器右上角的「⋮」菜单',
    '选择「安装应用」或「添加到主屏幕」',
    '确认后桌面出现晨的课表图标'
  ]
};
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
/* 微信/QQ/微博等内置浏览器无法安装 PWA，需引导用系统浏览器打开 */
function isInAppBrowser() {
  const ua = navigator.userAgent.toLowerCase();
  return /micromessenger|mqqbrowser|weibo|baiduboxapp|ucbrowser|quark|alipayclient|dingtalk/.test(ua);
}
function inAppBrowserName() {
  const ua = navigator.userAgent.toLowerCase();
  if (/micromessenger/.test(ua)) return '微信';
  if (/alipayclient/.test(ua)) return '支付宝';
  if (/dingtalk/.test(ua)) return '钉钉';
  if (/mqqbrowser| qq\//.test(ua)) return 'QQ';
  if (/weibo/.test(ua)) return '微博';
  return '当前应用内浏览器';
}
function detectPlatform() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'android';
}
function refreshInstallCard() {
  const btn = $('installBtn');
  if (isStandalone()) {
    btn.textContent = '已在桌面运行';
    btn.disabled = true;
    $('installDesc').textContent = '当前已从桌面图标启动，无需重复添加';
  } else {
    btn.textContent = '添加到手机桌面';
    btn.disabled = false;
    $('installDesc').textContent = location.protocol === 'file:'
      ? '本地文件无法安装，请用手机浏览器打开在线网址后添加'
      : isInAppBrowser()
        ? `当前在${inAppBrowserName()}内，需先在系统浏览器打开`
        : '像 App 一样全屏打开，点桌面图标直接进入课表';
  }
}
function renderInstallSheet() {
  document.querySelectorAll('.ptab').forEach((el) => el.classList.toggle('active', el.dataset.pf === installPlatform));
  const inApp = isInAppBrowser() && !isStandalone();
  let steps;
  if (inApp) {
    const name = inAppBrowserName();
    steps = [
      `你现在是在<b>${name}</b>内置浏览器中打开，它不支持安装到桌面`,
      `点右上角「···」菜单，选择<b>「在浏览器打开」</b>`,
      installPlatform === 'ios'
        ? '在系统 Safari 中，点底部分享 ↗ →「添加到主屏幕」'
        : '在系统 Chrome / Edge 中，点菜单 →「安装应用 / 添加到主屏幕」',
      '添加后回到桌面，点晨的课表图标即可全屏打开'
    ];
  } else {
    steps = INSTALL_STEPS[installPlatform].slice();
  }
  $('installSteps').innerHTML = steps
    .map((s, i) => `<li><span class="step-no">${i + 1}</span><span>${s}</span></li>`).join('');
  const canAuto = installPlatform === 'android' && !!deferredPrompt && location.protocol.startsWith('http') && !inApp;
  $('installNowBtn').hidden = !canAuto;
  $('installTip').innerHTML = isStandalone()
    ? '当前已从桌面图标启动，无需重复添加。'
    : inApp
      ? `<b style="color:#d97706">必须先在系统浏览器中打开</b>，${inAppBrowserName()}内无法安装。`
      : location.protocol === 'file:'
        ? '你现在打开的是本地文件，浏览器无法安装。请先使用在线网址，再按上面步骤操作。'
        : canAuto ? '点「立即安装」可一步完成；也可以按上面步骤手动添加。' : '课程数据保存在浏览器本地，添加桌面图标后不会丢失。';
}
function openInstallSheet() {
  // 任何子步骤失败都不能挡住弹层本身，否则用户看到的就是「点了没反应」
  try { setAppIcons(); } catch (e) { console.error('setAppIcons', e); }
  installPlatform = detectPlatform();
  try { renderInstallSheet(); } catch (e) { console.error('renderInstallSheet', e); }
  openSheet('install');
}
async function doInstall() {
  // 没有原生安装事件时不要静默返回，否则用户点了会觉得「没反应」
  if (!deferredPrompt) { toast('请按上面的步骤手动添加'); return; }
  const prompt = deferredPrompt;
  try {
    prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice && choice.outcome === 'accepted') {
      deferredPrompt = null;
      toast('已添加到手机桌面');
      refreshInstallCard();
      closeSheet('install');
      return;
    }
    // 用户取消：保留事件，弹层留着让他改用手动步骤
    deferredPrompt = prompt;
    toast('已取消，可按上面步骤手动添加');
  } catch (e) {
    // 浏览器拒绝原生安装框：不能白点，退回手动指引
    deferredPrompt = prompt;
    toast('请按上面的步骤手动添加');
  }
}

/* ---------------- 课程详情 / 编辑 ---------------- */
function openDetail(id) {
  const c = state.courses.find((x) => x.id === id);
  if (!c) return;
  // 首页看的是某一天，状态要按那一天所在的周次判断；课表页按当前查看的周
  const onHome = state.tab === 'home';
  const contextWeek = onHome && state.selectedDate
    ? weekOfDate(parseDate(state.selectedDate) || new Date())
    : state.viewWeek;
  const active = isActive(c, contextWeek);
  $('detailBar').style.background = (COLORS[c.color] || COLORS.purple).c;
  $('detailName').textContent = c.name;
  $('detailTime').textContent = `${WEEK_NAMES[c.day] || '未知星期'} 第${c.start}-${c.end}节 (${periodAt(c.start).s}-${periodAt(c.end).e})`;
  $('detailRoom').textContent = c.room || '未排地点';
  $('detailTeacher').textContent = c.teacher || '—';
  $('detailWeeks').textContent = c.weeks + '周';
  const onText = active ? (onHome ? '当天有课' : '本周上课') : (onHome ? '当天没课' : '本周不上课');
  $('detailStatus').innerHTML = `<span class="status-pill ${active ? 'on' : 'off'}">${onText}</span>`;
  $('detailEditBtn').onclick = () => { closeSheet('detail'); openAdd(id); };
  $('detailDeleteBtn').onclick = () => {
    if (confirm(`删除「${c.name}」？`)) {
      state.courses = state.courses.filter((x) => x.id !== id);
      saveState(); closeSheet('detail'); renderAll(); toast('已删除');
    }
  };
  openSheet('detail');
}
function openAdd(id) {
  // 允许直接传课程对象，统一取 id——否则 find 匹配不上会静默变成「新增一门空课」
  if (id && typeof id === 'object') id = id.id;
  editingId = id || null;
  const c = id ? state.courses.find((x) => x.id === id) : null;
  $('addSheetTitle').textContent = c ? '编辑课程' : '添加课程';
  $('fName').value = c ? c.name : '';
  $('fTeacher').value = c ? c.teacher || '' : '';
  $('fRoom').value = c ? c.room || '' : '';
  $('fDay').value = c ? c.day : state.selectedDay;
  $('fStart').value = c ? c.start : 1;
  $('fEnd').value = c ? c.end : 2;
  $('fWeeks').value = c ? c.weeks : '1-16';
  formColor = c ? (c.color || 'purple') : 'purple';
  $('deleteCourseBtn').hidden = !c;
  renderColorPicker();
  updateAddHint();
  openSheet('add');
}
function renderColorPicker() {
  $('colorPicker').innerHTML = COLOR_KEYS.map((k) =>
    `<div class="color-dot ${k === formColor ? 'selected' : ''}" data-color="${k}" style="background:${COLORS[k].bg};box-shadow:inset 0 0 0 2px ${COLORS[k].c}"></div>`
  ).join('');
  $('colorPicker').querySelectorAll('.color-dot').forEach((el) => {
    el.addEventListener('click', () => { formColor = el.dataset.color; renderColorPicker(); });
  });
}
function updateAddHint() {
  const set = parseWeeks($('fWeeks').value);
  const arr = [...set].sort((a, b) => a - b);
  $('addWeekHint').textContent = arr.length ? `共 ${arr.length} 周：${arr.slice(0, 12).join('、')}${arr.length > 12 ? '…' : ''}` : '周次格式示例：1-16、1-16双、1,3,5,7-9';
}

/* ---------------- PDF / 文字解析 ---------------- */
function initPdfWorker() {
  if (pdfReadyPromise) return pdfReadyPromise;
  pdfReadyPromise = (async () => {
    if (!window.pdfjsLib) await loadScript(assetUrl('vendor/pdf.min.js'));
    if (location.protocol === 'file:') {
      // file:// 下独立 worker 会被浏览器拦截，使用内嵌 worker 生成的 blob URL
      if (!window.PDF_WORKER_CODE) await loadScript(assetUrl('vendor/pdf.worker.bundle.js'));
      const blob = new Blob([window.PDF_WORKER_CODE], { type: 'text/javascript' });
      pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
    } else {
      pdfjsLib.GlobalWorkerOptions.workerSrc = assetUrl('vendor/pdf.worker.min.js');
    }
    return true;
  })().catch((e) => { pdfReadyPromise = null; throw e; });
  return pdfReadyPromise;
}
function initOcrLib() {
  if (ocrReadyPromise) return ocrReadyPromise;
  ocrReadyPromise = (async () => {
    if (!window.Tesseract) await loadScript(assetUrl('vendor/ocr/tesseract.min.js'));
    return true;
  })().catch((e) => { ocrReadyPromise = null; throw e; });
  return ocrReadyPromise;
}

/* CID 字体（如 STSong-Light / UniGB-UCS2-H）需要 CMap 才能解出中文。
   学校企业微信导出的课表正是这种字体：没有 CMap 时文字层为空、页面渲染全白。 */
function pdfDocOptions(data) {
  let cMapUrl = 'vendor/cmaps/';
  try { cMapUrl = new URL('vendor/cmaps/', document.baseURI).href; } catch (e) {}
  return { data, cMapUrl, cMapPacked: true, useSystemFonts: true };
}

async function extractPdfItems(file) {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument(pdfDocOptions(new Uint8Array(buf))).promise;
  const items = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    tc.items.forEach((it) => {
      const s = String(it.str || '').trim();
      if (!s) return;
      const tf = it.transform || [1, 0, 0, 1, 0, 0];
      // 旋转坐标系的 PDF：transform 是文本空间坐标，需经 viewport 变换得到屏幕坐标
      let sx = tf[4], sy = tf[5];
      try {
        const t = pdfjsLib.Util.transform(viewport.transform, tf);
        sx = t[4]; sy = t[5];
      } catch (e) {}
      items.push({ s, x: sx, y: sy, w: it.width || 0, page: p });
    });
  }
  return items;
}
function groupLines(items, tol = 3) {
  const lines = [];
  [...items].sort((a, b) => b.y - a.y).forEach((it) => {
    const line = lines.find((l) => Math.abs(l.y - it.y) <= tol);
    if (line) { line.items.push(it); line.y = (line.y * (line.items.length - 1) + it.y) / line.items.length; }
    else lines.push({ y: it.y, items: [it] });
  });
  lines.forEach((l) => l.items.sort((a, b) => a.x - b.x));
  return lines;
}
function isDayHeader(text) {
  return /星期[一二三四五六日天]|周[一二三四五六日天]|Mon|Tue|Wed|Thu|Fri|Sat|Sun/i.test(text);
}
/* 节次标记：企业微信版式常见「(1-2节)」，也有 PDF 直接写「1-2节」。
   两种写法都必须走密集解析器，否则会退回按左侧标签的分行解析器而整体错节。 */
function periodMarkOf(s) {
  return String(s || '').match(/(?:\(\s*)?(\d{1,2})\s*[-~—]\s*(\d{1,2})\s*节\s*(?:\))?/);
}
function hasPeriodMark(s) { return !!periodMarkOf(s); }
/* 由表头文字和 x 坐标拟合 7 天的列位置。
   学校课表经常只印有课的那几天（例如只有周一/周三/周五），
   此时如果按「第几列」数，后面的课会整体挪一天；而只在表头≥4天才解析，
   则整页课全部丢失。这里用已知表头的「星期差 / 坐标差」推出列宽并外推缺的列。 */
function fitDaySlots(headers) {
  const known = (headers || []).filter((h) => h && h.day >= 0 && Number.isFinite(h.sx));
  if (!known.length) return { slots: [], colW: 0 };
  const sorted = [...known].sort((a, b) => a.day - b.day);
  let colW = 0;
  const span = sorted[sorted.length - 1].day - sorted[0].day;
  if (span > 0) colW = (sorted[sorted.length - 1].sx - sorted[0].sx) / span;
  if (!(colW > 1)) {
    const gaps = sorted.slice(1).map((h, i) => h.sx - sorted[i].sx).filter((g) => g > 1);
    colW = gaps.length ? Math.min(...gaps) : 100;
  }
  // 每个已知表头都能反推一个 x0，取平均抗单点误差
  const x0 = known.reduce((sum, h) => sum + (h.sx - h.day * colW), 0) / known.length;
  const slots = Array.from({ length: 7 }, (_, day) => ({ day, sx: x0 + day * colW }));
  return { slots, colW };
}
/* 表头文字 → 星期序号（0=周一）。认不出来返回 -1，由调用方退回按列顺序编号。 */
function dayIndexOfText(text) {
  const m = String(text || '').match(/(?:星期|周)\s*([一二三四五六日天])/);
  if (m) return '一二三四五六日'.indexOf(m[1] === '天' ? '日' : m[1]);
  const en = String(text || '').match(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i);
  if (en) return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(en[1].toLowerCase());
  return -1;
}
const TEACHER_BAD = /实验|上机|理论|实践|课程|教学|考试|设计|实习|讲座|研讨|自习|习题|期中|期末|答疑|课程设计/;
const COMPOUND_SURNAMES = '欧阳|司马|上官|诸葛|东方|皇甫|尉迟|公孙|慕容|长孙|宇文|司徒|令狐|夏侯|南宫|独孤|端木|皇甫';
function looksLikeTeacher(name) {
  const t = String(name || '').trim();
  if (t.length < 2 || t.length > 4) return false;
  if (TEACHER_BAD.test(t)) return false;
  if (COMPOUND_SURNAMES.indexOf(t.slice(0, 2)) >= 0) return true;
  return COMMON_SURNAMES.indexOf(t[0]) >= 0;
}
function parseCellText(text) {
  // 周次从原文里取（原文的词之间是空格分隔的单元格文本项），
  // 这样「形势与政策1」这种末尾带数字的课名不会和后面的「1-10周」粘成「11-10」
  const raw = String(text || '')
    .replace(/（/g, '(').replace(/）/g, ')')
    .replace(/[，、;；]/g, ',').replace(/[~—－–至到]/g, '-')
    .replace(/\s+/g, ' ').trim();
  const weeks = extractWeeks(raw);
  let s = raw;
  if (weeks) s = s.replace(WEEKS_RE, ' ');
  s = s.replace(/单周|双周/g, ' ');
  s = s.replace(/([\u4e00-\u9fa5])([A-Za-z0-9])/g, '$1 $2')
       .replace(/([A-Za-z0-9])([\u4e00-\u9fa5])/g, '$1 $2');
  // 剩余的“1-2”这类数字对是表格左侧节次标签，不是课程内容
  s = s.replace(/\d{1,2}\s*-\s*\d{1,2}/g, ' ');

  let room = '';
  let rm = s.match(/(?:校本部|本部|未排地点|[\u4e00-\u9fa5]{1,6}(?:楼|馆|场|中心|教室|网球场|操场))[^\u4e00-\u9fa5]{0,2}[A-Za-z0-9]{0,8}/);
  if (rm) { room = rm[0].trim(); s = s.replace(rm[0], ' '); }
  else if (/未排地点/.test(s)) { room = '未排地点'; s = s.replace(/未排地点/g, ' '); }
  else {
    rm = s.match(/[A-Za-z0-9]{4,8}/);
    if (rm) { room = rm[0]; s = s.replace(rm[0], ' '); }
  }
  // 地点只到校区（如「本部」）而教室号被分行/分列拆走时，从整格里补回来
  if (room && !/\d/.test(room) && room !== '未排地点') {
    const num = roomNumberIn(s) || roomNumberIn(text);
    if (num) room = room + ' ' + num;
  }
  const black = /^(本部|校本部|教室|教师|老师|上课|星期|周次|学分|学时|课程|期末|考试|第|节)$/;
  const runs = [...s.matchAll(/[\u4e00-\u9fa5]{2,}/g)].map((x) => x[0]).filter((t) => !black.test(t));
  let teacher = '';
  if (runs.length >= 2) {
    const last = runs[runs.length - 1];
    // 只把「像人名」的最后一段当老师：姓是常见姓、长度 2-4、不是「实验/上机」这类词。
    // 否则「中国近现代史 纲要」这种被空格拆开的课程名会把后半截当成老师，名字被截断。
    if (looksLikeTeacher(last)) {
      teacher = last;
      s = s.replace(teacher, ' ');
    }
  }
  const name = s.replace(/[\s,，、。.]+/g, ' ').trim().slice(0, 60);
  return {
    name: name || teacher || '未识别课程',
    room: room || '',
    teacher: teacher || '',
    weeks: weeks || '1-16'
  };
}
/* 周次表达式的唯一识别口：「1-16周」「1-8,10-16周」「1-16周双」「1-16周(单)」。
   数字之间允许空格（OCR 常有空格），但区间列表必须用逗号分隔——
   这样「形势与政策1」这种末尾带数字的课名不会和后面的「1-10周」粘成「11-10」。 */
const WEEKS_RE = /((?:\d{1,2}(?:\s*-\s*\d{1,2})?)(?:\s*,\s*\d{1,2}(?:\s*-\s*\d{1,2})?)*)\s*(?:周|屈|吾|呆)\s*(?:\((单|双)\)|(单|双))?/;
/* 从文本里取出完整周次表达式。
   以前只认第一个区间，像「1-8,10-16」会被截成「1-8」，
   空掉的那几周就被当成「这门课没排」。 */
function extractWeeks(text) {
  const s = String(text || '')
    .replace(/（/g, '(').replace(/）/g, ')')
    .replace(/[，、;；]/g, ',')
    .replace(/[~—－–至到]/g, '-');
  let weeks = '';
  const m = s.match(WEEKS_RE);
  if (m) {
    const parts = m[1].split(',').map((p) => p.replace(/\s/g, ''))
      .filter((p) => /^\d{1,2}(-\d{1,2})?$/.test(p));
    weeks = parts.join(',');
    const parity = m[2] || m[3];
    if (parity) weeks += parity;
  }
  if (!weeks) {
    const one = s.match(/第\s*(\d{1,2})\s*周/);
    if (one) weeks = String(+one[1]);
  }
  if (weeks && !/[单双]$/.test(weeks)) {
    if (/单周/.test(s)) weeks += '单';
    else if (/双周/.test(s)) weeks += '双';
  }
  return weeks;
}
/* 旧版简单文字课表（课程名/周次/教室/教师分行，节次靠左侧 1-2/3-4 标签）。
   节次必须读左侧标签，不能按「第几排」的顺序编号：某一排某天没课、
   或某门课跨两排时，顺序编号会让后面所有课整体错节，表现就是「时间识别出错」。 */
function parsePdfToCoursesLegacy(items) {
  parseNotes = [];
  const out = [];
  const pages = {};
  items.forEach((it) => { (pages[it.page] = pages[it.page] || []).push(it); });
  Object.values(pages).forEach((pageItems) => {
    const lines = groupLines(pageItems, 3);
    let headerIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].items.filter((x) => isDayHeader(x.s)).length >= 4) { headerIdx = i; break; }
    }
    if (headerIdx < 0) return;
    const headerY = lines[headerIdx].y;
    const dayTokens = lines[headerIdx].items.filter((it) => isDayHeader(it.s)).sort((a, b) => a.x - b.x);
    // 星期按表头文字认（星期三就是第 3 天），不能按「第几列」数：
    // PDF 只印有课的那几天时，按列数会让后面所有课整体挪一天
    const rawSlots = [];
    dayTokens.forEach((t) => {
      let d = dayIndexOfText(t.s);
      if (d < 0) { d = 0; while (rawSlots.some((sl) => sl.day === d)) d++; }
      if (!rawSlots.some((sl) => sl.day === d)) rawSlots.push({ sx: t.x, day: d });
    });
    let fit = fitDaySlots(rawSlots);
    if (!fit.slots.length) {
      // 表头文字全认不出来时，用表头 token 的间距拟合，而不是拿正文 min/max 拉伸整张表
      const xs = dayTokens.map((t) => t.x).sort((a, b) => a - b);
      fit = fitDaySlots(xs.map((x, i) => ({ sx: x, day: i })));
    }
    const slots = fit.slots;
    const dayXs = slots.map((s) => s.sx);
    const colW = fit.colW;
    const leftLimit = dayXs[0] - colW / 2;
    const body = pageItems.filter((it) => it.y > headerY + 2 && !isDayHeader(it.s));

    // 左侧「1-2 / 3-4」标签 → 每一排的真实起止节次（同一组节次只认第一条，避免重复表头）
    const seenRow = new Set();
    const labels = body
      .filter((it) => it.x < leftLimit && /^\d{1,2}\s*[-~—]\s*\d{1,2}$/.test(String(it.s).trim()))
      .map((it) => {
        const m = String(it.s).match(/(\d{1,2})\s*[-~—]\s*(\d{1,2})/);
        return { y: it.y, start: +m[1], end: +m[2] };
      })
      .sort((a, b) => a.y - b.y)
      .filter((l) => {
        const k = l.start + '-' + l.end;
        if (seenRow.has(k)) return false;
        seenRow.add(k);
        return true;
      });
    const pairs = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16]];
    let rows = labels.map((l, i) => ({
      start: l.start,
      end: l.end,
      top: i === 0 ? -Infinity : (labels[i - 1].y + l.y) / 2,
      bottom: i === labels.length - 1 ? Infinity : (l.y + labels[i + 1].y) / 2
    }));
    if (!rows.length) {
      // 没有左侧节次标签时，按全表所有列的文字 y 聚类推断排的位置。
      // 旧实现用「这一天的第几块」编号，某天第一块本来就是 3-4 节时会整体错节。
      const ys = body.filter((it) => it.x >= leftLimit).map((it) => it.y).sort((a, b) => a - b);
      const clusters = [];
      ys.forEach((y) => {
        if (!clusters.length || y - clusters[clusters.length - 1].y > 15) clusters.push({ y, n: 0 });
        clusters[clusters.length - 1].n++;
      });
      rows = clusters.slice(0, pairs.length).map((c, i) => ({
        start: pairs[i][0], end: pairs[i][1],
        top: i === 0 ? -Infinity : (clusters[i - 1].y + c.y) / 2,
        bottom: i === clusters.length - 1 ? Infinity : (c.y + clusters[i + 1].y) / 2
      }));
    }

    const blocksByDay = Array.from({ length: 7 }, () => []);
    body.forEach((it) => {
      if (it.x < leftLimit) return; // 左侧节次/时间列
      let idx = -1, best = Infinity;
      dayXs.forEach((x, i) => { const d = Math.abs(it.x - x); if (d < best) { best = d; idx = i; } });
      if (idx < 0 || best > colW * 0.75) return;
      blocksByDay[slots[idx].day].push(it);
    });

    blocksByDay.forEach((dayItems, day) => {
      if (!dayItems.length) return;
      const sorted = [...dayItems].sort((a, b) => a.y - b.y || a.x - b.x);
      const blocks = [];
      let cur = [], lastY = null;
      sorted.forEach((it) => {
        if (lastY !== null && it.y - lastY > 15) { blocks.push(cur); cur = []; }
        cur.push(it); lastY = it.y;
      });
      if (cur.length) blocks.push(cur);

      blocks.forEach((block, bi) => {
        // 一格塞两门课（周次不同）时按「周次行」切开，不能并成一条
        splitCellRecords(block).forEach((rec) => {
          const parsed = parseCellText(rec.map((x) => x.s).join(' '));
          if (!parsed.name || parsed.name.length < 2) return;
          const top = Math.min(...rec.map((x) => x.y));
          const bottom = Math.max(...rec.map((x) => x.y));
          const hit = rows.filter((r) => Math.min(bottom, r.bottom) - Math.max(top, r.top) > 0);
          const span = hit.length
            ? { start: Math.min(...hit.map((r) => r.start)), end: Math.max(...hit.map((r) => r.end)) }
            : (() => {
              const near = rows[Math.min(bi, rows.length - 1)];
              return near ? { start: near.start, end: near.end } : { start: pairs[bi][0], end: pairs[bi][1] };
            })();
          out.push(Object.assign(parsed, {
            day, start: span.start, end: span.end, color: pickColor(parsed.name)
          }));
        });
      });
    });
  });
  return dedupeCourses(mergeAdjacentSpans(out));
}
/* 一格里两门课的判据：出现第二个「周次行」就换一条记录 */
function splitCellRecords(items) {
  const weekLine = (s) => /(?:\d{1,2}\s*[-~—至]\s*\d{1,2}|\d{1,2})\s*(?:周|屈|吾|呆)/.test(String(s));
  const recs = [];
  let cur = [];
  [...items].sort((a, b) => a.y - b.y || a.x - b.x).forEach((it) => {
    if (cur.length && weekLine(it.s) && cur.some((x) => weekLine(x.s))) { recs.push(cur); cur = []; }
    cur.push(it);
  });
  if (cur.length) recs.push(cur);
  return recs;
}
/* 跨两排的同一门课（1-4 节）在 PDF 里常被拆成两段文字，接起来才是一门课 */
function mergeAdjacentSpans(list) {
  const out = [];
  list.forEach((c) => {
    const prev = out.find((k) => k.name === c.name && +k.day === +c.day
      && String(k.room || '') === String(c.room || '')
      && String(k.weeks || '') === String(c.weeks || '')
      && (+k.end === +c.start - 1 || +c.end === +k.start - 1));
    if (prev) {
      prev.start = Math.min(+prev.start, +c.start);
      prev.end = Math.max(+prev.end, +c.end);
      return;
    }
    out.push(c);
  });
  return out;
}

/* 解析企业微信导出的文字版课表 PDF（CID 字体 + 旋转坐标系）。
   要点：getTextContent 的 transform 需经 viewport 变换才是屏幕坐标；
   星期用表头列的 sx 区间归属，节次直接读文本里的「(X-Y节)」，字段交给 parseDenseCell。 */
function parsePdfToCourses(items) {
  parseNotes = [];
  // 无「(X-Y节)/X-Y节」标记的是旧版分行格式，用兼容解析器
  if (!items.some((it) => hasPeriodMark(it.s))) {
    return parsePdfToCoursesLegacy(items);
  }
  const out = [];
  const pageMap = {};
  items.forEach((it) => { (pageMap[it.page] = pageMap[it.page] || []).push(it); });
  const pageNos = Object.keys(pageMap).map(Number).sort((a, b) => a - b);
  let lastFit = { slots: [], colW: 0 };
  let lastHeadY = 0;

  pageNos.forEach((pageNo) => {
    const pageItems = pageMap[pageNo];
    // 星期表头（屏幕坐标）给出列中心位置，星期序号按表头文字认
    const heads = pageItems.filter((it) => isDayHeader(it.s))
      .map((it) => ({ sx: it.x, y: it.y, text: it.s })).sort((a, b) => a.sx - b.sx);
    const rawSlots = [];
    heads.forEach((h) => {
      let d = dayIndexOfText(h.text);
      if (d < 0) { d = 0; while (rawSlots.some((sl) => sl.day === d)) d++; }
      if (!rawSlots.some((sl) => sl.day === d)) rawSlots.push({ sx: h.sx, day: d });
    });
    let fit = fitDaySlots(rawSlots);
    if (rawSlots.length && rawSlots.length < 2 && lastFit.colW > 1) {
      // 续页只印了一个表头：列宽沿用上一页，避免把 3-4 节推到别的天
      const colW = lastFit.colW;
      const x0 = rawSlots.reduce((sum, h) => sum + (h.sx - h.day * colW), 0) / rawSlots.length;
      fit = { slots: Array.from({ length: 7 }, (_, day) => ({ day, sx: x0 + day * colW })), colW };
    }
    if (!rawSlots.length && lastFit.slots.length) fit = lastFit; // 跨页表格：续页不重复表头
    if (!fit.slots.length) return;
    lastFit = fit;
    if (heads.length) lastHeadY = heads[0].y;

    const headSlots = fit.slots;
    const dayXs = headSlots.map((h) => h.sx);
    const colWidth = fit.colW;
    const minX = Math.min(...dayXs), maxX = Math.max(...dayXs);
    const leftLimit = minX - colWidth * 0.6;   // 左侧节次/时间列
    const rightLimit = maxX + colWidth * 0.9;  // 右侧可能被挤出去的教室号列
    const headY = heads.length ? heads[0].y : lastHeadY;

    const body = pageItems.filter((it) => {
      if (!it.s || isDayHeader(it.s)) return false;
      if (/^(星期|时间段|节次|上午|下午|晚上|学号|学年|第\d+学期|课程表|课表)/.test(it.s)) return false;
      if (/^\d{1,2}$/.test(it.s) && it.y < headY + 24) return false;
      return Number.isFinite(it.x) && Number.isFinite(it.y);
    });
    const marksTotal = body.filter((it) => hasPeriodMark(it.s)).length;

    // 按天分列：整列范围内所有文字都归到这一天。
    // 之前按 x 精确分簇且阈值只有半列，单元格文字稍偏就被丢掉；
    // 现在先用表头拟合出完整 7 列，再把列内/列边偏移的文字都收进来。
    const list = [];
    const cols = Array.from({ length: 7 }, () => []);
    body.forEach((it) => {
      if (it.x < leftLimit || it.x > rightLimit) return;
      let idx = -1, best = Infinity;
      dayXs.forEach((x, i) => { const d = Math.abs(it.x - x); if (d < best) { best = d; idx = i; } });
      if (idx < 0) return;
      cols[headSlots[idx].day].push(it);
    });

    cols.forEach((colItems, day) => {
      if (!colItems.length) return;
      const lines = [...colItems].sort((a, b) => a.y - b.y || a.x - b.x);
      // 每个「(X-Y节)」标记切一个课程块，向上合并被拆行的课程名
      const marks = [];
      lines.forEach((l, i) => { if (hasPeriodMark(l.s)) marks.push(i); });
      const blocks = marks.map((mi) => {
        let nameStart = mi;
        const nameLines = [];
        let prevY = lines[mi].y;
        for (let j = mi - 1; j >= Math.max(0, mi - 4); j--) {
          const t = lines[j].s.trim();
          // 相邻两行隔得远说明已经跳到上一格了：不跨格收集，
          // 否则上一格的老师/教室会被当成这一格的课程名
          if (prevY - lines[j].y > 14) break;
          if (!t || isHeaderName(t) || hasPeriodMark(t)
            || /\d{1,2}\s*[-~—]\s*\d{1,2}\s*(?:周|屈|吾|呆)/.test(t)) break;
          if (!/[\u4e00-\u9fa5]/.test(t) && !/^[A-Za-z]?\([A-Za-z0-9]{1,4}\)$/.test(t)) break;
          nameLines.unshift(t);
          nameStart = j;
          prevY = lines[j].y;
          if (nameLines.join('').length >= 24) break;
        }
        return { mi, nameStart, nameText: nameLines.join('') || (mi > 0 ? lines[mi - 1].s : '') };
      });

      blocks.forEach((b, k) => {
        if (b.mi <= 0) return;
        if (isHeaderName(b.nameText) || b.nameText.length < 2) return;
        // 详情取到下一个课程块的课程名之前（不写死减一行，避免把末尾的教室号行截掉）
        const until = k + 1 < blocks.length ? blocks[k + 1].nameStart : lines.length;
        const detail = lines.slice(b.mi, Math.max(b.mi, until)).map((l) => l.s).join(' ')
          .replace(/(?:\(\s*)?\d{1,2}\s*[-~—]\s*\d{1,2}\s*节\s*(?:\))?/g, ' ');
        const text = b.nameText + ' ' + detail;
        const pm = periodMarkOf(lines[b.mi].s);
        if (!pm) return;
        const parsed = parseDenseCell(text, true);
        if (!parsed || !parsed.name || parsed.name.length < 2) return;
        /* 兜底：地点只解析到校区（如「体育馆」）或完全没解析到时，在本块纵向范围内
           再找一次教室号。
           ⚠️ v42 修复两处：
           ① 取行时必须先限定在本列。原来只用 y 过滤 body，拿到的是同一横带上
              **所有列**的文本，「体育馆」那格于是吸到隔壁星期四的 A101。
           ② 「整行唯一号码」这条兜底只在该格文本里根本没出现登记地点时才允许。
              否则「体育馆」已被识别为地点，还会被补上一个属于别人的教室号。
              这条兜底本意是「教室号排在表格最右侧独立列」的版式，那种情况下
              课程名/周次所在格确实一个号码都没有。 */
        if (parsed.room && !/\d/.test(parsed.room)) {
          const colX = (headSlots.find((s) => s.day === day) || { sx: dayXs[0] }).sx;
          /* ⚠️ v42 关键修复：半宽必须取 0.5 列宽，不能取 0.9。
             列宽 72pt 时 0.9×72=64.8，把紧邻的右列（中心距 72）也圈了进来，
             「体育馆」那格于是吸到星期四的 A101。0.5 倍刚好切在本列边界内，
             不会跨列；同列内的文字本来就以列心为中心，半列宽足够容纳。 */
          const inCol = (it) => Math.abs(it.x - colX) <= colWidth * 0.5;
          const y0 = (lines[b.nameStart] || lines[b.mi]).y - 2;
          /* 下界取「本块最后一行」而不是「下一块首行」：until 指向的正是下一格的
             课程名，用它当上界会把下一格整行算进本格。 */
          const lastIdx = Math.max(b.mi, until - 1);
          const y1 = lines[lastIdx] ? lines[lastIdx].y + 2 : Infinity;
          const row = body.filter((it) => it.y >= y0 && it.y <= y1 && inCol(it));
          let num = roomNumberIn(row.map((it) => it.s).join(' '));
          if (!num && !parsed.room) {
            const rowAny = body.filter((it) => it.y >= y0 && it.y <= y1);
            const cands = [...new Set(rowAny.map((it) => roomNumberIn(it.s)).filter(Boolean))];
            if (cands.length === 1) num = cands[0];
          }
          if (num) parsed.room = parsed.room + ' ' + num;
        }
        list.push(Object.assign(parsed, {
          day, start: +pm[1], end: +pm[2], color: pickColor(parsed.name), raw: text
        }));
      });
    });

    if (marksTotal && !list.length) parseNotes.push(`第${pageNo}页有 ${marksTotal} 个节次标记但未识别到课程，可改用「粘贴文字导入」`);
    list.forEach((c) => out.push(c));
  });
  // 跨两排的同一门课（1-2 / 3-4）不能变成两张卡
  // 文字层解析是精确的，不做编辑距离纠错，避免把相似的课/教室合并错
  return dedupeCourses(mergeAdjacentSpans(out));
}
/* ---------------- 图片版 PDF：检测表格线 + 逐单元格 OCR ---------------- */
/* ---------- 图片版 OCR 专用：企业微信密集课表的结构化解析 ---------- */

const COURSE_DICT = [
  '大学物理A', '大学物理B', '大学物理C', '高等数学A', '高等数学B', '高等数学C',
  '线性代数A', '线性代数B', '线性代数C', '大学英语A', '大学英语B', '大学英语C',
  '概率论与数理统计', '中国近现代史纲要', '马克思主义基本原理', '毛泽东思想',
  '中国特色社会主义理论体系', '大学生实用心理学', '程序设计基础', '形势与政策',
  '军事理论', '军事技能', '军事课', '大学语文', '计算机网络', '数据结构', '操作系统',
  '数据库原理', '离散数学', '大学化学', '大学物理实验', '工程制图', '体育'
];

function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function correctCourseName(name) {
  const suffix = (name.match(/\([A-Za-z0-9]{1,4}\)$/) || [''])[0];
  const core = name.slice(0, name.length - suffix.length).trim();
  if (core.length < 2) return name;
  let best = core, bestD = core.length >= 5 ? 3 : 2;
  for (const w of COURSE_DICT) {
    const d = editDistance(core, w);
    if (d <= bestD) { bestD = d; best = w; }
  }
  return best + suffix;
}
/* 真实课表里「大学英语 A(1)」「本部10101H」常被 PDF/OCR 拆行或漏字符，
   这里用词典与完整原文兜底，避免卡片只显示「大学英语 1)@1121C」。 */
function findCourseName(raw, fallback) {
  const s = normalizeOcrText(raw).replace(/\s+/g, '');
  let best = fallback || '', bestPos = Infinity;
  COURSE_DICT.concat(['大学英语', '高等数学', '线性代数', '大学物理', '概率论']).forEach((word) => {
    const pos = s.indexOf(word);
    if (pos < 0 || pos >= bestPos) return;
    bestPos = pos;
    best = word;
    const tail = s.slice(pos + word.length, pos + word.length + 16);
    const classMatch = tail.match(/^\s*([A-Za-z])?\s*\(\s*(\d{1,2})\s*\)/);
    if (classMatch) best = word + (classMatch[1] || '') + '(' + classMatch[2] + ')';
    else {
      const note = tail.match(/^\s*(\([^)]{1,20}\))/);
      // 「(1-2节)」是节次标记，不是课程名的一部分
      if (note && !/\d\s*[-~—]\s*\d\s*节/.test(note[1])) best = word + note[1];
    }
  });
  return best || fallback;
}
/* 从任意文本里挑出教室号：10101H / 01203H / A101 / 教1-101 之类，避开周次与年份 */
function roomNumberIn(text) {
  const s = String(text || '').replace(/[\u4e00-\u9fa5]/g, ' ');
  const tokens = s.match(/[A-Za-z]{0,3}\d{3,6}[A-Za-z]?/g) || [];
  const good = tokens.filter((t) => !/^(?:19|20)\d{2}$/.test(t));
  const withLetter = good.filter((t) => /[A-Za-z]/.test(t));
  if (withLetter.length) return withLetter[0];
  const long = good.filter((t) => t.replace(/\D/g, '').length >= 4);
  return long[0] || '';
}
function findRoom(raw, fallback) {
  const s = normalizeOcrText(raw);
  const campusRe = /(?:校本部|本部|东区|西区|南校区|北校区|新校区|东网球场|西网球场|体育馆|[东南西北]操场)/;
  const cm = s.match(campusRe);
  const m = s.match(new RegExp('(?:' + campusRe.source + ')[^\\u4e00-\\u9fa5A-Za-z0-9]{0,3}([A-Za-z0-9]{1,10})'));
  if (m && m[1] && /\d/.test(m[1])) {
    const campus = m[0].slice(0, m[0].length - m[1].length).replace(/[^\u4e00-\u9fa5A-Za-z0-9]+$/, '');
    return (campus + ' ' + m[1]).trim();
  }
  // 已解析出的地点带教室号时直接采用
  if (fallback && /\d/.test(fallback)) {
    const f = String(fallback).trim();
    if (campusRe.test(f)) return f.replace(/\s+/g, ' ').trim();
    return cm ? (cm[0] + ' ' + f) : f;
  }
  // 「本部」与「10101H」分行/分列给出时，从剩余文本补回教室号
  const num = roomNumberIn(cm ? s.slice(cm.index + cm[0].length) : s) || roomNumberIn(s);
  if (cm) return num ? cm[0] + ' ' + num : cm[0];
  if (num) return num;
  return fallback || '';
}

/* 归一化 OCR 文本：全角标点、多余空格、中文之间的断裂空格 */
function normalizeOcrText(s) {
  return String(s || '')
    .replace(/[（）]/g, (m) => (m === '（' ? '(' : ')'))
    .replace(/：/g, ':')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*\/\s*/g, '/')
    .replace(/([\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/* 表头、页眉、底部说明不是课程 */
function isHeaderName(name) {
  return /^(星期|周[一二三四五六日天]?|时间|节次|上午|下午|晚上|学号|姓名|备注|说明|打印|实践课程|合计|总计)/.test(name)
    || (name.length <= 5 && /[星明]期[一二三四五六日天]/.test(name))
    || /(课表|课程表|学时|学分|课程)$/.test(name);
}

function parseDenseCell(text, exact) {
  const s = normalizeOcrText(text);
  let weeks = '';
  // 「5-18周」「1-8,10-16周」「1-16周双」，周字常被识别成 屈/吾/呆
  weeks = extractWeeks(text);
  if (!weeks) {
    // 少数 PDF 的周次行只写「1-8」「1-8,10-16」不带「周」字。
    // 只采单独成词的数字区间，避免把教室号或年份误当周次。
    const tokens = String(text || '')
      .replace(/[，、;；]/g, ',').replace(/[~—－–]/g, '-').split(/\s+/);
    const bare = tokens.find((t) => /^\d{1,2}(?:-\d{1,2})?(?:,\d{1,2}(?:-\d{1,2})?)*(?:单|双)?$/.test(t)
      && +(t.match(/\d{1,2}/) || [0])[0] <= 30);
    if (bare) weeks = bare;
  }
  // OCR 常在起始周前多识别一个 1，如「15-14」实为「5-14」
  weeks = weeks.replace(/^(\d{1,2})-(\d{1,2})/, (all, a, b) => {
    const x = +a, y = +b;
    return x > y && x >= 10 && x % 10 <= y ? `${x % 10}-${y}` : `${a}-${b}`;
  });
  let m;

  let room = '';
  m = s.match(/(?:场地|在地|惟地|桉地|场地)\s*:?\s*([A-Za-z0-9]{5,9})/);
  if (!m) m = s.match(/地\s*:?\s*([A-Za-z0-9]{5,9})/);
  if (m) room = m[1].toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  else {
    m = s.match(/(?:\d{4,6}[A-Za-z]{1,2}|[A-Za-z]{1,2}\d{3,5}[A-Za-z]?)/);
    if (m) room = m[0].toUpperCase();
  }
  if (!room && /未排地点/.test(s)) room = '未排地点';

  let teacher = '';
  m = s.match(/教师\s*:?\s*([\u4e00-\u9fa5]{2,4})(?=[\/}\]教学考课学时学分]|$)/);
  if (!m) m = s.match(/教师\s*:?\s*([\u4e00-\u9fa5]{2,4})/);
  if (m) teacher = m[1].replace(/(敏|学|班|教|课|时|分)$/, '').trim();

  let name = '';
  // 在第一个「(节) / 周次」标记处截断，前面的部分才是课程名
  const cut = s.search(/\(\s*[\dA-Za-z]{1,4}\s*节|\d{1,2}\s*[-~—]\s*\d{1,2}\s*节|\d{1,2}\s*[-~—]\s*\d{1,2}\s*(?:周|屈|吾|呆)|\/\s*校/);
  const namePart = (cut > 2 ? s.slice(0, cut) : s).trim();
  m = namePart.match(/^([\u4e00-\u9fa5][\u4e00-\u9fa5\s]{0,20}[A-Za-z]?(?:\([A-Za-z0-9]{1,4}\))?)/);
  if (m) name = m[1].replace(/\s+/g, ' ').trim();
  if (!name) {
    m = s.match(/[教数]学班\s*:?\s*([\u4e00-\u9fa5][\u4e00-\u9fa5A-Za-z]{2,20})/);
    if (m) name = m[1];
  }
  // exact=true 时（文字层 PDF）课程名一律照抄原文：
  // 用课程词典做编辑距离纠错会把「大学物理(2)」改成「大学物理A」这类不存在的课
  name = exact ? name : findCourseName(s, correctCourseName(name));
  room = findRoom(s, room);
  // 「实验学时」「总学分」等是被 OCR 误当课程名的说明文字
  if (!name || name.length < 3 || /学时|学分|考核|考试|备注|组成|学号|校考/.test(name)) return null;
  return { name, weeks: weeks || '1-16', room, teacher, raw: text };
}

/* 同一门课 / 同一位老师在多个格里被 OCR 成不同错字，按编辑距离聚类取众数。
   注意：只用于「老师姓名」这种短字段，课程名与教室号不能用，
   它们差一个字/一位数字就是另一门课、另一间教室（大学物理↔大学化学、10102H↔10101H）。 */
function clusterFix(values, maxDist) {
  const groups = [];
  values.forEach((v) => {
    if (!v) return;
    const g = groups.find((x) => editDistance(x.top, v) <= maxDist);
    if (g) { g.items.push(v); g.top = pickMost(g.items); }
    else groups.push({ top: v, items: [v] });
  });
  const map = new Map();
  groups.forEach((g) => g.items.forEach((v) => map.set(v, g.top)));
  return map;
}

function pickMost(arr) {
  const count = new Map();
  arr.forEach((v) => count.set(v, (count.get(v) || 0) + 1));
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/* OCR 结果收尾：只把老师姓名的错字归一到众数。
   课程名和教室号一律保留原值——按编辑距离合并会把相似但不同的课/教室改成错的，
   之前就出现过「本部 10102H」被并成「本部 10101H」、「大学化学」被并成「大学物理」的问题。 */
function postProcessCourses(list) {
  const teachers = clusterFix(list.map((c) => {
    const t = String(c.teacher || '').trim();
    return /^[\u4e00-\u9fa5]{2,4}$/.test(t) ? t : '';
  }), 1);
  list.forEach((c) => {
    const t = String(c.teacher || '').trim();
    if (t && teachers.has(t)) c.teacher = teachers.get(t);
  });
  return list;
}

function mergeLines(hits, threshold) {
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length) out.push(Math.round((run[0] + run[run.length - 1]) / 2));
    run = [];
  };
  for (let i = 0; i < hits.length; i++) {
    if (hits[i] >= threshold) {
      if (run.length && i - run[run.length - 1] > 6) flush();
      run.push(i);
    } else flush();
  }
  flush();
  return out;
}
function cellHasInk(ctx, x0, y0, x1, y1) {
  const w = Math.max(1, Math.floor(x1 - x0)), h = Math.max(1, Math.floor(y1 - y0));
  const d = ctx.getImageData(Math.round(x0), Math.round(y0), w, h).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i] + d[i + 1] + d[i + 2]) / 3 < 170 && ++n > 40) return true;
  }
  return false;
}

/* 页眉线与标题线间距异常，按主间距序列剔除，避免把标题当成课程行 */
function trimGridLines(lines) {
  if (lines.length < 4) return lines;
  const gaps = [];
  for (let i = 1; i < lines.length; i++) gaps.push(lines[i] - lines[i - 1]);
  const sorted = gaps.slice().sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  let best = [], cur = [lines[0]];
  for (let i = 0; i < gaps.length; i++) {
    if (gaps[i] >= med * 0.5 && gaps[i] <= med * 2) cur.push(lines[i + 1]);
    else { if (cur.length > best.length) best = cur; cur = [lines[i + 1]]; }
  }
  if (cur.length > best.length) best = cur;
  // 若筛掉的是页面主体（保留覆盖范围不足一半），说明判断有误，回退
  const span = (a) => a.length >= 2 ? a[a.length - 1] - a[0] : 0;
  if (best.length >= 3 && span(best) >= span(lines) * 0.5) return best;
  return lines;
}

/* 真正的表格线是长而连续的暗线；文字是断续的。用「最长连续暗段 + 总暗像素」双重条件区分。 */
function detectGridLines(ctx, W, H) {
  const data = ctx.getImageData(0, 0, W, H).data;
  const col = new Uint32Array(W), row = new Uint32Array(H);
  const colRun = new Uint32Array(W), rowRun = new Uint32Array(H);
  for (let y = 0; y < H; y++) {
    let run = 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const g = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (g < 205) {
        col[x]++; row[y]++; run++;
        if (run > rowRun[y]) rowRun[y] = run;
      } else run = 0;
    }
  }
  for (let x = 0; x < W; x++) {
    let run = 0;
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4;
      const g = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (g < 205) {
        run++;
        if (run > colRun[x]) colRun[x] = run;
      } else run = 0;
    }
  }
  const vHits = new Uint32Array(W), hHits = new Uint32Array(H);
  for (let x = 0; x < W; x++) {
    if (col[x] >= H * 0.45 && colRun[x] >= H * 0.45) vHits[x] = col[x];
  }
  for (let y = 0; y < H; y++) {
    if (row[y] >= W * 0.45 && rowRun[y] >= W * 0.45) hHits[y] = row[y];
  }
  return {
    vLines: mergeLines(vHits, H * 0.45),
    hLines: mergeLines(hHits, W * 0.45)
  };
}
/* 低置信度时对单元格做对比度拉伸 + 锐化，再识别一次以提高小字准确率 */
function enhanceCanvas(src) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const W = c.width, H = c.height, n = W * H;
  const g = new Uint8Array(n);
  let min = 255, max = 0;
  for (let i = 0, j = 0; i < img.data.length; i += 4, j++) {
    const v = img.data[i] * 0.299 + img.data[i + 1] * 0.587 + img.data[i + 2] * 0.114;
    g[j] = v; if (v < min) min = v; if (v > max) max = v;
  }
  const range = Math.max(1, max - min);
  const sharp = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    let s = 0;
    for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) {
      const xx = Math.max(0, Math.min(W - 1, x + kx));
      const yy = Math.max(0, Math.min(H - 1, y + ky));
      s += g[yy * W + xx] * sharp[(ky + 1) * 3 + (kx + 1)];
    }
    const v = Math.max(0, Math.min(255, ((g[k] - min) / range) * 200 + s * 0.25));
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const COMMON_SURNAMES = '王李张刘陈杨黄赵周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文庞蓝殷施陶洪翟安颜倪严牛温芦季俞章鲁葛伍韦申尤毕聂柴焦向柳邢路岳齐沿梅莫庄辛管祝左涂谷祁时舒耿牟卜路詹关苗凌费纪靳盛童欧甄项曲成游阳裴席卫查屈鲍位覃霍翁隋植甘景薄单包司柏宁柯阮桂闵解强柴华车冉房边辛苟温敬扈仰秋仲伊宫宁仇栾暴甘厉戎祖武符刘景詹束龙叶幸司韶郜黎蓟薄印宿白怀蒲邰从鄂索咸籍赖卓蔺屠蒙池乔阴鬱胥能苍双闻莘党翟谭贡劳逄姬申扶堵冉宰郦雍卻璩桑桂濮牛寿通边扈燕冀郏浦尚农温别庄晏柴瞿阎充慕连茹习宦艾鱼容向古易慎戈廖庾终暨居衡步都耿满弘匡国文寇广禄阙东欧殳沃利蔚越夔隆师巩厍聂晁勾敖融冷訾辛阚那简饶空曾毋沙乜养鞠须丰巢关蒯相查后荆红游竺权逯盖益桓公';

function fieldScore(field, v) {
  if (!v) return -1;
  if (field === 'name') return COURSE_DICT.some((w) => editDistance(v, w) <= 1) ? 10 : 0;
  if (field === 'teacher') {
    return (v.length >= 2 && v.length <= 3 ? 5 : 1) + (COMMON_SURNAMES.indexOf(v[0]) >= 0 ? 3 : 0);
  }
  if (field === 'weeks') {
    const m = String(v).match(/^(\d{1,2})(?:-(\d{1,2}))?(单|双)?$/);
    return m && +m[1] >= 1 && +m[1] <= 30 ? 6 : 0;
  }
  if (field === 'room') return /^\d{4,6}[A-Z]?$/.test(v) ? 6 : 0;
  return 0;
}

function mergeParse(a, b) {
  if (!b) return a;
  if (!a) return b;
  const out = {};
  ['name', 'weeks', 'room', 'teacher'].forEach((k) => {
    out[k] = fieldScore(k, b[k]) > fieldScore(k, a[k]) ? b[k] : a[k];
  });
  out.raw = a.raw || b.raw;
  return out;
}

async function createOcrWorker(ocrBase) {
  const worker = await Tesseract.createWorker('chi_sim', 1, {
    workerPath: ocrBase + 'worker.min.js',
    corePath: ocrBase,
    langPath: ocrBase,
    gzip: true
  });
  await worker.setParameters({ tessedit_pageseg_mode: '6' });
  return worker;
}
async function parseImagePdf(file, onProgress) {
  await initOcrLib();
  await initPdfWorker();
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  const ocrBase = new URL('vendor/ocr/', document.baseURI).href;
  const out = [];
  let worker = null;
  let periodCursor = 1; // 跨页/跨表格段累计的起始节次
  const clean = (t) => String(t || '').replace(/\s+/g, ' ')
    .replace(/([\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g, '$1').trim();
  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      onProgress && onProgress(`正在识别第 ${p}/${pdf.numPages} 页`);
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 4 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width; canvas.height = viewport.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      await page.render({ canvasContext: ctx, viewport }).promise;

      const W = canvas.width, H = canvas.height;
      const grid = detectGridLines(ctx, W, H);
      const vLines = grid.vLines, hLines = trimGridLines(grid.hLines);
      if (vLines.length < 4 || hLines.length < 3) {
        onProgress && onProgress(`第 ${p} 页未检测到课程表格，已跳过`);
        parseNotes.push(`第${p}页未检测到课程表格，可能不是课表页`);
        continue;
      }
      if (!worker) worker = await createOcrWorker(ocrBase);

      const colCount = vLines.length - 1;
      const startCol = Math.max(0, colCount - 7);

      // 第一遍：逐行 OCR，先不分配节次（一页内可能有黑色粗条分隔的多段表格）
      const rowCourses = [];
      let n = 0;
      for (let r = 0; r < hLines.length - 1; r++) {
        const cells = [];
        for (let c = startCol; c < Math.min(colCount, startCol + 7); c++) {
          const pad = Math.max(3, Math.min(8, Math.round((vLines[c + 1] - vLines[c]) * 0.02)));
          const x0 = vLines[c] + pad, x1 = vLines[c + 1] - pad;
          const y0 = hLines[r] + 4, y1 = hLines[r + 1] - 4;
          if (x1 <= x0 || y1 <= y0 || !cellHasInk(ctx, x0, y0, x1, y1)) continue;
          onProgress && onProgress(`正在识别第 ${p} 页 · 第 ${++n} 个课程格`);
          const cw = Math.round(x1 - x0), ch = Math.round(y1 - y0);
          const cell = document.createElement('canvas');
          cell.width = cw * 2; cell.height = ch * 2;
          const cc = cell.getContext('2d');
          cc.fillStyle = '#fff'; cc.fillRect(0, 0, cell.width, cell.height);
          cc.drawImage(canvas, x0, y0, cw, ch, 0, 0, cell.width, cell.height);
          const { data: ocr } = await worker.recognize(cell);
          const text = clean(ocr.text);
          if (!text) continue;
          // 真正的课程格一定含节次/周次/教师等字段；标题、表头、底部说明不含
          if (!/\(\s*[\dA-Za-z]{1,4}\s*节|\d{1,2}\s*[-~—]\s*\d{1,2}\s*(周|屈|吾|呆)|教师\s*:|场地|在地|惟地|校区/.test(text)) continue;
          let parsed = parseDenseCell(text);
          // 小字或印刷模糊导致置信度低时，增强图像再识别一次并逐字段择优
          if (parsed && typeof ocr.confidence === 'number' && ocr.confidence < 70) {
            onProgress && onProgress(`正在复核第 ${p} 页 · 第 ${n} 个课程格`);
            try {
              const r2 = await worker.recognize(enhanceCanvas(cell));
              parsed = mergeParse(parsed, parseDenseCell(clean(r2.data.text)));
            } catch (e) { /* 复核失败保留首次结果 */ }
          }
          if (!parsed || isHeaderName(parsed.name)) continue;
          // OCR 文本里若本来就印了「(1-2节) / 1-2节」，直接用它；
          // 只有没有标记时才按行序推算，避免跨页/空行导致整体错节。
          const pm = periodMarkOf(text);
          cells.push({ day: c - startCol, parsed, start: pm ? +pm[1] : 0, end: pm ? +pm[2] : 0 });
        }
        // 表头行 / 说明行：整行大多是极短文本，不可能是课程格
        if (cells.length >= 5 && cells.filter((x) => x.parsed.name.length <= 4).length >= cells.length * 0.8) {
          rowCourses.push([]);
        } else {
          rowCourses.push(cells);
        }
      }

      // 第二遍：把连续有课程的行归为一段表格，每段独立推算节次
      const sections = [];
      let segStart = -1;
      for (let r = 0; r < rowCourses.length; r++) {
        if (rowCourses[r].length) { if (segStart < 0) segStart = r; }
        else if (segStart >= 0) { sections.push([segStart, r - 1]); segStart = -1; }
      }
      if (segStart >= 0) sections.push([segStart, rowCourses.length - 1]);

      sections.forEach(([a, z]) => {
        const rows = z - a + 1;
        const ppr = rows >= 7 ? 1 : 2; // 行多则每行一节，行少则每行跨两节
        for (let r = a; r <= z; r++) {
          rowCourses[r].forEach(({ day, parsed, start: markedStart, end: markedEnd }) => {
            const start = markedStart || periodCursor + (r - a) * ppr;
            const end = markedEnd || (ppr === 1 ? start : start + 1);
            out.push(Object.assign(parsed, {
              day, start, end, color: pickColor(parsed.name)
            }));
          });
        }
        periodCursor += rows * ppr;
      });
    }
  } finally {
    if (worker) await worker.terminate();
  }
  if (!out.length) throw new Error('未识别出课程，请核对 PDF 或改用文字导入');
  return dedupeCourses(postProcessCourses(out));
}

function parseTextCourses(text) {
  const out = [];
  String(text || '').split(/\r?\n/).forEach((line) => {
    const s = line.trim();
    if (!s || /^[#|]/.test(s) || !/周|星期/.test(s)) return;
    let day = -1;
    const dm = s.match(/(?:星期|周)([一二三四五六日天1-7])/);
    if (dm) day = '一二三四五六日天'.indexOf(dm[1]) >= 0 ? '一二三四五六日天'.indexOf(dm[1]) : Math.max(0, +dm[1] - 1);
    if (/Mon/i.test(s)) day = 0; if (/Tue/i.test(s)) day = 1; if (/Wed/i.test(s)) day = 2;
    if (/Thu/i.test(s)) day = 3; if (/Fri/i.test(s)) day = 4; if (/Sat/i.test(s)) day = 5; if (/Sun/i.test(s)) day = 6;
    if (day < 0) return;
    let start = 1, end = 2;
    const pm = s.match(/第?\s*(\d{1,2})\s*[-~—至]\s*(\d{1,2})\s*节?/);
    if (pm) { start = +pm[1]; end = +pm[2]; }
    else {
      const pm2 = s.match(/第?\s*(\d{1,2})\s*节/);
      if (pm2) { start = end = +pm2[1]; }
    }
    const pieces = s.replace(dm ? dm[0] : '', ' ').replace(pm ? pm[0] : ' ', ' ')
      .split(/[\s,，、\t]+/).filter(Boolean);
    const COURSE_WORD = /(课|学|基础|纲要|心理|数学|英语|代数|军事|体育|网球|篮球|田径|形势|政策|中国|近代|实用|程序|设计|历史|政治|物理|化学|语文|软件|数据|结构)/;
    let weeks = '1-16', room = '', teacher = '', names = [], pending = [];
    pieces.forEach((p) => {
      if (/^\d{1,2}(-\d{1,2})?(单|双)?周?(单|双)?$/.test(p)) { weeks = p.replace(/周/g, ''); return; }
      if (/未排地点/.test(p) || /^[A-Za-z0-9]{3,}/.test(p) || /本部|楼|场|馆|教室/.test(p)) { room = (room + ' ' + p).trim(); return; }
      if (/^[\u4e00-\u9fa5]{2,4}$/.test(p) && !COURSE_WORD.test(p)) {
        if (names.length) teacher = teacher || p;
        else pending.push(p);
        return;
      }
      names.push(p);
    });
    if (!names.length && pending.length) names = pending;
    else names.push(...pending);
    const name = names.join('') || '未识别课程';
    out.push({ name, day, start, end, weeks, room, teacher, color: pickColor(name) });
  });
  return dedupeCourses(out);
}
function pickColor(name) {
  if (/英语/.test(name)) return 'teal';
  if (/高等数学|高数|微积分|数学分析/.test(name)) return 'purple';
  if (/线性代数|概率论|离散数学|代数/.test(name)) return 'blue';
  if (/程序|计算机|基础/.test(name)) return 'lavender';
  if (/历史|纲要|史纲/.test(name)) return 'orange';
  if (/政策|思政|形势/.test(name)) return 'yellow';
  if (/军事|军训/.test(name)) return 'green';
  if (/体育|网球|篮球|田径/.test(name)) return 'green';
  if (/心理/.test(name)) return 'pink';
  return 'blue';
}

/* 各颜色的色相，用来衡量两种颜色看上去像不像。
   「高等数学 / 线性代数」原本都命中 /代数/ 拿到同一个紫色，
   光换色键不够——purple 与 lavender 的底色也很接近，所以撞色避让时按色相差最大的挑。 */
const COLOR_HUE = { teal: 175, purple: 265, lavender: 240, blue: 215, yellow: 45, green: 110, pink: 330, orange: 30 };
function hueGap(a, b) {
  const d = Math.abs((COLOR_HUE[a] || 0) - (COLOR_HUE[b] || 0)) % 360;
  return Math.min(d, 360 - d);
}
/* 首选色被别人占了时，挑一个和已用颜色差得最远的，保证一眼能区分 */
function pickDistinctColor(used, preferred) {
  if (!used.has(preferred)) return preferred;
  const pool = COLOR_KEYS.filter((k) => k !== 'gray' && !used.has(k));
  if (!pool.length) return preferred;
  let best = pool[0], bestGap = -1;
  pool.forEach((k) => {
    const gap = Math.min(...[...used].map((u) => hueGap(k, u)));
    if (gap > bestGap) { bestGap = gap; best = k; }
  });
  return best;
}

/* 颜色最终分配：pickColor 只是「首选色」，按关键字归类会撞车，
   这里按课程名统一一次——同一门课所有格子同色，不同课程尽量不同色。
   locks 是用户手动选过的颜色（课名 → 颜色），那些不再改动。 */
function rebalanceColors(list, locks) {
  const locked = locks || {};
  const used = new Set();
  Object.keys(locked).forEach((name) => {
    if (COLORS[locked[name]] && list.some((c) => c.name === name)) used.add(locked[name]);
  });
  // 用 Map 保留课程首次出现的顺序，颜色分配才稳定，不会每次刷新都换色
  const groups = new Map();
  list.forEach((c) => {
    if (!groups.has(c.name)) groups.set(c.name, []);
    groups.get(c.name).push(c);
  });
  const assign = new Map();
  groups.forEach((items, name) => {
    if (locked[name] && COLORS[locked[name]]) { assign.set(name, locked[name]); return; }
    // 组内颜色已经统一时优先沿用（尊重之前导入/手调的结果），
    // 但语义首选色没被占用时以语义为准，避免「高等数学」被历史数据带成别的色
    const set = new Set(items.map((c) => c.color).filter((k) => COLORS[k] && k !== 'gray'));
    const semantic = pickColor(name);
    let color = semantic;
    if (used.has(semantic) && set.size === 1) {
      const only = [...set][0];
      if (!used.has(only)) color = only;
    }
    assign.set(name, pickDistinctColor(used, color));
    used.add(assign.get(name));
  });
  list.forEach((c) => { if (assign.has(c.name)) c.color = assign.get(c.name); });
  return list;
}
function dedupeCourses(list) {
  const seen = new Set();
  return list.filter((c) => {
    const key = [c.name, c.day, c.start, c.end, c.weeks, c.room, c.teacher].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ---------------- 解析预览 ---------------- */
function showPreview(courses, source) {
  previewCourses = courses.map((c) => Object.assign({}, c, { id: uid() }));
  // 预览里也按课程名统一配色，否则「高等数学 / 线性代数」看起来是同一种课
  rebalanceColors(previewCourses, state.colorLocks);
  const note = parseNotes.length ? ' 提示：' + parseNotes.join('；') : '';
  $('previewHint').textContent = `从${source}识别到 ${previewCourses.length} 条课程记录。请核对字段后保存（PDF 表格复杂时建议人工校正）。${note}`;
  renderPreview();
  $('previewCard').hidden = false;
  $('previewCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderPreview() {
  const optsDay = WEEK_NAMES.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  const optsPeriod = PERIODS.map((p) => `<option value="${p.n}">${p.n}</option>`).join('');
  $('previewList').innerHTML = previewCourses.map((c, i) => `
    <div class="preview-row" data-i="${i}">
      <div class="pv-head"><span>课程 ${i + 1}</span>${previewConflicts(i).length ? '<span class="pv-conflict">时间冲突</span>' : ''}<button class="manage-del pv-del" data-i="${i}">×</button></div>
      <input data-k="name" value="${esc(c.name)}" placeholder="课程名">
      <input data-k="weeks" value="${esc(c.weeks)}" placeholder="周次">
      <select data-k="day">${optsDay}</select>
      <div><select data-k="start" style="width:47%">${optsPeriod}</select><span style="padding:0 4px;color:#aaa">至</span><select data-k="end" style="width:47%">${optsPeriod}</select></div>
      <input data-k="room" value="${esc(c.room || '')}" placeholder="教室">
      <input data-k="teacher" value="${esc(c.teacher || '')}" placeholder="教师">
      ${c.raw ? `<details class="pv-raw"><summary>查看 OCR 原文（可对照修改）</summary><div>${esc(c.raw)}</div></details>` : ''}
    </div>`).join('');
  $('previewList').querySelectorAll('[data-k]').forEach((el) => {
    const i = +el.closest('.preview-row').dataset.i;
    const k = el.dataset.k;
    el.value = k === 'day' || k === 'start' || k === 'end' ? previewCourses[i][k] : (previewCourses[i][k] || '');
    el.addEventListener('change', () => { previewCourses[i][k] = k === 'day' || k === 'start' || k === 'end' ? +el.value : el.value; });
    el.addEventListener('input', () => { if (!['day', 'start', 'end'].includes(k)) previewCourses[i][k] = el.value; });
  });
  $('previewList').querySelectorAll('.pv-del').forEach((btn) => {
    btn.addEventListener('click', () => { previewCourses.splice(+btn.dataset.i, 1); renderPreview(); });
  });
}

/* ---------------- 事件绑定 ---------------- */
function bindEvents() {
  $('menuBtn').addEventListener('click', openDrawer);
  // 始终先打开引导弹层：安卓浏览器不一定给原生安装框（被拒/已装过都不会给），
  // 以前有 deferredPrompt 就直接调 prompt()，一旦被拒就「点了没反应」。
  $('installBtn').addEventListener('click', openInstallSheet);
  $('closeInstallBtn').addEventListener('click', () => closeSheet('install'));
  $('closeSkinBtn').addEventListener('click', () => closeSheet('skin'));
  $('cycleThemeBtn').addEventListener('click', () => {
    setTheme(THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length]);
  });
  $('themeOptions').addEventListener('click', (e) => {
    const opt = e.target.closest('.theme-opt');
    if (opt) setTheme(opt.dataset.theme);
  });
  $('bgFileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    // 清空 value，连续选同一张照片也能再次触发 change
    e.target.value = '';
    if (file) setBackgroundFromFile(file);
  });
  $('clearBgBtn').addEventListener('click', clearBackground);
  document.querySelectorAll('.ptab').forEach((el) => el.addEventListener('click', () => {
    installPlatform = el.dataset.pf;
    renderInstallSheet();
  }));
  $('installNowBtn').addEventListener('click', doInstall);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    refreshInstallCard();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    refreshInstallCard();
    toast('已添加到手机桌面');
  });
  $('weekTitleBtn').addEventListener('click', () => {
    if (state.tab !== 'schedule') return;
    renderWeekGrid();
    openSheet('week');
  });
  $('backToCurrentWeekBtn').addEventListener('click', () => {
    state.viewWeek = currentWeek();
    state.selectedDay = todayIndex();
    state.currentWeekOverride = null;
    saveState(); renderAll(); closeSheet('week'); toast('已回到本周');
  });
  $('setCurrentWeekBtn').addEventListener('click', () => {
    state.currentWeekOverride = state.viewWeek;
    saveState(); renderAll();
    toast(`当前周已改为第 ${state.viewWeek} 周`);
    closeSheet('week');
  });
  $('addBtn').addEventListener('click', () => openAdd(null));
  $('closeAddBtn').addEventListener('click', () => closeSheet('add'));
  $('viewToggleBtn').addEventListener('click', () => {
    state.scheduleView = state.scheduleView === 'week' ? 'day' : 'week';
    saveState();
    renderCurrentView();
  });
  $('homeSwitchBtn').addEventListener('click', () => switchTab('schedule'));
  $('weekBackBtn').addEventListener('click', () => {
    state.viewWeek = currentWeek();
    state.selectedDay = todayIndex();
    saveState();
    renderWeek();
    updateViewVisibility();
  });
  $('dayBackBtn').addEventListener('click', () => {
    state.viewWeek = currentWeek();
    state.selectedDay = todayIndex();
    saveState();
    renderDay();
    updateViewVisibility();
  });

  // 首页日期条与课程卡
  $('homeDateBar').addEventListener('click', (e) => {
    const chip = e.target.closest('.hd-chip');
    if (!chip) return;
    state.selectedDate = chip.dataset.date;
    saveState();
    renderHome();
  });
  $('homeList').addEventListener('click', (e) => {
    const card = e.target.closest('.home-card');
    if (card) openDetail(card.dataset.id);
  });

  // 课表设置抽屉
  $('drawerMask').addEventListener('click', closeDrawer);
  $('drawerBack').addEventListener('click', closeDrawer);
  $('drawerInactive').addEventListener('change', (e) => {
    state.showInactive = e.target.checked;
    e.target.closest('.switch').classList.toggle('on', e.target.checked);
    saveState();
    if (state.scheduleView === 'week') renderWeek(); else renderDay();
  });
  document.querySelectorAll('.drawer-item[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act;
      if (act === 'start') {
        closeDrawer();
        switchTab('settings');
        setTimeout(() => {
          const input = $('startDateInput');
          if (input) {
            input.scrollIntoView({ block: 'center', behavior: 'smooth' });
            input.focus({ preventScroll: true });
          }
        }, 280);
        return;
      }
      if (act === 'periods') {
        const seq = [12, 10, 8];
        state.periodCount = seq[(seq.indexOf(state.periodCount) + 1) % seq.length];
        $('drawerPeriods').textContent = state.periodCount + ' 节';
        saveState();
        renderWeek();
        // 网格会自动延长到最晚的那门课，所以这里只提示当前显示的节次
        toast(`课表已显示 ${state.periodCount} 节`);
        return;
      }
      if (act === 'theme') { openSkinSheet(); return; }
      if (act === 'desktop') { closeDrawer(); openInstallSheet(); }
    });
  });
  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => switchTab(tab.dataset.tab)));

  // 事件委托：渲染时不再给每个课程卡/日期重复绑定监听，减少 DOM 操作与内存占用
  $('dateBar').addEventListener('click', (e) => {
    const el = e.target.closest('.day-head');
    if (!el) return;
    state.selectedDay = +el.dataset.day;
    state.scheduleView = 'day';
    saveState();
    switchTab('schedule');
  });
  $('grid').addEventListener('click', (e) => {
    const card = e.target.closest('.course-card');
    if (card) { openDetail(card.dataset.id); return; }
  });
  bindWeekSwipe();
  $('dayScroll').addEventListener('click', (e) => {
    const card = e.target.closest('.day-card');
    if (card) openDetail(card.dataset.id);
  });
  $('dayTitle').addEventListener('click', (e) => {
    if (!e.target.closest('#fullscreenBtn')) return;
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); }
    else if (document.documentElement.requestFullscreen) { document.documentElement.requestFullscreen().catch(() => {}); }
    else toast('当前浏览器不支持全屏');
  });
  $('weekGrid').addEventListener('click', (e) => {
    const cell = e.target.closest('.week-cell');
    if (!cell) return;
    state.viewWeek = +cell.dataset.week;
    saveState(); renderAll(); closeSheet('week');
  });

  $('fStart').innerHTML = PERIODS.map((p) => `<option value="${p.n}">第${p.n}节</option>`).join('');
  $('fEnd').innerHTML = PERIODS.map((p) => `<option value="${p.n}">第${p.n}节</option>`).join('');
  $('fWeeks').addEventListener('input', updateAddHint);
  $('deleteCourseBtn').addEventListener('click', () => {
    if (!editingId) return;
    const c = state.courses.find((x) => x.id === editingId);
    if (c && confirm(`删除「${c.name}」？`)) {
      state.courses = state.courses.filter((x) => x.id !== editingId);
      saveState(); closeSheet('add'); renderAll(); toast('已删除');
    }
  });
  $('saveCourseBtn').addEventListener('click', () => {
    const name = $('fName').value.trim();
    if (!name) { toast('请填写课程名称'); return; }
    const weeksText = $('fWeeks').value.trim() || '1-16';
    // 周次解析不出来时课程会在任何一周都不显示，用户会以为「课丢了」，这里直接拦住
    if (!parseWeeks(weeksText).size) {
      toast('周次格式无法识别，请用 1-16、1-16双、1,3,5,7-9 这类写法');
      return;
    }
    let start = +$('fStart').value, end = +$('fEnd').value;
    if (end < start) { const t = start; start = end; end = t; }
    const course = {
      id: editingId || uid(), name, teacher: $('fTeacher').value.trim(),
      room: $('fRoom').value.trim(), day: +$('fDay').value, start, end,
      weeks: weeksText, color: formColor
    };
    const conflicts = courseConflicts(course, editingId);
    if (conflicts.length && !confirm(`检测到与「${conflicts.map((c) => c.name).join('、')}」时间/周次重叠，仍要保存吗？`)) return;
    if (editingId) state.courses = state.courses.map((c) => c.id === editingId ? course : c);
    else state.courses.push(course);
    // 用户在编辑面板选的颜色要固定下来（之后导入新课不再改它），
    // 并且这门课在所有格子里的颜色一起变，避免同名课一半紫一半蓝
    state.colorLocks = Object.assign({}, state.colorLocks, { [name]: formColor });
    state.courses.forEach((c) => { if (c.name === name) c.color = formColor; });
    saveState(); closeSheet('add'); renderAll(); toast(editingId ? '已更新' : '已添加课程');
  });

  $('saveTermBtn').addEventListener('click', () => {
    state.term = $('termInput').value.trim() || DEFAULT_STATE.term;
    if (parseDate($('startDateInput').value)) state.startDate = $('startDateInput').value;
    state.currentWeekOverride = null;
    // 起始日期变了，当前周次要跟着重算，否则还停在按旧日期算出来的那一周
    state.viewWeek = currentWeek();
    state.selectedDay = todayIndex();
    saveState(); renderAll(); toast('学期设置已保存');
  });

  $('loadDemoBtn').addEventListener('click', () => {
    if (!confirm('载入示例课表会覆盖当前课程，确定继续？')) return;
    state.courses = DEMO_COURSES.map((c) => Object.assign({}, c, { id: uid() }));
    rebalanceColors(state.courses, {});
    saveState(); renderAll(); toast('示例课表已载入');
  });
  $('clearAllBtn').addEventListener('click', () => {
    if (!confirm('确定清空全部课程？')) return;
    state.courses = []; saveState(); renderAll(); toast('已清空');
  });

  // 导入按钮：label 内直接嵌一个透明 file input，点击落在 input 上由浏览器原生打开选择器。
  // 不再依赖 label[for] 的转发——部分安卓 WebView / 添加到主屏幕的 PWA 里转发会失灵。
  ['importPdfBtn', 'setupImportBtn'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('pointerdown', () => { initPdfWorker().catch(() => {}); }, { passive: true });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const input = el.querySelector('input[type=file]');
      if (input) input.click();
    });
  });

  const importPdfFile = async (file) => {
    toast('正在解析 PDF…');
    parseNotes = [];
    try {
      await initPdfWorker();
      const items = await extractPdfItems(file);
      const hasText = items.length > 0;
      let courses = [];
      if (hasText) {
        // 解析器万一在某种版式上抛错/漏识别，退回旧解析器再试一次，不让导入直接失败
        try { courses = parsePdfToCourses(items) || []; } catch (err) { console.error('parsePdfToCourses', err); }
        if (!courses.length) {
          try { courses = parsePdfToCoursesLegacy(items) || []; } catch (err) { console.error('parsePdfToCoursesLegacy', err); }
        }
      }
      let source = ' PDF';
      if (!courses.length) {
        // 无文字层，或提取到的文字不成课表（混合型 PDF）→ 回退 OCR
        if (location.protocol === 'file:') {
          throw new Error(hasText
            ? '未能从文字层识别课程，图片内容需在在线版中 OCR 识别，请用在线网址打开后导入'
            : '图片版 PDF 需在在线版中识别（本地文件的浏览器限制），请用在线网址打开后导入，或改用文字解析');
        }
        toast(hasText ? '文字层无课程，正在启用 OCR 识别…' : '图片版 PDF，正在启用 OCR 识别…');
        courses = await parseImagePdf(file, (msg) => toast(msg));
        source = '图片版 PDF（OCR）';
      }
      if (!courses.length) throw new Error('没有识别到课程，可改用「粘贴文字导入」');
      if (state.tab !== 'settings') switchTab('settings');
      showPreview(courses, source);
    } catch (err) {
      console.error(err);
      toast('导入失败：' + ((err && err.message) || err));
    }
  };

  // 设置页、首次引导、空状态三个入口共用一套选择文件处理
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (!input || input.type !== 'file' || !input.hasAttribute('data-import')) return;
    const file = input.files && input.files[0];
    input.value = '';
    if (file) importPdfFile(file);
  });

  $('parseTextBtn').addEventListener('click', () => {
    const courses = parseTextCourses($('pasteInput').value);
    if (!courses.length) { toast('没有识别到课程，请按示例格式填写'); return; }
    showPreview(courses, '文字');
  });

  $('confirmPreviewBtn').addEventListener('click', () => {
    if (!previewCourses.length) return;
    const conflictCount = previewCourses.filter((_, i) => previewConflicts(i).length).length;
    if (conflictCount && !confirm(`检测到 ${conflictCount} 条课程与现有课表或彼此时间冲突，仍要保存吗？`)) return;
    // 重复导入时任一门课只补全字段（尤其是「本部」补成「本部 10101H」），不会再存成两份
    const incoming = previewCourses.map(({ raw, ...c }) => c);
    let added = 0, updated = 0;
    incoming.forEach((c) => {
      const same = state.courses.find((x) => isSameCourse(x, c));
      if (!same) { state.courses.push(normalizeCourse(c)); added++; return; }
      let touched = false;
      if (c.room && (!same.room || (/\d/.test(c.room) && !/\d/.test(same.room)))) { same.room = c.room; touched = true; }
      if (c.teacher && !same.teacher) { same.teacher = c.teacher; touched = true; }
      // 周次取并集：同一门课两次导入写的周次不同时合并，而不是留成两条重叠卡
      const wset = new Set([...parseWeeks(same.weeks), ...parseWeeks(c.weeks)]);
      if (wset.size) {
        const merged = weeksToText(wset);
        if (merged && merged !== same.weeks) { same.weeks = merged; touched = true; }
      }
      if (touched) updated++;
    });
    // 合并完再统一分配一次颜色：新导入的课不会和已有课撞色，
    // 同一门课也会被拉成同一个颜色
    rebalanceColors(state.courses, state.colorLocks);
    ensureUniqueIds(state.courses);
    saveState(); renderAll();
    $('previewCard').hidden = true;
    $('previewList').innerHTML = '';
    toast(updated ? `已导入 ${added} 门，更新 ${updated} 门` : `已保存 ${added} 门课程`);
    previewCourses = [];
    state.scheduleView = 'week';
    switchTab('schedule');
  });

  $('shareBtn').addEventListener('click', async () => {
    const dt = weekDate(state.viewWeek, 0);
    const end = weekDate(state.viewWeek, 6);
    let text = `${state.term} 第${state.viewWeek}周（${fmtDate(dt)} ~ ${fmtDate(end)}）\n`;
    for (let d = 0; d < 7; d++) {
      const list = state.courses.filter((c) => +c.day === d).sort((a, b) => a.start - b.start);
      if (!list.length) continue;
      text += `\n${WEEK_NAMES[d]}\n`;
      list.forEach((c) => {
        text += `  ${periodAt(c.start).s}-${periodAt(c.end).e} ${c.name}｜${c.room || ''}｜${c.teacher || ''}｜${c.weeks}周${isActive(c, state.viewWeek) ? '' : '（非本周）'}\n`;
      });
    }
    try { await navigator.clipboard.writeText(text); toast('课表文本已复制'); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove(); toast('课表文本已复制');
    }
  });

  const saveSetupDate = () => {
    if (parseDate($('setupDateInput').value)) {
      state.startDate = $('setupDateInput').value;
      state.currentWeekOverride = null;
      state.viewWeek = currentWeek();
      saveState();
    }
  };
  $('setupImportBtn').addEventListener('pointerdown', () => { initPdfWorker().catch(() => {}); }, { passive: true });
  $('setupImportBtn').addEventListener('click', () => {
    saveSetupDate();
    closeSheet('setup');
  });
  $('setupPasteBtn').addEventListener('click', () => {
    saveSetupDate();
    closeSheet('setup');
    switchTab('settings');
    document.querySelector('.text-import').open = true;
    setTimeout(() => $('pasteInput').focus(), 120);
  });
  $('setupManualBtn').addEventListener('click', () => {
    saveSetupDate();
    closeSheet('setup');
    openAdd(null);
  });
  $('setupLaterBtn').addEventListener('click', () => {
    saveSetupDate();
    state.courses = DEMO_COURSES.map((c) => Object.assign({}, c, { id: uid() }));
    rebalanceColors(state.courses, {});
    saveState(); renderAll(); closeSheet('setup');
    toast('示例课表已载入');
  });

  // 横竖屏切换 / 分屏时 --rh 会变，卡片高度是按旧行高算的像素值，
  // 不重画就会出现卡片和网格行对不齐。只在视口尺寸真的变了才重绘：
  // 移动端工具栏收起、输入框聚焦也会发 resize，跟着重绘会打断正在进行的滑动/点击。
  let resizeTimer = 0;
  let lastVp = [window.innerWidth, window.innerHeight];
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const vp = [window.innerWidth, window.innerHeight];
      if (vp[0] === lastVp[0] && vp[1] === lastVp[1]) return;
      lastVp = vp;
      const sc = $('gridScroll');
      const top = sc ? sc.scrollTop : 0;
      renderCurrentView();
      if (sc) sc.scrollTop = top;
      if (state.tab === 'home') requestAnimationFrame(centerHomeChip);
    }, 180);
  });
}

/* ---------------- 启动 ---------------- */
/* 线上分享链接：PWA 安装器会独立请求 manifest 与图标，必须带 sharecode；
   动态生成 manifest 并用 Blob URL 覆盖，确保所有图标 URL 都带码。 */
function patchPwaForShareCode() {
  const code = window.__SHARECODE__;
  if (!code || location.protocol === 'file:') return;
  // 页面内的图标 img 补码
  document.querySelectorAll('img[src^="icon-"]').forEach((img) => {
    const u = new URL(img.getAttribute('src'), location.href);
    u.searchParams.set('sharecode', code);
    img.src = u.href;
  });
  // 动态 manifest：图标与 start_url 都带码
  fetch('manifest.json?sharecode=' + encodeURIComponent(code))
    .then((r) => r.ok ? r.json() : null)
    .then((m) => {
      if (!m) return;
      const withCode = (p) => {
        const u = new URL(p, location.href);
        u.searchParams.set('sharecode', code);
        return u.href;
      };
      m.start_url = withCode(m.start_url || './');
      m.icons = (m.icons || []).map((i) => Object.assign({}, i, { src: withCode(i.src) }));
      const link = document.querySelector('link[rel=manifest]');
      if (link) {
        if (link.href && link.href.startsWith('blob:')) URL.revokeObjectURL(link.href);
        link.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' }));
      }
    })
    .catch(() => {});
}

function init() {
  // 每次打开都直接进入周课表并选中当天；首次无课程时不弹窗遮挡，显示页内导入入口。
  state.viewWeek = currentWeek();
  state.selectedDay = todayIndex();
  // 每次打开首页都停在今天，而不是上次看过的那一天
  state.selectedDate = fmtDate(new Date());
  state.tab = 'schedule';
  state.scheduleView = 'week';
  // 重复导入留下的「同格重叠」记录合并掉，否则一格里叠着两张卡，
  // 点开看到的可能是另一条记录的星期/教室
  state.courses = mergeDuplicateCourses(state.courses);
  state.courses = ensureUniqueIds(state.courses);
  // 一次性颜色纠偏：老版本里「高等数学」「线性代数」都命中 /代数/ 而分到同一个紫色，
  // 这里把同名课拉成同色、不同课拆开。只跑一次，之后以用户手动选的颜色为准。
  if (state.colorScheme !== 2) {
    rebalanceColors(state.courses, state.colorLocks);
    state.colorScheme = 2;
  }
  applyTheme();
  applyBackground();
  $('setupDateInput').value = state.startDate;
  patchPwaForShareCode();
  bindEvents();
  renderAll();
  saveState();
  refreshInstallCard();
  window.__APP_READY__ = true;
}
init();
