# Hotel photos from Expedia Group sites — sources and permission

These are photos of the hotels themselves, taken from the hotels' own pages on Hotels.com (an Expedia Group site).
NUZUL uses them as a member of the **Expedia Group Travel Creator Program** (application approved 20 Nov 2026,
welcome email to info@nuzultravel.com).

## Permission and its condition

Expedia Group Travel Creator Program help centre, "Can I use Expedia Group's property images within my content
(blog posts, social media)?":
https://help.creator.expediagroup.com/hc/en-us/articles/19734900423703

- Members may use property images from Expedia Group sites such as Expedia.com, Hotels.com and Vrbo.com.
- Condition: the images may only be used to refer the audience to book **that property** via an Expedia Group site.
  Any other use is prohibited.

## What Expedia Group creator support told us (case 00046491)

We asked on 6 Dec 2026 (from info@nuzultravel.com to creatorsupport@expediagroup.com) whether a hotel card that
shows one of these photos may also offer Booking.com and Agoda. Their answer of 7 Dec 2026, in short:

- A card that uses an Expedia Group image and also links to competitor sites such as Booking.com or Agoda is
  **not acceptable**.
- Cards that feature their imagery should link **only to Expedia Group brands**. Linking those cards only to
  Hotels.com and Expedia is an acceptable and compliant solution.
- They recommend the Creator Toolbox for authorised imagery and correctly formatted affiliate links.

How the site keeps to the condition (changed on 8 Dec 2026 after that answer):

- Each photo is a link to the same hotel's page on Hotels.com (our existing Hotels.com affiliate link for that hotel).
- Each photo carries a visible "Hotels.com ↗" badge, and the hotel-list note says these photos come from Hotels.com
  and Expedia and that these hotels link to the two only.
- A hotel that shows one of these photos offers **Hotels.com and Expedia only** in its hotel page: no Booking.com,
  no Agoda, and no other sponsored link (the attraction-tickets link is left out there too). One line on the page
  tells the visitor why. The map links (no commission) and the link to our own trip-guide page stay.
- A hotel with no Expedia Group photo is unchanged: its own or area photo, and all four booking sites.
- The photos are not used anywhere else (no social posts, no other pages, no other hotels).
- `tests/functional.js` (section F) checks all of this on Makkah and Madinah, phone and desktop, Arabic and English.

**Still open (a follow-up question needs the owner's approval to send):** the results page also has a separate
section, outside the hotel cards, that sends the visitor's whole search to each booking site (including Booking.com
and Agoda). Our question to Expedia described the hotel card and its panel, not that section. Their answer speaks
about the cards, so we treat the section as allowed, but it has not been confirmed in writing.

## Files

Each hotel has three WebP files made from one photo (re-encoded for the web, nothing else changed):
`eg/<id>.webp` 640×360 centre crop, `eg/s/<id>.webp` 400×225, `eg/m/<id>.webp` 320×360 phone crop
(centre unless a focus is noted). `<id>` is the hotel's Expedia ID, the same number used in `hotel-ids.js`.

Retrieved 6 Dec 2026 from each hotel's Hotels.com page (`https://www.hotels.com/h<id>.Hotel-Information`).
Original image path is under `https://images.trvl-media.com/lodging/`.

| Expedia ID | Hotel (as named on Hotels.com) | City | Original image | What it shows | Phone crop |
|---|---|---|---|---|---|
| 3800117 | Raffles Makkah Palace | Makkah | 4000000/3810000/3800200/3800117/3b7d7043.jpg | Terrace with a view of the Haram minarets | centre |
| 5293767 | Swissôtel Makkah | Makkah | 6000000/5300000/5293800/5293767/c07553dd.jpg | Room with a view of the Haram | centre |
| 4423727 | Zamzam Pullman Makkah | Makkah | 5000000/4430000/4423800/4423727/9c32a7be.jpg | Room with a city view | 68% from left |
| 16249642 | Swissôtel Al Maqam Makkah | Makkah | 17000000/16250000/16249700/16249642/c838a831.jpg | Window view of the Haram | centre |
| 10487328 | Jabal Omar Hyatt Regency Makkah | Makkah | 11000000/10490000/10487400/10487328/f191ebd1.jpg | Room with a city view | centre |
| 6282080 | Hilton Suites Jabal Omar Makkah | Makkah | 7000000/6290000/6282100/6282080/c684d688.jpg | Seating facing the Haram | centre |
| 36772421 | Doubletree by Hilton Jabal Omar Makkah | Makkah | 37000000/36780000/36772500/36772421/c2517f58.jpg | Lobby | centre |
| 483184 | Manazel Ajyad Hotel By Elaf | Makkah | 1000000/490000/483200/483184/2c302028.jpg | Hotel building | centre |
| 20175738 | Sheraton Makkah Jabal Al Kaaba Hotel | Makkah | 21000000/20180000/20175800/20175738/5e7b8153.jpg | View from a room | centre |
| 9093635 | Pullman Zamzam Madina | Madinah | 10000000/9100000/9093700/9093635/762ddb2e.jpg | Room with a view of the Green Dome | centre |
| 2770302 | Anwar Al Madinah Mövenpick Hotel | Madinah | 3000000/2780000/2770400/2770302/315be0d5.jpg | Sitting room with a mosque view | centre |
| 2537849 | Intercontinental Madinah - Dar Al Iman by IHG | Madinah | 3000000/2540000/2537900/2537849/w6603h4402x2y2-0e2378b0.jpg | Room with a minaret view | 62% from left |
| 4143410 | Sofitel Shahd Al Madinah | Madinah | 5000000/4150000/4143500/4143410/aae744bf.jpg | Hotel building near the mosque | centre |
| 903564 | Madinah Hilton | Madinah | 1000000/910000/903600/903564/w3837h2789x3y3-6bedb427.jpg | Hotel building at night | centre |
| 124784 | InterContinental Dar Al Hijra Madinah by IHG | Madinah | 1000000/130000/124800/124784/357586b6.jpg | Hotel entrance | centre |
| 19710557 | Saja by Warwick Madinah | Madinah | 20000000/19720000/19710600/19710557/6810b09e.jpg | Hotel building | centre |
| 6622541 | Dallah Taibah Hotel | Madinah | 7000000/6630000/6622600/6622541/6083927a.jpg | Room with a minaret view | centre |

Photos were picked to show the hotel or its view; photos with people in them were left out.

## Not done yet

Four Madinah hotels in the list have Expedia IDs but no photo yet, because Hotels.com showed a "human check" page
and we do not get past those checks: Al Manakha Rotana Madinah (105779680), Taiba Front Hotel (92398198),
Shaza Regency Plaza Al Madinah (99931263), Elaf Al Taqwa Hotel (82793828). They keep their area photos.

Hotels in the Makkah and Madinah lists with no Expedia ID (Mövenpick Hajar Tower, Jumeirah Jabal Omar,
Address Jabal Omar, Dar Al Taqwa) and the three with their own Wikimedia photos (Fairmont Makkah Clock Royal Tower,
Conrad Makkah, Anjum Makkah) are unchanged.
