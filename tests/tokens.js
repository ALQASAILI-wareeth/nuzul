// NUZUL v2 design system (Stage 1, 16 Dec 2026): the tokens, and that the site uses only them.
// Usage: PUPPETEER=<path to puppeteer-core> CHROME=<chrome binary> BASE=http://localhost:8765 node tests/tokens.js
//        node tests/tokens.js --static      (only the checks that need no browser)
// Part 1, no browser: tokens.css is what studio/tokens/tokens.json builds; the palette is the owner's 21 values plus the decided state
// colours and gradient stops; every text/background role pair reaches 4.5:1 and every boundary/focus/indicator pair 3:1; every colour
// literal in the published CSS, HTML and scripts is from that list (the logo mark is fixed and checked byte for byte); stylesheets use
// token variables, not raw colours; tokens.css is the first stylesheet of every page; no font size under the floors, weights 400/500/700
// only, no endless animation and no duration over 500 ms.
// Part 2, in Chrome against the local server (every other request is aborted): the computed colours of every visible element come from
// the list; Arabic text is 14px or more (bottom-bar labels 13px), English 13px or more, form fields 16px or more; chips, tabs and header
// buttons are 44px, footer links 24px, buttons 48/56px on the 12px radius; the dark-mode focus ring and the active indicator are gold;
// the home shine plays once; Playfair is not downloaded on the Arabic home; Western digits; the empty-filter note sits on a solid card;
// the dark-mode business buttons are a filled primary and an outlined secondary.
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const TK = require(path.join(ROOT, 'studio', 'tokens', 'build-tokens.js'));
const STATIC_ONLY = process.argv.includes('--static');
const B = process.env.BASE || 'http://localhost:8765';
let pass = 0; const fails = [];
const ok = (name, cond, extra) => { if (cond) pass++; else fails.push(name + (extra ? ' :: ' + String(extra).slice(0, 600) : '')); };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// ---------------------------------------------------------------- part 1: static
const T = TK.load();
const OWNER = ['#0B1F3A', '#1D4B73', '#B8914A', '#E9DCC0', '#E9D3A1', '#F1DFB4', '#0FB5C3', '#0B7480', '#5FD6E0', '#7A5B22', '#E2C48A',
  '#FFFFFF', '#F8F5EF', '#101826', '#4F5866', '#E8E2D6', '#070F1F', '#0B1222', '#0F1A2E', '#EEF1F6', '#AEB8C7'];
const STATE = ['#B3261E', '#FFB4AB', '#0E6B47', '#7FE0B0'];
const GRAD = ['#D6B172', '#B48A45'];
const ALLOWED = new Set([...OWNER, ...STATE, ...GRAD]);
const vals = o => Object.entries(o).filter(([k]) => !k.startsWith('$')).map(([, v]) => String(v).toUpperCase());
ok('palette: tokens.json holds exactly the owner\'s 21 colours', JSON.stringify(vals(T.color.palette).sort()) === JSON.stringify([...OWNER].sort()), vals(T.color.palette).join(' '));
ok('palette: the decided state colours (error #B3261E / #FFB4AB, success #0E6B47 / #7FE0B0) and the two kept gradient stops, nothing else',
  JSON.stringify(vals(T.color.state).sort()) === JSON.stringify([...STATE].sort()) && JSON.stringify(vals(T.color.gradient).sort()) === JSON.stringify([...GRAD].sort()));
ok('tokens.css is exactly what studio/tokens/build-tokens.js builds from tokens.json (run it after editing the source)', read('tokens.css') === TK.buildCss(T));
{ const L = Object.keys(T.color.light).filter(k => !k.startsWith('$')), D = Object.keys(T.color.dark).filter(k => !k.startsWith('$'));
  ok('roles: light and dark define the same ' + L.length + ' roles', L.length > 30 && JSON.stringify([...L].sort()) === JSON.stringify([...D].sort()), L.filter(k => !D.includes(k)).concat(D.filter(k => !L.includes(k))).join(' '));
  const bad = [];
  for (const m of ['light', 'dark']) for (const k of L) { try { const v = TK.lookup(T, m + '.' + k); if (!ALLOWED.has(String(v).toUpperCase())) bad.push(m + '.' + k + '=' + v); } catch (e) { bad.push(e.message); } }
  for (const [c, def] of Object.entries(T.component)) for (const m of ['light', 'dark']) if (def[m]) for (const [p, v] of Object.entries(def[m])) {
    try { const r = TK.lookup(T, c + '.' + m + '.' + p), col = TK.parseColour(r), hex = '#' + col.rgb.map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
      if (!ALLOWED.has(hex)) bad.push(c + '.' + m + '.' + p + '=' + r); } catch (e) { bad.push(c + '.' + m + '.' + p + ': ' + e.message); } }
  ok('roles and component colours: every one resolves to an allowed colour (alpha versions of a palette colour count as the palette)', !bad.length, bad.slice(0, 8).join(' | '));
}
for (const [kind, min] of [['text', 4.5], ['nonText', 3]]) {
  const low = []; let worst = 99;
  for (const [f, b, use] of T.contrast[kind]) { const r = TK.contrast(TK.lookup(T, f), TK.lookup(T, b)); worst = Math.min(worst, r); if (r < min) low.push(`${f} on ${b} (${use}) ${r.toFixed(2)}:1`); }
  ok(`contrast: all ${T.contrast[kind].length} ${kind === 'text' ? 'text/background role pairs reach 4.5:1' : 'boundary, focus-ring and indicator pairs reach 3:1'} (lowest ${worst.toFixed(2)}:1)`, !low.length, low.join(' | '));
}
{ // every text role of each theme is checked on at least the page and the card
  const miss = [];
  for (const m of ['light', 'dark']) for (const role of ['text', 'text-secondary', 'text-heading', 'text-link', 'text-accent-gold', 'error', 'success'])
    for (const bg of ['bg', 'surface']) if (!T.contrast.text.some(([f, b]) => f === m + '.' + role && b === m + '.' + bg)) miss.push(m + '.' + role + ' on ' + bg);
  ok('contrast: every text role is checked on the page colour and on the card, in both themes', !miss.length, miss.join(' | '));
}

// The published files: root *.html, *.css, *.js and the manifest (tests/, studio/ and DESIGN are not published).
const PUB = fs.readdirSync(ROOT).filter(f => /\.(html|css|js|webmanifest)$/.test(f) && f !== 'tokens.css');
const LOGO = '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="3" y="13" width="26" height="17" rx="3.2" fill="#0062A8"/><path d="M16 2.5 1.5 14.5h29L16 2.5Z" fill="#00C2D1"/><rect x="12.8" y="19.5" width="6.4" height="10.5" rx="1.6" fill="#FFB238"/></svg>';
const PAGES = ['index.html', 'results.html', 'guide.html', 'privacy.html', '404.html'];
ok('brand: the logo mark in the header of all 5 pages is byte-for-byte the original (fixed brand, exempt from the palette check)', PAGES.every(p => read(p).includes(LOGO)), PAGES.filter(p => !read(p).includes(LOGO)).join(' '));
const stripCssComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const hexOf = h => { h = h.replace(/^(#|%23)/, '').toUpperCase(); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return '#' + h.slice(0, 6); };
const NAMED = /(?<![\w#.-])(black|silver|gray|grey|red|maroon|purple|fuchsia|green|lime|olive|yellow|navy|blue|teal|aqua|orange|pink|gold|brown|tan|beige|ivory|khaki|coral|salmon|crimson|indigo|violet|cyan|magenta|whitesmoke|gainsboro|lightgray|darkgray|dimgray)(?![\w-])/gi;
{ const bad = [];
  for (const f of PUB) {
    let s = read(f);
    for (const p of PAGES) s = s.split(LOGO).join('');
    if (/\.css$/.test(f)) s = stripCssComments(s);
    const re = /(?<![\w&#-])#([0-9A-Fa-f]{8}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})(?![\w-])|%23([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})(?![0-9A-Za-z])|rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)|hsla?\(\s*\d/g;
    let m;
    while ((m = re.exec(s))) {
      let hex = null;
      if (m[1] || m[2]) hex = hexOf(m[1] || m[2]);
      else if (m[3]) hex = '#' + [m[3], m[4], m[5]].map(x => (+x).toString(16).padStart(2, '0')).join('').toUpperCase();
      if (!hex || !ALLOWED.has(hex)) bad.push(f + ': ' + s.slice(Math.max(0, m.index - 40), m.index + 24).replace(/\s+/g, ' '));
    }
  }
  ok('colours: every colour literal in the published CSS, HTML and scripts is a palette colour, a decided state colour or a kept gradient stop (' + PUB.length + ' files)', !bad.length, bad.slice(0, 10).join(' | '));
}
// CSS sources: the stylesheets, the pages' <style> blocks and the CSS that scripts build
const cssSources = () => {
  const out = [];
  for (const f of PUB) {
    const s = read(f);
    if (/\.css$/.test(f)) out.push([f, stripCssComments(s)]);
    else if (/\.html$/.test(f)) { let i = 0; for (const m of s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) out.push([f + ' <style> #' + (++i), stripCssComments(m[1])]); }
    else if (/\.js$/.test(f)) { const css = [...s.matchAll(/'([^'\n]*\{[^'\n]*\}[^'\n]*)'/g)].map(m => m[1]).filter(x => /[a-z-]+\s*:/.test(x)).join('\n'); if (css) out.push([f + ' (built CSS)', css]); }
  }
  return out;
};
// the header logo lockup (its own font, weight and size are fixed): .logo on the main pages and guide, header .bar a on privacy and 404
const LOGO_SEL = /\.logo\b|(^|[\s,])\.bar a(?![\w-])/;
const rules = css => { const out = []; for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push([m[1].trim(), m[2]]); return out; };
{ const bad = [];
  for (const [f, css] of cssSources()) {
    if (/\(built CSS\)/.test(f)) continue;
    const noUrl = css.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, 'url()');
    for (const m of noUrl.matchAll(/(?<![\w&#-])#[0-9A-Fa-f]{3,8}(?![\w-])|rgba?\(\s*\d[^)]*\)/g)) bad.push(f + ': ' + m[0]);
    for (const m of noUrl.matchAll(NAMED)) { const ctx = noUrl.slice(Math.max(0, m.index - 30), m.index + 10); if (/:[^;{}]*$/.test(noUrl.slice(Math.max(0, m.index - 60), m.index)) && !/font-family|content|animation|counter|grid-area/.test(ctx)) bad.push(f + ': named colour ' + m[0] + ' in ' + ctx.replace(/\s+/g, ' ')); }
  }
  ok('consolidation: stylesheets and <style> blocks use token variables only, no raw colour (data-URI icons excepted, where variables cannot work)', !bad.length, bad.slice(0, 10).join(' | '));
}
{ const bad = [];
  for (const [f, css] of cssSources()) for (const m of css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)) if (!/^--nz-/.test(m[1]) && !['--hero-img', '--dc'].includes(m[1])) bad.push(f + ': ' + m[1]);
  ok('consolidation: no other palette copy is defined (custom properties are --nz-* tokens, plus --hero-img and --dc set by scripts)', !bad.length, [...new Set(bad)].slice(0, 12).join(' | '));
}
for (const p of PAGES) {
  const h = read(p).split('</head>')[0];
  const first = h.match(/<link[^>]+rel="stylesheet"[^>]*>|<style[^>]*>/);
  ok('order: ' + p + ' loads tokens.css first, before every other stylesheet and <style> block', !!first && /href="\/tokens\.css\?v=\w+"/.test(first[0]), first && first[0].slice(0, 90));
}
{ // font sizes: literal px only for icons and the logo; 13px (label-s) only on the bottom bar; no literal under 14px outside the logo
  const bad = [], s13 = [];
  for (const [f, css] of cssSources()) for (const [sel, body] of rules(css)) {
    if (/@font-face/.test(sel)) continue;
    const logo = LOGO_SEL.test(sel);
    for (const m of body.matchAll(/font-size\s*:\s*([^;}]+)/g)) {
      const v = m[1].trim(), px = v.match(/^([\d.]+)px$/);
      if (px && +px[1] < 14 && +px[1] !== 0 && !logo) bad.push(f + ': ' + sel.slice(-60) + ' {font-size:' + v + '}');
      if (/^[\d.]+(em|rem|%)$/.test(v) && !logo) bad.push(f + ': ' + sel.slice(-60) + ' {font-size:' + v + '} (relative size: use a role)');
    }
    for (const m of body.matchAll(/font\s*:\s*(\d{3})\s+([\d.]+)px/g)) if (+m[2] < 14 && !logo) bad.push(f + ': ' + sel.slice(-60) + ' {font:' + m[0] + '}');
    if (/var\(--nz-(fs|type)-label-s\)/.test(body) && !/sgx-bnav/.test(sel)) s13.push(f + ': ' + sel.slice(-60));
  }
  ok('type: no font size under 14px in any stylesheet or script-built CSS (the header logo lockup keeps its own size)', !bad.length, bad.slice(0, 10).join(' | '));
  ok('type: the 13px role (label-s) is used only by the bottom-bar labels', !s13.length, s13.join(' | '));
}
{ const bad = [];
  for (const [f, css] of cssSources()) for (const [sel, body] of rules(css)) {
    if (/@font-face/.test(sel) || LOGO_SEL.test(sel)) continue;
    for (const m of body.matchAll(/font-weight\s*:\s*(\d+)|font\s*:\s*(\d{3})\s/g)) { const w = m[1] || m[2]; if (!['400', '500', '700'].includes(w)) bad.push(f + ': ' + sel.slice(-50) + ' ' + w); }
  }
  ok('type: interface weights are 400, 500 and 700 only (800 and 600 stay only in the logo lockup)', !bad.length, bad.slice(0, 10).join(' | '));
}
{ const bad = [], slow = [];
  for (const [f, css] of cssSources()) for (const [sel, body] of rules(css)) {
    if (/\binfinite\b/.test(body)) bad.push(f + ': ' + sel.slice(-60));
    for (const m of body.matchAll(/(?:transition|animation)(?:-duration)?\s*:\s*([^;}]+)/g)) {
      const decl = m[1];
      if (/animation-timeline|nzpan|nzBqShow/.test(body)) continue;
      // the first time value of each comma-separated item is its duration
      for (const item of decl.split(/,(?![^(]*\))/)) { if (/var\(--nz-dur-/.test(item)) continue; const t = item.match(/(?<![\w.-])(\d*\.?\d+)(m?s)\b/); if (t) { const ms = t[2] === 's' ? +t[1] * 1000 : +t[1]; if (ms > 500) slow.push(f + ': ' + sel.slice(-50) + ' ' + item.trim()); } }
    }
  }
  ok('motion: no endless animation anywhere (the home shine plays once; D4 F15)', !bad.length, bad.join(' | '));
  ok('motion: no animation or transition longer than 500ms (motion tokens: 100-500ms)', !slow.length, slow.slice(0, 10).join(' | '));
}

// ---------------------------------------------------------------- part 2: in Chrome
const report = () => { fails.forEach(f => console.log('FAIL', f)); console.log('total', pass + fails.length, 'pass', pass); if (fails.length) process.exitCode = 1; };
if (STATIC_ONLY) { report(); return; }
const puppeteer = require(process.env.PUPPETEER || 'puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DUBAI = '/results.html?d=Dubai&ci=2027-03-01&co=2027-03-04&a=2&r=1';
const MAKKAH = '/results.html?d=Makkah&ci=2027-03-01&co=2027-03-04&a=2&r=1';
const ALLOWED_RGB = [...ALLOWED].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(','));

// Runs inside the page: every visible element's computed colours (base RGB must be allowed), text sizes and form-field sizes.
const SCAN = (allowed) => {
  const ok = new Set(allowed), bad = [], small = [], fields = [];
  const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0 && !e.closest('[hidden],[aria-hidden="true"] svg'); };
  const cols = v => (String(v).match(/rgba?\([^)]*\)/g) || []).map(x => { const n = x.match(/[\d.]+/g).map(Number); return { rgb: n.slice(0, 3).join(','), a: n.length > 3 ? n[3] : 1 }; });
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  for (const e of document.querySelectorAll('body *')) {
    if (/^(SCRIPT|STYLE|IMG|VIDEO|PICTURE|SOURCE|BR|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) continue;
    if (e.closest('.logo, header .bar > a:first-child, .bar > a[href="/"]') && e.closest('svg')) continue; // the fixed logo mark
    if (!vis(e)) continue;
    const c = getComputedStyle(e), list = [['color', c.color], ['background-color', c.backgroundColor], ['box-shadow', c.boxShadow], ['text-shadow', c.textShadow]];
    for (const s of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(c['border' + s + 'Width']) > 0 && c['border' + s + 'Style'] !== 'none') list.push(['border-' + s.toLowerCase(), c['border' + s + 'Color']]);
    if (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) list.push(['outline', c.outlineColor]);
    if (c.textDecorationLine !== 'none') list.push(['text-decoration', c.textDecorationColor]);
    if (e instanceof SVGElement) { list.push(['fill', c.fill]); list.push(['stroke', c.stroke]); }
    for (const [prop, v] of list) for (const x of cols(v)) if (x.a > 0 && !ok.has(x.rgb)) bad.push(name(e) + ' ' + prop + ' rgb(' + x.rgb + ')');
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/^(checkbox|radio|range|hidden|button|submit)$/.test(e.type) && parseFloat(c.fontSize) < 16) fields.push(name(e) + ' ' + c.fontSize);
  }
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.nodeValue.trim(); if (!t || !/[\p{L}\p{N}]/u.test(t)) continue;
    const e = n.parentElement; if (!e || !vis(e) || e.closest('.logo, header .bar > a:first-child, .bar > a[href="/"]')) continue;
    const r = document.createRange(); r.selectNodeContents(n); const box = r.getBoundingClientRect(); if (!box.width || !box.height) continue;
    const fsz = parseFloat(getComputedStyle(e).fontSize), ar = /[؀-ۿ]/.test(t), bar = !!e.closest('.sgx-bnav');
    const min = bar ? 13 : ar ? 14 : 13;
    if (fsz + 0.01 < min) small.push((ar ? 'AR ' : 'EN ') + fsz + 'px <' + min + ' ' + name(e) + ' "' + t.slice(0, 30) + '"');
  }
  return { bad: [...new Set(bad)], small: [...new Set(small)], fields: [...new Set(fields)] };
};

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1,EXCLUDE localhost'] });
  const host = new URL(B).host;
  async function page(o = {}) {
    const cx = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext());
    const pg = await cx.newPage(); pg._e = []; pg._req = [];
    pg.on('pageerror', e => pg._e.push(e.message));
    await pg.setViewport(o.vp || { width: 390, height: 844, isMobile: true, hasTouch: true });
    await pg.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: o.theme || 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await pg.setRequestInterception(true);
    pg.on('request', r => { const u = new URL(r.url()); if (u.host === host || u.protocol === 'data:' || u.protocol === 'blob:') { pg._req.push(r.url()); r.continue(); } else r.abort(); });
    await pg.evaluateOnNewDocument((l, t) => { try { localStorage.setItem('nuzul_a2hs_off', '1'); localStorage.setItem('nuzul_lang', l); localStorage.setItem('nuzul_theme', t); } catch (e) {} }, o.lang || 'ar', o.theme || 'light');
    return pg;
  }
  const done = pg => pg.browserContext().close();
  const go = async (pg, u, ms) => { await pg.goto(B + u, { waitUntil: 'networkidle0', timeout: 45000 }); try { await pg.evaluate(() => document.fonts.ready); } catch (e) {} await sleep(ms || 700); };
  const tap = async (pg, sel, ms) => { await pg.waitForSelector(sel, { visible: true, timeout: 8000 }); await pg.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await pg.click(sel); await sleep(ms || 600); };

  // A: colours, text sizes and field sizes in every main state, both languages and both themes
  const STATES = [
    ['home', '/', null], ['search', '/#search', null], ['dates panel', '/#search', pg => tap(pg, '#sgxHD', 900)],
    ['guests panel', '/#search', pg => tap(pg, '#sgxHG', 900)], ['search error', '/#search', pg => tap(pg, '#go', 600)],
    ['more', '/#more', null], ['business', '/#business', null], ['business error', '/#business', pg => tap(pg, '#bzGo', 600)],
    ['favourites', '/', pg => tap(pg, '#sgxNav a[data-n="fav"]', 900)], ['trips', '/', pg => tap(pg, '#sgxNav a[data-n="trips"]', 900)],
    ['destinations', '/#destinations', null], ['services', '/#extras', null], ['how', '/#how', null],
    ['results', DUBAI, null], ['results filters', DUBAI, pg => tap(pg, '#fToggle', 600)], ['results list', DUBAI, pg => pg.evaluate(() => document.getElementById('hs').scrollIntoView())],
    ['hotel page', DUBAI, pg => tap(pg, '#hl .hc', 1100)], ['Makkah results', MAKKAH, pg => pg.evaluate(() => document.getElementById('hs').scrollIntoView())],
    ['guide', '/guide.html', null], ['privacy', '/privacy.html', null], ['404', '/404.html', null]
  ];
  for (const [lang, theme] of [['ar', 'light'], ['ar', 'dark'], ['en', 'light'], ['en', 'dark']]) {
    const badC = [], badT = [], badF = [], errs = [];
    for (const [label, url, act] of STATES) {
      if (lang === 'en' && /error|Makkah|services|how/.test(label)) continue; // the English pass covers the shared states
      const pg = await page({ lang, theme });
      try { await go(pg, url, 900); if (act) { await act(pg); await sleep(300); } const r = await pg.evaluate(SCAN, ALLOWED_RGB);
        r.bad.forEach(x => badC.push(label + ': ' + x)); r.small.forEach(x => badT.push(label + ': ' + x)); r.fields.forEach(x => badF.push(label + ': ' + x));
      } catch (e) { errs.push(label + ': ' + e.message.slice(0, 120)); }
      errs.push(...pg._e.map(x => label + ': ' + x)); await done(pg);
    }
    const tag = lang + ' ' + theme;
    ok(tag + ' | every visible element\'s computed colours (text, background, borders, outline, shadows, SVG) are palette, state or gradient colours', !badC.length, badC.slice(0, 12).join(' | '));
    ok(tag + ' | Arabic text is 14px or more (bottom-bar labels 13px), English text 13px or more', !badT.length, badT.slice(0, 12).join(' | '));
    ok(tag + ' | form fields are 16px or more', !badF.length, badF.slice(0, 8).join(' | '));
    ok(tag + ' | no page errors in the ' + STATES.length + ' states', !errs.length, errs.slice(0, 4).join(' | '));
  }

  // B: targets, buttons and radii
  for (const [label, url, act, sels] of [
    ['home header and bottom bar', '/', null, ['.lang', '.sgx-theme', '#sgxNav a']],
    ['results chips and tabs', DUBAI, pg => tap(pg, '#fToggle', 600), ['.chip', '.htabs .chip', '.edit']],
    ['home region and deal tabs', '/#destinations', null, ['.tab', '.more']],
    ['dates panel quick picks and controls', '/#search', pg => tap(pg, '#sgxHD', 900), ['.sgx-chip', '.sgx-x', '.sgx-mb']],
    ['business examples', '/#business', null, ['.bz-ex button']],
    ['guide header buttons', '/guide.html', null, ['.hb']]
  ]) {
    const pg = await page(); await go(pg, url, 900); if (act) await act(pg);
    const r = await pg.evaluate(s => s.flatMap(q => [...document.querySelectorAll(q)].filter(e => e.getBoundingClientRect().width > 0).map(e => { const b = e.getBoundingClientRect(); return { q, w: Math.round(b.width), h: Math.round(b.height), t: e.textContent.trim().slice(0, 16) }; })), sels);
    const small = r.filter(x => x.w < 44 || x.h < 44);
    ok('targets: ' + label + ' are at least 44x44px (' + r.length + ' checked)', r.length >= sels.length && !small.length, JSON.stringify(small.slice(0, 6)));
    await done(pg);
  }
  { const pg = await page(); await go(pg, '/#more', 900);
    const r = await pg.evaluate(() => [...document.querySelectorAll('footer a')].filter(a => a.getBoundingClientRect().width > 0).map(a => ({ t: a.textContent.trim().slice(0, 20), h: Math.round(a.getBoundingClientRect().height) })));
    const low = r.filter(x => x.h < 24);
    ok('targets: footer links are at least 24px tall (' + r.length + ' links)', r.length > 5 && !low.length, JSON.stringify(low.slice(0, 5)));
    await done(pg); }
  for (const theme of ['light', 'dark']) {
    const pg = await page({ theme }); await go(pg, '/#search', 900);
    const s = await pg.$eval('#go', e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { h: Math.round(r.height), rad: c.borderTopLeftRadius, bg: c.backgroundColor, fg: c.color, img: c.backgroundImage }; });
    const want = theme === 'light' ? ['rgb(11, 31, 58)', 'rgb(255, 255, 255)'] : ['rgb(241, 223, 180)', 'rgb(11, 31, 58)'];
    ok('buttons ' + theme + ': the search button is the primary button, 56px, 12px radius, ' + (theme === 'light' ? 'navy with white text' : 'gold with navy text') + ', no gradient or glass', s.h >= 56 && s.rad === '12px' && s.bg === want[0] && s.fg === want[1] && s.img === 'none', JSON.stringify(s));
    await go(pg, DUBAI, 1500);
    const p = await pg.$$eval('#cards .pc .cta', a => a.map(e => { const c = getComputedStyle(e); return { h: Math.round(e.getBoundingClientRect().height), rad: c.borderTopLeftRadius, bw: c.borderTopWidth, bg: c.backgroundColor }; }));
    const sec = theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(11, 31, 58)';
    ok('buttons ' + theme + ': the 4 booking-site buttons are equal secondary (outlined) buttons, 56px, 12px radius', p.length === 4 && p.every(x => x.h >= 56 && x.rad === '12px' && x.bw === '1px' && x.bg === sec) && new Set(p.map(x => x.h)).size === 1, JSON.stringify(p));
    await tap(pg, '#hl .hc', 1100);
    // v2 Stage 3 (D4 F3, owner decision 3): the «اختر موقع الحجز» primary button is gone; the four sites are in the first view as equal neutral
    // buttons, so this checks all four (size, radius, surface, outline) and that no primary button competes with them
    const sh = await pg.evaluate(() => { const q = e => { const c = getComputedStyle(e); return { h: Math.round(e.getBoundingClientRect().height), rad: c.borderTopLeftRadius, bg: c.backgroundColor, bd: c.borderTopColor, bw: c.borderTopWidth }; };
      return { pri: [...document.querySelectorAll('#shp .nz-btn-primary, #shp .shcta button')].filter(e => e.getBoundingClientRect().width > 0).length, sites: [...document.querySelectorAll('#shp .sha')].map(q) }; });
    ok('buttons ' + theme + ': the hotel page\'s 4 booking sites are equal secondary (outlined) rows, 56px or taller, on the 12px radius, and no primary button competes with them', sh.pri === 0 && sh.sites.length === 4 && sh.sites.every(x => x.h >= 56 && x.rad === '12px' && x.bg === sec && x.bw === '1px') && new Set(sh.sites.map(x => JSON.stringify(x))).size === 1, JSON.stringify(sh));
    await done(pg);
  }

  // C: accessibility fixes from D4
  for (const theme of ['light', 'dark']) {
    const pg = await page({ theme }); await go(pg, '/', 1200);
    await pg.focus('#sgxNav a[data-n="search"]'); await pg.keyboard.press('Tab'); await sleep(300);
    const f = await pg.evaluate(() => { const a = document.activeElement, c = getComputedStyle(a), bar = getComputedStyle(document.getElementById('sgxNav'));
      const ind = getComputedStyle(document.querySelector('#sgxNav a[aria-current=page]'), '::before');
      return { n: a.dataset.n, oc: c.outlineColor, ow: parseFloat(c.outlineWidth), os: c.outlineStyle, bar: bar.backgroundColor, ind: ind.backgroundColor, indH: ind.height }; });
    const ring = theme === 'dark' ? 'rgb(241, 223, 180)' : 'rgb(11, 31, 58)', ind = theme === 'dark' ? 'rgb(241, 223, 180)' : 'rgb(122, 91, 34)';
    const lum = s => { const n = s.match(/\d+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]; };
    const cr = (a, b2) => { const x = lum(a), y = lum(b2); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    ok('focus ' + theme + ': a bottom-bar link reached by keyboard shows a 2px ' + (theme === 'dark' ? 'gold' : 'navy') + ' ring, 3:1 or more against the bar (D4 F18)', f.os !== 'none' && f.ow >= 2 && f.oc === ring && cr(f.oc, f.bar) >= 3, JSON.stringify(f));
    ok('indicator ' + theme + ': the active tab\'s 3px indicator is ' + (theme === 'dark' ? 'gold' : 'gold-ink') + ' (the sand indicator was 2.92:1)', f.ind === ind && f.indH === '3px' && cr(f.ind, f.bar) >= 3, JSON.stringify(f));
    await done(pg);
  }
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, '/', 2500);
    const sh = await pg.evaluate(() => { const an = document.getAnimations().filter(a => /^nzShine/.test(a.animationName));
      return { n: an.length, iters: [...new Set(an.map(a => a.effect.getTiming().iterations))], dur: Math.max(0, ...an.map(a => a.effect.getTiming().duration)), state: [...new Set(an.map(a => a.playState))],
        endless: document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations === Infinity).map(a => a.animationName || 'transition') }; });
    ok('motion ' + lang + ': the 7 season icons\' shine plays once (one iteration of 500ms or less, finished after load) and nothing on the home loops forever (D4 F15)', sh.n === 7 && sh.iters.length === 1 && sh.iters[0] === 1 && sh.dur <= 500 && sh.state.join() === 'finished' && !sh.endless.length, JSON.stringify(sh));
    await done(pg);
  }
  { const pg = await page({ lang: 'ar' }); await go(pg, '/', 1500);
    const r = await pg.evaluate(() => ({ fonts: performance.getEntriesByType('resource').map(e => e.name).filter(u => /\.woff2/.test(u)).map(u => u.split('/').pop()), h1: getComputedStyle(document.getElementById('bqH')).fontFamily, amiri: document.fonts.check('700 36px "NZ Amiri"', 'باقتك') }));
    ok('fonts: the Arabic home does not download Playfair (Amiri stack: NZ Amiri, then Tajawal; D2-8) and the hero line is still in Amiri', !r.fonts.some(f => /playfair/i.test(f)) && /^"?NZ Amiri"?, "?Tajawal"?/.test(r.h1) && r.amiri, JSON.stringify(r));
    ok('fonts: no Tajawal 800 file except the logo\'s, no 600 file (interface weights 400/500/700)', r.fonts.filter(f => /tajawal-latin-800/.test(f)).length === 0 && !r.fonts.some(f => /-600-/.test(f)), r.fonts.join(' '));
    await done(pg); }
  { const pg = await page({ lang: 'en' }); await go(pg, '/', 1500);
    const r = await pg.evaluate(() => ({ h1: getComputedStyle(document.getElementById('bqH')).fontFamily, h2: [...document.querySelectorAll('h2')].map(h => getComputedStyle(h).fontFamily).filter(f => /Playfair/.test(f)).length }));
    ok('fonts: in English the hero line is the only display-face line (Playfair), section titles are Tajawal', /Playfair/.test(r.h1) && r.h2 === 0, JSON.stringify(r));
    await done(pg); }
  { // F17: the empty-filter note is on a solid card, readable. v2 Stage 3: the $ budget chips became star classes (owner decision 1), so the
    // empty list comes from 5 stars + «3★ اقتصادي»; the note is the card .nzx (with «امسح الفلاتر», tested in results.js) instead of p.sub
    const pg = await page(); await go(pg, DUBAI, 1500); await tap(pg, '#fToggle', 600);
    await tap(pg, '#starChips button[data-v="5"]', 500); await tap(pg, '#clsChips button[data-v="3"]', 800);
    const r = await pg.evaluate(() => { const p = document.querySelector('#hl > .nzx'), t = p && p.querySelector('p.sub'); if (!p || !t) return null; const c = getComputedStyle(p); return { bg: c.backgroundColor, fg: getComputedStyle(t).color, pad: c.paddingTop, rad: c.borderTopLeftRadius, t: t.textContent.slice(0, 30) }; });
    const lum = s => { const n = s.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]; };
    const opaque = r && !/rgba\(.*,\s*0?\.\d+\)$/.test(r.bg) && r.bg !== 'rgba(0, 0, 0, 0)';
    const ratio = r ? (Math.max(lum(r.fg), lum(r.bg)) + 0.05) / (Math.min(lum(r.fg), lum(r.bg)) + 0.05) : 0;
    ok('F17: "no hand-picked hotels match these filters" sits on an opaque card (16px radius) with text at 4.5:1 or more, not grey on the photo', !!r && opaque && r.rad === '16px' && ratio >= 4.5, JSON.stringify(r) + ' ' + ratio.toFixed(2));
    await done(pg); }
  { // F20: dark-mode business buttons
    const pg = await page({ theme: 'dark' }); await go(pg, '/#business', 1500);
    const r = await pg.evaluate(() => { const q = s => { const c = getComputedStyle(document.querySelector(s)); return { bg: c.backgroundColor, fg: c.color, bc: c.borderTopColor, bw: c.borderTopWidth }; }; return { go: q('#bzGo'), clear: q('#bzClear'), card: getComputedStyle(document.querySelector('.bz-box')).backgroundColor }; });
    ok('F20 dark: «رتّب طلبي» is a filled gold primary button and «مسح» an outlined secondary (no solid white)', r.go.bg === 'rgb(241, 223, 180)' && r.go.fg === 'rgb(11, 31, 58)' && r.clear.bg !== 'rgb(255, 255, 255)' && r.clear.bw === '1px' && r.clear.bc === 'rgb(174, 184, 199)', JSON.stringify(r));
    await done(pg); }
  { // Western digits: Makkah walking times and the business plan's numbers
    const pg = await page(); await go(pg, MAKKAH, 1800);
    const t = await pg.evaluate(() => document.body.innerText);
    ok('digits: the Makkah results page shows Western digits only (walking times were ٥ / ١٠ / ١٥)', !/[٠-٩۰-۹]/.test(t) && /\d/.test(t), (t.match(/.{0,20}[٠-٩۰-۹].{0,10}/) || [''])[0]);
    await go(pg, '/#business', 1500);
    await pg.$eval('#bzText', e => { e.value = 'نحتاج 5 غرف في دبي من 10/1 إلى 14/1، الميزانية 20000 دولار'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await tap(pg, '#bzGo', 1500);
    const o = await pg.evaluate(() => (document.getElementById('bzOut') || {}).innerText || '');
    ok('digits: the business plan formats numbers with Western digits (was ar-EG: ٢٠٬٠٠٠)', o.length > 20 && !/[٠-٩۰-۹]/.test(o), o.slice(0, 160));
    await done(pg); }
  // Screenshot review (16 Dec): icons and drawn glyphs keep 3:1 against the solid surface behind them in both themes,
  // digits on the step badges keep 4.5:1, the area-photo label is never cut, the hotel page's button keeps one line.
  const GLYPHS = (list) => {
    const parse = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    const over = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 });
    // backgrounds behind an element: composite ancestors until opaque; a gradient gives one candidate per colour stop
    const behind = el => {
      const layers = [];
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
        const c = getComputedStyle(e), bg = parse(c.backgroundColor), img = c.backgroundImage;
        if (img && img !== 'none') { const st = (img.match(/rgba?\([^)]+\)/g) || []).map(parse); if (!st.length || /url\(/.test(img)) return null; const base = behind(e.parentElement) || [{ r: 255, g: 255, b: 255, a: 1 }]; return st.flatMap(x => base.map(u => layers.reduceRight((acc, l) => over(l, acc), over(x, bg && bg.a ? over(bg, u) : u)))); }
        if (bg && bg.a > 0) { if (bg.a >= 0.999) return [layers.reduceRight((acc, l) => over(l, acc), bg)]; layers.push(bg); }
      }
      return [layers.reduceRight((acc, l) => over(l, acc), { r: 255, g: 255, b: 255, a: 1 })];
    };
    const shown = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; };
    return list.map(([label, sel, kind]) => {
      const els = [...document.querySelectorAll(sel)].filter(shown);
      if (!els.length) return { label, n: 0, min: 0 };
      let min = 99, at = '';
      for (const e of els.slice(0, 8)) {
        let col;
        if (kind === 'border') col = parse(getComputedStyle(e).borderBottomColor);
        else if (kind === 'text') col = parse(getComputedStyle(e).color);
        else { const sh = e.querySelector('path,circle,rect,line,polyline,polygon') || e, ss = getComputedStyle(sh); col = parse(ss.stroke && ss.stroke !== 'none' ? ss.stroke : ss.fill); }
        const bgs = behind(kind === 'border' ? e.parentElement : e);
        if (!col || !bgs) continue;
        for (const u of bgs) { const f = col.a < 1 ? over(col, u) : col, L1 = lum(f), L2 = lum(u), k = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (k < min) { min = k; at = JSON.stringify([f, u].map(x => [x.r, x.g, x.b].map(Math.round))); } }
      }
      return { label, n: els.length, min: +min.toFixed(2), at };
    });
  };
  for (const theme of ['light', 'dark']) {
    const res = [];
    let pg = await page({ theme }); await go(pg, DUBAI, 1500);
    res.push(...await pg.evaluate(GLYPHS, [['the pencil icon on «تعديل البحث»', '#editBtn svg', 'svg'], ['the filter heading icon', '#fToggle svg', 'svg'], ['the bell icon on the always-navy channel panel', '.chn b svg', 'svg']]));
    await tap(pg, '#fToggle', 600);
    res.push(...await pg.evaluate(GLYPHS, [['the icons on unselected filter chips', '#typeChips .chip:not(.on) svg, #clsChips .chip:not(.on) svg', 'svg']]));
    await tap(pg, '#starChips button[data-v="5"]', 500); await tap(pg, '#clsChips button[data-v="3"]', 800);
    res.push(...await pg.evaluate(GLYPHS, [['the icon in the empty-filter card (F17)', '#hl > .nzx > svg', 'svg']]));
    await done(pg);
    pg = await page({ theme }); await go(pg, '/#business', 1500);
    res.push(...await pg.evaluate(GLYPHS, [['the chevron on the folded business card', '.nz-fold i', 'border']]));
    await go(pg, '/#how', 1500);
    const steps = await pg.evaluate(GLYPHS, [['the digits on the step badges', '.step .n', 'text']]);
    await done(pg);
    // v2 Stage 3: the «شوف السعر» pill on each booking-site row is gone (no price talk; D4 F3); each row now carries one plain fact about what
    // it opens, in secondary text. Checked: the fact and the site name reach 4.5:1 on the row, the ↗ icon 3:1, and the four rows look the same
    pg = await page({ theme }); await go(pg, DUBAI, 1500); await tap(pg, '#hl .hc', 1100);
    const pill = await pg.evaluate(GLYPHS, [['the fact text on a booking-site row', '#shp .sha small', 'text'], ['the site name on a booking-site row', '#shp .sha > span', 'text'], ['the new-tab icon on a booking-site row', '#shp .sha > svg', 'svg']]);
    const pillBg = await pg.evaluate(() => [...document.querySelectorAll('#shp .sha')].map(a => { const c = getComputedStyle(a), s = getComputedStyle(a.querySelector('small')); return c.backgroundColor + c.borderTopColor + s.color + s.backgroundColor; }));
    await done(pg);
    const low = res.filter(x => !x.n || x.min < 3);
    ok('glyphs ' + theme + ': icons and drawn chevrons reach 3:1 against the surface behind them (' + res.map(x => x.label.replace(/^the /, '') + ' ' + x.min).join('; ') + ')', !low.length, JSON.stringify(low));
    ok('glyphs ' + theme + ': the step digits reach 4.5:1 on their badge; on the hotel page each booking-site row\'s name and fact reach 4.5:1 and its icon 3:1, and the four rows look the same', steps[0].n === 3 && steps[0].min >= 4.5 && pill[0].n >= 4 && pill[0].min >= 4.5 && pill[1].n >= 4 && pill[1].min >= 4.5 && pill[2].n >= 4 && pill[2].min >= 3 && pillBg.length === 4 && new Set(pillBg).size === 1, JSON.stringify([steps, pill, pillBg]));
  }
  for (const [w, h] of [[320, 640], [390, 844]]) for (const lang of ['ar', 'en']) {
    const pg = await page({ lang, vp: { width: w, height: h, isMobile: true, hasTouch: true } }); await go(pg, MAKKAH, 1800);
    const r = await pg.evaluate(() => [...document.querySelectorAll('#hl .hc .hi .lab')].filter(l => l.offsetParent).map(l => { const p = l.parentElement.getBoundingClientRect(), b = l.getBoundingClientRect(); return { t: l.textContent.trim(), sw: l.scrollWidth, cw: l.clientWidth, inside: b.left >= p.left - 0.5 && b.right <= p.right + 0.5 }; }));
    ok('area photo label ' + lang + ' ' + w + 'px: «' + (r[0] ? r[0].t : '?') + '» is shown whole on every hotel card (no ellipsis, inside the photo)', r.length >= 3 && r.every(x => x.sw <= x.cw + 1 && x.inside), JSON.stringify(r.slice(0, 3)));
    await done(pg);
  }
  { // v2 Stage 3: the hotel page's primary button is gone (the sites are in the first view); the check moves to the four site buttons:
    // each site name stays on one line (English, 390px, the longest «Booking.com»/«Hotels.com»), and the trip «تعديل» button too
    const pg = await page({ lang: 'en' }); await go(pg, DUBAI, 1500); await tap(pg, '#hl .hc', 1200);
    const r = await pg.evaluate(() => { const one = e => { const rg = document.createRange(); rg.selectNodeContents(e); return new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size; };
      return { sites: [...document.querySelectorAll('#shp .sha > span')].map(e => [e.textContent, one(e)]), edit: (() => { const e = document.getElementById('shEdit'); return e ? [e.textContent.trim(), one(e.querySelector('span')), Math.round(e.getBoundingClientRect().height)] : null; })() }; });
    ok('hotel page (EN, 390px): each booking-site name stays on one line, and the «Edit» trip button too (44px or taller)', r.sites.length === 4 && r.sites.every(x => x[1] === 1) && !!r.edit && r.edit[1] === 1 && r.edit[2] >= 44, JSON.stringify(r));
    await done(pg); }
  await b.close();
  report();
})();
