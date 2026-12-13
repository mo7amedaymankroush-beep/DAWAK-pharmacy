import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock3,
  ClipboardList,
  Eye,
  FileText,
  Gift,
  Home,
  LocateFixed,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Save,
  ShoppingBag,
  Star,
  Stethoscope,
  Trash2,
  Upload,
  UserRound,
  X,
  ListPlus,
} from "lucide-react";
import {
  addAddress,
  displayNameOf,
  formatAddress,
  getAddresses,
  removeAddress,
  setDefaultAddress,
  updateProfile,
  shortName,
} from "../api/customerApi";
import { getMyBookings } from "../api/bookingsApi";
import { cancelReservation, linkGuestReservations } from "../api/mockApi";
import {
  addConsultationMessage,
  buildConsultationThread,
  getCustomerConsultations,
  subscribeConsultations,
  updateConsultation,
  consultationStatuses,
} from "../api/consultationsApi";
import {
  deleteSavedPrescription,
  getSavedPrescriptions,
  prescriptionCartItems,
  saveUploadedPrescription,
  subscribePrescriptions,
} from "../api/prescriptionsApi";
import { formatPhone, normalizePhone } from "../api/sessionApi";
import { pharmacies } from "../data/pharmacies";
import { distanceBetween } from "../utils/locationUtils";
import { useToast } from "../components/ToastProvider";
import LocationSelector from "../components/LocationSelector";
import {
  ORDER_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  orderStatusTone,
  reservationStatusTone,
} from "../utils/statusLabels";
import { calculateLoyaltyProgress } from "../utils/loyaltyProgram";
import { readMyStockAlerts, subscribeStockAlerts } from "../utils/stockAlerts";
import "./CustomerProfilePage.css";

const currency = (amount) =>
  `${Number(amount || 0).toLocaleString("ar-EG")} ج.م`;

const formatDate = (timestamp) =>
  timestamp
    ? new Date(timestamp).toLocaleString("ar-EG", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "غير متاح";

const MONTHLY_DISCOUNT = 0.05;

const TABS = [
  { key: "personal", label: "البيانات الشخصية", labelEn: "Personal Info", icon: UserRound },
  { key: "prescriptions", label: "الروشتات المحفوظة", labelEn: "Saved Prescriptions", icon: FileText },
  { key: "orders", label: "طلباتي وحجوزاتي", labelEn: "My Orders & Reservations", icon: ClipboardList },
  { key: "consultations", label: "استشاراتي", labelEn: "My Consultations", icon: MessageSquareText },
];

function monthlyRoleLabel(rx) {
  const names = rx.items?.map((item) => item.name).filter(Boolean) || [];
  return names.length ? names.join("، ") : "روشتة شهرية مجدولة";
}

export default function CustomerProfilePage({
  customer,
  initialTab = "personal",
  onBack,
  onLogout,
  onRequireLogin,
  onAddToCart,
  onGoCart,
  onGoOrders,
  onGoConsultation,
  onOpenMonthlyRx,
  onGoStockAlerts,
  onRefreshCustomer,
  lang = "ar",
}) {
  const isEnglish = lang === "en";
  const toast = useToast();
  const [tab, setTab] = useState(initialTab);
  const [localCustomer, setLocalCustomer] = useState(customer);
  const [records, setRecords] = useState({ orders: [], reservations: [] });
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [prescriptions, setPrescriptions] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [stockAlertCount, setStockAlertCount] = useState(() => readMyStockAlerts().length);
  const [preview, setPreview] = useState(null);
  const [viewingRx, setViewingRx] = useState(null);
  const [openConsultId, setOpenConsultId] = useState(null);
  const [consultInput, setConsultInput] = useState("");
  const [consultSending, setConsultSending] = useState(false);
  const threadEndRef = useRef(null);

  // نموذج البيانات الشخصية
  const [profileForm, setProfileForm] = useState({
    fullName: customer?.fullName || "",
    phone: customer?.phone || "",
    email: customer?.email || "",
  });
  const [profileError, setProfileError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // نموذج إضافة عنوان
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState({
    label: "",
    details: "",
    governorate: "",
    city: "",
    area: "",
    latitude: null,
    longitude: null,
    mode: "manual",
    isDefault: false,
  });
  const [addressError, setAddressError] = useState("");
  const [locating, setLocating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef(null);

  const customerId = localCustomer?.id || customer?.id || "";

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setLocalCustomer(customer);
    setProfileForm({
      fullName: customer?.fullName || "",
      phone: customer?.phone || "",
      email: customer?.email || "",
    });
  }, [customer]);

  // سجلات الطلبات والحجوزات المرتبطة بالحساب
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (!customerId) return;
        const data = await getMyBookings(localCustomer?.phone || "");
        if (active) setRecords(data);
      } catch {
        if (active) setRecords({ orders: [], reservations: [] });
      } finally {
        if (active) setLoadingRecords(false);
      }
    };
    load();
    const handler = () => load();
    window.addEventListener("dawak:orders-updated", handler);
    window.addEventListener("dawak:reservations-updated", handler);
    const handleStorage = (event) => {
      if (["dawak-orders", "dawak-reservations"].includes(event.key)) load();
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener("dawak:orders-updated", handler);
      window.removeEventListener("dawak:reservations-updated", handler);
      window.removeEventListener("storage", handleStorage);
    };
  }, [customerId, localCustomer?.phone]);

  useEffect(() => {
    const refreshStockAlertCount = () => setStockAlertCount(readMyStockAlerts().length);
    refreshStockAlertCount();
    return subscribeStockAlerts(refreshStockAlertCount);
  }, [customerId]);

  // الروشتات والعناوين والاستشارات
  const refreshPrescriptions = () =>
    setPrescriptions(getSavedPrescriptions(customerId));
  const refreshAddresses = () => setAddresses(getAddresses(customerId));
  const refreshConsultations = () => {
    if (!customerId && !localCustomer?.phone) {
      setConsultations([]);
      return;
    }
    setConsultations(
      getCustomerConsultations({
        customerId,
        phone: localCustomer?.phone || customer?.phone || "",
      }),
    );
  };

  useEffect(() => {
    refreshPrescriptions();
    refreshAddresses();
    refreshConsultations();
    const unsubscribeRx = subscribePrescriptions(() => refreshPrescriptions());
    const unsubscribeConsult = subscribeConsultations(() => refreshConsultations());
    return () => {
      unsubscribeRx?.();
      unsubscribeConsult?.();
    };
  }, [customerId, localCustomer?.phone, customer?.phone]);

  useEffect(() => {
    const closeEscape = (event) => {
      if (event.key === "Escape") {
        setOpenConsultId(null);
        setPreview(null);
      }
    };
    window.addEventListener("keydown", closeEscape);
    return () => window.removeEventListener("keydown", closeEscape);
  }, []);

  const orders = records.orders || [];
  const reservations = records.reservations || [];
  const loyalty = useMemo(() => calculateLoyaltyProgress(orders), [orders]);
  const activeOrders = orders.filter(
    (order) =>
      !["delivered", "cancelled", "unavailable", "rejected"].includes(
        order.status,
      ),
  );

  const stats = useMemo(
    () => [
      {
        key: "prescriptions",
        label: isEnglish ? "Saved Prescriptions" : "روشتات محفوظة",
        value: prescriptions.length,
        icon: FileText,
      },
      {
        key: "orders",
        label: isEnglish ? "Orders & Reservations" : "طلبات وحجوزات",
        value: orders.length + reservations.length,
        icon: ClipboardList,
      },
      {
        key: "consultations",
        label: isEnglish ? "My Consultations" : "استشاراتي",
        value: consultations.length,
        icon: MessageSquareText,
      },
    ],
    [
      prescriptions.length,
      orders.length,
      reservations.length,
      consultations.length,
    ],
  );

  if (!customerId) {
    return (
      <main className="profile-page">
        <section className="profile-locked">
          <UserRound size={34} />
          <h1>{isEnglish ? "Sign in to view your profile" : "سجّل دخولك لعرض صفحتك"}</h1>
          <p>{isEnglish ? "The customer page shows your details, prescriptions, orders and saved addresses." : "صفحة العميل تعرض بياناتك وروشتاتك وطلباتك وعناوينك المحفوظة."}</p>
          <button
            type="button"
            className="profile-btn profile-btn--primary"
            onClick={onRequireLogin}
          >
            {isEnglish ? "Sign In / Create Account" : "تسجيل الدخول / إنشاء حساب"}
          </button>
        </section>
      </main>
    );
  }

  const displayName = displayNameOf(localCustomer);

  // ------------------------------------------------ البيانات الشخصية
  function saveProfile(event) {
    event.preventDefault();
    setProfileError("");
    setSavingProfile(true);
    try {
      const previousPhone = localCustomer?.phone || "";
      const updated = updateProfile(customerId, profileForm);
      setLocalCustomer(updated);
      // ربط الحجوزات القديمة لو اتغيّر الرقم وتم إدخال رقم جديد
      if (
        updated.phone &&
        normalizePhone(updated.phone) !== normalizePhone(previousPhone)
      ) {
        linkGuestReservations(updated.phone);
      }
      onRefreshCustomer?.();
      toast("تم تحديث بيانات حسابك بنجاح ✅");
    } catch (error) {
      setProfileError(error.message || "تعذر حفظ البيانات.");
    } finally {
      setSavingProfile(false);
    }
  }

  // ------------------------------------------------ الروشتات
  async function handleUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      await saveUploadedPrescription(file, { scope: customerId });
      refreshPrescriptions();
      toast("تم حفظ الروشتة في حسابك بنجاح 📄");
      setTab("prescriptions");
    } catch (error) {
      toast(error.message || "تعذر حفظ الروشتة.");
    } finally {
      setUploading(false);
    }
  }

  function reorderPrescription(rx) {
    if (rx.kind === "uploaded") {
      toast("تم إرسالها للصيدلي للمراجعة — سيتواصل معك عبر واتساب");
      return;
    }
    const items = prescriptionCartItems(rx);
    if (!items.length) {
      toast("هذه الروشتة لا تحتوي على أدوية لإضافتها.");
      return;
    }
    items.forEach((item) => onAddToCart?.(item));
    toast(`تمت إضافة ${items.length} دواء من الروشتة إلى العربة 🛒`);
    onGoCart?.();
  }

  function handleAddSingleItem(item) {
    if (!item) return;
    onAddToCart?.({
      id: item.id,
      name: item.name,
      price: Number(item.price) || 0,
      quantity: 1,
    });
    toast(`تمت إضافة "${item.name}" إلى السلة 🛒`);
  }

  // ------------------------------------------------ محادثات الاستشارات
  const openConsult = consultations.find(
    (item) => String(item.id) === String(openConsultId),
  );
  const openThread = useMemo(
    () => (openConsult ? buildConsultationThread(openConsult) : []),
    [openConsult],
  );

  // تمرير سجل المحادثة لآخر رسالة عند فتح النافذة أو وصول رد جديد
  useEffect(() => {
    if (openConsultId && threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [openConsultId, openThread.length]);

  function closeConsultModal() {
    setOpenConsultId(null);
    setConsultInput("");
  }

  function sendConsultMessage(event) {
    event.preventDefault();
    const text = consultInput.trim();
    if (!text || !openConsult || consultSending) return;
    setConsultSending(true);

    // حفظ رسالة العميل داخل نفس الاستشارة في التخزين المحلي
    addConsultationMessage(openConsult.id, { role: "customer", text });
    setConsultInput("");

    // رد مؤقت محاكى من الصيدلي/المساعد الذكي
    // TODO: Connect to backend consultation reply API
    setTimeout(() => {
      try {
        addConsultationMessage(openConsult.id, {
          role: "pharmacist",
          text:
            "شكرًا لمتابعتك 🙏 تم إرسال استفسارك للصيدلي المختص بخصوص «" +
            (openConsult.topic || openConsult.symptomLabel || "استشارتك") +
            "»، وسيتواصل معك بالرد قريبًا. إذا كانت الأعراض شديدة أو تسوء فننصح بزيارة أقرب صيدلية أو طبيب فورًا.",
        });
        updateConsultation(openConsult.id, { status: "answered" });
      } finally {
        setConsultSending(false);
      }
    }, 1000);
  }

  function handleDeletePrescription(rx) {
    deleteSavedPrescription(rx, customerId);
    refreshPrescriptions();
    toast("تم حذف الروشتة من حسابك");
  }

  // ------------------------------------------------ العناوين
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setAddressError("خدمة تحديد الموقع غير متاحة في هذا المتصفح.");
      return;
    }
    setLocating(true);
    setAddressError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const candidates = pharmacies
          .filter((item) => item.isActive)
          .map((pharmacy) => ({
            ...pharmacy,
            distanceMeters: distanceBetween(
              coords.latitude,
              coords.longitude,
              pharmacy.latitude,
              pharmacy.longitude,
            ),
          }))
          .filter((pharmacy) => Number.isFinite(pharmacy.distanceMeters))
          .sort(
            (first, second) => first.distanceMeters - second.distanceMeters,
          );
        const nearest = candidates[0];
        setAddressForm((current) => ({
          ...current,
          latitude: coords.latitude,
          longitude: coords.longitude,
          mode: "gps",
          governorate: nearest?.governorate || current.governorate,
          city: nearest?.city || current.city,
          area: nearest?.area || current.area,
          details: current.details || nearest?.address || "",
          label: current.label || "موقعي الحالي",
        }));
        setLocating(false);
        toast("تم تحديد موقعك الحالي 📍 أكمل تفاصيل العنوان ثم احفظ");
      },
      () => {
        setAddressError(
          "لم نتمكن من الوصول للموقع. اكتب العنوان يدويًا أو اختر المحافظة والمنطقة.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function saveAddress(event) {
    event.preventDefault();
    setAddressError("");
    try {
      const next = addAddress(customerId, addressForm);
      setAddresses(next);
      setShowAddressForm(false);
      setAddressForm({
        label: "",
        details: "",
        governorate: "",
        city: "",
        area: "",
        latitude: null,
        longitude: null,
        mode: "manual",
        isDefault: false,
      });
      onRefreshCustomer?.();
      toast("تم حفظ العنوان في حسابك ✅");
    } catch (error) {
      setAddressError(error.message || "تعذر حفظ العنوان.");
    }
  }

  function makeDefault(addressId) {
    setAddresses(setDefaultAddress(customerId, addressId));
    onRefreshCustomer?.();
    toast("تم تعيين العنوان الافتراضي");
  }

  function deleteAddress(addressId) {
    setAddresses(removeAddress(customerId, addressId));
    onRefreshCustomer?.();
    toast("تم حذف العنوان");
  }

  async function handleCancelReservation(id) {
    try {
      await cancelReservation(id);
      setRecords((current) => ({
        ...current,
        reservations: current.reservations.map((item) =>
          item.id === id ? { ...item, status: "cancelled" } : item,
        ),
      }));
      toast("تم إلغاء الحجز");
    } catch {
      toast("تعذر إلغاء الحجز، حاول مرة أخرى.");
    }
  }

  return (
    <main className="profile-page" dir={isEnglish ? "ltr" : "rtl"}>
      {/* رأس الصفحة */}
      <header className="profile-hero">
        <div className="profile-identity">
          <span className="profile-avatar" aria-hidden="true">
            {displayName.trim().charAt(0) || "د"}
          </span>
          <div>
            <h1>{isEnglish ? "Welcome, " : "مرحباً، "}{shortName(displayName) || displayName}</h1>
            <p>
              {localCustomer?.phone ? (
                <span dir="ltr">{formatPhone(localCustomer.phone)}</span>
              ) : null}
              {localCustomer?.phone && localCustomer?.email ? " · " : ""}
              {localCustomer?.email || ""}
            </p>
          </div>
          <button
            type="button"
            className="profile-notification-button"
            onClick={onGoStockAlerts}
            aria-label={isEnglish ? `View ${stockAlertCount} stock alerts` : `عرض ${stockAlertCount} إشعار توفر`}
            title={isEnglish ? "Stock alerts" : "إشعارات التوفر"}
          >
            <Bell size={20} aria-hidden="true" />
            <span className="profile-notification-badge">{stockAlertCount}</span>
          </button>
        </div>

        <div className="profile-hero-actions">
          <button type="button" className="profile-ghost-btn" onClick={onBack}>
            {isEnglish ? "Continue Shopping" : "متابعة التسوق"}
            <ArrowLeft size={15} />
          </button>
          <button
            type="button"
            className="profile-logout-btn"
            onClick={onLogout}
          >
            {isEnglish ? "Log Out" : "تسجيل الخروج"}
          </button>
        </div>
      </header>

      <div className="profile-tabs" role="tablist" aria-label="أقسام الحساب">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`profile-tab${tab === item.key ? " is-active" : ""}`}
              onClick={() => setTab(item.key)}
            >
              <Icon size={16} />
              {isEnglish ? item.labelEn : item.label}
              {stats.find((stat) => stat.key === item.key) && (
                <span className="profile-tab-badge" aria-hidden="true">
                  {stats.find((stat) => stat.key === item.key).value}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ---------------- البيانات الشخصية ---------------- */}
      {tab === "personal" && (
        <>
          {/* بطاقة برنامج ولاء دواك */}
          <section
            className={`profile-loyalty-card${loyalty.isRewardUnlocked ? " is-unlocked" : ""}`}
            aria-label="برنامج ولاء دواك"
          >
            <div className="profile-loyalty-top">
              <div className="profile-loyalty-title-wrap">
                <span className="profile-loyalty-icon" aria-hidden="true">
                  <Gift size={20} />
                </span>
                <div>
                  <h2>{isEnglish ? "DAWAK Loyalty Program 🎁" : "برنامج ولاء دواك 🎁"}</h2>
                  <p>
                    {loyalty.isRewardUnlocked
                      ? (isEnglish
                          ? `Congratulations! You completed ${loyalty.target} orders and earned a ${loyalty.discountPercent}% discount on your next cart order.`
                          : `مبروك! أكملت ${loyalty.target} طلبات واستحققت خصم ${loyalty.discountPercent}% على طلبك القادم من العربة.`)
                      : (isEnglish
                          ? `Order 10 times and get ${loyalty.discountPercent}% off — ${loyalty.remainingOrders} orders remaining`
                          : `اطلب ${loyalty.target} مرات واحصل على خصم ${loyalty.discountPercent}% — متبقي ${loyalty.remainingOrders} ${loyalty.remainingOrders === 1 ? "طلب" : loyalty.remainingOrders === 2 ? "طلبان" : loyalty.remainingOrders <= 10 ? "طلبات" : "طلب"}`)}
                  </p>
                </div>
              </div>
              <div className="profile-loyalty-badge">
                <strong dir="ltr">
                  {loyalty.progressOrders} / {loyalty.target}
                </strong>
                <span>
                  {loyalty.isRewardUnlocked
                    ? (isEnglish ? `${loyalty.discountPercent}% discount ready` : `خصم ${loyalty.discountPercent}% جاهز`)
                    : (isEnglish ? "Orders" : "طلبات")}
                </span>
              </div>
            </div>

            <div
              className="profile-loyalty-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={loyalty.target}
              aria-valuenow={loyalty.progressOrders}
              aria-label="شريط التقدم في برنامج ولاء دواك"
            >
              <div
                className="profile-loyalty-fill"
                style={{ width: `${loyalty.progressPercent}%` }}
              />
            </div>

            <div className="profile-loyalty-scale">
              <span>0</span>
              <span>{isEnglish ? "5 orders" : "5 طلبات"}</span>
              <span>
                {isEnglish ? `${loyalty.target} orders · ${loyalty.discountPercent}% off` : `${loyalty.target} طلبات · خصم ${loyalty.discountPercent}%`}
              </span>
            </div>

            {loyalty.isRewardUnlocked && onGoCart && (
              <div className="profile-loyalty-cta">
                <button
                  type="button"
                  className="profile-btn profile-btn--primary"
                  onClick={onGoCart}
                >
                  <ShoppingBag size={15} />
                  {isEnglish ? `Use your ${loyalty.discountPercent}% discount now in the cart` : `استخدم خصم ${loyalty.discountPercent}% الآن في العربة`}
                </button>
              </div>
            )}
          </section>

          <section className="profile-panel" role="tabpanel">
          <div className="profile-panel-head">
            <h2>
              <UserRound size={18} /> {isEnglish ? "Personal Information" : "البيانات الشخصية"}
            </h2>
            <p>{isEnglish ? "Update your name and contact details linked to your account." : "حدّث اسمك وبيانات التواصل المرتبطة بحسابك."}</p>
          </div>

          <form className="profile-form" onSubmit={saveProfile} noValidate>
            <label>
              {isEnglish ? "Full Name" : "الاسم الكامل"}
              <input
                type="text"
                value={profileForm.fullName}
                maxLength={80}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    fullName: event.target.value,
                  }))
                }
                placeholder={isEnglish ? "Full Name" : "الاسم الكامل"}
              />
            </label>
            <label>
              {isEnglish ? "Mobile Number" : "رقم الموبايل"}
              <input
                type="tel"
                dir="ltr"
                value={profileForm.phone}
                maxLength={16}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                placeholder="01012345678"
              />
            </label>
            <label>
              {isEnglish ? "Email Address" : "البريد الإلكتروني"}
              <input
                type="email"
                dir="ltr"
                value={profileForm.email}
                maxLength={80}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                placeholder="name@example.com"
              />
            </label>

            {profileError && (
              <p className="profile-error" role="alert">
                {profileError}
              </p>
            )}

            <div className="profile-form-actions">
              <button
                type="submit"
                className="profile-btn profile-btn--primary"
                disabled={savingProfile}
              >
                <Save size={15} />
                {savingProfile ? (isEnglish ? "Saving..." : "جارٍ الحفظ...") : (isEnglish ? "Save Changes" : "حفظ التعديلات")}
              </button>
              <button
                type="button"
                className="profile-btn"
                onClick={() => {
                  setProfileForm({
                    fullName: localCustomer?.fullName || "",
                    phone: localCustomer?.phone || "",
                    email: localCustomer?.email || "",
                  });
                  setProfileError("");
                }}
              >
                <Pencil size={15} />
                {isEnglish ? "Reset" : "تراجع"}
              </button>
            </div>
          </form>

          <div className="profile-account-facts">
            <div>
              <span>{isEnglish ? "Account ID" : "معرّف الحساب"}</span>
              <strong dir="ltr">{customerId}</strong>
            </div>
            <div>
              <span>{isEnglish ? "Join Date" : "تاريخ الانضمام"}</span>
              <strong>
                {localCustomer?.createdAt
                  ? new Date(localCustomer.createdAt).toLocaleDateString(
                      isEnglish ? "en-GB" : "ar-EG",
                    )
                  : "—"}
              </strong>
            </div>
            <div>
              <span>{isEnglish ? "Default Address" : "العنوان الافتراضي"}</span>
              <strong>
                {formatAddress(addresses.find((item) => item.isDefault)) ||
                  (isEnglish ? "Not set yet" : "لم يُحدد بعد")}
              </strong>
            </div>
          </div>

          {/* قسم العناوين والمواقع المحفوظة مدمجاً أسفل البيانات الشخصية */}
          <div className="profile-embedded-section">
            <div className="profile-embedded-head">
              <div>
                <h3 className="profile-embedded-title">
                  <MapPin size={18} /> {isEnglish ? "Saved Addresses & Locations" : "العناوين والمواقع المحفوظة"}
                </h3>
                <p className="profile-embedded-desc">{isEnglish ? "Save multiple addresses and pick the default one for delivery." : "احفظ أكثر من عنوان واختر العنوان الافتراضي للتوصيل."}</p>
              </div>
              <button
                type="button"
                className="profile-btn profile-btn--primary"
                onClick={() => setShowAddressForm((current) => !current)}
              >
                <Plus size={15} />
                {isEnglish ? "Add New Location" : "إضافة موقع جديد"}
              </button>
            </div>

            {showAddressForm && (
              <form className="profile-address-form" onSubmit={saveAddress}>
                <div className="profile-address-top">
                  <label>
                    {isEnglish ? "Address Label" : "اسم العنوان"}
                    <input
                      type="text"
                      value={addressForm.label}
                      maxLength={40}
                      placeholder={isEnglish ? "e.g. Home / Work" : "مثال: المنزل / العمل"}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          label: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="profile-address-details">
                    {isEnglish ? "Address Details" : "تفاصيل العنوان"}
                    <textarea
                      rows={2}
                      value={addressForm.details}
                      maxLength={300}
                      placeholder={isEnglish ? "Street, building number, floor, landmark" : "الشارع، رقم العمارة، الدور، علامة مميزة"}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          details: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="profile-location-select">
                  <LocationSelector
                    value={addressForm}
                    onChange={(value) =>
                      setAddressForm((current) => ({ ...current, ...value }))
                    }
                    showLocate={false}
                  />
                </div>

                <div className="profile-address-actions">
                  <button
                    type="button"
                    className="profile-btn"
                    onClick={useCurrentLocation}
                    disabled={locating}
                  >
                    <LocateFixed size={15} />
                    {locating ? (isEnglish ? "Locating..." : "جارٍ تحديد الموقع...") : (isEnglish ? "Use My Current Location" : "استخدم موقعي الحالي")}
                  </button>
                  {Number.isFinite(addressForm.latitude) &&
                    Number.isFinite(addressForm.longitude) && (
                      <span className="profile-coords" dir="ltr">
                        {addressForm.latitude.toFixed(4)},{" "}
                        {addressForm.longitude.toFixed(4)}
                      </span>
                    )}
                  <label className="profile-checkbox">
                    <input
                      type="checkbox"
                      checked={addressForm.isDefault}
                      onChange={(event) =>
                        setAddressForm((current) => ({
                          ...current,
                          isDefault: event.target.checked,
                        }))
                      }
                    />
                    {isEnglish ? "Set as default address" : "تعيين كعنوان افتراضي"}
                  </label>
                </div>

                {addressError && (
                  <p className="profile-error" role="alert">
                    {addressError}
                  </p>
                )}

                <div className="profile-form-actions">
                  <button
                    type="submit"
                    className="profile-btn profile-btn--primary"
                  >
                    <Save size={15} />
                    {isEnglish ? "Save Address" : "حفظ العنوان"}
                  </button>
                  <button
                    type="button"
                    className="profile-btn"
                    onClick={() => setShowAddressForm(false)}
                  >
                    {isEnglish ? "Cancel" : "إلغاء"}
                  </button>
                </div>
              </form>
            )}

            {addresses.length === 0 ? (
              <div className="profile-empty">
                <MapPin size={26} />
                <p>
                  {isEnglish
                    ? "No saved addresses yet. Add your current location or write a detailed address to save it to your account."
                    : (<>لا توجد عناوين محفوظة. أضف موقعك الحالي أو اكتب عنوانًا تفصيليًا ليُحفظ في حسابك.</>)}
                </p>
              </div>
            ) : (
              <ul className="profile-address-list">
                {addresses.map((address) => (
                  <li
                    key={address.id}
                    className={`profile-address-card${address.isDefault ? " is-default" : ""}`}
                  >
                    <div className="profile-address-head">
                      <span className="profile-address-icon">
                        {address.isDefault ? (
                          <Home size={16} />
                        ) : (
                          <MapPin size={16} />
                        )}
                      </span>
                      <div>
                        <strong>{address.label}</strong>
                        {address.isDefault && (
                          <span className="profile-default-badge">{isEnglish ? "Default" : "افتراضي"}</span>
                        )}
                      </div>
                    </div>
                    <p>{formatAddress(address)}</p>
                    <div className="profile-rx-actions">
                      {!address.isDefault && (
                        <button
                          type="button"
                          className="profile-action"
                          onClick={() => makeDefault(address.id)}
                        >
                          <Star size={14} />
                          {isEnglish ? "Set Default" : "تعيين افتراضي"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="profile-action profile-action--danger"
                        onClick={() => deleteAddress(address.id)}
                      >
                        <Trash2 size={14} />
                        {isEnglish ? "Delete" : "حذف"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        </>
      )}

      {/* ---------------- الروشتات المحفوظة ---------------- */}
      {tab === "prescriptions" && (
        <section className="profile-panel" role="tabpanel">
          <div className="profile-panel-head">
            <h2>
              <FileText size={18} /> الروشتات المحفوظة
            </h2>
            <p>
              كل الروشتات العادية والشهرية التي رفعتها أو حفظتها مرتبطة بحسابك.
            </p>
          </div>

          <div className="profile-rx-toolbar">
            <input
              ref={uploadRef}
              type="file"
              accept="image/*,application/pdf"
              hidden
              onChange={handleUpload}
            />
            <button
              type="button"
              className="profile-btn profile-btn--primary"
              onClick={() => uploadRef.current?.click()}
              disabled={uploading}
            >
              <Upload size={15} />
              {uploading ? "جارٍ الحفظ..." : "رفع روشتة جديدة"}
            </button>
            <button
              type="button"
              className="profile-btn"
              onClick={onOpenMonthlyRx}
            >
              <Repeat size={15} />
              روشتتي الشهرية
            </button>
          </div>

          {prescriptions.length === 0 ? (
            <div className="profile-empty">
              <FileText size={26} />
              <p>
                لا توجد روشتات محفوظة بعد. ارفع صورة الروشتة أو أنشئ روشتتك
                الشهرية لتظهر هنا.
              </p>
            </div>
          ) : (
            <ul className="profile-rx-list">
              {prescriptions.map((rx) => (
                <li
                  key={`${rx.kind}-${rx.id}`}
                  className={`profile-rx-card profile-rx-card--${rx.kind}`}
                >
                  <div className="profile-rx-top">
                    <span
                      className={`profile-chip ${rx.kind === "monthly" ? "profile-chip--green" : "profile-chip--blue"}`}
                    >
                      {rx.kind === "monthly" ? (
                        <Repeat size={12} />
                      ) : (
                        <FileText size={12} />
                      )}
                      {rx.kind === "monthly" ? "روشتة شهرية" : "روشتة مرفوعة"}
                    </span>
                    <small>{formatDate(rx.createdAt)}</small>
                  </div>

                  {rx.kind === "monthly" ? (
                    <>
                      <h3>يوم {rx.deliveryDay} من كل شهر</h3>
                      <p className="profile-rx-desc">{monthlyRoleLabel(rx)}</p>
                      <div className="profile-rx-meta">
                        <span>{rx.items?.length || 0} دواء</span>
                        <span>
                          الإجمالي بعد الخصم:{" "}
                          {currency(
                            Number(
                              (
                                (rx.items || []).reduce(
                                  (sum, item) =>
                                    sum +
                                    (Number(item.price) || 0) *
                                      (Number(item.quantity) || 1),
                                  0,
                                ) *
                                (1 - MONTHLY_DISCOUNT)
                              ).toFixed(2),
                            ),
                          )}
                        </span>
                        {rx.paused && <span>موقوفة مؤقتًا</span>}
                      </div>
                    </>
                  ) : (
                    <>
                      <h3>{rx.name}</h3>
                      <p className="profile-rx-desc">
                        {rx.type === "pdf" ? "ملف PDF" : "صورة روشتة"}
                        {rx.size
                          ? ` · ${(rx.size / 1024 / 1024).toFixed(2)} ميجابايت`
                          : ""}
                      </p>
                    </>
                  )}

                  <div className="profile-rx-actions">
                    {rx.kind === "uploaded" && rx.dataUrl && (
                      <button
                        type="button"
                        className="profile-action"
                        onClick={() => setPreview(rx)}
                      >
                        <Eye size={14} />
                        استعراض
                      </button>
                    )}
                    {rx.kind === "monthly" && (
                      <button
                        type="button"
                        className="profile-action"
                        onClick={() => setViewingRx(rx)}
                      >
                        <ListPlus size={14} />
                        عرض المحتويات
                      </button>
                    )}
                    <button
                      type="button"
                      className="profile-action"
                      onClick={() => reorderPrescription(rx)}
                    >
                      <RotateCcw size={14} />
                      إعادة طلب
                    </button>
                    <button
                      type="button"
                      className="profile-action profile-action--danger"
                      onClick={() => handleDeletePrescription(rx)}
                    >
                      <Trash2 size={14} />
                      حذف
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ---------------- الطلبات والحجوزات ---------------- */}
      {tab === "orders" && (
        <section className="profile-panel" role="tabpanel">
          <div className="profile-panel-head">
            <h2>
              <ShoppingBag size={18} /> طلباتي وحجوزاتي
            </h2>
            <p>كل الطلبات والحجوزات المرتبطة بحسابك وحالتها الحالية.</p>
          </div>

          {loadingRecords ? (
            <p className="profile-loading">جارٍ تحميل السجلات...</p>
          ) : (
            <>
              <div className="profile-orders-summary">
                <div>
                  <span>طلبات حالية</span>
                  <strong>{activeOrders.length}</strong>
                </div>
                <div>
                  <span>إجمالي الطلبات</span>
                  <strong>{orders.length}</strong>
                </div>
                <div>
                  <span>حجوزات</span>
                  <strong>{reservations.length}</strong>
                </div>
              </div>

              <h3 className="profile-subhead">
                <PackageCheck size={16} /> الطلبات
              </h3>
              {orders.length === 0 ? (
                <p className="profile-empty-inline">
                  لا توجد طلبات بعد. أضف منتجاتك للعربة وأكد الطلب لتظهر هنا
                  فورًا.
                </p>
              ) : (
                <ul className="profile-order-list">
                  {orders.map((order) => (
                    <li key={order.id} className="profile-order-card">
                      <div className="profile-order-row">
                        <strong dir="ltr">#{order.id}</strong>
                        <span
                          className={`profile-status profile-status--${orderStatusTone(order.status)}`}
                        >
                          {ORDER_STATUS_LABELS[order.status] || order.status}
                        </span>
                      </div>
                      <p>
                        {order.pharmacy?.name || "صيدلية دواك"} ·{" "}
                        {order.items?.length || 0} صنف
                      </p>
                      <div className="profile-order-meta">
                        <span>{formatDate(order.createdAt)}</span>
                        <strong>{currency(order.total)}</strong>
                      </div>
                      <button
                        type="button"
                        className="profile-action"
                        onClick={() => onGoOrders?.(order.id)}
                      >
                        <Eye size={14} />
                        تفاصيل ومتابعة
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <h3 className="profile-subhead">
                <Clock3 size={16} /> الحجوزات
              </h3>
              {reservations.length === 0 ? (
                <p className="profile-empty-inline">
                  لا توجد حجوزات مرتبطة بحسابك بعد.
                </p>
              ) : (
                <ul className="profile-order-list">
                  {reservations.map((reservation) => (
                    <li key={reservation.id} className="profile-order-card">
                      <div className="profile-order-row">
                        <strong>{reservation.drugName}</strong>
                        <span
                          className={`profile-status profile-status--${reservationStatusTone(reservation.status)}`}
                        >
                          {RESERVATION_STATUS_LABELS[reservation.status] ||
                            reservation.status}
                        </span>
                      </div>
                      <p>
                        {reservation.pharmacy?.name || "بدون صيدلية محددة"} ·{" "}
                        {reservation.type === "waitlist"
                          ? "انتظار توفر"
                          : "حجز منتج"}
                      </p>
                      <div className="profile-order-meta">
                        <span>{formatDate(reservation.createdAt)}</span>
                        <strong>{currency(reservation.price)}</strong>
                      </div>
                      {reservation.status === "pending" && (
                        <button
                          type="button"
                          className="profile-action profile-action--danger"
                          onClick={() =>
                            handleCancelReservation(reservation.id)
                          }
                        >
                          <X size={14} />
                          إلغاء الحجز
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      {/* ---------------- استشاراتي ---------------- */}
      {tab === "consultations" && (
        <section className="profile-panel" role="tabpanel">
          <div className="profile-panel-head">
            <div className="profile-consult-head-wrap">
              <div>
                <h2>
                  <MessageSquareText size={18} /> سجل استشاراتي
                </h2>
                <p>سجل الاستشارات الصحية السابقة الخاصة بك مع الصيدلي وحالة الرد عليها.</p>
              </div>
              <a
                href="#consultation"
                className="profile-btn profile-btn--primary"
                onClick={(e) => {
                  if (onGoConsultation) {
                    e.preventDefault();
                    onGoConsultation();
                  }
                }}
              >
                <Stethoscope size={15} />
                استشارة جديدة
              </a>
            </div>
          </div>

          {consultations.length === 0 ? (
            <div className="profile-empty">
              <MessageSquareText size={26} />
              <p>
                لا توجد استشارات سابقة محفوظة بحسابك بعد. يمكنك طلب استشارة صيدلي في أي وقت ومتابعة الردود هنا.
              </p>
              <a
                href="#consultation"
                className="profile-btn profile-btn--primary"
                style={{ marginTop: 8 }}
                onClick={(e) => {
                  if (onGoConsultation) {
                    e.preventDefault();
                    onGoConsultation();
                  }
                }}
              >
                <Stethoscope size={15} />
                إرسال استشارة جديدة
              </a>
            </div>
          ) : (
            <ul className="profile-consult-list">
              {consultations.map((consult) => {
                const status = consult.status || "new";
                const isAnswered = status === "answered";
                const isSeen = status === "seen";
                const tone = isAnswered ? "green" : isSeen ? "blue" : "amber";
                const label = consultationStatuses[status] || "استشارة جديدة";
                const topicText = consult.topic || consult.symptomLabel || "سؤال صحي عام";
                const questionText = consult.question || consult.symptoms || "";

                return (
                  <li key={consult.id}>
                    <button
                      type="button"
                      className={`profile-consult-card is-clickable${String(openConsultId) === String(consult.id) ? " is-active" : ""}`}
                      onClick={() => {
                        setConsultInput("");
                        setOpenConsultId(consult.id);
                        updateConsultation(consult.id, {
                          status: consult.status === "new" ? "seen" : consult.status,
                        });
                      }}
                    >
                    <div className="profile-consult-top">
                      <div className="profile-consult-title-area">
                        <span className="profile-consult-icon" aria-hidden="true">
                          <Stethoscope size={16} />
                        </span>
                        <h3>{topicText}</h3>
                      </div>
                      <span className={`profile-status profile-status--${tone}`}>
                        {label}
                      </span>
                    </div>

                    <p className="profile-consult-question">{questionText}</p>

                    <div className="profile-consult-meta">
                      <span className="profile-consult-date">
                        <Clock3 size={13} />
                        {consult.lastMessageAt
                          ? `آخر رسالة: ${formatDate(consult.lastMessageAt)}`
                          : formatDate(consult.createdAt)}
                      </span>
                      {consult.reply && (
                        <span className="profile-consult-reply-badge">
                          <CheckCircle2 size={13} />
                          يوجد رد صيدلي
                        </span>
                      )}
                    </div>

                    {consult.reply && (
                      <div className="profile-consult-reply-box">
                        <strong>رد الصيدلي:</strong>
                        <p>{consult.reply}</p>
                      </div>
                    )}

                    <span className="profile-consult-cta" aria-hidden="true">
                      اضغط لمتابعة المحادثة ←
                    </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* مودال محادثة الاستشارة */}
      {openConsult && (
        <div
          className="profile-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-consult-thread-title"
          onClick={closeConsultModal}
        >
          <div
            className="profile-preview profile-consult-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="profile-preview-head profile-consult-modal-head">
              <div className="profile-consult-modal-title">
                <span className="profile-consult-icon" aria-hidden="true">
                  <Stethoscope size={16} />
                </span>
                <div>
                  <strong id="profile-consult-thread-title">
                    {openConsult.topic ||
                      openConsult.symptomLabel ||
                      "سؤال صحي عام"}
                  </strong>
                  <small>
                    {formatDate(
                      openConsult.lastMessageAt || openConsult.createdAt,
                    )}
                  </small>
                </div>
              </div>
              <div className="profile-consult-modal-tools">
                <span
                  className={`profile-status profile-status--${
                    openConsult.status === "answered"
                      ? "green"
                      : openConsult.status === "seen"
                        ? "blue"
                        : "amber"
                  }`}
                >
                  {consultationStatuses[openConsult.status || "new"] ||
                    "استشارة جديدة"}
                </span>
                <button
                  type="button"
                  onClick={closeConsultModal}
                  aria-label="إغلاق المحادثة"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="profile-consult-thread" dir="rtl">
              {openThread.length === 0 ? (
                <p className="profile-consult-thread-empty">
                  لا توجد رسائل في هذه المحادثة بعد.
                </p>
              ) : (
                openThread.map((message) => (
                  <div
                    key={message.id}
                    className={`profile-consult-msg profile-consult-msg--${message.role}`}
                  >
                    <span className="profile-consult-msg-sender">
                      {message.role === "customer"
                        ? "أنت"
                        : message.role === "pharmacist"
                          ? "الصيدلي / المساعد الذكي"
                          : message.role}
                    </span>
                    <p>{message.text}</p>
                    <small dir="ltr">
                      {message.createdAt
                        ? new Date(message.createdAt).toLocaleTimeString(
                            "ar-EG",
                            { hour: "2-digit", minute: "2-digit" },
                          )
                        : ""}
                    </small>
                  </div>
                ))
              )}
              <div ref={threadEndRef} />
            </div>

            <form
              className="profile-consult-composer"
              onSubmit={sendConsultMessage}
            >
              <input
                type="text"
                value={consultInput}
                maxLength={500}
                placeholder="اكتب سؤالك أو متابعتك هنا..."
                onChange={(event) => setConsultInput(event.target.value)}
              />
              <button
                type="submit"
                className="profile-btn profile-btn--primary"
                disabled={consultSending || !consultInput.trim()}
              >
                {consultSending ? "جارٍ الإرسال..." : "إرسال"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* معاينة الروشتة المرفوعة */}
      {preview && (
        <div
          className="profile-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="معاينة الروشتة"
          onClick={() => setPreview(null)}
        >
          <div
            className="profile-preview"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="profile-preview-head">
              <strong>{preview.name}</strong>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="إغلاق المعاينة"
              >
                <X size={17} />
              </button>
            </div>
            {preview.type === "pdf" ? (
              <iframe
                src={preview.dataUrl}
                title={preview.name}
                className="profile-preview-frame"
              />
            ) : (
              <img
                src={preview.dataUrl}
                alt={preview.name}
                className="profile-preview-image"
              />
            )}
            <div className="profile-preview-actions">
              <button
                type="button"
                className="profile-btn profile-btn--primary"
                onClick={() => {
                  setPreview(null);
                  reorderPrescription(preview);
                }}
              >
                <CheckCircle2 size={15} />
                إعادة الطلب
              </button>
            </div>
          </div>
        </div>
      )}

      {/* مودال عرض محتويات الروشتة في صفحة الحساب */}
      {viewingRx && (
        <div
          className="profile-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-contents-title"
          onClick={() => setViewingRx(null)}
        >
          <div
            className="profile-preview profile-contents-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="profile-preview-head">
              <strong id="profile-contents-title">
                محتويات الروشتة (يوم {viewingRx.deliveryDay} من كل شهر)
              </strong>
              <button
                type="button"
                onClick={() => setViewingRx(null)}
                aria-label="إغلاق"
              >
                <X size={17} />
              </button>
            </div>
            <div className="profile-contents-body">
              <p className="profile-contents-subtext">
                يمكنك طلب الروشتة بالكامل أو إضافة صنف فردي مباشرة إلى السلة:
              </p>
              <ul className="profile-contents-items">
                {(viewingRx.items || []).map((item) => {
                  const price = Number(item.price) || 0;
                  const qty = Number(item.quantity) || 1;
                  return (
                    <li key={item.id} className="profile-contents-row">
                      <div className="profile-contents-row-info">
                        <strong>
                          {item.name}
                          {item.manual ? " (يدوي)" : ""}
                        </strong>
                        <small>
                          {price ? `${price} ج.م` : "عند المراجعة"} × {qty}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="profile-btn profile-btn-single-add"
                        onClick={() => handleAddSingleItem(item)}
                      >
                        <Plus size={14} />
                        + أضف للسلة
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="profile-preview-actions">
              <button
                type="button"
                className="profile-btn profile-btn--primary"
                onClick={() => {
                  setViewingRx(null);
                  reorderPrescription(viewingRx);
                }}
              >
                <ShoppingBag size={15} />
                طلب الروشتة بالكامل
              </button>
              <button
                type="button"
                className="profile-btn"
                onClick={() => setViewingRx(null)}
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
