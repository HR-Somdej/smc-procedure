/* SMC-Procedure — pages-record.js : บันทึกเคส (วันที่ → ประเภท → หัตถการ · รายชื่อจากทะเบียน · ตรวจทันที) · รายการเคส · ป๊อปอัปรายละเอียดเคส · รุ่น 2569-12-02.1 */
'use strict';
var PEOPLE = {};          // empCode → {name, position}
var TAGGED = {};          // unitId → [person]
function rememberPeople(list) { (list || []).forEach(function (p) { if (p && p.empCode) PEOPLE[p.empCode] = { name: p.name, position: p.position }; }); return list; }
function pname(e) { return (PEOPLE[e] || {}).name || e; }
function loadTagged(unitId) {
  if (TAGGED[unitId]) return Promise.resolve(TAGGED[unitId]);
  return api('searchPeople', { unit: unitId, q: '', limit: 200 }).then(function (l) { TAGGED[unitId] = rememberPeople(l).filter(function (p) { return p.tagged.indexOf(unitId) >= 0; }); return TAGGED[unitId]; });
}
function recentDocs() { try { return JSON.parse(localStorage.getItem('sp_docs') || '[]'); } catch (e) { return []; } }
function pushRecentDoc(e, name) { if (!e) return; var l = recentDocs().filter(function (x) { return x.e !== e; }); l.unshift({ e: e, n: name }); try { localStorage.setItem('sp_docs', JSON.stringify(l.slice(0, 8))); } catch (x) { } }

/** ช่องค้นหาบุคลากร/แพทย์ (พิมพ์ชื่อหรือรหัส) */
function picker(el, opts) {
  el.innerHTML = '<div class="pick"><input class="inp" placeholder="' + esc(opts.placeholder || 'พิมพ์ชื่อหรือรหัสพนักงาน') + '" autocomplete="off"><div class="dd hide"></div></div>';
  var inp = $('input', el), dd = $('.dd', el), items = [], idx = -1;
  var show = function (list) {
    items = list; idx = list.length ? 0 : -1;
    dd.innerHTML = list.length ? list.map(function (p, i) { return '<div data-i="' + i + '" class="' + (i === 0 ? 'on' : '') + '"><span>' + esc(p.name) + '</span><small>' + esc(p.empCode) + (p.position ? ' · ' + esc(p.position) : '') + '</small></div>'; }).join('') : '<div><small>ไม่พบรายชื่อ</small></div>';
    dd.classList.remove('hide');
    $$('[data-i]', dd).forEach(function (d) { d.onmousedown = function (e) { e.preventDefault(); choose(items[+d.dataset.i]); }; });
  };
  var choose = function (p) { if (!p) return; rememberPeople([p]); inp.value = ''; dd.classList.add('hide'); opts.onPick(p); };
  var search = debounce(function () {
    var q = inp.value.trim(); if (q.length < 1) { dd.classList.add('hide'); return; }
    api('searchPeople', { q: q, doctor: !!opts.doctor, unit: opts.unit || '', limit: 15 }).then(function (l) { if (inp.value.trim() === q) show(l); }).catch(errToast);
  }, 250);
  inp.oninput = search;
  inp.onkeydown = function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, Math.min(items.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1))); $$('[data-i]', dd).forEach(function (d, i) { d.classList.toggle('on', i === idx); }); }
    if (e.key === 'Enter') { e.preventDefault(); if (/^\d{7}$/.test(inp.value.trim()) && !items.length) api('searchPeople', { q: inp.value.trim(), doctor: !!opts.doctor, limit: 1 }).then(function (l) { choose(l[0]); }); else choose(items[idx]); }
    if (e.key === 'Escape') dd.classList.add('hide');
  };
  inp.onblur = function () { setTimeout(function () { dd.classList.add('hide'); }, 150); };
  return inp;
}

/* =================================================================== บันทึกเคส */
var REC = null;

/* =================================================================== บันทึกเคส */
var REC = null;
function blankRec(keep) {
  return { caseId: '', version: 0, caseDate: keep ? keep.caseDate : today(), unitId: keep ? keep.unitId : '', hsCode: keep ? keep.hsCode : '', hn: '', patientName: '', rights1: '', rights2: '', an: '', admitDate: '', dischargeDate: '', ward: '',
    doctor1: keep ? keep.doctor1 : '', doctor2: keep ? keep.doctor2 : '', patho: false, pathoPieces: '', pathoNote: '', note: '', team: keep ? JSON.parse(JSON.stringify(keep.team)) : {}, flags: [], source: 'SYS' };
}
PAGES.record = function (args) {
  var id = args && args[0];
  var pg = shell(id ? 'แก้ไขเคส' : 'บันทึกเคสใหม่', id ? esc(id) : 'ใส่วันที่ → เลือกประเภท → เลือกหัตถการ · ระบบเติมชนิดดมยา LOS และอัตราค่าตอบแทนให้', '<a class="btn" href="#/cases">' + ic('case') + '<span class="hide-sm"> รายการเคส</span></a>');
  if (!myUnits().length) { pg.innerHTML = emptyHtml('บัญชีนี้ยังไม่ได้รับสิทธิ์บันทึกหน่วยใด (แจ้งแอดมิน)', 'lock'); return; }
  pg.innerHTML = loadingHtml(id ? 'กำลังเปิดเคส…' : 'กำลังเตรียมรายชื่อ…');
  var regP = loadRegistry().catch(function (e) { toast('โหลดทะเบียนรายชื่อไม่สำเร็จ: ' + e.message + ' (ยังค้นจาก HRMi ได้)', 'warn'); });
  if (id) {
    Promise.all([api('getCase', { caseId: id }), regP]).then(function (res) {
      var c = res[0];
      if (!c.canEdit) { pg.innerHTML = '<div class="note warn">' + ic('lock') + '<div>' + esc(c.editMsg) + '</div></div>'; return; }
      var t = {}; (c.team || []).forEach(function (m) { (t[m.seq] = t[m.seq] || []).push(m.empCode); PEOPLE[m.empCode] = { name: m.empName }; });
      if (c.doctor1) PEOPLE[c.doctor1] = PEOPLE[c.doctor1] || { name: c.doctor1Name }; if (c.doctor2) PEOPLE[c.doctor2] = PEOPLE[c.doctor2] || { name: c.doctor2Name };
      REC = Object.assign(blankRec(), c, { team: t, editMsg: c.editMsg, round: c.round, unitId: c.unitId });
      drawRec(pg);
    }).catch(function (e) { pg.innerHTML = emptyHtml(e.message, 'alert'); });
    return;
  }
  if (!REC || REC.caseId) REC = blankRec();
  var go = function () { if (S.route === 'record' && !REC.caseId) drawRec(pg); };
  if (REG.rows.length) { go(); regP.then(function () { if ($('#r-team')) drawTeam(); }); } else regP.then(go, go);
};

function unitProcs(unitId) { return M().procs.filter(function (p) { return p.unitId === unitId; }); }
function procItems(q) {
  var r = REC, toks = String(q || '').trim().toLowerCase().split(/\s+/).filter(String);
  return unitProcs(r.unitId).filter(function (p) {
    var code = p.hsCode.toLowerCase(), name = String(p.name).toLowerCase();
    return toks.every(function (t) { return code.indexOf(t) >= 0 || code.replace(/^hsa?/, '').indexOf(t.replace(/^hsa?/, '')) === 0 || name.indexOf(t) >= 0; });
  }).map(function (p) { var n = (M().seats[p.hsCode] || []).length; return { v: p.hsCode, t: '<b class="code">' + esc(p.hsCode) + '</b> ' + esc(p.name), label: p.hsCode + ' · ' + p.name, s: 'ดมยา ' + esc(p.anesthesia) + ' · ทีม ' + n + ' ตำแหน่ง', dis: !n, why: n ? '' : 'หัตถการนี้ยังไม่มี Mapping ทีม (แจ้งแอดมิน)' }; });
}
function drawRec(pg) {
  var r = REC, st = S.boot.round || {}, mine = myUnits();
  if (!r.unitId && r.hsCode) r.unitId = (procOf(r.hsCode) || {}).unitId || '';
  if (!r.unitId && mine.length === 1) r.unitId = mine[0].unitId;
  var rightsOpt = function (cur, blank) { return '<option value="">' + blank + '</option>' + M().rights.concat(cur && M().rights.indexOf(cur) < 0 ? [cur] : []).map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };
  var wardOpt = '<option value="">— ไม่ระบุ —</option>' + M().wards.concat(r.ward && M().wards.indexOf(r.ward) < 0 ? [r.ward] : []).map(function (w) { return '<option' + (w === r.ward ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('');
  var sec = function (n, icon, title, sub, body, id) { return '<section class="card step"' + (id ? ' id="' + id + '"' : '') + '><div class="step-h"><span class="sn">' + n + '</span><h3>' + title + '</h3>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</div>' + body + '</section>'; };
  pg.innerHTML = (st.warn && !r.caseId ? '<div class="note warn mb12">' + ic('clock') + '<div>' + esc(st.warn) + ' — ยังบันทึกได้ตามปกติ</div></div>' : '') +
    (r.editMsg ? '<div class="note warn mb12">' + ic('lock') + '<div>' + esc(r.editMsg) + '</div></div>' : '') +
    '<div class="rec"><div class="rec-main">' +
    sec(1, 'case', 'วันที่ · ประเภท · หัตถการ', '', '<div class="pick3"><div class="field f-date"><label class="f" for="r-date">วันที่ทำหัตถการ *</label><input class="inp" type="date" id="r-date" max="' + today() + '" value="' + esc(r.caseDate) + '"><div class="help" id="r-datetxt"></div></div>' +
      '<div class="field f-unit"><label class="f">ประเภท *</label><div class="utype" id="r-unit">' + mine.map(function (u) { return '<button type="button" class="u-' + esc(u.unitId) + (u.unitId === r.unitId ? ' on' : '') + '" data-u="' + esc(u.unitId) + '"><i class="u-dot" style="background:var(--u)"></i><span><b>' + esc(u.shortName) + '</b><small>' + esc(String(u.name).replace(/\s*\(.*\)$/, '')) + '</small></span></button>'; }).join('') + '</div></div></div>' +
      '<div class="field"><label class="f">หัตถการ * <span class="muted" style="font-weight:400">— พิมพ์รหัสหรือชื่อ หรือกด ▾ เพื่อเลือกจากรายการ</span></label><div id="r-hs"></div><div id="r-hsinfo" class="mt8"></div></div>') +
    sec(2, 'user', 'ผู้ป่วย', '', '<div class="fgrid">' +
      '<div class="field"><label class="f" for="r-hn">HN *</label><div class="row nw"><input class="inp" id="r-hn" inputmode="numeric" value="' + esc(r.hn) + '" placeholder="เลข HN"><button class="btn icon" id="r-find" title="ค้นชื่อจาก HN">' + ic('search') + '</button></div></div>' +
      '<div class="field s2"><label class="f" for="r-pn">ชื่อ–สกุลผู้ป่วย * <span class="tiny muted" id="r-pmsg"></span></label><input class="inp" id="r-pn" value="' + esc(r.patientName) + '"></div>' +
      '<div class="field"><label class="f" for="r-an">AN</label><input class="inp" id="r-an" inputmode="numeric" value="' + esc(r.an) + '" placeholder="ถ้า Admit"></div>' +
      '<div class="field s2"><label class="f" for="r-r1">สิทธิการรักษา *</label><select class="inp" id="r-r1">' + rightsOpt(r.rights1, '— เลือกสิทธิ —') + '</select></div>' +
      '<div class="field s2"><label class="f" for="r-r2">สิทธิที่ 2</label><select class="inp" id="r-r2">' + rightsOpt(r.rights2, '— ไม่มี —') + '</select></div>' +
      '<div class="field"><label class="f" for="r-ad">วันที่ Admit</label><input class="inp" type="date" id="r-ad" value="' + esc(r.admitDate) + '"></div>' +
      '<div class="field"><label class="f" for="r-dc">วันที่ Discharge</label><input class="inp" type="date" id="r-dc" value="' + esc(r.dischargeDate) + '"></div>' +
      '<div class="field"><label class="f" for="r-ward">Ward</label><select class="inp" id="r-ward">' + wardOpt + '</select></div>' +
      '<div class="field"><label class="f">LOS (วัน)</label><input class="inp" id="r-los" disabled></div></div>') +
    sec(3, 'doctor', 'แพทย์', 'เลือกจากทะเบียนแพทย์ · หาไม่เจอกด "ค้นใน HRMi"', '<div class="grid g2"><div class="field"><label class="f">แพทย์ผู้ทำหัตถการ *</label><div id="r-d1"></div><div class="quick" id="r-d1q"></div></div><div class="field"><label class="f">แพทย์คนที่ 2</label><div id="r-d2"></div></div></div>') +
    sec(4, 'users', 'ทีมผู้ปฏิบัติงาน', '<span id="r-anes"></span>', '<div id="r-team">' + emptyHtml('เลือกหัตถการก่อน ระบบจะแสดงตำแหน่งตาม Mapping', 'info') + '</div>') +
    sec(5, 'file', 'Patho · หมายเหตุ', '', '<div class="fgrid"><div class="field s4"><label class="switch"><input type="checkbox" id="r-patho"' + (r.patho ? ' checked' : '') + '> ส่งชิ้นเนื้อตรวจ (Patho · DF5041)</label></div>' +
      '<div class="field" id="r-pf1"><label class="f" for="r-pcs">จำนวนชิ้นเนื้อ *</label><input class="inp" id="r-pcs" type="number" min="1" max="99" value="' + esc(r.pathoPieces) + '"></div>' +
      '<div class="field s3" id="r-pf2"><label class="f" for="r-pnote">หมายเหตุ Patho</label><input class="inp" id="r-pnote" value="' + esc(r.pathoNote) + '" placeholder="ไม่บังคับ"></div>' +
      '<div class="field s4"><label class="f" for="r-note">หมายเหตุเคส</label><input class="inp" id="r-note" value="' + esc(r.note) + '"></div></div>') +
    '</div><aside class="side-sum"><div class="card"><h3>' + ic('check') + ' ตรวจก่อนบันทึก</h3><div id="r-sum"></div>' +
    (r.editMsg && /เหตุผล/.test(r.editMsg) ? '<div class="field mt12"><label class="f" for="r-reason">เหตุผลการแก้ไข *</label><textarea class="inp" id="r-reason"></textarea></div>' : '') +
    '<button class="btn primary block lg mt12" id="r-save">' + ic('check') + (r.caseId ? ' บันทึกการแก้ไข' : ' บันทึกเคส') + '</button>' +
    (r.caseId ? '' : '<label class="switch mt12 small"><input type="checkbox" id="r-keep"' + (localStorage.getItem('sp_keep') === '1' ? ' checked' : '') + '> บันทึกต่อโดยคงวันที่ หัตถการ แพทย์ และทีมไว้</label>') +
    '<button class="btn ghost block mt8" id="r-clear">' + ic('undo') + ' ล้างฟอร์ม</button></div></aside></div>';

  // ประเภท (หน่วย)
  $$('#r-unit button').forEach(function (b) {
    b.onclick = function () {
      if (r.unitId === b.dataset.u) return;
      r.unitId = b.dataset.u; $$('#r-unit button').forEach(function (x) { x.classList.toggle('on', x === b); });
      if (r.hsCode && (procOf(r.hsCode) || {}).unitId !== r.unitId) { r.hsCode = ''; r.team = {}; }
      drawHs(); drawTeam(); refreshSum(); setTimeout(function () { if (HSC) HSC.focus(); }, 30);
    };
  });
  drawHs();
  // แพทย์
  ['doctor1', 'doctor2'].forEach(function (k) {
    var o = { doctor: true, get unit() { return r.unitId; }, get date() { return r.caseDate; } };
    combo($('#r-' + (k === 'doctor1' ? 'd1' : 'd2')), {
      placeholder: k === 'doctor1' ? 'พิมพ์ชื่อแพทย์ เช่น สุรพล หรือ พ.สุรพล' : 'ไม่บังคับ', value: r[k], valueText: r[k] ? pname(r[k]) : '',
      items: function (q) { o.exclude = {}; o.exclude[r[k === 'doctor1' ? 'doctor2' : 'doctor1']] = 1; return personItems(q, o); },
      more: function (q) { return hrmiItems(q, o); },
      onPick: function (x) { r[k] = x.v; PEOPLE[x.v] = { name: x.label }; if (k === 'doctor1') pushRecentDoc(x.v, x.label); drawDocQuick(); refreshSum(); },
      onClear: function () { r[k] = ''; drawDocQuick(); refreshSum(); }
    });
  });
  var drawDocQuick = function () {
    var q = recentDocs().filter(function (d) { return d.e !== r.doctor1 && (!regOf(d.e) || !personState(regOf(d.e), r.caseDate).block); }).slice(0, 5);
    $('#r-d1q').innerHTML = q.length ? '<span class="tiny muted">ล่าสุด:</span>' + q.map(function (d) { PEOPLE[d.e] = PEOPLE[d.e] || { name: d.n }; return '<button type="button" data-e="' + esc(d.e) + '">' + esc(shortName(d.n)) + '</button>'; }).join('') : '';
    $$('#r-d1q button').forEach(function (b) { b.onclick = function () { r.doctor1 = b.dataset.e; drawRec($('#page')); }; });
  };
  drawDocQuick();
  // ช่องทั่วไป
  var bind = function (id, k, ev) { $(id).addEventListener(ev || 'input', function () { r[k] = this.type === 'checkbox' ? this.checked : this.value; refreshSum(); }); };
  bind('#r-hn', 'hn'); bind('#r-pn', 'patientName'); bind('#r-an', 'an'); bind('#r-r1', 'rights1', 'change'); bind('#r-r2', 'rights2', 'change');
  bind('#r-ad', 'admitDate', 'change'); bind('#r-dc', 'dischargeDate', 'change'); bind('#r-ward', 'ward', 'change'); bind('#r-pcs', 'pathoPieces'); bind('#r-pnote', 'pathoNote'); bind('#r-note', 'note');
  $('#r-date').addEventListener('change', function () { r.caseDate = this.value; dateTxt(); renderSeats(); drawDocQuick(); refreshSum(); });
  var dateTxt = function () { var d = r.caseDate; $('#r-datetxt').textContent = d ? ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][new Date(d + 'T00:00:00').getDay()] + ' ' + thDate(d) : ''; };
  dateTxt();
  $('#r-patho').onchange = function () { r.patho = this.checked; $('#r-pf1').style.display = $('#r-pf2').style.display = r.patho ? '' : 'none'; if (r.patho) $('#r-pcs').focus(); refreshSum(); };
  $('#r-pf1').style.display = $('#r-pf2').style.display = r.patho ? '' : 'none';
  // ค้นชื่อผู้ป่วยจาก HN
  var lastHn = '';
  var findPat = function (force) {
    var hn = $('#r-hn').value.trim(); if (!/^[0-9\/]{3,15}$/.test(hn) || (!force && (hn === lastHn || $('#r-pn').value.trim()))) return;
    lastHn = hn; $('#r-pmsg').textContent = 'กำลังค้นชื่อ…';
    api('patInfo', { type: 'hn', value: hn }).then(function (d) {
      if (d.found) { $('#r-pn').value = r.patientName = d.patientName; $('#r-pmsg').innerHTML = '<span style="color:var(--ok)">✓ จากระบบโรงพยาบาล</span>'; }
      else $('#r-pmsg').textContent = 'ไม่พบ HN นี้ · กรอกชื่อเองได้';
      refreshSum();
    }).catch(function (e) { $('#r-pmsg').textContent = e.message; });
  };
  $('#r-hn').addEventListener('blur', function () { findPat(false); });
  $('#r-hn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); findPat(true); } });
  $('#r-find').onclick = function () { findPat(true); };
  $('#r-save').onclick = function () { saveRec(this, false); };
  $('#r-clear').onclick = function () { confirmBox('ล้างฟอร์ม', 'ล้างข้อมูลที่กรอกไว้ทั้งหมด?', 'ล้าง').then(function (y) { if (y) { REC = blankRec(); location.hash = '#/record'; drawRec($('#page')); } }); };
  var kp = $('#r-keep'); if (kp) kp.onchange = function () { try { localStorage.setItem('sp_keep', this.checked ? '1' : '0'); } catch (e) { } };
  drawTeam(); refreshSum();
  if (!r.caseId) setTimeout(function () { if (!r.unitId) { var b = $('#r-unit button'); if (b) b.focus(); } else if (!r.hsCode && HSC) HSC.focus(); else $('#r-hn').focus(); }, 60);
}
var HSC = null;
function drawHs() {
  var r = REC, p = procOf(r.hsCode);
  HSC = combo($('#r-hs'), {
    disabled: !r.unitId, placeholder: r.unitId ? 'พิมพ์รหัส เช่น 5054 หรือชื่อ เช่น ส่องกล้อง' : 'เลือกประเภทก่อน', value: r.hsCode, valueText: p ? p.hsCode + ' · ' + p.name : '',
    items: procItems,
    onPick: function (x) { r.hsCode = x.v; drawTeam(); refreshSum(); setTimeout(function () { var h = $('#r-hn'); if (h && !h.value) h.focus(); }, 30); },
    onClear: function () { r.hsCode = ''; drawTeam(); refreshSum(); }
  });
  $('#r-hsinfo').innerHTML = r.unitId ? '<span class="tiny muted">' + ic('info') + ' หน่วย ' + esc(unitOf(r.unitId).name) + ' มี ' + unitProcs(r.unitId).length + ' หัตถการ</span>' : '';
}

function seatsOf(hs) { return (M().seats[hs] || []).slice().sort(function (a, b) { return a.seq - b.seq; }); }
function usedMain(exceptSeq) { var u = {}; seatsOf(REC.hsCode).forEach(function (x) { if (x.kind !== 'SUPPORT' && x.seq !== exceptSeq) (REC.team[x.seq] || []).forEach(function (e) { u[e] = 1; }); }); return u; }
function drawTeam() {
  var r = REC, box = $('#r-team'), p = procOf(r.hsCode);
  if (!box) return;
  $('#r-anes').innerHTML = p ? uchip(p.unitId) + ' ดมยา <b>' + esc(p.anesthesia) + '</b>' : '';
  if (!p) { box.innerHTML = emptyHtml('เลือกหัตถการก่อน ระบบจะแสดงตำแหน่งตาม Mapping', 'info'); return; }
  var seats = seatsOf(r.hsCode);
  if (!seats.length) { box.innerHTML = '<div class="note err">' + ic('alert') + '<div>หัตถการนี้ยังไม่มี Mapping ทีม — แจ้งแอดมิน</div></div>'; return; }
  Object.keys(r.team).forEach(function (k) { if (!seats.some(function (s) { return String(s.seq) === String(k); })) delete r.team[k]; });
  box.innerHTML = '<div class="seats">' + seats.map(function (s) {
    return '<div class="seat" data-seq="' + s.seq + '"><div class="sh"><div class="grow"><b>' + esc(s.seat) + '</b>' + (s.kind === 'SUPPORT' ? ' <span class="chip gray">บทบาทเสริม</span>' : '') + (s.flag ? ' <span class="chip warnf" title="' + esc(s.flag) + '">' + ic('flag') + 'ตรวจ Mapping</span>' : '') +
      '<div class="code">' + esc(s.hrCode) + ' · ' + esc(s.codeName) + (money() ? ' · ' + baht(s.rate) + ' บาท' : '') + '</div></div><span class="cnt" data-cnt>0/' + s.maxCount + '</span></div>' +
      '<div class="picked" data-picked></div><div data-pk class="mt8"></div><div class="quick" data-quick></div></div>';
  }).join('') + '</div><p class="tiny muted mt8">' + ic('info') + ' รายชื่อเรียงตามคนที่เคยเบิกตำแหน่งนี้ก่อน · คนเดียวรับบทบาทหลักได้ 1 ตำแหน่งต่อเคส · ล้างเครื่องมือ/เวรเปล รับร่วมกับบทบาทหลักได้ · หาไม่เจอกด "ค้นในรายชื่อ HRMi ทั้งหมด"</p>';
  seats.forEach(function (s) {
    var el = $('[data-seq="' + s.seq + '"]', box);
    var o = { hrCode: s.hrCode, get unit() { return r.unitId; }, get date() { return r.caseDate; } };
    var ex = function () { var x = {}; (r.team[s.seq] || []).forEach(function (e) { x[e] = 1; }); if (s.kind !== 'SUPPORT') Object.assign(x, usedMain(s.seq)); return x; };
    combo($('[data-pk]', el), { keepOpen: true, placeholder: 'เพิ่มคน: พิมพ์ชื่อ/รหัส หรือกด ▾',
      items: function (q) { o.exclude = ex(); return personItems(q, o); },
      more: function (q) { o.exclude = ex(); return hrmiItems(q, o); },
      onPick: function (x) { PEOPLE[x.v] = { name: x.label }; addToSeat(s, x.v); } });
  });
  renderSeats();
}
function addToSeat(s, emp) {
  var l = REC.team[s.seq] = REC.team[s.seq] || [];
  if (l.indexOf(emp) >= 0) return;
  if (l.length >= s.maxCount) { toast('ตำแหน่ง "' + s.seat + '" ได้สูงสุด ' + s.maxCount + ' คน', 'warn'); return; }
  if (s.kind !== 'SUPPORT') {
    var other = seatsOf(REC.hsCode).filter(function (x) { return x.kind !== 'SUPPORT' && x.seq !== s.seq && (REC.team[x.seq] || []).indexOf(emp) >= 0; })[0];
    if (other) { toast(pname(emp) + ' อยู่ในบทบาทหลัก "' + other.seat + '" แล้ว', 'warn'); return; }
  }
  var st = personState(regOf(emp), REC.caseDate); if (st.block) { toast(pname(emp) + ' ' + st.text + ' — เลือกได้เฉพาะหัตถการที่ทำก่อนวันพ้นสภาพ', 'err'); return; }
  l.push(emp); renderSeats(); refreshSum();
}
function renderSeats() {
  var p = procOf(REC.hsCode); if (!p) return;
  seatsOf(REC.hsCode).forEach(function (s) {
    var el = $('#r-team [data-seq="' + s.seq + '"]'); if (!el) return;
    var l = REC.team[s.seq] || [];
    $('[data-picked]', el).innerHTML = l.map(function (e) { var st = personState(regOf(e), REC.caseDate); return '<span class="pp' + (st.block ? ' bad' : st.warn ? ' warn' : '') + '"' + (st.text ? ' title="' + esc(st.text) + '"' : '') + '>' + esc(pname(e)) + ' <small>' + esc(e) + '</small>' + (st.text ? ' <small class="pst">' + esc(st.text) + '</small>' : '') + '<button type="button" data-rm="' + esc(e) + '" title="นำออก" aria-label="นำออก">' + ic('x') + '</button></span>'; }).join('');
    var full = l.length >= s.maxCount;
    $('[data-cnt]', el).textContent = l.length + '/' + s.maxCount;
    $('[data-cnt]', el).className = 'cnt' + (full ? ' full' : '');
    el.classList.toggle('req-miss', s.required && !l.length);
    $('[data-pk]', el).style.display = full ? 'none' : '';
    var ex = {}; l.forEach(function (e) { ex[e] = 1; }); if (s.kind !== 'SUPPORT') Object.assign(ex, usedMain(s.seq));
    var sug = full ? [] : regSearch('', { hrCode: s.hrCode, unit: REC.unitId, date: REC.caseDate, exclude: ex }).filter(function (x) { return x.cnt > 0 && !x.state.block; }).slice(0, 6);
    $('[data-quick]', el).innerHTML = sug.length ? '<span class="tiny muted">บ่อย:</span>' + sug.map(function (t) { return '<button type="button" data-q="' + esc(t.e) + '" title="' + esc(t.n + ' · เคยเบิกตำแหน่งนี้ ' + t.cnt + ' ครั้ง') + '">' + esc(stripTitle(t.n)) + '</button>'; }).join('') : '';
    $$('[data-rm]', el).forEach(function (b) { b.onclick = function () { REC.team[s.seq] = l.filter(function (x) { return x !== b.dataset.rm; }); renderSeats(); refreshSum(); }; });
    $$('[data-q]', el).forEach(function (b) { b.onclick = function () { PEOPLE[b.dataset.q] = PEOPLE[b.dataset.q] || { name: regOf(b.dataset.q).n }; addToSeat(s, b.dataset.q); }; });
  });
}
function recIssues() {
  var r = REC, out = [], p = procOf(r.hsCode);
  if (!r.caseDate) out.push(['err', 'ระบุวันที่ทำหัตถการ']); else if (r.caseDate > today()) out.push(['err', 'วันที่ต้องไม่เกินวันนี้']);
  if (!r.unitId) out.push(['err', 'เลือกประเภท (หน่วย)']);
  if (!p) out.push(['err', 'เลือกหัตถการ']);
  if (!/^[0-9\/]{3,15}$/.test(String(r.hn).trim())) out.push(['err', 'กรอก HN']);
  if (String(r.patientName).trim().length < 3) out.push(['err', 'กรอกชื่อผู้ป่วย']);
  if (!r.rights1) out.push(['err', 'เลือกสิทธิการรักษา']);
  if (!r.doctor1) out.push(['err', 'เลือกแพทย์']);
  if (r.dischargeDate && !r.admitDate) out.push(['err', 'กรอกวันที่ Admit']);
  if (r.admitDate && r.dischargeDate && r.dischargeDate < r.admitDate) out.push(['err', 'Discharge ต้องไม่ก่อน Admit']);
  if (r.an && !/^\d{3,12}$/.test(String(r.an).trim())) out.push(['err', 'AN ต้องเป็นตัวเลข']);
  if (r.admitDate && !r.an) out.push(['warn', 'มีวันที่ Admit แต่ยังไม่กรอก AN']);
  if (r.patho && !(+r.pathoPieces >= 1 && +r.pathoPieces <= 99)) out.push(['err', 'กรอกจำนวนชิ้นเนื้อ']);
  var people = [r.doctor1, r.doctor2]; Object.keys(r.team).forEach(function (k) { people = people.concat(r.team[k] || []); });
  people.filter(function (e, i, a) { return e && a.indexOf(e) === i; }).forEach(function (e) { var st = personState(regOf(e), r.caseDate); if (st.block) out.push(['err', pname(e) + ' ' + st.text + ' (ทำหัตถการได้ก่อนวันนั้นเท่านั้น)']); else if (st.warn) out.push(['warn', pname(e) + ' · ' + st.text]); });
  if (p) seatsOf(r.hsCode).forEach(function (s) { var n = (r.team[s.seq] || []).length; if (s.required && !n) out.push(['err', 'ตำแหน่ง "' + s.seat + '" ยังว่าง']); else if (n < s.maxCount) out.push(['warn', s.seat + ' ' + n + '/' + s.maxCount + ' คน']); });
  var ym = String(r.caseDate).slice(0, 7), rd = S.boot.round || {};
  if (!r.caseId && rd.previous && ym === rd.previous.payRound && RST_ORDER.indexOf(rd.previous.status) >= 3) out.push(['info', 'รอบ ' + thYm(ym) + ' ส่ง HR แล้ว → เคสนี้จะเป็น "ตกเบิก" ในรอบถัดไป']);
  return out;
}
function refreshSum() {
  var r = REC, box = $('#r-sum'); if (!box) return;
  var p = procOf(r.hsCode), los = r.admitDate && r.dischargeDate ? daysBetween(r.admitDate, r.dischargeDate) : '';
  if ($('#r-los')) $('#r-los').value = los === '' ? '' : los;
  var comp = 0, n = 0; if (p) seatsOf(r.hsCode).forEach(function (s) { var k = (r.team[s.seq] || []).length; n += k; comp += k * s.rate; });
  var iss = recIssues(), errs = iss.filter(function (x) { return x[0] === 'err'; }).length;
  box.innerHTML = '<div class="sumrow"><span class="muted">วันที่</span><b>' + (r.caseDate ? thDate(r.caseDate) : '—') + '</b></div>' +
    '<div class="sumrow"><span class="muted">ประเภท</span><b>' + (r.unitId ? uchip(r.unitId) : '—') + '</b></div>' +
    '<div class="sumrow"><span class="muted">หัตถการ</span><b class="code">' + (p ? esc(p.hsCode) : '—') + '</b></div>' +
    '<div class="sumrow"><span class="muted">ผู้ปฏิบัติงาน</span><b>' + n + ' คน</b></div>' +
    (money() ? '<div class="sumrow"><span class="muted">ค่าตอบแทนรวม</span><span class="big">' + baht(comp) + '</span></div>' : '') +
    '<div class="issues">' + (iss.length ? iss.map(function (x) { return '<div class="iss ' + x[0] + '">' + ic(x[0] === 'err' ? 'alert' : 'info') + '<span>' + esc(x[1]) + '</span></div>'; }).join('') : '<div class="iss ok">' + ic('check') + '<span>พร้อมบันทึก</span></div>') + '</div>';
  var b = $('#r-save'); if (b) { b.disabled = errs > 0; b.title = errs ? 'ยังมี ' + errs + ' รายการที่ต้องแก้' : ''; }
}
function recPayload(confirmDup) {
  var r = REC, team = Object.keys(r.team).map(function (k) { return { seq: +k, empCodes: r.team[k] }; });
  return { caseId: r.caseId || '', version: r.version || '', caseDate: r.caseDate, hsCode: r.hsCode, hn: String(r.hn).trim(), patientName: String(r.patientName).trim(), rights1: r.rights1, rights2: r.rights2, an: r.an,
    admitDate: r.admitDate, dischargeDate: r.dischargeDate, ward: r.ward, doctor1: r.doctor1, doctor2: r.doctor2, patho: !!r.patho, pathoPieces: r.pathoPieces, pathoNote: r.pathoNote, note: r.note, team: team,
    confirmDup: !!confirmDup, reason: $('#r-reason') ? $('#r-reason').value.trim() : '' };
}
function saveRec(btn, confirmDup) {
  busy(btn, true, 'กำลังบันทึก');
  api('saveCase', recPayload(confirmDup)).then(function (d) {
    busy(btn, false);
    if (d.needConfirm) {
      var x = d.dup;
      return confirmBox('พบเคสซ้ำ', 'HN <b>' + esc(REC.hn) + '</b> หัตถการ <b>' + esc(REC.hsCode) + '</b> วันที่ ' + thDate(REC.caseDate) + ' ถูกบันทึกแล้ว<br><span class="small muted">เคส ' + esc(x.caseId) + ' · โดย ' + esc(x.createdByName || x.createdBy) + ' · ' + thDate(x.createdAt, true) + '</span><br><br>ถ้าเป็นการทำหัตถการซ้ำจริง (คนละครั้ง) กด "บันทึกซ้ำ" — ระบบจะเก็บประวัติไว้', 'บันทึกซ้ำ', 'danger')
        .then(function (y) { if (y) saveRec(btn, true); });
    }
    S.cache = {};
    var c = d.case;
    toast((REC.caseId ? 'บันทึกการแก้ไขแล้ว' : 'บันทึกเคสแล้ว') + ' · ' + c.caseId + (d.late ? ' · ตกเบิก รอบ ' + thYm(d.payRound) : ''), 'ok', 4500);
    (d.warns || []).forEach(function (w) { toast(w, 'warn', 8000); });
    loadRegistry().catch(function () { });
    if (REC.caseId) { location.hash = '#/cases/' + c.payRound; return; }
    var keep = $('#r-keep') && $('#r-keep').checked;
    REC = keep ? blankRec(REC) : blankRec();
    drawRec($('#page'));
    showLastSaved(c, d);
    window.scrollTo(0, 0);
  }).catch(function (e) { busy(btn, false); errToast(e); });
}
function showLastSaved(c, d) {
  var n = document.createElement('div'); n.className = 'note ok mb12'; n.innerHTML = ic('check') + '<div>บันทึกล่าสุด: <b>' + esc(c.caseId) + '</b> · HN ' + esc(c.hn) + ' · ' + esc(c.hsCode) + ' · ' + thDate(c.caseDate) + (d.late ? ' · <span class="chip late">ตกเบิก → ' + esc(thYm(d.payRound)) + '</span>' : '') + ' &nbsp;<a href="#" id="ls-open">ดูเคส</a></div>';
  $('#page').prepend(n); $('#ls-open').onclick = function (e) { e.preventDefault(); openCase(c.caseId); };
}

/* =================================================================== รายการเคส */
var CASE_IDS = [], CL = { sort: 'date', dir: -1, shown: 0, rows: [] };
/* =================================================================== รายการเคส (รุ่น 2569-12-02.3 · กรองช่วงเวลา/มิติอิสระ · คำนวณบนเครื่อง) */
PAGES.cases = function () {
  var st = getFST();
  var pg = shell('รายการเคส', 'กรองได้ตามช่วงวันที่ เดือน ไตรมาส ปีงบ และตัวกรองอื่น · กดที่แถวเพื่อดูรายละเอียด', isRecorder() ? '<a class="btn primary" href="#/record">' + ic('plus') + '<span class="hide-sm"> บันทึกเคสใหม่</span></a>' : '');
  pg.innerHTML = '<div id="c-fb"></div><div id="c-list">' + listSkeleton() + '</div>';
  var draw = function () {
    if (!$('#c-list')) return;
    filterBar($('#c-fb'), st, { search: true, onChange: draw, onSearch: function () { drawCases(st); }, rowsForCounts: function () { return rowsInPeriod(st.P, periodRange(st.P)); },
      extra: '<button class="btn sm" id="c-xls" title="ส่งออกเฉพาะเคสตามตัวกรอง">' + ic('download') + '<span class="hide-sm"> Excel</span></button>' });
    $('#c-xls').onclick = function () { exportCasesXlsx(this); };
    drawCases(st);
  };
  loadFacts(draw).catch(function (e) { $('#c-list').innerHTML = emptyHtml(e.message, 'alert'); });
};
function listSkeleton() { return '<div class="card">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div class="sk-row"><i class="sk"></i><i class="sk"></i><i class="sk w2"></i><i class="sk w2"></i><i class="sk"></i></div>'; }).join('') + '</div>'; }
function caseSortKey(x, k) {
  switch (k) {
    case 'unit': return unitOf(x.unitId).sort + '|' + x.caseDate;
    case 'hn': return x.hn; case 'hs': return x.hsCode; case 'doc': return docName(x.doctor1); case 'team': return x.teamN; case 'comp': return x.comp;
    default: return x.caseDate + '|' + x.caseId;
  }
}
function drawCases(st) {
  var box = $('#c-list'); if (!box || !FACTS.rows) return;
  var r = periodRange(st.P), rows = applyF(rowsInPeriod(st.P, r), st.F), k = CL.sort, dir = CL.dir;
  rows.sort(function (a, b) { var x = caseSortKey(a, k), y = caseSortKey(b, k); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
  CL.rows = rows; CASE_IDS = rows.map(function (x) { return x.caseId; });
  if (!rows.length) { box.innerHTML = '<div class="card empty-big rise">' + ic('case') + '<h3>ไม่พบเคสตามเงื่อนไข</h3><div class="muted">' + esc(r.label) + (activeCount(st.F) || st.F.q ? ' · มีตัวกรองอยู่ ' + (activeCount(st.F) + (st.F.q ? 1 : 0)) + ' รายการ' : '') + '</div></div>'; return; }
  var sm = dSum(rows), rs = {}; rows.forEach(function (x) { rs[x.payRound] = roundSt(x.payRound); });
  var rk = Object.keys(rs).sort().reverse(), th = function (key, label, cls) { return '<th class="srt ' + (cls || '') + (k === key ? ' on' : '') + '" data-s="' + key + '">' + label + (k === key ? (dir < 0 ? ' ↓' : ' ↑') : '') + '</th>'; };
  box.innerHTML = '<div class="listbar rise"><span class="lb-n"><b class="num" data-n="' + sm.cases + '">' + nf(sm.cases) + '</b> เคส · <b class="num">' + nf(sm.patients) + '</b> ราย</span>' +
    (sm.issue ? '<button class="chip flag" id="c-issue">' + ic('alert') + nf(sm.issue) + ' มีข้อสังเกต</button>' : '') +
    (rk.length <= 4 ? rk.map(function (p) { return '<span class="muted small">รอบ ' + shortYm(p) + ' ' + stChip(rs[p]) + '</span>'; }).join('') : '<span class="muted small">' + rk.length + ' รอบจ่าย</span>') +
    (money() ? '<span class="grow r">ค่าตอบแทนรวม <b class="num">' + baht(sm.comp) + '</b> บาท</span>' : '') + '</div>' +
    '<div class="tbl rise"><table class="t clist"><thead><tr>' + th('date', 'วันที่') + th('unit', 'หน่วย') + th('hn', 'ผู้ป่วย') + th('hs', 'หัตถการ') + th('doc', 'แพทย์') + th('team', 'ทีม', 'c') + (money() ? th('comp', 'บาท', 'r') : '') + '<th>สถานะ</th></tr></thead><tbody id="c-tb"></tbody></table><div id="c-more"></div></div>';
  CL.shown = 0; moreCases();
  $$('th.srt', box).forEach(function (h) { h.onclick = function () { var s = h.dataset.s; if (CL.sort === s) CL.dir = -CL.dir; else { CL.sort = s; CL.dir = s === 'date' || s === 'comp' || s === 'team' ? -1 : 1; } drawCases(st); }; });
  if ($('#c-issue')) $('#c-issue').onclick = function () { st.F.flagged = 'y'; saveFST(); PAGES.cases(); };
  $('#c-tb').onclick = function (e) { var tr = e.target.closest('tr[data-id]'); if (tr) openCase(tr.dataset.id, CASE_IDS); };
}
function caseRowHtml(x, i) {
  var af = actFlags(x.flagList), blk = af.some(function (f) { return BLOCK[f]; }), p = procOf(x.hsCode);
  var stt = (x.late ? '<span class="chip late">ตกเบิก ' + shortYm(x.payRound) + '</span>' : '') +
    (af.length ? '<span class="chip ' + (blk ? 'flag' : 'warnf') + '" title="' + esc(af.map(function (f) { return FLAG_TH[f] || f; }).join(' · ')) + '">' + ic(blk ? 'alert' : 'flag') + af.length + ' ข้อสังเกต</span>' : '') +
    (x.patho ? '<span class="chip gray" title="ส่งชิ้นเนื้อ">Patho</span>' : '') + (x.source === 'OLD' ? '<span class="chip gray" title="ย้ายจากระบบเดิม">ระบบเดิม</span>' : '') + (x.source === 'LEGACY' ? '<span class="chip gray" title="ข้อมูลก่อน เม.ย. 69 (อ่านอย่างเดียว)">ก่อนระบบ</span>' : '') +
    (!x.late && !af.length ? stChip(roundSt(x.payRound)) : '');
  return '<tr class="click' + (blk ? ' flagrow' : '') + ' rr" style="--d:' + Math.min(i, 20) * 18 + 'ms" data-id="' + esc(x.caseId) + '">' +
    '<td data-l="วันที่" class="nowrap">' + thDate(x.caseDate) + '</td><td data-l="หน่วย">' + uchip(x.unitId) + '</td>' +
    '<td data-l="ผู้ป่วย" class="cell2"><b class="num">' + esc(x.hn || '—') + '</b><span class="ell">' + esc(x.pname) + (x.an ? ' <span class="muted tiny">AN ' + esc(x.an) + '</span>' : '') + '</span></td>' +
    '<td data-l="หัตถการ" class="cell2"><b class="code">' + esc(x.hsCode) + '</b><span class="ell" title="' + esc(p ? p.name : '') + '">' + esc(p ? p.name : '') + '</span></td>' +
    '<td data-l="แพทย์" class="ell1" title="' + esc(docName(x.doctor1)) + '">' + esc(shortName(docName(x.doctor1))) + '</td><td data-l="ทีม" class="c num">' + (x.teamN || '—') + '</td>' +
    (money() ? '<td data-l="บาท" class="r num">' + baht(x.comp) + '</td>' : '') + '<td data-l="สถานะ" class="stt">' + (stt || '<span class="muted tiny">—</span>') + '</td></tr>';
}
function moreCases() {
  var tb = $('#c-tb'); if (!tb) return;
  var from = CL.shown, to = Math.min(CL.rows.length, from + (from ? 200 : 120));
  tb.insertAdjacentHTML('beforeend', CL.rows.slice(from, to).map(function (x, i) { return caseRowHtml(x, i); }).join(''));
  CL.shown = to;
  var mb = $('#c-more');
  if (CL.shown < CL.rows.length) {
    mb.innerHTML = '<button class="btn block ghost" id="c-morebtn">แสดงเพิ่ม (' + nf(CL.shown) + ' / ' + nf(CL.rows.length) + ')</button>';
    $('#c-morebtn').onclick = moreCases;
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); moreCases(); } }, { rootMargin: '400px' }); io.observe(mb); }
  } else mb.innerHTML = CL.rows.length > 30 ? '<div class="tiny muted c pad8">แสดงครบ ' + nf(CL.rows.length) + ' เคส</div>' : '';
}
/** Excel รายการเคสตามตัวกรอง (รายละเอียดครบ · ดึงจากหลังบ้านตามเลขเคส) */
function exportCasesXlsx(btn) {
  var rows = CL.rows || []; if (!rows.length) return toast('ไม่มีข้อมูล', 'warn');
  var ids = rows.filter(function (x) { return x.source !== 'LEGACY'; }).map(function (x) { return x.caseId; });
  busy(btn, true);
  var chunks = []; for (var i = 0; i < ids.length; i += 2500) chunks.push(ids.slice(i, i + 2500));
  Promise.all(chunks.map(function (c) { return api('casesByIds', { ids: c }); })).then(function (parts) {
    var full = {}; parts.forEach(function (p) { p.forEach(function (x) { full[x.caseId] = x; }); });
    var head = ['เลขเคส', 'วันที่', 'หน่วย', 'HN', 'ผู้ป่วย', 'สิทธิ', 'สิทธิที่ 2', 'AN', 'Admit', 'Discharge', 'LOS', 'Ward', 'รหัสหัตถการ', 'หัตถการ', 'ดมยา', 'แพทย์', 'แพทย์ 2', 'Patho', 'ชิ้นเนื้อ', 'จำนวนทีม', 'ทีม (รหัสรายได้:รหัสพนักงาน)'].concat(money() ? ['ค่าตอบแทน'] : []).concat(['รอบจ่าย', 'สถานะรอบ', 'ตกเบิก', 'ข้อสังเกต', 'หมายเหตุ', 'แหล่งข้อมูล']);
    var out = rows.map(function (f) {
      var x = full[f.caseId] || {}, p = procOf(f.hsCode);
      return [f.caseId, f.caseDate, f.unitId, f.hn, f.pname, f.rights1, f.rights2, f.an, x.admitDate || '', x.dischargeDate || '', f.los === '' ? '' : +f.los, f.ward, f.hsCode, p ? p.name : '', f.anesthesia, docName(f.doctor1), docName(f.doctor2), f.patho ? 'ส่ง' : '', f.pieces || '', f.teamN || '', x.team || '']
        .concat(money() ? [f.comp] : []).concat([f.payRound, RST_TH[roundSt(f.payRound)] || '', f.late ? 'ใช่' : '', actFlags(f.flagList).map(function (z) { return FLAG_TH[z] || z; }).join(', '), x.note || '', { SYS: 'ระบบนี้', OLD: 'ระบบเดิม', LEGACY: 'ก่อนระบบ' }[f.source] || f.source]);
    });
    var st = getFST(), r = periodRange(st.P);
    var aoa = [['รายการเคส SMC-Procedure · ' + r.label + ' · ' + (st.P.basis === 'pay' ? 'ตามรอบจ่าย' : 'ตามวันทำหัตถการ') + (activeCount(st.F) ? ' · ตัวกรอง ' + activeCount(st.F) + ' รายการ' : '')], head].concat(out); aoa.push([]); aoa.push([printedLine('X')]);
    var ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new();
    ws['!cols'] = head.map(function (h, i) { return { wch: [16, 11, 7, 10, 24, 18, 14, 10, 11, 11, 5, 7, 10, 34, 5, 24, 20, 6, 6, 6, 40][i] || 12 }; });
    XLSX.utils.book_append_sheet(wb, ws, 'เคส');
    XLSX.writeFile(wb, 'SMC-Procedure_เคส_' + r.from + '_ถึง_' + r.to + '.xlsx');
    busy(btn, false); toast('ส่งออก ' + nf(out.length) + ' เคส', 'ok');
    api('logExport', { payRound: r.from.slice(0, 7), kind: 'casesXlsx', detail: { rows: out.length, from: r.from, to: r.to, ref: LAST_PRINT.ref } }).catch(function () { });
  }).catch(function (e) { busy(btn, false); errToast(e); });
}
function actFlags(fl) { return (fl || []).filter(function (f) { return f && !INFO_FLAGS[f]; }); }

/* =================================================================== ป๊อปอัปรายละเอียดเคส (กลางจอ · เลื่อนเคสก่อน/ถัดไปได้) */
function openCase(id, ids) {
  ids = ids || [id];
  var old = $('.modal-bg.case-pop'); if (old) old.remove();
  var ui = modal({ title: 'เคส <span id="cp-id">' + esc(id) + '</span>', body: '<div id="cp-b">' + loadingHtml() + '</div>', cls: 'case', buttons: [] });
  ui.el.classList.add('case-pop');
  var mh = $('.mh', ui.el);
  mh.insertAdjacentHTML('beforeend', '');
  var nav = document.createElement('div'); nav.className = 'cp-nav';
  nav.innerHTML = '<button class="btn sm ghost" id="cp-prev" title="เคสก่อนหน้า (←)">' + ic('chevl') + '</button><span class="tiny muted" id="cp-pos"></span><button class="btn sm ghost" id="cp-next" title="เคสถัดไป (→)">' + ic('chev', 'rot') + '</button>';
  mh.insertBefore(nav, $('[data-x]', mh));
  var cur = ids.indexOf(id);
  var show = function (k) {
    cur = k; var cid = ids[k]; $('#cp-id', ui.el).textContent = cid;
    $('#cp-pos', ui.el).textContent = ids.length > 1 ? (k + 1) + ' / ' + ids.length : '';
    $('#cp-prev', ui.el).disabled = k <= 0; $('#cp-next', ui.el).disabled = k >= ids.length - 1;
    nav.style.display = ids.length > 1 ? '' : 'none';
    $('#cp-b', ui.el).innerHTML = loadingHtml();
    api('getCase', { caseId: cid }).then(function (c) { if (ids[cur] === cid) drawCasePop(ui, c); }).catch(function (e) { $('#cp-b', ui.el).innerHTML = emptyHtml(e.message, 'alert'); });
  };
  $('#cp-prev', ui.el).onclick = function () { if (cur > 0) show(cur - 1); };
  $('#cp-next', ui.el).onclick = function () { if (cur < ids.length - 1) show(cur + 1); };
  var onKey = function (e) { if (!document.body.contains(ui.el)) return document.removeEventListener('keydown', onKey); if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName)) return; if (e.key === 'ArrowLeft') $('#cp-prev', ui.el).click(); if (e.key === 'ArrowRight') $('#cp-next', ui.el).click(); };
  document.addEventListener('keydown', onKey);
  show(cur < 0 ? 0 : cur);
}
var FLAG_HELP = {
  NAME_FIXED: 'เคสนี้ย้ายมาจากระบบเดิม ซึ่งเก็บรายชื่อทีมเป็น "ชื่อ" ไม่มีรหัสพนักงาน ตอนย้ายข้อมูลระบบจึงหารหัสพนักงานจากชื่อให้อัตโนมัติ (เช่น คนที่เปลี่ยนนามสกุล) — เป็นข้อมูลบอกที่มาเท่านั้น ไม่ต้องแก้ไขอะไร',
  R105_SWAP: 'ระบบเดิมบันทึกรหัส R105-5 กับ R105-6 สลับกัน (อัตราเท่ากัน ยอดเงินไม่ต่าง) — ตกลงไว้ว่าไม่แก้ย้อนหลัง',
  AN_MISMATCH: 'ชนิดดมยาที่ระบบเดิมบันทึกไว้ ไม่ตรงกับรหัสหัตถการ — ระบบใหม่กำหนดจากรหัสหัตถการให้แล้ว',
  DUP_HN: 'มี HN นี้ หัตถการเดียวกัน วันเดียวกันอีกเคส ผู้บันทึกยืนยันแล้วว่าเป็นการทำซ้ำจริง'
};
function drawCasePop(ui, c) {
  var kv = function (k, v) { return '<div class="kv2"><span>' + k + '</span><b>' + (v || '<span class="muted">—</span>') + '</b></div>'; };
  var af = actFlags(c.flags), inf = (c.flags || []).filter(function (f) { return INFO_FLAGS[f]; });
  var bySeat = []; c.team.forEach(function (t) { var g = bySeat.filter(function (x) { return x.seq === t.seq; })[0]; if (!g) bySeat.push(g = { seq: t.seq, seat: t.seat, hrCode: t.hrCode, rate: t.rate, list: [] }); g.list.push(t); });
  $('#cp-b', ui.el).innerHTML = '<div class="cp-head">' + uchip(c.unitId) + stChip(c.round.status) + (c.late ? '<span class="chip late">ตกเบิก → ' + esc(thYm(c.payRound)) + '</span>' : '<span class="chip gray">รอบจ่าย ' + esc(thYm(c.payRound)) + '</span>') + (c.source === 'OLD' ? '<span class="chip gray">ย้ายจากระบบเดิม</span>' : '') + '</div>' +
    (af.length ? '<div class="note warn mt12">' + ic('flag') + '<div><b>ข้อสังเกต</b><br>' + af.map(function (f) { return '• ' + esc(FLAG_TH[f] || f); }).join('<br>') + '</div></div>' : '') +
    '<div class="cp-grid mt12"><div class="cp-box"><h4>' + ic('case') + ' หัตถการ</h4>' +
      kv('วันที่ทำ', thDate(c.caseDate)) + kv('หัตถการ', '<span class="code">' + esc(c.hsCode) + '</span><div class="tiny muted" style="font-weight:400">' + esc(c.hsName) + '</div>') + kv('ดมยา', esc(c.anesthesia)) +
      kv('แพทย์', esc(c.doctor1Name || c.doctor1) + (c.doctor2Name ? '<div style="font-weight:400">' + esc(c.doctor2Name) + '</div>' : '')) +
      kv('Patho', c.patho ? 'ส่ง ' + esc(c.pathoPieces) + ' ชิ้น' + (c.pathoNote ? ' · ' + esc(c.pathoNote) : '') : 'ไม่ส่ง') + kv('หมายเหตุ', esc(c.note)) + '</div>' +
    '<div class="cp-box"><h4>' + ic('user') + ' ผู้ป่วย</h4>' + kv('HN', '<span class="num">' + esc(c.hn) + '</span>') + kv('ชื่อ–สกุล', esc(c.patientName)) + kv('สิทธิ', esc(c.rights1) + (c.rights2 ? '<div style="font-weight:400">' + esc(c.rights2) + '</div>' : '')) +
      kv('AN', esc(c.an)) + kv('Ward', esc(c.ward)) + kv('Admit → D/C', c.admitDate ? thDate(c.admitDate) + ' → ' + (c.dischargeDate ? thDate(c.dischargeDate) : '…') + (c.los !== '' ? ' <span class="muted">(' + esc(c.los) + ' วัน)</span>' : '') : '') + '</div></div>' +
    '<div class="cp-box mt12"><h4>' + ic('users') + ' ทีม ' + c.team.length + ' คน' + (money() ? ' · <span class="num">' + baht(c.comp) + '</span> บาท' : '') + '</h4><div class="cp-team">' +
      bySeat.map(function (g) { return '<div class="cp-seat"><div class="cp-st"><b>' + esc(g.seat) + '</b><span class="tiny muted">' + esc(g.hrCode) + (money() && g.rate != null ? ' · ' + baht(g.rate) + ' บาท' : '') + '</span></div><div class="cp-ppl">' + g.list.map(function (t) { return '<span class="pp ro">' + esc(t.empName || '-') + ' <small>' + esc(t.empCode || 'ไม่มีรหัส') + '</small></span>'; }).join('') + '</div></div>'; }).join('') + '</div></div>' +
    (inf.length ? '<div class="note gray mt12">' + ic('info') + '<div><b>หมายเหตุข้อมูล (ไม่ต้องแก้ไข)</b>' + inf.map(function (f) { return '<div class="mt8">• ' + esc(FLAG_HELP[f] || FLAG_TH[f] || f) + '</div>'; }).join('') + '</div></div>' : '') +
    '<div class="cp-audit mt12">' + ic('history') + '<div>บันทึกโดย <b>' + esc(c.createdByName || c.createdBy) + '</b>' + (c.createdByName ? ' (' + esc(c.createdBy) + ')' : '') + ' เมื่อ ' + thDate(c.createdAt, true) + ' น.' +
      (c.updatedAt && c.updatedAt !== c.createdAt && c.updatedBy !== 'MIGRATE' ? '<br>แก้ไขล่าสุดโดย <b>' + esc(c.updatedByName || c.updatedBy) + '</b> เมื่อ ' + thDate(c.updatedAt, true) + ' น. · ครั้งที่ ' + c.version : '') + '</div></div>' +
    (!c.canEdit && c.editMsg ? '<div class="note warn mt12">' + ic('lock') + '<div class="small">' + esc(c.editMsg) + '</div></div>' : '') + '<div id="cd-h"></div>';
  var mf = $('.mf', ui.el); if (!mf) { mf = document.createElement('div'); mf.className = 'mf'; $('.modal', ui.el).appendChild(mf); }
  mf.innerHTML = '<button class="btn ghost" id="cd-hist">' + ic('history') + ' ประวัติ</button><span class="grow"></span>' +
    (c.canEdit && isRecorder() ? '<button class="btn danger" id="cd-del">' + ic('trash') + '<span class="hide-sm"> ลบ</span></button><button class="btn" id="cd-copy">' + ic('copy') + '<span class="hide-sm"> ใช้เป็นต้นแบบ</span></button><a class="btn primary" id="cd-edit" href="#/record/' + encodeURIComponent(c.caseId) + '">' + ic('edit') + ' แก้ไข</a>' : '') +
    '<button class="btn" data-close>ปิด</button>';
  $('[data-close]', mf).onclick = ui.close;
  var ed = $('#cd-edit', mf); if (ed) ed.onclick = function () { ui.close(); };
  var cp = $('#cd-copy', mf); if (cp) cp.onclick = function () {
    var t = {}; c.team.forEach(function (m) { (t[m.seq] = t[m.seq] || []).push(m.empCode); PEOPLE[m.empCode] = { name: m.empName }; });
    PEOPLE[c.doctor1] = PEOPLE[c.doctor1] || { name: c.doctor1Name };
    REC = blankRec({ caseDate: c.caseDate, unitId: c.unitId, hsCode: c.hsCode, doctor1: c.doctor1, doctor2: c.doctor2, team: t }); ui.close(); location.hash = '#/record'; route();
  };
  var del = $('#cd-del', mf); if (del) del.onclick = function () {
    promptBox('ลบเคส ' + c.caseId, 'เหตุผลการลบ', { ok: 'ลบเคส', cls: 'danger', html: '<div class="note warn mb12">' + ic('alert') + '<div>ลบแล้วระบบเก็บประวัติไว้ แต่เคสจะไม่ถูกนับในรอบ</div></div>' }).then(function (why) {
      if (!why) return; api('deleteCase', { caseId: c.caseId, reason: why }).then(function () { S.cache = {}; toast('ลบเคสแล้ว', 'ok'); ui.close(); route(); }).catch(errToast);
    });
  };
  $('#cd-hist', mf).onclick = function () {
    var h = $('#cd-h', ui.el); h.innerHTML = loadingHtml();
    api('caseHistory', { caseId: c.caseId }).then(function (l) { h.innerHTML = '<div class="cp-box mt12"><h4>' + ic('history') + ' ประวัติการแก้ไข</h4>' + (l.length ? l.map(function (x) { return '<div class="sumrow small"><span>' + thDate(x.ts, true) + ' · ' + esc(x.actorName || x.actor) + '</span><b>' + esc(ACT_TH[x.action] || x.action) + '</b></div>' + (x.reason ? '<div class="tiny muted">เหตุผล: ' + esc(x.reason) + '</div>' : ''); }).join('') : emptyHtml('ไม่มีประวัติ')) + '</div>'; h.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
  };
}
var ACT_TH = { CASE_ADD: 'บันทึกเคส', CASE_EDIT: 'แก้ไขเคส', CASE_DELETE: 'ลบเคส' };
