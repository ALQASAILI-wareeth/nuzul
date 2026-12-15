// NUZUL — destination guides check (no browser, no network). Added with the SEO destination pages (proposal, 15 Dec 2026).
// Checks every page under hotels/ (built by studio/seo/build.mjs) against G1's spec §10–§11:
//   1. one H1, lang="ar" dir="rtl", a canonical URL to itself, a unique title (≤ 60 characters) and description, no noindex;
//   2. a CSP meta tag without 'unsafe-inline' (scripts or styles), no inline style, the analytics beacon, the privacy link and
//      the disclosure sentence;
//   3. no banned wording, price figure, percentage next to a price word, or booking-partner name;
//   4. links: every href is relative, on nuzultravel.com, or a photo-credit page; every src is local (or the beacon);
//   5. JSON-LD parses, uses only allowed types, has no price/rating/offer key at any depth (FAQ text = visible text, if any);
//   6. hotel links open NUZUL's own hotel sheet: /results.html?d=<hotel name> with a name from the curated list (HG or
//      NZ_MORE), every curated hotel of the city is shown, and the city button uses the list's city;
//   7. sitemap.xml lists every page exactly once, every listed page exists, valid lastmod, no changefreq/priority;
//   8. at least 450 words of text, 3-word-sequence similarity below 0.30 between pages, ≥ 7 hotels in ≥ 2 groups; and,
//      where studio/ exists (the repository), the owner has approved each page's text (approved_by_owner is a date);
//   9. every photo is a local city photo with a recorded source link in img/cities/CREDITS.md, width/height and alt.
// Usage: node tests/seo.js [folder]      (default: the repository root). Exit code 1 on any failure.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const crypto = require('crypto');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const SITE = 'https://nuzultravel.com';
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg); };

// ---------- pages ----------
function walk(dir) { const out = []; if (!fs.existsSync(path.join(root, dir))) return out;
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = dir + '/' + e.name; if (e.isDirectory()) out.push(...walk(r)); else if (e.name.endsWith('.html')) out.push(r); }
  return out; }
const PAGES = walk('hotels');
ok(PAGES.includes('hotels/index.html'), 'hotels/index.html (the hub) is missing');
ok(PAGES.every(f => /^hotels\/([a-z-]+\/)?index\.html$/.test(f)), 'unexpected file under hotels/: ' + PAGES.filter(f => !/^hotels\/([a-z-]+\/)?index\.html$/.test(f)).join(', '));
const DESTS = PAGES.filter(f => f !== 'hotels/index.html').map(f => f.split('/')[1]);

// ---------- the site's data (read the same way as the build) ----------
function grab(src, name) {
  const start = src.indexOf('const ' + name + ' = {'); if (start < 0) return null;
  let i = src.indexOf('{', start), depth = 0, q = null, esc = false;
  for (let j = i; j < src.length; j++) { const c = src[j];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '{') depth++; else if (c === '}' && --depth === 0) return vm.runInNewContext('(' + src.slice(i, j + 1) + ')', {}); }
  return null; }
const RES = read('results.html'), HG = grab(RES, 'HG') || {}, DEST = grab(RES, 'DEST') || {};
ok(Object.keys(HG).length > 10 && Object.keys(DEST).length > 10, 'could not read HG/DEST from results.html');
try { const ctx = { window: {} }; vm.runInNewContext(read('hotels-more.js'), ctx); const M = ctx.window.NZ_MORE;
  for (const k of Object.keys(M.hg)) if (!HG[k]) HG[k] = M.hg[k]; for (const k of Object.keys(M.dest)) if (!DEST[k]) DEST[k] = M.dest[k]; pass++; }
catch (e) { fails.push('could not read window.NZ_MORE from hotels-more.js: ' + e.message); }
const HOTEL_NAMES = new Set(Object.values(HG).flatMap(g => g.list.map(h => h.n)));
const CITY_NAMES = new Set([...Object.values(HG).map(g => g.city), ...Object.keys(DEST)].map(s => String(s).toLowerCase()));
const CREDITS = {};
for (const line of read('img/cities/CREDITS.md').split('\n')) { const c = line.split('|').map(s => s.trim()); if (c.length >= 6 && /^[a-z-]+$/.test(c[1])) CREDITS[c[1]] = c[4]; }
const PHOTO_SRC = /^https:\/\/(www\.)?(pexels\.com|unsplash\.com|commons\.wikimedia\.org)\//;

// ---------- rules (spec §10) ----------
const BANNED = ['أرخص', 'ارخص', 'أقل سعر', 'اقل سعر', 'أسعار أوفر', 'قيمة ممتازة', 'خصم', 'cheapest', 'lowest price', 'best price', 'lower prices', 'great value'];
const MONEY = /\d[\d.,]*\s?(\$|USD|AED|SAR|KWD|QAR|ريال|درهم|دولار|دينار)/i;
const PCT_PRICE = /(\d+\s?[%٪][^.،]{0,20}(سعر|أسعار|اسعار))|((سعر|أسعار|اسعار)[^.،]{0,20}\d+\s?[%٪])/;
const PARTNER = /booking|agoda|expedia|hotels\.com|trip\.com|kayak|hotelscombined|wego|almosafer|rehlat|klook|stay22|partnerize|prf\.hn|travelpayouts|tpo\.lu|aviasales|kiwi\.com|airalo|yesim|tiqets|localrent|gettransfer|marriott|awin|anrdoezrs|dpbolvw|kqzyfj|jdoqocy|tkqlhce|cj\.com|usebounce/i;
const ALLOWED_TYPES = new Set(['WebPage', 'CollectionPage', 'TouristDestination', 'BreadcrumbList', 'ItemList', 'ListItem', 'Hotel', 'ImageObject', 'FAQPage', 'Question', 'Answer']);
const FORBIDDEN = /^(offers|Offer|priceRange|priceSpecification|makesOffer|aggregateRating|review|reviews|starRating|TravelAgency|Product|price|priceCurrency)$/;
const DISCLOSURE = 'نُزُل موقع مستقل. يتم الحجز والدفع في مواقع الحجز نفسها، وقد نحصل على عمولة دون أي تكلفة إضافية عليك.';
const decode = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const text = s => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const sha = s => "'sha256-" + crypto.createHash('sha256').update(s, 'utf8').digest('base64') + "'";
const words = s => s.split(/\s+/).filter(w => /[؀-ۿ]/.test(w));
const grams = t => { const w = t.replace(/[^؀-ۿ\s]/g, ' ').split(/\s+/).filter(Boolean), s = new Set(); for (let i = 0; i + 2 < w.length; i++) s.add(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); return s; };
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

const titles = {}, descs = {}, editorial = {};
for (const f of PAGES) {
  const html = read(f), slug = f === 'hotels/index.html' ? '' : f.split('/')[1];
  const url = SITE + '/hotels/' + (slug ? slug + '/' : '');
  // 1. structure and head
  ok((html.match(/<h1[\s>]/g) || []).length === 1, f + ': expected exactly one <h1>');
  ok(/^<!DOCTYPE html>\s*<html lang="ar" dir="rtl">/.test(html), f + ': <html lang="ar" dir="rtl"> missing');
  const canon = [...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map(m => m[1]);
  ok(canon.length === 1 && canon[0] === url, f + ': canonical must be ' + url + ', found ' + canon.join(' '));
  ok(!/<meta name="robots"/i.test(html), f + ': has a robots meta tag (the guides must be indexable)');
  const title = decode((html.match(/<title>([^<]*)<\/title>/) || [, ''])[1]), desc = decode((html.match(/<meta name="description" content="([^"]*)">/) || [, ''])[1]);
  ok(title && title.length <= 60, f + ': title missing or longer than 60 characters (' + title.length + ')');
  ok(desc.length >= 110 && desc.length <= 160, f + ': description must be 110–160 characters (' + desc.length + ')');
  ok(!titles[title], f + ': same title as ' + titles[title]); titles[title] = f;
  ok(!descs[desc], f + ': same description as ' + descs[desc]); descs[desc] = f;
  ok(html.includes('<meta property="og:url" content="' + url + '">') && html.includes('<meta property="og:image" content="https://nuzultravel.com/og.png'), f + ': Open Graph url/image missing');
  ok(Buffer.byteLength(html) < 120000 && zlib.gzipSync(html).length <= 40 * 1024, f + ': page heavier than 40 KB gzip');
  // 2. CSP, beacon, privacy link, disclosure
  const csps = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)].map(m => m[1]);
  ok(csps.length === 1, f + ': expected one CSP meta tag');
  const csp = csps[0] || '';
  ok(!csp.includes("'unsafe-inline'") && !csp.includes("'unsafe-eval'"), f + ": CSP allows 'unsafe-inline' or 'unsafe-eval'");
  ok(/(^|; )style-src 'self'(;|$)/.test(csp) && /(^|; )object-src 'none'/.test(csp) && /(^|; )frame-src 'none'/.test(csp) && /(^|; )base-uri 'self'/.test(csp), f + ': CSP must keep style-src \'self\', object-src/frame-src \'none\', base-uri \'self\'');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  ok(inline.length >= 1 && inline.every(s => csp.includes(sha(s))), f + ': an inline script is not allowed by hash in the CSP');
  ok(!/<style[\s>]/i.test(html) && !/\sstyle\s*=/i.test(html), f + ': inline <style> or style="" (blocked: the CSP has no \'unsafe-inline\' for styles)');
  ok(html.includes('<link rel="stylesheet" href="/seo.css?v='), f + ': /seo.css not linked');
  ok(html.includes("src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{\"token\": \"467e088c51954c0e9555402613322308\"}'"), f + ': Cloudflare analytics beacon missing or with another token');
  ok(/<footer[\s\S]*href="\/privacy\.html"[\s\S]*<\/footer>/.test(html), f + ': privacy link missing from the footer');
  ok(text(html).includes(DISCLOSURE), f + ': disclosure sentence missing');
  // 3. wording and partner names (whole file, JSON-LD included)
  const all = decode(html), low = all.toLowerCase();
  for (const b of BANNED) ok(!low.includes(b), f + ': banned wording «' + b + '»');
  ok(!MONEY.test(all), f + ': a price figure: ' + (all.match(MONEY) || [])[0]);
  ok(!PCT_PRICE.test(all), f + ': a percentage next to a price word');
  ok(!PARTNER.test(all), f + ': a booking-partner name or host: ' + (all.match(PARTNER) || [])[0]);
  // 4. links and sources
  const hrefs = [...html.matchAll(/\shref="([^"]*)"/g)].map(m => decode(m[1]));
  const badHref = hrefs.filter(h => !(/^\/(?!\/)/.test(h) || h.startsWith(SITE + '/') || /^https:\/\/(www\.)?(pexels\.com|unsplash\.com|commons\.wikimedia\.org)\//.test(h)));
  ok(badHref.length === 0, f + ': link to another site: ' + badHref.slice(0, 3).join(' '));
  const srcs = [...html.matchAll(/\ssrc=["']([^"']*)["']/g)].map(m => m[1]);
  const badSrc = srcs.filter(s => !/^\/(?!\/)/.test(s) && s !== 'https://static.cloudflareinsights.com/beacon.min.js');
  ok(badSrc.length === 0, f + ': loads a file from another site: ' + badSrc.join(' '));
  ok(!/<a [^>]*target=/.test(html) || /<a [^>]*target="_blank"[^>]*rel="noopener/.test(html), f + ': a new-tab link without rel=noopener');
  // 5. JSON-LD
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
  ok(blocks.length === 1, f + ': expected one JSON-LD block');
  let ld = null; try { ld = JSON.parse(blocks[0]); pass++; } catch (e) { fails.push(f + ': JSON-LD does not parse: ' + e.message); }
  if (ld) {
    const types = [], keys = [], qs = [];
    (function visit(o) { if (Array.isArray(o)) return o.forEach(visit); if (!o || typeof o !== 'object') return;
      for (const [k, v] of Object.entries(o)) { keys.push(k); if (k === '@type') [].concat(v).forEach(t => types.push(t)); visit(v); }
      if (o['@type'] === 'Question') qs.push(o); })(ld);
    const badT = types.filter(t => !ALLOWED_TYPES.has(t) || FORBIDDEN.test(t)), badK = keys.filter(k => FORBIDDEN.test(k));
    ok(badT.length === 0, f + ': JSON-LD type not allowed: ' + badT.join(', '));
    ok(badK.length === 0, f + ': JSON-LD key not allowed (prices, ratings, offers): ' + badK.join(', '));
    ok(types.includes(slug ? 'WebPage' : 'CollectionPage') && types.includes('BreadcrumbList') && types.includes('ItemList'), f + ': JSON-LD needs ' + (slug ? 'WebPage' : 'CollectionPage') + ', BreadcrumbList and ItemList');
    const vis = text(html);
    for (const q of qs) ok(vis.includes(q.name) && q.acceptedAnswer && vis.includes(q.acceptedAnswer.text), f + ': FAQ in JSON-LD differs from the visible text: ' + q.name);
  }
  // 6. links into results.html
  const resLinks = hrefs.filter(h => h.startsWith('/results.html')).map(h => new URLSearchParams(h.split('?')[1] || ''));
  ok(resLinks.every(p => [...p.keys()].every(k => k === 'd')), f + ': a results link carries more than d= (the hotel sheet opens from d=<hotel name>; d=<city>&n=… does not open it)');
  ok(resLinks.every(p => HOTEL_NAMES.has(p.get('d')) || CITY_NAMES.has(String(p.get('d')).toLowerCase())), f + ': a results link names neither a curated hotel nor a destination: ' + resLinks.filter(p => !HOTEL_NAMES.has(p.get('d')) && !CITY_NAMES.has(String(p.get('d')).toLowerCase())).map(p => p.get('d')).join(', '));
  if (slug) {
    const hg = HG[slug.replace(/-/g, ' ')];
    ok(!!hg, f + ': no curated list for ' + slug);
    if (hg) {
      const shown = [...html.matchAll(/<ul class="hl">([\s\S]*?)<\/ul>/g)].flatMap(m => [...m[1].matchAll(/href="\/results\.html\?d=([^"]*)"/g)].map(x => decodeURIComponent(x[1])));
      ok(shown.length === hg.list.length && hg.list.every(h => shown.includes(h.n)), f + ': the page must show every curated hotel of the city, each linking to its own sheet (shown ' + shown.length + ' of ' + hg.list.length + ')');
      ok(hrefs.includes('/results.html?d=' + encodeURIComponent(hg.city)), f + ': city button /results.html?d=' + hg.city + ' missing');
      const groups = (html.match(/<section class="area"/g) || []).length;
      ok(hg.list.length >= 7 && groups >= 2 && groups === Object.keys(hg.groups).length, f + ': needs ≥ 7 hotels in ≥ 2 groups, one section per data group');
      const stars = [...html.matchAll(/<b>([^<]*)<\/b><span class="en"[^>]*>([^<]*)<\/span>(<span class="st"><span aria-hidden="true">(★+)<\/span>)?/g)];
      ok(stars.length === hg.list.length && stars.every(m => { const h = hg.list.find(x => x.n === decode(m[2])); return h && (m[4] || '').length === (h.s || 0); }), f + ': stars must be shown exactly as in the data (none when s is 0)');
    }
    // 8. editorial text
    const ed = [...html.matchAll(/<(p|summary) class="ed[^"]*">([\s\S]*?)<\/\1>/g)].map(m => text(m[2])).join(' ');
    editorial[slug] = ed;
    ok(words(ed).length >= 450, f + ': ' + words(ed).length + ' words of text, the minimum is 450');
  }
  // 9. images
  const imgs = [...html.matchAll(/<img\s([^>]*)>/g)].map(m => m[1]);
  for (const a of imgs) {
    const src = (a.match(/src="([^"]*)"/) || [, ''])[1], city = (src.match(/^\/img\/cities\/([a-z-]+)\.webp$/) || [])[1];
    ok(!!city && fs.existsSync(path.join(root, src)), f + ': image is not a local city photo: ' + src);
    ok(!!city && PHOTO_SRC.test(CREDITS[city] || ''), f + ': img/cities/CREDITS.md has no source link for ' + src + ' (C-09)');
    ok(/\swidth="\d+"/.test(' ' + a) && /\sheight="\d+"/.test(' ' + a) && /\salt="/.test(' ' + a), f + ': image without width, height or alt: ' + src);
  }
  if (slug) ok(/<img src="\/img\/cities\/[a-z-]+\.webp" width="\d+" height="\d+" alt="[^"]+" fetchpriority="high">/.test(html), f + ': hero photo needs an Arabic alt and fetchpriority="high"');
}
// 8. similarity between destination pages
const S = Object.keys(editorial);
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
  const a = grams(editorial[S[i]]), b = grams(editorial[S[j]]), inter = [...a].filter(x => b.has(x)).length, jac = inter / (a.size + b.size - inter || 1);
  ok(jac < 0.30, S[i] + ' and ' + S[j] + ': too alike (3-word-sequence Jaccard ' + jac.toFixed(3) + ', limit 0.30)');
}
// 8. the owner's approval (the content files are in the repository only)
const CDIR = path.join(root, 'studio/seo/content');
if (fs.existsSync(CDIR)) {
  for (const s of ['_site', ...DESTS]) {
    const file = path.join(CDIR, s + '.json');
    let c = null; try { c = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
    ok(c && isDate(c.approved_by_owner), 'studio/seo/content/' + s + '.json: the owner has not approved this text yet (approved_by_owner is not a date). Merge only after the owner\'s yes: then put the date in approved_by_owner.');
  }
}
// 7. sitemap
const SM = read('sitemap.xml');
const locs = [...SM.matchAll(/<url><loc>([^<]*)<\/loc><lastmod>([^<]*)<\/lastmod><\/url>/g)].map(m => [m[1], m[2]]);
ok(locs.length === (SM.match(/<url>/g) || []).length, 'sitemap.xml: every <url> needs <loc> then <lastmod>');
ok(!/<changefreq>|<priority>/.test(SM), 'sitemap.xml: no <changefreq>/<priority> (Google ignores them)');
for (const f of PAGES) { const u = SITE + '/' + f.replace(/index\.html$/, ''); ok(locs.filter(l => l[0] === u).length === 1, 'sitemap.xml must list ' + u + ' exactly once'); }
for (const [u, d] of locs) {
  const rel = u.replace(SITE + '/', ''), file = rel === '' || rel.endsWith('/') ? rel + 'index.html' : rel;
  ok(u.startsWith(SITE + '/') && fs.existsSync(path.join(root, file)), 'sitemap.xml lists a page that does not exist: ' + u);
  ok(isDate(d), 'sitemap.xml: bad lastmod ' + d + ' for ' + u);
}
// the home page links to the guides (footer row written by the build)
const home = read('index.html');
ok(home.includes('<a href="/hotels/">') && DESTS.every(s => home.includes('<a href="/hotels/' + s + '/">')), 'index.html: the footer row «أدلة الفنادق» must link to the hub and every guide');

fails.forEach(x => console.log('FAIL', x));
console.log('pages', PAGES.join(' '));
console.log('total', pass + fails.length, 'pass', pass);
if (fails.length) process.exitCode = 1;
