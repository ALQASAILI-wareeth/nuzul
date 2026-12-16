/* نُزُل — تصميم Signature: لوحة التواريخ، لوحة النزلاء والغرف، وشريط التنقل السفلي للجوال.
   الخانات الأصلية (التاريخ والقوائم) تبقى في الصفحة وهي مصدر القيم: هذي اللوحات تكتب فيها وتطلق نفس الأحداث،
   فكل منطق البحث والحفظ والروابط يشتغل مثل ما هو. */
(function () {
  'use strict';
  var D = document, H = D.documentElement;
  function $(id) { return D.getElementById(id); }
  function ar() { return H.lang !== 'en'; }

  // ---------- أعلام الدول على ويندوز (5 ديسمبر 2026، تجربة «زائر من كل بلد») ----------
  // كروم وإيدج على ويندوز ما يرسمون أعلام الإيموجي، فتطلع حرفين مثل «AE» على بطاقات الوجهات.
  // نرسم إيموجي عادي وعلم في لوحة صغيرة: إذا الإيموجي ملوّن والعلم لا، نضيف خط أعلام Twemoji من الموقع نفسه
  // تحت أسماء خطوط الموقع ولأحرف الأعلام بس، فباقي النص ما يتغير. الأجهزة اللي ترسم الأعلام ما تنزّل شي.
  // الخط وحقوقه: fonts/LICENSE-twemoji-country-flags.md، وسطر الحقوق في التذييل يظهر بس لما الخط مستخدم.
  (function flags() {
    try {
      var cv = D.createElement('canvas'); cv.width = cv.height = 1;
      var x = cv.getContext('2d', { willReadFrequently: true }); if (!x) return;
      x.textBaseline = 'top';
      x.font = '100px "Twemoji Mozilla","Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji","EmojiOne Color","Android Emoji",sans-serif';
      x.scale(0.01, 0.01);
      var px = function (s, c) { x.clearRect(0, 0, 100, 100); x.fillStyle = c; x.fillText(s, 0, 0); return x.getImageData(0, 0, 1, 1).data.join(','); };
      var colour = function (s) { var w = px(s, '#FFFFFF'), k = px(s, '#070F1F'); return k === w && k.indexOf('0,0,0,') !== 0; };
      if (window.__nzNoFlags !== 1 && !(colour('😊') && !colour('🇨🇭'))) return;
      var src = "url(/fonts/twemoji-country-flags.woff2) format('woff2')",
        ur = 'U+1F1E6-1F1FF,U+1F3F4,U+E0062-E0063,U+E0065,U+E0067,U+E006C,U+E006E,U+E0073-E0074,U+E0077,U+E007F', css = '';
      // وجه لكل وزن معرّف لخطوط الموقع: المتصفح يجمع الوجوه اللي لها نفس الوزن ويختار منها حسب الحرف
      [['Tajawal', [400, 500, 700, 800]], ['Playfair Display', [700]], ['NZ Amiri', [700]], ['Twemoji Country Flags', [400]]].forEach(function (f) {
        f[1].forEach(function (w) { css += "@font-face{font-family:'" + f[0] + "';font-style:normal;font-weight:" + w + ';src:' + src + ';unicode-range:' + ur + ';font-display:swap}'; });
      });
      var st = D.createElement('style'); st.id = 'nzFlagFont'; st.textContent = css; D.head.appendChild(st);
      H.classList.add('nz-flagfont');
    } catch (e) {}
  })();
  // صيغ العدد من مساعد واحد (plural.js، Intl.PluralRules('ar')): «ليلة، ليلتان، 3 ليالٍ، 11 ليلة»
  function PL(n, w) { var l = ar() ? 'ar' : 'en'; return window.NZ_PLURAL ? window.NZ_PLURAL(l, n, w) : n + ' ' + w; }
  var TX = {
    ar: { dates: 'التواريخ', pick: 'اختر التواريخ', guests: 'النزلاء والغرف', guestsF: 'النزلاء والغرف', cin: 'الوصول', cout: 'المغادرة', done: 'تم', clear: 'مسح', close: 'إغلاق',
      prev: 'الشهر السابق', next: 'الشهر التالي', tonight: 'الليلة', tomorrow: 'ليلة بكرة', wknd: 'هذا الويكند', nwknd: 'الويكند الجاي',
      hintNone: 'إذا ما اخترت تواريخ، نقترح لك تواريخ في النتائج وتأكدها قبل ما تفتح مواقع الحجز.', hintAsk: 'اختر الوصول والمغادرة، أو اختصار من فوق.', hintStart: 'اختر تاريخ المغادرة.', past: 'تاريخ فات',
      // الويكند حسب منطقة الزائر الزمنية (D3-04): الإمارات الجمعة إلى الأحد، والسعودية والكويت وقطر والبحرين وعُمان الخميس إلى السبت
      wkNote: { ae: 'الويكند هنا حسب الإمارات: الجمعة إلى الأحد.', sa: 'الويكند هنا حسب السعودية: الخميس إلى السبت.', kw: 'الويكند هنا حسب الكويت: الخميس إلى السبت.',
        qa: 'الويكند هنا حسب قطر: الخميس إلى السبت.', bh: 'الويكند هنا حسب البحرين: الخميس إلى السبت.', om: 'الويكند هنا حسب عُمان: الخميس إلى السبت.', '': 'الويكند هنا: الجمعة إلى الأحد.' },
      // التاريخ الهجري (D3-06، قرار المالك 10): أم القرى بأرقام غربية، وكلمة «متوقع» لرمضان والعيد والحج
      exp: 'متوقع', hjNote: 'التاريخ الهجري متوقع، وقد يختلف يوماً حسب رؤية الهلال.',
      ev: { r: 'رمضان', f: 'عيد الفطر', h: 'الحج وعيد الأضحى' },
      adults: 'البالغون', adultsS: '18 سنة فأكثر · من 1 إلى 10', kids: 'الأطفال', kidsS: 'من 0 إلى 17 سنة · حتى 6 أطفال', rooms: 'الغرف', roomsS: 'من 1 إلى 5 · غرفة لكل بالغ كحد أقصى',
      limA: 'الحد الأعلى 10 بالغين في البحث الواحد.', limK: 'الحد الأعلى 6 أطفال في البحث الواحد.', limR5: 'الحد الأعلى 5 غرف في البحث الواحد.',
      limRA: 'كل غرفة تحتاج بالغاً واحداً على الأقل، فزِد البالغين لإضافة غرفة.', limRA1: 'ما يصير عدد البالغين أقل من عدد الغرف، فقلّل الغرف أول.',
      agesMiss: function (names) { return 'اختر ' + names.join(' و') + '.'; }, less: function (w) { return 'أقل ' + w; }, more: function (w) { return 'زيادة ' + w; },
      n: function (k) { return PL(k, 'night'); },
      g: function (a, c, r) { return PL(a, 'adult') + (c ? ' · ' + PL(c, 'child') : '') + ' · ' + PL(r, 'room'); },
      nav: ['الرئيسية', 'بحث', 'المفضلة', 'رحلاتي', 'المزيد'], navL: 'التنقل', pgMore: 'المزيد', pgMoreL: 'أقسام نُزُل', pgBack: 'رجوع إلى المزيد', noTrips: 'ما عندك رحلات محفوظة بعد. ابحث عن وجهة واضغط ♥ على الفندق اللي يعجبك، وبيظهر هنا آخر بحث ومفضلتك.' },
    en: { dates: 'Dates', pick: 'Add dates', guests: 'Guests and rooms', guestsF: 'Guests', cin: 'Check-in', cout: 'Check-out', done: 'Done', clear: 'Clear', close: 'Close',
      prev: 'Previous month', next: 'Next month', tonight: 'Tonight', tomorrow: 'Tomorrow night', wknd: 'This weekend', nwknd: 'Next weekend',
      hintNone: 'If you do not choose dates, we suggest some on the results page, and you confirm them before opening a booking site.', hintAsk: 'Choose check-in and check-out, or a shortcut above.', hintStart: 'Choose your check-out date.', past: 'past date',
      wkNote: { ae: 'Weekend here follows the UAE: Friday to Sunday.', sa: 'Weekend here follows Saudi Arabia: Thursday to Saturday.', kw: 'Weekend here follows Kuwait: Thursday to Saturday.',
        qa: 'Weekend here follows Qatar: Thursday to Saturday.', bh: 'Weekend here follows Bahrain: Thursday to Saturday.', om: 'Weekend here follows Oman: Thursday to Saturday.', '': 'Weekend here: Friday to Sunday.' },
      exp: 'expected', hjNote: 'Hijri dates are expected and may differ by a day, depending on the moon sighting.',
      ev: { r: 'Ramadan', f: 'Eid al-Fitr', h: 'Hajj and Eid al-Adha' },
      adults: 'Adults', adultsS: '18 and over · 1 to 10', kids: 'Children', kidsS: 'Ages 0 to 17 · up to 6', rooms: 'Rooms', roomsS: '1 to 5 · at most one room per adult',
      limA: 'Up to 10 adults per search.', limK: 'Up to 6 children per search.', limR5: 'Up to 5 rooms per search.',
      limRA: 'Each room needs at least one adult, so add an adult to add a room.', limRA1: 'Adults cannot be fewer than rooms, so remove a room first.',
      agesMiss: function (names) { return 'Choose ' + names.join(', ') + '.'; }, less: function (w) { return 'Fewer ' + w.toLowerCase(); }, more: function (w) { return 'More ' + w.toLowerCase(); },
      n: function (k) { return PL(k, 'night'); },
      g: function (a, c, r) { return PL(a, 'adult') + (c ? ' · ' + PL(c, 'child') : '') + ' · ' + PL(r, 'room'); },
      nav: ['Home', 'Search', 'Favourites', 'My trips', 'More'], navL: 'Navigation', pgMore: 'More', pgMoreL: 'NUZUL sections', pgBack: 'Back to More', noTrips: 'No saved trips yet. Search for a destination and tap ♥ on a hotel you like; your last search and favourites will show here.' }
  };
  function t(k) { return TX[ar() ? 'ar' : 'en'][k]; }
  var IC = {
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    ppl: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.3a3 3 0 010 5.4M18 14.4c1.6.7 2.6 2.300 3 4.600"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.300v.2"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8.500a1 1 0 01-1 1h-4.500v-6h-5v6H5a1 1 0 01-1-1z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.200-4.200"/></svg>',
    tag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 12.300V4.500a1 1 0 011-1h7.800l8.200 8.200a1.500 1.500 0 010 2.100l-6.700 6.700a1.500 1.500 0 01-2.100 0z"/><circle cx="8" cy="8" r="1.500"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7.500" width="16" height="12.500" rx="2.500"/><path d="M9 7.500V5.500a1.500 1.500 0 011.500-1.500h3a1.500 1.500 0 011.500 1.500v2M4 12.500h16"/></svg>',
    // صفحات (5 ديسمبر مساءً): «المزيد» وأيقونات أقسامه
    grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></svg>',
    gem: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4h11l3.5 5-9 11-9-11z"/><path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5z"/></svg>',
    bed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.5v-12M3 14.5h18v4M21 14.5V12a3 3 0 00-3-3h-7v5.5"/><circle cx="7" cy="11.5" r="1.8"/></svg>',
    plane: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4 10.5 14.5M21 4l-6.5 17-4-6.5-6.5-4z"/></svg>',
    brief: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="7" width="17" height="12.5" rx="2.2"/><path d="M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M3.5 12.5h17M11 12.5v1.5h2v-1.5"/></svg>',
    help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 014.8.9c0 1.7-2.4 2.2-2.4 3.8M12 16.8v.2"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-7.500-4.600-9.200-9.400C1.600 7.600 3.900 4.500 7.200 4.500c2 0 3.600 1.100 4.800 2.800 1.200-1.700 2.800-2.800 4.800-2.800 3.300 0 5.600 3.100 4.400 6.600-1.700 4.800-9.200 9.400-9.200 9.400z"/></svg>'
  };
  // اهتزاز خفيف عند اللمس إذا الجهاز يدعمه (أندرويد غالباً؛ سفاري الآيفون ما يدعمه)، ويتوقف مع «تقليل الحركة»
  function buzz() {
    try { if (navigator.vibrate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) navigator.vibrate(8); } catch (e) {}
  }
  function reduced() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  // ---------- تواريخ ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function day(s) { var a = String(s || '').split('-'); return a.length === 3 ? new Date(+a[0], +a[1] - 1, +a[2], 12) : null; }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); }
  function okIso(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !!day(s); }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12); }
  function nightsBetween(a, b) { return Math.round((day(b) - day(a)) / 864e5); }
  var fmtCache = {};
  function fmt(s, o) { var k = (ar() ? 'ar' : 'en') + JSON.stringify(o); var f = fmtCache[k] || (fmtCache[k] = new Intl.DateTimeFormat(ar() ? 'ar-AE-u-nu-latn' : 'en-GB', o)); return f.format(day(s)); }
  function firstDow() {
    try { var L = new Intl.Locale(navigator.language || (ar() ? 'ar-AE' : 'en-GB')); var w = L.getWeekInfo ? L.getWeekInfo() : L.weekInfo; if (w && w.firstDay) return w.firstDay % 7; } catch (e) {}
    return ar() ? 6 : 1;
  }
  // سوق الزائر من منطقته الزمنية (D3-04): الإمارات ويكندها الجمعة إلى الأحد، والسعودية والكويت وقطر والبحرين وعُمان الخميس إلى السبت، وغيرها الجمعة إلى الأحد
  var MKT = { 'Asia/Dubai': 'ae', 'Asia/Riyadh': 'sa', 'Asia/Kuwait': 'kw', 'Asia/Qatar': 'qa', 'Asia/Bahrain': 'bh', 'Asia/Muscat': 'om' };
  function market() { var z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {} return MKT[z] || ''; }
  function wkStart() { var m = market(); return m && m !== 'ae' ? 4 : 5; }
  // اسم اليوم القصير: «جمعة»، «أحد» (بدون «ال») في العربي، و«Fri» في الإنجليزي
  function wd(s) { return ar() ? fmt(s, { weekday: 'long' }).replace(/^ال/, '') : fmt(s, { weekday: 'short' }); }
  // فترة مختصرة: «18–20 ديسمبر»، أو «31 ديسمبر – 2 يناير» لو الشهر تغيّر
  function span(a, b) {
    var m = { month: ar() ? 'long' : 'short' }, da = day(a), db = day(b);
    if (da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth()) return da.getDate() + '–' + db.getDate() + ' ' + fmt(b, m);
    return da.getDate() + ' ' + fmt(a, m) + ' – ' + db.getDate() + ' ' + fmt(b, m);
  }
  // ---------- التاريخ الهجري (D3-06، قرار المالك 10): تقويم أم القرى من المتصفح نفسه، بأرقام غربية، وكل ما ينكتب منه «متوقع» ----------
  var hjF = {};
  function hj(s) {
    var k = ar() ? 'ar' : 'en', f = hjF[k] || (hjF[k] = new Intl.DateTimeFormat(ar() ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : 'en-GB-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }));
    var n = hjF.n || (hjF.n = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }));
    try {
      var o = {}, p = {};
      f.formatToParts(day(s)).forEach(function (x) { o[x.type] = x.value; });
      n.formatToParts(day(s)).forEach(function (x) { p[x.type] = x.value; });
      return { d: +p.day, m: +p.month, y: +String(p.year).replace(/\D/g, ''), name: o.month, year: String(o.year).replace(/\D/g, '') };
    } catch (e) { return null; }
  }
  function hjText(h) { return h ? h.d + ' ' + h.name + ' ' + h.year : ''; }
  // المناسبات المتوقعة: رمضان كله، عيد الفطر (1 شوال)، والحج وعيد الأضحى (8 إلى 13 ذو الحجة)
  function hjEvent(h) { return !h ? '' : h.m === 9 ? 'r' : (h.m === 10 && h.d === 1) ? 'f' : (h.m === 12 && h.d >= 8 && h.d <= 13) ? 'h' : ''; }
  // سطر الشهر الهجري تحت الشهر الميلادي: «رمضان – شوال 1448 (متوقع)»
  function hjMonth(y, mo, dim) {
    var a = hj(y + '-' + pad(mo + 1) + '-01'), b = hj(y + '-' + pad(mo + 1) + '-' + pad(dim)); if (!a || !b) return '';
    var yr = function (h) { return h.year; };
    var s = a.m === b.m ? a.name + ' ' + yr(a) : a.y === b.y ? a.name + ' – ' + b.name + ' ' + yr(b) : a.name + ' ' + yr(a) + ' – ' + b.name + ' ' + yr(b);
    return s + ' (' + t('exp') + ')';
  }

  // ---------- لوحة مشتركة ----------
  var scrim, panel, lastFocus, onClose, onLeave = null, pushed = false, lockY = 0;
  function lock() {
    lockY = window.scrollY || 0;
    D.body.classList.add('sgx-lock');
    D.body.style.top = -lockY + 'px'; // سفاري الآيفون يحرّك الصفحة الخلفية مع overflow:hidden بس، فنثبّتها
  }
  function unlock() { D.body.classList.remove('sgx-lock'); D.body.style.top = ''; window.scrollTo(0, lockY); }
  function pushState() { try { history.pushState(Object.assign({}, history.state, { sgx: 1 }), ''); pushed = true; } catch (e) { pushed = false; } }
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
    // زر الرجوع في الجوال يقفل اللوحة بدل ما يطلع من الصفحة
    window.addEventListener('popstate', function () {
      if (!pushed || panel.hidden) return;
      pushed = false;
      if (onClose && onClose() === false) { pushState(); return; }
      close(true, true);
    });
    // السحب لتحت من المقبض أو العنوان يقفل اللوحة (على الجوال)
    var y0 = null, dy = 0;
    panel.addEventListener('touchstart', function (e) { if (!e.target.closest('.sgx-grab,.sgx-top') || e.target.closest('button')) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; panel.style.transition = 'none'; }, { passive: true });
    panel.addEventListener('touchmove', function (e) { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); panel.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    panel.addEventListener('touchend', function () {
      if (y0 === null) return; y0 = null; panel.style.transition = ''; panel.style.transform = '';
      if (dy > 90) close();
    });
  }
  function open(html, label, after, closer) {
    ensurePanel(); lastFocus = D.activeElement; onClose = closer || null; onLeave = null;
    panel.innerHTML = html; panel.setAttribute('aria-labelledby', label);
    scrim.hidden = false; panel.hidden = false;
    void panel.offsetWidth; scrim.classList.add('on'); panel.classList.add('on');
    lock(); pushState();
    if (after) after();
  }
  function close(force, fromBack) {
    if (!panel || panel.hidden) return;
    if (onClose && !force && onClose() === false) return;
    var leave = onLeave; onLeave = null; if (leave) leave();
    scrim.classList.remove('on'); panel.classList.remove('on');
    scrim.hidden = true; panel.hidden = true; unlock();
    var keep = panel.querySelector('.sgx-ages-slot > *'); if (keep && keep.__home) keep.__home.appendChild(keep);
    panel.innerHTML = '';
    if (pushed && !fromBack) { pushed = false; try { history.back(); } catch (e) {} }
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) { lastFocus.focus(); }
  }
  function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
  // نقفل اللوحة ونفتح رابط (بعد اختيار التواريخ من اختصار وجهة). اللوحة أضافت خطوة في السجل، فنستبدلها بالرابط:
  // الرجوع من النتائج يرجّع للصفحة نفسها بخطوة وحدة
  function leaveTo(u) {
    var was = pushed; close(true, true); pushed = false;
    if (!u) return;
    if (was) location.replace(u); else location.href = u;
  }

  // ---------- النموذج (الرئيسية أو تعديل البحث في النتائج) ----------
  function Form(c) {
    var cin = $(c.cin), cout = $(c.cout), ad = $(c.ad), kd = $(c.kd), rm = $(c.rm), agesF = $(c.agesF), ages = $(c.ages);
    if (!cin || !cout || !ad || !kd || !rm) return null;
    var form = cin.closest('form'); form.classList.add('sgx-form');
    var picked = !!c.pickedByDefault;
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
    function selects() { return ages ? [].slice.call(ages.querySelectorAll('select')) : []; }
    function missAges() { return selects().filter(function (s) { return !s.value; }); }
    function paintBtns() {
      var has = okIso(cin.value) && okIso(cout.value) && cout.value > cin.value && (picked || !isDefault());
      var nn = has ? nightsBetween(cin.value, cout.value) : 0;
      // v2: الفترة مختصرة («17–20 ديسمبر») وعدد الليالي جنب «التواريخ»، عشان تنقرا كاملة في الخانة الصغيرة (D5)
      dBtn.innerHTML = '<i>' + IC.cal + '</i><span><small>' + t('dates') + (has ? ' · ' + t('n')(nn) : '') + '</small><b class="' + (has ? '' : 'ph') + '">' +
        (has ? span(cin.value, cout.value) : t('pick')) + '</b></span>';
      var a = +ad.value || 1, k = +kd.value || 0, r = +rm.value || 1;
      gBtn.innerHTML = '<i>' + IC.ppl + '</i><span><small>' + t('guestsF') + '</small><b>' + t('g')(a, k, r) + '</b></span>';
      gBtn.classList.toggle('miss', missAges().length > 0);
    }
    [cin, cout, ad, kd, rm].forEach(function (el) { el.addEventListener('change', paintBtns); el.addEventListener('input', paintBtns); });
    if (ages) ages.addEventListener('change', paintBtns);

    // ----- التقويم -----
    var sel = { a: '', b: '' }, draft = null, focusDay = '', ctx = '', pend = null;
    function calHtml() {
      var t0 = today(), start = new Date(t0.getFullYear(), t0.getMonth(), 1, 12), fd = firstDow(), out = '', nf = new Intl.NumberFormat(ar() ? 'ar-AE-u-nu-latn' : 'en-GB');
      var wd = []; for (var i = 0; i < 7; i++) { var d0 = new Date(2024, 0, 7 + ((fd + i) % 7), 12); wd.push(new Intl.DateTimeFormat(ar() ? 'ar-AE-u-nu-latn' : 'en-GB', { weekday: 'narrow' }).format(d0)); }
      var EV = t('ev'), X = ' (' + t('exp') + ')', SEP = ar() ? '، ' : ', ';
      for (var m = 0; m < 13; m++) {
        var first = new Date(start.getFullYear(), start.getMonth() + m, 1, 12), y = first.getFullYear(), mo = first.getMonth();
        var name = new Intl.DateTimeFormat(ar() ? 'ar-AE-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' }).format(first);
        var lead = (first.getDay() - fd + 7) % 7, dim = new Date(y, mo + 1, 0).getDate(), hm = hjMonth(y, mo, dim), seen = {};
        // رأس الشهر: الميلادي، وتحته سطر هجري هادي (D5 Search)
        out += '<section class="sgx-m" aria-label="' + name + (hm ? SEP + hm : '') + '"><div class="sgx-mh"><h3>' + name + '</h3>' + (hm ? '<p class="nz-hj">' + hm + '</p>' : '') + '</div><div class="sgx-wd" aria-hidden="true">' + wd.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div><div class="sgx-g">';
        for (var e = 0; e < lead; e++) out += '<span></span>';
        for (var dd = 1; dd <= dim; dd++) {
          var s = y + '-' + pad(mo + 1) + '-' + pad(dd), past = s < iso(t0), h = hj(s), ev = hjEvent(h);
          if (ev) seen[ev] = 1;
          // اسم اليوم كامل لقارئ الشاشة: الميلادي، والهجري «متوقع»، والمناسبة لو فيه
          var lab = fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (h ? SEP + hjText(h) + X : '') + (ev ? SEP + EV[ev] : '') + (past ? ' — ' + t('past') : '');
          out += '<button type="button" class="sgx-d' + (ev ? ' ev-' + ev : '') + '" data-d="' + s + '" tabindex="-1"' + (past ? ' disabled' : '') + ' aria-label="' + lab + '"><span>' + nf.format(dd) + '</span>' + (ev ? '<i class="sgx-mk" aria-hidden="true"></i>' : '') + '</button>';
        }
        out += '</div>';
        // دليل العلامات تحت الشهر اللي فيه مناسبة: «● رمضان (متوقع)»
        var keys = ['r', 'f', 'h'].filter(function (k) { return seen[k]; });
        if (keys.length) out += '<p class="sgx-lg">' + keys.map(function (k) { return '<span class="ev-' + k + '"><i class="sgx-mk" aria-hidden="true"></i>' + EV[k] + X + '</span>'; }).join('') + '</p>';
        out += '</section>';
      }
      return out + '<p class="sgx-hjn">' + t('hjNote') + '</p>';
    }
    function quick() {
      // الويكند حسب سوق الزائر (D3-04): يبدأ الجمعة (الإمارات وغيرها) أو الخميس (السعودية والكويت وقطر والبحرين وعُمان)، ليلتين.
      // لو اليوم ثاني ليلة في الويكند (السبت أو الجمعة)، نكمّل الويكند الحالي من اليوم.
      var t0 = today(), dow = t0.getDay(), S = wkStart(), wkA, wkB, nA;
      if (dow === (S + 1) % 7) { wkA = t0; wkB = add(t0, 1); nA = add(t0, 6); } else { wkA = add(t0, (S - dow + 7) % 7); wkB = add(wkA, 2); nA = add(wkA, 7); }
      return [['tonight', t0, add(t0, 1)], ['tomorrow', add(t0, 1), add(t0, 2)], ['wknd', wkA, wkB], ['nwknd', nA, add(nA, 2)]];
    }
    // السطر الثاني في الاختصار: اليوم والتاريخ، والويكند بأيامه مكتوبة («جمعة–أحد · 18–20 ديسمبر»)
    function quickSub(k, a, b) {
      if (k === 'tonight' || k === 'tomorrow') return fmt(a, { weekday: ar() ? 'long' : 'short' }) + ' ' + day(a).getDate() + ' ' + fmt(a, { month: ar() ? 'long' : 'short' });
      return wd(a) + '–' + wd(b) + ' · ' + span(a, b);
    }
    function paintCal() {
      var box = panel.querySelector('.sgx-cal'); if (!box) return;
      var both = !!(sel.a && sel.b);
      [].forEach.call(box.querySelectorAll('.sgx-d'), function (b) {
        var d = b.getAttribute('data-d');
        b.classList.toggle('a', d === sel.a); b.classList.toggle('b', d === sel.b);
        b.classList.toggle('rng', both && d === sel.a); b.classList.toggle('rngb', both && d === sel.b);
        b.classList.toggle('in', both && d > sel.a && d < sel.b);
        b.setAttribute('aria-pressed', d === sel.a || d === sel.b ? 'true' : 'false');
        b.tabIndex = d === focusDay ? 0 : -1;
      });
      var nn = both ? nightsBetween(sel.a, sel.b) : 0;
      // كل طرف: الوصول/المغادرة واليوم، التاريخ، وتحته التاريخ الهجري (D3-06)
      var side = function (lab, v) { return '<small>' + lab + (v ? ' · ' + fmt(v, { weekday: ar() ? 'long' : 'short' }) : '') + '</small><b>' + (v ? fmt(v, { day: 'numeric', month: 'long' }) : '—') + '</b>' + (v ? '<small class="nz-hj">' + hjText(hj(v)) + '</small>' : ''); };
      panel.querySelector('.sgx-dh').innerHTML = '<span>' + side(t('cin'), sel.a) + '</span>' +
        (both ? '<em class="sgx-nn">' + t('n')(nn) + '</em>' : '<i>' + IC.chev + '</i>') +
        '<span class="e">' + side(t('cout'), sel.b) + '</span>';
      panel.querySelector('.sgx-hint').textContent = both ? fmt(sel.a, { day: 'numeric', month: 'long' }) + ' – ' + fmt(sel.b, { day: 'numeric', month: 'long' }) + ' · ' + t('n')(nn) : sel.a ? t('hintStart') : (ctx ? t('hintAsk') : t('hintNone'));
      // زر «تم · 3 ليالٍ» (D5): عدد الليالي بصيغة العدد الصحيحة
      var dn = panel.querySelector('[data-done]'); if (dn) dn.textContent = both ? t('done') + ' · ' + t('n')(nn) : t('done');
      [].forEach.call(panel.querySelectorAll('[data-q]'), function (q) { q.setAttribute('aria-pressed', q.getAttribute('data-a') === sel.a && q.getAttribute('data-b') === sel.b ? 'true' : 'false'); });
    }
    function openDates() {
      var has = okIso(cin.value) && okIso(cout.value) && (picked || !isDefault());
      // اختيار ما انحفظ (انقفلت اللوحة بدون «تم»): نرجّعه بدل ما يضيع
      sel = draft ? { a: draft.a, b: draft.b } : { a: has ? cin.value : '', b: has ? cout.value : '' };
      if (sel.a && sel.a < iso(today())) sel = { a: '', b: '' };
      focusDay = sel.a || iso(today());
      var q = quick().map(function (x) { var a = iso(x[1]), b = iso(x[2]); return '<button type="button" class="sgx-chip" data-q="' + x[0] + '" data-a="' + a + '" data-b="' + b + '"><b>' + t(x[0]) + '</b><small>' + quickSub(x[0], a, b) + '</small></button>'; }).join('');
      // من اختصار وجهة (askDates): العنوان فيه اسم الوجهة، وبعد «تم» تنفتح نتائجها
      var title = t('dates') + (ctx ? ' · ' + escH(ctx) : '');
      open('<div class="sgx-grab" aria-hidden="true"></div><div class="sgx-top"><h2 id="sgxT">' + title + '</h2><button type="button" class="sgx-x" aria-label="' + t('close') + '">' + IC.x + '</button></div>' +
        '<div class="sgx-dh" aria-live="polite"></div><div class="sgx-q">' + q + '</div><p class="sgx-wkn">' + t('wkNote')[market()] + '</p>' +
        '<div class="sgx-mn"><button type="button" class="sgx-mb" data-mv="-1" aria-label="' + t('prev') + '">' + IC.chev + '</button><p class="sgx-hint" aria-live="polite"></p><button type="button" class="sgx-mb n" data-mv="1" aria-label="' + t('next') + '">' + IC.chev + '</button></div>' +
        '<div class="sgx-cal">' + calHtml() + '</div>' +
        '<div class="sgx-foot"><button type="button" class="nz-btn-tertiary sgx-clr" data-clear>' + t('clear') + '</button><button type="button" class="sgx-pri" data-done>' + t('done') + '</button></div>', 'sgxT', function () {
        paintCal();
        onLeave = function () { draft = (sel.a || sel.b) ? { a: sel.a, b: sel.b } : null; ctx = ''; pend = null; };
        var cal = panel.querySelector('.sgx-cal');
        var f = panel.querySelector('.sgx-d[tabindex="0"]') || panel.querySelector('.sgx-d:not([disabled])');
        if (f) { f.tabIndex = 0; var m0 = f.closest('.sgx-m'); cal.scrollTop = Math.max(0, m0.offsetTop - cal.offsetTop); f.focus({ preventScroll: true }); }
        panel.querySelector('.sgx-x').onclick = function () { close(); };
        panel.querySelector('[data-clear]').onclick = function () { sel = { a: '', b: '' }; draft = null; paintCal(); };
        panel.querySelector('[data-done]').onclick = function () { if (commitDates() && pend) return leaveTo(pend()); close(); };
        [].forEach.call(panel.querySelectorAll('[data-q]'), function (b) { b.onclick = function () { buzz(); sel = { a: b.getAttribute('data-a'), b: b.getAttribute('data-b') }; focusDay = sel.a; paintCal(); if (commitDates() && pend) return leaveTo(pend()); close(); }; });
        [].forEach.call(panel.querySelectorAll('[data-mv]'), function (b) {
          b.onclick = function () {
            var ms = [].slice.call(cal.querySelectorAll('.sgx-m')), top = cal.scrollTop + 8, cur = 0;
            ms.forEach(function (m, i) { if (m.offsetTop - cal.offsetTop <= top) cur = i; });
            var to = ms[Math.max(0, Math.min(ms.length - 1, cur + (+b.getAttribute('data-mv'))))];
            cal.scrollTo({ top: to.offsetTop - cal.offsetTop, behavior: reduced() ? 'auto' : 'smooth' });
          };
        });
        cal.addEventListener('click', function (e) {
          var b = e.target.closest('.sgx-d'); if (!b || b.disabled) return;
          var d = b.getAttribute('data-d'); focusDay = d; buzz();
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
      if (!sel.a) return false;
      if (!sel.b) sel.b = iso(add(day(sel.a), 1));
      picked = true; draft = null;
      cin.value = sel.a; fire(cin, 'input'); fire(cin, 'change');
      cout.min = iso(add(day(sel.a), 1)); cout.value = sel.b; fire(cout, 'input'); fire(cout, 'change');
      paintBtns();
      // v2 (المرحلة 3): صفحة النتائج تسمع هذا وتطبّق التواريخ على الصفحة كلها (روابط مواقع الحجز صارت بتواريخ اختارها الزائر)
      try { form.dispatchEvent(new CustomEvent('nz-dates', { bubbles: true })); } catch (e) {}
      return true;
    }
    dBtn.addEventListener('click', function () { ctx = ''; pend = null; openDates(); });
    // v2 (D4 F2): اختصار وجهة يسأل عن التواريخ أول. بعد «تم» أو اختصار: urlFn يبني رابط النتائج بالتواريخ اللي اختارها الزائر
    function ask(label, urlFn) { ctx = String(label || '').slice(0, 80); pend = typeof urlFn === 'function' ? urlFn : null; openDates(); }
    // تواريخ من بحث سابق اختاره الزائر بنفسه (اقتراح «بحثت مؤخراً»): تنكتب وتعتبر مختارة
    function setDates(a, b) {
      if (!okIso(a) || !okIso(b) || b <= a || a < iso(today())) return false;
      sel = { a: a, b: b }; return commitDates();
    }
    // النزلاء من بحث سابق: البالغون ثم الغرف (ما تزيد عن البالغين) ثم الأطفال وأعمارهم، بنفس الأحداث اللي تطلقها اللوحة
    function setGuests(a, r, list) {
      a = Math.max(1, Math.min(10, Math.round(+a) || 2)); r = Math.max(1, Math.min(5, a, Math.round(+r) || 1));
      list = (list || []).map(Number).filter(function (x) { return x >= 0 && x <= 17 && x === Math.floor(x); }).slice(0, 6);
      ad.value = String(a); fire(ad, 'input'); fire(ad, 'change');
      rm.value = String(r); fire(rm, 'input'); fire(rm, 'change');
      kd.value = String(list.length); fire(kd, 'change');
      selects().forEach(function (s, i) { if (i < list.length) { s.value = String(list[i]); fire(s, 'change'); } });
      paintBtns();
    }

    // ----- النزلاء والغرف -----
    // الغرف ما تزيد عن البالغين: Booking.com يرفض غرفة بدون بالغ، و Expedia/Hotels.com يحتاجون بالغ في كل غرفة
    var SEL = { adults: ad, kids: kd, rooms: rm };
    function lim() { var a = +ad.value || 1, r = +rm.value || 1; return { adults: [Math.max(1, r), 10], kids: [0, 6], rooms: [1, Math.min(5, a)] }; }
    function why(k, v) {
      var a = +ad.value || 1, r = +rm.value || 1;
      if (k === 'adults' && v >= 10) return t('limA');
      if (k === 'adults' && r > 1 && v <= r) return t('limRA1');
      if (k === 'kids' && v >= 6) return t('limK');
      if (k === 'rooms' && v >= 5) return t('limR5');
      if (k === 'rooms' && v >= a) return t('limRA');
      return '';
    }
    function rowHtml(k, v, min, max) {
      var w = why(k, v), db = w ? ' aria-describedby="sgxW' + k + '"' : '';
      return '<div class="sgx-row" data-k="' + k + '"><span class="l"><b id="sgxL' + k + '">' + t(k) + '</b><small>' + t(k + 'S') + '</small>' +
        (w ? '<em class="sgx-lim" id="sgxW' + k + '">' + w + '</em>' : '') + '</span>' +
        '<span class="sgx-step"><button type="button" data-s="-1" aria-label="' + t('less')(t(k)) + '"' + (v <= min ? ' disabled' : '') + db + '>' + IC.minus + '</button>' +
        '<output aria-live="polite" aria-labelledby="sgxL' + k + '">' + v + '</output>' +
        '<button type="button" data-s="1" aria-label="' + t('more')(t(k)) + '"' + (v >= max ? ' disabled' : '') + db + '>' + IC.plus + '</button></span></div>';
    }
    function paintGuests() {
      var L = lim(), body = panel.querySelector('.sgx-rows'); if (!body) return;
      // الأزرار تنرسم من جديد: نرجّع التركيز لنفس الزر (أو لأخوه لو صار معطّل) عشان الكيبورد وقارئ الشاشة ما يضيعون
      var a = D.activeElement, row = a && body.contains(a) && a.closest('.sgx-row'), k0 = row && row.getAttribute('data-k'), s0 = a && a.getAttribute('data-s');
      body.innerHTML = ['adults', 'kids', 'rooms'].map(function (k) { return rowHtml(k, +SEL[k].value || 0, L[k][0], L[k][1]); }).join('');
      if (k0) {
        var r = body.querySelector('.sgx-row[data-k="' + k0 + '"]'), same = r && r.querySelector('button[data-s="' + s0 + '"]'), other = r && r.querySelector('button[data-s="' + (s0 === '1' ? '-1' : '1') + '"]');
        var to = same && !same.disabled ? same : (other && !other.disabled ? other : null);
        if (to) to.focus({ preventScroll: true });
      }
    }
    function label(s) { var w = s.closest('label'), sp = w && w.querySelector('span'); return sp ? sp.textContent : (s.getAttribute('aria-label') || ''); }
    function showMiss() {
      var m = missAges(), er = $('sgxErr'); if (!m.length || !er) return false;
      selects().forEach(function (s) {
        var bad = !s.value; s.classList.toggle('miss', bad);
        if (bad) { s.setAttribute('aria-invalid', 'true'); s.setAttribute('aria-describedby', 'sgxErr'); } else { s.removeAttribute('aria-invalid'); s.removeAttribute('aria-describedby'); }
      });
      er.innerHTML = '<i>' + IC.warn + '</i><span></span>'; er.querySelector('span').textContent = t('agesMiss')(m.map(label));
      er.hidden = false; try { m[0].scrollIntoView({ block: 'center' }); } catch (e) {} m[0].focus({ preventScroll: true });
      return true;
    }
    function refreshErr() { var er = $('sgxErr'); if (er && !er.hidden) { if (missAges().length) showMiss(); else er.hidden = true; } }
    function openGuests(markMiss) {
      open('<div class="sgx-grab" aria-hidden="true"></div><div class="sgx-top"><h2 id="sgxT">' + t('guests') + '</h2><button type="button" class="sgx-x" aria-label="' + t('close') + '">' + IC.x + '</button></div>' +
        '<div class="sgx-body"><div class="sgx-rows"></div><div class="sgx-ages-slot"></div><p class="sgx-err" id="sgxErr" role="alert" hidden></p></div>' +
        '<div class="sgx-foot"><button type="button" class="sgx-pri sgx-wide" data-done>' + t('done') + '</button></div>', 'sgxT', function () {
        paintGuests();
        if (agesF) { agesF.__home = agesF.__home || agesF.parentNode; panel.querySelector('.sgx-ages-slot').appendChild(agesF); }
        panel.querySelector('.sgx-x').onclick = function () { close(); };
        panel.querySelector('[data-done]').onclick = function () { close(); };
        panel.querySelector('.sgx-rows').addEventListener('click', function (e) {
          var b = e.target.closest('[data-s]'); if (!b || b.disabled) return;
          var k = b.closest('.sgx-row').getAttribute('data-k'), el = SEL[k], L = lim(), dir = +b.getAttribute('data-s');
          var v = Math.max(L[k][0], Math.min(L[k][1], (+el.value || 0) + dir));
          el.value = String(v); fire(el, 'input'); fire(el, 'change'); buzz();
          paintGuests(); paintBtns();
          var nb = panel.querySelector('.sgx-row[data-k="' + k + '"] [data-s="' + dir + '"]');
          if (nb && !nb.disabled) nb.focus(); else { var o = panel.querySelector('.sgx-row[data-k="' + k + '"] [data-s]:not([disabled])'); if (o) o.focus(); }
          // طفل جديد: خانة عمره تطلع فوراً ونبرزها لحظة
          if (k === 'kids' && dir > 0) { var all = selects(), last = all[all.length - 1]; if (last) { var w = last.closest('label') || last; w.classList.add('sgx-new'); setTimeout(function () { w.classList.remove('sgx-new'); }, 1400); try { w.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e2) {} } }
          refreshErr();
        });
        if (markMiss) showMiss(); else { var f = panel.querySelector('[data-s]:not([disabled])'); if (f) f.focus({ preventScroll: true }); }
        // v2 (المرحلة 3): لما تنقفل لوحة النزلاء، صفحة النتائج تطبّق العدد الجديد على الصفحة كلها
        onLeave = function () { try { form.dispatchEvent(new CustomEvent('nz-guests', { bubbles: true })); } catch (e) {} };
      }, function () { return !showMiss(); }); // ما نقفل اللوحة وأعمار الأطفال ناقصة
    }
    if (ages) ages.addEventListener('change', function (e) {
      var s = e.target; if (s.value) { s.classList.remove('miss'); s.removeAttribute('aria-invalid'); s.removeAttribute('aria-describedby'); }
      refreshErr();
    });
    gBtn.addEventListener('click', function () { openGuests(false); });
    // البحث وأعمار الأطفال ناقصة: نفتح اللوحة على الخانة الناقصة بدل ما نركّز على قائمة مخفية
    var go = $(c.go);
    if (go) go.addEventListener('click', function () { setTimeout(function () { if (missAges().length && (!c.dest || ($(c.dest).value || '').trim())) openGuests(true); }, 0); });
    var lb = $('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(paintBtns, 0); });
    window.addEventListener('hashchange', function () { setTimeout(paintBtns, 0); });
    if (c.onOpen) c.onOpen(function () { picked = true; draft = null; paintBtns(); });
    paintBtns();
    var ok = function () { return okIso(cin.value) && okIso(cout.value) && cin.value >= iso(today()) && cout.value > cin.value; };
    // chosen (v2 المرحلة 3، بدون تواريخ صامتة): اختارها الزائر من اللوحة، أو كتب تواريخ غير الإقامة الافتراضية (من بكرة 3 ليالٍ)
    return { paint: paintBtns, picked: function () { return picked && ok(); }, chosen: function () { return ok() && (picked || !isDefault()); }, ask: ask, setDates: setDates, setGuests: setGuests };
  }

  // ---------- صفحات الشريط السفلي: المفضلة ورحلاتي (من بيانات keep.js على جهاز الزائر فقط) ----------
  var VX = {
    ar: { fav: 'المفضلة', favS: 'الفنادق اللي حفظتها. محفوظة على جهازك فقط.', favE: 'ما عندك فنادق مفضلة بعد.', favE2: 'اضغط ♡ على أي فندق، وبيظهر هنا عشان ترجع له بسرعة.',
      trips: 'رحلاتي', tripsS: 'آخر بحث والفنادق اللي فتحتها. محفوظة على جهازك فقط.', tripsE: 'ما عندك رحلات بعد.', tripsE2: 'ابحث عن وجهتك، وأي فندق تفتحه بيظهر هنا.',
      sum: 'ملخص رحلتك', last: 'آخر بحث', cin: 'الوصول', cout: 'المغادرة', stay: 'المدة', guests: 'النزلاء', rooms: 'الغرف', moved: 'تواريخك السابقة فاتت، فخليناها من بكرة بنفس عدد الليالي.',
      cont: 'كمّل بحثك', open: 'شوف الفندق', guide: 'دليل رحلتك', seen: 'فنادق فتحتها', went: function (x) { return x ? 'فتحت ' + x : 'فتحت موقع حجز'; }, rm: 'حذف من المفضلة', find: 'ابحث عن فندق', back: 'رجوع', more: 'عرض الكل', less: 'عرض أقل',
      ad: function (n) { return PL(n, 'adult'); }, kd: function (n) { return PL(n, 'child'); }, rm2: function (n) { return PL(n, 'room'); } },
    en: { fav: 'Favourites', favS: 'Hotels you saved. Kept on this device only.', favE: 'No favourite hotels yet.', favE2: 'Tap ♡ on any hotel and it will appear here so you can come back to it.',
      trips: 'My trips', tripsS: 'Your last search and the hotels you opened. Kept on this device only.', tripsE: 'No trips yet.', tripsE2: 'Search for a destination; any hotel you open will appear here.',
      sum: 'Your trip', last: 'Last search', cin: 'Check-in', cout: 'Check-out', stay: 'Stay', guests: 'Guests', rooms: 'Rooms', moved: 'Your earlier dates have passed, so we start from tomorrow for the same number of nights.',
      cont: 'Continue your search', open: 'See hotel', guide: 'Trip guide', seen: 'Hotels you opened', went: function (x) { return x ? 'Opened ' + x : 'Opened a booking site'; }, rm: 'Remove from favourites', find: 'Find a hotel', back: 'Back', more: 'Show all', less: 'Show less',
      ad: function (n) { return PL(n, 'adult'); }, kd: function (n) { return PL(n, 'child'); }, rm2: function (n) { return PL(n, 'room'); } }
  };
  function vx(k) { return VX[ar() ? 'ar' : 'en'][k]; }
  function escH(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var vEl = null, vKind = '', vPushed = false, vAll = false;
  function KP() { return window.NZKEEP || null; }
  function dLong(s) { return okIso(s) ? fmt(s, { weekday: 'short', day: 'numeric', month: 'long' }) : ''; }
  function row(k, v) { return '<div><dt>' + k + '</dt><dd>' + escH(v) + '</dd></div>'; }
  function viewBody(kind) {
    var K = KP(), html = '';
    if (kind === 'fav') {
      var fv = K ? K.favs() : [];
      if (!fv.length) return emptyHtml(IC.heart, vx('favE'), vx('favE2'));
      html += '<ul class="sgx-vl">' + fv.map(function (x) {
        return '<li class="sgx-vc"><i class="sgx-vi">' + IC.heart + '</i><span class="tx"><b>' + escH(ar() ? (x.ar || x.n) : x.n) + '</b><small>' + escH(ar() ? (x.cityAr || x.d) : x.d) + '</small></span>' +
          '<a class="sgx-vgo" href="' + escH(K.hotelUrl(x.n)) + '">' + vx('open') + '</a><button type="button" class="sgx-vrm" data-fav="' + escH(x.id) + '" aria-label="' + escH(vx('rm') + ': ' + (ar() ? (x.ar || x.n) : x.n)) + '">' + IC.x + '</button></li>';
      }).join('') + '</ul>';
      return html;
    }
    var l = K ? K.last() : null, hs = K ? K.history() : [];
    if (!l && !hs.length) return emptyHtml(IC.cal, vx('tripsE'), vx('tripsE2'));
    if (l) {
      var kids = l.k ? l.k.split(',') : [];
      html += '<section class="sgx-sumc" aria-labelledby="sgxSumH"><p class="sgx-gl" id="sgxSumH">' + vx('sum') + '</p><b class="sgx-sn">' + escH(ar() ? (l.name || l.n || l.d) : l.d) + '</b><small class="sgx-sl">' + vx('last') + '</small><dl>' +
        row(vx('cin'), dLong(l.ci)) + row(vx('cout'), dLong(l.co)) + row(vx('stay'), t('n')(l.nights)) +
        row(vx('guests'), vx('ad')(l.a) + (kids.length ? ' · ' + vx('kd')(kids.length) : '')) + row(vx('rooms'), vx('rm2')(l.r)) + '</dl>' +
        (l.kept ? '' : '<p class="sgx-moved">' + vx('moved') + '</p>') +
        '<a class="sgx-vbtn" href="' + escH(l.url) + '">' + vx('cont') + '</a></section>';
    }
    if (hs.length) {
      var list = vAll ? hs.slice(0, 60) : hs.slice(0, 6);
      html += '<h3 class="sgx-vh">' + vx('seen') + ' (' + hs.length + ')</h3><ul class="sgx-vl">' + list.map(function (h) {
        var when = h.ci && h.co ? fmt(h.ci, { day: 'numeric', month: 'short' }) + ' – ' + fmt(h.co, { day: 'numeric', month: 'short' }) : '';
        return '<li class="sgx-vc"><i class="sgx-vi">' + IC.cal + '</i><span class="tx"><b>' + escH(ar() ? (h.ar || h.n) : h.n) + '</b><small>' + escH((ar() ? (h.cityAr || h.d) : h.d) + (when ? ' · ' + when : '')) + '</small>' +
          (h.go ? '<em class="sgx-went">' + escH(vx('went')(h.site)) + '</em>' : '') + '<a class="sgx-gd" href="' + escH(guideUrl(h)) + '">' + vx('guide') + '</a></span><a class="sgx-vgo" href="' + escH(K.hotelUrl(h.n, h.ci, h.co, h.a, h.r)) + '">' + vx('open') + '</a></li>';
      }).join('') + '</ul>' + (hs.length > 6 ? '<button type="button" class="sgx-vmore" data-more>' + (vAll ? vx('less') : vx('more') + ' (' + Math.min(hs.length, 60) + ')') + '</button>' : '');
    }
    return html;
  }
  // «دليل رحلتك» لرحلة محفوظة: مدينة الفندق من بياناتنا (cn)، وللرحلات القديمة المدينة تنضاف بس إذا البحث كان عن مدينة مو عن الفندق نفسه.
  // بيانات الرحلة بعد # عشان ما توصل للخادم ولا للإحصاءات
  function guideUrl(h) {
    var q = new URLSearchParams({ h: h.n }), same = function (a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); };
    if (h.ar) q.set('ha', h.ar);
    var city = h.cn || (h.d && !same(h.d, h.n) ? h.d : '');
    if (city) q.set('c', city);
    if (h.cityAr && !same(h.cityAr, h.ar) && !same(h.cityAr, h.n)) q.set('cr', h.cityAr);
    if (h.ci && h.co) { q.set('ci', h.ci); q.set('co', h.co); }
    if (h.a) q.set('ad', String(h.a));
    if (h.r) q.set('rm', String(h.r));
    if (h.k) q.set('ka', h.k);
    return '/guide.html#' + q.toString();
  }
  function emptyHtml(icon, a, b) {
    return '<div class="sgx-ve"><i class="sgx-vi big">' + icon + '</i><b>' + a + '</b><p>' + b + '</p><a class="sgx-vbtn" href="/" data-find>' + vx('find') + '</a></div>';
  }
  function paintView() {
    if (!vEl || !vKind) return;
    vEl.setAttribute('aria-label', vx(vKind));
    vEl.innerHTML = '<div class="sgx-vtop"><button type="button" class="sgx-vback" aria-label="' + vx('back') + '">' + IC.chev + '</button><div><h2 id="sgxVH" tabindex="-1">' + vx(vKind) + '</h2><p>' + vx(vKind + 'S') + '</p></div></div>' +
      '<div class="sgx-vb">' + viewBody(vKind) + '</div>';
    vEl.querySelector('.sgx-vback').onclick = function () { closeView(); };
    [].forEach.call(vEl.querySelectorAll('[data-fav]'), function (b) {
      b.onclick = function () { var K = KP(); if (!K) return; var id = b.getAttribute('data-fav'), f = K.favs().filter(function (x) { return x.id === id; })[0]; if (f) K.toggleFav({ city: f.city, d: f.d, n: f.n }); buzz(); paintView(); var h = $('sgxVH'); if (h) h.focus({ preventScroll: true }); };
    });
    var mo = vEl.querySelector('[data-more]'); if (mo) mo.onclick = function () { vAll = !vAll; paintView(); };
    var fd = vEl.querySelector('[data-find]');
    // الرئيسية الجديدة: «ابحث» من الصفحة الفاضية يفتح صفحة البحث مكان المفضلة/رحلاتي (بدل ما نرجع ثم نتنقل)
    if (fd && $('sform')) fd.onclick = function (e) { e.preventDefault(); vPushed = false; location.replace('#search'); setTimeout(function () { var d = $('dest'); if (d) d.focus({ preventScroll: true }); }, 120); };
    else if (fd && $('eform')) fd.onclick = function (e) { e.preventDefault(); closeView(); setTimeout(function () { var f = $('eform'); if (f && !f.classList.contains('on')) $('editBtn').click(); window.scrollTo(0, 0); }, 60); };
  }
  function setInert(on) {
    [].forEach.call(D.body.children, function (el) {
      if (el === vEl || el.id === 'sgxNav' || el.classList.contains('sgx-panel') || el.classList.contains('sgx-scrim') || el.tagName === 'SCRIPT') return;
      if (on) { if (!el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.setAttribute('data-sgxi', ''); } }
      else if (el.hasAttribute('data-sgxi')) { el.removeAttribute('inert'); el.removeAttribute('data-sgxi'); }
    });
  }
  // B-17: بعد ما تنقفل المفضلة أو رحلاتي (Escape أو رجوع أو زر الرجوع) يرجع التركيز للي فتحها، مو لأول الصفحة.
  // شريط التنقل ينرسم من جديد، فنحفظ اسم الزر (data-n) بدل العنصر نفسه
  var vFrom = null;
  function showView(kind) {
    var ae = D.activeElement, nv = ae && ae.closest ? ae.closest('#sgxNav a[data-n]') : null;
    if (nv) vFrom = nv.getAttribute('data-n'); else if (!vKind) vFrom = ae && ae !== D.body && ae !== H ? ae : null;
    if (!vEl) { vEl = D.createElement('section'); vEl.className = 'sgx-view'; vEl.id = 'sgxView'; vEl.hidden = true; D.body.appendChild(vEl); }
    var was = !vEl.hidden;
    vKind = kind; vAll = false; paintView();
    if (!was) { lockY = window.scrollY || 0; vEl.hidden = false; void vEl.offsetWidth; vEl.classList.add('on'); D.body.classList.add('sgx-vopen'); setInert(true); }
    vEl.scrollTop = 0; navPaint();
    var h = $('sgxVH'); if (h) h.focus({ preventScroll: true });
  }
  function hideView() {
    if (!vEl || vEl.hidden) return;
    vKind = ''; vEl.classList.remove('on'); vEl.hidden = true; D.body.classList.remove('sgx-vopen'); setInert(false); navPaint();
    window.scrollTo(0, lockY);
    var f = vFrom; vFrom = null;
    var el = typeof f === 'string' ? D.querySelector('#sgxNav a[data-n="' + f + '"]') : f;
    if (el && el.isConnected && el.getClientRects().length) { try { el.focus({ preventScroll: true }); } catch (e) {} }
  }
  // كل صفحة لها عنوان في الرابط (#fav أو #trips) عشان زر الرجوع يرجّعك للصفحة اللي قبلها
  function openView(kind) {
    if (location.hash === '#' + kind) { showView(kind); return; }
    var inView = !!vKind;
    try { if (inView) history.replaceState(history.state, '', '#' + kind); else { history.pushState(Object.assign({}, history.state, { sgxV: kind }), '', '#' + kind); vPushed = true; } } catch (e) { location.hash = kind; return; }
    showView(kind);
  }
  function closeView() {
    if (!vKind) return;
    if (vPushed) { vPushed = false; try { history.back(); return; } catch (e) {} }
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
    hideView();
  }
  function routeView() {
    var k = location.hash.replace('#', '');
    if (k === 'fav' || k === 'trips') showView(k); else { vPushed = false; hideView(); }
  }

  // ---------- الرئيسية الجديدة (5 ديسمبر، اعتماد المالك): أول شاشة «باقتك لهذا الموسم»، وشريط الحجز في صفحة «بحث» ----------
  // صفحات (5 ديسمبر مساءً، طلب المالك): الرئيسية شاشة وحدة، وكل زر يفتح صفحته. الصفحة نفسها بعدة أوضاع حسب الرابط:
  // بدون رابط = الرئيسية (باقتك لهذا الموسم بس)، #search = البحث (والروابط القديمة #sform)، #more = «المزيد»،
  // واسم أي قسم (#luxury #destinations #deals #types #extras #business #how) = صفحة القسم بنفس محتواه ووظائفه
  var PAGES = ['more', 'luxury', 'destinations', 'deals', 'types', 'extras', 'business', 'how'];
  var SECS = [['luxury', 'gem'], ['destinations', 'globe'], ['deals', 'tag'], ['types', 'bed'], ['extras', 'plane'], ['business', 'brief'], ['how', 'help']];
  var curPg = null, prevPg = null, moreSec = null;
  function pageOf(h) { var k = String(h || '').replace(/^#/, ''); if (PAGES.indexOf(k) < 0) return ''; return k === 'more' || $(k) ? k : ''; }
  function secTitle(id) { var el = $(id); if (!el) return ''; var h = id === 'business' ? $('bzH') : el.querySelector('h2'); return h ? h.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function moreEl() {
    if (moreSec) return moreSec;
    var main = $('main'); if (!main) return null;
    moreSec = D.createElement('section'); moreSec.id = 'more'; moreSec.className = 'nz-more'; moreSec.setAttribute('aria-labelledby', 'nzMoreH');
    moreSec.innerHTML = '<div class="wrap"><h2 id="nzMoreH" tabindex="-1"></h2><nav class="nz-ml" id="nzMoreL"></nav></div>';
    var sn = $('season'); if (sn && sn.parentNode === main) main.insertBefore(moreSec, sn.nextSibling); else main.appendChild(moreSec);
    paintMore();
    return moreSec;
  }
  function paintMore() {
    if (!moreSec) return;
    $('nzMoreH').textContent = t('pgMore');
    var l = $('nzMoreL'); l.setAttribute('aria-label', t('pgMoreL'));
    l.innerHTML = SECS.filter(function (x) { return $(x[0]); }).map(function (x) { return '<a class="nz-mi" href="#' + x[0] + '"><span class="ic">' + IC[x[1]] + '</span><b></b>' + IC.chev + '</a>'; }).join('');
    [].forEach.call(l.querySelectorAll('a'), function (a) { a.querySelector('b').textContent = secTitle(a.getAttribute('href').slice(1)); });
  }
  function paintBack(a) { a.querySelector('span').textContent = t('pgMore'); a.setAttribute('aria-label', t('pgBack')); }
  // «‹ المزيد» أول صفحة القسم: لو جينا من «المزيد» نرجع خطوة (مثل زر الرجوع)، وإلا نفتح «المزيد»
  function backLink(sec) {
    var w = sec.querySelector('.wrap') || sec, a = sec.querySelector('.nz-pgb');
    if (!a) { a = D.createElement('a'); a.className = 'nz-pgb'; a.href = '#more'; a.innerHTML = IC.chev + '<span></span>'; a.addEventListener('click', function (e) { if (prevPg === 'more') { e.preventDefault(); history.back(); } }); }
    if (w.firstChild !== a) w.insertBefore(a, w.firstChild);
    paintBack(a);
  }
  function hdrPaint(now) {
    [].forEach.call(D.querySelectorAll('header nav a[href^="#"]'), function (a) { if (a.getAttribute('href').slice(1) === now) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  function homeMode() {
    if (!D.body.classList.contains('sgx-home')) return;
    var h = location.hash, s = h === '#search' || h === '#sform', pg = s ? '' : pageOf(h), now = s ? 'search' : (pg || 'home');
    D.body.classList.toggle('sgx-sv', s);
    D.body.classList.toggle('nz-pg', !!pg);
    var on = pg ? (pg === 'more' ? moreEl() : $(pg)) : null;
    [].forEach.call(D.querySelectorAll('#main > .nz-on'), function (e) { if (e !== on) e.classList.remove('nz-on'); });
    if (on) {
      on.classList.add('nz-on');
      // القسم يظهر فوراً كصفحة: بدون حركة الدخول (translateY) اللي تحرّك الصفحة
      if (on.classList.contains('nz-rv') && !on.classList.contains('nz-in')) { on.style.transition = 'none'; on.classList.add('nz-in'); void on.offsetHeight; on.style.transition = ''; }
      if (pg !== 'more') backLink(on);
      // صفحة الشركات: الطلب مفتوح من البداية
      if (pg === 'business' && on.classList.contains('nz-folded') && !on.classList.contains('open')) { on.classList.add('open'); var fb = on.querySelector('.nz-fold'); if (fb) fb.setAttribute('aria-expanded', 'true'); }
    }
    if (navEl) navPaint();
    hdrPaint(now);
    if (curPg !== now) {
      if (curPg !== null) {
        window.scrollTo(0, 0);
        var x = s ? $('dest') : (on ? (pg === 'more' ? $('nzMoreH') : (pg === 'business' ? $('bzH') : on.querySelector('h2'))) : null);
        if (x && !s && !x.hasAttribute('tabindex')) x.setAttribute('tabindex', '-1');
        if (x && !(s && 'ontouchstart' in window)) setTimeout(function () { x.focus({ preventScroll: true }); }, 60);
      } else if (pg) {
        // فتح الصفحة من رابط مباشر: نبدأ من فوق (المتصفح يكون نزل لمكان القسم القديم)
        window.scrollTo(0, 0); setTimeout(function () { if (pageOf(location.hash)) window.scrollTo(0, 0); }, 0);
      }
      prevPg = curPg; curPg = now;
    }
  }
  // ---------- شريط التنقل السفلي (جوال وتابلت): الرئيسية، بحث، المفضلة، رحلاتي ----------
  var navEl = null, navHome = false;
  function navPaint() {
    if (!navEl) return;
    var n = t('nav'), cur = vKind || (navHome ? (D.body.classList.contains('sgx-sv') ? 'search' : (D.body.classList.contains('nz-pg') ? 'more' : 'home')) : 'search');
    navEl.setAttribute('aria-label', t('navL'));
    var item = function (k, href, ic, label) { return '<a href="' + href + '" data-n="' + k + '"' + (cur === k ? ' aria-current="page"' : '') + '>' + ic + '<span>' + label + '</span></a>'; };
    navEl.innerHTML = item('home', '/', IC.home, n[0]) + item('search', navHome ? '#search' : '#top', IC.search, n[1]) + item('fav', '#fav', IC.heart, n[2]) + item('trips', '#trips', IC.bag, n[3]) + item('more', navHome ? '#more' : '/#more', IC.grid, n[4]);
  }
  function bottomNav(home) {
    navHome = home;
    navEl = D.createElement('nav'); navEl.className = 'sgx-bnav'; navEl.id = 'sgxNav';
    navPaint(); D.body.appendChild(navEl); D.body.classList.add('sgx-hasnav');
    // طول الشريط السفلي: صورة الرئيسية تنتهي فوقه بالضبط
    var nh = function () { H.style.setProperty('--nz-navh', Math.round(navEl.getBoundingClientRect().height) + 'px'); }; nh(); window.addEventListener('resize', nh);
    // ونقيسه من جديد كل ما تغيّر طوله هو: الخط يوصل بعد ما انرسم الشريط (كلمة تنقسم سطرين وبعدين ترجع سطر واحد)، أو تتغيّر اللغة.
    // قبل كان القياس الأول يبقى، فتبقى مسافة زايدة تحت محتوى الرئيسية على الشاشات الضيقة
    if (window.ResizeObserver) new ResizeObserver(nh).observe(navEl);
    var lb = $('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(function () { navPaint(); if (vKind) paintView(); }, 0); });
    // لوحة الفندق في النتائج صارت صفحة كاملة: نخفي الشريط وهي مفتوحة
    var sh = $('sh'); if (sh && 'MutationObserver' in window) new MutationObserver(function () { D.body.classList.toggle('sgx-sheet', !sh.hidden); }).observe(sh, { attributes: true, attributeFilter: ['hidden'] });
    navEl.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return; var k = a.getAttribute('data-n'); buzz();
      if (k === 'fav' || k === 'trips') { e.preventDefault(); openView(k); return; }
      if (vKind) { if ((k === 'home' || k === 'more') && !home) return; e.preventDefault(); closeView(); setTimeout(function () { go(k); }, 80); return; }
      if ((k === 'home' || k === 'more') && !home) return;
      e.preventDefault(); go(k);
    });
    function go(k) {
      if (k === 'home') {
        if (!home) { location.href = '/'; return; }
        // من صفحة البحث نرجع للرئيسية (بدون #search)
        if (D.body.classList.contains('sgx-sv') || D.body.classList.contains('nz-pg')) { history.pushState(null, '', location.pathname + location.search); homeMode(); }
        window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); return;
      }
      if (k === 'more') { if (location.hash !== '#more') location.hash = 'more'; else { homeMode(); window.scrollTo(0, 0); } return; }
      if (k === 'search') {
        // الرئيسية الجديدة: شريط الحجز في صفحته (#search)، ونركّز على خانة الوجهة
        if (home) { if (location.hash !== '#search') location.hash = 'search'; else homeMode(); window.scrollTo(0, 0); setTimeout(function () { var d = $('dest'); if (d) d.focus({ preventScroll: true }); }, 350); }
        else { var f = $('eform'); if (f && !f.classList.contains('on')) $('editBtn').click(); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); setTimeout(function () { var x = $('e_dest'); if (x) x.focus({ preventScroll: true }); }, 350); }
      }
    }
    window.addEventListener('hashchange', routeView);
    window.addEventListener('popstate', function () { setTimeout(routeView, 0); });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && vKind && (!panel || panel.hidden)) closeView(); });
    window.addEventListener('pageshow', function () { if (vKind) paintView(); });
    routeView();
  }
  // التركيز بالكيبورد داخل صف يتمرّر جانبياً (المناطق، الفلاتر، الشرائح): نخلي العنصر يبان كامل.
  // كروم ما يمرّر صفوف اليمين لليسار كفاية مع Tab، فيظل الزر مقصوص عند الطرف
  D.addEventListener('focusin', function (e) {
    var t = e.target; if (!t || !t.matches) return;
    try { if (!t.matches(':focus-visible')) return; } catch (x) {}
    for (var p = t.parentElement; p && p !== D.body; p = p.parentElement) {
      var cs = getComputedStyle(p);
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) {
        var r = t.getBoundingClientRect(), pr = p.getBoundingClientRect(), dx = 0;
        if (r.left < pr.left) dx = r.left - pr.left - 8; else if (r.right > pr.right) dx = r.right - pr.right + 8;
        if (dx) p.scrollBy({ left: dx, behavior: 'auto' });
        return;
      }
    }
  }, true);
  // v2 (المرحلة 2): سطر «مقارنة مواقع حجز الفنادق» المخفي فوق «اختر حجزك» انشال: الوعد صار العنوان الظاهر في الرئيسية (D4 F1).
  // صفحة «بحث» (#search) صارت لوحة «ابحث عن فندق»: زر الإغلاق يرجع خطوة لو جينا من الرئيسية، وإلا يفتح الرئيسية
  function svClose() {
    var x = $('svClose'); if (!x) return;
    x.addEventListener('click', function (e) {
      e.preventDefault(); buzz();
      if (prevPg === 'home' && curPg === 'search') { history.back(); return; }
      try { history.pushState(null, '', location.pathname + location.search); } catch (er) { location.hash = ''; return; }
      homeMode(); window.scrollTo(0, 0);
    });
  }
  // ملاحظة الفلاتر في النتائج: وش يغيّر كل فلتر فعلاً (renderHotels يصفّي بالنجوم والميزانية والنوع فقط)
  function filterNote() {
    var p = $('fpanel'); if (!p) return;
    var n = $('sgxFN'); if (!n) { n = D.createElement('p'); n.id = 'sgxFN'; n.className = 'sgx-fnote'; var h = p.querySelector('h2'); h.parentNode.insertBefore(n, h.nextSibling); }
    // v2 (المرحلة 3): صفحة النتائج تكتب الملاحظة بنفسها (بعلامة ↗ وعلامات اللغة)، فهذا احتياط فقط
    if (n.getAttribute('data-own')) return;
    n.textContent = ar() ? 'الفئة والنجوم ونوع الإقامة تصفّي الفنادق المختارة هنا. النجوم ونوع الإقامة تنتقل أيضاً إلى Hotels.com و Expedia، وفي Booking.com و Agoda تختارها داخل الموقع.'
      : 'Class, stars and stay type narrow the hand-picked hotels here. Stars and stay type also carry over to Hotels.com and Expedia; on Booking.com and Agoda you choose them on the site.';
  }
  // ---------- الوضع الداكن والفاتح ----------
  // الافتراضي يتبع إعداد جهاز الزائر؛ لما يضغط الزر نحفظ اختياره (nuzul_theme)
  function theme() {
    var btn = $('themeBtn'), meta = D.querySelector('meta[name="theme-color"]');
    var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    function saved() { try { var v = localStorage.getItem('nuzul_theme'); return v === 'dark' || v === 'light' ? v : ''; } catch (e) { return ''; } }
    function apply(t) {
      H.setAttribute('data-theme', t);
      if (meta) meta.setAttribute('content', t === 'dark' ? '#070F1F' : '#0B1F3A');
      if (btn) { btn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false'); btn.setAttribute('aria-label', ar() ? 'الوضع الداكن' : 'Dark mode'); btn.title = btn.getAttribute('aria-label'); }
    }
    apply(saved() || (mq && mq.matches ? 'dark' : 'light'));
    if (mq) { var on = function () { if (!saved()) apply(mq.matches ? 'dark' : 'light'); }; if (mq.addEventListener) mq.addEventListener('change', on); else if (mq.addListener) mq.addListener(on); }
    if (btn) btn.addEventListener('click', function () {
      var t = H.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('nuzul_theme', t); } catch (e) {}
      apply(t); buzz();
    });
    var lb = $('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(function () { apply(H.getAttribute('data-theme') || 'light'); }, 0); });
  }
  // ---------- مجموعة فاخرة (الرئيسية) ----------
  function luxury() {
    var rail = $('lxRail'); if (!rail) return;
    function paint() {
      var a = ar();
      $('lxH').textContent = a ? 'مجموعة فاخرة' : 'Luxury collection';
      $('lxSub').textContent = a ? 'فنادق فخمة مختارة. اضغط على الفندق عشان تشوفه لتواريخك على مواقع الحجز.' : 'Hand-picked luxury hotels. Tap a hotel to see it for your dates on the booking sites.';
      $('lxCredH').textContent = a ? 'حقوق الصور' : 'Photo credits';
      $('lxCred').textContent = a ? 'الصور من ويكيميديا كومنز، بحقوق أصحابها:' : 'Photos from Wikimedia Commons, credited to their authors:';
      rail.setAttribute('aria-label', $('lxH').textContent);
      [].forEach.call(rail.querySelectorAll('.lx'), function (x) {
        x.querySelector('b').textContent = a ? x.getAttribute('data-ar') : x.getAttribute('data-en');
        var sm = x.querySelector('small'), st = sm.querySelector('i');
        sm.textContent = ''; sm.appendChild(st); sm.appendChild(D.createTextNode(' ' + (a ? x.getAttribute('data-city-ar') : x.getAttribute('data-city-en'))));
      });
    }
    // يكمل الرابط بتواريخ ونزلاء البحث الحالي إذا الزائر اختارها
    rail.addEventListener('click', function (e) {
      var x = e.target.closest('.lx'); if (!x) return;
      var g = $('go'), href = g && g.getAttribute('href');
      // ما كتب الزائر وجهة بعد: نبني الرابط من تواريخه ونزلائه مباشرة (دوال الصفحة الرئيسية)
      if (!href || href === '#') { if (typeof resultsUrl !== 'function' || typeof currentOpts !== 'function') return; try { href = resultsUrl(x.getAttribute('data-en'), currentOpts()); } catch (e3) { return; } }
      try { var u = new URL(href, location.href), p = new URLSearchParams(u.search); p.set('d', x.getAttribute('data-en')); p.delete('n'); p.delete('t');
        // v2 (المرحلة 3، D4 F2): بدون تواريخ ما اختارها الزائر؛ صفحة النتائج تعرض «تواريخ مقترحة»
        var S = window.NZSGX; if (S && S.chosen && !S.chosen()) { p.delete('ci'); p.delete('co'); }
        x.href = '/results.html?' + p.toString(); } catch (e2) {}
    });
    rail.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return;
      var c = [].slice.call(rail.querySelectorAll('.lx')), i = c.indexOf(D.activeElement); if (i < 0) return;
      e.preventDefault(); var n = c[Math.max(0, Math.min(c.length - 1, i + (ar() ? -k : k)))]; n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    });
    if (!ar()) paint();
    var lb = $('langBtn'); if (lb) lb.addEventListener('click', function () { setTimeout(paint, 0); });
    window.addEventListener('hashchange', function () { setTimeout(paint, 0); });
  }
  // خلفية التطبيق (تجربة 5 ديسمبر): الصورة تمر كاملة مع نزول الصفحة. المتصفح اللي يعرف الحركة المربوطة بالتمرير يسويها من CSS؛
  // غيره (فايرفوكس، وسفاري قبل 26) نعطيه نسبة النزول من 0 لين 1، وإذا طالب «تقليل الحركة» تبقى ثابتة
  function pan() {
    if (getComputedStyle(H).getPropertyValue('--nz-appbg').trim() !== '1' || reduced()) return;
    if (window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()')) return;
    H.classList.add('nz-panjs');
    var raf = 0, vhMax = 0, upd = function () {
      // نفس قاعدة CSS: الصورة تمر كاملة خلال أول أربع شاشات من النزول، مهما طالت الصفحة (ما تقفز لما يكبر المحتوى)
      raf = 0; vhMax = Math.max(vhMax, window.innerHeight); var p = Math.min(1, Math.max(0, window.scrollY / (4 * vhMax)));
      H.style.setProperty('--nz-pan', p.toFixed(4));
    }, q = function () { if (!raf) raf = requestAnimationFrame(upd); };
    window.addEventListener('scroll', q, { passive: true }); window.addEventListener('resize', q); window.addEventListener('load', q);
    if (window.ResizeObserver) new ResizeObserver(q).observe(D.body);
    upd();
  }
  // التدرّج الذهبي للأيقونات الزجاجية: يتعرّف مرة وحدة في الصفحة (غامق للفاتح، وفاتح للداكن واللوح الكحلي)
  function gold() {
    if ($('nzGold')) return;
    D.body.insertAdjacentHTML('beforeend', '<svg id="nzGold" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden"><defs>' +
      '<linearGradient id="nzGoldD" gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22"><stop offset="0" stop-color="#7A5B22"/><stop offset=".55" stop-color="#7A5B22"/><stop offset="1" stop-color="#7A5B22"/></linearGradient>' +
      '<linearGradient id="nzGoldL" gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22"><stop offset="0" stop-color="#F1DFB4"/><stop offset=".5" stop-color="#D6B172"/><stop offset="1" stop-color="#D6B172"/></linearGradient>' +
      '</defs></svg>');
  }
  function start() {
    H.classList.add('sgx');
    theme(); luxury(); pan(); gold();
    if (D.body.classList.contains('sgx-home')) {
      homeMode(); window.addEventListener('hashchange', homeMode);
      // فتح صفحة قسم من رابط مباشر: المتصفح ينزل لمكان القسم بعد التحميل، فنرجع لأول الصفحة
      window.addEventListener('load', function () { homeMode(); if (pageOf(location.hash)) { window.scrollTo(0, 0); requestAnimationFrame(function () { window.scrollTo(0, 0); }); } });
      // تغيير اللغة: أسماء الأقسام في «المزيد» وزر الرجوع (بعد ما تتحدث عناوين الأقسام نفسها)
      new MutationObserver(function () { setTimeout(function () { paintMore(); [].forEach.call(D.querySelectorAll('.nz-pgb'), paintBack); }, 0); }).observe(H, { attributes: true, attributeFilter: ['lang'] });
    }
    if (D.body.classList.contains('sgx-home')) {
      var sc = function () { D.body.classList.toggle('sgx-scrolled', window.scrollY > 24); };
      sc(); window.addEventListener('scroll', sc, { passive: true });
    }
    if ($('sform')) {
      var HF = Form({ id: 'sgxH', cin: 'cin', cout: 'cout', ad: 'adults', kd: 'kids', rm: 'rooms', agesF: 'agesF', ages: 'ages', go: 'go', dest: 'dest', wrap: '.f' });
      // v2 (المرحلة 2): واجهة صغيرة للرئيسية (اختصارات الوجهات واقتراحات «بحثت مؤخراً»): هل اختار الزائر تواريخ؟ اسأله عنها، أو اكتبها
      if (HF) window.NZSGX = { picked: HF.picked, chosen: HF.chosen, askDates: HF.ask, setDates: HF.setDates, setGuests: HF.setGuests };
      svClose();
      bottomNav(true);
      // #deals صار صفحة بنفسه (homeMode)، فما يحتاج نزول له
    } else if ($('eform')) {
      Form({ id: 'sgxR', cin: 'e_cin', cout: 'e_cout', ad: 'e_ad', kd: 'e_kd', rm: 'e_rm', agesF: 'e_agesF', ages: 'e_ages', go: 'e_go', wrap: 'div', pickedByDefault: true,
        onOpen: function (cb) { var b = $('editBtn'); if (b) b.addEventListener('click', function () { setTimeout(cb, 0); }); } });
      bottomNav(false);
      filterNote();
      var lb1 = $('langBtn'); if (lb1) lb1.addEventListener('click', function () { setTimeout(filterNote, 0); });
    }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
