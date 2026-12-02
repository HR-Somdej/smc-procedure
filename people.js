/* SMC-Procedure — people.js : ทะเบียนรายชื่อแพทย์/เจ้าหน้าที่ (โหลดครั้งเดียว ค้นในเครื่อง) · ช่องเลือกแบบพิมพ์ค้นหา/ดรอปดาวน์ (combo) · รุ่น 2569-12-02.1 */
'use strict';
var REG = { ver: null, rows: [], by: {}, loading: null };

/* =================================================================== ทะเบียนรายชื่อ */
function regApply(d) {
  if (!d || d.same) return;
  REG.ver = d.ver; REG.rows = d.rows || []; REG.by = {};
  REG.rows.forEach(function (r) { REG.by[r.e] = r; if (window.PEOPLE) PEOPLE[r.e] = PEOPLE[r.e] || { name: r.n, position: r.p }; });
  try { localStorage.setItem('sp_reg', JSON.stringify({ ver: REG.ver, rows: REG.rows })); } catch (e) { }
}
/** โหลดทะเบียน (ใช้ของในเครื่องก่อน แล้วถามเซิร์ฟเวอร์ว่าเลขรุ่นเปลี่ยนไหม) */
function loadRegistry(force) {
  if (!isRecorder()) return Promise.resolve(REG);
  if (!REG.ver) { try { var c = JSON.parse(localStorage.getItem('sp_reg') || 'null'); if (c && c.rows) regApply(c); } catch (e) { } }
  if (REG.loading && !force) return REG.loading;
  REG.loading = api('getRegistry', { ver: force ? '' : (REG.ver || '') }).then(function (d) { regApply(d); REG.loading = null; return REG; }, function (e) { REG.loading = null; if (REG.rows.length) return REG; throw e; });
  return REG.loading;
}
function regOf(e) { return REG.by[e] || null; }

/** คำนำหน้า/คำเรียกที่ผู้ใช้พิมพ์นำหน้าชื่อ → ตัดออกก่อนค้น (ตรงกับหลังบ้าน) */
var Q_PREFIX = /^(อาจารย์|อาจาร|อ\.|ศ\.|รศ\.|ผศ\.|ดร\.|นายแพทย์|แพทย์หญิง|นพ\.?|พญ\.?|พ\.|หมอ|คุณ|พว\.?|พยาบาล|น\.ส\.|นส\.?|นางสาว|นาง|นาย|ทพ\.|ทพญ\.|ภก\.|ภญ\.)\s*/;
var NAME_TITLE = /^((นายแพทย์|แพทย์หญิง|ว่าที่ร้อยตรีหญิง|ว่าที่ร้อยตรี|นางสาว|น\.ส\.|นาย|นาง|ดร\.|รศ\.|ผศ\.|ศ\.|นพ\.|พญ\.|ทพญ\.|ทพ\.|ภก\.|ภญ\.|พว\.|พ\.ต\.|พ\.ท\.|พ\.อ\.|ร\.ต\.|น\.ต\.|เรือตรี|จ\.ส\.อ\.)\s*)+/;
function stripTitle(n) { return String(n || '').replace(NAME_TITLE, '').trim(); }
function shortName(n) { return String(n || '').replace(/^นายแพทย์\s*/, 'นพ.').replace(/^แพทย์หญิง\s*/, 'พญ.').replace(/^นางสาว\s*/, 'น.ส.'); }
function qTokens(q) {
  return String(q || '').trim().split(/\s+/).map(function (t) { var p; do { p = t; t = t.replace(Q_PREFIX, ''); } while (t && t !== p); return t.toLowerCase(); }).filter(String);
}
function nameHit(toks, name, code) {
  if (!toks.length) return true;
  var full = stripTitle(name).replace(/\s+/g, '').toLowerCase(), parts = stripTitle(name).toLowerCase().split(/\s+/);
  return toks.every(function (t) { return String(code).indexOf(t) === 0 || full.indexOf(t) >= 0 || parts.some(function (w) { return w.indexOf(t) === 0; }); });
}
/** สถานะ ณ วันที่ทำหัตถการ: {block, text} */
function personState(r, date) {
  if (!r) return { block: false, text: '' };
  if (r.st && date && date >= r.st) return { block: true, text: 'พ้นสภาพ ' + thDate(r.st) };
  if (r.ds && date && date < r.ds) return { block: false, warn: true, text: 'เริ่มงาน ' + thDate(r.ds) };
  if (r.hs === 'LEFT' && !r.st) return { block: false, warn: true, text: 'พ้นสภาพ (ไม่ทราบวันที่)' };
  return { block: false, text: '' };
}
function codeCount(r, hr) { if (!r || !r.c || !hr) return 0; var m = (',' + r.c).match(new RegExp(',' + hr.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + ':(\\d+)')); return m ? +m[1] : 0; }
/** ค้นในทะเบียน · opt: {doctor, unit, hrCode, date, exclude:{}} → [{e,n,p,score,state,cnt}] */
function regSearch(q, opt) {
  opt = opt || {}; var toks = qTokens(q), out = [];
  REG.rows.forEach(function (r) {
    if (!r.a) return;
    if (opt.doctor ? !r.d : !r.s) return;
    if (opt.exclude && opt.exclude[r.e]) return;
    if (!nameHit(toks, r.n, r.e)) return;
    var cnt = codeCount(r, opt.hrCode), inUnit = opt.unit && (',' + r.u + ',').indexOf(',' + opt.unit + ',') >= 0;
    var st = personState(r, opt.date);
    var score = (st.block ? -1e6 : 0) + cnt * 1000 + (inUnit ? 500 : 0) + Math.min(r.k, 400) + (r.l && opt.date && r.l.slice(0, 7) >= addYm(String(opt.date).slice(0, 7), -3) ? 200 : 0);
    out.push({ e: r.e, n: r.n, p: r.p, score: score, state: st, cnt: cnt, inUnit: inUnit, uses: r.k });
  });
  out.sort(function (a, b) { return b.score - a.score || stripTitle(a.n).localeCompare(stripTitle(b.n), 'th'); });
  return out;
}

/* =================================================================== ช่องเลือก (พิมพ์ค้นหา หรือกดเลือกจากรายการ) */
/**
 * combo(el, opt)
 *  opt.placeholder · opt.items(q) → [{v, t, s, badge, dis, why, hd}] (hd = หัวข้อกลุ่ม)
 *  opt.onPick(item) · opt.more(q) → Promise<items> (ปุ่ม "ค้นในรายชื่อ HRMi ทั้งหมด") · opt.moreLabel
 *  opt.value / opt.valueText = ค่าที่เลือกไว้ (โหมดเลือกค่าเดียว · แสดงในช่อง) · opt.keepOpen = เลือกแล้วล้างช่อง (โหมดเพิ่มหลายคน)
 */
function combo(el, opt) {
  el.innerHTML = '<div class="cb' + (opt.disabled ? ' dis' : '') + '"><div class="cb-in">' + ic('search', 'cb-ic') + '<input class="inp" autocomplete="off" spellcheck="false" placeholder="' + esc(opt.placeholder || 'พิมพ์เพื่อค้นหา') + '"' + (opt.disabled ? ' disabled' : '') + '>' +
    '<button type="button" class="cb-x" tabindex="-1" aria-label="ล้าง">' + ic('x') + '</button><button type="button" class="cb-dn" tabindex="-1" aria-label="แสดงรายการ">' + ic('chev') + '</button></div><div class="cb-dd hide" role="listbox"></div></div>';
  var box = $('.cb', el), inp = $('input', el), dd = $('.cb-dd', el), list = [], idx = -1, extra = null, lastQ = null;
  var setText = function () { inp.value = opt.value ? (opt.valueText || opt.value) : ''; box.classList.toggle('has', !!opt.value); };
  setText();
  var render = function () {
    var q = inp.value.trim(), base = opt.items(opt.value && q === (opt.valueText || '') ? '' : q) || [];
    list = base.concat(extra && extra.q === q ? extra.items : []);
    var sel = list.filter(function (x) { return !x.hd && !x.dis; });
    idx = sel.length ? 0 : -1;
    var n = 0, h = list.map(function (x) {
      if (x.hd) return '<div class="cb-hd">' + esc(x.hd) + '</div>';
      var k = x.dis ? -1 : n++;
      return '<div class="cb-it' + (x.dis ? ' dis' : '') + (k === 0 ? ' on' : '') + (opt.value && x.v === opt.value ? ' cur' : '') + '" data-k="' + k + '"' + (x.why ? ' title="' + esc(x.why) + '"' : '') + '><div class="cb-t">' + x.t + '</div>' + (x.s || x.badge ? '<div class="cb-s">' + (x.badge || '') + (x.s ? '<span>' + x.s + '</span>' : '') + '</div>' : '') + '</div>';
    }).join('');
    if (!sel.length && !list.length) h = '<div class="cb-none">' + (q ? 'ไม่พบ "' + esc(q) + '" ในรายการ' : 'ไม่มีรายการ') + '</div>';
    if (opt.more && q.length >= 2 && !(extra && extra.q === q)) h += '<div class="cb-more" data-more>' + ic('search') + ' ค้นหา "' + esc(q) + '" ' + esc(opt.moreLabel || 'ในรายชื่อ HRMi ทั้งหมด') + '</div>';
    if (extra && extra.q === q && !extra.items.length) h += '<div class="cb-none">ไม่พบใน HRMi</div>';
    dd.innerHTML = h; dd.classList.remove('hide'); box.classList.add('open');
    dd._sel = sel;
    $$('.cb-it', dd).forEach(function (d) { d.onmousedown = function (e) { e.preventDefault(); var k = +d.dataset.k; if (k >= 0) choose(sel[k]); else if (d.title) toast(d.title, 'warn'); }; });
    var m = $('[data-more]', dd); if (m) m.onmousedown = function (e) { e.preventDefault(); doMore(q); };
    var cur = $('.cb-it.cur', dd); if (cur) cur.scrollIntoView({ block: 'nearest' });
  };
  var doMore = function (q) {
    var m = $('[data-more]', dd); if (m) m.innerHTML = '<span class="spin" style="width:14px;height:14px;border-width:2px"></span> กำลังค้นใน HRMi…';
    opt.more(q).then(function (items) { extra = { q: q, items: items.length ? [{ hd: 'ผลจากรายชื่อ HRMi (' + items.length + ')' }].concat(items) : [] }; if (document.activeElement === inp) render(); }).catch(errToast);
  };
  var close = function () { dd.classList.add('hide'); box.classList.remove('open'); };
  var choose = function (x) {
    if (!x || x.dis) return;
    if (opt.keepOpen) { inp.value = ''; extra = null; opt.onPick(x); setTimeout(function () { if (document.activeElement === inp) render(); }, 0); return; }
    opt.value = x.v; opt.valueText = x.label || stripTags(x.t); setText(); close(); inp.blur(); opt.onPick(x);
  };
  var move = function (d) { var it = $$('.cb-it:not(.dis)', dd); if (!it.length) return; idx = Math.max(0, Math.min(it.length - 1, idx + d)); it.forEach(function (x, i) { x.classList.toggle('on', i === idx); }); it[idx].scrollIntoView({ block: 'nearest' }); };
  inp.onfocus = function () { if (opt.value) inp.select(); render(); };
  inp.oninput = debounce(function () { if (inp.value.trim() !== lastQ) { lastQ = inp.value.trim(); render(); } }, 60);
  inp.onkeydown = function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (dd.classList.contains('hide')) render(); else move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); var s = dd._sel || []; if (s[idx]) choose(s[idx]); else if (opt.more && inp.value.trim().length >= 2) doMore(inp.value.trim()); }
    else if (e.key === 'Escape') { close(); setText(); inp.blur(); }
    else if (e.key === 'Tab') close();
  };
  inp.onblur = function () { setTimeout(function () { close(); if (!opt.keepOpen) setText(); }, 150); };
  $('.cb-dn', el).onmousedown = function (e) { e.preventDefault(); if (opt.disabled) return; if (box.classList.contains('open')) { close(); inp.blur(); } else { inp.focus(); } };
  $('.cb-x', el).onmousedown = function (e) { e.preventDefault(); if (opt.disabled) return; inp.value = ''; extra = null; if (opt.value && opt.onClear) { opt.value = ''; opt.valueText = ''; box.classList.remove('has'); opt.onClear(); } inp.focus(); render(); };
  return { input: inp, set: function (v, t) { opt.value = v; opt.valueText = t; setText(); }, refresh: function () { if (!dd.classList.contains('hide')) render(); }, focus: function () { inp.focus(); } };
}
function stripTags(h) { var d = document.createElement('div'); d.innerHTML = h; return d.textContent || ''; }

/** รายการคนสำหรับ combo (จากทะเบียน) */
function personItems(q, opt) {
  var rows = regSearch(q, opt), lim = q ? 40 : 60, out = [];
  if (!q && opt.hrCode) {
    var hist = rows.filter(function (r) { return r.cnt > 0 && !r.state.block; }).slice(0, 25), rest = rows.filter(function (r) { return hist.indexOf(r) < 0; }).slice(0, lim - hist.length);
    if (hist.length) out.push({ hd: 'เคยปฏิบัติงานในตำแหน่งนี้' });
    out = out.concat(hist.map(pItem));
    if (rest.length) out.push({ hd: hist.length ? 'รายชื่ออื่นในทะเบียน' : 'รายชื่อในทะเบียน' });
    return out.concat(rest.map(pItem));
  }
  if (!q && opt.doctor && opt.unit) {
    var u = rows.filter(function (r) { return r.inUnit; }), o = rows.filter(function (r) { return !r.inUnit; });
    if (u.length) out.push({ hd: 'แพทย์ที่เคยทำหัตถการหน่วยนี้' });
    out = out.concat(u.slice(0, lim).map(pItem));
    if (o.length) out.push({ hd: 'แพทย์อื่นในทะเบียน' });
    return out.concat(o.slice(0, lim).map(pItem));
  }
  return rows.slice(0, lim).map(pItem);
}
function pItem(r) {
  var badge = r.state.block ? '<em class="pb bad">' + esc(r.state.text) + '</em>' : r.state.warn ? '<em class="pb warn">' + esc(r.state.text) + '</em>' : (r.cnt ? '<em class="pb ok">เคย ' + r.cnt + ' ครั้ง</em>' : '');
  return { v: r.e, t: esc(r.n), label: r.n, s: esc(r.e) + (r.p ? ' · ' + esc(r.p) : ''), badge: badge, dis: r.state.block, why: r.state.block ? r.n + ' ' + r.state.text + ' — เลือกได้เฉพาะหัตถการที่ทำก่อนวันพ้นสภาพ' : '' };
}
/** ค้นในรายชื่อ HRMi ทั้งหมด (คนที่ยังไม่อยู่ในทะเบียน) → รายการ combo */
function hrmiItems(q, opt) {
  return api('searchPeople', { q: q, doctor: !!opt.doctor, unit: opt.unit || '', limit: 20 }).then(function (l) {
    rememberPeople(l);
    return l.filter(function (p) { return !(opt.exclude && opt.exclude[p.empCode]); }).map(function (p) {
      var left = p.dateStop && opt.date && opt.date >= p.dateStop;
      var badge = left ? '<em class="pb bad">พ้นสภาพ ' + esc(thDate(p.dateStop)) + '</em>' : p.left ? '<em class="pb warn">พ้นสภาพ</em>' : (p.wide ? '<em class="pb warn">ไม่ใช่ตำแหน่งแพทย์</em>' : '<em class="pb">HRMi</em>');
      return { v: p.empCode, t: esc(p.name), label: p.name, s: esc(p.empCode) + (p.position ? ' · ' + esc(p.position) : ''), badge: badge, dis: left, why: left ? p.name + ' พ้นสภาพ ' + thDate(p.dateStop) : '', hrmi: p };
    });
  });
}
