// NUZUL v2 · Stage 1 review fixes (R5, 16 Dec 2026): computed contrast, the logo lockup, narrow list rows and focus over the photo.
// 1) Static (S3): a literal state colour (#B3261E, #FFB4AB, #0E6B47, #7FE0B0) appears only in tokens.css, so no state colour is used
//    as decoration (owner decision 7). One allowed use: polish-r.css draws the booking-site feature tick (✔, a confirmation mark) in the
//    success colour inside a data: URI, where a CSS variable cannot reach.
// 2) Logo lockup (B2): on index, results, guide, privacy and 404, in Arabic and English, light and dark, the computed lockup equals main's
//    (mark size, padding and white disc; the wordmark in Tajawal 800 22px, white; the small NUZUL line). The SVG bytes are checked in tokens.js.
// 3) Computed contrast (B1 and anything like it): in 27 states × Arabic/English × light/dark, every visible text (button labels included)
//    reaches 4.5:1, or 3:1 when large, against its effective background, worked out from the computed colours of the element and its
//    ancestors (transparent layers blended, solid gradients included); every visible icon-only button's icon reaches 3:1.
//    The states include saved favourites and trips, the «pick up where you left off» rows with one opened to show its delete button,
//    the dialogs and the section pages. Text drawn straight on a photo is measured by pixels in tests/signature.js and skipped here;
//    disabled controls are skipped (WCAG exempts them).
// 4) Narrow phones (S1): favourites and trips cards stay inside a 320 and a 360 px screen, the hotel name is not cut, targets stay 44px.
// 5) Focus over the photo (S6): in light mode the folded-section button gets the gold focus ring. v2 Stage 3: the results page is a solid page
//    (no photo behind the area tabs), so its area tabs get the standard ring (navy in light, gold in dark) at 3:1 or more against the page.
// Usage: PUPPETEER=<puppeteer-core> CHROME=<chrome> BASE=http://127.0.0.1:8765 node tests/contrast.js     (--static: part 1 only)
// Every request outside the local server is aborted, so nothing reaches partners, Wikipedia or analytics.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const B = process.env.BASE || 'http://localhost:8765';
const STATIC_ONLY = process.argv.includes('--static');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = []; const ok = (n, c, x) => out.push((c ? 'PASS ' : 'FAIL ') + n + (!c && x ? ' :: ' + String(x).slice(0, 500) : ''));
const J = JSON.stringify;
const report = () => { console.log(out.join('\n')); console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length); if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1; };

// ------------------------------------------------------------ 1) state colours only in tokens.css (no browser)
{
  let files;
  try { files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n'); }
  catch (e) { files = []; const walk = d => { for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = d ? d + '/' + f.name : f.name; if (f.isDirectory()) { if (!/^(\.git|node_modules)$/.test(f.name)) walk(p); } else files.push(p); } }; walk(''); }
  const pub = files.filter(f => /\.(html|css|js|json|webmanifest|svg)$/.test(f) && !/^(tests|studio|DESIGN|\.github)\//.test(f) && f !== 'tokens.css');
  const STATE = /#(B3261E|FFB4AB|0E6B47|7FE0B0)\b|%23(B3261E|FFB4AB|0E6B47|7FE0B0)\b/gi;
  const ALLOW = [['polish-r.css', /^\.pc li::before\{[^}]*url\("data:image\/svg\+xml,[^"]*stroke='%230E6B47'/]];   // the ✔ feature tick, in a data: URI
  const bad = [];
  for (const f of pub) {
    let s; try { s = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { continue; }
    s.split('\n').forEach((line, i) => { if (!STATE.test(line)) return; STATE.lastIndex = 0;
      if (ALLOW.some(([af, re]) => af === f && re.test(line.trim()))) return; bad.push(f + ':' + (i + 1) + ' ' + line.trim().slice(0, 90)); });
    STATE.lastIndex = 0;
  }
  ok('state colours (error #B3261E/#FFB4AB, success #0E6B47/#7FE0B0) are written only in tokens.css (' + pub.length + ' published files): never as decoration, such as the destination photo placeholders (S3)', bad.length === 0, bad.slice(0, 5).join(' | '));
}
if (STATIC_ONLY) { report(); return; }

// ------------------------------------------------------------ in Chrome
const puppeteer = require(process.env.PUPPETEER || 'puppeteer-core');
const DUBAI = '/results.html?d=Dubai&n=%D8%AF%D8%A8%D9%8A&ci=2027-03-01&co=2027-03-04&a=2&r=1';
const MAKKAH = '/results.html?d=Makkah&ci=2027-03-01&co=2027-03-04&a=2&r=1';
const GUIDE = '/guide.html#h=Palace%20Downtown&ha=%D8%A8%D8%A7%D9%84%D8%A7%D8%B3%20%D8%AF%D8%A7%D9%88%D9%86%20%D8%AA%D8%A7%D9%88%D9%86&c=Dubai&cr=%D8%AF%D8%A8%D9%8A&ci=2030-01-10&co=2030-01-13&ad=2&rm=1';
const HIST = [{ id: 'dubai|palace downtown|2030-01-10', city: 'dubai', d: 'Dubai', cityAr: 'دبي', n: 'Palace Downtown', ar: 'بالاس داون تاون', ci: '2030-01-10', co: '2030-01-13', a: 2, r: 1, ts: 2, go: true, site: 'Booking.com' },
  { id: 'makkah|swissotel makkah|2030-02-05', city: 'makkah', d: 'Makkah', cityAr: 'مكة المكرمة', n: 'Swissotel Makkah', ar: 'سويس أوتيل مكة', ci: '2030-02-05', co: '2030-02-08', a: 2, r: 1, ts: 1, go: false }];
const FAVS = [{ id: 'dubai|palace downtown', city: 'dubai', d: 'Dubai', cityAr: 'دبي', n: 'Palace Downtown', ar: 'بالاس داون تاون', ts: 2 },
  { id: 'makkah|swissotel makkah', city: 'makkah', d: 'Makkah', cityAr: 'مكة المكرمة', n: 'Swissotel Makkah', ar: 'سويس أوتيل مكة', ts: 1 }];
const LAST = { d: 'Dubai', n: 'دبي', name: 'دبي', ci: '2030-01-10', co: '2030-01-13', a: 2, r: 1, k: '', ts: 1 };

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = async o => {
    const cx = await b.createBrowserContext(); const pg = await cx.newPage(); pg._e = [];
    pg.on('pageerror', e => pg._e.push(e.message));
    await pg.setRequestInterception(true); pg.on('request', r => (r.url().startsWith(B) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    const w = (o.vp || [390, 844])[0], h = (o.vp || [390, 844])[1];
    await pg.setViewport({ width: w, height: h, isMobile: w < 900, hasTouch: w < 900 });
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: o.theme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pg.evaluateOnNewDocument((l, t, H, F, L, seed) => { try { localStorage.setItem('nuzul_a2hs_off', '1'); localStorage.setItem('nuzul_lang', l); localStorage.setItem('nuzul_theme', t);
      if (seed) { localStorage.setItem('nuzul_history', JSON.stringify(H)); localStorage.setItem('nuzul_favs', JSON.stringify(F)); localStorage.setItem('nuzul_last', JSON.stringify(L)); } } catch (e) {} },
      o.lang, o.theme, HIST, FAVS, LAST, o.seed !== false);
    return pg;
  };
  const go = async (pg, u) => { await pg.goto(B + u, { waitUntil: 'load', timeout: 60000 }); try { await pg.evaluate(() => document.fonts.ready); } catch (e) {} await sleep(700); };
  const act = async (pg, step) => {
    if (step.click) { await pg.waitForSelector(step.click, { timeout: 8000 }); await pg.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); e.click(); }, step.click); }
    if (step.focus) { await pg.waitForSelector(step.focus, { timeout: 8000 }); await pg.evaluate(s => document.querySelector(s).focus(), step.focus); }
    if (step.range) await pg.evaluate(() => { const d = [...document.querySelectorAll('.sgx-panel .sgx-d:not([disabled])')]; d[3].click(); d[6].click(); });
    await sleep(step.ms || 650);
  };

  // ---------------- 2) the logo lockup (B2): as on main, page by page
  {
    const MARK = { '/': [34, 5, 'rgb(255, 255, 255)', '50%'], [DUBAI]: [34, 5, 'rgb(255, 255, 255)', '50%'], '/guide.html': [32, 0, 'rgba(0, 0, 0, 0)', '0px'], '/privacy.html': [30, 0, 'rgba(0, 0, 0, 0)', '0px'], '/404.html': [30, 0, 'rgba(0, 0, 0, 0)', '0px'] };
    for (const u of Object.keys(MARK)) for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) {
      const pg = await page({ lang, theme, seed: false });
      try {
        await go(pg, u);
        const r = await pg.evaluate(() => {
          const a = document.querySelector('header .logo') || document.querySelector('header .bar > a'), svg = a && a.querySelector('svg'), brand = a && (a.querySelector('[data-i=brand]') || a), small = a && a.querySelector('small');
          const c = e => e ? getComputedStyle(e) : null, s = c(svg), t = c(brand), m = c(small);
          return { mark: s ? [parseFloat(s.width), parseFloat(s.paddingTop), s.backgroundColor, s.borderTopLeftRadius] : null,
            word: t ? [t.fontFamily, t.fontWeight, t.fontSize, t.color, t.textShadow, t.opacity] : null,
            small: m ? [m.fontFamily, m.fontWeight, m.fontSize, m.letterSpacing, m.color, m.borderInlineStartColor, m.paddingInlineStart, m.display] : null,
            theme: document.documentElement.getAttribute('data-theme') || '', lang: document.documentElement.lang };
        });
        const wantWord = ['Tajawal, system-ui, sans-serif', '800', '22px', 'rgb(255, 255, 255)', 'none', '1'];
        const hasSmall = u === '/' || u === DUBAI;
        const wantSmall = !hasSmall ? null : lang === 'en' ? ['Tajawal, system-ui, sans-serif', '700', '14px', 'normal', 'rgba(255, 255, 255, 0.82)', 'rgba(255, 255, 255, 0.32)', '10px', 'block']
          : ['system-ui, -apple-system, "Segoe UI", sans-serif', '600', '11px', '3.08px', 'rgba(255, 255, 255, 0.82)', 'rgba(255, 255, 255, 0.32)', '10px', 'block'];
        ok('lockup ' + u.split('?')[0] + ' ' + lang + ' ' + theme + ' | the header lockup is exactly as on main: mark ' + MARK[u][0] + 'px, the wordmark in Tajawal 800 22px and white in both themes' + (hasSmall ? ', the small NUZUL line unchanged' : ''),
          J(r.mark) === J(MARK[u]) && J(r.word) === J(wantWord) && J(r.small) === J(wantSmall), J(r));
      } catch (e) { ok('lockup ' + u + ' ' + lang + ' ' + theme + ' | run', false, e.message); }
      await pg.browserContext().close();
    }
  }

  // ---------------- 3) computed contrast of every visible text and icon-only button
  const STATES = [
    ['home, returning visitor', '/', [], 'body'],
    ['home, destination suggestions open', '/', [{ focus: '#dest' }], 'body'],
    ['search sheet with saved searches and trips', '/#search', [], 'body'],
    ['search sheet, a saved trip opened to show its delete button', '/#search', [{ focus: '#nzkeep .hr .del' }], '#nzkeep'],
    ['search sheet, "type the city" error', '/#search', [{ click: '#go' }], 'body'],
    ['dates sheet with a range chosen', '/#search', [{ click: '#sgxHD' }, { range: 1 }], '.sgx-panel'],
    ['guests sheet with two children', '/#search', [{ click: '#sgxHG' }, { click: '.sgx-row[data-k="kids"] [data-s="1"]', ms: 200 }, { click: '.sgx-row[data-k="kids"] [data-s="1"]' }], '.sgx-panel'],
    ['favourites', '/', [{ click: '#sgxNav [data-n="fav"]' }], '#sgxView'],
    ['my trips', '/', [{ click: '#sgxNav [data-n="trips"]' }], '#sgxView'],
    ['More', '/#more', [], 'body'], ['business, request open', '/#business', [], 'body'], ['deals', '/#deals', [], 'body'], ['luxury', '/#luxury', [], 'body'],
    ['stay types', '/#types', [], 'body'], ['destinations', '/#destinations', [], 'body'], ['services, one open', '/#extras', [{ click: '#exGrid .xt' }], 'body'], ['how it works', '/#how', [], 'body'],
    ['results', DUBAI, [], 'body'], ['results, edit search open', DUBAI, [{ click: '#editBtn' }], 'body'], ['results, Makkah', MAKKAH, [], 'body'],
    ['hotel sheet', DUBAI, [{ click: '.hc + .hc' }], '#sh'], ['hotel sheet, around-the-hotel list open', DUBAI, [{ click: '.hc + .hc' }, { click: '#pmh' }], '#sh'],
    ['results, dates sheet from edit search', DUBAI, [{ click: '#editBtn' }, { click: '#sgxRD' }], '.sgx-panel'],
    ['trip guide', GUIDE, [], 'body'], ['privacy', '/privacy.html', [], 'body'], ['404', '/404.html', [], 'body'],
    ['home on a computer', '/', [], 'body', [1366, 900]]
  ];
  for (const theme of ['light', 'dark']) for (const lang of ['ar', 'en']) {
    const pg = await page({ lang, theme });
    for (const [name, u, steps, root, vp] of STATES) {
      const tag = 'contrast ' + theme + ' ' + lang + ' | ' + name;
      try {
        if (vp) await pg.setViewport({ width: vp[0], height: vp[1], isMobile: false, hasTouch: false });
        pg._e.length = 0; await go(pg, u);
        for (const s of steps) await act(pg, s);
        const r = await pg.evaluate(scan, root);
        ok(tag + ' | every visible text is 4.5:1 (3:1 large) and every icon-only button 3:1 against its effective background (' + r.n + ' texts, ' + r.icons + ' icons checked)', r.n >= 3 && r.bad.length === 0, r.bad.slice(0, 5).join(' ; '));
        if (pg._e.length) ok(tag + ' | no page errors', false, pg._e.slice(0, 2).join(' | '));
        if (vp) await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      } catch (e) { ok(tag + ' | run', false, e.message.slice(0, 200)); }
    }
    // B1: the delete button of a saved trip keeps a readable fill and a visible focus ring in both themes
    try {
      await go(pg, '/#search'); await act(pg, { focus: '#nzkeep .hr .del' });
      const d = await pg.evaluate(() => { const e = document.querySelector('#nzkeep .hr .del'), c = getComputedStyle(e), row = e.closest('.hr');
        const p = s => s.match(/[\d.]+/g).slice(0, 3).map(Number), L = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, lum = a => 0.2126 * L(a[0]) + 0.7152 * L(a[1]) + 0.0722 * L(a[2]);
        const cr = (a, b) => { const x = lum(p(a)), y = lum(p(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        return { open: row.classList.contains('open'), op: c.opacity, bg: c.backgroundColor, fg: c.color, text: cr(c.color, c.backgroundColor), fv: e.matches(':focus-visible'), ring: c.outlineColor, ringStyle: c.outlineStyle, ringOnFill: cr(c.outlineColor, c.backgroundColor) }; });
      ok('delete ' + theme + ' ' + lang + ' | a saved trip opened by focus shows its delete button: the error fill #B3261E with white text (6.5:1) in both themes, and a focus ring of 3:1 or more on that fill (B1)',
        d.open && d.op === '1' && d.bg === 'rgb(179, 38, 30)' && d.fg === 'rgb(255, 255, 255)' && d.text >= 4.5 && d.fv && d.ringStyle === 'solid' && d.ringOnFill >= 3, J(d));
    } catch (e) { ok('delete ' + theme + ' ' + lang + ' | run', false, e.message.slice(0, 200)); }
    await pg.browserContext().close();
  }

  // ---------------- 4) narrow phones (S1): favourites and trips rows at 320 and 360 px
  for (const w of [320, 360]) for (const lang of ['ar', 'en']) for (const view of ['fav', 'trips']) {
    const pg = await page({ lang, theme: 'light', vp: [w, 700] });
    try {
      await go(pg, '/'); await act(pg, { click: '#sgxNav [data-n="' + view + '"]', ms: 900 });
      const r = await pg.evaluate(() => [...document.querySelectorAll('#sgxView .sgx-vc')].filter(c => c.getClientRects().length).map(c => {
        const q = c.getBoundingClientRect(), b = c.querySelector('b'), hit = [...c.querySelectorAll('a,button')].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect());
        return { name: b.textContent.trim(), card: [Math.round(q.left), Math.round(q.right)], cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1, nameW: Math.round(b.getBoundingClientRect().width),
          inside: q.left >= -0.5 && q.right <= innerWidth + 0.5 && hit.every(x => x.left >= -0.5 && x.right <= innerWidth + 0.5), targets: hit.every(x => x.height >= 43.5 && x.width >= 43.5) }; }));
      ok('narrow ' + w + ' ' + lang + ' | ' + (view === 'fav' ? 'favourites' : 'my trips') + ': every card and its buttons stay inside the screen, the hotel name is not cut, and the buttons stay 44px or larger (S1)',
        r.length === 2 && r.every(x => x.inside && !x.cut && x.targets), J(r));
    } catch (e) { ok('narrow ' + w + ' ' + lang + ' ' + view + ' | run', false, e.message.slice(0, 200)); }
    await pg.browserContext().close();
  }

  // ---------------- 5) focus over the photo (S6): the gold ring where controls sit straight on the photo
  for (const theme of ['light', 'dark']) for (const [name, u, sel] of [['business: the folded-section button', '/#business', '#business .nz-fold'], ['results: the area tabs', DUBAI, '#htabs .chip']]) {
    const pg = await page({ lang: 'ar', theme });
    try {
      await go(pg, u);
      await pg.keyboard.press('Tab'); await sleep(100);   // a keystroke first: focus from the keyboard (focus-visible)
      const r = await pg.evaluate(s => { const e = document.querySelector(s); if (!e) return { found: false }; e.scrollIntoView({ block: 'center' }); e.focus(); const c = getComputedStyle(e);
        return { found: true, fv: e.matches(':focus-visible'), colour: c.outlineColor, style: c.outlineStyle, width: parseFloat(c.outlineWidth), photo: getComputedStyle(document.documentElement).getPropertyValue('--nz-appbg').trim() }; }, sel);
      if (u === DUBAI) {
        // v2 Stage 3: solid page, so the standard ring; its contrast against the page colour behind the tabs is checked as well
        const pg2 = await pg.evaluate(() => getComputedStyle(document.body).backgroundColor);
        const L = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const k = (Math.max(L(r.colour), L(pg2)) + 0.05) / (Math.min(L(r.colour), L(pg2)) + 0.05);
        ok('focus on the solid results page ' + theme + ' | ' + name + ' get the standard focus ring (' + (theme === 'dark' ? 'gold' : 'navy') + '), 3:1 or more against the page (v2 S3: no photo behind them any more)', r.found && r.fv && r.colour === (theme === 'dark' ? 'rgb(241, 223, 180)' : 'rgb(11, 31, 58)') && r.style === 'solid' && r.width >= 2 && k >= 3, J(Object.assign(r, { page: pg2, ratio: +k.toFixed(2) })));
      } else
      ok('focus on the photo ' + theme + ' | ' + name + ' gets the gold focus ring (it was navy on the dark photo in light mode) (S6)', r.found && r.fv && r.colour === 'rgb(241, 223, 180)' && r.style === 'solid' && r.width >= 2, J(r));
    } catch (e) { ok('focus on the photo ' + theme + ' | ' + name + ' | run', false, e.message.slice(0, 200)); }
    await pg.browserContext().close();
  }

  await b.close();
  report();
})();

// Every visible text inside root: the lowest contrast against any colour that can be behind it (WCAG AA), and every visible icon-only
// button's icon at 3:1. Skips text over images (measured by pixels elsewhere), text with the photo halo, disabled controls, emoji,
// and see-through fixed layers over moving content. Adapted from readable() in tests/signature.js, plus the icon-only buttons.
function scan(rootSel) {
  const root = document.querySelector(rootSel) || document.body, SKIP = 'skip',
    PHOTO = getComputedStyle(document.documentElement).getPropertyValue('--nz-appbg').trim() === '1';
  const parse = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1]; };
  const stopsOf = s => (String(s).match(/rgba?\([^)]+\)/g) || []).map(parse);
  const blend = (t, b) => [t[0] * t[3] + b[0] * (1 - t[3]), t[1] * t[3] + b[1] * (1 - t[3]), t[2] * t[3] + b[2] * (1 - t[3]), 1];
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const memo = new Map();
  const behind = x => {
    if (!x || x.nodeType !== 1) return [[255, 255, 255, 1]];
    if (x === document.documentElement && PHOTO) return [[255, 255, 255, 1], [0, 0, 0, 1]];
    if (memo.has(x)) return memo.get(x);
    const s = getComputedStyle(x), c = parse(s.backgroundColor) || [0, 0, 0, 0];
    const layers = []; let d = 0, cur = '';
    for (const ch of s.backgroundImage === 'none' ? '' : s.backgroundImage) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { layers.push(cur.trim()); cur = ''; } else cur += ch; }
    if (cur.trim()) layers.push(cur.trim());
    let r;
    if (layers.some(L => /url\(/.test(L))) r = SKIP;
    else {
      const solid = L => !/radial|conic/.test(L) && stopsOf(L).length > 0 && stopsOf(L).every(g => g[3] >= 1);
      let base;
      if (c[3] >= 1 || layers.some(solid)) base = [c[3] >= 1 ? c : [0, 0, 0, 1]];
      else if (s.position === 'fixed') base = c[3] >= 0.8 ? [blend(c, [0, 0, 0, 1]), blend(c, [255, 255, 255, 1])] : SKIP;
      else { const below = behind(x.parentElement); base = below === SKIP ? SKIP : below.map(b => c[3] > 0 ? blend(c, b) : b); }
      if (base === SKIP) r = SKIP;
      else {
        for (const L of layers.slice().reverse()) {
          if (/radial/.test(L)) continue;
          const st = stopsOf(L).filter(g => g[3] > 0); if (!st.length) continue;
          if (solid(L)) base = st; else if (!/conic/.test(L) && stopsOf(L).every(g => g[3] > 0)) base = [].concat(...base.map(b => st.map(g => blend(g, b)))); else base = base.concat(...base.map(b => st.map(g => blend(g, b))));
          const seen = new Set(); base = base.filter(v => { const k = v.slice(0, 3).map(Math.round).join(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 32);
        }
        r = base;
      }
    }
    memo.set(x, r); return r;
  };
  const imgs = [...root.querySelectorAll('img,video,canvas'), ...[...root.querySelectorAll('*')].filter(x => !/^(SELECT|INPUT|TEXTAREA|BUTTON)$/.test(x.tagName) && /url\((?!"?data:image\/svg)/.test(getComputedStyle(x).backgroundImage))]
    .map(i => [i, i.getBoundingClientRect()]).filter(([i, q]) => q.width > 20 && q.height > 20);
  const over = (q, p) => Math.max(0, Math.min(q.right, p.right) - Math.max(q.left, p.left)) * Math.max(0, Math.min(q.bottom, p.bottom) - Math.max(q.top, p.top)) > 0.5 * q.width * q.height;
  const onPhoto = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const q = x.getBoundingClientRect(); if (q.width > 2 && imgs.some(([i, p]) => !x.contains(i) && over(q, p))) return true; const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] >= 1) return false; } return false; };
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '');
  const shown = e => { const rc = e.getBoundingClientRect(); if (rc.width <= 2 || rc.height <= 2) return 0; if (e.closest('[inert],[hidden],:disabled,[aria-disabled="true"]')) return 0;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\(50%\)/.test(cs.clipPath)) return 0;
    let op = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const s = getComputedStyle(x); op *= parseFloat(s.opacity); if (s.display === 'none' || s.visibility === 'hidden') return 0; } return op < 0.05 ? 0 : op; };
  const bad = []; let n = 0, icons = 0;
  for (const e of root.querySelectorAll('*')) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(e.tagName) || e.closest('svg')) continue;
    const text = [...e.childNodes].filter(t => t.nodeType === 3).map(t => t.textContent.trim()).join(' ').trim();
    if (!text || /^[\p{Extended_Pictographic}\p{Regional_Indicator}️‍\s]+$/u.test(text)) continue;
    const op = shown(e); if (!op) continue;
    const cs = getComputedStyle(e), tc = parse(cs.color);
    if (!tc || tc[3] === 0 || /rgba\(0, 0, 0, 0\)/.test(cs.webkitTextFillColor || '') || parseFloat(cs.fontSize) < 1 || onPhoto(e)) continue;
    if (/rgba\(7, 15, 31, 0\.95\)/.test(cs.textShadow)) continue;   // text on the photo itself, with its halo: measured by pixels in signature.js
    const bg = behind(e); if (bg === SKIP) continue;
    const size = parseFloat(cs.fontSize), weight = +cs.fontWeight || 400, need = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    let min = 99; for (const b of bg) { const t = blend([tc[0], tc[1], tc[2], tc[3] * op], b); min = Math.min(min, ratio(t, b)); }
    n++;
    if (min < need - 0.02) bad.push(name(e.parentElement) + ' > ' + name(e) + ' "' + text.slice(0, 24) + '" ' + min.toFixed(2) + '/' + need);
  }
  // icon-only buttons and links: no visible text of their own, an SVG drawn in a flat colour
  for (const e of root.querySelectorAll('button,a[href],[role="button"],summary')) {
    if (e.textContent.trim() && [...e.querySelectorAll('*')].concat(e).some(x => [...x.childNodes].some(t => t.nodeType === 3 && t.textContent.trim()) && shown(x))) continue;
    const svg = e.querySelector('svg'); if (!svg) continue;
    const op = shown(e); if (!op || onPhoto(e)) continue;
    const shape = svg.querySelector('path,circle,rect,line,polyline,polygon,ellipse') || svg, ss = getComputedStyle(shape);
    const paint = ss.stroke && ss.stroke !== 'none' ? ss.stroke : ss.fill; if (!paint || paint === 'none' || /url\(/.test(paint)) continue;
    const ic = parse(paint); if (!ic || ic[3] === 0) continue;
    const bg = behind(e); if (bg === SKIP) continue;
    let min = 99; for (const bb of bg) { const t = blend([ic[0], ic[1], ic[2], ic[3] * op * parseFloat(getComputedStyle(svg).opacity)], bb); min = Math.min(min, ratio(t, bb)); }
    icons++;
    if (min < 2.98) bad.push('icon ' + name(e) + ' ' + (e.getAttribute('aria-label') || '').slice(0, 20) + ' ' + min.toFixed(2) + '/3');
  }
  return { n, icons, bad };
}
