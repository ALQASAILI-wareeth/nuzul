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
    const bg = await pg.evaluate(() => getComputedStyle(document.body).backgroundColor);
    ok('theme ' + scheme + ' device | results background matches the theme', want === 'dark' ? bg === 'rgb(11, 18, 34)' : bg === 'rgb(248, 245, 239)', bg);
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
  console.log(out.join('\n')); console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length);
  if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1;
  await b.close();
})();
function innerWidthOf(w) { return w; }
