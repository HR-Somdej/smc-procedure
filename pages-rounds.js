/* SMC-Procedure — pages-rounds.js : รอบเดือน (ส่งตรวจ → ยืนยัน → ส่ง HR → ล็อก) · ตกเบิก · ชุดไฟล์ส่ง HR */
'use strict';
var STEP_TXT = { OPEN: ['เปิดบันทึก', 'หน่วยงานบันทึกเคส'], SUBMITTED: ['ส่งตรวจ', 'ผู้บันทึกพิมพ์ใบตรวจร่าง'], CONFIRMED: ['ยืนยันผล', 'ผู้บริหารคลินิก'], SENT: ['ส่ง HR', 'ส่งชุดไฟล์ให้ HR'], LOCKED: ['ล็อกผล', 'HR ปิดรอบ'] };
PAGES.rounds = function (args) {
  var pr = args && /^\d{4}-\d{2}$/.test(args[0]) ? args[0] : '';
  var pg = shell('รอบเดือน / ส่ง HR', 'ส่งตรวจ → ยืนยัน → ส่ง HR → ล็อก · เคสที่บันทึกหลังส่ง HR จะเป็น "ตกเบิก" ในรอบถัดไปอัตโนมัติ');
  pg.innerHTML = '<div class="grid" style="grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:16px" id="rd-wrap"><div id="rd-list">' + loadingHtml() + '</div><div id="rd-det"></div></div>';
  if (innerWidth < 900) $('#rd-wrap').style.gridTemplateColumns = 'minmax(0,1fr)';
  cached('rounds', function () { return api('listRounds'); }, function (list) {
    if (!pr) { var open = list.filter(function (r) { return r.status !== 'LOCKED' && r.cases; }); pr = (open[open.length - 1] || list[0] || {}).payRound || thisYm(); }
    $('#rd-list').innerHTML = '<div class="tbl compact"><table style="min-width:0"><tbody>' + list.map(function (r) {
      return '<tr class="click' + (r.payRound === pr ? ' on' : '') + '" data-pr="' + r.payRound + '" style="' + (r.payRound === pr ? 'background:var(--primary-soft)' : '') + '"><td><b>' + esc(r.label) + '</b><div class="tiny muted">' + nf(r.cases) + ' เคส' + (r.late ? ' · ตกเบิก ' + r.late : '') + (money() && r.comp ? ' · ' + baht(r.comp) + ' บาท' : '') + (r.archived ? ' · ในคลัง' : '') + '</div></td><td class="r">' + stChip(r.status) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    $$('#rd-list tr[data-pr]').forEach(function (tr) { tr.onclick = function () { location.hash = '#/rounds/' + tr.dataset.pr; }; });
    loadRound(pr);
  }).catch(function (e) { $('#rd-list').innerHTML = emptyHtml(e.message, 'alert'); });
};
function loadRound(pr) {
  var box = $('#rd-det'); if (!box) return;
  box.innerHTML = loadingHtml('กำลังเปิดรอบ ' + thYm(pr) + '…');
  api('getRound', { payRound: pr }).then(function (r) { drawRound(r); }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}
function drawRound(r) {
  var box = $('#rd-det'), si = RST_ORDER.indexOf(r.status);
  var when = { SUBMITTED: r.submittedAt, CONFIRMED: r.confirmedAt, SENT: r.sentAt, LOCKED: r.lockedAt };
  var acts = r.actions.map(function (a) { var cls = a.key === 'confirm' || a.key === 'sendHr' || a.key === 'submit' ? 'primary' : a.key === 'lock' ? 'green' : a.key === 'reopen' || a.key === 'unconfirm' ? 'danger' : ''; return '<button class="btn ' + cls + '" data-act="' + a.key + '"' + (r.blocking && /submit|confirm|sendHr/.test(a.key) ? ' disabled title="มีเคสที่ต้องแก้ก่อน"' : '') + '>' + esc(a.th) + '</button>'; }).join('');
  var unitsRow = function (g) { return Object.keys(g.units).sort(function (a, b) { return M().units.map(function (u) { return u.unitId; }).indexOf(a) - M().units.map(function (u) { return u.unitId; }).indexOf(b); }).map(function (u) { return '<span class="row nw" style="gap:6px">' + uchip(u) + '<b class="num">' + nf(g.units[u].cases) + '</b>' + (money() ? '<span class="muted small">· ' + baht(g.units[u].comp) + '</span>' : '') + '</span>'; }).join(''); };
  box.innerHTML = '<div class="card"><div class="row between"><div><h2 style="font-size:20px">รอบจ่าย ' + esc(r.label) + '</h2><div class="small muted">' + nf(r.total) + ' เคส · ' + r.groups.length + ' กลุ่ม' + (r.groups.some(function (g) { return g.late; }) ? ' (มีตกเบิก)' : '') + '</div></div>' + stChip(r.status) + '</div>' +
    '<div class="steps2 mt16">' + RST_ORDER.map(function (s, i) { return '<div class="st ' + (i < si || (i === si && s === 'LOCKED') ? 'done' : i === si ? 'cur' : '') + '"><b>' + (i + 1) + '. ' + STEP_TXT[s][0] + '</b>' + (when[s] ? thDate(when[s], true) : STEP_TXT[s][1]) + '</div>'; }).join('') + '</div>' +
    (r.blocking ? '<div class="note err mt12">' + ic('alert') + '<div>มี <b>' + r.blocking + '</b> เคสที่ต้องแก้ก่อนส่งตรวจ/ยืนยัน (ดูด้านล่าง)</div></div>' : '') +
    '<div class="row mt16">' + acts + '<span class="grow"></span><a class="btn" href="#/reports/' + r.payRound + '">' + ic('print') + ' ' + (si < 2 ? 'ใบตรวจร่าง' : 'ดู/พิมพ์รายงาน') + '</a>' + (isRecorder() ? '<button class="btn" id="rd-hrmi">' + ic('download') + ' ไฟล์ HRMi</button>' : '') + (isClinic() ? '<button class="btn primary" id="rd-zip">' + ic('zip') + ' ชุดส่ง HR (zip)</button>' : '') + '</div>' +
    (si < 2 ? '<p class="tiny muted mt8">' + ic('info') + ' ก่อนยืนยัน ไฟล์ทุกไฟล์จะมีคำว่า "ร่าง" · หลังยืนยันจึงเป็นไฟล์ทางการ</p>' : '') + '</div>' +
    '<div class="grid g2 mt16">' + r.groups.map(function (g) { return '<div class="card"><h3>' + (g.late ? '<span class="chip late">ตกเบิก</span> ' : '') + esc(g.label) + '<span class="sub">' + nf(g.cases) + ' เคส' + (money() ? ' · ' + baht(g.comp) + ' บาท' : '') + '</span></h3><div class="row">' + unitsRow(g) + '</div><a class="small" href="#/cases/' + r.payRound + '">ดูรายการเคส →</a></div>'; }).join('') + '</div>' +
    (r.issues.length ? '<div class="card mt16"><h3>' + ic('flag') + ' ข้อสังเกต / ต้องแก้ก่อนส่ง <span class="sub">' + r.issues.length + ' เคส</span></h3><div class="tbl compact"><table><tbody>' + r.issues.map(function (i) { return '<tr class="click' + (i.block ? ' flagrow' : '') + '" data-id="' + esc(i.caseId) + '"><td>' + thDate(i.caseDate) + '</td><td>' + uchip(i.unitId) + '</td><td>' + esc(i.hsCode) + '</td><td>HN ' + esc(i.hn) + '</td><td>' + flagChips(i.flags) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
    '<div class="card mt16"><h3>' + ic('report') + ' สรุปตามรหัสรายได้ <span class="sub">เรียงหน่วย → เลขรหัส</span></h3><div class="tbl compact"><table><thead><tr><th>หน่วย</th><th class="l">รหัส</th><th class="l">ชื่อรหัส</th><th>คน</th><th>ครั้ง</th>' + (money() ? '<th>บาท</th>' : '') + '</tr></thead><tbody>' +
    r.codes.map(function (c) { return '<tr><td>' + uchip(c.unitId) + '</td><td><b>' + esc(c.hrCode) + '</b></td><td class="small">' + esc(c.name) + '</td><td class="num">' + c.persons + '</td><td class="num">' + c.count + '</td>' + (money() ? '<td class="num r">' + baht(c.amount) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div></div>' +
    (r.history.length ? '<div class="card mt16"><h3>' + ic('history') + ' ประวัติรอบ</h3>' + r.history.map(function (h) { return '<div class="sumrow small"><span>' + thDate(h.ts, true) + ' · ' + esc(h.actorName || h.actor) + '</span><span><b>' + esc(h.action.replace('ROUND_', '')) + '</b>' + (h.reason ? ' · ' + esc(h.reason) : '') + '</span></div>'; }).join('') + '</div>' : '');
  $$('[data-act]', box).forEach(function (b) { b.onclick = function () { roundAct(r, b.dataset.act, b); }; });
  $$('tr[data-id]', box).forEach(function (tr) { tr.onclick = function () { openCase(tr.dataset.id); }; });
  var z = $('#rd-zip'); if (z) { z.onclick = function () { exportRoundZip(r.payRound); }; if (window.prefetchDocLibs) prefetchDocLibs(); }
  var h = $('#rd-hrmi'); if (h) h.onclick = function () { exportHrmiOnly(r.payRound); };
}
function roundAct(r, act, btn) {
  var a = r.actions.filter(function (x) { return x.key === act; })[0];
  var msg = { submit: 'ส่งรอบ ' + r.label + ' ให้ผู้บริหารคลินิกตรวจ? (พิมพ์ใบตรวจร่างแนบได้จากปุ่ม "ใบตรวจร่าง")', unsubmit: 'ถอนการส่งตรวจ เพื่อกลับไปแก้ไข?', confirm: 'ยืนยันผลรอบ ' + r.label + '? หลังยืนยัน บุคลากรจะเห็นยอดเงินของตนเอง และไฟล์จะเป็นฉบับทางการ', unconfirm: 'ยกเลิกการยืนยันเพื่อแก้ไขเคส?', sendHr: 'บันทึกว่าส่งชุดไฟล์ให้ HR แล้ว? หลังจากนี้เคสใหม่ของเดือนนี้จะเป็น "ตกเบิก" ในรอบถัดไป', lock: 'ล็อกผลรอบนี้? (แก้ได้เฉพาะแอดมิน พร้อมเหตุผล)' }[act];
  var run = function (reason) { busy(btn, true); api('roundAction', { payRound: r.payRound, act: act, reason: reason || '' }).then(function (d) { S.cache = {}; toast(a.th + ' เรียบร้อย', 'ok'); refreshBoot(); drawRound(d); if ($('#rd-list')) PAGES.rounds([r.payRound]); }).catch(function (e) { busy(btn, false); errToast(e); }); };
  if (a.reason) promptBox(a.th, 'เหตุผล').then(function (v) { if (v) run(v); });
  else confirmBox(a.th, msg || a.th, a.th, act === 'unconfirm' ? 'danger' : 'primary').then(function (y) { if (y) run(); });
}
