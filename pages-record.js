/* SMC-Procedure — pages-record.js : บันทึกเคส (ฟอร์มเดียวจบ · ทีมตาม Mapping · ตรวจทันที) · รายการเคส · รายละเอียดเคส */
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
function blankRec(keep) {
  var r = { caseId: '', version: 0, caseDate: keep ? keep.caseDate : today(), hsCode: keep ? keep.hsCode : '', hn: '', patientName: '', rights1: '', rights2: '', an: '', admitDate: '', dischargeDate: '', ward: '',
    doctor1: keep ? keep.doctor1 : '', doctor2: keep ? keep.doctor2 : '', patho: false, pathoPieces: '', pathoNote: '', note: '', team: keep ? JSON.parse(JSON.stringify(keep.team)) : {}, flags: [], source: 'SYS' };
  return r;
}
PAGES.record = function (args) {
  var id = args && args[0];
  var pg = shell(id ? 'แก้ไขเคส' : 'บันทึกเคสใหม่', id ? esc(id) : 'กรอกครั้งเดียวจบ · ระบบเติมชนิดดมยา LOS และอัตราค่าตอบแทนให้', '<a class="btn" href="#/cases">' + ic('case') + ' รายการเคส</a>');
  if (!myUnits().length) { pg.innerHTML = emptyHtml('บัญชีนี้ยังไม่ได้รับสิทธิ์บันทึกหน่วยใด (แจ้งแอดมิน)', 'lock'); return; }
  if (id) {
    pg.innerHTML = loadingHtml('กำลังเปิดเคส…');
    api('getCase', { caseId: id }).then(function (c) {
      if (!c.canEdit) { pg.innerHTML = '<div class="note warn">' + ic('lock') + '<div>' + esc(c.editMsg) + '</div></div>'; return; }
      var t = {}; (c.team || []).forEach(function (m) { (t[m.seq] = t[m.seq] || []).push(m.empCode); PEOPLE[m.empCode] = { name: m.empName }; });
      if (c.doctor1) PEOPLE[c.doctor1] = PEOPLE[c.doctor1] || { name: c.doctor1Name }; if (c.doctor2) PEOPLE[c.doctor2] = PEOPLE[c.doctor2] || { name: c.doctor2Name };
      REC = Object.assign(blankRec(), c, { team: t, editMsg: c.editMsg, round: c.round });
      drawRec(pg);
    }).catch(function (e) { pg.innerHTML = emptyHtml(e.message, 'alert'); });
    return;
  }
  if (!REC || REC.caseId) REC = blankRec();
  drawRec(pg);
};

function procGroups() {
  var mine = myUnits().map(function (u) { return u.unitId; });
  return M().units.filter(function (u) { return mine.indexOf(u.unitId) >= 0; }).map(function (u) {
    return '<optgroup label="' + esc(u.name) + '">' + M().procs.filter(function (p) { return p.unitId === u.unitId; }).map(function (p) { return '<option value="' + esc(p.hsCode) + '"' + (p.hsCode === REC.hsCode ? ' selected' : '') + '>' + esc(p.name) + ' (' + esc(p.hsCode) + ')</option>'; }).join('') + '</optgroup>';
  }).join('');
}
function drawRec(pg) {
  var r = REC, st = S.boot.round || {};
  var rightsOpt = function (cur, blank) { return '<option value="">' + blank + '</option>' + M().rights.concat(cur && M().rights.indexOf(cur) < 0 ? [cur] : []).map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };
  var wardOpt = '<option value="">—</option>' + M().wards.concat(r.ward && M().wards.indexOf(r.ward) < 0 ? [r.ward] : []).map(function (w) { return '<option' + (w === r.ward ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('');
  pg.innerHTML = (st.warn && !r.caseId ? '<div class="note warn mb12">' + ic('clock') + '<div>' + esc(st.warn) + ' — ยังบันทึกได้ตามปกติ</div></div>' : '') +
    (r.editMsg ? '<div class="note warn mb12">' + ic('lock') + '<div>' + esc(r.editMsg) + '</div></div>' : '') +
    '<div class="rec"><div class="grid" style="gap:14px">' +
    '<div class="card"><h3>' + ic('case') + ' ข้อมูลเคส</h3><div class="fgrid">' +
    '<div class="field"><label class="f">วันที่ทำหัตถการ *</label><input class="inp" type="date" id="r-date" max="' + today() + '" value="' + esc(r.caseDate) + '"></div>' +
    '<div class="field s3"><label class="f">หัตถการ *</label><select class="inp" id="r-hs"><option value="">— เลือกหัตถการ —</option>' + procGroups() + '</select></div>' +
    '<div class="field"><label class="f">HN *</label><div class="row nw"><input class="inp" id="r-hn" inputmode="numeric" value="' + esc(r.hn) + '" placeholder="เลข HN"><button class="btn icon" id="r-find" title="ค้นชื่อจาก HN">' + ic('search') + '</button></div></div>' +
    '<div class="field s2"><label class="f">ชื่อ–สกุลผู้ป่วย * <span class="tiny muted" id="r-pmsg"></span></label><input class="inp" id="r-pn" value="' + esc(r.patientName) + '"></div>' +
    '<div class="field"><label class="f">AN</label><input class="inp" id="r-an" inputmode="numeric" value="' + esc(r.an) + '" placeholder="ถ้า Admit"></div>' +
    '<div class="field s2"><label class="f">สิทธิการรักษา *</label><select class="inp" id="r-r1">' + rightsOpt(r.rights1, '— เลือกสิทธิ —') + '</select></div>' +
    '<div class="field s2"><label class="f">สิทธิที่ 2</label><select class="inp" id="r-r2">' + rightsOpt(r.rights2, '— ไม่มี —') + '</select></div>' +
    '<div class="field s2"><label class="f">แพทย์ผู้ทำหัตถการ *</label><div id="r-d1v"></div><div id="r-d1"></div><div class="quick" id="r-d1q"></div></div>' +
    '<div class="field s2"><label class="f">แพทย์คนที่ 2</label><div id="r-d2v"></div><div id="r-d2"></div></div>' +
    '<div class="field"><label class="f">วันที่ Admit</label><input class="inp" type="date" id="r-ad" value="' + esc(r.admitDate) + '"></div>' +
    '<div class="field"><label class="f">วันที่ Discharge</label><input class="inp" type="date" id="r-dc" value="' + esc(r.dischargeDate) + '"></div>' +
    '<div class="field"><label class="f">Ward</label><select class="inp" id="r-ward">' + wardOpt + '</select></div>' +
    '<div class="field"><label class="f">LOS (วัน)</label><input class="inp" id="r-los" disabled></div>' +
    '<div class="field s4"><label class="switch"><input type="checkbox" id="r-patho"' + (r.patho ? ' checked' : '') + '> ส่งชิ้นเนื้อตรวจ (Patho · DF5041)</label></div>' +
    '<div class="field" id="r-pf1"><label class="f">จำนวนชิ้นเนื้อ *</label><input class="inp" id="r-pcs" type="number" min="1" max="99" value="' + esc(r.pathoPieces) + '"></div>' +
    '<div class="field s3" id="r-pf2"><label class="f">หมายเหตุ Patho</label><input class="inp" id="r-pnote" value="' + esc(r.pathoNote) + '" placeholder="ไม่บังคับ"></div>' +
    '<div class="field s4"><label class="f">หมายเหตุ</label><input class="inp" id="r-note" value="' + esc(r.note) + '"></div>' +
    '</div></div>' +
    '<div class="card"><h3>' + ic('users') + ' ทีมผู้ปฏิบัติงาน <span class="sub" id="r-anes"></span></h3><div id="r-team">' + emptyHtml('เลือกหัตถการก่อน ระบบจะแสดงที่นั่งตาม Mapping', 'info') + '</div></div>' +
    '</div><div class="side-sum"><div class="card"><h3>' + ic('check') + ' ตรวจก่อนบันทึก</h3><div id="r-sum"></div>' +
    (r.editMsg && /เหตุผล/.test(r.editMsg) ? '<div class="field mt12"><label class="f">เหตุผลการแก้ไข *</label><textarea class="inp" id="r-reason"></textarea></div>' : '') +
    '<button class="btn primary block lg mt12" id="r-save">' + ic('check') + (r.caseId ? ' บันทึกการแก้ไข' : ' บันทึกเคส') + '</button>' +
    (r.caseId ? '' : '<label class="switch mt12 small"><input type="checkbox" id="r-keep"' + (localStorage.getItem('sp_keep') === '1' ? ' checked' : '') + '> บันทึกต่อโดยคงวันที่ หัตถการ แพทย์ และทีมไว้</label>') +
    '<button class="btn ghost block mt8" id="r-clear">' + ic('undo') + ' ล้างฟอร์ม</button></div></div></div>';
  // แพทย์
  var drawDoc = function (k) {
    var v = r[k], box = $('#r-' + (k === 'doctor1' ? 'd1v' : 'd2v'));
    box.innerHTML = v ? '<div class="picked"><span class="pp">' + ic('doctor') + esc(pname(v)) + ' <button data-x title="ลบ">' + ic('x') + '</button></span></div>' : '';
    $('#r-' + (k === 'doctor1' ? 'd1' : 'd2')).style.display = v ? 'none' : '';
    if (v) $('[data-x]', box).onclick = function () { r[k] = ''; drawDoc(k); refreshSum(); };
  };
  ['doctor1', 'doctor2'].forEach(function (k) { picker($('#r-' + (k === 'doctor1' ? 'd1' : 'd2')), { doctor: true, placeholder: 'พิมพ์ชื่อแพทย์ (จากรายชื่อ HRMi)', onPick: function (p) { r[k] = p.empCode; pushRecentDoc(p.empCode, p.name); drawDoc(k); refreshSum(); } }); drawDoc(k); });
  $('#r-d1q').innerHTML = recentDocs().map(function (d) { PEOPLE[d.e] = PEOPLE[d.e] || { name: d.n }; return '<button data-e="' + esc(d.e) + '">' + esc(d.n.replace(/^(นายแพทย์|แพทย์หญิง)\s*/, 'นพ./พญ. ')) + '</button>'; }).join('');
  $$('#r-d1q button').forEach(function (b) { b.onclick = function () { r.doctor1 = b.dataset.e; drawDoc('doctor1'); refreshSum(); }; });
  // ช่องทั่วไป
  var bind = function (id, k, ev) { $(id).addEventListener(ev || 'input', function () { r[k] = this.type === 'checkbox' ? this.checked : this.value; if (k === 'hsCode') drawTeam(); refreshSum(); }); };
  bind('#r-date', 'caseDate', 'change'); bind('#r-hs', 'hsCode', 'change'); bind('#r-hn', 'hn'); bind('#r-pn', 'patientName'); bind('#r-an', 'an'); bind('#r-r1', 'rights1', 'change'); bind('#r-r2', 'rights2', 'change');
  bind('#r-ad', 'admitDate', 'change'); bind('#r-dc', 'dischargeDate', 'change'); bind('#r-ward', 'ward', 'change'); bind('#r-pcs', 'pathoPieces'); bind('#r-pnote', 'pathoNote'); bind('#r-note', 'note');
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
  if (!r.caseId) setTimeout(function () { (r.hsCode ? $('#r-hn') : $('#r-hs')).focus(); }, 50);
}

function seatsOf(hs) { return (M().seats[hs] || []).slice().sort(function (a, b) { return a.seq - b.seq; }); }
function drawTeam() {
  var r = REC, box = $('#r-team'), p = procOf(r.hsCode);
  if (!box) return;
  $('#r-anes').innerHTML = p ? uchip(p.unitId) + ' ดมยา: <b>' + esc(p.anesthesia) + '</b>' : '';
  if (!p) { box.innerHTML = emptyHtml('เลือกหัตถการก่อน ระบบจะแสดงที่นั่งตาม Mapping', 'info'); return; }
  var seats = seatsOf(r.hsCode);
  if (!seats.length) { box.innerHTML = '<div class="note err">' + ic('alert') + '<div>หัตถการนี้ยังไม่มี Mapping ทีม — แจ้งแอดมิน</div></div>'; return; }
  Object.keys(r.team).forEach(function (k) { if (!seats.some(function (s) { return String(s.seq) === String(k); })) delete r.team[k]; });
  box.innerHTML = '<div class="grid g2">' + seats.map(function (s) {
    return '<div class="seat" data-seq="' + s.seq + '"><div class="sh"><div><b>' + esc(s.seat) + '</b>' + (s.kind === 'SUPPORT' ? ' <span class="chip gray">บทบาทเสริม</span>' : '') + (s.flag ? ' <span class="chip warnf" title="' + esc(s.flag) + '">' + ic('flag') + 'ตรวจ Mapping</span>' : '') +
      '<div class="code">' + esc(s.hrCode) + ' · ' + esc(s.codeName) + (money() ? ' · ' + baht(s.rate) + ' บาท' : '') + '</div></div><span class="chip gray" data-cnt>0/' + s.maxCount + '</span></div>' +
      '<div class="picked" data-picked></div><div data-pk class="mt8"></div><div class="quick" data-quick></div></div>';
  }).join('') + '</div><p class="tiny muted mt8">' + ic('info') + ' คนเดียวรับบทบาทหลักได้ 1 ที่นั่งต่อเคส · ล้างเครื่องมือ/เวรเปล รับร่วมกับบทบาทหลักได้ · ปุ่มเส้นประ = บุคลากรประจำหน่วย กดเพื่อเพิ่มเร็ว</p>';
  seats.forEach(function (s) {
    var el = $('[data-seq="' + s.seq + '"]', box);
    picker($('[data-pk]', el), { unit: p.unitId, placeholder: 'เพิ่มคน: พิมพ์ชื่อหรือรหัส', onPick: function (x) { addToSeat(s, x.empCode); } });
  });
  loadTagged(p.unitId).then(function () { renderSeats(); }).catch(function () { renderSeats(); });
  renderSeats();
}
function addToSeat(s, emp) {
  var l = REC.team[s.seq] = REC.team[s.seq] || [];
  if (l.indexOf(emp) >= 0) return;
  if (l.length >= s.maxCount) { toast('ที่นั่ง "' + s.seat + '" ได้สูงสุด ' + s.maxCount + ' คน', 'warn'); return; }
  if (s.kind !== 'SUPPORT') {
    var other = seatsOf(REC.hsCode).filter(function (x) { return x.kind !== 'SUPPORT' && x.seq !== s.seq && (REC.team[x.seq] || []).indexOf(emp) >= 0; })[0];
    if (other) { toast(pname(emp) + ' อยู่ในบทบาทหลัก "' + other.seat + '" แล้ว', 'warn'); return; }
  }
  l.push(emp); renderSeats(); refreshSum();
}
function renderSeats() {
  var p = procOf(REC.hsCode); if (!p) return;
  var tagged = TAGGED[p.unitId] || [];
  seatsOf(REC.hsCode).forEach(function (s) {
    var el = $('#r-team [data-seq="' + s.seq + '"]'); if (!el) return;
    var l = REC.team[s.seq] || [];
    $('[data-picked]', el).innerHTML = l.map(function (e) { return '<span class="pp">' + esc(pname(e)) + ' <small class="muted">' + esc(e) + '</small><button data-rm="' + esc(e) + '" title="นำออก">' + ic('x') + '</button></span>'; }).join('');
    $('[data-cnt]', el).textContent = l.length + '/' + s.maxCount;
    el.classList.toggle('req-miss', s.required && !l.length);
    $('[data-pk]', el).style.display = l.length >= s.maxCount ? 'none' : '';
    var used = {}; Object.keys(REC.team).forEach(function (k) { (REC.team[k] || []).forEach(function (e) { used[e] = 1; }); });
    $('[data-quick]', el).innerHTML = l.length >= s.maxCount ? '' : tagged.filter(function (t) { return !used[t.empCode]; }).slice(0, 14).map(function (t) { return '<button data-q="' + esc(t.empCode) + '" title="' + esc(t.position || '') + '">' + esc(String(t.name).replace(/^(นางสาว|นาง|นาย|พว\.|น\.ส\.)\s*/, '')) + '</button>'; }).join('');
    $$('[data-rm]', el).forEach(function (b) { b.onclick = function () { REC.team[s.seq] = l.filter(function (x) { return x !== b.dataset.rm; }); renderSeats(); refreshSum(); }; });
    $$('[data-q]', el).forEach(function (b) { b.onclick = function () { addToSeat(s, b.dataset.q); }; });
  });
}
function recIssues() {
  var r = REC, out = [], p = procOf(r.hsCode);
  if (!r.caseDate) out.push(['err', 'ระบุวันที่ทำหัตถการ']); else if (r.caseDate > today()) out.push(['err', 'วันที่ต้องไม่เกินวันนี้']);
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
  if (p) seatsOf(r.hsCode).forEach(function (s) { var n = (r.team[s.seq] || []).length; if (s.required && !n) out.push(['err', 'ที่นั่ง "' + s.seat + '" ยังว่าง']); else if (n < s.maxCount) out.push(['warn', s.seat + ' ' + n + '/' + s.maxCount + ' คน']); });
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
  box.innerHTML = '<div class="sumrow"><span class="muted">หัตถการ</span><b>' + (p ? esc(p.hsCode) : '—') + '</b></div>' +
    '<div class="sumrow"><span class="muted">ผู้ปฏิบัติงาน</span><b>' + n + ' คน</b></div>' +
    (money() ? '<div class="sumrow"><span class="muted">ค่าตอบแทนรวม</span><span class="big">' + baht(comp) + '</span></div>' : '') +
    '<div class="mt8">' + (iss.length ? iss.map(function (x) { return '<div class="note ' + (x[0] === 'err' ? 'err' : x[0] === 'warn' ? 'warn' : 'info') + ' mt8" style="padding:7px 10px">' + ic(x[0] === 'err' ? 'alert' : 'info') + '<div class="small">' + esc(x[1]) + '</div></div>'; }).join('') : '<div class="note ok">' + ic('check') + '<div>พร้อมบันทึก</div></div>') + '</div>';
  var b = $('#r-save'); if (b) b.disabled = errs > 0;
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
    if (REC.caseId) { location.hash = '#/cases/' + c.payRound; return; }
    var keep = $('#r-keep') && $('#r-keep').checked;
    REC = keep ? blankRec(REC) : blankRec();
    drawRec($('#page'));
    showLastSaved(c, d);
  }).catch(function (e) { busy(btn, false); errToast(e); });
}
function showLastSaved(c, d) {
  var n = document.createElement('div'); n.className = 'note ok mb12'; n.innerHTML = ic('check') + '<div>บันทึกล่าสุด: <b>' + esc(c.caseId) + '</b> · HN ' + esc(c.hn) + ' · ' + esc(c.hsCode) + ' · ' + thDate(c.caseDate) + (d.late ? ' · <span class="chip late">ตกเบิก → ' + esc(thYm(d.payRound)) + '</span>' : '') + ' &nbsp;<a href="#" id="ls-open">ดูเคส</a></div>';
  $('#page').prepend(n); $('#ls-open').onclick = function (e) { e.preventDefault(); openCase(c.caseId); };
}

/* =================================================================== รายการเคส */
var CF = null;
PAGES.cases = function (args) {
  CF = CF || { ym: thisYm(), by: 'pay', unitId: '', hsCode: '', q: '', late: false, flagged: false };
  if (args && /^\d{4}-\d{2}$/.test(args[0])) CF.ym = args[0];
  var pg = shell('รายการเคส', 'ค้นหา แก้ไข ลบ และดูประวัติ', isRecorder() ? '<a class="btn primary" href="#/record">' + ic('plus') + ' บันทึกเคสใหม่</a>' : '');
  pg.innerHTML = '<div class="filters"><select class="inp" id="c-ym" style="width:auto">' + monthOptions(30, 0, CF.ym) + '</select>' + seg('c-by', [['pay', 'ตามรอบจ่าย'], ['work', 'ตามวันทำหัตถการ']], CF.by) +
    '<select class="inp" id="c-unit" style="width:auto">' + unitOptions(CF.unitId, true) + '</select>' +
    '<select class="inp" id="c-hs" style="width:auto;max-width:240px"><option value="">ทุกหัตถการ</option>' + M().procs.map(function (p) { return '<option value="' + esc(p.hsCode) + '"' + (p.hsCode === CF.hsCode ? ' selected' : '') + '>' + esc(p.hsCode) + ' · ' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    '<input class="inp search" id="c-q" style="width:200px" placeholder="ค้น HN / AN / ชื่อ / เลขเคส" value="' + esc(CF.q) + '">' +
    '<label class="switch small"><input type="checkbox" id="c-late"' + (CF.late ? ' checked' : '') + '> ตกเบิก</label><label class="switch small"><input type="checkbox" id="c-flag"' + (CF.flagged ? ' checked' : '') + '> มีข้อสังเกต</label>' +
    '<button class="btn sm" id="c-xls">' + ic('download') + ' Excel</button></div><div id="c-list">' + loadingHtml() + '</div>';
  var load = function () {
    var key = 'cases:' + JSON.stringify(CF);
    cached(key, function () { return api('listCases', { ym: CF.ym, by: CF.by === 'work' ? 'work' : 'pay', unitId: CF.unitId, hsCode: CF.hsCode, q: CF.q, late: CF.late, flagged: CF.flagged, limit: 3000 }); }, drawCases).catch(function (e) { $('#c-list').innerHTML = emptyHtml(e.message, 'alert'); });
  };
  $('#c-ym').onchange = function () { CF.ym = this.value; load(); };
  onSeg('c-by', function (v) { CF.by = v; load(); });
  $('#c-unit').onchange = function () { CF.unitId = this.value; load(); };
  $('#c-hs').onchange = function () { CF.hsCode = this.value; load(); };
  $('#c-q').oninput = debounce(function () { CF.q = $('#c-q').value.trim(); load(); }, 400);
  $('#c-late').onchange = function () { CF.late = this.checked; load(); };
  $('#c-flag').onchange = function () { CF.flagged = this.checked; load(); };
  $('#c-xls').onclick = function () { exportCasesXlsx(S.cache['cases:' + JSON.stringify(CF)]); };
  load();
};
function drawCases(d) {
  var box = $('#c-list'); if (!box) return;
  if (!d.rows.length) { box.innerHTML = emptyHtml('ไม่พบเคสตามเงื่อนไข', 'case'); return; }
  var tot = d.rows.reduce(function (s, x) { return s + (+x.comp || 0); }, 0);
  box.innerHTML = '<div class="row between mb12 small muted"><span>' + nf(d.total) + ' เคส' + (d.total > d.rows.length ? ' (แสดง ' + nf(d.rows.length) + ')' : '') + '</span>' + (money() ? '<span>ค่าตอบแทนรวม <b class="num">' + baht(tot) + '</b> บาท</span>' : '') + '</div>' +
    '<div class="tbl compact"><table><thead><tr><th>วันที่</th><th>หน่วย</th><th>HN</th><th class="l">ผู้ป่วย</th><th class="l">หัตถการ</th><th class="l">แพทย์</th><th>ทีม</th>' + (money() ? '<th>บาท</th>' : '') + '<th>รอบจ่าย</th><th class="l">ข้อสังเกต</th></tr></thead><tbody>' +
    d.rows.map(function (x) {
      return '<tr class="click' + (x.flags.some(function (f) { return BLOCK[f]; }) ? ' flagrow' : '') + '" data-id="' + esc(x.caseId) + '"><td>' + thDate(x.caseDate) + '</td><td>' + uchip(x.unitId) + '</td><td class="num">' + esc(x.hn) + '</td><td>' + esc(x.patientName) + '</td><td>' + esc(x.hsCode) + '<div class="tiny muted">' + esc(x.hsName) + '</div></td><td>' + esc(x.doctor1Name) + '</td><td class="num">' + x.teamN + '</td>' +
        (money() ? '<td class="num r">' + baht(x.comp) + '</td>' : '') + '<td>' + shortYm(x.payRound) + (x.late ? ' <span class="chip late">ตกเบิก</span>' : '') + ' ' + stChip(d.rounds[x.payRound] || 'OPEN') + '</td><td>' + flagChips(x.flags.filter(function (f) { return f !== 'DUP_HN' || true; })) + (x.patho ? ' <span class="chip gray">Patho</span>' : '') + (x.source !== 'SYS' ? ' <span class="chip gray">' + (x.source === 'OLD' ? 'ระบบเดิม' : x.source) + '</span>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  $$('tr[data-id]', box).forEach(function (tr) { tr.onclick = function () { openCase(tr.dataset.id); }; });
}
function exportCasesXlsx(d) {
  if (!d || !d.rows.length) return toast('ไม่มีข้อมูล', 'warn');
  var head = ['เลขเคส', 'วันที่', 'หน่วย', 'HN', 'ผู้ป่วย', 'สิทธิ', 'AN', 'Admit', 'Discharge', 'LOS', 'Ward', 'รหัสหัตถการ', 'หัตถการ', 'ดมยา', 'แพทย์', 'แพทย์ 2', 'Patho', 'ชิ้นเนื้อ', 'จำนวนทีม'].concat(money() ? ['ค่าตอบแทน'] : []).concat(['รอบจ่าย', 'ตกเบิก', 'ข้อสังเกต', 'หมายเหตุ']);
  var rows = d.rows.map(function (x) { return [x.caseId, x.caseDate, x.unitId, x.hn, x.patientName, x.rights1, x.an, x.admitDate, x.dischargeDate, x.los === '' ? '' : +x.los, x.ward, x.hsCode, x.hsName, x.anesthesia, x.doctor1Name, x.doctor2Name, x.patho ? 'ส่ง' : '', x.pathoPieces === '' ? '' : +x.pathoPieces, x.teamN].concat(money() ? [x.comp] : []).concat([x.payRound, x.late ? 'ใช่' : '', x.flags.map(function (f) { return FLAG_TH[f] || f; }).join(', '), x.note]); });
  var ws = XLSX.utils.aoa_to_sheet([head].concat(rows)), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'เคส');
  XLSX.writeFile(wb, 'SMC-Procedure_เคส_' + CF.ym + '.xlsx');
}

/* =================================================================== รายละเอียดเคส */
function openCase(id) {
  var d = drawer('<div class="mh" style="display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid var(--line)"><h3 style="flex:1">เคส ' + esc(id) + '</h3><button class="btn ghost icon sm" onclick="closeDrawer()">' + ic('x') + '</button></div><div style="padding:18px 20px" id="cd">' + loadingHtml() + '</div>');
  api('getCase', { caseId: id }).then(function (c) {
    var kv = function (k, v) { return '<div class="sumrow"><span class="muted">' + k + '</span><span style="text-align:right">' + (v || '—') + '</span></div>'; };
    $('#cd', d).innerHTML = '<div class="row mb12">' + uchip(c.unitId) + stChip(c.round.status) + (c.late ? '<span class="chip late">ตกเบิก → ' + esc(thYm(c.payRound)) + '</span>' : '') + flagChips(c.flags) + '</div>' +
      kv('วันที่ทำหัตถการ', thDate(c.caseDate)) + kv('หัตถการ', esc(c.hsCode) + '<div class="tiny muted">' + esc(c.hsName) + ' · ' + esc(c.anesthesia) + '</div>') + kv('HN / ผู้ป่วย', esc(c.hn) + ' · ' + esc(c.patientName)) +
      kv('สิทธิ', esc(c.rights1) + (c.rights2 ? ' / ' + esc(c.rights2) : '')) + kv('แพทย์', esc(c.doctor1Name) + (c.doctor2Name ? '<br>' + esc(c.doctor2Name) : '')) +
      kv('AN · Ward', esc(c.an || '—') + ' · ' + esc(c.ward || '—')) + kv('Admit → Discharge', c.admitDate ? thDate(c.admitDate) + ' → ' + (c.dischargeDate ? thDate(c.dischargeDate) : '…') + (c.los !== '' ? ' (' + esc(c.los) + ' วัน)' : '') : '') +
      kv('Patho', c.patho ? 'ส่ง ' + esc(c.pathoPieces) + ' ชิ้น' + (c.pathoNote ? ' · ' + esc(c.pathoNote) : '') : 'ไม่ส่ง') + kv('หมายเหตุ', esc(c.note)) +
      '<h4 class="mt16 mb8">ทีม (' + c.team.length + ' คน)' + (money() ? ' · ' + baht(c.comp) + ' บาท' : '') + '</h4><div class="tbl compact"><table><tbody>' + c.team.map(function (t) { return '<tr><td>' + esc(t.seat) + '<div class="tiny muted">' + esc(t.hrCode) + '</div></td><td>' + esc(t.empName) + '<div class="tiny muted">' + esc(t.empCode || 'ไม่มีรหัส') + '</div></td>' + (money() ? '<td class="r num">' + baht(t.rate) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="tiny muted mt8">บันทึกโดย ' + esc(c.createdBy) + ' · ' + thDate(c.createdAt, true) + (c.updatedAt && c.updatedAt !== c.createdAt ? ' · แก้ล่าสุด ' + esc(c.updatedBy) + ' ' + thDate(c.updatedAt, true) : '') + ' · ' + (c.source === 'OLD' ? 'ย้ายจากระบบเดิม' : 'ระบบใหม่') + '</p>' +
      (!c.canEdit && c.editMsg ? '<div class="note warn mt8">' + ic('lock') + '<div class="small">' + esc(c.editMsg) + '</div></div>' : '') +
      '<div class="row mt16">' + (c.canEdit && isRecorder() ? '<a class="btn primary" href="#/record/' + encodeURIComponent(c.caseId) + '">' + ic('edit') + ' แก้ไข</a><button class="btn" id="cd-copy">' + ic('copy') + ' ใช้เป็นต้นแบบ</button><button class="btn danger" id="cd-del">' + ic('trash') + ' ลบ</button>' : '') + '<button class="btn ghost" id="cd-hist">' + ic('history') + ' ประวัติ</button></div><div id="cd-h"></div>';
    var cp = $('#cd-copy', d); if (cp) cp.onclick = function () {
      var t = {}; c.team.forEach(function (m) { (t[m.seq] = t[m.seq] || []).push(m.empCode); PEOPLE[m.empCode] = { name: m.empName }; });
      PEOPLE[c.doctor1] = PEOPLE[c.doctor1] || { name: c.doctor1Name };
      REC = blankRec({ caseDate: c.caseDate, hsCode: c.hsCode, doctor1: c.doctor1, doctor2: c.doctor2, team: t }); location.hash = '#/record'; route();
    };
    var del = $('#cd-del', d); if (del) del.onclick = function () {
      promptBox('ลบเคส ' + c.caseId, 'เหตุผลการลบ', { ok: 'ลบเคส', cls: 'danger', html: '<div class="note warn mb12">' + ic('alert') + '<div>ลบแล้วระบบเก็บประวัติไว้ แต่เคสจะไม่ถูกนับในรอบ</div></div>' }).then(function (why) {
        if (!why) return; api('deleteCase', { caseId: c.caseId, reason: why }).then(function () { S.cache = {}; toast('ลบเคสแล้ว', 'ok'); closeDrawer(); route(); }).catch(errToast);
      });
    };
    $('#cd-hist', d).onclick = function () {
      $('#cd-h', d).innerHTML = loadingHtml();
      api('caseHistory', { caseId: c.caseId }).then(function (h) { $('#cd-h', d).innerHTML = '<div class="mt12">' + (h.length ? h.map(function (x) { return '<div class="sumrow small"><span>' + thDate(x.ts, true) + ' · ' + esc(x.actorName || x.actor) + '</span><b>' + esc(x.action) + '</b></div>' + (x.reason ? '<div class="tiny muted">เหตุผล: ' + esc(x.reason) + '</div>' : ''); }).join('') : emptyHtml('ไม่มีประวัติ')) + '</div>'; });
    };
  }).catch(function (e) { $('#cd', d).innerHTML = emptyHtml(e.message, 'alert'); });
}
