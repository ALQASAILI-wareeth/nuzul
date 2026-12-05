/* نُزُل — اقتراحات خانة الوجهة في الصفحة الرئيسية (مدن ودول، مع تحمّل اختلاف الإملاء) + زر Enter للبحث. */
/* 6 ديسمبر 2026 (طلب المالك: «اضغط حرف يعطيني خيارات»): الاقتراحات تطلع من أول حرف مع علم كل دولة، وصارت فوق حقلي التواريخ والنزلاء (كانت تطلع وراهم) */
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
  var items = [], cur = -1;
  // أعلام الدول من قائمة مدن الصفحة الرئيسية (CITIES): علم المدينة، وإلا علم دولتها
  var FL = {};
  try { if (typeof CITIES !== 'undefined') CITIES.forEach(function (c) { FL['c:' + c.en] = c.f; if (!FL['k:' + c.cEn]) FL['k:' + c.cEn] = c.f; }); } catch (e) {}
  function flagOf(o) { return (o.t === 'country' ? FL['k:' + o.en] : (FL['c:' + o.en] || FL['k:' + o.cEn])) || ''; }
  function isAr() { return document.documentElement.lang !== 'en'; }
  function close() { box.hidden = true; cur = -1; inp.setAttribute('aria-expanded', 'false'); }
  function pick(o) {
    inp.value = isAr() ? o.ar : o.en;
    close();
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    close();
  }
  function draw() {
    var q = inp.value.trim();
    items = q ? SR.suggest(q, 6) : [];
    box.textContent = '';
    var ar = isAr();
    // كتب الاسم كامل ومافي غيره: ما نغطي حقل التواريخ بقائمة فيها نفس اللي كتبه
    if (items.length === 1 && (SR.norm(items[0].ar) === SR.norm(q) || SR.norm(items[0].en) === SR.norm(q))) items = [];
    if (!items.length) return close();
    items.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'sgi'; b.setAttribute('role', 'option'); b.id = 'sg' + i;
      var fl = flagOf(o);
      if (fl) { var f = document.createElement('i'); f.className = 'fl'; f.setAttribute('aria-hidden', 'true'); f.textContent = fl; b.appendChild(f); }
      var m = document.createElement('b'); m.textContent = ar ? o.ar : o.en;
      var s = document.createElement('span');
      var nc = o.t === 'country' ? o.cities.length : 0;
      s.textContent = o.t === 'country' ? (ar ? 'دولة · ' + (nc > 2 ? nc + ' مدن' : nc === 2 ? 'مدينتين' : 'مدينة وحدة') : 'Country · ' + nc + (nc === 1 ? ' city' : ' cities')) : (ar ? o.cAr : o.cEn);
      b.appendChild(m); b.appendChild(s);
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { pick(o); });
      box.appendChild(b);
    });
    cur = -1; box.hidden = false; inp.setAttribute('aria-expanded', 'true');
    fit();
  }
  // على الجوال الكيبورد يغطي أسفل الشاشة: القائمة تقصر على المساحة الظاهرة فوقه وتنسحب داخلها
  function fit() {
    var vv = window.visualViewport; if (box.hidden) return;
    var avail = (vv ? vv.height + vv.offsetTop : window.innerHeight) - box.getBoundingClientRect().top - 12;
    box.style.maxHeight = Math.max(150, Math.min(330, Math.round(avail))) + 'px';
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fit); window.visualViewport.addEventListener('scroll', fit); }
  function mark() {
    [].forEach.call(box.children, function (c, i) { c.classList.toggle('on', i === cur); c.setAttribute('aria-selected', i === cur ? 'true' : 'false'); });
    if (cur >= 0) inp.setAttribute('aria-activedescendant', 'sg' + cur); else inp.removeAttribute('aria-activedescendant');
  }
  var skip = false;
  inp.addEventListener('input', function () { if (skip) return; draw(); });
  inp.addEventListener('focus', function () { if (inp.value.trim() && !SR.resolve(inp.value)) draw(); });
  inp.addEventListener('blur', function () { setTimeout(close, 150); });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && !box.hidden) { e.preventDefault(); cur = (cur + 1) % items.length; mark(); }
    else if (e.key === 'ArrowUp' && !box.hidden) { e.preventDefault(); cur = (cur - 1 + items.length) % items.length; mark(); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (!box.hidden && cur >= 0) { skip = true; pick(items[cur]); skip = false; return; }
      close();
      if (go) go.click();
    }
  });
})();
