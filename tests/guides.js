// نُزُل — صفحات «أدلة الوجهات» الثابتة (عربي وإنجليزي): الروابط، اللغة، وصف محركات البحث، الوضوح، والتقيد بقواعد المحتوى
// التشغيل: BASE=http://127.0.0.1:8765 node tests/guides.js
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const fs = require('fs');
const path = require('path');
const B = process.env.BASE || 'http://localhost:8765';
const SITE = 'https://nuzultravel.com';
const ROOT = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = []; const ok = (n, c, x) => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));

const CITIES = [['makkah', 'Makkah'], ['madinah', 'Madinah'], ['istanbul', 'Istanbul']];
const PAGES = [];
for (const lang of ['ar', 'en']) {
  const base = lang === 'ar' ? '/destinations/' : '/en/destinations/';
  PAGES.push({ path: base, lang, city: null });
  CITIES.forEach(([slug, d]) => PAGES.push({ path: base + slug + '/', lang, city: slug, d }));
}
const twin = pg => pg.lang === 'ar' ? pg.path.replace('/destinations/', '/en/destinations/') : pg.path.replace('/en/destinations/', '/destinations/');

// تباين النص مع أول خلفية مصمتة تحته (WCAG)
function contrastScan() {
  const lum = c => { const v = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const rgb = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(',').map(x => parseFloat(x)); return { c: a.slice(0, 3), a: a.length > 3 ? a[3] : 1 }; };
  // أول خلفية مصمتة تحت النص؛ التدرّج يُركّب كل لون فيه (بشفافيته) فوق لون العنصر أو اللي تحته
  const solidBelow = e => { for (; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b && b.a > 0.95) return b.c; } return [255, 255, 255]; };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); const b = rgb(cs.backgroundColor);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && /gradient/.test(cs.backgroundImage)) {
        const base = b && b.a > 0.95 ? b.c : solidBelow(e.parentElement);
        const cols = (cs.backgroundImage.match(/rgba?\([^)]+\)|transparent/g) || []).map(x => x === 'transparent' ? { c: base, a: 0 } : rgb(x)).filter(Boolean)
          .map(x => ({ c: x.c.map((v, i) => x.a * v + (1 - x.a) * base[i]), a: 1 }));
        if (cols.length) return cols; }
      if (b && b.a > 0.95) return [b]; } return [{ c: [255, 255, 255], a: 1 }]; };
  const bad = [];
  const sel = 'h1,h2,h3,.lead,.eyebrow,.crumbs,.card p,.sub,.tips li,.qa summary,.qa p,.updated,.foot p,.btn,.toc a,.top nav a,.tile b,.tile .tx>span,.tile i,figcaption,.more';
  document.querySelectorAll(sel).forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (el.closest('details:not([open])') && !el.matches('summary')) return;
    const fg = rgb(getComputedStyle(el).color); if (!fg) return; const fs = parseFloat(getComputedStyle(el).fontSize), fw = +getComputedStyle(el).fontWeight;
    const need = (fs >= 24 || (fs >= 18.66 && fw >= 700)) ? 3 : 4.5;
    // صور البطاقات: النص فوق تدرّج كحلي كثيف، نقيس على آخر لون (أسفل البطاقة)
    const bgs = el.closest('.tile') ? [{ c: [11, 31, 58], a: 0.94 }] : bgOf(el);
    const worst = Math.min(...bgs.map(b => { const L1 = lum(fg.c), L2 = lum(b.c); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); }));
    if (worst < need) bad.push((el.className || el.tagName).toString().slice(0, 18) + ' ' + worst.toFixed(2)); });
  return bad.slice(0, 4);
}

(async () => {
  const b = await p.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const head = {};
  for (const theme of ['light', 'dark']) {
    for (const view of ['phone', 'desktop']) {
      for (const pg0 of PAGES) {
        const tag = pg0.path + ' [' + view + ', ' + theme + ']';
        const cx = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext());
        const pg = await cx.newPage(); const errs = [], missing = [];
        pg.on('pageerror', e => errs.push(String(e.message).slice(0, 80)));
        pg.on('response', r => { try { const u = new URL(r.url()); if (u.origin === new URL(B).origin && r.status() >= 400) missing.push(r.status() + ' ' + u.pathname); } catch (e) {} });
        await pg.setRequestInterception(true); pg.on('request', r => /cloudflareinsights/.test(r.url()) ? r.abort() : r.continue());
        await pg.evaluateOnNewDocument(t => { try { localStorage.setItem('nuzul_theme', t); } catch (e) {} }, theme);
        await pg.setViewport(view === 'phone' ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1366, height: 900 });
        try {
          const res = await pg.goto(B + pg0.path, { waitUntil: 'networkidle2' }); await sleep(250);
          const s = await pg.evaluate(() => {
            const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
            const ld = qa('script[type="application/ld+json"]').map(x => { try { return JSON.parse(x.textContent); } catch (e) { return null; } });
            const hero = q('.hero-img img');
            return { lang: document.documentElement.lang, dir: document.documentElement.dir, theme: document.documentElement.getAttribute('data-theme'),
              h1: qa('h1').length, title: document.title, desc: (q('meta[name=description]') || {}).content || '',
              canon: (q('link[rel=canonical]') || {}).href || '', alts: qa('link[rel=alternate][hreflang]').map(l => l.hreflang + ' ' + l.getAttribute('href')),
              ld, faqs: qa('details.qa').length, over: document.scrollingElement.scrollWidth - innerWidth,
              hero: hero ? { ok: hero.complete && hero.naturalWidth > 0, alt: hero.alt } : null,
              imgs: qa('img').filter(i => i.complete && i.naturalWidth === 0).length,
              links: qa('a[href]').map(a => a.getAttribute('href')), other: (() => { const a = qa('.top nav a')[1]; return a ? { href: a.getAttribute('href'), lang: a.lang } : null; })(),
              text: document.body.innerText, skip: (q('.skip') || {}).getAttribute ? q('.skip').getAttribute('href') : '', mainId: !!q('main#main'),
              saved: (() => { try { return localStorage.getItem('nuzul_lang'); } catch (e) { return 'x'; } })() };
          });
          ok(tag + ' | opens (200), no script errors, no missing files', res.status() === 200 && !errs.length && !missing.length, [res.status()].concat(errs, missing).join(' ; '));
          ok(tag + ' | language, direction and theme', s.lang === pg0.lang && s.dir === (pg0.lang === 'ar' ? 'rtl' : 'ltr') && s.theme === theme, s.lang + '/' + s.dir + '/' + s.theme);
          ok(tag + ' | the visitor\'s language is remembered for the rest of the site', s.saved === pg0.lang, 'saved=' + s.saved);
          ok(tag + ' | nothing wider than the screen, no broken image', s.over <= 1 && s.imgs === 0, 'over=' + s.over + ' broken=' + s.imgs);
          const bad = await pg.evaluate(contrastScan);
          ok(tag + ' | every text AA against its background', bad.length === 0, bad.join(', '));
          if (view === 'phone' && theme === 'light') {
            head[pg0.path] = s;
            const tw = twin(pg0);
            ok(pg0.path + ' | one h1, title up to 75 characters, description 70–170', s.h1 === 1 && s.title.length <= 75 && s.desc.length >= 70 && s.desc.length <= 170, 'h1=' + s.h1 + ' title=' + s.title.length + ' desc=' + s.desc.length);
            ok(pg0.path + ' | canonical is its own address on nuzultravel.com', s.canon === SITE + pg0.path, s.canon);
            const want = ['ar ' + SITE + (pg0.lang === 'ar' ? pg0.path : tw), 'en ' + SITE + (pg0.lang === 'en' ? pg0.path : tw), 'x-default ' + SITE + (pg0.lang === 'ar' ? pg0.path : tw)];
            ok(pg0.path + ' | language versions linked both ways (ar, en, x-default)', want.every(w => s.alts.includes(w)) && s.alts.length === 3, s.alts.join(' | '));
            ok(pg0.path + ' | language switch goes to the other version and says its language', s.other && s.other.href === tw && s.other.lang === (pg0.lang === 'ar' ? 'en' : 'ar'), JSON.stringify(s.other));
            const types = s.ld.filter(Boolean).flatMap(x => (x['@graph'] || [x]).map(g => g['@type']));
            ok(pg0.path + ' | structured data reads cleanly (breadcrumbs' + (pg0.city ? ', FAQ matching the page' : '') + ')',
              s.ld.length > 0 && s.ld.every(Boolean) && types.includes('BreadcrumbList') && (!pg0.city || (types.includes('FAQPage') && s.ld[0]['@graph'].find(g => g['@type'] === 'FAQPage').mainEntity.length === s.faqs)), types.join(','));
            // قواعد المحتوى: بدون أسعار وبدون «أرخص»
            const price = s.text.match(/(\d[\d,.]*\s*(AED|SAR|USD|EUR|GBP|TRY|درهم|ريال|دولار|يورو|ليرة)|(\$|€|£)\s*\d)/i);
            const cheap = s.text.match(/أرخص|أقل سعر|أفضل سعر|cheap|lowest price|best price/i);
            ok(pg0.path + ' | no prices and no "cheapest" wording', !price && !cheap, (price || cheap || [''])[0]);
            ok(pg0.path + ' | skip link reaches the content', s.skip === '#main' && s.mainId, s.skip);
            if (pg0.city) {
              ok(pg0.path + ' | cover photo loads and is described', s.hero && s.hero.ok && s.hero.alt.length > 20, JSON.stringify(s.hero));
              const rl = s.links.filter(h => h.startsWith('/results.html'));
              ok(pg0.path + ' | "see hotels" links open the results for ' + pg0.d + ' in the page language', rl.length === 2 && rl.every(h => { const u = new URLSearchParams(h.split('?')[1]); return u.get('d') === pg0.d && u.get('lang') === pg0.lang; }), rl.join(' '));
            }
            // كل الروابط الداخلية موجودة
            const internal = [...new Set(s.links.filter(h => h.startsWith('/')).map(h => h.split('#')[0].split('?')[0]))];
            const dead = [];
            for (const h of internal) { const r = await pg.evaluate(u => fetch(u, { method: 'GET' }).then(x => x.status).catch(() => 0), h); if (r !== 200) dead.push(r + ' ' + h); }
            ok(pg0.path + ' | every internal link exists (' + internal.length + ')', dead.length === 0, dead.join(', '));
          }
        } catch (err) { ok(tag + ' | test run completed', false, String(err.message).split('\n')[0].slice(0, 120)); }
        await cx.close();
      }
    }
  }
  // النتائج من الدليل: المدينة واللغة صح، واللغة تبقى لما يرجع للرئيسية
  for (const [slug, d] of CITIES) {
    for (const lang of ['ar', 'en']) {
      const cx = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext());
      const pg = await cx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 80)));
      await pg.setRequestInterception(true);
      pg.on('request', r => { const h = new URL(r.url()).hostname; if (/wikipedia\.org$/.test(h) || (h === 'commons.wikimedia.org' && /\/w\/api/.test(r.url()))) return r.respond({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"query":{"pages":{}}}' }); if (/wikimedia\.org$|cloudflareinsights/.test(h)) return r.abort(); r.continue(); });
      await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      const gp = (lang === 'ar' ? '/destinations/' : '/en/destinations/') + slug + '/';
      await pg.goto(B + gp, { waitUntil: 'networkidle2' });
      const href = await pg.$eval('.hero .btn', a => a.getAttribute('href'));
      await pg.goto(B + href, { waitUntil: 'networkidle2' }); await sleep(500);
      const r = await pg.evaluate(() => ({ lang: document.documentElement.lang, h: (document.querySelector('h1') || {}).textContent || '', t: document.title }));
      const name = { makkah: ['مكة', 'Mecca|Makkah'], madinah: ['المدينة', 'Medina|Madinah'], istanbul: ['إسطنبول', 'Istanbul'] }[slug];
      ok(gp + ' → results | opens in ' + (lang === 'ar' ? 'Arabic' : 'English') + ' for the same city', r.lang === lang && new RegExp(lang === 'ar' ? name[0] : name[1]).test(r.h + ' ' + r.t), r.lang + ' | ' + r.h.slice(0, 50));
      await pg.goto(B + '/', { waitUntil: 'networkidle2' }); await sleep(200);
      const hl = await pg.evaluate(() => document.documentElement.lang);
      ok(gp + ' → home | the home page keeps the guide\'s language', hl === lang, hl);
      ok(gp + ' → results → home | no script errors', errs.length === 0, errs.join(' ; '));
      await cx.close();
    }
  }
  // خريطة الموقع فيها الأدلة
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const missingSm = PAGES.filter(x => sm.indexOf('<loc>' + SITE + x.path + '</loc>') < 0).map(x => x.path);
  ok('sitemap.xml lists all ' + PAGES.length + ' guide pages', missingSm.length === 0, missingSm.join(', '));
  console.log(out.join('\n'));
  console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, out.join('\n'));
  if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1;
  await b.close();
})();
