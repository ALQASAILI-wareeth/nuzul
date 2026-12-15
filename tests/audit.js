// NUZUL — regression checks for the deep audit of 14 Dec 2026 (each check names the audit finding it guards).
// Usage: PUPPETEER=<path to puppeteer-core> CHROME=<chrome binary> BASE=http://localhost:8765 node tests/audit.js
// Every request outside the local server is aborted or answered locally, so nothing reaches partners, Wikipedia or analytics.
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const B = process.env.BASE || 'http://localhost:8765';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const fails = [];
const ok = (name, cond, extra) => { if (cond) pass++; else fails.push(name + (extra ? ' :: ' + extra : '')); };
// A fixed clock (Asia/Dubai) for the date checks: the Date constructor and Date.now() return this moment.
const clockAt = iso => `(() => { const T = new Date(${JSON.stringify(iso)}).getTime(), R = Date;
  class D extends R { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
  window.Date = D; })();`;
(async () => {
  const b = await p.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  async function page(opts = {}) {
    const cx = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext());
    const pg = await cx.newPage(); pg._e = []; pg._csp = [];
    pg.on('pageerror', e => pg._e.push(e.message));
    pg.on('console', m => { if (/Content Security Policy|Content-Security-Policy/.test(m.text())) pg._csp.push(m.text()); });
    await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    if (opts.tz) await pg.emulateTimezone(opts.tz);
    if (opts.clock) await pg.evaluateOnNewDocument(clockAt(opts.clock));
    await pg.setRequestInterception(true);
    pg.on('request', r => r.url().startsWith(B) ? r.continue() : r.abort());
    return pg;
  }
  const done = pg => pg.browserContext().close();

  // B-04 / B-05 / B-20: the business request parser (no browser needed)
  { const P = require(require('path').join(__dirname, '..', 'business-parser.js')), T = { today: '2026-12-14T10:00:00' };
    const sum = t => P.parse(t, T).destinations.map(d => d.city.en + ' ' + d.cin + '>' + d.cout + ' r' + d.rooms + ' c' + (d.cars || 0)).join(' ; ');
    const lines = sum('دبي: 5 غرف من 10/1 إلى 14/1\nإسطنبول: 3 غرف من 14/1 إلى 18/1'), commas = sum('دبي: 5 غرف من 10/1 إلى 14/1، إسطنبول: 3 غرف من 14/1 إلى 18/1');
    ok('B-04 a request written one city per line is understood like the same request with commas', lines === commas && /Istanbul 2027-01-14>2027-01-18 r3/.test(lines), lines + ' | ' + commas);
    const en = sum('Dubai: 5 rooms from 10/1 to 14/1\nIstanbul: 3 rooms from 14/1 to 18/1\n2 cars in Istanbul');
    ok('B-04 English, three lines: each city keeps its own rooms, dates and cars', /Dubai 2027-01-10>2027-01-14 r5 c0/.test(en) && /Istanbul 2027-01-14>2027-01-18 r3 c2/.test(en), en);
    for (const [t, want] of [['5 rooms in Dubai near Dubai Mall', 'r5'], ['4 غرف في دبي قرب دبي مول', 'r4'], ['10 غرف في مكة قريب من برج الساعة مكة', 'r10'], ['3 rooms in Istanbul with a car in Istanbul', 'r3']]) {
      const x = sum(t); ok('B-05 a city named twice in one sentence is counted once: "' + t + '"', x.split(' ; ').length === 1 && x.includes(' ' + want + ' '), x);
    }
    for (const t of ['5 rooms in Dubai 29/2 to 3/3', 'غرفتين في دبي من 31/4 الى 3/5']) {
      const R = P.parse(t, T); ok('B-20 an impossible date ("' + t + '") is not turned into another date: dates are marked as assumed', !!(R.assumed && R.assumed.dates), JSON.stringify(R.assumed) + ' ' + sum(t));
    }
    const leap = sum('2 rooms Paris 29/2/2028 - 2/3/2028');
    ok('B-20 a real leap day (29/2/2028) is still accepted', /2028-02-29>2028-03-02/.test(leap), leap);
  }

  // A-01: built-in JavaScript property names as the destination must not break the results page
  for (const d of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    const pg = await page();
    await pg.goto(B + '/results.html?d=' + encodeURIComponent(d), { waitUntil: 'networkidle2' }); await sleep(500);
    const r = await pg.evaluate(() => ({ cards: document.querySelectorAll('#cards .pc').length, title: (document.getElementById('title') || {}).textContent || '' }));
    ok('A-01 results.html?d=' + d + ' opens without errors and with the 4 booking-site cards', !pg._e.length && r.cards === 4, JSON.stringify({ errors: pg._e.slice(0, 2), r }));
    await done(pg);
  }
  { const pg = await page();
    await pg.goto(B + '/', { waitUntil: 'domcontentloaded' });
    const href = await pg.evaluate(() => { const d = document.getElementById('dest'); d.value = 'constructor'; d.dispatchEvent(new Event('input', { bubbles: true })); return document.getElementById('go').getAttribute('href') || ''; });
    ok('A-01 home: typing "constructor" builds a search link without d=undefined', /[?&]d=constructor\b/.test(href) && !/d=undefined/.test(href), href);
    await done(pg); }

  // C-01 / D-01: a deal whose check-in date has passed sends tomorrow's date (same nights), never a past date
  for (const clock of ['2026-12-14T10:00:00+04:00', '2027-01-20T23:30:00+04:00']) {
    const pg = await page({ tz: 'Asia/Dubai', clock });
    await pg.goto(B + '/#deals', { waitUntil: 'networkidle2' }); await sleep(600);
    const r = await pg.evaluate(() => {
      const more = document.getElementById('dlMore'); if (more && !more.hidden) more.click();
      const today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
      const out = [];
      document.querySelectorAll('#dlGrid a').forEach(a => {
        let land = ''; try { land = new URL(a.href).searchParams.get('landingPage') || ''; } catch (e) {}
        const m = land && new URL(land).searchParams;
        if (m && m.get('startDate')) out.push({ s: m.get('startDate'), e: m.get('endDate'), dest: m.get('destination') });
      });
      return { today, out };
    });
    const bad = r.out.filter(x => x.s < r.today || x.e <= x.s);
    ok('C-01 deals at ' + clock + ': every deal link has check-in today or later and check-out after it', r.out.length > 0 && !bad.length, JSON.stringify({ today: r.today, n: r.out.length, bad: bad.slice(0, 3) }));
    ok('D-17 deals at ' + clock + ': Hotels.com destination is Mecca/Medina, never Makkah/Madinah', !r.out.some(x => /^(Makkah|Madinah)$/.test(x.dest)), JSON.stringify(r.out.map(x => x.dest)));
    await done(pg);
  }

  // A-05: a link from outside NUZUL (e.g. shared on WhatsApp) that names a hotel opens its sheet, but adds a "My trips" entry
  // only after the visitor's own tap; NUZUL's own links to a hotel (typed hotel search, luxury rail, favourites) still save it
  { const pg = await page();
    await pg.goto(B + '/results.html?d=' + encodeURIComponent('Raffles Makkah Palace') + '&ci=2027-03-01&co=2027-03-05&a=2', { waitUntil: 'networkidle2' }); await sleep(1200);
    const r = await pg.evaluate(() => ({ open: !!document.querySelector('#sh.on, .sh.on'), hist: localStorage.getItem('nuzul_history') }));
    ok('A-05 hotel named in the link: the sheet opens by itself', r.open, JSON.stringify(r));
    ok('A-05 hotel named in the link: no "My trips" entry without a click', !r.hist || r.hist === '[]', r.hist);
    // the visitor then taps a booking site in that sheet: the trip is recorded (the link itself is not followed)
    const r2 = await pg.evaluate(() => { const a = document.querySelector('#shp .sha'); if (!a) return 'no partner link';
      a.addEventListener('click', e => e.preventDefault(), { once: true }); a.click();
      const h = JSON.parse(localStorage.getItem('nuzul_history') || '[]'); return h.length === 1 && h[0].go === true ? 'ok' : JSON.stringify(h); });
    ok('A-05 after the visitor taps a booking site in the auto-opened sheet, the trip is saved as visited', r2 === 'ok', r2);
    await done(pg); }
  { const pg = await page();
    await pg.goto(B + '/results.html?d=' + encodeURIComponent('Raffles Makkah Palace') + '&ci=2027-03-01&co=2027-03-05&a=2', { waitUntil: 'networkidle2', referer: B + '/' }); await sleep(1200);
    const r = await pg.evaluate(() => ({ open: !!document.querySelector('#sh.on, .sh.on'), n: JSON.parse(localStorage.getItem('nuzul_history') || '[]').length }));
    ok('A-05 the same hotel link opened from a NUZUL page (typed hotel search, luxury rail) is still saved in "My trips"', r.open && r.n === 1, JSON.stringify(r));
    await done(pg); }
  { const pg = await page();
    await pg.goto(B + '/results.html?d=Makkah&ci=2027-03-01&co=2027-03-05&a=2', { waitUntil: 'networkidle2' }); await sleep(600);
    await pg.evaluate(() => { const c = document.querySelector('#hl > .hc'); if (c) c.click(); }); await sleep(400);
    const h = await pg.evaluate(() => JSON.parse(localStorage.getItem('nuzul_history') || '[]').length);
    ok('A-05 a hotel the visitor opens by hand is still saved in "My trips"', h === 1, 'entries=' + h);
    await done(pg); }

  // A-02: with hashes instead of 'unsafe-inline', normal use causes no CSP violation, and broken hotel photos still fall back
  { const pg = await page();
    for (const u of ['/', '/#search', '/results.html?d=Dubai', '/results.html?d=Zzzland', '/privacy.html', '/guide.html#h=Hilton&c=Dubai', '/no-such-page']) {
      await pg.goto(B + u, { waitUntil: 'networkidle2' }); await sleep(300);
    }
    ok('A-02 no CSP violation on home, search, results, privacy, guide and 404', !pg._csp.length, pg._csp.slice(0, 2).join(' | '));
    await done(pg); }
  { const pg = await page();
    await pg.setRequestInterception(false); await pg.setRequestInterception(true);
    pg.removeAllListeners('request');
    pg.on('request', r => (r.url().startsWith(B) && !/\/img\/hotels\//.test(r.url())) ? r.continue() : r.abort());
    await pg.goto(B + '/results.html?d=Makkah', { waitUntil: 'networkidle2' });
    await pg.evaluate(async () => { for (const i of document.querySelectorAll('#hl .hi img')) { i.loading = 'eager'; i.scrollIntoView(); await new Promise(r => setTimeout(r, 30)); } });
    await sleep(800);
    const r = await pg.evaluate(() => { const imgs = [...document.querySelectorAll('#hl .hi img[data-fb]')]; return { n: imgs.length, fell: imgs.filter(i => i.closest('.hi').classList.contains('noimg')).length }; });
    ok('A-02 hotel photos that fail to load still get the plain background (no broken-image icon)', r.n > 0 && r.fell === r.n, JSON.stringify(r));
    await done(pg); }

  // B-02: swiping a dates/guests panel down (to close it) or dragging inside the calendar never reloads the page; pulling from the top still does
  async function drag(pg, x, y0, dist, steps = 12) {
    const c = await pg.target().createCDPSession();
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + dist * i / steps }] }); await sleep(16); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.detach();
  }
  const centre = (pg, sel) => pg.evaluate(q => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) }; }, sel);
  for (const k of [
    { name: 'dates panel handle', open: '#sgxHD', handle: '.sgx-panel .sgx-grab' },
    { name: 'guests panel title', open: '#sgxHG', handle: '.sgx-panel .sgx-top h2' },
    { name: 'inside the calendar', open: '#sgxHD', handle: '.sgx-panel .sgx-cal' }]) {
    const pg = await page();
    await pg.goto(B + '/#search', { waitUntil: 'networkidle2' }); await sleep(500);
    await pg.evaluate(() => { const d = document.getElementById('dest'); d.value = 'London'; d.dispatchEvent(new Event('input', { bubbles: true })); window.__mark = 1; });
    await pg.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); }, k.open); await sleep(500);
    const r = await centre(pg, k.handle);
    if (!r) { ok('B-02 ' + k.name + ': found', false, 'no element'); await done(pg); continue; }
    await drag(pg, r.x, r.y, 250); await sleep(1300);
    const s = await pg.evaluate(() => ({ reloaded: window.__mark !== 1, dest: (document.getElementById('dest') || {}).value }));
    ok('B-02 swipe 250px on the ' + k.name + ': no reload, the typed destination stays', !s.reloaded && s.dest === 'London', JSON.stringify(s));
    await done(pg);
  }
  { const pg = await page();
    await pg.goto(B + '/', { waitUntil: 'networkidle2' }); await sleep(500);
    await pg.evaluate(() => { window.__mark = 1; window.scrollTo(0, 0); });
    await drag(pg, 195, 140, 260); await sleep(1800);
    const reloaded = await pg.evaluate(() => window.__mark !== 1);
    ok('B-02 pulling down from the top of the page (no panel open) still refreshes', reloaded, 'reloaded=' + reloaded);
    await done(pg); }

  // B-03: switching language keeps the name, company, contact and notes typed in the business request
  { const pg = await page();
    await pg.goto(B + '/#business', { waitUntil: 'networkidle2' }); await sleep(600);
    const r = await pg.evaluate(async () => {
      const t = document.getElementById('bzText'); t.value = '5 rooms in Dubai from 10/1 to 14/1'; document.getElementById('bzGo').click();
      await new Promise(r => setTimeout(r, 400));
      const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
      set('bzName', 'Sara'); set('bzCo', 'ACME'); set('bzContact', 'sara@example.com'); set('bzExtra', 'Near the metro');
      document.getElementById('langBtn').click(); await new Promise(r => setTimeout(r, 500));
      const g = id => (document.getElementById(id) || {}).value, m = (document.getElementById('bzMail') || {}).href || '';
      return { lang: document.documentElement.lang, name: g('bzName'), co: g('bzCo'), contact: g('bzContact'), extra: g('bzExtra'), mailHasName: decodeURIComponent(m).includes('Sara') };
    });
    ok('B-03 business request: language switch keeps the four contact fields and the email still carries them', r.name === 'Sara' && r.co === 'ACME' && r.contact === 'sara@example.com' && r.extra === 'Near the metro' && r.mailHasName, JSON.stringify(r));
    await done(pg); }

  // B-06 / B-08: city cards opened by keyboard, and luxury hotels with no destination typed, carry the visitor's dates and guests
  async function pickDatesGuests(pg) {
    await pg.evaluate(() => { location.hash = 'search'; }); await sleep(400);
    await pg.evaluate(() => document.getElementById('sgxHD').click()); await sleep(300);
    await pg.evaluate(() => { document.querySelector('[data-d="2027-01-20"]').click(); document.querySelector('[data-d="2027-01-25"]').click(); document.querySelector('[data-done]').click(); }); await sleep(300);
    await pg.evaluate(() => document.getElementById('sgxHG').click()); await sleep(300);
    await pg.evaluate(() => { document.querySelector('.sgx-row[data-k="adults"] [data-s="1"]').click(); document.querySelector('[data-done]').click(); }); await sleep(300);
  }
  const qp = h => { try { return Object.fromEntries(new URL(h, B).searchParams); } catch (e) { return {}; } };
  { const pg = await page({ tz: 'Asia/Dubai', clock: '2026-12-14T10:00:00+04:00' });
    await pg.setViewport({ width: 1366, height: 900 });
    await pg.goto(B + '/', { waitUntil: 'networkidle2' }); await sleep(400);
    await pickDatesGuests(pg);
    await pg.evaluate(() => { location.hash = 'destinations'; }); await sleep(500);
    await pg.focus('#grid a.city');
    const nav = pg.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {}); await pg.keyboard.press('Enter'); await nav;
    const c = qp(await pg.evaluate(() => location.href));
    ok('B-06 city card opened with the keyboard: the results carry the picked dates and adults', c.ci === '2027-01-20' && c.co === '2027-01-25' && c.a === '3', JSON.stringify(c));
    await done(pg); }
  { const pg = await page({ tz: 'Asia/Dubai', clock: '2026-12-14T10:00:00+04:00' });
    await pg.goto(B + '/', { waitUntil: 'networkidle2' }); await sleep(400);
    await pickDatesGuests(pg);
    await pg.evaluate(() => { location.hash = 'luxury'; }); await sleep(500);
    const nav = pg.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {}); await pg.tap('#lxRail a.lx'); await nav;
    const l = qp(await pg.evaluate(() => location.href));
    ok('B-08 luxury hotel tapped with no destination typed: the results carry the picked dates and adults', l.ci === '2027-01-20' && l.co === '2027-01-25' && l.a === '3' && !!l.d, JSON.stringify(l));
    await done(pg); }

  // B-09: switching language on the Search page keeps #search in the address
  { const pg = await page();
    await pg.goto(B + '/#search', { waitUntil: 'networkidle2' }); await sleep(500);
    await pg.evaluate(() => document.getElementById('langBtn').click()); await sleep(300);
    const h = await pg.evaluate(() => location.hash);
    ok('B-09 language switch on #search keeps #search', h === '#search', h);
    await done(pg); }

  // B-11 / B-12 / N2: impossible dates from a link are ignored, "1 adult" in English, rooms never above adults
  { const pg = await page();
    await pg.goto(B + '/results.html?d=Dubai&ci=2027-02-29&co=2027-03-03&a=1&r=5&lang=en', { waitUntil: 'networkidle2' }); await sleep(600);
    const r = await pg.evaluate(() => {
      const hc = [...document.querySelectorAll('#cards a')].map(a => a.href).find(h => /hotels\.com/.test(h)) || '';
      let land = ''; try { land = new URL(hc).searchParams.get('landingPage') || ''; } catch (e) {}
      const m = land ? new URL(land).searchParams : new URLSearchParams();
      return { text: document.body.innerText, start: m.get('startDate'), rooms: m.get('rooms') };
    });
    ok('B-11 a link with 2027-02-29 (no such day) does not reach the booking sites', r.start !== '2027-02-29', 'startDate=' + r.start);
    ok('B-12 English results say "1 adult", never "1 adults"', !/\b1 adults\b/.test(r.text), (r.text.match(/\d+ adults?/) || [''])[0]);
    ok('N2 a link with more rooms than adults (a=1&r=5) sends 1 room', r.rooms === '1', 'rooms=' + r.rooms);
    await done(pg); }

  // B-10: switch language on results, go Back: the home page (restored from the back-forward cache) follows the saved language everywhere
  { const pg = await page();
    await pg.goto(B + '/#search', { waitUntil: 'networkidle2' }); await sleep(300);
    await pg.evaluate(() => { window.__persist = []; window.addEventListener('pageshow', e => window.__persist.push(e.persisted)); });
    await pg.type('#dest', 'Dubai');
    const nav = pg.waitForNavigation({ waitUntil: 'networkidle2' }); await pg.evaluate(() => document.getElementById('go').click()); await nav; await sleep(300);
    await pg.evaluate(() => document.getElementById('langBtn').click()); await sleep(200);
    await pg.goBack({ waitUntil: 'networkidle2' }); await sleep(600);
    const r = await pg.evaluate(() => ({ bf: (window.__persist || []).includes(true), lang: document.documentElement.lang, stored: localStorage.getItem('nuzul_lang'),
      nav: ((document.getElementById('sgxNav') || {}).textContent || '').replace(/\s+/g, ' ').trim() }));
    // when the browser did not use the back-forward cache, the page simply reloads in the saved language, which is also correct
    ok('B-10 Back after switching language: page language and bottom bar follow the saved language', r.lang === r.stored && (!r.nav || (r.stored === 'en' ? !/[؀-ۿ]/.test(r.nav) : /[؀-ۿ]/.test(r.nav))), JSON.stringify(r));
    await done(pg); }

  // V-D-N1: a favourite saved under a hotel's former name still shows after the rename
  { const pg = await page();
    await pg.evaluateOnNewDocument(() => { try { localStorage.setItem('nuzul_favs', JSON.stringify([{ id: 'cape town|the table bay hotel', city: 'cape town', d: 'Cape Town', cityAr: 'كيب تاون', n: 'The Table Bay Hotel', ar: 'فندق تيبل باي', ts: 1 }])); } catch (e) {} });
    await pg.goto(B + '/results.html?d=Cape%20Town&fav=1', { waitUntil: 'networkidle2' }); await sleep(700);
    const r = await pg.evaluate(() => [...document.querySelectorAll('#hl > .hc')].map(c => c.textContent).filter(t => /InterContinental Table Bay|تيبل باي/.test(t)).length);
    ok('V-D-N1 a favourite saved as "The Table Bay Hotel" shows as the renamed hotel in the favourites tab', r === 1, 'cards=' + r);
    await done(pg); }

  // C-N1: a link that names any Wikipedia article (a person, a painting, a company…) must not put that article's photos under a
  // NUZUL heading. For a destination that is not in NUZUL's lists, Wikipedia photos are used only when the article is a place
  // (it has map coordinates). Checked on real Wikipedia answers recorded on 14–15 Dec 2026 (tests/fixtures/wikipedia-places).
  { const fs = require('fs'), path = require('path'), FX = path.join(__dirname, 'fixtures', 'wikipedia-places');
    const fx = n => JSON.parse(fs.readFileSync(path.join(FX, n + '.json'), 'utf8'));
    const html = fs.readFileSync(path.join(__dirname, '..', 'results.html'), 'utf8');
    const code = (html.split('// C-N1 place check (tests/audit.js runs this block on recorded Wikipedia answers): start')[1] || '').split('// C-N1 place check: end')[0];
    const make = (wjson, store) => new Function('wjson', 'wsec', 'wSave', code + '\nreturn { placeCo, placeOf, placeCheck };')(wjson, n => (store[n] = store[n] || {}), () => {});
    const L = JSON.parse(fs.readFileSync(path.join(FX, 'titles.json'), 'utf8'));
    const batches = ['ar_batch_1', 'ar_batch_2', 'ar_batch_3', 'en_places', 'en_non', 'en_fallback_extra', 'en_fallback_extra2'].map(fx);
    const { placeOf } = make(null, {});
    const titlesOf = f => new URL(f.url).searchParams.get('titles').split('|');
    const verdict = {}, found = {};   // requested title -> true/false, and whether Wikipedia has a normal article for it
    for (const f of batches) { const ar = f.url.startsWith('https://ar.'), q = f.response.query;
      for (const t of titlesOf(f)) { const v = placeOf(f.response, t, ar); verdict[t] = v;
        let r = t; (q.normalized || []).forEach(n => { if (n.from === r) r = n.to; }); (q.redirects || []).forEach(n => { if (n.from === r) r = n.to; });
        const pg = Object.values(q.pages).find(p => p.title === r) || {}; found[t] = !('missing' in pg) && !(pg.pageprops && 'disambiguation' in pg.pageprops); } }
    const full = t => { const v = verdict[t]; if (!v) return undefined; if (v.ok || !v.en) return v.ok; return verdict[v.en] ? verdict[v.en].ok : undefined; };
    const places = L.AR_PLACES.concat(L.EN_PLACES).filter(t => found[t]), non = L.AR_NON.concat(L.EN_NON).filter(t => found[t]);
    const arP = L.AR_PLACES.filter(t => found[t]), enP = L.EN_PLACES.filter(t => found[t]);
    const missedP = places.filter(t => full(t) !== true), acceptedN = non.filter(t => full(t) !== false);
    ok('C-N1 recorded answers: every real place is accepted (' + arP.length + ' Arabic, ' + enP.length + ' English, countries included)', arP.length >= 40 && enP.length >= 20 && missedP.length === 0, 'missed: ' + missedP.join(', '));
    // Known limit: company articles whose infobox gives the headquarters' coordinates count as places (their lead photo is the headquarters)
    const KNOWN = ['Microsoft', 'Nike, Inc.', 'مايكروسوفت'];
    ok('C-N1 recorded answers: people, films, paintings, concepts, events and most companies are refused (' + non.length + ' non-places; known limit: ' + KNOWN.join(', ') + ')', non.length >= 20 && acceptedN.length === KNOWN.length && KNOWN.every(t => acceptedN.includes(t)), 'accepted: ' + acceptedN.join(', '));
    const nf = L.AR_PLACES.concat(L.EN_PLACES, L.AR_NON, L.EN_NON).filter(t => !found[t]);
    ok('C-N1 recorded answers: a missing article or a disambiguation page never counts as a place', nf.length > 0 && nf.every(t => full(t) === false), nf.map(t => t + '=' + full(t)).join(', '));
    // the browser's own requests: exactly the recorded URLs, one shared answer per name, the English article tried only when the Arabic one has no coordinates
    const single = ['ar_prague', 'ar_thailand', 'ar_hongkong', 'en_hongkong', 'ar_venus', 'en_venus', 'en_prague', 'ar_salah', 'en_salah'].map(fx);
    const byUrl = {}; single.forEach(f => byUrl[f.url] = f.response);
    const seen = [], store = {}, net = async u => { seen.push(u); if (!byUrl[u]) throw new Error('not recorded: ' + u); return byUrl[u]; };
    const C = make(net, store), want = { 'براغ': true, 'تايلاند': true, 'هونغ كونغ': true, 'Prague': true, 'مولد فينوس': false, 'The Birth of Venus': false, 'محمد صلاح': false };
    const got = {}; for (const n of Object.keys(want)) got[n] = await C.placeCheck(n);
    await Promise.all([C.placeCheck('براغ'), C.placeCheck('براغ')]);
    ok('C-N1 recorded single answers: the page asks for exactly the recorded URLs and gets the right verdicts (Hong Kong via its English article)', Object.keys(want).every(n => got[n] === want[n]) && seen.every(u => byUrl[u]) && seen.length === 10, JSON.stringify(got) + ' requests=' + seen.length);
    ok('C-N1 verdicts are kept with the photo cache (true/false only)', Object.keys(want).every(n => store.plc[n] === want[n]), JSON.stringify(store.plc));
    const st2 = {}, F = make(async () => { throw new Error('offline'); }, st2), r1 = await F.placeCheck('براغ'), again = await F.placeCheck('براغ'), after1 = JSON.stringify(st2.plc || {});
    const st3 = {}, E = make(async () => ({ error: { code: 'ratelimited' } }), st3), r3 = await E.placeCheck('Prague');
    const G = make(net, st2), r2 = await G.placeCheck('براغ');
    ok('C-N1 a failed check (offline, API error) is never saved as "not a place", and the next visit asks again', r1 === null && again === null && r3 === null && after1 === '{}' && !('Prague' in (st3.plc || {})) && r2 === true && st2.plc['براغ'] === true, JSON.stringify({ r1, again, r3, after1, r2, st3: st3.plc }));

    // In the browser: Wikipedia answered with the recorded place-check answers; page images answered with a local photo
    const jpg = fs.readFileSync(path.join(__dirname, '..', 'img', 'bg', 'nuzul-bg-wide.jpg'));
    const IMG = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/View_of_the_city.jpg/1280px-View_of_the_city.jpg';
    async function wpage(opt = {}) {
      const cx = await b.createBrowserContext(); const pg = await cx.newPage(); pg._e = []; pg._wiki = [];
      pg.on('pageerror', e => pg._e.push(e.message));
      await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      if (opt.seed) await pg.evaluateOnNewDocument(s => { try { if (!sessionStorage.getItem('e2seeded')) { localStorage.setItem('nuzul_wiki', s); sessionStorage.setItem('e2seeded', '1'); } } catch (e) {} }, opt.seed);
      await pg.setRequestInterception(true);
      pg.on('request', r => { const u = r.url(); if (u.startsWith(B)) return r.continue();
        const J = o => r.respond({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(o) });
        if (/wikipedia\.org\/w\/api\.php/.test(u)) { pg._wiki.push(decodeURIComponent(u));
          if (u.includes('prop=coordinates')) { if (pg._down) return r.abort(); return byUrl[u] ? J(byUrl[u]) : r.abort(); }
          if (u.includes('generator=images')) { const pages = {}; for (let i = 0; i < 6; i++) pages[i + 1] = { title: 'File:City view ' + i + '.jpg', imagerepository: 'shared', imageinfo: [{ thumburl: IMG.replace('View_of_the_city', 'City_view_' + i), width: 2000, height: 1300, mime: 'image/jpeg', extmetadata: { Artist: { value: 'A' }, LicenseShortName: { value: 'CC BY 4.0' } } }] }; return J({ query: { pages } }); }
          const t = new URL(u).searchParams.get('titles').split('|'), pages = {}; t.forEach((x, i) => pages[i + 1] = { title: x, pageimage: 'View_of_the_city.jpg', thumbnail: { source: IMG } }); return J({ query: { pages } }); }
        if (/commons\.wikimedia\.org\/w\/api/.test(u)) return J({ query: { pages: {} } });
        if (/upload\.wikimedia\.org/.test(u)) return r.respond({ status: 200, headers: { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' }, body: jpg });
        r.abort(); });
      return pg; }
    const look = pg => pg.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 500));
      let w = {}; try { w = JSON.parse(localStorage.getItem('nuzul_wiki')) || {}; } catch (e) {}
      return { hero: /upload\.wikimedia\.org/.test(document.getElementById('top').style.backgroundImage), pics: document.querySelectorAll('#hl .hi:not(.noimg) img').length, cards: document.querySelectorAll('#hl .hc').length,
        title: document.getElementById('hsTitle').textContent, plc: w.plc || {}, heroKeys: Object.keys(w.hero || {}) }; });
    const q = d => '/results.html?d=' + encodeURIComponent(d) + '&ci=2027-03-01&co=2027-03-04';
    const nCheck = pg => pg._wiki.filter(u => u.includes('prop=coordinates')).length, nImg = (pg, t) => pg._wiki.filter(u => !u.includes('prop=coordinates') && u.includes(t)).length;
    for (const [d, en] of [['براغ', 0], ['هونغ كونغ', 1]]) {
      const pg = await wpage(); await pg.goto(B + q(d), { waitUntil: 'networkidle2' }); await sleep(1200); const s = await look(pg);
      ok('C-N1 browser: unlisted place «' + d + '» keeps its header photo, photo cards and named title' + (en ? ' (checked through its English article)' : ''), s.hero && s.pics >= 3 && s.title.includes(d) && s.plc[d] === true && nCheck(pg) === 1 + en && pg._e.length === 0, JSON.stringify(s) + ' checks=' + nCheck(pg) + ' ' + pg._e.join('|'));
      await pg.browserContext().close(); }
    for (const d of ['The Birth of Venus', 'مولد فينوس', 'محمد صلاح']) {
      const pg = await wpage(); await pg.goto(B + q(d), { waitUntil: 'networkidle2' }); await sleep(1200); const s = await look(pg);
      ok('C-N1 browser: a link naming «' + d + '» (not a place) shows no Wikipedia photo, a general title, the booking cards, and asks Wikipedia for no image', !s.hero && s.pics === 0 && /لبحثك/.test(s.title) && s.cards >= 5 && s.plc[d] === false && nImg(pg, 'pageimages') === 0 && nImg(pg, 'generator=images') === 0 && pg._e.length === 0 && await pg.evaluate(() => document.querySelectorAll('#cards .pc .cta').length === 4), JSON.stringify(s) + ' ' + pg._e.join('|'));
      await pg.browserContext().close(); }
    { // Wikipedia unreachable for the check: no photo now, nothing saved; the next visit (network back) shows the photo
      const pg = await wpage(); pg._down = true; await pg.goto(B + q('براغ'), { waitUntil: 'networkidle2' }); await sleep(900); const s1 = await look(pg);
      pg._down = false; await pg.evaluate(() => { try { sessionStorage.removeItem('nuzul_wiki_cool'); } catch (e) {} }); await pg.reload({ waitUntil: 'networkidle2' }); await sleep(1200); const s2 = await look(pg);
      ok('C-N1 browser: a failed check shows no photo, saves no verdict and no "no photo"; the next visit shows the photo', !s1.hero && !('براغ' in s1.plc) && s1.heroKeys.length === 0 && s2.hero && s2.plc['براغ'] === true && pg._e.length === 0, JSON.stringify({ s1, s2 }));
      await pg.browserContext().close(); }
    for (const d of ['Dubai', 'دبي', 'Paris']) { // listed destinations: no place check at all, header photo as before
      const pg = await wpage(); await pg.goto(B + q(d), { waitUntil: 'networkidle2' }); await sleep(1200); const s = await look(pg);
      ok('C-N1 browser: listed destination «' + d + '» makes no place check and keeps its header photo', nCheck(pg) === 0 && s.hero && s.cards >= 5 && pg._e.length === 0, JSON.stringify(s) + ' checks=' + nCheck(pg));
      await pg.browserContext().close(); }
    { // a header photo saved for a crafted name before this check existed is not shown again, and is removed from the cache
      const seed = JSON.stringify({ t: Date.now(), hero: { 'n:the birth of venus': { src: IMG, file: 'Venus.jpg', who: '', lic: '' }, 'u:the birth of venus': { src: IMG, file: 'Venus.jpg', who: '', lic: '' } } });
      const pg = await wpage({ seed }); await pg.goto(B + q('The Birth of Venus'), { waitUntil: 'networkidle2' }); await sleep(1200); const s = await look(pg);
      ok('C-N1 browser: a photo cached for a crafted name before this check is cleared and forgotten', !s.hero && s.heroKeys.length === 0 && s.plc['The Birth of Venus'] === false, JSON.stringify(s));
      await pg.browserContext().close(); }
  }

  fails.forEach(f => console.log('FAIL', f));
  console.log('total', pass + fails.length, 'pass', pass);
  await b.close(); if (fails.length) process.exitCode = 1;
})();
