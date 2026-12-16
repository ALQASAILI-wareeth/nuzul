/* نُزُل — اقتراحات خانة الوجهة في الصفحة الرئيسية (مدن ودول، مع تحمّل اختلاف الإملاء) + زر Enter للبحث. */
/* 6 ديسمبر 2026 (طلب المالك: «اضغط حرف يعطيني خيارات»): الاقتراحات تطلع من أول حرف مع علم كل دولة، وصارت فوق حقلي التواريخ والنزلاء (كانت تطلع وراهم) */
/* v2 المرحلة 2 (16 ديسمبر، D1-11 وD5 Search): قبل ما يكتب الزائر، الخانة الفاضية تقترح «بحثت مؤخراً» (آخر بحث محفوظ على جهازه،
   والضغط يعبّي الوجهة والتواريخ والنزلاء) و«اقتراحات الموسم» (مواسم home.js). الاقتراحات خيارات قائمة (role=option) تنوصل بالأسهم،
   مو بزر Tab، عشان التنقل بالكيبورد ما يدخل قائمة تنقفل. ولو تحت الخانة رسالة خطأ (F14)، ما نغطيها بالقائمة. */
(function () {
  'use strict';
  var inp = document.getElementById('dest'), SR = window.NZ_SEARCH, go = document.getElementById('go');
  if (!inp || !SR) return;
  inp.removeAttribute('list');
  var box = document.createElement('div');
  box.className = 'sg'; box.id = 'sg'; box.setAttribute('role', 'listbox'); box.hidden = true;
  inp.parentNode.classList.add('sgw');
  inp.parentNode.appendChild(box);
  inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-controls', 'sg'); inp.setAttribute('aria-expanded', 'false');
  var items = [], acts = [], cur = -1;
  // أعلام الدول من قائمة مدن الصفحة الرئيسية (CITIES): علم المدينة، وإلا علم دولتها
  var FL = {};
  try { if (typeof CITIES !== 'undefined') CITIES.forEach(function (c) { FL['c:' + c.en] = c.f; if (!FL['k:' + c.cEn]) FL['k:' + c.cEn] = c.f; }); } catch (e) {}
  function flagOf(o) { return (o.t === 'country' ? FL['k:' + o.en] : (FL['c:' + o.en] || FL['k:' + o.cEn])) || ''; }
  function isAr() { return document.documentElement.lang !== 'en'; }
  function close() { box.hidden = true; cur = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
  function pick(o) {
    inp.value = isAr() ? o.ar : o.en;
    close();
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    close();
  }
  function opt(id, act) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'sgi'; b.setAttribute('role', 'option'); b.id = id; b.tabIndex = -1;
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', act);
    acts.push(act);
    return b;
  }
  function open() { cur = -1; box.hidden = false; inp.setAttribute('aria-expanded', 'true'); fit(); }
  function draw() {
    var q = inp.value.trim();
    if (!q) return drawEmpty();
    items = SR.suggest(q, 6);
    box.textContent = ''; acts = [];
    var ar = isAr();
    // كتب الاسم كامل ومافي غيره: ما نغطي حقل التواريخ بقائمة فيها نفس اللي كتبه
    if (items.length === 1 && (SR.norm(items[0].ar) === SR.norm(q) || SR.norm(items[0].en) === SR.norm(q))) items = [];
    if (!items.length) return close();
    items.forEach(function (o, i) {
      var b = opt('sg' + i, function () { pick(o); });
      var fl = flagOf(o);
      if (fl) { var f = document.createElement('i'); f.className = 'fl'; f.setAttribute('aria-hidden', 'true'); f.textContent = fl; b.appendChild(f); }
      var m = document.createElement('b'); m.textContent = ar ? o.ar : o.en;
      var s = document.createElement('span');
      var nc = o.t === 'country' ? o.cities.length : 0;
      s.textContent = o.t === 'country' ? (ar ? 'دولة · ' : 'Country · ') + (window.NZ_PLURAL ? window.NZ_PLURAL(ar ? 'ar' : 'en', nc, 'city') : nc) : (ar ? o.cAr : o.cEn);
      b.appendChild(m); b.appendChild(s);
      box.appendChild(b);
    });
    open();
  }
  // ---- قبل الكتابة: «بحثت مؤخراً» و«اقتراحات الموسم» (D1-11) ----
  var IC = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/></svg>'
  };
  function row(id, icon, title, sub, act) {
    var b = opt(id, act);
    b.classList.add('sgx2');
    b.innerHTML = '<i class="sgic">' + IC[icon] + '</i><span class="sgt"><b></b><small></small></span>';
    b.querySelector('b').textContent = title; b.querySelector('small').textContent = sub;
    return b;
  }
  function group(id, label) {
    var g = document.createElement('div'); g.className = 'sgg'; g.setAttribute('role', 'group'); g.setAttribute('aria-labelledby', id);
    var h = document.createElement('p'); h.className = 'sgh'; h.id = id; h.setAttribute('role', 'presentation'); h.textContent = label;
    g.appendChild(h); box.appendChild(g);
    return g;
  }
  function cityOf(name) { var r = name ? SR.resolve(name) : null; return r && r.t === 'city' ? r : null; }
  function drawEmpty() {
    box.textContent = ''; acts = []; items = [];
    // رسالة خطأ تحت الخانة (اكتب المدينة): نخليها ظاهرة، والاقتراحات ترجع أول ما يكتب
    if (inp.getAttribute('aria-invalid') === 'true') return close();
    var ar = isAr(), K = window.NZKEEP, l = K && K.last ? K.last() : null, n = 0, skip = {};
    if (l) {
      var c = cityOf(l.d), title = ar ? (l.name || l.n || (c ? c.ar : l.d)) : (c ? c.en : l.d);
      var when = (K.span ? K.span(l.ci, l.co) : l.ci + ' – ' + l.co) + (l.kept ? '' : (ar ? ' (مقترحة)' : ' (suggested)'));
      var who = window.NZ_PLURAL ? window.NZ_PLURAL(ar ? 'ar' : 'en', l.a, 'adult') : String(l.a);
      var sub = (c ? (ar ? c.city.cAr : c.city.cEn) + ' · ' : '') + when + ' · ' + who;
      var g1 = group('sgH1', ar ? 'بحثت مؤخراً' : 'Recent searches');
      g1.appendChild(row('sg' + (n++), 'clock', title, sub, function () { recent(l, title); }));
      if (c) skip[c.en] = 1; skip[l.d] = 1;
    }
    var S = typeof window.NZ_SEASON === 'function' ? window.NZ_SEASON(ar ? 'ar' : 'en') : [];
    S = S.filter(function (s) { return !skip[s.en]; }).slice(0, 3);
    if (S.length) {
      var g2 = group('sgH2', ar ? 'اقتراحات الموسم' : 'In season now');
      S.forEach(function (s) {
        var c2 = cityOf(s.en), nm = c2 ? (ar ? c2.ar : c2.en) : s.en;
        g2.appendChild(row('sg' + (n++), 'pin', nm, s.sub, function () { inp.value = nm; close(); inp.dispatchEvent(new Event('input', { bubbles: true })); close(); }));
      });
    }
    if (!n) return close();
    open();
  }
  // بحث سابق: الوجهة والتواريخ والنزلاء كلها ترجع في المربع (D4 F11)، والتواريخ تظهر في خانتها قبل أي بحث
  function recent(l, title) {
    inp.value = title; close();
    inp.dispatchEvent(new Event('input', { bubbles: true })); close();
    var S = window.NZSGX;
    if (S) { S.setDates(l.ci, l.co); S.setGuests(l.a, l.r, l.k ? l.k.split(',') : []); }
  }
  // على الجوال الكيبورد يغطي أسفل الشاشة: القائمة تقصر على المساحة الظاهرة فوقه وتنسحب داخلها
  function fit() {
    var vv = window.visualViewport; if (box.hidden) return;
    var avail = (vv ? vv.height + vv.offsetTop : window.innerHeight) - box.getBoundingClientRect().top - 12;
    box.style.maxHeight = Math.max(150, Math.min(360, Math.round(avail))) + 'px';
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fit); window.visualViewport.addEventListener('scroll', fit); }
  function opts() { return [].slice.call(box.querySelectorAll('.sgi')); }
  function mark() {
    opts().forEach(function (c, i) { c.classList.toggle('on', i === cur); c.setAttribute('aria-selected', i === cur ? 'true' : 'false'); if (i === cur) try { c.scrollIntoView({ block: 'nearest' }); } catch (e) {} });
    if (cur >= 0) inp.setAttribute('aria-activedescendant', opts()[cur].id); else inp.removeAttribute('aria-activedescendant');
  }
  var skip = false;
  inp.addEventListener('input', function () { if (skip) return; draw(); });
  inp.addEventListener('focus', function () { if (!inp.value.trim()) drawEmpty(); else if (!SR.resolve(inp.value)) draw(); });
  // التركيز راح لعنصر ثاني (Tab): نقفل القائمة فوراً عشان ما تغطيه. ضغطة خارج الخانة: بعد لحظة (الاقتراح نفسه ما ياخذ التركيز)
  inp.addEventListener('blur', function (e) {
    if (e.relatedTarget && !box.contains(e.relatedTarget)) return close();
    setTimeout(function () { if (document.activeElement !== inp) close(); }, 150);
  });
  inp.addEventListener('keydown', function (e) {
    var n = opts().length;
    if (e.key === 'ArrowDown' && !box.hidden && n) { e.preventDefault(); cur = (cur + 1) % n; mark(); }
    else if (e.key === 'ArrowUp' && !box.hidden && n) { e.preventDefault(); cur = (cur - 1 + n) % n; mark(); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (!box.hidden && cur >= 0 && acts[cur]) { skip = true; acts[cur](); skip = false; return; }
      close();
      if (go) go.click();
    }
  });
  // تغيير اللغة والقائمة مفتوحة: نرسمها من جديد بلغة الصفحة
  new MutationObserver(function () { if (!box.hidden) { if (inp.value.trim()) draw(); else drawEmpty(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
