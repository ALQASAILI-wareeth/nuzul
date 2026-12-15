// NUZUL — builds the static Arabic destination guides (/hotels/ and /hotels/<slug>/), the guides row of the home footer
// and sitemap.xml. Spec: G1-seo-destination-pages-spec.md (15 Dec 2026). Node >= 18, no dependencies. Not published
// (_config.yml excludes studio/).
//
// Usage:  node studio/seo/build.mjs              build every page in content/ whose text the owner has approved
//         node studio/seo/build.mjs --proposal   also build pages whose text is not approved yet (approved_by_owner ""),
//                                                for review on a proposal branch; tests/seo.js fails until all are approved
//
// Data comes only from the site's own code, read with node:vm (nothing copied by hand): DEST, HG and WIKI_NAME in
// results.html, window.NZ_MORE in hotels-more.js, photo sources in img/cities/CREDITS.md. Text comes from content/*.json.
// The build stops on: unknown slug, a data group with no text, a banned word, a title/description of the wrong length,
// too little text, pages too alike, a photo with no recorded source, or (without --proposal) a text not approved.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PROPOSAL = process.argv.includes('--proposal');
const SITE = 'https://nuzultravel.com';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const die = m => { console.error('build stopped: ' + m); process.exit(1); };

// ---------- data from the site's code ----------
function grab(src, name) {
  const start = src.indexOf('const ' + name + ' = {');
  if (start < 0) die('cannot find ' + name + ' in results.html');
  let i = src.indexOf('{', start), depth = 0, q = null, esc = false;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return vm.runInNewContext('(' + src.slice(i, j + 1) + ')', {});
  }
  die('cannot parse ' + name);
}
const results = read('results.html');
const DEST = grab(results, 'DEST'), HG = grab(results, 'HG'), WIKI = grab(results, 'WIKI_NAME');
{ const ctx = { window: {} }; vm.runInNewContext(read('hotels-more.js'), ctx); const M = ctx.window.NZ_MORE;
  if (!M || !M.dest || !M.hg) die('cannot read window.NZ_MORE from hotels-more.js');
  for (const k of Object.keys(M.dest)) if (!DEST[k]) DEST[k] = M.dest[k];
  for (const k of Object.keys(M.hg)) if (!HG[k]) HG[k] = M.hg[k]; }
const keyOf = slug => slug.replace(/-/g, ' ');
// photo sources: | city | Site | Photographer | Link | Added |
const CREDITS = {};
for (const line of read('img/cities/CREDITS.md').split('\n')) {
  const c = line.split('|').map(s => s.trim());
  if (c.length >= 6 && /^[a-z-]+$/.test(c[1])) CREDITS[c[1]] = { site: c[2], by: c[3], link: c[4] };
}
const PHOTO_SRC = /^https:\/\/(www\.)?(pexels\.com|unsplash\.com|commons\.wikimedia\.org)\//;

// ---------- content ----------
const CDIR = path.join(HERE, 'content');
const site = JSON.parse(fs.readFileSync(path.join(CDIR, '_site.json'), 'utf8'));
const pages = fs.readdirSync(CDIR).filter(f => /^[a-z-]+\.json$/.test(f)).sort()
  .map(f => JSON.parse(fs.readFileSync(path.join(CDIR, f), 'utf8')));
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const approved = o => isDate(o.approved_by_owner);
for (const o of [site, ...pages]) if (!approved(o) && !PROPOSAL) die((o.slug || '_site') + ': the owner has not approved this text (approved_by_owner is empty). Use --proposal for a review build.');

// Same rules as tests/seo.js (spec §10).
const BANNED = ['أرخص', 'ارخص', 'أقل سعر', 'اقل سعر', 'أسعار أوفر', 'قيمة ممتازة', 'خصم', 'cheapest', 'lowest price', 'best price', 'lower prices', 'great value'];
const MONEY = /\d[\d.,]*\s?(\$|USD|AED|SAR|KWD|QAR|ريال|درهم|دولار|دينار)/i;
const PCT_PRICE = /(\d+\s?[%٪][^.،]{0,20}(سعر|أسعار|اسعار))|((سعر|أسعار|اسعار)[^.،]{0,20}\d+\s?[%٪])/;
const PARTNERS = /booking|agoda|expedia|hotels\.com|trip\.com|kayak|hotelscombined|wego|almosafer|rehlat|klook|stay22|travelpayouts|aviasales|airalo|yesim|tiqets|localrent|gettransfer|marriott/i;
function textRules(where, s) {
  const low = s.toLowerCase();
  for (const b of BANNED) if (low.includes(b)) die(where + ': banned wording «' + b + '»');
  if (MONEY.test(s)) die(where + ': a price figure');
  if (PCT_PRICE.test(s)) die(where + ': a percentage next to a price word');
  if (PARTNERS.test(s)) die(where + ': a booking-partner name');
}
const words = s => s.split(/\s+/).filter(w => /[؀-ۿ]/.test(w));
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const arMonth = d => MONTHS[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);

// ---------- helpers ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sha = s => "'sha256-" + crypto.createHash('sha256').update(s, 'utf8').digest('base64') + "'";
const firstSentence = s => (s.match(/^[^.؟!]*[.؟!]/) || [s])[0].trim();
const res = q => '/results.html?d=' + encodeURIComponent(q);
const THEME_JS = "(function(){var d=document.documentElement,t='';try{t=localStorage.getItem('nuzul_theme')}catch(e){}if(t!=='dark'&&t!=='light')t=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.setAttribute('data-theme',t);var m=document.querySelector('meta[name=\"theme-color\"]');if(m)m.setAttribute('content',t==='dark'?'#070F1F':'#0B1F3A')})();";
const YEAR_JS = "document.getElementById('yr').textContent = new Date().getFullYear();";   // same script (and hash) as privacy.html
const TEMPLATE = fs.readFileSync(path.join(HERE, 'template.html'), 'utf8');
const CSSV = crypto.createHash('sha256').update(read('seo.css')).digest('hex').slice(0, 8);
// The CSP of privacy.html without 'unsafe-inline' for styles (all CSS is in /seo.css) and without the Wikipedia hosts
// (these pages load nothing from Wikipedia). script-src order matches tests/csp.js --write: 'self', hashes, hosts.
const CSP = "default-src 'self'; script-src 'self' " + sha(THEME_JS) + ' ' + sha(YEAR_JS) + " https://static.cloudflareinsights.com; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com; media-src 'self'; manifest-src 'self'; worker-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
const jsonld = o => JSON.stringify(o).replace(/</g, '\\u003c');
function page({ title, description, url, ld, main }) {
  const fill = { CSP, TITLE: esc(title), DESCRIPTION: esc(description), URL: url, CSSV, THEME_JS, JSONLD: jsonld(ld), MAIN: main };
  const out = TEMPLATE.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => { if (!(k in fill)) die('template: unknown ' + m); return fill[k]; });
  if (!out.includes('<script>' + THEME_JS + '</script>') || !out.includes('<script>' + YEAR_JS + '</script>')) die('template: inline scripts changed; update THEME_JS/YEAR_JS');
  return out;
}
function breadcrumb(items) {
  return '<nav class="bc" aria-label="مسار الصفحة"><ol>' + items.map((it, i) => i === items.length - 1
    ? '<li aria-current="page">' + esc(it[0]) + '</li>' : '<li><a href="' + it[1] + '">' + esc(it[0]) + '</a></li>').join('') + '</ol></nav>';
}
function about(reviewed) {
  return '<section class="about" aria-labelledby="about-h"><h2 id="about-h">كيف نختار الفنادق</h2><p>' + esc(site.how_we_choose) + '</p>' +
    '<p>' + esc(site.disclosure) + '</p><p class="upd">آخر مراجعة: ' + arMonth(reviewed) + '</p></section>';
}

// ---------- check every page's content against the data ----------
const BUILT = new Set(pages.map(p => p.slug));
const info = {};
for (const c of pages) {
  const key = keyOf(c.slug), hg = HG[key], dest = DEST[key];
  if (!hg || !dest) die(c.slug + ': no curated hotel list (HG/NZ_MORE) or destination (DEST) for "' + key + '"');
  if (!isDate(c.reviewed)) die(c.slug + ': reviewed is not a date');
  if (c.title.length > 60 || !c.title.endsWith(' | نُزُل')) die(c.slug + ': title must end with " | نُزُل" and be at most 60 characters (' + c.title.length + ')');
  if (c.description.length < 110 || c.description.length > 160) die(c.slug + ': description must be 110–160 characters (' + c.description.length + ')');
  const groups = Object.keys(hg.groups);
  for (const g of groups) if (!c.areas[g] || !c.areas[g].who) die(c.slug + ': no «who» text for the data group ' + g);
  for (const g of Object.keys(c.areas)) if (!hg.groups[g]) die(c.slug + ': text for a group that is not in the data: ' + g);
  for (const g of groups) textRules(c.slug + ' group label ' + g, c.areas[g].label || hg.groups[g].ar);   // «قيمة ممتازة» must be replaced
  if (hg.list.length < 7 || groups.length < 2) die(c.slug + ': fewer than 7 hotels or 2 groups');
  const photo = CREDITS[c.slug];
  if (!photo || !PHOTO_SRC.test(photo.link)) die(c.slug + ': img/cities/CREDITS.md has no source link for this photo (C-09)');
  if (!fs.existsSync(path.join(ROOT, 'img/cities', c.slug + '.webp'))) die(c.slug + ': photo file missing');
  for (const r of c.related) if (!DEST[keyOf(r)]) die(c.slug + ': unknown related destination ' + r);
  const ed = [c.intro, ...groups.map(g => c.areas[g].who), c.season, c.family, ...c.faq.flatMap(f => [f.q, f.a])];
  for (const [k, v] of Object.entries({ title: c.title, description: c.description, h1: c.h1, alt: c.hero_alt, ...Object.fromEntries(ed.map((t, i) => ['text' + i, t])) })) textRules(c.slug + ' ' + k, v);
  const n = words(ed.join(' ')).length;
  if (n < 450) die(c.slug + ': ' + n + ' words of text, the minimum is 450');
  if (c.faq.length < 4 || c.faq.length > 6) die(c.slug + ': 4–6 questions needed');
  info[c.slug] = { key, hg, dest, groups, photo, ed, n };
}
const grams = t => { const w = t.replace(/[^؀-ۿ\s]/g, ' ').split(/\s+/).filter(Boolean), s = new Set(); for (let i = 0; i + 2 < w.length; i++) s.add(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); return s; };
const slugs = Object.keys(info);
for (let i = 0; i < slugs.length; i++) for (let j = i + 1; j < slugs.length; j++) {
  const a = grams(info[slugs[i]].ed.join(' ')), b = grams(info[slugs[j]].ed.join(' '));
  const inter = [...a].filter(x => b.has(x)).length, jac = inter / (a.size + b.size - inter);
  if (jac >= 0.30) die(slugs[i] + ' and ' + slugs[j] + ' are too alike (3-gram Jaccard ' + jac.toFixed(3) + ')');
  console.log('similarity', slugs[i], slugs[j], jac.toFixed(3));
}

// ---------- destination pages ----------
const written = [];
function write(rel, s) { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); written.push(rel); }
const relLink = s => BUILT.has(s) ? '/hotels/' + s + '/' : res((HG[keyOf(s)] && HG[keyOf(s)].city) || DEST[keyOf(s)].city || keyOf(s));
for (const c of pages) {
  const { key, hg, dest, groups, photo, n } = info[c.slug];
  const url = SITE + '/hotels/' + c.slug + '/', city = dest.ar;
  const areas = groups.map(g => {
    const gr = hg.groups[g], label = (c.areas[g].label || gr.ar);
    const hotels = hg.list.filter(h => h.g === g).map(h =>
      '<li><a href="' + esc(res(h.n)) + '"><b>' + esc(h.ar || h.n) + '</b><span class="en" dir="ltr" lang="en">' + esc(h.n) + '</span>' +
      (h.s > 0 ? '<span class="st"><span aria-hidden="true">' + '★'.repeat(h.s) + '</span><span class="vh">' + h.s + ' نجوم</span></span>' : '') +
      '<span class="go">افتح الفندق في نُزُل ←</span></a></li>').join('\n');
    return '<section class="area" aria-labelledby="g-' + g + '"><h3 id="g-' + g + '">' + esc(label) + '</h3>' +
      (gr.walk ? '<p class="walk">' + esc(gr.walk.ar) + ' <span>· المسافات ووقت المشي تقريبية</span></p>' : '') +
      '<p class="ed">' + esc(c.areas[g].who) + '</p>\n<ul class="hl">\n' + hotels + '\n</ul></section>';
  }).join('\n');
  const main = breadcrumb([['الرئيسية', '/'], ['أدلة الفنادق', '/hotels/'], [city]]) + '\n<article class="card">\n' +
    '<h1>' + esc(c.h1) + '</h1>\n<p class="ed lead">' + esc(c.intro) + '</p>\n' +
    '<figure class="hero"><img src="/img/cities/' + c.slug + '.webp" width="480" height="400" alt="' + esc(c.hero_alt) + '" fetchpriority="high">' +
    '<figcaption>الصورة: <a href="' + esc(photo.link) + '" rel="noopener">' + esc(photo.site) + (photo.by && photo.by !== '—' ? ' · ' + esc(photo.by) : '') + '</a></figcaption></figure>\n' +
    '<section aria-labelledby="areas-h"><h2 id="areas-h">اختر منطقتك</h2>\n' + areas + '\n</section>\n' +
    '<section aria-labelledby="season-h"><h2 id="season-h">متى تسافر</h2><p class="ed">' + esc(c.season) + '</p></section>\n' +
    '<section aria-labelledby="family-h"><h2 id="family-h">للعوائل</h2><p class="ed">' + esc(c.family) + '</p></section>\n' +
    '<section aria-labelledby="faq-h"><h2 id="faq-h">أسئلة شائعة</h2>\n' +
    c.faq.map(f => '<details class="faq"><summary class="ed">' + esc(f.q) + '</summary><p class="ed">' + esc(f.a) + '</p></details>').join('\n') + '\n</section>\n' +
    '<p class="cta"><a class="btn" href="' + esc(res(hg.city)) + '">قارن فنادق ' + esc(city) + ' لتواريخك</a></p>\n' +
    '<section aria-labelledby="rel-h"><h2 id="rel-h">وجهات قريبة</h2><ul class="rel">' +
    c.related.map(r => '<li><a href="' + esc(relLink(r)) + '">فنادق ' + esc(DEST[keyOf(r)].ar) + '</a></li>').join('') + '</ul></section>\n' +
    about(c.reviewed) + '\n</article>';
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url + '#page', url, name: c.title, description: c.description, inLanguage: 'ar', dateModified: c.reviewed,
      isPartOf: { '@id': SITE + '/#site' }, about: { '@id': url + '#dest' }, breadcrumb: { '@id': url + '#bc' }, publisher: { '@id': SITE + '/#org' },
      primaryImageOfPage: { '@type': 'ImageObject', url: SITE + '/img/cities/' + c.slug + '.webp', width: 480, height: 400 } },
    Object.assign({ '@type': 'TouristDestination', '@id': url + '#dest', name: city, alternateName: hg.city },
      WIKI[key] ? { sameAs: ['https://en.wikipedia.org/wiki/' + encodeURIComponent(WIKI[key].replace(/ /g, '_'))] } : {}),
    { '@type': 'BreadcrumbList', '@id': url + '#bc', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'أدلة الفنادق', item: SITE + '/hotels/' },
      { '@type': 'ListItem', position: 3, name: city }] },
    { '@type': 'ItemList', name: 'فنادق مختارة في ' + city, numberOfItems: hg.list.length,
      itemListElement: hg.list.map((h, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Hotel', name: h.ar || h.n, alternateName: h.n } })) }] };
  write('hotels/' + c.slug + '/index.html', page({ title: c.title, description: c.description, url, ld, main }));
  console.log('page', c.slug, '—', hg.list.length, 'hotels in', groups.length, 'groups,', n, 'words', approved(c) ? '' : '(TEXT NOT APPROVED YET: proposal build)');
}

// ---------- hub ----------
{
  const h = site.hub, url = SITE + '/hotels/';
  for (const k of ['title', 'description', 'h1', 'intro']) textRules('hub ' + k, h[k]);
  if (h.title.length > 60 || !h.title.endsWith(' | نُزُل') || h.description.length < 110 || h.description.length > 160) die('hub: title (≤ 60, ending " | نُزُل") or description (110–160 characters) has the wrong length');
  for (const k of ['how_we_choose', 'disclosure']) textRules(k, site[k]);
  const listed = site.groups.flatMap(g => g.slugs);
  for (const s of BUILT) if (!listed.includes(s)) die('hub: ' + s + ' is not in any group of _site.json');
  const hubReviewed = [h.reviewed, ...pages.map(p => p.reviewed)].sort().pop();
  const groupsHtml = site.groups.filter(g => g.slugs.some(s => BUILT.has(s))).map((g, i) =>
    '<section aria-labelledby="hg-' + i + '"><h2 id="hg-' + i + '">' + esc(g.ar) + '</h2><ul class="gl">' +
    g.slugs.filter(s => BUILT.has(s)).map(s => { const c = pages.find(p => p.slug === s);
      return '<li><a href="/hotels/' + s + '/"><img src="/img/cities/' + s + '.webp" width="480" height="400" alt="" loading="lazy">' +
        '<span><b>فنادق ' + esc(DEST[keyOf(s)].ar) + '</b><span>' + esc(firstSentence(c.intro)) + '</span></span></a></li>'; }).join('') +
    '</ul></section>').join('\n');
  const credits = pages.map(c => '<a href="' + esc(info[c.slug].photo.link) + '" rel="noopener">' + esc(info[c.slug].dest.ar) + ' (' + esc(info[c.slug].photo.site) + ')</a>').join(' · ');
  const main = breadcrumb([['الرئيسية', '/'], ['أدلة الفنادق']]) + '\n<article class="card">\n<h1>' + esc(h.h1) + '</h1>\n<p class="lead">' + esc(h.intro) + '</p>\n' +
    groupsHtml + '\n<p class="cred">مصادر الصور: ' + credits + '</p>\n' + about(hubReviewed) + '\n</article>';
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': url + '#page', url, name: h.title, description: h.description, inLanguage: 'ar', dateModified: hubReviewed,
      isPartOf: { '@id': SITE + '/#site' }, breadcrumb: { '@id': url + '#bc' }, publisher: { '@id': SITE + '/#org' }, mainEntity: { '@id': url + '#list' } },
    { '@type': 'BreadcrumbList', '@id': url + '#bc', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'أدلة الفنادق' }] },
    { '@type': 'ItemList', '@id': url + '#list', name: h.h1, numberOfItems: BUILT.size,
      itemListElement: listed.filter(s => BUILT.has(s)).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/hotels/' + s + '/', name: 'فنادق ' + DEST[keyOf(s)].ar })) }] };
  write('hotels/index.html', page({ title: h.title, description: h.description, url, ld, main }));
  info._hub = { reviewed: hubReviewed, listed };
}

// ---------- home footer row (between the markers in index.html) ----------
{
  const s = read('index.html'), A = '<!-- seo:guides -->', B = '<!-- /seo:guides -->';
  const i = s.indexOf(A), j = s.indexOf(B);
  if (i < 0 || j < i) die('index.html: guides markers not found');
  const row = A + '\n    <div class="fl" lang="ar">\n      <b>أدلة الفنادق:</b>\n      <a href="/hotels/">كل الأدلة</a>\n' +
    info._hub.listed.filter(x => BUILT.has(x)).map(x => '      <a href="/hotels/' + x + '/">فنادق ' + esc(DEST[keyOf(x)].ar) + '</a>\n').join('') + '    </div>\n    ' + B;
  const out = s.slice(0, i) + row + s.slice(j + B.length);
  if (out !== s) { fs.writeFileSync(path.join(ROOT, 'index.html'), out); written.push('index.html'); }
}

// ---------- sitemap ----------
{
  const urls = [site.sitemap_other[0], { loc: '/hotels/', lastmod: info._hub.reviewed },
    ...info._hub.listed.filter(s => BUILT.has(s)).map(s => ({ loc: '/hotels/' + s + '/', lastmod: pages.find(p => p.slug === s).reviewed })),
    ...site.sitemap_other.slice(1)];
  for (const u of urls) if (!isDate(u.lastmod)) die('sitemap: bad lastmod for ' + u.loc);
  write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '  <url><loc>' + SITE + u.loc + '</loc><lastmod>' + u.lastmod + '</lastmod></url>').join('\n') + '\n</urlset>\n');
}
console.log('wrote', written.join(', '));
if (PROPOSAL && [site, ...pages].some(o => !approved(o))) console.log('NOTE: proposal build — texts not approved by the owner yet:', [site, ...pages].filter(o => !approved(o)).map(o => o.slug || '_site').join(', '));
