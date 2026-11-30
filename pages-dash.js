/* SMC-Procedure — pages-dash.js : แดชบอร์ด (ครั้ง/ราย · สิทธิ · หัตถการ · Admit/LOS · Patho · ค่าตอบแทน · อันดับแพทย์ · เทียบปีก่อน) */
'use strict';
var DF = null;
PAGES.dash = function () {
  DF = DF || { period: 'month', ym: thisYm(), fy: fyOf(thisYm()), q: Math.floor(((+thisYm().slice(5, 7) + 2) % 12) / 3) + 1, unitId: '' };
  var pg = shell('แดชบอร์ด', esc(S.boot.settings.clinicName || 'คลินิกพิเศษเฉพาะทางนอกเวลา') + ' · นับ "ครั้ง" = จำนวนเคส · "ราย" = ผู้ป่วยไม่ซ้ำ (HN)', isRecorder() ? '<a class="btn primary" href="#/record">' + ic('plus') + ' บันทึกเคส</a>' : '');
  var rd = S.boot.round || {};
  pg.innerHTML = (rd.warn ? '<div class="note warn mb12">' + ic('clock') + '<div>' + esc(rd.warn) + ' · <a href="#/rounds/' + esc(rd.previous.payRound) + '">ไปที่รอบเดือน</a></div></div>' : '') +
    '<div class="filters">' + seg('d-per', [['month', 'รายเดือน'], ['quarter', 'รายไตรมาส'], ['fy', 'ปีงบประมาณ']], DF.period) + '<span id="d-sel"></span>' +
    (isClinic() || hasRole('EXEC') || (S.me.editUnits || []).length > 1 ? '<select class="inp" id="d-unit" style="width:auto">' + unitOptions(DF.unitId, true, isClinic() || hasRole('EXEC') ? null : myUnits()) + '</select>' : '') + '</div><div id="d-body">' + loadingHtml() + '</div>';
  var drawSel = function () {
    var fys = (S.cache.fyList || [fyOf(thisYm()), fyOf(thisYm()) - 1, fyOf(thisYm()) - 2]);
    var fySel = '<select class="inp" id="d-fy" style="width:auto">' + fys.map(function (y) { return '<option value="' + y + '"' + (+y === +DF.fy ? ' selected' : '') + '>ปีงบ ' + y + '</option>'; }).join('') + '</select>';
    $('#d-sel').innerHTML = DF.period === 'month' ? '<select class="inp" id="d-ym" style="width:auto">' + monthOptions(48, 0, DF.ym) + '</select>' : DF.period === 'quarter' ? fySel + ' <select class="inp" id="d-q" style="width:auto">' + [1, 2, 3, 4].map(function (q) { return '<option value="' + q + '"' + (q === +DF.q ? ' selected' : '') + '>ไตรมาส ' + q + ' (' + ['ต.ค.–ธ.ค.', 'ม.ค.–มี.ค.', 'เม.ย.–มิ.ย.', 'ก.ค.–ก.ย.'][q - 1] + ')</option>'; }).join('') + '</select>' : fySel;
    $('#d-sel').className = 'row'; $('#d-sel').style.display = 'inline-flex';
    if ($('#d-ym')) $('#d-ym').onchange = function () { DF.ym = this.value; load(); };
    if ($('#d-fy')) $('#d-fy').onchange = function () { DF.fy = +this.value; load(); };
    if ($('#d-q')) $('#d-q').onchange = function () { DF.q = +this.value; load(); };
  };
  var load = function () {
    var p = { period: DF.period, ym: DF.ym, fy: DF.fy, q: DF.q, unitId: DF.unitId };
    cached('dash:' + JSON.stringify(p), function () { return api('getDashboard', p); }, function (d, fromCache) { if (d.fyList) S.cache.fyList = d.fyList; drawDash(d, fromCache); }).catch(function (e) { $('#d-body').innerHTML = emptyHtml(e.message, 'alert'); });
  };
  onSeg('d-per', function (v) { DF.period = v; drawSel(); load(); });
  if ($('#d-unit')) $('#d-unit').onchange = function () { DF.unitId = this.value; load(); };
  drawSel(); load();
};
function delta(cur, prev) { if (!prev) return ''; var p = Math.round((cur - prev) / prev * 100); return '<span class="delta ' + (p >= 0 ? 'up' : 'down') + '">' + (p >= 0 ? '▲' : '▼') + ' ' + Math.abs(p) + '%</span>'; }
function kpi(icon, color, v, label, sub) { return '<div class="card kpi" style="color:' + color + '"><div class="ic" style="background:color-mix(in srgb,' + color + ' 14%,transparent)">' + ic(icon) + '</div><div class="v" data-n="' + (+v || 0) + '">0</div><div class="l">' + label + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>'; }
function hbars(list, valKey, labelFn, max, fmt) {
  max = max || Math.max.apply(null, list.map(function (x) { return x[valKey] || 0; }).concat([1]));
  return list.map(function (x) { return '<div class="hbar"><div class="small" title="' + esc(labelFn(x)) + '" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + labelFn(x) + '</div><div class="t"><i style="width:' + Math.round((x[valKey] || 0) / max * 100) + '%"></i></div><div class="n">' + (fmt ? fmt(x[valKey]) : nf(x[valKey])) + '</div></div>'; }).join('');
}
function drawDash(d, fromCache) {
  var k = d.kpi, pk = d.prevKpi, box = $('#d-body'); if (!box) return;
  var units = M().units, maxT = Math.max.apply(null, d.series.map(function (s) { return Math.max(s.total, s.prev); }).concat([1]));
  box.innerHTML = '<div class="row between mb12"><div><b style="font-size:17px">' + esc(d.period.label) + '</b> <span class="small muted">เทียบ ' + esc(d.period.prevLabel) + '</span></div>' + (d.sources.legacy ? '<span class="chip gray">รวมข้อมูลก่อนระบบ ' + nf(d.sources.legacy) + ' เคส (อ่านอย่างเดียว)</span>' : '') + '</div>' +
    '<div class="grid g4">' + kpi('case', 'var(--primary)', k.cases, 'ครั้ง (เคส)', delta(k.cases, pk.cases) + ' ปีก่อน ' + nf(pk.cases)) + kpi('users', 'var(--u-Scope)', k.patients, 'ราย (ผู้ป่วยไม่ซ้ำ)', delta(k.patients, pk.patients) + ' ปีก่อน ' + nf(pk.patients)) +
    (d.money ? kpi('report', 'var(--u-Cath)', k.comp, 'ค่าตอบแทนรวม (บาท)', delta(k.comp, pk.comp) + ' ปีก่อน ' + baht(pk.comp)) : kpi('flag', 'var(--u-Cath)', k.late, 'เคสตกเบิก', '')) +
    kpi('building', 'var(--violet)', k.admit, 'Admit', 'LOS เฉลี่ย ' + (k.losAvg == null ? '—' : k.losAvg + ' วัน') + ' · Patho ' + nf(k.patho) + ' เคส') + '</div>' +
    '<div class="grid gA mt16"><div class="card"><h3>' + ic('chart') + ' แนวโน้มรายเดือน ปีงบ ' + d.fy + '<span class="sub">แท่ง = ครั้ง แยกหน่วย · เส้นประ = ปีก่อน</span></h3><div class="bars2">' +
    d.series.map(function (s) { return '<div class="col" title="' + esc(thYm(s.ym)) + ': ' + s.total + ' เคส (ปีก่อน ' + s.prev + ')' + (d.money ? ' · ' + baht(s.comp) + ' บาท' : '') + '"><span class="vv">' + (s.total || '') + '</span><div class="stk" style="height:' + Math.round(s.total / maxT * 150) + 'px">' + units.map(function (u) { return s.units[u.unitId] ? '<i style="height:' + (s.units[u.unitId] / Math.max(s.total, 1) * 100) + '%;background:var(--u-' + u.unitId + ', var(--primary))"></i>' : ''; }).join('') + '</div>' + (s.prev ? '<span class="prev" style="bottom:' + (Math.round(s.prev / maxT * 150) + 18) + 'px"></span>' : '') + '<span class="lb">' + esc(s.label.split('.')[0] ? TH_MON[+s.ym.slice(5, 7) - 1] : s.label) + '</span></div>'; }).join('') + '</div>' +
    '<div class="row small mt8">' + units.map(function (u) { return '<span class="row nw" style="gap:5px"><i class="u-dot" style="background:var(--u-' + u.unitId + ')"></i>' + esc(u.shortName) + '</span>'; }).join('') + '</div></div>' +
    '<div class="card"><h3>' + ic('building') + ' แยกหน่วย</h3>' + (d.byUnit.length ? d.byUnit.map(function (u) { return '<div class="sumrow"><span>' + uchip(u.unitId) + '</span><span class="num"><b>' + nf(u.cases) + '</b> ครั้ง · ' + nf(u.patients) + ' ราย' + (d.money ? ' · ' + baht(u.comp) + ' บาท' : '') + '</span></div>'; }).join('') : emptyHtml('ไม่มีข้อมูล')) +
    '<h3 class="mt16">' + ic('clock') + ' ระยะนอนโรงพยาบาล (LOS)</h3>' + hbars(d.los, 'n', function (x) { return x.key + ' วัน'; }) + '</div></div>' +
    '<div class="grid g2 mt16"><div class="card"><h3>' + ic('shield') + ' สิทธิการรักษา<span class="sub">ครั้ง · ราย</span></h3>' + (d.rights.length ? hbars(d.rights.slice(0, 14), 'cases', function (x) { return esc(x.key) + ' <span class="muted">(' + x.patients + ' ราย)</span>'; }) : emptyHtml('ไม่มีข้อมูล')) + '</div>' +
    '<div class="card"><h3>' + ic('sp') + ' หัตถการ<span class="sub">ชื่อ (รหัส)</span></h3>' + (d.procs.length ? hbars(d.procs.slice(0, 15), 'cases', function (x) { return esc(x.name || x.key) + ' <span class="muted">(' + esc(x.key) + ')</span>'; }) : emptyHtml('ไม่มีข้อมูล')) + '</div></div>' +
    (d.doctors ? '<div class="card mt16"><h3>' + ic('doctor') + ' แพทย์ที่ทำหัตถการมากที่สุด<span class="sub">เห็นเฉพาะผู้บริหาร</span></h3><div class="tbl compact"><table><thead><tr><th>#</th><th class="l">แพทย์</th><th>ครั้ง</th><th>ราย</th><th>ค่าตอบแทนทีม (บาท)</th></tr></thead><tbody>' + d.doctors.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td class="l">' + esc(x.name) + '</td><td class="num">' + nf(x.cases) + '</td><td class="num">' + nf(x.patients) + '</td><td class="num r">' + baht(x.comp) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '');
  if (!fromCache) countUp(box); else $$('[data-n]', box).forEach(function (el) { el.textContent = nf(el.dataset.n); });
}
