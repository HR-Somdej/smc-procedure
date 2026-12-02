/* SMC-Procedure — pages-reports.js : ตารางการปฏิบัติงาน (รูปแบบเดิม) · สรุปแพทย์ · ใบตรวจร่าง · พิมพ์ */
'use strict';
var RF = null;
PAGES.reports = function (args) {
  RF = RF || { pr: thisYm(), kind: 'duty', unitId: '', hrCode: '', late: '', showMoney: false };
  if (args && /^\d{4}-\d{2}$/.test(args[0])) RF.pr = args[0];
  if (!isClinic() && !hasRole('EXEC') && S.me.editUnits && S.me.editUnits.length === 1) RF.unitId = S.me.editUnits[0];
  var pg = shell('รายงาน / ตารางเวร', 'ตารางการปฏิบัติงานรายรหัสรายได้ · สรุปแพทย์ · เลือกทั้งหมดหรือเฉพาะบางหน่วย/รหัสได้', '<button class="btn primary" id="rp-print">' + ic('print') + ' พิมพ์ / PDF</button>');
  pg.innerHTML = '<div class="filters"><select class="inp" id="rp-pr" style="width:auto">' + monthOptions(30, 1, RF.pr) + '</select>' + seg('rp-kind', [['duty', 'ตารางการปฏิบัติงาน'], ['doctor', 'สรุปแพทย์']], RF.kind) +
    '<select class="inp" id="rp-unit" style="width:auto">' + unitOptions(RF.unitId, true) + '</select><select class="inp" id="rp-code" style="width:auto"><option value="">ทุกรหัสรายได้</option></select>' +
    '<select class="inp" id="rp-late" style="width:auto"><option value="">ปกติ + ตกเบิก</option><option value="regular"' + (RF.late === 'regular' ? ' selected' : '') + '>เฉพาะปกติ</option><option value="late"' + (RF.late === 'late' ? ' selected' : '') + '>เฉพาะตกเบิก</option></select>' +
    (money() ? '<label class="switch small"><input type="checkbox" id="rp-money"' + (RF.showMoney ? ' checked' : '') + '> แสดงค่าตอบแทน</label>' : '') + '</div><div id="rp-out">' + loadingHtml() + '</div>';
  var load = function () {
    $('#rp-out').innerHTML = loadingHtml('กำลังจัดทำรายงาน…');
    api('reportData', { payRound: RF.pr, kind: RF.kind, unitId: RF.unitId, hrCode: RF.hrCode, late: RF.late }).then(function (d) {
      var codes = {}; (d.duty || []).forEach(function (g) { g.sections.forEach(function (s) { codes[s.hrCode] = s.hrName; }); });
      if (RF.kind === 'duty' && !RF.hrCode) $('#rp-code').innerHTML = '<option value="">ทุกรหัสรายได้</option>' + Object.keys(codes).sort(cmpCode).map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + ' · ' + esc(codes[c]) + '</option>'; }).join('');
      $('#rp-code').style.display = RF.kind === 'duty' ? '' : 'none';
      RF.last = d;
      $('#rp-out').innerHTML = (d.official ? '' : '<div class="note warn mb12 noprint">' + ic('info') + '<div>รอบนี้ยังไม่ยืนยัน (' + esc(d.round.statusTh) + ') — รายงานเป็น <b>ใบตรวจร่าง</b> มีลายน้ำ "ร่าง"</div></div>') + (RF.kind === 'duty' ? dutyHtml(d) : doctorHtml(d));
    }).catch(function (e) { $('#rp-out').innerHTML = emptyHtml(e.message, 'alert'); });
  };
  $('#rp-pr').onchange = function () { RF.pr = this.value; RF.hrCode = ''; load(); };
  onSeg('rp-kind', function (v) { RF.kind = v; load(); });
  $('#rp-unit').onchange = function () { RF.unitId = this.value; RF.hrCode = ''; load(); };
  $('#rp-code').onchange = function () { RF.hrCode = this.value; load(); };
  $('#rp-late').onchange = function () { RF.late = this.value; load(); };
  var mm = $('#rp-money'); if (mm) mm.onchange = function () { RF.showMoney = this.checked; load(); };
  $('#rp-print').onclick = function () {
    var t = printedLine('W'); $$('.rpt-foot').forEach(function (f) { f.textContent = t; });
    api('logExport', { payRound: RF.pr, kind: 'print:' + RF.kind, official: !!(RF.last && RF.last.official), detail: { ref: LAST_PRINT.ref, unitId: RF.unitId, hrCode: RF.hrCode, late: RF.late } }).catch(function () { });
    setTimeout(function () { window.print(); }, 60);
  };
  load();
};
function signHtml(d) { return '<div class="signs' + (d.signers.length === 1 ? ' one' : '') + '">' + d.signers.map(function (s) { return '<div>ลงชื่อ ......................................................<br>( ' + esc(s.name) + ' )<br>' + esc(s.title) + '<br>วันที่ ........../........../..........</div>'; }).join('') + '</div>'; }
function dutyHtml(d) {
  if (!d.duty || !d.duty.length) return emptyHtml('ไม่มีข้อมูลในรอบนี้', 'report');
  var showM = money() && RF.showMoney;
  return d.duty.map(function (g) {
    return g.sections.map(function (s) {
      return '<div class="card rpt-sec' + (d.official ? '' : ' wm') + '"><div class="rpt-h"><b>' + esc(d.title) + ' ' + esc(s.unitTitle) + '</b><br>รหัสรายได้: ' + esc(s.hrCode) + ' — ' + esc(s.hrName) + '<br>' + esc(g.monthLabel) + (showM ? '<br>อัตราค่าตอบแทน: ' + baht(s.rate) + ' บาท/ราย' : '') + '</div>' +
        '<div style="overflow:auto"><table class="rpt"><thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2">รหัสพนักงาน</th><th rowspan="2" class="l">รายชื่อเจ้าหน้าที่</th><th rowspan="2" class="l">ตำแหน่ง</th>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '">' + x.d + '</th>'; }).join('') + '<th rowspan="2">รวมเวร</th>' + (showM ? '<th rowspan="2">ค่าตอบแทน (บาท)</th>' : '') + '</tr><tr>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '" style="font-weight:400">' + x.dow + '</th>'; }).join('') + '</tr></thead><tbody>' +
        s.staff.map(function (st, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(st.empCode || '-') + '</td><td class="l">' + esc(st.name) + '</td><td class="l">' + esc(st.position || '') + '</td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (st.days[x.d] || '') + '</td>'; }).join('') + '<td><b>' + st.count + '</b></td>' + (showM ? '<td class="r">' + baht(st.comp) + '</td>' : '') + '</tr>'; }).join('') +
        '<tr class="tot"><td></td><td></td><td class="l">รวมประจำวัน</td><td></td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (s.daily[x.d] || '') + '</td>'; }).join('') + '<td>' + s.count + '</td>' + (showM ? '<td class="r">' + baht(s.comp) + '</td>' : '') + '</tr></tbody></table></div>' +
        '<p class="small mt12">' + esc(d.certify) + '</p>' + signHtml(d) + '<div class="rpt-foot">' + esc(printedLine('W')) + '</div></div>';
    }).join('');
  }).join('');
}
function doctorHtml(d) {
  if (!d.doctor || !d.doctor.length) return emptyHtml('ไม่มีข้อมูลในรอบนี้', 'report');
  return d.doctor.map(function (g) {
    return g.units.map(function (u) {
      return '<div class="card rpt-sec' + (d.official ? '' : ' wm') + '"><div class="rpt-h"><b>สรุปจำนวนหัตถการรายแพทย์ ' + esc(u.unitTitle) + '</b><br>' + esc(g.monthLabel) + '</div><div style="overflow:auto"><table class="rpt"><thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2" class="l">ชื่อแพทย์</th><th rowspan="2" class="l">สังกัด</th>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '">' + x.d + '</th>'; }).join('') + '<th rowspan="2">รวม</th></tr><tr>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '" style="font-weight:400">' + x.dow + '</th>'; }).join('') + '</tr></thead><tbody>' +
        u.doctors.map(function (o, i) { return '<tr><td>' + (i + 1) + '</td><td class="l">' + esc(o.name) + '</td><td class="l">' + esc(o.division || '') + '</td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (o.days[x.d] || '') + '</td>'; }).join('') + '<td><b>' + o.total + '</b></td></tr>'; }).join('') +
        '<tr class="tot"><td></td><td class="l">รวมประจำวัน</td><td></td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (u.daily[x.d] || '') + '</td>'; }).join('') + '<td>' + u.total + '</td></tr></tbody></table></div>' +
        '<table class="rpt mt12" style="width:auto;min-width:min(420px,100%)"><thead><tr><th class="l">หัตถการ (รหัส)</th><th>จำนวน</th></tr></thead><tbody>' + u.hsList.map(function (h) { return '<tr><td class="l">' + esc(h.name) + ' (' + esc(h.hsCode) + ')</td><td>' + h.n + '</td></tr>'; }).join('') + '</tbody></table><div class="rpt-foot">' + esc(printedLine('W')) + '</div></div>';
    }).join('');
  }).join('');
}
