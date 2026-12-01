/* نُزُل — اتجاه الصفحة قبل أول رسم (نفس منطق اختيار اللغة في الصفحة) عشان الصفحة الإنجليزية ما تقفز من اليمين لليسار */
(function () {
  try {
    var l = 'ar', s = localStorage.getItem('nuzul_lang');
    if (s === 'en' || s === 'ar') l = s;
    var q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'ar') l = q;
    if (l === 'en') { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
  } catch (e) {}
})();
