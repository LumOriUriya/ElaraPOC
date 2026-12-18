// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read available looks and insert fittings only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "elara",
};

// Fictional demo brand. No address and no phone on this site. The contact email stays a placeholder
// until a client gives one; placeholders are never shown.
window.BRAND = { id: "elara", name: "Maison Elara", email: "hello@example.com", lang: "he" };

// Fallback when elara.looks is not reachable (before setup.sql runs, or offline).
// image: a key in img/ (<key>-page.webp, <key>-page-s.webp) or a full URL uploaded from the admin.
window.LOOKS = [
  {
    slug: "emerald-gown", image: "a4", price_from: 14800, sort: 1, available: true,
    name: { en: "The emerald gown", he: "שמלת האזמרגד", ru: "Изумрудное платье", ar: "الفستان الزمردي" },
    fabric: { en: "Silk satin, emerald, 3 m", he: "סאטן משי, אזמרגד, 3 מטרים", ru: "Шёлковый атлас, изумрудный, 3 м", ar: "ساتان حريري، زمردي، 3 أمتار" },
    notes: {
      en: ["Cut on the bias, so the silk falls close without a zip.", "Cowl neckline draped on the form, then fixed by hand.", "Hem left to hang for two days before it is turned."],
      he: ["נגזרת באלכסון, כך שהמשי נופל צמוד בלי רוכסן.", "צווארון קאול שנפרש על הבובה ונקבע ביד.", "המכפלת תלויה יומיים לפני שהיא מקופלת."],
      ru: ["Крой по косой: шёлк ложится по фигуре без молнии.", "Ворот-хомут драпируется на манекене и закрепляется вручную.", "Подол два дня отвисает, прежде чем его подшивают."],
      ar: ["مقصوص بالورب، فينسدل الحرير قريبًا من الجسم بلا سحّاب.", "ياقة منسدلة تُطوى على المانيكان ثم تُثبَّت باليد.", "يُترك الذيل معلّقًا يومين قبل أن يُثنى."],
    },
  },
  {
    slug: "ivory-suit", image: "l1", price_from: 9600, sort: 2, available: true,
    name: { en: "The ivory suit", he: "החליפה בצבע שנהב", ru: "Костюм цвета слоновой кости", ar: "البدلة العاجية" },
    fabric: { en: "Wool crepe, ivory", he: "קרפ צמר, שנהב", ru: "Шерстяной креп, слоновая кость", ar: "كريب صوفي، عاجي" },
    notes: {
      en: ["Jacket canvassed by hand, so the lapel rolls on its own.", "Trousers cut high, with a long, straight leg.", "Lining in silk, stitched in by hand at the hem."],
      he: ["ז׳קט עם בטנת קנבס בתפירת יד, כך שהדש מתגלגל מעצמו.", "מכנסיים בגזרה גבוהה, עם רגל ארוכה וישרה.", "בטנה ממשי, נתפרת ביד בשולי הבגד."],
      ru: ["Пиджак с ручным холстом: лацкан ложится сам.", "Брюки с высокой посадкой и длинной прямой штаниной.", "Подкладка из шёлка, по низу пришита вручную."],
      ar: ["سترة بحشوة كانفاس مخيطة باليد، فيلتفّ طرف الياقة وحده.", "بنطال بخصر عالٍ وساق طويلة مستقيمة.", "بطانة من الحرير تُخاط باليد عند الحافة."],
    },
  },
  {
    slug: "slip-dress-set", image: "l2", price_from: 6900, sort: 3, available: true,
    name: { en: "The slip dress and organza shirt", he: "שמלת הסליפ וחולצת האורגנזה", ru: "Платье-комбинация и рубашка из органзы", ar: "فستان السليب وقميص الأورغنزا" },
    fabric: { en: "Silk charmeuse and silk organza, black", he: "שרמז משי ואורגנזת משי, שחור", ru: "Шёлковый шармез и шёлковая органза, чёрные", ar: "شارموز حريري وأورغنزا حريرية، أسود" },
    notes: {
      en: ["Slip cut on the bias, with French seams inside.", "Organza shirt finished with hand-rolled edges.", "Straps set at the second fitting, to the millimetre."],
      he: ["הסליפ נגזר באלכסון, עם תפרים צרפתיים מבפנים.", "חולצת האורגנזה גמורה בשוליים מגולגלים ביד.", "הכתפיות נקבעות במדידה השנייה, עד המילימטר."],
      ru: ["Комбинация скроена по косой, внутри французские швы.", "Края рубашки из органзы подрублены вручную.", "Бретели выставляются на второй примерке, до миллиметра."],
      ar: ["السليب مقصوص بالورب، بدرزات فرنسية من الداخل.", "حواف قميص الأورغنزا ملفوفة باليد.", "تُضبط الحمّالات في القياس الثاني، بالمليمتر."],
    },
  },
  {
    slug: "camel-coat", image: "l3", price_from: 11200, sort: 4, available: true,
    name: { en: "The camel coat", he: "מעיל הגמל", ru: "Пальто цвета кэмел", ar: "المعطف الجملي" },
    fabric: { en: "Double-faced wool and cashmere, camel", he: "צמר וקשמיר דו־צדדי, גמל", ru: "Двусторонняя шерсть с кашемиром, кэмел", ar: "صوف وكشمير بوجهين، جملي" },
    notes: {
      en: ["Double-faced cloth, so the coat needs no lining.", "Edges split and closed by hand, seam by seam.", "Length set at the toile fitting, to the ankle."],
      he: ["אריג דו־צדדי, כך שהמעיל לא צריך בטנה.", "השוליים מפוצלים ונסגרים ביד, תפר אחרי תפר.", "האורך נקבע במדידת הטואל, עד הקרסול."],
      ru: ["Двусторонняя ткань: пальто не нуждается в подкладке.", "Края расщепляются и закрываются вручную, шов за швом.", "Длина задаётся на примерке макета, до щиколотки."],
      ar: ["قماش بوجهين، فلا يحتاج المعطف إلى بطانة.", "تُفصل الحواف وتُغلق باليد، درزة بعد درزة.", "يُحدَّد الطول في قياس النموذج الأولي، حتى الكاحل."],
    },
  },
];
