/* SMC-Procedure — datepicker.js : ช่องวันที่แบบไทย วว/ดด/ปปปป (พ.ศ.) พร้อมปฏิทินให้กดเลือก (รุ่น 2569-12-02.3)
 * ใช้แทน <input type="date"> ทุกช่องในระบบโดยอัตโนมัติ — โค้ดหน้าเดิมไม่ต้องแก้:
 *   ช่องเดิมกลายเป็นช่องซ่อนที่เก็บค่า yyyy-mm-dd (ค.ศ.) id เดิม · ตั้ง .value ได้ · ยิงเหตุการณ์ change/input เหมือนเดิม
 *   ช่องที่ผู้ใช้เห็น = ข้อความ วว/ดด/ปปปป พ.ศ. (พิมพ์ตัวเลขล้วนได้ ระบบใส่ / ให้) + ปุ่มปฏิทิน
 *   เคารพ min / max / disabled ของช่องเดิม */
'use strict';
var TD_MON = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
var TD_DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
var TD_VAL = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

function tdPad(n) { return ('0' + n).slice(-2); }
/** yyyy-mm-dd → วว/ดด/ปปปป (พ.ศ.) */
function tdShow(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + (+m[1] + 543) : ''; }
/** ข้อความที่พิมพ์ → yyyy-mm-dd · รับ 1/2/2569 · 01022569 · 1/2/69 · ปี ค.ศ. (< 2400) ก็รับ · ผิด = '' */
function tdParse(s) {
  s = String(s || '').trim(); if (!s) return '';
  var m = s.match(/^(\d{1,2})\D+(\d{1,2})\D+(\d{2,4})$/) || s.replace(/\D/g, '').match(/^(\d{2})(\d{2})(\d{4}|\d{2})$/);
  if (!m) return null;
  var d = +m[1], mo = +m[2], y = +m[3];
  if (y < 100) y += 2500;                // 69 → 2569
  if (y > 2400) y -= 543;                // พ.ศ. → ค.ศ.
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2200) return null;
  var dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCMonth() !== mo - 1) return null;
  return y + '-' + tdPad(mo) + '-' + tdPad(d);
}
function tdIso(y, m, d) { return y + '-' + tdPad(m + 1) + '-' + tdPad(d); }

/** แปลงช่อง <input type="date"> ให้เป็นช่องวันที่ไทย (เรียกซ้ำได้ ไม่แปลงซ้ำ) */
function thaiDate(inp) {
  if (!inp || inp._td) return;
  inp._td = true;
  var wrap = document.createElement('div'); wrap.className = 'tdate';
  var vis = document.createElement('input');
  vis.className = inp.className + ' tdate-in'; vis.type = 'text'; vis.inputMode = 'numeric'; vis.autocomplete = 'off';
  vis.placeholder = 'วว/ดด/ปปปป'; vis.maxLength = 10;
  if (inp.getAttribute('aria-label')) vis.setAttribute('aria-label', inp.getAttribute('aria-label'));
  var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tdate-btn'; btn.tabIndex = -1; btn.title = 'เลือกจากปฏิทิน';
  btn.innerHTML = '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  inp.parentNode.insertBefore(wrap, inp);
  wrap.appendChild(vis); wrap.appendChild(btn); wrap.appendChild(inp);
  // ช่องเดิม: เก็บค่า ISO · ซ่อน · ย้าย label for= มาที่ช่องที่เห็น
  var id = inp.id;
  if (id) { vis.id = id + '__v'; $$('label[for="' + id + '"]').forEach(function (l) { l.htmlFor = vis.id; }); }
  inp.type = 'hidden';
  var sync = function () { vis.value = tdShow(TD_VAL.get.call(inp)); vis.classList.remove('bad'); vis.disabled = inp.disabled; btn.disabled = inp.disabled; };
  Object.defineProperty(inp, 'value', { configurable: true, get: function () { return TD_VAL.get.call(inp); }, set: function (v) { TD_VAL.set.call(inp, v == null ? '' : v); sync(); } });
  var commit = function (iso, silent) {
    if (iso === TD_VAL.get.call(inp)) { sync(); return; }
    TD_VAL.set.call(inp, iso); sync();
    if (!silent) { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  var inRange = function (iso) { var mn = inp.getAttribute('min'), mx = inp.getAttribute('max'); return !iso || ((!mn || iso >= mn) && (!mx || iso <= mx)); };
  vis.addEventListener('input', function () {
    // ใส่ / ให้อัตโนมัติเมื่อพิมพ์ตัวเลขติดกัน
    var v = vis.value, digits = v.replace(/\D/g, '');
    if (/^\d+$/.test(v) && digits.length > 2) { var o = digits.slice(0, 2) + '/' + digits.slice(2, 4) + (digits.length > 4 ? '/' + digits.slice(4, 8) : ''); vis.value = o; }
    var iso = tdParse(vis.value);
    vis.classList.toggle('bad', iso === null || (iso && !inRange(iso)));
    if (iso && inRange(iso) && vis.value.replace(/\D/g, '').length >= 8) commit(iso);
  });
  vis.addEventListener('blur', function () {
    var iso = tdParse(vis.value);
    if (iso === null || (iso && !inRange(iso))) { vis.classList.add('bad'); if (window.toast) toast(iso === null ? 'รูปแบบวันที่ไม่ถูกต้อง — ใช้ วว/ดด/ปปปป เช่น 03/12/2569' : 'วันที่อยู่นอกช่วงที่เลือกได้', 'warn'); return; }
    commit(iso || '');
  });
  vis.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var iso = tdParse(vis.value); if (iso && inRange(iso)) commit(iso); }
    if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); open(); }
  });
  var open = function () { if (inp.disabled) return; tdCalendar(wrap, TD_VAL.get.call(inp), { min: inp.getAttribute('min'), max: inp.getAttribute('max') }, function (iso) { commit(iso); vis.focus(); }); };
  btn.addEventListener('click', open);
  vis.addEventListener('dblclick', open);
  sync();
}

/** ปฏิทินไทย (ป๊อปอัป) · onPick(iso | '') */
function tdCalendar(anchor, iso, lim, onPick) {
  tdClose();
  var t = new Date(), today = tdIso(t.getFullYear(), t.getMonth(), t.getDate());
  var base = iso || (lim.max && lim.max < today ? lim.max : today);
  var y = +base.slice(0, 4), m = +base.slice(5, 7) - 1;
  var pop = document.createElement('div'); pop.className = 'tdcal'; pop.setAttribute('role', 'dialog');
  var bg = document.createElement('div'); bg.className = 'tdcal-bg';
  document.body.appendChild(bg); document.body.appendChild(pop);
  var ok = function (d) { return (!lim.min || d >= lim.min) && (!lim.max || d <= lim.max); };
  var draw = function () {
    var first = new Date(y, m, 1).getDay(), nd = new Date(y, m + 1, 0).getDate(), cells = '';
    for (var i = 0; i < first; i++) cells += '<span></span>';
    for (var d = 1; d <= nd; d++) {
      var di = tdIso(y, m, d), wd = (first + d - 1) % 7;
      cells += '<button type="button" data-d="' + di + '" class="' + (di === iso ? 'sel ' : '') + (di === today ? 'tod ' : '') + (wd === 0 || wd === 6 ? 'we' : '') + '"' + (ok(di) ? '' : ' disabled') + '>' + d + '</button>';
    }
    var yrs = ''; for (var k = y - 6; k <= y + 2; k++) yrs += '<option value="' + k + '"' + (k === y ? ' selected' : '') + '>' + (k + 543) + '</option>';
    pop.innerHTML = '<div class="tdh"><button type="button" class="tdnav" data-n="-1" aria-label="เดือนก่อน">‹</button>' +
      '<div class="tdym"><select class="tdm" aria-label="เดือน">' + TD_MON.map(function (n, i) { return '<option value="' + i + '"' + (i === m ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
      '<select class="tdy" aria-label="ปี พ.ศ.">' + yrs + '</select></div><button type="button" class="tdnav" data-n="1" aria-label="เดือนถัดไป">›</button></div>' +
      '<div class="tdw">' + TD_DOW.map(function (w, i) { return '<span class="' + (i === 0 || i === 6 ? 'we' : '') + '">' + w + '</span>'; }).join('') + '</div><div class="tdg">' + cells + '</div>' +
      '<div class="tdf"><button type="button" class="btn sm ghost" data-a="clear">ล้าง</button><button type="button" class="btn sm" data-a="today"' + (ok(today) ? '' : ' disabled') + '>วันนี้</button></div>';
    $$('.tdnav', pop).forEach(function (b) { b.onclick = function () { m += +b.dataset.n; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }; });
    $('.tdm', pop).onchange = function () { m = +this.value; draw(); };
    $('.tdy', pop).onchange = function () { y = +this.value; draw(); };
    $$('.tdg button', pop).forEach(function (b) { b.onclick = function () { tdClose(); onPick(b.dataset.d); }; });
    $('[data-a="clear"]', pop).onclick = function () { tdClose(); onPick(''); };
    $('[data-a="today"]', pop).onclick = function () { tdClose(); onPick(today); };
  };
  draw();
  // ตำแหน่ง: ใต้ช่อง (จอเล็กเป็นแผ่นล่างจอ)
  var r = anchor.getBoundingClientRect(), w = 300;
  if (innerWidth > 560) {
    var top = r.bottom + 6, left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
    if (top + 360 > innerHeight && r.top > 370) top = r.top - 366;
    pop.style.top = top + 'px'; pop.style.left = left + 'px';
  } else pop.classList.add('sheet');
  bg.onclick = tdClose;
  document.addEventListener('keydown', tdEsc, true);
  requestAnimationFrame(function () { pop.classList.add('in'); });
}
function tdEsc(e) { if (e.key === 'Escape' && $('.tdcal')) { e.stopPropagation(); tdClose(); } }
function tdClose() { $$('.tdcal, .tdcal-bg').forEach(function (x) { x.remove(); }); document.removeEventListener('keydown', tdEsc, true); }

/** แปลงทุกช่องวันที่ที่เพิ่มเข้ามาในหน้า (รวมป๊อปอัป) */
function tdScan(root) { $$('input[type="date"]', root || document).forEach(thaiDate); }
(function () {
  var mo = new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
      var n = list[i].addedNodes[j]; if (n.nodeType !== 1) continue;
      if (n.matches && n.matches('input[type="date"]')) thaiDate(n); else if (n.querySelector && n.querySelector('input[type="date"]')) tdScan(n);
    }
  });
  var go = function () { mo.observe(document.body, { childList: true, subtree: true }); tdScan(); };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
