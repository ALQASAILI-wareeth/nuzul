// NUZUL — regression checks for the deep audit of 14 Dec 2026 (each check names the audit finding it guards).
// Usage: PUPPETEER=<path to puppeteer-core> CHROME=<chrome binary> BASE=http://localhost:8765 node tests/audit.js
// Every request outside the local server is aborted, so nothing reaches partners, Wikipedia or analytics.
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
      nav: ((document.getElementById('sgxNav') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      fields: [...document.querySelectorAll('.sgx-field')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' | ') }));
    const inLang = t => r.stored === 'en' ? !/[؀-ۿ]/.test(t) : /[؀-ۿ]/.test(t);
    // The check says whether the browser really restored the page from the back-forward cache (the case B-10 fixed). When it did,
    // the dates and guests buttons must follow the language too; when it did not, the page simply reloaded in the saved language.
    ok('B-10 Back after switching language (' + (r.bf ? 'restored from the back-forward cache' : 'NOT restored from the back-forward cache: reloaded instead') + '): page language and bottom bar follow the saved language' + (r.bf ? ', and so do the dates and guests buttons' : ''),
      r.lang === r.stored && (!r.nav || inLang(r.nav)) && (!r.bf || (!!r.fields && inLang(r.fields))), JSON.stringify(r));
    await done(pg); }

  // V-D-N1: a favourite saved under a hotel's former name still shows after the rename
  { const pg = await page();
    await pg.evaluateOnNewDocument(() => { try { localStorage.setItem('nuzul_favs', JSON.stringify([{ id: 'cape town|the table bay hotel', city: 'cape town', d: 'Cape Town', cityAr: 'كيب تاون', n: 'The Table Bay Hotel', ar: 'فندق تيبل باي', ts: 1 }])); } catch (e) {} });
    await pg.goto(B + '/results.html?d=Cape%20Town&fav=1', { waitUntil: 'networkidle2' }); await sleep(700);
    const r = await pg.evaluate(() => [...document.querySelectorAll('#hl > .hc')].map(c => c.textContent).filter(t => /InterContinental Table Bay|تيبل باي/.test(t)).length);
    ok('V-D-N1 a favourite saved as "The Table Bay Hotel" shows as the renamed hotel in the favourites tab', r === 1, 'cards=' + r);
    await done(pg); }

  // B-21 / C-11: the privacy page shows the current year (it said "© 2026" by hand, stale from 1 Jan 2027) without a CSP violation,
  // and the photo credits name every source used: Pexels and Unsplash on the privacy page, Wikimedia Commons, Unsplash and Pexels on results
  { const pg = await page({ clock: '2027-01-01T09:00:00+04:00' });
    await pg.goto(B + '/privacy.html', { waitUntil: 'networkidle2' }); await sleep(300);
    const r = await pg.evaluate(() => { const f = document.querySelector('footer'); return { text: f.textContent.replace(/\s+/g, ' ').trim(), links: [...f.querySelectorAll('a')].map(a => a.hostname) }; });
    ok('B-21 privacy page footer shows the current year (clock 1 Jan 2027: © 2027), with no CSP violation or script error', /© 2027 /.test(r.text) && !/2026/.test(r.text) && pg._csp.length === 0 && pg._e.length === 0, JSON.stringify(r) + ' ' + pg._csp.concat(pg._e).join(' | '));
    ok('C-11 privacy page credits both city-photo sources (Pexels and Unsplash)', r.links.includes('www.pexels.com') && r.links.includes('unsplash.com'), JSON.stringify(r.links));
    const L = {}; for (const lang of ['ar', 'en']) { await pg.goto(B + '/results.html?d=Dubai' + (lang === 'en' ? '&lang=en' : ''), { waitUntil: 'networkidle2' }); await sleep(300);
      L[lang] = await pg.evaluate(() => [document.querySelector('[data-i="hsNote"]'), document.querySelector('[data-i="credP"]')].map(e => e ? e.textContent : '')); }
    ok('C-11 results photo credits name Wikimedia Commons, Unsplash and Pexels (AR and EN, both lines)', ['ar', 'en'].every(l => L[l].length === 2 && L[l].every(t => /Unsplash/.test(t) && /Pexels/.test(t) && /ويكيميديا|Wikimedia/.test(t))), JSON.stringify(L).slice(0, 300));
    await done(pg); }

  // D-20 / A3-11: every published page links to the privacy policy (Partnerize 6.1(g) asks for it on every page); the 404 page had no link.
  // The home page keeps its footer, with the link, on its «المزيد» (More) page (#more). GitHub Pages answers every missing address with
  // 404.html, so it is opened directly here (the local test server has its own 404 page).
  { const pg = await page(); const miss = [];
    for (const u of ['/#more', '/results.html?d=Dubai', '/guide.html#h=Address%20Downtown&c=Dubai', '/404.html']) {
      await pg.goto(B + u, { waitUntil: 'load' }); await sleep(500);
      const r = await pg.evaluate(() => [...document.querySelectorAll('a[href="/privacy.html"]')].filter(a => { const q = a.getBoundingClientRect(), c = getComputedStyle(a); return q.width > 0 && q.height > 0 && c.visibility !== 'hidden' && !a.closest('[hidden]'); }).map(a => a.textContent.trim()));
      if (!r.length) miss.push(u);
      if (u === '/404.html' && !(r.includes('سياسة الخصوصية') && r.includes('Privacy policy'))) miss.push('404 link text ' + JSON.stringify(r));
    }
    ok('D-20 home (More page), results, trip guide and 404 page each show a link to the privacy policy (the 404 page in Arabic and English)', !miss.length && !pg._e.length, miss.join(' | ') + ' ' + pg._e.slice(0, 2).join(' | '));
    await done(pg); }

  // A2-06: the home page does not jump while it loads (Lighthouse CLS was 0.14 in Arabic and 0.20 in English). The season icons and the
  // «أضف لرحلتك» buttons are built by the page script after the first paint: signature.css reserves their place with the same sizes, and the
  // bottom bar's height that signature.js measures; index.html sets the English direction before the first paint (nzDir).
  { // 1) with JavaScript off (nothing built yet) the reserved heights equal the built ones, at every screen size, in both languages
    const bad = [];
    for (const [w, h] of [[280, 653], [320, 640], [360, 740], [390, 844], [412, 823], [768, 1024], [1024, 600], [1366, 900]]) {
      const got = {};
      for (const mode of ['off', 'ar', 'en']) {
        const pg = await page(); await pg.setViewport({ width: w, height: h, isMobile: w < 900, hasTouch: w < 900 });
        if (mode === 'off') await pg.setJavaScriptEnabled(false);
        else await pg.evaluateOnNewDocument(l => { try { localStorage.setItem('nuzul_lang', l); localStorage.setItem('nuzul_a2hs_off', '1'); } catch (e) {} }, mode);
        await pg.goto(B + '/', { waitUntil: 'load' }); await sleep(mode === 'off' ? 100 : 600);
        got[mode] = await pg.evaluate(() => { const H = s => document.querySelector(s).getBoundingClientRect().height;
          return [H('#bqGrid'), H('#bqSv'), parseFloat(getComputedStyle(document.getElementById('season')).paddingBottom), document.getElementById('bqGrid').children.length]; });
        await done(pg);
      }
      const d = ['ar', 'en'].map(l => Math.max(...[0, 1, 2].map(i => Math.abs(got.off[i] - got[l][i]))));
      if (got.off[3] !== 0 || got.ar[3] !== 7 || Math.max(...d) > 1) bad.push(w + 'x' + h + ' off=' + got.off.map(Math.round) + ' ar=' + got.ar.map(Math.round) + ' en=' + got.en.map(Math.round));
    }
    ok('A2-06 home: the space reserved for the season icons, the services row and the bottom bar equals the built size (8 screen sizes, AR and EN)', !bad.length, bad.join(' | '));
  }
  for (const lang of ['ar', 'en']) { // 2) before the page script runs (search.js held back 1.5 s), the season block already sits where it ends up
    const cx = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext()); const pg = await cx.newPage();
    await pg.setViewport({ width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
    await pg.evaluateOnNewDocument(l => { try { localStorage.setItem('nuzul_lang', l); localStorage.setItem('nuzul_a2hs_off', '1'); } catch (e) {} }, lang);
    await pg.setRequestInterception(true);
    pg.on('request', async r => { if (!r.url().startsWith(B)) return r.abort(); if (/\/search\.js/.test(r.url())) await sleep(1500); try { await r.continue(); } catch (e) {} });
    const snap = () => pg.evaluate(() => { const T = s => Math.round(document.querySelector(s).getBoundingClientRect().top), H = document.documentElement;
      return { lang: H.lang, dir: H.dir, built: document.getElementById('bqGrid').children.length, h1: T('#bqH'), grid: T('#bqGrid'), sv: T('#bqSv'), label: getComputedStyle(document.querySelector('.nz-bqs p')).visibility }; });
    const nav = pg.goto(B + '/', { waitUntil: 'load' }); await sleep(900); const s0 = await snap(); await nav; await sleep(900); const s1 = await snap();
    ok('A2-06 home ' + lang + ': before the page script runs, the page has its final direction and the season heading, icons and services row are already in their final place (nothing jumps when they are built)',
      s0.built === 0 && s1.built === 7 && s0.dir === (lang === 'en' ? 'ltr' : 'rtl') && s0.lang === lang && Math.abs(s0.grid - s1.grid) <= 1 && Math.abs(s0.sv - s1.sv) <= 1 &&
      (lang === 'en' || Math.abs(s0.h1 - s1.h1) <= 1) && s0.label === 'hidden' && s1.label === 'visible', JSON.stringify([s0, s1]));
    await cx.close();
  }
  for (const lang of ['ar', 'en']) { // 3) the layout shifts of a real load, as Lighthouse's phone sees them (412x823, motion allowed so the shine runs)
    const pg = await page(); await pg.setViewport({ width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await pg.evaluateOnNewDocument(l => { try { localStorage.setItem('nuzul_lang', l); localStorage.setItem('nuzul_a2hs_off', '1'); } catch (e) {}
      window.__ls = []; new PerformanceObserver(x => x.getEntries().forEach(e => window.__ls.push([Math.round(e.startTime), +e.value.toFixed(4)]))).observe({ type: 'layout-shift', buffered: true }); }, lang);
    await pg.goto(B + '/', { waitUntil: 'load' }); await pg.evaluate(() => document.fonts.ready); await sleep(2000);
    const ls = await pg.evaluate(() => window.__ls), cls = ls.reduce((a, x) => a + x[1], 0);
    ok('A2-06 home ' + lang + ' (412x823): total layout shift while loading under 0.03 (was 0.14 in Arabic, 0.20 in English)', cls < 0.03, 'CLS ' + cls.toFixed(4) + ' ' + JSON.stringify(ls));
    await done(pg);
  }

  // A2-04: the privacy and 404 pages follow the visitor's saved language (nuzul_lang, through dir.js) and theme (nuzul_theme, or the device
  // setting, through the nzTheme snippet), like the other pages. In English the English part comes first and the page title is English;
  // the Arabic part keeps lang="ar" dir="rtl". The order is set before the first paint, so the English part never jumps to the top (that would
  // measure about 1). A smaller shift from the Tajawal font arriving just after the first paint exists on main too (0.02 here; 0.06 in
  // English now that English text is on screen), so the limit is 0.1.
  { const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
    const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const look = async (u, lang, theme, device) => {
      const pg = await page(); if (device) await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: device }]);
      await pg.evaluateOnNewDocument((l, t) => { try { if (l) localStorage.setItem('nuzul_lang', l); if (t) localStorage.setItem('nuzul_theme', t); } catch (e) {}
        window.__cls = 0; new PerformanceObserver(x => x.getEntries().forEach(e => { window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); }, lang, theme);
      await pg.goto(B + u, { waitUntil: 'load' }); await sleep(400);
      const r = await pg.evaluate(() => { const H = document.documentElement, card = document.querySelector('.card'), ar = card && card.querySelector('.ar'), en = card && card.querySelector('[lang=en]'), C = e => getComputedStyle(e);
        if (!ar || !en) return { missing: !card ? 'card' : !ar ? 'Arabic block (.ar)' : 'English block', lang: H.lang, dir: H.dir, theme: H.getAttribute('data-theme'), title: document.title };
        return { lang: H.lang, dir: H.dir, theme: H.getAttribute('data-theme'), title: document.title, enFirst: !!(en.compareDocumentPosition(ar) & Node.DOCUMENT_POSITION_FOLLOWING),
          enAbove: en.getBoundingClientRect().top < ar.getBoundingClientRect().top, ar: ar.getAttribute('lang') + '/' + ar.getAttribute('dir') + '/' + C(ar).direction,
          body: C(document.body).backgroundColor, card: C(card).backgroundColor, h1: C(card.querySelector('h1')).color, p: C(card.querySelector('p')).color,
          link: C(card.querySelector('a[href^="mailto"], p[lang=en] a')).color, cls: +window.__cls.toFixed(4) }; });
      r.errors = pg._e.length + pg._csp.length; await done(pg); return r;
    };
    for (const [u, arTitle, enTitle] of [['/privacy.html', 'سياسة الخصوصية — نُزُل', 'Privacy policy — Nuzul'], ['/404.html', 'الصفحة غير موجودة — نُزُل', 'Page not found — Nuzul']]) {
      for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) {
        const r = await look(u, lang, theme), dark = theme === 'dark';
        ok('A2-04 ' + u + ' ' + lang + ' ' + theme + ': page language and direction, ' + (lang === 'en' ? 'English part first and English title' : 'Arabic part first and Arabic title') + ', Arabic part kept right-to-left, ' + theme + ' colours with AA text and link contrast, no jump (layout shift under 0.1), no CSP violation',
          !r.missing && r.lang === lang && r.dir === (lang === 'en' ? 'ltr' : 'rtl') && r.theme === theme && r.title === (lang === 'en' ? enTitle : arTitle) && r.enFirst === (lang === 'en') && r.enAbove === (lang === 'en') &&
          r.ar === 'ar/rtl/rtl' && (dark ? lum(r.body) < .05 && lum(r.card) < .05 : lum(r.body) > .8 && r.card === 'rgb(255, 255, 255)') && cr(r.h1, r.card) >= 4.5 && cr(r.p, r.card) >= 4.5 && cr(r.link, r.card) >= 4.5 &&
          r.cls < 0.1 && r.errors === 0, JSON.stringify(r));
      }
    }
    const d = await look('/privacy.html', '', '', 'dark');
    ok('A2-04 /privacy.html with nothing saved on a device set to dark: dark colours (the same rule as the other pages)', !d.missing && d.theme === 'dark' && lum(d.card) < .05 && d.lang === 'ar', JSON.stringify(d));
  }

  // D-07 / C-04: the booking-site cards no longer imitate the partners' logos (red "H", Expedia-yellow plane, "B." on Booking blue, Agoda "a").
  // All four tiles are one NUZUL tile (navy, or gold in dark mode) with the same icon, the same size as before, and the brand is named in plain
  // text next to it. No partner brand colour is left in results.html.
  { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'results.html'), 'utf8');
    const brand = ['#003580', '#FDDB32', '#1F2D5C', '#191E3B'].filter(c => src.toUpperCase().includes(c));
    ok('D-07 results.html carries no partner brand colour (Booking blue, Expedia yellow, Agoda navy) and the card calls pass no colour or letter', !brand.length && !/card\('[^']*', '#/.test(src), brand.join(' '));
    const pg = await page();
    for (const theme of ['light', 'dark']) for (const [w, h, size] of [[390, 844, 30], [1366, 900, 36]]) {
      await pg.evaluateOnNewDocument(t => { try { localStorage.setItem('nuzul_theme', t); } catch (e) {} }, theme);
      await pg.setViewport({ width: w, height: h, isMobile: w < 900, hasTouch: w < 900 });
      await pg.goto(B + '/results.html?d=Dubai', { waitUntil: 'networkidle2' }); await sleep(400);
      const r = await pg.evaluate(() => [...document.querySelectorAll('#cards .pc')].map(c => { const i = c.querySelector('.nm i'), s = getComputedStyle(i), q = i.getBoundingClientRect();
        return { name: c.querySelector('.nm').textContent.trim(), letters: i.textContent.trim(), icon: i.querySelectorAll('svg path').length, hidden: i.getAttribute('aria-hidden'), bg: s.backgroundColor + ' ' + s.backgroundImage, ink: s.color, w: Math.round(q.width), h: Math.round(q.height), cta: getComputedStyle(c.querySelector('.cta')).backgroundImage + getComputedStyle(c.querySelector('.cta')).backgroundColor }; }));
      const one = k => new Set(r.map(x => x[k])).size === 1, old = /rgb\((0, 53, 128|211, 47, 47|253, 219, 50|31, 45, 92)\)/;
      ok('D-07 ' + theme + ' ' + w + 'px: the four booking-site tiles are one NUZUL tile (same background and icon, no letters, no brand colour), ' + size + 'px as before, hidden from screen readers, brands named in text',
        r.length === 4 && r.map(x => x.name).join(',') === 'Hotels.com,Expedia,Booking.com,Agoda' && r.every(x => x.letters === '' && x.icon === 1 && x.hidden === 'true' && x.w === size && x.h === size && !old.test(x.bg)) &&
        one('bg') && one('ink') && one('cta') && (theme === 'dark' ? /gradient/.test(r[0].bg) : /rgb\(11, 31, 58\)/.test(r[0].bg)), JSON.stringify(r[0]) + ' n=' + r.length);
    }
    await done(pg); }

  // Follow-ups (15 Dec 2026, auditors A1/A2/A3)
  // A2-02: an impossible check-in in a link no longer turns its valid check-out into a long stay from tomorrow: the default stay is used
  for (const [ci, co] of [['2027-02-29', '2027-03-03'], ['2027-02-30', '2027-03-02']]) {
    const pg = await page({ clock: '2026-12-15T10:00:00+04:00' });
    await pg.goto(B + '/results.html?d=Dubai&ci=' + ci + '&co=' + co + '&a=2&r=1', { waitUntil: 'networkidle2' }); await sleep(400);
    const r = await pg.evaluate(() => ({ meta: document.getElementById('meta').textContent, links: [...document.querySelectorAll('#cards .pc .cta')].map(a => decodeURIComponent(decodeURIComponent(a.href))) }));
    const nights = (r.meta.match(/(\d+)\s*(ليال|ليلة|nights?)/) || [])[1];
    ok('A2-02 impossible check-in ' + ci + ' with check-out ' + co + ': the default stay (16–19 Dec, 3 nights) is shown and sent to all 4 booking cards, not a stay up to ' + co, nights === '3' && r.links.length === 4 && r.links.every(h => h.includes('2026-12-16') && h.includes('2026-12-19') && !h.includes(co)), JSON.stringify({ meta: r.meta, l: r.links.map(h => h.slice(0, 40)) }));
    await done(pg); }
  // A1-01: business-plan flight links carry the day and month only (DDMM): a leg gets a dated link only when the next such day is the leg's own date;
  // otherwise the general flight search (same partner link as the services section), with the date still written on the leg
  for (const [clock, want] of [['2026-11-20T10:00:00+04:00', ['RUH1012DXB', 'DXB1512RUH', 'RUH1012IST', 'IST1512RUH']], ['2026-12-15T10:00:00+04:00', ['RUH1012DXB', 'HOME', 'RUH1012IST', 'HOME']]]) {
    const pg = await page({ clock }); await pg.goto(B + '/#business', { waitUntil: 'networkidle2' }); await sleep(400);
    await pg.evaluate(() => document.querySelectorAll('#bzEx button')[0].click()); await sleep(600);
    const r = await pg.evaluate(() => [...document.querySelectorAll('#bzLegs .bz-leg')].map(l => ({ text: l.textContent, href: l.querySelector('a').href })));
    const got = r.map(l => l.href === 'https://aviasales.tpo.lu/qldOmSxJ' ? 'HOME' : (l.href.match(/\/search\/([A-Z]{3}\d{4}[A-Z]{3})\d\?marker=805832\.nuzulbiz$/) || [])[1] || l.href);
    ok('A1-01 business flight legs on ' + clock.slice(0, 10) + ': ' + want.join(' + ') + ' (no link points to a date a year off; partner marker unchanged)', JSON.stringify(got) === JSON.stringify(want) && r.every(l => /20\d\d-\d\d-\d\d/.test(l.text)), JSON.stringify(r));
    await done(pg); }
  // A1-07: an Arabic country search («تايلاند») sends the English country name the page already knows to the booking sites
  { const pg = await page(); const H = {};
    for (const d of ['تايلاند', 'Thailand']) { await pg.goto(B + '/results.html?d=' + encodeURIComponent(d), { waitUntil: 'networkidle2' }); await sleep(400);
      H[d] = await pg.evaluate(() => [...document.querySelectorAll('#cards .pc .cta, #hl .hc')].length && [...document.querySelectorAll('#cards .pc .cta')].map(a => decodeURIComponent(decodeURIComponent(a.href)))); }
    const pick = await pg.evaluate(() => { const c = document.querySelector('#hl .hc'); if (!c) return ''; c.click(); return [...document.querySelectorAll('#sh .sha')].map(a => decodeURIComponent(decodeURIComponent(a.href))).join(' '); });
    ok('A1-07 «تايلاند»: all 4 booking cards and the ready-made picks send "Thailand" (as the English search does), never the Arabic text', H['تايلاند'].length === 4 && H['تايلاند'].every(h => /Thailand/.test(h) && !/تايلاند/.test(h)) && /Thailand/.test(pick) && !/تايلاند/.test(pick), JSON.stringify(H['تايلاند'].map(h => h.slice(0, 50))) + ' | pick ' + pick.slice(0, 80));
    await done(pg); }
  // A3-01: no partner brand in the results page's meta description (Expedia T&C 12.7: no Expedia marks in metatags)
  { const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'results.html'), 'utf8'); const m = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    ok('A3-01 results meta description names no booking site (Booking.com, Hotels.com, Expedia, Agoda)', !!m && !/booking\.com|hotels\.com|expedia|agoda/i.test(m), m); }
  // A1-02: the approved commission sentence sits right under the booking-site cards (Arabic and English)
  for (const lang of ['ar', 'en']) {
    const pg = await page(); await pg.goto(B + '/results.html?d=Dubai' + (lang === 'en' ? '&lang=en' : ''), { waitUntil: 'networkidle2' }); await sleep(400);
    const r = await pg.evaluate(() => { const p = document.querySelector('#cmp [data-i="cardsDisc"]'), last = [...document.querySelectorAll('#cards .pc')].pop(); if (!p || !last) return null;
      return { text: p.textContent, gap: Math.round(p.getBoundingClientRect().top - last.getBoundingClientRect().bottom), shown: p.offsetHeight > 0 && getComputedStyle(p).display !== 'none', after: p.previousElementSibling && p.previousElementSibling.id }; });
    const want = lang === 'ar' ? 'قد نحصل على عمولة من الحجز عبر هذه الروابط، بدون أي تكلفة إضافية عليك.' : 'We may earn a commission on bookings made through these links, at no extra cost to you.';
    ok('A1-02 results ' + lang + ': the approved commission sentence is shown right under the booking-site cards', !!r && r.text === want && r.shown && r.after === 'cards' && r.gap >= 0 && r.gap < 60, JSON.stringify(r));
    await done(pg); }
  // C-rel: every link to a booking or affiliate partner says it is paid (rel "sponsored") and keeps "noopener";
  // checked on the pages that build them: results + hotel page + nearby list, home deals + every service + business plans, trip guide
  { const PART = /^https:\/\/([a-z0-9-]+\.)*(hotels\.com|expedia\.com|booking\.com|stay22\.com|agoda\.com|dpbolvw\.net|anrdoezrs\.net|kqzyfj\.com|jdoqocy\.com|tkqlhce\.com|awin1\.com|prf\.hn|tpo\.lu|travelpayouts\.com|aviasales\.com|kiwi\.com|airalo\.com|klook\.com|tiqets\.com|localrent\.com|gettransfer\.com|trip\.com|bounce\.com)\//;
    const pg = await page(); const seen = [];
    const grab = async w => (await pg.evaluate(src => { const re = new RegExp(src); return [...document.querySelectorAll('a[href]')].filter(a => re.test(a.href)).map(a => ({ h: a.href.slice(0, 80), rel: (a.getAttribute('rel') || '').toLowerCase().split(/\s+/) })); }, PART.source)).forEach(x => seen.push(Object.assign({ w }, x)));
    await pg.goto(B + '/results.html?d=Makkah&ci=2027-03-01&co=2027-03-04', { waitUntil: 'networkidle2' }); await sleep(600);
    await grab('results');
    await pg.evaluate(() => document.querySelector('#hl .hc').click()); await sleep(400);
    await pg.evaluate(() => { const b = document.getElementById('pmh'); if (b) b.click(); }); await sleep(200); await grab('hotel page');
    await pg.goto(B + '/', { waitUntil: 'networkidle2' }); await sleep(600);
    await pg.evaluate(() => { const m = document.getElementById('dlMore'); if (m) m.click(); }); await sleep(200);
    await pg.evaluate(async () => { const n = document.querySelectorAll('#exGrid .xt').length; for (let i = 0; i < n; i++) { const b = document.querySelectorAll('#exGrid .xt')[i]; if (!b.classList.contains('on')) b.click(); await new Promise(r => setTimeout(r, 60)); } });
    await grab('home deals + services');
    const nb = await pg.evaluate(() => document.querySelectorAll('#bzEx button').length);
    for (let i = 0; i < nb; i++) { await pg.evaluate(i => document.querySelectorAll('#bzEx button')[i].click(), i); await sleep(400); await grab('business example ' + i); }
    await pg.goto(B + '/guide.html#h=Swissotel%20Makkah&c=Mecca&ci=2027-03-01&co=2027-03-04', { waitUntil: 'networkidle2' }); await sleep(400); await grab('guide');
    const bad = seen.filter(x => !x.rel.includes('sponsored') || !x.rel.includes('noopener'));
    const where = [...new Set(seen.map(x => x.w.replace(/ \d+$/, '')))];
    ok('C-rel every partner link is marked rel="sponsored" and keeps noopener (' + seen.length + ' links on ' + where.length + ' kinds of page)', seen.length >= 50 && where.length >= 5 && bad.length === 0, bad.slice(0, 3).map(x => x.w + ': ' + x.h + ' rel=' + x.rel.join(' ')).join(' | '));
    await done(pg); }
  fails.forEach(f => console.log('FAIL', f));
  console.log('total', pass + fails.length, 'pass', pass);
  await b.close(); if (fails.length) process.exitCode = 1;
})();
