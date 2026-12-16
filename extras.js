// خدمات السفر الإضافية — كل خدمة فيها أكثر من شريك يختار منها الزبون (روابط عمولة عبر Travelpayouts)
// لإضافة شريك جديد: أضف {n:'الاسم', url:'الرابط'} داخل providers للخدمة. الخدمة اللي ما فيها رابط تنخفي تلقائياً.
(function () {
  var SERVICES = [
    { ic: '📶',
      ar: ['إنترنت السفر eSIM', 'شريحة إلكترونية تفعّلها من جوالك قبل السفر — قارن الباقات واختر الأنسب'],
      en: ['Travel eSIM', 'Activate data from your phone before you fly — compare plans and pick the best'],
      providers: [
        { n: 'Airalo', url: 'https://airalo.tpo.lu/ipwwjzCN' },
        { n: 'Yesim', url: 'https://yesim.tpo.lu/zGb65qP4' },
        { n: 'Saily', url: 'https://saily.tpo.lu/KOJQ1qmO' },
        { n: 'GigSky', url: 'https://gigsky.tpo.lu/XJcm2ebC' },
        { n: 'Drimsim', url: 'https://drimsim.tpo.lu/3p25Qoc8' }
      ] },
    { ic: '✈️',
      ar: ['تذاكر طيران', 'ابحث في رحلات شركات طيران كثيرة وقارن بنفسك'],
      en: ['Flights', 'Search flights from many airlines and compare for yourself'],
      providers: [
        { n: 'Aviasales', url: 'https://aviasales.tpo.lu/qldOmSxJ' },
        { n: 'Kiwi.com', url: 'https://kiwi.tpo.lu/z1KeWgmJ' }
      ] },
    { ic: '🚗',
      ar: ['استئجار سيارة', 'سيارات من شركات عالمية ومحلية'],
      en: ['Car rental', 'Cars from global and local companies'],
      providers: [
        { n: 'Localrent', url: 'https://localrent.tpo.lu/nxiaq0E0' },
        { n: 'GetRentacar', url: 'https://getrentacar.tpo.lu/lg7qWRKI' },
        { n: 'EconomyBookings', url: 'https://economybookings.tpo.lu/0LAS5TSm' },
        { n: 'QEEQ', url: 'https://qeeq.tpo.lu/52DY5AOf' },
        { n: 'Auto Europe', url: 'https://autoeurope.tpo.lu/Tl4Y6Xo0' }
      ] },
    { ic: '🚕',
      ar: ['توصيل من وإلى المطار', 'احجز مسبقاً سائقاً يستقبلك في المطار'],
      en: ['Airport transfers', 'Book a driver to meet you at arrivals in advance'],
      providers: [
        // Kiwitaxi موقوف: ما يفتح من شبكات الإمارات (21 نوفمبر 2026)
        { n: 'Welcome Pickups', url: 'https://tpo.lu/INazVDYP' },
        { n: 'GetTransfer', url: 'https://gettransfer.tpo.lu/x2gSPYWf' },
        { n: 'Intui', url: 'https://intui.tpo.lu/J43XmHXR' }
      ] },
    { ic: '🎟️',
      ar: ['جولات وأنشطة', 'تذاكر المعالم والرحلات والأنشطة في وجهتك'],
      en: ['Tours & activities', 'Tickets for attractions, tours and things to do'],
      providers: [
        { n: 'Klook', url: 'https://klook.tpo.lu/9yFIOwPa' },
        { n: 'Tiqets', url: 'https://tiqets.tpo.lu/rOfGWDsD' },
        { n: 'KKday', url: 'https://kkday.tpo.lu/TQF92kzG' },
        { n: 'WeGoTrip', url: 'https://wegotrip.tpo.lu/1xpPovEh' },
        { n: 'Go City', url: 'https://gocity.tpo.lu/515nbDEc' }
      ] },
    { ic: '🛵',
      ar: ['تأجير دراجات وسكوتر', 'دراجات نارية وسكوتر وهوائية للتنقل بحرية في وجهتك'],
      en: ['Bike & scooter rental', 'Motorbikes, scooters and bicycles to get around freely'],
      providers: [
        { n: 'BikesBooking', url: 'https://bikesbooking.tpo.lu/YHIhPQvc' }
      ] },
    { ic: '⏱️',
      ar: ['تعويض تأخير الرحلات', 'رحلتك تأخرت أو انلغت؟ اعرف إذا تستحق تعويضاً'],
      en: ['Flight delay compensation', 'Delayed or cancelled flight? Check if you can claim compensation'],
      providers: [
        // Compensair: خدمة المطالبة بتعويض تأخير الرحلات، رجعت 26 نوفمبر 2026 بعد المراجعة.
        { n: 'Compensair', url: 'https://compensair.tpo.lu/ySvtSQfg' }
        // AirHelp Plus يظل موقوف: رابطه لاشتراك Plus وفيه تغطية تشبه التأمين، لين نتأكد من تفاصيله.
        // { n: 'AirHelp Plus', url: 'https://airhelp.tpo.lu/sHXEVjZs' }
      ] },
    { ic: '🧳',
      ar: ['تخزين الأمتعة', 'خزّن شنطك في مدينتك قبل تسجيل الدخول أو بعد الخروج من الفندق'],
      en: ['Luggage storage', 'Store your bags before check-in or after check-out'],
      providers: [
        { n: 'Radical Storage', url: 'https://radicalstorage.tpo.lu/HcfMPtFT' },
        { n: 'Bounce', url: 'https://go.bounce.com/NUZUL174118629204709' }
      ] }
  ];
  var TXT = {
    ar: { h: 'كل ما تحتاجه لرحلتك', sub: 'اضغط على الخدمة وقارن بين الخيارات، ونُزُل لا يتقاضى منك أي رسوم', many: 'قارن بين الخيارات:' },
    en: { h: 'Everything for your trip', sub: 'Tap a service and compare the options. NUZUL does not charge you any fees', many: 'Compare options:' }
  };

  var css = document.createElement('style');
  css.textContent =
    '.extras{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}' +
    '@media(max-width:860px){.extras{grid-template-columns:repeat(2,1fr)}}' +
    '.xt{display:flex;align-items:center;gap:10px;background:var(--nz-surface);border:1.5px solid var(--nz-divider);border-radius:14px;padding:12px;font:inherit;font-weight:700;font-size:var(--nz-fs-body-m);color:var(--nz-text-heading);cursor:pointer;text-align:start;min-height:56px;transition:border-color var(--nz-dur-m),background var(--nz-dur-m)}' +
    '.xt .ic{font-size:24px;flex:0 0 auto}' +
    '.xt:hover{border-color:var(--nz-p-sand)}' +
    '.xt.on{border-color:var(--nz-p-navy);background:var(--nz-p-navy);color:var(--nz-p-white)}' +
    '.extra{grid-column:1/-1;background:var(--nz-surface);border:1.5px solid var(--nz-p-navy);border-radius:var(--nz-radius-card);padding:16px;display:flex;flex-direction:column;gap:6px}' +
    '.extra b{color:var(--nz-text-heading);font-size:var(--nz-fs-title-m)}' +
    '.extra span{color:var(--nz-text-secondary);font-size:var(--nz-fs-body-m)}' +
    '.extra small{color:var(--nz-text-secondary);font-size:var(--nz-fs-label-m);margin-top:4px}' +
    '.extra .pv{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}' +
    '.extra .pv a{flex:1 1 150px;white-space:nowrap;text-align:center;padding:11px 10px;border-radius:10px;background:var(--nz-p-navy2);color:var(--nz-p-white);font-weight:700;font-size:var(--nz-fs-body-m);text-decoration:none;transition:opacity var(--nz-dur-m)}' +
    '.extra .pv a:hover{opacity:.88}';
  document.head.appendChild(css);

  var sec = document.createElement('section');
  sec.id = 'extras';
  sec.innerHTML = '<div class="wrap"><h2 id="exH"></h2><p class="sub" id="exSub"></p><div class="extras" id="exGrid"></div></div>';
  var how = document.getElementById('how');
  how.parentNode.insertBefore(sec, how);

  function curLang() {
    return document.documentElement.lang === 'en' ? 'en' : 'ar';
  }

  var open = -1; // رقم الخدمة المفتوحة (-1 = ولا وحدة)
  function render() {
    var l = curLang();
    document.getElementById('exH').textContent = TXT[l].h;
    document.getElementById('exSub').textContent = TXT[l].sub;
    var g = document.getElementById('exGrid');
    g.innerHTML = '';
    var list = SERVICES.filter(function (s) { return s.providers.some(function (p) { return p.url; }); });
    var cols = window.innerWidth <= 860 ? 2 : 4;
    list.forEach(function (s, i) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'xt' + (i === open ? ' on' : '');
      t.setAttribute('aria-expanded', String(i === open));
      t.innerHTML = '<span class="ic">' + s.ic + '</span><span>' + s[l][0] + '</span>';
      t.addEventListener('click', function () { open = (open === i ? -1 : i); render(); });
      g.appendChild(t);
      // بطاقة التفاصيل تنحط بعد آخر مربع في نفس الصف
      var rowEnd = Math.min(list.length - 1, Math.floor(i / cols) * cols + cols - 1);
      if (open >= 0 && i === rowEnd && Math.floor(open / cols) === Math.floor(i / cols)) {
        var sv = list[open];
        var ps = sv.providers.filter(function (p) { return p.url; });
        var card = document.createElement('div');
        card.className = 'extra';
        var html = '<b>' + sv.ic + ' ' + sv[l][0] + '</b><span>' + sv[l][1] + '</span>';
        if (ps.length > 1) html += '<small>' + TXT[l].many + '</small>';
        html += '<div class="pv">' + ps.map(function (p) {
          return '<a href="' + p.url + '" target="_blank" rel="noopener sponsored">' + p.n + (l === 'ar' ? ' ←' : ' →') + '</a>';
        }).join('') + '</div>';
        card.innerHTML = html;
        g.appendChild(card);
      }
    });
  }

  render();
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
