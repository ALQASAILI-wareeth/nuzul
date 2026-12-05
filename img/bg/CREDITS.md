# App background image: source and terms

**What it is.** The background behind every section of the home page and the results/hotel pages
(trial branch `design/app-background`, 4 and 5 Dec 2026). A dusk travel scene: night-blue sky with a glowing
world map and flight arcs, an airliner, an Arabian arch with a lantern and palm, luggage, a hat and a
notebook on a marble table, an infinity pool, and a coastal town at sunset.

**Source.** Generated with ChatGPT (OpenAI) by the owner of NUZUL, specifically for NUZUL, and supplied
on 4 Dec 2026 through a ChatGPT share link (recorded in the project register, not in this public file).
It is an AI-generated image, not a photograph, and the site says so in the footer
("App background: an AI-generated image (ChatGPT by OpenAI), made for Nuzul.").

**Terms (checked 4 Dec 2026).** OpenAI Terms of Use, Rest of World version, published and effective
1 January 2026 (https://openai.com/policies/row-terms-of-use/):

- Ownership: as between the user and OpenAI, the user owns the Output, and OpenAI assigns to the user
  all its right, title and interest, if any, in the Output.
- Similarity: Output may not be unique; other users may receive similar output, and the assignment does
  not extend to other users' output.
- The terms forbid representing Output as human-generated when it was not. The footer line above meets
  this.

This is a summary for the record, not legal advice. Copyright protection for purely AI-generated images
is limited or uncertain in some countries, so NUZUL owns its copy under the assignment but cannot assume
exclusivity.

**Content check.** No people, no readable text, no logos or emblems are visible at full size (the
airliner has no livery; the notebook has no readable emblem). The grooved aluminium suitcase is generic
(no brand mark), but its style resembles a well-known luxury luggage design; low risk for a decorative
background.

**Files.** The originals (PNG: tall 724 x 2172 px, 1,852,340 bytes; landscape 1672 x 941 px, 2,025,244 bytes)
are kept outside this public repository. The content of the image is not changed. At the owner's request for
a sharper, clearer picture (5 Dec 2026), the AVIF copies are upscaled to twice the original resolution with a
super-resolution model (OpenCV FSRCNN x2) and lightly sharpened (unsharp mask, radius 1.1, 55 %). The WebP and
JPEG fallbacks keep the original size with a lighter sharpening (radius 0.8, 45 %). Nothing is drawn over the
image: text placed straight on the photo carries its own navy halo, and every glass surface is dense enough
for its text, all in CSS (`signature.css`).

| File | Format | Size (px) | Bytes |
|---|---|---|---|
| `nuzul-bg.avif` | AVIF, quality 62, 4:4:4 | 1448 x 4344 | 190,884 |
| `nuzul-bg.webp` | WebP, quality 88 | 724 x 2172 | 153,784 |
| `nuzul-bg.jpg` | JPEG, quality 86, progressive (fallback for old browsers) | 724 x 2172 | 192,908 |
| `nuzul-bg-wide.avif` | AVIF, quality 62, 4:4:4 | 3344 x 1882 | 258,835 |
| `nuzul-bg-wide.webp` | WebP, quality 88 | 1672 x 941 | 206,630 |
| `nuzul-bg-wide.jpg` | JPEG, quality 86, progressive | 1672 x 941 | 250,351 |

Browsers pick the first format they support (`image-set()`), so most visitors download only one AVIF:
the tall one on screens held upright, the landscape one on wide screens.

**Landscape version (5 Dec 2026).** The owner supplied a landscape version of the same scene (ChatGPT,
same terms and same footer credit). The first trial used the share page's 1200 x 630 preview; the full
1672 x 941 original was then obtained from the same share page and replaced it.

**Clear and complete (5 Dec 2026, owner's request).** The image is shown in its own colours with no
darkening layer. The layer is as tall as the image at the screen width (3 x the width for the tall image,
0.563 x the width for the landscape one, never less than the screen), and scrolling the page moves it from
its top (map and airliner) to its bottom (terrace and sea), so every part of it is seen and none is cut off
for good. Visitors who ask their device for reduced motion get a still image.

**Home: the whole image, still and full width (5 Dec 2026 evening).** The home page became a single
screen, and the owner chose to see the whole image there at once and still. A first version drew it whole with
soft blurred copies on its sides; the owner did not like the soft sides (18:41), so the image now fills the width
with no sides at all. On phones held upright, two copies of the same image are drawn at the screen width, one
from its top (map and airliner) and one from its bottom (arch, terrace, pool and town), and the lower one fades in
over the plain sky in the middle (a CSS mask), so every part of the image shows on one screen without cropping
its sides or shrinking it. Nothing is added and the image itself is not edited. On tablets and wide screens the
image covers the screen from its centre. The other pages keep the full-width layer that moves with the scroll;
since the same evening it moves from its top to its bottom over the first four screens of scrolling, at the
same speed however long the page is, so it no longer jumps when the content grows.

**Rollback.** Delete the blocks marked "خلفية التطبيق", "أيقونات زجاجية فخمة", "الرئيسية الجديدة" and "الرئيسية شاشة وحدة" at the end of
`signature.css` (and the preload lines in `index.html`): the Al Maqta Bridge hero photo and the previous
backgrounds return on their own, because `polish.js` loads the bridge photo whenever `--nz-appbg` is not set.
`pan()` and `gold()` in `signature.js` do nothing visible without those blocks. The first background trial
(veiled image) is commit `3520426` on this branch.
