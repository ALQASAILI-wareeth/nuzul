# NUZUL tests

Headless-browser checks for the static site. This folder is not published (see `_config.yml`).

## Run

```
npm ci --prefix tests           # once: installs the pinned puppeteer-core into tests/node_modules
PUPPETEER=$PWD/tests/node_modules/puppeteer-core tests/run-all.sh    # every suite, with a summary and exit codes
```

(Any other copy of puppeteer-core also works: set `PUPPETEER=/path/to/puppeteer-core`.)

## Automatic runs (GitHub Actions)

`.github/workflows/tests.yml` runs every suite on every pull request to `main` or `dev`, on every push to `dev`, and on demand (Actions tab → tests → Run workflow). Each suite runs as its own job, `suite (<name>)`; the job named **`tests`** passes only when all of them pass, so `tests` is the one check to require before merging into `main`. The full output of each suite is printed in the job log and kept for 14 days as an artifact (`output-<suite>`). The workflow only reads the repository (`permissions: contents: read`); it does not build or deploy the site. `.github/` and `tests/` are not part of the published site.

Or one suite at a time:

```
python3 -m http.server 8765 &   # from the repository root
BASE=http://localhost:8765 node tests/functional.js
BASE=http://localhost:8765 node tests/destinations.js
BASE=http://localhost:8765 node tests/security.js
```

Optional: `CHROME=/path/to/chrome`, `OUT=results.txt`. Each script exits with code 1 if any check fails.

| Script | Checks | Covers |
|---|---|---|
| `functional.js` | 80 | Photos under 8 network conditions, filters, tabs, compare sheet, tracking parameters, favourites, language switch, edit search, home search, links and images, pull-to-refresh, desktop layout, real hotel photos and their credits |
| `destinations.js` | 164 | Every home-page and deal destination shows a hotel list (English name, typed Arabic name, English UI) |
| `security.js` | 29 | Script injection through every URL parameter and the edit-search field, hidden-character and length handling, hostile Wikipedia responses, poisoned localStorage, `rel=noopener` on new-tab links, Content-Security-Policy |
| `probes.js` | 36 | Numbered injection probes (R01–R20 results page, E01–E04 edit field, H01–H12 home page) from the 24 Nov 2026 closure review: encoded and split payloads, attribute break-outs, saved data, typed search, company request box |
| `timezones.js` | 135 | Dates in 15 time zones: default dates, check-out auto-fill for every day of a leap year, correction of a check-out that is not after check-in, the "continue" box |
| `unicode.js` | 34 | Destination text cut at 80 characters next to emoji, flags, skin tones, combining marks and half characters: no script error, cards rendered, name ends on a whole character |
| `storage.js` | 25 | Damaged or tampered saved data (last search, favourites, visit counter, language) on the home and results pages, and blocked or full storage |
| `signature.js` | 612 | Signature design (2 Dec 2026 review): date shortcuts not cut, past days disabled, range and nights shown, draft kept, Back closes panels, rooms limited by adults with the reason shown, named child-age fields, ages 0 and 17 in the search link, missing-age message, bottom bar hidden under panels and clear of the page end, equal booking-site cards, filter note, children and ages sent to every site, dark mode (follows the device, switch remembered, damaged value ignored), luxury collection (local photos, credits, no prices, opens the hotel). App background trial (5 Dec 2026): the full original photo with nothing laid over it, the right file per screen shape, the layer as tall as the photo and moving from its top to its bottom with the scroll (still under reduced motion, script fallback), every text on glass AA over pure white and pure black, every text on the photo itself AA by its halo over a pure white photo (pixel measure), glass icons with gold rim and gold gradient, hidden for print, more contrast and forced colours. New home (5 Dec 2026): the first screen is the photo with «باقتك لهذا الموسم» in Amiri from the site, the season icons match the season list (city photo, name, glass frame, link to results), the five services open their cards, the search page from the bottom bar and the header lens button, see-through glass search button and stacked badges, Back returns home, old `#sform` links still open the search page. Pages (5 Dec 2026 evening): the home is one screen at nine sizes with the photo full width and still, no soft sides (on phones two copies of it meet in the sky), ending on the bottom bar, «More» is the fifth tab and a header link, its page lists the seven sections by their titles (AA over the photo), each opens only its section at the top with its title focused and «‹ More» goes back, services open the services page with their card open and the chosen tile readable; the background pans over the first four screens whatever the page length (CSS and script fallback); the results banner photo covers from its centre once; no dark box behind «pick up where you left off»; business fields 16px or more on a phone and the photo does not jump when the request grows |
| `states.js` | 132 | Every state from the 4 Dec 2026 audit: screen-reader names, headings, landmarks and page language; keyboard walk with a visible focus ring that is never hidden behind the top or bottom bar; date, guests and hotel dialogs (focus moves in, stays in, arrows by day and week, Escape closes and returns focus); edit-search, filters and fold-out sections announce open/closed and on/off; the search error and unknown-destination message are announced; empty Favourites and My trips; reflow at 320px and 200% zoom; WCAG 1.4.12 text spacing; reveal-on-scroll with and without reduced motion; slow and failed network; light/dark × Arabic/English × phone/desktop (home, results, guide, and since 15 Dec 2026 the privacy and 404 pages) |
| `tokens.js` | 22 static + about 40 in Chrome | NUZUL v2 design system (Stage 1, 16 Dec 2026). Without a browser: `tokens.css` is exactly what `studio/tokens/build-tokens.js` builds from `studio/tokens/tokens.json`; the palette is the owner's 21 colours plus the decided state colours and gradient stops; every text/background role pair reaches 4.5:1 and every boundary, focus-ring and indicator pair 3:1; every colour literal in the published CSS, HTML and scripts is from that list (the logo mark is fixed and checked byte for byte); stylesheets use token variables only; `tokens.css` is the first stylesheet of every page; no font size under 14px (13px only for the bottom-bar labels; the logo lockup keeps its own), weights 400/500/700, no endless animation, nothing over 500ms. In Chrome, 21 states × Arabic/English × light/dark: every visible element's computed colours are from the list, Arabic text ≥14px (bottom bar 13px), English ≥13px, form fields ≥16px; chips, tabs and header buttons ≥44px, footer links ≥24px; the search button is the 56px primary, booking-site buttons equal 56px secondaries, the hotel page one primary; dark focus ring and active indicator gold (D4 F18); the home shine plays once (F15); Playfair not downloaded on the Arabic home (D2-8); the empty-filter note on a solid card (F17); dark business buttons fixed (F20); Western digits in the Makkah walking times and the business plan. `node tests/tokens.js --static` runs the first part only |
| `wording.js` + `csp.js` | (no browser) | `wording.js`: retired or unbackable claims (exact list, plus a case- and hamza-insensitive check of every published file since 14 Dec 2026). `csp.js`: every page's Content-Security-Policy allows only its own inline scripts by sha256 hash (no `'unsafe-inline'`), and no inline event handlers exist. After editing an inline `<script>`, run `node tests/csp.js --write` to update the hashes |
| `audit.js` | 90 | Regression checks for the 14 Dec 2026 deep audit: built-in JavaScript names as the destination (`constructor`, `__proto__`…), deal links never sending past dates (frozen clock), Mecca/Medina names for Hotels.com deals, a hotel named in a link opens without adding a "My trips" entry until the visitor taps a booking site, no CSP violation on every page, the hotel-photo fallback without inline handlers, the business request parser, pull-to-refresh, language and Back (the check says whether the browser really restored the page from the back-forward cache), a favourite saved under a renamed hotel's former name, the privacy page's current year and photo credits, and (since 15 Dec 2026, D-07) booking-site tiles in NUZUL's own colours with one icon and the brand named in text, with no partner brand colour left in results.html |
| `visitors.js` | 567 | Visitors from 31 countries (5 Dec 2026): each one with its own browser language (Arabic, Hindi, Nepali, Bengali digits, Persian, Thai Buddhist calendar, Chinese, Japanese and more), its own time zone (UTC−11 to UTC+14, half- and quarter-hour zones, summer time in the south) and a clock set to 23:50 local time on 31 Dec 2026, on a phone or a desktop, with the site in Arabic or English: home, search page (default stay starts tomorrow in the visitor's own time, calendar opens on today with month names in the site language, quick picks), results (the stay shown and every booking-site link carry exactly those two days), trip guide, More, business requests and privacy pages; no script errors, missing files, stray words (undefined, NaN, Invalid Date), foreign digits, other-calendar years, sideways scrolling or broken images. Also: Wikipedia, Wikimedia, Google and analytics blocked (as in some countries), and country flags on browsers that cannot draw them (Chrome and Edge on Windows): the site's own flag font is loaded only there, used for the flags, with its credit line |

Requests to Wikipedia and Cloudflare are simulated or blocked, so results do not depend on the network. The scripts do not test a real phone, Safari, the real Wikipedia API, or a real booking.

## search.js
Types 62 real-world destination spellings on the home page (Arabic/English variants, countries, hotel names, former names of renamed hotels, typos, nonsense) and checks what the results page shows, plus the suggestion list and the Enter key. «جبل عمر» must offer all six Jabal Omar hotels. 65 checks.

## wording.js
Static check, no browser. NUZUL shows no prices, so the pages must not promise a best price, a price comparison done by NUZUL itself, or free cancellation it cannot verify. Fails if a retired phrase comes back or an approved phrase goes missing (home page, results page, app manifest, share image present), and that customer contact is by email only (no WhatsApp chat link or phone number). Since 24 Nov 2026 it also bans the "24/7 support" line and, where the `studio/` folder exists, checks the video texts and the launch-image and cover templates. 103 checks in the repository, 78 on a copy of the published site (which has no `studio/` folder). Run: `node tests/wording.js` (optionally pass a folder to check another copy).

## Added on 24 Nov 2026 (closure findings F-1 to F-4)

- `security.js` gained two checks. The display name `n` is now tested with an Arabic letter in front of each payload, because the page only ever trusted `n` in that form. The saved-search check now also poisons the adults, rooms and date fields.
- `timezones.js` is the regression test for F-1 (check-out filled with the check-in day in zones behind UTC). The five zones named in the finding are marked with `*` in its output.
- `unicode.js` is the regression test for F-3 (a cut inside an emoji broke the results page).
- `storage.js` is the regression test for F-2 and F-4 (saved values written without checking their type).
- `probes.js` keeps the numbered cases used in the review reports, so a case number means the same thing in every report.

## Added on 9 Dec 2026 (real hotel photos)

`functional.js` gained section F, 18 checks, for the four Makkah and Madinah hotels that show the hotel itself instead of an area photo (sources and evidence: `img/hotels/CREDITS.md`).

- Each of the four cards shows its own photo with no «صورة المنطقة» label, and the three sizes of the file exist (640×360, 400×225, 320×360).
- Each photo is credited by author and licence, with a link to the photo's own page.
- The other hotels still carry the area label: 10 in Makkah and 11 in Madinah.
- Every credit link is https to Wikimedia Commons or Unsplash and opens in a new tab with `rel=noopener`.
- The page names both photo sources, in Arabic and in English.
- Only `https://unsplash.com` is accepted as a photo's own link. The page is served with four hostile links in place of the real ones (plain http, a look-alike host, `javascript:`, a user-name trick) and each must fall back to the Wikimedia Commons address.

When a photo is added or replaced, update the expected values at the top of section F.

## Added on 14 Dec 2026 (deep audit)

- `audit.js`: one check per finding fixed in the 14 Dec 2026 audit (deal dates, pull-to-refresh, crafted links, business requests, language and Back, the "My trips" rule for shared hotel links, a favourite under a renamed hotel's former name, and, since 15 Dec 2026, the privacy page's year and photo credits).
- `csp.js`: the pages allow their inline scripts by sha256 hash, not `'unsafe-inline'`. **Any edit to an inline `<script>` changes its hash**: run `node tests/csp.js --write` before committing, or the browser blocks that script. The `protect-main` ruleset (no bypass) accepts changes to `main` only through a pull request whose `tests` check passes, so a forgotten hash fails the `csp` suite and stops the merge. That includes edits made on github.com: the ruleset blocks committing them straight to `main`, so they also go through a pull request. The hash covers the exact text, so keep Cloudflare's Rocket Loader and HTML minification off if the Cloudflare proxy is ever turned on.
