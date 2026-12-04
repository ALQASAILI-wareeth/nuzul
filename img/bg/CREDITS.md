# App background image: source and terms

**What it is.** The background behind every section of the home page and the results/hotel pages
(trial branch `design/app-background`, 4 Dec 2026). A dusk travel scene: night-blue sky with a glowing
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

**Files.** The original (PNG, 724 x 2172 px, 1,852,340 bytes) is kept outside this public repository.
Only compressed copies are served; nothing was edited except compression. The darkening layer that keeps
text readable is drawn in CSS (`signature.css`), not baked into the image.

| File | Format | Bytes | Quality vs original |
|---|---|---|---|
| `nuzul-bg.avif` | AVIF, quality 68, 4:4:4 | 97,937 | SSIM 0.9775, PSNR 41.6 dB |
| `nuzul-bg.webp` | WebP, quality 88 | 140,950 | SSIM 0.9636, PSNR 38.5 dB |
| `nuzul-bg.jpg` | JPEG, quality 86, progressive (fallback for old browsers) | 182,887 | SSIM 0.9574, PSNR 37.5 dB |

Browsers pick the first format they support (`image-set()`), so most visitors download only the AVIF.

**Landscape version (5 Dec 2026).** The owner then supplied a landscape version of the same scene (ChatGPT,
1672 x 941, same terms and same footer credit). Wide screens (computers, phones and tablets held sideways)
use it; portrait screens keep the tall image. The public share page only offers a 1200 x 630 preview with
black side bars; the bars were trimmed (1119 x 630) and this is what is served until the original file is
supplied. No other edit.

| File | Format | Bytes | Quality vs the preview it was made from |
|---|---|---|---|
| `nuzul-bg-wide.avif` | AVIF, quality 70, 4:4:4 | 77,777 | SSIM 0.981, PSNR 41.5 dB |
| `nuzul-bg-wide.webp` | WebP, quality 88 | 92,320 | SSIM 0.972, PSNR 40.3 dB |
| `nuzul-bg-wide.jpg` | JPEG, quality 88, progressive | 113,687 | SSIM 0.982, PSNR 41.2 dB |

**Resolution note.** The tall image (724 px wide) is enough for phones in portrait. The landscape preview is
shown about 1.2x larger on a 1366 px laptop (1.7x at 1920 px); the original 1672 px file would remove that.

**Rollback.** Delete the block marked "خلفية التطبيق" at the end of `signature.css` (and the preload
lines in `index.html` and `results.html`): the Al Maqta Bridge hero photo and the previous backgrounds
return on their own, because `polish.js` loads the bridge photo whenever `--nz-appbg` is not set.
