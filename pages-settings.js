/* SMC-Procedure — pages-settings.js : ทะเบียน (หน่วย/หัตถการ/รหัสรายได้/Mapping/สิทธิ/Ward) · ผู้ใช้และสิทธิ์ · บุคลากรประจำหน่วย · ตั้งค่า · ย้ายข้อมูล/บำรุงรักษา · ประวัติ */
'use strict';
var ROLE_TH = { ADMIN: 'แอดมิน / HR', CLINIC: 'ผู้บริหารคลินิก', UNIT: 'ผู้บันทึกหน่วยงาน', EXEC: 'ผู้บริหาร' };
PAGES.settings = function (args) {
  var tabs = (isAdmin() ? [['general', 'ตั้งค่าทั่วไป'], ['users', 'ผู้ใช้ & สิทธิ์']] : []).concat([['people', 'รายชื่อแพทย์ & เจ้าหน้าที่'], ['staff', 'บุคลากรประจำหน่วย'], ['mapping', 'Mapping ทีม'], ['codes', 'รหัสรายได้'], ['procs', 'หัตถการ'], ['lists', 'หน่วย / สิทธิ / Ward']]).concat(isAdmin() ? [['tools', 'ย้ายข้อมูล & บำรุงรักษา']] : []);
  var tab = (args && args[0]) || tabs[0][0];
  var pg = shell(isAdmin() ? 'ตั้งค่า / ทะเบียน' : 'ทะเบียน / บุคลากรประจำหน่วย', isAdmin() ? 'ทุกการแก้ไขถูกบันทึกในประวัติการใช้งาน' : 'ดูทะเบียนได้ · แก้บุคลากรประจำหน่วยได้ · ทะเบียนอื่นแก้โดยแอดมิน');
  pg.innerHTML = '<div class="tabs">' + tabs.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="st-b">' + loadingHtml() + '</div>';
  $$('.tabs button').forEach(function (b) { b.onclick = function () { location.hash = '#/settings/' + b.dataset.t; }; });
  ({ general: stGeneral, users: stUsers, people: stPeople, staff: stStaff, mapping: stMapping, codes: stCodes, procs: stProcs, lists: stLists, tools: stTools }[tab] || stStaff)($('#st-b'));
};
function getMastersFull() { return api('getMasters'); }
function afterMasters(d) { if (d && d.lite) S.boot.masters = d.lite; S.cache = {}; }

/* ---------- ตั้งค่าทั่วไป */
function stGeneral(box) {
  api('getSettings').then(function (d) {
    var s = d.settings, f = function (k, label, help, type) { return '<div class="field"><label class="f">' + label + '</label>' + (type === 'area' ? '<textarea class="inp" data-k="' + k + '">' + esc(s[k]) + '</textarea>' : type === 'bool' ? '<label class="switch"><input type="checkbox" data-k="' + k + '"' + (s[k] === 'TRUE' ? ' checked' : '') + '> เปิด</label>' : '<input class="inp" data-k="' + k + '" value="' + esc(s[k]) + '">') + (help ? '<div class="help">' + help + '</div>' : '') + '</div>'; };
    box.innerHTML = '<div class="grid g2"><div class="card"><h3>' + ic('report') + ' รายงาน & ผู้ลงนาม</h3>' + f('reportTitle', 'หัวรายงาน', 'ต่อท้ายด้วยชื่อหน่วยอัตโนมัติ') + f('certifyText', 'ข้อความรับรอง', '', 'area') +
      f('signer1Name', 'ผู้ลงนาม (ผู้รับรอง)') + f('signer1Title', 'ตำแหน่ง') + f('signer2On', 'ผู้ลงนามคนที่ 2 (ผู้ตรวจสอบ)', 'เปิดเมื่อต้องการ 2 ลายเซ็น', 'bool') + f('signer2Name', 'ชื่อผู้ลงนามคนที่ 2') + f('signer2Title', 'ตำแหน่ง') + '</div>' +
      '<div class="card"><h3>' + ic('round') + ' รอบเดือน & ระบบ</h3>' + f('cutoffDay', 'วันตัดรอบ (วันที่ของเดือนถัดไป)', 'เลยวันนี้แล้วยังไม่ส่งตรวจ ระบบแจ้งเตือน แต่ยังบันทึกได้') + f('keepMonths', 'เก็บรอบที่ล็อกไว้ในชีทหลัก (เดือน)', 'เก่ากว่านี้ย้ายไปคลังรายปีงบทุกคืน · แดชบอร์ดไม่เปลี่ยน') + f('archiveFolderId', 'โฟลเดอร์คลังข้อมูล (Drive folder ID)', 'ว่าง = My Drive') +
      f('doctorRule', 'ตำแหน่งที่ถือเป็นแพทย์ (Regex)', 'ค่าเริ่มต้น: ขึ้นต้น "แพทย์/นายแพทย์/แพทย์หญิง" ไม่รวมแพทย์แผนไทย') + f('apiPatPath', 'SmartAPI pat-info path') + f('clinicName', 'ชื่อคลินิก') + f('announcement', 'ประกาศหน้าเข้าสู่ระบบ', '', 'area') + f('maintenance', 'ปิดปรับปรุง (เข้าได้เฉพาะแอดมิน)', '', 'bool') + '</div>' +
      '<div class="card"><h3>' + ic('db') + ' แหล่งข้อมูลเดิม</h3>' + f('oldDbId', 'ชีทระบบเดิม (v3.2.3)') + f('legacyOrId', 'ชีทก่อนระบบ OR') + f('legacyScopeId', 'ชีทก่อนระบบ Scope') + f('legacyCathId', 'ชีทก่อนระบบ Cath') + '</div>' +
      '<div class="card"><h3>' + ic('link') + ' การเชื่อมต่อ</h3>' + Object.keys(d.linked).map(function (k) { return '<div class="sumrow"><span>' + k + '</span>' + (d.linked[k] ? '<span class="chip CONFIRMED">ตั้งแล้ว</span>' : '<span class="chip flag">ยังไม่ตั้ง</span>') + '</div>'; }).join('') + '<div class="sumrow"><span>ฐานข้อมูล</span><a href="' + esc(d.db) + '" target="_blank" rel="noopener">เปิดชีท</a></div><div class="sumrow"><span>รุ่นหลังบ้าน</span><b>' + esc(d.build) + '</b></div></div></div>' +
      '<div class="row mt16"><button class="btn primary" id="st-save">' + ic('check') + ' บันทึกการตั้งค่า</button></div>';
    $('#st-save').onclick = function () {
      var o = {}; $$('[data-k]', box).forEach(function (el) { o[el.dataset.k] = el.type === 'checkbox' ? (el.checked ? 'TRUE' : 'FALSE') : el.value; });
      busy(this, true); var b = this; api('saveSettings', { settings: o }).then(function () { busy(b, false); toast('บันทึกแล้ว', 'ok'); refreshBoot(); }).catch(function (e) { busy(b, false); errToast(e); });
    };
  }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}

/* ---------- ผู้ใช้ & สิทธิ์ */
function stUsers(box) {
  api('listUsers').then(function (list) {
    box.innerHTML = '<div class="note info mb12">' + ic('info') + '<div class="small"><b>ผู้บันทึกหน่วยงาน</b> บันทึกได้เฉพาะหน่วยของตน · <b>ผู้บริหารคลินิก</b> บันทึกทุกหน่วย ยืนยันรอบ และออกชุดส่ง HR · <b>ผู้บริหาร</b> ดูแดชบอร์ดและค่าตอบแทน · <b>แอดมิน/HR</b> ล็อกผลและแก้หลังส่ง HR · บุคลากรทุกคนเห็น "เคสของฉัน" โดยไม่ต้องเพิ่มที่นี่</div></div>' +
      '<div class="row mb12"><button class="btn primary" id="u-add">' + ic('plus') + ' เพิ่มผู้ใช้</button></div><div class="tbl compact"><table><thead><tr><th class="l">รหัส / ชื่อ</th><th>บทบาท</th><th>หน่วย</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
      list.map(function (u) { return '<tr><td class="l"><b>' + esc(u.empCode) + '</b> ' + esc(u.personName || u.name) + '<div class="tiny muted">' + esc(u.position || u.note || '') + '</div></td><td>' + esc(ROLE_TH[u.role] || u.role) + '</td><td>' + String(u.units || '').split(',').filter(String).map(uchip).join(' ') + '</td><td>' + (u.active === 'FALSE' ? '<span class="chip gray">ปิด</span>' : '<span class="chip CONFIRMED">ใช้งาน</span>') + '</td><td class="r">' + (u.fixed ? '<span class="tiny muted">ผู้ดูแลหลัก</span>' : '<button class="btn sm" data-e="' + esc(u.empCode) + '">' + ic('edit') + '</button> <button class="btn sm danger" data-d="' + esc(u.empCode) + '">' + ic('trash') + '</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    $('#u-add').onclick = function () { userForm({}); };
    $$('[data-e]', box).forEach(function (b) { b.onclick = function () { userForm(list.filter(function (u) { return u.empCode === b.dataset.e; })[0]); }; });
    $$('[data-d]', box).forEach(function (b) { b.onclick = function () { confirmBox('ลบผู้ใช้', 'ลบสิทธิ์ของ ' + esc(b.dataset.d) + '? (ยังเข้าดูเคสของตนเองได้)', 'ลบ', 'danger').then(function (y) { if (y) api('deleteUser', { empCode: b.dataset.d }).then(function () { stUsers(box); }).catch(errToast); }); }; });
  }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}
function userForm(u) {
  var units = String(u.units || '').split(',');
  modal({ title: u.empCode ? 'แก้ไขผู้ใช้ ' + esc(u.empCode) : 'เพิ่มผู้ใช้', body: '<div class="field"><label class="f">บุคลากร</label>' + (u.empCode ? '<input class="inp" value="' + esc(u.empCode + ' ' + (u.personName || u.name || '')) + '" disabled>' : '<div id="uf-pk"></div><div id="uf-who" class="small mt8"></div>') + '</div>' +
    '<div class="field"><label class="f">บทบาท</label><select class="inp" id="uf-role">' + Object.keys(ROLE_TH).map(function (r) { return '<option value="' + r + '"' + (r === (u.role || 'UNIT') ? ' selected' : '') + '>' + ROLE_TH[r] + '</option>'; }).join('') + '</select></div>' +
    '<div class="field" id="uf-uf"><label class="f">หน่วยที่บันทึกได้</label><div class="row">' + M().units.map(function (x) { return '<label class="switch small"><input type="checkbox" value="' + esc(x.unitId) + '"' + (units.indexOf(x.unitId) >= 0 ? ' checked' : '') + '> ' + esc(x.name) + '</label>'; }).join('') + '</div></div>' +
    '<div class="field"><label class="switch"><input type="checkbox" id="uf-act"' + (u.active === 'FALSE' ? '' : ' checked') + '> ใช้งาน</label></div><div class="field"><label class="f">หมายเหตุ</label><input class="inp" id="uf-note" value="' + esc(u.note || '') + '"></div>',
    onOpen: function (el) {
      var emp = u.empCode || '';
      if (!u.empCode) picker($('#uf-pk', el), { onPick: function (p) { emp = p.empCode; $('#uf-who', el).innerHTML = '✓ ' + esc(p.empCode + ' ' + p.name + ' · ' + (p.position || '')); } });
      var tg = function () { $('#uf-uf', el).style.display = $('#uf-role', el).value === 'UNIT' ? '' : 'none'; }; $('#uf-role', el).onchange = tg; tg();
      el._emp = function () { return emp; };
    },
    buttons: [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'primary', onClick: function (close, el) {
      var role = $('#uf-role', el).value;
      return api('saveUser', { empCode: el._emp(), role: role, units: role === 'UNIT' ? $$('#uf-uf input:checked', el).map(function (i) { return i.value; }) : [], active: $('#uf-act', el).checked, note: $('#uf-note', el).value }).then(function () { toast('บันทึกแล้ว', 'ok'); stUsers($('#st-b')); });
    } }] });
}

/* ---------- บุคลากรประจำหน่วย (แสดงเป็นปุ่มเลือกเร็วตอนบันทึก) */
function stStaff(box) {
  api('listStaffUnits').then(function (list) {
    var units = M().units, rows = list.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'th'); });
    box.innerHTML = '<div class="note info mb12">' + ic('info') + '<div class="small">บุคลากรที่ติดหน่วยจะแสดงเป็น "ปุ่มเลือกเร็ว" ในฟอร์มบันทึกของหน่วยนั้น · ค้นคนอื่นได้เสมอจากช่องค้นหา (รายชื่อทั้งโรงพยาบาลจาก HRMi)</div></div>' +
      '<div class="row mb12"><div id="su-pk" style="min-width:320px"></div><input class="inp search" id="su-q" style="width:220px" placeholder="กรองรายชื่อ"></div>' +
      '<div class="tbl compact"><table><thead><tr><th class="l">บุคลากร</th>' + units.map(function (u) { return '<th>' + esc(u.shortName) + '</th>'; }).join('') + '<th>สถานะ</th></tr></thead><tbody id="su-b"></tbody></table></div><div class="row mt12"><button class="btn primary" id="su-save">' + ic('check') + ' บันทึก</button><span class="small muted" id="su-n"></span></div>';
    var draw = function () {
      var q = $('#su-q').value.trim();
      $('#su-b').innerHTML = rows.filter(function (r) { return !q || (r.empCode + r.name).indexOf(q) >= 0; }).map(function (r) { var us = String(r.units || '').split(','); return '<tr data-emp="' + esc(r.empCode) + '"><td class="l"><b>' + esc(r.name || r.empCode) + '</b> <span class="tiny muted">' + esc(r.empCode) + ' · ' + esc(r.position || '') + '</span></td>' + units.map(function (u) { return '<td><input type="checkbox" value="' + esc(u.unitId) + '"' + (us.indexOf(u.unitId) >= 0 ? ' checked' : '') + '></td>'; }).join('') + '<td>' + (r.status === 'LEFT' ? '<span class="chip flag">พ้นสภาพ</span>' : r.status === 'NOTFOUND' ? '<span class="chip warnf">ไม่พบใน HRMi</span>' : '') + '</td></tr>'; }).join('');
      $$('#su-b input').forEach(function (i) { i.onchange = function () { var tr = i.closest('tr'), r = rows.filter(function (x) { return x.empCode === tr.dataset.emp; })[0]; r.units = $$('input:checked', tr).map(function (x) { return x.value; }).join(','); r._dirty = 1; $('#su-n').textContent = rows.filter(function (x) { return x._dirty; }).length + ' รายการที่ยังไม่บันทึก'; }; });
    };
    picker($('#su-pk'), { placeholder: 'เพิ่มบุคลากร: พิมพ์ชื่อหรือรหัส', onPick: function (p) { if (!rows.some(function (r) { return r.empCode === p.empCode; })) rows.unshift({ empCode: p.empCode, name: p.name, position: p.position, units: '', _dirty: 1 }); draw(); } });
    $('#su-q').oninput = debounce(draw, 200); draw();
    $('#su-save').onclick = function () { var b = this, ch = rows.filter(function (r) { return r._dirty; }); if (!ch.length) return toast('ไม่มีการเปลี่ยนแปลง'); busy(b, true);
      api('saveStaffUnits', { rows: ch.map(function (r) { return { empCode: r.empCode, units: String(r.units || '').split(',').filter(String) }; }) }).then(function () { busy(b, false); TAGGED = {}; toast('บันทึกแล้ว', 'ok'); stStaff(box); }).catch(function (e) { busy(b, false); errToast(e); }); };
  }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}

/* ---------- Mapping ทีม */
function stMapping(box) {
  getMastersFull().then(function (d) {
    afterMasters(d);
    var procs = d.procedures.slice().sort(function (a, b) { return (+a.approvalOrder || 99) - (+b.approvalOrder || 99); });
    var flagged = d.mapping.filter(function (m) { return m.flag; });
    box.innerHTML = (flagged.length ? '<div class="note warn mb12">' + ic('flag') + '<div class="small"><b>รายการที่ควรตรวจสอบ</b><br>' + flagged.map(function (m) { return esc(m.hsCode) + ' · ' + esc(m.seat) + ' · ' + esc(m.hrCode) + ' — ' + esc(m.flag); }).join('<br>') + '</div></div>' : '') +
      (d.usage.unused.length ? '<div class="note info mb12">' + ic('info') + '<div class="small">รหัสรายได้ที่ยังไม่มี Mapping ใช้: ' + d.usage.unused.map(esc).join(', ') + '</div></div>' : '') +
      '<div class="grid g2">' + procs.map(function (p) {
        var ms = d.mapping.filter(function (m) { return m.hsCode === p.hsCode; }).sort(function (a, b) { return +a.seq - +b.seq; });
        return '<div class="card"><h3>' + uchip(p.unitId) + ' ' + esc(p.hsCode) + '<span class="sub">' + (isAdmin() ? '<button class="btn sm" data-hs="' + esc(p.hsCode) + '">' + ic('edit') + ' แก้</button>' : '') + '</span></h3><div class="small muted mb8">' + esc(p.name) + '</div>' +
          ms.map(function (m) { var c = d.incomeCodes.filter(function (x) { return x.hrCode === m.hrCode; })[0] || {}; return '<div class="sumrow small"><span>' + m.seq + '. ' + esc(m.seat) + (m.kind === 'SUPPORT' ? ' <span class="chip gray">เสริม</span>' : '') + (m.flag ? ' <span class="chip warnf" title="' + esc(m.flag) + '">' + ic('flag') + 'ตรวจ</span>' : '') + '</span><span><b>' + esc(m.hrCode) + '</b> × ' + esc(m.maxCount) + (money() ? ' · ' + baht(c.rate) : '') + '</span></div>'; }).join('') + '</div>';
      }).join('') + '</div>';
    $$('[data-hs]', box).forEach(function (b) { b.onclick = function () { mappingForm(d, b.dataset.hs); }; });
  }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}
function mappingForm(d, hs) {
  var rows = d.mapping.filter(function (m) { return m.hsCode === hs; }).sort(function (a, b) { return +a.seq - +b.seq; }).map(function (m) { return { seat: m.seat, hrCode: m.hrCode, maxCount: +m.maxCount, required: m.required !== 'FALSE', kind: m.kind, flag: m.flag }; });
  var codeOpts = function (cur) { return d.incomeCodes.slice().sort(function (a, b) { return cmpCode(a.hrCode, b.hrCode); }).map(function (c) { return '<option value="' + esc(c.hrCode) + '"' + (c.hrCode === cur ? ' selected' : '') + '>' + esc(c.hrCode) + ' · ' + esc(c.name) + ' (' + baht(c.rate) + ')</option>'; }).join(''); };
  var m = modal({ title: 'Mapping ทีม ' + esc(hs), wide: true, body: '<div class="note warn mb12">' + ic('info') + '<div class="small">มีผลกับเคสที่บันทึก/แก้ไขหลังจากนี้ · เคสเดิมคงรหัสและอัตราเดิม</div></div><div id="mf-rows"></div><button class="btn sm mt8" id="mf-add">' + ic('plus') + ' เพิ่มที่นั่ง</button><div class="field mt12"><label class="f">เหตุผลการแก้ไข</label><input class="inp" id="mf-reason"></div>',
    buttons: [{ label: 'ยกเลิก' }, { label: 'บันทึก Mapping', cls: 'primary', onClick: function (close, el) {
      read(); return api('saveMapping', { hsCode: hs, rows: rows, reason: $('#mf-reason', el).value }).then(function (x) { afterMasters(x); toast('บันทึก Mapping แล้ว', 'ok'); stMapping($('#st-b')); });
    } }] });
  var read = function () { $$('#mf-rows .seat', m.el).forEach(function (el, i) { rows[i] = { seat: $('[data-f=seat]', el).value, hrCode: $('[data-f=code]', el).value, maxCount: +$('[data-f=max]', el).value, required: $('[data-f=req]', el).checked, kind: $('[data-f=kind]', el).value, flag: $('[data-f=flag]', el).value }; }); };
  var draw = function () {
    $('#mf-rows', m.el).innerHTML = rows.map(function (r, i) { return '<div class="seat mb8"><div class="fgrid"><div class="field s2"><label class="f">' + (i + 1) + '. ชื่อที่นั่ง</label><input class="inp" data-f="seat" value="' + esc(r.seat) + '"></div><div class="field s2"><label class="f">รหัสรายได้</label><select class="inp" data-f="code">' + codeOpts(r.hrCode) + '</select></div>' +
      '<div class="field"><label class="f">จำนวนสูงสุด</label><input class="inp" type="number" min="1" max="10" data-f="max" value="' + (r.maxCount || 1) + '"></div><div class="field"><label class="f">ประเภท</label><select class="inp" data-f="kind"><option value="MAIN"' + (r.kind !== 'SUPPORT' ? ' selected' : '') + '>บทบาทหลัก</option><option value="SUPPORT"' + (r.kind === 'SUPPORT' ? ' selected' : '') + '>บทบาทเสริม</option></select></div><div class="field"><label class="f">&nbsp;</label><label class="switch"><input type="checkbox" data-f="req"' + (r.required ? ' checked' : '') + '> จำเป็น</label></div><div class="field"><label class="f">&nbsp;</label><button class="btn sm danger" data-rm="' + i + '">' + ic('trash') + '</button></div>' +
      '<div class="field s4"><label class="f">ธงตรวจสอบ (ถ้ามี)</label><input class="inp" data-f="flag" value="' + esc(r.flag || '') + '" placeholder="เช่น ตรวจสอบรหัสกับฝ่ายบัญชี — ลบข้อความเมื่อตรวจแล้ว"></div></div></div>'; }).join('');
    $$('[data-rm]', m.el).forEach(function (b) { b.onclick = function () { read(); rows.splice(+b.dataset.rm, 1); draw(); }; });
  };
  $('#mf-add', m.el).onclick = function () { read(); rows.push({ seat: '', hrCode: '', maxCount: 1, required: true, kind: 'MAIN' }); draw(); };
  draw();
}

/* ---------- ทะเบียนทั่วไป */
function masterTable(box, table, rows, cols, keyCol, opt) {
  opt = opt || {};
  var can = isAdmin() || (isClinic() && (table === 'Wards' || table === 'Rights'));
  box.innerHTML = (can ? '<div class="row mb12"><button class="btn primary sm" data-add>' + ic('plus') + ' เพิ่ม ' + esc(opt.title || '') + '</button></div>' : '') + '<div class="tbl"><table class="t"><thead><tr>' + cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
    (rows.length ? rows.map(function (r, i) { return '<tr' + (r.active === 'FALSE' ? ' class="off"' : '') + '>' + cols.map(function (c, j) { return '<td' + (j && c[0] !== 'name' ? ' class="nowrap"' : '') + '>' + (c[2] ? c[2](r) : esc(r[c[0]])) + '</td>'; }).join('') + '<td class="r">' + (can ? '<button class="btn sm ghost" data-i="' + i + '" title="แก้ไข">' + ic('edit') + '</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="' + (cols.length + 1) + '" class="muted c">ยังไม่มีรายการ</td></tr>') + '</tbody></table></div>';
  var form = function (r) {
    modal({ title: (r ? 'แก้ไข ' : 'เพิ่ม ') + esc(opt.title || table), body: cols.filter(function (c) { return !c[3]; }).map(function (c) { var k = c[0], v = r ? r[k] : (k === 'active' ? 'TRUE' : ''); return '<div class="field"><label class="f">' + c[1] + '</label>' + (k === 'active' ? '<label class="switch"><input type="checkbox" data-k="active"' + (v !== 'FALSE' ? ' checked' : '') + '> ใช้งาน</label>' : k === 'unitId' ? '<select class="inp" data-k="unitId">' + unitOptions(v) + '</select>' : '<input class="inp" data-k="' + k + '" value="' + esc(v) + '"' + (r && k === keyCol ? ' disabled' : '') + (k === 'sort' ? ' inputmode="numeric" placeholder="ว่าง = ต่อท้าย"' : '') + '>') + '</div>'; }).join(''),
      onOpen: function (el) { var f = $('input:not([disabled]):not([type=checkbox])', el); if (f) setTimeout(function () { f.focus(); }, 50); },
      buttons: [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'primary', onClick: function (close, el) { var row = {}; $$('[data-k]', el).forEach(function (x) { row[x.dataset.k] = x.type === 'checkbox' ? (x.checked ? 'TRUE' : 'FALSE') : x.value.trim(); }); if (r) row[keyCol] = r[keyCol]; if (!String(row[keyCol] || '').trim()) { toast('กรุณากรอก ' + cols[0][1], 'warn'); return false; } return api('saveMaster', { table: table, row: row, edit: !!r }).then(function () { toast('บันทึกแล้ว', 'ok'); refreshBoot(); S.cache = {}; route(); }); } }] });
  };
  var add = $('[data-add]', box); if (add) add.onclick = function () { form(null); };
  $$('[data-i]', box).forEach(function (b) { b.onclick = function () { form(rows[+b.dataset.i]); }; });
}
function stCodes(box) { getMastersFull().then(function (d) { afterMasters(d); masterTable(box, 'IncomeCodes', d.incomeCodes.slice().sort(function (a, b) { return cmpCode(a.hrCode, b.hrCode); }), [['hrCode', 'รหัส'], ['name', 'ชื่อรหัสรายได้'], ['rate', 'อัตรา (บาท)', function (r) { return baht(r.rate); }], ['per', 'ต่อ'], ['unitId', 'หน่วย', function (r) { return uchip(r.unitId); }], ['active', 'สถานะ', function (r) { return r.active === 'FALSE' ? 'ปิด' : 'ใช้งาน'; }]], 'hrCode', { title: 'รหัสรายได้' }); box.insertAdjacentHTML('afterbegin', '<div class="note warn mb12">' + ic('info') + '<div class="small">เปลี่ยนอัตรา มีผลกับเคสใหม่เท่านั้น — เคสที่บันทึกแล้วคงอัตรา ณ วันบันทึก</div></div>'); }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); }); }
function stProcs(box) { getMastersFull().then(function (d) { afterMasters(d); masterTable(box, 'Procedures', d.procedures.slice().sort(function (a, b) { return (+a.approvalOrder || 99) - (+b.approvalOrder || 99); }), [['hsCode', 'รหัส'], ['name', 'ชื่อหัตถการ'], ['unitId', 'หน่วย', function (r) { return uchip(r.unitId); }], ['anesthesia', 'ดมยา (LA/GA)'], ['approvalOrder', 'ลำดับในเอกสารอนุมัติ'], ['active', 'สถานะ', function (r) { return r.active === 'FALSE' ? 'ปิด' : 'ใช้งาน'; }]], 'hsCode', { title: 'หัตถการ' }); }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); }); }
function stLists(box) {
  getMastersFull().then(function (d) {
    afterMasters(d);
    box.innerHTML = '<div class="card"><h3>' + ic('building') + ' หน่วยงาน</h3><div id="ls-u"></div></div><div class="grid g2 mt16"><div class="card"><h3>' + ic('shield') + ' สิทธิการรักษา</h3><div id="ls-r"></div></div><div class="card"><h3>' + ic('layers') + ' Ward</h3><div id="ls-w"></div></div></div>';
    masterTable($('#ls-u'), 'Units', d.units, [['unitId', 'รหัส'], ['name', 'ชื่อ'], ['shortName', 'ชื่อย่อ'], ['filePrefix', 'คำนำหน้าไฟล์ HRMi'], ['pdfPrefix', 'คำนำหน้า PDF'], ['reportTitle', 'ชื่อบนหัวรายงาน'], ['sort', 'ลำดับ'], ['active', 'สถานะ', function (r) { return r.active === 'FALSE' ? 'ปิด' : 'ใช้งาน'; }]], 'unitId', { title: 'หน่วย' });
    masterTable($('#ls-r'), 'Rights', d.rights.slice().sort(function (a, b) { return +a.sort - +b.sort; }), [['name', 'สิทธิ'], ['sort', 'ลำดับ'], ['active', 'สถานะ', function (r) { return r.active === 'FALSE' ? 'ปิด' : 'ใช้งาน'; }]], 'name', { title: 'สิทธิ' });
    masterTable($('#ls-w'), 'Wards', d.wards.slice().sort(function (a, b) { return +a.sort - +b.sort; }), [['ward', 'Ward'], ['sort', 'ลำดับ'], ['active', 'สถานะ', function (r) { return r.active === 'FALSE' ? 'ปิด' : 'ใช้งาน'; }]], 'ward', { title: 'Ward' });
  }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}

/* ---------- ย้ายข้อมูล & บำรุงรักษา */
function stTools(box) {
  var steps = [['masters', '1. ทะเบียน', 'หน่วย · หัตถการ · รหัสรายได้ · Mapping จากระบบเดิม'], ['staff', '2. บุคลากรประจำหน่วย', 'จาก Employees.DeptIDs (ไม่อ่านเลขบัตร)'], ['cases', '3. เคส + ทีม', 'Record_Cases / Record_Team เม.ย. 69 เป็นต้นไป · ปิดรอบ เม.ย.–ต.ค. · พ.ย. เปิด'], ['legacy', '4. ข้อมูลก่อนระบบ', 'ชีทก่อน เม.ย. 69 (ก.พ. 68 เป็นต้นไป) → แดชบอร์ด อ่านอย่างเดียว'], ['check', '5. ตรวจยอดเทียบระบบเดิม', 'นับ คน × รหัสรายได้ ของเดือนที่เลือก ต้องตรงกัน']];
  box.innerHTML = '<div class="grid g2"><div class="card"><h3>' + ic('db') + ' ย้ายข้อมูลจากระบบเดิม</h3><div class="note info mb12">' + ic('info') + '<div class="small">ทำตามลำดับ · รันซ้ำได้ ไม่เกิดข้อมูลซ้ำ · ไม่แก้ข้อมูลในระบบเดิม · ก่อนเริ่มให้กด "ซิงก์บุคลากร" 1 ครั้ง</div></div>' +
    steps.map(function (s) { return '<div class="sumrow"><div><b>' + s[1] + '</b><div class="tiny muted">' + s[2] + '</div></div><button class="btn sm" data-m="' + s[0] + '">รัน</button></div>'; }).join('') +
    '<div class="field mt8"><label class="f">เดือนสำหรับตรวจยอด</label><select class="inp" id="tl-ym">' + monthOptions(12, 0, addYm(thisYm(), -1)) + '</select></div><pre class="small" id="tl-out" style="white-space:pre-wrap;max-height:300px;overflow:auto;background:var(--surface-2);padding:10px;border-radius:10px"></pre></div>' +
    '<div class="card"><h3>' + ic('settings') + ' บำรุงรักษา</h3>' +
    '<div class="sumrow"><div><b>ซิงก์บุคลากรจาก HR Connect</b><div class="tiny muted">อัตโนมัติทุกคืน 01:00 · แพทย์ = ตำแหน่งขึ้นต้น "แพทย์"</div></div><button class="btn sm" id="tl-sync">ซิงก์</button></div>' +
    '<div class="sumrow"><div><b>ย้ายรอบเก่าเข้าคลังรายปีงบ</b><div class="tiny muted">อัตโนมัติทุกคืน 02:00 · ทำให้ระบบเร็วเสมอ</div></div><button class="btn sm" id="tl-arc">ย้ายตอนนี้</button></div>' +
    '<div class="sumrow"><div><b>สร้างข้อมูลสรุปสำหรับตัวกรองใหม่</b><div class="tiny muted">ใช้กับแดชบอร์ด/รายการเคส · setupSystem ทำให้แล้วครั้งแรก · กดเมื่อตัวเลขดูไม่ตรง</div></div><button class="btn sm" id="tl-facts">สร้างใหม่</button></div>' +
    '<div class="sumrow"><div><b>ทดสอบการเชื่อมต่อ</b><div class="tiny muted">SmartAPI token · pat-info · HR Connect Roster</div></div><input class="inp" id="tl-hn" style="width:120px" placeholder="HN ทดสอบ"><button class="btn sm" id="tl-api">ทดสอบ</button></div>' +
    '<pre class="small" id="tl-out2" style="white-space:pre-wrap;background:var(--surface-2);padding:10px;border-radius:10px"></pre></div></div>';
  var show = function (id, d) { $(id).textContent = JSON.stringify(d, null, 2); };
  $$('[data-m]', box).forEach(function (b) { b.onclick = function () { busy(b, true); $('#tl-out').textContent = 'กำลังทำงาน… (อาจใช้เวลา 1–3 นาที)'; api('runMigrate', { step: b.dataset.m, ym: $('#tl-ym').value }).then(function (d) { busy(b, false); show('#tl-out', d); S.cache = {}; refreshBoot(); toast('เสร็จ: ' + b.dataset.m, 'ok'); }).catch(function (e) { busy(b, false); $('#tl-out').textContent = e.message; }); }; });
  $('#tl-sync').onclick = function () { var b = this; busy(b, true); api('syncPeople').then(function (d) { busy(b, false); show('#tl-out2', d); }).catch(function (e) { busy(b, false); errToast(e); }); };
  $('#tl-arc').onclick = function () { var b = this; confirmBox('ย้ายเข้าคลัง', 'ย้ายรอบที่ล็อกแล้วและเก่ากว่ากำหนด ไปไฟล์คลังรายปีงบ?', 'ย้าย').then(function (y) { if (!y) return; busy(b, true); api('runArchive').then(function (d) { busy(b, false); show('#tl-out2', d); }).catch(function (e) { busy(b, false); errToast(e); }); }); };
  $('#tl-facts').onclick = function () { var b = this; busy(b, true); api('rebuildFacts').then(function (d) { busy(b, false); show('#tl-out2', d); toast('สร้างข้อมูลสรุปใหม่ ' + nf(d.rows) + ' เคส', 'ok'); }).catch(function (e) { busy(b, false); errToast(e); }); };
  $('#tl-api').onclick = function () { var b = this; busy(b, true); api('testApi', { hn: $('#tl-hn').value.trim() }).then(function (d) { busy(b, false); show('#tl-out2', d); }).catch(function (e) { busy(b, false); errToast(e); }); };
}

/* ---------- ประวัติการใช้งาน */
PAGES.audit = function () {
  var pg = shell('ประวัติการใช้งาน', 'เข้าสู่ระบบ · บันทึก/แก้/ลบเคส · รอบเดือน · ส่งออก · ตั้งค่า');
  pg.innerHTML = '<div class="filters"><input class="inp search" id="au-q" style="width:260px" placeholder="ค้นหา: รหัส, เลขเคส, คำสั่ง"></div><div id="au-b">' + loadingHtml() + '</div>';
  var load = function () {
    api('listAudit', { q: $('#au-q').value.trim(), n: 400 }).then(function (rows) {
      $('#au-b').innerHTML = '<div class="tbl compact"><table><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th class="l">คำสั่ง</th><th class="l">เป้าหมาย</th><th class="l">รายละเอียด</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + thDate(r.ts, true) + '</td><td>' + esc(r.actor) + '</td><td class="l"><b>' + esc(r.action) + '</b></td><td class="l">' + esc(r.target) + '</td><td class="l tiny" style="max-width:420px;word-break:break-all">' + esc(String(r.detail || '').slice(0, 300)) + (r.reason ? '<div><b>เหตุผล:</b> ' + esc(r.reason) + '</div>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }).catch(function (e) { $('#au-b').innerHTML = emptyHtml(e.message, 'alert'); });
  };
  $('#au-q').oninput = debounce(load, 400); load();
};

/* ---------- รายชื่อแพทย์ & เจ้าหน้าที่ (ทะเบียนที่ใช้เลือกในหน้าบันทึก · 2 ธ.ค. 69) */
var PF = { kind: '', unit: '', q: '' };
function stPeople(box) {
  box.innerHTML = loadingHtml('กำลังโหลดทะเบียนรายชื่อ…');
  loadRegistry(true).then(function () {
    box.innerHTML = '<div class="note info mb12">' + ic('info') + '<div class="small">รายชื่อนี้คือ "ตัวเลือก" ในหน้าบันทึกเคส — สร้างจากคนที่เคยเบิกจริง (รหัสพนักงานจากเคสทุกเดือน) ระบบเรียงคนที่เคยทำตำแหน่งนั้นขึ้นก่อน เพื่อกันเลือกผิดคน · ' +
      'ใครยังไม่มีชื่อ กด "เพิ่มรายชื่อ" ด้วยรหัสพนักงาน · <b>สถานะ HRMi</b>: คนที่พ้นสภาพวันที่ X จะเลือกได้เฉพาะเคสที่ทำก่อนวันที่ X (คีย์ย้อนหลังได้) · ระบบตรวจสถานะกับ HRMi ทุกคืนอัตโนมัติ</div></div>' +
      '<div class="filters"><button class="btn primary" id="pp-add">' + ic('plus') + ' เพิ่มรายชื่อ</button><button class="btn" id="pp-build" title="อ่านรหัสพนักงานจากเคสทุกเดือน (รวมคลัง) แล้วอัปเดตรายชื่อ/รหัสรายได้ที่เคยเบิก">' + ic('refresh') + ' อัปเดตจากประวัติการเบิก</button><button class="btn" id="pp-check">' + ic('shield') + ' ตรวจสถานะกับ HRMi</button></div>' +
      '<div class="filters">' + seg('pp-k', [['', 'ทั้งหมด'], ['d', 'แพทย์'], ['s', 'เจ้าหน้าที่'], ['left', 'พ้นสภาพ'], ['off', 'ซ่อนไว้']], PF.kind) + '<select class="inp" id="pp-u" style="width:auto">' + unitOptions(PF.unit, true) + '</select><div class="search"><svg class="i" viewBox="0 0 24 24">' + ICONS.search + '</svg><input class="inp" id="pp-q" placeholder="ค้นชื่อ / รหัส" value="' + esc(PF.q) + '"></div></div><div id="pp-out"></div><pre class="small hide" id="pp-log"></pre>';
    var draw = function () {
      var toks = qTokens(PF.q), rows = REG.rows.filter(function (r) {
        if (PF.kind === 'd' && !r.d) return false; if (PF.kind === 's' && !r.s) return false; if (PF.kind === 'off' ? r.a : !r.a) return false;
        if (PF.kind === 'left' && !(r.hs === 'LEFT' || (r.st && r.st <= today()))) return false;
        if (PF.unit && (',' + r.u + ',').indexOf(',' + PF.unit + ',') < 0) return false;
        return nameHit(toks, r.n, r.e);
      }).sort(function (a, b) { return b.d - a.d || b.k - a.k || stripTitle(a.n).localeCompare(stripTitle(b.n), 'th'); });
      var cnt = { d: 0, s: 0 }; REG.rows.forEach(function (r) { if (r.a) { if (r.d) cnt.d++; if (r.s) cnt.s++; } });
      $('#pp-out').innerHTML = '<div class="listbar"><span>แสดง <b>' + nf(rows.length) + '</b> คน</span><span class="muted">ในทะเบียน: แพทย์ ' + nf(cnt.d) + ' · เจ้าหน้าที่ ' + nf(cnt.s) + '</span></div>' +
        '<div class="tbl"><table class="t clist plist"><thead><tr><th>ชื่อ–สกุล</th><th>ประเภท</th><th>หน่วย</th><th>ตำแหน่งที่เคยเบิก</th><th class="c">ครั้ง</th><th>สถานะ HRMi</th><th></th></tr></thead><tbody>' +
        rows.slice(0, 400).map(function (r) {
          var hs = r.st && r.st <= today() ? '<span class="chip flag">พ้นสภาพ ' + thDate(r.st) + '</span>' : r.hs === 'LEFT' ? '<span class="chip warnf">พ้นสภาพ (ไม่ทราบวันที่)</span>' : r.hs === 'NOTFOUND' ? '<span class="chip gray">ไม่พบใน HRMi</span>' : r.ck ? '<span class="chip CONFIRMED">ปฏิบัติงาน</span>' + (r.st ? '<div class="tiny muted">สิ้นสุด ' + thDate(r.st) + '</div>' : '') : '<span class="chip gray">ยังไม่ตรวจ</span>';
          var codes = String(r.c || '').split(',').filter(String).slice(0, 3).map(function (x) { var p = x.split(':'); return '<span class="tiny nowrap">' + esc(p[0]) + ' <span class="muted">×' + esc(p[1]) + '</span></span>'; }).join('<br>');
          return '<tr' + (r.a ? '' : ' class="off"') + '><td data-l="ชื่อ" class="cell2"><b>' + esc(r.n) + '</b><span class="tiny muted">' + esc(r.e) + (r.p ? ' · ' + esc(r.p) : '') + '</span></td><td data-l="ประเภท">' + (r.d ? '<span class="chip LIFETIME">แพทย์</span> ' : '') + (r.s ? '<span class="chip gray">เจ้าหน้าที่</span>' : '') + '</td>' +
            '<td data-l="หน่วย">' + String(r.u || '').split(',').filter(String).map(uchip).join(' ') + '</td><td data-l="เคยเบิก">' + (codes || '<span class="muted tiny">—</span>') + '</td><td data-l="ครั้ง" class="c num">' + nf(r.k) + (r.l ? '<div class="tiny muted">' + thDate(r.l) + '</div>' : '') + '</td><td data-l="HRMi">' + hs + '</td>' +
            '<td class="r"><button class="btn sm ghost" data-e="' + esc(r.e) + '" title="แก้ไข">' + ic('edit') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' + (rows.length > 400 ? '<p class="tiny muted mt8">แสดง 400 คนแรก — ใช้ช่องค้นหาเพื่อกรอง</p>' : '');
      $$('[data-e]', $('#pp-out')).forEach(function (b) { b.onclick = function () { regEdit(REG.by[b.dataset.e], function () { stPeople(box); }); }; });
    };
    onSeg('pp-k', function (v) { PF.kind = v; draw(); });
    $('#pp-u').onchange = function () { PF.unit = this.value; draw(); };
    $('#pp-q').oninput = debounce(function () { PF.q = $('#pp-q').value; draw(); }, 150);
    $('#pp-add').onclick = function () { regAdd(function () { stPeople(box); }); };
    var log = function (d) { var l = $('#pp-log'); l.classList.remove('hide'); l.textContent = JSON.stringify(d, null, 2); };
    $('#pp-build').onclick = function () { var b = this; busy(b, true, 'กำลังอ่านประวัติ…'); api('buildRegistry').then(function (d) { busy(b, false); toast('อัปเดตทะเบียนแล้ว: ' + d.build.total + ' คน (ใหม่ ' + d.build.added + ')', 'ok'); loadRegistry(true).then(draw); log(d); }).catch(function (e) { busy(b, false); errToast(e); }); };
    $('#pp-check').onclick = function () { var b = this; busy(b, true, 'กำลังตรวจกับ HRMi…'); api('checkRegistry').then(function (d) { busy(b, false); toast('ตรวจแล้ว ' + d.checked + ' คน · พ้นสภาพ ' + d.left + ' · ไม่พบ ' + d.notFound, 'ok'); loadRegistry(true).then(draw); log(d); }).catch(function (e) { busy(b, false); errToast(e); }); };
    draw();
  }).catch(function (e) { box.innerHTML = emptyHtml(e.message, 'alert'); });
}
function unitChecks(cur) { var c = String(cur || '').split(','); return '<div class="row">' + M().units.map(function (u) { return '<label class="chk" style="margin:0"><input type="checkbox" data-unit value="' + esc(u.unitId) + '"' + (c.indexOf(u.unitId) >= 0 ? ' checked' : '') + '> ' + esc(u.shortName) + '</label>'; }).join('') + '</div>'; }
function regAdd(done) {
  modal({ title: ic('plus') + ' เพิ่มรายชื่อในทะเบียน', body: '<div class="field"><label class="f">ประเภท</label>' + seg('ra-k', [['staff', 'เจ้าหน้าที่ (ทีม)'], ['doc', 'แพทย์']], 'staff') + '</div>' +
    '<div class="field"><label class="f">รหัสพนักงาน 7 หลัก (หลายคนคั่นด้วยเว้นวรรค จุลภาค หรือขึ้นบรรทัดใหม่)</label><textarea class="inp" id="ra-c" placeholder="5532396&#10;5552351"></textarea><div class="help">ระบบดึงชื่อ ตำแหน่ง วันเริ่มงาน และวันพ้นสภาพจาก HRMi ให้เอง</div></div>' +
    '<div class="field"><label class="f">หน่วยที่ปฏิบัติงาน</label>' + unitChecks('') + '</div><div id="ra-out"></div>',
    onOpen: function (el) { var k = 'staff'; onSeg('ra-k', function (v) { k = v; }); el._k = function () { return k; }; setTimeout(function () { $('#ra-c', el).focus(); }, 50); },
    buttons: [{ label: 'ปิด' }, { label: 'เพิ่ม', cls: 'primary', onClick: function (close, el) {
      return api('addRegistry', { codes: $('#ra-c', el).value, kind: el._k(), units: $$('[data-unit]:checked', el).map(function (x) { return x.value; }) }).then(function (d) {
        regApply(d.registry);
        var h = (d.added.length ? '<div class="note ok mt8">' + ic('check') + '<div>เพิ่ม ' + d.added.length + ' คน: ' + esc(d.added.join(', ')) + '</div></div>' : '') + (d.updated.length ? '<div class="note info mt8">' + ic('info') + '<div>มีอยู่แล้ว (อัปเดต) ' + esc(d.updated.join(', ')) + '</div></div>' : '') +
          (d.notFound.length ? '<div class="note err mt8">' + ic('alert') + '<div>ไม่พบใน HRMi: ' + esc(d.notFound.join(', ')) + '</div></div>' : '') + (d.left.length ? '<div class="note warn mt8">' + ic('alert') + '<div>พ้นสภาพแล้ว: ' + esc(d.left.join(', ')) + '</div></div>' : '') + (d.apiErr ? '<div class="note warn mt8">' + ic('info') + '<div class="small">ตรวจสถานะกับ HRMi ไม่สำเร็จ (' + esc(d.apiErr) + ') ระบบจะตรวจซ้ำคืนนี้</div></div>' : '');
        $('#ra-out', el).innerHTML = h; $('#ra-c', el).value = d.notFound.join('\n');
        if (done) done(); return false;
      });
    } }] });
}
function regEdit(r, done) {
  if (!r) return;
  modal({ title: ic('edit') + ' ' + esc(r.n), body: '<p class="small muted">' + esc(r.e) + (r.p ? ' · ' + esc(r.p) : '') + ' · ที่มา: ' + esc({ HISTORY: 'ประวัติการเบิก', MANUAL: 'เพิ่มเอง', AUTO: 'เพิ่มอัตโนมัติตอนบันทึกเคส' }[r.src] || r.src || '-') + '</p>' +
    '<div class="field"><label class="switch"><input type="checkbox" id="re-a"' + (r.a ? ' checked' : '') + '> แสดงเป็นตัวเลือกในหน้าบันทึก</label></div>' +
    '<div class="field"><label class="f">ประเภท</label><div class="row"><label class="chk" style="margin:0"><input type="checkbox" id="re-d"' + (r.d ? ' checked' : '') + '> แพทย์</label><label class="chk" style="margin:0"><input type="checkbox" id="re-s"' + (r.s ? ' checked' : '') + '> เจ้าหน้าที่ (ทีม)</label></div></div>' +
    '<div class="field"><label class="f">หน่วย</label>' + unitChecks(r.u) + '</div>' +
    '<div class="grid g2"><div class="field"><label class="f">วันเริ่มงาน (HRMi)</label><input class="inp" disabled value="' + esc(r.ds ? thDate(r.ds) : '—') + '"></div><div class="field"><label class="f">วันพ้นสภาพ</label><input class="inp" type="date" id="re-st" value="' + esc(r.st) + '"><div class="help">ปกติระบบดึงจาก HRMi · กรอกเองได้เมื่อ HRMi ไม่มีข้อมูล</div></div></div>' +
    '<div class="field"><label class="f">หมายเหตุ</label><input class="inp" id="re-n" value="' + esc(String(r.nt || '').replace(/\s*\[กำหนดวันพ้นสภาพเอง[^\]]*\]/g, '')) + '"></div>',
    buttons: [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'primary', onClick: function (close, el) {
      return api('saveRegistry', { empCode: r.e, active: $('#re-a', el).checked, isDoc: $('#re-d', el).checked, isStaff: $('#re-s', el).checked, units: $$('[data-unit]:checked', el).map(function (x) { return x.value; }), dateStop: $('#re-st', el).value !== (r.st || '') ? $('#re-st', el).value : undefined, note: $('#re-n', el).value })
        .then(function (d) { regApply(d); toast('บันทึกแล้ว', 'ok'); if (done) done(); });
    } }] });
}
