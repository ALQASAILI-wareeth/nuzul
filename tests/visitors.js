// نُزُل — «زائر من كل بلد»: لغة المتصفح، منطقته الزمنية، ساعة جهازه، شاشته، وخدمات محجوبة في بلده
// كل زائر يدخل الموقع الساعة 11:50 مساءً بتوقيته في آخر يوم من السنة (31 ديسمبر 2026)، عشان أي غلط في «اليوم» و«باكر» يبان.
// التشغيل: BASE=http://127.0.0.1:8765 node tests/visitors.js
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const B = process.env.BASE || 'http://localhost:8765';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = []; const ok = (n, c, x) => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));
const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };

// [البلد كما يظهر في التقرير، لغة المتصفح، المنطقة الزمنية، الشاشة، لغة الموقع]
const PROFILES = [
  ['UAE, Arabic browser', 'ar-AE', 'Asia/Dubai', 'phone', 'ar'],
  ['Saudi Arabia, Arabic browser', 'ar-SA', 'Asia/Riyadh', 'phone', 'ar'],
  ['Egypt, Arabic browser', 'ar-EG', 'Africa/Cairo', 'phone', 'ar'],
  ['Morocco, French browser', 'fr-MA', 'Africa/Casablanca', 'desktop', 'ar'],
  ['United Kingdom', 'en-GB', 'Europe/London', 'desktop', 'en'],
  ['USA west coast', 'en-US', 'America/Los_Angeles', 'phone', 'en'],
  ['Hawaii (UTC-10)', 'en-US', 'Pacific/Honolulu', 'phone', 'ar'],
  ['American Samoa (UTC-11)', 'en-US', 'Pacific/Pago_Pago', 'phone', 'en'],
  ['Kiribati, Line Islands (UTC+14)', 'en-GB', 'Pacific/Kiritimati', 'phone', 'ar'],
  ['New Zealand (summer time)', 'en-NZ', 'Pacific/Auckland', 'phone', 'en'],
  ['Australia (summer time)', 'en-AU', 'Australia/Sydney', 'desktop', 'ar'],
  ['India (UTC+5:30), Hindi browser', 'hi-IN', 'Asia/Kolkata', 'phone', 'en'],
  ['Nepal (UTC+5:45), Nepali browser', 'ne-NP', 'Asia/Kathmandu', 'phone', 'ar'],
  ['Pakistan, Urdu browser', 'ur-PK', 'Asia/Karachi', 'phone', 'ar'],
  ['Bangladesh, Bengali digits', 'bn-BD', 'Asia/Dhaka', 'phone', 'en'],
  ['Iran (UTC+3:30), Persian browser', 'fa-IR', 'Asia/Tehran', 'phone', 'ar'],
  ['Thailand, Buddhist calendar', 'th-TH', 'Asia/Bangkok', 'phone', 'en'],
  ['China', 'zh-CN', 'Asia/Shanghai', 'desktop', 'en'],
  ['Japan', 'ja-JP', 'Asia/Tokyo', 'phone', 'ar'],
  ['South Korea', 'ko-KR', 'Asia/Seoul', 'phone', 'en'],
  ['Indonesia', 'id-ID', 'Asia/Jakarta', 'phone', 'ar'],
  ['Malaysia', 'ms-MY', 'Asia/Kuala_Lumpur', 'phone', 'en'],
  ['Turkey, Turkish browser', 'tr-TR', 'Europe/Istanbul', 'phone', 'ar'],
  ['Russia', 'ru-RU', 'Europe/Moscow', 'desktop', 'en'],
  ['Germany', 'de-DE', 'Europe/Berlin', 'phone', 'ar'],
  ['France', 'fr-FR', 'Europe/Paris', 'phone', 'en'],
  ['Brazil', 'pt-BR', 'America/Sao_Paulo', 'phone', 'ar'],
  ['Mexico', 'es-MX', 'America/Mexico_City', 'phone', 'en'],
  ['Newfoundland (UTC-3:30)', 'en-CA', 'America/St_Johns', 'desktop', 'ar'],
  ['Chile (summer time)', 'es-CL', 'America/Santiago', 'phone', 'en'],
  ['Kenya, Swahili browser', 'sw-KE', 'Africa/Nairobi', 'phone', 'ar'],
];
const VIEW = { phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, desktop: { width: 1366, height: 900 } };

// اللحظة المطلوبة بتوقيت الزائر → وقت عالمي
function offsetMin(tz, ms) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o = {}; f.formatToParts(new Date(ms)).forEach(x => { o[x.type] = x.value; });
  return (Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) - ms) / 60000;
}
function localToUtc(tz, y, mo, d, h, mi) {
  let t = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 3; i++) t = Date.UTC(y, mo - 1, d, h, mi) - offsetMin(tz, t) * 60000;
  return t;
}
const TODAY = '2026-12-31', CI = '2027-01-01', CO = '2027-01-04';

// ساعة الجهاز: نثبتها على اللحظة المطلوبة وتمشي عادي بعدها
function fakeClock(target) {
  const R = Date, off = target - R.now();
  function D(...a) { if (!new.target) return new R(R.now() + off).toString(); return a.length ? new R(...a) : new R(R.now() + off); }
  D.prototype = R.prototype; D.now = () => R.now() + off; D.UTC = R.UTC; D.parse = R.parse;
  Object.setPrototypeOf(D, R); globalThis.Date = D;
}

// فحص الصفحة الظاهرة: كلمات برمجية، أرقام أو تقويم غير متوقع، صفحة أعرض من الشاشة، صور مكسورة
function scan() {
  const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  // v2 (16 Dec 2026, D3-06 and owner decision 10): the dates panel has a deliberate Hijri line, marked .nz-hj. A Hijri year is accepted
  // there only, in Western digits; a Hijri (or Buddhist) year anywhere else still counts as a calendar leaking from the browser.
  const texts = [], hijri = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) { const el = n.parentElement; if (!el || el.closest('script,style,noscript,template')) continue; const t = n.nodeValue.trim(); if (t && vis(el)) (el.closest('.nz-hj') ? hijri : texts).push(t); }
  const all = texts.join(' | '), hj = hijri.join(' | ');
  const bad = ((all + ' | ' + hj).match(/\b(undefined|NaN|Invalid Date|\[object Object\])\b|\bnull\b/g) || []).slice(0, 3);
  // أرقام بخطوط ما يستخدمها الموقع (تايلندي، ديفاناغاري، بنغالي، فارسي) وسنوات بالتقويم البوذي أو الهجري
  const digits = ((all + ' | ' + hj).match(/[๐-๙०-९০-৯۰-۹]+/g) || []).slice(0, 3);
  const years = (all.match(/\b25[67]\d\b|\b144[0-9]\b|[٢][٥][٦٧][٠-٩]|[١][٤][٤][٠-٩]/g) || []).slice(0, 3);
  // the Hijri lines themselves: Western digits only, Umm al-Qura years 1448-1449 (Dec 2026 to Dec 2027), never a Buddhist year
  const hijriBad = (hj.match(/[٠-٩]|\b25[67]\d\b/g) || []).slice(0, 3);
  const se = document.scrollingElement;
  const over = se.scrollWidth - window.innerWidth;
  const broken = [...document.images].filter(i => vis(i) && i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map(i => i.getAttribute('src').slice(0, 60)).slice(0, 3);
  return { bad, digits, years, hijri: hijri.length, hijriYears: (hj.match(/\b144[89]\b/g) || []).length, hijriBad, over, broken, lang: document.documentElement.lang, dir: document.documentElement.dir, chars: all.length };
}
const why = s => { const w = [];
  if (s.bad.length) w.push('shows ' + s.bad.join(', ')); if (s.digits.length) w.push('foreign digits ' + s.digits.join(' '));
  if (s.years.length) w.push('other-calendar year ' + s.years.join(' ')); if (s.hijriBad.length) w.push('Hijri line not in Western digits or not Hijri ' + s.hijriBad.join(' '));
  if (s.over > 1) w.push('page ' + s.over + 'px wider than the screen');
  if (s.broken.length) w.push('broken image ' + s.broken.join(', ')); if (s.chars < 40) w.push('page almost empty'); return w; };

(async () => {
  const byLang = {};
  PROFILES.forEach(x => { (byLang[x[1]] = byLang[x[1]] || []).push(x); });
  let tested = 0;
  for (const L of Object.keys(byLang)) {
    const b = await p.launch({ executablePath: CHROME, args: ['--no-sandbox', '--lang=' + L], env: Object.assign({}, process.env, { LANG: L.replace('-', '_') + '.UTF-8' }) });
    for (const [label, , tz, view, site] of byLang[L]) {
      tested++;
      const tag = label + ' [' + L + ', ' + tz + ', ' + view + ', site in ' + (site === 'ar' ? 'Arabic' : 'English') + ']';
      const cx = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext());
      const pg = await cx.newPage(); pg._e = []; pg._bad = [];
      pg.on('pageerror', e => pg._e.push(String(e.message).split('\n')[0].slice(0, 90)));
      pg.on('response', r => { try { const u = new URL(r.url()); if (u.origin === new URL(B).origin && r.status() >= 400) pg._bad.push(r.status() + ' ' + u.pathname); } catch (e) {} });
      await pg.emulateTimezone(tz);
      await pg.evaluateOnNewDocument(fakeClock, localToUtc(tz, 2026, 12, 31, 23, 50));
      await pg.setViewport(VIEW[view]);
      await pg.setRequestInterception(true);
      pg.on('request', r => { let h = ''; try { h = new URL(r.url()).hostname; } catch (e) {}
        if (/(^|\.)wikipedia\.org$/.test(h) || (h === 'commons.wikimedia.org' && /\/w\/api/.test(r.url()))) return r.respond({ status: 200, headers: H, body: '{"query":{"pages":{}}}' });
        if (/wikimedia\.org$|cloudflareinsights\.com$|fonts\.googleapis\.com$|fonts\.gstatic\.com$/.test(h)) return r.abort();
        r.continue(); });
      try {
        // 1) الرئيسية، ونختار لغة الموقع (الافتراضي عربي، والإنجليزي من الزر أو #en)
        await pg.goto(B + '/' + (site === 'en' ? '#en' : ''), { waitUntil: 'networkidle2' }); await sleep(350);
        const clock = await pg.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); });
        ok(tag + ' | the visitor\'s clock is 31 Dec 2026, 23:50 local time', /^2026-12-31 23:5\d$/.test(clock), clock);
        let s = await pg.evaluate(scan);
        ok(tag + ' | home: site language and direction', s.lang === site && s.dir === (site === 'ar' ? 'rtl' : 'ltr'), s.lang + '/' + s.dir);
        ok(tag + ' | home: nothing broken on the screen', !why(s).length, why(s).join('; '));

        // 2) صفحة البحث: التواريخ الافتراضية (باكر بتوقيت الزائر، 3 ليالي)، والتقويم يبدأ من اليوم
        await pg.evaluate(() => { location.hash = 'search'; }); await sleep(450);
        // v2 Stage 3 (D4 F2, no silent dates): the default stay (tomorrow, 3 nights, in the visitor's own time) is what the date field holds,
        // and the search link carries no date the visitor did not choose (the results page then suggests that same stay)
        const link = await pg.evaluate(site => { const d = document.getElementById('dest'); d.value = site === 'ar' ? 'إسطنبول' : 'Istanbul'; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true }));
          const g = document.getElementById('go'); return g ? g.getAttribute('href') : ''; }, site);
        const q = new URLSearchParams((link || '').split('?')[1] || ''), fd = await pg.evaluate(() => [document.getElementById('cin').value, document.getElementById('cout').value]);
        ok(tag + ' | search: default stay is tomorrow (1 Jan 2027) for 3 nights in the visitor\'s own time, and the search link carries no date until the visitor picks one', fd[0] === CI && fd[1] === CO && !q.has('ci') && !q.has('co') && !!q.get('d'), 'field ' + fd.join('>') + ' link ci=' + q.get('ci') + ' co=' + q.get('co'));
        const btn = await pg.evaluateHandle(() => [...document.querySelectorAll('.sgx-dates')].find(x => x.getBoundingClientRect().height > 0) || null).then(h => h.asElement());
        if (btn) {
          await btn.click(); await sleep(500);
          const cal = await pg.evaluate((site) => {
            const days = [...document.querySelectorAll('.sgx-cal .sgx-d')]; const first = days.find(x => !x.disabled);
            const prev = document.querySelector('.sgx-cal .sgx-d[data-d="2026-12-30"]');
            const heads = [...document.querySelectorAll('.sgx-cal .sgx-m h3')].slice(0, 2).map(h => h.textContent);
            const wd = [...document.querySelectorAll('.sgx-cal .sgx-wd span')].slice(0, 7).map(x => x.textContent).join('');
            const chips = [...document.querySelectorAll('.sgx-chip')].map(c => c.getAttribute('data-a') + '>' + c.getAttribute('data-b'));
            const script = site === 'ar' ? /[ء-ي]/ : /^[\sA-Za-z0-9]+$/;
            return { first: first && first.getAttribute('data-d'), prevOff: !!(prev && prev.disabled), heads, headsOk: heads.length > 0 && heads.every(h => script.test(h)), wdOk: site === 'ar' ? /[ء-ي]/.test(wd) : /^[A-Za-z]+$/.test(wd), chips };
          }, site);
          ok(tag + ' | calendar: first open day is today (31 Dec), yesterday is closed', cal.first === TODAY && cal.prevOff, 'first=' + cal.first + ' yesterdayClosed=' + cal.prevOff);
          ok(tag + ' | calendar: month and weekday names in the site language, not the browser\'s', cal.headsOk && cal.wdOk, cal.heads.join(' / '));
          ok(tag + ' | calendar: quick picks start today or later and end after they start', cal.chips.length > 0 && cal.chips.every(c => { const [a, b2] = c.split('>'); return a >= TODAY && b2 > a; }), cal.chips.join(' '));
          s = await pg.evaluate(scan); ok(tag + ' | calendar: nothing broken on the screen', !why(s).length, why(s).join('; '));
          // v2 (D3-06): the Hijri line is there for every visitor, whatever the browser's own calendar, in Western digits (Umm al-Qura 1448/1449)
          ok(tag + ' | calendar: the Hijri second line shows Umm al-Qura years in Western digits, and only there', s.hijri >= 1 && s.hijriYears >= 1 && !s.hijriBad.length && !s.years.length, JSON.stringify({ hijri: s.hijri, years: s.hijriYears, bad: s.hijriBad, leaked: s.years }));
          await pg.keyboard.press('Escape'); await sleep(250);
        } else ok(tag + ' | calendar opens', false, 'no dates button');

        // 3) النتائج: التواريخ المعروضة وعدد الليالي وروابط مواقع الحجز. v2 المرحلة 3: الرابط من البحث بدون تواريخ، فالنتائج تقترح نفس الإقامة
        //    («تواريخ مقترحة» 1–4 يناير، بشكل مختصر لما يكون الشهر واحد)، وروابط مواقع الحجز بدون تواريخ لين يضغط الزائر «أكّد التواريخ»، وبعدها 1 و4 يناير بالضبط
        await pg.goto(B + (link || '/results.html?d=Istanbul&a=2&r=1'), { waitUntil: 'networkidle2' }); await sleep(700);
        const look = () => pg.evaluate((site, CI, CO) => {
          const N = x => x.replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x660)).replace(/[\u200E\u200F\u061C\u2060]/g, '');
          const loc = site === 'ar' ? 'ar-AE' : 'en-GB', day = s => new Date(+s.split('-')[0], +s.split('-')[1] - 1, +s.split('-')[2], 12), m = s => new Intl.DateTimeFormat(loc, { month: site === 'ar' ? 'long' : 'short' }).format(day(s));
          const f = s => N(new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(day(s)));
          const want = m(CI) === m(CO) ? N(day(CI).getDate() + '–' + day(CO).getDate() + ' ' + m(CI)) : f(CI) + ' – ' + f(CO);
          const body = N(document.body.innerText);
          const hrefs = [...document.querySelectorAll('a[href^="http"]')].map(a => a.href).filter(h => !/nuzultravel\.com|wikipedia|wikimedia|google\.|facebook|instagram|x\.com|threads|t\.me|whatsapp|wa\.me|tiktok|snapchat|youtube|pinterest|medium|quora|creativecommons|pexels|unsplash/.test(h));
          const wrong = []; let withDates = 0;
          hrefs.forEach(h => { let u = h; try { u = decodeURIComponent(decodeURIComponent(h)); } catch (e) {} const ds = u.match(/20\d\d-\d\d-\d\d/g) || []; if (ds.length) withDates++; ds.forEach(d => { if (d !== CI && d !== CO) wrong.push(d + ' in ' + h.slice(0, 50)); }); });
          const md = document.getElementById('mDates');
          return { shown: body.indexOf(want) >= 0, want, sug: !!md && md.classList.contains('sug'), links: hrefs.length, withDates, wrong: wrong.slice(0, 2) };
        }, site, CI, CO);
        const r0 = await look();
        ok(tag + ' | results: the suggested stay shows as 1–4 Jan in the site language, marked as suggested', r0.shown && r0.sug, 'expected ' + r0.want);
        ok(tag + ' | results: before the visitor confirms the dates, no booking-site link carries a date (D4 F2)', r0.links > 3 && r0.withDates === 0, r0.links + ' links, ' + r0.withDates + ' dated');
        await pg.evaluate(() => { const b = document.getElementById('dOk'); if (b) b.click(); }); await sleep(400);
        const r = await look();
        ok(tag + ' | results: after «confirm», the stay still shows as 1–4 Jan and every booking-site link carries 1 Jan and 4 Jan, no other day', r.shown && !r.sug && r.links > 3 && r.withDates >= 4 && r.wrong.length === 0, r.links + ' links, ' + r.withDates + ' dated' + (r.wrong.length ? '; ' + r.wrong.join(' ; ') : ''));
        s = await pg.evaluate(scan); ok(tag + ' | results: nothing broken on the screen', !why(s).length, why(s).join('; '));

        // 4) دليل رحلتك لنفس الإقامة
        await pg.goto(B + '/guide.html#' + new URLSearchParams({ h: 'Test Hotel', c: 'Istanbul', cr: 'إسطنبول', ci: CI, co: CO, ad: '2', rm: '1', l: site }).toString(), { waitUntil: 'networkidle2' }); await sleep(500);
        const g = await pg.evaluate((site, CI, CO) => { const loc = site === 'ar' ? 'ar-u-ca-gregory' : 'en-GB';
          const N = x => x.replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x660)).replace(/[\u200E\u200F\u061C]/g, '');
          const f = s => { const a = s.split('-'); return N(new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(+a[0], +a[1] - 1, +a[2])))); };
          const t = N(document.body.innerText); return { ok: t.indexOf(f(CI)) >= 0 && t.indexOf(f(CO)) >= 0, want: f(CI) + ' – ' + f(CO) }; }, site, CI, CO);
        ok(tag + ' | trip guide: the stay shows as 1 Jan – 4 Jan', g.ok, 'expected ' + g.want);
        s = await pg.evaluate(scan); ok(tag + ' | trip guide: nothing broken on the screen', !why(s).length, why(s).join('; '));

        // 5) صفحات «المزيد» وطلبات الشركات والخصوصية
        for (const [nm, path] of [['More page', '/#more'], ['business requests page', '/#business'], ['privacy page', '/privacy.html']]) {
          await pg.goto(B + path, { waitUntil: 'networkidle2' }); await sleep(400);
          s = await pg.evaluate(scan); ok(tag + ' | ' + nm + ': nothing broken on the screen', !why(s).length, why(s).join('; '));
        }
        ok(tag + ' | no script errors anywhere', pg._e.length === 0, pg._e.slice(0, 2).join(' ; '));
        ok(tag + ' | no missing files', pg._bad.length === 0, pg._bad.slice(0, 3).join(', '));
      } catch (err) { ok(tag + ' | test run completed', false, String(err.message).split('\n')[0].slice(0, 120)); }
      await cx.close();
    }
    await b.close();
  }

  // 6) خدمات محجوبة في بعض البلدان (ويكيبيديا وتحليلات Cloudflare): الصفحات تشتغل بدونها
  {
    const b = await p.launch({ executablePath: CHROME, args: ['--no-sandbox', '--lang=zh-CN'] });
    const pg = await b.newPage(); pg._e = [];
    pg.on('pageerror', e => pg._e.push(String(e.message).split('\n')[0].slice(0, 90)));
    await pg.setViewport(VIEW.phone); await pg.setRequestInterception(true);
    pg.on('request', r => { const h = new URL(r.url()).hostname; if (/wikipedia\.org$|wikimedia\.org$|cloudflareinsights\.com$|google/.test(h)) return r.abort('blockedbyclient'); r.continue(); });
    for (const path of ['/', '/results.html?d=Paris&ci=' + CI + '&co=' + CO + '&a=2&r=1', '/results.html?d=Istanbul&ci=' + CI + '&co=' + CO + '&a=2&r=1', '/guide.html#h=Test&c=Paris&ci=' + CI + '&co=' + CO]) {
      await pg.goto(B + path, { waitUntil: 'networkidle2' }); await sleep(1500);
      const s = await pg.evaluate(scan);
      const spin = await pg.evaluate(() => /جاري التحميل|Loading/.test(document.body.innerText));
      ok('blocked Wikipedia, Wikimedia, Google and analytics (as in some countries) | ' + path.split('&')[0] + ': page works, no broken image, nothing left loading', !why(s).length && !spin, why(s).concat(spin ? ['still loading'] : []).join('; '));
    }
    ok('blocked services | no script errors', pg._e.length === 0, pg._e.slice(0, 2).join(' ; '));
    await b.close();
  }

  // 7) أعلام الدول على ويندوز: المتصفح ما يرسم الأعلام، فالموقع يجيب خط أعلام من عنده ويكتب حقوقه
  {
    const b = await p.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    for (const [nm, force] of [['browser that draws flags (iPhone, Mac, Android)', 0], ['browser without flag emoji (Chrome and Edge on Windows)', 1]]) {
      const pg = await b.newPage(); pg._e = []; const fonts = [];
      pg.on('pageerror', e => pg._e.push(String(e.message).split('\n')[0].slice(0, 90)));
      pg.on('request', r => { if (/flags/i.test(r.url()) && /woff2/.test(r.url())) fonts.push(r.url()); });
      if (force) await pg.evaluateOnNewDocument(() => { window.__nzNoFlags = 1; });
      await pg.setViewport(VIEW.desktop);
      await pg.goto(B + '/#destinations', { waitUntil: 'networkidle2' }); await sleep(900);
      const st = await pg.evaluate(() => ({ cls: document.documentElement.classList.contains('nz-flagfont'), cred: (() => { const c = document.querySelector('.flagcred'); return !!c && getComputedStyle(c).display !== 'none'; })() }));
      let fam = '';
      const node = await pg.$('#grid .city .flag');
      if (node) { const cdp = await pg.target().createCDPSession(); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
        const doc = await cdp.send('DOM.getDocument'); const q = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#grid .city .flag' });
        const pf = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: q.nodeId }); fam = pf.fonts.map(f => f.familyName).join(', '); }
      if (!force) ok('flags | ' + nm + ': no extra font downloaded, own flags used, no credit line needed', !st.cls && fonts.length === 0 && !st.cred, 'class=' + st.cls + ' fonts=' + fonts.length + ' used: ' + fam);
      else ok('flags | ' + nm + ': flag font downloaded from the site, used for the flags, credit line shown', st.cls && fonts.length === 1 && /Twemoji/i.test(fam) && st.cred, 'class=' + st.cls + ' fonts=' + fonts.length + ' used: ' + fam + ' credit=' + st.cred);
      ok('flags | ' + nm + ': no script errors', pg._e.length === 0, pg._e.join(' ; '));
      await pg.close();
    }
    await b.close();
  }

  console.log(out.join('\n'));
  console.log('tested', tested, 'visitors');
  console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length);
  if (process.env.OUT) require('fs').writeFileSync(process.env.OUT, out.join('\n'));
  if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1;
})();
