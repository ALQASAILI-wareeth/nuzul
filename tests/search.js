// Search understanding test: typed text on the home page -> what the results page shows.
// Usage: PUPPETEER=<path to puppeteer-core> CHROME=<chrome binary> BASE=http://localhost:8765 node tests/search.js
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const BASE = process.env.BASE || 'http://localhost:8765';
// [typed, expectation]  city:<Arabic list title contains> | country:<n chips> | hotel (sheet opens) | hotels (several chips) | mean:<chip> | none
//                       | fix:<Arabic city name> (v2 Stage 3, D4 F4: a confident typo is corrected, with the notice «قصدك …؟», a link to search the
//                         text as typed, and the 4 booking sites for the corrected city). none: our destinations and no partner link at all
const CASES = [
  ['دبي','city:دبي'],['دبى','city:دبي'],['Dubai','city:دبي'],['DUBAI','city:دبي'],['فنادق دبي','city:دبي'],
  ['مكة','city:الحرم'],['مكه','city:الحرم'],['مكه المكرمه','city:الحرم'],['Mecca','city:الحرم'],
  ['أبوظبي','city:أبوظبي'],['ابوظبي','city:أبوظبي'],['أبو ظبي','city:أبوظبي'],['ابو ظبي','city:أبوظبي'],['abudhabi','city:أبوظبي'],
  ['اسطنبول','city:إسطنبول'],['استانبول','city:إسطنبول'],['القاهره','city:القاهرة'],['جده','city:جدة'],
  ['كوالا لمبور','city:كوالالمبور'],['صلاله','city:صلالة'],['ترابزون','city:طرابزون'],['NYC','city:نيويورك'],['Hotels in Paris','city:باريس'],
  ['المغرب','country:1'],['Morocco','country:1'],['تركيا','country:2'],['Turkey','country:2'],['مصر','country:2'],['السعودية','country:4'],['تايلند','country:2'],['UK','country:1'],['امريكا','country:3'],['عُمان','country:2'],
  ['Atlantis The Palm','hotel'],['العنوان داون تاون','hotel'],['Address Downtown','hotel'],['Fairmont Makkah','hotel'],['فيرمونت مكة','hotel'],
  ['هيلتون','hotels'],['Rove','hotels'],['Hilton Makkah','hotels'],
  ['Dubay','fix:دبي'],['Dubia','fix:دبي'],['istambul','fix:إسطنبول'],['اسطنبل','fix:إسطنبول'],['عمان','mean:عمّان'],
  ['Zzzland','none'],['١٢٣','none'],['Zurich','none'],
  // Audit 14 Dec 2026: two-letter city names inside hotel names ("La" = Los Angeles), Arabic country names,
  // the Arabic «جبل عمر» for all Jabal Omar hotels, and built-in JavaScript property names as the destination
  ['Shangri-La hotel Jeddah','hotel'],['La Mamounia Marrakech','hotel'],['Shangri-La KL','hotel'],['LA','city:لوس'],
  ['تايلاند','country:2'],['جورجيا','country:2'],['جبل عمر','set:JO'],
  ['constructor','none'],['__proto__','none'],['toString','none'],
  // hotels renamed on 14 Dec 2026 are still found by their former names (search only; data and IDs unchanged)
  ['Laico Tunis','open:Radisson Blu Hotel & Convention Center, Tunis'],['لايكو تونس','open:Radisson Blu Hotel & Convention Center, Tunis'],
  ['Loews Santa Monica','open:Regent Santa Monica Beach'],['The Table Bay Hotel','open:InterContinental Table Bay Cape Town']
];
// «جبل عمر» must offer every Jabal Omar hotel, not just any two
const SETS = { JO: ['Conrad Jabal Omar Makkah', 'Jabal Omar Hyatt Regency Makkah', 'Jumeirah Jabal Omar Makkah', 'Hilton Suites Jabal Omar Makkah', 'Address Jabal Omar Makkah', 'DoubleTree by Hilton Jabal Omar Makkah'] };
(async () => {
  const b = await p.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const pg = await b.newPage(); await pg.setViewport({width: 390, height: 844, isMobile: true});
  await pg.setRequestInterception(true);
  pg.on('request', r => r.url().startsWith(BASE) ? r.continue() : r.abort());
  let pass = 0; const fails = [];
  for (const [typed, exp] of CASES) {
    await pg.goto(BASE + '/', {waitUntil: 'domcontentloaded'});
    await pg.evaluate(v => { const d = document.getElementById('dest'); d.value = v; d.dispatchEvent(new Event('input', {bubbles: true})); }, typed);
    const href = await pg.evaluate(() => document.getElementById('go').getAttribute('href'));
    await pg.goto(BASE + href, {waitUntil: 'domcontentloaded'}); await new Promise(r => setTimeout(r, 900));
    const r = await pg.evaluate(() => { const q = document.getElementById('qnote'); return {
      title: document.getElementById('hsTitle').textContent, rows: document.querySelectorAll('#hl > .hc').length,
      note: q && !q.hidden ? q.querySelector('p').textContent : '', chips: q && !q.hidden ? [...q.querySelectorAll('.qc')].map(a => a.textContent) : [],
      chipD: q && !q.hidden ? [...q.querySelectorAll('.qc')].map(a => new URL(a.href).searchParams.get('d')) : [], open: new URLSearchParams(location.search).get('d') || '',
      shText: (document.getElementById('sh') || {}).textContent || '', asTyped: !!(q && !q.hidden && q.querySelector('a.qx[href*="x=1"]')),
      links: [...document.querySelectorAll('#cards .pc a.cta')].map(a => decodeURIComponent(decodeURIComponent(a.href))),
      partner: [...document.querySelectorAll('a[href]')].filter(a => /stay22|hotels\.com|expedia|booking\.com|agoda|dpbolvw/.test(a.href)).length,
      sheet: !!document.querySelector('.sheet.on,#sheet.on,.sh.on') }; });
    const [kind, arg] = exp.split(':'); let ok = false;
    if (kind === 'city') ok = r.title.includes(arg) && !r.note && !r.sheet;
    if (kind === 'country') ok = r.chips.length === +arg && /قوائم/.test(r.note);
    if (kind === 'hotel') ok = r.sheet && !r.note;
    if (kind === 'hotels') ok = r.chips.length >= 2 && /تطابق/.test(r.note);
    if (kind === 'set') ok = /تطابق/.test(r.note) && r.chipD.length === SETS[arg].length && SETS[arg].every(n => r.chipD.includes(n));
    if (kind === 'open') ok = r.sheet && !r.note && r.shText.includes(arg);
    if (kind === 'mean') ok = /هل تقصد/.test(r.note) && r.chips.includes(arg);
    if (kind === 'fix') { const en = { 'دبي': 'Dubai', 'إسطنبول': 'Istanbul' }[arg]; ok = r.title.includes(arg) && r.note.includes('قصدك ' + arg + '؟') && r.asTyped && r.links.length === 4 && r.links.every(h => h.includes(en) && !h.includes(typed)); }
    if (kind === 'none') ok = /ما عندنا/.test(r.note) && r.chips.length === 6 && r.partner === 0;
    if (ok) pass++; else fails.push(typed + ' => expected ' + exp + ' got ' + JSON.stringify(Object.assign({}, r, { links: r.links.length })).slice(0, 260));
  }
  // home list and shared index must list the same 48 cities
  await pg.goto(BASE + '/', {waitUntil: 'domcontentloaded'});
  await pg.evaluate(() => { location.hash = 'search'; }); await new Promise(r => setTimeout(r, 400));  // شريط الحجز في صفحة «بحث» (5 ديسمبر)
  const same = await pg.evaluate(() => { const a = [...document.querySelectorAll('#cities option')].map(o => o.value).sort().join('|'); const b = NZ_SEARCH.RAW.map(r => r[0]).sort().join('|'); return a === b && NZ_SEARCH.RAW.length; });
  if (same === 48) pass++; else fails.push('home city list and search index differ: ' + same);
  // suggestions + Enter key
  await pg.type('#dest', 'مكه'); await new Promise(r => setTimeout(r, 200));
  const sg = await pg.evaluate(() => [...document.querySelectorAll('#sg .sgi b')].map(x => x.textContent));
  if (sg[0] === 'مكة المكرمة') pass++; else fails.push('suggestions for مكه: ' + JSON.stringify(sg));
  await Promise.all([pg.waitForNavigation({timeout: 5000}).catch(() => {}), pg.keyboard.press('Enter')]);
  if (/results\.html\?d=Makkah/.test(pg.url())) pass++; else fails.push('Enter key did not search: ' + pg.url());
  fails.forEach(f => console.log('FAIL', f));
  console.log('total', CASES.length + 3, 'pass', pass);
  await b.close(); if (fails.length) process.exitCode = 1;
})();
