// NUZUL v2 · Stage 2 (16 Dec 2026): the search-first home and the search sheet.
// Checks the promise line as the only H1 (D4 F1), the search card above the fold at 360x800 and 390x844 in Arabic and English (D1-01),
// the "continue" card for a returning visitor (F11, D1-14), destination tiles that never send dates the visitor did not choose (F2),
// tile labels on a navy strip (F9), suggestions before typing (D1-11), the error under the destination field (F14), the weekend
// shortcut by the visitor's market (D3-04), the Hijri line with «متوقع» markers (D3-06) and the one plural helper (Intl.PluralRules).
// Usage: PUPPETEER=<puppeteer-core> CHROME=<chrome> BASE=http://127.0.0.1:8765 node tests/home.js      (--static: the plural helper only)
// Every request outside the local server is aborted, so nothing reaches partners, Wikipedia or analytics.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const B = process.env.BASE || 'http://localhost:8765';
const STATIC_ONLY = process.argv.includes('--static');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const fails = [];
const ok = (name, cond, extra) => { if (cond) pass++; else fails.push(name + (extra ? ' :: ' + String(extra).slice(0, 400) : '')); };
const J = JSON.stringify;

// ------------------------------------------------------------ part 1: the plural helper (no browser)
{
  const load = (noRules) => { const ctx = { window: {}, Intl: noRules ? Object.assign({}, Intl, { PluralRules: undefined }) : Intl, Math, Number, String };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'plural.js'), 'utf8'), ctx); return ctx.window.NZ_PLURAL; };
  const WANT = [
    ['ar', 'night', [[1, 'ليلة'], [2, 'ليلتان'], [3, '3 ليالٍ'], [10, '10 ليالٍ'], [11, '11 ليلة'], [99, '99 ليلة'], [100, '100 ليلة'], [101, '101 ليلة'], [102, '102 ليلة'], [103, '103 ليالٍ'], [110, '110 ليالٍ'], [111, '111 ليلة']]],
    ['ar', 'adult', [[1, 'بالغ'], [2, 'بالغان'], [3, '3 بالغين'], [10, '10 بالغين'], [11, '11 بالغًا']]],
    ['ar', 'child', [[1, 'طفل'], [2, 'طفلان'], [6, '6 أطفال'], [12, '12 طفلًا']]],
    ['ar', 'room', [[1, 'غرفة'], [2, 'غرفتان'], [5, '5 غرف'], [11, '11 غرفة']]],
    ['en', 'night', [[1, '1 night'], [2, '2 nights'], [0, '0 nights'], [11, '11 nights']]],
    ['en', 'adult', [[1, '1 adult'], [3, '3 adults']]], ['en', 'child', [[1, '1 child'], [2, '2 children']]], ['en', 'room', [[1, '1 room'], [5, '5 rooms']]]
  ];
  for (const noRules of [false, true]) {
    const P = load(noRules), bad = [];
    for (const [l, w, list] of WANT) for (const [n, s] of list) { const got = P(l, n, w); if (got !== s) bad.push(l + ' ' + w + ' ' + n + ' → ' + got + ' (want ' + s + ')'); }
    ok('plural helper' + (noRules ? ' (browser without Intl.PluralRules: same answers by hand)' : ' (Intl.PluralRules)') + ': Arabic zero/one/two/few/many/other and English one/other for nights, adults, children and rooms, Western digits',
      !bad.length, bad.slice(0, 4).join(' | '));
    const custom = P('ar', 4, { one: 'وجهة', two: 'وجهتان', few: '# وجهات', many: '# وجهة', other: '# وجهة' });
    ok('plural helper' + (noRules ? ' (no Intl.PluralRules)' : '') + ': takes its own forms too (# is the number)', custom === '4 وجهات', custom);
  }
  // one helper: the home and search code no longer spell Arabic plurals by hand, and both pages load the helper before keep.js
  const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const hand = ['signature.js', 'keep.js', 'search-ui.js'].filter(f => /=== 2 \? '(ليلتان|ليلتين|بالغان|طفلان|غرفتان)'|\+ ' ليالي'|\+ ' بالغين'|k <= 10 \?/.test(src(f)));
  ok('one plural helper: signature.js, keep.js and search-ui.js have no hand-written Arabic plural rules left', !hand.length, hand.join(', '));
  const order = ['index.html', 'results.html'].filter(f => { const s = src(f), a = s.indexOf('src="plural.js'), k = s.indexOf('src="keep.js'); return !(a > 0 && k > a); });
  ok('one plural helper: index.html and results.html load plural.js before keep.js (and signature.js)', !order.length, order.join(', '));
}

const report = () => { fails.forEach(f => console.log('FAIL', f)); console.log('total', pass + fails.length, 'pass', pass); if (fails.length) process.exitCode = 1; };
if (STATIC_ONLY) { report(); return; }

// ------------------------------------------------------------ part 2: in Chrome
const puppeteer = require(process.env.PUPPETEER || 'puppeteer-core');
// a fixed clock: the Date constructor and Date.now() return this moment (same helper as tests/audit.js)
const clockAt = iso => `(() => { const T = new Date(${JSON.stringify(iso)}).getTime(), R = Date;
  class D extends R { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
  window.Date = D; })();`;
const WED = '2026-12-16T10:00:00+04:00';
const LAST = (o) => JSON.stringify(Object.assign({ d: 'Dubai', n: 'دبي', name: 'دبي', ci: '2027-03-01', co: '2027-03-04', a: 2, r: 1, k: '', ts: 1 }, o || {}));

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1,EXCLUDE localhost'] });
  const host = new URL(B).host;
  async function page(o = {}) {
    const cx = await b.createBrowserContext();
    const pg = await cx.newPage(); pg._e = []; pg._req = [];
    pg.on('pageerror', e => pg._e.push(String(e.message).split('\n')[0].slice(0, 120)));
    const w = o.w || 390, h = o.h || 844;
    await pg.setViewport({ width: w, height: h, isMobile: w < 900, hasTouch: w < 900 });
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: o.theme || 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.emulateTimezone(o.tz || 'Asia/Dubai');
    if (o.clock !== false) await pg.evaluateOnNewDocument(clockAt(o.clock || WED));
    if (o.intlTz) await pg.evaluateOnNewDocument(z => { const f = Intl.DateTimeFormat.prototype.resolvedOptions; Intl.DateTimeFormat.prototype.resolvedOptions = function () { const r = f.call(this); r.timeZone = z; return r; }; }, o.intlTz);
    await pg.evaluateOnNewDocument((l, t, last) => { try { localStorage.setItem('nuzul_a2hs_off', '1'); localStorage.setItem('nuzul_lang', l); localStorage.setItem('nuzul_theme', t); if (last !== null) localStorage.setItem('nuzul_last', last); } catch (e) {} },
      o.lang || 'ar', o.theme || 'light', o.last === undefined ? null : o.last);
    await pg.setRequestInterception(true);
    pg.on('request', r => { let u; try { u = new URL(r.url()); } catch (e) { return r.abort(); } if (u.host === host || u.protocol === 'data:') { pg._req.push(r.url()); r.continue(); } else r.abort(); });
    return pg;
  }
  const done = pg => pg.browserContext().close();
  const go = async (pg, u, ms) => { await pg.goto(B + u, { waitUntil: 'networkidle0', timeout: 45000 }); try { await pg.evaluate(() => document.fonts.ready); } catch (e) {} await sleep(ms || 500); };
  const lum = c => { const n = String(c).match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n[0]) + 0.7152 * f(n[1]) + 0.0722 * f(n[2]); };
  const cr = (a, c) => { const x = lum(a), y = lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const safe = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ' | the checks ran to the end', false, String(e.message).split('\n')[0]); } };

  // ---- A) the promise line is the only main heading (D4 F1): navy band, display face for its first line only
  for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) await safe('promise ' + lang + ' ' + theme, async () => {
    const pg = await page({ lang, theme }); await go(pg, '/');
    const r = await pg.evaluate(() => {
      const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const h1 = [...document.querySelectorAll('h1')].filter(vis), el = document.getElementById('bqH'), band = document.getElementById('band');
      const pl = [...el.querySelectorAll('.nz-pl')].find(vis), ps = [...el.querySelectorAll('.nz-ps')].find(vis);
      const c = e => getComputedStyle(e);
      return { n: h1.length, id: h1[0] && h1[0].id, text: h1[0] ? h1[0].innerText.replace(/\s+/g, ' ').trim() : '', font: c(el).fontFamily, plFont: c(pl).fontFamily, plSize: parseFloat(c(pl).fontSize), plColor: c(pl).color,
        psFont: c(ps).fontFamily, psSize: parseFloat(c(ps).fontSize), psColor: c(ps).color, band: c(band).backgroundColor, header: c(document.querySelector('header')).backgroundColor,
        old: /باقتك لهذا الموسم|Your picks this season|اختر حجزك|Choose your stay/.test(document.body.innerText), lang: document.documentElement.lang,
        bandBottom: Math.round(band.getBoundingClientRect().bottom), h1Bottom: Math.round(el.getBoundingClientRect().bottom) };
    });
    const want = lang === 'ar' ? 'قارن مواقع حجز الفنادق بالعربي، وبدون رسوم من عندنا.' : 'Compare hotel booking sites In Arabic, with no fees from us.';
    ok('promise ' + lang + ' ' + theme + ' | one visible H1, the promise «' + want + '», and the old titles «باقتك لهذا الموسم» / «اختر حجزك» are gone', r.n === 1 && r.id === 'bqH' && r.text === want && !r.old, J(r));
    ok('promise ' + lang + ' ' + theme + ' | the first line is the only display-face line (' + (lang === 'ar' ? 'NZ Amiri' : 'Playfair') + ', 36px), gold on the navy band (AA); the second line is Tajawal 16px in sand',
      (lang === 'ar' ? /^"?NZ Amiri"?, "?Tajawal"?/.test(r.plFont) && /NZ Amiri/.test(r.font) : /Playfair/.test(r.plFont) && /Playfair/.test(r.font)) && r.plSize === 36 && r.plColor === 'rgb(241, 223, 180)' &&
      /^"?Tajawal"?/.test(r.psFont) && r.psSize === 16 && r.psColor === 'rgb(233, 220, 192)' && r.band === 'rgb(11, 31, 58)' && r.header === r.band && cr(r.plColor, r.band) >= 4.5 && cr(r.psColor, r.band) >= 4.5, J(r));
    ok('promise ' + lang + ' ' + theme + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  });

  // ---- B) the search card comes right after the promise and is above the fold (D1-01): 360x800 and 390x844, both languages; tablet and desktop not broken
  for (const [w, h] of [[360, 800], [390, 844], [768, 1024], [1440, 900]]) for (const lang of ['ar', 'en']) await safe('card ' + w + ' ' + lang, async () => {
    const pg = await page({ lang, w, h }); await go(pg, '/');
    const r = await pg.evaluate(() => {
      const R = s => document.querySelector(s).getBoundingClientRect(), nav = document.getElementById('sgxNav');
      const navTop = nav && nav.getClientRects().length && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().top : innerHeight;
      const parts = ['#dest', '#sgxHD', '#sgxHG', '#go'].map(s => { const b = R(s); return { s, top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height) }; });
      const kids = [...document.getElementById('main').children].filter(e => e.getClientRects().length).map(e => e.id || e.className);
      return { parts, navTop: Math.round(navTop), h1: Math.round(R('#bqH').bottom), card: Math.round(R('#sform').top), band: Math.round(R('#band').bottom), season: Math.round(R('#season').top), sw: document.documentElement.scrollWidth, vw: innerWidth, kids };
    });
    const inFold = r.parts.every(x => x.top >= 0 && x.bottom <= r.navTop && x.left >= 0 && x.right <= r.vw);
    ok('search card ' + w + 'x' + h + ' ' + lang + ' | destination, dates, guests and the search button are all on the first screen, above the bottom bar (none cut)', inFold && r.parts.every(x => x.h >= 56), J(r.parts) + ' navTop=' + r.navTop);
    ok('search card ' + w + 'x' + h + ' ' + lang + ' | the card sits right under the promise, overlapping the navy band, and before the season tiles; nothing else in between; no sideways scroll',
      r.card > r.h1 && r.card < r.band && r.season > r.parts[3].bottom && r.kids.slice(0, 3).join(',') === 'band,wrap search,season' && r.sw <= r.vw, J({ h1: r.h1, card: r.card, band: r.band, season: r.season, kids: r.kids, sw: r.sw }));
    ok('search card ' + w + 'x' + h + ' ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  });

  // ---- C) the "continue" card (D4 F11, D1-14): only with a saved search (the site's own key nuzul_last), it reopens that search
  await safe('continue', async () => {
    for (const lang of ['ar', 'en']) {
      const pg = await page({ lang, last: LAST() }); await go(pg, '/');
      const r = await pg.evaluate(() => { const a = document.getElementById('nzCont'), c = a.getBoundingClientRect(), card = document.getElementById('sform').getBoundingClientRect(), s = document.getElementById('season').getBoundingClientRect();
        return { vis: a.getClientRects().length > 0, label: a.querySelector('small').textContent, title: a.querySelector('b').textContent, sub: a.querySelector('.nz-ct > span').textContent, href: a.getAttribute('href'),
          under: Math.round(c.top - card.bottom), before: s.top >= c.bottom, h: Math.round(c.height), inFold: c.bottom <= innerHeight - 78, focusable: a.tabIndex === 0 }; });
      const q = new URLSearchParams((r.href || '').split('?')[1] || '');
      const want = lang === 'ar' ? ['كمّل بحثك', 'دبي · 1–4 مارس', '3 ليالٍ · بالغان · غرفة'] : ['Continue your search', 'Dubai · 1–4 Mar', '3 nights · 2 adults · 1 room'];
      ok('continue ' + lang + ' | a returning visitor sees «' + want.join(' / ') + '» right under the search card, on the first screen', r.vis && r.label === want[0] && r.title === want[1] && r.sub === want[2] && r.under >= 8 && r.under <= 24 && r.before && r.inFold, J(r));
      ok('continue ' + lang + ' | the card is a link that reopens the same search: Dubai, 1–4 March 2027, 2 adults, 1 room', /^\/results\.html\?/.test(r.href) && q.get('d') === 'Dubai' && q.get('ci') === '2027-03-01' && q.get('co') === '2027-03-04' && q.get('a') === '2' && q.get('r') === '1' && r.focusable, r.href);
      await pg.evaluate(() => document.getElementById('langBtn').click()); await sleep(300);
      const t2 = await pg.evaluate(() => document.querySelector('#nzCont b').textContent);
      ok('continue ' + lang + ' | switching language redraws the card in the other language', t2 === (lang === 'ar' ? 'Dubai · 1–4 Mar' : 'دبي · 1–4 مارس'), t2);
      ok('continue ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
      await done(pg);
    }
    // children and rooms, and dates that have passed: fresh dates from tomorrow (same nights) are labelled «تواريخ مقترحة»
    { const pg = await page({ last: LAST({ ci: '2020-01-10', co: '2020-01-12', a: 3, r: 2, k: '4,9' }) }); await go(pg, '/');
      const r = await pg.evaluate(() => { const a = document.getElementById('nzCont'); return { label: a.querySelector('small').textContent, title: a.querySelector('b').textContent, sub: a.querySelector('.nz-ct > span').textContent, href: a.getAttribute('href') }; });
      const q = new URLSearchParams(r.href.split('?')[1]);
      ok('continue | dates that have passed restart tomorrow for the same nights and say «تواريخ مقترحة» (seen before any booking link); children and rooms kept with the right plural forms',
        r.label === 'كمّل بحثك · تواريخ مقترحة' && r.title === 'دبي · 17–19 ديسمبر' && r.sub === 'ليلتان · 3 بالغين · طفلان · غرفتان' && q.get('ci') === '2026-12-17' && q.get('co') === '2026-12-19' && q.get('ca') === '4,9' && q.get('r') === '2', J(r));
      await done(pg); }
    // no saved search, or a damaged one: no card and no space kept for it
    const bad = [];
    for (const v of [null, '{bad json', '[]', JSON.stringify({ d: 123 }), JSON.stringify({ d: '   ' }), JSON.stringify(['Dubai']), 'null']) {
      const pg = await page({ last: v }); await go(pg, '/', 300);
      const r = await pg.evaluate(() => { const a = document.getElementById('nzCont'); return { shown: a.getClientRects().length > 0, ret: document.documentElement.classList.contains('nz-ret'), href: a.getAttribute('href'), gap: Math.round(document.getElementById('season').getBoundingClientRect().top - document.getElementById('sform').getBoundingClientRect().bottom) }; });
      if (r.shown || r.ret || r.href || pg._e.length) bad.push(String(v).slice(0, 16) + ' ' + J(r) + ' ' + pg._e.join('|'));
      await done(pg);
    }
    ok('continue | no saved search, or a damaged one (broken JSON, a list, a number, spaces, null): no card, no space kept for it, no page error', !bad.length, bad.join(' | '));
    // the card's place is kept from the first paint: with search.js held back 1.5 s, the season tiles already sit where they end up
    for (const lang of ['ar', 'en']) {
      const pg = await page({ lang, last: LAST(), w: 412, h: 823 });
      pg.removeAllListeners('request'); pg.on('request', async r => { if (!r.url().startsWith(B)) return r.abort(); if (/\/search\.js/.test(r.url())) await sleep(1500); try { await r.continue(); } catch (e) {} });
      const snap = () => pg.evaluate(() => ({ built: !!document.querySelector('#nzCont b'), season: Math.round(document.getElementById('season').getBoundingClientRect().top), card: Math.round(document.getElementById('nzCont').getBoundingClientRect().height) }));
      const nav = pg.goto(B + '/', { waitUntil: 'load' }); await sleep(900); const s0 = await snap(); await nav; await sleep(900); const s1 = await snap();
      ok('continue ' + lang + ' | the card\'s space is kept before the scripts run, so nothing below it moves when it is filled', !s0.built && s1.built && Math.abs(s0.season - s1.season) <= 1 && Math.abs(s0.card - s1.card) <= 1, J([s0, s1]));
      await done(pg);
    }
  });

  // ---- D) destination tiles never send dates the visitor did not choose (D4 F2); labels on a navy strip at 15–16px (F9)
  await safe('tiles', async () => {
    for (const lang of ['ar', 'en']) {
      const pg = await page({ lang }); await go(pg, '/');
      const t = await pg.evaluate(() => { const a = document.querySelector('#bqGrid a.nz-bqi'), b = a.querySelector('b'), cs = getComputedStyle(b), r = a.getBoundingClientRect();
        return { n: document.querySelectorAll('#bqGrid a.nz-bqi').length, name: b.textContent, size: parseFloat(cs.fontSize), weight: cs.fontWeight, fg: cs.color, bg: cs.backgroundColor, w: Math.round(r.width), h: Math.round(r.height), rad: getComputedStyle(a).borderTopLeftRadius }; });
      // the strip is navy at 78%: the label is measured over a pure white photo, the worst case
      const a = (t.bg.match(/[\d.]+/g) || []).map(Number), over = a.length > 3 ? 'rgb(' + [0, 1, 2].map(i => Math.round(a[i] * a[3] + 255 * (1 - a[3]))).join(',') + ')' : t.bg;
      ok('tiles ' + lang + ' | 7 season tiles, each name on a navy strip at 15–16px bold, white text 4.5:1 or more even over a white photo; the arch shape is kept (120x160)',
        t.n === 7 && t.size >= 15 && t.size <= 16 && +t.weight >= 700 && t.fg === 'rgb(255, 255, 255)' && /^rgba\(11, 31, 58, 0\.78\)$/.test(t.bg) && cr(t.fg, over) >= 4.5 && t.w === 120 && t.h === 160 && parseFloat(t.rad) >= 50, J(t) + ' ' + cr(t.fg, over).toFixed(2));
      // no dates chosen yet: the tile asks for them (dates sheet titled with the city), and does not leave the page
      const u0 = pg.url();
      await pg.evaluate(() => document.querySelector('#bqGrid a.nz-bqi').click()); await sleep(600);
      const s = await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'); return { open: !!p && !p.hidden, title: (document.getElementById('sgxT') || {}).textContent || '', dest: document.getElementById('dest').value, hint: (document.querySelector('.sgx-hint') || {}).textContent || '', focusIn: !!p && p.contains(document.activeElement) }; });
      ok('tiles ' + lang + ' | with no dates chosen, tapping «' + t.name + '» opens the dates sheet titled with the city (no results page, no booking link yet)', s.open && s.title.includes(t.name) && s.dest === t.name && pg.url() === u0 && s.focusIn && /اختر الوصول|Choose check-in/.test(s.hint), J(s));
      // closing it keeps the visitor on the home with the city filled in
      await pg.keyboard.press('Escape'); await sleep(400);
      const c = await pg.evaluate(() => ({ closed: document.querySelector('.sgx-panel').hidden, url: location.pathname + location.hash, dest: document.getElementById('dest').value, picked: window.NZSGX.picked() }));
      ok('tiles ' + lang + ' | closing the dates sheet stays on the home with the city in the search box and still no dates', c.closed && c.url === '/' && c.dest === t.name && !c.picked, J(c));
      // tap again and choose «this weekend»: the results open with exactly those dates
      await pg.evaluate(() => document.querySelector('#bqGrid a.nz-bqi').click()); await sleep(500);
      const chip = await pg.evaluate(() => { const q = document.querySelector('.sgx-panel [data-q="wknd"]'); return { a: q.getAttribute('data-a'), b: q.getAttribute('data-b') }; });
      await Promise.all([pg.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {}), pg.evaluate(() => document.querySelector('.sgx-panel [data-q="wknd"]').click())]); await sleep(500);
      const q = new URLSearchParams(await pg.evaluate(() => location.search));
      ok('tiles ' + lang + ' | choosing «this weekend» opens the city\'s results with exactly the chosen dates (' + chip.a + ' to ' + chip.b + ')', /results\.html$/.test(new URL(pg.url()).pathname) && q.get('ci') === chip.a && q.get('co') === chip.b && (q.get('d') === 'Dubai' || q.get('n') === t.name), pg.url());
      await pg.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {}); await sleep(700);
      ok('tiles ' + lang + ' | one Back returns to the home (the dates sheet left no extra history step)', new URL(pg.url()).pathname === '/' && !(await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'); return p && !p.hidden; })), pg.url());
      ok('tiles ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
      await done(pg);
    }
    // dates chosen first (from the dates field): a tile, by mouse or keyboard, goes straight to the results with those dates
    { const pg = await page({ w: 1366, h: 900 }); await go(pg, '/');
      await pg.evaluate(() => document.getElementById('sgxHD').click()); await sleep(400);
      await pg.evaluate(() => { document.querySelector('.sgx-panel [data-d="2027-01-20"]').click(); document.querySelector('.sgx-panel [data-d="2027-01-24"]').click(); document.querySelector('.sgx-panel [data-done]').click(); }); await sleep(400);
      await pg.focus('#bqGrid a.nz-bqi');
      await Promise.all([pg.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {}), pg.keyboard.press('Enter')]); await sleep(300);
      const q = new URLSearchParams(await pg.evaluate(() => location.search));
      ok('tiles | after the visitor chose dates, a tile opened with the keyboard goes straight to the results with those dates (20–24 Jan)', q.get('ci') === '2027-01-20' && q.get('co') === '2027-01-24', pg.url());
      await done(pg); }
    // the city cards on the destinations page follow the same rule
    { const pg = await page(); await go(pg, '/#destinations');
      const u0 = pg.url(); await pg.evaluate(() => document.querySelector('#grid a.city').click()); await sleep(600);
      const s = await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'); return { open: !!p && !p.hidden, title: (document.getElementById('sgxT') || {}).textContent || '' }; });
      ok('tiles | a city card on the destinations page also asks for dates first when none were chosen', s.open && /التواريخ · /.test(s.title) && pg.url() === u0, J(s));
      await done(pg); }
  });

  // ---- E) suggestions before typing (D1-11): the last search (prefills the whole search) and the season's picks; options are reached with the arrows
  await safe('suggest', async () => {
    for (const lang of ['ar', 'en']) {
      const pg = await page({ lang, last: LAST() }); await go(pg, '/');
      await pg.focus('#dest'); await sleep(300);
      const r = await pg.evaluate(() => { const box = document.getElementById('sg'), g = [...box.querySelectorAll('.sgg')];
        return { open: !box.hidden, expanded: document.getElementById('dest').getAttribute('aria-expanded'), heads: g.map(x => x.querySelector('.sgh').textContent),
          items: g.map(x => [...x.querySelectorAll('.sgi')].map(i => i.querySelector('b').textContent + ' | ' + i.querySelector('small').textContent)),
          roles: [...box.querySelectorAll('.sgi')].every(i => i.getAttribute('role') === 'option' && i.tabIndex === -1), groups: g.every(x => x.getAttribute('role') === 'group' && x.getAttribute('aria-labelledby')) }; });
      const want = lang === 'ar' ? { h: ['بحثت مؤخراً', 'اقتراحات الموسم'], recent: 'دبي | الإمارات · 1–4 مارس · بالغان', first: 'مكة المكرمة' } : { h: ['Recent searches', 'In season now'], recent: 'Dubai | UAE · 1–4 Mar · 2 adults', first: 'Makkah' };
      ok('suggest ' + lang + ' | before typing: «' + want.h.join('» and «') + '», the last search with its dates and guests, then three season picks from the deals (not the same city again)',
        r.open && r.expanded === 'true' && r.heads.join('|') === want.h.join('|') && r.items[0].length === 1 && r.items[0][0] === want.recent && r.items[1].length === 3 && r.items[1][0].startsWith(want.first + ' | ') && !r.items[1].some(x => /^(دبي|Dubai) /.test(x)) && r.roles && r.groups, J(r));
      // the arrows reach the options and Enter takes the last search: city, dates and guests come back into the search box
      await pg.keyboard.press('ArrowDown'); await sleep(80);
      const act = await pg.evaluate(() => document.getElementById('dest').getAttribute('aria-activedescendant'));
      await pg.keyboard.press('Enter'); await sleep(400);
      const f = await pg.evaluate(() => ({ dest: document.getElementById('dest').value, ci: document.getElementById('cin').value, co: document.getElementById('cout').value, a: document.getElementById('adults').value, field: document.getElementById('sgxHD').textContent.replace(/\s+/g, ' ').trim(), open: !document.getElementById('sg').hidden, href: document.getElementById('go').getAttribute('href') }));
      ok('suggest ' + lang + ' | ArrowDown then Enter takes the last search: destination, dates (shown in the dates field) and guests are filled in, ready to search', act === 'sg0' && f.dest === (lang === 'ar' ? 'دبي' : 'Dubai') && f.ci === '2027-03-01' && f.co === '2027-03-04' && f.a === '2' && /1–4/.test(f.field) && !f.open && /ci=2027-03-01&co=2027-03-04/.test(f.href), J(f));
      await done(pg);
    }
    // a first visit: the season's picks only; tapping one fills the city (dates are still for the visitor to choose); Tab leaves the list closed behind
    { const pg = await page(); await go(pg, '/');
      await pg.focus('#dest'); await sleep(250);
      const r = await pg.evaluate(() => ({ heads: [...document.querySelectorAll('#sg .sgh')].map(x => x.textContent), n: document.querySelectorAll('#sg .sgi').length }));
      await pg.evaluate(() => document.querySelector('#sg .sgi').click()); await sleep(300);
      const f = await pg.evaluate(() => ({ dest: document.getElementById('dest').value, picked: window.NZSGX.picked(), open: !document.getElementById('sg').hidden }));
      ok('suggest | a first visit shows only «اقتراحات الموسم»; a pick fills the city and leaves the dates to the visitor', r.heads.join('|') === 'اقتراحات الموسم' && r.n === 3 && f.dest === 'دبي' && !f.picked && !f.open, J([r, f]));
      await pg.evaluate(() => { const d = document.getElementById('dest'); d.value = ''; d.dispatchEvent(new Event('input', { bubbles: true })); d.focus(); }); await sleep(250);
      await pg.keyboard.press('Tab'); await sleep(40);
      const t = await pg.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { id: a.id, open: !document.getElementById('sg').hidden, visible: !!e && (e === a || a.contains(e)) }; });
      ok('suggest | Tab from the destination goes to the dates field and closes the list at once, so it never covers the focused field', t.id === 'sgxHD' && !t.open && t.visible, J(t));
      await done(pg); }
  });

  // ---- F) the error is shown under the destination field (D4 F14), with focus and aria, on the home and on the search sheet
  for (const [u, w, h] of [['/', 390, 844], ['/#search', 390, 844], ['/', 1440, 900]]) for (const lang of ['ar', 'en']) await safe('error ' + u + ' ' + w + ' ' + lang, async () => {
    const pg = await page({ lang, w, h, last: LAST() }); await go(pg, u);
    await pg.evaluate(() => { document.getElementById('dest').value = ''; document.getElementById('go').click(); }); await sleep(400);
    const r = await pg.evaluate(() => { const e = document.getElementById('err'), d = document.getElementById('dest'), R = x => x.getBoundingClientRect(), er = R(e), dr = R(d), hd = R(document.getElementById('sgxHD'));
      const h1 = [...document.querySelectorAll('h1')].find(x => x.getClientRects().length); const hr = h1 ? R(h1) : { bottom: 0 };
      return { shown: getComputedStyle(e).display !== 'none' && er.height > 0, text: e.textContent, under: Math.round(er.top - dr.bottom), aboveDates: er.bottom <= hd.top + 1 || innerWidth > 900, clearOfTitle: er.top >= hr.bottom, inside: er.left >= 0 && er.right <= innerWidth,
        live: e.getAttribute('aria-live'), focus: document.activeElement === d, invalid: d.getAttribute('aria-invalid'), desc: (d.getAttribute('aria-describedby') || '').split(' ').includes('err'), list: !document.getElementById('sg').hidden,
        ring: getComputedStyle(d).borderTopColor, icon: getComputedStyle(e, '::before').content !== 'none' }; });
    ok('error ' + u + ' ' + w + ' ' + lang + ' | «type the city» shows right under the destination field (not over the heading), with its icon, announced (aria-live), and the field is focused, marked invalid and described by it',
      r.shown && r.text.length > 5 && r.under >= 0 && r.under <= 16 && r.aboveDates && r.clearOfTitle && r.inside && r.live === 'polite' && r.focus && r.invalid === 'true' && r.desc && r.icon, J(r));
    ok('error ' + u + ' ' + w + ' ' + lang + ' | the suggestion list stays closed so it does not cover the message; the field outline is the error colour', !r.list && r.ring === 'rgb(179, 38, 30)', J(r));
    await pg.type('#dest', lang === 'ar' ? 'د' : 'D'); await sleep(200);
    const a = await pg.evaluate(() => document.getElementById('dest').getAttribute('aria-invalid'));
    ok('error ' + u + ' ' + w + ' ' + lang + ' | typing clears the invalid mark', a === null, String(a));
    await done(pg);
  });

  // ---- G) the search sheet (#search, D5 Search): title «ابحث عن فندق», a close button back to the home, solid sheet (no photo)
  for (const lang of ['ar', 'en']) await safe('sheet ' + lang, async () => {
    const pg = await page({ lang }); await go(pg, '/'); await pg.click('#sgxNav [data-n="search"]'); await sleep(700);
    const r = await pg.evaluate(() => { const vis = e => !!e && e.getClientRects().length > 0; const h1 = [...document.querySelectorAll('h1')].filter(vis);
      return { hash: location.hash, h1: h1.map(x => x.textContent.trim()), band: vis(document.getElementById('band')), season: vis(document.getElementById('season')), form: vis(document.getElementById('sform')), close: vis(document.getElementById('svClose')),
        closeName: document.getElementById('svClose').getAttribute('aria-label'), formName: document.getElementById('sform').getAttribute('aria-label'), bg: getComputedStyle(document.body).backgroundColor, photo: getComputedStyle(document.body, '::before').display }; });
    const want = lang === 'ar' ? ['ابحث عن فندق', 'إغلاق'] : ['Find a hotel', 'Close'];
    ok('sheet ' + lang + ' | the bottom bar\'s Search opens the sheet: one H1 «' + want[0] + '», the search form named the same, a named close button, no band or tiles, on the solid sheet colour without the photo',
      r.hash === '#search' && r.h1.length === 1 && r.h1[0] === want[0] && r.formName === want[0] && r.close && r.closeName === want[1] && !r.band && !r.season && r.form && r.bg === 'rgb(255, 255, 255)' && r.photo === 'none', J(r));
    await pg.click('#svClose'); await sleep(600);
    const h = await pg.evaluate(() => ({ hash: location.hash, sv: document.body.classList.contains('sgx-sv'), band: document.getElementById('band').getClientRects().length > 0 }));
    ok('sheet ' + lang + ' | the close button returns to the home', !h.sv && h.band && h.hash === '', J(h));
    ok('sheet ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  });

  // ---- H) the weekend shortcut follows the visitor's market by time zone (D3-04), with its days printed on it
  await safe('weekend', async () => {
    // [time zone, clock, check-in, check-out, Arabic days, English days, market note (Arabic)]
    const CASES = [
      ['Asia/Dubai', WED, '2026-12-18', '2026-12-20', 'جمعة–أحد · 18–20 ديسمبر', 'Fri–Sun · 18–20 Dec', 'الإمارات: الجمعة إلى الأحد'],
      ['Asia/Riyadh', WED, '2026-12-17', '2026-12-19', 'خميس–سبت · 17–19 ديسمبر', 'Thu–Sat · 17–19 Dec', 'السعودية: الخميس إلى السبت'],
      ['Asia/Kuwait', WED, '2026-12-17', '2026-12-19', 'خميس–سبت · 17–19 ديسمبر', 'Thu–Sat · 17–19 Dec', 'الكويت: الخميس إلى السبت'],
      ['Asia/Qatar', WED, '2026-12-17', '2026-12-19', 'خميس–سبت · 17–19 ديسمبر', 'Thu–Sat · 17–19 Dec', 'قطر: الخميس إلى السبت'],
      ['Asia/Bahrain', WED, '2026-12-17', '2026-12-19', 'خميس–سبت · 17–19 ديسمبر', 'Thu–Sat · 17–19 Dec', 'البحرين: الخميس إلى السبت'],
      ['Asia/Muscat', WED, '2026-12-17', '2026-12-19', 'خميس–سبت · 17–19 ديسمبر', 'Thu–Sat · 17–19 Dec', 'عُمان: الخميس إلى السبت'],
      ['Europe/London', '2026-12-16T10:00:00Z', '2026-12-18', '2026-12-20', 'جمعة–أحد · 18–20 ديسمبر', 'Fri–Sun · 18–20 Dec', 'الويكند هنا: الجمعة إلى الأحد'],
      ['America/New_York', '2026-12-16T10:00:00-05:00', '2026-12-18', '2026-12-20', 'جمعة–أحد · 18–20 ديسمبر', 'Fri–Sun · 18–20 Dec', 'الويكند هنا: الجمعة إلى الأحد'],
      // the second night of the weekend: it continues from today
      ['Asia/Dubai', '2026-12-19T10:00:00+04:00', '2026-12-19', '2026-12-20', 'سبت–أحد · 19–20 ديسمبر', 'Sat–Sun · 19–20 Dec', 'الإمارات'],
      ['Asia/Riyadh', '2026-12-18T10:00:00+03:00', '2026-12-18', '2026-12-19', 'جمعة–سبت · 18–19 ديسمبر', 'Fri–Sat · 18–19 Dec', 'السعودية'],
      // after the weekend: the next one; and across a month end
      ['Asia/Riyadh', '2026-12-19T10:00:00+03:00', '2026-12-24', '2026-12-26', 'خميس–سبت · 24–26 ديسمبر', 'Thu–Sat · 24–26 Dec', 'السعودية'],
      ['Asia/Dubai', '2026-12-31T10:00:00+04:00', '2027-01-01', '2027-01-03', 'جمعة–أحد · 1–3 يناير', 'Fri–Sun · 1–3 Jan', 'الإمارات'],
      ['Asia/Riyadh', '2027-01-27T10:00:00+03:00', '2027-01-28', '2027-01-30', 'خميس–سبت · 28–30 يناير', 'Thu–Sat · 28–30 Jan', 'السعودية']
    ];
    const bad = [];
    for (const [tz, clock, a, c, ar, en, note] of CASES) for (const lang of ['ar', 'en']) {
      const pg = await page({ lang, tz, clock }); await go(pg, '/#search', 300);
      await pg.evaluate(() => document.getElementById('sgxHD').click()); await sleep(300);
      const r = await pg.evaluate(() => { const q = document.querySelector('.sgx-panel [data-q="wknd"]'); return { a: q.getAttribute('data-a'), b: q.getAttribute('data-b'), name: q.querySelector('b').textContent, days: q.querySelector('small').textContent, note: document.querySelector('.sgx-wkn').textContent }; });
      const wantDays = lang === 'ar' ? ar : en;
      if (r.a !== a || r.b !== c || r.days !== wantDays || r.name !== (lang === 'ar' ? 'هذا الويكند' : 'This weekend') || (lang === 'ar' && !r.note.includes(note))) bad.push(tz + ' ' + clock.slice(0, 10) + ' ' + lang + ' ' + J(r));
      await done(pg);
    }
    ok('weekend | «هذا الويكند» follows the market by time zone: UAE Friday to Sunday; Saudi Arabia, Kuwait, Qatar, Bahrain and Oman Thursday to Saturday; elsewhere Friday to Sunday; the days are printed on the chip and the note names the market (' + CASES.length + ' cases × 2 languages)',
      !bad.length, bad.slice(0, 3).join(' | '));
    // the market comes from Intl (mocked here: the browser runs in UTC but Intl reports Asia/Riyadh)
    const pg = await page({ tz: 'UTC', intlTz: 'Asia/Riyadh', clock: '2026-12-16T10:00:00Z' }); await go(pg, '/#search', 300);
    await pg.evaluate(() => document.getElementById('sgxHD').click()); await sleep(300);
    const m = await pg.evaluate(() => { const q = document.querySelector('.sgx-panel [data-q="wknd"]'); return [q.getAttribute('data-a'), q.getAttribute('data-b'), q.querySelector('small').textContent]; });
    ok('weekend | the market is read from Intl\'s time zone (mocked Asia/Riyadh on a UTC machine): Thursday to Saturday', m[0] === '2026-12-17' && m[1] === '2026-12-19' && m[2] === 'خميس–سبت · 17–19 ديسمبر', J(m));
    // next weekend, tonight and tomorrow print their own dates
    const n = await pg.evaluate(() => [...document.querySelectorAll('.sgx-panel .sgx-chip')].map(q => q.getAttribute('data-q') + ' ' + q.getAttribute('data-a') + '>' + q.getAttribute('data-b') + ' ' + q.querySelector('small').textContent));
    ok('weekend | every shortcut prints its days: tonight «الأربعاء 16 ديسمبر», tomorrow «الخميس 17 ديسمبر», next weekend «خميس–سبت · 24–26 ديسمبر»',
      n[0] === 'tonight 2026-12-16>2026-12-17 الأربعاء 16 ديسمبر' && n[1] === 'tomorrow 2026-12-17>2026-12-18 الخميس 17 ديسمبر' && n[3] === 'nwknd 2026-12-24>2026-12-26 خميس–سبت · 24–26 ديسمبر', J(n));
    await done(pg);
  });

  // ---- I) the Hijri line (Umm al-Qura, Western digits) and the «متوقع» markers for Ramadan, Eid al-Fitr and Hajj/Eid al-Adha (D3-06)
  for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) await safe('hijri ' + lang + ' ' + theme, async () => {
    const pg = await page({ lang, theme }); await go(pg, '/#search', 300);
    await pg.evaluate(() => document.getElementById('sgxHD').click()); await sleep(400);
    const r = await pg.evaluate(() => {
      const sec = d => document.querySelector('.sgx-panel [data-d="' + d + '"]').closest('.sgx-m'), day = d => document.querySelector('.sgx-panel [data-d="' + d + '"]');
      const head = d => { const s = sec(d); return { g: s.querySelector('h3').textContent, h: (s.querySelector('.sgx-mh .nz-hj') || {}).textContent || '', lg: [...s.querySelectorAll('.sgx-lg span')].map(x => x.textContent) }; };
      const ev = d => { const b = day(d); return (b.className.match(/ev-(\w)/) || [])[1] || '' };
      const mk = d => { const m = day(d).querySelector('.sgx-mk'); return m ? getComputedStyle(m) : null; };
      return { dec: head('2026-12-16'), feb: head('2027-02-08'), mar: head('2027-03-01'), may: head('2027-05-16'),
        ev: ['2027-02-07', '2027-02-08', '2027-03-08', '2027-03-09', '2027-03-10', '2027-05-13', '2027-05-14', '2027-05-16', '2027-05-19', '2027-05-20'].map(ev).join(','),
        lab: ['2027-03-01', '2027-03-09', '2027-05-16'].map(d => day(d).getAttribute('aria-label')),
        note: (document.querySelector('.sgx-panel .sgx-hjn') || {}).textContent || '', h3s: [...document.querySelectorAll('.sgx-panel .sgx-m h3')].map(x => x.textContent).join(' '),
        hj: [...document.querySelectorAll('.sgx-panel .nz-hj')].map(x => x.textContent).join(' '),
        dot: (mk('2027-03-02') || {}).backgroundColor, ring: (mk('2027-03-09') || {}).borderTopColor, dia: (mk('2027-05-16') || {}).borderTopColor, sheet: getComputedStyle(document.querySelector('.sgx-panel')).backgroundColor };
    });
    const AR = lang === 'ar', X = AR ? '(متوقع)' : '(expected)';
    ok('hijri ' + lang + ' ' + theme + ' | every month heading has a quiet Hijri second line, ' + (AR ? '«رمضان – شوال 1448 (متوقع)»' : '"Ramadan – Shawwal 1448 (expected)"') + ' under March 2027, in Western digits; the Gregorian headings stay Gregorian',
      r.mar.g === (AR ? 'مارس 2027' : 'March 2027') && r.mar.h === (AR ? 'رمضان – شوال 1448 (متوقع)' : 'Ramadan – Shawwal 1448 (expected)') && r.dec.h === (AR ? 'جمادى الآخرة – رجب 1448 (متوقع)' : 'Jumada II – Rajab 1448 (expected)') &&
      !/[٠-٩۰-۹]/.test(r.hj + r.h3s) && !/144\d/.test(r.h3s), J({ dec: r.dec, mar: r.mar }));
    ok('hijri ' + lang + ' ' + theme + ' | markers: Ramadan 8 Feb to 8 Mar 2027 (dot), Eid al-Fitr 9 Mar (ring), Hajj and Eid al-Adha 14–19 May (diamond); none the day before or after',
      r.ev === ',r,r,f,,,h,h,h,', r.ev);
    ok('hijri ' + lang + ' ' + theme + ' | a legend under each marked month says «' + X + '», and a note says Hijri dates may differ by a day with the moon sighting',
      r.feb.lg.join('|') === (AR ? 'رمضان (متوقع)' : 'Ramadan (expected)') && r.mar.lg.join('|') === (AR ? 'رمضان (متوقع)|عيد الفطر (متوقع)' : 'Ramadan (expected)|Eid al-Fitr (expected)') &&
      r.may.lg.join('|') === (AR ? 'الحج وعيد الأضحى (متوقع)' : 'Hajj and Eid al-Adha (expected)') && (AR ? /رؤية الهلال/.test(r.note) : /moon sighting/.test(r.note)), J([r.feb.lg, r.mar.lg, r.may.lg, r.note]));
    ok('hijri ' + lang + ' ' + theme + ' | each day\'s screen-reader name gives the Hijri date with «' + X + '» and the occasion',
      r.lab[0].includes(AR ? '22 رمضان 1448 (متوقع)' : '22 Ramadan 1448 (expected)') && r.lab[1].includes(AR ? '1 شوال 1448 (متوقع)، عيد الفطر' : '1 Shawwal 1448 (expected), Eid al-Fitr') && r.lab[2].includes(AR ? '10 ذو الحجة 1448 (متوقع)، الحج وعيد الأضحى' : '(expected), Hajj and Eid al-Adha'), J(r.lab));
    ok('hijri ' + lang + ' ' + theme + ' | the markers are 3:1 or more against the sheet (non-text contrast)', [r.dot, r.ring, r.dia].every(c => c && cr(c, r.sheet) >= 3), J([r.dot, r.ring, r.dia, r.sheet]));
    // choosing 1–4 March 2027: the range shows 22 and 25 Ramadan 1448, and Done says how many nights
    await pg.evaluate(() => { document.querySelector('.sgx-panel [data-d="2027-03-01"]').click(); document.querySelector('.sgx-panel [data-d="2027-03-04"]').click(); }); await sleep(200);
    const s = await pg.evaluate(() => ({ hj: [...document.querySelectorAll('.sgx-panel .sgx-dh .nz-hj')].map(x => x.textContent), done: document.querySelector('.sgx-panel [data-done]').textContent, nn: document.querySelector('.sgx-panel .sgx-nn').textContent }));
    ok('hijri ' + lang + ' ' + theme + ' | the chosen range shows its Hijri dates (' + (AR ? '22 رمضان 1448 → 25 رمضان 1448' : '22 Ramadan 1448 → 25 Ramadan 1448') + ') and Done says «' + (AR ? 'تم · 3 ليالٍ' : 'Done · 3 nights') + '»',
      s.hj.join('>') === (AR ? '22 رمضان 1448>25 رمضان 1448' : '22 Ramadan 1448>25 Ramadan 1448') && s.done === (AR ? 'تم · 3 ليالٍ' : 'Done · 3 nights') && s.nn === (AR ? '3 ليالٍ' : '3 nights'), J(s));
    // the Done label uses the one plural helper: 1, 2 and 11 nights
    const L = [];
    for (const [a, c] of [['2027-03-01', '2027-03-02'], ['2027-03-01', '2027-03-03'], ['2027-03-01', '2027-03-12']]) {
      await pg.evaluate((a, c) => { document.querySelector('.sgx-panel [data-d="' + a + '"]').click(); document.querySelector('.sgx-panel [data-d="' + c + '"]').click(); }, a, c); await sleep(120);
      L.push(await pg.evaluate(() => document.querySelector('.sgx-panel [data-done]').textContent));
    }
    ok('hijri ' + lang + ' ' + theme + ' | Done follows the plural rules: ' + (AR ? '«تم · ليلة»، «تم · ليلتان»، «تم · 11 ليلة»' : 'Done · 1 night, 2 nights, 11 nights'), L.join('|') === (AR ? 'تم · ليلة|تم · ليلتان|تم · 11 ليلة' : 'Done · 1 night|Done · 2 nights|Done · 11 nights'), L.join('|'));
    ok('hijri ' + lang + ' ' + theme + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  });

  // ---- J) the home and the search sheet do not load the app background photo (it stays on «More», the sections and the results)
  await safe('photo', async () => {
    const pg = await page({ clock: false }); await pg.setCacheEnabled(false);
    const got = {};
    for (const u of ['/', '/?p=s#search', '/?p=m#more']) { pg._req.length = 0; await go(pg, u, 600); got[u] = pg._req.filter(x => /\/img\/bg\/nuzul-bg/.test(x)).map(x => x.split('/').pop()); }
    ok('photo | the home and the search sheet download no background photo; «More» still shows it', !got['/'].length && !got['/?p=s#search'].length && got['/?p=m#more'].length >= 1, J(got));
    await done(pg);
  });

  report();
  await b.close();
})();
