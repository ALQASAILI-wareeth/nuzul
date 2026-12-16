// NUZUL v2 Stage 3 (16 Dec 2026): results page and hotel sheet.
// Order switch (both settings), booking-site row, star classes with no currency text, clear filters (F17), suggested dates and
// no dates in partner links until the visitor confirms them (F2), typo correction and no partner links for text that is not a place
// (F4), hotel cards, the sheet's first view within 844 px (F3), equal booking-site buttons in alphabetical order, the share link,
// language marks, toasts, Makkah/Madinah (near switch, walking times, gate fallback, Nusuk text).
// Usage: PUPPETEER=<path to puppeteer-core> CHROME=<chrome binary> BASE=http://localhost:8765 node tests/results.js
// Local server only: every request to anywhere else is aborted, and Wikipedia's place check is answered with the shape of the real API
// answer (see tests/fixtures/wikipedia-places) only where a test says so.
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://localhost:8765';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = []; const ok = (n, c, x) => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));
const J = x => JSON.stringify(x);
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const PARTNER = /(^|\.)(hotels\.com|expedia\.com|booking\.com|stay22\.com|agoda\.com|dpbolvw\.net|tpo\.lu|prf\.hn)$/;
// a currency amount or name: "$100", "100$", "USD", "€", «دولار», «ريال»… (not "$1" in a regular-expression replacement, not «إمبريال»)
const MONEY = /(?:^|[^\w-])\$\s?\d|\d\s?\$|US\$|\b(?:USD|AED|SAR|EUR|GBP)\b|€|£|(?:^|[^\p{L}])(?:و?[بل]?ال)?(?:دولار|درهم|ريال|يورو|جنيه)/u;
// code only: comments may describe what was removed
const code = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const ALPHA = ['Agoda', 'Booking.com', 'Expedia', 'Hotels.com'];

(async () => {
  // ---------------- 1) without a browser
  { const html = code(read('results.html')), more = code(read('hotels-more.js')), css = read('results.css');
    const sw = (html.match(/data-results-order=/g) || []).length;
    ok('static | the results order has one switch: data-results-order on <main> (curated-first), read before first paint; no other order setting in the page', sw === 1 && /<main class="wrap" id="main" data-results-order="curated-first">/.test(html) && /getAttribute\('data-results-order'\)==='partners-first'/.test(html) && !/RESULTS_ORDER\s*=|ORDER\s*=\s*'/.test(html), 'switches=' + sw);
    const retired = ["budget:{eco", "'💲 أقل من 100$'", "Under $100", "'حسب السعر'", "'By price'", "قيمة ممتازة", "'Great value'", "cheaperB:", "الميزانية/ليلة", "Budget/night", "أقل من 100 دولار", "Under $100 a night", "'أسعار أوفر", "Lower prices", "'💲 اقتصادي'"];
    const left = retired.filter(r => html.includes(r) || more.includes(r));
    ok('static | the price-like wording is gone from results.html and hotels-more.js ($ budget chips, "Under $100" pick, "By price" sort, the 💲 badge, «قيمة ممتازة», "lower prices" area lines)', !left.length, left.join(' | '));
    const strs = (html.match(/'[^'\n]{0,160}'/g) || []).concat(more.match(/'[^'\n]{0,300}'/g) || []).filter(s => MONEY.test(s));
    ok('static | no currency amount in any string of results.html or hotels-more.js', !strs.length, strs.slice(0, 4).join(' | '));
    ok('static | the star classes are written once: 5★ فاخر, 4★ متوسط, 3★ اقتصادي (and 5★ Luxury, 4★ Mid-range, 3★ Economy)', html.includes("cls:{5:'5★ فاخر',4:'4★ متوسط',3:'3★ اقتصادي'}") && html.includes("cls:{5:'5★ Luxury',4:'4★ Mid-range',3:'3★ Economy'}"));
    ok('static | the booking-site ordering note: «بالترتيب الأبجدي، والعمولة لا تغيّر الترتيب»', html.includes("order:'بالترتيب الأبجدي، والعمولة لا تغيّر الترتيب.'"));
    ok('static | no «اختيار نُزُل» badge: the repository does not document how the curated lists were chosen', !/اختيار نُزُل|NUZUL pick/i.test(html + css));
    // the S2 log left this for Stage 3: the results page's own counts move to the one plural helper (main wrote «ليلتين» / n+' ليالي' by hand)
    const hand = html.match(/n\s*===\s*2\s*\?\s*'(ليلتين|ليلتان|بالغين|بالغان|طفلين|طفلان|غرفتين|غرفتان)'|\+\s*' (ليالي|بالغين|أطفال|غرف)'|n\s*===\s*1\s*\?\s*' (night|adult|child|room)'/g) || [];
    const helped = ['ar', 'en'].every(l => ['nights', 'adults', 'kids', 'rooms'].every(k => html.includes(k + ":n=>P('" + l + "',")));
    ok('static | counts come from the one plural helper (NZ_PLURAL): nights, adults, children and rooms in both languages, and no hand-written plural rule is left in results.html', helped && !hand.length, hand.slice(0, 3).join(' | '));
    ok('static | results.css uses tokens only (no raw colour outside data-URI icons) and no font size under 14px', !/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/.test(css.replace(/url\("data:[^"]*"\)/g, '')) && !/font-size:\s*(1[0-3]|[0-9])px/.test(css)); }

  const b = await p.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  async function page(o = {}) {
    const cx = await b.createBrowserContext(); const pg = await cx.newPage(); pg._e = [];
    pg.on('pageerror', e => pg._e.push(String(e.message).slice(0, 120)));
    const W = o.w || 390, H = o.h || 844;
    await pg.setViewport({ width: W, height: H, isMobile: W < 900, hasTouch: W < 900 });
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: o.theme || 'light' }]);
    await pg.setRequestInterception(true);
    pg.on('request', async r => { const u = r.url();
      if (o.order && u.startsWith(B + '/results.html')) { const t = await (await fetch(u)).text(); return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: t.replace('data-results-order="curated-first"', 'data-results-order="' + o.order + '"') }); }
      if (u.startsWith(B) || u.startsWith('data:')) return r.continue();
      // C-N1 place check: the shape of the real API answer; 'yes' gives coordinates, 'no' a page without them
      if (o.place && /wikipedia\.org\/w\/api\.php/.test(u) && u.includes('prop=coordinates')) { const t = new URL(u).searchParams.get('titles');
        return r.respond({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: J({ query: { pages: { 1: Object.assign({ pageid: 1, ns: 0, title: t }, o.place === 'yes' ? { coordinates: [{ lat: 41.02, lon: 40.52, primary: '', globe: 'earth' }] } : {}) } } }) }); }
      r.abort(); });
    await pg.evaluateOnNewDocument((l, f) => { try { if (!sessionStorage.getItem('nzt')) { localStorage.clear(); localStorage.setItem('nuzul_a2hs_off', '1'); localStorage.setItem('nuzul_lang', l); if (f) localStorage.setItem('nuzul_favs', f); sessionStorage.setItem('nzt', '1'); } } catch (e) {} }, o.lang || 'ar', o.favs || '');
    return pg;
  }
  const go = async (pg, u, ms) => { await pg.goto(B + u, { waitUntil: 'networkidle2', timeout: 45000 }); try { await pg.evaluate(() => document.fonts.ready); } catch (e) {} await sleep(ms || 700); };
  const done = pg => pg.browserContext().close();
  const t5 = new Date(); t5.setDate(t5.getDate() + 20); const CI = t5.toISOString().slice(0, 10); t5.setDate(t5.getDate() + 3); const CO = t5.toISOString().slice(0, 10);
  // every partner link on the page, with the dates it carries (from the decoded address)
  const PARTS = () => [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => { try { return /(^|\.)(hotels\.com|expedia\.com|booking\.com|stay22\.com|agoda\.com|dpbolvw\.net)$/.test(new URL(h).hostname); } catch (e) { return false; } })
    .map(h => { let u = h; try { u = decodeURIComponent(decodeURIComponent(h)); } catch (e) {} const d = u.match(/(?:checkin|startDate|chkin)=(\d{4}-\d\d-\d\d)/i); return { h: u, d: d ? d[1] : '' }; });
  const short = r => J(r, (k, v) => typeof v === 'string' && v.length > 70 ? v.slice(0, 70) + '…' : v);

  // ---------------- 2) the order switch, both settings
  for (const [order, lang] of [['curated-first', 'ar'], ['curated-first', 'en'], ['partners-first', 'ar'], ['partners-first', 'en']]) {
    const pg = await page({ order: order === 'partners-first' ? order : '', lang }); await go(pg, '/results.html?d=Dubai&ci=' + CI + '&co=' + CO);
    const r = await pg.evaluate(() => { const hs = document.getElementById('hs'), c = document.getElementById('cmp'), ch = document.querySelector('main .chn');
      return { hsFirst: !!(hs.compareDocumentPosition(c) & 4), hsTop: Math.round(hs.getBoundingClientRect().top), cTop: Math.round(c.getBoundingClientRect().top), head: document.getElementById('cardsH').textContent,
        chnAfter: !!(c.compareDocumentPosition(ch) & 4) && !!(hs.compareDocumentPosition(ch) & 4), cards: document.querySelectorAll('#cards .pc').length, hotels: document.querySelectorAll('#hl .hc').length, sw: document.getElementById('main').getAttribute('data-results-order') }; });
    const cur = order === 'curated-first', orWord = lang === 'ar' ? /^أو افتح كل فنادق دبي/ : /^Or open all hotels in Dubai/, plain = lang === 'ar' ? /^افتح كل فنادق دبي/ : /^Open all hotels in Dubai/;
    ok('order ' + order + ' ' + lang + ' | ' + (cur ? 'curated hotels first, then the booking-site row («أو افتح…»)' : 'the booking-site row first, then the curated hotels (v1 order)') + '; the channel box after both; 15 hotels and 4 sites',
      r.sw === order && r.hsFirst === cur && (cur ? r.hsTop < r.cTop : r.cTop < r.hsTop) && (cur ? orWord : plain).test(r.head) && r.chnAfter && r.cards === 4 && r.hotels === 15 && !pg._e.length, J(r) + pg._e.join('|'));
    await done(pg);
  }

  // ---------------- 3) the booking-site row: four equal cards in alphabetical order, the ordering note, language marks
  for (const [w, lang] of [[390, 'ar'], [390, 'en'], [1440, 'ar']]) {
    const pg = await page({ w, h: w > 900 ? 900 : 844, lang }); await go(pg, '/results.html?d=Dubai&ci=' + CI + '&co=' + CO);
    const r = await pg.evaluate(() => { const pcs = [...document.querySelectorAll('#cards .pc')], R = e => e.getBoundingClientRect();
      return { names: pcs.map(c => (c.querySelector('.nm [lang="en"][dir="ltr"]') || {}).textContent), ws: [...new Set(pcs.map(c => Math.round(R(c).width)))], hs: [...new Set(pcs.map(c => Math.round(R(c.querySelector('.cta')).height)))],
        rows: [...new Set(pcs.map(c => Math.round(R(c).top)))].length, rel: pcs.every(c => /noopener/.test(c.querySelector('a').rel) && /sponsored/.test(c.querySelector('a').rel) && c.querySelector('a').target === '_blank'),
        facts: pcs.map(c => c.querySelector('.pst').textContent.trim()), note: document.getElementById('cardsNote').textContent, bg: [...new Set(pcs.map(c => getComputedStyle(c.querySelector('.cta')).backgroundColor + getComputedStyle(c.querySelector('.cta')).borderTopColor))].length,
        disc: (document.querySelector('#cmp [data-i="cardsDisc"]').previousElementSibling || {}).id }; });
    const note = lang === 'ar' ? 'بالترتيب الأبجدي، والعمولة لا تغيّر الترتيب.' : 'In alphabetical order; commission doesn’t change it.';
    ok('booking sites ' + w + ' ' + lang + ' | four cards in alphabetical order (Agoda, Booking.com, Expedia, Hotels.com), names marked lang=en dir=ltr, same width, height and look, ' + (w > 900 ? 'one row' : 'two rows of two'),
      J(r.names) === J(ALPHA) && r.ws.length === 1 && r.hs.length === 1 && r.hs[0] >= 56 && r.bg === 1 && r.rows === (w > 900 ? 1 : 2) && r.rel, J(r));
    ok('booking sites ' + w + ' ' + lang + ' | the ordering note starts the line under the heading, each card has one fact about what it opens with (no price), and the commission sentence follows the cards', r.note.startsWith(note) && r.facts.every(f => f.length > 5 && !/\d+\s*\$|سعر|price/i.test(f)) && r.disc === 'cards', J({ note: r.note, facts: r.facts, disc: r.disc }));
    await done(pg);
  }

  // ---------------- 4) filters: star classes, chips that say what carries over, no price anywhere, sort, clear filters (F17)
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, '/results.html?d=Dubai&ci=' + CI + '&co=' + CO);
    const L = lang === 'ar' ? { c: ['5★ فاخر', '4★ متوسط', '3★ اقتصادي'], b: { 5: 'فاخر', 4: 'متوسط', 3: 'اقتصادي' }, sort: ['الأنسب', 'النجوم أولاً', 'الأعلى تقييماً'], clear: 'امسح الفلاتر' }
      : { c: ['5★ Luxury', '4★ Mid-range', '3★ Economy'], b: { 5: 'Luxury', 4: 'Mid-range', 3: 'Economy' }, sort: ['Best match', 'Stars first', 'Top rated'], clear: 'Clear filters' };
    const bar = await pg.evaluate(() => { const f = document.getElementById('fbar'), cs = getComputedStyle(f);
      const chips = [...document.querySelectorAll('#fchips .chip')].map(b => ({ t: b.textContent.replace(/\s+/g, ' ').trim(), carry: !!b.querySelector('.nzc-i'), hid: (b.querySelector('.nz-vh') || {}).textContent || '', pressed: b.getAttribute('aria-pressed'), pop: b.getAttribute('aria-haspopup') }));
      scrollTo(0, 1500); return { sticky: cs.position === 'sticky', chips, top: Math.round(f.getBoundingClientRect().top) }; });
    const cls = bar.chips.filter(c => L.c.includes(c.t)), carry = bar.chips.filter(c => c.carry);
    ok('filters ' + lang + ' | a sticky chip bar (it stays under the header when the list scrolls): «Filters», the three star classes as one-tap toggles that filter NUZUL’s list only, and stars, stay type and sort that open the sheet; carry-over chips say so (icon and text)',
      bar.sticky && bar.top <= 60 && cls.length === 3 && cls.every(c => !c.carry && c.pressed === 'false') && carry.length >= 2 && carry.every(c => c.hid.length > 5) && bar.chips.some(c => c.pop === 'dialog'), J(bar));
    await pg.evaluate(() => scrollTo(0, 0));
    // the sheet: groups with what they filter; no budget group; sort without price
    await pg.focus('#fToggle'); await pg.keyboard.press('Enter'); await sleep(500);
    const sh = await pg.evaluate(() => { const p = document.getElementById('fpanel');
      return { open: !p.hidden, modal: p.getAttribute('role') === 'dialog' && p.getAttribute('aria-modal') === 'true', exp: document.getElementById('fToggle').getAttribute('aria-expanded'), inside: p.contains(document.activeElement),
        rows: [...p.querySelectorAll('.frow')].filter(r => r.offsetParent).map(r => r.querySelector('b').textContent.replace(/\s+/g, ' ').trim()), cls: [...document.querySelectorAll('#clsChips button')].map(b => b.textContent),
        sort: [...document.querySelectorAll('#sortChips button')].map(b => b.textContent), text: p.innerText, budget: !!document.getElementById('budgetChips') }; });
    ok('filters ' + lang + ' | the «Filters» sheet is a modal dialog (focus inside, says it is open); each group says whether it filters NUZUL’s list or carries over to the booking sites; classes 5★/4★/3★; no budget group; sort has no price option',
      sh.open && sh.modal && sh.exp === 'true' && sh.inside && J(sh.cls) === J(L.c) && J(sh.sort) === J(L.sort) && !sh.budget && sh.rows.length >= 5 && sh.rows.every(r => /قائمة نُزُل|مواقع الحجز|NUZUL|booking sites/i.test(r)) && !MONEY.test(sh.text), J(sh).slice(0, 500));
    await pg.keyboard.press('Escape'); await sleep(400);
    const esc = await pg.evaluate(() => ({ closed: document.getElementById('fpanel').hidden, focus: document.activeElement && document.activeElement.id, exp: document.getElementById('fToggle').getAttribute('aria-expanded') }));
    ok('filters ' + lang + ' | Escape closes the sheet and focus returns to «Filters»', esc.closed && esc.focus === 'fToggle' && esc.exp === 'false', J(esc));
    // class filter: NUZUL's list only, and the partner links do not change
    const before = await pg.evaluate(() => [...document.querySelectorAll('#cards a.cta')].map(a => a.href).join('|'));
    await pg.evaluate(() => document.querySelector('#fchips [data-k="c3"]').click()); await sleep(400);
    const c3 = await pg.evaluate(() => ({ n: document.querySelectorAll('#hl .hc').length, labels: [...document.querySelectorAll('#hl .hc')].map(c => (c.querySelector('.hcl') || {}).textContent), stars: [...document.querySelectorAll('#hl .hc .hst')].map(s => s.textContent.replace(/\D/g, '')),
      links: [...document.querySelectorAll('#cards a.cta')].map(a => a.href).join('|'), pressed: document.querySelector('#fchips [data-k="c3"]').getAttribute('aria-pressed'), badge: document.getElementById('fCount').textContent, text: document.body.innerText }));
    ok('filters ' + lang + ' | «' + L.c[2] + '» keeps only the 3-star hotels (4 in Dubai), each labelled «' + L.b[3] + '»; it filters NUZUL’s list only, so the booking-site links stay the same; the bar counts one filter',
      c3.n === 4 && c3.labels.every(x => x === L.b[3]) && c3.stars.every(s => s === '3') && c3.links === before && c3.pressed === 'true' && c3.badge === '1', J(c3).slice(0, 300));
    ok('filters ' + lang + ' | no currency amount or price wording on the page with a class chosen', !MONEY.test(c3.text) && !/أقل سعر|أرخص|cheapest|by price|حسب السعر/i.test(c3.text), (c3.text.match(MONEY) || [''])[0]);
    // stars carry over to Hotels.com and Expedia
    await pg.evaluate(() => { document.querySelector('#fchips [data-k="c3"]').click(); }); await sleep(300);
    await pg.evaluate(() => { document.getElementById('fToggle').click(); }); await sleep(300);
    await pg.evaluate(() => document.querySelector('#starChips [data-v="4"]').click()); await sleep(300);
    const st = await pg.evaluate(() => [...document.querySelectorAll('#cards .pc')].map(c => ({ s: c.dataset.site, h: decodeURIComponent(decodeURIComponent(c.querySelector('a').href)), f: c.querySelector('.pst').textContent })));
    ok('filters ' + lang + ' | the stars filter carries over: Hotels.com and Expedia get star=40,50 and say “with your filters”; Booking.com and Agoda say filters are chosen on the site',
      st.filter(x => /expedia|hotels/.test(x.s)).every(x => /star=40/.test(x.h) && /star=50/.test(x.h) && !/star=30/.test(x.h) && /فلاترك|your filters/.test(x.f)) && st.filter(x => /agoda|booking/.test(x.s)).every(x => /الفلاتر|filters/.test(x.f)), J(st.map(x => [x.s, x.f])));
    // sort: stars first orders the list by verified stars; there is no price sort
    await pg.evaluate(() => document.querySelector('#starChips [data-v=""]').click()); await sleep(200);
    await pg.evaluate(() => document.querySelector('#sortChips [data-v="stars"]').click()); await sleep(300);
    const so = await pg.evaluate(() => ({ s: [...document.querySelectorAll('#hl .hc')].map(c => +((c.querySelector('.hst') || { textContent: '0' }).textContent.replace(/\D/g, '') || 0)), groups: document.querySelectorAll('#hl .hgh').length, links: [...document.querySelectorAll('#cards a.cta')].map(a => decodeURIComponent(decodeURIComponent(a.href))).join(' ') }));
    ok('filters ' + lang + ' | «' + L.sort[1] + '» lists the hotels by verified stars (5 before 3, unknown last) without area headers, and sends no price sort to any site', so.s.length === 15 && so.s.every((v, i) => i === 0 || v <= so.s[i - 1]) && so.groups === 0 && !/PRICE|order=price/.test(so.links), J(so.s));
    // clear filters from the empty card (F17)
    await pg.evaluate(() => document.querySelector('#sortChips [data-v="best"]').click()); await sleep(200);
    await pg.evaluate(() => { document.querySelector('#starChips [data-v="5"]').click(); }); await sleep(200);
    await pg.evaluate(() => { document.querySelector('#clsChips [data-v="3"]').click(); }); await sleep(200);
    await pg.evaluate(() => document.getElementById('fpDone').click()); await sleep(400);
    const em = await pg.evaluate(() => { const c = document.querySelector('#hl .nzx'), b = document.getElementById('fClear2'), s = c && getComputedStyle(c); return { card: !!c, role: c && c.getAttribute('role'), btn: b && b.textContent, bg: s && s.backgroundColor, rad: s && s.borderTopLeftRadius, n: document.querySelectorAll('#hl .hc').length }; });
    await pg.evaluate(() => { const b = document.getElementById('fClear2'); b.focus(); b.click(); }); await sleep(400);
    const cl = await pg.evaluate(() => ({ n: document.querySelectorAll('#hl .hc').length, pressed: [...document.querySelectorAll('#fchips .chip[aria-pressed="true"]')].length, badge: document.getElementById('fCount').hidden, focus: document.activeElement && document.activeElement.className }));
    ok('filters ' + lang + ' | F17: with no matching hotel, a solid card (16px radius) says so and offers «' + L.clear + '»; the button clears every filter, brings back all 15 hotels and keeps focus on the list',
      em.card && em.role === 'status' && em.btn === L.clear && em.rad === '16px' && !/rgba\(0, 0, 0, 0\)/.test(em.bg) && em.n === 0 && cl.n === 15 && cl.pressed === 0 && cl.badge && /cmp/.test(cl.focus || ''), J({ em, cl }));
    ok('filters ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  }

  // ---------------- 5) no dates the visitor did not choose (F2): suggested dates, partner links without dates until confirmed
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, '/results.html?d=Dubai');
    const s0 = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'); const m = document.getElementById('mDates');
      return { chip: m.textContent.replace(/\s+/g, ' ').trim(), sug: m.classList.contains('sug'), hint: !document.getElementById('dHint').hidden, links: f(), url: location.search }; }, PARTS.toString());
    const word = lang === 'ar' ? 'تواريخ مقترحة' : 'Suggested dates';
    ok('dates ' + lang + ' | no dates in the link: an editable «' + word + '» chip (tomorrow, 3 nights) with a line saying the sites open without dates, and every booking-site link carries no date',
      s0.chip.startsWith(word) && s0.sug && s0.hint && s0.links.length === 4 && s0.links.every(x => !x.d) && s0.url === '?d=Dubai', short(s0));
    // the hotel sheet, the guide link and the share link carry no dates either
    await pg.evaluate(() => document.querySelector('#hl .hc .cmp').click()); await sleep(700);
    await pg.evaluate(() => document.getElementById('pmh').click()); await sleep(300);
    const s1 = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'), wa = document.getElementById('shWa'), gd = document.querySelector('#pml a.gd');
      return { links: f().filter(x => x.h), sds: !!document.querySelector('#shd .sds'), wa: decodeURIComponent((wa || {}).href || ''), gd: (gd || {}).getAttribute ? gd.getAttribute('href') : '' }; }, PARTS.toString());
    ok('dates ' + lang + ' | the hotel sheet says the dates are suggested, and its booking-site links, the trip guide link and the share link carry no dates',
      s1.sds && s1.links.length >= 8 && s1.links.every(x => !x.d) && !/[?&]ci=/.test(s1.wa) && /^\/guide\.html#/.test(s1.gd) && !/ci=/.test(s1.gd), short(s1));
    // confirming in the sheet: the links carry exactly those dates
    const want = await pg.evaluate(() => { const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }; return [d(1), d(4)]; });
    await pg.evaluate(() => document.getElementById('shOk').click()); await sleep(700);
    const s2 = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'), wa = document.getElementById('shWa');
      return { open: !document.getElementById('sh').hidden, links: f(), url: location.search, sds: !!document.querySelector('#shd .sds'), wa: decodeURIComponent((wa || {}).href || '') }; }, PARTS.toString());
    ok('dates ' + lang + ' | «confirm» in the sheet: the sheet stays open, the dates go into the address, and every booking-site link (row and sheet) and the share link carry exactly ' + want.join(' to '),
      s2.open && !s2.sds && s2.url.includes('ci=' + want[0]) && s2.url.includes('co=' + want[1]) && s2.links.length >= 8 && s2.links.every(x => x.d === want[0]) && s2.wa.includes('ci=' + want[0]), J({ url: s2.url, d: [...new Set(s2.links.map(x => x.d))], sds: s2.sds }));
    await done(pg);
  }
  { // confirming from the chip line, a link marked as suggested (sd=1), and dates that have passed
    const pg = await page(); await go(pg, '/results.html?d=Makkah&ci=' + CI + '&co=' + CO + '&sd=1');
    const a = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'); return { sug: document.getElementById('mDates').classList.contains('sug'), links: f() }; }, PARTS.toString());
    await pg.evaluate(() => document.getElementById('dOk').click()); await sleep(500);
    const a2 = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'); return { sug: document.getElementById('mDates').classList.contains('sug'), hint: document.getElementById('dHint').hidden, links: f(), url: location.search, toast: (document.getElementById('nzToast') || {}).textContent || '' }; }, PARTS.toString());
    ok('dates | a link whose dates are only suggested (sd=1, from a saved search) shows them as suggested with no dates in the booking links; «أكّد التواريخ» confirms them (links carry them, sd removed, a short message says so)',
      a.sug && a.links.every(x => !x.d) && !a2.sug && a2.hint && a2.links.length === 4 && a2.links.every(x => x.d === CI) && !/sd=/.test(a2.url) && /تمام/.test(a2.toast), short({ a, a2 }));
    await go(pg, '/results.html?d=Dubai&ci=2020-01-10&co=2020-01-13');
    const pz = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'); return { sug: document.getElementById('mDates').classList.contains('sug'), url: location.search, links: f(), note: !document.getElementById('dnote').hidden && document.querySelector('#dnote p').textContent }; }, PARTS.toString());
    ok('dates | dates that have passed become a suggestion (same nights from tomorrow, sd=1 in the address, a note) and are not sent to any booking site until confirmed', pz.sug && /sd=1/.test(pz.url) && pz.links.every(x => !x.d) && /أكّدها/.test(pz.note || ''), short(pz));
    await done(pg); }
  { // the home page: search button, stay types and luxury links carry no unchosen dates; chosen dates go through
    const pg = await page(); await go(pg, '/', 900);
    const h0 = await pg.evaluate(() => { const d = document.getElementById('dest'); d.value = 'Dubai'; d.dispatchEvent(new Event('input', { bubbles: true }));
      const q = h => new URLSearchParams((h || '').split('?')[1] || ''); const go = q(document.getElementById('go').getAttribute('href')), types = [...document.querySelectorAll('#typegrid a')].map(a => q(a.getAttribute('href')));
      const lx = document.querySelector('#lxRail a.lx'); lx.addEventListener('click', e => e.preventDefault(), { once: true }); lx.click();
      return { go: [go.get('d'), go.has('ci'), go.has('co')], types: types.map(t => t.has('ci') || t.has('co')), n: types.length, lx: q(lx.getAttribute('href')).has('ci') }; });
    ok('home | with no dates chosen, the search button, the ' + h0.n + ' stay-type links and the luxury links open the results without dates (the results then suggest them)', h0.go[0] === 'Dubai' && !h0.go[1] && !h0.go[2] && h0.n >= 4 && h0.types.every(x => !x) && !h0.lx, J(h0));
    await pg.evaluate(() => document.getElementById('sgxHD').click()); await sleep(400);
    const pick = await pg.evaluate(() => { const q = document.querySelector('.sgx-panel [data-q="nwknd"]'); const r = [q.getAttribute('data-a'), q.getAttribute('data-b')]; q.click(); return r; }); await sleep(400);
    const h1 = await pg.evaluate(() => { const q = h => new URLSearchParams((h || '').split('?')[1] || ''); const go = q(document.getElementById('go').getAttribute('href')), t = q(document.querySelector('#typegrid a').getAttribute('href'));
      const lx = document.querySelector('#lxRail a.lx'); lx.addEventListener('click', e => e.preventDefault(), { once: true }); lx.click(); const l = q(lx.getAttribute('href'));
      return { go: [go.get('ci'), go.get('co')], t: [t.get('ci'), t.get('co')], lx: [l.get('ci'), l.get('co')] }; });
    ok('home | after the visitor picks dates, the search button, stay types and luxury links carry exactly those dates (' + pick.join(' to ') + ')', [h1.go, h1.t, h1.lx].every(x => x[0] === pick[0] && x[1] === pick[1]), J(h1));
    // the "continue" card with passed dates sends them as a suggestion (sd=1)
    await pg.evaluate(() => { localStorage.setItem('nuzul_last', JSON.stringify({ d: 'Dubai', n: 'دبي', name: 'دبي', ci: '2020-01-10', co: '2020-01-12', a: 2, r: 1, k: '', ts: 1 })); });
    await go(pg, '/', 700);
    const k = await pg.evaluate(() => { const a = document.getElementById('nzCont'); return a ? a.getAttribute('href') : ''; });
    ok('home | the «كمّل بحثك» card with passed dates opens the results with them marked as a suggestion (sd=1)', /sd=1/.test(k) && /ci=\d{4}/.test(k), k);
    await done(pg); }

  // ---------------- 6) the destination text (F4): confident typos corrected with a notice; nothing confirmed, no partner link
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang });
    for (const [typed, city, ar] of [['Dubay', 'Dubai', 'دبي'], ['Dubia', 'Dubai', 'دبي'], ['istambul', 'Istanbul', 'إسطنبول'], ['اسطنبل', 'Istanbul', 'إسطنبول']]) {
      await go(pg, '/results.html?d=' + encodeURIComponent(typed) + '&ci=' + CI + '&co=' + CO);
      const r = await pg.evaluate(PARTS => { const f = new Function('return (' + PARTS + ')()'), q = document.getElementById('qnote');
        return { title: document.getElementById('hsTitle').textContent, note: q.hidden ? '' : q.innerText, as: (q.querySelector('a.qx') || {}).href || '', links: f() }; }, PARTS.toString());
      const name = lang === 'ar' ? ar : city;
      ok('typo ' + lang + ' | «' + typed + '» is corrected to ' + city + ' with a visible notice «' + (lang === 'ar' ? 'قصدك ' + ar + '؟' : 'Did you mean ' + city + '?') + '», a link to search it as typed, and the booking sites open ' + city,
        r.title.includes(name) && r.note.includes(lang === 'ar' ? 'قصدك ' + ar + '؟' : 'Did you mean ' + city + '?') && /x=1/.test(r.as) && r.links.length === 4 && r.links.every(x => new RegExp(city, 'i').test(x.h) && !x.h.includes(typed)), short(r));
    }
    { await go(pg, '/results.html?d=' + encodeURIComponent('اسطمبول') + '&ci=' + CI + '&co=' + CO);
      const r = await pg.evaluate(() => ({ note: document.getElementById('qnote').hidden, title: document.getElementById('hsTitle').textContent, cards: document.querySelectorAll('#cards .pc').length }));
      ok('typo ' + lang + ' | a known spelling («اسطمبول») is not a typo: Istanbul with no notice', r.note && /إسطنبول|Istanbul/.test(r.title) && r.cards === 4, J(r)); }
    for (const typed of ['xqzv', 'Zzzland', 'constructor', 'asdfghjk']) {
      await go(pg, '/results.html?d=' + encodeURIComponent(typed) + '&ci=' + CI + '&co=' + CO, 900);
      const r = await pg.evaluate(() => { const q = document.getElementById('qnote'), hosts = [...document.querySelectorAll('a[href]')].map(a => { try { return new URL(a.href).hostname; } catch (e) { return ''; } });
        return { note: q.innerText, chips: q.querySelectorAll('.qc').length, partner: hosts.filter(h => /(^|\.)(hotels\.com|expedia\.com|booking\.com|stay22\.com|agoda\.com|dpbolvw\.net|tpo\.lu)$/.test(h)).length, cmp: document.getElementById('cmp').hidden, picks: document.querySelectorAll('#hl .hc').length, bar: document.getElementById('fbar').hidden, go: !!document.getElementById('qGo') }; });
      ok('no match ' + lang + ' | «' + typed + '» (not confirmed as a place): suggestions (6 of our destinations), and no partner link anywhere on the page: no booking-site row, no ready-made picks, no filter bar',
        r.chips === 6 && r.partner === 0 && r.cmp && r.picks === 0 && r.bar && r.go && /ما عندنا|We couldn’t find|We don’t have/.test(r.note), J(r));
    }
    // the visitor can still ask for the booking sites (a small place, or Wikipedia blocked where they are): only then the links appear
    await pg.evaluate(() => document.getElementById('qGo').click()); await sleep(500);
    const gofor = await pg.evaluate(() => ({ cards: document.querySelectorAll('#cards .pc').length, picks: document.querySelectorAll('#hl .hc').length }));
    ok('no match ' + lang + ' | the visitor’s own «search anyway» brings the booking sites and the ready-made picks', gofor.cards === 4 && gofor.picks === 6, J(gofor));
    await go(pg, '/results.html?d=Dubay&x=1&ci=' + CI + '&co=' + CO, 900);
    const as = await pg.evaluate(() => ({ title: document.getElementById('hsTitle').textContent, note: document.getElementById('qnote').innerText, cards: document.querySelectorAll('#cards .pc').length }));
    ok('no match ' + lang + ' | «Dubay» searched as typed (x=1) is not corrected; it is unconfirmed here (no network), so suggestions and no booking links', !as.title.includes(lang === 'ar' ? 'دبي' : 'Dubai') && /هل تقصد|Did you mean/.test(as.note) && as.cards === 0, J(as));
    await go(pg, '/results.html?d=' + encodeURIComponent('عمان'), 900);
    const om = await pg.evaluate(() => ({ note: document.getElementById('qnote').innerText, chips: [...document.querySelectorAll('#qnote .qc')].map(a => a.textContent) }));
    ok('no match ' + lang + ' | «عمان» (Amman or Oman) is never auto-corrected: “did you mean” with both', /هل تقصد|Did you mean/.test(om.note) && om.chips.length === 2, J(om));
    ok('typo and no match ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  }
  for (const [answer, want] of [['yes', 4], ['no', 0]]) { // a real place we have no list for keeps working as today
    const pg = await page({ place: answer }); await go(pg, '/results.html?d=Rize&ci=' + CI + '&co=' + CO, 1200);
    const r = await pg.evaluate(() => ({ cards: document.querySelectorAll('#cards .pc').length, picks: document.querySelectorAll('#hl .hc').length, note: document.getElementById('qnote').innerText, plc: (JSON.parse(localStorage.getItem('nuzul_wiki') || '{}').plc || {}).Rize }));
    ok('place check | «Rize» ' + (answer === 'yes' ? 'confirmed as a place (coordinates): the ready-made picks and the four booking sites, as before' : 'not a place (no coordinates): no partner links, and the verdict is kept'),
      r.cards === want && r.picks === (want ? 6 : 0) && r.plc === (answer === 'yes') && (want ? /تقدر تكمل/.test(r.note) : /ما قدرنا نتأكد/.test(r.note)), J(r));
    await done(pg); }

  // ---------------- 7) hotel cards: one photo, name in two lines at most, area, facts, one CTA, favourite outside it, language marks
  for (const lang of ['ar', 'en']) for (const d of ['Dubai', 'Makkah']) {
    const pg = await page({ lang }); await go(pg, '/results.html?d=' + d + '&ci=' + CI + '&co=' + CO, 900);
    const r = await pg.evaluate(lang => { const cards = [...document.querySelectorAll('#hl .hc')];
      return cards.map(c => { const n = c.querySelector('.hn'), lh = parseFloat(getComputedStyle(n).lineHeight), fv = c.querySelector('.fv'), he = c.querySelector('.he'), lab = c.querySelector('.lab');
        return { name: n.getBoundingClientRect().height <= lh * 2 + 2, cta: c.querySelectorAll('.hb .cmp').length, ctaT: (c.querySelector('.cmp') || {}).textContent, fvOut: !!fv && !fv.closest('a,.cmp'), fvName: !!fv && fv.getAttribute('aria-label').length > 8,
          imgs: c.querySelectorAll('.hi img').length, area: !!c.querySelector('.har'), lat: lang === 'ar' ? !!(he && he.querySelector('span[lang="en"][dir="ltr"]') && /^[\x20-\x7EÀ-ɏ]+$/.test(he.textContent)) : !he,
          lab: lab ? lab.textContent.trim() + (lab.scrollWidth <= lab.clientWidth + 1 ? '' : ' CUT') : '', cls: (c.querySelector('.hcl') || {}).textContent || '', st: ((c.querySelector('.hst') || {}).textContent || '').replace(/\D/g, ''),
          walk: (c.querySelector('.hw') || {}).textContent || '', gate: (c.querySelector('.hgv') || {}).textContent || '' }; }); }, lang);
    const C = lang === 'ar' ? { cta: 'شوف الفندق', lab: 'صورة المنطقة', b: { 5: 'فاخر', 4: 'متوسط', 3: 'اقتصادي' }, gate: 'الإطلالة وأقرب باب: تحقّق منهما في موقع الحجز' } : { cta: 'See the hotel', lab: 'Area photo', b: { 5: 'Luxury', 4: 'Mid-range', 3: 'Economy' }, gate: 'View and nearest gate: check them on the booking site' };
    ok('cards ' + d + ' ' + lang + ' | ' + r.length + ' cards: one photo at most, the name in two lines or fewer, the area, one CTA «' + C.cta + '», a named favourite button outside it' + (lang === 'ar' ? ', the Latin name marked lang=en dir=ltr' : ''),
      r.length >= 13 && r.every(x => x.name && x.cta === 1 && x.ctaT === C.cta && x.fvOut && x.fvName && x.imgs <= 1 && x.area && x.lat), J(r.filter(x => !(x.name && x.cta === 1 && x.ctaT === C.cta && x.fvOut && x.fvName && x.imgs <= 1 && x.area && x.lat)).slice(0, 2)));
    ok('cards ' + d + ' ' + lang + ' | the class label comes from verified stars only (5 ' + C.b[5] + ', 4 ' + C.b[4] + ', 3 ' + C.b[3] + '); hotels without verified stars have no class; area photos keep their whole «' + C.lab + '» label',
      r.every(x => x.st ? x.cls === C.b[x.st] : !x.cls) && r.some(x => !x.st) && r.filter(x => x.lab).length >= 5 && r.filter(x => x.lab).every(x => x.lab === C.lab), J(r.map(x => [x.st, x.cls, x.lab]).slice(0, 6)));
    if (d === 'Makkah') ok('cards Makkah ' + lang + ' | every card gives the walking time to the Haram in Western digits and the honest view/gate fallback «' + C.gate + '»', r.every(x => /\d/.test(x.walk) && !/[٠-٩]/.test(x.walk) && x.gate === C.gate), J(r.map(x => x.walk).slice(0, 3)));
    await done(pg);
  }
  { // favourite: a toast with undo
    const pg = await page(); await go(pg, '/results.html?d=Dubai&ci=' + CI + '&co=' + CO);
    await pg.evaluate(() => document.querySelector('#hl .hc .fv').click()); await sleep(400);
    const f1 = await pg.evaluate(() => ({ on: document.querySelector('#hl .hc .fv').getAttribute('aria-pressed'), t: document.getElementById('nzToast').textContent, live: document.getElementById('nzToast').getAttribute('aria-live'), shown: document.getElementById('nzToast').classList.contains('on'), sheet: !document.getElementById('sh').hidden, favs: JSON.parse(localStorage.getItem('nuzul_favs') || '[]').length }));
    await pg.evaluate(() => document.querySelector('#nzToast button').click()); await sleep(300);
    const f2 = await pg.evaluate(() => ({ on: document.querySelector('#hl .hc .fv').getAttribute('aria-pressed'), favs: JSON.parse(localStorage.getItem('nuzul_favs') || '[]').length }));
    ok('favourite | the heart saves without opening the hotel, a polite message says «انحفظ في المفضلة.» with «تراجع», and undo removes it again', f1.on === 'true' && /انحفظ في المفضلة/.test(f1.t) && /تراجع/.test(f1.t) && f1.live === 'polite' && f1.shown && !f1.sheet && f1.favs === 1 && f2.on === 'false' && f2.favs === 0, J({ f1, f2 }));
    await done(pg); }

  // ---------------- 8) the hotel sheet's first view (F3): within 844 px, booking sites equal and alphabetical, share link, essentials
  for (const lang of ['ar', 'en']) for (const [d, i, dates] of [['Dubai', 0, 1], ['Dubai', 1, 0], ['Makkah', 0, 0], ['Makkah', 1, 1], ['Madinah', 0, 0]]) {
    const pg = await page({ lang }); await go(pg, '/results.html?d=' + d + (dates ? '&ci=' + CI + '&co=' + CO : ''), 900);
    await pg.evaluate(i => document.querySelectorAll('#hl .hc .cmp')[i].click(), i); await sleep(700);
    const r = await pg.evaluate(() => { const p = document.getElementById('shp'), R = e => e.getBoundingClientRect(), im = p.querySelector('.shi'), sites = [...p.querySelectorAll('.shgrid .sha')];
      const vis = e => e && R(e).height > 0 && R(e).top >= 0 && R(e).bottom <= innerHeight;
      return { top: p.scrollTop, vh: innerHeight, img: im ? Math.round(R(im).height) : 0, name: vis(document.getElementById('shN')), facts: vis(p.querySelector('.shb .hm')), trip: vis(p.querySelector('#shd dl')),
        sites: sites.map(a => ({ n: a.querySelector('span[lang="en"][dir="ltr"]').textContent, f: (a.querySelector('small') || {}).textContent || '', w: Math.round(R(a).width), h: Math.round(R(a).height), b: Math.round(R(a).bottom),
          look: getComputedStyle(a).backgroundColor + getComputedStyle(a).borderTopColor + getComputedStyle(a).borderTopWidth, rel: a.rel, tg: a.target })),
        order: (p.querySelector('.sho') || {}).textContent, head: (p.querySelector('#shSH') || {}).textContent, orderVis: vis(p.querySelector('.sho')), noGo: !document.getElementById('shgo') && !document.getElementById('shcta') }; });
    const verb = lang === 'ar' ? /^افتح/ : /^Open/, note = lang === 'ar' ? 'بالترتيب الأبجدي، والعمولة لا تغيّر الترتيب.' : 'In alphabetical order; commission doesn’t change it.';
    const tag = 'sheet ' + d + ' #' + (i + 1) + ' ' + lang + (dates ? ' (dates chosen)' : ' (suggested dates)');
    ok(tag + ' | first view at 390x844: photo at most 40% of the height, the name, facts, trip summary, the ordering note and all ' + r.sites.length + ' booking sites visible without scrolling and without a «choose a booking site» tap',
      r.top === 0 && r.img > 0 && r.img <= 0.4 * r.vh && r.name && r.facts && r.trip && r.orderVis && r.sites.length === 4 && r.sites.every(s => s.b <= r.vh) && r.noGo, J({ img: r.img, b: r.sites.map(s => s.b), name: r.name, facts: r.facts, trip: r.trip, ov: r.orderVis, noGo: r.noGo }));
    ok(tag + ' | the sites are equal neutral buttons in alphabetical order, each with one fact and no price, under «' + (lang === 'ar' ? 'افتح…' : 'Open…') + '» and the note «' + note + '»',
      J(r.sites.map(s => s.n)) === J(ALPHA) && new Set(r.sites.map(s => s.w)).size === 1 && new Set(r.sites.map(s => s.h)).size === 1 && new Set(r.sites.map(s => s.look)).size === 1 && r.sites.every(s => s.f.length > 4 && !MONEY.test(s.f) && /sponsored/.test(s.rel) && s.tg === '_blank') && verb.test(r.head) && r.order === note, J(r.sites.map(s => [s.n, s.f, s.w, s.h])));
    await done(pg);
  }
  for (const lang of ['ar', 'en']) { // share link, toast on opening a site, essentials before booking, emoji-free panel
    const pg = await page({ lang }); await go(pg, '/results.html?d=Dubai&ci=' + CI + '&co=' + CO + '&a=3&r=2', 900);
    await pg.evaluate(() => document.querySelectorAll('#hl .hc .cmp')[1].click()); await sleep(700);
    const r = await pg.evaluate(() => { const wa = document.getElementById('shWa'), u = new URL(wa.href), text = u.searchParams.get('text') || '', urls = text.match(/https?:\/\/\S+/g) || [];
      const link = urls[0] ? new URL(urls[0]) : null, ess = document.querySelector('#shp .shm'), pm = document.getElementById('shpm');
      return { href: wa.href.slice(0, 22), host: u.hostname, path: u.pathname, rel: wa.rel, tg: wa.target, label: wa.textContent.trim(), urls: urls.length, lhost: link && link.hostname, lpath: link && link.pathname, ld: link && link.searchParams.get('d'), lci: link && link.searchParams.get('ci'), la: link && link.searchParams.get('a'),
        partner: /camref|aid=|stay22|hotels\.com|expedia|booking\.com|agoda|dpbolvw|tpo\.lu/i.test(text), name: document.getElementById('shN').textContent,
        ess: ess ? [...ess.querySelectorAll('a')].map(a => decodeURIComponent(new URL(a.href).searchParams.get('query') || '')) : [], essBefore: !!(ess && pm && (ess.compareDocumentPosition(pm) & 4)),
        emoji: /\p{Emoji_Presentation}|\uFE0F/u.test(pm.textContent), icons: pm.querySelectorAll('svg').length }; });
    const label = lang === 'ar' ? 'أرسلها لأهلك' : 'Send it to your family';
    ok('share ' + lang + ' | «' + label + '» is a WhatsApp share link (wa.me/?text=, new tab, no phone number) whose text holds one link: the NUZUL page of this hotel (d = its English name) with the dates and guests, and no partner link',
      r.host === 'wa.me' && r.path === '/' && r.urls === 1 && r.lhost === 'nuzultravel.com' && r.lpath === '/results.html' && r.ld === 'Palace Downtown' && r.lci === CI && r.la === '3' && !r.partner && r.label === label && /noopener/.test(r.rel) && r.tg === '_blank', J(r));
    ok('sheet ' + lang + ' | mosques, halal restaurants and pharmacies come before booking (map searches near the hotel), and the «book and come back» panel uses line icons, no emoji',
      r.ess.length === 3 && /^mosque near Palace Downtown/.test(r.ess[0]) && /^halal restaurants near/.test(r.ess[1]) && /^pharmacy near/.test(r.ess[2]) && r.essBefore && !r.emoji && r.icons >= 5, J({ ess: r.ess, before: r.essBefore, emoji: r.emoji, icons: r.icons }));
    const t = await pg.evaluate(() => { const a = document.querySelector('#shp .sha'); a.addEventListener('click', e => e.preventDefault(), { once: true }); a.click(); const x = document.getElementById('nzToast'); return { t: x.textContent, on: x.classList.contains('on'), live: x.getAttribute('aria-live') }; });
    ok('sheet ' + lang + ' | opening a booking site shows a short polite message (' + (lang === 'ar' ? '«انفتح Agoda في نافذة جديدة…»' : '“Agoda opened in a new tab…”') + ')', t.on && t.live === 'polite' && (lang === 'ar' ? /انفتح Agoda في نافذة جديدة/ : /Agoda opened in a new tab/).test(t.t), J(t));
    // language marks in the sheet (Arabic UI): the Latin name and the site names
    if (lang === 'ar') { const m = await pg.evaluate(() => ({ he: !!document.querySelector('#shp .he span#shE[lang="en"][dir="ltr"]'), sites: [...document.querySelectorAll('#shp .sha > span')].every(s => s.getAttribute('lang') === 'en' && s.getAttribute('dir') === 'ltr'), g: !!document.querySelector('#shp .shmn span[lang="en"]') }));
      ok('sheet ar | Latin words carry lang=en dir=ltr: the hotel’s Latin name, the booking-site names and “Google”', m.he && m.sites && m.g, J(m)); }
    ok('sheet ' + lang + ' | no page errors', !pg._e.length, pg._e.join(' | '));
    await done(pg);
  }

  // ---------------- 9) Makkah and Madinah: near switch, Nusuk text (no link), gate note; English matches Arabic
  for (const [d, lang] of [['Makkah', 'ar'], ['Makkah', 'en'], ['Madinah', 'ar']]) {
    const pg = await page({ lang }); await go(pg, '/results.html?d=' + d + '&ci=' + CI + '&co=' + CO, 900);
    const r0 = await pg.evaluate(() => { const sw = document.getElementById('nearSw'), nu = document.getElementById('nusuk');
      return { sw: !!sw && sw.getAttribute('role') === 'switch' && sw.getAttribute('aria-checked'), label: sw && document.getElementById(sw.getAttribute('aria-labelledby')).textContent, vis: !!sw && sw.getBoundingClientRect().top < innerHeight,
        nusuk: !nu.hidden && nu.textContent, nlink: document.querySelectorAll('a[href*="nusuk" i]').length, gate: !document.getElementById('gateNote').hidden && document.getElementById('gateNote').textContent,
        hc: decodeURIComponent(decodeURIComponent(document.querySelector('#cards [data-site="hotels"] a').href)) }; });
    await pg.evaluate(() => document.getElementById('nearSw').click()); await sleep(400);
    const r1 = await pg.evaluate(() => ({ on: document.getElementById('nearSw').getAttribute('aria-checked'), focus: document.activeElement.id, hc: decodeURIComponent(decodeURIComponent(document.querySelector('#cards [data-site="hotels"] a').href)), sortChip: (document.querySelector('#fchips [data-k="sort"]') || {}).textContent }));
    const place = d === 'Makkah' ? (lang === 'ar' ? /حرم/ : /Haram/) : /النبوي/;
    ok(d + ' ' + lang + ' | a visible «near the Haram» switch on the first screen (role=switch); turning it on sends the booking sites to search around ' + (d === 'Makkah' ? 'the Haram' : 'the Prophet’s Mosque') + ' sorted by distance, and keeps focus',
      r0.sw === 'false' && r0.vis && place.test(r0.label) && !/DISTANCE/.test(r0.hc) && r1.on === 'true' && /sort=DISTANCE/.test(r1.hc) && /Masjid|Nabawi/.test(r1.hc) && r1.focus === 'nearSw', J({ r0: [r0.sw, r0.label, r0.vis], r1: [r1.on, r1.focus, r1.sortChip] }));
    ok(d + ' ' + lang + ' | Umrah permits point to the official Nusuk app in text, with no link; the gate note says to check the view and the nearest gate on the booking site', /نسك|Nusuk/.test(r0.nusuk || '') && r0.nlink === 0 && place.test(r0.gate || '') && /(باب|gate)/.test(r0.gate || ''), J({ nusuk: r0.nusuk, gate: r0.gate }));
    await done(pg);
  }
  { // where to stay: area chips with the "suits" line from the data, and a count
    const pg = await page(); await go(pg, '/results.html?d=Dubai&ci=' + CI + '&co=' + CO);
    const r = await pg.evaluate(() => ({ h: document.getElementById('whereH').textContent, chips: [...document.querySelectorAll('#htabs .chip')].map(c => [c.querySelector('b').textContent, (c.querySelector('small') || {}).textContent]) }));
    await pg.evaluate(() => [...document.querySelectorAll('#htabs .chip')][1].click()); await sleep(300);
    const r2 = await pg.evaluate(() => ({ n: document.querySelectorAll('#hl .hc').length, count: document.getElementById('hCount').textContent, pressed: [...document.querySelectorAll('#htabs .chip')][1].getAttribute('aria-pressed'), bar: (document.querySelector('#fchips [data-k="area"]') || {}).textContent }));
    ok('where to stay | «وين تسكن في دبي؟» with one chip per area and its line from the data (Downtown: «جنب دبي مول وبرج خليفة والنافورة»); choosing Downtown shows its 3 hotels, says «3 فنادق في داون تاون», and the bar shows the area',
      r.h === 'وين تسكن في دبي؟' && r.chips.length === 6 && r.chips[1][0] === 'داون تاون' && r.chips[1][1] === 'جنب دبي مول وبرج خليفة والنافورة' && r2.n === 3 && r2.count === '3 فنادق في داون تاون' && r2.pressed === 'true' && /داون تاون/.test(r2.bar || ''), J({ r, r2 }));
    await done(pg); }

  await b.close();
  console.log(out.join('\n'));
  console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length);
  if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1;
})();
