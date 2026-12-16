// نُزُل — اختبارات تصميم Signature (لوحات التواريخ والنزلاء، أعمار الأطفال، بطاقات مواقع الحجز، الشريط السفلي)
// انحدار للملاحظات المكتشفة في مراجعة 2 ديسمبر 2026: اختصارات مقطوعة، أعمار بدون أسماء، رسالة عمر غير واضحة،
// فلاتر توحي أنها تنتقل لكل المواقع، الشريط السفلي فوق اللوحات، زر الرجوع، ومنطق الغرف والبالغين.
// التشغيل: BASE=http://localhost:8765 node tests/signature.js
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const B = process.env.BASE || 'http://localhost:8765';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = []; const ok = (n, c, x) => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

(async () => {
  const b = await p.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = async (w, h, lang) => {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); pg._errs = [];
    pg.on('pageerror', e => pg._errs.push(e.message));
    await pg.setRequestInterception(true);
    pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/' + (lang === 'en' ? '#en' : ''), { waitUntil: 'load' }); await sleep(600);
    // شريط الحجز صار في صفحة «بحث» (#search) من 5 ديسمبر
    await pg.evaluate(() => { location.hash = 'search'; }); await sleep(400);
    return pg;
  };
  for (const [w, h] of [[320, 640], [390, 844], [1366, 900]]) for (const lang of ['ar', 'en']) {
    const tag = w + ' ' + lang; const pg = await page(w, h, lang);
    try {
      // 1) لوحة التواريخ: الاختصارات الأربعة كاملة داخل الشاشة، والأيام الماضية معطّلة
      await pg.click('#sgxHD'); await sleep(350);
      const q = await pg.evaluate(() => [...document.querySelectorAll('.sgx-chip')].map(c => { const r = c.getBoundingClientRect(); return { l: r.left, r: r.right, cut: c.scrollWidth > c.clientWidth + 1 }; }));
      ok(tag + ' | date shortcuts: four, inside the screen, none cut', q.length === 4 && q.every(x => x.l >= 0 && x.r <= innerWidthOf(w) && !x.cut), JSON.stringify(q));
      const past = await pg.evaluate(() => { const t = new Date(); t.setDate(t.getDate() - 1); const s = t.toISOString().slice(0, 10); const d = document.querySelector('.sgx-d[data-d="' + s + '"]'); return d ? d.disabled : 'n/a'; });
      ok(tag + ' | yesterday cannot be chosen', past === true || past === 'n/a', String(past));
      // اختيار فترة: الليالي تظهر في الرأس، والفترة معلّمة
      const ds = await pg.evaluate(() => [...document.querySelectorAll('.sgx-d:not([disabled])')].slice(4, 8).map(x => x.dataset.d));
      await pg.click('.sgx-d[data-d="' + ds[0] + '"]'); await pg.click('.sgx-d[data-d="' + ds[3] + '"]'); await sleep(100);
      const rng = await pg.evaluate(() => ({ nn: (document.querySelector('.sgx-nn') || {}).textContent || '', inn: document.querySelectorAll('.sgx-d.in').length, a: !!document.querySelector('.sgx-d.a.rng'), b: !!document.querySelector('.sgx-d.b.rngb') }));
      ok(tag + ' | range: nights shown, start, end and days between marked', /3/.test(rng.nn) && rng.inn === 2 && rng.a && rng.b, JSON.stringify(rng));
      // إغلاق بدون «تم» ثم فتح: الاختيار يرجع (ما يضيع)
      await pg.keyboard.press('Escape'); await sleep(300);
      await pg.click('#sgxHD'); await sleep(300);
      const kept = await pg.evaluate(() => [document.querySelector('.sgx-d.a') && document.querySelector('.sgx-d.a').dataset.d, document.querySelector('.sgx-d.b') && document.querySelector('.sgx-d.b').dataset.d]);
      ok(tag + ' | a choice closed without Done is kept as a draft', kept[0] === ds[0] && kept[1] === ds[3], kept.join('>'));
      await pg.click('[data-done]'); await sleep(300);
      const v = await pg.evaluate(() => [cin.value, cout.value]);
      ok(tag + ' | Done writes the dates into the search', v[0] === ds[0] && v[1] === ds[3], v.join('>'));
      // 2) الرجوع في المتصفح يقفل اللوحة ويبقى في الصفحة
      const url0 = pg.url(); await pg.click('#sgxHD'); await sleep(300); await pg.goBack(); await sleep(400);
      const back = await pg.evaluate(() => document.querySelector('.sgx-panel').hidden);
      ok(tag + ' | Back closes the panel and stays on the page', back && pg.url().split('#')[0] === url0.split('#')[0], pg.url());
      // 3) النزلاء: الغرف ما تزيد عن البالغين، وسبب التعطيل مكتوب
      await pg.click('#sgxHG'); await sleep(300);
      const r1 = await pg.evaluate(() => { const plus = document.querySelector('.sgx-row[data-k="rooms"] [data-s="1"]'); plus.click(); const p2 = document.querySelector('.sgx-row[data-k="rooms"] [data-s="1"]'); return { rooms: rooms.value, dis: p2.disabled, why: (document.getElementById('sgxWrooms') || {}).textContent || '' }; });
      ok(tag + ' | rooms stop at the number of adults, with the reason shown', r1.rooms === '2' && r1.dis && r1.why.length > 10, JSON.stringify(r1));
      const r2 = await pg.evaluate(() => { const m = document.querySelector('.sgx-row[data-k="adults"] [data-s="-1"]'); return { dis: m.disabled, why: (document.getElementById('sgxWadults') || {}).textContent || '' }; });
      ok(tag + ' | adults cannot go below rooms, with the reason shown', r2.dis && r2.why.length > 10, JSON.stringify(r2));
      // 4) أعمار الأطفال: خانة لكل طفل باسمه فوراً، 0 و 17 مقبولة، وما تنقفل اللوحة وعمر ناقص
      for (let i = 0; i < 3; i++) { await pg.click('.sgx-row[data-k="kids"] [data-s="1"]'); await sleep(80); }
      const lab = await pg.evaluate(() => [...document.querySelectorAll('.sgx-panel .agew')].map(x => ({ t: x.querySelector('span').textContent, vis: x.getBoundingClientRect().height > 0 })));
      ok(tag + ' | each added child gets a named age field at once', lab.length === 3 && lab.every(x => x.vis && x.t.length > 4) && new Set(lab.map(x => x.t)).size === 3, JSON.stringify(lab.map(x => x.t)));
      await pg.click('[data-done]'); await sleep(250);
      const er = await pg.evaluate(() => ({ open: !document.querySelector('.sgx-panel').hidden, msg: document.getElementById('sgxErr').textContent, n: document.querySelectorAll('.sgx-panel select.miss[aria-invalid="true"]').length, f: document.activeElement.tagName }));
      ok(tag + ' | missing ages: panel stays open, message names the children, fields marked', er.open && er.n === 3 && er.f === 'SELECT' && er.msg.length > 10, JSON.stringify(er));
      await pg.evaluate(() => { const s = [...document.querySelectorAll('.sgx-panel #ages select, .sgx-panel select')]; [['0'], ['17'], ['9']].forEach((v, i) => { s[i].value = v[0]; s[i].dispatchEvent(new Event('change', { bubbles: true })); }); });
      await pg.click('.sgx-row[data-k="kids"] [data-s="-1"]'); await sleep(100);
      const n2 = await pg.evaluate(() => document.querySelectorAll('.sgx-panel .agew').length);
      ok(tag + ' | removing a child removes its age field', n2 === 2, String(n2));
      await pg.click('[data-done]'); await sleep(250);
      const href = await pg.evaluate(() => { document.getElementById('dest').value = 'Dubai'; document.getElementById('dest').dispatchEvent(new Event('input', { bubbles: true })); return document.getElementById('go').getAttribute('href'); });
      ok(tag + ' | ages 0 and 17 go into the search link', /ca=0(%2C|,)17\b/.test(href) && /r=2/.test(href) && /a=2/.test(href), href);
      // 5) الشريط السفلي يختفي وقت اللوحة، ولا يغطي آخر الصفحة
      if (w < 900) {
        await pg.evaluate(() => document.getElementById('dest').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))); await sleep(100);
        await pg.click('#sgxHD'); await sleep(250);
        const hid = await pg.evaluate(() => getComputedStyle(document.getElementById('sgxNav')).display === 'none');
        await pg.keyboard.press('Escape'); await sleep(250);
        ok(tag + ' | bottom bar hides while a panel is open', hid);
        const cov = await pg.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); const nav = document.getElementById('sgxNav').getBoundingClientRect(); const last = [...document.querySelectorAll('footer a, footer p')].pop().getBoundingClientRect(); return { navTop: Math.round(nav.top), lastBottom: Math.round(last.bottom) }; });
        ok(tag + ' | bottom bar does not cover the end of the page', cov.lastBottom <= cov.navTop, JSON.stringify(cov));
      }
      ok(tag + ' | no page errors', pg._errs.length === 0, pg._errs.slice(0, 2).join(' | '));
    } catch (e) { ok(tag + ' | run', false, e.message.slice(0, 200)); }
    await pg.browserContext().close();
  }
  // 6) النتائج: ملاحظة الفلاتر، بطاقات بارتفاع واحد، وتنبيه الغرف لـ Booking.com و Agoda، وزر تعديل واضح
  for (const [w, h] of [[390, 844], [1366, 900]]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.setViewport({ width: w, height: h });
    // v2 Stage 3 (D4 F2): without chosen dates the cards say the dates are chosen on the site, so this check uses dates the visitor chose;
    // the four cards are in alphabetical order (owner decision 3), so each one is found by its site
    const t5 = new Date(); t5.setDate(t5.getDate() + 5); const ci = t5.toISOString().slice(0, 10); t5.setDate(t5.getDate() + 3); const co = t5.toISOString().slice(0, 10);
    await pg.goto(B + '/results.html?d=Dubai&a=3&r=2&ca=0,17&ci=' + ci + '&co=' + co, { waitUntil: 'load' }); await sleep(700);
    const card = () => {
      const pcs = [...document.querySelectorAll('#cards .pc')], hs = pcs.map(x => Math.round(x.getBoundingClientRect().height));
      const ctas = pcs.map(x => Math.round(x.querySelector('.cta').getBoundingClientRect().height));
      const note = (document.getElementById('sgxFN') || {}).textContent || '';
      const st = Object.fromEntries(pcs.map(x => [x.dataset.site, x.querySelector('.pst').className + ' | ' + x.querySelector('.pst').textContent]));
      const e = getComputedStyle(document.getElementById('editBtn'));
      return { n: pcs.length, order: pcs.map(x => x.dataset.site).join(','), same: new Set(hs).size === 1, ctas: new Set(ctas).size === 1, note: /Booking\.com/.test(note) && /Expedia/.test(note), bk: /part/.test(st.booking) && /part/.test(st.agoda), eg: !/part/.test(st.hotels) && !/part/.test(st.expedia), st, editBg: e.backgroundColor };
    };
    const r = await pg.evaluate(card);
    ok(w + ' results | 4 site cards in alphabetical order, same height, same button height', r.n === 4 && r.order === 'agoda,booking,expedia,hotels' && r.same && r.ctas, JSON.stringify(r));
    ok(w + ' results | filter note says which sites get the filters', r.note);
    ok(w + ' results | Booking.com and Agoda flagged for rooms, Hotels.com and Expedia not', r.bk && r.eg, JSON.stringify(r.st));
    ok(w + ' results | edit button is solid (readable on the dark header)', r.editBg === 'rgb(255, 255, 255)', r.editBg);
    const links = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#cards .pc')].map(c => [c.dataset.site, decodeURIComponent(decodeURIComponent(c.querySelector('.cta').href))])));
    ok(w + ' results | children and ages reach every site', /children=1_0,2_17|children=1_0%2C2_17/.test(links.hotels) && /children=1_0,2_17/.test(links.expedia) && /childrenAges=0,17/.test(links.booking) && /childrenAges=0,17/.test(links.agoda), Object.values(links).map(l => l.slice(0, 60)).join(' | '));
    // the same search without chosen dates: every card says the dates are chosen on the site, and no link carries a date
    await pg.goto(B + '/results.html?d=Dubai&a=3&r=2&ca=0,17', { waitUntil: 'load' }); await sleep(700);
    const r0 = await pg.evaluate(card), l0 = await pg.evaluate(() => [...document.querySelectorAll('#cards .cta')].map(a => decodeURIComponent(decodeURIComponent(a.href))));
    ok(w + ' results | without chosen dates, all four cards say the dates are chosen on the site and no link carries a date (v2 S3, D4 F2)', r0.n === 4 && r0.same && Object.values(r0.st).every(x => /part/.test(x) && /التواريخ تختارها في الموقع/.test(x)) && l0.every(l => !/checkin=|startDate=|chkin=/i.test(l)) && l0.every(l => /children/.test(l)), JSON.stringify(r0.st));
    ok(w + ' results | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // 7) الوضع الداكن: يتبع الجهاز، والزر يغيّره ويحفظه، وما فيه وميض قبل التحميل
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    await pg.setViewport({ width: 390, height: 844 });
    await pg.goto(B + '/', { waitUntil: 'domcontentloaded' });
    const first = await pg.evaluate(() => document.documentElement.getAttribute('data-theme')); await sleep(500);
    ok('theme ' + scheme + ' device | page starts in the device theme before scripts finish', first === scheme, first);
    await pg.click('#themeBtn'); await sleep(150);
    const t = await pg.evaluate(() => [document.documentElement.getAttribute('data-theme'), localStorage.getItem('nuzul_theme'), document.getElementById('themeBtn').getAttribute('aria-pressed')]);
    const want = scheme === 'dark' ? 'light' : 'dark';
    ok('theme ' + scheme + ' device | the switch changes the theme and remembers it', t[0] === want && t[1] === want && t[2] === String(want === 'dark'), t.join(' '));
    await pg.goto(B + '/results.html?d=Dubai', { waitUntil: 'domcontentloaded' });
    const kept = await pg.evaluate(() => document.documentElement.getAttribute('data-theme')); await sleep(400);
    ok('theme ' + scheme + ' device | the choice carries to the results page', kept === want, kept);
    // مع خلفية التطبيق الصفحة نفسها صورة، فالوضع يبان في البطاقات. v2 (16 ديسمبر): البطاقة سطح صلب من الرموز، أبيض في الفاتح و#0F1A2E في الداكن
    const bg = await pg.evaluate(() => { const c = getComputedStyle(document.querySelector('.pc')); return c.backgroundColor + ' | ' + c.backgroundImage; });
    ok('theme ' + scheme + ' device | results cards match the theme (v2: the solid card surface of the theme)', want === 'dark' ? bg === 'rgb(15, 26, 46) | none' : bg === 'rgb(255, 255, 255) | none', bg.slice(0, 110));
    await pg.evaluate(() => localStorage.setItem('nuzul_theme', '<img src=x onerror=alert(1)>')); await pg.reload({ waitUntil: 'domcontentloaded' });
    const bad = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
    ok('theme ' + scheme + ' device | a damaged saved value falls back to the device theme', bad === scheme, bad);
    ok('theme ' + scheme + ' device | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // 8) مجموعة فاخرة: 8 فنادق بصور محلية وحقوقها، وكل رابط يفتح الفندق نفسه في النتائج
  { const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.setViewport({ width: 390, height: 844 }); await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(500);
    const lx = await pg.evaluate(() => ({ n: document.querySelectorAll('#lxRail .lx').length, local: [...document.querySelectorAll('#lxRail img')].every(i => i.getAttribute('src').startsWith('/img/hotels/')), cred: document.querySelectorAll('.lx-cred a[href*="commons.wikimedia.org"]').length, price: /\$|درهم|AED|USD/.test(document.getElementById('lxRail').textContent) }));
    ok('luxury collection | 8 hotels, local photos, 8 credits, no prices', lx.n === 8 && lx.local && lx.cred === 8 && !lx.price, JSON.stringify(lx));
    const href = await pg.evaluate(() => document.querySelector('#lxRail .lx').getAttribute('href'));
    await pg.goto(B + href, { waitUntil: 'load' }); await sleep(1500);
    const sh = await pg.evaluate(() => [!document.getElementById('sh').hidden, (document.getElementById('shN') || {}).textContent]);
    ok('luxury collection | a card opens that hotel on the results page', sh[0] && sh[1].length > 3, sh.join(' '));
    await ctx.close(); }
  // 9) صفحات الشريط السفلي (المفضلة ورحلاتي) وصفحة الفندق
  { const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(500);
    const nav = await pg.evaluate(() => [...document.querySelectorAll('#sgxNav a')].map(a => a.dataset.n).join(','));
    ok('app | bottom bar: home, search, favourites, my trips, more', nav === 'home,search,fav,trips,more', nav);
    // صفحات فاضية أول مرة
    await pg.click('#sgxNav [data-n="fav"]'); await sleep(350);
    const e1 = await pg.evaluate(() => ({ open: !document.getElementById('sgxView').hidden, hash: location.hash, empty: !!document.querySelector('#sgxView .sgx-ve'), cur: document.querySelector('#sgxNav [aria-current="page"]').dataset.n, inert: document.querySelector('main').hasAttribute('inert'), icon: Math.round(document.querySelector('#sgxView .sgx-vi.big').getBoundingClientRect().width) }));
    ok('app | favourites page opens from the bar, empty state (icon 72 px), page behind is inert', e1.open && e1.hash === '#fav' && e1.empty && e1.cur === 'fav' && e1.inert && e1.icon > 40 && e1.icon <= 80, JSON.stringify(e1));
    await pg.goBack(); await sleep(350);
    const e2 = await pg.evaluate(() => ({ hidden: document.getElementById('sgxView').hidden, cur: document.querySelector('#sgxNav [aria-current="page"]').dataset.n, inert: document.querySelector('main').hasAttribute('inert') }));
    ok('app | Back closes the page and returns to home', e2.hidden && e2.cur === 'home' && !e2.inert, JSON.stringify(e2));
    // بيانات محفوظة (وفيها نص خبيث): تنعرض كنص، والروابط تفتح الفندق نفسه
    const evil = '<img src=x onerror="window.__x=1">';
    await pg.evaluate(ev => {
      const t = new Date(); t.setDate(t.getDate() + 5); const ci = t.toISOString().slice(0, 10); t.setDate(t.getDate() + 3); const co = t.toISOString().slice(0, 10);
      localStorage.setItem('nuzul_favs', JSON.stringify([{ id: 'dubai|palace downtown', city: 'dubai', d: 'Dubai', cityAr: 'دبي', n: 'Palace Downtown', ar: 'بالاس داون تاون', ts: 1 }, { id: 'x|' + ev, city: 'x', d: ev, n: ev, ar: ev, ts: 2 }]));
      localStorage.setItem('nuzul_last', JSON.stringify({ d: 'Dubai', n: 'دبي', name: 'دبي', ci, co, a: 3, r: 2, k: '0,17', ts: 1 }));
      localStorage.setItem('nuzul_history', JSON.stringify([{ id: 'dubai|palace downtown|' + ci, city: 'dubai', d: 'Dubai', cityAr: 'دبي', n: 'Palace Downtown', ar: 'بالاس داون تاون', ci, co, a: 3, r: 2, ts: 1, go: true, site: 'Booking.com' }]));
    }, evil);
    await pg.click('#sgxNav [data-n="trips"]'); await sleep(350);
    const tr = await pg.evaluate(() => { const v = document.getElementById('sgxView'); return { rows: v.querySelectorAll('.sgx-sumc dl > div').length, cont: (v.querySelector('.sgx-sumc .sgx-vbtn') || {}).getAttribute ? v.querySelector('.sgx-sumc .sgx-vbtn').getAttribute('href') : '', list: v.querySelectorAll('.sgx-vl .sgx-vc').length, went: (v.querySelector('.sgx-went') || {}).textContent || '', go: v.querySelector('.sgx-vl .sgx-vgo').getAttribute('href') }; });
    ok('app | my trips: trip summary with 5 rows and continue link, opened hotels with the site', tr.rows === 5 && /results\.html\?d=Dubai/.test(tr.cont) && /a=3/.test(tr.cont) && /ca=0%2C17|ca=0,17/.test(tr.cont) && tr.list === 1 && /Booking\.com/.test(tr.went) && /d=Palace\+Downtown|d=Palace%20Downtown/.test(tr.go), JSON.stringify(tr));
    await pg.click('#sgxNav [data-n="fav"]'); await sleep(350);
    const fv = await pg.evaluate(() => { const v = document.getElementById('sgxView'); return { n: v.querySelectorAll('.sgx-vc').length, img: v.querySelectorAll('img').length, x: window.__x === 1, txt: v.querySelectorAll('.sgx-vc b')[1].textContent }; });
    ok('app | favourites listed; saved markup shown as text, never run', fv.n === 2 && fv.img === 0 && !fv.x && fv.txt.includes('<img'), JSON.stringify(fv));
    await pg.evaluate(() => document.querySelectorAll('#sgxView .sgx-vrm')[1].click()); await sleep(200);
    const fv2 = await pg.evaluate(() => [document.querySelectorAll('#sgxView .sgx-vc').length, JSON.parse(localStorage.getItem('nuzul_favs')).length]);
    ok('app | removing a favourite updates the page and the saved list', fv2[0] === 1 && fv2[1] === 1, fv2.join(' '));
    // من المفضلة لصفحة الفندق
    const href = await pg.evaluate(() => document.querySelector('#sgxView .sgx-vgo').getAttribute('href'));
    await pg.goto(B + href, { waitUntil: 'load' }); await sleep(1200);
    const hp = await pg.evaluate(() => { const sh = document.getElementById('sh'), p = document.getElementById('shp'), x = document.getElementById('shx').getBoundingClientRect(), f = document.getElementById('shfv'); const r = p.getBoundingClientRect();
      // v2 Stage 3 (D4 F3): the booking sites are in the first view (no «اختر موقع الحجز» bar); all four end above the bottom of the screen
      const sb = [...p.querySelectorAll('.sha')].map(a => Math.round(a.getBoundingClientRect().bottom));
      return { open: !sh.hidden, full: Math.round(r.height) >= innerHeight - 2 && Math.round(r.width) === innerWidth, backStart: x.left > innerWidth / 2, fav: f && f.getAttribute('aria-pressed'), rows: p.querySelectorAll('.shd dl > div').length, inView: sb.length === 4 && sb.every(y => y > 0 && y <= innerHeight), noBar: !document.getElementById('shcta') && !document.getElementById('shgo'), sites: p.querySelectorAll('.sha').length, nav: getComputedStyle(document.getElementById('sgxNav')).display }; });
    ok('app | hotel page: full screen, back on the start side (RTL), saved favourite shown, 5 summary rows, 4 sites in the first view without the extra bar, bottom nav hidden', hp.open && hp.full && hp.backStart && hp.fav === 'true' && hp.rows === 5 && hp.inView && hp.noBar && hp.sites === 4 && hp.nav === 'none', JSON.stringify(hp));
    await pg.evaluate(() => document.getElementById('shfv').click()); await sleep(250);
    const unf = await pg.evaluate(() => [document.getElementById('shfv').getAttribute('aria-pressed'), JSON.parse(localStorage.getItem('nuzul_favs')).length]);
    ok('app | heart on the hotel page removes the favourite', unf[0] === 'false' && unf[1] === 0, unf.join(' '));
    // v2 Stage 3: the old «اختر موقع الحجز» bar scrolled to the sites; now they are in the first view, so the keyboard reaches the first
    // site in a few Tabs from the close button (close, favourite, edit trip, confirm dates), with no scrolling
    const sc = await pg.evaluate(() => { document.getElementById('shx').focus(); return 0; });
    let steps = 0, onSite = false;
    for (; steps < 6 && !onSite; steps++) { await pg.keyboard.press('Tab'); await sleep(60); onSite = await pg.evaluate(() => document.activeElement.classList.contains('sha') && document.activeElement.querySelector('span').textContent === 'Agoda'); }
    const top = await pg.evaluate(() => document.getElementById('shp').scrollTop);
    ok('app | the first booking site (Agoda) is reached by keyboard in a few Tabs from the close button, without scrolling the hotel page', sc === 0 && onSite && steps <= 5 && top === 0, JSON.stringify({ steps, onSite, top }));
    await pg.keyboard.press('Escape'); await sleep(450);
    ok('app | hotel page closes, bottom nav back', await pg.evaluate(() => document.getElementById('sh').hidden && getComputedStyle(document.getElementById('sgxNav')).display !== 'none'));
    ok('app | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close(); }
  // 10) قراءة النصوص في الوضعين: كل نص ظاهر في الصفحة كلها (مو بس أول الشاشة) يتقرا على خلفيته حسب WCAG AA
  //     (4.5 للنص العادي و3 للكبير). الحساب من الألوان الفعلية: خلفية العنصر وطبقات آبائه الشفافة ونقاط التدرّج.
  //     النص فوق الصور (الواجهة، المدن، الفنادق الفاخرة) يُقاس بالبكسل في فحص الجودة، مو هنا.
  //     انحدار لملاحظات 2 ديسمبر: عناوين العروض وسجل «كمّل من وين وقفت» كحلي على داكن، صندوق القنوات كحلي على كحلي،
  //     صندوق «عندك ملاحظة» أبيض على زجاج فاتح، وزر «راسلنا» ذهبي على ذهبي.
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1366, 900]]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.evaluateOnNewDocument(() => { try {
      const t = new Date(); t.setDate(t.getDate() + 5); const ci = t.toISOString().slice(0, 10); t.setDate(t.getDate() + 3); const co = t.toISOString().slice(0, 10);
      localStorage.setItem('nuzul_favs', JSON.stringify([{ id: 'dubai|palace downtown', city: 'dubai', d: 'Dubai', cityAr: 'دبي', n: 'Palace Downtown', ar: 'بالاس داون تاون', ts: 1 }]));
      localStorage.setItem('nuzul_last', JSON.stringify({ d: 'Dubai', n: 'دبي', name: 'دبي', ci, co, a: 2, r: 1, k: '', ts: 1 }));
      localStorage.setItem('nuzul_history', JSON.stringify([{ id: 'dubai|palace downtown|' + ci, city: 'dubai', d: 'Dubai', cityAr: 'دبي', n: 'Palace Downtown', ar: 'بالاس داون تاون', ci, co, a: 2, r: 1, ts: 1, go: true, site: 'Booking.com' }]));
    } catch (e) {} });
    const R = '/results.html?d=Dubai&n=%D8%AF%D8%A8%D9%8A';
    // صفحات (5 ديسمبر مساءً): البحث وطلب الشركات صاروا صفحات (#search و#business)، والرئيسية شاشة وحدة نصها على الصورة (بالهالة) وعلى الزجاج
    for (const [name, url, open, root] of [['home', '/', '', 'body'], ['business page, request open', '/?p=b#business', '', '#business'], ['more page', '/?p=m#more', '', '#more'], ['favourites', '/', '#sgxNav [data-n="fav"]', '#sgxView'],
      ['my trips', '/', '#sgxNav [data-n="trips"]', '#sgxView'], ['results', R, '', 'body'], ['results, edit search open', R, '#editBtn', 'body'], ['hotel page', R, '.hc + .hc', '#sh'],
      // 4 ديسمبر (مراجعة كل الحالات): لوحة التواريخ، لوحة النزلاء مع طفلين وخانات الأعمار، رسالة خطأ البحث، ووجهة غير معروفة
      ['search page, dates panel open', '/?p=s#search', '#sgxHD', '.sgx-panel'], ['search page, guests panel with two children', '/?p=s#search', ['#sgxHG', '.sgx-row[data-k="kids"] button[data-s="1"]', '.sgx-row[data-k="kids"] button[data-s="1"]'], '.sgx-panel'],
      ['search page, search error shown', '/?p=s#search', '#go', 'body'], ['results, unknown destination', '/results.html?d=Qwxzvbnmlk', '', 'body'],
      ['hotel page, around-the-hotel list open', R, ['.hc + .hc', '#pmh'], '#sh'], ['trip guide', '/guide.html#h=Palace%20Downtown&ha=%D8%A8%D8%A7%D9%84%D8%A7%D8%B3%20%D8%AF%D8%A7%D9%88%D9%86%20%D8%AA%D8%A7%D9%88%D9%86&c=Dubai&cr=%D8%AF%D8%A8%D9%8A&ci=2030-01-10&co=2030-01-13&ad=2&rm=1', '', 'body']]) {
      await pg.goto(B + url, { waitUntil: 'load' }); await sleep(900);
      for (const sel of [].concat(open || [])) { await pg.evaluate(s => document.querySelector(s).click(), sel); await sleep(700); }
      const r = await pg.evaluate(readable, root);
      ok(scheme + ' ' + w + ' | ' + name + ' | every visible text is readable on its background (AA), ' + r.n + ' checked' + (r.halo.length ? ' (+' + r.halo.length + ' on the photo, measured by pixels)' : ''), r.n + r.halo.length > 3 && r.bad.length === 0, r.bad.slice(0, 4).join(' ; '));
    }
    ok(scheme + ' ' + w + ' | readability pages: no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // 11) مربع البحث في صفحة «بحث» (v2 المرحلة 2، 16 ديسمبر، D5 Search). كان «مربع زجاج فوق صورة الواجهة» (طلب المالك 2 ديسمبر)،
  //     والآن اللوحة صفحة صلبة بدون صورة: العنوان ثم المربع كله تحته ثم سطر «نقارن لك بين». الخانات حقول صلبة بإطار (خانة الوجهة هي الحقل نفسه)،
  //     ورسالة «اكتب المدينة» تحت خانة الوجهة مباشرة داخل المربع بلون الخطأ (D4 F14)، والخانة معلّمة وموصوفة بالرسالة ومركّزة، وما يتحرك شي فوقها
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1366, 900]]) for (const lang of ['ar', 'en']) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/' + (lang === 'en' ? '#en' : ''), { waitUntil: 'load' }); await sleep(900);
    await pg.evaluate(() => { location.hash = 'search'; }); await sleep(400);
    const tag = 'search card ' + scheme + ' ' + w + ' ' + lang;
    const g = await pg.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect(), box = r('.sbox'), head = r('#top h1'), trust = r('.wrap.search > .trust'), bs = getComputedStyle(document.body, '::before');
      const a = c => { const m = c.match(/rgba?\(([^)]+)\)/); const v = m ? m[1].split(',').map(Number) : [0, 0, 0, 1]; return v.length > 3 ? v[3] : 1; };
      // v2 (16 ديسمبر، D5): الخانات حقول صلبة بإطار؛ لون السطح والإطار والنص من رموز الحقل في الوضعين. خانة الوجهة: الحقل هو input نفسه
      const dark = document.documentElement.getAttribute('data-theme') === 'dark', want = dark ? { bg: 'rgb(11, 31, 58)', bd: 'rgb(174, 184, 199)', fg: 'rgb(238, 241, 246)', focus: 'rgb(241, 223, 180)' } : { bg: 'rgb(255, 255, 255)', bd: 'rgb(79, 88, 102)', fg: 'rgb(16, 24, 38)', focus: 'rgb(11, 31, 58)' };
      const fe = [...document.querySelectorAll('.sbox .sgx-field, .sbox #dest')], f = fe.map(x => getComputedStyle(x));
      return { photo: document.querySelector('.hero').classList.contains('has-img') || (bs.display !== 'none' && bs.content !== 'none' && /url\(/.test(bs.backgroundImage)), page: a(getComputedStyle(document.body).backgroundColor),
        top: Math.round(box.top - head.bottom), trustBox: Math.round(trust.top - box.bottom),
        // (on a computer the destination field already has the focus: its outline is then the focus colour)
        alpha: Math.min(...f.map(x => a(x.backgroundColor))), fields: fe.length, solid: f.every((x, i) => x.backgroundColor === want.bg && x.borderTopWidth === '1px' && (x.borderTopColor === want.bd || (fe[i].matches(':focus-within') && x.borderTopColor === want.focus))), tall: fe.every(x => x.getBoundingClientRect().height >= 56),
        // القيم و«اختر التواريخ» نفسها (b.ph) بلون نص الحقل
        text: [...document.querySelectorAll('.sbox .sgx-field b, #dest')].every(x => getComputedStyle(x).color === want.fg), h: Math.round(box.height), destY: Math.round(r('#dest').top + scrollY), titleY: Math.round(head.bottom + scrollY) };
    });
    ok(tag + ' | the sheet: its title, the whole card under it, then the trust line below the card, on a solid page with no photo behind it (v2 S2, D5 Search)', !g.photo && g.page === 1 && g.top >= 8 && g.trustBox >= 4, JSON.stringify(g));
    ok(tag + ' | fields are solid inputs (v2, D5): the destination input itself, dates and guests; opaque field surface, 1px outline in the 7:1 outline colour (focus colour on the focused one), values and the «choose dates» text in the field text colour, 56px or taller', g.fields === 3 && g.alpha === 1 && g.solid && g.tall && g.text, JSON.stringify(g));
    await pg.evaluate(() => { document.getElementById('dest').value = ''; document.getElementById('go').click(); }); await sleep(250);
    const e = await pg.evaluate(() => { const x = document.getElementById('err'), r = x.getBoundingClientRect(), i = document.getElementById('dest'), d = i.getBoundingClientRect(), box = document.querySelector('.sbox').getBoundingClientRect(), hd = document.getElementById('sgxHD').getBoundingClientRect();
      const rtl = document.documentElement.dir === 'rtl', dark = document.documentElement.getAttribute('data-theme') === 'dark';
      return { shown: getComputedStyle(x).display !== 'none' && r.height > 0 && x.textContent.trim().length > 5, gap: Math.round(r.top - d.bottom), inBox: r.top >= box.top && r.bottom <= box.bottom + 0.5, start: Math.round(rtl ? d.right - r.right : r.left - d.left), narrow: r.width <= d.width + 1, aboveDates: Math.round(hd.top - r.bottom), inside: r.left >= 0 && r.right <= innerWidth, errH: Math.round(r.height),
        colour: getComputedStyle(x).color === (dark ? 'rgb(255, 180, 171)' : 'rgb(179, 38, 30)'), inv: i.getAttribute('aria-invalid'), desc: (i.getAttribute('aria-describedby') || '').split(/\s+/).includes('err'), focus: document.activeElement === i,
        destY: Math.round(d.top + scrollY), titleY: Math.round(document.querySelector('#top h1').getBoundingClientRect().bottom + scrollY), h: Math.round(box.height) }; });
    ok(tag + ' | "type the city" shows right under the destination field, inside the card, in the error colour (D4 F14; it used to sit above the card); the field is marked invalid, described by the message and focused; the title and the field stay where they were, and the card grows only by the message',
      e.shown && e.gap >= 4 && e.gap <= 16 && e.inBox && Math.abs(e.start) <= 2 && e.narrow && e.inside && e.colour && e.inv === 'true' && e.desc && e.focus && (w > 860 || e.aboveDates >= 4) && e.destY === g.destY && e.titleY === g.titleY && e.h >= g.h && e.h - g.h <= e.errH + 16, JSON.stringify(e));
    ok(tag + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // 12) «دليل رحلتك» (2 و4 ديسمبر، بعد ملاحظات المدقق): أقرب الأماكن حول الفندق على الخريطة وتذاكر الأنشطة بدون أسعار.
  //     بيانات الرحلة بعد # في الرابط وتنعرض نص فقط، ما فيه أدوات تحليل، والرجوع للفندق يحفظ الرحلة. والروابط من صفحة الفندق ومن «رحلاتي»
  { const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; const ext = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => { if (r.url().startsWith(B)) return r.continue(); ext.push(r.url().slice(0, 60)); r.abort(); });
    await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    const t5 = new Date(); t5.setDate(t5.getDate() + 5); const CI = t5.toISOString().slice(0, 10); t5.setDate(t5.getDate() + 3); const CO = t5.toISOString().slice(0, 10);
    const gp = o => '/guide.html#' + new URLSearchParams(o).toString();
    const G = gp({ h: 'Palace Downtown', ha: 'بالاس داون تاون', c: 'Dubai', cr: 'دبي', ci: CI, co: CO, ad: '2', rm: '1', ka: '5,9' });
    const go = async u => { await pg.goto('about:blank'); await pg.goto(B + u, { waitUntil: 'load' }); await sleep(450); };
    await go(G);
    const g = await pg.evaluate(() => ({ title: document.getElementById('gT').textContent, city: document.getElementById('gC').textContent, trip: document.getElementById('gTrip').textContent,
      noindex: !!document.querySelector('meta[name="robots"][content="noindex"]'), csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'),
      ref: (document.querySelector('meta[name="referrer"]') || {}).content, scripts: [...document.scripts].map(x => x.src.split('/').pop()).filter(Boolean),
      tiles: [...document.querySelectorAll('#gTiles a')].map(a => ({ h: a.href, t: a.target, r: a.rel })), tk: [...document.querySelectorAll('#gProv a')].map(a => ({ h: a.href, r: a.rel, t: a.target })),
      back: document.getElementById('gBack').getAttribute('href'), money: /\$|€|AED|USD|درهم|ريال|دولار|يورو|\d+\s?%/.test(document.getElementById('main').textContent), empty: !document.getElementById('gEmpty').hidden,
      halal: document.getElementById('gNoteH').textContent, med: document.getElementById('gNoteM').textContent, nocity: !document.getElementById('gNoteC').hidden,
      desc: [...document.querySelectorAll('#gTiles a[aria-describedby]')].map(a => a.getAttribute('aria-describedby')) }));
    const ext0 = ext.slice();  // طلبات المواقع الخارجية عند فتح الدليل فقط
    ok('guide | hotel, city and trip shown (Arabic names, dates, guests, children), noindex and the content policy', g.title === 'بالاس داون تاون' && g.city === 'دبي' && /بالغان/.test(g.trip) && /طفلان/.test(g.trip) && g.noindex && g.csp && !g.empty, JSON.stringify([g.title, g.city, g.trip]));
    ok('guide | 10 map tiles: Google Maps search near the hotel and city, new tab, no referrer sent',
      g.tiles.length === 10 && g.tiles.every(x => x.h.startsWith('https://www.google.com/maps/search/?api=1&query=') && /near%20Palace%20Downtown%2C%20Dubai$/.test(x.h) && x.t === '_blank' && /noopener/.test(x.r) && /noreferrer/.test(x.r)) && /query=halal%20restaurants%20near/.test(g.tiles[0].h), JSON.stringify(g.tiles.slice(0, 2)));
    ok('guide | halal note (not a certificate) and medical note (not an emergency service), linked to their tiles', /مو شهادة حلال/.test(g.halal) && /مو خدمة طوارئ/.test(g.med) && g.desc.length === 3 && g.desc.filter(x => x === 'gNoteM').length === 2 && !g.nocity, JSON.stringify([g.halal, g.med, g.desc]));
    ok('guide | 5 ticket partners with the site’s own referral links (unchanged), sponsored, origin kept for attribution, no prices',
      g.tk.length === 5 && g.tk.every(x => /^https:\/\/[a-z]+\.tpo\.lu\/\w+$/.test(x.h) && /sponsored/.test(x.r) && /noopener/.test(x.r) && !/noreferrer/.test(x.r) && x.t === '_blank') && !g.money, JSON.stringify(g.tk.map(x => x.h)) + ' money=' + g.money);
    const bq = new URLSearchParams(g.back.split('?')[1] || '');
    ok('guide | "back to your hotel" keeps the trip: hotel (by its unique English name), dates, adults, rooms, children ages', g.back.startsWith('/results.html?') && bq.get('d') === 'Palace Downtown' && !bq.has('n') && bq.get('ci') === CI && bq.get('co') === CO && bq.get('a') === '2' && bq.get('r') === '1' && bq.get('c') === '2' && bq.get('ca') === '5,9', g.back);
    // نضغط الرابط فعلاً: يفتح نفس الفندق، والتواريخ والنزلاء والغرف والأطفال كما هي
    await pg.evaluate(() => document.getElementById('gBack').click()); await sleep(1800);
    const bk = await pg.evaluate(() => ({ path: location.pathname, open: !!document.querySelector('#sh.open, #sh[open], #sh:not([hidden])') && getComputedStyle(document.getElementById('sh')).visibility !== 'hidden',
      name: (document.getElementById('shN') || {}).textContent || '', sum: (document.getElementById('shd') || {}).textContent || '' }));
    ok('guide | following "back to your hotel" opens that same hotel with the dates, guests, rooms and children kept', bk.path === '/results.html' && bk.open && /بالاس داون تاون|Palace Downtown/.test(bk.name) && /2 بالغين|بالغان|2 adults/.test(bk.sum) && /طفلين|طفلان|2 أطفال|2 children/.test(bk.sum) && /(5|٥)/.test(bk.sum) && /(9|٩)/.test(bk.sum), JSON.stringify(bk));
    ok('guide | privacy: no analytics script, referrer policy strict-origin-when-cross-origin, nothing requested from other sites on load', g.scripts.length === 1 && /^guide\.js/.test(g.scripts[0]) && g.ref === 'strict-origin-when-cross-origin' && ext0.length === 0, JSON.stringify([g.scripts, g.ref, ext0]));
    // رابط قديم بـ ? ينتقل لـ # (ما تظل بيانات الرحلة في عنوان الصفحة)
    await go('/guide.html?h=' + encodeURIComponent('Palace Downtown') + '&c=Dubai');
    const lg = await pg.evaluate(() => ({ s: location.search, h: location.hash, t: document.getElementById('gT').textContent }));
    ok('guide | an old ?h= link still works and the trip data moves out of the address query', lg.s === '' && /h=Palace/.test(lg.h) && lg.t === 'Palace Downtown', JSON.stringify(lg));
    // نص خبيث وأحرف اتجاه مخفية في الرابط: تطلع نص فقط، وما ينفّذ شي
    const evil = '<img src=x onerror="window.__x=1">\u202E\u200Bfoo';
    await go(gp({ h: evil, c: '<svg onload=window.__x=2>' }));
    const x = await pg.evaluate(() => ({ x: window.__x, img: document.querySelectorAll('main img, main svg[onload]').length, t: document.getElementById('gT').textContent, q: document.querySelector('#gTiles a').href }));
    ok('guide | markup in the link is shown as text, never run; hidden direction marks removed', x.x === undefined && x.img === 0 && x.t === '<img src=x onerror="window.__x=1">foo' && x.q.includes(encodeURIComponent('<img')), JSON.stringify(x));
    // يونيكود: القص على 80 حرف ظاهر ما يكسر إيموجي، وما فيه URIError
    const uni = [
      ['emoji exactly at the limit is kept whole', 'A'.repeat(79) + '😀', 'A'.repeat(79) + '😀'],
      ['emoji just past the limit is dropped whole', 'A'.repeat(80) + '😀', 'A'.repeat(80)],
      ['family emoji (joined) at the limit stays one piece', 'B'.repeat(79) + '👨\u200D👩\u200D👧\u200D👦X', 'B'.repeat(79) + '👨\u200D👩\u200D👧\u200D👦'],
      ['flag at the limit stays one piece', 'C'.repeat(79) + '🇦🇪🇸🇦', 'C'.repeat(79) + '🇦🇪'],
      ['Arabic with marks is cut between letters only', 'مَ'.repeat(90), 'مَ'.repeat(80)]];
    for (const [label, input, want] of uni) {
      errs.length = 0; await go(gp({ h: input, c: 'Dubai' }));
      const u = await pg.evaluate(() => ({ t: document.getElementById('gT').textContent, href: document.querySelector('#gTiles a').href, back: document.getElementById('gBack').getAttribute('href') }));
      let dec = ''; try { dec = decodeURIComponent(u.href.split('query=')[1]); } catch (e) { dec = 'URIError'; }
      ok('guide | unicode: ' + label + ', links still valid, no page error', u.t === want && dec === 'halal restaurants near ' + want + ', Dubai' && errs.length === 0, JSON.stringify([u.t.length, want.length, dec.slice(-24), errs[0] || '']));
    }
    // ترميز ناقص أو غير صالح في الرابط: ما يطيّح الصفحة
    errs.length = 0; await go('/guide.html#h=%F0%9F%98&c=%E0%A4%A&ci=2026-02-30&ad=99&ka=5,18');
    const bad = await pg.evaluate(() => ({ t: document.getElementById('gT').textContent, trip: document.getElementById('gTrip').hidden, back: document.getElementById('gBack').getAttribute('href') }));
    ok('guide | broken encoding and invalid date, guests or ages: page works, bad values ignored', errs.length === 0 && bad.t.length >= 1 && bad.trip === true && !/ci=|a=99|ca=/.test(bad.back), JSON.stringify(bad) + ' ' + (errs[0] || ''));
    await go(gp({ h: 'A'.repeat(300) }));
    ok('guide | very long names are cut to 80 characters; unknown city note shows', await pg.evaluate(() => document.getElementById('gT').textContent.length === 80 && !document.getElementById('gNoteC').hidden));
    await go('/guide.html');
    const e = await pg.evaluate(() => ({ empty: !document.getElementById('gEmpty').hidden, full: !document.getElementById('gFull').hidden, a: document.getElementById('gEmA').getAttribute('href') }));
    ok('guide | without a hotel: a clear message and a link to search', e.empty && !e.full && e.a === '/', JSON.stringify(e));
    // اللغة والوضع الداكن
    await go(G + '&l=en');
    const en = await pg.evaluate(() => ({ dir: document.documentElement.dir, t: document.getElementById('gT').textContent, near: document.getElementById('gNear').textContent, saved: localStorage.getItem('nuzul_lang'), trip: document.getElementById('gTrip').textContent }));
    await pg.evaluate(() => document.getElementById('gLang').click()); await sleep(200);
    const ar2 = await pg.evaluate(() => ({ dir: document.documentElement.dir, saved: localStorage.getItem('nuzul_lang'), near: document.getElementById('gNear').textContent }));
    ok('guide | English from the link (remembered for the hotel page), and the language button switches back', en.dir === 'ltr' && en.t === 'Palace Downtown' && en.near === 'Around your hotel' && en.saved === 'en' && /2 adults/.test(en.trip) && ar2.dir === 'rtl' && ar2.saved === 'ar' && ar2.near === 'حول فندقك', JSON.stringify([en, ar2]));
    await pg.evaluate(() => document.getElementById('gTheme').click()); await sleep(150);
    const th = await pg.evaluate(() => [document.documentElement.getAttribute('data-theme'), localStorage.getItem('nuzul_theme'), document.getElementById('gTheme').getAttribute('aria-pressed')]);
    ok('guide | theme button switches and remembers', th[0] === th[1] && th[2] === String(th[0] === 'dark'), th.join(' '));
    // الوصول للدليل: من صفحة الفندق (قائمة «حول الفندق») ومن «رحلاتي»، مع بيانات الرحلة
    await go('/results.html?d=Dubai&n=' + encodeURIComponent('دبي') + '&ci=' + CI + '&co=' + CO + '&a=3&r=2&c=1&ca=7'); await sleep(900);
    await pg.evaluate(() => document.querySelectorAll('.hc')[1].click()); await sleep(800);
    const hp = await pg.evaluate(() => { const a = document.querySelector('#pml .shnr a.gd'); const n = document.getElementById('shN').textContent; return a ? { href: a.getAttribute('href'), n } : null; });
    const hq = hp ? new URLSearchParams(hp.href.split('#')[1]) : null;
    ok('guide | hotel page: the around-the-hotel list links to that hotel’s guide with the trip (after #)', hp && hp.href.startsWith('/guide.html#') && hq.get('h') && hq.get('c') === 'Dubai' && hq.get('cr') === 'دبي' && (hq.get('ha') === hp.n || hq.get('h') === hp.n) &&
      hq.get('ci') === CI && hq.get('co') === CO && hq.get('ad') === '3' && hq.get('rm') === '2' && hq.get('ka') === '7', JSON.stringify(hp));
    const hist = await pg.evaluate(() => JSON.parse(localStorage.getItem('nuzul_history') || '[]')[0] || {});
    ok('guide | the opened hotel is saved in My trips with its city and children ages', hist.cn === 'Dubai' && hist.k === '7' && hist.ci === CI, JSON.stringify({ cn: hist.cn, k: hist.k, ci: hist.ci }));
    await pg.evaluate((CI, CO) => { localStorage.setItem('nuzul_history', JSON.stringify([{ id: 'dubai|palace downtown|' + CI, city: 'dubai', d: 'Dubai', cityAr: 'دبي', cn: 'Dubai', n: 'Palace Downtown', ar: 'بالاس داون تاون', ci: CI, co: CO, a: 2, r: 1, k: '4', ts: 1 },
        { id: 'x|atlantis the royal|' + CI, city: '', d: 'Atlantis The Royal', cityAr: '', n: 'Atlantis The Royal', ar: 'أتلانتس ذا رويال', ci: CI, co: CO, a: 2, r: 1, ts: 2 }])); }, CI, CO);
    await go('/'); await pg.click('#sgxNav [data-n="trips"]'); await sleep(400);
    const tr = await pg.evaluate(() => [...document.querySelectorAll('#sgxView .sgx-gd')].map(a => a.getAttribute('href')));
    const q0 = new URLSearchParams((tr[0] || '#').split('#')[1]), q1 = new URLSearchParams((tr[1] || '#').split('#')[1]);
    ok('guide | my trips: every opened hotel has a guide link with its trip (city when known)', tr.length === 2 && tr.every(x => x.startsWith('/guide.html#')) && q0.get('h') === 'Palace Downtown' && q0.get('c') === 'Dubai' && q0.get('ci') === CI && q0.get('ka') === '4' &&
      q1.get('h') === 'Atlantis The Royal' && !q1.has('c'), JSON.stringify(tr));
    ok('guide | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close(); }
  // 13) خلفية التطبيق (تجربة 5 ديسمبر، طلب المالك: «الصورة واضحة وكاملة، والأيقونات زجاجية فخمة، ماريد زحمة»):
  //     الصورة بألوانها ودقتها الأصلية بدون أي تعتيم، الطبقة بطول الصورة على عرض الشاشة وتمر كاملة مع التمرير (وثابتة لمن طالب تقليل الحركة)،
  //     كل نص على سطح زجاجي يحقق التباين حتى لو مر وراه أبيض كامل أو أسود كامل، والنص اللي على الصورة نفسها بهالة مقاسة على صورة بيضاء كاملة
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [430, 932], [768, 1024], [1366, 900], [1920, 1080], [844, 390]]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [], reqs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => { reqs.push(r.url()); return r.url().startsWith(B) ? r.continue() : r.abort(); });
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.setCacheEnabled(false);  // كل صفحة تطلب صورتها من جديد، عشان نشوف إيش ينزل فعلاً
    for (const [page, url] of [['home', '/'], ['more', '/?p=more#more'], ['search', '/?p=search#search'], ['results', '/results.html?d=Dubai&n=%D8%AF%D8%A8%D9%8A']]) {
      reqs.length = 0;
      await pg.goto(B + url, { waitUntil: 'load' }); await sleep(900);
      const tag = 'app background ' + scheme + ' ' + w + 'x' + h + ' ' + page;
      const g = await pg.evaluate(() => { const s = getComputedStyle(document.body, '::before'), a = getComputedStyle(document.body, '::after'), nav = document.getElementById('sgxNav');
        return { pos: s.position, z: s.zIndex, top: s.top, hgt: parseFloat(s.height), vh: innerHeight, nh: nav && nav.getClientRects().length ? Math.round(nav.getBoundingClientRect().height) : 0, bottom: s.bottom, bpos: s.backgroundPosition,
          after: a.content === 'none' ? null : { size: a.backgroundSize, pos: a.backgroundPosition, mask: a.maskImage || a.webkitMaskImage, bottom: a.bottom, img: /nuzul-bg\.avif/.test(a.backgroundImage) }, size: s.backgroundSize, rep: s.backgroundRepeat, img: s.backgroundImage, anim: s.animationName, tf: s.transform,
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth, html: getComputedStyle(document.documentElement).backgroundColor }; });
      // الرئيسية (صفحات، 5 ديسمبر مساءً): الصورة بعرض الشاشة ثابتة فوق الشريط السفلي، بدون حواف (المالك 18:41).
      // الجوال بالطول: نسختين من نفس الصورة، من فوق ومن تحت، تلتقي بالتدريج في السما بالنص؛ غيره: تغطي الشاشة من وسطها
      // v2 المرحلة 2 (16 ديسمبر، D1-01 وD2-4 «ولا نص على صورة»): الرئيسية ولوحة البحث صارت بلون الصفحة الصلب (رمز الصفحة ورمز اللوحة)،
      //     بدون طبقة الصورة ولا تنزيلها. الصورة باقية لـ«المزيد» والأقسام والنتائج، وفحوصها هنا كما هي
      // v2 المرحلة 3 (16 ديسمبر، D5 Results): النتائج كذلك صارت صفحة صلبة بلون الصفحة (ولا نص على صورة)، فتُفحص مثل الرئيسية.
      //     الصورة باقية لـ«المزيد» والأقسام، وفحص مرورها مع التمرير صار في صفحة الوجهات (تحت)
      const phone = w < 600 && h >= w, solid = page === 'home' || page === 'search' || page === 'results', pname = { home: 'home', search: 'search sheet', results: 'results page' }[page];
      if (solid) {
        const sd = await pg.evaluate(() => { const s = getComputedStyle(document.body, '::before'), a = getComputedStyle(document.body, '::after'), sv = document.body.classList.contains('sgx-sv');
          const tok = v => { const d = document.createElement('div'); d.style.background = 'var(' + v + ')'; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; };
          return { before: s.display === 'none' || s.content === 'none', after: a.display === 'none' || a.content === 'none', body: getComputedStyle(document.body).backgroundColor, want: tok(sv ? '--nz-sheet-bg' : '--nz-bg'), sv }; });
        ok(tag + ' | no photo layer on the ' + pname + ' (v2 S2, S3 for results): the body is the solid ' + (page === 'search' ? 'sheet' : 'page') + ' colour from the tokens, navy under it as before, nothing sideways',
          sd.before && sd.after && sd.body === sd.want && /^rgb\(/.test(sd.want) && sd.sv === (page === 'search') && g.html === 'rgb(11, 31, 58)' && g.over <= 0, JSON.stringify(sd));
        ok(tag + ' | no background photo is downloaded for the ' + pname + ' (it used to fetch the ' + (w > h ? 'wide' : 'tall') + ' AVIF before the first screen)', !reqs.some(u => /\/img\/bg\//.test(u)), JSON.stringify(reqs.filter(u => /img\/(bg|hero)\//.test(u))));
      } else {
        ok(tag + ' | one fixed layer behind everything, at least the screen height, cover, no repeat, navy under it while it loads; still (no movement) when the visitor asks for less motion',
          g.pos === 'fixed' && g.z === '-1' && g.top === '0px' && g.hgt >= g.vh && /cover/.test(g.size) && /no-repeat/.test(g.rep) && g.html === 'rgb(11, 31, 58)' && g.over <= 0 && g.anim === 'none' && g.tf === 'none', JSON.stringify(g));
        // بالطول: الصورة الطويلة؛ بالعرض: النسخة العريضة. ينزل ملف واحد بس (AVIF)، والثاني ما ينطلب. وما فيه أي طبقة تعتيم فوق الصورة
        const want = w > h ? 'nuzul-bg-wide' : 'nuzul-bg', other = w > h ? 'nuzul-bg' : 'nuzul-bg-wide';
        ok(tag + ' | the right photo for the screen shape (' + want + '), only its AVIF is downloaded, and nothing is laid over it (no darkening layer)',
          g.img.includes(want + '.avif') && !/svg\+xml|gradient/.test(g.img) && reqs.some(u => u.endsWith('/img/bg/' + want + '.avif')) && !reqs.some(u => /\/img\/bg\/nuzul-bg(-wide)?\.(webp|jpg)$/.test(u) || u.endsWith('/img/bg/' + other + '.avif')), JSON.stringify(reqs.filter(u => /img\/(bg|hero)\//.test(u))));
      }
      // التذييل صار في «المزيد» وصفحات الأقسام (الرئيسية شاشة وحدة بدونه)
      if (page === 'more') {
        ok(tag + ' | the old bridge photo is not downloaded any more, and the footer says the background is AI-generated (ChatGPT, OpenAI)',
          !reqs.some(u => /img\/hero\//.test(u)) && await pg.evaluate(() => { const c = document.querySelector('footer .bgcred'), o = document.querySelector('footer .pcred');
            return !!c && c.offsetParent !== null && /ChatGPT/.test(c.textContent) && /OpenAI/.test(c.textContent) && (!o || o.offsetParent === null); }), JSON.stringify(reqs.filter(u => /img\/hero\//.test(u))));
      }
      // كل نص على سطح زجاجي (البطاقات، مربع البحث، الحبات، التذييل...) نحسبه مرة فوق أبيض كامل ومرة فوق أسود كامل، لأن الصورة تمر كلها ورا كل شي
      for (let y = 0; y <= 1; y += 0.25) { await pg.evaluate(f => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), y); await sleep(120); }
      await pg.evaluate(() => scrollTo(0, 0)); await sleep(200);
      const rd = await pg.evaluate(readable, 'body');
      // v2 المرحلة 2: الرئيسية ولوحة البحث بدون صورة، فكل نص فيها يُحسب على سطحه هنا (ولا واحد يعتمد على الهالة)؛ التذييل في لوحة البحث صار يُحسب هنا كذلك
      if (solid) ok(tag + ' | every text is AA on its solid surface, and none relies on the photo halo any more (' + rd.n + ' checked)', rd.n >= (page === 'home' ? 20 : 40) && rd.bad.length === 0 && rd.halo.length === 0, rd.bad.slice(0, 4).join(' ; ') + (rd.halo.length ? ' halo: ' + rd.halo.slice(0, 4).join(',') : ''));
      else ok(tag + ' | every text on a glass surface is AA even with pure white or pure black passing behind it (' + rd.n + ' checked; ' + rd.halo.length + ' on the photo itself, measured below)', rd.n >= (page === 'more' ? 7 : 21) && rd.bad.length === 0 && rd.halo.length > 3, rd.bad.slice(0, 4).join(' ; '));
    }
    // الطباعة ووضع التباين العالي: بدون صورة (صفحة أنواع الإقامة، فيها الأيقونات الزجاجية)
    await pg.goto(B + '/?p=types#types', { waitUntil: 'load' }); await sleep(600);
    await pg.emulateMediaType('print'); const pr = await pg.evaluate(() => getComputedStyle(document.body, '::before').display); await pg.emulateMediaType(null);
    // puppeteer ما يعرف prefers-contrast و forced-colors، فنطلبها من المتصفح مباشرة
    const cdp = await pg.target().createCDPSession();
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-contrast', value: 'more' }] });
    const hc = await pg.evaluate(() => [getComputedStyle(document.body, '::before').display, getComputedStyle(document.querySelector('.xt .ic.nzic,.type .ic.nzic,.step .n') || document.body, '::after').display]);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] }); const fc = await pg.evaluate(() => getComputedStyle(document.body, '::before').display);
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    ok('app background ' + scheme + ' ' + w + 'x' + h + ' | hidden when printing, when the visitor asks for more contrast (glass rims too), and with forced colours', pr === 'none' && hc[0] === 'none' && hc[1] === 'none' && fc === 'none', JSON.stringify({ pr, hc, fc }));
    ok('app background ' + scheme + ' ' + w + 'x' + h + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // الصورة كاملة: الطبقة بطول الصورة على عرض الشاشة، وتمر مع التمرير من أولها (فوق) لين آخرها (تحت الشاشة بالضبط) خلال أول أربع شاشات،
  // بنفس السرعة مهما طالت الصفحة (صفحات، 5 ديسمبر مساءً: ما تقفز لما يكبر المحتوى). كانت تُقاس في صفحة النتائج لأنها طويلة؛ v2 المرحلة 3:
  // النتائج صارت بدون صورة، فنقيس في صفحة الوجهات (فيها الصورة) بعد ما نطوّلها لست شاشات (نفس الآلية، نفس المسافات)
  const LONG = '/?p=d#destinations', tall = pg => pg.evaluate(() => { document.body.style.minHeight = (7 * innerHeight) + 'px'; });
  for (const [w, h, wide] of [[390, 844, 0], [768, 1024, 0], [844, 390, 1], [1366, 900, 1], [1920, 1080, 1]]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + LONG, { waitUntil: 'load' }); await tall(pg); await sleep(900);
    const at = async y => { const yy = await pg.evaluate(y => { scrollTo(0, y); return scrollY; }, y); await sleep(250);
      return pg.evaluate(yy => { const s = getComputedStyle(document.body, '::before'); const m = new DOMMatrix(s.transform === 'none' ? undefined : s.transform); return { y: yy, H: parseFloat(s.height), ty: Math.round(m.m42 * 10) / 10, vh: innerHeight, anim: s.animationName }; }, yy); };
    const max = await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const t0 = await at(0), t5 = await at(2 * h), t1 = await at(Math.min(4 * h, max)), t9 = await at(max);
    const want = t => (t.vh - t.H) * Math.min(1, t.y / (4 * t.vh));
    const H = Math.max(h, Math.round(wide ? w * 0.5628 : w * 3)), tag = 'app background ' + w + 'x' + h;
    ok(tag + ' | the layer is as tall as the photo at this width (' + H + 'px; at least the screen)', Math.abs(t0.H - H) <= 1.5, JSON.stringify(t0));
    ok(tag + ' | scrolling moves the photo from its top to its very bottom over the first four screens: top at the start, half way after two screens, its bottom edge on the screen bottom after four, and it stays there',
      t0.anim === 'nzpan' && Math.abs(t0.ty) <= 1 && Math.abs(t5.ty - want(t5)) <= 3 && Math.abs(t1.ty - want(t1)) <= 1.5 && Math.abs(t9.ty - want(t9)) <= 1.5 && (max < 4 * h || Math.abs(t9.ty - (t9.vh - t9.H)) <= 1.5), JSON.stringify([t0, t5, t1, t9]));
    ok(tag + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  { // المتصفح اللي ما يعرف الحركة المربوطة بالتمرير (فايرفوكس، سفاري قبل 26): signature.js يعطي نسبة النزول بنفس القاعدة (أربع شاشات)
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.evaluateOnNewDocument(() => { const f = CSS.supports.bind(CSS); CSS.supports = function (a, v) { return /animation-timeline/.test(String(a) + String(v)) ? false : f.apply(CSS, arguments); }; });
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await pg.goto(B + LONG, { waitUntil: 'load' }); await tall(pg); await sleep(800);
    const v = async y => { await pg.evaluate(y => scrollTo(0, y), y); await sleep(200); return pg.evaluate(() => [document.documentElement.classList.contains('nz-panjs'), document.documentElement.style.getPropertyValue('--nz-pan'), Math.round(scrollY)]); };
    const a = await v(0), m = await v(2 * 844), z = await v(4 * 844), e = await v(99999);
    ok('app background | without scroll-linked animation support, the script feeds the same share (0 at the top, 0.5 after two screens, 1 after four and after)', a[0] && +a[1] === 0 && Math.abs(+m[1] - 0.5) < 0.02 && +z[1] === 1 && +e[1] === 1 && z[2] === 4 * 844, JSON.stringify([a, m, z, e]));
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await pg.reload({ waitUntil: 'load' }); await sleep(600);
    ok('app background | ...and does nothing when the visitor asks for less motion', !(await pg.evaluate(() => document.documentElement.classList.contains('nz-panjs'))));
    await ctx.close();
  }
  { // الصور نفسها بدقتها الأصلية
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); await pg.goto(B + '/privacy.html', { waitUntil: 'load' });
    const dims = await pg.evaluate(async () => { const r = {}; for (const f of ['nuzul-bg.avif', 'nuzul-bg.webp', 'nuzul-bg.jpg', 'nuzul-bg-wide.avif', 'nuzul-bg-wide.webp', 'nuzul-bg-wide.jpg']) { const im = new Image(); im.src = '/img/bg/' + f; try { await im.decode(); r[f] = im.naturalWidth + 'x' + im.naturalHeight; } catch (e) { r[f] = 'error'; } } return r; });
    const want = f => f.endsWith('.avif') ? (f.includes('wide') ? '3344x1882' : '1448x4344') : (f.includes('wide') ? '1672x941' : '724x2172');
    ok('app background | AVIF at twice the original resolution for a sharper photo (tall 1448x4344, wide 3344x1882); WebP and JPEG fallbacks at the original size', Object.entries(dims).every(([f, d]) => d === want(f)), JSON.stringify(dims));
    await ctx.close();
  }
  // النص اللي على الصورة نفسها (العناوين وشروحها، سطر «نقارن لك بين»، الملاحظات، التذييل): نبدّل الصورة بأبيض كامل، أسوأ حالة ممكنة،
  // ونقيس لون الحرف ضد أفتح بكسل ملاصق له (لين بكسل واحد حوله). لازم 4.5:1 للنص العادي و3:1 للكبير
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1366, 900]]) for (const [page, url] of [['home', '/'], ['more', '/#more'], ['destinations', '/#destinations'], ['search', '/#search'], ['results', '/results.html?d=Dubai&n=%D8%AF%D8%A8%D9%8A']]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.evaluateOnNewDocument(() => { try { localStorage.setItem('nuzul_history', JSON.stringify([{ id: 'dubai|palace downtown|2030-01-10', city: 'dubai', d: 'Dubai', cityAr: 'دبي', cn: 'Dubai', n: 'Palace Downtown', ar: 'بالاس داون تاون', ci: '2030-01-10', co: '2030-01-12', a: 2, r: 1, ts: 1 }])); } catch (e) { } });
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900, deviceScaleFactor: 2 });
    await pg.goto(B + url, { waitUntil: 'load' }); await sleep(900);
    // نمر على الصفحة كلها أول، وننتظر الخطوط، عشان ما يتغير شي أثناء القياس
    for (let y = 0; y <= 1; y += 0.2) { await pg.evaluate(f => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), y); await sleep(150); }
    await pg.evaluate(() => document.fonts.ready); await sleep(300);
    // الشريط العلوي والسفلي الثابتين نخفيهم أثناء القياس (يتحركون مع التمرير، ومو هم المقصودين)
    await pg.addStyleTag({ content: 'html.sgx body::before,html.sgx body::after{background:#fff!important;animation:none!important;transform:none!important;-webkit-mask-image:none!important;mask-image:none!important}header,.sgx-bnav{visibility:hidden!important}.__nzh,.__nzh *{color:transparent!important;-webkit-text-fill-color:transparent!important}' });
    const list = await pg.evaluate(() => { const out = []; let i = 0; const H = s => /rgba\(7, 15, 31, 0\.95\)/.test(s);
      for (const e of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(e); if (!H(cs.textShadow) || (e.parentElement && H(getComputedStyle(e.parentElement).textShadow))) continue;
        const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || e.closest('[hidden]')) continue;
        let vis = true; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) vis = false; } if (!vis) continue;
        let lt = 1, big = true; const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        for (const d of [e, ...e.querySelectorAll('*')]) { if (![...d.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const s = getComputedStyle(d);
          const c = s.color.match(/[\d.]+/g).map(Number); lt = Math.min(lt, 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]));
          const fs = parseFloat(s.fontSize), fw = +s.fontWeight || 400; if (!(fs >= 24 || (fs >= 18.66 && fw >= 700))) big = false; }
        e.dataset.nzh = String(i++); out.push({ id: e.dataset.nzh, name: e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : ''), t: e.textContent.trim().slice(0, 24), lt, big }); }
      return out; });
    if (page === 'home' || page === 'search' || page === 'results') {
      // v2 المرحلة 2: ما فيه صورة في الرئيسية ولا لوحة البحث، فما فيه نص يحتاج الهالة (كان يُقاس هنا عنوان الرئيسية وعنوان البحث وسطر «نقارن لك بين»).
      //     v2 المرحلة 3: ونفس الشي صفحة النتائج (كان يُقاس هنا عنوانها على الصورة). كل نصوصها تُحسب على سطحها في فحص القراءة فوق (القسم 13)
      ok('app background halo ' + scheme + ' ' + w + ' ' + page + ' | no text here sits on the photo any more (v2 S2' + (page === 'results' ? '/S3' : '') + ': solid page), so none carries the photo halo; all of it is checked on its own surface above', list.length === 0, JSON.stringify(list.slice(0, 4)));
      ok('app background halo ' + scheme + ' ' + w + ' ' + page + ' | no page errors', errs.length === 0, errs[0] || '');
      await ctx.close(); continue;
    }
    const bad = []; let n = 0, skip = 0;
    for (const el of list) {
      const sel = '[data-nzh="' + el.id + '"]';
      // القص بإحداثيات الصفحة (مو الشاشة)، وداخل الجزء الظاهر بس
      const rc = await pg.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + scrollX, q.top + scrollY, q.width, q.height, scrollX, scrollY]; }, sel); await sleep(120);
      const x0 = Math.max(rc[4], rc[0] - 6), y0 = Math.max(rc[5], rc[1] - 6), clip = { x: x0, y: y0, width: Math.min(rc[4] + w - x0, rc[0] + rc[2] + 6 - x0), height: Math.min(rc[5] + h - y0, rc[1] + rc[3] + 6 - y0) };
      if (clip.width < 4 || clip.height < 4) { skip++; continue; }
      // لقطتين للنص (قبل وبعد) لازم يتطابقن، عشان نتأكد إن الصفحة ما تحركت بين لقطة النص ولقطة الهالة لحالها
      let A, Bm, same = false;
      for (let k = 0; k < 4 && !same; k++) {
        A = await pg.screenshot({ clip, encoding: 'base64', captureBeyondViewport: false });
        await pg.evaluate(s => document.querySelector(s).classList.add('__nzh'), sel); await sleep(40);
        Bm = await pg.screenshot({ clip, encoding: 'base64', captureBeyondViewport: false });
        await pg.evaluate(s => document.querySelector(s).classList.remove('__nzh'), sel); await sleep(40);
        same = A === await pg.screenshot({ clip, encoding: 'base64', captureBeyondViewport: false }); if (!same) await sleep(400);
      }
      if (!same) { skip++; continue; }
      const r = await pg.evaluate(async (a, bb, lt, big) => {
        const load = async s => { const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
        const IA = await load(a), IB = await load(bb), W = IA.width, Hh = IA.height, f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const L = d => { const o = new Float32Array(W * Hh); for (let i = 0; i < W * Hh; i++) o[i] = 0.2126 * f(d[i * 4]) + 0.7152 * f(d[i * 4 + 1]) + 0.0722 * f(d[i * 4 + 2]); return o; };
        const LA = L(IA.data), LB = L(IB.data), core = new Uint8Array(W * Hh); let nc = 0;
        for (let i = 0; i < W * Hh; i++) if (LA[i] - LB[i] > 0.25) { core[i] = 1; nc++; }
        if (nc < 20) return null;
        const ring = [];  // البكسلات الملاصقة للحرف: لين بكسلين جهاز (بكسل واحد بالقياس العادي)
        for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (core[i]) continue; let near = false;
          for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { if (Math.abs(dx) + Math.abs(dy) > 2) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < Hh && core[yy * W + xx]) { near = true; break; } }
          if (near) ring.push(LB[i]); }
        ring.sort((p, q) => p - q); const lr = ring[Math.min(ring.length - 1, Math.floor(ring.length * 0.99))];
        return { ratio: (lt + 0.05) / (lr + 0.05), need: big ? 3 : 4.5 };
      }, A, Bm, el.lt, el.big);
      if (!r) { skip++; continue; } n++;
      if (r.ratio < r.need) bad.push(el.name + ' "' + el.t + '" ' + r.ratio.toFixed(2) + '/' + r.need);
    }
    ok('app background halo ' + scheme + ' ' + w + ' ' + page + ' | every text placed on the photo itself stays AA even if the whole photo were white (' + n + ' of ' + list.length + ' measured, letter against the pixels right around it)', n >= (page === 'more' ? 2 : 3) && skip <= 1 && bad.length === 0, bad.slice(0, 4).join(' ; ') + (skip ? ' skipped ' + skip : ''));
    ok('app background halo ' + scheme + ' ' + w + ' ' + page + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // الأيقونات الزجاجية: نفس الرموز في نفس الأماكن، قطعة زجاج بحافة ذهبية ولمعة، والرمز بتدرّج ذهبي (غامق في الفاتح وفاتح في الداكن)
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(900);
    const ic = await pg.evaluate(() => { const defs = ['nzGoldD', 'nzGoldL'].every(id => { const g = document.getElementById(id); return g && g.tagName === 'linearGradient' && g.getAttribute('gradientUnits') === 'userSpaceOnUse'; });
      const tiles = [...document.querySelectorAll('.type .ic.nzic,.xt .ic.nzic,.step .n')].map(e => { const s = getComputedStyle(e), a = getComputedStyle(e, '::after'), v = e.querySelector('svg');
        return { rim: /gradient/.test(a.backgroundImage) && a.position === 'absolute', sheen: /radial-gradient/.test(s.backgroundImage), shadow: /inset/.test(s.boxShadow), stroke: v ? getComputedStyle(v).stroke : 'text' }; });
      const ck = [...document.querySelectorAll('.why .nz-ck')].map(e => getComputedStyle(e).stroke);
      return { defs, n: tiles.length, tiles, ck }; });
    const id = scheme === 'dark' ? 'nzGoldL' : 'nzGoldD';
    ok('glass icons ' + scheme + ' | stay types, services and steps are glass tiles (gold rim, sheen, depth), and the symbols are drawn in the ' + (scheme === 'dark' ? 'light' : 'deep') + ' gold gradient; the why-ticks in light gold',
      ic.defs && ic.n >= 14 && ic.tiles.every(t => t.rim && t.sheen && t.shadow && (t.stroke === 'text' || t.stroke.includes('#' + id))) && ic.ck.length === 3 && ic.ck.every(s => s.includes('#nzGoldL')), JSON.stringify(ic).slice(0, 600));
    await ctx.close();
  }

  // 14) الرئيسية (v2 المرحلة 2، 16 ديسمبر 2026، D1-01 وD4 R1/F1/F2/F9): تبدأ بالبحث. شريط كحلي فيه وعد نُزُل، وهو العنوان الرئيسي الوحيد
  //     (سطره الأول بخط العرض)، ومربع البحث تحته مباشرة في أول شاشة، ثم «وجهات هذا الموسم» صوراً بإطار ذهبي وأسماؤها على شريط كحلي،
  //     و«أضف لرحلتك» تحتها (كل خدمة تفتح بطاقتها). الوجهة تسأل عن التواريخ أول بدل ما تفتح النتائج بتواريخ ما اختارها الزائر.
  //     صفحة «بحث» (#search) لوحة عنوانها «ابحث عن فندق»، وزرها الأساسي والشارات فوق بعض. باقي الأقسام صفحات كما هي.
  //     كانت (5 ديسمبر، «التصوّر ٢»): شاشة وحدة بالصورة و«باقتك لهذا الموسم» بخط أميري، والوجهات أيقونات زجاج تفتح النتائج مباشرة، والبحث «اختر حجزك»
  for (const [w, h] of [[390, 844], [1366, 900]]) for (const lang of ['ar', 'en']) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/' + (lang === 'en' ? '#en' : ''), { waitUntil: 'load' }); await sleep(900);
    await pg.evaluate(() => document.fonts.ready);
    const tag = 'new home ' + w + ' ' + lang;
    const st = () => pg.evaluate(() => {
      const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const h1 = [...document.querySelectorAll('h1')].filter(vis), nav = document.getElementById('sgxNav'), nh = nav && nav.getClientRects().length ? nav.getBoundingClientRect().height : 0, box = document.getElementById('sform').getBoundingClientRect();
      return { sv: document.body.classList.contains('sgx-sv'), hash: location.hash, h1: h1.map(x => x.textContent.replace(/\s+/g, ' ').trim()),
        band: vis(document.getElementById('band')), bq: vis(document.getElementById('season')), hero: vis(document.querySelector('#main > .hero')), box: vis(document.getElementById('sform')), boxIn: box.top >= 0 && box.bottom <= innerHeight - nh + 1,
        lux: vis(document.getElementById('luxury')), dests: vis(document.getElementById('destinations')), foot: vis(document.querySelector('footer')),
        shown: [...document.querySelectorAll('#main > *')].filter(vis).map(x => x.id || x.className).join(','), nav: (document.querySelector('#sgxNav [aria-current]') || { dataset: {} }).dataset.n || '', vh: innerHeight }; });
    const s0 = await st();
    const want1 = lang === 'ar' ? 'قارن مواقع حجز الفنادق بالعربي، وبدون رسوم من عندنا.' : 'Compare hotel booking sites In Arabic, with no fees from us.', want2 = lang === 'ar' ? 'ابحث عن فندق' : 'Find a hotel';
    ok(tag + ' | home: the NUZUL promise is the only H1, the whole search card right under it on the first screen, then the season destinations; no old title, no other sections, no footer',
      !s0.sv && s0.band && s0.bq && !s0.hero && s0.box && s0.boxIn && s0.h1.length === 1 && s0.h1[0] === want1 && !s0.lux && !s0.dests && !s0.foot && s0.shown === 'band,wrap search,season' && (w > 900 || s0.nav === 'home'), JSON.stringify(s0));
    // السطر الأول بخط العرض في اللغتين (كان: العربي فقط بأميري)، والخط محمّل من الموقع نفسه
    const pf = await pg.evaluate(() => { const pl = document.querySelector('#bqH .nz-pl'), cs = getComputedStyle(pl), fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      return { fam: cs.fontFamily, w: cs.fontWeight, fs: parseFloat(cs.fontSize), loaded: [...document.fonts].some(f => f.status === 'loaded' && f.family.replace(/["']/g, '') === fam && String(f.weight) === cs.fontWeight) }; });
    ok(tag + ' | the first promise line is in the display face (' + (lang === 'ar' ? 'NZ Amiri' : 'Playfair Display') + '), loaded from the site, 32px or larger', (lang === 'ar' ? /^"?NZ Amiri/.test(pf.fam) : /^"?Playfair Display/.test(pf.fam)) && pf.loaded && pf.fs >= 32, JSON.stringify(pf));
    const t = await pg.evaluate(() => {
      const tiles = [...document.querySelectorAll('#bqGrid a.nz-bqi')], quick = [...document.querySelectorAll('#quick .qc')].map(q => q.textContent.trim());
      const r = tiles.map(a => a.getBoundingClientRect()), add = document.querySelector('#season .nz-bqs').getBoundingClientRect(), bottom = Math.max(...r.map(x => x.bottom));
      return { n: tiles.length, names: tiles.map(a => a.textContent.trim()), same: tiles.map(a => a.textContent.trim()).join('|') === quick.join('|'),
        sameH: r.every(x => Math.abs(x.height - r[0].height) < 1), addUnder: add.top >= bottom && add.top - bottom < 48,
        shineOff: tiles.every(a => getComputedStyle(a, '::before').animationName === 'none'),
        photos: tiles.every(a => { const i = a.querySelector('img'); return i && i.complete && i.naturalWidth > 0 && /\/img\/cities\/[a-z-]+\.webp$/.test(i.getAttribute('src')) && i.getAttribute('alt') === ''; }),
        hrefs: tiles.every(a => /^\/results\.html\?d=/.test(a.getAttribute('href'))),
        // D4 F2: الرابط نفسه (لو انفتح في تبويب جديد) ما يحمل تواريخ ما اختارها الزائر
        noDates: tiles.every(a => { const q = new URLSearchParams(a.getAttribute('href').split('?')[1] || ''); return !q.get('ci') && !q.get('co'); }),
        // D4 F9: الاسم على شريط كحلي (78٪) بخط 16 عريض أبيض؛ الإطار ذهبي 2px بشكل القوس (كان: زجاج بحافة متدرجة)
        label: tiles.every(a => { const c = getComputedStyle(a.querySelector('b')); return c.backgroundColor === 'rgba(11, 31, 58, 0.78)' && parseFloat(c.fontSize) >= 15 && +c.fontWeight >= 700 && c.color === 'rgb(255, 255, 255)'; }),
        rim: tiles.every(a => { const c = getComputedStyle(a); return c.borderTopWidth === '2px' && c.borderTopColor === 'rgb(241, 223, 180)' && parseFloat(c.borderTopLeftRadius) >= 50; }),
        sv: [...document.querySelectorAll('#bqSv button.nz-bqv')].map(x => x.textContent.trim()) }; });
    ok(tag + ' | season destinations: the same as the season list (' + t.n + '), each with its city photo in a gold arch and its name on a navy strip (16px bold white, D4 F9), each a link to its results that carries no dates the visitor did not choose (D4 F2)',
      t.n >= 5 && t.same && t.photos && t.hrefs && t.noDates && t.label && t.rim, JSON.stringify(t).slice(0, 500));
    ok(tag + ' | all season destinations are the same height (owner, 6 Dec), «add to your trip» right under them, and the shine is still when the visitor asks for less motion',
      t.n === 7 && t.sameH && t.addUnder && t.shineOff, JSON.stringify({ n: t.n, sameH: t.sameH, addUnder: t.addUnder, shineOff: t.shineOff }));
    ok(tag + ' | «add to your trip»: five services (flights, airport transfer, car, tours, travel eSIM)', t.sv.length === 5 && (lang === 'ar' ? t.sv[0] === 'طيران' && t.sv[4] === 'إنترنت السفر' : t.sv[0] === 'Flights' && t.sv[4] === 'Travel eSIM'), JSON.stringify(t.sv));
    // الخدمة تفتح صفحة «كل ما تحتاجه لرحلتك» (#extras) وبطاقتها مفتوحة (طيران = البطاقة الثانية)
    await pg.evaluate(() => document.querySelector('#bqSv button.nz-bqv').click()); await sleep(700);
    const ex = await pg.evaluate(() => { const vis = x => !!x && x.getClientRects().length > 0; const on = document.querySelector('#exGrid .xt.on'), all = [...document.querySelectorAll('#exGrid .xt')], e = document.querySelector('#exGrid .extra'); const r = e ? e.getBoundingClientRect() : null;
      return { hash: location.hash, shown: [...document.querySelectorAll('#main > *')].filter(vis).map(x => x.id).join(','), idx: all.indexOf(on), panel: !!e, inView: !!r && r.top < innerHeight && r.bottom > 0, links: e ? e.querySelectorAll('a[href]').length : 0 }; });
    ok(tag + ' | tapping «flights» opens the services page with the flights card open, its partner links in view', ex.hash === '#extras' && ex.shown === 'extras' && ex.idx === 1 && ex.panel && ex.inView && ex.links >= 1, JSON.stringify(ex));
    const exr = await pg.evaluate(readable, '#exGrid .xt.on');
    ok(tag + ' | the chosen service tile is readable (it was white text on white glass in light mode)', exr.n >= 1 && exr.bad.length === 0, JSON.stringify(exr).slice(0, 300));
    // الرجوع من صفحة الخدمات يرجّع للرئيسية
    await pg.goBack(); await sleep(600);
    const sb = await st();
    ok(tag + ' | Back from the services page returns to the home (promise, search card, season destinations)', !sb.sv && sb.bq && sb.box && sb.shown === 'band,wrap search,season' && sb.h1[0] === want1, JSON.stringify(sb));
    // صفحة «بحث»: من الشريط السفلي (جوال) أو زر «بحث» فوق (كمبيوتر)
    await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
    if (w < 900) await pg.click('#sgxNav [data-n="search"]'); else await pg.click('header nav a.sgx-hs');
    await sleep(700);
    const s1 = await st();
    const g = await pg.evaluate(() => { const go = document.getElementById('go'), cs = getComputedStyle(go), af = getComputedStyle(go, '::after');
      const bs = [...document.querySelectorAll('.wrap.search > .nz-badges span')].map(x => x.getBoundingClientRect());
      const q = document.querySelector('.wrap.search .quick'), f = document.querySelector('footer').getBoundingClientRect();
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      return { goPrimary: cs.backgroundImage === 'none' && af.content === 'none' && cs.backgroundColor === (dark ? 'rgb(241, 223, 180)' : 'rgb(11, 31, 58)') && cs.color === (dark ? 'rgb(11, 31, 58)' : 'rgb(255, 255, 255)') && go.getBoundingClientRect().height >= 56 && cs.borderTopLeftRadius === '12px',
        stacked: bs.length === 3 && bs[1].top >= bs[0].bottom && bs[2].top >= bs[1].bottom, quick: !!q && q.getClientRects().length > 0,
        footerBelow: Math.round(f.top + scrollY) >= innerHeight - 2, dest: document.activeElement && document.activeElement.id };
    });
    ok(tag + ' | search page (' + (w < 900 ? 'bottom bar' : 'header «search» button') + '): «' + want2 + '» heads the sheet over the search card; the band, the season destinations and the other sections hidden; the tab marked',
      s1.sv && s1.hash === '#search' && s1.hero && s1.box && !s1.band && !s1.bq && !s1.lux && s1.h1.length === 1 && s1.h1[0] === want2 && (w > 900 || s1.nav === 'search'), JSON.stringify(s1));
    ok(tag + ' | search page: the search button is the v2 primary button (navy with white text, or gold with navy text in dark; 56px, 12px radius; no glass or gradient), the three badges stacked one above the other, no season row, the footer starts below the screen',
      g.goPrimary && g.stacked && !g.quick && g.footerBelow, JSON.stringify(g));
    await pg.focus('#dest'); await sleep(150);
    const fz = await pg.evaluate(() => { const i = document.getElementById('dest'), ci = getComputedStyle(i), cw = getComputedStyle(i.closest('.f.dest'));
      return { focused: document.activeElement === i, outline: ci.outlineStyle, border: ci.borderTopColor, ring: ci.boxShadow, wrap: cw.boxShadow === 'none' && (cw.borderTopStyle === 'none' || parseFloat(cw.borderTopWidth) === 0) && cw.outlineStyle === 'none',
        ringColour: document.documentElement.getAttribute('data-theme') === 'dark' ? 'rgb(241, 223, 180)' : 'rgb(11, 31, 58)' }; });
    // v2 (16 ديسمبر): الحقل صار سطحاً فاتحاً في الفاتح، فالحلقة الذهبية (1.3:1 على الأبيض) صارت كحلية؛ في الداكن ذهبية. 3:1 وأكثر على سطح الحقل في الوضعين.
    //     المرحلة 2: خانة الوجهة هي الحقل نفسه (input بإطاره)، فالحلقة عليه، والغلاف حوله ما يرسم إطاراً ثانياً
    ok(tag + ' | search page: the destination field has no box drawn inside it when focused (owner, 6 Dec); the field itself gets the focus ring (v2: navy in light, gold in dark), and nothing around it draws a second one',
      fz.focused && fz.outline === 'none' && fz.border === fz.ringColour && fz.ring.includes(fz.ringColour) && fz.wrap, JSON.stringify(fz));
    // اقتراحات من أول حرف (طلب المالك 6 ديسمبر: «اضغط حرف يعطيني خيارات»): مدن ودول بأعلامها، فوق حقلي التواريخ والنزلاء، والضغط يعبّي الحقل
    await pg.keyboard.type(lang === 'ar' ? 'س' : 's'); await sleep(300);
    const sg = await pg.evaluate(() => { const box = document.getElementById('sg'), its = [...box.querySelectorAll('.sgi')];
      const onTop = its.every(it => { const r = it.getBoundingClientRect(); if (r.bottom > innerHeight) return true; const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && it.contains(e); });
      const cs = getComputedStyle(box), bg = cs.backgroundColor;
      return { open: !box.hidden, n: its.length, flags: its.every(it => { const f = it.querySelector('.fl'); return f && /\p{Regional_Indicator}{2}/u.test(f.textContent) && f.getAttribute('aria-hidden') === 'true'; }),
        country: its.some(it => /دولة|Country/.test(it.textContent)), onTop, solid: /^rgb\(/.test(bg), expanded: document.getElementById('dest').getAttribute('aria-expanded'), first: its[0] ? its[0].querySelector('b').textContent : '' }; });
    ok(tag + ' | search page: one letter shows city and country suggestions with their flags, on top of the fields below (they used to show behind them)',
      sg.open && sg.n >= 3 && sg.flags && sg.country && sg.onTop && sg.solid && sg.expanded === 'true', JSON.stringify(sg));
    await pg.evaluate(() => document.querySelector('#sg .sgi').click()); await sleep(250);
    const picked = await pg.evaluate(() => ({ v: document.getElementById('dest').value, open: !document.getElementById('sg').hidden }));
    ok(tag + ' | tapping a suggestion fills the field with it and closes the list', picked.v === sg.first && !picked.open, JSON.stringify({ picked, first: sg.first }));
    await pg.evaluate(() => { const i = document.getElementById('dest'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); }); await sleep(200);
    // الرجوع يرجّع للرئيسية
    await pg.goBack(); await sleep(600);
    const s2 = await st();
    ok(tag + ' | Back returns to the home (the promise and the search card, no sheet title)', !s2.sv && s2.bq && s2.box && !s2.hero && s2.h1[0] === want1, JSON.stringify(s2));
    // وجهة من الصور (D4 F2): بدون تواريخ مختارة تسأل عنها أول (لوحة التواريخ باسم الوجهة، والصفحة ما تتغير)، واختصار تواريخ يفتح نتائجها بها
    //     (كانت تفتح النتائج مباشرة بتواريخ ما اختارها الزائر)
    const u0 = pg.url(), name = await pg.evaluate(() => document.querySelector('#bqGrid a.nz-bqi b').textContent);
    await pg.evaluate(() => document.querySelector('#bqGrid a.nz-bqi').click()); await sleep(500);
    const ask = await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'), q = p && p.querySelector('.sgx-chip'); return { open: !!p && !p.hidden, title: (document.getElementById('sgxT') || {}).textContent || '', dest: document.getElementById('dest').value, a: q && q.getAttribute('data-a'), b: q && q.getAttribute('data-b') }; });
    const u1 = pg.url();
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load', timeout: 8000 }).catch(() => {}), pg.evaluate(() => document.querySelector('.sgx-panel .sgx-chip').click())]); await sleep(500);
    const u = await pg.evaluate(() => location.pathname + location.search), q = new URLSearchParams(u.split('?')[1] || '');
    ok(tag + ' | tapping the first season destination asks for dates first (the dates sheet titled with the city, still on the home), and a date shortcut then opens its results with those dates',
      ask.open && ask.title.includes(name) && ask.dest === name && u1 === u0 && /^\/results\.html\?d=/.test(u) && decodeURIComponent(u).includes(name) && !!ask.a && q.get('ci') === ask.a && q.get('co') === ask.b, JSON.stringify({ ask, u0, u1, u, name }));
    ok(tag + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  { // اللمعة (6 ديسمبر، طلب المالك «ملفتة للنظر مثل لمعة»): شريط ضوء يعبر وجهات الموسم السبع وحدة بعد وحدة من بداية السطر
    for (const lang of ['ar', 'en']) {
      const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
      await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
      await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
      await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
      await pg.goto(B + '/' + (lang === 'en' ? '#en' : ''), { waitUntil: 'load' }); await sleep(700);
      const sh = await pg.evaluate(() => { const an = document.getAnimations().filter(a => /^nzShine/.test(a.animationName)), tiles = [...document.querySelectorAll('#bqGrid a.nz-bqi')];
        return { n: an.length, tiles: tiles.length, names: [...new Set(an.map(a => a.animationName))], delays: an.map(a => a.effect.getTiming().delay).sort((x, y) => x - y), dur: an.map(a => a.effect.getTiming().duration), iters: [...new Set(an.map(a => a.effect.getTiming().iterations))],
          clipped: tiles.every(a => getComputedStyle(a).overflow === 'hidden'),
          props: [...new Set(an.flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k).filter(x => !['offset', 'computedOffset', 'easing', 'composite'].includes(x)))))] }; });
      // v2 (16 ديسمبر، D4 F15 وWCAG 2.2.2): اللمعة تمر مرة وحدة (تكرار واحد، 500ms أو أقل لكل أيقونة) بدل التكرار كل 4.8 ثانية بلا نهاية
      ok('shine ' + lang + ' | each season icon has a light band sweeping across it once (one iteration, 500ms or less), one after the other from the start of the line, moving by transform only, inside the icon',
        sh.n === 7 && sh.tiles === 7 && sh.names.length === 1 && sh.names[0] === (lang === 'ar' ? 'nzShineR' : 'nzShine') && sh.delays.join(',') === '0,200,400,600,800,1000,1200' && sh.dur.every(d => d > 0 && d <= 500) && sh.iters.length === 1 && sh.iters[0] === 1 && sh.clipped && sh.props.join(',') === 'transform', JSON.stringify(sh));
      await ctx.close();
    }
  }
  { // الروابط القديمة #sform تفتح صفحة البحث، ورابط قسم (#destinations) يفتح صفحة القسم (صفحات، 5 ديسمبر مساءً)
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.setViewport({ width: 1366, height: 900 });
    await pg.goto(B + '/#sform', { waitUntil: 'load' }); await sleep(800);
    const a = await pg.evaluate(() => [document.body.classList.contains('sgx-sv'), !!document.getElementById('sform').getClientRects().length]);
    // على جهاز بطيء (مثل CI) يكون القسم أحياناً معلّماً بحركة الدخول (nz-rv = translateY 18px)؛ الصفحة تظهره فوراً بدون حركة
    await pg.evaluate(() => { const s = document.getElementById('destinations'); s.classList.add('nz-rv'); s.classList.remove('nz-in'); location.hash = 'destinations'; }); await sleep(300);
    await pg.evaluate(() => document.getElementById('destinations').classList.add('nz-in')); await sleep(800);
    const d = await pg.evaluate(() => { const vis = x => !!x && x.getClientRects().length > 0; const s = document.getElementById('destinations'), r = s.getBoundingClientRect();
      return { sv: document.body.classList.contains('sgx-sv'), pg: document.body.classList.contains('nz-pg'), shown: [...document.querySelectorAll('#main > *')].filter(vis).map(x => x.id).join(','),
        top: Math.round(r.top), y: Math.round(scrollY), tr: getComputedStyle(s).transform, back: vis(s.querySelector('.nz-pgb')) }; });
    ok('new home | old #sform links open the search page; a section link opens that section as its own page, at the top, without the slide-in, with «‹ More» first',
      a[0] && a[1] && !d.sv && d.pg && d.shown === 'destinations' && d.y === 0 && d.top >= 40 && d.top <= 140 && d.tr === 'none' && d.back, JSON.stringify({ a, d }));
    await ctx.close();
  }

  // 15) صفحات (5 ديسمبر 2026 مساءً، طلب المالك: «المفروض تكون هذه الصفحة الرئيسية وعند الضغط على أي زر تتحول إلى صفحة أخرى»،
  //     واختياره «التصوّر ١: الصورة كاملة ثابتة» وتبويب «المزيد»)، مع ملاحظاته الثلاث (17:04): صورة الوجهة في النتائج، المربع الأسود، وصفحة الشركات على الجوال
  const SECS = ['luxury', 'destinations', 'deals', 'types', 'extras', 'business', 'how'];
  for (const [w, h] of [[390, 844], [1366, 768]]) for (const lang of ['ar', 'en']) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/' + (lang === 'en' ? '#en' : ''), { waitUntil: 'load' }); await sleep(800);
    const tag = 'pages ' + w + ' ' + lang;
    // زر «المزيد»: آخر الشريط السفلي (جوال)، ورابط في رأس الصفحة (كمبيوتر)
    const nv = await pg.evaluate(() => ({ items: [...document.querySelectorAll('#sgxNav a')].map(a => a.dataset.n), more: (document.querySelector('#sgxNav [data-n="more"]') || {}).textContent || '',
      hdr: !!document.querySelector('header nav a[href="#more"]') && document.querySelector('header nav a[href="#more"]').getClientRects().length > 0 }));
    ok(tag + ' | «More» is the fifth tab of the bottom bar' + (w > 900 ? ' and a link in the header' : ''), nv.items.join(',') === 'home,search,fav,trips,more' && nv.more === (lang === 'ar' ? 'المزيد' : 'More') && (w < 900 || nv.hdr), JSON.stringify(nv));
    if (w < 900) await pg.click('#sgxNav [data-n="more"]'); else await pg.click('header nav a[href="#more"]');
    await sleep(700);
    const mo = await pg.evaluate(() => { const vis = x => !!x && x.getClientRects().length > 0;
      const links = [...document.querySelectorAll('#more a.nz-mi')].filter(vis);
      const title = id => { const el = document.getElementById(id), hh = id === 'business' ? document.getElementById('bzH') : el && el.querySelector('h2'); return hh ? hh.textContent.replace(/\s+/g, ' ').trim() : ''; };
      return { hash: location.hash, shown: [...document.querySelectorAll('#main > *')].filter(vis).map(x => x.id).join(','), foot: vis(document.querySelector('footer')),
        hrefs: links.map(a => a.getAttribute('href').slice(1)), labels: links.every(a => a.textContent.trim() === title(a.getAttribute('href').slice(1)) && a.textContent.trim().length > 2),
        icons: links.every(a => a.querySelector('.ic svg')), nav: (document.querySelector('#sgxNav [aria-current]') || { dataset: {} }).dataset.n || '', focus: document.activeElement && document.activeElement.id }; });
    ok(tag + ' | «More» opens its page: seven glass buttons, one per section, each named by its section title, with the footer under them',
      mo.hash === '#more' && mo.shown === 'more' && mo.foot && mo.hrefs.join(',') === SECS.join(',') && mo.labels && mo.icons && (w > 900 || mo.nav === 'more'), JSON.stringify(mo));
    const mr = await pg.evaluate(readable, '#more');
    ok(tag + ' | «More» page text is AA over any part of the photo', mr.n >= 7 && mr.halo.length >= 1 && mr.bad.length === 0, JSON.stringify(mr).slice(0, 300));
    // كل زر يفتح صفحة قسمه: القسم بس (والتذييل)، من أول الصفحة، والعنوان مركّز، و«‹ المزيد» يرجّع خطوة
    const bad = [];
    for (const id of SECS) {
      await pg.click('#more a.nz-mi[href="#' + id + '"]'); await sleep(650);
      const sp = await pg.evaluate(id => { const vis = x => !!x && x.getClientRects().length > 0; const s = document.getElementById(id), hd = id === 'business' ? document.getElementById('bzH') : s.querySelector('h2');
        return { hash: location.hash, shown: [...document.querySelectorAll('#main > *')].filter(vis).map(x => x.id).join(','), y: Math.round(scrollY), foot: vis(document.querySelector('footer')),
          focus: document.activeElement === hd, back: vis(s.querySelector('.nz-pgb')), open: id !== 'business' || (s.classList.contains('open') && vis(document.getElementById('bzText'))) }; }, id);
      if (!(sp.hash === '#' + id && sp.shown === id && sp.y === 0 && sp.foot && sp.focus && sp.back && sp.open)) bad.push(id + ' ' + JSON.stringify(sp));
      await pg.click('#' + id + ' .nz-pgb'); await sleep(550);
      const bk = await pg.evaluate(() => [location.hash, history.length]);
      if (bk[0] !== '#more') bad.push(id + ' back → ' + bk[0]);
    }
    ok(tag + ' | each button opens its section as a page (only that section and the footer, at the top, its title focused; the business request already open), and «‹ More» goes back to «More»', bad.length === 0, bad.join(' | ').slice(0, 500));
    // الرئيسية من الشريط السفلي أو الشعار
    if (w < 900) await pg.click('#sgxNav [data-n="home"]'); else await pg.click('header a.logo');
    await sleep(600);
    const hm = await pg.evaluate(() => ({ pg: document.body.classList.contains('nz-pg'), sv: document.body.classList.contains('sgx-sv'), shown: [...document.querySelectorAll('#main > *')].filter(x => x.getClientRects().length).map(x => x.id || x.className).join(',') }));
    // v2 المرحلة 2: الرئيسية = الشريط بالوعد، مربع البحث، وجهات الموسم (كانت: شاشة وحدة فيها وجهات الموسم بس)
    ok(tag + ' | «Home» returns to the home (promise band, search card, season destinations)', !hm.pg && !hm.sv && hm.shown === 'band,wrap search,season', JSON.stringify(hm));
    ok(tag + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // الرئيسية على كل المقاسات (v2 المرحلة 2، 16 ديسمبر): مربع البحث كله في أول شاشة فوق الشريط السفلي، صف الوجهات داخل عرض الشاشة
  // (ينسحب جانبياً لحاله)، ما فيه تمرير جانبي للصفحة، بدون طبقة الصورة ولا تنزيلها؛ وفي آخر الصفحة كل خدمات «أضف لرحلتك» فوق الشريط السفلي.
  // كانت: الرئيسية شاشة وحدة على كل المقاسات، والصورة بعرض الشاشة ثابتة فوق الشريط السفلي بدون حواف (الجوال: نسختين تلتقي في السما)
  for (const [w, h] of [[320, 640], [360, 740], [375, 667], [390, 844], [430, 932], [768, 1024], [900, 600], [1024, 600], [1280, 640], [1366, 768], [1536, 730]]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/', { waitUntil: 'networkidle2' }); await sleep(700);
    const r = await pg.evaluate(() => { const cs = getComputedStyle(document.body, '::before'), af = getComputedStyle(document.body, '::after'), nav = document.getElementById('sgxNav'), nh = nav && nav.getClientRects().length ? nav.getBoundingClientRect().height : 0;
      const box = document.getElementById('sform').getBoundingClientRect(), gEl = document.getElementById('bqGrid'), g = gEl.getBoundingClientRect(), tiles = [...gEl.querySelectorAll('a.nz-bqi')].map(x => x.getBoundingClientRect());
      const files = performance.getEntriesByType('resource').map(e => e.name.split('/').pop().split('?')[0]).filter(n => /nuzul-bg/.test(n));
      return { vh: innerHeight, nh: Math.round(nh), photo: (cs.display !== 'none' && cs.content !== 'none') || (af.display !== 'none' && af.content !== 'none'), boxTop: Math.round(box.top), boxBottom: Math.round(box.bottom),
        grid: [Math.round(g.left), Math.round(g.right)], rowOk: getComputedStyle(gEl).overflowX !== 'visible' || tiles.every(t => t.left >= 0 && t.right <= innerWidth), n: tiles.length,
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth, files }; });
    await pg.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(300);
    const z = await pg.evaluate(() => { const nav = document.getElementById('sgxNav'), top = nav && nav.getClientRects().length ? nav.getBoundingClientRect().top : innerHeight, sv = [...document.querySelectorAll('#bqSv .nz-bqv')].map(x => x.getBoundingClientRect().bottom);
      return { n: sv.length, svBottom: Math.round(Math.max(...sv)), navTop: Math.round(top) }; });
    ok('pages home ' + w + 'x' + h + ' | the whole search card is on the first screen above the bottom bar, the destinations row stays inside the width (it scrolls sideways on its own), the page does not scroll sideways, no photo layer and no photo downloaded; at the end of the page every service sits above the bottom bar',
      r.boxTop >= 0 && r.boxBottom <= r.vh - r.nh + 1 && r.n === 7 && r.grid[0] >= 0 && r.grid[1] <= w && r.rowOk && r.over <= 0 && !r.photo && r.files.length === 0 && z.n === 5 && z.svBottom <= z.navTop + 1, JSON.stringify([r, z]));
    await ctx.close();
  }
  { // ١) صورة الوجهة أعلى النتائج («ال Banner»): تغطي الشريط من وسطها بدون تكرار (كانت بمقاسها الأصلي من الزاوية ومكررة)
    const api = { query: { pages: { 1: { title: 'Dubai', pageimage: 'Dubai_skyline.jpg', imagerepository: 'shared', thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Dubai_skyline.jpg/1280px-Dubai_skyline.jpg', width: 1280, height: 720 },
      imageinfo: [{ thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Dubai_skyline.jpg/1280px-Dubai_skyline.jpg', width: 4000, height: 2250, mime: 'image/jpeg', extmetadata: { Artist: { value: 'Test' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] } } } };
    const jpg = require('fs').readFileSync(require('path').join(__dirname, '..', 'img', 'bg', 'nuzul-bg-wide.jpg'));
    for (const [w, h, theme] of [[1280, 640, 'light'], [1536, 730, 'dark'], [390, 844, 'light']]) {
      const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
      await pg.setRequestInterception(true);
      pg.on('request', r => { const u = r.url(); if (u.startsWith(B)) return r.continue();
        if (/wikipedia\.org\/w\/api\.php/.test(u)) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(api) });
        if (/upload\.wikimedia\.org/.test(u)) return r.respond({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: jpg });
        r.abort(); });
      await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
      await pg.evaluateOnNewDocument(t => { try { localStorage.setItem('nuzul_theme', t); } catch (e) {} }, theme);
      await pg.goto(B + '/results.html?d=Dubai&n=Dubai&ci=2026-12-10&co=2026-12-13&a=2&r=1', { waitUntil: 'networkidle2' }); await sleep(1200);
      const t = await pg.evaluate(() => { const e = document.getElementById('top'), cs = getComputedStyle(e); return { img: /upload\.wikimedia\.org/.test(e.style.backgroundImage), size: cs.backgroundSize, pos: cs.backgroundPosition, rep: cs.backgroundRepeat }; });
      ok('results banner ' + w + ' ' + theme + ' | the destination photo covers the banner from its centre, once (not at its own size from the corner, repeated)',
        t.img && t.size === 'cover, cover' && t.pos === '50% 50%, 50% 50%' && t.rep === 'no-repeat, no-repeat', JSON.stringify(t));
      await ctx.close();
    }
  }
  { // ٢) «المربع الأسود»: صندوق «كمّل من وين وقفت» في الوضع الداكن صار شفاف (كان كحلي مصمت بعرض الصفحة)
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.setViewport({ width: 1366, height: 768 });
    await pg.evaluateOnNewDocument(() => { try { localStorage.setItem('nuzul_theme', 'dark'); localStorage.setItem('nuzul_last', JSON.stringify({ d: 'Madinah', n: 'Madinah', name: 'المدينة', ci: '2026-12-10', co: '2026-12-13', a: 2, r: 1, ts: Date.now() }));
      localStorage.setItem('nuzul_history', JSON.stringify([{ id: 'x', city: 'dubai', d: 'Dubai', n: 'Atlantis The Royal', ci: '2026-12-10', co: '2026-12-13', a: 2, r: 1, ts: Date.now() }])); } catch (e) {} });
    await pg.goto(B + '/#search', { waitUntil: 'networkidle2' }); await sleep(700);
    const k = await pg.evaluate(() => { const e = document.getElementById('nzkeep'), cs = getComputedStyle(e); return { vis: e.getClientRects().length > 0, bg: cs.backgroundColor, img: cs.backgroundImage, cards: e.querySelectorAll('.c').length }; });
    ok('dark box | dark mode: the «pick up where you left off» box is see-through (only its cards are glass), on the search page', k.vis && k.bg === 'rgba(0, 0, 0, 0)' && k.img === 'none' && k.cards >= 2, JSON.stringify(k));
    await ctx.close();
  }
  { // ٣) طلبات الشركات على الجوال: كل خانة 16px أو أكبر (سفاري الآيفون يكبّر الصفحة ويحرّكها مع أي خانة أصغر)،
    //    والصورة خلفها ما تتحرك لما يكبر المحتوى (تفتح الطلب أو تطلع النتيجة): مكانها يعتمد على النزول بس
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await pg.goto(B + '/#business', { waitUntil: 'networkidle2' }); await sleep(700);
    const trAt = async y => { await pg.evaluate(y => window.scrollTo(0, y), y); await sleep(250); return pg.evaluate(() => { const m = getComputedStyle(document.body, '::before').transform.match(/matrix\(([^)]+)\)/); return m ? +m[1].split(',')[5] : 0; }); };
    const sh0 = await pg.evaluate(() => document.documentElement.scrollHeight), t0 = await trAt(300);
    await pg.evaluate(() => document.querySelector('#bzEx button').click()); await sleep(1500);
    const sh1 = await pg.evaluate(() => document.documentElement.scrollHeight), t1 = await trAt(300);
    const f = await pg.evaluate(() => [...document.querySelectorAll('#business input, #business select, #business textarea')].filter(e => e.getClientRects().length && e.type !== 'checkbox')
      .map(e => (e.id || e.dataset.k || e.tagName) + ':' + parseFloat(getComputedStyle(e).fontSize)).filter(x => +x.split(':').pop() < 16));
    const n = await pg.evaluate(() => [...document.querySelectorAll('#business input, #business select, #business textarea')].filter(e => e.getClientRects().length).length);
    ok('business on a phone | every field is 16px or more (' + n + ' fields), so the iPhone does not zoom and shift the page when one is tapped', n >= 20 && f.length === 0, f.slice(0, 6).join(', '));
    ok('business on a phone | the photo behind does not jump when the page grows (' + sh0 + ' → ' + sh1 + 'px): same place at the same scroll', sh1 > sh0 + 1000 && Math.abs(t1 - t0) <= 0.5 && t0 < -1, JSON.stringify({ t0, t1 }));
    await ctx.close();
  }
  console.log(out.join('\n')); console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length);
  if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1;
  await b.close();
})();
function innerWidthOf(w) { return w; }

// كل نص ظاهر داخل root: نسبة التباين أقل شي مع كل لون ممكن يكون وراه (WCAG AA). يتخطى: النص فوق صورة، الطبقات الشفافة الثابتة
// فوق محتوى يتحرك، الأزرار المعطلة، والإيموجي (لونه مو لون النص).
function readable(rootSel) {
  const root = document.querySelector(rootSel) || document.body, SKIP = 'skip', halo = [],
    PHOTO = getComputedStyle(document.documentElement).getPropertyValue('--nz-appbg').trim() === '1';  // خلفية التطبيق: الصورة تمر كلها ورا كل سطح
  const parse = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1]; };
  const stopsOf = s => (String(s).match(/rgba?\([^)]+\)/g) || []).map(parse);
  const blend = (t, b) => [t[0] * t[3] + b[0] * (1 - t[3]), t[1] * t[3] + b[1] * (1 - t[3]), t[2] * t[3] + b[2] * (1 - t[3]), 1];
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const memo = new Map();
  const behind = x => {
    if (!x || x.nodeType !== 1) return [[255, 255, 255, 1]];
    // الصورة ممكن يكون أي جزء منها ورا السطح (تمر مع التمرير): نحسب فوق أفتح وأغمق لون ممكن
    if (x === document.documentElement && PHOTO) return [[255, 255, 255, 1], [0, 0, 0, 1]];
    if (memo.has(x)) return memo.get(x);
    const s = getComputedStyle(x), c = parse(s.backgroundColor) || [0, 0, 0, 0];
    // طبقات الخلفية من الأعلى للأسفل؛ تدرّج خطي كل ألوانه صلبة يغطي اللي تحته
    const layers = []; let d = 0, cur = '';
    for (const ch of s.backgroundImage === 'none' ? '' : s.backgroundImage) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { layers.push(cur.trim()); cur = ''; } else cur += ch; }
    if (cur.trim()) layers.push(cur.trim());
    let r;
    if (layers.some(L => /url\(/.test(L))) r = SKIP;
    else {
      const solid = L => !/radial|conic/.test(L) && stopsOf(L).length > 0 && stopsOf(L).every(g => g[3] >= 1);
      // التوهّج الدائري الخفيف (ذهبي/فيروزي بشفافية 7–16٪) يتغيّر حسب المكان، فما يدخل هنا؛ فحص البكسل يغطيه
      let base;
      if (c[3] >= 1 || layers.some(solid)) base = [c[3] >= 1 ? c : [0, 0, 0, 1]];
      // لوحة ثابتة شبه معتمة (مثل لوحة النزلاء: 90٪ في الفاتح و82٪ في الداكن): نحسبها فوق أسوأ خلفيتين ممكنة، الأسود والأبيض
      else if (s.position === 'fixed') base = c[3] >= 0.8 ? [blend(c, [0, 0, 0, 1]), blend(c, [255, 255, 255, 1])] : SKIP;
      else { const below = behind(x.parentElement); base = below === SKIP ? SKIP : below.map(b => c[3] > 0 ? blend(c, b) : b); }
      if (base === SKIP) r = SKIP;
      else {
        for (const L of layers.slice().reverse()) {
          if (/radial/.test(L)) continue;
          const st = stopsOf(L).filter(g => g[3] > 0); if (!st.length) continue;
          // تدرّج خطي كل نقاطه فيها لون يغطي الصندوق كله: اللي تحته ما يبان لحاله (مثل الزجاج الأبيض 86–93٪ فوق خلفية الصورة)
          if (solid(L)) base = st; else if (!/conic/.test(L) && stopsOf(L).every(g => g[3] > 0)) base = [].concat(...base.map(b => st.map(g => blend(g, b)))); else base = base.concat(...base.map(b => st.map(g => blend(g, b))));
          const seen = new Set(); base = base.filter(v => { const k = v.slice(0, 3).map(Math.round).join(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 32);
        }
        r = base;
      }
    }
    memo.set(x, r); return r;
  };
  // صورة تحت النص (img، أو خلفية صورة مثل الواجهة اللي مربع البحث فوقها): الخلفية الحقيقية صورة، فتُقاس بالبكسل مو هنا
  //     الصور المحسوبة هي اللي داخل نفس الجزء المفحوص فقط (صفحة مفتوحة فوق الرئيسية تغطي صورة الواجهة)
  //     (أسهم القوائم وأيقونات SVG المضمّنة مو صور: نتجاهل الحقول وأي خلفية data:image/svg)
  const imgs = [...root.querySelectorAll('img,video,canvas'), ...[...root.querySelectorAll('*')].filter(x => !/^(SELECT|INPUT|TEXTAREA|BUTTON)$/.test(x.tagName) && /url\((?!"?data:image\/svg)/.test(getComputedStyle(x).backgroundImage))]
    .map(i => [i, i.getBoundingClientRect()]).filter(([i, q]) => q.width > 20 && q.height > 20);
  const over = (q, p) => Math.max(0, Math.min(q.right, p.right) - Math.max(q.left, p.left)) * Math.max(0, Math.min(q.bottom, p.bottom) - Math.max(q.top, p.top)) > 0.5 * q.width * q.height;
  // النص أو أي حاوية شفافة فوقه (مثل صف الوجهات اللي ينسحب جانبياً داخل مربع البحث) فوق صورة
  const onPhoto = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const q = x.getBoundingClientRect(); if (q.width > 2 && imgs.some(([i, p]) => !x.contains(i) && over(q, p))) return true; const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] >= 1) return false; } return false; };
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '');
  const bad = []; let n = 0;
  for (const e of root.querySelectorAll('*')) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(e.tagName) || e.closest('svg')) continue;
    const text = [...e.childNodes].filter(t => t.nodeType === 3).map(t => t.textContent.trim()).join(' ').trim();
    if (!text || /^[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\s]+$/u.test(text)) continue;
    const rc = e.getBoundingClientRect(); if (rc.width <= 2 || rc.height <= 2) continue;
    if (e.closest('[inert],[hidden],:disabled,[aria-disabled="true"]')) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\(50%\)/.test(cs.clipPath)) continue;
    let op = 1, gone = false; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const s = getComputedStyle(x); op *= parseFloat(s.opacity); if (s.display === 'none' || s.visibility === 'hidden') gone = true; }
    if (gone || op < 0.05) continue;
    const tc = parse(cs.color); if (!tc || tc[3] === 0 || /rgba\(0, 0, 0, 0\)/.test(cs.webkitTextFillColor || '')) continue;
    if (parseFloat(cs.fontSize) < 1 || onPhoto(e)) continue;
    // نص على الصورة نفسها بهالة كحلية: يُقاس بالبكسل على صورة بيضاء كاملة (القسم 13)
    if (/rgba\(7, 15, 31, 0\.95\)/.test(cs.textShadow)) { halo.push(name(e)); continue; }
    const bg = behind(e); if (bg === SKIP) continue;
    const size = parseFloat(cs.fontSize), weight = +cs.fontWeight || 400, need = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    let min = 99; for (const b of bg) { const t = blend([tc[0], tc[1], tc[2], tc[3] * op], b); min = Math.min(min, ratio(t, b)); }
    n++;
    if (min < need - 0.02) bad.push(name(e.parentElement) + ' > ' + name(e) + ' "' + text.slice(0, 24) + '" ' + min.toFixed(2) + '/' + need);
  }
  return { n, bad, halo };
}
