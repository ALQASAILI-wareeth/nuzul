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
    await pg.goto(B + '/results.html?d=Dubai&a=3&r=2&ca=0,17', { waitUntil: 'load' }); await sleep(700);
    const r = await pg.evaluate(() => {
      const pcs = [...document.querySelectorAll('#cards .pc')], hs = pcs.map(x => Math.round(x.getBoundingClientRect().height));
      const ctas = pcs.map(x => Math.round(x.querySelector('.cta').getBoundingClientRect().height));
      const note = (document.getElementById('sgxFN') || {}).textContent || '';
      const st = pcs.map(x => x.querySelector('.pst').className);
      const e = getComputedStyle(document.getElementById('editBtn'));
      return { n: pcs.length, same: new Set(hs).size === 1, ctas: new Set(ctas).size === 1, note: /Booking\.com/.test(note) && /Expedia/.test(note), bk: st[2].includes('part') && st[3].includes('part'), eg: !st[0].includes('part'), editBg: e.backgroundColor };
    });
    ok(w + ' results | 4 site cards, same height, same button height', r.n === 4 && r.same && r.ctas, JSON.stringify(r));
    ok(w + ' results | filter note says which sites get the filters', r.note);
    ok(w + ' results | Booking.com and Agoda flagged for rooms, Hotels.com not', r.bk && r.eg);
    ok(w + ' results | edit button is solid (readable on the dark header)', r.editBg === 'rgb(255, 255, 255)', r.editBg);
    const links = await pg.evaluate(() => [...document.querySelectorAll('#cards .cta')].map(a => decodeURIComponent(decodeURIComponent(a.href))));
    ok(w + ' results | children and ages reach every site', /children=1_0,2_17|children=1_0%2C2_17/.test(links[0]) && /children=1_0,2_17/.test(links[1]) && /childrenAges=0,17/.test(links[2]) && /childrenAges=0,17/.test(links[3]), links.map(l => l.slice(0, 60)).join(' | '));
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
    // مع خلفية التطبيق الصفحة نفسها صورة، فالوضع يبان في البطاقات: زجاج أبيض في الفاتح وكحلي في الداكن
    const bg = await pg.evaluate(() => { const c = getComputedStyle(document.querySelector('.pc')); return c.backgroundColor + ' | ' + c.backgroundImage; });
    ok('theme ' + scheme + ' device | results cards match the theme', want === 'dark' ? /^rgb\(15, 26, 46\)|rgba\(17, 28, 48, 0\.8\)/.test(bg) : /rgba\(255, 255, 255, 0\.93\)/.test(bg), bg.slice(0, 110));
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
    ok('app | bottom bar: home, search, favourites, my trips', nav === 'home,search,fav,trips', nav);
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
      return { open: !sh.hidden, full: Math.round(r.height) >= innerHeight - 2 && Math.round(r.width) === innerWidth, backStart: x.left > innerWidth / 2, fav: f && f.getAttribute('aria-pressed'), rows: p.querySelectorAll('.shd dl > div').length, cta: !document.getElementById('shcta').classList.contains('hide'), sites: p.querySelectorAll('.sha').length, nav: getComputedStyle(document.getElementById('sgxNav')).display }; });
    ok('app | hotel page: full screen, back on the start side (RTL), saved favourite shown, 5 summary rows, 4 sites, bar visible, bottom nav hidden', hp.open && hp.full && hp.backStart && hp.fav === 'true' && hp.rows === 5 && hp.cta && hp.sites === 4 && hp.nav === 'none', JSON.stringify(hp));
    await pg.evaluate(() => document.getElementById('shfv').click()); await sleep(250);
    const unf = await pg.evaluate(() => [document.getElementById('shfv').getAttribute('aria-pressed'), JSON.parse(localStorage.getItem('nuzul_favs')).length]);
    ok('app | heart on the hotel page removes the favourite', unf[0] === 'false' && unf[1] === 0, unf.join(' '));
    await pg.evaluate(() => document.getElementById('shgo').click()); await sleep(1100);
    const sc = await pg.evaluate(() => { const q = document.querySelector('#shp .shq').getBoundingClientRect(); return { top: Math.round(q.top), hide: document.getElementById('shcta').classList.contains('hide'), focus: document.activeElement.classList.contains('sha') }; });
    ok('app | "choose a booking site" scrolls to the sites, hides the bar, focuses the first site', sc.top < 300 && sc.hide && sc.focus, JSON.stringify(sc));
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
    for (const [name, url, open, root] of [['home', '/', '', 'body'], ['home, business form open', '/', '#business .nz-fold', '#business'], ['favourites', '/', '#sgxNav [data-n="fav"]', '#sgxView'],
      ['my trips', '/', '#sgxNav [data-n="trips"]', '#sgxView'], ['results', R, '', 'body'], ['results, edit search open', R, '#editBtn', 'body'], ['hotel page', R, '.hc + .hc', '#sh'],
      // 4 ديسمبر (مراجعة كل الحالات): لوحة التواريخ، لوحة النزلاء مع طفلين وخانات الأعمار، رسالة خطأ البحث، ووجهة غير معروفة
      ['home, dates panel open', '/', '#sgxHD', '.sgx-panel'], ['home, guests panel with two children', '/', ['#sgxHG', '.sgx-row[data-k="kids"] button[data-s="1"]', '.sgx-row[data-k="kids"] button[data-s="1"]'], '.sgx-panel'],
      ['home, search error shown', '/', '#go', 'body'], ['results, unknown destination', '/results.html?d=Qwxzvbnmlk', '', 'body'],
      ['hotel page, around-the-hotel list open', R, ['.hc + .hc', '#pmh'], '#sh'], ['trip guide', '/guide.html#h=Palace%20Downtown&ha=%D8%A8%D8%A7%D9%84%D8%A7%D8%B3%20%D8%AF%D8%A7%D9%88%D9%86%20%D8%AA%D8%A7%D9%88%D9%86&c=Dubai&cr=%D8%AF%D8%A8%D9%8A&ci=2030-01-10&co=2030-01-13&ad=2&rm=1', '', 'body']]) {
      await pg.goto(B + url, { waitUntil: 'load' }); await sleep(900);
      for (const sel of [].concat(open || [])) { await pg.evaluate(s => document.querySelector(s).click(), sel); await sleep(700); }
      const r = await pg.evaluate(readable, root);
      ok(scheme + ' ' + w + ' | ' + name + ' | every visible text is readable on its background (AA), ' + r.n + ' checked', r.n > 3 && r.bad.length === 0, r.bad.slice(0, 4).join(' ; '));
    }
    ok(scheme + ' ' + w + ' | readability pages: no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  // 11) مربع البحث الشفاف فوق صورة الواجهة (طلب المالك 2 ديسمبر): المربع كله فوق الصورة، تحته شريط منها، والسطر اللي بعده تحت الصورة،
  //     الخانات زجاج شفاف ونصها أبيض، ورسالة «اكتب المدينة» تطلع فوق المربع بدون ما يتغيّر طوله
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1366, 900]]) for (const lang of ['ar', 'en']) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) ? r.continue() : r.abort()));
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/' + (lang === 'en' ? '#en' : ''), { waitUntil: 'load' }); await sleep(900);
    await pg.evaluate(() => { location.hash = 'search'; }); await sleep(400);
    const tag = 'search glass ' + scheme + ' ' + w + ' ' + lang;
    const g = await pg.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect(), hero = r('.hero'), box = r('.sbox'), head = r('.hero .wrap'), trust = r('.wrap.search > .trust');
      const a = c => { const m = c.match(/rgba?\(([^)]+)\)/); const v = m ? m[1].split(',').map(Number) : [0, 0, 0, 1]; return v.length > 3 ? v[3] : 1; };
      const f = [...document.querySelectorAll('.sbox .sgx-field, .sbox .f.dest')].map(x => getComputedStyle(x));
      return { photo: document.querySelector('.hero').classList.contains('has-img') || /url\(/.test(getComputedStyle(document.body, '::before').backgroundImage), top: Math.round(box.top - head.bottom), under: Math.round(hero.bottom - box.bottom), trust: Math.round(trust.top - hero.bottom), trustBox: Math.round(trust.top - box.bottom),
        alpha: Math.max(...f.map(x => a(x.backgroundColor))), white: [...document.querySelectorAll('.sbox .sgx-field b, #dest')].every(x => { const m = getComputedStyle(x).color.match(/rgba?\(([^)]+)\)/); const v = m ? m[1].split(',').map(Number) : []; return v[0] === 255 && v[1] === 255 && v[2] === 255 && (v.length < 4 || v[3] >= 0.75); }), h: Math.round(box.height) };
    });
    // من 5 ديسمبر: الصورة خلفية الصفحة كلها وصفحة البحث فيها العنوان ثم الصندوق ثم سطر «نقارن لك بين»
    ok(tag + ' | whole box on the photo under the title, the next line starts below the box', g.photo && g.top >= 8 && g.trustBox >= 4, JSON.stringify(g));
    ok(tag + ' | fields are see-through glass with white text', g.alpha <= 0.35 && g.white, JSON.stringify(g));
    await pg.evaluate(() => { document.getElementById('dest').value = ''; document.getElementById('go').click(); }); await sleep(250);
    const e = await pg.evaluate(() => { const x = document.getElementById('err'), r = x.getBoundingClientRect(), box = document.querySelector('.sbox').getBoundingClientRect(); return { shown: getComputedStyle(x).display !== 'none' && r.height > 0, above: Math.round(box.top - r.bottom), inside: r.left >= 0 && r.right <= innerWidth, h: Math.round(box.height) }; });
    ok(tag + ' | "type the city" shows above the box and the box keeps its height', e.shown && e.above >= 4 && e.inside && e.h === g.h, JSON.stringify(e));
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
    ok('guide | following "back to your hotel" opens that same hotel with the dates, guests, rooms and children kept', bk.path === '/results.html' && bk.open && /بالاس داون تاون|Palace Downtown/.test(bk.name) && /2 بالغين|2 adults/.test(bk.sum) && /طفلين|طفلان|2 أطفال|2 children/.test(bk.sum) && /(5|٥)/.test(bk.sum) && /(9|٩)/.test(bk.sum), JSON.stringify(bk));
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
    for (const [page, url] of [['home', '/'], ['search', '/?p=search#search'], ['results', '/results.html?d=Dubai&n=%D8%AF%D8%A8%D9%8A']]) {
      reqs.length = 0;
      await pg.goto(B + url, { waitUntil: 'load' }); await sleep(900);
      const tag = 'app background ' + scheme + ' ' + w + 'x' + h + ' ' + page;
      const g = await pg.evaluate(() => { const s = getComputedStyle(document.body, '::before');
        return { pos: s.position, z: s.zIndex, top: s.top, hgt: parseFloat(s.height), vh: innerHeight, size: s.backgroundSize, rep: s.backgroundRepeat, img: s.backgroundImage, anim: s.animationName, tf: s.transform,
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth, html: getComputedStyle(document.documentElement).backgroundColor }; });
      ok(tag + ' | one fixed layer behind everything, at least the screen height, cover, no repeat, navy under it while it loads; still (no movement) when the visitor asks for less motion',
        g.pos === 'fixed' && g.z === '-1' && g.top === '0px' && g.hgt >= g.vh && /cover/.test(g.size) && /no-repeat/.test(g.rep) && g.html === 'rgb(11, 31, 58)' && g.over <= 0 && g.anim === 'none' && g.tf === 'none', JSON.stringify(g));
      // بالطول: الصورة الطويلة؛ بالعرض: النسخة العريضة. ينزل ملف واحد بس (AVIF)، والثاني ما ينطلب. وما فيه أي طبقة تعتيم فوق الصورة
      const want = w > h ? 'nuzul-bg-wide' : 'nuzul-bg', other = w > h ? 'nuzul-bg' : 'nuzul-bg-wide';
      ok(tag + ' | the right photo for the screen shape (' + want + '), only its AVIF is downloaded, and nothing is laid over it (no darkening layer)',
        g.img.includes(want + '.avif') && !/svg\+xml|gradient/.test(g.img) && reqs.some(u => u.endsWith('/img/bg/' + want + '.avif')) && !reqs.some(u => /\/img\/bg\/[\w-]+\.(webp|jpg)$/.test(u) || u.endsWith('/img/bg/' + other + '.avif')), JSON.stringify(reqs.filter(u => /img\/(bg|hero)\//.test(u))));
      if (page === 'home') {
        ok(tag + ' | the old bridge photo is not downloaded any more, and the footer says the background is AI-generated (ChatGPT, OpenAI)',
          !reqs.some(u => /img\/hero\//.test(u)) && await pg.evaluate(() => { const c = document.querySelector('footer .bgcred'), o = document.querySelector('footer .pcred');
            return !!c && c.offsetParent !== null && /ChatGPT/.test(c.textContent) && /OpenAI/.test(c.textContent) && (!o || o.offsetParent === null); }), JSON.stringify(reqs.filter(u => /img\/hero\//.test(u))));
      }
      // كل نص على سطح زجاجي (البطاقات، مربع البحث، الحبات، التذييل...) نحسبه مرة فوق أبيض كامل ومرة فوق أسود كامل، لأن الصورة تمر كلها ورا كل شي
      for (let y = 0; y <= 1; y += 0.25) { await pg.evaluate(f => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), y); await sleep(120); }
      await pg.evaluate(() => scrollTo(0, 0)); await sleep(200);
      const rd = await pg.evaluate(readable, 'body');
      ok(tag + ' | every text on a glass surface is AA even with pure white or pure black passing behind it (' + rd.n + ' checked; ' + rd.halo.length + ' on the photo itself, measured below)', rd.n > (page === 'search' ? 5 : 20) && rd.bad.length === 0 && rd.halo.length > 3, rd.bad.slice(0, 4).join(' ; '));
    }
    // الطباعة ووضع التباين العالي: بدون صورة (على الواجهة، فيها الأيقونات الزجاجية)
    await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(600);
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
  // الصورة كاملة: الطبقة بطول الصورة على عرض الشاشة، وتمر مع التمرير من أولها (فوق) لين آخرها (تحت الشاشة بالضبط)
  for (const [w, h, wide] of [[390, 844, 0], [768, 1024, 0], [844, 390, 1], [1366, 900, 1], [1920, 1080, 1]]) {
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await pg.setViewport({ width: w, height: h, hasTouch: w < 900, isMobile: w < 900 });
    await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(900);
    const at = async f => { await pg.evaluate(f => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), f); await sleep(250);
      return pg.evaluate(() => { const s = getComputedStyle(document.body, '::before'); const m = new DOMMatrix(s.transform === 'none' ? undefined : s.transform); return { H: parseFloat(s.height), ty: Math.round(m.m42 * 10) / 10, vh: innerHeight, anim: s.animationName }; }); };
    const t0 = await at(0), t5 = await at(0.5), t1 = await at(1);
    const H = Math.max(h, Math.round(wide ? w * 0.5628 : w * 3)), tag = 'app background ' + w + 'x' + h;
    ok(tag + ' | the layer is as tall as the photo at this width (' + H + 'px; at least the screen)', Math.abs(t0.H - H) <= 1.5, JSON.stringify(t0));
    ok(tag + ' | scrolling moves the photo from its top to its very bottom: top at the start, half way in the middle, its bottom edge on the screen bottom at the end',
      t0.anim === 'nzpan' && Math.abs(t0.ty) <= 1 && Math.abs(t5.ty - (t0.vh - t0.H) / 2) <= 3 && Math.abs(t1.ty - (t1.vh - t1.H)) <= 1.5, JSON.stringify([t0, t5, t1]));
    ok(tag + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  { // المتصفح اللي ما يعرف الحركة المربوطة بالتمرير (فايرفوكس، سفاري قبل 26): signature.js يعطي نسبة النزول
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.evaluateOnNewDocument(() => { const f = CSS.supports.bind(CSS); CSS.supports = function (a, v) { return /animation-timeline/.test(String(a) + String(v)) ? false : f.apply(CSS, arguments); }; });
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await pg.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(800);
    const v = async f => { await pg.evaluate(f => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), f); await sleep(200); return pg.evaluate(() => [document.documentElement.classList.contains('nz-panjs'), document.documentElement.style.getPropertyValue('--nz-pan')]); };
    const a = await v(0), m = await v(0.5), z = await v(1);
    ok('app background | without scroll-linked animation support, the script feeds the scroll share (0 at the top, 0.5 half way, 1 at the end)', a[0] && +a[1] === 0 && Math.abs(+m[1] - 0.5) < 0.02 && +z[1] === 1, JSON.stringify([a, m, z]));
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
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[390, 844], [1366, 900]]) for (const [page, url] of [['home', '/'], ['search', '/#search'], ['results', '/results.html?d=Dubai&n=%D8%AF%D8%A8%D9%8A']]) {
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
    await pg.addStyleTag({ content: 'html.sgx body::before{background:#fff!important;animation:none!important;transform:none!important}header,.sgx-bnav{visibility:hidden!important}.__nzh,.__nzh *{color:transparent!important;-webkit-text-fill-color:transparent!important}' });
    const list = await pg.evaluate(() => { const out = []; let i = 0; const H = s => /rgba\(6, 16, 34, 0\.95\)/.test(s);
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
    ok('app background halo ' + scheme + ' ' + w + ' ' + page + ' | every text placed on the photo itself stays AA even if the whole photo were white (' + n + ' of ' + list.length + ' measured, letter against the pixels right around it)', n >= 3 && skip <= 1 && bad.length === 0, bad.slice(0, 4).join(' ; ') + (skip ? ' skipped ' + skip : ''));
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

  // 14) الرئيسية الجديدة (5 ديسمبر 2026، اعتماد المالك «التصوّر ٢»): أول شاشة الصورة كاملة وعليها «باقتك لهذا الموسم» بخط أميري،
  //     ووجهات الموسم أيقونات زجاج فيها صورة المدينة واسمها (كل وحدة تفتح نتائجها)، و«أضف لرحلتك» (كل خدمة تفتح بطاقتها).
  //     شريط الحجز صار في صفحة «بحث» (#search) بعنوان «اختر حجزك»، وزره زجاج شفاف والشارات فوق بعض. باقي الأقسام تحت أول شاشة كما هي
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
      const h1 = [...document.querySelectorAll('h1')].filter(vis);
      return { sv: document.body.classList.contains('sgx-sv'), hash: location.hash, h1: h1.map(x => x.textContent.trim()), h1font: h1[0] ? getComputedStyle(h1[0]).fontFamily : '',
        bq: vis(document.getElementById('season')), hero: vis(document.querySelector('#main > .hero')), box: vis(document.getElementById('sform')),
        lux: vis(document.getElementById('luxury')), dests: vis(document.getElementById('destinations')),
        below: (() => { const x = [...document.querySelectorAll('#main > section:not(.nz-bq), #nzkeep')].filter(vis)[0]; return x ? Math.round(x.getBoundingClientRect().top + scrollY) : -1; })(),
        nav: (document.querySelector('#sgxNav [aria-current]') || { dataset: {} }).dataset.n || '', vh: innerHeight }; });
    const s0 = await st();
    const want1 = lang === 'ar' ? 'باقتك لهذا الموسم' : 'Your picks this season', want2 = lang === 'ar' ? 'اختر حجزك' : 'Choose your stay';
    ok(tag + ' | home: the first screen is the photo with «' + want1 + '» only (no search box, no old title), the other sections start below it',
      !s0.sv && s0.bq && !s0.hero && !s0.box && s0.h1.length === 1 && s0.h1[0] === want1 && s0.lux && s0.dests && s0.below >= s0.vh - 2 && (w > 900 || s0.nav === 'home'), JSON.stringify(s0));
    if (lang === 'ar') ok(tag + ' | the title is in the Amiri font, loaded from the site', /NZ Amiri/.test(s0.h1font) && await pg.evaluate(() => document.fonts.check('700 42px "NZ Amiri"', 'باقتك')), s0.h1font);
    const t = await pg.evaluate(() => {
      const tiles = [...document.querySelectorAll('#bqGrid a.nz-bqi')], quick = [...document.querySelectorAll('#quick .qc')].map(q => q.textContent.trim());
      return { n: tiles.length, names: tiles.map(a => a.textContent.trim()), same: tiles.map(a => a.textContent.trim()).join('|') === quick.join('|'),
        photos: tiles.every(a => { const i = a.querySelector('img'); return i && i.complete && i.naturalWidth > 0 && /\/img\/cities\/[a-z-]+\.webp$/.test(i.getAttribute('src')) && i.getAttribute('alt') === ''; }),
        hrefs: tiles.every(a => /^\/results\.html\?d=/.test(a.getAttribute('href'))), glass: tiles.every(a => /gradient/.test(getComputedStyle(a, '::after').backgroundImage)),
        sv: [...document.querySelectorAll('#bqSv button.nz-bqv')].map(x => x.textContent.trim()) }; });
    ok(tag + ' | season icons: the same destinations as the season list (' + t.n + '), each with its city photo and name in a glass frame with a gold rim, each a link to its results',
      t.n >= 5 && t.same && t.photos && t.hrefs && t.glass, JSON.stringify(t).slice(0, 400));
    ok(tag + ' | «add to your trip»: five services (flights, airport transfer, car, tours, travel eSIM)', t.sv.length === 5 && (lang === 'ar' ? t.sv[0] === 'طيران' && t.sv[4] === 'إنترنت السفر' : t.sv[0] === 'Flights' && t.sv[4] === 'Travel eSIM'), JSON.stringify(t.sv));
    // الخدمة تفتح بطاقتها في «كل ما تحتاجه لرحلتك» (طيران = البطاقة الثانية)
    await pg.evaluate(() => document.querySelector('#bqSv button.nz-bqv').click()); await sleep(500);
    const ex = await pg.evaluate(() => { const on = document.querySelector('#exGrid .xt.on'), all = [...document.querySelectorAll('#exGrid .xt')], e = document.querySelector('#exGrid .extra'); const r = e ? e.getBoundingClientRect() : null;
      return { idx: all.indexOf(on), panel: !!e, inView: !!r && r.top < innerHeight && r.bottom > 0, links: e ? e.querySelectorAll('a[href]').length : 0 }; });
    ok(tag + ' | tapping «flights» opens the flights card in the services section, with its partner links, in view', ex.idx === 1 && ex.panel && ex.inView && ex.links >= 1, JSON.stringify(ex));
    // صفحة «بحث»: من الشريط السفلي (جوال) أو زر «بحث» فوق (كمبيوتر)
    await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
    if (w < 900) await pg.click('#sgxNav [data-n="search"]'); else await pg.click('header nav a.sgx-hs');
    await sleep(700);
    const s1 = await st();
    const g = await pg.evaluate(() => { const go = document.getElementById('go'), cs = getComputedStyle(go), af = getComputedStyle(go, '::after');
      const bs = [...document.querySelectorAll('.wrap.search > .nz-badges span')].map(x => x.getBoundingClientRect());
      const q = document.querySelector('.wrap.search .quick'), f = document.querySelector('footer').getBoundingClientRect();
      return { goGlass: /rgba\(255, 255, 255, 0\.2/.test(cs.backgroundImage) && /gradient/.test(af.backgroundImage) && cs.color === 'rgb(255, 255, 255)',
        stacked: bs.length === 3 && bs[1].top >= bs[0].bottom && bs[2].top >= bs[1].bottom, quick: !!q && q.getClientRects().length > 0,
        footerBelow: Math.round(f.top + scrollY) >= innerHeight - 2, dest: document.activeElement && document.activeElement.id };
    });
    ok(tag + ' | search page (' + (w < 900 ? 'bottom bar' : 'header «search» button') + '): «' + want2 + '» over the booking bar, the home screen and other sections hidden, the tab marked',
      s1.sv && s1.hash === '#search' && s1.hero && s1.box && !s1.bq && !s1.lux && s1.h1.length === 1 && s1.h1[0] === want2 && (w > 900 || s1.nav === 'search'), JSON.stringify(s1));
    ok(tag + ' | search page: the search button is see-through glass with a gold rim and white text, the three badges stacked one above the other, no season row, the footer starts below the screen',
      g.goGlass && g.stacked && !g.quick && g.footerBelow, JSON.stringify(g));
    // الرجوع يرجّع للرئيسية
    await pg.goBack(); await sleep(600);
    const s2 = await st();
    ok(tag + ' | Back returns to the home screen', !s2.sv && s2.bq && !s2.box && s2.h1[0] === want1, JSON.stringify(s2));
    // وجهة من الأيقونات تفتح نتائجها
    const name = await pg.evaluate(() => document.querySelector('#bqGrid a.nz-bqi b').textContent);
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load', timeout: 8000 }).catch(() => {}), pg.evaluate(() => document.querySelector('#bqGrid a.nz-bqi').click())]); await sleep(500);
    const u = await pg.evaluate(() => location.pathname + location.search);
    ok(tag + ' | tapping the first season icon opens its results', /^\/results\.html\?d=/.test(u) && decodeURIComponent(u).includes(name), u + ' ' + name);
    ok(tag + ' | no page errors', errs.length === 0, errs[0] || '');
    await ctx.close();
  }
  { // الروابط القديمة #sform تفتح صفحة البحث، ورابط قسم (#destinations) يرجّع للرئيسية وينزل له
    const ctx = await b.createBrowserContext(); const pg = await ctx.newPage();
    await pg.setRequestInterception(true); pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    await pg.setViewport({ width: 1366, height: 900 });
    await pg.goto(B + '/#sform', { waitUntil: 'load' }); await sleep(800);
    const a = await pg.evaluate(() => [document.body.classList.contains('sgx-sv'), !!document.getElementById('sform').getClientRects().length]);
    // على جهاز بطيء (مثل CI) يكون القسم أحياناً معلّماً بحركة الدخول (nz-rv = translateY 18px) قبل ما يظهر، وبعد النزول يضيف مراقب الظهور nz-in؛
    // نثبّت هالتسلسل عشان الفحص يكون نفسه كل مرة: لو النزول حسب الإزاحة، القسم يطلع فوق الشاشة 18px بعد ما تخلص الحركة
    await pg.evaluate(() => { const s = document.getElementById('destinations'); s.classList.add('nz-rv'); s.classList.remove('nz-in'); location.hash = 'destinations'; }); await sleep(300);
    await pg.evaluate(() => document.getElementById('destinations').classList.add('nz-in')); await sleep(800);
    const d = await pg.evaluate(() => { const r = document.getElementById('destinations').getBoundingClientRect(); return [document.body.classList.contains('sgx-sv'), Math.round(r.top)]; });
    ok('new home | old #sform links open the search page; a section link goes back home and lands on the section\'s real top, even while its slide-in is pending', a[0] && a[1] && !d[0] && d[1] >= -2 && d[1] <= 2, JSON.stringify({ a, d }));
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
    if (/rgba\(6, 16, 34, 0\.95\)/.test(cs.textShadow)) { halo.push(name(e)); continue; }
    const bg = behind(e); if (bg === SKIP) continue;
    const size = parseFloat(cs.fontSize), weight = +cs.fontWeight || 400, need = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    let min = 99; for (const b of bg) { const t = blend([tc[0], tc[1], tc[2], tc[3] * op], b); min = Math.min(min, ratio(t, b)); }
    n++;
    if (min < need - 0.02) bad.push(name(e.parentElement) + ' > ' + name(e) + ' "' + text.slice(0, 24) + '" ' + min.toFixed(2) + '/' + need);
  }
  return { n, bad, halo };
}
