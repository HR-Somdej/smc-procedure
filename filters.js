/* SMC-Procedure — filters.js : ข้อมูลสรุปรายเคส (Facts) ในเครื่อง + ตัวกรองช่วงเวลา/ตัวกรองอื่นที่ใช้ร่วมกันทุกหน้า (รุ่น 2569-12-02.3)
 *  FACTS  : โหลดครั้งเดียวต่อรุ่นข้อมูล เก็บใน IndexedDB → เปิดหน้าซ้ำ/เปลี่ยนตัวกรองเห็นผลทันที
 *  FST    : สถานะตัวกรองที่ใช้ร่วมกันระหว่างแดชบอร์ดกับรายการเคส (จำไว้ในเครื่องของแต่ละคน)
 *  filterBar() : แถบตัวกรอง (ช่วงเวลาลัด · กำหนดเอง · ฐานวันที่ · เทียบ · ตัวกรองเพิ่มเติม · มุมมองที่บันทึก) */
'use strict';

/* =================================================================== ที่เก็บในเครื่อง (IndexedDB · ล้มเหลว = ใช้หน่วยความจำ) */
var IDB = {
  db: null,
  open: function () {
    if (IDB.db) return Promise.resolve(IDB.db);
    return new Promise(function (res) {
      try {
        var rq = indexedDB.open('smcp', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
        rq.onsuccess = function () { IDB.db = rq.result; res(IDB.db); };
        rq.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  },
  get: function (k) { return IDB.open().then(function (db) { if (!db) return null; return new Promise(function (res) { try { var r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = function () { res(r.result || null); }; r.onerror = function () { res(null); }; } catch (e) { res(null); } }); }); },
  set: function (k, v) { return IDB.open().then(function (db) { if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) { } }); },
  clear: function () { return IDB.open().then(function (db) { if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').clear(); } catch (e) { } }); }
};

/* =================================================================== FACTS */
var FACTS = { ver: null, scope: null, rows: null, rounds: {}, doctors: {}, money: false, loading: null, at: 0 };
function factsKey() { return 'facts:' + (S.me ? S.me.empCode : ''); }
function factsDecode(d) {
  var c = d.cols, ix = {}; c.forEach(function (k, i) { ix[k] = i; });
  FACTS.rows = d.rows.map(function (r) {
    var o = {}; for (var i = 0; i < c.length; i++) o[c[i]] = r[i];
    o.late = o.late === '1'; o.admit = o.admit === '1'; o.patho = o.patho === '1';
    o.comp = o.comp === '' ? 0 : +o.comp; o.teamN = +o.teamN || 0; o.pieces = +o.pieces || 0;
    o.flagList = o.flags ? o.flags.split(',') : []; o.empList = o.emps ? o.emps.split(' ') : []; o.codeList = o.codes ? o.codes.split(' ') : [];
    o.payRound = o.payRound || o.ym;
    return o;
  });
  FACTS.ver = d.ver; FACTS.scope = d.scope; FACTS.doctors = d.doctors || {}; FACTS.money = !!d.money; FACTS.schema = d.schema;
}
/** โหลด Facts: ใช้ของในเครื่องก่อน (ถ้ามี) แล้วถามหลังบ้านว่ามีรุ่นใหม่ไหม · onData(fromCache) อาจถูกเรียก 2 ครั้ง */
function loadFacts(onData, force) {
  var fresh = FACTS.rows && !force && Date.now() - FACTS.at < 15000;
  if (fresh) { onData(false); return Promise.resolve(); }
  if (FACTS.loading && !force) return FACTS.loading.then(function () { onData(false); });
  var first = !FACTS.rows ? IDB.get(factsKey()).then(function (c) { if (c && c.rows && !FACTS.rows) { factsDecode(c); FACTS.rounds = c.rounds || {}; onData(true); } }) : Promise.resolve(FACTS.rows ? onData(true) : null);
  FACTS.loading = first.then(function () {
    return api('facts', { ver: FACTS.ver, scope: FACTS.scope });
  }).then(function (d) {
    FACTS.rounds = d.rounds || {}; FACTS.at = Date.now();
    if (!d.same) { factsDecode(d); IDB.set(factsKey(), d); }
    FACTS.loading = null; onData(false);
  }, function (e) { FACTS.loading = null; if (FACTS.rows) { onData(false); toast('ใช้ข้อมูลที่เก็บในเครื่อง (' + e.message + ')', 'warn'); } else throw e; });
  return FACTS.loading;
}
/** หลังบันทึก/แก้/ลบเคส หรือเปลี่ยนสถานะรอบ → ให้หน้าถัดไปถามรุ่นใหม่ */
function factsDirty() { FACTS.at = 0; }
function docName(e) { return FACTS.doctors[e] || (typeof pname === 'function' && pname(e) !== e ? pname(e) : '') || e || ''; }

/* =================================================================== ช่วงเวลา */
function ymdAdd(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function lastDay(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return ym + '-' + ('0' + new Date(y, m, 0).getDate()).slice(-2); }
function fyStart(fy) { return (fy - 544) + '-10'; }
function qOfYm(ym) { var m = +ym.slice(5, 7); return m >= 10 ? 1 : m <= 3 ? 2 : m <= 6 ? 3 : 4; }
var PRESETS = [
  ['today', 'วันนี้'], ['yesterday', 'เมื่อวาน'], ['week', 'สัปดาห์นี้'], ['d7', '7 วันล่าสุด'], ['d30', '30 วันล่าสุด'],
  ['month', 'เดือนนี้'], ['lastmonth', 'เดือนก่อน'], ['pickmonth', 'เลือกเดือน'], ['quarter', 'ไตรมาส (ปีงบ)'], ['fy', 'ปีงบประมาณ'], ['year', 'ปีปฏิทิน'], ['custom', 'กำหนดช่วงวันที่เอง'], ['all', 'ทั้งหมด']
];
function defaultPeriod() { return { p: 'month', ym: thisYm(), fy: fyOf(thisYm()), q: qOfYm(thisYm()), y: +thisYm().slice(0, 4), from: '', to: '', basis: 'work', cmp: 'yoy' }; }
/** {from, to (yyyy-mm-dd), label, short} */
function periodRange(P) {
  var t = today(), ym = thisYm(), r;
  switch (P.p) {
    case 'today': r = { from: t, to: t, label: 'วันนี้ ' + thDate(t) }; break;
    case 'yesterday': var yd = ymdAdd(t, -1); r = { from: yd, to: yd, label: 'เมื่อวาน ' + thDate(yd) }; break;
    case 'week': var wd = new Date(t + 'T00:00:00').getDay(), mon = ymdAdd(t, -((wd + 6) % 7)); r = { from: mon, to: ymdAdd(mon, 6), label: 'สัปดาห์นี้' }; break;
    case 'd7': r = { from: ymdAdd(t, -6), to: t, label: '7 วันล่าสุด' }; break;
    case 'd30': r = { from: ymdAdd(t, -29), to: t, label: '30 วันล่าสุด' }; break;
    case 'lastmonth': var lm = addYm(ym, -1); r = { from: lm + '-01', to: lastDay(lm), label: thYm(lm) }; break;
    case 'pickmonth': var pm = /^\d{4}-\d{2}$/.test(P.ym) ? P.ym : ym; r = { from: pm + '-01', to: lastDay(pm), label: thYm(pm) }; break;
    case 'quarter': var qs = addYm(fyStart(P.fy || fyOf(ym)), ((P.q || 1) - 1) * 3); r = { from: qs + '-01', to: lastDay(addYm(qs, 2)), label: 'ไตรมาส ' + (P.q || 1) + ' ปีงบ ' + (P.fy || fyOf(ym)) }; break;
    case 'fy': var fs = fyStart(P.fy || fyOf(ym)); r = { from: fs + '-01', to: lastDay(addYm(fs, 11)), label: 'ปีงบประมาณ ' + (P.fy || fyOf(ym)) }; break;
    case 'year': var yy = P.y || +ym.slice(0, 4); r = { from: yy + '-01-01', to: yy + '-12-31', label: 'ปี ' + (yy + 543) }; break;
    case 'custom': r = { from: P.from || t, to: P.to || P.from || t, label: '' }; if (r.to < r.from) { var x = r.to; r.to = r.from; r.from = x; } r.label = thDate(r.from) + ' – ' + thDate(r.to); break;
    case 'all': r = { from: '2000-01-01', to: '2199-12-31', label: 'ทั้งหมด' }; break;
    default: r = { from: ym + '-01', to: lastDay(ym), label: 'เดือนนี้ (' + thYm(ym) + ')' };
  }
  r.days = daysBetween(r.from, r.to) + 1;
  return r;
}
/** ช่วงเปรียบเทียบ: yoy = ช่วงเดียวกันปีก่อน · prev = ช่วงก่อนหน้าที่ยาวเท่ากัน */
function compareRange(P, r) {
  if (P.p === 'all') return null;
  var shiftY = function (iso) { var y = +iso.slice(0, 4) - 1, md = iso.slice(4); if (md === '-02-29') md = '-02-28'; return y + md; };
  if (P.cmp === 'prev') {
    var mm = { month: 1, lastmonth: 1, pickmonth: 1, quarter: 3, fy: 12, year: 12 }[P.p];
    if (mm) { var fm = addYm(r.from.slice(0, 7), -mm); var lt = lastDay(addYm(fm, mm - 1)); return { from: fm + '-01', to: lt, days: daysBetween(fm + '-01', lt) + 1, label: mm === 1 ? thYm(fm) : 'ช่วงก่อนหน้า (' + shortYm(fm) + ' – ' + shortYm(addYm(fm, mm - 1)) + ')' }; }
    var to = ymdAdd(r.from, -1), from = ymdAdd(to, -(r.days - 1));
    return { from: from, to: to, days: r.days, label: 'ช่วงก่อนหน้า ' + thDate(from) + ' – ' + thDate(to) };
  }
  var a = shiftY(r.from), b = r.to.slice(5) === '02-28' && /-02-29$/.test(shiftY(r.to)) ? shiftY(r.to) : shiftY(r.to);
  if (/-02-28$/.test(r.to) && new Date(+r.to.slice(0, 4) - 1, 2, 0).getDate() === 29) b = (+r.to.slice(0, 4) - 1) + '-02-29';
  return { from: a, to: b, label: 'ช่วงเดียวกันปีก่อน', days: daysBetween(a, b) + 1 };
}

/* =================================================================== ตัวกรองอื่น (มิติ) */
var DIMS = [
  { k: 'units', t: 'หน่วย', of: function (x) { return [x.unitId]; }, lab: function (v) { return unitOf(v).shortName || v; } },
  { k: 'procs', t: 'หัตถการ', of: function (x) { return [x.hsCode]; }, lab: function (v) { var p = procOf(v); return v + (p ? ' · ' + p.name : ''); } },
  { k: 'doctors', t: 'แพทย์', of: function (x) { return [x.doctor1, x.doctor2].filter(Boolean); }, lab: function (v) { return shortName(docName(v)) || v; } },
  { k: 'rights', t: 'สิทธิการรักษา', of: function (x) { return [x.rights1, x.rights2].filter(Boolean); }, lab: function (v) { return v; } },
  { k: 'wards', t: 'Ward', of: function (x) { return x.ward ? [x.ward] : []; }, lab: function (v) { return v; } },
  { k: 'anes', t: 'ชนิดการดมยา', of: function (x) { return x.anesthesia ? [x.anesthesia] : []; }, lab: function (v) { return v; } },
  { k: 'codes', t: 'รหัสรายได้', of: function (x) { return x.codeList; }, lab: function (v) { var c = codeOf(v); return v + (c ? ' · ' + c.name : ''); } },
  { k: 'emps', t: 'ผู้ปฏิบัติงานในทีม', of: function (x) { return x.empList; }, lab: function (v) { return docName(v) + ' (' + v + ')'; } },
  { k: 'status', t: 'สถานะรอบจ่าย', of: function (x) { return [roundSt(x.payRound)]; }, lab: function (v) { return RST_TH[v] || v; } },
  { k: 'source', t: 'แหล่งข้อมูล', of: function (x) { return [x.source]; }, lab: function (v) { return { SYS: 'บันทึกในระบบนี้', OLD: 'ย้ายจากระบบเดิม (เม.ย.–พ.ย. 69)', LEGACY: 'ก่อนระบบ (ก่อน เม.ย. 69 · ข้อมูลไม่ครบ)' }[v] || v; } }
];
var FLAGS2 = [['admit', 'Admit', 'ไม่ Admit'], ['patho', 'ส่ง Patho', 'ไม่ส่ง Patho'], ['late', 'ตกเบิก', 'ปกติ (ไม่ตกเบิก)'], ['flagged', 'มีข้อสังเกต', 'ไม่มีข้อสังเกต']];
function roundSt(pr) { return FACTS.rounds[pr] || 'OPEN'; }
function hasIssue(x) { return x.flagList.some(function (f) { return f && !INFO_FLAGS[f]; }); }
function blankF() { return { units: [], procs: [], doctors: [], rights: [], wards: [], anes: [], codes: [], emps: [], status: [], source: [], admit: '', patho: '', late: '', flagged: '', q: '' }; }

/** สถานะตัวกรองร่วม (จำไว้ในเครื่อง) */
var FST = null;
function fstKey() { return 'sp_fst:' + (S.me ? S.me.empCode : ''); }
function getFST() {
  if (FST) return FST;
  try { FST = JSON.parse(localStorage.getItem(fstKey()) || 'null'); } catch (e) { FST = null; }
  if (!FST || !FST.P) FST = { P: defaultPeriod(), F: blankF() };
  FST.F = Object.assign(blankF(), FST.F || {}); FST.P = Object.assign(defaultPeriod(), FST.P || {});
  return FST;
}
function saveFST() { try { localStorage.setItem(fstKey(), JSON.stringify(FST)); } catch (e) { } }
function activeCount(F) { var n = 0; DIMS.forEach(function (d) { if (F[d.k] && F[d.k].length) n++; }); FLAGS2.forEach(function (f) { if (F[f[0]]) n++; }); return n; }

/** กรองแถว · range = periodRange() · basis work = วันที่ทำหัตถการ · pay = รอบจ่าย (เดือน) */
function inRange(x, r, basis) {
  if (basis === 'pay') { var pr = x.payRound || x.ym; return pr >= r.from.slice(0, 7) && pr <= r.to.slice(0, 7); }
  return x.caseDate >= r.from && x.caseDate <= r.to;
}
function applyF(rows, F, skipQ) {
  var sets = {}; DIMS.forEach(function (d) { if (F[d.k] && F[d.k].length) { var s = {}; F[d.k].forEach(function (v) { s[v] = 1; }); sets[d.k] = s; } });
  var q = !skipQ && F.q ? F.q.toLowerCase() : '';
  return rows.filter(function (x) {
    for (var k in sets) { var d = DIMS.filter(function (z) { return z.k === k; })[0], vs = d.of(x), hit = false; for (var i = 0; i < vs.length; i++) if (sets[k][vs[i]]) { hit = true; break; } if (!hit) return false; }
    if (F.admit && (F.admit === 'y') !== x.admit) return false;
    if (F.patho && (F.patho === 'y') !== x.patho) return false;
    if (F.late && (F.late === 'y') !== x.late) return false;
    if (F.flagged && (F.flagged === 'y') !== hasIssue(x)) return false;
    if (q && [x.caseId, x.hn, x.an, x.pname, x.hsCode, docName(x.doctor1)].join(' ').toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
}
function rowsInPeriod(P, r) { return (FACTS.rows || []).filter(function (x) { return inRange(x, r, P.basis); }); }

/* =================================================================== แถบตัวกรอง */
/** opt: { compare: bool, dims: bool, search: bool, basis: bool, onChange(), presets: [...] } */
function filterBar(box, st, opt) {
  opt = opt || {};
  var P = st.P, F = st.F, r = periodRange(P), cr = opt.compare ? compareRange(P, r) : null;
  var chips = [];
  if (opt.dims !== false) {
    DIMS.forEach(function (d) { (F[d.k] || []).forEach(function (v) { chips.push('<button class="fchip" data-rm="' + d.k + '|' + esc(v) + '" title="เอาออก"><span>' + esc(d.t) + ':</span> ' + esc(d.lab(v)) + ' <i>×</i></button>'); }); });
    FLAGS2.forEach(function (f) { if (F[f[0]]) chips.push('<button class="fchip" data-rm="' + f[0] + '|" title="เอาออก">' + esc(F[f[0]] === 'y' ? f[1] : f[2]) + ' <i>×</i></button>'); });
  }
  var n = activeCount(F);
  box.innerHTML = '<div class="fbar">' +
    '<div class="fb-main">' +
    '<button class="fb-per" id="fb-per" aria-haspopup="true">' + ic('calendar') + '<span class="fb-lab"><small>ช่วงเวลา</small><b>' + esc(r.label) + '</b></span>' + ic('chev', 'dn') + '</button>' +
    (opt.basis !== false ? seg('fb-basis', [['work', 'ตามวันทำหัตถการ'], ['pay', 'ตามรอบจ่าย']], P.basis) : '') +
    (opt.compare ? '<label class="fb-cmp"><span class="tiny muted">เทียบกับ</span><select class="inp sm" id="fb-cmp"><option value="yoy"' + (P.cmp === 'yoy' ? ' selected' : '') + '>ช่วงเดียวกันปีก่อน</option><option value="prev"' + (P.cmp === 'prev' ? ' selected' : '') + '>ช่วงก่อนหน้า (ยาวเท่ากัน)</option></select></label>' : '') +
    (opt.search ? '<div class="search fb-q"><svg class="i" viewBox="0 0 24 24">' + ICONS.search + '</svg><input class="inp" id="fb-q" placeholder="ค้น HN / AN / ชื่อผู้ป่วย / เลขเคส / แพทย์" value="' + esc(F.q || '') + '"></div>' : '') +
    (opt.dims !== false ? '<button class="btn fb-more' + (n ? ' on' : '') + '" id="fb-more">' + ic('filter') + ' ตัวกรอง' + (n ? ' <em class="badge">' + n + '</em>' : '') + '</button>' : '') +
    (opt.dims !== false ? '<button class="btn ghost fb-views" id="fb-views" title="มุมมองที่บันทึกไว้">' + ic('star') + '<span class="hide-sm"> มุมมอง</span></button>' : '') +
    (opt.extra || '') + '</div>' +
    (cr || chips.length ? '<div class="fb-sub">' + (cr ? '<span class="tiny muted fb-cr">' + ic('compare') + ' เทียบ ' + esc(cr.label) + '</span>' : '') + chips.join('') + (chips.length ? '<button class="fchip clear" id="fb-clear">ล้างตัวกรองทั้งหมด</button>' : '') + '</div>' : '') +
    '</div>';
  var fire = function () { saveFST(); if (opt.onChange) opt.onChange(); };
  $('#fb-per', box).onclick = function () { periodMenu(this, P, opt.presets, function () { fire(); }); };
  if ($('#fb-basis', box)) onSeg('fb-basis', function (v) { P.basis = v; fire(); });
  if ($('#fb-cmp', box)) $('#fb-cmp', box).onchange = function () { P.cmp = this.value; fire(); };
  if ($('#fb-q', box)) $('#fb-q', box).oninput = debounce(function () { F.q = this.value.trim(); saveFST(); if (opt.onSearch) opt.onSearch(); else fire(); }.bind($('#fb-q', box)), 250);
  if ($('#fb-more', box)) $('#fb-more', box).onclick = function () { moreFilters(st, opt.rowsForCounts ? opt.rowsForCounts() : null, fire); };
  if ($('#fb-views', box)) $('#fb-views', box).onclick = function () { viewsMenu(this, st, fire); };
  $$('[data-rm]', box).forEach(function (b) { b.onclick = function () { var p = b.dataset.rm.split('|'), k = p[0], v = p.slice(1).join('|'); if (Array.isArray(F[k])) F[k] = F[k].filter(function (x) { return x !== v; }); else F[k] = ''; fire(); }; });
  if ($('#fb-clear', box)) $('#fb-clear', box).onclick = function () { var q = F.q; st.F = Object.assign(blankF(), { q: q }); FST = st; fire(); };
}

/** เมนูเลือกช่วงเวลา */
function periodMenu(anchor, P, presets, done) {
  closePop();
  var list = PRESETS.filter(function (p) { return !presets || presets.indexOf(p[0]) >= 0; });
  var fys = []; var f0 = fyOf(thisYm()); for (var i = 0; i < 5; i++) fys.push(f0 - i);
  var pop = document.createElement('div'); pop.className = 'fpop per';
  var cur = P.p;
  var body = function () {
    var r = periodRange(Object.assign({}, P, { p: cur }));
    var extra = '';
    if (cur === 'pickmonth') extra = '<select class="inp" id="pp-ym">' + monthOptions(60, 0, P.ym || thisYm()) + '</select>';
    if (cur === 'quarter') extra = '<div class="row"><select class="inp" id="pp-fy">' + fys.map(function (y) { return '<option' + (y === +(P.fy || f0) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' + seg('pp-q', [[1, 'Q1 ต.ค.–ธ.ค.'], [2, 'Q2 ม.ค.–มี.ค.'], [3, 'Q3 เม.ย.–มิ.ย.'], [4, 'Q4 ก.ค.–ก.ย.']], P.q || 1) + '</div>';
    if (cur === 'fy') extra = '<select class="inp" id="pp-fy">' + fys.map(function (y) { return '<option value="' + y + '"' + (y === +(P.fy || f0) ? ' selected' : '') + '>ปีงบประมาณ ' + y + ' (ต.ค. ' + String(y - 1).slice(2) + ' – ก.ย. ' + String(y).slice(2) + ')</option>'; }).join('') + '</select>';
    if (cur === 'year') { var y0 = +thisYm().slice(0, 4); extra = '<select class="inp" id="pp-y">' + [0, 1, 2, 3, 4].map(function (k) { var y = y0 - k; return '<option value="' + y + '"' + (y === +(P.y || y0) ? ' selected' : '') + '>ปี ' + (y + 543) + '</option>'; }).join('') + '</select>'; }
    if (cur === 'custom') extra = '<div class="grid g2"><div class="field"><label class="f" for="pp-from">ตั้งแต่วันที่</label><input class="inp" type="date" id="pp-from" value="' + esc(P.from || r.from) + '"></div><div class="field"><label class="f" for="pp-to">ถึงวันที่</label><input class="inp" type="date" id="pp-to" value="' + esc(P.to || r.to) + '"></div></div>';
    pop.innerHTML = '<div class="pp-list">' + list.map(function (p) { return '<button data-p="' + p[0] + '" class="' + (p[0] === cur ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pp-side"><div class="tiny muted">ช่วงที่เลือก</div><div class="pp-r"><b>' + esc(r.label) + '</b><div class="tiny muted">' + (cur === 'all' ? 'ทุกเคสที่มีในระบบ' : thDate(r.from) + ' – ' + thDate(r.to) + ' · ' + nf(r.days) + ' วัน') + '</div></div>' + extra +
      '<div class="row end mt12"><button class="btn sm ghost" id="pp-x">ยกเลิก</button><button class="btn sm primary" id="pp-ok">' + ic('check') + ' ใช้ช่วงนี้</button></div></div>';
    $$('[data-p]', pop).forEach(function (b) { b.onclick = function () { if (b.dataset.p === 'custom' && cur !== 'custom') { var pr0 = periodRange(Object.assign({}, P, { p: cur })); if (cur !== 'all') { P.from = pr0.from; P.to = pr0.to; } } cur = b.dataset.p; body(); if (['today', 'yesterday', 'week', 'd7', 'd30', 'month', 'lastmonth', 'all'].indexOf(cur) >= 0 && innerWidth > 560) apply(); }; });
    var rd = function () { if ($('#pp-ym', pop)) P.ym = $('#pp-ym', pop).value; if ($('#pp-fy', pop)) P.fy = +$('#pp-fy', pop).value; if ($('#pp-y', pop)) P.y = +$('#pp-y', pop).value; if ($('#pp-from', pop)) { P.from = $('#pp-from', pop).value; P.to = $('#pp-to', pop).value; } };
    ['#pp-ym', '#pp-fy', '#pp-y'].forEach(function (s) { if ($(s, pop)) $(s, pop).onchange = function () { rd(); body(); }; });
    if ($('#pp-q', pop)) onSeg('pp-q', function (v) { P.q = +v; body(); });
    ['#pp-from', '#pp-to'].forEach(function (s) { if ($(s, pop)) $(s, pop).addEventListener('change', function () { rd(); }); });
    $('#pp-x', pop).onclick = closePop;
    $('#pp-ok', pop).onclick = function () { rd(); if (cur === 'custom' && (!P.from || !P.to)) return toast('กรุณาเลือกวันที่เริ่มและวันที่สิ้นสุด', 'warn'); apply(); };
  };
  var apply = function () { P.p = cur; closePop(); done(); };
  body();
  showPop(pop, anchor);
}
/** แผงตัวกรองเพิ่มเติม (ลิ้นชักขวา) · counts = แถวในช่วงเวลาปัจจุบัน (นับจำนวนให้เห็น) */
function moreFilters(st, base, done) {
  var F = JSON.parse(JSON.stringify(st.F)), rows = base || FACTS.rows || [];
  var opts = {};
  DIMS.forEach(function (d) { var m = {}; rows.forEach(function (x) { d.of(x).forEach(function (v) { if (v !== '' && v != null) m[v] = (m[v] || 0) + 1; }); }); (F[d.k] || []).forEach(function (v) { if (!m[v]) m[v] = 0; }); opts[d.k] = Object.keys(m).map(function (v) { return { v: v, n: m[v], l: d.lab(v) }; }).sort(function (a, b) { return b.n - a.n || String(a.l).localeCompare(String(b.l), 'th'); }); });
  if (!money()) opts.status = opts.status || [];
  var sec = function (d) {
    var list = opts[d.k]; if (!list.length) return '';
    var big = list.length > 8;
    return '<details class="fsec"' + ((F[d.k] || []).length || ['units', 'procs', 'doctors'].indexOf(d.k) >= 0 ? ' open' : '') + '><summary><b>' + esc(d.t) + '</b><span class="tiny muted">' + list.length + ' รายการ</span><em class="badge sel" data-sc="' + d.k + '"' + ((F[d.k] || []).length ? '' : ' hidden') + '>' + (F[d.k] || []).length + '</em></summary>' +
      (big ? '<input class="inp sm fsrch" data-s="' + d.k + '" placeholder="ค้นหา' + esc(d.t) + '…">' : '') +
      '<div class="fopts" data-k="' + d.k + '">' + list.map(function (o) { return '<label class="fopt" data-t="' + esc(String(o.l).toLowerCase()) + '"><input type="checkbox" value="' + esc(o.v) + '"' + ((F[d.k] || []).indexOf(o.v) >= 0 ? ' checked' : '') + '><span class="ell">' + esc(o.l) + '</span><i>' + nf(o.n) + '</i></label>'; }).join('') + '</div></details>';
  };
  var tri = function (f) { return '<div class="ftri"><span>' + f[1].replace(/^ส่ง |^มี/, '') + '</span>' + seg('ft-' + f[0], [['', 'ทั้งหมด'], ['y', f[1]], ['n', f[2]]], F[f[0]] || '') + '</div>'; };
  drawer('<div class="dh"><h3>' + ic('filter') + ' ตัวกรองเพิ่มเติม</h3><button class="btn sm ghost" data-close>' + ic('x') + '</button></div>' +
    '<div class="db"><div class="note gray mb12">' + ic('info') + '<div>เลือกได้หลายรายการ · ตัวเลขด้านขวา = จำนวนเคสในช่วงเวลาที่เลือก · ตัวกรองนี้ใช้ร่วมกันทั้ง <b>แดชบอร์ด</b> และ <b>รายการเคส</b></div></div>' +
    '<div class="ftris">' + FLAGS2.map(tri).join('') + '</div>' + DIMS.map(sec).join('') + '</div>' +
    '<div class="df"><button class="btn ghost" id="mf-reset">' + ic('undo') + ' ล้างทั้งหมด</button><span class="grow"></span><button class="btn primary" id="mf-ok">' + ic('check') + ' ใช้ตัวกรอง</button></div>', function (dw) {
    $$('[data-close]', dw).forEach(function (b) { b.onclick = closeDrawer; });
    FLAGS2.forEach(function (f) { onSeg('ft-' + f[0], function (v) { F[f[0]] = v; }); });
    $$('.fopts', dw).forEach(function (box) { box.addEventListener('change', function () { var k = box.dataset.k; F[k] = $$('input:checked', box).map(function (i) { return i.value; }); var b = $('[data-sc="' + k + '"]', dw); b.textContent = F[k].length; b.hidden = !F[k].length; }); });
    $$('.fsrch', dw).forEach(function (s) { s.oninput = function () { var q = s.value.trim().toLowerCase(); $$('.fopt', $('[data-k="' + s.dataset.s + '"]', dw)).forEach(function (l) { l.style.display = !q || l.dataset.t.indexOf(q) >= 0 ? '' : 'none'; }); }; });
    $('#mf-reset', dw).onclick = function () { var q = F.q; F = Object.assign(blankF(), { q: q }); st.F = F; closeDrawer(); done(); };
    $('#mf-ok', dw).onclick = function () { st.F = F; closeDrawer(); done(); };
  });
}
/** มุมมองที่บันทึกไว้ */
function viewsKey() { return 'sp_views:' + (S.me ? S.me.empCode : ''); }
function getViews() { try { return JSON.parse(localStorage.getItem(viewsKey()) || '[]'); } catch (e) { return []; } }
function viewsMenu(anchor, st, done) {
  closePop();
  var pop = document.createElement('div'); pop.className = 'fpop views';
  var draw = function () {
    var v = getViews();
    pop.innerHTML = '<div class="tiny muted mb8">มุมมองที่บันทึกไว้ (เก็บในเครื่องนี้)</div>' +
      (v.length ? v.map(function (x, i) { return '<div class="vrow"><button class="vgo" data-i="' + i + '">' + ic('star') + '<span><b>' + esc(x.name) + '</b><small>' + esc(periodRange(x.P).label) + (activeCount(x.F) ? ' · ตัวกรอง ' + activeCount(x.F) : '') + '</small></span></button><button class="btn sm ghost" data-del="' + i + '" title="ลบ">' + ic('trash') + '</button></div>'; }).join('') : '<div class="small muted mb8">ยังไม่มี — ตั้งตัวกรองที่ใช้บ่อยแล้วกดบันทึก</div>') +
      '<button class="btn sm block mt8" id="v-save">' + ic('plus') + ' บันทึกตัวกรองปัจจุบันเป็นมุมมอง</button>';
    $$('.vgo', pop).forEach(function (b) { b.onclick = function () { var x = getViews()[+b.dataset.i]; st.P = Object.assign(defaultPeriod(), x.P); st.F = Object.assign(blankF(), x.F); FST = st; closePop(); done(); }; });
    $$('[data-del]', pop).forEach(function (b) { b.onclick = function () { var l = getViews(); l.splice(+b.dataset.del, 1); localStorage.setItem(viewsKey(), JSON.stringify(l)); draw(); }; });
    $('#v-save', pop).onclick = function () { closePop(); promptBox('บันทึกมุมมอง', 'ชื่อมุมมอง (เช่น Scope เดือนนี้)', {}).then(function (n) { if (!n) return; var l = getViews().filter(function (x) { return x.name !== n; }); l.unshift({ name: n, P: st.P, F: st.F }); try { localStorage.setItem(viewsKey(), JSON.stringify(l.slice(0, 20))); } catch (e) { } toast('บันทึกมุมมอง "' + n + '" แล้ว', 'ok'); }); };
  };
  draw(); showPop(pop, anchor);
}
/* ป๊อปโอเวอร์ทั่วไป */
function showPop(pop, anchor) {
  var bg = document.createElement('div'); bg.className = 'fpop-bg'; bg.onclick = closePop;
  document.body.appendChild(bg); document.body.appendChild(pop);
  if (innerWidth <= 560) pop.classList.add('sheet');
  else { var r = anchor.getBoundingClientRect(), w = pop.offsetWidth; pop.style.top = (r.bottom + 8 + scrollY) + 'px'; pop.style.left = Math.max(8, Math.min(r.left + scrollX, innerWidth - w - 12)) + 'px'; }
  requestAnimationFrame(function () { pop.classList.add('in'); });
  document.addEventListener('keydown', popEsc);
}
function popEsc(e) { if (e.key === 'Escape') closePop(); }
function closePop() { if ($('.tdcal')) return; $$('.fpop, .fpop-bg').forEach(function (x) { x.remove(); }); document.removeEventListener('keydown', popEsc); }

/** ไปหน้ารายการเคสพร้อมตัวกรองเพิ่ม (กดจากแดชบอร์ด) · add = { k: value } · range = {from,to} เปลี่ยนช่วงเวลาด้วย */
function drillCases(add, range) {
  var st = getFST();
  if (range) { st.P = Object.assign({}, st.P, { p: 'custom', from: range.from, to: range.to }); }
  Object.keys(add || {}).forEach(function (k) { if (Array.isArray(st.F[k])) st.F[k] = [add[k]]; else st.F[k] = add[k]; });
  saveFST(); location.hash = '#/cases';
}
