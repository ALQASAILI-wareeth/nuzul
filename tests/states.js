// نُزُل — مراجعة كل الحالات (4 ديسمبر، طلب المدقق: «لا تعتبر نجاح axe وحده دليلاً كافياً»)
// الكيبورد (التنقل، وضوح التركيز، النوافذ، الأسهم في التقويم)، قارئ الشاشة (الأسماء، العناوين، المعالم، الإعلانات)،
// تكبير النص 200% وإعادة التدفق على 320px ومسافات النص (WCAG 1.4.12)، الحركة عند التمرير، والشبكة البطيئة والمقطوعة.
// التشغيل: BASE=http://localhost:8765 node tests/states.js
const p = require(process.env.PUPPETEER || 'puppeteer-core');
const B = process.env.BASE || 'http://localhost:8765';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = []; const ok = (n, c, x) => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' :: ' + x : ''));
const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const inDays = k => { const d = new Date(); d.setDate(d.getDate() + k); return ymd(d); };
const CI = inDays(20), CO = inDays(23);
const RES = '/results.html?d=Dubai&n=' + encodeURIComponent('دبي') + '&ci=' + CI + '&co=' + CO + '&a=2&r=1';
const GUIDE = '/guide.html#h=Palace%20Downtown&ha=' + encodeURIComponent('بالاس داون تاون') + '&c=Dubai&cr=' + encodeURIComponent('دبي') + '&ci=' + CI + '&co=' + CO + '&ad=2&rm=1';
const J = JSON.stringify;

(async () => {
  const b = await p.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  // net: 'ok' (ويكيبيديا ترد فاضي)، 'slow' (ترد بعد 4 ثواني)، 'down' (كل طلب خارجي يفشل)
  async function page(o = {}) {
    const { w = 390, h = 844, mobile = w < 900, lang = 'ar', theme = 'light', motion = 'reduce', net = 'ok', seed } = o;
    const cx = await b.createBrowserContext(); const pg = await cx.newPage(); pg._e = []; pg._cx = cx;
    pg.on('pageerror', e => pg._e.push(String(e.message).split('\n')[0].slice(0, 90)));
    await pg.evaluateOnNewDocument((lang, theme, seed) => { try {
      localStorage.setItem('nuzul_lang', lang); localStorage.setItem('nuzul_theme', theme); localStorage.setItem('nuzul_a2hs_off', '1');
      if (seed) Object.keys(seed).forEach(k => localStorage.setItem(k, seed[k])); } catch (e) {} }, lang, theme, seed || null);
    await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: motion }]);
    await pg.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: mobile });
    await pg.setRequestInterception(true);
    pg.on('request', async r => { const u = r.url();
      if (u.startsWith(B) || u.startsWith('data:')) return r.continue();
      if (net !== 'down' && /wikipedia\.org\/w\/api|commons\.wikimedia\.org\/w\/api/.test(u)) {
        if (net === 'slow') await sleep(4000);
        try { return await r.respond({ status: 200, headers: H, body: '{"query":{"pages":{}}}' }); } catch (e) { return; }
      }
      r.abort(); });
    return pg;
  }
  const go = async (pg, u, wait = 700) => { await pg.goto(B + u, { waitUntil: 'load' }); await sleep(wait); };
  const close = async pg => { try { await pg._cx.close(); } catch (e) {} };

  // ---------- 1) قارئ الشاشة: كل زر ورابط وحقل له اسم، عنوان رئيسي واحد بدون قفز مستويات، ومعالم الصفحة ----------
  async function axNames(pg) {
    const snap = await pg.accessibility.snapshot({ interestingOnly: true });
    const bad = []; const NEED = /^(button|link|textbox|combobox|checkbox|radio|switch|tab|menuitem|slider|spinbutton|listbox|searchbox|option)$/;
    (function walk(n) { if (!n) return; if (NEED.test(n.role) && !String(n.name || '').trim()) bad.push(n.role + (n.value ? '=' + String(n.value).slice(0, 20) : '')); (n.children || []).forEach(walk); })(snap);
    return bad;
  }
  const struct = pg => pg.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return (r.width || r.height) && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[hidden],[inert]'); };
    const L0 = document.documentElement.lang, own = e => ((e.closest('[lang]') || document.documentElement).getAttribute('lang') || L0) === L0;
    const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(vis).filter(own).map(e => +e.tagName[1]);
    const other = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(vis).filter(e => !own(e)).map(e => e.closest('[lang]').getAttribute('lang'));
    let jump = ''; for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) { jump = hs[i - 1] + '→' + hs[i]; break; }
    return { h1: hs.filter(x => x === 1).length, first: hs[0], jump, otherLang: [...new Set(other)], main: document.querySelectorAll('main,[role=main]').length,
      header: !!document.querySelector('body > header, header:not(article header):not(section header)'), footer: !!document.querySelector('footer'),
      lang: document.documentElement.lang, dir: document.documentElement.dir };
  });
  for (const [label, u, lang] of [['home', '/', 'ar'], ['home', '/#en', 'en'], ['results', RES, 'ar'], ['results', RES, 'en'], ['trip guide', GUIDE, 'ar'], ['trip guide', GUIDE + '&l=en', 'en'], ['privacy', '/privacy.html', 'ar'], ['privacy', '/privacy.html', 'en']]) {
    const pg = await page({ lang }); await go(pg, u, 900);
    const bad = await axNames(pg), s = await struct(pg);
    ok('screen reader | ' + label + ' ' + lang + ': every button, link and field has a name', bad.length === 0, J(bad.slice(0, 8)));
    ok('screen reader | ' + label + ' ' + lang + ': one main heading, no skipped heading levels, one main region, header and footer, page language set',
      s.h1 === 1 && s.first === 1 && !s.jump && s.main === 1 && s.header && s.footer && s.lang === lang && s.dir === (lang === 'ar' ? 'rtl' : 'ltr'), J(s));
    await close(pg);
  }

  // ---------- 2) الكيبورد: كل عنصر يوصله Tab له علامة تركيز واضحة وما يغطيه الشريط العلوي أو السفلي (WCAG 2.4.7 و 2.4.11) ----------
  async function tabWalk(pg, max) {
    await pg.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    const seen = new Set(), bad = [], hidden = [], covered = []; let reached = '';
    for (let i = 0; i < max; i++) {
      await pg.keyboard.press('Tab'); await sleep(25);
      const f = await pg.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null;
        const id = e.id || (e.getAttribute('data-n') ? 'nav-' + e.getAttribute('data-n') : '') || (e.tagName.toLowerCase() + '.' + String(e.className || '').split(' ')[0] + ':' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 18));
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1) || (s.boxShadow && s.boxShadow !== 'none');
        const shown = r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0.1;
        // التركيز مغطى؟ نفحص نقاط داخل العنصر: لازم وحدة منها على الأقل تكون العنصر نفسه أو داخله
        let vis = false; const pts = [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]];
        for (const [a, c] of pts) { const x = r.left + r.width * a, y = r.top + r.height * c; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
          const t = document.elementFromPoint(x, y); if (t && (t === e || e.contains(t) || t.contains(e))) { vis = true; break; } }
        return { id, ring, shown, vis, privacy: /privacy\.html$/.test(e.getAttribute('href') || '') };
      });
      if (!f) continue;
      if (f.privacy) reached = 'privacy';
      if (seen.has(f.id)) continue; seen.add(f.id);
      if (!f.shown) hidden.push(f.id); else if (!f.ring) bad.push(f.id); else if (!f.vis) covered.push(f.id);
    }
    return { n: seen.size, bad, hidden, covered, reached };
  }
  // صفحات (5 ديسمبر مساءً): الرئيسية شاشة وحدة بدون تذييل، والتذييل (ورابط الخصوصية) في «المزيد» وصفحات الأقسام
  for (const [label, u, o, max, needPrivacy] of [['home phone ar', '/', { lang: 'ar' }, 160, false], ['home desktop en', '/#en', { lang: 'en', w: 1366, h: 900 }, 160, false],
      ['more phone ar', '/?p=m#more', { lang: 'ar' }, 120, true], ['more desktop en', '/?p=m#more', { lang: 'en', w: 1366, h: 900 }, 120, true],
      ['results phone ar', RES, { lang: 'ar' }, 120, false], ['results desktop ar', RES, { lang: 'ar', w: 1366, h: 900 }, 120, false], ['trip guide phone ar', GUIDE, { lang: 'ar' }, 40, true]]) {
    for (const theme of ['light', 'dark']) {
      const pg = await page(Object.assign({ theme }, o)); await go(pg, u, 900);
      const r = await tabWalk(pg, max);
      ok('keyboard | ' + label + ' ' + theme + ': every focusable item shows a focus ring, none is invisible or hidden behind a bar (' + r.n + ' items)',
        r.n >= 15 && !r.bad.length && !r.hidden.length && !r.covered.length && (!needPrivacy || r.reached === 'privacy'), J({ noRing: r.bad.slice(0, 6), invisible: r.hidden.slice(0, 6), covered: r.covered.slice(0, 6), reachedFooter: r.reached }));
      await close(pg);
    }
  }

  // ---------- 3) النوافذ من الكيبورد: التواريخ (مع الأسهم)، النزلاء والأعمار، صفحة الفندق، تعديل البحث، الفلاتر ----------
  const inPanel = (pg, sel) => pg.evaluate(sel => { const p = document.querySelector(sel); return !!(p && !p.hidden && p.contains(document.activeElement)); }, sel);
  async function trap(pg, sel, n = 30) { let leaks = 0; for (let i = 0; i < n; i++) { await pg.keyboard.press('Tab'); await sleep(15); if (!(await inPanel(pg, sel))) leaks++; } for (let i = 0; i < 8; i++) { await pg.keyboard.down('Shift'); await pg.keyboard.press('Tab'); await pg.keyboard.up('Shift'); await sleep(15); if (!(await inPanel(pg, sel))) leaks++; } return leaks; }
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, lang === 'en' ? '/#en' : '/', 900);
    await pg.evaluate(() => { location.hash = 'search'; }); await sleep(400);  // شريط الحجز في صفحة «بحث»
    // التواريخ
    await pg.focus('#sgxHD'); await pg.keyboard.press('Enter'); await sleep(400);
    const dlg = await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'); return p && !p.hidden ? { role: p.getAttribute('role'), modal: p.getAttribute('aria-modal'), name: p.getAttribute('aria-label') || (p.getAttribute('aria-labelledby') && (document.getElementById(p.getAttribute('aria-labelledby')) || {}).textContent) || '' } : null; });
    const inside = await inPanel(pg, '.sgx-panel'), leaks = await trap(pg, '.sgx-panel');
    // الأسهم: يوم لقدام (في العربي السهم اليسار = اليوم التالي)
    const d0 = await pg.evaluate(() => { const d = [...document.querySelectorAll('.sgx-panel .sgx-d:not([disabled])')][3]; if (!d) return ''; d.focus(); return d.getAttribute('data-d'); });
    await pg.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight'); await sleep(120);
    const d1 = await pg.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-d'));
    await pg.keyboard.press('ArrowDown'); await sleep(120);
    const d2 = await pg.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-d'));
    const plus = (s, k) => { const a = s.split('-').map(Number), d = new Date(a[0], a[1] - 1, a[2] + k, 12); return ymd(d); };
    await pg.keyboard.press('Escape'); await sleep(350);
    const back = await pg.evaluate(() => ({ closed: document.querySelector('.sgx-panel').hidden, focus: document.activeElement && document.activeElement.id }));
    ok('keyboard | dates ' + lang + ': opens as a named modal dialog, focus moves in and stays in, arrows move by day and week, Escape closes and focus returns',
      dlg && dlg.role === 'dialog' && dlg.modal === 'true' && String(dlg.name).trim() && inside && leaks === 0 && d0 && d1 === plus(d0, 1) && d2 === plus(d1, 7) && back.closed && back.focus === 'sgxHD', J({ dlg, inside, leaks, d0, d1, d2, back }));
    // النزلاء: نضيف طفلين من الكيبورد، ونشوف أسماء الأعمار، وإن الإغلاق يرجّع التركيز
    await pg.focus('#sgxHG'); await pg.keyboard.press('Enter'); await sleep(400);
    for (let i = 0; i < 2; i++) { await pg.evaluate(() => { const bt = document.querySelector('.sgx-panel .sgx-row[data-k="kids"] button[data-s="1"]'); bt && bt.focus(); }); await pg.keyboard.press('Enter'); await sleep(200); }
    const g = await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'); const sel = [...p.querySelectorAll('select')];
      return { kids: (p.querySelector('.sgx-row[data-k="kids"] output') || {}).textContent, ages: sel.length,
        named: sel.every(s => (s.labels && s.labels.length && s.labels[0].textContent.trim()) || s.getAttribute('aria-label') || s.getAttribute('aria-labelledby')),
        live: !!p.querySelector('output[aria-live]') }; });
    const kf = await pg.evaluate(() => { const a = document.activeElement; return !!(a && a.closest('.sgx-row[data-k="kids"]') && a.getAttribute('data-s') === '1'); });
    const gl = await trap(pg, '.sgx-panel', 20);
    await pg.keyboard.press('Escape'); await sleep(350);
    const miss = await pg.evaluate(() => { const p = document.querySelector('.sgx-panel'), er = document.getElementById('sgxErr'), a = document.activeElement;
      return { open: !p.hidden, err: !!(er && !er.hidden && er.getAttribute('role') === 'alert' && er.textContent.trim()), onAge: !!(a && a.tagName === 'SELECT' && a.getAttribute('aria-invalid') === 'true') }; });
    await pg.evaluate(() => { [...document.querySelectorAll('.sgx-panel select')].forEach((s, i) => { s.value = String(4 + i); s.dispatchEvent(new Event('change', { bubbles: true })); }); }); await sleep(200);
    await pg.keyboard.press('Escape'); await sleep(400);
    const gb = await pg.evaluate(() => ({ closed: document.querySelector('.sgx-panel').hidden, focus: document.activeElement && document.activeElement.id }));
    ok('keyboard | guests ' + lang + ': children added from the keyboard (focus stays on the + button), each age list has a name, counts are announced, focus stays in the panel',
      g.kids === '2' && g.ages === 2 && g.named && g.live && kf && gl === 0, J({ g, keptFocus: kf, leaks: gl }));
    ok('keyboard | guests ' + lang + ': Escape with a missing age keeps the panel open, announces the error and moves to the first missing age; once filled, Escape closes and focus returns',
      miss.open && miss.err && miss.onAge && gb.closed && gb.focus === 'sgxHG', J({ miss, gb }));
    await close(pg);
  }
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, RES + (lang === 'en' ? '#en' : ''), 1100);
    // صفحة الفندق من زر «قارن» داخل البطاقة
    await pg.evaluate(() => { const c = document.querySelectorAll('.hc .cmp')[1]; c && c.focus(); }); await pg.keyboard.press('Enter'); await sleep(900);
    const sh = await pg.evaluate(() => { const d = document.querySelector('#sh [role=dialog]'); const lb = d && d.getAttribute('aria-labelledby');
      return { open: !document.getElementById('sh').hidden, modal: d && d.getAttribute('aria-modal'), name: lb && (document.getElementById(lb) || {}).textContent, inside: document.getElementById('sh').contains(document.activeElement) }; });
    const sl = await trap(pg, '#sh', 25);
    await pg.keyboard.press('Escape'); await sleep(600);
    const sb = await pg.evaluate(() => ({ closed: document.getElementById('sh').hidden, cmp: !!(document.activeElement && document.activeElement.classList.contains('cmp')) }));
    ok('keyboard | hotel page ' + lang + ': opens from the card’s compare button as a named modal dialog, focus stays in, Escape closes and returns to the card',
      sh.open && sh.modal === 'true' && String(sh.name || '').trim() && sh.inside && sl === 0 && sb.closed && sb.cmp, J({ sh, leaks: sl, sb }));
    // تعديل البحث والفلاتر: حالة مفتوح/مسكّر معلنة
    const e0 = await pg.evaluate(() => document.getElementById('editBtn').getAttribute('aria-expanded'));
    await pg.focus('#editBtn'); await pg.keyboard.press('Enter'); await sleep(300);
    const e1 = await pg.evaluate(() => ({ x: document.getElementById('editBtn').getAttribute('aria-expanded'), on: document.getElementById('eform').classList.contains('on') }));
    ok('keyboard | results ' + lang + ': "edit search" opens from the keyboard and says whether it is open', e1.on && e0 === 'false' && e1.x === 'true', J({ e0, e1 }));
    await pg.focus('#fToggle'); const f0 = await pg.evaluate(() => document.getElementById('fToggle').getAttribute('aria-expanded'));
    await pg.keyboard.press('Enter'); await sleep(250); const f1 = await pg.evaluate(() => document.getElementById('fToggle').getAttribute('aria-expanded'));
    if (f1 === 'false') { await pg.focus('#fToggle'); await pg.keyboard.press('Enter'); await sleep(250); }
    const chip0 = await pg.evaluate(() => { const c = [...document.querySelectorAll('#starChips button')].filter(x => x.offsetParent)[2]; if (!c) return null; c.focus(); return [c.textContent, c.getAttribute('aria-pressed')]; });
    await pg.keyboard.press('Space'); await sleep(400);
    const chip1 = await pg.evaluate(() => { const a = document.activeElement; return a && a.closest('#starChips') ? [a.textContent, a.getAttribute('aria-pressed')] : null; });
    ok('keyboard | results ' + lang + ': the filters panel toggle says open/closed; a filter toggles with Space, says whether it is on, and keeps focus after the list redraws',
      f0 !== f1 && chip0 && chip1 && chip0[0] === chip1[0] && chip0[1] === 'false' && chip1[1] === 'true', J({ f0, f1, chip0, chip1 }));
    ok('keyboard | results ' + lang + ': no page errors', pg._e.length === 0, pg._e[0] || '');
    await close(pg);
  }
  // المحتوى اللي ينطوي: «حول الفندق»، قائمة الشركات، حقوق الصور
  { const pg = await page({ lang: 'ar' }); await go(pg, RES, 1100);
    await pg.evaluate(() => document.querySelectorAll('.hc')[1].click()); await sleep(900);
    const st = async () => pg.evaluate(() => ({ x: document.getElementById('pmh').getAttribute('aria-expanded'), hid: document.getElementById('pml').hidden,
      tab: [...document.querySelectorAll('#pml a')].filter(a => a.offsetParent !== null).length }));
    const a0 = await st(); await pg.focus('#pmh'); await pg.keyboard.press('Enter'); await sleep(300); const a1 = await st(); await pg.keyboard.press('Enter'); await sleep(300); const a2 = await st();
    ok('collapsible | "around the hotel": says open/closed, its links are reachable only while open', a0.x === 'false' && a0.hid && a0.tab === 0 && a1.x === 'true' && !a1.hid && a1.tab > 0 && a2.x === 'false' && a2.hid && a2.tab === 0, J([a0, a1, a2]));
    await close(pg); }
  // صفحات (5 ديسمبر مساءً): طلب الشركات وحقوق الصور صاروا في صفحاتهم (#business مفتوح من البداية، و#luxury)
  { const pg = await page({ lang: 'ar' }); await go(pg, '/?p=b#business', 900);
    const fold = await pg.evaluate(() => { const f = document.querySelector('#business .nz-fold'); if (!f) return null; f.scrollIntoView({ block: 'center' }); f.focus(); return f.getAttribute('aria-expanded'); });
    await pg.keyboard.press('Enter'); await sleep(300);
    const fold1 = await pg.evaluate(() => { const f = document.querySelector('#business .nz-fold'); return f && f.getAttribute('aria-expanded'); });
    await go(pg, '/?p=l#luxury', 900);
    const det = await pg.evaluate(() => { const s = document.getElementById('lxCredH'); if (!s) return null; s.scrollIntoView({ block: 'center' }); s.focus(); return s.parentElement.open; });
    await pg.keyboard.press('Enter'); await sleep(200);
    const det1 = await pg.evaluate(() => document.getElementById('lxCredH').parentElement.open);
    ok('collapsible | business form and image credits open from the keyboard and say so', fold !== null && fold !== fold1 && det === false && det1 === true, J({ fold, fold1, det, det1 }));
    await close(pg); }

  // ---------- 4) الرسائل: خطأ البحث يُقرأ لقارئ الشاشة ويرتبط بالحقل (WCAG 3.3.1 و 4.1.3) ----------
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, lang === 'en' ? '/#en' : '/', 900);
    await pg.evaluate(() => { location.hash = 'search'; }); await sleep(400);  // شريط الحجز في صفحة «بحث»
    await pg.evaluate(() => document.getElementById('go').click()); await sleep(300);
    const er = await pg.evaluate(() => { const e = document.getElementById('err'), d = document.getElementById('dest'), s = getComputedStyle(e);
      return { text: e.textContent.trim(), shown: s.display !== 'none' && e.getBoundingClientRect().height > 0, live: e.getAttribute('role') === 'alert' || /polite|assertive/.test(e.getAttribute('aria-live') || ''),
        focus: document.activeElement === d, invalid: d.getAttribute('aria-invalid'), desc: (d.getAttribute('aria-describedby') || '').split(' ').includes('err') }; });
    await pg.type('#dest', lang === 'ar' ? 'دبي' : 'Dubai'); await sleep(250);
    const er2 = await pg.evaluate(() => ({ invalid: document.getElementById('dest').getAttribute('aria-invalid') }));
    ok('messages | search error ' + lang + ': shown, announced (live region), tied to the destination field, and cleared once the field is filled',
      er.text && er.shown && er.live && er.focus && er.invalid === 'true' && er.desc && er2.invalid !== 'true', J({ er, er2 }));
    await close(pg);
  }
  // وجهة غير معروفة: رسالة واضحة واقتراحات، بدون أخطاء
  { const pg = await page({ lang: 'ar' }); await go(pg, '/results.html?d=Qwxzvbnmlk&ci=' + CI + '&co=' + CO, 1100);
    const u = await pg.evaluate(() => { const q = [...document.querySelectorAll('.qbox, #qbox, [role=status]')].find(x => x.offsetParent && x.textContent.trim()); return { msg: q ? q.textContent.trim().slice(0, 80) : '', role: q ? (q.getAttribute('role') || q.getAttribute('aria-live') || '') : '' }; });
    ok('messages | unknown destination: a clear message is shown and announced, no page errors', u.msg && /status|polite|alert/.test(u.role) && pg._e.length === 0, J(u) + ' ' + (pg._e[0] || ''));
    await close(pg); }
  // B-16: «تعديل البحث» في النتائج والوجهة فاضية: «تحديث» يعرض رسالة تُقرأ، مربوطة بالخانة، وتختفي أول ما يكتب
  for (const lang of ['ar', 'en']) {
    const pg = await page({ lang }); await go(pg, RES, 900);
    await pg.evaluate(() => { document.getElementById('editBtn').click(); document.getElementById('e_dest').value = '  '; }); await sleep(200);
    await pg.evaluate(() => document.getElementById('e_go').click()); await sleep(250);
    const er = await pg.evaluate(() => { const e = document.getElementById('e_err'), d = document.getElementById('e_dest');
      return { text: e.textContent.trim(), shown: !e.hidden && e.getBoundingClientRect().height > 0, live: e.getAttribute('role') === 'status' && e.getAttribute('aria-live') === 'polite',
        focus: document.activeElement === d, invalid: d.getAttribute('aria-invalid'), desc: (d.getAttribute('aria-describedby') || '').split(' ').includes('e_err'), url: location.search.includes('d=Dubai') }; });
    await pg.type('#e_dest', lang === 'ar' ? 'باريس' : 'Paris'); await sleep(200);
    const er2 = await pg.evaluate(() => ({ hidden: document.getElementById('e_err').hidden, invalid: document.getElementById('e_dest').getAttribute('aria-invalid') }));
    const want = lang === 'ar' ? 'اكتب المدينة اللي تبي تسافر لها.' : 'Type the city you want to visit.';
    ok('messages | B-16 edit search with no destination ' + lang + ': a short message is shown and announced, tied to the field, the search is unchanged, and the message goes once the field is filled',
      er.text === want && er.shown && er.live && er.focus && er.invalid === 'true' && er.desc && er.url && er2.hidden && er2.invalid !== 'true', J({ er, er2 }));
    await close(pg);
  }
  // B-17: Favourites and My trips opened from the bottom bar by keyboard: Escape (and Back) returns focus to that bottom-bar item
  for (const [u, k, how] of [['/', 'fav', 'Escape'], ['/', 'trips', 'Escape'], ['/', 'fav', 'Back'], [RES, 'trips', 'Escape']]) {
    const pg = await page({ lang: 'ar' }); await go(pg, u, 900);
    await pg.focus('#sgxNav a[data-n="' + k + '"]'); await pg.keyboard.press('Enter'); await sleep(500);
    const inView = await pg.evaluate(() => { const v = document.getElementById('sgxView'); return !!v && !v.hidden && v.contains(document.activeElement); });
    if (how === 'Escape') await pg.keyboard.press('Escape'); else await pg.evaluate(() => history.back());
    await sleep(600);
    const r = await pg.evaluate(k => { const a = document.activeElement, v = document.getElementById('sgxView');
      return { closed: !v || v.hidden, onItem: !!(a && a.matches && a.matches('#sgxNav a[data-n="' + k + '"]')), active: a ? (a.id || a.tagName) : '' }; }, k);
    ok('keyboard | B-17 ' + k + ' on ' + (u === '/' ? 'home' : 'results') + ': after ' + how + ' focus returns to its bottom-bar item (not to the page start)', inView && r.closed && r.onItem && pg._e.length === 0, J({ inView, r }) + ' ' + (pg._e[0] || ''));
    await close(pg);
  }
  // المفضلة ورحلاتي فاضية: نص يشرح وزر يرجّع للبحث
  for (const k of ['fav', 'trips']) {
    const pg = await page({ lang: 'ar' }); await go(pg, '/', 900);
    await pg.evaluate(k => document.querySelector('#sgxNav [data-n="' + k + '"]').click(), k); await sleep(500);
    const v = await pg.evaluate(() => { const v = document.getElementById('sgxView'); const a = [...v.querySelectorAll('a,button')].filter(x => x.offsetParent && !x.classList.contains('sgx-vback'));
      return { text: v.textContent.replace(/\s+/g, ' ').trim().length, act: a.length, focus: v.contains(document.activeElement), cur: (document.querySelector('#sgxNav [aria-current]') || { getAttribute: () => '' }).getAttribute('data-n') }; });
    ok('empty state | ' + k + ': explains what goes here, offers a way back to search, focus moves into the view, nav marks the current tab',
      v.text > 30 && v.act >= 1 && v.focus && v.cur === k, J(v));
    await close(pg);
  }

  // ---------- 5) تكبير 200% وإعادة التدفق على 320px (WCAG 1.4.4 و 1.4.10) ومسافات النص (1.4.12) ----------
  const clipped = (pg, spacing, en) => pg.evaluate((spacing, en) => {
    if (spacing) { const s = document.createElement('style'); s.textContent = '*:not(svg):not(svg *){line-height:1.5 !important;word-spacing:.16em !important;' + (en ? 'letter-spacing:.12em !important;' : '') + '} p{margin-bottom:2em !important}'; document.head.appendChild(s); }
    return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
      const de = document.documentElement, over = de.scrollWidth - de.clientWidth, bad = [];
      for (const e of document.querySelectorAll('body *')) {
        if (!e.childNodes.length || e.closest('[hidden],[inert],[aria-hidden="true"],svg,script,style,noscript,select,option,datalist')) continue;
        const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
        const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') continue;
        const r = e.getBoundingClientRect(); if (r.width <= 1 || r.height <= 1) continue;
        if ((s.clip && s.clip !== 'auto') || /inset\(50%\)/.test(s.clipPath || '')) continue;
        const ox = /hidden|clip/.test(s.overflowX), oy = /hidden|clip/.test(s.overflowY);
        if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' && s.webkitLineClamp) continue;
        if ((ox && e.scrollWidth > e.clientWidth + 2) || (oy && e.scrollHeight > e.clientHeight + 2)) bad.push((e.id || e.tagName.toLowerCase() + '.' + String(e.className || '').split(' ')[0]) + ':' + e.textContent.trim().slice(0, 16));
      }
      res({ over, bad: [...new Set(bad)].slice(0, 8) }); })));
  }, spacing, en);
  for (const [label, u] of [['home', '/'], ['results', RES], ['trip guide', GUIDE], ['privacy', '/privacy.html']]) {
    for (const lang of ['ar', 'en']) {
      const uu = lang === 'en' ? (u === '/' ? '/#en' : u.includes('#') ? u + '&l=en' : u + (u.includes('?') ? '#en' : '#en')) : u;
      for (const [w, h, what] of [[320, 640, 'reflow at 320px'], [683, 384, '200% zoom of a 1366px screen']]) {
        const pg = await page({ lang, w, h, mobile: w < 400 }); await go(pg, uu, 900);
        const r = await clipped(pg, false, lang === 'en');
        ok('zoom | ' + label + ' ' + lang + ' ' + what + ': no sideways scrolling, no cut-off text', r.over <= 0 && r.bad.length === 0, J(r));
        await close(pg);
      }
      const pg = await page({ lang }); await go(pg, uu, 900);
      const r = await clipped(pg, true, lang === 'en');
      ok('text spacing | ' + label + ' ' + lang + ': with WCAG 1.4.12 spacing (line 1.5, words .16em' + (lang === 'en' ? ', letters .12em' : '') + ', paragraphs 2em) nothing is cut off or scrolls sideways', r.over <= 0 && r.bad.length === 0, J(r));
      await close(pg);
    }
  }

  // ---------- 6) الحركة: الأقسام اللي تظهر مع التمرير تظهر كلها، ومع «تقليل الحركة» تظهر فوراً ----------
  for (const motion of ['no-preference', 'reduce']) {
    const pg = await page({ lang: 'ar', motion }); await go(pg, '/', 900);
    const H0 = await pg.evaluate(() => document.documentElement.scrollHeight);
    if (motion === 'reduce') { const z = await pg.evaluate(() => [...document.querySelectorAll('section')].filter(s => +getComputedStyle(s).opacity < 0.99).length); ok('motion | reduce: every section is fully visible at once, nothing waits for scrolling', z === 0, 'hidden sections: ' + z); }
    for (let y = 0; y <= H0; y += 500) { await pg.evaluate(y => window.scrollTo(0, y), y); await sleep(140); }
    await sleep(900);
    const left = await pg.evaluate(() => [...document.querySelectorAll('section')].filter(s => s.offsetParent && +getComputedStyle(s).opacity < 0.99).map(s => s.id || s.className).slice(0, 5));
    ok('motion | ' + motion + ': after scrolling the whole page, no section is left faded or invisible', left.length === 0, J(left));
    await close(pg);
  }

  // ---------- 7) الشبكة: بطيئة (صور ويكيبيديا تتأخر 4 ثواني) ومقطوعة (كل طلب خارجي يفشل) ----------
  for (const net of ['slow', 'down']) {
    for (const [label, u] of [['results', RES], ['home', '/'], ['trip guide', GUIDE]]) {
      const pg = await page({ lang: 'ar', net }); const t0 = Date.now();
      await pg.goto(B + u, { waitUntil: 'domcontentloaded' }); await sleep(1200);
      const early = await pg.evaluate(() => ({ cards: document.querySelectorAll('.hc').length, h1: (document.querySelector('h1') || {}).textContent || '' }));
      await sleep(net === 'slow' ? 4200 : 600);
      const s = await pg.evaluate(() => ({ broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.offsetParent && getComputedStyle(i).visibility !== 'hidden' && !i.closest('.noimg')).map(i => (i.getAttribute('src') || '').slice(0, 40)),
        noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).length, cards: document.querySelectorAll('.hc').length }));
      const needCards = label === 'results';
      ok('network | ' + net + ' | ' + label + ': content shows straight away' + (needCards ? ' (hotel cards before photos)' : '') + ', no broken image icons, every image has alt text, no page errors',
        early.h1.trim() && (!needCards || early.cards > 5) && s.broken.length === 0 && s.noAlt === 0 && pg._e.length === 0, J({ early, s, ms: Date.now() - t0, err: pg._e[0] }));
      await close(pg);
    }
  }

  // ---------- 8) الوضع الفاتح والداكن × العربي والإنجليزي × الجوال والكمبيوتر: بدون أخطاء وبدون تمرير جانبي ----------
  // صفحتا الخصوصية و404 تتبعان لغة الزائر ووضعه الداكن المحفوظين من 15 ديسمبر 2026 (A2-04)
  for (const theme of ['light', 'dark']) for (const lang of ['ar', 'en']) for (const [w, h] of [[390, 844], [1366, 900]]) {
    const pg = await page({ theme, lang, w, h });
    for (const u of ['/', RES, GUIDE, '/privacy.html', '/404.html']) {
      await go(pg, lang === 'en' ? (u === '/' ? '/#en' : u.startsWith('/guide') ? u + '&l=en' : u + '#en') : u, 700);
      const o = await pg.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, theme: document.documentElement.getAttribute('data-theme') || 'light', lang: document.documentElement.lang }));
      ok('matrix | ' + theme + ' ' + lang + ' ' + w + ' ' + u.split('?')[0].split('#')[0] + ': right theme and language, no sideways scrolling', o.over <= 0 && o.theme === theme && o.lang === lang, J(o));
    }
    ok('matrix | ' + theme + ' ' + lang + ' ' + w + ': no page errors on home, results, guide, privacy and 404', pg._e.length === 0, pg._e[0] || '');
    await close(pg);
  }

  await b.close();
  console.log(out.join('\n')); console.log('total', out.length, 'pass', out.filter(x => x.startsWith('PASS')).length);
  if (process.env.OUT) require('fs').writeFileSync(process.env.OUT, out.join('\n'));
  if (out.some(x => x.startsWith('FAIL'))) process.exitCode = 1;
})();
