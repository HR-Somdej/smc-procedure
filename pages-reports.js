/* SMC-Procedure — pages-reports.js : ตารางการปฏิบัติงาน (รูปแบบเดิม) · สรุปแพทย์ · ใบตรวจร่าง · พิมพ์ */
'use strict';
var RF = null;
PAGES.reports = function (args) {
  RF = RF || { pr: thisYm(), kind: 'duty', unitId: '', hrCode: '', late: '', showMoney: false };
  if (args && /^\d{4}-\d{2}$/.test(args[0])) RF.pr = args[0];
  if (!isClinic() && !hasRole('EXEC') && S.me.editUnits && S.me.editUnits.length === 1) RF.unitId = S.me.editUnits[0];
  var pg = shell('รายงาน / ตารางเวร', 'ดูบนจอ · ดาวน์โหลด PDF พร้อมพิมพ์ และ Excel รูปแบบเดียวกับแฟ้ม Payroll ทุกเดือน', isRecorder() ? '<button class="btn primary" id="rp-print">' + ic('print') + '<span class="hide-sm"> พิมพ์ (PDF)</span></button>' : '');
  pg.innerHTML = '<div class="filters card-f"><div class="frow"><select class="inp" id="rp-pr" aria-label="รอบจ่าย">' + monthOptions(30, 1, RF.pr) + '</select>' + seg('rp-kind', [['duty', 'ตารางการปฏิบัติงาน'], ['doctor', 'สรุปแพทย์']], RF.kind) +
    '<select class="inp" id="rp-unit" aria-label="หน่วย">' + unitOptions(RF.unitId, true) + '</select><select class="inp" id="rp-code" aria-label="รหัสรายได้"><option value="">ทุกรหัสรายได้</option></select>' +
    '<select class="inp" id="rp-late" aria-label="ปกติ/ตกเบิก"><option value="">ปกติ + ตกเบิก</option><option value="regular"' + (RF.late === 'regular' ? ' selected' : '') + '>เฉพาะปกติ</option><option value="late"' + (RF.late === 'late' ? ' selected' : '') + '>เฉพาะตกเบิก</option></select>' +
    (money() ? '<label class="switch small"><input type="checkbox" id="rp-money"' + (RF.showMoney ? ' checked' : '') + '> แสดงค่าตอบแทน (บนจอ)</label>' : '') + '</div></div>' +
    '<div class="card docbar noprint" id="rp-docs"></div><div id="rp-out">' + loadingHtml() + '</div>';
  var load = function () {
    $('#rp-out').innerHTML = loadingHtml('กำลังจัดทำรายงาน…'); $('#rp-docs').innerHTML = '';
    api('reportData', { payRound: RF.pr, kind: RF.kind, unitId: RF.unitId, hrCode: RF.hrCode, late: RF.late }).then(function (d) {
      var codes = {}; (d.duty || []).forEach(function (g) { g.sections.forEach(function (s) { codes[s.hrCode] = s.hrName; }); });
      if (RF.kind === 'duty' && !RF.hrCode) $('#rp-code').innerHTML = '<option value="">ทุกรหัสรายได้</option>' + Object.keys(codes).sort(cmpCode).map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + ' · ' + esc(codes[c]) + '</option>'; }).join('');
      $('#rp-code').style.display = RF.kind === 'duty' ? '' : 'none';
      RF.last = d;
      drawDocBar(d);
      $('#rp-out').innerHTML = (d.official ? '' : '<div class="note warn mb12 noprint">' + ic('info') + '<div>รอบ ' + esc(d.round.label) + ' ยังไม่ยืนยัน (' + esc(d.round.statusTh) + ') — เอกสารทุกไฟล์จะมีข้อความ <b>"ฉบับร่าง"</b> ที่หัวกระดาษ และชื่อไฟล์ขึ้นต้นด้วย "ร่าง_"</div></div>') + (RF.kind === 'duty' ? dutyHtml(d) : doctorHtml(d));
    }).catch(function (e) { $('#rp-out').innerHTML = emptyHtml(e.message, 'alert'); });
  };
  $('#rp-pr').onchange = function () { RF.pr = this.value; RF.hrCode = ''; load(); };
  onSeg('rp-kind', function (v) { RF.kind = v; load(); });
  $('#rp-unit').onchange = function () { RF.unitId = this.value; RF.hrCode = ''; load(); };
  $('#rp-code').onchange = function () { RF.hrCode = this.value; load(); };
  $('#rp-late').onchange = function () { RF.late = this.value; load(); };
  var mm = $('#rp-money'); if (mm) mm.onchange = function () { RF.showMoney = this.checked; load(); };
  var pb = $('#rp-print'); if (pb) pb.onclick = function () { if (!RF.last) return; runDocs(docJobs(RF.kind === 'doctor' ? 'docpdf' : (money() && RF.showMoney ? 'moneypdf' : 'viewpdf')), 'open'); };
  load();
};
/** แถบปุ่มเอกสารทางการ (สร้างที่เซิร์ฟเวอร์ · รูปแบบเดียวกับแฟ้ม Payroll) */
function drawDocBar(d) {
  var box = $('#rp-docs'); if (!box) return;
  var groups = RF.kind === 'doctor' ? (d.doctor || []) : (d.duty || []);
  if (!groups.length || !isRecorder()) { box.style.display = 'none'; return; }
  box.style.display = '';
  var nCodes = 0, units = {}; (d.duty || []).forEach(function (g) { g.sections.forEach(function (s) { nCodes++; units[s.unitId] = 1; }); });
  var b = function (id, icon, t, sub, cls) { return '<button class="docbtn ' + (cls || '') + '" data-doc="' + id + '">' + ic(icon) + '<span><b>' + t + '</b><small>' + sub + '</small></span></button>'; };
  box.innerHTML = '<div class="docbar-h"><h3>' + ic('download') + ' เอกสารพร้อมพิมพ์</h3><span class="tiny muted">A4 แนวนอน · 1 รหัสรายได้ = 1 หน้า · Tahoma · รูปแบบเดียวกับแฟ้ม Payroll' + (d.official ? '' : ' · <b style="color:var(--soon)">ฉบับร่าง</b>') + '</span></div><div class="docbtns">' +
    (RF.kind === 'doctor' ? b('docpdf', 'file', 'PDF สรุปแพทย์', '1 หน่วย = 1 หน้า', 'pdf') + b('docxlsx', 'download', 'Excel สรุปแพทย์', 'แก้ไข/พิมพ์ต่อได้', 'xls') :
      b('unitpdf', 'file', 'PDF ตารางเวรรายหน่วย', (RF.unitId ? unitOf(RF.unitId).shortName : Object.keys(units).length + ' หน่วย') + ' · ไม่แสดงเงิน · เสนอลงนาม', 'pdf') +
      (money() ? b('moneypdf', 'file', 'PDF แสดงค่าตอบแทน', 'ทุกหน่วยรวมไฟล์เดียว · ' + nCodes + ' หน้า', 'pdf') : '') +
      b('xlsx', 'download', 'Excel ตารางเวร', '1 ชีทต่อ 1 รหัส' + (money() ? ' · มีค่าตอบแทน' : '') + ' · ตั้งหน้ากระดาษแล้ว', 'xls')) +
    '</div><p class="tiny muted mt8">' + ic('info') + ' เลือกหน่วย/รหัสรายได้/ปกติ–ตกเบิก ด้านบนเพื่อออกเฉพาะส่วน · ไฟล์ครบชุดส่ง HR (รวม HRMi) อยู่ที่หน้า "รอบเดือน › ชุดส่ง HR (zip)"</p>';
  $$('[data-doc]', box).forEach(function (x) { x.onclick = function () { runDocs(docJobs(x.dataset.doc), 'download'); }; });
}
function docJobs(type) {
  var d = RF.last, jobs = [];
  if (type === 'docpdf' || type === 'docxlsx') {
    var dg = d.doctor || (d.duty || []);
    (d.doctor ? d.doctor : []).forEach(function (g) { jobs.push({ part: 'doctor', format: type === 'docpdf' ? 'pdf' : 'xlsx', group: g.key, unitId: RF.unitId, t: 'สรุปแพทย์' + (g.late ? ' (ตกเบิก ' + thYm(g.workMonth) + ')' : '') }); });
    if (!d.doctor) jobs = [];
    return jobs;
  }
  (d.duty || []).forEach(function (g) {
    var lt = g.late ? ' (ตกเบิก ' + thYm(g.workMonth) + ')' : '', units = [];
    g.sections.forEach(function (s) { if (units.indexOf(s.unitId) < 0) units.push(s.unitId); });
    if (type === 'unitpdf' || (type === 'viewpdf' && !money())) units.forEach(function (u) { jobs.push({ part: 'unit:' + u, format: 'pdf', group: g.key, hrCode: RF.hrCode, t: 'ตารางเวร ' + unitOf(u).shortName + lt }); });
    else if (type === 'viewpdf') jobs.push(RF.unitId ? { part: 'unit:' + RF.unitId, format: 'pdf', group: g.key, hrCode: RF.hrCode, t: 'ตารางเวร ' + unitOf(RF.unitId).shortName + lt } : { part: 'all', format: 'pdf', group: g.key, hrCode: RF.hrCode, t: 'ตารางเวรทุกหน่วย' + lt });
    else if (type === 'moneypdf') jobs.push({ part: 'money', format: 'pdf', group: g.key, hrCode: RF.hrCode, unitId: RF.unitId, t: 'ตารางเวรแสดงค่าตอบแทน' + lt });
    else if (type === 'xlsx') jobs.push({ part: money() ? 'money' : 'all', format: 'xlsx', group: g.key, hrCode: RF.hrCode, unitId: RF.unitId, t: 'Excel ตารางเวร' + lt });
  });
  return jobs;
}
/** สร้างไฟล์ตามรายการ · mode 'open' = เปิด PDF แท็บใหม่เพื่อพิมพ์ · 'download' = ดาวน์โหลด (หลายไฟล์รวมเป็น zip) */
function runDocs(jobs, mode) {
  if (!jobs.length) return toast('ไม่มีข้อมูลสำหรับสร้างเอกสาร', 'warn');
  var win = mode === 'open' ? window.open('', '_blank') : null;
  if (win) try { win.document.write('<p style="font-family:Tahoma,sans-serif;padding:24px">กำลังสร้าง PDF สำหรับพิมพ์… (ประมาณ 10–30 วินาที)</p>'); } catch (e) { }
  var files = [], done = 0, ui = modal({ title: ic(mode === 'open' ? 'print' : 'download') + ' กำลังสร้างเอกสาร', sticky: true, body: '<div class="prog"><i id="dj-bar"></i></div><div class="small mt8" id="dj-msg">เริ่ม…</div><ul class="small mt12" id="dj-log" style="max-height:220px;overflow:auto;padding-left:18px"></ul>' });
  var log = function (t, bad) { var li = document.createElement('li'); li.innerHTML = (bad ? '<span style="color:var(--exp)">✗</span> ' : '<span style="color:var(--ok)">✓</span> ') + esc(t); $('#dj-log', ui.el).appendChild(li); };
  var chain = Promise.resolve();
  jobs.forEach(function (j) {
    chain = chain.then(function () {
      $('#dj-msg', ui.el).textContent = 'กำลังสร้าง: ' + j.t + ' (' + (done + 1) + '/' + jobs.length + ')';
      return api('reportFile', { payRound: RF.pr, part: j.part, format: j.format, group: j.group, hrCode: j.hrCode || '', unitId: j.unitId || '' }).then(function (f) {
        var blob = b64ToBlob(f.b64, f.mime);
        var fin = j.format === 'xlsx' ? xlsxPrintSetup(blob) : Promise.resolve(blob);
        return fin.then(function (bb) { files.push({ name: f.fileName, blob: bb, pdf: j.format === 'pdf' }); done++; $('#dj-bar', ui.el).style.width = Math.round(done / jobs.length * 100) + '%'; log(f.fileName + (f.pages ? ' · ' + f.pages + ' หน้า' : '')); });
      }, function (e) { done++; log(j.t + ': ' + e.message, true); });
    });
  });
  chain.then(function () {
    if (!files.length) { $('#dj-msg', ui.el).textContent = 'สร้างไม่สำเร็จ'; if (win) win.close(); return; }
    api('logExport', { payRound: RF.pr, kind: (mode === 'open' ? 'print:' : 'doc:') + RF.kind, official: !!RF.last.official, detail: { files: files.map(function (f) { return f.name; }) } }).catch(function () { });
    if (mode === 'open' && win) {
      var pdf = files.filter(function (f) { return f.pdf; })[0];
      win.location.href = URL.createObjectURL(pdf.blob);
      $('#dj-msg', ui.el).innerHTML = 'เปิด PDF ในแท็บใหม่แล้ว — กด <b>พิมพ์</b> ที่หน้าต่าง PDF (เลือก A4 แนวนอน · "พอดีหน้า")';
      if (files.length > 1) files.slice(1).forEach(function (f) { downloadBlob(f.blob, f.name); });
      setTimeout(ui.close, 3500); return;
    }
    if (files.length === 1) { downloadBlob(files[0].blob, files[0].name); $('#dj-msg', ui.el).textContent = 'ดาวน์โหลดแล้ว: ' + files[0].name; setTimeout(ui.close, 2000); return; }
    var zip = new JSZip(); files.forEach(function (f) { zip.file(f.name, f.blob); });
    return zip.generateAsync({ type: 'blob' }).then(function (z) {
      var n = (RF.last.official ? '' : 'ร่าง_') + 'SMC-Procedure_เอกสาร_' + ymShort(RF.pr) + '.zip'; downloadBlob(z, n); $('#dj-msg', ui.el).textContent = 'ดาวน์โหลดแล้ว: ' + n + ' (' + files.length + ' ไฟล์)'; setTimeout(ui.close, 2500);
    });
  }).catch(function (e) { errToast(e); if (win) win.close(); });
}
/** Excel: ตั้งหน้ากระดาษเหมือนต้นแบบ (A4 แนวนอน · พอดี 1 หน้าต่อชีท · ขอบ 0.25/0.75 · ท้ายกระดาษ Page x of y) */
function xlsxPrintSetup(blob) {
  if (!window.JSZip) return Promise.resolve(blob);
  return JSZip.loadAsync(blob).then(function (z) {
    var names = Object.keys(z.files).filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); });
    return Promise.all(names.map(function (n) {
      return z.file(n).async('string').then(function (x) {
        x = x.replace(/<pageMargins[^>]*\/>/g, '').replace(/<pageSetup[^>]*\/>/g, '').replace(/<headerFooter[\s\S]*?<\/headerFooter>/g, '').replace(/<headerFooter[^>]*\/>/g, '').replace(/<printOptions[^>]*\/>/g, '');
        if (/<sheetPr[^>]*\/>/.test(x)) x = x.replace(/<sheetPr([^>]*)\/>/, '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>');
        else if (/<sheetPr[^>]*>/.test(x)) { x = x.replace(/<pageSetUpPr[^>]*\/>/, ''); x = x.replace(/<\/sheetPr>/, '<pageSetUpPr fitToPage="1"/></sheetPr>'); }
        else x = x.replace(/(<worksheet[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
        var tail = '<printOptions horizontalCentered="1"/><pageMargins left="0.25" right="0.25" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/><headerFooter><oddFooter>&amp;CPage &amp;P of &amp;N</oddFooter></headerFooter>';
        var m = x.match(/<(rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[\s>\/]/);
        x = m ? x.replace(m[0], tail + m[0]) : x.replace('</worksheet>', tail + '</worksheet>');
        z.file(n, x);
      });
    })).then(function () { return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); });
  }).catch(function () { return blob; });
}
function signHtml(d) { return '<div class="signs' + (d.signers.length === 1 ? ' one' : '') + '">' + d.signers.map(function (s) { return '<div>ลงชื่อ ......................................................<br>( ' + esc(s.name) + ' )<br>' + esc(s.title) + '<br>วันที่ ........../........../..........</div>'; }).join('') + '</div>'; }
function dutyHtml(d) {
  if (!d.duty || !d.duty.length) return emptyHtml('ไม่มีข้อมูลในรอบนี้', 'report');
  var showM = money() && RF.showMoney;
  return d.duty.map(function (g) {
    return g.sections.map(function (s) {
      return '<div class="card rpt-sec"><div class="rpt-h"><b>' + esc(d.title) + ' ' + esc(s.unitTitle) + '</b><br>รหัสรายได้: ' + esc(s.hrCode) + ' — ' + esc(s.hrName) + '<br>' + esc(g.monthLabel) + '<br><span style="color:#1a56db">อัตราค่าตอบแทน: ' + baht(s.rate) + ' บาท/ราย</span>' + '</div>' +
        '<div style="overflow:auto"><table class="rpt"><thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2">รหัสพนักงาน</th><th rowspan="2" class="l">รายชื่อเจ้าหน้าที่</th><th rowspan="2" class="l">ตำแหน่ง</th>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '">' + x.d + '</th>'; }).join('') + '<th rowspan="2">รวมเวร</th>' + (showM ? '<th rowspan="2">ค่าตอบแทน (บาท)</th>' : '') + '</tr><tr>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '" style="font-weight:400">' + x.dow + '</th>'; }).join('') + '</tr></thead><tbody>' +
        s.staff.map(function (st, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(st.empCode || '-') + '</td><td class="l">' + esc(st.name) + '</td><td class="l">' + esc(st.position || '') + '</td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (st.days[x.d] || '') + '</td>'; }).join('') + '<td class="cnt">' + st.count + '</td>' + (showM ? '<td class="r">' + baht(st.comp) + '</td>' : '') + '</tr>'; }).join('') +
        '<tr class="tot"><td></td><td></td><td class="l">รวมประจำวัน</td><td></td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (s.daily[x.d] || '') + '</td>'; }).join('') + '<td>' + s.count + '</td>' + (showM ? '<td class="r">' + baht(s.comp) + '</td>' : '') + '</tr></tbody></table></div>' +
        '<p class="small mt12">' + esc(d.certify) + '</p>' + signHtml(d) + '<div class="rpt-foot">' + esc(printedLine('W')) + '</div></div>';
    }).join('');
  }).join('');
}
function doctorHtml(d) {
  if (!d.doctor || !d.doctor.length) return emptyHtml('ไม่มีข้อมูลในรอบนี้', 'report');
  return d.doctor.map(function (g) {
    return g.units.map(function (u) {
      return '<div class="card rpt-sec"><div class="rpt-h"><b>สรุปจำนวนหัตถการรายแพทย์ ' + esc(u.unitTitle) + '</b><br>' + esc(g.monthLabel) + '</div><div style="overflow:auto"><table class="rpt"><thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2" class="l">ชื่อแพทย์</th><th rowspan="2" class="l">สังกัด</th>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '">' + x.d + '</th>'; }).join('') + '<th rowspan="2">รวม</th></tr><tr>' + g.days.map(function (x) { return '<th class="' + (x.we ? 'we' : '') + '" style="font-weight:400">' + x.dow + '</th>'; }).join('') + '</tr></thead><tbody>' +
        u.doctors.map(function (o, i) { return '<tr><td>' + (i + 1) + '</td><td class="l">' + esc(o.name) + '</td><td class="l">' + esc(o.division || '') + '</td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (o.days[x.d] || '') + '</td>'; }).join('') + '<td><b>' + o.total + '</b></td></tr>'; }).join('') +
        '<tr class="tot"><td></td><td class="l">รวมประจำวัน</td><td></td>' + g.days.map(function (x) { return '<td class="' + (x.we ? 'we' : '') + '">' + (u.daily[x.d] || '') + '</td>'; }).join('') + '<td>' + u.total + '</td></tr></tbody></table></div>' +
        '<table class="rpt mt12" style="width:auto;min-width:min(420px,100%)"><thead><tr><th class="l">หัตถการ (รหัส)</th><th>จำนวน</th></tr></thead><tbody>' + u.hsList.map(function (h) { return '<tr><td class="l">' + esc(h.name) + ' (' + esc(h.hsCode) + ')</td><td>' + h.n + '</td></tr>'; }).join('') + '</tbody></table><div class="rpt-foot">' + esc(printedLine('W')) + '</div></div>';
    }).join('');
  }).join('');
}
