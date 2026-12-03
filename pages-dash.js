/* SMC-Procedure — pages-dash.js : แดชบอร์ด (รุ่น 2569-12-02.3)
 * ตัวกรองช่วงเวลาอิสระ (วัน/สัปดาห์/เดือน/ไตรมาส/ปีงบ/ปี/กำหนดเอง) + ตัวกรองอื่นร่วมกับรายการเคส
 * คำนวณบนเครื่องจาก Facts → เปลี่ยนตัวกรองเห็นผลทันที · กดกราฟ/แถบ เพื่อเปิดรายการเคสที่อยู่เบื้องหลังตัวเลข
 * นับ "ครั้ง" = จำนวนเคส · "ราย" = ผู้ป่วยไม่ซ้ำ (HN ต่อหน่วย) */
'use strict';
PAGES.dash = function () {
  var st = getFST();
  var pg = shell('แดชบอร์ด', esc(S.boot.settings.clinicName || 'คลินิกพิเศษเฉพาะทางนอกเวลา') + ' · "ครั้ง" = จำนวนเคส · "ราย" = ผู้ป่วยไม่ซ้ำ (HN)', isRecorder() ? '<a class="btn primary" href="#/record">' + ic('plus') + '<span class="hide-sm"> บันทึกเคส</span></a>' : '');
  var rd = S.boot.round || {};
  pg.innerHTML = (rd.warn ? '<div class="note warn mb12 rise">' + ic('clock') + '<div>' + esc(rd.warn) + ' · <a href="#/rounds/' + esc(rd.previous.payRound) + '">ไปที่รอบเดือน</a></div></div>' : '') +
    '<div id="d-fb"></div><div id="d-body">' + dashSkeleton() + '</div>';
  var draw = function (fromCache) {
    if (!$('#d-body')) return;
    filterBar($('#d-fb'), st, { compare: true, onChange: function () { draw(false); }, rowsForCounts: function () { return rowsInPeriod(st.P, periodRange(st.P)); } });
    drawDash(st, fromCache);
  };
  loadFacts(draw).catch(function (e) { $('#d-body').innerHTML = emptyHtml(e.message, 'alert'); });
};
function dashSkeleton() {
  return '<div class="grid g4">' + [1, 2, 3, 4].map(function () { return '<div class="card sk-card"><i class="sk sk-ic"></i><i class="sk sk-v"></i><i class="sk sk-l"></i></div>'; }).join('') + '</div>' +
    '<div class="grid gA mt16"><div class="card"><i class="sk sk-h"></i><i class="sk sk-chart"></i></div><div class="card"><i class="sk sk-h"></i><i class="sk sk-l"></i><i class="sk sk-l"></i><i class="sk sk-l"></i></div></div>';
}

/* ---------------------------------------------------------------- สรุป */
function dSum(rows) {
  var hn = {}, o = { cases: rows.length, patients: 0, comp: 0, admit: 0, losSum: 0, losN: 0, patho: 0, pieces: 0, late: 0, issue: 0 };
  rows.forEach(function (f) {
    if (f.hn) hn[f.unitId + '|' + f.hn] = 1;
    o.comp += f.comp; if (f.admit) o.admit++;
    if (f.los !== '' && !isNaN(+f.los)) { o.losSum += +f.los; o.losN++; }
    if (f.patho) { o.patho++; o.pieces += f.pieces; }
    if (f.late) o.late++; if (hasIssue(f)) o.issue++;
  });
  o.patients = Object.keys(hn).length; o.losAvg = o.losN ? Math.round(o.losSum / o.losN * 10) / 10 : null;
  return o;
}
function dGroup(rows, keysOf) {
  var m = {};
  rows.forEach(function (f) { keysOf(f).forEach(function (k) { k = k || '(ไม่ระบุ)'; var g = m[k] = m[k] || { key: k, cases: 0, hn: {}, comp: 0 }; g.cases++; if (f.hn) g.hn[f.unitId + '|' + f.hn] = 1; g.comp += f.comp; }); });
  return Object.keys(m).map(function (k) { var g = m[k]; return { key: k, cases: g.cases, patients: Object.keys(g.hn).length, comp: g.comp }; }).sort(function (a, b) { return b.cases - a.cases; });
}
/** ช่องเวลาของกราฟแนวโน้ม: ≤ 62 วัน = รายวัน · ไม่งั้น = รายเดือน */
function dBuckets(r, basis) {
  var out = [];
  if (basis !== 'pay' && r.days <= 62) {
    for (var d = r.from; d <= r.to; d = ymdAdd(d, 1)) { var wd = new Date(d + 'T00:00:00').getDay(); out.push({ key: d, from: d, to: d, label: String(+d.slice(8)), tip: thDate(d), we: wd === 0 || wd === 6 }); }
    return { unit: 'day', list: out };
  }
  var a = r.from.slice(0, 7), b = r.to.slice(0, 7);
  if (r.from === '2000-01-01') { var all = (FACTS.rows || []).map(function (x) { return basis === 'pay' ? x.payRound : x.ym; }).filter(Boolean).sort(); a = all[0] || thisYm(); b = all[all.length - 1] || thisYm(); }
  for (var m = a, n = 0; m <= b && n < 120; m = addYm(m, 1), n++) out.push({ key: m, from: m + '-01', to: lastDay(m), label: TH_MON[+m.slice(5, 7) - 1] + (out.length === 0 || m.slice(5) === '01' ? ' ' + String(+m.slice(0, 4) + 543).slice(2) : ''), tip: thYm(m) });
  return { unit: 'month', list: out };
}
function bucketOf(x, unit, basis) { return unit === 'day' ? x.caseDate : (basis === 'pay' ? x.payRound : x.ym); }

/* ---------------------------------------------------------------- วาด */
function drawDash(st, fromCache) {
  var box = $('#d-body'); if (!box || !FACTS.rows) return;
  var P = st.P, r = periodRange(P), cr = compareRange(P, r);
  var cur = applyF(rowsInPeriod(P, r), st.F), prv = cr ? applyF(rowsInPeriod(P, cr), st.F) : [];
  var k = dSum(cur), pk = dSum(prv), m = money(), units = M().units;
  var legacyN = cur.filter(function (x) { return x.source === 'LEGACY'; }).length;
  var dl = function (a, b) { if (!cr) return ''; if (!b) return a ? '<span class="delta up">ใหม่</span>' : ''; var p = Math.round((a - b) / b * 100); return '<span class="delta ' + (p > 0 ? 'up' : p < 0 ? 'down' : 'eq') + '">' + (p > 0 ? '▲' : p < 0 ? '▼' : '•') + ' ' + Math.abs(p) + '%</span>'; };
  var sub = function (a, b, f) { return cr ? dl(a, b) + ' <span class="muted">' + (P.cmp === 'prev' ? 'ก่อนหน้า ' : 'ปีก่อน ') + (f ? f(b) : nf(b)) + '</span>' : ''; };
  if (!cur.length && !prv.length) {
    box.innerHTML = '<div class="card empty-big rise">' + ic('chart') + '<h3>ไม่มีเคสในช่วงที่เลือก</h3><div class="muted">ลองเปลี่ยนช่วงเวลา หรือล้างตัวกรอง</div><div class="row center mt12"><button class="btn" id="d-month">ดูเดือนนี้</button><button class="btn" id="d-fy">ดูทั้งปีงบ</button></div></div>';
    $('#d-month').onclick = function () { st.P.p = 'month'; saveFST(); PAGES.dash(); };
    $('#d-fy').onclick = function () { st.P.p = 'fy'; st.P.fy = fyOf(thisYm()); saveFST(); PAGES.dash(); };
    return;
  }
  var B = dBuckets(r, P.basis), maxT = 1, pb = {};
  B.list.forEach(function (b) { b.units = {}; b.total = 0; b.comp = 0; });
  var bi = {}; B.list.forEach(function (b, i) { bi[b.key] = i; });
  cur.forEach(function (x) { var i = bi[bucketOf(x, B.unit, P.basis)]; if (i == null) return; var b = B.list[i]; b.units[x.unitId] = (b.units[x.unitId] || 0) + 1; b.total++; b.comp += x.comp; });
  if (cr) { // จับคู่ช่วงเปรียบเทียบตามลำดับช่อง
    var B2 = dBuckets(cr, P.basis); var bi2 = {}; B2.list.forEach(function (b, i) { bi2[b.key] = i; });
    prv.forEach(function (x) { var i = bi2[bucketOf(x, B2.unit, P.basis)]; if (i != null) pb[i] = (pb[i] || 0) + 1; });
  }
  B.list.forEach(function (b, i) { maxT = Math.max(maxT, b.total, pb[i] || 0); });

  var html = '';
  html += '<div class="row between mb12 rise"><div><b class="dh-t">' + esc(r.label) + '</b> <span class="small muted">' + (P.p === 'all' ? '' : thDate(r.from) + ' – ' + thDate(r.to)) + ' · ' + (P.basis === 'pay' ? 'ตามรอบจ่าย' : 'ตามวันทำหัตถการ') + '</span></div>' +
    (legacyN ? '<span class="chip gray" title="ข้อมูลก่อน เม.ย. 69 มีเฉพาะหน่วย หัตถการ สิทธิ แพทย์ LOS — ไม่มี Ward/ทีม/รหัสรายได้">รวมข้อมูลก่อนระบบ ' + nf(legacyN) + ' เคส</span>' : '') + '</div>';
  html += '<div class="grid g5 kpis">' +
    dkpi('case', 'var(--primary)', k.cases, 'ครั้ง (เคส)', sub(k.cases, pk.cases), '') +
    dkpi('users', 'var(--u-Scope)', k.patients, 'ราย (ผู้ป่วยไม่ซ้ำ)', sub(k.patients, pk.patients), '') +
    (m ? dkpi('report', 'var(--u-Cath)', k.comp, 'ค่าตอบแทนรวม (บาท)', sub(k.comp, pk.comp, baht), '') : dkpi('flag', 'var(--u-Cath)', k.late, 'เคสตกเบิก', '', 'late')) +
    dkpi('building', 'var(--violet)', k.admit, 'Admit', 'LOS เฉลี่ย ' + (k.losAvg == null ? '—' : k.losAvg + ' วัน') + (cr ? ' · ' + dl(k.admit, pk.admit) : ''), 'admit') +
    dkpi('sp', 'var(--life)', k.patho, 'ส่ง Patho (เคส)', nf(k.pieces) + ' ชิ้นเนื้อ' + (cr ? ' · ' + dl(k.patho, pk.patho) : ''), 'patho') + '</div>';
  // แนวโน้ม
  html += '<div class="grid gT mt16"><div class="card rise"><h3>' + ic('chart') + ' แนวโน้ม' + (B.unit === 'day' ? 'รายวัน' : 'รายเดือน') + '<span class="sub">แท่ง = ครั้ง แยกหน่วย' + (cr ? ' · เส้นประ = ' + esc(cr.label) : '') + ' · กดแท่งเพื่อดูเคส</span></h3>' + trendSvg(B, pb, maxT, units, m) +
    '<div class="row small mt8 tlegend">' + units.map(function (u) { return '<button class="lg-u" data-unit="' + esc(u.unitId) + '"><i class="u-dot" style="background:var(--u-' + u.unitId + ', var(--primary))"></i>' + esc(u.shortName) + '</button>'; }).join('') + (cr ? '<span class="lg-prev">' + esc(cr.label) + '</span>' : '') + '</div></div>';
  var bu = dGroup(cur, function (x) { return [x.unitId]; });
  html += '<div class="card rise"><h3>' + ic('building') + ' แยกหน่วย</h3>' + (bu.length ? donut(bu.map(function (u) { return { v: u.cases, c: 'var(--u-' + u.key + ', var(--primary))' }; }), k.cases) +
    bu.map(function (u) { return '<button class="sumrow click" data-dr="units|' + esc(u.key) + '"><span>' + uchip(u.key) + '</span><span class="num"><b>' + nf(u.cases) + '</b> ครั้ง · ' + nf(u.patients) + ' ราย' + (m ? ' · ' + baht(u.comp) + ' บาท' : '') + '</span></button>'; }).join('') : emptyHtml('ไม่มีข้อมูล')) + '</div></div>';
  // สิทธิ · หัตถการ
  var rights = dGroup(cur, function (x) { return [x.rights1]; }), procs = dGroup(cur, function (x) { return [x.hsCode]; });
  html += '<div class="grid g2 mt16"><div class="card rise"><h3>' + ic('shield') + ' สิทธิการรักษา<span class="sub">ครั้ง · (ราย)</span></h3>' + (rights.length ? hbars2(rights.slice(0, 14), 'rights', function (x) { return esc(x.key) + ' <span class="muted">(' + nf(x.patients) + ')</span>'; }) : emptyHtml('ไม่มีข้อมูล')) + '</div>' +
    '<div class="card rise"><h3>' + ic('sp') + ' หัตถการ<span class="sub">ชื่อ (รหัส) · กดเพื่อดูเคส</span></h3>' + (procs.length ? hbars2(procs.slice(0, 15), 'procs', function (x) { var p = procOf(x.key); return esc(p ? p.name : x.key) + ' <span class="muted">(' + esc(x.key) + ')</span>'; }) : emptyHtml('ไม่มีข้อมูล')) + '</div></div>';
  // วันในสัปดาห์ · LOS · Ward · ดมยา
  var wdn = [0, 0, 0, 0, 0, 0, 0]; cur.forEach(function (x) { if (x.caseDate) wdn[new Date(x.caseDate + 'T00:00:00').getDay()]++; });
  var losB = { '0': 0, '1': 0, '2': 0, '3': 0, '4-6': 0, '7+': 0 }; cur.forEach(function (f) { if (f.los === '' || isNaN(+f.los)) return; var n = +f.los; losB[n <= 3 ? String(n) : n <= 6 ? '4-6' : '7+']++; });
  var wards = dGroup(cur.filter(function (x) { return x.ward; }), function (x) { return [x.ward]; }), anes = dGroup(cur.filter(function (x) { return x.anesthesia; }), function (x) { return [x.anesthesia]; });
  html += '<div class="grid g3 mt16"><div class="card rise"><h3>' + ic('calendar') + ' วันในสัปดาห์</h3>' + wdBars(wdn) + '</div>' +
    '<div class="card rise"><h3>' + ic('clock') + ' ระยะนอนโรงพยาบาล (LOS)</h3>' + hbars2(Object.keys(losB).map(function (x) { return { key: x, cases: losB[x] }; }), null, function (x) { return x.key + ' วัน'; }) + '</div>' +
    '<div class="card rise"><h3>' + ic('building') + ' Ward · ชนิดการดมยา</h3>' + (wards.length ? hbars2(wards.slice(0, 8), 'wards', function (x) { return esc(x.key); }) : '<div class="small muted">ไม่มีข้อมูล Ward ในช่วงนี้</div>') +
    '<div class="row mt12 anes">' + anes.map(function (a) { return '<button class="pillstat" data-dr="anes|' + esc(a.key) + '"><b>' + esc(a.key) + '</b><span class="num">' + nf(a.cases) + '</span></button>'; }).join('') + '</div></div></div>';
  // แพทย์ · ทีม (ผู้บริหารคลินิก/ผู้บริหาร)
  if (m) {
    var docs = dGroup(cur.filter(function (x) { return x.doctor1; }), function (x) { return [x.doctor1]; }).slice(0, 15);
    var staff = dGroup(cur, function (x) { return x.empList; }).slice(0, 15);
    html += '<div class="grid g2 mt16"><div class="card rise"><h3>' + ic('doctor') + ' แพทย์ที่ทำหัตถการมากที่สุด<span class="sub">เห็นเฉพาะผู้บริหาร · กดเพื่อดูเคส</span></h3><div class="tbl compact"><table><thead><tr><th>#</th><th class="l">แพทย์</th><th>ครั้ง</th><th>ราย</th><th class="r">ค่าตอบแทนทีม</th></tr></thead><tbody>' +
      docs.map(function (x, i) { return '<tr class="click" data-dr="doctors|' + esc(x.key) + '"><td>' + (i + 1) + '</td><td class="l">' + esc(docName(x.key)) + '</td><td class="num">' + nf(x.cases) + '</td><td class="num">' + nf(x.patients) + '</td><td class="num r">' + baht(x.comp) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<div class="card rise"><h3>' + ic('users') + ' ผู้ปฏิบัติงานที่ขึ้นเวรมากที่สุด<span class="sub">นับครั้งที่อยู่ในทีม</span></h3>' + (staff.length ? hbars2(staff, 'emps', function (x) { return esc(docName(x.key)) + ' <span class="muted">(' + esc(x.key) + ')</span>'; }) : '<div class="small muted">ไม่มีข้อมูลทีมในช่วงนี้</div>') + '</div></div>';
  }
  box.innerHTML = html;
  // โต้ตอบ
  $$('[data-dr]', box).forEach(function (el) { el.onclick = function () { var p = el.dataset.dr.split('|'), add = {}; add[p[0]] = p.slice(1).join('|'); drillCases(add); }; });
  $$('.tr-b', box).forEach(function (el) { el.onclick = function () { var b = B.list[+el.dataset.i]; drillCases({}, { from: b.from, to: b.to }); }; });
  $$('.lg-u', box).forEach(function (el) { el.onclick = function () { drillCases({ units: el.dataset.unit }); }; });
  $$('.kpi[data-go]', box).forEach(function (el) { el.onclick = function () { var g = el.dataset.go, add = {}; if (g === 'late' || g === 'admit' || g === 'patho') add[g] = 'y'; drillCases(add); }; });
  $$('.kpi[data-cases]', box).forEach(function (el) { el.onclick = function () { drillCases({}); }; });
  if (!fromCache) countUp(box); else $$('[data-n]', box).forEach(function (el) { el.textContent = nf(el.dataset.n); });
  trendTips(box, B, pb, m, cr);
}
function dkpi(icon, color, v, label, sub, go) {
  return '<div class="card kpi rise" style="color:' + color + '"' + (go ? ' data-go="' + go + '"' : ' data-cases') + ' title="กดเพื่อดูรายการเคส"><div class="ic" style="background:color-mix(in srgb,' + color + ' 14%,transparent)">' + ic(icon) + '</div><div class="v" data-n="' + (+v || 0) + '">0</div><div class="l">' + label + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>';
}
/** กราฟแท่งซ้อน (SVG) + เส้นประช่วงเปรียบเทียบ */
function trendSvg(B, pb, maxT, units, m) {
  var n = B.list.length, W = Math.max(560, n * (B.unit === 'day' ? 22 : 46)), H = 220, pt = 18, pbm = 26, ch = H - pt - pbm, bw = Math.min(30, (W / n) * .62);
  var step = W / n, nice = niceMax(maxT), ticks = [0, .25, .5, .75, 1];
  var g = '<svg class="trend" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="min-width:' + Math.min(W, n * (B.unit === 'day' ? 16 : 40)) + 'px">';
  ticks.forEach(function (t) { var y = pt + ch - t * ch; g += '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="gl"/><text x="2" y="' + (y - 3) + '" class="gt">' + Math.round(nice * t) + '</text>'; });
  var line = [];
  B.list.forEach(function (b, i) {
    var x = i * step + (step - bw) / 2, y0 = pt + ch, h = 0;
    g += '<g class="tr-b" data-i="' + i + '" style="--d:' + Math.min(i * 18, 600) + 'ms"><rect class="hit" x="' + (i * step) + '" y="' + pt + '" width="' + step + '" height="' + ch + '"/>';
    units.forEach(function (u) { var v = b.units[u.unitId] || 0; if (!v) return; var hh = v / nice * ch; g += '<rect class="seg" x="' + x + '" y="' + (y0 - h - hh) + '" width="' + bw + '" height="' + hh + '" rx="' + (h ? 0 : 3) + '" style="fill:var(--u-' + u.unitId + ', var(--primary))"/>'; h += hh; });
    if (b.total && n <= 40) g += '<text class="vv" x="' + (x + bw / 2) + '" y="' + (y0 - h - 4) + '">' + b.total + '</text>';
    g += '<text class="lb' + (b.we ? ' we' : '') + '" x="' + (i * step + step / 2) + '" y="' + (H - 8) + '">' + esc(b.label) + '</text></g>';
    if (pb[i] != null || Object.keys(pb).length) line.push([i * step + step / 2, pt + ch - (pb[i] || 0) / nice * ch]);
  });
  if (line.length > 1) g += '<polyline class="prevl" points="' + line.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>';
  return '<div class="trend-wrap">' + g + '</svg><div class="ttip" hidden></div></div>';
}
function niceMax(v) { if (v <= 4) return 4; var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function trendTips(box, B, pb, m, cr) {
  var wrap = $('.trend-wrap', box); if (!wrap) return; var tip = $('.ttip', wrap);
  $$('.tr-b', wrap).forEach(function (g) {
    g.addEventListener('mouseenter', function () {
      var b = B.list[+g.dataset.i]; g.classList.add('hov');
      tip.innerHTML = '<b>' + esc(b.tip) + '</b><div>' + nf(b.total) + ' ครั้ง' + (m ? ' · ' + baht(b.comp) + ' บาท' : '') + '</div>' + M().units.filter(function (u) { return b.units[u.unitId]; }).map(function (u) { return '<div class="tiny"><i class="u-dot" style="background:var(--u-' + u.unitId + ')"></i> ' + esc(u.shortName) + ' ' + b.units[u.unitId] + '</div>'; }).join('') + (cr ? '<div class="tiny muted">' + esc(cr.label) + ': ' + nf(pb[+g.dataset.i] || 0) + '</div>' : '');
      tip.hidden = false;
      var r = g.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      tip.style.left = Math.min(Math.max(0, r.left - wr.left + r.width / 2 - 80 + wrap.scrollLeft), wrap.scrollWidth - 170) + 'px';
    });
    g.addEventListener('mouseleave', function () { g.classList.remove('hov'); tip.hidden = true; });
  });
}
function donut(parts, total) {
  var R = 42, C = 2 * Math.PI * R, off = 0, s = '<div class="donut"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="' + R + '" class="dn-bg"/>';
  parts.forEach(function (p) { var L = total ? p.v / total * C : 0; s += '<circle cx="50" cy="50" r="' + R + '" class="dn-s" style="stroke:' + p.c + ';stroke-dasharray:' + L.toFixed(2) + ' ' + (C - L).toFixed(2) + ';stroke-dashoffset:' + (-off).toFixed(2) + '"/>'; off += L; });
  return s + '</svg><div class="dn-c"><b data-n="' + total + '">0</b><span>ครั้ง</span></div></div>';
}
/** แถบแนวนอน (กดได้เมื่อมี dim) */
function hbars2(list, dim, labelFn) {
  var max = Math.max.apply(null, list.map(function (x) { return x.cases || 0; }).concat([1]));
  return '<div class="hbars">' + list.map(function (x, i) {
    return '<' + (dim ? 'button' : 'div') + ' class="hbar' + (dim ? ' click' : '') + '"' + (dim ? ' data-dr="' + dim + '|' + esc(x.key) + '"' : '') + ' style="--d:' + (i * 35) + 'ms"><div class="small hl" title="' + esc(stripTags(labelFn(x))) + '">' + labelFn(x) + '</div><div class="t"><i style="--w:' + Math.round((x.cases || 0) / max * 100) + '%"></i></div><div class="n">' + nf(x.cases) + '</div></' + (dim ? 'button' : 'div') + '>';
  }).join('') + '</div>';
}
function wdBars(n) {
  var max = Math.max.apply(null, n.concat([1])), names = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'], ord = [1, 2, 3, 4, 5, 6, 0];
  return '<div class="wdb">' + ord.map(function (d, i) { return '<div class="wd' + (d === 0 || d === 6 ? ' we' : '') + '" title="' + nf(n[d]) + ' ครั้ง"><span class="v">' + (n[d] || '') + '</span><i style="--h:' + Math.round(n[d] / max * 100) + '%;--d:' + (i * 40) + 'ms"></i><span class="l">' + names[d] + '</span></div>'; }).join('') + '</div>';
}
