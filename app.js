/* SMC-Procedure — app.js : แกนกลาง (เรียก API · ตัวช่วย · หน้าต่าง · เข้าสู่ระบบ · เมนู · เส้นทาง) */
'use strict';
var SP_BUILD = '2569-12-02.3';
var SP_API_BUILD = '2569-12-02.3';
var S = { token: null, boot: null, me: null, route: '', brand: null, cache: {} };
var RST_TH = { OPEN: 'เปิดบันทึก', SUBMITTED: 'ส่งตรวจแล้ว', CONFIRMED: 'ยืนยันแล้ว', SENT: 'ส่ง HR แล้ว', LOCKED: 'ล็อกผลแล้ว' };
var RST_ORDER = ['OPEN', 'SUBMITTED', 'CONFIRMED', 'SENT', 'LOCKED'];
var FLAG_TH = { NO_EMP: 'มีที่นั่งที่ยังไม่มีรหัสพนักงาน', TEAM_PARTIAL: 'ทีมไม่ครบตามจำนวนสูงสุด', TEAM_EMPTY_REQ: 'ที่นั่งที่จำเป็นยังว่าง', MAIN_DUP: 'คนเดียวรับบทบาทหลักมากกว่า 1',
  CODE_NOT_IN_MAP: 'รหัสรายได้ไม่ตรง Mapping ปัจจุบัน', R105_SWAP: 'R105-5/6 สลับ (ระบบเดิม · ไม่แก้ย้อนหลัง)', RATE_MISMATCH: 'อัตราไม่ตรงทะเบียนปัจจุบัน', AN_MISMATCH: 'ชนิดดมยาเดิมไม่ตรงรหัส', DUP_HN: 'HN ซ้ำวันเดียวกัน (ยืนยันแล้ว)', NAME_FIXED: 'ระบบเดิมไม่มีรหัส · หารหัสจากชื่อให้', STAFF_LEFT: 'มีผู้พ้นสภาพก่อนวันทำหัตถการ' };
/** ธงข้อมูล (ไม่ต้องแก้) — ไม่แสดงในรายการ · อธิบายในป๊อปอัปเคสเท่านั้น */
var INFO_FLAGS = { DUP_HN: 1, NAME_FIXED: 1, R105_SWAP: 1, AN_MISMATCH: 1 };
var BLOCK = { NO_EMP: 1, TEAM_EMPTY_REQ: 1, MAIN_DUP: 1 };

/* =================================================================== ตัวช่วย */
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function nf(n) { return (+n || 0).toLocaleString('th-TH'); }
function baht(n) { return (+n || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 }); }
var TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
var TH_MONF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
var TH_DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
function thDate(iso, time) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); if (!m) return '-';
  return (+m[3]) + ' ' + TH_MON[+m[2] - 1] + ' ' + String(+m[1] + 543).slice(2) + (time && m[4] ? ' ' + m[4] + ':' + m[5] : '');
}
function thYm(ym, full) { var m = String(ym || '').match(/^(\d{4})-(\d{2})/); return m ? (full === false ? TH_MON : TH_MONF)[+m[2] - 1] + ' ' + (+m[1] + 543) : '-'; }
function shortYm(ym) { var m = String(ym || '').match(/^(\d{4})-(\d{2})/); return m ? TH_MON[+m[2] - 1] + ' ' + String(+m[1] + 543).slice(2) : ''; }
function today() { var d = new Date(), z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function thisYm() { return today().slice(0, 7); }
function addYm(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
function fyOf(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return (m >= 10 ? y + 1 : y) + 543; }
function daysBetween(a, b) { var x = a.split('-'), y = b.split('-'); return Math.round((Date.UTC(+y[0], +y[1] - 1, +y[2]) - Date.UTC(+x[0], +x[1] - 1, +x[2])) / 86400000); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function codeKey(c) { var m = String(c || '').match(/^([A-Za-z]*)(\d+)(?:-(\d+))?(.*)$/); return m ? [m[1], +m[2], m[3] ? +m[3] : -1, m[4]] : [String(c), 0, 0, '']; }
function cmpCode(a, b) { var x = codeKey(a), y = codeKey(b); for (var i = 0; i < 4; i++) { if (x[i] < y[i]) return -1; if (x[i] > y[i]) return 1; } return 0; }
function hasRole(r) { return S.me && S.me.roles.indexOf(r) >= 0; }
function isAdmin() { return hasRole('ADMIN'); }
function isClinic() { return hasRole('ADMIN') || hasRole('CLINIC'); }
function isRecorder() { return isClinic() || hasRole('UNIT'); }
function isViewer() { return isRecorder() || hasRole('EXEC'); }
function money() { return !!(S.me && S.me.money); }
function M() { return (S.boot && S.boot.masters) || { units: [], procs: [], codes: [], seats: {}, wards: [], rights: [] }; }
function unitOf(id) { return M().units.filter(function (u) { return u.unitId === id; })[0] || { unitId: id, shortName: id, name: id }; }
function procOf(hs) { return M().procs.filter(function (p) { return p.hsCode === hs; })[0] || null; }
function codeOf(c) { return M().codes.filter(function (x) { return x.hrCode === c; })[0] || null; }
function myUnits() { var e = S.me.editUnits; return M().units.filter(function (u) { return e === null || e.indexOf(u.unitId) >= 0; }); }
function uchip(id) { var u = unitOf(id); return '<span class="uchip u-' + esc(id) + '"><i class="u-dot" style="background:var(--u)"></i>' + esc(u.shortName || id) + '</span>'; }
function stChip(st) { return '<span class="chip ' + esc(st) + '">' + esc(RST_TH[st] || st) + '</span>'; }
function flagChips(fl) { return (fl || []).filter(function (f) { return f && !INFO_FLAGS[f]; }).map(function (f) { return '<span class="chip ' + (BLOCK[f] ? 'flag' : 'warnf') + '" title="' + esc(FLAG_TH[f] || f) + '">' + ic(BLOCK[f] ? 'alert' : 'flag') + esc(FLAG_TH[f] || f) + '</span>'; }).join(' '); }
var AV_COL = ['#0F766E', '#12263A', '#5B7FD6', '#E39B3B', '#6d3fc7', '#0e7490', '#9d174d', '#4d7c0f'];
function avatar(name, size) {
  var n = String(name || '?').replace(/^(นายแพทย์|แพทย์หญิง|นางสาว|นาย|นาง|พว\.|น\.ส\.)\s*/, ''), ch = n.charAt(0) || '?', h = 0;
  for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  return '<span class="av" style="width:' + (size || 32) + 'px;height:' + (size || 32) + 'px;background:' + AV_COL[h % AV_COL.length] + '">' + esc(ch) + '</span>';
}

/* =================================================================== ไอคอน */
var ICONS = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 2v-8.5z"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  compare: '<path d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  badge: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17c.6-1.8 2-2.8 3.5-2.8s2.9 1 3.5 2.8M15 9h3M15 13h3"/>',
  cert: '<circle cx="12" cy="9" r="6"/><path d="m8.5 13.5-1.5 7.5 5-3 5 3-1.5-7.5"/><path d="m9.8 9 1.5 1.5 3-3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.3-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.6.2 4.4 2 5 5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3 6 9 7 9-7"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5M15 12H3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  infinity: '<path d="M7 9a3 3 0 1 0 0 6c2.5 0 7.5-6 10-6a3 3 0 1 1 0 6c-2.5 0-7.5-6-10-6Z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  sl: '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><path d="M8 8h8M8 12h5"/><circle cx="15.5" cy="16" r="2.4"/><path d="m14 18-1 3 2.5-1 2.5 1-1-3"/>',
  sp: '<path d="M4 20 14.5 9.5"/><path d="m13 6 5 5"/><path d="M15.5 3.5 20.5 8.5 17 12 12 7Z"/><path d="M4 20h6"/>',
  case: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M8 2.5v3M16 2.5v3M3 9.5h18M8 14h4M8 17.5h7"/>',
  round: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 18v-4M12 18v-6M16 18v-2"/>',
  zip: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M10 4h1M10 7h1M10 10h1M10 13h1v3h-1z"/>',
  print: '<path d="M6 9V2h12v7"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v8H6z"/>',
  doctor: '<circle cx="12" cy="7" r="4"/><path d="M5 21c.7-3.8 3.5-6 7-6s6.3 2.2 7 6"/><path d="M16.5 14.5v3a2 2 0 0 1-4 0"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  flag: '<path d="M4 22V4"/><path d="M4 4h12l-2 4 2 4H4"/>',
  chev: '<path d="m6 9 6 6 6-6"/>', chevl: '<path d="m15 6-6 6 6 6"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  collapse: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M15 10l-2 2 2 2"/>', expand: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M13 10l2 2-2 2"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'
};
function ic(name, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>'; }

/* =================================================================== เรียก API (คิว 4 ช่อง · ลองซ้ำเฉพาะคำสั่งอ่าน) */
var NET = { active: 0, queue: [], MAX: 4 };
function netSlot() { return new Promise(function (res) { if (NET.active < NET.MAX) { NET.active++; res(); } else NET.queue.push(res); }); }
function netDone() { var n = NET.queue.shift(); if (n) n(); else NET.active = Math.max(0, NET.active - 1); }
function isRead(a) { return /^(get|list|bootstrap|branding|ping|my|search|patInfo|report|case|facts)/.test(a) && a !== 'reportFile'; }
var WRITE_FACTS = { saveCase: 1, deleteCase: 1, roundAction: 1, runMigrate: 1, rebuildFacts: 1, runArchive: 1, saveMaster: 1 };
function fetchOnce(action, payload) {
  if (window.SP_MOCK) return window.SP_MOCK(action, S.token, payload || {});
  if (!window.API_URL || /ใส่ลิงก์/.test(window.API_URL)) return Promise.reject(new Error('ยังไม่ได้ตั้งค่า API_URL ในไฟล์ config.js'));
  return fetch(window.API_URL, { method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store', body: JSON.stringify({ action: action, token: S.token, payload: payload || {} }) })
    .then(function (r) { return r.text(); })
    .then(function (t) { if (String(t).trim().charAt(0) === '<') { var e = new Error('เซิร์ฟเวอร์ Google ไม่ว่างชั่วคราว กรุณาลองใหม่'); e.busy = true; throw e; } return JSON.parse(t); },
      function () { var e = new Error('เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'); e.net = true; throw e; });
}
function api(action, payload) {
  var waits = [700, 1600, 3200], tries = 0, read = isRead(action) || action === 'reportFile';
  var attempt = function () {
    return netSlot().then(function () { return fetchOnce(action, payload); }).then(function (x) { netDone(); return x; }, function (e) {
      netDone(); if (read && tries < waits.length && (e.busy || e.net)) { var w = waits[tries++]; return new Promise(function (r) { setTimeout(r, w); }).then(attempt); } throw e;
    });
  };
  return attempt().then(function (res) {
    if (!res.ok) { if (res.error === 'SESSION_EXPIRED') { logout(true); throw new Error('หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่'); } throw new Error(res.error || 'เกิดข้อผิดพลาด'); }
    if (WRITE_FACTS[action] && window.factsDirty) factsDirty();
    return res.data;
  });
}
/** แคชหน้าจอ (แสดงทันที แล้วโหลดใหม่เงียบ ๆ) */
function cached(key, fn, onData) {
  if (S.cache[key]) onData(S.cache[key], true);
  return fn().then(function (d) { S.cache[key] = d; onData(d, false); return d; });
}

/* =================================================================== UI กลาง */
function toast(msg, type, ms) {
  var box = $('#toasts'), el = document.createElement('div');
  el.className = 'toast ' + (type || ''); el.innerHTML = ic(type === 'err' ? 'alert' : type === 'ok' ? 'check' : 'info') + '<div>' + esc(msg) + '</div>';
  box.appendChild(el);
  setTimeout(function () { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 320); }, ms || (type === 'err' ? 6000 : 3200));
}
function errToast(e) { toast(e && e.message ? e.message : String(e), 'err'); }
function modal(opts) {
  var bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal ' + (opts.wide ? 'wide ' : '') + (opts.cls || '') + '" role="dialog" aria-modal="true"><div class="mh"><h3>' + (opts.title || '') + '</h3><button class="btn ghost icon sm" data-x aria-label="ปิด">' + ic('x') + '</button></div><div class="mb">' + (opts.body || '') + '</div>' + (opts.buttons && opts.buttons.length ? '<div class="mf"></div>' : '') + '</div>';
  document.body.appendChild(bg);
  document.body.classList.add('noscroll');
  var close = function () { bg.remove(); if (!$('.modal-bg')) document.body.classList.remove('noscroll'); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); };
  var onKey = function (e) { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  $('[data-x]', bg).onclick = close;
  bg.addEventListener('mousedown', function (e) { if (e.target === bg && !opts.sticky) close(); });
  var mf = $('.mf', bg);
  (opts.buttons || []).forEach(function (b) {
    var btn = document.createElement('button'); btn.className = 'btn ' + (b.cls || ''); btn.innerHTML = b.label; if (b.id) btn.id = b.id;
    btn.onclick = function () {
      var r = b.onClick ? b.onClick(close, bg, btn) : null;
      if (r && r.then) { busy(btn, true); r.then(function (v) { busy(btn, false); if (v !== false) close(); }, function (e) { busy(btn, false); errToast(e); }); }
      else if (r !== false) close();
    };
    mf.appendChild(btn);
  });
  if (opts.onOpen) opts.onOpen(bg, close);
  return { el: bg, close: close };
}
function confirmBox(title, body, okLabel, cls) {
  return new Promise(function (res) { var done = false; modal({ title: title, body: '<div>' + body + '</div>', buttons: [{ label: 'ยกเลิก' }, { label: okLabel || 'ยืนยัน', cls: cls || 'primary', onClick: function () { done = true; res(true); } }], onClose: function () { if (!done) res(false); } }); });
}
function promptBox(title, label, opts) {
  opts = opts || {};
  return new Promise(function (res) {
    var done = false;
    modal({ title: title, body: (opts.html || '') + '<label class="f">' + label + '</label><textarea class="inp" id="pb-in" placeholder="' + esc(opts.placeholder || '') + '">' + esc(opts.value || '') + '</textarea>',
      buttons: [{ label: 'ยกเลิก' }, { label: opts.ok || 'ยืนยัน', cls: opts.cls || 'primary', onClick: function () { var v = $('#pb-in').value.trim(); if (opts.required !== false && !v) { toast('กรุณากรอก' + label, 'warn'); return false; } done = true; res(v); } }],
      onClose: function () { if (!done) res(null); } });
  });
}
function drawer(html, onOpen) {
  closeDrawer();
  var bg = document.createElement('div'); bg.className = 'drawer-bg'; bg.id = 'drawer-bg';
  var d = document.createElement('aside'); d.className = 'drawer'; d.id = 'drawer'; d.innerHTML = html;
  document.body.appendChild(bg); document.body.appendChild(d);
  bg.onclick = closeDrawer;
  if (onOpen) onOpen(d);
  return d;
}
function closeDrawer() { var a = $('#drawer'), b = $('#drawer-bg'); if (a) a.remove(); if (b) b.remove(); }
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('.modal-bg')) closeDrawer(); });
function loadingHtml(t) { return '<div class="loading"><span class="spin"></span>' + esc(t || 'กำลังโหลด…') + '</div>'; }
function emptyHtml(t, icon) { return '<div class="empty">' + ic(icon || 'info') + '<div>' + esc(t) + '</div></div>'; }
function busy(btn, on, label) { if (!btn) return; if (on) { btn._h = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin" style="width:16px;height:16px;border-width:2px"></span>' + (label ? ' ' + label : ''); } else { btn.disabled = false; if (btn._h) btn.innerHTML = btn._h; } }
function countUp(root) {
  $$('[data-n]', root).forEach(function (el) {
    var t = +el.dataset.n, t0 = performance.now(), dur = 800;
    (function f(now) { var p = Math.min((now - t0) / dur, 1); el.textContent = nf(Math.round(t * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(f); })(t0);
  });
}
function seg(id, opts, cur) { return '<div class="seg" id="' + id + '">' + opts.map(function (o) { return '<button data-v="' + esc(o[0]) + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
function onSeg(id, fn) { $$('#' + id + ' button').forEach(function (b) { b.onclick = function () { $$('#' + id + ' button').forEach(function (x) { x.classList.toggle('on', x === b); }); fn(b.dataset.v); }; }); }
function monthOptions(back, fwd, cur) {
  var out = [], m = addYm(thisYm(), fwd || 0);
  for (var i = 0; i < (back || 18) + (fwd || 0); i++) { out.push('<option value="' + m + '"' + (m === cur ? ' selected' : '') + '>' + thYm(m) + '</option>'); m = addYm(m, -1); }
  return out.join('');
}
function unitOptions(cur, all, list) { return (all ? '<option value="">ทุกหน่วย</option>' : '') + (list || M().units).map(function (u) { return '<option value="' + esc(u.unitId) + '"' + (u.unitId === cur ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join(''); }
function downloadBlob(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function b64ToBlob(b64, mime) { var bin = atob(b64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], { type: mime }); }

/* =================================================================== ท้ายเอกสาร (ออดิท): จัดพิมพ์โดย… เมื่อวันที่… เวลา… โดย… */
var LAST_PRINT = { ref: '' };
function printedLine(kind) {
  var d = new Date(), z = function (n) { return ('0' + n).slice(-2); };
  var ref = 'SP' + (kind || 'W') + '-' + String(d.getFullYear()).slice(2) + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + '-' + String(S.me.empCode).slice(-4);
  LAST_PRINT = { ref: ref, at: d };
  return 'จัดพิมพ์โดยระบบ SMC-Procedure เมื่อวันที่ ' + d.getDate() + ' ' + TH_MONF[d.getMonth()] + ' ' + (d.getFullYear() + 543) + ' เวลา ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ' น. โดย ' + (S.me.name || '-') + ' (' + S.me.empCode + ') · เลขอ้างอิง ' + ref;
}

/* =================================================================== ธีมสว่าง/มืด */
function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; try { localStorage.setItem('sp_theme', t || ''); } catch (e) { } }
function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
function toggleTheme() { applyTheme(isDark() ? 'light' : 'dark'); $$('.th-btn').forEach(function (b) { b.innerHTML = ic(isDark() ? 'sun' : 'moon'); }); }
(function () { try { var t = localStorage.getItem('sp_theme'); if (t) applyTheme(t); } catch (e) { } })();

/* =================================================================== เข้าสู่ระบบ (บัญชี HR Connect) */
function saveSession() { try { localStorage.setItem('sp_token', S.token || ''); } catch (e) { } }
function logout(silent) {
  if (!silent && S.token) api('logout').catch(function () { });
  S.token = null; S.boot = null; S.me = null; S.cache = {};
  try { localStorage.removeItem('sp_token'); } catch (e) { }
  closeDrawer();
  renderLogin(silent ? 'expired' : '');
}
function afterLogin(d) {
  S.token = d.token; saveSession(); applyBoot(d.boot);
  if (window.loadRegistry) setTimeout(function () { loadRegistry().catch(function () { }); }, 600);
  if (!location.hash || location.hash.length < 3) location.hash = '#/' + homeRoute();
  route();
}
function applyBoot(b) { S.boot = b; S.me = b.me; }
function homeRoute() { return isViewer() ? 'dash' : 'me'; }
function trySso(onFail) {
  var h = null; try { h = localStorage.getItem('hrc_token'); } catch (e) { }
  if (!h) return onFail();
  $('#app').innerHTML = '<div class="boot"><div class="lg"><span class="spin"></span><span>กำลังเข้าต่อจาก HR Connect…</span></div></div>';
  S.token = null;
  api('ssoLogin', { hrc: h }).then(afterLogin).catch(function (e) { onFail(e.message); });
}
function renderLogin(mode, msg) {
  var b = S.brand || {}, hrc = b.hrcUrl || 'https://hr-somdej.github.io/hr-connect/';
  $('#app').innerHTML = '<div class="login"><div class="art"><div class="org"><img src="logo.jpg" alt=""><div>' + esc(b.clinicName || 'คลินิกพิเศษเฉพาะทางนอกเวลา') + '<br>' + esc(b.orgName || 'โรงพยาบาลสมเด็จพระบรมราชเทวี ณ ศรีราชา') + '</div></div>' +
    '<div><div class="row"><div class="brand" style="padding:0"><div class="logo">' + ic('sp') + '</div></div><span class="chip" style="background:rgba(255,255,255,.14);color:#fff">SMC-Procedure</span></div>' +
    '<h1>บันทึกหัตถการนอกเวลา<br><em>ครบ ถูก ตรวจได้ ในที่เดียว</em></h1><p>บันทึกเคสห้องผ่าตัด ห้องส่องกล้อง และห้องสวนหัวใจ ระบบคำนวณค่าตอบแทนตามรหัสรายได้ ตรวจทีมให้อัตโนมัติ และออกไฟล์นำเข้า HRMi พร้อมตารางเวรได้ในคลิกเดียว</p></div>' +
    '<div class="feats"><div>' + ic('case') + '<b>บันทึกเร็ว</b>ค้นชื่อผู้ป่วยจาก HN · ทีมตาม Mapping</div><div>' + ic('round') + '<b>รอบเดือนชัดเจน</b>ส่งตรวจ → ยืนยัน → ส่ง HR · รองรับตกเบิก</div><div>' + ic('zip') + '<b>ไฟล์ครบชุด</b>HRMi รูปแบบเดิม · ตารางเวร PDF/Excel</div></div></div>' +
    '<div class="form"><div class="box"><h2>เข้าสู่ระบบ</h2><p class="muted">ใช้บัญชีเดียวกับ SOMDEJ HR Connect</p>' +
    (mode === 'expired' ? '<div class="note warn mt12">' + ic('info') + '<div>หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่</div></div>' : '') +
    (msg ? '<div class="note warn mt12">' + ic('info') + '<div>' + esc(msg) + '</div></div>' : '') +
    (b.announcement ? '<div class="note info mt12">' + ic('info') + '<div>' + esc(b.announcement) + '</div></div>' : '') +
    '<div class="card mt16"><a class="btn green block lg" href="' + esc(hrc) + '">' + ic('login') + ' เข้าผ่าน HR Connect</a><p class="tiny muted center mt8">เข้า HR Connect แล้วกดเมนู "SMC-Procedure" ระบบจะเข้าต่อให้เอง</p>' +
    '<div class="orline">หรือกรอกที่นี่</div>' +
    '<div class="field"><label class="f" for="l-emp">รหัสพนักงาน</label><input class="inp" id="l-emp" inputmode="numeric" maxlength="7" autocomplete="username" placeholder="เลข 7 หลัก"></div>' +
    '<div class="field" id="l-pwf"><label class="f" for="l-pw">รหัสผ่าน HR Connect</label><input class="inp" id="l-pw" type="password" autocomplete="current-password"></div>' +
    '<div class="field hide" id="l-cidf"><label class="f" for="l-cid">เลขบัตรประชาชน 13 หลัก</label><input class="inp" id="l-cid" inputmode="numeric" maxlength="17" autocomplete="off"><div class="help">สำหรับบุคลากรที่ยังไม่เคยตั้งรหัสผ่านใน HR Connect (ดูเคสของตัวเองเท่านั้น) · ระบบไม่บันทึกเลขบัตร</div></div>' +
    '<button class="btn primary block lg" id="l-go">' + ic('login') + ' เข้าสู่ระบบ</button>' +
    '<div class="row between mt12 small"><a href="#" id="l-sw">ยังไม่เคยตั้งรหัสผ่าน? ใช้เลขบัตรประชาชน</a><a href="' + esc(hrc) + '">ลืมรหัสผ่าน</a></div></div>' +
    '<p class="tiny muted mt12">' + ic('info') + ' ติดต่อ ' + esc(b.deptName || 'ฝ่ายทรัพยากรบุคคล') + ' โทร ' + esc(b.supportPhone || '23400 - 23419') + ' · รุ่น ' + SP_BUILD + '</p><div id="l-api" class="tiny muted"></div></div></div></div>';
  var cid = false;
  $('#l-sw').onclick = function (e) { e.preventDefault(); cid = !cid; $('#l-pwf').classList.toggle('hide', cid); $('#l-cidf').classList.toggle('hide', !cid); this.textContent = cid ? 'ใช้รหัสผ่าน HR Connect' : 'ยังไม่เคยตั้งรหัสผ่าน? ใช้เลขบัตรประชาชน'; };
  var go = function () {
    var btn = $('#l-go'); busy(btn, true, 'กำลังตรวจสอบ'); S.token = null;
    api('login', cid ? { empCode: $('#l-emp').value.trim(), cid: $('#l-cid').value } : { empCode: $('#l-emp').value.trim(), password: $('#l-pw').value })
      .then(afterLogin).catch(function (e) { busy(btn, false); errToast(e); });
  };
  $('#l-go').onclick = go;
  $('#l-pw').onkeydown = $('#l-cid').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  $('#l-emp').onkeydown = function (e) { if (e.key === 'Enter') (cid ? $('#l-cid') : $('#l-pw')).focus(); };
  api('ping').then(function (p) { $('#l-api').innerHTML = '<span class="dot ok"></span> เชื่อมต่อระบบแล้ว (หลังบ้าน ' + esc(p.build) + ')'; }).catch(function (e) { $('#l-api').innerHTML = '<span class="dot danger"></span> ' + esc(e.message); });
}

/* =================================================================== โครงหน้า + เมนู */
function navItems() {
  var L = [];
  if (isViewer()) L.push({ sec: 'ภาพรวม' }, { r: 'dash', t: 'แดชบอร์ด', i: 'chart', m: 'ภาพรวม' });
  if (isRecorder()) L.push({ sec: 'งานบันทึก' }, { r: 'record', t: 'บันทึกเคสใหม่', i: 'plus', m: 'บันทึก' }, { r: 'cases', t: 'รายการเคส', i: 'case', m: 'เคส' });
  if (isViewer()) L.push({ sec: 'รอบเดือน & รายงาน' }, { r: 'rounds', t: 'รอบเดือน / ส่ง HR', i: 'round', m: 'รอบ', badge: S.boot && S.boot.round && S.boot.round.warn ? '!' : '' }, { r: 'reports', t: 'รายงาน / ตารางเวร', i: 'report' });
  L.push({ sec: 'ของฉัน' }, { r: 'me', t: 'เคสของฉัน', i: 'user', m: 'ของฉัน' });
  if (isAdmin()) L.push({ sec: 'ระบบ' }, { r: 'settings', t: 'ตั้งค่า / ทะเบียน', i: 'settings' }, { r: 'audit', t: 'ประวัติการใช้งาน', i: 'history' });
  else if (hasRole('CLINIC')) L.push({ sec: 'ระบบ' }, { r: 'settings', t: 'ทะเบียน / บุคลากรประจำหน่วย', i: 'settings' });
  L.push({ sec: 'ช่วยเหลือ' }, { r: 'help', t: 'วิธีใช้ & คำถามที่พบบ่อย', i: 'help', m: isViewer() ? '' : 'วิธีใช้' });
  return L;
}
function isMini() { var v = null; try { v = localStorage.getItem('sp_mini'); } catch (e) { } return v == null ? (innerWidth > 860 && innerWidth < 1180) : v === '1'; }
function setMini(on) { try { localStorage.setItem('sp_mini', on ? '1' : '0'); } catch (e) { } document.body.classList.toggle('mini', !!on); var b = $('#b-mini'); if (b) { b.innerHTML = ic(on ? 'expand' : 'collapse'); b.title = on ? 'ขยายเมนู' : 'ย่อเมนู'; } }
function openMobileNav(on) { document.body.classList.toggle('nav-open', !!on); }
function shell(title, sub, actions) {
  var app = $('#app');
  if (!$('.shell', app)) {
    app.innerHTML = '<div class="shell"><aside class="side" id="side"><div class="brand"><div class="logo">' + ic('sp') + '</div><div class="bt"><b>SMC-Procedure</b><span>บันทึกหัตถการนอกเวลา · คลินิกพิเศษ</span></div><button class="mini-btn" id="b-mini" type="button"></button><button class="mini-btn m-close" id="b-mclose" type="button" aria-label="ปิดเมนู">' + ic('x') + '</button></div><nav class="nav" id="nav"></nav>' +
      '<div class="me"><div class="me-who">' + avatar(S.me.name || S.me.empCode, 34) + '<div class="bt"><b>' + esc(S.me.name || S.me.empCode) + '</b><span>' + esc(S.me.rolesTh.filter(function (r) { return r !== 'บุคลากร' || S.me.roles.length === 1; }).join(' · ')) + '</span></div></div>' +
      '<div class="me-act"><button class="btn th-btn" id="b-th" title="สลับโหมดสว่าง/มืด">' + ic(isDark() ? 'sun' : 'moon') + '</button><a class="btn" href="' + esc((S.boot.app || {}).hrcUrl || '#') + '" title="กลับ HR Connect">' + ic('link') + '<span class="bt"> HR Connect</span></a><button class="btn" id="b-out" title="ออกจากระบบ">' + ic('logout') + '<span class="bt"> ออก</span></button></div>' +
      '<div class="tiny ver bt">รุ่น ' + SP_BUILD + '</div></div></aside><div class="side-bg" id="side-bg"></div>' +
      '<main class="main"><div class="mobile-top"><button class="btn icon" id="m-menu" aria-label="เมนู">' + ic('menu') + '</button><div class="logo">' + ic('sp') + '</div><b>SMC-Procedure</b><button class="btn icon th-btn" id="m-th" aria-label="โหมดมืด">' + ic(isDark() ? 'sun' : 'moon') + '</button></div><div id="topbar" class="topbar"></div><div id="page"></div></main></div><nav class="bottomnav" id="bnav"></nav>';
    $('#b-out').onclick = function () { confirmBox('ออกจากระบบ', 'ต้องการออกจากระบบหรือไม่', 'ออกจากระบบ').then(function (y) { if (y) logout(); }); };
    $$('.th-btn').forEach(function (b) { b.onclick = toggleTheme; });
    $('#b-mini').onclick = function () { setMini(!document.body.classList.contains('mini')); };
    $('#m-menu').onclick = function () { openMobileNav(true); };
    $('#b-mclose').onclick = $('#side-bg').onclick = function () { openMobileNav(false); };
    $('#nav').addEventListener('click', function (e) { if (e.target.closest('a')) openMobileNav(false); });
    setMini(isMini());
  }
  renderNav();
  $('#topbar').innerHTML = '<div class="grow"><h1>' + title + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div><div class="row nw noprint tb-act">' + (actions || '') + '<button class="btn helpbtn" data-help="' + S.route + '" title="วิธีใช้หน้านี้">?</button></div>';
  $('[data-help]', $('#topbar')).onclick = function () { if (window.showHelp) showHelp(S.route); };
  return $('#page');
}
function renderNav() {
  var r = S.route, items = navItems();
  $('#nav').innerHTML = items.map(function (x) { return x.sec ? '<div class="sec">' + x.sec + '</div>' : '<a href="#/' + x.r + '" class="' + (r === x.r ? 'on' : '') + '" title="' + esc(x.t) + '">' + ic(x.i) + '<span>' + x.t + '</span>' + (x.badge ? '<em class="badge">' + x.badge + '</em>' : '') + '</a>'; }).join('');
  var mob = items.filter(function (x) { return x.r && x.m; }).slice(0, 5);
  $('#bnav').innerHTML = mob.map(function (x) { return '<a href="#/' + x.r + '" class="' + (r === x.r ? 'on' : '') + '">' + ic(x.i) + '<span>' + x.m + '</span></a>'; }).join('');
  $('#bnav').style.display = mob.length > 1 ? '' : 'none';
}
function refreshBoot() { return api('bootstrap').then(function (b) { applyBoot(b); renderNav(); return b; }).catch(function () { }); }

/* =================================================================== เส้นทาง */
var PAGES = {};
function route() {
  if (!S.token || !S.me) return;
  closeDrawer();
  var h = (location.hash || '').replace(/^#\/?/, ''), parts = h.split('/'), name = parts[0] || homeRoute();
  var allowed = navItems().filter(function (x) { return x.r; }).map(function (x) { return x.r; });
  if (allowed.indexOf(name) < 0) name = homeRoute();
  S.route = name;
  window.scrollTo(0, 0); openMobileNav(false); if (window.closePop) closePop();
  var pgEl = $('#page'); if (pgEl) { pgEl.style.animation = 'none'; void pgEl.offsetHeight; pgEl.style.animation = ''; }
  $$('.modal-bg').forEach(function (m) { m.remove(); }); document.body.classList.remove('noscroll');
  try { (PAGES[name] || PAGES[homeRoute()])(parts.slice(1).map(decodeURIComponent)); } catch (e) { console.error(e); errToast(e); }
}
window.addEventListener('hashchange', route);

/* =================================================================== เริ่มระบบ */
function checkVersion() {
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
    if (v.build && v.build !== SP_BUILD && !$('#vbar')) {
      var d = document.createElement('div'); d.id = 'vbar'; d.className = 'note info'; d.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:150;box-shadow:var(--shadow-lg)';
      d.innerHTML = ic('refresh') + '<div>มีรุ่นใหม่ (' + esc(v.build) + ') <a href="#" onclick="location.reload(true);return false">กดเพื่อโหลดใหม่</a></div>'; document.body.appendChild(d);
    }
  }).catch(function () { });
}
function registerSW() { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { }); }
function start() {
  registerSW();
  try { S.token = localStorage.getItem('sp_token') || null; } catch (e) { }
  var done = function () { var bs = $('#bootsplash'); if (bs) bs.remove(); };
  api('branding').then(function (b) { S.brand = b; }).catch(function () { }).then(function () {
    if (!S.token) { done(); return trySso(function (m) { renderLogin('', m); }); }
    return api('bootstrap').then(function (b) {
      applyBoot(b); done();
      if (b.app && b.app.build !== SP_API_BUILD && isAdmin()) setTimeout(function () { toast('หลังบ้านเป็นรุ่น ' + b.app.build + ' แต่หน้าเว็บต้องการรุ่น ' + SP_API_BUILD + ' — กรุณา Deploy Apps Script รุ่นใหม่', 'warn', 9000); }, 800);
      route();
      if (window.loadRegistry) setTimeout(function () { loadRegistry().catch(function () { }); }, 600);
    }).catch(function () { done(); S.token = null; trySso(function (m) { renderLogin('', m); }); });
  });
  setInterval(checkVersion, 600000);
}
document.addEventListener('DOMContentLoaded', start);
