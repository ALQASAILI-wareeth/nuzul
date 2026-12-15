#!/usr/bin/env python3
"""E1 task 4(b): apply ONE targeted revert (code only) to a working tree checked out at 700ce63.

Usage: python3 -I make_revert_edits.py <repo-dir> <patch-name>
Patch names: b1-hotel-renames b2-mytrips-outside-links b3-search-two-pass b4-business-parser
             b5-pull-to-refresh-guard b6-deal-date-shift b7-30-night-note

Each edit is an exact-text replacement of the PR #43 code (875f240..700ce63) by the 875f240 code.
Security fixes (null-prototype maps A-01, CSP hashes A-02, error listeners, referrer, textContent) are
never touched. The script refuses to run if an expected text is not found exactly once.
No ?v= bump and no CSP hash here: E1/rollback/finish-branch.sh does both after the patch(es) are applied.
"""
import os, subprocess, sys

REPO, NAME = sys.argv[1], sys.argv[2]


def base(path):  # file content at 875f240
    return subprocess.run(['git', '-C', REPO, 'show', '875f240:' + path], check=True, capture_output=True).stdout


def rel(path):
    return os.path.join(REPO, path)


def sub(path, old, new):
    p = rel(path)
    s = open(p, encoding='utf-8').read()
    n = s.count(old)
    if n != 1:
        sys.exit('ABORT %s: expected text found %d times: %r' % (path, n, old[:90]))
    open(p, 'w', encoding='utf-8').write(s.replace(old, new))


def whole_file_from_base(path):
    open(rel(path), 'wb').write(base(path))


if NAME == 'b1-hotel-renames':
    # D-02, D-03, D-05 (+ V-D-N1 migration of saved favourites/trips): back to the old hotel names.
    # hotel-ids.js and keep.js changed ONLY for the renames in PR #43, so the whole file goes back.
    whole_file_from_base('hotel-ids.js')
    whole_file_from_base('keep.js')
    sub('hotels-more.js', "['Radisson Blu Hotel & Convention Center, Tunis', 'راديسون بلو تونس', 'city', 5, 0],",
        "['Laico Tunis', 'لايكو تونس', 'city', 5, 0],")
    sub('hotels-more.js', "['InterContinental Table Bay Cape Town', 'إنتركونتيننتال تيبل باي كيب تاون', 'water', 5, 0, 'Table Bay Hotel'],",
        "['The Table Bay Hotel', 'فندق تيبل باي', 'water', 5, 0, 'Table Bay Hotel'],")
    sub('hotels-more.js', "['Regent Santa Monica Beach', 'ريجنت سانتا مونيكا بيتش', 'sm', 4, 0],",
        "['Loews Santa Monica Beach Hotel', 'لويز سانتا مونيكا بيتش', 'sm', 4, 0],")

elif NAME == 'b2-mytrips-outside-links':
    # A-05 (part): a hotel link from outside NUZUL is saved in "My trips" again as soon as the sheet opens.
    sub('results.html',
        "setTimeout(() => { c.scrollIntoView({block:'center'}); autoOpen = fromOutside; try { c.click(); } finally { autoOpen = false; } }, 350);",
        "setTimeout(() => { c.scrollIntoView({block:'center'}); c.click(); }, 350);")
    sub('results.html',
        "  // فتح الفندق تلقائياً من رابط جاي من خارج نُزُل (مثلاً رابط في واتساب): ما ينحسب «رحلة» إلا إذا الزائر نفسه ضغط موقع حجز.\n"
        "  // روابط نُزُل نفسها (بحث فندق، المجموعة الفاخرة، المفضلة) تنحفظ مثل قبل\n"
        "  let autoOpen = false;\n"
        "  const fromOutside = (() => { try { return !document.referrer || new URL(document.referrer).origin !== location.origin; } catch (e) { return true; } })();\n",
        "")
    sub('results.html', "const L = T[lang], h = d.h, sh = $('sh'), auto = autoOpen;", "const L = T[lang], h = d.h, sh = $('sh');")
    sub('results.html', "if (window.NZKEEP && !h.f && !auto) NZKEEP.addHistory(trip);", "if (window.NZKEEP && !h.f) NZKEEP.addHistory(trip);")
    sub('results.html',
        "if (window.NZKEEP && !h.f) { if (auto) NZKEEP.addHistory(trip); NZKEEP.markBooked(trip, x.querySelector('span') ? x.querySelector('span').textContent : ''); } }));",
        "if (window.NZKEEP && !h.f) NZKEEP.markBooked(trip, x.querySelector('span') ? x.querySelector('span').textContent : ''); }));")

elif NAME == 'b3-search-two-pass':
    # D-06: back to the single-pass hotel search. The null-prototype maps (A-01) stay.
    sub('search.js', "  var hotels = [], hotelTok = nullMap();\n", "  var hotels = [];\n")
    sub('search.js',
        "      var tk = tokens(h.n).concat(tokens(h.ar)).filter(function (x) { return !STOP[x]; });\n"
        "      tk.forEach(function (x) { hotelTok[x] = 1; });\n"
        "      hotels.push({ n: h.n, ar: h.ar || '', city: c, tk: tk, nn: [norm(h.n), norm(h.ar)] });\n",
        "      hotels.push({ n: h.n, ar: h.ar || '', city: c, tk: tokens(h.n).concat(tokens(h.ar)).filter(function (x) { return !STOP[x]; }), nn: [norm(h.n), norm(h.ar)] });\n")
    new_start = "    var tk = tokens(q).filter(function (x) { return !STOP[x]; });\n"
    new_end = "    return { t: 'hotels', list: found.slice(0, 6), city: sc.city, more: found.length > 6 };\n"
    p = rel('search.js'); s = open(p, encoding='utf-8').read()
    a = s.index(new_start); b = s.index(new_end, a) + len(new_end)
    bs = base('search.js').decode('utf-8')
    old_start = "    var tk = tokens(q).filter(function (x) { return !STOP[x]; }), city = null, rest = [];\n"
    old_end = "    return { t: 'hotels', list: found.slice(0, 6), city: city, more: found.length > 6 };\n"
    a0 = bs.index(old_start); b0 = bs.index(old_end, a0) + len(old_end)
    if s.count(new_start) != 1 or bs.count(old_start) != 1:
        sys.exit('ABORT search.js: anchors not unique')
    open(p, 'w', encoding='utf-8').write(s[:a] + bs[a0:b0] + s[b:])

elif NAME == 'b4-business-parser':
    # B-04 (one city per line), B-05 (same city twice counted once), B-20 (impossible date not guessed):
    # business-parser.js changed ONLY for these in PR #43, so the whole file goes back.
    whole_file_from_base('business-parser.js')

elif NAME == 'b5-pull-to-refresh-guard':
    # B-02: ptr.js changed ONLY for the panel/dialog guard, so the whole file goes back.
    whole_file_from_base('ptr.js')

elif NAME == 'b6-deal-date-shift':
    # B-01 = C-01 = D-01: deal links send their stored dates again, even when past. D-17 (Medina) stays.
    sub('home.js',
        "  // تاريخ دخول العرض إذا صار ماضي (العرض يبقى ظاهر لين نهايته): نفس عدد الليالي من بكرة، مثل صفحة النتائج،\n"
        "  // عشان ما يوصل الزائر لموقع الحجز بتاريخ قديم\n"
        "  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }\n"
        "  function noon(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }\n"
        "  function dealDates(cin, cout) {\n"
        "    var now = new Date();\n"
        "    if (!cin || cin >= ymd(now)) return [cin, cout];\n"
        "    var n = Math.min(30, Math.max(1, Math.round((noon(cout) - noon(cin)) / 864e5) || 1));\n"
        "    var s = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);\n"
        "    return [ymd(s), ymd(new Date(s.getFullYear(), s.getMonth(), s.getDate() + n, 12))];\n"
        "  }\n", "")
    sub('home.js',
        "      var dd = dealDates(u.cin, u.cout);\n"
        "      p.set('startDate', dd[0]); p.set('endDate', dd[1]);\n",
        "      p.set('startDate', u.cin); p.set('endDate', u.cout);\n")

elif NAME == 'b7-30-night-note':
    # Review #18 / N2 note: a past trip longer than 30 nights again shows the plain "same nights" note.
    sub('results.html',
        "    const n0 = Math.max(1, Math.round((localDay(S.cout) - localDay(S.cin)) / 864e5)), n = Math.min(30, n0);\n"
        "    S.cin = fmt(addDays(today, 1)); S.cout = fmt(addDays(localDay(S.cin), n)); datesMoved = n0 > 30 ? 'cut' : true;\n",
        "    const n = Math.min(30, Math.max(1, Math.round((localDay(S.cout) - localDay(S.cin)) / 864e5)));\n"
        "    S.cin = fmt(addDays(today, 1)); S.cout = fmt(addDays(localDay(S.cin), n)); datesMoved = true;\n")
    sub('results.html',
        "    box.querySelector('p').textContent = datesMoved === 'cut'\n"
        "      ? (lang === 'ar'\n"
        "        ? 'التواريخ صارت قديمة، فعرضنا 30 ليلة من بكرة (رحلتك كانت أطول). تقدر تغيّرها من «تعديل البحث».'\n"
        "        : 'Those dates had passed, so we show 30 nights from tomorrow (your trip was longer). Change them in “Edit search”.')\n"
        "      : datesMoved\n",
        "    box.querySelector('p').textContent = datesMoved\n")
else:
    sys.exit('unknown patch name ' + NAME)
print('edited for', NAME)
