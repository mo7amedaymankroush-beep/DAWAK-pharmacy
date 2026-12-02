// ============================================================================
// نظام فاحص التفاعلات الدوائية الذكي (Smart Drug Interaction Checker)
// مصفوفة علمية دقيقة لفحص التعارضات وتكرار المواد الفعالة في عربة التسوق.
// ============================================================================

import { drugs } from "../data/drugs";

/**
 * تنظيف وتطبيع النصوص الإنجليزية والعربية للمقارنة.
 */
function normalizeText(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, "") // إزالة التشكيل
    .replace(/\u0640/g, "") // إزالة التطويل
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^a-z0-9\u0600-\u06FF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * استخراج بيانات المادة الفعالة واسم الدواء من عنصر السلة أو الكتالوج.
 */
function resolveDrugInfo(item) {
  const catalogItem = drugs.find((d) => Number(d.id) === Number(item.id)) || {};
  const name = item.name || catalogItem.name || "";
  const activeIngredient =
    item.activeIngredient || catalogItem.activeIngredient || "";
  const subCategory = item.subCategory || catalogItem.subCategory || "";
  const category = item.category || catalogItem.category || "";

  return {
    id: item.id,
    name,
    activeIngredient,
    subCategory,
    category,
    normalized: normalizeText(`${name} ${activeIngredient}`),
  };
}

/**
 * مصفوفة المجموعات الدوائية والكلمات الدالة باللغتين العربية والإنجليزية.
 */
const DRUG_CLASSES = {
  // باراسيتامول
  paracetamol: {
    label: "باراسيتامول (Paracetamol)",
    terms: [
      "paracetamol",
      "acetaminophen",
      "باراسيتامول",
      "بانادول",
      "panadol",
      "سيتال",
      "cetal",
      "بارامول",
      "paramol",
      "ادول",
      "adol",
      "ابيمول",
      "abimol",
    ],
  },
  // إيبوبروفين
  ibuprofen: {
    label: "إيبوبروفين (Ibuprofen)",
    terms: [
      "ibuprofen",
      "ايبوبروفين",
      "بروفين",
      "brufen",
      "ماركوفين",
      "كتافلاي",
    ],
  },
  // ديكلوفيناك
  diclofenac: {
    label: "ديكلوفيناك (Diclofenac)",
    terms: [
      "diclofenac",
      "ديكلوفيناك",
      "فولتارين",
      "voltaren",
      "كتافلام",
      "cataflam",
      "انتيفلام",
      "ديكلاك",
      "diclac",
    ],
  },
  // مسكنات مضادات الالتهاب غير الستيرويدية (NSAIDs)
  nsaids: {
    label: "مسكنات مضادات الالتهاب (NSAIDs)",
    terms: [
      "ibuprofen",
      "ايبوبروفين",
      "بروفين",
      "brufen",
      "diclofenac",
      "ديكلوفيناك",
      "فولتارين",
      "voltaren",
      "كتافلام",
      "cataflam",
      "ketoprofen",
      "كيتوبروفين",
      "كتوفان",
      "ketofan",
      "باي الكوفان",
      "naproxen",
      "نابروكسين",
      "celecoxib",
      "سيليكوكسيب",
      "سيلبريكس",
      "celebrex",
      "ميلوكسيكام",
      "meloxicam",
      "بيروكسيكام",
      "piroxicam",
      "فيلدين",
      "feldene",
    ],
  },
  // مسيلات الدم ومضادات التخثر
  bloodThinners: {
    label: "أدوية سيولة الدم ومضادات التخثر",
    terms: [
      "aspirin",
      "اسبرين",
      "اسبرين بروتكت",
      "aspirin protect",
      "جوسبرين",
      "jusprin",
      "warfarin",
      "وارفارين",
      "ماريفان",
      "marevan",
      "clopidogrel",
      "كلوبيدوجريل",
      "بلافيكس",
      "plavix",
      "rivaroxaban",
      "ريفاروكسابان",
      "زاريلتو",
      "xarelto",
      "اليكويس",
      "eliquis",
      "ابيكسابان",
      "apixaban",
    ],
  },
  // أدوية الضغط (ACE inhibitors, ARBs, CCBs)
  bloodPressure: {
    label: "أدوية علاج ضغط الدم",
    terms: [
      "enalapril",
      "اينالابريل",
      "انالابريل",
      "lisinopril",
      "ليسينوبريل",
      "كابوتين",
      "كابتوبريل",
      "captopril",
      "losartan",
      "لوسارتان",
      "valsartan",
      "فالسارتان",
      "ديوفان",
      "diovan",
      "amlodipine",
      "املوديبين",
      "نورفاسك",
      "norvasc",
      "بيتا بلوكر",
      "كونكور",
      "concor",
      "بيسوبرولول",
      "bisoprolol",
      "ميتوبرولول",
      "metoprolol",
    ],
  },
  // المضادات الحيوية الفلوروكينولونات والتيتراسايكلن والماكروليدات
  chelationAntibiotics: {
    label: "مضادات حيوية معينة (فلوروكينولون / تتراسيكلين)",
    terms: [
      "ciprofloxacin",
      "سيبروفلوكساسين",
      "سيبروسين",
      "سيبروباي",
      "cipro",
      "levofloxacin",
      "ليفوفلوكساسين",
      "تاريفيد",
      "doxycycline",
      "دوكسيسيكلين",
      "دوكسي كوست",
      "تتراسيكلين",
      "tetracycline",
      "azithromycin",
      "ازيثرومايسين",
      "زيثرون",
      "zithromax",
    ],
  },
  // المعادن ومضادات الحموضة التي ترتبط بالمضادات
  mineralsAndAntacids: {
    label: "مكملات المعادن ومضادات الحموضة (كالسيوم / حديد / زنك / ماغنسيوم)",
    terms: [
      "calcium",
      "كالسيوم",
      "iron",
      "حديد",
      "فيروجلوبين",
      "feroglobin",
      "فرافيرو",
      "zinc",
      "زنك",
      "magnesium",
      "ماغنسيوم",
      "ماغنسيوم جليسينات",
      "مالوكس",
      "جافيسكون",
      "مضاد حموضة",
      "antacid",
    ],
  },
  // أدوية الستاتين لتخفيض الكوليسترول
  statins: {
    label: "أدوية الكوليسترول (الستاتين)",
    terms: [
      "atorvastatin",
      "اتورفاستاتين",
      "اتور",
      "ator",
      "ليبيتور",
      "lipitor",
      "simvastatin",
      "سيمفاستاتين",
      "زوكور",
      "zocor",
      "rosuvastatin",
      "روستور",
      "كريستور",
      "crestor",
    ],
  },
  // مثبطات CYP3A4 (مضادات الماكروليد والفطريات)
  statinInteractors: {
    label: "مضادات ماكروليد أو مضادات فطريات معينة",
    terms: [
      "clarithromycin",
      "كلاريثرومايسين",
      "كلاسيد",
      "klacid",
      "erythromycin",
      "اريثرومايسين",
      "itraconazole",
      "ايتراكونازول",
      "ايترابكس",
      "fluconazole",
      "فلوكونازول",
      "ديفلوكان",
      "diflucan",
      "كيتوكونازول",
      "ketoconazole",
    ],
  },
};

/**
 * فحص ما إذا كان الدواء ينتمي إلى مجموعة دوائية معينة.
 */
function matchesClass(drugInfo, classKey) {
  const cls = DRUG_CLASSES[classKey];
  if (!cls) return false;
  return cls.terms.some((term) =>
    drugInfo.normalized.includes(normalizeText(term)),
  );
}

/**
 * القواعد العلمية للتفاعلات بين أزواج المجموعات.
 */
const INTERACTION_RULES = [
  // 1) تعارض مضادات الالتهاب (NSAIDs) مع مسيلات الدم (Aspirin, Warfarin, etc.)
  {
    id: "nsaids_blood_thinners",
    classA: "nsaids",
    classB: "bloodThinners",
    severity: "high", // خطورة عالية
    title: "تعارض مسكنات الالتهاب مع مسيلات الدم",
    description:
      "تناول مسكنات مضادات الالتهاب مع أدوية السيولة أو الأسبرين يضاعف خطر حدوث نزيف حاد وقرحة أو تهيج شديد بجدار المعدة.",
    recommendation:
      "تجنب الجمع بينهما معاً، واستبدل المسكن بالباراسيتامول الآمن، أو استشر الصيدلي المعتمد فوراً لتحديد الجرعة الواقية للمعدة.",
  },
  // 2) تعارض مسكنات (NSAIDs) مع أدوية الضغط
  {
    id: "nsaids_blood_pressure",
    classA: "nsaids",
    classB: "bloodPressure",
    severity: "moderate", // خطورة متوسطة
    title: "تأثير المسكنات على أدوية الضغط والكلى",
    description:
      "تؤدي المسكنات غير الستيرويدية إلى احتباس السوائل وتضييق أوعية الكلى، مما يقلل من فاعلية دواء الضغط وقد يتسبب في ارتفاعه.",
    recommendation:
      "يفضل استخدام الباراسيتامول كمسكن أولي لمرضى الضغط، مع قياس ضغط الدم بانتظام ومراجعة الصيدلي.",
  },
  // 3) تعارض المضادات الحيوية مع مكملات المعادن ومضادات الحموضة
  {
    id: "antibiotics_minerals",
    classA: "chelationAntibiotics",
    classB: "mineralsAndAntacids",
    severity: "moderate", // خطورة متوسطة
    title: "ضعف امتصاص المضاد الحيوي مع المعادن",
    description:
      "ترتبط المعادن (كالسيوم، حديد، زنك، ماغنسيوم) بالمضاد الحيوي في المعدة وتشكل مركباً غير قابل للامتصاص، مما يفقد المضاد الحيوي فاعليته العلاجية.",
    recommendation:
      "يجب الفصل بين تناول المضاد الحيوي وأي مكمل غذائي أو مضاد حموضة بساعتين على الأقل (قبل المضاد بساعتين أو بعده بـ 4 ساعات).",
  },
  // 4) تعارض أدوية الكوليسترول (الستاتين) مع مضادات معينة
  {
    id: "statins_inhibitors",
    classA: "statins",
    classB: "statinInteractors",
    severity: "high", // خطورة عالية
    title: "خطر تلف وآلام العضلات الحاد",
    description:
      "هذه المضادات الحيوية أو الفطرية تمنع تكسير دواء الكوليسترول في الكبد، مما يرفع تركيزه بالدم لمستويات سمّية قد تضر العضلات والكلى.",
    recommendation:
      "استشر الصيدلي أو الطبيب فوراً لاختيار مضاد حيوي بديل آمن لا يتفاعل مع دواء الكوليسترول.",
  },
];

/**
 * الدالة الرئيسية: فحص عربة التسوق بحثاً عن التفاعلات وتكرار المواد الفعالة.
 * @param {Array} cartItems - قائمة عناصر العربة
 * @returns {{ hasInteractions: boolean, count: number, maxSeverity: string, interactions: Array }}
 */
export function checkCartInteractions(cartItems = []) {
  if (!Array.isArray(cartItems) || cartItems.length < 2) {
    return {
      hasInteractions: false,
      count: 0,
      maxSeverity: "none",
      interactions: [],
    };
  }

  const resolved = cartItems.map(resolveDrugInfo);
  const detected = [];
  const handledPairs = new Set();

  // 1. فحص تكرار نفس المادة الفعالة أو الدواء الأساسي (الجرعة الزائدة المزدوجة)
  const duplicateCheckClasses = [
    {
      key: "paracetamol",
      title: "تكرار مادة الباراسيتامول (خطر الجرعة الزائدة على الكبد)",
      desc: "يحتوي الدواءان على مادة الباراسيتامول نفسها. الجمع بينهما قد يتجاوز الحد الأقصى الآمن (4 جرام يومياً) ويسبب سمية كبدية حادة.",
    },
    {
      key: "ibuprofen",
      title: "تكرار مادة الإيبوبروفين (خطر مضاعف على المعدة والكلى)",
      desc: "كلا الصنفين يحتويان على الإيبوبروفين، مما يرفع خطر النزيف وقرحة المعدة الحادة والإجهاد الكلوي.",
    },
    {
      key: "diclofenac",
      title: "تكرار مادة الديكلوفيناك (جرعة مسكنة مضاعفة)",
      desc: "تناول مستحضرين يحتويان على الديكلوفيناك معاً يزيد الآثار الجانبية على القلب والأوعية والجهاز الهضمي دون فائدة إضافية.",
    },
  ];

  for (const dup of duplicateCheckClasses) {
    const matching = resolved.filter((d) => matchesClass(d, dup.key));
    if (matching.length >= 2) {
      for (let i = 0; i < matching.length; i++) {
        for (let j = i + 1; j < matching.length; j++) {
          const pairKey = [matching[i].id, matching[j].id].sort().join("-");
          if (!handledPairs.has(pairKey)) {
            handledPairs.add(pairKey);
            detected.push({
              id: `dup-${dup.key}-${pairKey}`,
              drugA: matching[i].name,
              drugB: matching[j].name,
              severity: "high",
              title: dup.title,
              description: dup.desc,
              recommendation:
                "اكتفِ بدواء واحد فقط من الاثنين لتجنب التسمم الدوائي، أو راجع الصيدلي لتحديد الجرعة المناسبة.",
            });
          }
        }
      }
    }
  }

  // 2. فحص القواعد العلمية بين الأصناف المختلفة
  for (let i = 0; i < resolved.length; i++) {
    for (let j = i + 1; j < resolved.length; j++) {
      const drugA = resolved[i];
      const drugB = resolved[j];
      const pairKey = [drugA.id, drugB.id].sort().join("-");

      if (handledPairs.has(pairKey)) continue;

      for (const rule of INTERACTION_RULES) {
        const matchDirect =
          matchesClass(drugA, rule.classA) && matchesClass(drugB, rule.classB);
        const matchReverse =
          matchesClass(drugA, rule.classB) && matchesClass(drugB, rule.classA);

        if (matchDirect || matchReverse) {
          handledPairs.add(pairKey);
          detected.push({
            id: `${rule.id}-${pairKey}`,
            drugA: drugA.name,
            drugB: drugB.name,
            severity: rule.severity,
            title: rule.title,
            description: rule.description,
            recommendation: rule.recommendation,
          });
          break; // تم اكتشاف تفاعل بين هذا الزوج
        }
      }
    }
  }

  const hasInteractions = detected.length > 0;
  const maxSeverity = detected.some((it) => it.severity === "high")
    ? "high"
    : hasInteractions
      ? "moderate"
      : "none";

  return {
    hasInteractions,
    count: detected.length,
    maxSeverity,
    interactions: detected,
  };
}

/**
 * صياغة سؤال استشارة تلقائي جاهز عند الضغط على "استشر الصيدلي الآن".
 */
export function buildConsultationQuestion(interactions = []) {
  if (!interactions.length) return "استفسار بخصوص التفاعلات الدوائية في سلتي.";
  const drugPairs = interactions
    .map((it) => `(${it.drugA} مع ${it.drugB})`)
    .join("، ");
  return `مرحباً صيدلي دواك، ظهر لي تنبيه تعارض دوائي في سلتي بين الأدوية التالية: ${drugPairs}. هل من الآمن تناولهما معاً؟ وما الطريقة الصحيحة أو البديل الموصى به؟`;
}

export default checkCartInteractions;
