/* SMC-Procedure — export.js : ไฟล์นำเข้า HRMi (รูปแบบเดิม 7 คอลัมน์ + 3 บรรทัดท้าย) · ไฟล์รวมตรวจสอบ · ชุดส่ง HR (zip) */
'use strict';
var HRMI_HEAD = ['รหัสพนักงาน', 'เลขบัตรประชาชน', 'รหัสรายได้-รายหัก', 'จำนวน', 'รายได้ (บาท)', 'รายหัก (บาท)', 'รหัสงาน'];
function hrmiWorkbook(f) {
  var aoa = [HRMI_HEAD].concat(f.rows.map(function (r) { return [/^\d+$/.test(r.empCode) ? +r.empCode : r.empCode, 0, f.hrCode, r.count, 0, 0, 0]; }));
  aoa.push([]); f.footer.forEach(function (t) { aoa.push([t]); });
  var ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 10 }];
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, f.sheetName.slice(0, 31)); return wb;
}
/** ไฟล์รวมเพื่อตรวจ: ชีท "นำเข้ารวม" (รูปแบบนำเข้า) + "ตรวจสอบ" (ชื่อ อัตรา ยอดเงิน) + "สรุปรหัส" */
function hrmiCombined(g, pr) {
  var imp = [HRMI_HEAD], chk = [['หน่วย', 'รหัสรายได้', 'ชื่อรหัส', 'รหัสพนักงาน', 'ชื่อ–สกุล', 'จำนวน', 'อัตรา (บาท)', 'รวม (บาท)']], sum = [['หน่วย', 'รหัสรายได้', 'ชื่อรหัส', 'จำนวนคน', 'จำนวนครั้ง', 'รวม (บาท)']], tc = 0, ta = 0;
  g.files.forEach(function (f) {
    f.rows.forEach(function (r) { imp.push([/^\d+$/.test(r.empCode) ? +r.empCode : r.empCode, 0, f.hrCode, r.count, 0, 0, 0]); chk.push([f.unitId, f.hrCode, f.hrName, r.empCode, r.name, r.count, f.rate, r.comp]); });
    sum.push([f.unitId, f.hrCode, f.hrName, f.rows.length, f.count, f.total]); tc += f.count; ta += f.total;
  });
  sum.push(['', '', 'รวมทั้งหมด', '', tc, ta]);
  var pl = printedLine('Z'); chk.push([]); chk.push([pl]); sum.push([]); sum.push([pl]);   // ออดิท: ผู้จัดพิมพ์ (ไม่ใส่ในไฟล์นำเข้า HRMi เพื่อคงรูปแบบเดิม)
  imp.push([]); imp.push(['รวม ' + g.files.length + ' รหัสรายได้ · ' + tc + ' ครั้ง · ' + ta.toLocaleString('en-US') + ' บาท']); imp.push([g.monthLabel.replace(/ (\d{4})/, ' พ.ศ. $1')]);
  var wb = XLSX.utils.book_new();
  [['นำเข้ารวม', imp], ['ตรวจสอบ', chk], ['สรุปรหัส', sum]].forEach(function (x) { var ws = XLSX.utils.aoa_to_sheet(x[1]); ws['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 40 }, { wch: 12 }, { wch: 30 }, { wch: 8 }, { wch: 12 }, { wch: 12 }]; XLSX.utils.book_append_sheet(wb, ws, x[0]); });
  return wb;
}
function wbBlob(wb) { return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); }
function ymShort(ym) { var m = String(ym).match(/^(\d{4})-(\d{2})/); return m ? m[2] + '.' + String(+m[1] + 543).slice(2) : ym; }

/** ชุดส่ง HR ทั้งรอบ: เลือกส่วนที่ต้องการ แล้วรวมเป็น zip ไฟล์เดียว (ไม่เก็บสำเนาใน Drive) */
function exportRoundZip(pr, opt) {
  opt = opt || {};
  var steps = [], done = 0, ui = modal({ title: ic('zip') + ' เตรียมชุดไฟล์ ' + esc(thYm(pr)), sticky: true, body: '<div class="prog"><i id="z-bar"></i></div><div class="small mt8" id="z-msg">กำลังอ่านข้อมูลรอบ…</div><ul class="small mt12" id="z-log" style="max-height:240px;overflow:auto;padding-left:18px"></ul>' });
  var log = function (t, bad) { var li = document.createElement('li'); li.innerHTML = (bad ? '<span style="color:var(--exp)">✗</span> ' : '<span style="color:var(--ok)">✓</span> ') + esc(t); $('#z-log', ui.el).appendChild(li); };
  var prog = function (msg) { $('#z-msg', ui.el).textContent = msg; $('#z-bar', ui.el).style.width = (steps.length ? Math.round(done / steps.length * 100) : 5) + '%'; };
  var zip = new JSZip(), root = 'SMC-Procedure_รอบจ่าย_' + ymShort(pr) + '/';
  return api('reportData', { payRound: pr, kind: 'all', unitId: opt.unitId || '' }).then(function (rd) {
    if (!rd.hrmi.length) throw new Error('รอบนี้ยังไม่มีเคส');
    rd.hrmi.forEach(function (g, gi) {
      var base = root + (g.late ? 'ตกเบิก_' + ymShort(g.workMonth) + '_รอบจ่าย_' + ymShort(pr) + '/' : '');
      var folder = root + g.folder + '/';
      g.files.forEach(function (f) { zip.file(folder + f.fileName, wbBlob(hrmiWorkbook(f))); });
      zip.file(base + 'HRMi_รวมทุกรหัส_ตรวจสอบ_' + ymShort(g.workMonth) + '.xlsx', wbBlob(hrmiCombined(g, pr)));
      log((g.late ? 'ตกเบิก ' + thYm(g.workMonth) + ': ' : '') + 'ไฟล์นำเข้า HRMi ' + g.files.length + ' ไฟล์ + ไฟล์รวมตรวจสอบ');
      if (opt.roster !== false) {
        var units = {}; rd.duty[gi].sections.forEach(function (s) { units[s.unitId] = 1; });
        if (money()) { steps.push({ g: g, base: base, part: 'money', format: 'xlsx', t: 'ตารางเวร (Excel · มีค่าตอบแทน)' }); steps.push({ g: g, base: base, part: 'money', format: 'pdf', t: 'ตารางเวร (PDF · มีค่าตอบแทน)' }); }
        Object.keys(units).forEach(function (u) { steps.push({ g: g, base: base, part: 'unit:' + u, format: 'pdf', t: 'ตารางเวร ' + unitOf(u).shortName + ' (PDF · เสนอลงนาม)' }); });
        steps.push({ g: g, base: base, part: 'doctor', format: 'pdf', t: 'สรุปแพทย์ (PDF)' });
      }
    });
    prog('สร้างไฟล์ทางการ ' + steps.length + ' ไฟล์…');
    var chain = Promise.resolve();
    steps.forEach(function (s) {
      chain = chain.then(function () {
        prog('กำลังสร้าง: ' + s.t + (s.g.late ? ' (ตกเบิก ' + thYm(s.g.workMonth) + ')' : ''));
        return api('reportFile', { payRound: pr, part: s.part, format: s.format, group: s.g.key }).then(function (f) { var bl = b64ToBlob(f.b64, f.mime); return (s.format === 'xlsx' && window.xlsxPrintSetup ? xlsxPrintSetup(bl) : Promise.resolve(bl)).then(function (bb) { zip.file(s.base + f.fileName, bb); done++; log(f.fileName); }); }, function (e) { done++; log(s.t + ': ' + e.message, true); });
      });
    });
    return chain.then(function () { prog('กำลังบีบอัด…'); return zip.generateAsync({ type: 'blob' }); }).then(function (blob) {
      var name = (rd.official ? '' : 'ร่าง_') + 'SMC-Procedure_ชุดส่งHR_' + ymShort(pr) + '.zip';
      downloadBlob(blob, name); $('#z-bar', ui.el).style.width = '100%'; prog('เสร็จแล้ว · ดาวน์โหลด ' + name);
      api('logExport', { payRound: pr, kind: 'zip', official: rd.official, detail: { files: steps.length, groups: rd.hrmi.length } }).catch(function () { });
      setTimeout(ui.close, 2500);
    });
  }).catch(function (e) { prog(e.message); errToast(e); });
}
/** ไฟล์นำเข้า HRMi อย่างเดียว (เร็ว · ไม่ต้องสร้างไฟล์บนเซิร์ฟเวอร์) */
function exportHrmiOnly(pr) { return exportRoundZip(pr, { roster: false }); }
