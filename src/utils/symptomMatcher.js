// ============================================================================
// المطابقة الذكية للأعراض (Symptom-Based Matcher) — المساعد الصيدلي الذكي
// تربط اختيار المستخدم أو كتابته الحرة بالأدوية المناسبة من كتالوج الموقع.
// ============================================================================

import { drugs } from "../data/drugs";

/**
 * تطبيع النص العربي/الإنجليزي لمقارنة الأعراض.
 */
function normalize(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * تعريف أعراض/شكاوى شائعة مع كلمات مفتاحية وإرشاد صيدلي أولي
 * وقواعد اختيار المنتجات من الكتالوج.
 */
export const SYMPTOM_RULES = [
  {
    id: "headache",
    label: "صداع / ألم",
    groupId: "pain",
    keywords: [
      "صداع",
      "صدع",
      "شقيقه",
      "ألم",
      "الم",
      "وجع",
      "اسنان",
      "ضرس",
      "عضلات",
      "ظهر",
      "headache",
      "migraine",
      "pain",
      "toothache",
    ],
    advice:
      "الراحة في مكان هادئ وتقليل الشاشات مع شرب كمية كافية من الماء، والباراسيتامول هو الخيار الأول الأكثر أمانًا لأغلب حالات الصداع البسيط. تجنب تكرار المسكنات أكثر من 3 أيام متتالية.",
    match: (d) =>
      ["مسكنات وخوافض حرارة", "مسكنات ومضادات التهاب"].includes(d.subCategory),
    max: 3,
  },
  {
    id: "cold",
    label: "برد / إنفلونزا",
    groupId: "flu",
    keywords: [
      "برد",
      "انفلونزا",
      "كحة",
      "كحه",
      "سعال",
      "زكام",
      "رشح",
      "حلق",
      "حراره",
      "سخونه",
      "احتقان",
      "انف",
      "cold",
      "flu",
      "cough",
      "sore throat",
      "fever",
    ],
    advice:
      "خذ قسطًا كافيًا من الراحة واشرب سوائل دافئة بانتظام، واستخدم محلولًا ملحيًا للأنف لتخفيف الاحتقان. معظم نزلات البرد فيروسية ولا تحتاج مضادًا حيويًا.",
    match: (d) =>
      [
        "مسكنات وخوافض حرارة",
        "أدوية البرد والإنفلونزا",
        "أدوية الأنف والجيوب",
        "مضادات الهيستامين",
      ].includes(d.subCategory),
    max: 3,
  },
  {
    id: "cough",
    label: "كحة / سعال",
    groupId: "flu",
    keywords: [
      "كحة",
      "كحه",
      "سعال",
      "بلغم",
      "حنجرة",
      "حلق جاف",
      "cough",
      "phlegm",
    ],
    advice:
      "أكثر من السوائل الدافئة وتجنب التدخين والهواء البارد، ويمكن استخدام شراب مهدئ للسعال مع مراعاة الجرعة حسب العمر.",
    match: (d) =>
      [
        "أدوية البرد والإنفلونزا",
        "أدوية الأنف والجيوب",
        "مسكنات وخوافض حرارة",
      ].includes(d.subCategory),
    max: 2,
  },
  {
    id: "acid",
    label: "حموضة / حرقة المعدة",
    groupId: "digest",
    keywords: [
      "حموضه",
      "حموضة",
      "حرقه",
      "حرقان",
      "ارتجاع",
      "المعده",
      "معدة",
      "قرحه",
      "قرحة",
      "acid",
      "reflux",
      "heartburn",
      "gastric",
    ],
    advice:
      "تجنب الوجبات الدسمة والحارة والكافيين قبل النوم، وقسّم وجباتك لأجزاء صغيرة. مضادات الحموضة تخفف الأعراض مؤقتًا، ويُفضل مراجعة الصيدلي إذا تكررت.",
    match: (d) => d.subCategory === "قرحة وحمض المعدة",
    max: 2,
  },
  {
    id: "stomach",
    label: "مغص / إسهال",
    groupId: "digest",
    keywords: [
      "مغص",
      "اسهال",
      "إسهال",
      "امساك",
      "إمساك",
      "بطن",
      "معدة",
      "قيء",
      "غثيان",
      "قولون",
      "diarrhea",
      "constipation",
      "stomach",
      "nausea",
    ],
    advice:
      "عوّض السوائل والأملاح المفقودة محلول الإماهة الفموية، وتجنّب الأطعمة الدسمة. راجع الطبيب فورًا إذا ظهر دم في البراز أو القيء أو استمر الألم الشديد.",
    match: (d) => d.subCategory === "الجهاز الهضمي",
    max: 2,
  },
  {
    id: "allergy",
    label: "حساسية / حكة",
    groupId: "pain",
    keywords: [
      "حساسيه",
      "حساسية",
      "حكه",
      "حكة",
      "رشح انفي",
      "عطس",
      "طفح",
      "هرش",
      "allergy",
      "itching",
      "sneezing",
    ],
    advice:
      "تجنب مسببات الحساسية في محيطك، ومضادات الهيستامين تخفف العطس والحكة، وقد تسبب نعاسًا فلا تقُد السيارة بعدها.",
    match: (d) => d.subCategory === "مضادات الهيستامين",
    max: 2,
  },
  {
    id: "burns",
    label: "حروق / جروح",
    groupId: "other",
    keywords: [
      "حرق",
      "حروق",
      "جرح",
      "جروح",
      "خدش",
      "لسعه",
      "لسعة",
      "burn",
      "wound",
      "cut",
    ],
    advice:
      "اغسل الجرح بماء جارٍ ومحلول ملح معقم، ثم ضماد معقم بعد تطهير بسيط. لا تضع مواد عشوائية على الحرق، وتوجّه للطوارئ إذا كان الحرق واسعًا.",
    match: (d) =>
      [
        "العناية بالجلد والجروح",
        "مطهرات",
        "أدوية الجروح",
        "ضمادات وشاش",
      ].includes(d.subCategory),
    max: 3,
  },
  {
    id: "skin",
    label: "عناية بالبشرة",
    groupId: "skin_hair",
    keywords: [
      "بشره",
      "بشرة",
      "حبوب",
      "حب الشباب",
      "تهيج",
      "نضاره",
      "ترطيب",
      "واقي شمس",
      "skin",
      "acne",
      "moisturizer",
      "sunscreen",
    ],
    advice:
      "اغسل وجهك بمنظف لطيف مرتين يوميًا ثم رطب، واستخدم واقي شمس بعامل حماية 30 أو أكثر. تجنب خلط الريتينول مع الأحماض في نفس الليلة.",
    match: (d) =>
      [
        "منظفات الوجه",
        "مرطبات",
        "واقيات الشمس",
        "علاجات حب الشباب",
        "سيرومات",
        "العناية بالجلد والجروح",
      ].includes(d.subCategory) ||
      d.category === "عناية بالبشرة" ||
      d.category === "منتجات البشرة الأكثر مبيعاً",
    max: 3,
  },
  {
    id: "hair",
    label: "عناية بالشعر",
    groupId: "skin_hair",
    keywords: [
      "شعر",
      "قشره",
      "تساقط",
      "جاف",
      "شامبو",
      "hair",
      "dandruff",
      "hair loss",
      "shampoo",
    ],
    advice:
      "قلل استخدام أدوات الحرارة العالية والمواد الكيميائية القوية، واختبر أي منتج جديد على منطقة صغيرة أولًا. إن كان التساقط مفاجئًا فاستشر طبيبًا.",
    match: (d) =>
      ["شامبو", "بلسم", "زيوت وسيروم", "أمبولات وعلاجات"].includes(
        d.subCategory,
      ) || d.category === "منتجات العناية بالشعر",
    max: 3,
  },
  {
    id: "vitamins",
    label: "فيتامينات / مناعة",
    groupId: "other",
    keywords: [
      "فيتامين",
      "فيتامينات",
      "مناعه",
      "مناعة",
      "حديد",
      "زنك",
      "كالسيوم",
      "مكمل",
      "vitamin",
      "immunity",
      "supplement",
    ],
    advice:
      "المكملات تُؤخذ وفق الجرعة المكتوبة على العلبة، وبعض المعادن تتعارض مع المضادات الحيوية، فافصل بينها بساعتين على الأقل.",
    match: (d) =>
      d.category === "الفيتامينات" ||
      d.category === "المكملات الغذائية" ||
      d.subCategory === "معادن",
    max: 3,
  },
];

/**
 * يطابق النص الحر أو اسم المجموعة مع قاعدة عرض مناسبة.
 * @param {string} text
 * @returns {object|null}
 */
export function matchSymptomRule(text) {
  const haystack = normalize(text);
  if (!haystack) return null;

  let best = null;
  let bestScore = 0;

  for (const rule of SYMPTOM_RULES) {
    let score = 0;
    for (const keyword of rule.keywords) {
      const normalizedKeyword = normalize(keyword);
      if (!normalizedKeyword) continue;
      if (haystack.includes(normalizedKeyword)) {
        // كلمة أطول = تطابق أدق، وتلك التي تطابق كلمة مستقلة ترتفع أولوية
        score += normalizedKeyword.length;
        if (new RegExp(`(^|\\s)${normalizedKeyword}($|\\s)`).test(haystack)) {
          score += 4;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }

  return bestScore > 0 ? best : null;
}

/**
 * منتجات مقترحة للعرض في الشات بوت (2 إلى 3 بطاقات).
 * @param {string} text نص الحر أو اسم الشكوى
 * @returns {{ rule: object, products: Array, advice: string } | null}
 */
export function suggestProductsForSymptom(text) {
  const rule = matchSymptomRule(text);
  if (!rule) return null;

  const available = drugs.filter((drug) => drug.inStock !== false);
  const matched = available.filter((drug) => {
    try {
      return rule.match(drug);
    } catch {
      return false;
    }
  });

  // ترتيب: الأكثر ملاءمة للأعراض مع تفادي التكرار باسم تجاري واحد
  const seenNames = new Set();
  const products = matched
    .filter((drug) => {
      const key = normalize(drug.name).replace(/\s+/g, " ");
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    })
    .slice(0, rule.max || 3);

  return {
    rule,
    products,
    advice: rule.advice,
  };
}

/**
 * إرشاد افتراضي عند عدم القدرة على مطابقة الشكوى.
 */
export function fallbackAdvice() {
  return "شكرًا لوصفك للحالة. سنمرر التفاصيل للصيدلي؛ ولو ظهرت صعوبة في التنفس أو ألم صدر أو نزيف غير مبرر فاتجه للطوارئ فورًا.";
}

export default suggestProductsForSymptom;
