/* SMC-Procedure — pages-me.js : เคสของฉัน (บุคลากรทุกคน · เห็นทันทีที่บันทึก · เห็นยอดเงินเมื่อผู้บริหารยืนยันรอบแล้ว) */
'use strict';
PAGES.me = function (args) {
  var fy = +(args && args[0]) || fyOf(thisYm());
  var pg = shell('เคสของฉัน', esc(S.me.name || S.me.empCode) + ' · ' + esc(S.me.empCode));
  pg.innerHTML = '<div class="filters"><select class="inp" id="me-fy" style="width:auto">' + [0, 1, 2].map(function (i) { var y = fyOf(thisYm()) - i; return '<option value="' + y + '"' + (y === fy ? ' selected' : '') + '>ปีงบประมาณ ' + y + '</option>'; }).join('') + '</select></div><div id="me-b">' + loadingHtml() + '</div>';
  $('#me-fy').onchange = function () { location.hash = '#/me/' + this.value; };
  cached('me:' + fy, function () { return api('myCases', { fy: fy }); }, function (d) {
    var paid = d.rounds.filter(function (r) { return r.confirmed; }).reduce(function (s, r) { return s + r.amount; }, 0);
    $('#me-b').innerHTML = '<div class="grid g3">' + kpi('case', 'var(--primary)', d.rows.length, 'ครั้งที่ปฏิบัติงาน (ปีงบ ' + d.fy + ')') + kpi('report', 'var(--u-Cath)', paid, 'ค่าตอบแทนที่ยืนยันแล้ว (บาท)') + kpi('round', 'var(--u-Scope)', d.rounds.length, 'รอบจ่าย') + '</div>' +
      '<div class="note info mt16">' + ic('info') + '<div class="small">เคสแสดงทันทีที่หน่วยงานบันทึก · <b>ยอดเงินจะแสดงเมื่อผู้บริหารคลินิกยืนยันรอบแล้ว</b> · HN แสดงเพียง 3 ตัวท้ายเพื่อความเป็นส่วนตัว · ถ้าพบข้อมูลไม่ถูกต้อง แจ้งผู้บันทึกของหน่วยงาน</div></div>' +
      (d.rounds.length ? '<div class="grid g3 mt16">' + d.rounds.map(function (r) { return '<div class="card"><div class="row between"><b>' + esc(r.label) + '</b><span class="chip ' + (r.confirmed ? 'CONFIRMED' : 'OPEN') + '">' + esc(r.status) + '</span></div><div class="big mt8">' + (r.confirmed ? baht(r.amount) + ' <span class="small muted">บาท</span>' : '<span class="small muted">รอยืนยัน</span>') + '</div><div class="small muted">' + r.n + ' ครั้ง</div></div>'; }).join('') + '</div>' : '') +
      '<div class="tbl compact mt16"><table><thead><tr><th>วันที่</th><th>หน่วย</th><th class="l">หัตถการ</th><th class="l">หน้าที่</th><th>HN</th><th class="l">แพทย์</th><th>รอบจ่าย</th><th>บาท</th></tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (x) { return '<tr><td>' + thDate(x.caseDate) + '</td><td>' + uchip(x.unitId) + '</td><td class="l">' + esc(x.hsName || x.hsCode) + '</td><td class="l">' + esc(x.seat) + '<div class="tiny muted">' + esc(x.hrCode) + '</div></td><td>' + esc(x.hn) + '</td><td class="l">' + esc(x.doctor) + '</td><td>' + shortYm(x.payRound) + (x.late ? ' <span class="chip late">ตกเบิก</span>' : '') + '</td><td class="num r">' + (x.amount == null ? '<span class="muted">—</span>' : baht(x.amount)) + '</td></tr>'; }).join('') : '<tr><td colspan="8">' + emptyHtml('ยังไม่มีเคสในปีงบประมาณนี้') + '</td></tr>') + '</tbody></table></div>';
    countUp($('#me-b'));
  }).catch(function (e) { $('#me-b').innerHTML = emptyHtml(e.message, 'alert'); });
};
