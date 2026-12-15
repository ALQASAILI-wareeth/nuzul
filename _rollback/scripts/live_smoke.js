// E1 task 3: live smoke test of https://nuzultravel.com in real Chrome (puppeteer-core), read-only.
// - Chrome goes through the session proxy (--proxy-server=http://127.0.0.1:36401).
// - Request interception: ONLY nuzultravel.com and the Wikipedia/Wikimedia API and image hosts are allowed;
//   everything else (partners, static.cloudflareinsights.com, ...) is aborted before it leaves the browser.
// - Nothing is clicked. Partner links are read as strings only.
// - 10 pages x 2 languages x 2 viewports = 40 live page loads.
// Usage: node live_smoke.js <out-dir>
const p = require('/home/claude/fix_wt/tests/node_modules/puppeteer-core');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || '/home/claude/post_2026-12-14/E1/logs/smoke';
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
// LOCAL=1: dry run of this script against the local mirror (E1 port 8902), no live traffic at all.
const LOCAL = process.env.LOCAL === '1';
const SITE = LOCAL ? 'http://127.0.0.1:8902' : 'https://nuzultravel.com';
// The session proxy (the brief named port 36401; after the session restart on 15 Dec it is the HTTPS_PROXY value).
const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || 'http://127.0.0.1:36401';
const SITEHOST = LOCAL ? '127.0.0.1' : 'nuzultravel.com';
const ALLOW = new Set(LOCAL ? ['127.0.0.1'] : ['nuzultravel.com', 'en.wikipedia.org', 'ar.wikipedia.org', 'commons.wikimedia.org', 'upload.wikimedia.org', 'thumb.wikimedia.org']);
const TS = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
let NZN = 0; // a distinct cache-busting value per load, so a hash-only change is still a real page load
const nz = (u) => u + (u.includes('?') ? '&' : '?') + 'nzv=' + TS + '-' + (++NZN);
const PAGES = [
  { id: 'home-search', url: () => nz(SITE + '/') + '#search', kind: 'home-search' },
  { id: 'home-business', url: () => nz(SITE + '/') + '#business', kind: 'home-business' },
  { id: 'results-dubai', url: () => nz(SITE + '/results.html?d=Dubai'), kind: 'results' },
  { id: 'results-makkah', url: () => nz(SITE + '/results.html?d=Makkah'), kind: 'results' },
  { id: 'results-hotel-raffles', url: () => nz(SITE + '/results.html?d=Raffles%20Makkah%20Palace'), kind: 'results-hotel' },
  { id: 'results-thailand-ar', url: () => nz(SITE + '/results.html?d=' + encodeURIComponent('تايلاند')), kind: 'results' },
  { id: 'results-prague-ar', url: () => nz(SITE + '/results.html?d=' + encodeURIComponent('براغ')), kind: 'results' },
  { id: 'guide', url: () => nz(SITE + '/guide.html') + '#' + new URLSearchParams({ h: 'Raffles Makkah Palace', ha: 'رافلز مكة بالاس', c: 'Makkah', cr: 'مكة' }).toString(), kind: 'guide' },
  { id: 'privacy', url: () => nz(SITE + '/privacy.html'), kind: 'privacy' },
  { id: 'missing-404', url: () => nz(SITE + '/e1-this-page-does-not-exist'), kind: '404' },
];
const COMBOS_ALL = [
  { lang: 'ar', vp: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, name: 'ar-mobile' },
  { lang: 'en', vp: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, name: 'en-mobile' },
  { lang: 'ar', vp: { width: 1366, height: 768, deviceScaleFactor: 1 }, name: 'ar-desktop' },
  { lang: 'en', vp: { width: 1366, height: 768, deviceScaleFactor: 1 }, name: 'en-desktop' },
];
const COMBOS = process.env.COMBOS ? COMBOS_ALL.filter(c => process.env.COMBOS.split(',').includes(c.name)) : COMBOS_ALL;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const host = u => { try { return new URL(u).hostname; } catch (e) { return ''; } };

(async () => {
  const b = await p.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', ...(LOCAL ? [] : ['--proxy-server=' + PROXY]), '--disable-background-networking', '--disable-component-update',
      '--disable-domain-reliability', '--disable-client-side-phishing-detection', '--no-pings', '--disable-features=Translate,OptimizationHints,MediaRouter,InterestFeedContentSuggestions'] });
  const version = await b.version();
  const ua = (await b.userAgent()) + ' NUZUL-postmerge-smoke/1.0 (read-only check)';
  const results = []; let loads = 0; const blockedAll = {}; const wikiReq = { api: 0, img: 0 };
  for (const C of COMBOS) {
    const cx = await b.createBrowserContext();
    const pg = await cx.newPage();
    await pg.setUserAgent(ua);
    await pg.setViewport(C.vp);
    await pg.evaluateOnNewDocument((L) => {
      try { localStorage.setItem('nuzul_lang', L); } catch (e) {}
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', e => window.__csp.push({ dir: e.violatedDirective, blocked: e.blockedURI, src: e.sourceFile, line: e.lineNumber, sample: (e.sample || '').slice(0, 80) }));
    }, C.lang);
    await pg.setRequestInterception(true);
    let cur = null;
    pg.on('request', r => {
      const u = r.url();
      if (u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
      const h = host(u);
      if (ALLOW.has(h)) {
        if (cur) { cur.req.allowed++; if (h.endsWith('wikipedia.org') || h === 'commons.wikimedia.org') { cur.req.wikiApi++; wikiReq.api++; } else if (h.endsWith('wikimedia.org')) { cur.req.wikiImg++; wikiReq.img++; } }
        return r.continue();
      }
      if (cur) { cur.blocked[h] = (cur.blocked[h] || 0) + 1; }
      blockedAll[h] = (blockedAll[h] || 0) + 1;
      return r.abort('blockedbyclient');
    });
    pg.on('requestfailed', r => { if (cur && host(r.url()) === SITEHOST) cur.sameOriginFailed.push(r.url() + ' ' + (r.failure() || {}).errorText); });
    pg.on('response', r => { if (cur && host(r.url()) === SITEHOST && r.status() >= 400 && !(cur.kind === '404' && r.request().isNavigationRequest())) cur.sameOriginBad.push(r.status() + ' ' + r.url()); });
    pg.on('console', m => { if (!cur || m.type() !== 'error') return; const loc = (m.location() || {}).url || ''; const h = host(loc);
      const harness = /ERR_BLOCKED_BY_CLIENT|ERR_FAILED/.test(m.text()) && h && !ALLOW.has(h);
      const expected404 = cur.kind === '404' && /status of 404/.test(m.text()) && loc.split('#')[0] === cur.url.split('#')[0];
      (harness || expected404 ? cur.consoleHarness : cur.consoleErrors).push(m.text().slice(0, 200) + (loc ? ' @' + loc.slice(0, 120) : '')); });
    pg.on('pageerror', e => { if (cur) cur.pageErrors.push(String(e.message || e).slice(0, 200)); });
    for (const P of PAGES) {
      const url = P.url();
      cur = { combo: C.name, page: P.id, kind: P.kind, url, req: { allowed: 0, wikiApi: 0, wikiImg: 0 }, blocked: {}, sameOriginFailed: [], sameOriginBad: [], consoleErrors: [], consoleHarness: [], pageErrors: [] };
      let resp = null;
      try { resp = await pg.goto(url, { waitUntil: 'load', timeout: 60000 }); loads++; } catch (e) { cur.gotoError = String(e.message).slice(0, 200); loads++; }
      await sleep(P.kind === 'results-hotel' ? 4500 : 3500);
      cur.status = resp ? resp.status() : null;
      cur.check = await pg.evaluate((kind) => {
        const vis = el => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
        const txt = el => el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : null;
        const imgs = [...document.images];
        const o = { lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title.slice(0, 90),
          h1: txt(document.querySelector('h1')), bodyLen: document.body ? document.body.innerText.length : 0,
          brokenImgs: imgs.filter(i => i.complete && i.currentSrc && i.naturalWidth === 0).map(i => i.currentSrc.slice(0, 100)),
          wikiImgsLoaded: imgs.filter(i => /wikimedia\.org/.test(i.currentSrc) && i.naturalWidth > 0).length,
          hScroll: document.documentElement.scrollWidth > innerWidth + 1, csp: window.__csp || [] };
        if (kind === 'home-search') { o.hash = location.hash; o.sformVisible = vis(document.getElementById('sform')); o.destVisible = vis(document.getElementById('dest')); o.goVisible = vis(document.getElementById('go')); }
        if (kind === 'home-business') { o.hash = location.hash; o.businessVisible = vis(document.getElementById('business')); o.bzTextVisible = vis(document.getElementById('bzText')); o.bzH = txt(document.getElementById('bzH')); }
        if (kind.startsWith('results')) {
          o.resultsTitle = txt(document.getElementById('title'));
          o.bookingCards = [...document.querySelectorAll('#cards a')].map(a => { try { return new URL(a.href).hostname; } catch (e) { return '?'; } });
          o.hotelCards = document.querySelectorAll('#hl .hc').length;
          o.url = location.pathname + location.search.replace(/[&?]nzv=[0-9-]+/, '');
          const sh = document.getElementById('sh'); o.sheetOpen = !!sh && !sh.hidden;
          if (o.sheetOpen) { o.sheetTitle = txt(sh.querySelector('h2,h3,b')); o.sheetLinks = [...sh.querySelectorAll('a.sha')].map(a => { try { return new URL(a.href).hostname; } catch (e) { return '?'; } }); }
          let hist = []; try { hist = JSON.parse(localStorage.getItem('nuzul_hist') || '[]'); } catch (e) {}
          o.myTrips = Array.isArray(hist) ? hist.map(x => (x && x.n || '') + (x && x.go ? ' [booked]' : '')) : ['(not an array)'];
          o.disclosureInSheet = o.sheetOpen ? /عمولة|commission/.test(sh.textContent) : null;
        }
        if (kind === 'guide') { o.gT = txt(document.getElementById('gT')); o.mainLinks = document.querySelectorAll('main a').length; o.linkHosts = [...new Set([...document.querySelectorAll('main a')].map(a => { try { return new URL(a.href).hostname; } catch (e) { return '?'; } }))].slice(0, 12); }
        if (kind === 'privacy') { o.mentionsGitHub = (document.body.innerText.match(/GitHub/g) || []).length; o.mentions300 = /300/.test(document.body.innerText); }
        if (kind === '404') { o.homeLinks = [...document.querySelectorAll('a[href="/"]')].length; }
        return o;
      }, P.kind);
      const shot = path.join(OUT, 'shots', C.name + '_' + P.id + '.jpg');
      await pg.screenshot({ path: shot, type: 'jpeg', quality: 60 });
      cur.shot = path.relative(path.dirname(OUT), shot);
      results.push(cur);
      process.stdout.write('.');
    }
    await cx.close();
  }
  await b.close();
  const summary = { when: new Date().toISOString(), chrome: version, ua, proxy: PROXY, loads, blockedAll, wikiReq, allowHosts: [...ALLOW] };
  fs.writeFileSync(path.join(OUT, 'smoke_results.json'), JSON.stringify({ summary, results }, null, 1));
  console.log('\n' + JSON.stringify(summary));
})().catch(e => { console.error('SMOKE SCRIPT ERROR', e); process.exit(2); });
