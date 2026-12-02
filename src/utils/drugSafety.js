// ============================================================================
// بيانات السلامة والتحذيرات الطبية لكل مادة فعالة — تُعرض أسفل «طريقة الاستخدام».
// ============================================================================

/**
 * تنظيم النص للمقارنة (إزالة التشكيل وتوحيد الحروف).
 */
function normalize(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

// تحذيرات حسب المادة الفعالة / الكلمات الدالة
const BY_INGREDIENT = [
  {
    terms: ["paracetamol", "acetaminophen", "باراسيتامول"],
    severity: "high",
    warning:
      "يُحذر لمرضى الكبد — تجنب الجمع مع مستحضرات أخرى تحتوي على باراسيتامول، ولا تتجاوز 4 جرام يوميًا.",
  },
  {
    terms: ["ibuprofen", "ايبوبروفين", "ديكلوفيناك", "diclofenac"],
    severity: "moderate",
    warning:
      "يُؤخذ بعد الطعام — يُحذر لمرضى قرحة المعدة والضغط والكلى، ويُمنع مع أدوية سيولة الدم.",
  },
  {
    terms: ["aspirin", "اسبرين"],
    severity: "high",
    warning:
      "يُحذر لمرضى قرحة المعدة ومشاكل النزيف — يُؤخذ بعد الطعام وبإشراف طبي فقط، ولا يُعطى للأطفال.",
  },
  {
    terms: [
      "اموكسيسيلين",
      "أموكسيسيلين",
      "amoxicillin",
      "كلافولانيك",
      "clavulanic",
    ],
    severity: "moderate",
    warning:
      "يُصرف بوصفة طبية — يُحذر لمَن لديه حساسية من البنسلين، وأكمل الجرعة كاملة لتفادي مقاومة البكتيريا.",
  },
  {
    terms: ["اوميبرازول", "أوميبرازول", "omeprazole"],
    severity: "moderate",
    warning:
      "يُؤخذ قبل الأكل بنصف ساعة على الريق — يُحذر الاستخدام الطويل دون متابعة طبية.",
  },
  {
    terms: ["سيتريزين", "cetirizine", "لوراتادين", "loratadine"],
    severity: "moderate",
    warning: "قد يسبب نعاسًا — يُحذر لمَن يقود السيارة أو يعمل على آلات ثقيلة.",
  },
  {
    terms: ["زيلوميتازولين", "xylometazoline"],
    severity: "moderate",
    warning:
      "لا يُستخدم أكثر من 5-7 أيام متصلة — يُحذر لمرضى ارتفاع ضغط الدم وأمراض القلب.",
  },
  {
    terms: ["امينوجليكوزيد", "اموكسيسيلين", "التخدير"],
    severity: "moderate",
    warning: "يُتبع تعليمات الطبيب بدقة، وأكمل الكورس العلاجي كاملًا.",
  },
  {
    terms: ["ريتينول", "retinol", "فيتامين c", "vitamin c", "حمض"],
    severity: "moderate",
    warning:
      "قد يسبب حساسية للشمس — استخدم واقي شمس وتجنب الجمع مع مقشرات قوية في نفس اليوم.",
  },
  {
    terms: ["حديد", "iron", "فيروجلوبين", "feroglobin"],
    severity: "moderate",
    warning:
      "يُؤخذ مع فيتامين سي لتحسين الامتصاص — تجنب تناوله مع الشاي أو القهوة أو مضادات الحموضة.",
  },
  {
    terms: ["كالسيوم", "calcium"],
    severity: "moderate",
    warning:
      "يُفضّل تناوله مع الطعام — لا تتجاوزه مع المضادات الحيوية (فلوروكينولون) في نفس الوقت.",
  },
  {
    terms: ["ماغنسيوم", "magnesium"],
    severity: "moderate",
    warning: "قد يسبب انخفاضًا طفيفًا بضغط الدم — يُحذر لمرضى الكلى المزمن.",
  },
  {
    terms: ["زنك", "zinc"],
    severity: "moderate",
    warning:
      "يُؤخذ بعد الطعام لتفادي الغثيان — لا يُجمع مع الحديد في نفس الجرعة.",
  },
  {
    terms: ["بوفيدون ايودين", "بوفيدون أيودين", "povidone iodine"],
    severity: "moderate",
    warning:
      "للاستخدام الخارجي فقط — تجنب ملامسة العينين ويُحذر لمن لديه حساسية من اليود أو مشاكل الغدة الدرقية.",
  },
  {
    terms: ["كلوريد الصوديوم", "sodium chloride"],
    severity: "moderate",
    warning:
      "للاستخدام الخارجي أو وفق تعليمات الطبيب — يُحذر لمَن يعاني من ارتفاع ضغط الدم عند الاستخدام الوريدي.",
  },
  {
    terms: ["فلورايد", "fluoride"],
    severity: "moderate",
    warning: "لا يُبلع بكميات كبيرة — يُحذر للأطفال دون 6 سنوات دون إشراف.",
  },
  {
    terms: ["ايثانول", "إيثانول", "ethanol"],
    severity: "moderate",
    warning:
      "سريع الاشتعال — للاستخدام الخارجي فقط وعيدًا عن العينين والأطفال.",
  },
  {
    terms: ["ديكسبانثينول", "dexpanthenol"],
    severity: "moderate",
    warning:
      "للاستخدام الخارجي — يُحذر على الجروح المفتوحة العميقة دون استشارة طبية.",
  },
  {
    terms: ["امليز", "amelie", "نيكوتين", "nicotine"],
    severity: "moderate",
    warning: "يُحذر للمدخنين وغيره وفق الاستخدام المخصص.",
  },
];

// تحذيرات حسب الفئة العامة
const BY_CATEGORY = [
  {
    categories: ["المسكنات"],
    severity: "moderate",
    warning: "يُؤخذ بعد الطعام — يُحذر لمرضى قرحة المعدة والضغط.",
  },
];

/**
 * يرجع كائن التحذير الطبي (نص التحذير + درجة الخطورة) للمنتج
 * أو null إذا لم تكن هناك تحذيرات مخصصة.
 * @param {{ activeIngredient?: string, name?: string, category?: string, subCategory?: string }} product
 * @returns {{ warning: string, severity: 'high'|'moderate' } | null}
 */
export function getDrugSafetyWarning(product) {
  if (!product) return null;

  const haystack = normalize(
    `${product.activeIngredient || ""} ${product.name || ""} ${product.subCategory || ""} ${product.category || ""}`,
  );

  for (const entry of BY_INGREDIENT) {
    if (entry.terms.some((term) => haystack.includes(normalize(term)))) {
      return { warning: entry.warning, severity: entry.severity };
    }
  }

  for (const entry of BY_CATEGORY) {
    if (
      entry.categories.some((cat) =>
        normalize(product.subCategory).includes(normalize(cat)),
      )
    ) {
      return { warning: entry.warning, severity: entry.severity };
    }
  }

  return null;
}

/**
 * منتجات البدائل بنفس المادة الفعالة (مع استبعاد المنتج الحالي).
 * لا تُرجع بدائل للمنتجات «غير منطبق» المادة الفعالة أو الفارغة.
 */
export function getSameIngredientAlternatives(product, allDrugs = []) {
  if (!product || !allDrugs.length) return [];
  const ingredient = normalize(product.activeIngredient);
  if (!ingredient || ingredient === normalize("غير منطبق")) return [];

  const normalizeName = (name) =>
    normalize(name)
      .replace(/\s*\d+\s*(مج|مجم|مجم|مل|جم|%|spf)\b/g, "")
      .trim();

  const currentName = normalizeName(product.name);

  return allDrugs.filter((item) => {
    if (Number(item.id) === Number(product.id)) return false;
    if (normalize(item.activeIngredient) !== ingredient) return false;
    const itemName = normalizeName(item.name);
    // نستبعد نفس الدواء بنفس الاسم فقط إن كان من نفس القسم بالضبط
    return !(
      itemName &&
      itemName === currentName &&
      item.category === product.category
    );
  });
}

export default getDrugSafetyWarning;
