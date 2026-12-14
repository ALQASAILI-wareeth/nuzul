/* نُزُل — «دليل رحلتك»: أقرب الأماكن حول الفندق على خرائط Google، وتذاكر المعالم والأنشطة من شركائنا (بدون أسعار).
   الرابط: guide.html#h=<الفندق>&ha=<بالعربي>&c=<المدينة>&cr=<بالعربي>&ci=&co=&ad=&rm=&ka=&l=en
   بيانات الرحلة في جزء # من الرابط: ما توصل للخادم ولا لسجلات الزيارات، والصفحة ما فيها أدوات تحليل.
   كل قيمة تنعرض كنص فقط، وما ينحفظ شي إلا اختيار اللغة والوضع (مثل باقي الموقع). */
(function () {
  'use strict';
  var D = document, R = D.documentElement;

  // نقرأ من # أولاً. الروابط القديمة (?h=) ننقلها لـ # فوراً عشان ما تظل بيانات الرحلة في عنوان الصفحة
  var P = new URLSearchParams(location.hash.slice(1));
  if (!P.get('h') && location.search.length > 1) {
    P = new URLSearchParams(location.search);
    try { history.replaceState(null, '', location.pathname + '#' + P.toString()); } catch (e) {}
  }

  // نص سليم: نشيل أنصاف أزواج UTF-16 المكسورة (تسبب URIError)، ورموز التحكم والاتجاه المخفية،
  // ونقص على 80 حرف ظاهر بدون ما نكسر إيموجي أو حرف مركّب. ZWJ و ZWNJ يبقون (جزء من الإيموجي وبعض اللغات)
  var MAXLEN = 80;
  function wellFormed(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF) {
        var d = s.charCodeAt(i + 1);
        if (d >= 0xDC00 && d <= 0xDFFF) { o += s.charAt(i) + s.charAt(i + 1); i++; }
      } else if (c < 0xDC00 || c > 0xDFFF) o += s.charAt(i);
    }
    return o;
  }
  var SEG = null;
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) SEG = new Intl.Segmenter(undefined, { granularity: 'grapheme' }); } catch (e) {}
  function cut(s, n) {
    if (SEG) {
      var out = '', k = 0, it = SEG.segment(s)[Symbol.iterator](), x;
      while (k < n && !(x = it.next()).done) { out += x.value.segment; k++; }
      return out;
    }
    return Array.from(s).slice(0, n).join('');
  }
  function clean(v) {
    var s = wellFormed(String(v == null ? '' : v));
    s = s.replace(/[\u0000-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\uFFF9-\uFFFB]/g, '');
    return cut(s.replace(/\s+/g, ' ').trim(), MAXLEN).trim();
  }
  function ymd(v) {
    v = String(v || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return '';
    var a = v.split('-'), d = new Date(+a[0], +a[1] - 1, +a[2], 12);
    return (!isNaN(d) && d.getFullYear() === +a[0] && d.getMonth() === +a[1] - 1 && d.getDate() === +a[2]) ? v : '';
  }
  function int(v, lo, hi) { v = String(v || ''); var n = +v; return /^\d{1,2}$/.test(v) && n >= lo && n <= hi ? n : 0; }
  function ages(v) { v = String(v || ''); return /^(1[0-7]|\d)(,(1[0-7]|\d)){0,5}$/.test(v) ? v : ''; }

  var G = { h: clean(P.get('h')), ha: clean(P.get('ha')), c: clean(P.get('c')), cr: clean(P.get('cr')),
    ci: ymd(P.get('ci')), co: ymd(P.get('co')), ad: int(P.get('ad'), 1, 10), rm: int(P.get('rm'), 1, 5), ka: ages(P.get('ka')) };
  if (!G.ci || !G.co || G.co <= G.ci) { G.ci = ''; G.co = ''; }

  // اللغة: من الرابط (وتنحفظ مثل اختيار الزائر في الموقع) أو من اختياره السابق
  function lang() {
    var q = P.get('l');
    if (q === 'en' || q === 'ar') { try { localStorage.setItem('nuzul_lang', q); } catch (e) {} return q; }
    try { var s = localStorage.getItem('nuzul_lang'); if (s === 'en' || s === 'ar') return s; } catch (e) {}
    return 'ar';
  }
  var L = lang();

  var T = {
    ar: {
      title: 'دليل رحلتك — نُزُل', ey: 'دليل رحلتك', sub: 'أقرب الأماكن حول فندقك في مكان واحد. كل زر يفتح خرائط Google.',
      near: 'حول فندقك', nearP: 'اضغط على أي قسم ويفتح لك أقربها على الخريطة.', map: 'على الخريطة ↗', opens: '، يفتح خرائط Google',
      halal: '«مطاعم حلال» نتائج بحث من خرائط Google: تأكد من المطعم نفسه، وهي مو شهادة حلال من نُزُل.',
      med: 'المستشفيات والصيدليات للمعلومات فقط، وهي مو خدمة طوارئ. في الطوارئ اتصل بالإسعاف المحلي على طول.',
      nocity: 'ما عندنا مدينة الفندق، فالخرائط تبحث باسمه بس. تأكد إن النتائج قريبة من فندقك.',
      tk: 'تذاكر وأنشطة', tkP: function (c) { return 'تذاكر المعالم والجولات والأنشطة' + (c ? ' في ' + c : '') + '. الأسعار والحجز في موقع الشريك.'; },
      disc: 'قد نحصل على عمولة من الحجز عبر هذه الروابط، بدون أي تكلفة إضافية عليك.',
      back: 'ارجع لفندقك في نُزُل', home: 'ابحث عن فندق في نُزُل',
      emptyH: 'افتح الدليل من صفحة الفندق', emptyP: 'دليل رحلتك يطلع لكل فندق تفتحه في نُزُل: من صفحة الفندق، أو من «رحلاتي».',
      foot: 'روابط الخرائط تفتح خرائط Google وتخضع لسياسة الخصوصية الخاصة بها.', priv: 'سياسة الخصوصية',
      langBtn: 'English', langLabel: 'Switch to English', themeLabel: 'الوضع الداكن',
      adults: function (n) { return n === 1 ? 'بالغ واحد' : n === 2 ? 'بالغان' : n + ' بالغين'; },
      kids: function (n) { return n === 1 ? 'طفل واحد' : n === 2 ? 'طفلان' : n + ' أطفال'; },
      rooms: function (n) { return n === 2 ? 'غرفتان' : n + ' غرف'; }, loc: 'ar-u-nu-latn-ca-gregory'
    },
    en: {
      title: 'Your trip guide — Nuzul', ey: 'Your trip guide', sub: 'Everything near your hotel in one place. Each button opens Google Maps.',
      near: 'Around your hotel', nearP: 'Tap a category to see the nearest places on the map.', map: 'On the map ↗', opens: ', opens Google Maps',
      halal: '“Halal restaurants” are Google Maps search results. Check with the restaurant: this is not a halal certificate from Nuzul.',
      med: 'Hospitals and pharmacies are for information only, not an emergency service. In an emergency, call local emergency services right away.',
      nocity: 'We don’t have the hotel’s city, so the maps search by its name only. Check that the results are near your hotel.',
      tk: 'Tickets & activities', tkP: function (c) { return 'Tickets for attractions, tours and things to do' + (c ? ' in ' + c : '') + '. Prices and booking are on the partner site.'; },
      disc: 'We may earn a commission on bookings made through these links, at no extra cost to you.',
      back: 'Back to your hotel on Nuzul', home: 'Find a hotel on Nuzul',
      emptyH: 'Open the guide from a hotel page', emptyP: 'There is a trip guide for every hotel you open on Nuzul: from the hotel page or from My trips.',
      foot: 'Map links open Google Maps and follow Google’s privacy policy.', priv: 'Privacy policy',
      langBtn: 'عربي', langLabel: 'التحويل إلى العربية', themeLabel: 'Dark mode',
      adults: function (n) { return n === 1 ? '1 adult' : n + ' adults'; },
      kids: function (n) { return n === 1 ? '1 child' : n + ' children'; },
      rooms: function (n) { return n + ' rooms'; }, loc: 'en-GB'
    }
  };

  // أقسام عائلية فقط: بحث «مطاعم حلال» بدل مطاعم عامة، وبدون أماكن السهر
  var CATS = [
    { q: 'halal restaurants', ar: 'مطاعم حلال', en: 'Halal restaurants', note: 'halal', ic: '<path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M16 21V3c-2 1-3.5 3.5-3.5 7.5 0 1.5.6 2.5 1.8 2.5H16"/>' },
    { q: 'coffee shops', ar: 'مقاهي', en: 'Cafés', ic: '<path d="M4 9h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5V9z"/><path d="M16 10h1.5a2.5 2.5 0 010 5H16M8 3.5c-.7.8-.7 1.7 0 2.5M12 3.5c-.7.8-.7 1.7 0 2.5"/>' },
    { q: 'parks', ar: 'حدائق', en: 'Parks', ic: '<path d="M12 21v-6M12 15c-3.9 0-6-2.4-6-5.2C6 6.4 8.7 3.5 12 3.5s6 2.9 6 6.3C18 12.6 15.9 15 12 15z"/><path d="M5 21h14"/>' },
    { q: 'family attractions', ar: 'ترفيه للعائلة', en: 'Family fun', ic: '<circle cx="12" cy="10" r="6.5"/><path d="M12 3.5v13M5.5 10h13M7.4 5.4l9.2 9.2M16.6 5.4l-9.2 9.2M8.5 21l3.5-4.5 3.5 4.5"/>' },
    { q: 'shopping mall', ar: 'مولات', en: 'Malls', ic: '<rect x="4" y="7.5" width="16" height="12.5" rx="2.5"/><path d="M9 7.5V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5v2"/>' },
    { q: 'mosque', ar: 'مساجد', en: 'Mosques', ic: '<path d="M5 20.5V12a7 7 0 0114 0v8.5M3 20.5h18M12 2.5V5M10 20.5v-4a2 2 0 014 0v4"/>' },
    { q: 'pharmacy', ar: 'صيدليات', en: 'Pharmacies', note: 'med', ic: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>' },
    { q: 'hospital', ar: 'مستشفيات وعيادات', en: 'Hospitals & clinics', note: 'med', ic: '<path d="M4 20.5v-14A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v14M2.5 20.5h19M12 8v6M9 11h6"/>' },
    { q: 'supermarket', ar: 'سوبرماركت', en: 'Supermarkets', ic: '<path d="M3 4h2.5l2.3 10.5a1.5 1.5 0 001.5 1.2h7.6a1.5 1.5 0 001.4-1.1L20 8H6.4"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="16.5" cy="19.5" r="1.3"/>' },
    { q: 'ATM', ar: 'صرّاف آلي', en: 'ATMs', ic: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10.5h18M7 15h4"/>' }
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
  function enc(s) { try { return encodeURIComponent(s); } catch (e) { return encodeURIComponent(wellFormed(String(s))); } }
  function mapsUrl(q) { return 'https://www.google.com/maps/search/?api=1&query=' + enc(q + ' near ' + G.h + (G.c ? ', ' + G.c : '')); }
  // الرجوع للفندق بنفس الرحلة: التواريخ والنزلاء والغرف وأعمار الأطفال إذا موجودة.
  // نرجع بالاسم الإنجليزي فقط (فريد عندنا)، عشان ما يفتح فندق ثاني اسمه العربي يشبهه
  function backUrl() {
    var q = new URLSearchParams({ d: G.h });
    if (G.ci) { q.set('ci', G.ci); q.set('co', G.co); }
    if (G.ad) q.set('a', String(G.ad));
    if (G.rm) q.set('r', String(G.rm));
    if (G.ka) { q.set('c', String(G.ka.split(',').length)); q.set('ca', G.ka); }
    return '/results.html?' + q.toString();
  }
  function tripLine(t) {
    var parts = [];
    if (G.ci) {
      try {
        var f = new Intl.DateTimeFormat(t.loc, { day: 'numeric', month: 'short', timeZone: 'UTC' });
        var a = G.ci.split('-'), b = G.co.split('-');
        parts.push(f.format(new Date(Date.UTC(+a[0], +a[1] - 1, +a[2]))) + ' – ' + f.format(new Date(Date.UTC(+b[0], +b[1] - 1, +b[2]))));
      } catch (e) { parts.push(G.ci + ' – ' + G.co); }
    }
    if (G.ad) parts.push(t.adults(G.ad));
    if (G.ka) parts.push(t.kids(G.ka.split(',').length));
    if (G.rm > 1) parts.push(t.rooms(G.rm));
    return parts.join(' · ');
  }

  function render() {
    var t = T[L], ar = L === 'ar';
    R.lang = L; R.dir = ar ? 'rtl' : 'ltr';
    D.title = t.title;
    var name = ar ? (G.ha || G.h) : G.h, city = ar ? (G.cr || G.c) : G.c;
    $('gEy').textContent = t.ey;
    $('gLang').textContent = t.langBtn; $('gLang').setAttribute('aria-label', t.langLabel);
    $('gTheme').setAttribute('aria-label', t.themeLabel);
    $('gFoot').textContent = t.foot + ' '; var pl = el('a', '', t.priv); pl.href = '/privacy.html'; $('gFoot').appendChild(pl);
    var ok = !!G.h;
    $('gFull').hidden = !ok; $('gEmpty').hidden = ok;
    if (!ok) {
      $('gT').textContent = t.ey; $('gC').textContent = ''; $('gC').hidden = true; $('gTrip').hidden = true; $('gSub').textContent = t.sub;
      $('gEmH').textContent = t.emptyH; $('gEmP').textContent = t.emptyP; $('gEmA').textContent = t.home;
      return;
    }
    $('gT').textContent = name;
    if (!ar || !G.ha) $('gT').setAttribute('lang', /[\u0600-ۿ]/.test(name) ? 'ar' : 'en'); else $('gT').removeAttribute('lang');
    $('gC').textContent = city || ''; $('gC').hidden = !city;
    var tl = tripLine(t); $('gTrip').textContent = tl; $('gTrip').hidden = !tl;
    $('gSub').textContent = t.sub;
    $('gNear').textContent = t.near; $('gNearP').textContent = t.nearP;
    var box = $('gTiles'); box.textContent = '';
    CATS.forEach(function (c) {
      var a = el('a', 'gt'); a.href = mapsUrl(c.q); a.target = '_blank'; a.rel = 'noopener noreferrer';
      var i = el('i', 'gi'); i.appendChild(svg(c.ic)); a.appendChild(i);
      a.appendChild(el('b', '', (ar ? c.ar : c.en) + (c.note ? ' *' : '')));
      a.appendChild(el('small', '', t.map));
      a.appendChild(el('span', 'vh', t.opens));
      if (c.note) a.setAttribute('aria-describedby', c.note === 'halal' ? 'gNoteH' : 'gNoteM');
      box.appendChild(a);
    });
    $('gNoteH').textContent = '* ' + t.halal; $('gNoteM').textContent = '* ' + t.med;
    $('gNoteC').textContent = t.nocity; $('gNoteC').hidden = !!G.c;
    $('gTk').textContent = t.tk; $('gTkP').textContent = t.tkP(city);
    var pv = $('gProv'); pv.textContent = '';
    TICKETS.forEach(function (p) { var a = el('a', 'gp', p.n + ' ↗'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener sponsored'; pv.appendChild(a); });
    $('gDisc').textContent = t.disc;
    var b = $('gBack'); b.textContent = t.back; b.href = backUrl();
  }

  $('gLang').addEventListener('click', function () {
    L = L === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('nuzul_lang', L); } catch (e) {}
    if (P.has('l')) { P.set('l', L); try { history.replaceState(null, '', location.pathname + '#' + P.toString()); } catch (e) {} }
    render();
  });
  $('gTheme').addEventListener('click', function () {
    var n = R.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    R.setAttribute('data-theme', n); $('gTheme').setAttribute('aria-pressed', String(n === 'dark'));
    try { localStorage.setItem('nuzul_theme', n); } catch (e) {}
    var m = D.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', n === 'dark' ? '#070F1F' : '#0B1F3A');
  });
  $('gTheme').setAttribute('aria-pressed', String(R.getAttribute('data-theme') === 'dark'));
  // الرجوع بزر المتصفح لنفس الصفحة برابط ثاني (#) يحدّث المحتوى
  window.addEventListener('hashchange', function () { location.reload(); });
  render();
})();
