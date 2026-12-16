/* نُزُل — صيغ العدد (v2، المرحلة 2): مساعد واحد للجمع في كل الصفحات، من Intl.PluralRules('ar') و('en').
   العربي له ست حالات: صفر، واحد، اثنان، قليل (3–10 و103–110…)، كثير (11–99…)، وغيرها (100، 101…). الأرقام غربية دائماً.
   الاستخدام: NZ_PLURAL('ar', 3, 'night') ← «3 ليالٍ»، NZ_PLURAL('en', 1, 'room') ← «1 room»،
   أو بصيغ خاصة: NZ_PLURAL('ar', n, {one: '…', two: '…', few: '# …', many: '# …', other: '# …'}) (# مكان العدد). */
(function () {
  'use strict';
  var W = {
    ar: {
      night: { one: 'ليلة', two: 'ليلتان', few: '# ليالٍ', many: '# ليلة', other: '# ليلة' },
      adult: { one: 'بالغ', two: 'بالغان', few: '# بالغين', many: '# بالغًا', other: '# بالغ' },
      child: { one: 'طفل', two: 'طفلان', few: '# أطفال', many: '# طفلًا', other: '# طفل' },
      room: { one: 'غرفة', two: 'غرفتان', few: '# غرف', many: '# غرفة', other: '# غرفة' },
      city: { one: 'مدينة وحدة', two: 'مدينتان', few: '# مدن', many: '# مدينة', other: '# مدينة' }
    },
    en: {
      night: { one: '# night', other: '# nights' },
      adult: { one: '# adult', other: '# adults' },
      child: { one: '# child', other: '# children' },
      room: { one: '# room', other: '# rooms' },
      city: { one: '# city', other: '# cities' }
    }
  };
  var rules = {};
  function cat(lang, n) {
    try { return (rules[lang] || (rules[lang] = new Intl.PluralRules(lang))).select(n); } catch (e) {}
    // متصفح بدون PluralRules: نفس القاعدة مكتوبة باليد
    if (lang !== 'ar') return n === 1 ? 'one' : 'other';
    var h = n % 100;
    return n === 0 ? 'zero' : n === 1 ? 'one' : n === 2 ? 'two' : h >= 3 && h <= 10 ? 'few' : h >= 11 ? 'many' : 'other';
  }
  function plural(lang, n, forms) {
    var L = lang === 'en' ? 'en' : 'ar', f = typeof forms === 'string' ? W[L][forms] : forms;
    n = Math.round(Number(n)) || 0;
    if (!f) return String(n);
    var c = cat(L, n), s = f[c] || (c === 'zero' ? f.other : null) || f.other || '#';
    return s.replace('#', String(n));
  }
  plural.category = cat;
  plural.words = W;
  window.NZ_PLURAL = plural;
})();
