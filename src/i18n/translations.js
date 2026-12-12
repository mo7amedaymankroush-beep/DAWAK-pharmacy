// قاموس ترجمة واجهة دواك (عربي / إنجليزي) + إدارة اللغة
// العربية هي الأساسية (rtl) والإنجليزية اختيارية (ltr)

export const LANG_STORAGE_KEY = "dawak_lang";

export function getInitialLang() {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) || "ar";
  } catch {
    return "ar";
  }
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* التخزين غير متاح */
  }
}

export function applyDocumentLang(lang) {
  const isEnglish = lang === "en";
  document.documentElement.dir = isEnglish ? "ltr" : "rtl";
  document.documentElement.lang = isEnglish ? "en" : "ar";
}

// قاموس الترجمة — كل نصوص الواجهة المستخدمة في الناف بار والهيرو والبطاقات والأقسام والفوتر
export const translations = {
  ar: {
    // الناف بار
    brandName: "دواك - DAWAK",
    navHome: "الرئيسية",
    navProducts: "المنتجات",
    navConsult: "استشارة صيدلي",
    navReservations: "حجوزاتي",
    navOrders: "طلباتي",
    navSearchPlaceholder: "بحث عن دواء أو منتج...",
    navSearchLabel: "بحث",
    monthlyRxButton: "روشتتي الشهرية",
    scanButtonTitle: "صوّر العلبة / الباركود",
    cartLabel: "العربة",
    // زر اللغة
    langToggleLabel: "English",
    langToggleTitle: "التبديل إلى الإنجليزية",
    // الهيرو والأقسام
    easyShopping: "تسوّق بسهولة",
    chronicSectionTitle: "أدوية الأمراض المزمنة",
    chronicSectionSub: "علاجك الشهري متوفر بانتظام",
    chronicFilterAll: "الكل",
    noProductsInCategory: "لا توجد منتجات في هذا القسم حاليًا",
    tryAnotherCategory: "جرّب قسمًا آخر من الأقسام بالأعلى.",
    showMore: "عرض المزيد",
    addAllToMonthlyRx: "أضف الكل لروشتتي الشهرية",
    // كارت المنتج
    addToCart: "إضافة للعربة",
    addedToCart: "تمت الإضافة للعربة",
    book: "احجز",
    alternative: "البديل",
    bellAlert: "تنبيه",
    bellActive: "مفعل",
    viewAlternatives: "عرض البدائل المتاحة",
    enableAlertsTitle: "فعّل التنبيهات ليصلك إشعار فور توفر المنتج؟",
    enableAlertsActivate: "تفعيل الإشعارات",
    enableAlertsLater: "لاحقاً",
    alertsEnabled: "تم تفعيل إشعارات التوفر لهذا المنتج — سيصلك إشعار عند توفره 🔔",
    noAlternatives: "لا توجد بدائل متاحة لنفس المادة الفعالة حالياً",
    outOfStockTag: "غير متوفر حالياً",
    bookedSuccess: "تم الحجز بنجاح",
    goToReservations: "اذهب إلى حجوزاتي",
    offerTag: "عرض",
    monthlyBadge: "صرف شهري منتظم",
    activeIngredientLabel: "المادة الفعالة:",
    egp: "ج.م",
    monthlyDiscountNote: "خصم 5% للصرف الشهري",
    // شريط التحديد المتعدد
    selectionAdd: "إضافة المحدد للروشتة الشهرية",
    selectionCancel: "إلغاء",
    // صفحة المنتجات
    shopSearchPlaceholder: "بحث سريع في المنتجات...",
    shopSortLabel: "ترتيب:",
    shopFilters: "الفلاتر",
    shopEmptyTitle: "لا توجد منتجات مطابقة",
    shopEmptyDesc: "جرب تغيير الفلاتر أو البحث بكلمات أخرى.",
    shopClearFilters: "مسح الفلاتر",
    shopShowAll: "عرض جميع المنتجات",
  },
  en: {
    brandName: "DAWAK Pharmacy",
    navHome: "Home",
    navProducts: "Products",
    navConsult: "Pharmacist Consultation",
    navReservations: "My Reservations",
    navOrders: "My Orders",
    navSearchPlaceholder: "Search for a medicine or product...",
    navSearchLabel: "Search",
    monthlyRxButton: "My Monthly Rx",
    scanButtonTitle: "Scan barcode / package",
    cartLabel: "Cart",
    langToggleLabel: "العربية",
    langToggleTitle: "Switch to Arabic",
    easyShopping: "Easy Shopping",
    chronicSectionTitle: "Chronic Disease Medications",
    chronicSectionSub: "Your monthly treatment, always in stock",
    chronicFilterAll: "All",
    noProductsInCategory: "No products in this category yet",
    tryAnotherCategory: "Try another category from the list above.",
    showMore: "Show More",
    addAllToMonthlyRx: "Add all to my monthly Rx",
    addToCart: "Add to Cart",
    addedToCart: "Added to cart",
    book: "Book",
    alternative: "Alternative",
    bellAlert: "Alert",
    bellActive: "On",
    viewAlternatives: "View available alternatives",
    enableAlertsTitle: "Enable notifications to get an alert as soon as the product is available?",
    enableAlertsActivate: "Enable Notifications",
    enableAlertsLater: "Later",
    alertsEnabled: "Availability alerts enabled for this product — you'll be alerted when it's back in stock 🔔",
    noAlternatives: "No alternatives available with the same active ingredient right now",
    outOfStockTag: "Out of stock",
    bookedSuccess: "Reservation successful",
    goToReservations: "Go to My Reservations",
    offerTag: "Offer",
    monthlyBadge: "Monthly refill",
    activeIngredientLabel: "Active ingredient:",
    egp: "EGP",
    monthlyDiscountNote: "5% off monthly refills",
    selectionAdd: "Add selected to Monthly Rx",
    selectionCancel: "Cancel",
    shopSearchPlaceholder: "Quick product search...",
    shopSortLabel: "Sort:",
    shopFilters: "Filters",
    shopEmptyTitle: "No matching products",
    shopEmptyDesc: "Try changing the filters or search other words.",
    shopClearFilters: "Clear filters",
    shopShowAll: "Show all products",
  },
};

export function t(lang, key) {
  return translations[lang]?.[key] ?? translations.ar[key] ?? key;
}
