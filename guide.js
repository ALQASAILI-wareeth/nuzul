/* نُزُل — «دليل رحلتك»: أقرب الأماكن حول الفندق على خرائط Google، وتذاكر المعالم والأنشطة من شركائنا (بدون أسعار).
   الصفحة تقرأ اسم الفندق والمدينة من الرابط فقط، وتعرضهم كنص (ما تنحفظ ولا تنرسل لأي جهة).
   guide.html?h=<اسم الفندق بالإنجليزي>&a=<بالعربي>&c=<المدينة بالإنجليزي>&ca=<بالعربي>&l=en */
(function () {
  'use strict';
  var D = document, R = D.documentElement;
  var P = new URLSearchParams(location.search);
  // نص نظيف: بدون رموز تحكم أو اتجاه مخفية، وبطول معقول
  function clean(v) { return String(v || '').replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁩﻿]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80); }
  var G = { h: clean(P.get('h')), a: clean(P.get('a')), c: clean(P.get('c')), ca: clean(P.get('ca')) };
  function lang() {
    var q = P.get('l');
    if (q === 'en' || q === 'ar') return q;
    try { var s = localStorage.getItem('nuzul_lang'); if (s === 'en' || s === 'ar') return s; } catch (e) {}
    return 'ar';
  }
  var L = lang();

  var T = {
    ar: {
      title: 'دليل رحلتك — نُزُل', ey: 'دليل رحلتك', sub: 'أقرب الأماكن حول فندقك في مكان واحد. كل زر يفتح خرائط Google.',
      near: 'حول فندقك', nearP: 'اضغط على أي قسم ويفتح لك أقربها على الخريطة.', map: 'على الخريطة ↗', opens: '، يفتح خرائط Google',
      tk: 'تذاكر وأنشطة', tkP: function (c) { return 'تذاكر المعالم والجولات والأنشطة' + (c ? ' في ' + c : '') + '. الأسعار والحجز في موقع الشريك.'; },
      disc: 'قد نحصل على عمولة من الحجز عبر هذه الروابط، بدون أي تكلفة عليك.',
      back: 'ارجع لفندقك في نُزُل', home: 'ابحث عن فندق في نُزُل',
      emptyH: 'افتح الدليل من صفحة الفندق', emptyP: 'دليل رحلتك يطلع لكل فندق تفتحه في نُزُل: من صفحة الفندق، أو من «رحلاتي».',
      foot: 'روابط الخرائط تفتح خرائط Google وتخضع لسياسة الخصوصية الخاصة بها.', priv: 'سياسة الخصوصية',
      langBtn: 'English', langLabel: 'Switch to English', themeLabel: 'الوضع الداكن', city: function (c) { return c; }
    },
    en: {
      title: 'Your trip guide — Nuzul', ey: 'Your trip guide', sub: 'Everything near your hotel in one place. Each button opens Google Maps.',
      near: 'Around your hotel', nearP: 'Tap a category to see the nearest places on the map.', map: 'On the map ↗', opens: ', opens Google Maps',
      tk: 'Tickets & activities', tkP: function (c) { return 'Tickets for attractions, tours and things to do' + (c ? ' in ' + c : '') + '. Prices and booking are on the partner site.'; },
      disc: 'We may earn a commission on bookings made through these links, at no extra cost to you.',
      back: 'Back to your hotel on Nuzul', home: 'Find a hotel on Nuzul',
      emptyH: 'Open the guide from a hotel page', emptyP: 'There is a trip guide for every hotel you open on Nuzul: from the hotel page or from My trips.',
      foot: 'Map links open Google Maps and follow Google’s privacy policy.', priv: 'Privacy policy',
      langBtn: 'عربي', langLabel: 'التحويل إلى العربية', themeLabel: 'Dark mode', city: function (c) { return c; }
    }
  };

  // أقسام عائلية فقط: بحث «مطاعم حلال» بدل مطاعم عامة، وبدون أماكن السهر
  var CATS = [
    { q: 'halal restaurants', ar: 'مطاعم حلال', en: 'Halal restaurants', ic: '<path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M16 21V3c-2 1-3.5 3.5-3.5 7.5 0 1.5.6 2.5 1.8 2.5H16"/>' },
    { q: 'coffee shops', ar: 'مقاهي', en: 'Cafés', ic: '<path d="M4 9h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5V9z"/><path d="M16 10h1.5a2.5 2.5 0 010 5H16M8 3.5c-.7.8-.7 1.7 0 2.5M12 3.5c-.7.8-.7 1.7 0 2.5"/>' },
    { q: 'parks', ar: 'حدائق', en: 'Parks', ic: '<path d="M12 21v-6M12 15c-3.9 0-6-2.4-6-5.2C6 6.400 8.700 3.500 12 3.500s6 2.900 6 6.300C18 12.600 15.900 15 12 15z"/><path d="M5 21h14"/>' },
    { q: 'family attractions', ar: 'ترفيه للعائلة', en: 'Family fun', ic: '<circle cx="12" cy="10" r="6.5"/><path d="M12 3.5v13M5.500 10h13M7.400 5.400l9.200 9.200M16.600 5.400l-9.200 9.200M8.500 21l3.500-4.500 3.500 4.500"/>' },
    { q: 'shopping mall', ar: 'مولات', en: 'Malls', ic: '<rect x="4" y="7.500" width="16" height="12.500" rx="2.500"/><path d="M9 7.500V5.500a1.500 1.500 0 011.500-1.500h3a1.500 1.500 0 011.500 1.500v2"/>' },
    { q: 'mosque', ar: 'مساجد', en: 'Mosques', ic: '<path d="M5 20.500V12a7 7 0 0114 0v8.500M3 20.500h18M12 2.500v2.500M10 20.500v-4a2 2 0 014 0v4"/>' },
    { q: 'pharmacy', ar: 'صيدليات', en: 'Pharmacies', ic: '<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>' },
    { q: 'hospital', ar: 'مستشفيات وعيادات', en: 'Hospitals & clinics', ic: '<path d="M4 20.500V6.500A2.500 2.500 0 016.500 4h11A2.500 2.500 0 0120 6.500v14M2.500 20.500h19M12 8v6M9 11h6"/>' },
    { q: 'supermarket', ar: 'سوبرماركت', en: 'Supermarkets', ic: '<path d="M3 4h2.500l2.300 10.500a1.500 1.500 0 001.500 1.200h7.600a1.500 1.500 0 001.400-1.100L20 8H6.400"/><circle cx="9.500" cy="19.500" r="1.300"/><circle cx="16.500" cy="19.500" r="1.300"/>' },
    { q: 'ATM', ar: 'صرّاف آلي', en: 'ATMs', ic: '<rect x="3" y="6" width="18" height="12" rx="2.500"/><path d="M3 10.500h18M7 15h4"/>' }
  ];
  // نفس شركاء «جولات وأنشطة» في الرئيسية (روابط الإحالة كما هي)
  var TICKETS = [
    { n: 'Klook', url: 'https://klook.tpo.lu/9yFIOwPa' },
    { n: 'Tiqets', url: 'https://tiqets.tpo.lu/rOfGWDsD' },
    { n: 'KKday', url: 'https://kkday.tpo.lu/TQF92kzG' },
    { n: 'WeGoTrip', url: 'https://wegotrip.tpo.lu/1xpPovEh' },
    { n: 'Go City', url: 'https://gocity.tpo.lu/515nbDEc' }
  ];

  function $(id) { return D.getElementById(id); }
  function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(paths) {
    var s = D.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = paths; // مسارات ثابتة من هذا الملف فقط، ما فيها أي نص من الرابط
    return s;
  }
  function mapsUrl(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q + ' near ' + G.h + (G.c ? ', ' + G.c : '')); }

  function render() {
    var t = T[L], ar = L === 'ar';
    R.lang = L; R.dir = ar ? 'rtl' : 'ltr';
    D.title = t.title;
    var name = ar ? (G.a || G.h) : G.h, city = ar ? (G.ca || G.c) : G.c;
    $('gEy').textContent = t.ey;
    $('gLang').textContent = t.langBtn; $('gLang').setAttribute('aria-label', t.langLabel);
    $('gTheme').setAttribute('aria-label', t.themeLabel);
    $('gFoot').textContent = t.foot + ' '; var pl = el('a', '', t.priv); pl.href = '/privacy.html'; $('gFoot').appendChild(pl);
    var ok = !!G.h;
    $('gFull').hidden = !ok; $('gEmpty').hidden = ok;
    if (!ok) {
      $('gT').textContent = t.ey; $('gC').textContent = ''; $('gSub').textContent = t.sub;
      $('gEmH').textContent = t.emptyH; $('gEmP').textContent = t.emptyP; $('gEmA').textContent = t.home;
      return;
    }
    $('gT').textContent = name; $('gC').textContent = city || ''; $('gC').hidden = !city; $('gSub').textContent = t.sub;
    if (!ar && G.a) $('gT').setAttribute('lang', 'en');
    $('gNear').textContent = t.near; $('gNearP').textContent = t.nearP;
    var box = $('gTiles'); box.textContent = '';
    CATS.forEach(function (c) {
      var a = el('a', 'gt'); a.href = mapsUrl(c.q); a.target = '_blank'; a.rel = 'noopener';
      var i = el('i', 'gi'); i.appendChild(svg(c.ic)); a.appendChild(i);
      a.appendChild(el('b', '', ar ? c.ar : c.en));
      a.appendChild(el('small', '', t.map));
      a.appendChild(el('span', 'vh', t.opens));
      box.appendChild(a);
    });
    $('gTk').textContent = t.tk; $('gTkP').textContent = t.tkP(city);
    var pv = $('gProv'); pv.textContent = '';
    TICKETS.forEach(function (p) { var a = el('a', 'gp', p.n + ' ↗'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener sponsored'; pv.appendChild(a); });
    $('gDisc').textContent = t.disc;
    var b = $('gBack'); b.textContent = t.back; b.href = '/results.html?d=' + encodeURIComponent(G.h);
    if (window.NZMAIL && typeof window.NZMAIL.render === 'function') window.NZMAIL.render({ hotel: G.h, hotelAr: G.a, city: G.c, cityAr: G.ca, lang: L, url: location.href });
  }

  $('gLang').addEventListener('click', function () {
    L = L === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('nuzul_lang', L); } catch (e) {}
    if (P.has('l')) { P.set('l', L); try { history.replaceState(null, '', '?' + P.toString()); } catch (e) {} }
    render();
  });
  $('gTheme').addEventListener('click', function () {
    var n = R.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    R.setAttribute('data-theme', n); $('gTheme').setAttribute('aria-pressed', String(n === 'dark'));
    try { localStorage.setItem('nuzul_theme', n); } catch (e) {}
    var m = D.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', n === 'dark' ? '#070F1F' : '#0B1F3A');
  });
  $('gTheme').setAttribute('aria-pressed', String(R.getAttribute('data-theme') === 'dark'));
  render();
})();
