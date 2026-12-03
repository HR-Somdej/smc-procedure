/* SMC-Procedure — pages-me.js : เคสของฉัน (บุคลากรทุกคน · เห็นทันทีที่บันทึก · เห็นยอดเงินเมื่อผู้บริหารยืนยันรอบแล้ว)
 * รุ่น 2569-12-02.3: กรองช่วงเวลาได้อิสระ (วัน · สัปดาห์ · เดือน · ไตรมาส · ปีงบ · ปี · กำหนดเอง) ตามวันทำหัตถการหรือรอบจ่าย */
'use strict';
var MST = null;
PAGES.me = function () {
  if (!MST) { try { MST = JSON.parse(localStorage.getItem('sp_me:' + S.me.empCode) || 'null'); } catch (e) { MST = null; } }
  if (!MST || !MST.P) MST = { P: Object.assign(defaultPeriod(), { p: 'fy' }), F: blankF() };
  var pg = shell('เคสของฉัน', esc(S.me.name || S.me.empCode) + ' · ' + esc(S.me.empCode));
  pg.innerHTML = '<div id="me-fb"></div><div id="me-b">' + listSkeleton() + '</div>';
  var draw = function () {
    try { localStorage.setItem('sp_me:' + S.me.empCode, JSON.stringify(MST)); } catch (e) { }
    filterBar($('#me-fb'), MST, { dims: false, presets: ['month', 'lastmonth', 'pickmonth', 'd30', 'quarter', 'fy', 'year', 'custom'], onChange: draw });
    var r = periodRange(MST.P), fys = {}, f0 = fyOf(r.from.slice(0, 7)), f1 = fyOf(r.to.slice(0, 7));
    if (MST.P.basis === 'pay') f1 = Math.min(f1 + 1, fyOf(thisYm()));
    for (var y = Math.max(f0, fyOf(thisYm()) - 4); y <= Math.min(f1, fyOf(thisYm())); y++) fys[y] = 1;
    var list = Object.keys(fys);
    if (!list.length) list = [String(fyOf(thisYm()))];
    Promise.all(list.map(function (fy) { var k = 'me:' + fy; return S.cache[k] ? Promise.resolve(S.cache[k]) : api('myCases', { fy: +fy }).then(function (d) { S.cache[k] = d; return d; }); })).then(function (ds) {
      var seen = {}, rows = [];
      ds.forEach(function (d) { d.rows.forEach(function (x) { var key = x.caseDate + '|' + x.hsCode + '|' + x.hrCode + '|' + x.hn + '|' + x.payRound; if (seen[key]) return; seen[key] = 1; rows.push(x); }); });
      rows = rows.filter(function (x) { return MST.P.basis === 'pay' ? (x.payRound >= r.from.slice(0, 7) && x.payRound <= r.to.slice(0, 7)) : (x.caseDate >= r.from && x.caseDate <= r.to); }).sort(function (a, b) { return a.caseDate < b.caseDate ? 1 : -1; });
      drawMe(rows, r);
    }).catch(function (e) { $('#me-b').innerHTML = emptyHtml(e.message, 'alert'); });
  };
  draw();
};
function drawMe(rows, r) {
  var box = $('#me-b'); if (!box) return;
  var byRound = {};
  rows.forEach(function (x) { var o = byRound[x.payRound] = byRound[x.payRound] || { payRound: x.payRound, label: thYm(x.payRound), n: 0, amount: 0, confirmed: x.amount != null, status: x.statusTh }; o.n++; if (x.amount != null) o.amount += x.amount; });
  var rounds = Object.keys(byRound).sort().reverse().map(function (k) { return byRound[k]; });
  var paid = rounds.filter(function (x) { return x.confirmed; }).reduce(function (s, x) { return s + x.amount; }, 0);
  box.innerHTML = '<div class="row between mb12 rise"><div><b class="dh-t">' + esc(r.label) + '</b> <span class="small muted">' + thDate(r.from) + ' – ' + thDate(r.to) + '</span></div></div>' +
    '<div class="grid g3">' + kpi('case', 'var(--primary)', rows.length, 'ครั้งที่ปฏิบัติงาน') + kpi('report', 'var(--u-Cath)', paid, 'ค่าตอบแทนที่ยืนยันแล้ว (บาท)') + kpi('round', 'var(--u-Scope)', rounds.length, 'รอบจ่าย') + '</div>' +
    '<div class="note info mt16 rise">' + ic('info') + '<div class="small">เคสแสดงทันทีที่หน่วยงานบันทึก · <b>ยอดเงินจะแสดงเมื่อผู้บริหารคลินิกยืนยันรอบแล้ว</b> · HN แสดงเพียง 3 ตัวท้ายเพื่อความเป็นส่วนตัว · ถ้าพบข้อมูลไม่ถูกต้อง แจ้งผู้บันทึกของหน่วยงาน</div></div>' +
    (rounds.length ? '<div class="grid g3 mt16">' + rounds.map(function (x) { return '<div class="card rise"><div class="row between"><b>' + esc(x.label) + '</b><span class="chip ' + (x.confirmed ? 'CONFIRMED' : 'OPEN') + '">' + esc(x.status) + '</span></div><div class="big mt8">' + (x.confirmed ? baht(x.amount) + ' <span class="small muted">บาท</span>' : '<span class="small muted">รอยืนยัน</span>') + '</div><div class="small muted">' + x.n + ' ครั้ง</div></div>'; }).join('') + '</div>' : '') +
    '<div class="tbl compact mt16 rise"><table><thead><tr><th>วันที่</th><th>หน่วย</th><th class="l">หัตถการ</th><th class="l">หน้าที่</th><th>HN</th><th class="l">แพทย์</th><th>รอบจ่าย</th><th>บาท</th></tr></thead><tbody>' +
    (rows.length ? rows.map(function (x) { return '<tr><td>' + thDate(x.caseDate) + '</td><td>' + uchip(x.unitId) + '</td><td class="l">' + esc(x.hsName || x.hsCode) + '</td><td class="l">' + esc(x.seat) + '<div class="tiny muted">' + esc(x.hrCode) + '</div></td><td>' + esc(x.hn) + '</td><td class="l">' + esc(x.doctor) + '</td><td>' + shortYm(x.payRound) + (x.late ? ' <span class="chip late">ตกเบิก</span>' : '') + '</td><td class="num r">' + (x.amount == null ? '<span class="muted">—</span>' : baht(x.amount)) + '</td></tr>'; }).join('') : '<tr><td colspan="8">' + emptyHtml('ไม่มีเคสในช่วงเวลานี้') + '</td></tr>') + '</tbody></table></div>';
  countUp(box);
}
