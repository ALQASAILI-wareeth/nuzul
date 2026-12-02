/* نُزُل — تصميم Signature: لوحة التواريخ، لوحة النزلاء والغرف، وشريط التنقل السفلي للجوال.
   الخانات الأصلية (التاريخ والقوائم) تبقى في الصفحة وهي مصدر القيم: هذي اللوحات تكتب فيها وتطلق نفس الأحداث،
   فكل منطق البحث والحفظ والروابط يشتغل مثل ما هو. */
(function () {
  'use strict';
  var D = document, H = D.documentElement;
  function $(id) { return D.getElementById(id); }
  function ar() { return H.lang !== 'en'; }
  var TX = {
    ar: { dates: 'التواريخ', pick: 'اختر التواريخ', guests: 'النزلاء والغرف', cin: 'الوصول', cout: 'المغادرة', done: 'تم', clear: 'مسح', close: 'إغلاق',
      prev: 'الشهر السابق', next: 'الشهر التالي', tonight: 'الليلة', tomorrow: 'ليلة بكرة', wknd: 'هذا الويكند', nwknd: 'الويكند الجاي',
      hintNone: 'إذا ما اخترت تواريخ، نبحث من بكرة لمدة 3 ليالي.', hintStart: 'اختر تاريخ المغادرة.',
      adults: 'البالغون', adultsS: '18 سنة فأكثر', kids: 'الأطفال', kidsS: 'من 0 إلى 17', rooms: 'الغرف', roomsS: 'غرفة واحدة لكل بالغ كحد أقصى',
      agesMiss: 'اختر عمر كل طفل.', less: function (w) { return 'أقل ' + w; }, more: function (w) { return 'زيادة ' + w; },
      n: function (k) { return k === 1 ? 'ليلة' : k === 2 ? 'ليلتان' : k <= 10 ? k + ' ليالٍ' : k + ' ليلة'; },
      g: function (a, c, r) { return (a === 1 ? 'بالغ' : a === 2 ? 'بالغان' : a + ' بالغين') + (c ? ' · ' + (c === 1 ? 'طفل' : c === 2 ? 'طفلان' : c + ' أطفال') : '') + ' · ' + (r === 1 ? 'غرفة' : r === 2 ? 'غرفتان' : r + ' غرف'); },
      nav: ['الرئيسية', 'بحث', 'العروض', 'رحلاتي'], navL: 'التنقل', noTrips: 'ما عندك رحلات محفوظة بعد. ابحث عن وجهة واضغط ♥ على الفندق اللي يعجبك، وبيظهر هنا آخر بحث ومفضلتك.' },
    en: { dates: 'Dates', pick: 'Choose dates', guests: 'Guests and rooms', cin: 'Check-in', cout: 'Check-out', done: 'Done', clear: 'Clear', close: 'Close',
      prev: 'Previous month', next: 'Next month', tonight: 'Tonight', tomorrow: 'Tomorrow night', wknd: 'This weekend', nwknd: 'Next weekend',
      hintNone: 'If you do not choose dates, we search from tomorrow for 3 nights.', hintStart: 'Choose your check-out date.',
      adults: 'Adults', adultsS: '18 and over', kids: 'Children', kidsS: 'Ages 0 to 17', rooms: 'Rooms', roomsS: 'At most one room per adult',
      agesMiss: 'Choose each child’s age.', less: function (w) { return 'Fewer ' + w.toLowerCase(); }, more: function (w) { return 'More ' + w.toLowerCase(); },
      n: function (k) { return k + (k === 1 ? ' night' : ' nights'); },
      g: function (a, c, r) { return a + (a === 1 ? ' adult' : ' adults') + (c ? ' · ' + c + (c === 1 ? ' child' : ' children') : '') + ' · ' + r + (r === 1 ? ' room' : ' rooms'); },
      nav: ['Home', 'Search', 'Deals', 'My trips'], navL: 'Navigation', noTrips: 'No saved trips yet. Search for a destination and tap ♥ on a hotel you like; your last search and favourites will show here.' }
  };
  function t(k) { return TX[ar() ? 'ar' : 'en'][k]; }
  var IC = {
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    ppl: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.3a3 3 0 010 5.4M18 14.4c1.6.7 2.6 2.300 3 4.600"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8.500a1 1 0 01-1 1h-4.500v-6h-5v6H5a1 1 0 01-1-1z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.200-4.200"/></svg>',
    tag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 12.300V4.500a1 1 0 011-1h7.800l8.200 8.200a1.500 1.500 0 010 2.100l-6.700 6.700a1.500 1.500 0 01-2.100 0z"/><circle cx="8" cy="8" r="1.500"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-7.500-4.600-9.200-9.400C1.600 7.600 3.900 4.500 7.200 4.500c2 0 3.600 1.100 4.800 2.800 1.200-1.700 2.800-2.800 4.800-2.800 3.300 0 5.600 3.100 4.400 6.600-1.700 4.800-9.200 9.400-9.200 9.400z"/></svg>'
  };

  // ---------- تواريخ ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function day(s) { var a = String(s || '').split('-'); return a.length === 3 ? new Date(+a[0], +a[1] - 1, +a[2], 12) : null; }
  function add(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return x; }
  function okIso(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !!day(s); }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12); }
  function nightsBetween(a, b) { return Math.round((day(b) - day(a)) / 864e5); }
  var fmtCache = {};
  function fmt(s, o) { var k = (ar() ? 'ar' : 'en') + JSON.stringify(o); var f = fmtCache[k] || (fmtCache[k] = new Intl.DateTimeFormat(ar() ? 'ar-AE' : 'en-GB', o)); return f.format(day(s)); }
  function firstDow() {
    try { var L = new Intl.Locale(navigator.language || (ar() ? 'ar-AE' : 'en-GB')); var w = L.getWeekInfo ? L.getWeekInfo() : L.weekInfo; if (w && w.firstDay) return w.firstDay % 7; } catch (e) {}
    return ar() ? 6 : 1;
  }

  // ---------- لوحة مشتركة ----------
  var scrim, panel, lastFocus, onClose;
  function ensurePanel() {
    if (panel) return;
    scrim = D.createElement('div'); scrim.className = 'sgx-scrim'; scrim.hidden = true;
    panel = D.createElement('div'); panel.className = 'sgx-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.tabIndex = -1;
    D.body.appendChild(scrim); D.body.appendChild(panel);
    scrim.addEventListener('click', function () { close(); });
    D.addEventListener('keydown', function (e) {
      if (panel.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') {
        var f = [].filter.call(panel.querySelectorAll('button:not([disabled]),select,[tabindex="0"],a[href]'), function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && D.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && D.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }
  function open(html, label, after, closer) {
    ensurePanel(); lastFocus = D.activeElement; onClose = closer || null;
    panel.innerHTML = html; panel.setAttribute('aria-labelledby', label);
    scrim.hidden = false; panel.hidden = false;
    void panel.offsetWidth; scrim.classList.add('on'); panel.classList.add('on');
    D.body.classList.add('sgx-lock');
    if (after) after();
  }
  function close(force) {
    if (!panel || panel.hidden) return;
    if (onClose && !force && onClose() === false) return;
    scrim.classList.remove('on'); panel.classList.remove('on');
    scrim.hidden = true; panel.hidden = true; D.body.classList.remove('sgx-lock');
    var keep = panel.querySelector('.sgx-ages-slot > *'); if (keep && keep.__home) keep.__home.appendChild(keep);
    panel.innerHTML = '';
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) { lastFocus.focus(); }
  }
  function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }

  // ---------- النموذج (الرئيسية أو تعديل البحث في النتائج) ----------
  function Form(c) {
    var cin = $(c.cin), cout = $(c.cout), ad = $(c.ad), kd = $(c.kd), rm = $(c.rm), agesF = $(c.agesF), ages = $(c.ages);
    if (!cin || !cout || !ad || !kd || !rm) return null;
    var form = cin.closest('form'); form.classList.add('sgx-form');
    var picked = !!c.pickedByDefault;
    // الحقول الأصلية تختفي بصرياً وتبقى شغّالة
    [cin, cout, ad, kd, rm].forEach(function (el) { var w = el.closest(c.wrap); if (w) w.classList.add('sgx-orig'); });
    // الأزرار مكتوبة في الصفحة نفسها (الرئيسية) عشان ما تتحرك الصفحة بعد التحميل، وإلا نضيفها هنا
    var dBtn = $(c.id + 'D'), gBtn = $(c.id + 'G');
    if (!dBtn || !gBtn) {
      dBtn = D.createElement('button'); dBtn.type = 'button'; dBtn.className = 'sgx-field sgx-dates'; dBtn.id = c.id + 'D';
      gBtn = D.createElement('button'); gBtn.type = 'button'; gBtn.className = 'sgx-field sgx-guests'; gBtn.id = c.id + 'G';
      dBtn.setAttribute('aria-haspopup', 'dialog'); gBtn.setAttribute('aria-haspopup', 'dialog');
      var first = cin.closest(c.wrap); first.parentNode.insertBefore(dBtn, first); first.parentNode.insertBefore(gBtn, first);
    }
    function isDefault() { var t0 = today(); return cin.value === iso(add(t0, 1)) && cout.value === iso(add(t0, 4)); }
    function paintBtns() {
      var has = okIso(cin.value) && okIso(cout.value) && cout.value > cin.value && (picked || !isDefault());
      var nn = has ? nightsBetween(cin.value, cout.value) : 0;
      dBtn.innerHTML = '<i>' + IC.cal + '</i><span><small>' + t('dates') + '</small><b class="' + (has ? '' : 'ph') + '">' +
        (has ? fmt(cin.value, { day: 'numeric', month: 'short' }) + ' – ' + fmt(cout.value, { day: 'numeric', month: 'short' }) + ' · ' + t('n')(nn) : t('pick')) + '</b></span>';
      var a = +ad.value || 1, k = +kd.value || 0, r = +rm.value || 1;
      gBtn.innerHTML = '<i>' + IC.ppl + '</i><span><small>' + t('guests') + '</small><b>' + t('g')(a, k, r) + '</b></span>';
      var miss = ages && [].some.call(ages.querySelectorAll('select'), function (s) { return !s.value; });
      gBtn.classList.toggle('miss', !!miss);
    }
    [cin, cout, ad, kd, rm].forEach(function (el) { el.addEventListener('change', paintBtns); el.addEventListener('input', paintBtns); });
    if (ages) ages.addEventListener('change', paintBtns);

    // ----- التقويم -----
    var sel = { a: '', b: '' }, focusDay = '';
    function calHtml() {
      var t0 = today(), start = new Date(t0.getFullYear(), t0.getMonth(), 1, 12), fd = firstDow(), out = '';
      var wd = []; for (var i = 0; i < 7; i++) { var d0 = new Date(2024, 0, 7 + ((fd + i) % 7), 12); wd.push(new Intl.DateTimeFormat(ar() ? 'ar-AE' : 'en-GB', { weekday: 'narrow' }).format(d0)); }
      for (var m = 0; m < 13; m++) {
        var first = new Date(start.getFullYear(), start.getMonth() + m, 1, 12), y = first.getFullYear(), mo = first.getMonth();
        var name = new Intl.DateTimeFormat(ar() ? 'ar-AE' : 'en-GB', { month: 'long', year: 'numeric' }).format(first);
        var lead = (first.getDay() - fd + 7) % 7, dim = new Date(y, mo + 1, 0).getDate();
        out += '<section class="sgx-m" aria-label="' + name + '"><h3>' + name + '</h3><div class="sgx-wd" aria-hidden="true">' + wd.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div><div class="sgx-g">';
        for (var e = 0; e < lead; e++) out += '<span></span>';
        for (var dd = 1; dd <= dim; dd++) {
          var s = y + '-' + pad(mo + 1) + '-' + pad(dd), past = s < iso(t0);
          out += '<button type="button" class="sgx-d" data-d="' + s + '" tabindex="-1"' + (past ? ' disabled' : '') + ' aria-label="' + fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '">' + new Intl.NumberFormat(ar() ? 'ar-AE' : 'en-GB').format(dd) + '</button>';
        }
        out += '</div></section>';
      }
      return out;
    }
    function quick() {
      var t0 = today(), dow = t0.getDay(), toFri = (5 - dow + 7) % 7; // الويكند = الجمعة إلى الأحد
      if (dow === 6) toFri = 0; // السبت: نكمّل الويكند الحالي من اليوم
      var wkA = dow === 6 ? t0 : add(t0, toFri), wkB = dow === 6 ? add(t0, 1) : add(wkA, 2);
      if (dow === 0) { wkA = add(t0, 5); wkB = add(wkA, 2); }
      return [['tonight', t0, add(t0, 1)], ['tomorrow', add(t0, 1), add(t0, 2)], ['wknd', wkA, wkB], ['nwknd', add(wkA, 7), add(wkB, 7)]];
    }
    function paintCal() {
      var box = panel.querySelector('.sgx-cal'); if (!box) return;
      [].forEach.call(box.querySelectorAll('.sgx-d'), function (b) {
        var d = b.getAttribute('data-d');
        b.classList.toggle('a', d === sel.a); b.classList.toggle('b', d === sel.b);
        b.classList.toggle('in', !!(sel.a && sel.b && d > sel.a && d < sel.b));
        b.setAttribute('aria-pressed', d === sel.a || d === sel.b ? 'true' : 'false');
        b.tabIndex = d === focusDay ? 0 : -1;
      });
      var hd = panel.querySelector('.sgx-dh');
      hd.innerHTML = '<span><small>' + t('cin') + '</small><b>' + (sel.a ? fmt(sel.a, { weekday: 'short', day: 'numeric', month: 'long' }) : '—') + '</b></span><i>' + IC.chev + '</i>' +
        '<span><small>' + t('cout') + '</small><b>' + (sel.b ? fmt(sel.b, { weekday: 'short', day: 'numeric', month: 'long' }) : '—') + '</b></span>';
      panel.querySelector('.sgx-hint').textContent = sel.a && sel.b ? fmt(sel.a, { day: 'numeric', month: 'short' }) + ' – ' + fmt(sel.b, { day: 'numeric', month: 'short' }) + ' · ' + t('n')(nightsBetween(sel.a, sel.b)) : sel.a ? t('hintStart') : t('hintNone');
      [].forEach.call(panel.querySelectorAll('[data-q]'), function (q) { q.setAttribute('aria-pressed', q.getAttribute('data-a') === sel.a && q.getAttribute('data-b') === sel.b ? 'true' : 'false'); });
    }
    function openDates() {
      var has = okIso(cin.value) && okIso(cout.value) && (picked || !isDefault());
      sel = { a: has ? cin.value : '', b: has ? cout.value : '' };
      focusDay = sel.a || iso(today());
      var q = quick().map(function (x) { return '<button type="button" class="sgx-chip" data-q="' + x[0] + '" data-a="' + iso(x[1]) + '" data-b="' + iso(x[2]) + '">' + t(x[0]) + '</button>'; }).join('');
      open('<div class="sgx-grab" aria-hidden="true"></div><div class="sgx-top"><h2 id="sgxT">' + t('dates') + '</h2><button type="button" class="sgx-x" aria-label="' + t('close') + '">' + IC.x + '</button></div>' +
        '<div class="sgx-dh" aria-live="polite"></div><div class="sgx-q">' + q + '</div><p class="sgx-hint" aria-live="polite"></p>' +
        '<div class="sgx-cal">' + calHtml() + '</div>' +
        '<div class="sgx-foot"><button type="button" class="sgx-sec" data-clear>' + t('clear') + '</button><button type="button" class="sgx-pri" data-done>' + t('done') + '</button></div>', 'sgxT', function () {
        paintCal();
        var f = panel.querySelector('.sgx-d[tabindex="0"]') || panel.querySelector('.sgx-d:not([disabled])');
        if (f) { f.tabIndex = 0; try { f.scrollIntoView({ block: 'center' }); } catch (e) {} f.focus({ preventScroll: true }); }
        panel.querySelector('.sgx-x').onclick = function () { close(); };
        panel.querySelector('[data-clear]').onclick = function () { sel = { a: '', b: '' }; paintCal(); };
        panel.querySelector('[data-done]').onclick = function () { commitDates(); close(); };
        [].forEach.call(panel.querySelectorAll('[data-q]'), function (b) { b.onclick = function () { sel = { a: b.getAttribute('data-a'), b: b.getAttribute('data-b') }; focusDay = sel.a; paintCal(); commitDates(); close(); }; });
        var cal = panel.querySelector('.sgx-cal');
        cal.addEventListener('click', function (e) {
          var b = e.target.closest('.sgx-d'); if (!b || b.disabled) return;
          var d = b.getAttribute('data-d'); focusDay = d;
          if (!sel.a || sel.b || d <= sel.a) sel = { a: d, b: '' }; else sel.b = d;
          paintCal();
        });
        cal.addEventListener('keydown', function (e) {
          var b = e.target.closest('.sgx-d'); if (!b) return;
          var step = { ArrowLeft: ar() ? 1 : -1, ArrowRight: ar() ? -1 : 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
          if (!step) return; e.preventDefault();
          var n = iso(add(day(b.getAttribute('data-d')), step)), nb = cal.querySelector('[data-d="' + n + '"]');
          if (nb && !nb.disabled) { focusDay = n; paintCal(); nb.focus(); }
        });
      });
    }
    function commitDates() {
      if (!sel.a) return;
      if (!sel.b) sel.b = iso(add(day(sel.a), 1));
      picked = true;
      cin.value = sel.a; fire(cin, 'input'); fire(cin, 'change');
      cout.min = iso(add(day(sel.a), 1)); cout.value = sel.b; fire(cout, 'input'); fire(cout, 'change');
      paintBtns();
    }
    dBtn.addEventListener('click', openDates);

    // ----- النزلاء والغرف -----
    function rowHtml(k, v, min, max) {
      return '<div class="sgx-row" data-k="' + k + '"><span><b id="sgxL' + k + '">' + t(k) + '</b><small>' + t(k + 'S') + '</small></span>' +
        '<span class="sgx-step"><button type="button" data-s="-1" aria-label="' + t('less')(t(k)) + '"' + (v <= min ? ' disabled' : '') + '>' + IC.minus + '</button>' +
        '<output aria-live="polite" aria-labelledby="sgxL' + k + '">' + v + '</output>' +
        '<button type="button" data-s="1" aria-label="' + t('more')(t(k)) + '"' + (v >= max ? ' disabled' : '') + '>' + IC.plus + '</button></span></div>';
    }
    function lim() { var a = +ad.value || 1; return { adults: [1, 10], kids: [0, 6], rooms: [1, Math.min(5, a)] }; }
    var SEL = { adults: ad, kids: kd, rooms: rm };
    function paintGuests() {
      var L = lim(); var body = panel.querySelector('.sgx-rows'); if (!body) return;
      body.innerHTML = ['adults', 'kids', 'rooms'].map(function (k) { return rowHtml(k, +SEL[k].value || 0, L[k][0], L[k][1]); }).join('');
    }
    function missAges() { return ages ? [].filter.call(ages.querySelectorAll('select'), function (s) { return !s.value; }) : []; }
    function openGuests(markMiss) {
      open('<div class="sgx-grab" aria-hidden="true"></div><div class="sgx-top"><h2 id="sgxT">' + t('guests') + '</h2><button type="button" class="sgx-x" aria-label="' + t('close') + '">' + IC.x + '</button></div>' +
        '<div class="sgx-rows"></div><div class="sgx-ages-slot"></div><p class="sgx-err" id="sgxErr" role="alert" hidden></p>' +
        '<div class="sgx-foot"><button type="button" class="sgx-pri sgx-wide" data-done>' + t('done') + '</button></div>', 'sgxT', function () {
        paintGuests();
        if (agesF) { agesF.__home = agesF.__home || agesF.parentNode; panel.querySelector('.sgx-ages-slot').appendChild(agesF); }
        panel.querySelector('.sgx-x').onclick = function () { close(); };
        panel.querySelector('[data-done]').onclick = function () { close(); };
        panel.querySelector('.sgx-rows').addEventListener('click', function (e) {
          var b = e.target.closest('[data-s]'); if (!b || b.disabled) return;
          var k = b.closest('.sgx-row').getAttribute('data-k'), el = SEL[k], L = lim();
          var v = Math.max(L[k][0], Math.min(L[k][1], (+el.value || 0) + (+b.getAttribute('data-s'))));
          el.value = String(v); fire(el, 'input'); fire(el, 'change');
          if (k === 'adults' && +rm.value > v) { rm.value = String(v); fire(rm, 'input'); fire(rm, 'change'); }
          var keep = b.getAttribute('data-s'); paintGuests(); paintBtns();
          var nb = panel.querySelector('.sgx-row[data-k="' + k + '"] [data-s="' + keep + '"]'); if (nb && !nb.disabled) nb.focus(); else { var o = panel.querySelector('.sgx-row[data-k="' + k + '"] [data-s]:not([disabled])'); if (o) o.focus(); }
          if (k === 'kids' && +b.getAttribute('data-s') > 0) { var m = missAges(); if (m.length) { try { m[m.length - 1].scrollIntoView({ block: 'nearest' }); } catch (e2) {} } }
          var er = $('sgxErr'); if (er && !missAges().length) er.hidden = true;
        });
        if (markMiss) showMiss(); else { var f = panel.querySelector('[data-s]:not([disabled])'); if (f) f.focus({ preventScroll: true }); }
      }, function () {
        if (missAges().length) { showMiss(); return false; }
        return true;
      });
    }
    function showMiss() {
      var m = missAges(), er = $('sgxErr'); if (!m.length || !er) return;
      m.forEach(function (s) { s.classList.add('miss'); s.setAttribute('aria-invalid', 'true'); s.setAttribute('aria-describedby', 'sgxErr'); });
      er.textContent = t('agesMiss'); er.hidden = false; m[0].focus();
    }
    if (ages) ages.addEventListener('change', function (e) { var s = e.target; if (s.value) { s.classList.remove('miss'); s.removeAttribute('aria-invalid'); } var er = $('sgxErr'); if (er && !missAges().length) er.hidden = true; });
    gBtn.addEventListener('click', function () { openGuests(false); });
    // البحث وأعمار الأطفال ناقصة: نفتح اللوحة على الخانة الناقصة بدل ما نركّز على قائمة مخفية
    var go = $(c.go);
    if (go) go.addEventListener('click', function () { setTimeout(function () { if (missAges().length && (!c.dest || ($(c.dest).value || '').trim())) openGuests(true); }, 0); });
    // اللغة تتغيّر: نعيد كتابة الأزرار
    var lb = $('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(paintBtns, 0); });
    window.addEventListener('hashchange', function () { setTimeout(paintBtns, 0); });
    if (c.onOpen) c.onOpen(function () { picked = true; paintBtns(); });
    paintBtns();
    return { paint: paintBtns };
  }

  // ---------- شريط التنقل السفلي (جوال وتابلت) ----------
  function bottomNav(home) {
    var nav = D.createElement('nav'); nav.className = 'sgx-bnav'; nav.id = 'sgxNav';
    function paint() {
      var n = t('nav'); nav.setAttribute('aria-label', t('navL'));
      nav.innerHTML = '<a href="/" data-n="home"' + (home ? ' aria-current="page"' : '') + '>' + IC.home + '<span>' + n[0] + '</span></a>' +
        '<a href="' + (home ? '#sform' : '#top') + '" data-n="search">' + IC.search + '<span>' + n[1] + '</span></a>' +
        '<a href="/#deals" data-n="deals">' + IC.tag + '<span>' + n[2] + '</span></a>' +
        '<a href="/#trips" data-n="trips">' + IC.heart + '<span>' + n[3] + '</span></a>';
    }
    paint(); D.body.appendChild(nav); D.body.classList.add('sgx-hasnav');
    var lb = $('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(paint, 0); });
    nav.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return; var k = a.getAttribute('data-n');
      if (k === 'home' && home) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (k === 'search') {
        e.preventDefault();
        if (home) { var d = $('dest'); $('sform').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { d.focus({ preventScroll: true }); }, 350); }
        else { var f = $('eform'); if (f && !f.classList.contains('on')) $('editBtn').click(); window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(function () { var x = $('e_dest'); if (x) x.focus({ preventScroll: true }); }, 350); }
      }
      else if (home && k === 'deals') { e.preventDefault(); var dl = $('deals'); if (dl) dl.scrollIntoView({ behavior: 'smooth' }); }
      else if (home && k === 'trips') { e.preventDefault(); trips(); }
    });
  }
  function trips() {
    var k = $('nzkeep');
    if (k) { k.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    open('<div class="sgx-grab" aria-hidden="true"></div><div class="sgx-top"><h2 id="sgxT">' + t('nav')[3] + '</h2><button type="button" class="sgx-x" aria-label="' + t('close') + '">' + IC.x + '</button></div><p class="sgx-empty">' + t('noTrips') + '</p>' +
      '<div class="sgx-foot"><button type="button" class="sgx-pri sgx-wide" data-done>' + t('done') + '</button></div>', 'sgxT', function () {
      panel.querySelector('.sgx-x').onclick = function () { close(); };
      panel.querySelector('[data-done]').onclick = function () { close(); };
      panel.querySelector('[data-done]').focus();
    });
  }

  function eyebrow() {
    var h = D.querySelector('.hero h1'); if (!h) return;
    var e = $('sgxEye'); if (!e) { e = D.createElement('p'); e.id = 'sgxEye'; e.className = 'sgx-eyebrow'; h.parentNode.insertBefore(e, h); }
    e.textContent = ar() ? 'مقارنة مواقع حجز الفنادق' : 'Hotel booking site comparison';
  }
  function start() {
    H.classList.add('sgx');
    if (D.body.classList.contains('sgx-home')) {
      eyebrow();
      var lb0 = $('langBtn'); if (lb0) lb0.addEventListener('click', function () { setTimeout(eyebrow, 0); });
      window.addEventListener('hashchange', function () { setTimeout(eyebrow, 0); });
      var sc = function () { D.body.classList.toggle('sgx-scrolled', window.scrollY > 24); };
      sc(); window.addEventListener('scroll', sc, { passive: true });
    }
    if ($('sform')) {
      Form({ id: 'sgxH', cin: 'cin', cout: 'cout', ad: 'adults', kd: 'kids', rm: 'rooms', agesF: 'agesF', ages: 'ages', go: 'go', dest: 'dest', wrap: '.f' });
      bottomNav(true);
      var hs = function () {
        if (location.hash === '#trips') { setTimeout(trips, 400); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
        else if (location.hash === '#deals') { var dl = $('deals'); if (dl) setTimeout(function () { dl.scrollIntoView(); }, 300); }
      };
      hs(); window.addEventListener('hashchange', hs);
    } else if ($('eform')) {
      Form({ id: 'sgxR', cin: 'e_cin', cout: 'e_cout', ad: 'e_ad', kd: 'e_kd', rm: 'e_rm', agesF: 'e_agesF', ages: 'e_ages', go: 'e_go', wrap: 'div', pickedByDefault: true,
        onOpen: function (cb) { var b = $('editBtn'); if (b) b.addEventListener('click', function () { setTimeout(cb, 0); }); } });
      bottomNav(false);
    }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
