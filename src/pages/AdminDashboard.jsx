import { useState, useEffect, useMemo } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  Unlock,
  Users,
  Store,
  Pill,
  ClipboardList,
  MessageSquareText,
  Star,
  Search,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  XCircle,
  Eye,
  LogOut,
  ArrowLeft,
  KeyRound,
  RefreshCw,
  Send,
  AlertTriangle,
  FileText,
  Clock,
  MapPin,
  Phone,
  SlidersHorizontal,
} from "lucide-react";
import { readCustomers, getCustomerActivityStats } from "../api/customerApi";
import { PLATFORM_ADMIN_NAME } from "../api/authService";
import { pharmacies as defaultPharmacies } from "../data/pharmacies";
import { getRegisteredPharmacies } from "../api/pharmacyRegistry";
import { drugs as defaultDrugs } from "../data/drugs";
import {
  readConsultations,
  updateConsultationStatus,
  removeConsultation,
} from "../api/consultationsApi";
import { useToast } from "../components/ToastProvider";
import money from "../utils/money";
import "./AdminDashboard.css";

// هاتف المطور المصرح له بالدخول
const SUPER_ADMIN_PHONE = "01069147470";
const PIN_STORAGE_KEY = "dawak_admin_pin";
const PIN_SESSION_KEY = "dawak_admin_pin_unlocked";
const DEFAULT_PIN = "2026";

// مفاتيح التخزين المزامنة
// مهم: مفتاح العملاء يجب أن يطابق مفتاح customerApi.js ("dawak-customers")
// حتى تظهر العملاء المسجلون تلقائيًا عند تسجيل الدخول بدون إدخال يدوي.
const CUSTOMERS_KEY = "dawak-customers";
const PHARMACY_REG_KEY = "dawak-registered-pharmacies";
const ORDERS_KEY = "dawak-orders";
const RESERVATIONS_KEY = "dawak-reservations";
const RATINGS_KEY = "dawak-ratings";
const DRUG_OVERRIDES_KEY = "dawak-pharmacist-drugs";

export default function AdminDashboard({ userPhone, onGoHome }) {
  const toast = useToast();

  // ----------------------------------------------------
  // طبقة الأمان 1: التحقق من رقم هاتف المطور
  // ----------------------------------------------------
  const cleanUserPhone = String(userPhone || "").replace(/\D+/g, "");
  const isAuthorizedPhone =
    cleanUserPhone === SUPER_ADMIN_PHONE ||
    cleanUserPhone.endsWith(SUPER_ADMIN_PHONE.slice(1));

  // ----------------------------------------------------
  // طبقة الأمان 2: رمز المرور السري (Admin PIN)
  // ----------------------------------------------------
  const [pinUnlocked, setPinUnlocked] = useState(() => {
    return sessionStorage.getItem(PIN_SESSION_KEY) === "true";
  });
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [showPinChange, setShowPinChange] = useState(false);
  const [newPinInput, setNewPinInput] = useState("");

  const getSavedPin = () =>
    localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;

  const handlePinSubmit = (e) => {
    e.preventDefault();
    if (pinInput.trim() === getSavedPin()) {
      setPinUnlocked(true);
      sessionStorage.setItem(PIN_SESSION_KEY, "true");
      setPinError("");
      toast("مرحباً بك في لوحة تحكم مدير المنصة 🛡️");
    } else {
      setPinError("رمز المرور السري غير صحيح.");
    }
  };

  const handleLockDashboard = () => {
    setPinUnlocked(false);
    sessionStorage.removeItem(PIN_SESSION_KEY);
    toast("تم قفل لوحة التحكم بنجاح 🔒");
  };

  const handleChangePin = (e) => {
    e.preventDefault();
    if (newPinInput.trim().length < 4) {
      toast("يجب أن يتكون رمز المرور من 4 أرقام على الأقل.", { tone: "error" });
      return;
    }
    localStorage.setItem(PIN_STORAGE_KEY, newPinInput.trim());
    setShowPinChange(false);
    setNewPinInput("");
    toast("تم تحديث رمز المرور السري للأدمن بنجاح ✅");
  };

  // ----------------------------------------------------
  // التبويب النشط وبيانات الأقسام
  // ----------------------------------------------------
  const [activeTab, setActiveTab] = useState("customers"); // customers | pharmacies | products | orders | consultations | reviews

  // البيانات
  const [customers, setCustomers] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [registeredPharmacies, setRegisteredPharmacies] = useState([]);
  const [drugOverrides, setDrugOverrides] = useState({});
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [ratings, setRatings] = useState([]);

  // حالات البحث
  const [customerSearch, setCustomerSearch] = useState("");
  const [pharmacySearch, setPharmacySearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [productCatFilter, setProductCatFilter] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");

  // نوافذ التعديل والإضافة (Modals)
  const [customerModal, setCustomerModal] = useState({
    open: false,
    data: null,
  });
  const [pharmacyModal, setPharmacyModal] = useState({
    open: false,
    data: null,
  });
  const [productModal, setProductModal] = useState({ open: false, data: null });
  const [consultationReplyModal, setConsultationReplyModal] = useState({
    open: false,
    data: null,
    reply: "",
  });

  // تحميل البيانات
  const refreshAllData = () => {
    // 1. العملاء
    try {
      const custs = JSON.parse(localStorage.getItem(CUSTOMERS_KEY) || "[]");
      setCustomers(Array.isArray(custs) ? custs : []);
    } catch {
      setCustomers([]);
    }

    // 2. الصيدليات (المسجلة + الافتراضية)
    setPharmacies(defaultPharmacies);
    setRegisteredPharmacies(getRegisteredPharmacies());

    // 3. تعديلات الأدوية
    try {
      const overrides = JSON.parse(
        localStorage.getItem(DRUG_OVERRIDES_KEY) || "{}",
      );
      setDrugOverrides(overrides);
    } catch {
      setDrugOverrides({});
    }

    // 4. الطلبات والحجوزات
    try {
      const ords = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
      setOrders(Array.isArray(ords) ? ords : []);
    } catch {
      setOrders([]);
    }
    try {
      const res = JSON.parse(localStorage.getItem(RESERVATIONS_KEY) || "[]");
      setReservations(Array.isArray(res) ? res : []);
    } catch {
      setReservations([]);
    }

    // 5. الاستشارات
    setConsultations(readConsultations());

    // 6. التقييمات
    try {
      const rts = JSON.parse(localStorage.getItem(RATINGS_KEY) || "[]");
      setRatings(Array.isArray(rts) ? rts : []);
    } catch {
      setRatings([]);
    }
  };

  useEffect(() => {
    if (isAuthorizedPhone && pinUnlocked) {
      refreshAllData();
      // تزامن لحظي: أي تسجيل دخول/طلب/حجز/استشارة/تقييم جديد ينعكس فورًا
      // في نفس التاب وأي تاب آخر (storage يعمل بين التابس، والأحداث داخل نفس الصفحة).
      const handleStorage = () => refreshAllData();
      const syncEvents = [
        "dawak:customer-updated",
        "dawak:customer-session",
        "dawak-session-change",
        "dawak:orders-updated",
        "dawak:reservations-updated",
        "dawak-consultations-change",
      ];
      syncEvents.forEach((name) => window.addEventListener(name, refreshAllData));
      window.addEventListener("storage", handleStorage);
      return () => {
        syncEvents.forEach((name) =>
          window.removeEventListener(name, refreshAllData),
        );
        window.removeEventListener("storage", handleStorage);
      };
    }
  }, [isAuthorizedPhone, pinUnlocked]);

  // ----------------------------------------------------
  // رسالة الترحيب المتحركة «Hi, Sir» — تنطلق من أسفل اليمين
  // وتستقر أعلى منتصف الشاشة ثم تتلاشى بعد 3.5 ثانية.
  // ----------------------------------------------------
  const [showWelcome, setShowWelcome] = useState(false);
  useEffect(() => {
    if (!isAuthorizedPhone || !pinUnlocked) return;
    setShowWelcome(true);
    const hideTimer = setTimeout(() => setShowWelcome(false), 3500);
    const removeTimer = setTimeout(() => setShowWelcome(false), 6000);
    return () => {
      clearTimeout(hideTimer);
      clearTimeout(removeTimer);
    };
  }, [isAuthorizedPhone, pinUnlocked]);

  // ----------------------------------------------------
  // إحصائيات سريعة للرأس
  // ----------------------------------------------------
  const allPharmaciesCount = pharmacies.length + registeredPharmacies.length;
  const newConsultationsCount = consultations.filter(
    (c) => c.status === "new",
  ).length;
  const totalOrdersCount = orders.length + reservations.length;

  // ----------------------------------------------------
  // أ) إدارة العملاء
  // ----------------------------------------------------
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customers;
    const q = customerSearch.trim().toLowerCase();
    return customers.filter(
      (c) =>
        (c.fullName || "").toLowerCase().includes(q) ||
        (c.phone || "").includes(q) ||
        (c.id || "").includes(q),
    );
  }, [customers, customerSearch]);

  const toggleCustomerBlock = (customerId) => {
    const updated = customers.map((c) => {
      if (c.id === customerId) {
        return { ...c, isBlocked: !c.isBlocked };
      }
      return c;
    });
    localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(updated));
    setCustomers(updated);
    toast("تم تحديث حالة حساب العميل ✅");
  };

  const deleteCustomer = (customerId) => {
    if (!window.confirm("هل أنت متأكد من حذف حساب هذا العميل نهائياً؟")) return;
    const updated = customers.filter((c) => c.id !== customerId);
    localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(updated));
    setCustomers(updated);
    toast("تم حذف العميل بنجاح 🗑️");
  };

  const handleSaveCustomer = (e) => {
    e.preventDefault();
    const form = e.target;
    const fullName = form.fullName.value.trim();
    const phone = form.phone.value.trim();
    const email = form.email.value.trim();

    if (!fullName || !phone) {
      toast("الاسم الكامل ورقم الهاتف مطلوبان", { tone: "error" });
      return;
    }

    if (customerModal.data) {
      // تعديل
      const updated = customers.map((c) =>
        c.id === customerModal.data.id ? { ...c, fullName, phone, email } : c,
      );
      localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(updated));
      setCustomers(updated);
      toast("تم تعديل بيانات العميل بنجاح ✅");
    } else {
      // إضافة جديد
      const newCust = {
        id: `cust-${Date.now().toString(36)}`,
        fullName,
        phone,
        email,
        createdAt: Date.now(),
        isBlocked: false,
      };
      const updated = [newCust, ...customers];
      localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(updated));
      setCustomers(updated);
      toast("تمت إضافة العميل بنجاح 🎉");
    }
    setCustomerModal({ open: false, data: null });
  };

  // ----------------------------------------------------
  // ب) إدارة الصيدليات
  // ----------------------------------------------------
  const combinedPharmacies = useMemo(() => {
    const reg = registeredPharmacies.map((p) => ({
      ...p,
      isUserRegistered: true,
    }));
    const def = pharmacies.map((p) => ({ ...p, isUserRegistered: false }));
    return [...reg, ...def];
  }, [pharmacies, registeredPharmacies]);

  const filteredPharmacies = useMemo(() => {
    if (!pharmacySearch.trim()) return combinedPharmacies;
    const q = pharmacySearch.trim().toLowerCase();
    return combinedPharmacies.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.governorate || "").toLowerCase().includes(q) ||
        (p.area || "").toLowerCase().includes(q) ||
        (p.phone || "").includes(q),
    );
  }, [combinedPharmacies, pharmacySearch]);

  const togglePharmacyStatus = (pharmacyId, isUserRegistered) => {
    if (isUserRegistered) {
      const updated = registeredPharmacies.map((p) =>
        p.id === pharmacyId ? { ...p, isActive: !p.isActive } : p,
      );
      localStorage.setItem(PHARMACY_REG_KEY, JSON.stringify(updated));
      setRegisteredPharmacies(updated);
    } else {
      const updated = pharmacies.map((p) =>
        p.id === pharmacyId ? { ...p, isActive: !p.isActive } : p,
      );
      setPharmacies(updated);
    }
    toast("تم تحديث حالة الصيدلية ✅");
  };

  const deletePharmacy = (pharmacyId, isUserRegistered) => {
    if (!window.confirm("هل أنت متأكد من حذف هذه الصيدلية؟")) return;
    if (isUserRegistered) {
      const updated = registeredPharmacies.filter((p) => p.id !== pharmacyId);
      localStorage.setItem(PHARMACY_REG_KEY, JSON.stringify(updated));
      setRegisteredPharmacies(updated);
    } else {
      const updated = pharmacies.filter((p) => p.id !== pharmacyId);
      setPharmacies(updated);
    }
    toast("تم حذف الصيدلية بنجاح 🗑️");
  };

  const handleSavePharmacy = (e) => {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    const ownerName = form.ownerName.value.trim();
    const phone = form.phone.value.trim();
    const governorate = form.governorate.value.trim();
    const area = form.area.value.trim();
    const address = form.address.value.trim();

    if (!name || !governorate || !area) {
      toast("الاسم والمحافظة والمنطقة مطلوبة", { tone: "error" });
      return;
    }

    if (pharmacyModal.data) {
      // تعديل
      if (pharmacyModal.data.isUserRegistered) {
        const updated = registeredPharmacies.map((p) =>
          p.id === pharmacyModal.data.id
            ? { ...p, name, ownerName, phone, governorate, area, address }
            : p,
        );
        localStorage.setItem(PHARMACY_REG_KEY, JSON.stringify(updated));
        setRegisteredPharmacies(updated);
      } else {
        const updated = pharmacies.map((p) =>
          p.id === pharmacyModal.data.id
            ? { ...p, name, ownerName, phone, governorate, area, address }
            : p,
        );
        setPharmacies(updated);
      }
      toast("تم تعديل بيانات الصيدلية بنجاح ✅");
    } else {
      // إضافة صيدلية جديدة
      const newPh = {
        id: Date.now(),
        name,
        ownerName,
        phone,
        governorate,
        area,
        address,
        isActive: true,
        isRegistered: true,
        rating: 5,
        registeredAt: Date.now(),
      };
      const updated = [newPh, ...registeredPharmacies];
      localStorage.setItem(PHARMACY_REG_KEY, JSON.stringify(updated));
      setRegisteredPharmacies(updated);
      toast("تمت إضافة الصيدلية وتفعيلها بنجاح 🎉");
    }
    setPharmacyModal({ open: false, data: null });
  };

  // ----------------------------------------------------
  // ج) إدارة الأدوية والمنتجات
  // ----------------------------------------------------
  const combinedProducts = useMemo(() => {
    return defaultDrugs.map((drug) => {
      const override = drugOverrides[drug.id] || {};
      return {
        ...drug,
        price: Number.isFinite(override.price) ? override.price : drug.price,
        isAvailable:
          typeof override.isAvailable === "boolean"
            ? override.isAvailable
            : true,
      };
    });
  }, [drugOverrides]);

  const categories = useMemo(() => {
    const set = new Set(defaultDrugs.map((d) => d.category).filter(Boolean));
    return Array.from(set);
  }, []);

  const filteredProducts = useMemo(() => {
    let list = combinedProducts;
    if (productCatFilter !== "all") {
      list = list.filter((p) => p.category === productCatFilter);
    }
    if (productSearch.trim()) {
      const q = productSearch.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.activeIngredient || "").toLowerCase().includes(q) ||
          (p.indication || "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [combinedProducts, productCatFilter, productSearch]);

  const toggleProductAvailability = (productId, currentAvail) => {
    const updated = {
      ...drugOverrides,
      [productId]: {
        ...(drugOverrides[productId] || {}),
        isAvailable: !currentAvail,
      },
    };
    localStorage.setItem(DRUG_OVERRIDES_KEY, JSON.stringify(updated));
    setDrugOverrides(updated);
    toast("تم تحديث حالة توفر المنتج ✅");
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    const price = Number(form.price.value) || 0;
    const strength = form.strength.value.trim();
    const activeIngredient = form.activeIngredient.value.trim();
    const category = form.category.value;
    const isAvailable = form.isAvailable.value === "true";

    if (!name || price <= 0) {
      toast("الاسم وسعر صالح مطلوبان", { tone: "error" });
      return;
    }

    if (productModal.data) {
      // تعديل
      const prodId = productModal.data.id;
      const updated = {
        ...drugOverrides,
        [prodId]: {
          ...(drugOverrides[prodId] || {}),
          name,
          price,
          strength,
          activeIngredient,
          category,
          isAvailable,
        },
      };
      localStorage.setItem(DRUG_OVERRIDES_KEY, JSON.stringify(updated));
      setDrugOverrides(updated);
      toast("تم تعديل بيانات الدواء بنجاح ✅");
    } else {
      // إضافة جديد كـ custom drug
      const newId = `custom-${Date.now()}`;
      const updated = {
        ...drugOverrides,
        [newId]: {
          name,
          price,
          strength,
          activeIngredient,
          category,
          isAvailable,
          quantity: 20,
        },
      };
      localStorage.setItem(DRUG_OVERRIDES_KEY, JSON.stringify(updated));
      setDrugOverrides(updated);
      toast("تمت إضافة الدواء بنجاح 🎉");
    }
    setProductModal({ open: false, data: null });
  };

  // ----------------------------------------------------
  // د) مراقبة الطلبات والحجوزات
  // ----------------------------------------------------
  const updateOrderStatus = (orderId, newStatus) => {
    const updated = orders.map((o) =>
      o.id === orderId ? { ...o, status: newStatus } : o,
    );
    localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
    setOrders(updated);
    toast(`تم تحديث حالة الطلب إلى "${newStatus}" ✅`);
  };

  const deleteOrder = (orderId) => {
    if (!window.confirm("هل أنت متأكد من حذف هذا الطلب؟")) return;
    const updated = orders.filter((o) => o.id !== orderId);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
    setOrders(updated);
    toast("تم حذف الطلب بنجاح 🗑️");
  };

  const updateReservationStatus = (resId, newStatus) => {
    const updated = reservations.map((r) =>
      r.id === resId ? { ...r, status: newStatus } : r,
    );
    localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(updated));
    setReservations(updated);
    toast("تم تحديث حالة الحجز ✅");
  };

  const deleteReservation = (resId) => {
    if (!window.confirm("هل أنت متأكد من حذف هذا الحجز؟")) return;
    const updated = reservations.filter((r) => r.id !== resId);
    localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(updated));
    setReservations(updated);
    toast("تم حذف الحجز بنجاح 🗑️");
  };

  // ----------------------------------------------------
  // هـ) إدارة الاستشارات الطبية
  // ----------------------------------------------------
  const handleReplyConsultation = (e) => {
    e.preventDefault();
    const replyText = consultationReplyModal.reply.trim();
    if (!replyText) {
      toast("اكتب نص الرد الطبي أولاً", { tone: "error" });
      return;
    }
    const consultId = consultationReplyModal.data.id;
    const updated = consultations.map((c) =>
      c.id === consultId ? { ...c, reply: replyText, status: "answered" } : c,
    );
    try {
      localStorage.setItem("pharmacy_consultations", JSON.stringify(updated));
      window.dispatchEvent(
        new CustomEvent("dawak-consultations-change", { detail: updated }),
      );
      setConsultations(updated);
      setConsultationReplyModal({ open: false, data: null, reply: "" });
      toast("تم إرسال رد الصيدلي وحفظه في حساب العميل بنجاح 🩺");
    } catch {
      toast("تعذر حفظ الرد", { tone: "error" });
    }
  };

  const handleDeleteConsultation = (id) => {
    if (!window.confirm("هل تريد حذف هذه الاستشارة؟")) return;
    const next = removeConsultation(id);
    setConsultations(next);
    toast("تم حذف الاستشارة 🗑️");
  };

  // ----------------------------------------------------
  // و) إدارة التقييمات
  // ----------------------------------------------------
  const handleDeleteRating = (ratingId) => {
    if (!window.confirm("هل تريد إزالة هذا التقييم؟")) return;
    const updated = ratings.filter((r) => r.id !== ratingId);
    localStorage.setItem(RATINGS_KEY, JSON.stringify(updated));
    setRatings(updated);
    toast("تم حذف التقييم بنجاح 🗑️");
  };

  // ====================================================
  // 1. فحص الصلاحية برقم هاتف المطور
  // ====================================================
  if (!isAuthorizedPhone) {
    return (
      <main className="adm-page" dir="rtl">
        <div className="adm-gate-card">
          <div className="adm-gate-icon adm-gate-icon--danger">
            <ShieldAlert size={36} />
          </div>
          <h1 className="adm-gate-title">غير مصرح لك بالوصول لهذه الصفحة</h1>
          <p className="adm-gate-desc">
            هذه المنطقة مخصصة حصرياً لمدير المنصة والمطور المعتمد برقم الهاتف
            المصرح. يرجى العودة للصفحة الرئيسية.
          </p>
          <button
            type="button"
            className="adm-btn adm-btn--primary"
            onClick={onGoHome}
          >
            <ArrowLeft size={16} />
            العودة للرئيسية
          </button>
        </div>
      </main>
    );
  }

  // ====================================================
  // 2. فحص كود المرور السري (Admin PIN)
  // ====================================================
  if (!pinUnlocked) {
    return (
      <main className="adm-page" dir="rtl">
        <div className="adm-gate-card">
          <div className="adm-gate-icon">
            <Lock size={36} />
          </div>
          <h1 className="adm-gate-title">تأكيد رمز المرور السري</h1>
          <p className="adm-gate-desc">
            مرحباً بالمطور ({SUPER_ADMIN_PHONE}). يرجى إدخال رمز المرور السري
            (PIN) للدخول إلى لوحة التحكم.
          </p>

          <form className="adm-gate-form" onSubmit={handlePinSubmit}>
            <input
              type="password"
              className="adm-gate-input"
              placeholder="••••"
              maxLength={8}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
            />

            {pinError && <p className="adm-gate-error">{pinError}</p>}

            <button type="submit" className="adm-btn adm-btn--primary">
              <Unlock size={16} />
              فتح لوحة التحكم
            </button>
            <button type="button" className="adm-btn" onClick={onGoHome}>
              العودة للموقع
            </button>
          </form>
        </div>
      </main>
    );
  }

  // ====================================================
  // 3. لوحة التحكم المفتوحة بالكامل (Dashboard)
  // ====================================================
  return (
    <main className="adm-page" dir="rtl">
      {/* رسالة الترحيب المتحركة — تنطلق من أسفل اليمين وتستقر أعلى المنتصف */}
      {showWelcome && (
        <div className="adm-welcome-toast" role="status" aria-live="polite">
          <span className="adm-welcome-wave" aria-hidden="true">👋</span>
          <span className="adm-welcome-text">Hi, Sir</span>
          <span className="adm-welcome-sub">أهلاً بك في لوحة تحكم مدير المنصة</span>
        </div>
      )}

      {/* الرأس الرئيسي */}
      <header className="adm-header">
        <div className="adm-header-info">
          <span className="adm-header-badge">
            <ShieldCheck size={26} />
          </span>
          <div>
            <h1 className="adm-header-title">لوحة تحكم مدير المنصة — DAWAK</h1>
            <p className="adm-header-sub">
              {PLATFORM_ADMIN_NAME} · صلاحية المطور المعتمد · متصل: {SUPER_ADMIN_PHONE}
            </p>
          </div>
        </div>

        <div className="adm-header-actions">
          <button
            type="button"
            className="adm-header-btn"
            onClick={() => setShowPinChange(true)}
            title="تغيير رمز المرور السري"
          >
            <KeyRound size={15} />
            تغيير الـ PIN
          </button>
          <button
            type="button"
            className="adm-header-btn"
            onClick={handleLockDashboard}
            title="قفل لوحة التحكم"
          >
            <Lock size={15} />
            قفل اللوحة
          </button>
          <button
            type="button"
            className="adm-header-btn adm-header-btn--light"
            onClick={onGoHome}
          >
            <ArrowLeft size={15} />
            العودة للموقع
          </button>
        </div>
      </header>

      {/* بطاقات الإحصائيات السريعة */}
      <div className="adm-stats">
        <div className="adm-stat-card">
          <div className="adm-stat-icon">
            <Users size={20} />
          </div>
          <div className="adm-stat-info">
            <span className="adm-stat-val">{customers.length}</span>
            <span className="adm-stat-lbl">العملاء</span>
          </div>
        </div>

        <div className="adm-stat-card">
          <div className="adm-stat-icon adm-stat-icon--amber">
            <Store size={20} />
          </div>
          <div className="adm-stat-info">
            <span className="adm-stat-val">{allPharmaciesCount}</span>
            <span className="adm-stat-lbl">الصيدليات</span>
          </div>
        </div>

        <div className="adm-stat-card">
          <div className="adm-stat-icon adm-stat-icon--blue">
            <Pill size={20} />
          </div>
          <div className="adm-stat-info">
            <span className="adm-stat-val">{combinedProducts.length}</span>
            <span className="adm-stat-lbl">المنتجات</span>
          </div>
        </div>

        <div className="adm-stat-card">
          <div className="adm-stat-icon adm-stat-icon--purple">
            <ClipboardList size={20} />
          </div>
          <div className="adm-stat-info">
            <span className="adm-stat-val">{totalOrdersCount}</span>
            <span className="adm-stat-lbl">الطلبات والحجوزات</span>
          </div>
        </div>

        <div className="adm-stat-card">
          <div className="adm-stat-icon adm-stat-icon--emerald">
            <MessageSquareText size={20} />
          </div>
          <div className="adm-stat-info">
            <span className="adm-stat-val">{newConsultationsCount}</span>
            <span className="adm-stat-lbl">استشارات جديدة</span>
          </div>
        </div>

        <div className="adm-stat-card">
          <div className="adm-stat-icon">
            <Star size={20} />
          </div>
          <div className="adm-stat-info">
            <span className="adm-stat-val">{ratings.length}</span>
            <span className="adm-stat-lbl">التقييمات</span>
          </div>
        </div>
      </div>

      {/* شريط التبويبات الرئيسي */}
      <div className="adm-tabs" role="tablist">
        <button
          type="button"
          className={`adm-tab${activeTab === "customers" ? " is-active" : ""}`}
          onClick={() => setActiveTab("customers")}
        >
          <Users size={16} />
          إدارة العملاء ({customers.length})
        </button>
        <button
          type="button"
          className={`adm-tab${activeTab === "pharmacies" ? " is-active" : ""}`}
          onClick={() => setActiveTab("pharmacies")}
        >
          <Store size={16} />
          إدارة الصيدليات ({allPharmaciesCount})
        </button>
        <button
          type="button"
          className={`adm-tab${activeTab === "products" ? " is-active" : ""}`}
          onClick={() => setActiveTab("products")}
        >
          <Pill size={16} />
          إدارة الأدوية والمنتجات ({combinedProducts.length})
        </button>
        <button
          type="button"
          className={`adm-tab${activeTab === "orders" ? " is-active" : ""}`}
          onClick={() => setActiveTab("orders")}
        >
          <ClipboardList size={16} />
          الطلبات والحجوزات ({totalOrdersCount})
        </button>
        <button
          type="button"
          className={`adm-tab${activeTab === "consultations" ? " is-active" : ""}`}
          onClick={() => setActiveTab("consultations")}
        >
          <MessageSquareText size={16} />
          الاستشارات الطبية ({consultations.length})
        </button>
        <button
          type="button"
          className={`adm-tab${activeTab === "reviews" ? " is-active" : ""}`}
          onClick={() => setActiveTab("reviews")}
        >
          <Star size={16} />
          إدارة التقييمات ({ratings.length})
        </button>
      </div>

      {/* ==================================================== */}
      {/* أ) قسم إدارة العملاء */}
      {/* ==================================================== */}
      {activeTab === "customers" && (
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div className="adm-panel-title-area">
              <h2>
                <Users size={18} /> سجل العملاء المسجلين
              </h2>
              <p>
                متابعة بيانات العملاء وتعديلها والتحكم في صلاحيات الدخول والحظر.
              </p>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn--primary"
              onClick={() => setCustomerModal({ open: true, data: null })}
            >
              <Plus size={15} />
              إضافة عميل يدوياً
            </button>
          </div>

          <div className="adm-toolbar">
            <div
              style={{
                position: "relative",
                flex: 1,
                display: "flex",
                alignItems: "center",
              }}
            >
              <input
                type="text"
                className="adm-search-input"
                placeholder="ابحث بالاسم، رقم الموبايل، أو المعرّف..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="adm-empty">
              <Users size={32} />
              <p>لا يوجد عملاء مطابقين للبحث حالياً.</p>
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>الاسم</th>
                    <th>رقم الموبايل</th>
                    <th>البريد</th>
                    <th>المعرّف</th>
                    <th>طلبات</th>
                    <th>حجوزات</th>
                    <th>استشارات</th>
                    <th>تقييمات</th>
                    <th>الحالة</th>
                    <th>تاريخ الانضمام</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((cust) => (
                    <tr key={cust.id}>
                      <td>
                        <strong>{cust.fullName || "—"}</strong>
                      </td>
                      <td dir="ltr">{cust.phone || "—"}</td>
                      <td dir="ltr">{cust.email || "—"}</td>
                      <td>
                        <code>{cust.id}</code>
                      </td>
                      {(() => {
                        const stats = getCustomerActivityStats(cust);
                        return (
                          <>
                            <td>
                              <span className="adm-activity-pill adm-activity-pill--orders">
                                {stats.orders}
                              </span>
                            </td>
                            <td>
                              <span className="adm-activity-pill adm-activity-pill--reservations">
                                {stats.reservations}
                              </span>
                            </td>
                            <td>
                              <span className="adm-activity-pill adm-activity-pill--consultations">
                                {stats.consultations}
                              </span>
                            </td>
                            <td>
                              <span className="adm-activity-pill adm-activity-pill--ratings">
                                {stats.ratings}
                              </span>
                            </td>
                          </>
                        );
                      })()}
                      <td>
                        <span
                          className={`adm-badge ${cust.isBlocked ? "adm-badge--red" : "adm-badge--green"}`}
                        >
                          {cust.isBlocked ? "موقوف" : "نشط"}
                        </span>
                      </td>
                      <td>
                        {cust.createdAt
                          ? new Date(cust.createdAt).toLocaleDateString("ar-EG")
                          : "—"}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="adm-btn adm-btn--sm"
                            onClick={() =>
                              setCustomerModal({ open: true, data: cust })
                            }
                            title="تعديل البيانات"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            className={`adm-btn adm-btn--sm ${cust.isBlocked ? "adm-btn--primary" : "adm-btn--danger"}`}
                            onClick={() => toggleCustomerBlock(cust.id)}
                            title={
                              cust.isBlocked ? "إلغاء الحظر" : "حظر الحساب"
                            }
                          >
                            {cust.isBlocked ? (
                              <CheckCircle2 size={13} />
                            ) : (
                              <XCircle size={13} />
                            )}
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn--sm adm-btn--danger"
                            onClick={() => deleteCustomer(cust.id)}
                            title="حذف الحساب"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* ب) قسم إدارة الصيدليات */}
      {/* ==================================================== */}
      {activeTab === "pharmacies" && (
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div className="adm-panel-title-area">
              <h2>
                <Store size={18} /> الصيدليات المسجلة وطلبات الانضمام
              </h2>
              <p>اعتماد وتفعيل الصيدليات الجديدة وإدارة الفروع على الخريطة.</p>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn--primary"
              onClick={() => setPharmacyModal({ open: true, data: null })}
            >
              <Plus size={15} />
              إضافة صيدلية مباشرة
            </button>
          </div>

          <div className="adm-toolbar">
            <input
              type="text"
              className="adm-search-input"
              placeholder="ابحث باسم الصيدلية، المحافظة، أو الحي..."
              value={pharmacySearch}
              onChange={(e) => setPharmacySearch(e.target.value)}
            />
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>اسم الصيدلية</th>
                  <th>المسؤول</th>
                  <th>الهاتف</th>
                  <th>الموقع</th>
                  <th>النوع</th>
                  <th>الحالة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredPharmacies.map((ph) => (
                  <tr key={`${ph.isUserRegistered ? "reg" : "def"}-${ph.id}`}>
                    <td>
                      <strong>{ph.name}</strong>
                    </td>
                    <td>{ph.ownerName || "—"}</td>
                    <td dir="ltr">{ph.phone || "—"}</td>
                    <td>
                      {ph.governorate} - {ph.area}
                    </td>
                    <td>
                      <span
                        className={`adm-badge ${ph.isUserRegistered ? "adm-badge--blue" : "adm-badge--muted"}`}
                      >
                        {ph.isUserRegistered ? "طلب انضمام" : "كتالوج عام"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`adm-badge ${ph.isActive !== false ? "adm-badge--green" : "adm-badge--red"}`}
                      >
                        {ph.isActive !== false ? "مفعّلة" : "موقوفة"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="adm-btn adm-btn--sm"
                          onClick={() =>
                            setPharmacyModal({ open: true, data: ph })
                          }
                          title="تعديل الصيدلية"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className={`adm-btn adm-btn--sm ${ph.isActive !== false ? "adm-btn--danger" : "adm-btn--primary"}`}
                          onClick={() =>
                            togglePharmacyStatus(ph.id, ph.isUserRegistered)
                          }
                          title={ph.isActive !== false ? "إيقاف" : "تفعيل"}
                        >
                          {ph.isActive !== false ? (
                            <XCircle size={13} />
                          ) : (
                            <CheckCircle2 size={13} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn--sm adm-btn--danger"
                          onClick={() =>
                            deletePharmacy(ph.id, ph.isUserRegistered)
                          }
                          title="حذف"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================================================== */}
      {/* ج) قسم إدارة الأدوية والمنتجات */}
      {/* ==================================================== */}
      {activeTab === "products" && (
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div className="adm-panel-title-area">
              <h2>
                <Pill size={18} /> كتالوج الأدوية والمنتجات الطبية
              </h2>
              <p>تعديل الأسعار وحالات التوفر وإضافة منتجات جديدة للمنصة.</p>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn--primary"
              onClick={() => setProductModal({ open: true, data: null })}
            >
              <Plus size={15} />
              إضافة دواء جديد
            </button>
          </div>

          <div className="adm-toolbar">
            <input
              type="text"
              className="adm-search-input"
              placeholder="ابحث باسم الدواء، المادة الفعالة، أو الاستخدام..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
            <select
              className="adm-select"
              value={productCatFilter}
              onChange={(e) => setProductCatFilter(e.target.value)}
            >
              <option value="all">كل التصنيفات</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>اسم الدواء</th>
                  <th>التركيز / الشكل</th>
                  <th>التصنيف</th>
                  <th>السعر</th>
                  <th>التوفر</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.slice(0, 40).map((prod) => (
                  <tr key={prod.id}>
                    <td>
                      <strong>{prod.name}</strong>
                      {prod.activeIngredient && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-secondary)",
                          }}
                        >
                          {prod.activeIngredient}
                        </div>
                      )}
                    </td>
                    <td>{prod.strength || prod.form || "—"}</td>
                    <td>{prod.category}</td>
                    <td>
                      <strong>{money(prod.price)}</strong>
                    </td>
                    <td>
                      <span
                        className={`adm-badge ${prod.isAvailable ? "adm-badge--green" : "adm-badge--amber"}`}
                      >
                        {prod.isAvailable ? "متوفر" : "غير متوفر"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="adm-btn adm-btn--sm"
                          onClick={() =>
                            setProductModal({ open: true, data: prod })
                          }
                          title="تعديل السعر والبيانات"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn--sm"
                          onClick={() =>
                            toggleProductAvailability(prod.id, prod.isAvailable)
                          }
                          title="تبديل التوفر"
                        >
                          {prod.isAvailable ? (
                            <XCircle size={13} />
                          ) : (
                            <CheckCircle2 size={13} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredProducts.length > 40 && (
            <p
              style={{
                margin: 0,
                fontSize: 11.5,
                color: "var(--text-secondary)",
                textAlign: "center",
              }}
            >
              معروض أول 40 منتجاً من إجمالي {filteredProducts.length}. استخدم
              البحث للتحديد.
            </p>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* د) قسم الطلبات والحجوزات */}
      {/* ==================================================== */}
      {activeTab === "orders" && (
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div className="adm-panel-title-area">
              <h2>
                <ClipboardList size={18} /> مراقبة الطلبات والحجوزات
              </h2>
              <p>
                استعراض ومتابعة حالات طلبات التوصيل والحجوزات وتحديث مراحلها.
              </p>
            </div>
            <button type="button" className="adm-btn" onClick={refreshAllData}>
              <RefreshCw size={14} />
              تحديث القوائم
            </button>
          </div>

          <h3 style={{ margin: "4px 0 0", fontSize: 15, fontWeight: 800 }}>
            طلبات التوصيل ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <div className="adm-empty">
              <ClipboardList size={28} />
              <p>لا توجد طلبات توصيل مسجلة حالياً.</p>
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>رقم الطلب</th>
                    <th>العميل</th>
                    <th>الهاتف</th>
                    <th>الصيدلية</th>
                    <th>العنوان</th>
                    <th>الأصناف</th>
                    <th>الإجمالي</th>
                    <th>الحالة</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((ord) => (
                    <tr key={ord.id}>
                      <td>
                        <strong dir="ltr">#{ord.id}</strong>
                      </td>
                      <td>{ord.customer?.name || "عميل دواك"}</td>
                      <td dir="ltr">{ord.customer?.phone || "—"}</td>
                      <td>
                        {ord.pharmacy?.name ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "3px 9px",
                              borderRadius: 999,
                              background: "rgba(16, 185, 129, 0.12)",
                              color: "#047857",
                              fontSize: 11.5,
                              fontWeight: 800,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {ord.pharmacy.name}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {ord.deliveryAddress || ord.customer?.address || "—"}
                      </td>
                      <td>{ord.items?.length || 0} صنف</td>
                      <td>
                        <strong>{money(ord.total)}</strong>
                      </td>
                      <td>
                        <select
                          className="adm-select"
                          style={{ padding: "4px 8px", fontSize: 11.5 }}
                          value={ord.status}
                          onChange={(e) =>
                            updateOrderStatus(ord.id, e.target.value)
                          }
                        >
                          <option value="pending">قيد المراجعة</option>
                          <option value="preparing">تم التجهيز</option>
                          <option value="out_for_delivery">خرج للتوصيل</option>
                          <option value="delivered">تم التوصيل</option>
                          <option value="cancelled">ملغي</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn adm-btn--sm adm-btn--danger"
                          onClick={() => deleteOrder(ord.id)}
                          title="حذف الطلب"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 style={{ margin: "16px 0 0", fontSize: 15, fontWeight: 800 }}>
            الحجوزات ({reservations.length})
          </h3>
          {reservations.length === 0 ? (
            <div className="adm-empty">
              <Clock size={28} />
              <p>لا توجد حجوزات أدوية مسجلة حالياً.</p>
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>رقم الحجز</th>
                    <th>اسم الدواء</th>
                    <th>الهاتف</th>
                    <th>النوع</th>
                    <th>السعر</th>
                    <th>الحالة</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((res) => (
                    <tr key={res.id}>
                      <td>
                        <strong dir="ltr">#{res.id}</strong>
                      </td>
                      <td>
                        <strong>{res.drugName}</strong>
                      </td>
                      <td dir="ltr">{res.phone || "—"}</td>
                      <td>
                        {res.type === "waitlist" ? "انتظار توفر" : "حجز دواء"}
                      </td>
                      <td>{money(res.price)}</td>
                      <td>
                        <select
                          className="adm-select"
                          style={{ padding: "4px 8px", fontSize: 11.5 }}
                          value={res.status}
                          onChange={(e) =>
                            updateReservationStatus(res.id, e.target.value)
                          }
                        >
                          <option value="pending">معلّق</option>
                          <option value="confirmed">مؤكد</option>
                          <option value="collected">تم الاستلام</option>
                          <option value="cancelled">ملغي</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn adm-btn--sm adm-btn--danger"
                          onClick={() => deleteReservation(res.id)}
                          title="حذف الحجز"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* هـ) قسم إدارة الاستشارات الطبية */}
      {/* ==================================================== */}
      {activeTab === "consultations" && (
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div className="adm-panel-title-area">
              <h2>
                <MessageSquareText size={18} /> سجل الاستشارات الطبية الواردة
              </h2>
              <p>كتابة رد الصيدلي المباشر ومتابعة أسئلة واستفسارات العملاء.</p>
            </div>
          </div>

          {consultations.length === 0 ? (
            <div className="adm-empty">
              <MessageSquareText size={32} />
              <p>لا توجد استشارات واردة بعد.</p>
            </div>
          ) : (
            <div className="adm-grid">
              {consultations.map((consult) => {
                const isAnswered = consult.status === "answered";
                return (
                  <div key={consult.id} className="adm-card">
                    <div className="adm-card-top">
                      <span
                        className={`adm-badge ${isAnswered ? "adm-badge--green" : "adm-badge--amber"}`}
                      >
                        {isAnswered ? "تم الرد" : "استشارة جديدة"}
                      </span>
                      <small
                        style={{ color: "var(--text-secondary)", fontSize: 11 }}
                      >
                        {new Date(consult.createdAt).toLocaleString("ar-EG")}
                      </small>
                    </div>

                    <h3 className="adm-card-title">
                      {consult.topic || consult.symptomLabel || "سؤال صحي عام"}
                    </h3>
                    <p className="adm-card-desc">
                      {consult.question || consult.symptoms}
                    </p>

                    <div
                      style={{
                        fontSize: 11.5,
                        color: "var(--text-secondary)",
                        display: "flex",
                        gap: 10,
                      }}
                    >
                      <span>👤 {consult.customerName || "عميل"}</span>
                      {consult.phone && (
                        <span dir="ltr">📞 {consult.phone}</span>
                      )}
                    </div>

                    {consult.reply && (
                      <div
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          background: "#e6f7ef",
                          fontSize: 12,
                          border: "1px solid #b7ebd5",
                        }}
                      >
                        <strong
                          style={{
                            color: "#0f8a63",
                            display: "block",
                            marginBottom: 2,
                          }}
                        >
                          رد الصيدلي المعتمد:
                        </strong>
                        <span style={{ color: "#123d38" }}>
                          {consult.reply}
                        </span>
                      </div>
                    )}

                    <div className="adm-card-actions">
                      <button
                        type="button"
                        className="adm-btn adm-btn--primary adm-btn--sm"
                        onClick={() =>
                          setConsultationReplyModal({
                            open: true,
                            data: consult,
                            reply: consult.reply || "",
                          })
                        }
                      >
                        <Send size={12} />
                        {consult.reply ? "تعديل الرد" : "كتابة الرد الطبي"}
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--danger adm-btn--sm"
                        onClick={() => handleDeleteConsultation(consult.id)}
                        title="حذف"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* و) قسم إدارة التقييمات */}
      {/* ==================================================== */}
      {activeTab === "reviews" && (
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div className="adm-panel-title-area">
              <h2>
                <Star size={18} /> آراء وتقييمات العملاء
              </h2>
              <p>مراجعة التقييمات المنشورة مع صلاحية حذف أي تقييم غير لائق.</p>
            </div>
          </div>

          {ratings.length === 0 ? (
            <div className="adm-empty">
              <Star size={32} />
              <p>لا توجد تقييمات منشورة حتى الآن.</p>
            </div>
          ) : (
            <div className="adm-grid">
              {ratings.map((rev) => (
                <div key={rev.id} className="adm-card">
                  <div className="adm-card-top">
                    <span
                      style={{
                        display: "flex",
                        gap: 3,
                        color: "#f59e0b",
                        fontSize: 12,
                      }}
                    >
                      {"★".repeat(rev.stars || 5)}
                    </span>
                    <small
                      style={{ color: "var(--text-secondary)", fontSize: 11 }}
                    >
                      {rev.createdAt
                        ? new Date(rev.createdAt).toLocaleDateString("ar-EG")
                        : ""}
                    </small>
                  </div>

                  <strong style={{ fontSize: 14 }}>
                    {rev.name || "عميل دواك"}
                  </strong>
                  <p className="adm-card-desc">"{rev.comment}"</p>

                  <div className="adm-card-actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn--danger adm-btn--sm"
                      onClick={() => handleDeleteRating(rev.id)}
                    >
                      <Trash2 size={13} />
                      حذف هذا التقييم
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ==================================================== */}
      {/* مودال تعديل/إضافة عميل */}
      {/* ==================================================== */}
      {customerModal.open && (
        <div
          className="adm-form-modal-backdrop"
          onClick={() => setCustomerModal({ open: false, data: null })}
        >
          <div className="adm-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>
                {customerModal.data ? "تعديل بيانات العميل" : "إضافة عميل جديد"}
              </h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setCustomerModal({ open: false, data: null })}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="adm-form-grid">
              <label className="full-width">
                الاسم الكامل
                <input
                  name="fullName"
                  required
                  defaultValue={customerModal.data?.fullName || ""}
                  placeholder="محمد أحمد"
                />
              </label>
              <label>
                رقم الموبايل
                <input
                  name="phone"
                  required
                  dir="ltr"
                  defaultValue={customerModal.data?.phone || ""}
                  placeholder="01012345678"
                />
              </label>
              <label>
                البريد الإلكتروني
                <input
                  name="email"
                  type="email"
                  dir="ltr"
                  defaultValue={customerModal.data?.email || ""}
                  placeholder="user@example.com"
                />
              </label>
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <button type="submit" className="adm-btn adm-btn--primary">
                  حفظ البيانات
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() => setCustomerModal({ open: false, data: null })}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* مودال تعديل/إضافة صيدلية */}
      {/* ==================================================== */}
      {pharmacyModal.open && (
        <div
          className="adm-form-modal-backdrop"
          onClick={() => setPharmacyModal({ open: false, data: null })}
        >
          <div className="adm-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>
                {pharmacyModal.data
                  ? "تعديل بيانات الصيدلية"
                  : "إضافة صيدلية جديدة"}
              </h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setPharmacyModal({ open: false, data: null })}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSavePharmacy} className="adm-form-grid">
              <label className="full-width">
                اسم الصيدلية
                <input
                  name="name"
                  required
                  defaultValue={pharmacyModal.data?.name || ""}
                  placeholder="صيدلية الأمل"
                />
              </label>
              <label>
                اسم الصيدلي / المالك
                <input
                  name="ownerName"
                  defaultValue={pharmacyModal.data?.ownerName || ""}
                  placeholder="د. أحمد محمود"
                />
              </label>
              <label>
                رقم هاتف التواصل
                <input
                  name="phone"
                  dir="ltr"
                  defaultValue={pharmacyModal.data?.phone || ""}
                  placeholder="01012345678"
                />
              </label>
              <label>
                المحافظة
                <input
                  name="governorate"
                  required
                  defaultValue={pharmacyModal.data?.governorate || "القاهرة"}
                />
              </label>
              <label>
                المنطقة / الحي
                <input
                  name="area"
                  required
                  defaultValue={pharmacyModal.data?.area || "مدينة نصر"}
                />
              </label>
              <label className="full-width">
                العنوان التفصيلي
                <input
                  name="address"
                  defaultValue={pharmacyModal.data?.address || ""}
                  placeholder="شارع عباس العقاد، بجوار البنك"
                />
              </label>
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <button type="submit" className="adm-btn adm-btn--primary">
                  حفظ الصيدلية
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() => setPharmacyModal({ open: false, data: null })}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* مودال تعديل/إضافة دواء */}
      {/* ==================================================== */}
      {productModal.open && (
        <div
          className="adm-form-modal-backdrop"
          onClick={() => setProductModal({ open: false, data: null })}
        >
          <div className="adm-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>
                {productModal.data ? "تعديل بيانات الدواء" : "إضافة دواء جديد"}
              </h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setProductModal({ open: false, data: null })}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="adm-form-grid">
              <label className="full-width">
                اسم الدواء / المنتج
                <input
                  name="name"
                  required
                  defaultValue={productModal.data?.name || ""}
                  placeholder="بانادول إكسترا 500 ملجم"
                />
              </label>
              <label>
                السعر (ج.م)
                <input
                  name="price"
                  type="number"
                  step="0.5"
                  required
                  defaultValue={productModal.data?.price || 45}
                />
              </label>
              <label>
                التركيز / الشكل
                <input
                  name="strength"
                  defaultValue={
                    productModal.data?.strength || productModal.data?.form || ""
                  }
                  placeholder="500 ملجم · أقراص"
                />
              </label>
              <label>
                المادة الفعالة
                <input
                  name="activeIngredient"
                  defaultValue={productModal.data?.activeIngredient || ""}
                  placeholder="باراسيتامول"
                />
              </label>
              <label>
                التصنيف
                <select
                  name="category"
                  defaultValue={
                    productModal.data?.category ||
                    categories[0] ||
                    "مسكنات وأدوية البرد"
                  }
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="أدوية أخرى">أدوية أخرى</option>
                </select>
              </label>
              <label className="full-width">
                حالة التوفر
                <select
                  name="isAvailable"
                  defaultValue={String(
                    productModal.data?.isAvailable !== false,
                  )}
                >
                  <option value="true">متوفر في الصيدليات</option>
                  <option value="false">غير متوفر حالياً</option>
                </select>
              </label>
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <button type="submit" className="adm-btn adm-btn--primary">
                  حفظ الدواء
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() => setProductModal({ open: false, data: null })}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* مودال الرد على استشارة طبية */}
      {/* ==================================================== */}
      {consultationReplyModal.open && (
        <div
          className="adm-form-modal-backdrop"
          onClick={() =>
            setConsultationReplyModal({ open: false, data: null, reply: "" })
          }
        >
          <div className="adm-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>
                الرد على استشارة العميل:{" "}
                {consultationReplyModal.data?.customerName || "عميل"}
              </h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() =>
                  setConsultationReplyModal({
                    open: false,
                    data: null,
                    reply: "",
                  })
                }
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleReplyConsultation} className="adm-form-grid">
              <div
                className="full-width"
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: "rgba(13, 148, 136, 0.08)",
                  fontSize: 12.5,
                }}
              >
                <strong
                  style={{
                    color: "#0d9488",
                    display: "block",
                    marginBottom: 4,
                  }}
                >
                  سؤال العميل ({consultationReplyModal.data?.topic}):
                </strong>
                <p style={{ margin: 0, color: "var(--text-primary)" }}>
                  {consultationReplyModal.data?.question ||
                    consultationReplyModal.data?.symptoms}
                </p>
              </div>

              <label className="full-width">
                نص رد الصيدلي المعتمد (سيظهر فوراً للعميل في حسابه):
                <textarea
                  rows={5}
                  required
                  placeholder="اكتب التوجيه الصيدلي أو الجرعة الموصى بها أو البديل المتاح..."
                  value={consultationReplyModal.reply}
                  onChange={(e) =>
                    setConsultationReplyModal((prev) => ({
                      ...prev,
                      reply: e.target.value,
                    }))
                  }
                />
              </label>

              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <button type="submit" className="adm-btn adm-btn--primary">
                  <Send size={14} />
                  إرسال الرد وتحديث الحالة
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() =>
                    setConsultationReplyModal({
                      open: false,
                      data: null,
                      reply: "",
                    })
                  }
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* مودال تغيير رمز الـ PIN للأدمن */}
      {/* ==================================================== */}
      {showPinChange && (
        <div
          className="adm-form-modal-backdrop"
          onClick={() => setShowPinChange(false)}
        >
          <div
            className="adm-form-modal"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-modal-head">
              <h3>تغيير رمز المرور السري (Admin PIN)</h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setShowPinChange(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleChangePin} className="adm-form-grid">
              <label className="full-width">
                رمز المرور الجديد (4 أرقام أو أكثر)
                <input
                  type="password"
                  required
                  maxLength={8}
                  placeholder="••••"
                  autoFocus
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                />
              </label>
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  marginTop: 8,
                }}
              >
                <button type="submit" className="adm-btn adm-btn--primary">
                  حفظ الرمز
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() => setShowPinChange(false)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
