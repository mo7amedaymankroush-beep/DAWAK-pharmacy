import { useCallback, useEffect, useMemo, useRef, useState, Fragment } from "react";
import { createPortal } from "react-dom";
import {
  ShoppingCart,
  CalendarDays,
  CalendarCheck,
  UserRound,
  ArrowRight,
  Sun,
  Moon,
  Search,
  Stethoscope,
  Upload,
  FileUp,
  FileText,
  HeartPulse,
  Send,
  Pill,
  Bell,
  BadgePercent,
  ScanBarcode,
  ShieldCheck,
  Globe,
  Zap,
} from "lucide-react";

import { drugs, coreCategories, collectionCategories } from "./data/drugs";
import { chronicProducts } from "./data/chronicDrugs";
import { submitOrder } from "./api/ordersApi";
import { linkGuestReservations } from "./api/mockApi";

import ProductCard from "./components/ProductCard";
import SearchSection from "./components/SearchSection";
import WeightLossSection from "./components/WeightLossSection";
import PromoSlider from "./components/PromoSlider";
import RateDawakBanner from "./components/RateDawakBanner";
import MonthlyPrescriptionModal from "./components/MonthlyPrescriptionModal";
import InsuranceCard from "./components/InsuranceCard";
import PhoneLoginModal from "./components/PhoneLoginModal";
import PharmacyChatbot from "./components/PharmacyChatbot";
import HowItWorksGuide, { HowItWorksInlineSection } from "./components/HowItWorksGuide";
import Footer from "./components/Footer";
import AccountMenu from "./components/AccountMenu";
import ScannerModal from "./components/ScannerModal";
import AdvertiseBanner, { AdvertiseModal } from "./components/AdvertiseBanner";
import HeroLeaves from "./components/HeroLeaves";
import FallingLeavesEffect from "./components/FallingLeavesEffect";
import LocationPickerModal from "./components/LocationPickerModal";
import {
  readMonthlyRxList,
  setMonthlyRxStorageKey,
  upsertMonthlyRx,
} from "./components/MonthlyPrescriptionModal";
import { ToastProvider } from "./components/ToastProvider";
import { getInitialLang, applyDocumentLang, saveLang, t } from "./i18n/translations";
import { runInkTransition } from "./utils/inkTransition";
import { supportWhatsAppNumber, openWhatsAppMessage } from "./components/WhatsAppSupport";
import PharmacyRegister from "./components/PharmacyRegister";
import { Store } from "lucide-react";
import {
  readSession as readCustomerSession,
  logout as logoutCustomer,
  getCustomerById,
  subscribeCustomerSession,
  displayNameOf,
  getAddresses,
  addAddress,
  AUTH_REQUIRED_MESSAGE,
  CHECKOUT_AUTH_REQUIRED_MESSAGE,
} from "./api/customerApi";
import {
  saveUploadedPrescription,
  getSavedPrescriptions,
  subscribePrescriptions,
} from "./api/prescriptionsApi";
import { saveConsultation } from "./api/consultationsApi";

import ProductsPage from "./pages/ProductsPage";
import ProductDetailsPage from "./pages/ProductDetailsPage";
import CartPage, { CustomerOrdersPage } from "./pages/CartPage";
import PharmaciesPage from "./components/PharmaciesPage";
import PharmacyDetails from "./pages/PharmacyDetails";
import * as InfoPages from "./pages/InfoPages";
import MyBookings from "./pages/MyBookings";
import MyReservations from "./pages/MyReservations";
import PharmacistOrders from "./pages/PharmacistOrders";
import CustomerProfilePage from "./pages/CustomerProfilePage";
import AdminDashboard from "./pages/AdminDashboard";
import QuickOrderPage from "./pages/QuickOrderPage";

const initialArea = { governorate: "", city: "", area: "" };

const SELECTED_PHARMACY_KEY = "dawak-selected-pharmacy";

// الصيدلية المختارة للطلب — تُحفظ في LocalStorage لتبقى بعد إعادة التحميل
function readSelectedPharmacy() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SELECTED_PHARMACY_KEY) || "null");
    if (!parsed || !parsed.id) return null;
    return { id: parsed.id, name: parsed.name || "" };
  } catch {
    return null;
  }
}

// آخر موقع محفوظ (محافظة/حي) — يُستخدم كقيمة ابتدائية لنافذة تحديد الموقع
function readLocationChoice() {
  try {
    const raw =
      localStorage.getItem("dawak-pharmacy-location-choice") ||
      sessionStorage.getItem("dawak-pharmacy-location-choice");
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || !parsed.governorate) return initialArea;
    return {
      governorate: parsed.governorate || "",
      city: parsed.city || "",
      area: parsed.area || "",
    };
  } catch {
    return initialArea;
  }
}

import { readStoredPharmacy } from "./services/smartOrderService";
import { PharmacyProvider, usePharmacy } from "./context/PharmacyContext";

function LightningChargeOverlay({ afterglow = false }) {
  const [target, setTarget] = useState({ x: 50, y: 55 });

  useEffect(() => {
    if (afterglow) return undefined;
    const measureTarget = () => {
      const button = document.querySelector(".hero-quick-order");
      if (!button) return;
      const rect = button.getBoundingClientRect();
      setTarget({
        x: ((rect.left + rect.width / 2) / window.innerWidth) * 100,
        y: ((rect.top + rect.height / 2) / window.innerHeight) * 100,
      });
    };
    measureTarget();
    window.addEventListener("resize", measureTarget);
    return () => window.removeEventListener("resize", measureTarget);
  }, [afterglow]);

  const destination = `${target.x} ${target.y}`;
  return createPortal(
    <div className={`lightning-screen-overlay${afterglow ? " is-afterglow" : " is-charging"}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <filter id={afterglow ? "lightning-glow-after" : "lightning-glow-charge"} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation=".55" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g className="lightning-beam" filter={`url(#${afterglow ? "lightning-glow-after" : "lightning-glow-charge"})`}>
          <path d={`M100 0 L89 8 93 11 77 21 83 23 68 31 74 33 ${destination}`} />
          <path d={`M100 50 L89 48 94 43 78 40 83 36 70 33 ${destination}`} />
          <path d={`M0 0 L12 8 7 12 24 20 17 24 34 32 28 35 ${destination}`} />
          <path d={`M0 50 L11 48 6 43 23 40 17 36 31 34 ${destination}`} />
          <path className="lightning-branch" d={`M74 33 68 27 61 29 ${destination}`} />
          <path className="lightning-branch" d={`M31 34 37 40 45 38 ${destination}`} />
        </g>
        <g className="lightning-beam-core" filter={`url(#${afterglow ? "lightning-glow-after" : "lightning-glow-charge"})`}>
          <path d={`M100 0 L89 8 93 11 77 21 83 23 68 31 74 33 ${destination}`} />
          <path d={`M100 50 L89 48 94 43 78 40 83 36 70 33 ${destination}`} />
          <path d={`M0 0 L12 8 7 12 24 20 17 24 34 32 28 35 ${destination}`} />
          <path d={`M0 50 L11 48 6 43 23 40 17 36 31 34 ${destination}`} />
          <path className="lightning-branch" d={`M74 33 68 27 61 29 ${destination}`} />
          <path className="lightning-branch" d={`M31 34 37 40 45 38 ${destination}`} />
        </g>
      </svg>
      <span className="lightning-screen-flash" />
    </div>,
    document.body,
  );
}

function AppShell() {
  return (
    <PharmacyProvider>
      <AppInner />
    </PharmacyProvider>
  );
}

export default AppShell;

// AppInner يستخدم السياق ثم يمرره لـ App كخصائص عادية
function AppInner() {
  const { orderPharmacy, choosePharmacy, chooseLocation, userLocation, cart, setCart } = usePharmacy();
  return <App orderPharmacy={orderPharmacy} userLocation={userLocation} cart={cart} setCart={setCart} setOrderPharmacy={choosePharmacy} setUserLocation={chooseLocation} />;
}

function App({ orderPharmacy, userLocation, cart, setCart, setOrderPharmacy: choosePharmacyForApp, setUserLocation: chooseLocation }) {
  const initialHashPath = window.location.hash.replace("#", "").split("?")[0] || "home";
  const [view, setView] = useState(() => initialHashPath.startsWith("pharmacy/") ? "pharmacy-details" : initialHashPath);
  const [reservationTab, setReservationTab] = useState(() => {
    const tab = new URLSearchParams(window.location.hash.split("?")[1] || "").get("tab");
    return ["orders", "alerts", "reservations"].includes(tab) ? tab : "reservations";
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("dawak_dark_mode") === "true");
  // اللغة: العربية أساسية (rtl) والإنجليزية اختيارية (ltr) — تُحفظ في التخزين المحلي
  const [lang, setLang] = useState(() => getInitialLang());
  const isEnglish = lang === "en";
  const tr = (key) => t(lang, key);
  const [leavesBurstKey, setLeavesBurstKey] = useState(0);
  const [showLogin, setShowLogin] = useState(false);
  const [loginReason, setLoginReason] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [showMonthlyRx, setShowMonthlyRx] = useState(false);
  const [rxTab, setRxTab] = useState("upload");
  // عداد الروشتات الشهرية المحفوظة — يتحدث فورًا عند الإضافة أو الحذف
  const [monthlyRxCount, setMonthlyRxCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState(coreCategories[0]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(() => {
    const match = initialHashPath.match(/^pharmacy\/(\d+)$/);
    return match ? Number(match[1]) : null;
  });
  // الصيدلية التي اختارها العميل للطلب منها (شارة «الطلب حالياً من: ...»)
  // المصدر الأساسي هو PharmacyContext (خاصية orderPharmacy)

  const saveOrderPharmacy = useCallback((pharmacy) => {
    choosePharmacyForApp?.(pharmacy);
    try {
      if (pharmacy?.id) {
        localStorage.setItem(SELECTED_PHARMACY_KEY, JSON.stringify({ id: pharmacy.id, name: pharmacy.name }));
      } else {
        localStorage.removeItem(SELECTED_PHARMACY_KEY);
      }
    } catch {
      /* التخزين غير متاح */
    }
  }, [choosePharmacyForApp]);

  const [checkoutState, setCheckoutState] = useState({ submitting: false, error: "", confirmation: null });
  const [chronicFilter, setChronicFilter] = useState("الكل");
  const [beautyCareTab, setBeautyCareTab] = useState("الأساسيات اليومية");

  // نافذة تحديد الموقع (بطاقة المحافظة/الحي + GPS + وقت التوصيل)
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  // فتح المساعد الصيدلي (شات الدعم) من الفوتر
  const [showSupportChat, setShowSupportChat] = useState(false);
  // إظهار قسم دليل الاستخدام المدمج (حالة مؤقتة في الذاكرة فقط)
  const [showInlineGuide, setShowInlineGuide] = useState(false);
  const [guideScrollTicket, setGuideScrollTicket] = useState(0);
  // نافذة «صوّر العلبة / الباركود»
  const [showScanner, setShowScanner] = useState(false);
  const [locationChoice, setLocationChoice] = useState(readLocationChoice);
  const [userPhone, setUserPhone] = useState(() => localStorage.getItem("dawak_phone") || "");
  // حساب العميل المسجّل — المفتاح الأساسي الآن بدل الرقم فقط
  const [customerId, setCustomerId] = useState(() => readCustomerSession()?.customerId || "");
  const [customer, setCustomer] = useState(() => {
    const session = readCustomerSession();
    return session ? getCustomerById(session.customerId) : null;
  });
  const [profileTab, setProfileTab] = useState("personal");
  const [consultationPreload, setConsultationPreload] = useState({ topic: "", question: "" });
  const isLoggedIn = Boolean(userPhone || customerId);
  // حالة صفحة المنتجات: القسم النشط عند فتحها، وعدّاد لإعادة التركيز على البحث
  const [catalogKey, setCatalogKey] = useState(0);
  const [catalogCategories, setCatalogCategories] = useState([]);
  const [focusSearchTicket, setFocusSearchTicket] = useState(0);
  const [initialProductQuery, setInitialProductQuery] = useState(searchQuery);
  // هل وصل المستخدم لصفحة المنتجات عن طريق بحث الهيرو؟ (لعودة تلقائية عند مسح النص)
  const heroSearchRef = useRef({ active: false, queryLength: 0 });
  const quickOrderHoldTimerRef = useRef(null);
  const quickOrderHoldCompleteRef = useRef(false);
  const quickOrderHoldStartedRef = useRef(false);
  const quickOrderSuppressClickRef = useRef(false);
  const quickOrderLastTouchAtRef = useRef(0);
  const langToggleRef = useRef(null);
  const heroQuickOrderRowRef = useRef(null);
  const [quickOrderAnchorLeft, setQuickOrderAnchorLeft] = useState(null);
  const [quickOrderCharging, setQuickOrderCharging] = useState(false);
  const [quickOrderAfterglow, setQuickOrderAfterglow] = useState(false);

  useEffect(() => {
    const interactiveSelector = [
      "button",
      "a",
      "input",
      "textarea",
      "select",
      "label",
      "summary",
      "[role='button']",
      "[contenteditable='true']",
      "[data-no-drag-scroll]",
    ].join(",");
    let dragState = null;

    const findHorizontalScroller = (target) => {
      let element = target instanceof Element ? target : null;
      while (element && element !== document.documentElement) {
        const overflowX = window.getComputedStyle(element).overflowX;
        if (
          (overflowX === "auto" || overflowX === "scroll") &&
          element.scrollWidth > element.clientWidth
        ) {
          return element;
        }
        element = element.parentElement;
      }
      return null;
    };

    const finishDrag = () => {
      if (!dragState) return;
      dragState = null;
      document.documentElement.classList.remove("drag-scroll-active");
    };

    const handleMouseDown = (event) => {
      if (event.button !== 0 || event.defaultPrevented) return;
      const target = event.target;
      if (!(target instanceof Element) || target.closest(interactiveSelector)) return;
      if (window.getSelection()?.toString()) return;

      dragState = {
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        horizontalScroller: findHorizontalScroller(target),
        moved: false,
      };
    };

    const handleMouseMove = (event) => {
      if (!dragState) return;
      const deltaX = dragState.lastX - event.clientX;
      const deltaY = dragState.lastY - event.clientY;
      const distanceX = Math.abs(event.clientX - dragState.startX);
      const distanceY = Math.abs(event.clientY - dragState.startY);
      dragState.lastX = event.clientX;
      dragState.lastY = event.clientY;

      if (!dragState.moved && Math.max(distanceX, distanceY) < 4) return;
      dragState.moved = true;
      document.documentElement.classList.add("drag-scroll-active");

      if (dragState.horizontalScroller) {
        dragState.horizontalScroller.scrollLeft += deltaX;
      }
      window.scrollBy(0, deltaY);
      event.preventDefault();
    };

    document.addEventListener("mousedown", handleMouseDown, true);
    document.addEventListener("mousemove", handleMouseMove, true);
    document.addEventListener("mouseup", finishDrag, true);
    document.addEventListener("mouseleave", finishDrag);
    window.addEventListener("blur", finishDrag);

    return () => {
      finishDrag();
      document.removeEventListener("mousedown", handleMouseDown, true);
      document.removeEventListener("mousemove", handleMouseMove, true);
      document.removeEventListener("mouseup", finishDrag, true);
      document.removeEventListener("mouseleave", finishDrag);
      window.removeEventListener("blur", finishDrag);
    };
  }, []);

  useEffect(() => {
    if (view !== "home") return undefined;
    const measureAnchor = () => {
      const languageButton = langToggleRef.current;
      const row = heroQuickOrderRowRef.current;
      if (!languageButton || !row) return;
      const languageRect = languageButton.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      setQuickOrderAnchorLeft(languageRect.left + languageRect.width / 2 - window.innerWidth / 2);
    };
    measureAnchor();
    window.addEventListener("resize", measureAnchor);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measureAnchor);
    if (observer && langToggleRef.current) observer.observe(langToggleRef.current);
    return () => {
      window.removeEventListener("resize", measureAnchor);
      observer?.disconnect();
    };
  }, [view, lang]);

  useEffect(() => {
    if (view !== "quick-order") return undefined;
    let cameFromLightning = false;
    try {
      cameFromLightning = sessionStorage.getItem("dawak-quick-order-lightning") === "1";
      if (cameFromLightning) sessionStorage.removeItem("dawak-quick-order-lightning");
    } catch { /* التخزين اختياري */ }
    if (!cameFromLightning) return undefined;
    setQuickOrderAfterglow(true);
    const timer = window.setTimeout(() => setQuickOrderAfterglow(false), 800);
    return () => {
      window.clearTimeout(timer);
      setQuickOrderAfterglow(false);
    };
  }, [view]);

  useEffect(() => {
    const handleHashChange = () => {
      const [hashPath = "home", query = ""] = window.location.hash.replace("#", "").split("?");
      const requestedTab = new URLSearchParams(query).get("tab");
      const pharmacyRoute = hashPath.match(/^pharmacy\/(\d+)$/);
      if (pharmacyRoute) setSelectedPharmacyId(Number(pharmacyRoute[1]));
      setView(pharmacyRoute ? "pharmacy-details" : (hashPath || "home"));
      setReservationTab(["orders", "alerts", "reservations"].includes(requestedTab) ? requestedTab : "reservations");
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    if (view === "reservations") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [view, reservationTab]);

  // تبديل الوضع الليلي/النهاري مع تأثير سكب الحبر من أعلى الزاوية اليمنى
  const toggleDarkMode = useCallback(() => {
    runInkTransition(() => setDarkMode((prev) => !prev));
  }, []);



  useEffect(() => {
    const html = window.document.documentElement;
    // كل قواعد الوضع الليلي في index.css مبنية على [data-theme="dark"]
    if (darkMode) {
      html.setAttribute("data-theme", "dark");
      html.classList.add("dark-mode");
    } else {
      html.removeAttribute("data-theme");
      html.classList.remove("dark-mode");
    }
    localStorage.setItem("dawak_dark_mode", String(darkMode));
  }, [darkMode]);


  // تطبيق اللغة على document (اتجاه rtl/ltr و lang) وحفظها عند التبديل
  useEffect(() => {
    applyDocumentLang(lang);
    saveLang(lang);
  }, [lang]);

  // زر تبديل اللغة في شريط التنقل
  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === "ar" ? "en" : "ar"));
  }, []);

  // التنبيه يُعرض داخل ToastProvider في منتصف الشاشة (2.5 ثانية).
  // نستخدم window.showToast الذي يضبطه المزوّد حتى يبقى الإشعار واحدًا
  // لكل التطبيق (App + الصفحات) دون تكرار.
  const showToast = useCallback((msg) => {
    if (!msg) return;
    if (typeof window !== "undefined" && typeof window.showToast === "function") {
      window.showToast(msg);
    }
  }, []);

  const requireLogin = useCallback(
    (msg = AUTH_REQUIRED_MESSAGE) => {
      showToast(msg);
      setLoginReason(msg);
      setShowLogin(true);
    },
    [showToast],
  );

  useEffect(() => {
    const handleOpenLogin = (event) => {
      const reason = event.detail?.reason || AUTH_REQUIRED_MESSAGE;
      setLoginReason(reason);
      setShowLogin(true);
    };
    window.addEventListener("dawak:open-login", handleOpenLogin);
    return () => window.removeEventListener("dawak:open-login", handleOpenLogin);
  }, []);

  const handlePrescriptionFile = (event) => {
    if (!isLoggedIn) {
      requireLogin();
      return;
    }
    const file = event.target.files?.[0];
    if (!file) return;
    const isAllowed = file.type.startsWith("image/") || file.type === "application/pdf";
    if (!isAllowed) {
      showToast("من فضلك اختر صورة الروشتة أو ملف PDF فقط");
      return;
    }
    // في النسخة المحلية: تُحفظ صورة الروشتة تلقائيًا في ملف العميل المسجّل
    if (isLoggedIn) {
      saveUploadedPrescription(file, { scope: customerId || "guest" })
        .then(() => {
          window.dispatchEvent(new CustomEvent("dawak:prescriptions-updated"));
        })
        .catch(() => {
          /* الحفظ المحلي اختياري */
        });
    }
    setPrescriptionFile(file);
    showToast(
      isLoggedIn
        ? "تم استلام صورة الروشتة وحفظها في حسابك ✅"
        : "تم استلام صورة الروشتة بنجاح! سيقوم الصيدلي بمراجعتها خلال دقائق",
    );
  };

  const addToCart = (product) => {
    if (!product) return;
    setCart((current) => {
      const existing = current.find((item) => String(item.id) === String(product.id));
      if (existing) {
        return current.map((item) =>
          item.id === existing.id
            ? { ...item, quantity: item.quantity + (Number(product.quantity) || 1) }
            : item,
        );
      }
      return [
        ...current,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price) || 0,
          quantity: Number(product.quantity) || 1,
          image: product.image || "",
          detail: product.detail || `${product.strength || ""} ${product.form || ""}`.trim(),
          strength: product.strength,
          form: product.form,
        },
      ];
    });
    showToast("تمت إضافة المنتج إلى العربة بنجاح");
  };

  // تعديل كمية صنف في العربة — القيمة <= 0 تحذف الصنف
  const changeCartQuantity = (productId, quantity) => {
    const nextQuantity = Number(quantity);
    if (!Number.isFinite(nextQuantity)) return;
    if (nextQuantity <= 0) {
      setCart((current) => current.filter((item) => item.id !== productId));
      showToast("تم حذف المنتج من العربة");
      return;
    }
    setCart((current) =>
      current.map((item) => (item.id === productId ? { ...item, quantity: nextQuantity } : item))
    );
  };

  const removeFromCart = (productId) => {
    setCart((current) => current.filter((item) => item.id !== productId));
    showToast("تم حذف المنتج من العربة");
  };

  const clearCart = () => setCart([]);

  // "اطلب الآن" من صفحة التفاصيل: يضيف للعربة مع تنبيه واضح
  const addPharmacyProductToCart = (product, pharmacy) => {
    if (!product || !pharmacy) return;
    const hasOtherPharmacyItems = cart.some((item) => item.pharmacyId && String(item.pharmacyId) !== String(pharmacy.id))
      || (cart.length > 0 && orderPharmacy?.id && String(orderPharmacy.id) !== String(pharmacy.id));
    if (hasOtherPharmacyItems) {
      const accepted = window.confirm(`السلة تحتوي منتجات من صيدلية أخرى. هل تريد مسحها وإضافة المنتج من ${pharmacy.name}؟`);
      if (!accepted) return;
    }
    saveOrderPharmacy({ id: pharmacy.id, name: pharmacy.name });
    setCart((current) => {
      const samePharmacyCart = hasOtherPharmacyItems
        ? []
        : current.filter((item) => !item.pharmacyId || String(item.pharmacyId) === String(pharmacy.id));
      const existing = samePharmacyCart.find((item) => String(item.id) === String(product.id));
      if (existing) return samePharmacyCart.map((item) => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...samePharmacyCart, { id: product.id, name: product.name, price: Number(product.price) || 0, quantity: 1, image: product.image || "", detail: product.detail || `${product.strength || ""} ${product.form || ""}`.trim(), strength: product.strength, form: product.form, pharmacyId: pharmacy.id, pharmacyName: pharmacy.name }];
    });
    showToast(`تمت إضافة ${product.name} من ${pharmacy.name} إلى العربة`);
  };

  const quickOrder = (product) => {
    if (!product) return;
    addToCart(product);
  };

  const addToMonthlyRx = (product) => {
    if (!isLoggedIn) {
      requireLogin();
      return;
    }
    showToast(`تم إضافة ${product.name} للروشتة الشهرية بخصم 5%`);
    setShowMonthlyRx(true);
  };

  const addAllToMonthlyRx = () => {
    if (!isLoggedIn) {
      requireLogin();
      return;
    }
    showToast("تم إضافة جميع المنتجات للروشتة الشهرية");
    setShowMonthlyRx(true);
  };

  // ===== وضع التحديد المتعدد بالضغط المطول لإضافة عدة منتجات للروشتة الشهرية =====
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedRxProducts, setSelectedRxProducts] = useState({});
  const selectedRxCount = useMemo(
    () => Object.values(selectedRxProducts).filter(Boolean).length,
    [selectedRxProducts],
  );

  const enterSelectionMode = (productId) => {
    if (!isLoggedIn) {
      requireLogin("سجّل الدخول أولًا لاختيار منتجاتك للروشتة الشهرية 🔐");
      return;
    }
    setIsSelectionMode(true);
    setSelectedRxProducts((current) => ({
      ...current,
      [productId]: true,
    }));
  };

  const toggleRxSelection = (productId) => {
    setSelectedRxProducts((current) => {
      const next = { ...current, [productId]: !current[productId] };
      // إذا ألغى المستخدم تحديد كل الكروت، يختفي وضع التحديد تلقائيًا
      if (!Object.values(next).some(Boolean)) {
        setIsSelectionMode(false);
        return {};
      }
      return next;
    });
  };

  const exitSelectionMode = () => {
    setIsSelectionMode(false);
    setSelectedRxProducts({});
  };

  // إضافة كل المنتجات المحددة دفعة واحدة إلى الروشتة الشهرية ثم تفريغ التحديد
  const addSelectedToMonthlyRx = () => {
    if (!isLoggedIn) {
      requireLogin();
      return;
    }
    const selected = drugs.filter((p) => selectedRxProducts[p.id]);
    if (!selected.length) {
      showToast("لم تحدد أي منتج بعد");
      return;
    }
    const items = selected.map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price) || 0,
      quantity: 1,
    }));
    const scope = customerId || readCustomerSession()?.customerId || "guest";
    const today = new Date().getDate() >= 25 ? 30 : 15;
    upsertMonthlyRx(
      {
        kind: "monthly",
        items,
        deliveryDay: today,
        remindBefore: true,
        paused: false,
      },
      scope,
    );
    window.dispatchEvent(new CustomEvent("dawak:prescriptions-updated"));
    showToast(
      `تم إضافة ${selected.length} ${selected.length === 1 ? "منتج" : "منتجات"} للروشتة الشهرية بخصم 5% 📅`,
    );
    exitSelectionMode();
    setShowMonthlyRx(true);
  };

  // إجماليات العربة (قبل اختيار الصيدلية)
  const cartSubtotal = useMemo(
    () => Number(cart.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)),
    [cart]
  );
  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  // «اطلب من هذه الصيدلية» — التعريف بعد دالة navigate (انظر الأسفل)

  // تأكيد الطلب من صفحة العربة
  const submitCartOrder = async (customer, options = {}) => {
    if (!cart.length || checkoutState.submitting) return;
    setCheckoutState({ submitting: true, error: "", confirmation: null });
    try {
      const order = await submitOrder({
        customer,
        items: cart.map((item) => ({ productId: item.id, quantity: item.quantity })),
        // الصيدلية المختارة من صفحة الصيدليات لها الأولوية على اختيار العربة
        pharmacyId: options.pharmacyId ?? orderPharmacy?.id ?? null,
        orderSource: options.orderSource || "cart",
        applyLoyaltyDiscount: Boolean(options.applyLoyaltyDiscount),
        monthlyRepeat: Boolean(options.monthlyRepeat),
        distributionMode: options.distributionMode || "single",
        pharmacyIds: options.pharmacyIds || [],
        location: userLocation || locationChoice,
      });
      // الطلب يُربط بحساب العميل؛ ونحفظ عنوان التوصيل تلقائيًا في ملفه
      if (customerId && customer?.address?.trim()) {
        try {
          const saved = getAddresses(customerId);
          const duplicated = saved.some((item) => item.details?.trim() === customer.address.trim());
          if (!duplicated) {
            addAddress(customerId, {
              label: "عنوان الطلب الأخير",
              details: customer.address.trim(),
              latitude: locationChoice?.latitude ?? null,
              longitude: locationChoice?.longitude ?? null,
              mode: "checkout",
            });
            refreshCustomer();
          }
        } catch {
          /* حفظ العنوان اختياري */
        }
      }
      // createOrder ترجع { order } — نطبّع الشكل لأي استجابة
      const confirmation = order?.order && order.order.id ? order.order : order;
      setCart([]);
      setCheckoutState({ submitting: false, error: "", confirmation });
      // إشعار صفحة «طلباتي» لتحديث القائمة فورًا في نفس التاب
      window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
      showToast(`تم استلام طلبك بنجاح · رقم الطلب #${confirmation?.id}`);
    } catch (error) {
      const message = error?.message || "تعذر تأكيد الطلب، حاول مرة أخرى.";
      setCheckoutState({ submitting: false, error: message, confirmation: null });
      showToast(message);
    }
  };

  const filteredChronic = useMemo(() => {
    if (chronicFilter === "الكل") return chronicProducts;
    return chronicProducts.filter((p) => p.chronicCategory === chronicFilter);
  }, [chronicFilter]);

  // منتجات القسم النشط في «تسوّق بسهولة» (12 منتجًا لكل قسم)
  const activeCategoryProducts = useMemo(
    () => drugs.filter((d) => d.category === activeCategory).slice(0, 12),
    [activeCategory],
  );

  const navigate = (v, query, options = {}) => {
    const params = new URLSearchParams();
    if (query) params.set("search", query);
    if (options.categories?.length) params.set("cats", options.categories.join(","));
    const search = params.toString();
    const hash = search ? `#${v}?${search}` : `#${v}`;

    if (options.categories) {
      setCatalogCategories(options.categories);
      setCatalogKey((key) => key + 1);
    }
    if (options.focusSearch) setFocusSearchTicket((ticket) => ticket + 1);

    window.location.hash = hash;
    setView(v);

    // أي تنقل (هيدر/فوتر/أزرار الصفحات) يبدأ من أول الصفحة
    scrollToTop();
  };

  // تمرير فوري لأعلى الصفحة بدون حركة سلسة
  const scrollToTop = () => {
    if (typeof window === "undefined") return;
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, 0);
    }
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  // «اطلب من هذه الصيدلية»: حفظ الاختيار + الرجوع للرئيسية مع التركيز على البحث
  const orderFromPharmacy = (pharmacy) => {
    if (!pharmacy?.id) return;
    saveOrderPharmacy({ id: pharmacy.id, name: pharmacy.name });
    showToast(`سيتم الطلب حالياً من: ${pharmacy.name}`);
    setFocusSearchTicket((ticket) => ticket + 1);
    navigate("home");
  };

  const openQuickOrder = (fromLightningCharge = false) => {
    if (fromLightningCharge) {
      try { sessionStorage.setItem("dawak-quick-order-lightning", "1"); } catch { /* التخزين اختياري */ }
    }
    window.location.hash = "#quick-order";
    setView("quick-order");
    scrollToTop();
  };

  const startQuickOrderCharge = (event) => {
    if (event.type === "mousedown" && (event.button !== 0 || Date.now() - quickOrderLastTouchAtRef.current < 800)) return;
    if (event.type === "touchstart") quickOrderLastTouchAtRef.current = Date.now();
    quickOrderSuppressClickRef.current = false;
    if (quickOrderHoldTimerRef.current) clearTimeout(quickOrderHoldTimerRef.current);
    quickOrderHoldStartedRef.current = true;
    quickOrderHoldCompleteRef.current = false;
    setQuickOrderCharging(true);
    quickOrderHoldTimerRef.current = window.setTimeout(() => {
      quickOrderHoldCompleteRef.current = true;
      quickOrderHoldTimerRef.current = null;
    }, 1000);
  };

  const finishQuickOrderCharge = () => {
    const wasHolding = quickOrderHoldStartedRef.current;
    const completed = quickOrderHoldCompleteRef.current;
    if (quickOrderHoldTimerRef.current) window.clearTimeout(quickOrderHoldTimerRef.current);
    quickOrderHoldTimerRef.current = null;
    quickOrderHoldStartedRef.current = false;
    quickOrderHoldCompleteRef.current = false;
    setQuickOrderCharging(false);
    if (wasHolding && completed) {
      quickOrderSuppressClickRef.current = true;
      openQuickOrder(true);
    }
  };

  const cancelQuickOrderCharge = () => {
    if (quickOrderHoldStartedRef.current) quickOrderSuppressClickRef.current = true;
    if (quickOrderHoldTimerRef.current) window.clearTimeout(quickOrderHoldTimerRef.current);
    quickOrderHoldTimerRef.current = null;
    quickOrderHoldStartedRef.current = false;
    quickOrderHoldCompleteRef.current = false;
    setQuickOrderCharging(false);
  };

  const openChosenPharmacy = (pharmacy) => {
    if (!pharmacy?.id) return;
    saveOrderPharmacy({ id: pharmacy.id, name: pharmacy.name });
    setSelectedPharmacyId(pharmacy.id);
    window.location.hash = `#pharmacy/${pharmacy.id}`;
    setView("pharmacy-details");
    scrollToTop();
  };

  const handleSearchSubmit = (q = searchQuery) => {
    setSearchQuery(q);
    navigate("products", q);
  };

  const handleLoginSuccess = (session) => {
    const nextCustomerId = session?.customerId || readCustomerSession()?.customerId || "";
    const cleanPhone = String(session?.phone || "").trim();

    if (cleanPhone) {
      localStorage.setItem("dawak_phone", cleanPhone);
      setUserPhone(cleanPhone);
    }

    if (nextCustomerId) {
      setCustomerId(nextCustomerId);
      setCustomer(getCustomerById(nextCustomerId));
    }

    setShowLogin(false);

    // ربط الحجوزات التي تمت كزائر بنفس الرقم بحساب المستخدم
    if (cleanPhone) linkGuestReservations(cleanPhone);

    // نفتح صفحة العميل الخاصة مباشرة بعد نجاح الدخول (إلا إذا كان في العربة)
    if (view !== "cart") {
      navigate("profile");
    }
  };

  // مزامنة حالة الحساب عند تسجيل الدخول/الخروج من أي مكان في التطبيق
  useEffect(() => {
    const sync = () => {
      const session = readCustomerSession();
      setCustomerId(session?.customerId || "");
      setCustomer(session ? getCustomerById(session.customerId) : null);
      setUserPhone(localStorage.getItem("dawak_phone") || "");
    };
    const unsubscribe = subscribeCustomerSession(sync);
    return unsubscribe;
  }, []);

  // مزامنة مفتاح التخزين وعدّاد الروشتات مع ملف العميل (حساب => معرّف الحساب، زائر => 0)
  useEffect(() => {
    const syncRxCount = () => {
      const session = readCustomerSession();
      if (!isLoggedIn || !session?.customerId) {
        setMonthlyRxCount(0);
        return;
      }
      const scope = customerId || session.customerId;
      setMonthlyRxStorageKey(scope);
      const allRxs = getSavedPrescriptions(scope);
      setMonthlyRxCount(allRxs.length);
    };
    syncRxCount();
    const unsub = subscribePrescriptions(() => syncRxCount());
    return unsub;
  }, [customerId, userPhone, isLoggedIn]);

  const handleLogout = () => {
    logoutCustomer();
    localStorage.removeItem("dawak_phone");
    localStorage.removeItem("dawak-session");
    setUserPhone("");
    setCustomerId("");
    setCustomer(null);
    setMonthlyRxCount(0);
    window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
    window.dispatchEvent(new CustomEvent("dawak:prescriptions-updated"));
    window.dispatchEvent(new CustomEvent("dawak:reservations-updated"));
    window.dispatchEvent(new CustomEvent("dawak-session-change", { detail: null }));
    navigate("home");
    showToast("تم تسجيل الخروج");
  };

  const openProfile = (section = "personal") => {
    if (!isLoggedIn) {
      setLoginReason("");
      setShowLogin(true);
      return;
    }
    setProfileTab(section);
    navigate("profile");
  };

  const handleConsultationSubmit = (consultationData) => {
    try {
      saveConsultation({
        ...consultationData,
        customerId: customerId || "",
        phone: consultationData.phone || userPhone || customer?.phone || "",
        customerName: consultationData.customerName || customer?.fullName || "عميل دواك",
        source: "consultation_form",
      });
      showToast("تم إرسال استشارتك وحفظها بنجاح في حسابك ✅");
    } catch {
      showToast("تعذر حفظ الاستشارة، يرجى المحاولة مرة أخرى.");
    }
  };

  const refreshCustomer = () => {
    if (customerId) setCustomer(getCustomerById(customerId));
  };

  const renderContent = () => {
    if (view === "quick-order") {
      return <QuickOrderPage cart={cart} onChoosePharmacy={openChosenPharmacy} onBack={() => navigate("home")} />;
    }
    if (view === "products") {
      return (
        <ProductsPage
          key={catalogKey}
          initialQuery={initialProductQuery}
          initialCategories={catalogCategories}
          autoFocusSearch={Boolean(initialProductQuery.trim())}
          focusSearchTicket={focusSearchTicket}
          onQueryChange={handleCatalogQueryChange}
          onAddToCart={addToCart}
          lang={lang}
          onOpenProduct={(p) => {
            setSelectedProduct(p);
            navigate("product-details");
          }}
        />
      );
    }
    if (view === "product-details" && selectedProduct) {
      return (
        <ProductDetailsPage
          product={selectedProduct}
          lang={lang}
          onAddToCart={addToCart}
          onQuickOrder={quickOrder}
          onBack={() => navigate("products")}
          onGoToCart={() => navigate("cart")}
          onOpenProduct={(p) => {
            setSelectedProduct(p);
            navigate("product-details");
          }}
        />
      );
    }
    if (view === "cart") {
      return (
        <CartPage
          cart={cart}
          userLocation={userLocation || locationChoice}
          onRequestLocation={() => setShowLocationPicker(true)}
          lang={lang}
          subtotal={cartSubtotal}
          deliveryFee={0}
          discount={0}
          total={cartSubtotal}
          onChangeQuantity={changeCartQuantity}
          onRemove={removeFromCart}
          onCheckout={submitCartOrder}
          submitting={checkoutState.submitting}
          onSelectPharmacy={(pharmacy) => saveOrderPharmacy(pharmacy)}
          checkoutError={checkoutState.error}
          orderConfirmation={checkoutState.confirmation}
          customerId={customerId}
          customerPhone={userPhone}
          customerName={customer?.fullName || ""}
          selectedPharmacyId={orderPharmacy?.id ?? null}
          selectedPharmacyName={orderPharmacy?.name || ""}
          onClearSelectedPharmacy={() => {
            saveOrderPharmacy(null);
            showToast("تم إلغاء تحديد الصيدلية — ستعود للطلب العام");
          }}
          customerAddress={(() => {
            const saved = customerId ? getAddresses(customerId) : [];
            const preferred = saved.find((item) => item.isDefault) || saved[0];
            if (!preferred) return "";
            const area = [preferred.governorate, preferred.city, preferred.area].filter(Boolean).join(" - ");
            return area ? `${area} - ${preferred.details}` : preferred.details;
          })()}
          isLoggedIn={isLoggedIn}
          onOpenLogin={(reason) => {
            setLoginReason(reason || CHECKOUT_AUTH_REQUIRED_MESSAGE);
            setShowLogin(true);
          }}
          onBack={() => navigate("home")}
          onContinueShopping={() => navigate("products")}
          onTrackOrder={() => navigate("orders")}
          onConsultPharmacist={(question, topic) => {
            setConsultationPreload({
              topic: topic || "سؤال صحي عام",
              question: question || "",
            });
            navigate("consultation");
          }}
        />
      );
    }
    if (view === "about") return <InfoPages.FAQPage lang={lang} />;
    if (view === "consultation") {
      return (
        <InfoPages.ConsultationPage
          isLoggedIn={isLoggedIn}
          lang={lang}
          customer={customer}
          customerPhone={userPhone}
          initialTopic={consultationPreload.topic}
          initialQuestion={consultationPreload.question}
          onSubmitConsultation={handleConsultationSubmit}
          onRequireLogin={(reason) => {
            setLoginReason(reason || "سجّل الدخول أولاً لتتمكن من حفظ استشارتك ومتابعة الرد عليها.");
            setShowLogin(true);
          }}
          onGoProfileConsultations={() => openProfile("consultations")}
        />
      );
    }
    if (view === "privacy") return <InfoPages.PrivacyPolicyPage lang={lang} />;
    if (view === "terms") return <InfoPages.TermsPage lang={lang} />;
    if (view === "contact") return <InfoPages.ContactPage lang={lang} />;
    if (view === "bookings") return <MyBookings onBack={() => navigate("home")} />;
    if (view === "reservations") {
      return (
        <MyReservations
          key={customerId ? `res-${customerId}` : "res-guest"}
          initialTab={reservationTab}
          onAddToCart={addToCart}
          onGoCart={() => navigate("cart")}
          onLogin={() => {
            setLoginReason("يرجى تسجيل الدخول أولاً لتكون تجربتك سهلة وتُحفظ روشتاتك وطلباتك في ملفك الشخصي");
            setShowLogin(true);
          }}
          onOpenProfile={() => openProfile("orders")}
          onBrowse={() => navigate("products")}
          onOpenProduct={(p) => {
            setSelectedProduct(p);
            navigate("product-details");
          }}
          lang={lang}
        />
      );
    }
    if (view === "profile") {
      return (
        <CustomerProfilePage
          key={customerId || "guest-profile"}
          customer={customer}
          initialTab={profileTab}
          onBack={() => navigate("products")}
          onLogout={handleLogout}
          onRequireLogin={() => {
            setLoginReason("");
            setShowLogin(true);
          }}
          onAddToCart={addToCart}
          onGoCart={() => navigate("cart")}
          onGoOrders={() => navigate("orders")}
          onGoConsultation={() => navigate("consultation")}
          onOpenMonthlyRx={() => setShowMonthlyRx(true)}
          onGoStockAlerts={() => {
            window.location.hash = "#reservations?tab=alerts";
            setReservationTab("alerts");
            setView("reservations");
            scrollToTop();
          }}
          onRefreshCustomer={refreshCustomer}
          lang={lang}
        />
      );
    }
    if (view === "orders") {
      // صفحة «طلباتي» الحقيقية تقرأ الطلبات من التخزين وتتحدث فور تأكيد أي طلب
      return (
        <CustomerOrdersPage
          key={checkoutState.confirmation?.id || (customerId ? `orders-${customerId}` : "orders-guest")}
          phone={userPhone}
          customerId={customerId}
          isLoggedIn={isLoggedIn}
          lang={lang}
          onBack={() => navigate("home")}
          onLogin={() => {
            setLoginReason("يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية");
            setShowLogin(true);
          }}
        />
      );
    }
    if (view === "pharmacist") return <PharmacistOrders lang={lang} />;
    if (view === "admin") {
      return (
        <AdminDashboard
          userPhone={userPhone || customer?.phone || ""}
          onGoHome={() => navigate("home")}
        />
      );
    }
    if (view === "pharmacies") {
      return (
        <PharmaciesPage
          onOpenPharmacy={(pharmacy) => {
            const id = typeof pharmacy === "object" ? pharmacy.id : pharmacy;
            setSelectedPharmacyId(id);
            navigate("pharmacy-details");
          }}
          onSelectPharmacy={(pharmacy) => {
            const id = typeof pharmacy === "object" ? pharmacy.id : pharmacy;
            setSelectedPharmacyId(id);
            navigate("pharmacy-details");
          }}
          onBack={() => navigate("home")}
          onNavigate={navigate}
        />
      );
    }
    if (view === "pharmacy-details" && selectedPharmacyId) {
      return (
        <PharmacyDetails
          pharmacyId={selectedPharmacyId}
          onBack={() => navigate("quick-order")}
          onOrderFromPharmacy={orderFromPharmacy}
          isQuickOrder
          userLocation={userLocation}
          onChangePharmacy={openQuickOrder}
          onAddToCart={addPharmacyProductToCart}
        />
      );
    }
    if (view === "register-pharmacy") {
      return (
        <PharmacyRegister
          onGoPharmacist={() => navigate("pharmacist")}
          onGoHome={() => navigate("home")}
          lang={lang}
        />
      );
    }

    return (
      <>
        <section className="hero">
          <HeroLeaves />
          <svg className="hero-lightning-background" viewBox="0 0 1000 520" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id="hero-lightning-green" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#123D38" />
                <stop offset="1" stopColor="#0E5A45" />
              </linearGradient>
              <linearGradient id="hero-lightning-navy" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#132238" />
                <stop offset="1" stopColor="#0B1320" />
              </linearGradient>
            </defs>
            <g className="hero-lightning-background-bolts">
              {/* 1. من الحافة العلوية اليمنى → لمحيط زر "الطلب السريع" */}
              <path className="hero-lightning-bg-path bg-path-1 path-green" pathLength="1" d="M985 30 920 78 950 112 875 150 905 180 820 220 850 245 770 262 515 260" />
              {/* 2. من منتصف الجانب الأيمن → لمحيط زر "الطلب السريع" */}
              <path className="hero-lightning-bg-path bg-path-2 path-navy" pathLength="1" d="M985 195 910 200 940 212 855 215 890 228 800 230 835 248 745 255 525 270" />
              {/* 3. من الحافة العلوية اليسرى → لمحيط زر "الطلب السريع" */}
              <path className="hero-lightning-bg-path bg-path-3 path-green" pathLength="1" d="M15 30 95 75 60 110 145 148 110 185 200 220 165 248 240 262 485 260" />
              {/* 4. من منتصف الجانب الأيسر → لمحيط زر "الطلب السريع" */}
              <path className="hero-lightning-bg-path bg-path-4 path-navy" pathLength="1" d="M15 195 90 200 60 212 145 215 110 228 200 230 165 248 240 255 475 270" />
              {/* 5. أعلى من خلف الناف بار (يمين) → الزر */}
              <path className="hero-lightning-bg-path bg-path-5 path-green" pathLength="1" d="M720 8 640 68 680 105 590 145 630 175 540 215 570 235 500 250" />
              {/* 6. أعلى من خلف الناف بار (الوسط) → الزر */}
              <path className="hero-lightning-bg-path bg-path-6 path-navy" pathLength="1" d="M500 8 500 70 530 105 500 140 520 175 505 210 515 235 500 255" />
              {/* 7. أعلى من خلف الناف بار (يسار) → الزر */}
              <path className="hero-lightning-bg-path bg-path-7 path-green" pathLength="1" d="M300 8 390 68 340 105 430 145 385 180 460 215 430 240 485 275" />
            </g>
          </svg>
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot"></span>
              <span>{isEnglish ? "Egypt's largest pharmacy network" : "أكبر شبكة صيدليات في مصر"}</span>
            </div>
            <h1>
              {isEnglish ? (
                <>Your medicine delivered home, <span>fastest and with pharmacist supervision.</span></>
              ) : (
                <>دواؤك يصلك إلى البيت، <span>بأسرع وقت وبإشراف صيدلي.</span></>
              )}
            </h1>
            <div
              ref={heroQuickOrderRowRef}
              className={`hero-quick-order-row${quickOrderCharging ? " is-charging" : ""}`}
              style={quickOrderAnchorLeft === null ? undefined : { "--quick-order-anchor-offset": `${quickOrderAnchorLeft}px` }}
            >
              <p>{isEnglish ? "Enjoy convenience — order your health needs easily and save time." : "استمتع بالراحة، واطلب احتياجاتك الصحية بسهولة، ووفر وقتك."}</p>
              <button
                type="button"
                className="quick-order-electric hero-quick-order"
                onMouseDown={startQuickOrderCharge}
                onMouseUp={finishQuickOrderCharge}
                onMouseLeave={cancelQuickOrderCharge}
                onTouchStart={startQuickOrderCharge}
                onTouchEnd={finishQuickOrderCharge}
                onTouchCancel={cancelQuickOrderCharge}
                onClick={() => {
                  if (quickOrderSuppressClickRef.current) {
                    quickOrderSuppressClickRef.current = false;
                    return;
                  }
                  if (!quickOrderHoldStartedRef.current) openQuickOrder(false);
                }}
                aria-label="الطلب السريع"
                title="الطلب السريع"
                aria-busy={quickOrderCharging}
              >
                <span>الطلب السريع</span>
                <Zap size={23} fill="currentColor" aria-hidden="true" />
                <svg className="hero-lightning-arcs" viewBox="0 0 260 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path className="hero-lightning-bolt bolt-one" pathLength="1" d="M3 4 9 7 7 10 13 12 18 12" />
                  <path className="hero-lightning-bolt bolt-two" pathLength="1" d="M257 4 251 7 253 10 247 12 242 12" />
                  <path className="hero-lightning-bolt bolt-three" pathLength="1" d="M4 116 10 112 8 109 14 106 18 108" />
                  <path className="hero-lightning-bolt bolt-four" pathLength="1" d="M256 116 250 112 252 109 246 106 242 108" />
                  <path className="hero-lightning-arc arc-top" pathLength="1" d="M102 1 108 7 104 10 112 12 120 12 128 9 136 12 145 12 153 8 150 5 158 1" />
                  <path className="hero-lightning-arc arc-right" pathLength="1" d="M259 42 253 47 249 44 246 52 242 58 248 64 243 71 242 78" />
                  <path className="hero-lightning-arc arc-bottom" pathLength="1" d="M202 119 196 113 199 110 190 108 182 108 174 111 166 108 157 108 149 112 152 115 144 119" />
                  <path className="hero-lightning-arc arc-left" pathLength="1" d="M1 78 7 73 11 76 14 68 18 62 12 56 17 49 18 42" />
                </svg>
                {quickOrderCharging && <span className="quick-order-charge-ring" aria-hidden="true" />}
              </button>
            </div>
            <SearchSection
              query={searchQuery}
              onQueryChange={handleHeroSearchChange}
              onAddToCart={addToCart}
              onQuickOrder={quickOrder}
              initialLocation={locationChoice}
              inputRef={heroInputRef}
              focusTicket={focusSearchTicket}
              lang={lang}
            />

            {/* شارة «الطلب حالياً من: [الصيدلية]» أسفل مربع البحث مباشرة */}
            {orderPharmacy?.id && (
              <div className="hero-pharmacy-badge" role="status">
                <Store size={15} />
                  <span>
                    {isEnglish ? "Ordering from: " : "الطلب حالياً من: "}<strong>{orderPharmacy.name}</strong>
                  </span>
                <button
                  type="button"
                  className="hero-pharmacy-badge-close"
                  aria-label="إلغاء تحديد الصيدلية والعودة للطلب العام"
                  title="إلغاء التحديد"
                  onClick={() => {
                    saveOrderPharmacy(null);
                    showToast("تم إلغاء تحديد الصيدلية — ستعود للطلب العام");
                  }}
                >
                  ×
                </button>
              </div>
            )}

            {/* الجملة التنظيمية: أسفل شريط البحث مباشرة، منتصف الهيرو */}
            <p className="hero-compliance">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                {isEnglish
                  ? "All medicines are dispensed from Ministry of Health–licensed pharmacies with a valid specialist prescription"
                  : "جميع الأدوية يتم صرفها من صيدليات مرخصة من وزارة الصحة وبوجود وصفة طبية من طبيب متخصص"}
              </span>
            </p>
          </div>
        </section>

        <section className="hero-cards-section">
          <div className="hero-cards-container">
            <article className="prescription-card">
              <div className="rx-panels" data-tab="upload">
                  <div
                    className="rx-panel"
                    role="tabpanel"
                    id="rx-panel-upload"
                  >
                    <div className="rx-card-head">
                      <span className="rx-card-icon" aria-hidden="true">
                        <FileText size={22} />
                      </span>
                      <span className="rx-card-badge">
                        <HeartPulse size={12} />
                        {isEnglish ? "Live pharmacist" : "صيدلي مباشر"}
                      </span>
                    </div>

                    <h2>{isEnglish ? "Got a prescription?" : "عندك روشتة؟"}</h2>
                    <p className="rx-sub">{isEnglish ? "Snap it, upload it, and our pharmacist reviews and prepares it precisely" : "صوّرها وارفعها والصيدلي يراجعها ويجهزها لك بدقة"}</p>

                    <div className="rx-comfort-msg">
                      <span>{isEnglish ? "Wishing you a speedy recovery — your health is safe with DAWAK and our pharmacists around the clock 💚" : "نتمنى لك الشفاء العاجل.. صحتك في أمان مع دواك وبدعم صيادلتنا على مدار الساعة 💚"}</span>
                    </div>

                    <input
                      id="hero-prescription-input"
                      type="file"
                      accept="image/*,application/pdf"
                      hidden
                      onChange={(e) => {
                        if (!isLoggedIn) {
                          e.preventDefault();
                          requireLogin();
                          return;
                        }
                        handlePrescriptionFile(e);
                      }}
                    />
                    <label
                      htmlFor={isLoggedIn ? "hero-prescription-input" : undefined}
                      className={`upload-area${prescriptionFile ? " has-file" : ""}`}
                      onClick={(e) => {
                        if (!isLoggedIn) {
                          e.preventDefault();
                          requireLogin();
                        }
                      }}
                    >
                      <Upload size={17} />
                      <span>
                        {prescriptionFile ? prescriptionFile.name : (isEnglish ? "Tap to choose a prescription photo or PDF" : "اضغط لاختيار صورة الروشتة أو PDF")}
                      </span>
                    </label>
                    {prescriptionFile && (
                      <button
                        className="remove-prescription-btn"
                        onClick={() => setPrescriptionFile(null)}
                        aria-label="حذف الملف"
                      >
                        {isEnglish ? "Remove file ✕" : "حذف الملف ✕"}
                      </button>
                    )}
                    <button
                      className="submit-prescription"
                      onClick={() => {
                        if (!isLoggedIn) {
                          requireLogin();
                          return;
                        }
                        setShowMonthlyRx(true);
                      }}
                    >
                      <Send size={16} />
                      {isEnglish ? "Send prescription" : "أرسل الروشتة"}
                    </button>
                  </div>
              </div>
            </article>
            <InsuranceCard
              isLoggedIn={isLoggedIn}
              onRequireLogin={() => requireLogin()}
              lang={lang}
            />
          </div>
        </section>

        <PromoSlider
          lang={lang}
          onOpenLocationPicker={() => setShowLocationPicker(true)}
          onBrowsePharmacies={() => navigate("pharmacies")}
          onOpenMonthlyRx={() => {
            if (!isLoggedIn) {
              requireLogin();
              return;
            }
            setShowMonthlyRx(true);
          }}
        />

        <section className="categories-section" id="easy-shopping-section">
          <div className="section-heading">
            <div>
              <div className="heading-line"></div>
              <h2>{isEnglish ? "Easy Shopping" : "تسوّق بسهولة"}</h2>
            </div>
          </div>
          <div className="category-list" role="tablist" aria-label="أقسام المنتجات">
            {coreCategories.map((cat) => {
              const catLabels = {
                "الأدوية": isEnglish ? "Medicines" : "الأدوية",
                "عناية بالبشرة": isEnglish ? "Skin Care" : "عناية بالبشرة",
                "الفيتامينات": isEnglish ? "Vitamins" : "الفيتامينات",
                "أجهزة طبية": isEnglish ? "Medical Devices" : "أجهزة طبية",
                "إسعافات أولية": isEnglish ? "First Aid" : "إسعافات أولية",
              };
              return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={cat === activeCategory}
                className={`category-pill${cat === activeCategory ? " is-active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {catLabels[cat] || cat}
              </button>
              );
            })}
          </div>

          <div className="category-products" id="category-products" role="tabpanel" aria-label={activeCategory}>
            {activeCategoryProducts.length > 0 ? (
              <div className="products-grid products-grid--six" key={activeCategory}>
                {activeCategoryProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    lang={lang}
                    onAdd={addToCart}
                    onOpen={(product) => {
                      setSelectedProduct(product);
                      navigate("product-details");
                    }}
                    onViewAlternatives={(product) => {
                      setSelectedProduct(product);
                      setView("product-details");
                      window.location.hash = "#product-details?scrollTo=alternatives";
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-products">
                <h3>{isEnglish ? "No products in this category yet" : "لا توجد منتجات في هذا القسم حاليًا"}</h3>
                <p>{isEnglish ? "Try another category from the list above." : "جرّب قسمًا آخر من الأقسام بالأعلى."}</p>
              </div>
            )}

            <div className="show-more-container">
              <button
                type="button"
                className="show-more-btn show-more-btn--primary"
                onClick={() => {
                  setSearchQuery("");
                  navigate("products", null, { categories: [activeCategory] });
                }}
              >
                {isEnglish ? "Show More" : "عرض المزيد"}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>

        <section className="products-section">
          <div className="section-heading">
            <div>
              <div className="heading-line"></div>
              <h2>{isEnglish ? "Chronic Disease Medications" : "أدوية الأمراض المزمنة"}</h2>
              <span className="product-offer-tag">12 {isEnglish ? "products" : "منتجًا"}</span>
              <p>{isEnglish ? "Your monthly treatment, always in stock" : "علاجك الشهري متوفر بانتظام"}</p>
            </div>
            {/* أزرار وضع التحديد المتعدد — في منتصف الهيدر قصاد العنوان، تظهر فقط عند تفعيل الوضع بضغطة مطولة */}
            {isSelectionMode && (
              <div
                className="rx-selection-bar"
                role="toolbar"
                aria-label="إضافة المحدد للروشتة الشهرية"
              >
                <button
                  type="button"
                  className="rx-selection-add"
                  onClick={addSelectedToMonthlyRx}
                >
                  <CalendarDays size={17} />
                  إضافة المحدد للروشتة الشهرية ({selectedRxCount})
                </button>
                <button
                  type="button"
                  className="rx-selection-cancel"
                  onClick={exitSelectionMode}
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
            {[
              { key: "الكل", label: isEnglish ? "All" : "الكل" },
              { key: "الضغط والقلب", label: isEnglish ? "Blood Pressure & Heart" : "الضغط والقلب" },
              { key: "السكري", label: isEnglish ? "Diabetes" : "السكري" },
              { key: "الكوليسترول", label: isEnglish ? "Cholesterol" : "الكوليسترول" },
              { key: "الغدة الدرقية", label: isEnglish ? "Thyroid" : "الغدة الدرقية" },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                className={`chronic-filter-btn${chronicFilter === f.key ? " is-active" : ""}`}
                onClick={() => setChronicFilter(f.key)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "999px",
                  border: "1px solid var(--border)",
                  background: chronicFilter === f.key ? "var(--accent)" : "transparent",
                  color: chronicFilter === f.key ? "#fff" : "var(--text-primary)",
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="products-grid products-grid--six">
            {filteredChronic.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                lang={lang}
                onAdd={addToCart}
                isSelectionMode={isSelectionMode}
                isSelected={Boolean(selectedRxProducts[p.id])}
                onSelectToggle={toggleRxSelection}
                onEnterSelectionMode={enterSelectionMode}
                originalPrice={p.originalPrice}
                priceAfterDiscount={p.price}
                onViewAlternatives={(product) => {
                  setSelectedProduct(product);
                  setView("product-details");
                  window.location.hash = "#product-details?scrollTo=alternatives";
                }}
              />
            ))}
          </div>

          <div className="show-more-container">
            <button
              type="button"
              className="show-more-btn show-more-btn--primary"
              onClick={() => {
                setSearchQuery("");
                navigate("products");
              }}
            >
              {isEnglish ? "Show More" : "عرض المزيد"}
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        <WeightLossSection
          products={drugs.filter((d) => d.category === "خسارة الوزن")}
          onAddToCart={addToCart}
          onViewAll={() => {
            setSearchQuery("");
            navigate("products", null, { categories: ["خسارة الوزن"] });
          }}
          onOpenProduct={(product) => {
            setSelectedProduct(product);
            navigate("product-details");
          }}
        />
        {/* قسم العروض */}
        <section className="products-section">
          <div className="section-heading">
            <h2>{isEnglish ? "Offers" : "العروض"}</h2>
          </div>
          <div className="products-grid products-grid--six">
            {drugs
              .filter((d) => d.category === "العروض")
              .slice(0, 6)
              .map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  onAdd={addToCart}
                  onViewAlternatives={(product) => {
                    setSelectedProduct(product);
                    setView("product-details");
                    window.location.hash = "#product-details?scrollTo=alternatives";
                  }}
                />
              ))}
          </div>
          <div className="show-more-container">
            <button
              type="button"
              className="show-more-btn show-more-btn--primary"
              onClick={() => {
                setSearchQuery("");
                navigate("products", null, { categories: ["العروض"] });
              }}
            >
              {isEnglish ? "Show More" : "عرض المزيد"}
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* البانر الإعلاني للشركات والماركات — أسفل قسم «العروض» مباشرة */}
        <AdvertiseBanner lang={lang} />

        {/* قسم المنتجات الأكثر طلباً */}
        <section className="products-section">
          <div className="section-heading">
            <h2>{isEnglish ? "Best Sellers" : "المنتجات الأكثر طلباً"}</h2>
          </div>
          <div className="products-grid products-grid--six">
            {drugs
              .filter((d) => d.category === "المنتجات الأكثر طلباً")
              .slice(0, 6)
              .map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  onAdd={addToCart}
                  onViewAlternatives={(product) => {
                    setSelectedProduct(product);
                    setView("product-details");
                    window.location.hash = "#product-details?scrollTo=alternatives";
                  }}
                />
              ))}
          </div>
          <div className="show-more-container">
            <button
              type="button"
              className="show-more-btn show-more-btn--primary"
              onClick={() => {
                setSearchQuery("");
                navigate("products", null, { categories: ["المنتجات الأكثر طلباً"] });
              }}
            >
              {isEnglish ? "Show More" : "عرض المزيد"}
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* قسم المكملات الغذائية */}
        <section className="products-section">
          <div className="section-heading">
            <h2>{isEnglish ? "Dietary Supplements" : "المكملات الغذائية"}</h2>
          </div>
          <div className="products-grid products-grid--six">
            {drugs
              .filter((d) => d.category === "المكملات الغذائية")
              .slice(0, 6)
              .map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  onAdd={addToCart}
                  onViewAlternatives={(product) => {
                    setSelectedProduct(product);
                    setView("product-details");
                    window.location.hash = "#product-details?scrollTo=alternatives";
                  }}
                />
              ))}
          </div>
          <div className="show-more-container">
            <button
              type="button"
              className="show-more-btn show-more-btn--primary"
              onClick={() => {
                setSearchQuery("");
                navigate("products", null, { categories: ["المكملات الغذائية"] });
              }}
            >
              {isEnglish ? "Show More" : "عرض المزيد"}
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* قسم مدمج: العناية اليومية والجمال (الأساسيات اليومية، العناية بالشعر، منتجات البشرة) */}
        <section className="products-section beauty-care-section">
          <div className="section-heading beauty-care-heading">
            <div>
              <div className="heading-line"></div>
              <h2>{isEnglish ? "Daily Care & Beauty" : "العناية اليومية والجمال"}</h2>
            </div>
          </div>

          <div className="beauty-care-tabs" role="tablist" aria-label={isEnglish ? "Care & beauty sections" : "أقسام العناية والجمال"}>
            {[
              { id: "الأساسيات اليومية", label: isEnglish ? "Daily Essentials" : "الأساسيات اليومية" },
              { id: "منتجات العناية بالشعر", label: isEnglish ? "Hair Care" : "العناية بالشعر" },
              { id: "منتجات البشرة الأكثر مبيعاً", label: isEnglish ? "Top Skin Products" : "منتجات البشرة" },
            ].map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                role="tab"
                aria-selected={beautyCareTab === tabItem.id}
                className={`beauty-care-tab${beautyCareTab === tabItem.id ? " is-active" : ""}`}
                onClick={() => setBeautyCareTab(tabItem.id)}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          <div className="products-grid products-grid--six">
            {drugs
              .filter((d) => d.category === beautyCareTab)
              .slice(0, 6)
              .map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  onAdd={addToCart}
                  onViewAlternatives={(product) => {
                    setSelectedProduct(product);
                    setView("product-details");
                    window.location.hash = "#product-details?scrollTo=alternatives";
                  }}
                />
              ))}
          </div>

          <div className="show-more-container">
            <button
              type="button"
              className="show-more-btn show-more-btn--primary"
              onClick={() => {
                setSearchQuery("");
                navigate("products", null, { categories: [beautyCareTab] });
              }}
            >
              {isEnglish ? "View All" : "عرض الكل"}
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      </>
    );
  };

  // البحث الفوري من الهيرو: تحديث النص فقط، لا تنقل للصفحات تلقائياً
  const handleHeroSearchChange = (value) => {
    setSearchQuery(value);
  };

  // إعادة التركيز لحقل بحث صفحة المنتجات (بعد أن يعيد React تركيبها)
  const focusQueryInputLater = (caret) => {
    let frames = 0;
    const restore = () => {
      const input = document.querySelector(".shop-header-search input");
      if (!input) {
        if (++frames < 20) requestAnimationFrame(restore);
        return;
      }
      input.focus({ preventScroll: true });
      const position = caret ?? (input.value || "").length;
      try {
        input.setSelectionRange(position, position);
      } catch {
        /* بعض أنواع الحقول لا تدعم تحديد النص */
      }
    };
    requestAnimationFrame(restore);
  };

  // زر البحث في الهيدر: بعد التنقل للرئيسية نمرّر إليه ونضع المؤشر داخل حقل الهيرو
  const heroInputRef = useRef(null);
  const [focusHeroTicket, setFocusHeroTicket] = useState(0);

  // إعادة التركيز لحقل بحث الرئيسية (Hero) بعد الرجوع التلقائي
  const focusHeroInputLater = () => {
    let frames = 0;
    let settled = 0;
    const attempt = () => {
      const input = Array.from(document.querySelectorAll(".hero .dw-input-row input"))
        .find((node) => node.type === "text");
      if (!input) {
        if (++frames < 30) requestAnimationFrame(attempt);
        return;
      }
      input.focus({ preventScroll: true });
      const end = (input.value || "").length;
      try {
        input.setSelectionRange(end, end);
      } catch {
        /* ignore */
      }
      // نتحقق من بقاء التركيز بعد اكتمال تركيب الصفحة
      if (document.activeElement !== input && ++settled < 10) {
        requestAnimationFrame(attempt);
      }
    };
    requestAnimationFrame(attempt);
  };

  // زر البحث في شريط التنقل: ينتقل للرئيسية (إن لزم) ثم يمرّر لحقل البحث ويركّز عليه
  const focusHeroSearchFromNav = () => {
    if (view !== "home") {
      // شاشة غير الرئيسية: ننتقل أولاً، والهيرو يلتقط التركيز بعد تركيب الصفحة
      setFocusHeroTicket((ticket) => ticket + 1);
      navigate("home");
      return;
    }
    const input = heroInputRef.current;
    if (input) {
      try {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch {
        input.scrollIntoView();
      }
      input.focus({ preventScroll: true });
      return;
    }
    focusHeroInputLater();
  };

  // التمرير السلس + التركيز بعد العودة للرئيسية من زر البحث
  useEffect(() => {
    if (!focusHeroTicket || view !== "home") return undefined;
    const timer = setTimeout(() => {
      const input = heroInputRef.current;
      if (!input) return;
      try {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch {
        input.scrollIntoView();
      }
      input.focus({ preventScroll: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [focusHeroTicket, view]);

  // البحث في صفحة المنتجات (يأتي من حقل البحث بها ومن البحث الفوري في الهيرو)
  const handleCatalogQueryChange = (value) => {
    setSearchQuery(value);
    const text = String(value ?? "");
    if (heroSearchRef.current.active) {
      if (text.trim()) {
        heroSearchRef.current.queryLength = text.length;
      } else if (
        view === "products" &&
        text.length < heroSearchRef.current.queryLength
      ) {
        // مسح النص بالكامل (أو التراجع عنه) => العودة للرئيسية مع التركيز على البحث
        heroSearchRef.current = { active: false, queryLength: 0 };
        setInitialProductQuery("");
        setCatalogCategories([]);
        navigate("home");
        focusHeroInputLater();
        return;
      }
    }
    if (view !== "products") setInitialProductQuery(text);
  };

  return (
    <ToastProvider>
      <div className="app-shell">
        <FallingLeavesEffect burstKey={leavesBurstKey} isDark={darkMode} />
        {quickOrderCharging && <LightningChargeOverlay />}
        {quickOrderAfterglow && <LightningChargeOverlay afterglow />}
        <nav className="navbar">
          <div
            className="brand"
            onClick={() => {
              navigate("home");
              const isDark =
                darkMode ||
                document.documentElement.getAttribute("data-theme") === "dark";
              if (isDark) {
                setLeavesBurstKey((key) => key + 1);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <img src="/dawak-logo.jpg" alt="شعار دواك" className="brand-logo" />
            <span style={{ fontWeight: 800 }}>{isEnglish ? "DAWAK Pharmacy" : "دواك - DAWAK"}</span>
          </div>

          <div className="nav-links">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                setSearchQuery("");
                navigate("home");
              }}
              className={`nav-link${view === "home" ? " is-active" : ""}`}
              aria-current={view === "home" ? "page" : undefined}
            >
              {isEnglish ? "Home" : "الرئيسية"}
            </a>
            <a
              href="#products"
              onClick={(e) => {
                e.preventDefault();
                setSearchQuery("");
                navigate("products");
              }}
              className={`nav-link${["products", "product-details"].includes(view) ? " is-active" : ""}`}
              aria-current={["products", "product-details"].includes(view) ? "page" : undefined}
            >
              {isEnglish ? "Products" : "المنتجات"}
            </a>

            <div className={`nav-search${searchOpen ? " is-open" : ""}`}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setSearchOpen(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setSearchOpen(false);
                    handleSearchSubmit(searchQuery);
                  }
                }}
                placeholder={isEnglish ? "Search for a medicine or product..." : "بحث عن دواء أو منتج..."}
                aria-label={isEnglish ? "Search" : "بحث"}
              />
              {/* أيقونة البحث الوحيدة داخل الكبسولة (زر الإرسال) */}
              <button
                type="button"
                className="nav-search-submit"
                title="بحث"
                aria-label="بحث"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSearchOpen(false);
                  focusHeroSearchFromNav();
                }}
              >
                <Search size={15} />
                <span className="nav-search-submit-label">{isEnglish ? "Search" : "بحث"}</span>
              </button>
            </div>

            <a
              href="#consultation"
              onClick={(e) => {
                e.preventDefault();
                navigate("consultation");
              }}
              className={`nav-consult-link nav-link${view === "consultation" ? " is-active" : ""}`}
              aria-current={view === "consultation" ? "page" : undefined}
            >
              <Stethoscope size={15} />
              {isEnglish ? "Consult" : "استشارة صيدلي"}
            </a>
            {/* «حجوزاتي» تظهر للمسجّل فقط، و«طلباتي» مثبتة دائمًا */}
            {isLoggedIn && (
              <a
                href="#reservations"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("reservations");
                }}
                className={`nav-link${view === "reservations" ? " is-active" : ""}`}
                aria-current={view === "reservations" ? "page" : undefined}
              >
                {isEnglish ? "My Reservations" : "حجوزاتي"}
              </a>
            )}
            <a
              href="#orders"
              onClick={(e) => {
                e.preventDefault();
                navigate("orders");
              }}
              className={`nav-orders-link nav-link${view === "orders" ? " is-active" : ""}`}
              aria-current={view === "orders" ? "page" : undefined}
            >
              <span>{isEnglish ? "My Orders" : "طلباتي"}</span>
            </a>
          </div>

          <div className="nav-actions">
            <button
              className="monthly-rx-button"
              onClick={() => {
                if (!isLoggedIn) {
                  requireLogin();
                  return;
                }
                setShowMonthlyRx(true);
              }}
              data-count={monthlyRxCount}
            >
              <CalendarDays size={18} />
              <span>
                {isEnglish ? "My Monthly Rx" : "روشتتي الشهرية"}
                {monthlyRxCount > 0 ? ` (${monthlyRxCount})` : ""}
              </span>
            </button>
            <button
              type="button"
              className="nav-scan-button"
              onClick={() => setShowScanner(true)}
              title={isEnglish ? "Scan barcode / package" : "صوّر العلبة / الباركود"}
              aria-label={isEnglish ? "Scan barcode" : "صوّر العلبة أو الباركود"}
            >
              <ScanBarcode size={18} />
            </button>
            <button
              className="cart-button"
              onClick={() => navigate("cart")}
              data-count={cartCount}
              aria-label={`العربة${cartCount > 0 ? ` (${cartCount} منتج)` : ""}`}
            >
              <ShoppingCart size={18} />
              {cartCount > 0 && (
                <span className="cart-badge" aria-hidden="true">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>
            {/* زر تبديل اللغة English / العربية — بنفس تصميم أزرار الهيدر */}
            <button
              type="button"
              ref={langToggleRef}
              className="nav-lang-toggle"
              onClick={toggleLang}
              title={isEnglish ? "التبديل إلى العربية" : "التبديل إلى الإنجليزية"}
              aria-label={isEnglish ? "التبديل إلى العربية" : "التبديل إلى الإنجليزية"}
            >
              <Globe size={15} />
              <span>{isEnglish ? "العربية" : "English"}</span>
            </button>
            {/* زر الوضع الليلي/النهاري قبل زر «مسجّل» مباشرة */}
            <button
              type="button"
              className={`nav-theme-toggle${darkMode ? " is-dark" : ""}`}
              onClick={toggleDarkMode}
              title={darkMode ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}
              aria-label={darkMode ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}
              aria-pressed={darkMode}
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {isLoggedIn ? (
              <AccountMenu
                customer={customer}
                phone={userPhone}
                name={customer ? displayNameOf(customer) : ""}
                onOpenProfile={() => openProfile("personal")}
                onOpenSection={(section) => openProfile(section)}
                onLogout={handleLogout}
              />
            ) : (
              <button className="account-button" onClick={() => setShowLogin(true)}>
                <UserRound size={18} />
                <span>تسجيل دخول</span>
              </button>
            )}
          </div>
        </nav>

        <main>{renderContent()}</main>

        <HowItWorksInlineSection
          open={showInlineGuide}
          scrollTicket={guideScrollTicket}
          lang={lang}
          onClose={() => setShowInlineGuide(false)}
          onOpenChat={() => setShowSupportChat(true)}
          onStartShopping={() => {
            if (view !== "home") {
              navigate("home");
              setTimeout(() => {
                const el = document.getElementById("easy-shopping-section");
                el?.scrollIntoView({ behavior: "smooth" });
              }, 120);
            } else {
              const el = document.getElementById("easy-shopping-section");
              el?.scrollIntoView({ behavior: "smooth" });
            }
          }}
        />

        <RateDawakBanner lang={lang} />

        <section className="pharmacy-cta">
          <div className="pharmacy-cta-content">
            <div className="pharmacy-cta-copy">
              <h2 className="pharmacy-cta-title">{isEnglish ? "Join the DAWAK pharmacy network" : "انضم إلى شبكة صيدليات دواك"}</h2>
              <p className="pharmacy-cta-desc">{isEnglish ? "Register your pharmacy now and become part of Egypt's largest pharmacy network" : "سجّل صيدليتك الآن وكن جزءًا من أكبر شبكة صيدليات في مصر"}</p>
            </div>
            <button
              className="pharmacy-cta-btn"
              onClick={() => {
                navigate("register-pharmacy");
                scrollToTop();
              }}
            >
              <ArrowRight size={16} /> {isEnglish ? "Get Started" : "البدء الآن"}
            </button>
          </div>
        </section>

        <Footer
          onNavigate={navigate}
          onOpenSupportChat={() => setShowSupportChat(true)}
          onOpenWhatsAppSupport={() =>
            openWhatsAppMessage("مرحباً فريق دواك، أحتاج للمساعدة من صفحة الدعم الفني")
          }
          supportWhatsAppNumber={supportWhatsAppNumber}
          lang={lang}
        />

        {showLogin && (
          <PhoneLoginModal
            reason={loginReason}
            onClose={() => {
              setShowLogin(false);
              setLoginReason("");
            }}
            onLogin={handleLoginSuccess}
            onSuccess={handleLoginSuccess}
          />
        )}
        {showMonthlyRx && (
          <MonthlyPrescriptionModal
            phone={userPhone}
            scope={customerId || userPhone || "guest"}
            lang={lang}
            onClose={() => setShowMonthlyRx(false)}
            onNotice={showToast}
            onRxCountChange={setMonthlyRxCount}
            onAddToCart={addToCart}
            onAddMonthlyToCart={(items) => {
              items.forEach((item) =>
                addToCart({
                  id: item.id,
                  name: item.name,
                  price: item.price,
                  quantity: item.quantity,
                }),
              );
              setShowMonthlyRx(false);
            }}
          />
        )}
        {/* شريط التحديد المتعدد العائم — يظهر بمجرد تحديد منتج واحد أو أكثر */}


        {showLocationPicker && (
          <LocationPickerModal
            initialLocation={locationChoice}
            onClose={() => setShowLocationPicker(false)}
            onChoose={(choice) => {
              // الإشعار يُعرض من داخل LocationPickerModal عند نجاح التحديد
              setLocationChoice(choice);
              chooseLocation(choice);
              // للحساب المسجّل: الموقع المحدد يتحفظ تلقائيًا في ملف العميل
              if (customerId && choice?.mode && choice.mode !== "all" && choice.governorate) {
                try {
                  const saved = getAddresses(customerId);
                  const fingerprint = [choice.governorate, choice.city, choice.area, choice.address].filter(Boolean).join("-");
                  const duplicated = saved.some((item) =>
                    [item.governorate, item.city, item.area, item.details].filter(Boolean).join("-") === fingerprint,
                  );
                  if (!duplicated) {
                    addAddress(customerId, {
                      label: choice.mode === "gps" ? "موقعي الحالي" : "موقع التوصيل",
                      details: choice.address || [choice.area, choice.city].filter(Boolean).join(" - "),
                      governorate: choice.governorate || "",
                      city: choice.city || "",
                      area: choice.area || "",
                      latitude: choice.latitude ?? null,
                      longitude: choice.longitude ?? null,
                      mode: choice.mode,
                    });
                    refreshCustomer();
                    showToast("تم حفظ الموقع في عناوين حسابك 📍");
                  }
                } catch {
                  /* حفظ العنوان اختياري */
                }
              }
            }}
          />
        )}
        {showScanner && (
          <ScannerModal
            onClose={() => setShowScanner(false)}
            onAddToCart={addToCart}
          />
        )}
        <HowItWorksGuide
          isChatOpen={showSupportChat}
          onOpenGuide={() => {
            setShowInlineGuide(true);
            setGuideScrollTicket((ticket) => ticket + 1);
          }}
        />
        <PharmacyChatbot
          phone={userPhone}
          lang={lang}
          open={showSupportChat}
          onOpenChange={setShowSupportChat}
          onAddToCart={addToCart}
          onOpenProduct={(product) => {
            setSelectedProduct(product);
            setShowSupportChat(false);
            navigate("product-details");
          }}
        />

      </div>
    </ToastProvider>
  );
}
