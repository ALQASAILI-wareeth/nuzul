# -*- coding: utf-8 -*-
"""نُزُل — يبني صفحات «أدلة الوجهات» الثابتة (عربي وإنجليزي) من المحتوى المكتوب هنا.

الصفحات تنقرأ من محركات البحث كصفحات مستقلة: /destinations/<city>/ و /en/destinations/<city>/
التشغيل من جذر المستودع:  python3 studio/destinations/build.py
يكتب: destinations/**, en/destinations/**, و img/dest/ (الصور تجهّز مرة وحدة وتنحفظ في المستودع)

قواعد المحتوى (من تعليمات المالك): بدون أسعار، بدون «أرخص» أو «أقل سعر»، معلومات موثّقة من مصادر
حديثة (مذكورة تحت كل مدينة في SOURCES)، وكل ما يتغيّر (مواعيد، أنظمة) نوجّه القارئ للجهة الرسمية.
"""
import html
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SITE = 'https://nuzultravel.com'
UPDATED = {'ar': '5 ديسمبر 2026', 'en': '5 December 2026'}
ISO_UPDATED = '2026-12-05'
CSS_V = '20261206a'

E = lambda s: html.escape(str(s), quote=True)


def cf_beacon():
    """نفس وسم تحليلات Cloudflare العام الموجود في الصفحة الرئيسية (عدّاد زيارات بدون كوكيز)."""
    s = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    m = re.search(r"<!-- Cloudflare Web Analytics -->.*?<!-- End Cloudflare Web Analytics -->", s, re.S)
    return m.group(0) if m else ''


# ---------------------------------------------------------------------------------------------
# المحتوى
# ---------------------------------------------------------------------------------------------
CITIES = [
    {
        'tile': {'ar': 'المناطق حول الحرم والأهدأ، أنسب وقت للزيارة، وقطار الحرمين وتصريح العمرة.', 'en': 'Areas near the Haram and calmer ones, the best time to go, the Haramain train and the Umrah permit.'},
        'slug': 'makkah', 'd': 'Makkah',
        'name': {'ar': 'مكة المكرمة', 'en': 'Makkah'},
        'img_alt': {'ar': 'الكعبة المشرفة وبرج الساعة في المسجد الحرام بمكة المكرمة',
                    'en': 'The Kaaba and the Clock Tower at Masjid al-Haram in Makkah'},
        'credit': {'by': 'Yasir Gürbüz', 'site': 'Pexels', 'url': 'https://www.pexels.com/photo/32290182/'},
        'title': {'ar': 'الإقامة في مكة المكرمة: أين تسكن ومتى تزور وكيف تتنقل | نُزُل',
                  'en': 'Where to stay in Makkah: areas, best time and getting around | Nuzul'},
        'desc': {'ar': 'دليل مختصر لاختيار سكنك في مكة المكرمة: المناطق القريبة من الحرم والأهدأ، أنسب وقت للزيارة، قطار الحرمين وحافلات مكة، وتصريح العمرة من نسك.',
                 'en': 'Where to stay in Makkah: areas near the Haram and calmer ones, the best time to visit, the Haramain train, Makkah buses and the Nusuk Umrah permit.'},
        'eyebrow': {'ar': 'دليل الإقامة', 'en': 'Stay guide'},
        'h1': {'ar': 'الإقامة في مكة المكرمة', 'en': 'Staying in Makkah'},
        'lead': {'ar': 'مكان سكنك في مكة يفرق كثير في رحلتك: القرب من الحرم يوفر عليك المشي والمواصلات، والأحياء الأبعد أهدأ. هنا تعرف أي منطقة تناسبك، ومتى تزور، وكيف توصل وتتنقل.',
                 'en': 'Where you stay in Makkah shapes your whole trip: being close to the Haram saves walking and transport, while areas further out are calmer. Here is which area suits you, when to go, and how to get there and around.'},
        'stay': [
            ({'ar': 'حول الحرم مباشرة', 'en': 'Right around the Haram'},
             {'ar': 'فنادق أبراج البيت والمباني المطلة على الساحات. تطلع للصلاة خلال دقائق، وبعض الغرف تطل على الكعبة أو الحرم. الأنسب لكبار السن ولمن يبي أقل مشي.',
              'en': 'Hotels in the Abraj Al Bait towers and the buildings facing the courtyards. You reach prayers in minutes, and some rooms overlook the Kaaba or the Haram. Best for older travellers and anyone who wants the least walking.'}),
            ({'ar': 'جبل عمر', 'en': 'Jabal Omar'},
             {'ar': 'حي فندقي حديث غرب المسجد الحرام، شوارعه واسعة وفيه ممرات مشاة توصل لساحات الحرم. قريب من الحرم وأهدأ من محيط الأبراج.',
              'en': 'A modern hotel district just west of Masjid al-Haram, with wide streets and pedestrian walkways to the Haram courtyards. Close to the Haram and calmer than the area around the towers.'}),
            ({'ar': 'أجياد وشارع إبراهيم الخليل', 'en': 'Ajyad and Ibrahim Al Khalil Street'},
             {'ar': 'من أقدم مناطق سكن المعتمرين: فنادق بفئات مختلفة ومطاعم ومحلات، والحرم على مسافة مشي.',
              'en': 'One of the oldest areas for pilgrims: hotels of every category, restaurants and shops, with the Haram within walking distance.'}),
            ({'ar': 'العزيزية', 'en': 'Al Aziziyah'},
             {'ar': 'حي أبعد عن الحرم باتجاه منى، أهدأ وفيه مطاعم ومقاهٍ. يحتاج مواصلات يومية للحرم، مثل حافلات مكة أو السيارة.',
              'en': 'Further from the Haram towards Mina, calmer, with restaurants and cafés. You will need daily transport to the Haram, such as the Makkah buses or a car.'}),
        ],
        'when': [
            ({'ar': 'الجو', 'en': 'Weather'},
             {'ar': 'مكة حارة أغلب السنة. أريح وقت من ديسمبر إلى فبراير: النهار حول 30 درجة والليل حول 18. وفي الصيف تتجاوز الحرارة 40 درجة كثيراً، فخلّ مشيك الصبح بدري أو بعد المغرب.',
              'en': 'Makkah is hot most of the year. December to February is the most comfortable: around 30°C by day and 18°C at night. In summer it often passes 40°C, so plan walks for early morning or after sunset.'}),
            ({'ar': 'الزحمة', 'en': 'Crowds'},
             {'ar': 'رمضان، وخصوصاً العشر الأواخر، وموسم الحج أكثر الأوقات زحاماً، والفنادق القريبة من الحرم تمتلئ بدري. احجز قبلها بوقت كافٍ.',
              'en': 'Ramadan, especially its last ten nights, and the Hajj season are the busiest times, and hotels near the Haram fill up early. Book well ahead.'}),
            ({'ar': 'موسم الحج', 'en': 'Hajj season'},
             {'ar': 'قبل الحج وخلاله يصير دخول مكة بتصاريح رسمية، وتتوقف تصاريح العمرة لفترة. تأكد من المواعيد المعلنة لكل سنة قبل ما تحجز.',
              'en': 'Before and during Hajj, entry to Makkah needs official permits and Umrah permits pause for a while. Check the dates announced for that year before you book.'}),
        ],
        'go': [
            ({'ar': 'بالطائرة', 'en': 'By air'},
             {'ar': 'أغلب الزوار يوصلون عن طريق مطار الملك عبدالعزيز الدولي في جدة.',
              'en': 'Most visitors arrive through King Abdulaziz International Airport in Jeddah.'}),
            ({'ar': 'قطار الحرمين', 'en': 'Haramain train'},
             {'ar': 'محطة القطار في مطار جدة متصلة بالصالة 1، والرحلة منها إلى مكة حوالي 45 دقيقة. والقطار يربط مكة بالمدينة المنورة في حوالي ساعتين وربع.',
              'en': 'The train station at Jeddah airport is connected to Terminal 1, and the ride to Makkah takes about 45 minutes. The train also links Makkah and Madinah in about 2 hours 15 minutes.'}),
            ({'ar': 'داخل مكة', 'en': 'Inside Makkah'},
             {'ar': 'حافلات مكة تشغّل 12 مساراً تربط الأحياء بالمنطقة المركزية، والتذاكر من تطبيق «حافلات مكة» أو من أجهزة البيع في المحطات. وسيارات الأجرة متوفرة.',
              'en': 'The Makkah Bus network runs 12 routes linking the districts to the central area; tickets are sold in the Makkah Bus app and at machines at the stops. Taxis are also available.'}),
        ],
        'tips': {
            'ar': ['أداء العمرة يحتاج تصريحاً بموعد من تطبيق «نسك» حتى لو عندك تأشيرة. احجز موعدك قبل ما توصل.',
                   'لو معك كبار سن أو أطفال، قرب الفندق من الحرم يفرق أكثر من أي ميزة ثانية.',
                   'خذ حذاء مريحاً وقارورة ماء، والبس خفيفاً في النهار، وخذ جاكيت خفيف لليالي الشتاء.'],
            'en': ['Makkah is open to Muslims only.',
                   'Performing Umrah needs a timed permit from the Nusuk app, even if you hold a visa. Book your slot before you arrive.',
                   'If you travel with older people or children, a hotel close to the Haram matters more than any other feature.',
                   'Bring comfortable shoes and a water bottle, dress light by day, and pack a light jacket for winter nights.'],
        },
        'faq': [
            ({'ar': 'هل أحتاج تصريحاً لأداء العمرة؟', 'en': 'Do I need a permit to perform Umrah?'},
             {'ar': 'نعم. التصريح يُحجز من تطبيق «نسك» بموعد محدد، ويُطلب لدخول المسجد الحرام لأداء العمرة حتى مع وجود التأشيرة.',
              'en': 'Yes. The permit is booked in the Nusuk app for a set time slot, and you need it to enter Masjid al-Haram for Umrah even with a visa.'}),
            ({'ar': 'كم تستغرق الرحلة من مطار جدة إلى مكة بالقطار؟', 'en': 'How long is the train from Jeddah airport to Makkah?'},
             {'ar': 'حوالي 45 دقيقة بقطار الحرمين، من محطة المطار المتصلة بالصالة 1.',
              'en': 'About 45 minutes on the Haramain train, from the airport station connected to Terminal 1.'}),
            ({'ar': 'أي منطقة أنسب للعائلات وكبار السن؟', 'en': 'Which area suits families and older travellers?'},
             {'ar': 'المنطقة المحيطة بالحرم وجبل عمر، لأنها الأقرب مشياً. وإذا تبي هدوءاً أكثر وما عندك مانع من المواصلات، العزيزية خيار مناسب.',
              'en': 'The area right around the Haram and Jabal Omar, because they are the shortest walk. If you prefer calm and do not mind daily transport, Al Aziziyah works well.'}),
        ],
        'check': {'ar': 'المواعيد والأنظمة تتغير، فتأكد قبل السفر من الجهات الرسمية مثل تطبيق «نسك» وموقع قطار الحرمين.',
                  'en': 'Dates and rules change, so check official sources such as the Nusuk app and the Haramain train website before you travel.'},
    },
    {
        'tile': {'ar': 'السكن قرب المسجد النبوي، أنسب وقت للزيارة، والمطار والقطار وتصريح الروضة.', 'en': "Staying near the Prophet's Mosque, the best time to go, the airport, the train and the Rawdah permit."},
        'slug': 'madinah', 'd': 'Madinah',
        'name': {'ar': 'المدينة المنورة', 'en': 'Madinah'},
        'img_alt': {'ar': 'المسجد النبوي الشريف بقبته الخضراء ومآذنه في المدينة المنورة',
                    'en': "The Prophet's Mosque with its green dome and minarets in Madinah"},
        'credit': {'by': '', 'site': 'Pexels', 'url': 'https://www.pexels.com/photo/29102586/'},
        'title': {'ar': 'الإقامة في المدينة المنورة: أين تسكن ومتى تزور وكيف تتنقل | نُزُل',
                  'en': 'Where to stay in Madinah: areas, best time and getting around | Nuzul'},
        'desc': {'ar': 'دليل مختصر لاختيار سكنك في المدينة المنورة: المنطقة المركزية حول المسجد النبوي وقباء، أنسب وقت للزيارة، المطار وقطار الحرمين، وتصريح الروضة الشريفة.',
                 'en': "Where to stay in Madinah: the central area around the Prophet's Mosque and Quba, the best time to visit, the airport, the Haramain train and the Rawdah permit."},
        'eyebrow': {'ar': 'دليل الإقامة', 'en': 'Stay guide'},
        'h1': {'ar': 'الإقامة في المدينة المنورة', 'en': 'Staying in Madinah'},
        'lead': {'ar': 'أغلب زوار المدينة يبون السكن قريباً من المسجد النبوي عشان الصلوات. هنا تعرف أي منطقة تناسبك، ومتى تزور، وكيف توصل وتتنقل.',
                 'en': "Most visitors to Madinah want to stay close to the Prophet's Mosque for the prayers. Here is which area suits you, when to go, and how to get there and around."},
        'stay': [
            ({'ar': 'المنطقة المركزية الشمالية', 'en': 'Northern central area'},
             {'ar': 'فنادق قريبة من ساحات المسجد النبوي، حولها مطاعم ومراكز تسوق، والمسجد على بعد دقائق مشي. الأنسب لمن يبي يحضر الصلوات بدون مواصلات.',
              'en': "Hotels close to the courtyards of the Prophet's Mosque, with restaurants and shopping centres around them and the mosque a few minutes' walk away. Best if you want to attend the prayers without transport."}),
            ({'ar': 'باقي المنطقة المركزية', 'en': 'The rest of the central area'},
             {'ar': 'الفنادق المحيطة بالمسجد من الجهات الأخرى قريبة أيضاً. قبل الحجز اسأل عن المسافة لأقرب بوابة، ولمصليات النساء إذا معك نساء.',
              'en': "Hotels on the other sides of the mosque are close too. Before booking, ask how far the nearest gate is, and the nearest women's prayer area if women are travelling with you."}),
            ({'ar': 'قباء', 'en': 'Quba'},
             {'ar': 'منطقة أهدأ حول مسجد قباء، أبعد عن المسجد النبوي وتحتاج مواصلات يومية. تناسب الإقامات الطويلة.',
              'en': "A calmer area around Quba Mosque, further from the Prophet's Mosque and needing daily transport. Good for longer stays."}),
        ],
        'when': [
            ({'ar': 'الجو', 'en': 'Weather'},
             {'ar': 'الشتاء من نوفمبر إلى فبراير معتدل في النهار وبارد أحياناً في الليل، فخذ جاكيت خفيف لصلاة الفجر. والصيف من يونيو إلى سبتمبر حار جداً وتتجاوز الحرارة 40 درجة كثيراً.',
              'en': 'Winter, November to February, is mild by day and can be cool at night, so bring a light jacket for the dawn prayer. Summer, June to September, is very hot and often passes 40°C.'}),
            ({'ar': 'الزحمة', 'en': 'Crowds'},
             {'ar': 'رمضان وموسم الحج من أكثر الأوقات زحاماً في المدينة، والفنادق القريبة من المسجد تمتلئ بدري. احجز قبلها بوقت كافٍ.',
              'en': 'Ramadan and the Hajj season are among the busiest times in Madinah, and hotels near the mosque fill up early. Book well ahead.'}),
        ],
        'go': [
            ({'ar': 'بالطائرة', 'en': 'By air'},
             {'ar': 'مطار الأمير محمد بن عبدالعزيز الدولي على بعد حوالي 15 كم من المنطقة المركزية، يعني حوالي 20 إلى 30 دقيقة بالسيارة.',
              'en': 'Prince Mohammad bin Abdulaziz International Airport is about 15 km from the central area, roughly a 20 to 30 minute drive.'}),
            ({'ar': 'قطار الحرمين', 'en': 'Haramain train'},
             {'ar': 'يربط المدينة بمكة المكرمة في حوالي ساعتين وربع، وبمطار الملك عبدالعزيز في جدة في حوالي ساعة و45 دقيقة.',
              'en': 'It links Madinah with Makkah in about 2 hours 15 minutes, and with King Abdulaziz Airport in Jeddah in about 1 hour 45 minutes.'}),
            ({'ar': 'داخل المدينة', 'en': 'Inside Madinah'},
             {'ar': 'المنطقة المركزية تتمشى فيها، وسيارات الأجرة وتطبيقات التوصيل متوفرة للمشاوير الأبعد مثل قباء وجبل أحد.',
              'en': 'The central area is walkable, and taxis and ride-hailing apps are available for longer trips such as Quba and Mount Uhud.'}),
        ],
        'tips': {
            'ar': ['زيارة الروضة الشريفة تحتاج تصريحاً بموعد من تطبيق «نسك»، والمواعيد تمتلئ بسرعة، فاحجز أول ما تنفتح.',
                   'مسجد قباء أول مسجد بُني في الإسلام، وكثير من الزوار يخصصون له زيارة.',
                   'إذا معك نساء أو كبار سن، اسأل الفندق عن أقرب بوابة للمسجد ولمصليات النساء قبل الحجز.'],
            'en': ['Visiting the Rawdah needs a timed permit from the Nusuk app, and slots fill quickly, so book as soon as they open.',
                   'Quba Mosque is the first mosque built in Islam, and many visitors set aside a visit for it.',
                   "If women or older people are travelling with you, ask the hotel about the nearest mosque gate and women's prayer area before booking."],
        },
        'faq': [
            ({'ar': 'هل تحتاج زيارة الروضة الشريفة تصريحاً؟', 'en': 'Do I need a permit to visit the Rawdah?'},
             {'ar': 'نعم، تُحجز من تطبيق «نسك» بموعد محدد.', 'en': 'Yes, it is booked in the Nusuk app for a set time slot.'}),
            ({'ar': 'كم المسافة من المطار إلى المسجد النبوي؟', 'en': "How far is the airport from the Prophet's Mosque?"},
             {'ar': 'حوالي 15 كم، يعني 20 إلى 30 دقيقة بالسيارة تقريباً.', 'en': 'About 15 km, roughly a 20 to 30 minute drive.'}),
            ({'ar': 'كم تستغرق الرحلة من المدينة إلى مكة؟', 'en': 'How long does it take from Madinah to Makkah?'},
             {'ar': 'حوالي ساعتين وربع بقطار الحرمين.', 'en': 'About 2 hours 15 minutes on the Haramain train.'}),
        ],
        'check': {'ar': 'المواعيد والأنظمة تتغير، فتأكد قبل السفر من الجهات الرسمية مثل تطبيق «نسك» وموقع قطار الحرمين.',
                  'en': 'Dates and rules change, so check official sources such as the Nusuk app and the Haramain train website before you travel.'},
    },
    {
        'tile': {'ar': 'السلطان أحمد وتقسيم وبشكتاش والجانب الآسيوي، أنسب وقت، والوصول من المطارين.', 'en': 'Sultanahmet, Taksim, Beşiktaş and the Asian side, the best time to go, and getting in from both airports.'},
        'slug': 'istanbul', 'd': 'Istanbul',
        'name': {'ar': 'إسطنبول', 'en': 'Istanbul'},
        'img_alt': {'ar': 'منظر جوي للجامع الأزرق وآيا صوفيا ومضيق البوسفور في إسطنبول',
                    'en': 'Aerial view of the Blue Mosque, Hagia Sophia and the Bosphorus in Istanbul'},
        'credit': {'by': 'Oğuz ATA', 'site': 'Pexels', 'url': 'https://www.pexels.com/photo/19394891/'},
        'title': {'ar': 'الإقامة في إسطنبول: أين تسكن ومتى تزور وكيف تتنقل | نُزُل',
                  'en': 'Where to stay in Istanbul: areas, best time and getting around | Nuzul'},
        'desc': {'ar': 'دليل مختصر لاختيار سكنك في إسطنبول: السلطان أحمد وتقسيم وبشكتاش والجانب الآسيوي، أنسب وقت للزيارة، الوصول من المطارين، ونصائح زيارة الجوامع.',
                 'en': 'Where to stay in Istanbul: Sultanahmet, Taksim, Beşiktaş or the Asian side, the best time to visit, getting in from both airports, and mosque visiting tips.'},
        'eyebrow': {'ar': 'دليل الإقامة', 'en': 'Stay guide'},
        'h1': {'ar': 'الإقامة في إسطنبول', 'en': 'Staying in Istanbul'},
        'lead': {'ar': 'إسطنبول مدينة كبيرة على قارتين يفصل بينهما البوسفور، والحي اللي تسكن فيه يحدد شكل رحلتك. هنا تعرف أي منطقة تناسبك، ومتى تزور، وكيف توصل وتتنقل.',
                 'en': 'Istanbul is a huge city on two continents, split by the Bosphorus, and the district you stay in shapes your trip. Here is which area suits you, when to go, and how to get there and around.'},
        'stay': [
            ({'ar': 'السلطان أحمد', 'en': 'Sultanahmet'},
             {'ar': 'قلب المدينة التاريخية: آيا صوفيا والجامع الأزرق وقصر توبكابي على مسافة مشي، والحي هادئ في الليل. الأنسب لأول زيارة وللعائلات.',
              'en': 'The heart of the old city: Hagia Sophia, the Blue Mosque and Topkapı Palace are within walking distance, and it is quiet at night. Best for a first visit and for families.'}),
            ({'ar': 'تقسيم وبيوغلو', 'en': 'Taksim and Beyoğlu'},
             {'ar': 'منطقة حيوية فيها شارع الاستقلال والمطاعم والتسوق وخطوط المترو. ممكن تكون مزدحمة وصاخبة في الليل.',
              'en': 'A lively area with İstiklal Avenue, restaurants, shopping and metro lines. It can be crowded and noisy at night.'}),
            ({'ar': 'بشكتاش ونيشانتاشي', 'en': 'Beşiktaş and Nişantaşı'},
             {'ar': 'أحياء راقية وأهدأ، قريبة من البوسفور ومحلات الماركات. تناسب العائلات والإقامات الأطول.',
              'en': 'Upscale and calmer districts near the Bosphorus and designer shops. Good for families and longer stays.'}),
            ({'ar': 'الجانب الآسيوي: أسكودار وكاديكوي', 'en': 'The Asian side: Üsküdar and Kadıköy'},
             {'ar': 'حياة محلية وإطلالات على البحر وأمسيات هادئة، والعبّارات توصلك للجانب الأوروبي.',
              'en': 'Local life, sea views and calm evenings, with ferries across to the European side.'}),
        ],
        'when': [
            ({'ar': 'أفضل وقت', 'en': 'Best time'},
             {'ar': 'أبريل ومايو وسبتمبر وأكتوبر: الجو معتدل، بين 16 و25 درجة تقريباً، ومناسب للمشي.',
              'en': 'April, May, September and October: mild weather, roughly 16 to 25°C, good for walking.'}),
            ({'ar': 'الربيع', 'en': 'Spring'},
             {'ar': 'في أبريل يقام مهرجان التوليب، وتمتلئ حدائق مثل إميرغان بالزهور.',
              'en': 'The Tulip Festival is held in April, when parks such as Emirgan fill with flowers.'}),
            ({'ar': 'الصيف والشتاء', 'en': 'Summer and winter'},
             {'ar': 'الصيف أكثر زحاماً، والشتاء بارد وممطر وأحياناً ينزل فيه الثلج.',
              'en': 'Summer is the busiest, and winter is cold and rainy, with occasional snow.'}),
        ],
        'go': [
            ({'ar': 'المطارات', 'en': 'Airports'},
             {'ar': 'مطار إسطنبول (IST) في الجانب الأوروبي على بعد 40 إلى 45 كم تقريباً من وسط المدينة، ومطار صبيحة كوكجن (SAW) في الجانب الآسيوي.',
              'en': 'Istanbul Airport (IST) is on the European side, about 40 to 45 km from the centre, and Sabiha Gökçen Airport (SAW) is on the Asian side.'}),
            ({'ar': 'من مطار إسطنبول', 'en': 'From Istanbul Airport'},
             {'ar': 'مترو M11 إلى محطة غيرتيبي ثم خط M2، أو حافلات «هافاإيست»، أو سيارة أجرة أو توصيل خاص. بالسيارة تأخذ من 45 إلى 90 دقيقة حسب الزحمة.',
              'en': 'The M11 metro to Gayrettepe and then the M2 line, the Havaist buses, or a taxi or private transfer. By car it takes 45 to 90 minutes depending on traffic.'}),
            ({'ar': 'داخل المدينة', 'en': 'Getting around'},
             {'ar': 'بطاقة «إسطنبول كارت» تشتغل في المترو والترام والحافلات والعبّارات، وترام T1 يمر بالسلطان أحمد.',
              'en': 'The Istanbulkart works on the metro, trams, buses and ferries, and the T1 tram runs through Sultanahmet.'}),
        ],
        'tips': {
            'ar': ['الجوامع الكبيرة تقفل للزوار وقت الصلاة، وأطول وقت صلاة الجمعة. البس محتشماً، وتغطي النساء الشعر، وتخلع الحذاء قبل السجاد.',
                   'استخدم سيارات الأجرة الرسمية، وتأكد إن العداد شغّال قبل ما تتحرك.',
                   'الفندق القريب من الترام أو المترو يوفر عليك وقت الزحمة.'],
            'en': ['The big mosques close to visitors at prayer times, longest at Friday noon. Dress modestly; women cover their hair, and everyone takes off their shoes before the carpets.',
                   'Use official taxis and make sure the meter is running before you set off.',
                   'A hotel near the tram or metro saves you a lot of time in traffic.'],
        },
        'faq': [
            ({'ar': 'أي منطقة أنسب لأول زيارة مع العائلة؟', 'en': 'Which area is best for a first visit with family?'},
             {'ar': 'السلطان أحمد، لأن أشهر المعالم على مسافة مشي والحي هادئ في الليل. وإذا تبون هدوءاً وإطلالات، بشكتاش أو أسكودار.',
              'en': 'Sultanahmet, because the best-known sights are within walking distance and it is quiet at night. For calm and views, Beşiktaş or Üsküdar.'}),
            ({'ar': 'كيف أوصل من مطار إسطنبول إلى المدينة؟', 'en': 'How do I get from Istanbul Airport to the city?'},
             {'ar': 'بمترو M11 ثم M2، أو حافلات «هافاإيست»، أو سيارة أجرة. بالسيارة تأخذ من 45 إلى 90 دقيقة حسب الزحمة.',
              'en': 'Take the M11 then the M2 metro, the Havaist buses, or a taxi. By car it takes 45 to 90 minutes depending on traffic.'}),
            ({'ar': 'متى أفضل وقت لزيارة إسطنبول؟', 'en': 'When is the best time to visit Istanbul?'},
             {'ar': 'أبريل ومايو وسبتمبر وأكتوبر، لأن الجو معتدل.', 'en': 'April, May, September and October, when the weather is mild.'}),
        ],
        'check': {'ar': 'مواعيد المواصلات وأوقات زيارة الجوامع تتغير، فتأكد منها قبل يوم زيارتك.',
                  'en': 'Transport timetables and mosque visiting hours change, so check them before the day of your visit.'},
    },
]

# مصادر المعلومات (للمراجعة، ما تنعرض في الصفحة)
SOURCES = {
    'makkah': [
        'pep.gov.sa (Pilgrim Experience Program), May 2026: Haramain HSR 453 km, 5 stations, KAIA station linked to Terminal 1; Makkah–Madinah about 2 h 15 min',
        'Bernama/SPA, 16 May 2026: KAIA station to Makkah about 45 min, to Madinah about 1 h 45 min',
        'Gulf News: Makkah Bus 12 routes, tickets in the Makkah Bus app and at vending machines; Saudipedia (Oct 2025)',
        'Wikipedia "Climate of Mecca": winter about 18 °C at night to 30 °C by day; Accor Makkah guide: June highs over 43 °C',
        'Wego / Halalbooking 2026: Nusuk Umrah permit mandatory, Rawdah permit separate; Umrah permits pause around Hajj',
        'Halalbooking "Where to stay in Makkah": Jabal Omar west of the Haram with walkways; Ajyad and Ibrahim Al Khalil corridor',
        'Kenyan Embassy advisory (Nov 2026) via Nation: non-Muslims may not enter the Haram boundaries of Makkah',
    ],
    'madinah': [
        'Accor Madinah: airport about 15 km north-west of the central precinct, 20–30 min drive',
        'pep.gov.sa / Bernama 2026: Haramain HSR Madinah–Makkah about 2 h 15 min, KAIA–Madinah about 1 h 45 min',
        'Visit Saudi (visitsaudi.com/en/madinah): winter 8–26 °C, ride hailing and public transport listed; Listmag: June–Sept above 40 °C',
        'Trip.com / Halalbooking 2026: Rawdah visits need a Nusuk permit; slots fill fast',
    ],
    'istanbul': [
        'istanbul.com 2026 transfer guide: IST 40–45 km NW of the centre, M11 to Gayrettepe then M2, Havaist buses, taxis 24/7, Istanbulkart; SAW on the Asian side',
        'Nomadic Matt / istanbul.com families guide: Sultanahmet walkable to the main sights and quiet at night; Beyoğlu nightlife; Beşiktaş/Nişantaşı calmer; Üsküdar/Kadıköy calm with ferries',
        'Celebrity Cruises / Lonely Planet: best April–May and September–October, about 16–25 °C; Tulip Festival in April (Emirgan Park); winter rainy and chilly, snow not unheard of',
        'AAA / hagiasophia.com / istanbul.com: mosques close to visitors at prayer times, Friday noon longest; modest dress, women cover hair, shoes off',
        'istanbul.com: use the official taxi rank and make sure the meter is on',
    ],
}

# ---------------------------------------------------------------------------------------------
# نصوص الواجهة
# ---------------------------------------------------------------------------------------------
UI = {
    'ar': {
        'dir': 'rtl', 'locale': 'ar_AR', 'brand': 'نُزُل', 'skip': 'تخطَّ إلى المحتوى', 'home': 'الرئيسية',
        'guides': 'أدلة الوجهات', 'guides_short': 'الأدلة', 'other': 'English', 'nav': 'روابط الموقع', 'crumbs': 'أنت هنا',
        'toc': 'في هذا الدليل', 'stay': 'وين تسكن؟', 'stay_sub': 'كل منطقة تناسب نوع رحلة. اختر حسب قربك من المكان اللي تبيه.',
        'when': 'متى تزور؟', 'go': 'الوصول والتنقل', 'tips': 'قبل ما تسافر', 'faq': 'أسئلة شائعة',
        'book': 'احجز إقامتك', 'book_p': 'نُزُل يعرض لك الفنادق ويوديك لمواقع الحجز تقارن بينها، والحجز والدفع يتمان عند موقع الحجز نفسه. ولرحلتك خدمات من شركائنا: شريحة إنترنت، وتوصيل من المطار، وجولات.',
        'cta': 'اعرض فنادق {c}', 'cta2': 'وين أسكن؟', 'services': 'خدمات لرحلتك',
        'updated': 'آخر مراجعة: {d}.', 'photo': 'صورة الغلاف: {by} عبر {site}', 'photo_noby': 'صورة الغلاف من {site}',
        'license': 'برخصة {site}', 'rights': 'جميع الحقوق محفوظة.', 'privacy': 'سياسة الخصوصية',
        'disc': 'نُزُل موقع مستقل يعرض لك خيارات الإقامة. يتم الحجز والدفع عبر مواقع الحجز نفسها، وقد نحصل على عمولة من الحجوزات التي تتم عبر روابطنا دون أي تكلفة إضافية عليك.',
        'idx_title': 'أدلة الإقامة: أين تسكن في مكة والمدينة وإسطنبول | نُزُل',
        'idx_desc': 'أدلة مختصرة من نُزُل لاختيار مكان سكنك: المناطق المناسبة، أنسب وقت للزيارة، وطرق الوصول والتنقل في مكة المكرمة والمدينة المنورة وإسطنبول.',
        'idx_h1': 'أدلة الإقامة', 'idx_lead': 'قبل ما تحجز، اعرف وين تسكن: أدلة مختصرة لكل مدينة، فيها المناطق ووقت الزيارة وطرق الوصول.',
        'read': 'اقرأ الدليل', 'search_any': 'تبحث عن مدينة ثانية؟ ابحث عنها من صفحة البحث', 'search_btn': 'افتح البحث',
    },
    'en': {
        'dir': 'ltr', 'locale': 'en_GB', 'brand': 'Nuzul', 'skip': 'Skip to content', 'home': 'Home',
        'guides': 'Destination guides', 'guides_short': 'Guides', 'other': 'العربية', 'nav': 'Site links', 'crumbs': 'You are here',
        'toc': 'In this guide', 'stay': 'Where to stay', 'stay_sub': 'Each area suits a different kind of trip. Choose by how close you want to be to what matters to you.',
        'when': 'When to go', 'go': 'Getting there and around', 'tips': 'Before you travel', 'faq': 'Questions',
        'book': 'Book your stay', 'book_p': 'Nuzul shows you hotels and takes you to booking sites to compare them; you book and pay on the booking site itself. Our partners also offer data eSIMs, airport transfers and tours.',
        'cta': 'See hotels in {c}', 'cta2': 'Where to stay', 'services': 'Trip services',
        'updated': 'Last reviewed: {d}.', 'photo': 'Cover photo: {by} on {site}', 'photo_noby': 'Cover photo from {site}',
        'license': '{site} License', 'rights': 'All rights reserved.', 'privacy': 'Privacy policy',
        'disc': 'Nuzul is an independent website that shows you places to stay. Bookings and payments are made on the booking sites themselves, and we may earn a commission on bookings made through our links at no extra cost to you.',
        'idx_title': 'Stay guides: where to stay in Makkah, Madinah and Istanbul | Nuzul',
        'idx_desc': 'Short guides from Nuzul to choosing where to stay: the right areas, the best time to visit, and getting there and around in Makkah, Madinah and Istanbul.',
        'idx_h1': 'Stay guides', 'idx_lead': 'Before you book, know where to stay: a short guide for each city, with the areas, the best time to go and how to get there.',
        'read': 'Read the guide', 'search_any': 'Looking for another city? Search for it on the search page', 'search_btn': 'Open search',
    },
}

LOGO = ('<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="3" y="13" width="26" height="17" rx="3.2" fill="#0062A8"/>'
        '<path d="M16 2.5 1.5 14.5h29L16 2.5Z" fill="#00C2D1"/><rect x="12.8" y="19.5" width="6.4" height="10.5" rx="1.6" fill="#FFB238"/></svg>')

CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; "
       "font-src 'self'; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com; "
       "manifest-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'")


def url_for(lang, slug=None):
    base = '/destinations/' if lang == 'ar' else '/en/destinations/'
    return base + (slug + '/' if slug else '')


def head(lang, title, desc, path, alt_ar, alt_en, og_img, ld, preload=None):
    u = UI[lang]
    out = ['<!doctype html>', '<html lang="%s" dir="%s">' % (lang, u['dir']), '<head>', '<meta charset="utf-8">',
           '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
           '<meta http-equiv="Content-Security-Policy" content="%s">' % CSP,
           '<title>%s</title>' % E(title), '<meta name="description" content="%s">' % E(desc),
           '<link rel="canonical" href="%s%s">' % (SITE, path),
           '<link rel="alternate" hreflang="ar" href="%s%s">' % (SITE, alt_ar),
           '<link rel="alternate" hreflang="en" href="%s%s">' % (SITE, alt_en),
           '<link rel="alternate" hreflang="x-default" href="%s%s">' % (SITE, alt_ar),
           '<meta property="og:type" content="article">', '<meta property="og:site_name" content="%s">' % E(u['brand']),
           '<meta property="og:locale" content="%s">' % u['locale'], '<meta property="og:url" content="%s%s">' % (SITE, path),
           '<meta property="og:title" content="%s">' % E(title), '<meta property="og:description" content="%s">' % E(desc),
           '<meta property="og:image" content="%s%s">' % (SITE, og_img), '<meta property="og:image:width" content="1200">',
           '<meta property="og:image:height" content="630">', '<meta name="twitter:card" content="summary_large_image">',
           '<meta name="twitter:image" content="%s%s">' % (SITE, og_img), '<meta name="theme-color" content="#0B1F3A">',
           '<link rel="icon" href="/favicon.ico" sizes="any">', '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
           '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/manifest.webmanifest">']
    if preload:
        out.append('<link rel="preload" as="image" href="%s" fetchpriority="high">' % preload)
    out += ['<link rel="stylesheet" href="/destinations/dest.css?v=%s">' % CSS_V,
            # الوضع الليلي مثل باقي الموقع (اختيار الزائر المحفوظ، وإلا وضع الجهاز)، ولغة الصفحة تنحفظ عشان روابط الموقع تفتح بنفس اللغة
            "<script>(function(){try{var t=localStorage.getItem('nuzul_theme');if(t!=='dark'&&t!=='light')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';"
            "document.documentElement.setAttribute('data-theme',t);localStorage.setItem('nuzul_lang','%s')}catch(e){}})();</script>" % lang,
            '<script type="application/ld+json">%s</script>' % json.dumps(ld, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'),
            '</head>']
    return '\n'.join(out)


def header(lang, other_path):
    u = UI[lang]
    other = 'en' if lang == 'ar' else 'ar'
    return ('<a class="skip" href="#main">%s</a>\n<header class="top"><div class="wrap bar">'
            '<a class="logo" href="/" aria-label="%s — %s">%s<span>نُزُل</span><small>NUZUL</small></a>'
            '<nav aria-label="%s"><a href="%s">%s</a><a href="%s" hreflang="%s" lang="%s">%s</a></nav>'
            '</div></header>') % (E(u['skip']), E(u['brand']), E(u['home']), LOGO, E(u['nav']), url_for(lang), E(u['guides_short']),
                                   other_path, other, other, E(u['other']))


def footer(lang, credit_line):
    u = UI[lang]
    return ('<footer class="foot"><div class="wrap">'
            '<p><b>%s</b> — © 2026 %s</p><p>%s</p>%s'
            '<p class="links"><a href="/">%s</a> · <a href="%s">%s</a> · <a href="/privacy.html">%s</a> · <a href="mailto:info@nuzultravel.com">info@nuzultravel.com</a></p>'
            '</div></footer>') % (E(u['brand']), E(u['rights']), E(u['disc']), credit_line, E(u['home']), url_for(lang), E(u['guides']), E(u['privacy']))


def results_link(c, lang):
    q = 'd=' + c['d']
    if lang == 'ar':
        q += '&n=' + c['name']['ar']
    return '/results.html?' + q + '&lang=' + lang


def credit_html(c, lang):
    u, cr = UI[lang], c['credit']
    t = (u['photo'].format(by=cr['by'], site=cr['site']) if cr['by'] else u['photo_noby'].format(site=cr['site']))
    return '<a href="%s" target="_blank" rel="noopener">%s</a>' % (E(cr['url']), E(t))


def cards(items, lang):
    return ''.join('<article class="card"><h3>%s</h3><p>%s</p></article>' % (E(h[lang]), E(p[lang])) for h, p in items)


def city_page(c, lang):
    u = UI[lang]
    name = c['name'][lang]
    path, p_ar, p_en = url_for(lang, c['slug']), url_for('ar', c['slug']), url_for('en', c['slug'])
    img = '/img/dest/%s.webp' % c['slug']
    og = '/img/dest/%s-og.jpg' % c['slug']
    faqs = [(q[lang], a[lang]) for q, a in c['faq']]
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'WebPage', '@id': SITE + path, 'url': SITE + path, 'name': c['title'][lang], 'description': c['desc'][lang],
         'inLanguage': lang, 'dateModified': ISO_UPDATED, 'isPartOf': {'@id': SITE + '/#website'},
         'about': {'@type': 'City', 'name': c['name']['en'], 'alternateName': c['name']['ar']},
         'primaryImageOfPage': {'@type': 'ImageObject', 'url': SITE + img, 'width': 800, 'height': 1000},
         'publisher': {'@id': SITE + '/#org'}},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': u['home'], 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': u['guides'], 'item': SITE + url_for(lang)},
            {'@type': 'ListItem', 'position': 3, 'name': name, 'item': SITE + path}]},
        {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faqs]},
    ]}
    rl = results_link(c, lang)
    tips = c['tips'][lang]
    body = [head(lang, c['title'][lang], c['desc'][lang], path, p_ar, p_en, og, ld, preload=img), '<body>',
            header(lang, p_en if lang == 'ar' else p_ar),
            '<main id="main">',
            '<section class="hero"><div class="wrap hero-in"><div class="hero-txt">',
            '<nav class="crumbs" aria-label="%s"><a href="/">%s</a> <span aria-hidden="true">%s</span> <a href="%s">%s</a> <span aria-hidden="true">%s</span> <span aria-current="page">%s</span></nav>'
            % (E(u['crumbs']), E(u['home']), '›', url_for(lang), E(u['guides']), '›', E(name)),
            '<p class="eyebrow">%s</p><h1>%s</h1><p class="lead">%s</p>' % (E(c['eyebrow'][lang]), E(c['h1'][lang]), E(c['lead'][lang])),
            '<div class="ctas"><a class="btn" href="%s">%s</a><a class="btn ghost" href="#stay">%s</a></div>' % (E(rl), E(u['cta'].format(c=name)), E(u['cta2'])),
            '</div><figure class="hero-img"><img src="%s" width="800" height="1000" alt="%s" fetchpriority="high" decoding="async"><figcaption>%s</figcaption></figure>'
            % (img, E(c['img_alt'][lang]), credit_html(c, lang)),
            '</div></section>',
            '<div class="wrap body">',
            '<nav class="toc" aria-label="%s"><a href="#stay">%s</a><a href="#when">%s</a><a href="#go">%s</a><a href="#tips">%s</a><a href="#faq">%s</a></nav>'
            % (E(u['toc']), E(u['stay']), E(u['when']), E(u['go']), E(u['tips']), E(u['faq'])),
            '<section id="stay" aria-labelledby="stayH"><h2 id="stayH">%s</h2><p class="sub">%s</p><div class="grid">%s</div></section>'
            % (E(u['stay']), E(u['stay_sub']), cards(c['stay'], lang)),
            '<section id="when" aria-labelledby="whenH"><h2 id="whenH">%s</h2><div class="grid">%s</div></section>' % (E(u['when']), cards(c['when'], lang)),
            '<section id="go" aria-labelledby="goH"><h2 id="goH">%s</h2><div class="grid">%s</div></section>' % (E(u['go']), cards(c['go'], lang)),
            '<section id="tips" aria-labelledby="tipsH"><h2 id="tipsH">%s</h2><ul class="tips">%s</ul></section>'
            % (E(u['tips']), ''.join('<li>%s</li>' % E(t) for t in tips)),
            '<section id="book" class="book" aria-labelledby="bookH"><h2 id="bookH">%s</h2><p>%s</p><div class="ctas"><a class="btn" href="%s">%s</a><a class="btn line" href="/#extras">%s</a></div></section>'
            % (E(u['book']), E(u['book_p']), E(rl), E(u['cta'].format(c=name)), E(u['services'])),
            '<section id="faq" aria-labelledby="faqH"><h2 id="faqH">%s</h2>%s</section>'
            % (E(u['faq']), ''.join('<details class="qa"><summary>%s</summary><p>%s</p></details>' % (E(q), E(a)) for q, a in faqs)),
            '<p class="updated">%s %s</p>' % (E(u['updated'].format(d=UPDATED[lang])), E(c['check'][lang])),
            '</div></main>',
            footer(lang, '<p>%s · <a href="https://www.pexels.com/license/" target="_blank" rel="noopener">%s</a></p>'
                   % (credit_html(c, lang), E(u['license'].format(site=c['credit']['site'])))),
            cf_beacon(), '</body>', '</html>', '']
    return '\n'.join(body)


def index_page(lang):
    u = UI[lang]
    path, p_ar, p_en = url_for(lang), url_for('ar'), url_for('en')
    og = '/img/dest/%s-og.jpg' % CITIES[0]['slug']
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'CollectionPage', '@id': SITE + path, 'url': SITE + path, 'name': u['idx_title'], 'description': u['idx_desc'],
         'inLanguage': lang, 'dateModified': ISO_UPDATED, 'isPartOf': {'@id': SITE + '/#website'}, 'publisher': {'@id': SITE + '/#org'},
         'hasPart': [{'@type': 'WebPage', 'url': SITE + url_for(lang, c['slug']), 'name': c['h1'][lang]} for c in CITIES]},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': u['home'], 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': u['guides'], 'item': SITE + path}]},
    ]}
    tiles = ''.join(
        '<a class="tile" href="%s"><img src="/img/dest/%s.webp" width="800" height="1000" alt="" loading="lazy" decoding="async">'
        '<span class="tx"><b>%s</b><span>%s</span><i>%s</i></span></a>'
        % (url_for(lang, c['slug']), c['slug'], E(c['name'][lang]), E(c['tile'][lang]), E(u['read']))
        for c in CITIES)
    credits = ' · '.join(credit_html(c, lang) for c in CITIES)
    body = [head(lang, u['idx_title'], u['idx_desc'], path, p_ar, p_en, og, ld), '<body>',
            header(lang, p_en if lang == 'ar' else p_ar),
            '<main id="main"><section class="hero idx"><div class="wrap"><div class="hero-txt">',
            '<nav class="crumbs" aria-label="%s"><a href="/">%s</a> <span aria-hidden="true">%s</span> <span aria-current="page">%s</span></nav>'
            % (E(u['crumbs']), E(u['home']), '›', E(u['guides'])),
            '<h1>%s</h1><p class="lead">%s</p></div></div></section>' % (E(u['idx_h1']), E(u['idx_lead'])),
            '<div class="wrap body"><div class="tiles">%s</div>' % tiles,
            '<p class="more">%s <a class="btn line" href="/#search">%s</a></p>' % (E(u['search_any']), E(u['search_btn'])),
            '<p class="updated">%s</p></div></main>' % E(u['updated'].format(d=UPDATED[lang])),
            footer(lang, '<p>%s · <a href="https://www.pexels.com/license/" target="_blank" rel="noopener">%s</a></p>' % (credits, E(u['license'].format(site='Pexels')))),
            cf_beacon(), '</body>', '</html>', '']
    return '\n'.join(body)


def write(rel, text):
    p = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(text)
    print('wrote', rel, len(text.encode('utf-8')), 'bytes')


if __name__ == '__main__':
    for lang in ('ar', 'en'):
        base = 'destinations' if lang == 'ar' else 'en/destinations'
        write(base + '/index.html', index_page(lang))
        for c in CITIES:
            write('%s/%s/index.html' % (base, c['slug']), city_page(c, lang))
