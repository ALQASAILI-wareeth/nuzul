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
are kept outside this public repository. Only compressed copies are served, at full original resolution;
nothing was edited except compression. Nothing is drawn over the image either (since 5 Dec 2026 there is
no darkening layer): text placed straight on the photo carries its own navy halo, and every glass surface
is dense enough for its text, all in CSS (`signature.css`).

| File | Format | Bytes | Quality vs original |
|---|---|---|---|
| `nuzul-bg.avif` | AVIF, quality 78, 4:4:4 | 123,514 | SSIM 0.981, PSNR 42.6 dB |
| `nuzul-bg.webp` | WebP, quality 88 | 140,950 | SSIM 0.964, PSNR 38.5 dB |
| `nuzul-bg.jpg` | JPEG, quality 86, progressive (fallback for old browsers) | 182,887 | SSIM 0.957, PSNR 37.5 dB |
| `nuzul-bg-wide.avif` | AVIF, quality 78, 4:4:4 | 169,310 | SSIM 0.976, PSNR 41.4 dB |
| `nuzul-bg-wide.webp` | WebP, quality 88 | 189,766 | SSIM 0.950, PSNR 36.7 dB |
| `nuzul-bg-wide.jpg` | JPEG, quality 86, progressive | 236,961 | SSIM 0.937, PSNR 35.5 dB |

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

**Rollback.** Delete the blocks marked "خلفية التطبيق" and "أيقونات زجاجية فخمة" at the end of
`signature.css` (and the preload lines in `index.html`): the Al Maqta Bridge hero photo and the previous
backgrounds return on their own, because `polish.js` loads the bridge photo whenever `--nz-appbg` is not set.
`pan()` and `gold()` in `signature.js` do nothing visible without those blocks. The first background trial
(veiled image) is commit `3520426` on this branch.
