/* SMC-Procedure — docs.js : สร้างเอกสารทางการ (PDF ตารางเวร / สรุปแพทย์ · Excel ตารางเวร / สรุปแพทย์) บนเครื่องผู้ใช้ (รุ่น 2569-12-02.3)
 * แทนการสร้างที่เซิร์ฟเวอร์ (เดิม 40–60 วินาที/ไฟล์) → ไม่กี่วินาที · รูปแบบเดิมทุกจุด: A4 แนวนอน · 1 รหัสรายได้ = 1 หน้า (ย่อให้พอดีหน้า)
 *   ขอบซ้าย/ขวา 0.25" บน/ล่าง 0.75" · ข้อความรับรองอยู่เหนือช่องลงนาม (ขวา) · ช่องลงนามไม่มีบรรทัดวันที่
 *   ท้ายหน้า: ผู้จัดพิมพ์ (ซ้าย) + Page x of y (ขวา) · ฉบับร่าง = ข้อความสีแดงใต้หัวกระดาษ + ชื่อไฟล์ขึ้นต้น "ร่าง_"
 *   ตัวเลขทุกช่องอยู่กึ่งกลาง · ชื่อ/ตำแหน่ง/สังกัด ชิดซ้าย · หัวคอลัมน์ไม่ตัดบรรทัด
 * ไลบรารี (โหลดเมื่อกดครั้งแรก แล้วเก็บในเครื่อง): pdfmake + ฟอนต์ Sarabun (PDF) · ExcelJS (Excel) */
'use strict';
var DOC_COL = { HEAD: '#1E3A8A', HEAD_WE: '#B45309', SUB: '#E0E7FF', SUB_INK: '#1E3A8A', SUB_WE: '#FEF3C7', SUB_WE_INK: '#92400E', WE: '#FFFBEB', CNT: '#E0E7FF', MONEY: '#DCFCE7', TOT: '#F1F5F9', LINE: '#94A3B8', RATE: '#1D4ED8', DRAFT: '#C81E1E', FOOT: '#6B7280' };
var LIBP = {};
function loadLib(src) {
  if (LIBP[src]) return LIBP[src];
  return (LIBP[src] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src + '?v=' + SP_BUILD; s.onload = res; s.onerror = function () { delete LIBP[src]; rej(new Error('โหลดไลบรารีไม่สำเร็จ (' + src + ') กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่')); }; document.head.appendChild(s); }));
}
function needPdf() { return window.pdfMake && pdfMake.fonts && pdfMake.fonts.Sarabun ? Promise.resolve() : loadLib('lib-pdfmake.js').then(function () { return loadLib('lib-pdffont.js'); }); }
function needXlsx() { return window.ExcelJS ? Promise.resolve() : loadLib('lib-exceljs.js'); }
/** โหลดไลบรารีล่วงหน้าแบบเงียบ (เมื่อเปิดหน้ารายงาน/รอบเดือน) */
function prefetchDocLibs() { setTimeout(function () { needPdf().catch(function () { }); needXlsx().catch(function () { }); }, 1200); }

function fileMonthOf(g, pr) { var t = thYm(g.workMonth).replace(' ', '_'); return g.late ? t + '_ตกเบิก_รอบจ่าย_' + thYm(pr).replace(' ', '_') : t; }
function money2(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function signersOf(rd) { return (rd.signers || []).filter(function (s) { return s && s.name; }); }

/** job = { part: 'unit:OR' | 'money' | 'all' | 'doctor', format: 'pdf' | 'xlsx', group, hrCode, unitId } → { fileName, blob, pages } */
function buildDoc(rd, pr, job) {
  var official = !!rd.official, draft = !official, foot = printedLine(job.format === 'pdf' ? 'P' : 'X'), ref = LAST_PRINT.ref;
  var gkey = job.group || 'regular', name, pages;
  if (job.part === 'doctor') {
    var dg = (rd.doctor || []).filter(function (g) { return g.key === gkey; })[0];
    if (!dg) return Promise.reject(new Error('ไม่มีข้อมูลสรุปแพทย์ในกลุ่มนี้'));
    var units = dg.units.filter(function (u) { return !job.unitId || u.unitId === job.unitId; });
    if (!units.length) return Promise.reject(new Error('ไม่มีข้อมูลสรุปแพทย์'));
    name = (draft ? 'ร่าง_' : '') + 'สรุปแพทย์_ประจำเดือน' + fileMonthOf(dg, pr); pages = units.length;
    return (job.format === 'pdf' ? pdfDoctor(rd, dg, units, draft, foot) : xlsxDoctor(rd, dg, units, draft, foot)).then(function (b) { return { fileName: name + '.' + job.format, blob: b, pages: pages, ref: ref }; });
  }
  var unitId = job.part.indexOf('unit:') === 0 ? job.part.slice(5) : (job.unitId || '');
  var g = (rd.duty || []).filter(function (x) { return x.key === gkey; })[0];
  if (!g) return Promise.reject(new Error('ไม่มีข้อมูลในกลุ่มนี้'));
  var secs = g.sections.filter(function (s) { return (!unitId || s.unitId === unitId) && (!job.hrCode || s.hrCode === job.hrCode); });
  if (!secs.length) return Promise.reject(new Error('ไม่มีข้อมูลในกลุ่มนี้'));
  var showMoney = job.part === 'money';
  if (showMoney && !rd.money) return Promise.reject(new Error('ไม่มีสิทธิ์ดูค่าตอบแทน'));
  var m = fileMonthOf(g, pr), prefixes = [];
  secs.forEach(function (s) { if (prefixes.indexOf(s.filePrefix) < 0) prefixes.push(s.filePrefix); });
  var U = job.part.indexOf('unit:') === 0 ? unitOf(unitId) : null;
  if (U) name = (secs[0].pdfPrefix || U.pdfPrefix || unitId) + '_ตารางเวรประจำเดือน' + m;
  else if (job.format === 'xlsx' && showMoney && !job.hrCode) name = 'ตารางเวร_' + m;
  else name = prefixes.join('_') + '_ตารางเวรประจำเดือน' + m + (showMoney ? '_แสดงค่าตอบแทน' : '');
  if (job.hrCode) name += '_' + job.hrCode;
  if (draft) name = 'ร่าง_' + name;
  pages = secs.length;
  return (job.format === 'pdf' ? pdfDuty(rd, g, secs, showMoney, draft, foot) : xlsxDuty(rd, g, secs, showMoney, draft, foot)).then(function (b) { return { fileName: name + '.' + job.format, blob: b, pages: pages, ref: ref }; });
}

/* =================================================================== PDF */
var PDF_W = 842 - 36, PDF_H = 595 - 108;   // A4 แนวนอน (pt) หักขอบ 0.25" / 0.75"
/** เลือกขนาดตัวอักษรให้ทั้งตารางจบใน 1 หน้า */
function fitRows(n, headH, footH) {
  var avail = PDF_H - headH - footH, opts = [[8, 1.2], [8, .6], [7.5, .5], [7, .5], [7, .2], [6.5, .2], [6, 0], [5.5, 0], [5, 0], [4.5, 0], [4, 0]];
  for (var i = 0; i < opts.length; i++) { var rh = opts[i][0] * 1.32 + 2 * opts[i][1] + .8; if ((n + 3) * rh <= avail) return { fs: opts[i][0], pad: opts[i][1] }; }
  return { fs: 4, pad: 0 };
}
function pdfLayout(pad) { return { hLineWidth: function () { return .5; }, vLineWidth: function () { return .5; }, hLineColor: function () { return DOC_COL.LINE; }, vLineColor: function () { return DOC_COL.LINE; }, paddingLeft: function () { return 2; }, paddingRight: function () { return 2; }, paddingTop: function () { return pad; }, paddingBottom: function () { return pad; } }; }
function pdfHead(lines, draft, first) {
  var st = [{ text: lines[0], fontSize: 13, bold: true }, { text: lines[1], fontSize: 11, bold: true }, { text: lines[2], fontSize: 11, bold: true }];
  if (lines[3]) st.push({ text: lines[3], fontSize: 10, color: DOC_COL.RATE });
  if (draft) st.push({ text: 'ฉบับร่าง — รอบนี้ยังไม่ยืนยัน (ใช้ตรวจทานเท่านั้น)', fontSize: 8, bold: true, color: DOC_COL.DRAFT });
  return { stack: st, alignment: 'center', margin: [0, 0, 0, 5], pageBreak: first ? undefined : 'before' };
}
/** ข้อความรับรอง + ช่องลงนาม (ชิดขวา · ข้อความรับรองอยู่เหนือช่องลงนาม · ไม่มีบรรทัดวันที่) */
function pdfSign(rd, certify) {
  var S = signersOf(rd), cols = [{ width: '*', text: '' }];
  S.forEach(function (s, i) {
    var last = i === S.length - 1;
    cols.push({ width: 230, alignment: 'center', fontSize: 9.5, stack: [
      { text: last && certify ? certify : ' ', margin: [0, 0, 0, 14] },
      { text: 'ลงชื่อ ......................................................' }, { text: '( ' + s.name + ' )', margin: [0, 2, 0, 0] }, { text: s.title || '' }] });
  });
  return { columns: cols, columnGap: 14, margin: [0, 8, 0, 0], unbreakable: true };
}
function pdfFooter(foot) { return function (p, n) { return { columns: [{ text: foot, fontSize: 7, color: DOC_COL.FOOT, italics: true }, { text: 'Page ' + p + ' of ' + n, alignment: 'right', fontSize: 8, width: 90 }], margin: [18, 22, 18, 0] }; }; }
function pdfBlob(content, foot, title) {
  return new Promise(function (res, rej) {
    try {
      pdfMake.createPdf({ info: { title: title || 'SMC-Procedure', creator: 'SMC-Procedure', producer: 'SMC-Procedure' }, pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [18, 54, 18, 54], defaultStyle: { font: 'Sarabun', fontSize: 8 }, content: content, footer: pdfFooter(foot) }).getBlob(res);
    } catch (e) { rej(e); }
  });
}
/** หัวตาราง 2 แถว (วันที่ + ชื่อวัน) */
function dayHead(g, lead, tail) {
  var H = function (t) { return { text: t, rowSpan: 2, fillColor: DOC_COL.HEAD, color: '#fff', bold: true, alignment: 'center', noWrap: true }; };
  var r1 = lead.map(H), r2 = lead.map(function () { return {}; });
  g.days.forEach(function (d) {
    r1.push({ text: String(d.d), fillColor: d.we ? DOC_COL.HEAD_WE : DOC_COL.HEAD, color: '#fff', bold: true, alignment: 'center' });
    r2.push({ text: d.dow, fillColor: d.we ? DOC_COL.SUB_WE : DOC_COL.SUB, color: d.we ? DOC_COL.SUB_WE_INK : DOC_COL.SUB_INK, bold: true, alignment: 'center', noWrap: true });
  });
  tail.forEach(function (t) { r1.push(H(t)); r2.push({}); });
  return [r1, r2];
}
function pdfDuty(rd, g, secs, showMoney, draft, foot) {
  return needPdf().then(function () {
    var content = [], nd = g.days.length;
    secs.forEach(function (s, si) {
      var fit = fitRows(s.staff.length, draft ? 86 : 76, 92), dw = Math.max(9, Math.min(16, (PDF_W - (5 + nd + (showMoney ? 1 : 0)) * 4.6 - 22 - 50 - 125 - 75 - 30 - (showMoney ? 56 : 0)) / nd));
      var body = dayHead(g, ['ลำดับ', 'รหัสพนักงาน', 'รายชื่อเจ้าหน้าที่', 'ตำแหน่ง'], showMoney ? ['รวมเวร', 'ค่าตอบแทน (บาท)'] : ['รวมเวร']);
      body[0][2].alignment = 'left'; body[0][3].alignment = 'left';
      s.staff.forEach(function (st, i) {
        var r = [{ text: String(i + 1), alignment: 'center' }, { text: st.empCode || '-', alignment: 'center' }, { text: st.name || '' }, { text: st.position || '' }];
        g.days.forEach(function (d) { r.push({ text: st.days[d.d] ? String(st.days[d.d]) : '', alignment: 'center', fillColor: d.we ? DOC_COL.WE : null }); });
        r.push({ text: String(st.count), alignment: 'center', bold: true, fillColor: DOC_COL.CNT });
        if (showMoney) r.push({ text: money2(st.comp), alignment: 'center', bold: true, fillColor: DOC_COL.MONEY });
        body.push(r);
      });
      var tot = [{ text: '', fillColor: DOC_COL.TOT }, { text: '', fillColor: DOC_COL.TOT }, { text: 'รวมประจำวัน', bold: true, fillColor: DOC_COL.TOT }, { text: '', fillColor: DOC_COL.TOT }];
      g.days.forEach(function (d) { tot.push({ text: s.daily[d.d] ? String(s.daily[d.d]) : '', alignment: 'center', bold: true, fillColor: DOC_COL.TOT }); });
      tot.push({ text: String(s.count), alignment: 'center', bold: true, fillColor: DOC_COL.CNT });
      if (showMoney) tot.push({ text: money2(s.comp), alignment: 'center', bold: true, fillColor: DOC_COL.MONEY });
      body.push(tot);
      var widths = [22, 50, '*', 75].concat(Array(nd).fill(dw)).concat([30]).concat(showMoney ? [56] : []);
      content.push(pdfHead([rd.title + (s.unitTitle ? ' ' + s.unitTitle : ''), 'รหัสรายได้: ' + s.hrCode + ' — ' + s.hrName, g.monthLabel, 'อัตราค่าตอบแทน: ' + (+s.rate || 0).toLocaleString('en-US') + ' บาท/ราย'], draft, si === 0));
      content.push({ table: { headerRows: 2, widths: widths, body: body, dontBreakRows: true }, layout: pdfLayout(fit.pad), fontSize: fit.fs });
      content.push(pdfSign(rd, rd.certify));
    });
    return pdfBlob(content, foot, 'ตารางการปฏิบัติงาน ' + g.monthLabel);
  });
}
function pdfDoctor(rd, g, units, draft, foot) {
  return needPdf().then(function () {
    var content = [], nd = g.days.length, clinic = (S.boot && S.boot.settings && S.boot.settings.clinicName) || 'คลินิกพิเศษเฉพาะทางนอกเวลา';
    units.forEach(function (u, ui) {
      var fit = fitRows(u.doctors.length + Math.ceil(u.hsList.length * .9), 70, 92), dw = Math.max(9, Math.min(16, (PDF_W - (4 + nd) * 4.6 - 22 - 150 - 110 - 30) / nd));
      var body = dayHead(g, ['ลำดับ', 'ชื่อแพทย์', 'สังกัด'], ['รวม']); body[0][1].alignment = 'left'; body[0][2].alignment = 'left';
      u.doctors.forEach(function (o, i) {
        var r = [{ text: String(i + 1), alignment: 'center' }, { text: o.name || '' }, { text: o.division || '' }];
        g.days.forEach(function (d) { r.push({ text: o.days[d.d] ? String(o.days[d.d]) : '', alignment: 'center', fillColor: d.we ? DOC_COL.WE : null }); });
        r.push({ text: String(o.total), alignment: 'center', bold: true, fillColor: DOC_COL.CNT }); body.push(r);
      });
      var tot = [{ text: '', fillColor: DOC_COL.TOT }, { text: 'รวมประจำวัน', bold: true, fillColor: DOC_COL.TOT }, { text: '', fillColor: DOC_COL.TOT }];
      g.days.forEach(function (d) { tot.push({ text: u.daily[d.d] ? String(u.daily[d.d]) : '', alignment: 'center', bold: true, fillColor: DOC_COL.TOT }); });
      tot.push({ text: String(u.total), alignment: 'center', bold: true, fillColor: DOC_COL.CNT }); body.push(tot);
      content.push(pdfHead(['สรุปจำนวนหัตถการรายแพทย์ ' + clinic + ' ' + u.unitTitle, g.monthLabel, 'รวม ' + u.total + ' ครั้ง', ''], draft, ui === 0));
      content.push({ table: { headerRows: 2, widths: [22, '*', 110].concat(Array(nd).fill(dw)).concat([30]), body: body, dontBreakRows: true }, layout: pdfLayout(fit.pad), fontSize: fit.fs });
      var hs = [[{ text: 'หัตถการ (รหัส)', bold: true, color: '#fff', fillColor: DOC_COL.HEAD }, { text: 'จำนวน', bold: true, color: '#fff', fillColor: DOC_COL.HEAD, alignment: 'center' }]].concat(u.hsList.map(function (h) { return [{ text: (h.name ? h.name + ' (' + h.hsCode + ')' : h.hsCode) }, { text: String(h.n), alignment: 'center' }]; }));
      content.push({ table: { widths: [330, 50], body: hs }, layout: pdfLayout(fit.pad), fontSize: fit.fs, margin: [0, 8, 0, 0] });
    });
    return pdfBlob(content, foot, 'สรุปแพทย์ ' + g.monthLabel);
  });
}

/* =================================================================== Excel (ExcelJS · ใส่สี/เส้น/รวมเซลล์/ตั้งหน้ากระดาษครบ) */
function xFill(c) { return { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c.replace('#', '') } }; }
var X_BORDER = { top: { style: 'thin', color: { argb: 'FF000000' } }, left: { style: 'thin', color: { argb: 'FF000000' } }, bottom: { style: 'thin', color: { argb: 'FF000000' } }, right: { style: 'thin', color: { argb: 'FF000000' } } };
function xSheet(wb, name) {
  var n = String(name).replace(/[\[\]\*\?\/\\:]/g, '-').slice(0, 31), b = n, i = 2; while (wb.getWorksheet(n)) n = (b.slice(0, 27) + ' (' + (i++) + ')');
  return wb.addWorksheet(n, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true, margins: { left: .25, right: .25, top: .75, bottom: .75, header: .3, footer: .3 } }, headerFooter: { oddFooter: '&CPage &P of &N' } });
}
function xHead(ws, cols, lines, draft) {
  var sizes = [14, 12, 12, 11];
  lines.forEach(function (t, i) { ws.mergeCells(i + 1, 1, i + 1, cols); var c = ws.getCell(i + 1, 1); c.value = t; c.font = { name: 'Tahoma', size: sizes[i], bold: i < 3, color: { argb: i === 3 ? 'FF1D4ED8' : 'FF000000' } }; c.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(i + 1).height = [26, 20, 20, 19][i]; });
  ws.mergeCells(5, 1, 5, cols);
  if (draft) { var d = ws.getCell(5, 1); d.value = 'ฉบับร่าง — รอบนี้ยังไม่ยืนยัน (ใช้ตรวจทานเท่านั้น)'; d.font = { name: 'Tahoma', size: 9, bold: true, color: { argb: 'FFC81E1E' } }; d.alignment = { horizontal: 'center' }; }
  ws.getRow(5).height = draft ? 16 : 8;
}
/** เขียนตาราง (หัว 2 แถว + ข้อมูล + แถวรวม) · spec: lead (คอลัมน์หน้า), leftCols (ชิดซ้าย), tail, rows [[...]], tot */
function xTable(ws, r0, g, lead, tail, rows, tot, leftCols, moneyCol) {
  var nd = g.days.length, C0 = lead.length, cols = C0 + nd + tail.length;
  var h1 = lead.slice(), h2 = lead.map(function () { return ''; });
  g.days.forEach(function (d) { h1.push(d.d); h2.push(d.dow); }); tail.forEach(function (t) { h1.push(t); h2.push(''); });
  var all = [h1, h2].concat(rows).concat([tot]);
  all.forEach(function (row, i) {
    var R = ws.getRow(r0 + i); R.height = 16;
    row.forEach(function (v, j) {
      var c = R.getCell(j + 1), di = j - C0, we = di >= 0 && di < nd && g.days[di].we, isTot = i === all.length - 1, isHead = i < 2, cnt = j >= C0 + nd;
      c.value = v === '' ? null : v; c.border = X_BORDER; c.font = { name: 'Tahoma', size: 10, bold: isHead || isTot || cnt, color: { argb: 'FF000000' } };
      c.alignment = { horizontal: (!isHead && !isTot && leftCols.indexOf(j) >= 0) ? 'left' : 'center', vertical: 'middle' };
      if (isHead) {
        if (i === 0) { c.fill = xFill(we ? DOC_COL.HEAD_WE : DOC_COL.HEAD); c.font.color = { argb: 'FFFFFFFF' }; }
        else if (di >= 0 && di < nd) { c.fill = xFill(we ? DOC_COL.SUB_WE : DOC_COL.SUB); c.font.color = { argb: 'FF' + (we ? DOC_COL.SUB_WE_INK : DOC_COL.SUB_INK).slice(1) }; }
        else { c.fill = xFill(DOC_COL.HEAD); c.font.color = { argb: 'FFFFFFFF' }; }
        if (j >= C0 + nd || j < C0) c.alignment.wrapText = true;
      } else if (cnt) c.fill = xFill(moneyCol && j === cols - 1 ? DOC_COL.MONEY : DOC_COL.CNT);
      else if (isTot) c.fill = xFill(DOC_COL.TOT);
      else if (we) c.fill = xFill(DOC_COL.WE);
      if (moneyCol && j === cols - 1 && !isHead) c.numFmt = '#,##0.00';
    });
  });
  for (var j = 1; j <= C0; j++) ws.mergeCells(r0, j, r0 + 1, j);
  for (var k = C0 + nd + 1; k <= cols; k++) ws.mergeCells(r0, k, r0 + 1, k);
  return { last: r0 + all.length - 1, cols: cols, C0: C0, nd: nd };
}
/** ข้อความรับรอง + ช่องลงนาม (ขวา · ไม่มีวันที่) + บรรทัดผู้จัดพิมพ์ */
function xFoot(ws, rd, t, certify, foot) {
  var S = signersOf(rd), w = Math.min(11, Math.max(8, Math.round(t.nd * .36))), dc = t.C0 + 1;
  var starts = S.length === 1 ? [dc + Math.max(0, t.nd - w - 3)] : [dc + 1, dc + Math.max(w + 2, t.nd - w - 3)];
  var r = t.last + 2;
  var put = function (row, c0, v, opt) { ws.mergeCells(row, c0, row, c0 + w - 1); var c = ws.getCell(row, c0); c.value = v; c.font = Object.assign({ name: 'Tahoma', size: 10 }, opt || {}); c.alignment = { horizontal: 'center' }; };
  if (certify) put(r, starts[starts.length - 1], certify);
  S.forEach(function (s, i) { put(r + 2, starts[i], 'ลงชื่อ ......................................................'); put(r + 3, starts[i], '( ' + s.name + ' )'); put(r + 4, starts[i], s.title || ''); });
  var fr = r + 6; ws.mergeCells(fr, 1, fr, Math.max(4, t.cols - 2)); var f = ws.getCell(fr, 1); f.value = foot; f.font = { name: 'Tahoma', size: 8, italic: true, color: { argb: 'FF6B7280' } };
}
function xlsxDuty(rd, g, secs, showMoney, draft, foot) {
  return needXlsx().then(function () {
    var wb = new ExcelJS.Workbook(); wb.creator = 'SMC-Procedure';
    secs.forEach(function (s) {
      var ws = xSheet(wb, s.filePrefix + '_' + s.hrCode), nd = g.days.length, cols = 4 + nd + 1 + (showMoney ? 1 : 0);
      xHead(ws, cols, [rd.title + (s.unitTitle ? ' ' + s.unitTitle : ''), 'รหัสรายได้: ' + s.hrCode + ' — ' + s.hrName, g.monthLabel, 'อัตราค่าตอบแทน: ' + (+s.rate || 0).toLocaleString('en-US') + ' บาท/ราย'], draft);
      var rows = s.staff.map(function (st, i) { var r = [i + 1, st.empCode && /^\d+$/.test(st.empCode) ? +st.empCode : (st.empCode || '-'), st.name || '', st.position || '']; g.days.forEach(function (d) { r.push(st.days[d.d] || ''); }); r.push(st.count); if (showMoney) r.push(+st.comp || 0); return r; });
      var tot = ['', '', 'รวมประจำวัน', '']; g.days.forEach(function (d) { tot.push(s.daily[d.d] || ''); }); tot.push(s.count); if (showMoney) tot.push(+s.comp || 0);
      var t = xTable(ws, 6, g, ['ลำดับ', 'รหัสพนักงาน', 'รายชื่อเจ้าหน้าที่', 'ตำแหน่ง'], showMoney ? ['รวมเวร', 'ค่าตอบแทน (บาท)'] : ['รวมเวร'], rows, tot, [2, 3], showMoney);
      ws.getColumn(1).width = 6.4; ws.getColumn(2).width = 13; ws.getColumn(3).width = 26; ws.getColumn(4).width = 22;
      for (var d = 0; d < nd; d++) ws.getColumn(5 + d).width = 4.3; ws.getColumn(5 + nd).width = 8.9; if (showMoney) ws.getColumn(6 + nd).width = 17;
      xFoot(ws, rd, t, rd.certify, foot);
    });
    return wb.xlsx.writeBuffer().then(function (buf) { return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); });
  });
}
function xlsxDoctor(rd, g, units, draft, foot) {
  return needXlsx().then(function () {
    var wb = new ExcelJS.Workbook(), clinic = (S.boot && S.boot.settings && S.boot.settings.clinicName) || 'คลินิกพิเศษเฉพาะทางนอกเวลา';
    units.forEach(function (u) {
      var ws = xSheet(wb, 'แพทย์_' + u.unitId), nd = g.days.length, cols = 3 + nd + 1;
      xHead(ws, cols, ['สรุปจำนวนหัตถการรายแพทย์ ' + clinic + ' ' + u.unitTitle, g.monthLabel, 'รวม ' + u.total + ' ครั้ง', ''], draft);
      var rows = u.doctors.map(function (o, i) { var r = [i + 1, o.name || '', o.division || '']; g.days.forEach(function (d) { r.push(o.days[d.d] || ''); }); r.push(o.total); return r; });
      var tot = ['', 'รวมประจำวัน', '']; g.days.forEach(function (d) { tot.push(u.daily[d.d] || ''); }); tot.push(u.total);
      var t = xTable(ws, 6, g, ['ลำดับ', 'ชื่อแพทย์', 'สังกัด'], ['รวม'], rows, tot, [1, 2], false);
      ws.getColumn(1).width = 6.4; ws.getColumn(2).width = 30; ws.getColumn(3).width = 24; for (var d = 0; d < nd; d++) ws.getColumn(4 + d).width = 4.3; ws.getColumn(4 + nd).width = 8;
      var r = t.last + 2;
      [['หัตถการ (รหัส)', 'จำนวน']].concat(u.hsList.map(function (h) { return [h.name ? h.name + ' (' + h.hsCode + ')' : h.hsCode, h.n]; })).forEach(function (x, i) {
        ws.mergeCells(r + i, 2, r + i, 3); ws.mergeCells(r + i, 4, r + i, 5);
        var a = ws.getCell(r + i, 2), b = ws.getCell(r + i, 4); a.value = x[0]; b.value = x[1];
        [a, b, ws.getCell(r + i, 3), ws.getCell(r + i, 5)].forEach(function (c) { c.border = X_BORDER; c.font = { name: 'Tahoma', size: 10, bold: i === 0, color: { argb: i === 0 ? 'FFFFFFFF' : 'FF000000' } }; if (i === 0) c.fill = xFill(DOC_COL.HEAD); });
        a.alignment = { horizontal: 'left' }; b.alignment = { horizontal: 'center' };
      });
      t.last = r + u.hsList.length; xFoot(ws, rd, t, '', foot);
    });
    return wb.xlsx.writeBuffer().then(function (buf) { return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); });
  });
}
