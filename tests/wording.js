// Honest-wording check (no browser needed): NUZUL shows no prices, so the pages must not promise
// a best price, a price comparison done by NUZUL itself, or free cancellation it cannot verify.
// Usage: node tests/wording.js [folder]      (default folder: the repository root)
const fs = require('fs');
const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
// Phrases retired on 24 Nov 2026 with the owner's approved replacements.
const BANNED = [
  'أفضل سعر', 'بأفضل الأسعار', 'قارن أسعار الفنادق', 'أسعار شفافة', "cmp:'قارن الأسعار", "cheaperB:'💲 سعر أوفر'",
  'إلغاء مجاني لمعظم الحجوزات', 'معظم الغرف تتيح الإلغاء المجاني',
  'best price', 'Compare hotel prices', 'Transparent prices', "cmp:'Compare prices", 'Most rooms offer free cancellation',
  // Retired on 24 Nov 2026 (second pass): a 24/7, Arabic-speaking service could not be confirmed for every partner.
  'دعم على مدار الساعة', 'متاحة 24/7', '24/7 support', 'round-the-clock',
  // Retired on 2 Dec 2026 with the Signature design (owner approval «موافق»): claims the code cannot back up.
  'أرخص', 'cheapest', 'Cheapest', 'Lowest price', 'نفس البحث ونفس الفلاتر', 'same search and filters', 'القرب من الحرم.',
  'عرض سعر للمجموعة', 'سعر مجموعة', 'group quote', 'group fare', 'الأكثر خيارات', 'Most choice', 'One Key', 'أسعار خاصة للأعضاء', 'Member-only',
  'حجز آمن', 'Secure booking', 'كثير من الغرف فيها إلغاء مجاني', 'Many rooms offer free cancellation', 'أفخم فنادق', 'بسعر معقول', 'بأسعار معقولة',
  'عادةً أقل', 'بسعر أهدأ', 'New York for less', 'نحدّثها كل أسبوع', 'updated weekly', 'كل أسبوع في قناتنا', 'بسعر ثابت', 'بأسعار واضحة',
  '600 يورو', '€600', 'بنفس السعر', 'خدمة بالعربي', 'Arabic support', 'جهّزنا لك قائمة', 'احجز إقامتك بثقة', 'Book your stay with confidence',
  // Retired on 5 Dec 2026 with the new home page (owner approval «اعتمد», mockup 2): the old two-line title above the search bar.
  'ابحث مرة واحدة،<br>', 'Search once.<br>',
  // Retired on 16 Dec 2026 with the v2 search-first home (owner approval of the v2 direction and the D5 mockups; D4 F1): «باقتك لهذا
  // الموسم» ("your package") as the main heading, and «اختر حجزك» as the search page title. The promise line and «ابحث عن فندق» replace them.
  'باقتك <span>لهذا الموسم</span>', 'Your picks <span>this season</span>', 'اختر <span>حجزك</span>', 'Choose your <span>stay</span>',
  // Retired on 16 Dec 2026 with v2 Stage 3 (owner decision 1: star classes, no currency amounts; D4 F3: one CTA «شوف الفندق»):
  // the $ budget chips and the "Under $100" pick, the price sort, the 💲 badge, the «قيمة ممتازة» group, and the old card CTA.
  "cmp:'شوف الأسعار ←'", "cmp:'See prices →'", "cheaperB:'💲 اقتصادي'", "budget:{eco", "أقل من 100", "Under $100", "$100–250", "100 دولار",
  "'حسب السعر'", "'By price'", "قيمة ممتازة", "'Great value'", "'أسعار أوفر", "'Lower prices"
];
const REQUIRED = [
  ['index.html', '<title>نُزُل — اختر فندقك وقارن بين مواقع الحجز</title>'],
  // v2 (16 Dec 2026): the home's one promise line (its H1), in both languages, and the search sheet's title
  ['index.html', '<span class="nz-pl">قارن مواقع حجز الفنادق</span>'], ['index.html', '<span class="nz-ps">بالعربي، وبدون رسوم من عندنا.</span>'], ['index.html', 'أضف لرحلتك'], ['index.html', '✔ بدون رسوم من عندنا'],
  ['index.html', "h1: 'ابحث عن فندق'"], ['index.html', "h1: 'Find a hotel'"],
  ['index.html', 'content="نُزُل — قارن مواقع حجز الفنادق واحجز بثقة"'],
  ['index.html', 'ابحث مرة وحدة وقارن بين أشهر مواقع الحجز، بدون رسوم من عندنا.'],
  ['index.html', 'شروط كل غرفة، ومنها الإلغاء، تظهر لك في موقع الحجز قبل الدفع.'],
  ['index.html', '<span class="nz-pl">Compare hotel booking sites</span>'], ['index.html', '<span class="nz-ps">In Arabic, with no fees from us.</span>'], ['index.html', '✔ No fees from us'],
  ['index.html', 'The terms of each room, including cancellation, are shown on the booking site before you pay.'],
  ['index.html', '✔ الدعم من موقع الحجز'], ['index.html', 'وطرق التواصل معها في تأكيد حجزك.'],
  ['index.html', '✔ Booking-site support'], ['index.html', 'Contact details are in your booking confirmation.'],
  ['index.html', 'https://nuzultravel.com/og.png?v=20261124'],
  ['results.html', '<title>نُزُل — قارن مواقع حجز الفنادق</title>'],
  // v2 Stage 3 (16 Dec 2026; owner decisions 1, 3 and 6): one CTA per hotel, star classes instead of budgets, the booking-site
  // ordering note, the share link's label, and the honest view/gate fallback for Makkah and Madinah
  ['results.html', "cmp:'شوف الفندق'"], ['results.html', "cmp:'See the hotel'"],
  ['results.html', "cls:{5:'5★ فاخر',4:'4★ متوسط',3:'3★ اقتصادي'}"], ['results.html', "cls:{5:'5★ Luxury',4:'4★ Mid-range',3:'3★ Economy'}"],
  ['results.html', "order:'بالترتيب الأبجدي، والعمولة لا تغيّر الترتيب.'"], ['results.html', "order:'In alphabetical order; commission doesn’t change it.'"],
  ['results.html', "share:'أرسلها لأهلك'"], ['results.html', "gate:'الإطلالة وأقرب باب: تحقّق منهما في موقع الحجز'"],
  ['manifest.webmanifest', '"name": "نُزُل — قارن مواقع حجز الفنادق"']
];
const FILES = ['index.html', 'results.html', 'manifest.webmanifest', 'home.js', 'extras.js', 'business.js', 'polish.js', 'guide.html', 'guide.js'];
let pass = 0; const fails = [];
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
for (const f of FILES) {
  const s = read(f);
  for (const b of BANNED) { if (s.includes(b)) fails.push(f + ' still contains retired wording: ' + b); else pass++; }
}
for (const [f, r] of REQUIRED) { if (read(f).includes(r)) pass++; else fails.push(f + ' is missing approved wording: ' + r); }
// Customer contact is by email only (owner decision, 24 Nov 2026): no WhatsApp chat link or phone number in the pages.
// v2 Stage 3 (owner decision 6, 16 Dec 2026): the one WhatsApp link allowed is the share link «أرسلها لأهلك» on the results page,
// https://wa.me/?text=… with no phone number (share only, not support). Any other wa.me or WhatsApp address still fails here.
for (const f of ['index.html', 'results.html', 'privacy.html', 'home.js', 'business.js']) {
  const s = read(f), wa = s.match(/wa\.me\/[^'"\s<>)]*|api\.whatsapp\.com[^'"\s<>)]*|whatsapp:\/\/[^'"\s<>)]*/gi) || [];
  const bad = wa.filter(u => !(f === 'results.html' && u === 'wa.me/?text='));
  if (bad.length || /971504113342|\+?971\s?50\s?411/.test(s)) fails.push(f + ' still contains a WhatsApp chat link or the phone number: ' + bad.join(' ')); else pass++;
}
{ const s = read('results.html'), m = s.match(/function waLink\(h, d\)\{[\s\S]*?\n  \}/);
  // the share text holds the NUZUL page link only (shareUrl builds it from the canonical address), never a partner link
  if (m && /return 'https:\/\/wa\.me\/\?text=' \+ encodeURIComponent\(L\.shareT\([^)]*\) \+ shareUrl\(h\)\);/.test(m[0]) && !/NUZUL\.|\.bk|\.hc|\.ex|\.ag|href/.test(m[0])) pass++;
  else fails.push('results.html: the WhatsApp share link must carry the NUZUL page link only (shareUrl), never a partner link'); }
if (read('results.html').includes('id="mailBtn" href="mailto:info@nuzultravel.com"')) pass++; else fails.push('results.html: email contact button missing');
try { JSON.parse(read('manifest.webmanifest')); pass++; } catch (e) { fails.push('manifest.webmanifest is not valid JSON'); }
if (fs.existsSync(path.join(root, 'og.png')) && fs.statSync(path.join(root, 'og.png')).size > 20000) pass++; else fails.push('og.png missing or too small');
// Marketing sources are not part of the published site, so they are checked only where they exist (the repository):
// the ending texts of the videos, the launch images and the profile covers follow the same rule as the pages.
let extra = 0;
for (const f of ['studio/scripts/videos.json', 'studio/scripts/overlays.py',
  'studio/graphics/launch.html', 'studio/graphics/cover.html', 'studio/graphics/snap_cover.html']) {
  if (!fs.existsSync(path.join(root, f))) continue;
  const s = read(f);
  for (const b of ['أفضل سعر', 'بأفضل الأسعار', 'قارن الأسعار واحجز', 'قارن أسعار الفنادق', 'أرخص']) {
    extra++;
    if (s.includes(b)) fails.push(f + ' still contains retired wording: ' + b); else pass++;
  }
}
// Second layer (audit of 14 Dec 2026): the core rule in EVERY published page and script, ignoring letter case and
// the hamza spelling, so "Best Price", "LOWEST PRICE", «ارخص» or a claim in a file outside FILES cannot slip through.
const PUBLISHED = fs.readdirSync(root).filter(f => /\.(html|js|webmanifest)$/.test(f)).sort();
const PATTERNS = [/[أا]رخص/, /[أا]قل (سعر|ال[أا]سعار)/, /cheapest/i, /lowest\s+price/i, /best\s+price/i, /price\s+guarantee/i,
  /official\s+partner/i, /شريك (ال)?رسمي|الشريك الرسمي/, /official\s+site/i, /الموقع الرسمي/];
for (const f of PUBLISHED) {
  const s = read(f);
  for (const re of PATTERNS) { if (re.test(s)) fails.push(f + ' contains a claim NUZUL does not make: ' + re); else pass++; }
}
fails.forEach(x => console.log('FAIL', x));
console.log('total', FILES.length * BANNED.length + REQUIRED.length + 2 + 6 + 1 + extra + PUBLISHED.length * PATTERNS.length, 'pass', pass);
if (fails.length) process.exitCode = 1;
