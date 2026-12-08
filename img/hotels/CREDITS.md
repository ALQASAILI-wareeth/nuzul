# Hotel photos — sources and licences

Most photos in this folder come from Wikimedia Commons. The file name, author and licence of each one are recorded in the `IMG` list in `results.html`, and the results page shows them under «حقوق الصور» / "Photo credits" with a link to the file page.

A hotel that has no free photo of its own shows a photo of its area. Its card carries the label «صورة المنطقة» / "Area photo" (`area:1` in the hotel list).

Each key has three files: `<key>.webp` (640×360), `s/<key>.webp` (400×225) and `m/<key>.webp` (320×360, used on phones).

## Real hotel photos added on 9 Dec 2026

Four Makkah and Madinah hotels now show the hotel itself instead of the area.

| Key | Hotel | Source | Author | Date | Licence | How the hotel was identified |
|---|---|---|---|---|---|---|
| `mk_hilton_hotel` | Hilton Suites Jabal Omar Makkah | [Unsplash](https://unsplash.com/photos/ornate-multi-story-buildings-towering-under-a-bright-blue-sky-R35seYCxiKw) | Sikiru Salami | published 7 Jun 2026 | Unsplash License | The sign over the entrance in the photo reads «أجنحة هيلتون جبل عمر مكة» |
| `mk_address_hotel` | Address Jabal Omar Makkah | [Unsplash](https://unsplash.com/photos/a-view-of-a-city-with-tall-buildings-7eJfnb8gPzA) | Ishan @seefromthesky | published 15 Apr 2024 | Unsplash License | Twin towers joined by the sky bridge; the photographer's note mentions the prayer room between the two towers |
| `md_taqwa_hotel` | Dar Al Taqwa Hotel | [Unsplash](https://unsplash.com/photos/a-group-of-people-standing-in-front-of-a-tall-building-Jkc0crNVFC8) | Afif Ramdhasuma | published 9 Apr 2022 | Unsplash License | Signs on the building read "DAR AL TAQWA HOTEL" and «فندق دار التقوى» |
| `md_hijra_hotel` | InterContinental Dar Al Hijra Madinah | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Darul_Hijrah_Hotel_-_panoramio.jpg) | khadim-un-nabi Rao | taken 31 Jan 2014 | CC BY-SA 3.0 | The sign on the building reads «دار الهجرة انتركونتيننتال» |

Source facts (author, date, licence) were read from each photo's own page on 9 Dec 2026.

### Changes made to the photos

Each photo was cropped and resized, nothing else. Crops are in pixels of the downloaded copy (left, top, right, bottom).

| Key | Downloaded copy | Crop for 640×360 and 400×225 | Crop for 320×360 (phones) |
|---|---|---|---|
| `mk_hilton_hotel` | 1600×2133 | 200, 162, 1600, 950 | 300, 200, 1500, 1550 |
| `mk_address_hotel` | 1920×2400 | 0, 800, 1920, 1880 | 225, 620, 1674, 2250 |
| `md_taqwa_hotel` | 1920×1155 | 0, 50, 1920, 1130 | 480, 50, 1440, 1130 |
| `md_hijra_hotel` | 1280×960 | 0, 0, 1280, 720 | 147, 0, 814, 750 |

The phone crop is chosen separately because a phone card shows only a narrow upright strip from the middle of the photo.

### Licence notes

- **Unsplash License** ([text](https://unsplash.com/license)): free to use, commercial use included, no permission needed, credit not required. We credit the photographer anyway and link to the photo page.
  The licence covers the photographer's copyright only. Unsplash states that it does not include rights to trademarks, logos or brands that appear in a photo, to recognisable people, or to works of art shown in it. The crops used here show buildings with no readable brand sign. People appear only as small figures at street level in the Dar Al Taqwa photo.
- **CC BY-SA 3.0**: credit and licence name are shown on the results page with a link to the file page. The copy here is cropped and resized, and is offered under the same licence.
- Photos are stored on our own site. The page's Content-Security-Policy was not changed.

### Photos that were checked and not used

- **Pexels 5659779**, titled "Hilton Suites Makkah" by its uploader. It shows the former Makkah Hilton Hotel and Towers, the same building as Commons `Hilton Hotel Makkah.jpg`, not Hilton Suites Jabal Omar. Lesson: an uploader's title is not enough. Identify a hotel by a sign in the photo or by a feature only that building has.
- **Commons `Madina Hilton.JPG`** (2007, public domain). It is the right hotel and the sign is readable, but the photo is dim, 19 years old and shows the older Hilton sign. Madinah Hilton keeps its area photo.
- Photos in which a person is the main subject, and photos of towers that cannot be told apart (Abraj Al Bait).

## Adding a photo later

1. Confirm the hotel from the photo itself (sign or unique feature), then record the evidence in the table above.
2. Read the author, date and licence on the photo's own page. Do not use editorial-only or paid photos.
3. Keep readable brand signs of other businesses and recognisable people out of the crop.
4. Add the three files, the `IMG` entry (an Unsplash photo carries its page link as the fifth value) and remove `area:1` from the hotel.
5. Update the checks in `tests/functional.js` (section F) and run the suites.
