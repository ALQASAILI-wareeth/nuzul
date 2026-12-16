/* نُزُل — ما يرجّع الزائر: آخر بحث، المفضلة، الإضافة للشاشة الرئيسية.
   كل شي محفوظ على جهاز الزائر فقط (localStorage)، بدون تسجيل وبدون إرسال لأي خادم. */
(function () {
  'use strict';
  var K_LAST = 'nuzul_last', K_FAV = 'nuzul_favs', K_HIST = 'nuzul_history', HIST_MAX = 300, K_VIS = 'nuzul_visits', K_A2HS = 'nuzul_a2hs_off';

  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function lang() { return document.documentElement.lang === 'en' ? 'en' : 'ar'; }
  // البيانات المحفوظة في المتصفح ممكن ترجع بأي شكل (قديمة، تالفة، أو معدّلة باليد): ننظفها قبل أي استخدام
  function str(v) { return typeof v === 'string' ? v : ''; }
  function num(v, lo, hi, d) { var n = (typeof v === 'number' || typeof v === 'string') ? Math.round(Number(v)) : NaN; return isFinite(n) && n !== 0 ? Math.min(hi, Math.max(lo, n)) : d; }
  function isYmd(s) { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; var a = s.split('-'), d = new Date(+a[0], +a[1] - 1, +a[2], 12); return !isNaN(d) && ymd(d) === s; }

  // صيغ العدد من مساعد واحد (plural.js، Intl.PluralRules): «ليلتان»، «3 ليالٍ»، «11 ليلة»…
  function P(l, n, w) { return window.NZ_PLURAL ? window.NZ_PLURAL(l, n, w) : n + ' ' + w; }
  var T = {
    ar: {h: 'كمّل من وين وقفت', last: 'آخر بحث', go: 'كمّل بحثك', favH: 'مفضلتك', see: 'شوف السعر', rm: 'حذف من المفضلة',
      nights: function (n) { return P('ar', n, 'night'); }, ad: function (n) { return P('ar', n, 'adult'); }, kd: function (n) { return P('ar', n, 'child'); }, rm2: function (n) { return P('ar', n, 'room'); },
      cont: 'كمّل بحثك', sugg: 'تواريخ مقترحة',
      histH: 'رحلاتي السابقة', histAll: function (n) { return 'عرض الكل (' + n + ')'; }, histLess: 'عرض أقل', histRm: 'حذف من السجل',
      histDel: 'حذف', histWent: 'فتحت موقع الحجز', histSite: function (x) { return 'فتحت ' + x; }, histNote: 'اسحب الرحلة لليمين عشان تحذفها. السجل محفوظ على جهازك فقط، وأضف نُزُل للشاشة الرئيسية عشان يبقى.',
      a2: '📲 خلّ نُزُل على شاشتك الرئيسية عشان توصله بضغطة.', a2ios: 'اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».', a2b: 'أضف', a2x: 'إغلاق'},
    en: {h: 'Pick up where you left off', last: 'Last search', go: 'Continue', favH: 'Your favourites', see: 'See price', rm: 'Remove from favourites',
      nights: function (n) { return P('en', n, 'night'); }, ad: function (n) { return P('en', n, 'adult'); }, kd: function (n) { return P('en', n, 'child'); }, rm2: function (n) { return P('en', n, 'room'); },
      cont: 'Continue your search', sugg: 'Suggested dates',
      histH: 'My past trips', histAll: function (n) { return 'Show all (' + n + ')'; }, histLess: 'Show less', histRm: 'Remove from history',
      histDel: 'Delete', histWent: 'Opened a booking site', histSite: function (x) { return 'Opened ' + x; }, histNote: 'Swipe a trip left to delete it. Saved on this device only; add NUZUL to your home screen to keep it.',
      a2: '📲 Keep NUZUL on your home screen for one-tap access.', a2ios: 'Tap Share, then “Add to Home Screen”.', a2b: 'Add', a2x: 'Close'}
  };

  /* ---------- آخر بحث ---------- */
  function saveSearch(S, name) {
    if (!S || !S.d) return;
    set(K_LAST, {d: S.d, n: S.n || '', name: name || S.n || S.d, ci: S.cin, co: S.cout, a: S.adults, r: S.rooms, k: (S.ages || []).join(','), ts: Date.now()});
  }
  // أعمار الأطفال المحفوظة: "5,9" فقط (0–17، حد أقصى 6)، وأي شي ثاني يرجع فاضي
  function kids(v) { v = str(v); return /^(1[0-7]|\d)(,(1[0-7]|\d)){0,5}$/.test(v) ? v : ''; }
  function kidsX(k, extra) { var x = extra || {}; if (k) { x.c = k.split(',').length; x.ca = k; } return x; }
  // آخر بحث بعد التنظيف: نصوص فقط، تواريخ صحيحة فقط، وعدد البالغين والغرف أرقام ضمن الحدود
  function lastSearch() {
    var v = get(K_LAST, null);
    if (!v || typeof v !== 'object' || Array.isArray(v) || !str(v.d).trim()) return null;
    return {d: str(v.d), n: str(v.n), name: str(v.name), ci: isYmd(v.ci) ? v.ci : '', co: isYmd(v.co) ? v.co : '', a: num(v.a, 1, 10, 2), r: num(v.r, 1, 5, 1), k: kids(v.k)};
  }
  // التواريخ القديمة ما تنفع: نرجّع نفس عدد الليالي ابتداءً من بكرة
  function freshDates(ci, co) {
    var today = ymd(new Date());
    if (ci && co && ci >= today && co > ci) return {ci: ci, co: co, kept: true};
    var n = 3;
    if (ci && co) { var d = Math.round((new Date(co) - new Date(ci)) / 864e5); if (d >= 1 && d <= 30) n = d; }
    var a = new Date(); a.setDate(a.getDate() + 1); var b = new Date(a); b.setDate(b.getDate() + n);
    return {ci: ymd(a), co: ymd(b), kept: false};
  }
  function resultsUrl(d, n, dates, a, r, extra) {
    var p = new URLSearchParams({d: d, n: n || '', ci: dates.ci, co: dates.co, a: a || 2, r: r || 1});
    // v2 (المرحلة 3، بدون تواريخ صامتة): تواريخ جددناها من بكرة (القديمة فاتت أو ما فيه تواريخ) هي اقتراح: sd=1،
    // وصفحة النتائج تعرضها «تواريخ مقترحة» وروابط مواقع الحجز تنتظر تأكيد الزائر
    if (dates.kept === false) p.set('sd', '1');
    if (extra) Object.keys(extra).forEach(function (k) { p.set(k, extra[k]); });
    return '/results.html?' + p.toString();
  }

  /* ---------- المفضلة ---------- */
  // المفضلة بعد التنظيف: نتجاهل أي عنصر مو كائن أو ناقص الاسم/المعرّف/الوجهة، والباقي يرجع نصوص فقط
  // فنادق تغيّر اسمها (علامة تجارية جديدة، تدقيق 14 ديسمبر 2026): المفضلة والرحلات المحفوظة بالاسم القديم تنقرأ بالاسم الجديد
  var RENAMED = Object.assign(Object.create(null), {
    'Loews Santa Monica Beach Hotel': ['Regent Santa Monica Beach', 'ريجنت سانتا مونيكا بيتش'],
    'The Table Bay Hotel': ['InterContinental Table Bay Cape Town', 'إنتركونتيننتال تيبل باي كيب تاون'],
    'Laico Tunis': ['Radisson Blu Hotel & Convention Center, Tunis', 'راديسون بلو تونس']
  });
  function renamed(x) { var r = RENAMED[x.n]; if (r) { x.n = r[0]; x.ar = r[1]; x.id = ''; } return x; }
  function favs() {
    var f = get(K_FAV, []);
    if (!Array.isArray(f)) return [];
    return f.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x) && str(x.id) && str(x.n) && str(x.d); })
      .map(function (x) { var o = renamed({id: x.id, city: str(x.city), d: x.d, cityAr: str(x.cityAr), n: x.n, ar: str(x.ar), ts: num(x.ts, 0, 9e15, 0)}); if (!o.id) o.id = favId(o.city, o.n); return o; });
  }
  function favId(city, hotel) { return (city + '|' + hotel).toLowerCase(); }
  function isFav(city, hotel) { var id = favId(city, hotel); return favs().some(function (f) { return f.id === id; }); }
  function toggleFav(o) {
    var id = favId(o.city, o.n), list = favs(), i = -1;
    list.forEach(function (f, j) { if (f.id === id) i = j; });
    if (i >= 0) list.splice(i, 1);
    else list.unshift({id: id, city: o.city, d: o.d, cityAr: o.cityAr || '', n: o.n, ar: o.ar || '', ts: Date.now()});
    set(K_FAV, list.slice(0, 40));
    return i < 0;
  }
  function favCount(city) { return favs().filter(function (f) { return f.city === city; }).length; }

  /* ---------- رحلاتي السابقة: كل فندق فتحه الزائر، من أول استخدام، على جهازه فقط ---------- */
  // السجل بعد التنظيف: نتجاهل أي عنصر تالف، والباقي نصوص وتواريخ صحيحة فقط
  function hist() {
    var h = get(K_HIST, []);
    if (!Array.isArray(h)) return [];
    return h.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x) && str(x.n) && str(x.d); })
      .map(function (x) { var o = renamed({id: str(x.id), city: str(x.city), d: x.d, cityAr: str(x.cityAr), cn: str(x.cn).slice(0, 60), n: x.n, ar: str(x.ar), ci: isYmd(x.ci) ? x.ci : '', co: isYmd(x.co) ? x.co : '',
        a: num(x.a, 1, 10, 2), r: num(x.r, 1, 5, 1), k: kids(x.k), ts: num(x.ts, 0, 9e15, 0), go: x.go === true, site: str(x.site).slice(0, 30)}); if (!o.id) o.id = histKey(o); return o; })
      .slice(0, HIST_MAX);
  }
  // نفس الفندق بنفس تاريخ الدخول = نفس الرحلة: نحدّثها وننقلها لفوق بدل ما نكررها
  function histKey(o) { return (str(o.city) + '|' + str(o.n) + '|' + str(o.ci)).toLowerCase(); }
  function addHistory(o) {
    if (!o || !str(o.n) || !str(o.d)) return;
    var id = histKey(o), list = hist(), old = null;
    list = list.filter(function (x) { if (x.id === id) { old = x; return false; } return true; });
    list.unshift({id: id, city: str(o.city), d: str(o.d), cityAr: str(o.cityAr), cn: str(o.cn).slice(0, 60), n: str(o.n), ar: str(o.ar), ci: isYmd(o.ci) ? o.ci : '', co: isYmd(o.co) ? o.co : '',
      a: num(o.a, 1, 10, 2), r: num(o.r, 1, 5, 1), k: kids(o.k), ts: Date.now(), go: !!(old && old.go), site: old ? old.site : ''});
    set(K_HIST, list.slice(0, HIST_MAX));
  }
  function markBooked(o, site) {
    var id = histKey(o), list = hist(), hit = false;
    list.forEach(function (x) { if (x.id === id) { x.go = true; x.site = str(site).slice(0, 30); x.ts = Date.now(); hit = true; } });
    if (hit) set(K_HIST, list);
  }
  var histOpen = false;
  // سحب الرحلة نحو بداية السطر (يمين في العربي، يسار في الإنجليزي) يكشف زر الحذف، والضغط عليه يحذف
  var SW_OPEN = 92;
  function swipeRows(box) {
    var rtl = (document.documentElement.dir || (lang() === 'ar' ? 'rtl' : 'ltr')) === 'rtl', sg = rtl ? 1 : -1;
    var rows = [].slice.call(box.querySelectorAll('.hr'));
    function shut(except) { rows.forEach(function (r) { if (r !== except && r.classList.contains('open')) { r.classList.remove('open'); r.querySelector('.c').style.transform = ''; } }); }
    rows.forEach(function (r) {
      var c = r.querySelector('.c'), del = r.querySelector('.del'), x0 = 0, y0 = 0, base = 0, off = 0, drag = false, id = null, moved = false;
      c.addEventListener('pointerdown', function (e) { if (e.button > 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; base = r.classList.contains('open') ? SW_OPEN : 0; off = base; drag = false; moved = false; });
      c.addEventListener('pointermove', function (e) {
        if (e.pointerId !== id) return; var dx = (e.clientX - x0) * sg, dy = e.clientY - y0;
        if (!drag) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 10) id = null; return; } drag = true; moved = true; shut(r); r.classList.add('drag'); try { c.setPointerCapture(id); } catch (x) {} }
        off = Math.max(0, Math.min(SW_OPEN + 24, base + dx)); c.style.transform = 'translateX(' + (off * sg) + 'px)';
      });
      function end(e) { if (e.pointerId !== id) return; id = null; r.classList.remove('drag'); if (!drag) return; drag = false;
        var open = off > SW_OPEN / 2.5; r.classList.toggle('open', open); c.style.transform = open ? 'translateX(' + (SW_OPEN * sg) + 'px)' : ''; }
      c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
      // بعد السحب ما نفتح الرابط بالغلط، ولو البطاقة مفتوحة أول ضغطة تقفلها
      c.addEventListener('click', function (e) { if (moved || r.classList.contains('open')) { e.preventDefault(); e.stopPropagation(); if (!moved) shut(); moved = false; } }, true);
      del.addEventListener('focus', function () { shut(r); r.classList.add('open'); c.style.transform = 'translateX(' + (SW_OPEN * sg) + 'px)'; });
      del.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== del && !r.matches(':hover')) { r.classList.remove('open'); c.style.transform = ''; } }, 150); });
      del.onclick = function () { var hid = del.getAttribute('data-hrm'); r.classList.add('gone'); setTimeout(function () { set(K_HIST, hist().filter(function (h) { return h.id !== hid; })); renderHome(); }, 180); };
    });
    if (!document.__nzSw) { document.__nzSw = 1; document.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('.nzk .hr')) { var b = document.getElementById('nzkeep'); if (b) [].slice.call(b.querySelectorAll('.hr.open')).forEach(function (r) { r.classList.remove('open'); r.querySelector('.c').style.transform = ''; }); } }); }
  }

  /* ---------- قسم «كمّل من وين وقفت» في الصفحة الرئيسية ---------- */
  function css() {
    if (document.getElementById('nzkeep-css')) return;
    var s = document.createElement('style'); s.id = 'nzkeep-css';
    s.textContent =
      '.nzk{max-width:1100px;margin:18px auto 0;padding:0 16px}' +
      '.nzk h2{font-size:var(--nz-fs-title-m);font-weight:700;color:var(--nz-text-heading);margin:0 0 10px}' +
      '.nzk .row{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}' +
      '.nzk .c{background:var(--nz-surface);border:1px solid var(--nz-divider);border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:10px;min-width:0}' +
      '.nzk .c.last{border:2px solid var(--nz-p-teal)}' +
      '.nzk .c .tx{flex:1;min-width:0}' +
      '.nzk .c small{display:block;color:var(--nz-text-secondary);font-size:var(--nz-fs-label-m);font-weight:700}' +
      '.nzk .c b{display:block;font-size:var(--nz-fs-label-l);font-weight:700;color:var(--nz-text-heading);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.nzk .c span{display:block;color:var(--nz-text-secondary);font-size:var(--nz-fs-label-m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.nzk .c a.go{flex-shrink:0;background:var(--nz-p-gold);color:var(--nz-p-navy);font-weight:700;font-size:var(--nz-fs-label-m);border-radius:12px;padding:0 14px;height:44px;display:flex;align-items:center;white-space:nowrap}' +
      '.nzk .c button{flex-shrink:0;width:44px;height:44px;border:0;background:var(--nz-surface);color:var(--nz-error);border-radius:12px;font-size:var(--nz-fs-title-m);cursor:pointer}' +
      '.nzk h3{font-size:var(--nz-fs-body-m);font-weight:700;color:var(--nz-text-heading);margin:14px 0 8px}' +
      '.nzk .c small.went{color:var(--nz-success);margin-top:2px}' +
      '.nzk .hb{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
      '.nzk .hb button{height:40px;padding:0 14px;border-radius:999px;font:inherit;font-weight:700;font-size:var(--nz-fs-label-m);cursor:pointer;border:1.5px solid var(--nz-divider);background:var(--nz-surface);color:var(--nz-text-heading)}' +
      '.nzk .hr{position:relative;border-radius:16px;overflow:hidden;transition:opacity var(--nz-dur-m),transform var(--nz-dur-m)}' +
      '.nzk .hr.gone{opacity:0;transform:scale(.96)}' +
      '.nzk .hr .c{position:relative;z-index:1;height:100%;touch-action:pan-y;transition:transform var(--nz-dur-m) var(--nz-ease-standard);user-select:none;-webkit-user-select:none}' +
      '.nzk .hr.drag .c{transition:none}' +
      '.nzk .hr .c a{-webkit-user-drag:none;-webkit-touch-callout:none}' +
      '.nzk .hr:not(.open):not(.drag) .del{opacity:0}' +
      // زر الحذف بخلفية الخطأ الأساسية (--nz-p-error) في الوضعين، ونصه أبيض 6.5:1؛ دور الخطأ في الداكن لون نص فاتح، مو خلفية (مراجعة R5، B1)
      '.nzk .hr .del{position:absolute;inset-block:0;inset-inline-end:0;width:92px;border:0;background:var(--nz-p-error);color:var(--nz-p-white);font:inherit;font-weight:700;font-size:var(--nz-fs-label-m);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer}' +
      '.nzk .hr .del span{font-size:var(--nz-fs-title-l);line-height:1}' +
      '.nzk .hr .del:focus-visible{outline:3px solid var(--nz-p-white);outline-offset:-4px}' +
      '@media(prefers-reduced-motion:reduce){.nzk .hr,.nzk .hr .c{transition:none}}' +
      '.nzk .hn{margin:8px 0 0;color:var(--nz-text-secondary);font-size:var(--nz-fs-label-m)}' +
      '.nza{position:fixed;inset-inline:12px;bottom:12px;z-index:60;background:var(--nz-p-navy);color:var(--nz-p-white);border-radius:16px;padding:12px 14px;box-shadow:0 10px 30px rgb(var(--nz-p-navy-rgb) / .35);display:flex;align-items:center;gap:10px;font-size:var(--nz-fs-label-m);line-height:1.5}' +
      '.nza p{margin:0;flex:1}.nza small{display:block;font-size:var(--nz-fs-label-m)}' +
      '.nza button{border:0;border-radius:10px;height:44px;padding:0 14px;font:inherit;font-weight:700;cursor:pointer}' +
      '.nza .ok{background:var(--nz-p-gold);color:var(--nz-p-navy)}.nza .x{background:transparent;color:var(--nz-p-white);width:44px;padding:0;font-size:var(--nz-fs-title-l)}' +
      '@media(min-width:700px){.nza{inset-inline:auto 20px;max-width:420px}}';
    document.head.appendChild(s);
  }

  function renderHome() {
    var anchor = document.querySelector('.wrap.search'); if (!anchor) return;
    var L = T[lang()], last = lastSearch(), fv = favs(), hs = hist();
    var box = document.getElementById('nzkeep');
    if (!last && !fv.length && !hs.length) { if (box) box.remove(); return; }
    css();
    if (!box) { box = document.createElement('div'); box.id = 'nzkeep'; box.className = 'nzk'; anchor.after(box); }
    var ar = lang() === 'ar', loc = ar ? 'ar-AE-u-nu-latn' : 'en-GB';
    var dt = function (s) { return new Date(s + 'T12:00:00').toLocaleDateString(loc, {day: 'numeric', month: 'short'}); };
    var html = '<h2>' + L.h + '</h2><div class="row">';
    var base = last ? freshDates(last.ci, last.co) : freshDates('', '');
    if (last) {
      var n = Math.max(1, Math.round((new Date(base.co) - new Date(base.ci)) / 864e5));
      var nm = ar ? (last.name || last.n || last.d) : last.d;
      html += '<div class="c last"><div class="tx"><small>' + L.last + '</small><b>' + esc(nm) + '</b><span>' + esc(dt(base.ci) + ' – ' + dt(base.co) + ' · ' + L.nights(n) + ' · ' + L.ad(last.a)) + '</span></div>' +
        '<a class="go" href="' + esc(resultsUrl(last.d, last.n, base, last.a, last.r, kidsX(last.k))) + '">' + L.go + '</a></div>';
    }
    html += '</div>';
    if (fv.length) {
      html += '<h3>❤️ ' + L.favH + ' (' + fv.length + ')</h3><div class="row">';
      fv.slice(0, 6).forEach(function (f) {
        html += '<div class="c"><div class="tx"><b>' + esc(ar ? (f.ar || f.n) : f.n) + '</b><span>' + esc(ar ? (f.cityAr || f.d) : f.d) + '</span></div>' +
          '<a class="go" href="' + esc(resultsUrl(f.d, '', base, last && last.a, last && last.r, kidsX(last && last.k, {fav: 1}))) + '">' + L.see + '</a>' +
          '<button type="button" data-rm="' + esc(f.id) + '" aria-label="' + L.rm + '" title="' + L.rm + '">✕</button></div>';
      });
      html += '</div>';
    }
    if (hs.length) {
      var mo = function (h) { var d = h.ci ? new Date(h.ci + 'T12:00:00') : new Date(h.ts); return isNaN(d) ? '' : d.toLocaleDateString(loc, {month: 'long', year: 'numeric'}); };
      html += '<h3 id="nzhist">🧳 ' + L.histH + ' (' + hs.length + ')</h3><div class="row">';
      (histOpen ? hs : hs.slice(0, 6)).forEach(function (h) {
        html += '<div class="hr"><button type="button" class="del" data-hrm="' + esc(h.id) + '" aria-label="' + L.histRm + '"><span aria-hidden="true">✕</span>' + L.histDel + '</button><div class="c"><div class="tx"><b>' + esc(ar ? (h.ar || h.n) : h.n) + '</b><span>' + esc((ar ? (h.cityAr || h.d) : h.d) + (mo(h) ? ' · ' + mo(h) : '')) + '</span>' +
          (h.go ? '<small class="went">✓ ' + esc(h.site ? L.histSite(h.site) : L.histWent) + '</small>' : '') + '</div>' +
          '<a class="go" draggable="false" href="' + esc(resultsUrl(h.d, '', freshDates(h.ci, h.co), h.a, h.r)) + '">' + L.see + '</a></div></div>';
      });
      html += '</div>' + (hs.length > 6 ? '<div class="hb"><button type="button" class="more" id="nzhMore">' + (histOpen ? L.histLess : L.histAll(hs.length)) + '</button></div>' : '') +
        '<p class="hn">' + L.histNote + '</p>';
    }
    box.innerHTML = html;
    swipeRows(box);
    var hm = document.getElementById('nzhMore'); if (hm) hm.onclick = function () { histOpen = !histOpen; renderHome(); };
    box.querySelectorAll('[data-rm]').forEach(function (b) {
      b.onclick = function () { set(K_FAV, favs().filter(function (f) { return f.id !== b.getAttribute('data-rm'); })); renderHome(); };
    });
  }

  /* ---------- بطاقة «كمّل بحثك» في الرئيسية (v2، المرحلة 2؛ D4 F11 وD1-14) ----------
     للزائر اللي له بحث سابق (nuzul_last، نفس المفتاح بدون أي بيانات جديدة): المدينة والتواريخ والنزلاء، والضغط يفتح نفس البحث.
     التواريخ اللي فاتت تصير من بكرة بنفس عدد الليالي، ونكتب عليها «تواريخ مقترحة» عشان الزائر يشوفها قبل أي رابط حجز.
     مكانها محجوز قبل أول رسم (سكربت nzDir في index.html يضيف nz-ret على <html> لو فيه بحث سابق)، فما تتحرك الصفحة لما تتعبّى */
  function dayMonth(s, ar) { var d = new Date(s + 'T12:00:00'); return d.getDate() + ' ' + new Intl.DateTimeFormat(ar ? 'ar-AE-u-nu-latn' : 'en-GB', {month: ar ? 'long' : 'short'}).format(d); }
  function span(ci, co, ar) {
    var a = new Date(ci + 'T12:00:00'), b = new Date(co + 'T12:00:00');
    if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return a.getDate() + '–' + dayMonth(co, ar);
    return dayMonth(ci, ar) + ' – ' + dayMonth(co, ar);
  }
  var CONT_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3h3"/><path d="M12 8v4.2l2.8 1.8"/></svg>',
    CONT_CH = '<svg class="nz-cv" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>';
  function renderCont() {
    var a = document.getElementById('nzCont'); if (!a) return;
    var l = last(), R = document.documentElement;
    if (!l) { R.classList.remove('nz-ret'); a.removeAttribute('href'); a.textContent = ''; return; }
    var L = T[lang()], ar = lang() === 'ar', kids = l.k ? l.k.split(',').length : 0;
    var city = ar ? (l.name || l.n || l.d) : l.d;
    a.setAttribute('href', l.url);
    a.innerHTML = '<span class="nz-ci">' + CONT_IC + '</span><span class="nz-ct"><small></small><b></b><span></span></span>' + CONT_CH;
    a.querySelector('small').textContent = L.cont + (l.kept ? '' : ' · ' + L.sugg);
    a.querySelector('b').textContent = city + ' · ' + span(l.ci, l.co, ar);
    a.querySelector('.nz-ct > span').textContent = L.nights(l.nights) + ' · ' + L.ad(l.a) + (kids ? ' · ' + L.kd(kids) : '') + ' · ' + L.rm2(l.r);
    R.classList.add('nz-ret');
  }

  /* ---------- أضف للشاشة الرئيسية (يظهر من الزيارة الثانية فقط) ---------- */
  function visits() { return num(get(K_VIS, 0), 0, 1e9, 0); }
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; maybeA2hs(); });
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function maybeA2hs() {
    if (standalone() || get(K_A2HS, 0) || document.getElementById('nza')) return;
    if (visits() < 2) return;
    // الاقتراح للجوال والتابلت بس (شاشة لمس بدون ماوس). على الكمبيوتر متصفحه يعرض زر التثبيت بنفسه
    if (!(window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches)) return;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    if (!deferred && !ios) return;
    css();
    var L = T[lang()], d = document.createElement('div'); d.id = 'nza'; d.className = 'nza'; d.setAttribute('role', 'status');
    d.innerHTML = '<p>' + L.a2 + (deferred ? '' : '<small>' + L.a2ios + '</small>') + '</p>' +
      (deferred ? '<button type="button" class="ok">' + L.a2b + '</button>' : '') +
      '<button type="button" class="x" aria-label="' + L.a2x + '">✕</button>';
    document.body.appendChild(d);
    d.querySelector('.x').onclick = function () { set(K_A2HS, 1); d.remove(); };
    var ok = d.querySelector('.ok');
    if (ok) ok.onclick = function () { var p = deferred; deferred = null; set(K_A2HS, 1); d.remove(); if (p) p.prompt(); };
  }

  function boot() {
    // نعدّ الزيارة مرة وحدة في الجلسة
    try { if (!sessionStorage.getItem('nz_v')) { sessionStorage.setItem('nz_v', '1'); set(K_VIS, visits() + 1); } } catch (e) {}
    if (document.querySelector('.wrap.search')) {
      var both = function () { renderHome(); renderCont(); };
      both();
      var lb = document.getElementById('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(both, 0); });
      window.addEventListener('hashchange', function () { setTimeout(both, 0); });
      window.addEventListener('pageshow', both);
    }
    setTimeout(maybeA2hs, 4000);
    var lb2 = document.getElementById('langBtn'); if (lb2) lb2.addEventListener('click', function () { setTimeout(function () { var o = document.getElementById('nza'); if (o) { o.remove(); maybeA2hs(); } }, 80); });
  }

  // لصفحات «المفضلة» و«رحلاتي» في الشريط السفلي (signature.js): آخر بحث بتواريخ صالحة، ورابط يفتح الفندق نفسه في النتائج
  function last() {
    var l = lastSearch(); if (!l) return null;
    var dd = freshDates(l.ci, l.co), n = Math.max(1, Math.round((new Date(dd.co) - new Date(dd.ci)) / 864e5));
    return {d: l.d, n: l.n, name: l.name, ci: dd.ci, co: dd.co, kept: dd.kept, nights: n, a: l.a, r: l.r, k: l.k, url: resultsUrl(l.d, l.n, dd, l.a, l.r, kidsX(l.k))};
  }
  function hotelUrl(hotel, ci, co, a, r) {
    var l = lastSearch(), dd = freshDates(ci || (l && l.ci) || '', co || (l && l.co) || '');
    return resultsUrl(str(hotel), '', dd, a || (l && l.a) || 2, r || (l && l.r) || 1, kidsX(l && !ci ? l.k : ''));
  }
  window.NZKEEP = {addHistory: addHistory, markBooked: markBooked, history: hist, saveSearch: saveSearch, isFav: isFav, toggleFav: toggleFav, favCount: favCount, favs: favs, last: last, hotelUrl: hotelUrl,
    span: function (ci, co) { return isYmd(ci) && isYmd(co) ? span(ci, co, lang() === 'ar') : ''; }};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
