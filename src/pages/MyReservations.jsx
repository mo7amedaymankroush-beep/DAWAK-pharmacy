import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock3,
  MapPin,
  Pill,
  ShoppingBag,
  Stethoscope,
  Store,
  Trash2,
  XCircle,
} from "lucide-react";
import { getMyBookings } from "../api/bookingsApi";
import { advancePharmacyOrderStatus } from "../api/ordersApi";
import { cancelReservation } from "../api/mockApi";
import { getSessionPhone, subscribeSession } from "../api/sessionApi";
import {
  displayNameOf,
  readSession as readCustomerSession,
  shortName,
} from "../api/customerApi";
import {
  readMyStockAlerts,
  removeStockAlert,
  subscribeStockAlerts,
} from "../utils/stockAlerts";
import { getIndication } from "../utils/productIndication";
import { drugs } from "../data/drugs";
import { useToast } from "../components/ToastProvider";
import {
  ORDER_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  orderStatusTone,
  reservationStatusTone,
} from "../utils/statusLabels";
import money from "../utils/money";
import "./MyReservations.css";

const formatDate = (timestamp) =>
  timestamp
    ? new Date(timestamp).toLocaleString("ar-EG", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "غير متاح";

// المتبقي من صلاحية الحجز (24 ساعة)
function countdownLabel(expiresAt) {
  const remaining = Number(expiresAt) - Date.now();
  if (!Number.isFinite(remaining) || remaining <= 0) return "انتهت المدة";
  const totalMinutes = Math.ceil(remaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 1) return minutes ? `${hours} ساعة و${minutes} دقيقة` : `${hours} ساعة`;
  return `${minutes} دقيقة`;
}

function productDetailLine(product) {
  return (
    product?.detail ||
    [product?.strength, product?.form].filter(Boolean).join(" · ") ||
    "تفاصيل المنتج غير مسجلة"
  );
}

// تنسيق السجل ليكون صالحًا كمنتج للعربة
function alertAsCartItem(alert) {
  const product = alert.product || {};
  return {
    id: product.id ?? alert.drugId,
    name: product.name || alert.drugName,
    price: Number(product.price) || 0,
    detail:
      product.detail ||
      [product.strength, product.form].filter(Boolean).join(" · "),
    strength: product.strength,
    form: product.form,
    image: product.image || "",
  };
}

function findCatalogProduct(id, name, fallback = {}) {
  const byId = drugs.find((product) => String(product.id) === String(id));
  if (byId) return byId;
  const productName = String(name || fallback.name || "").trim();
  return drugs.find((product) => product.name.trim() === productName) || fallback;
}

export function MyReservations({ onAddToCart, onGoCart, onLogin, onOpenProfile, onBrowse, onOpenProduct, initialTab = "reservations", lang = "ar" }) {
  const isEnglish = lang === "en";
  const toast = useToast();
  const [activeTab, setActiveTab] = useState(initialTab); // orders | alerts | reservations
  const [phone, setPhone] = useState(() => getSessionPhone());
  const [customer, setCustomer] = useState(() => readCustomerSession());
  const [data, setData] = useState({ orders: [], reservations: [] });
  const [alerts, setAlerts] = useState(() => readMyStockAlerts());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [expandedAddresses, setExpandedAddresses] = useState({});
  const [statusUpdating, setStatusUpdating] = useState("");

  useEffect(() => {
    if (["orders", "alerts", "reservations"].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const session = readCustomerSession();
      setCustomer(session);

      // إذا لم يكن هناك عميل مسجل (زائر)، إفراغ البيانات بالكامل لضمان الخصوصية
      if (!session || !session.customerId) {
        setData({ orders: [], reservations: [] });
        setAlerts([]);
        setError("");
        setLoading(false);
        return;
      }

      const res = await getMyBookings({
        customerId: session.customerId,
        phone: session.phone,
      });
      setData(res);
      setAlerts(readMyStockAlerts());
      setError("");
    } catch {
      setError("تعذر تحميل الحجوزات والطلبات.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const handleStorage = () => loadData();
    const handleReservationsUpdated = () => loadData();
    const unsubscribeSession = subscribeSession(() => loadData());
    const unsubscribeAlerts = subscribeStockAlerts(() => {
      const session = readCustomerSession();
      if (!session?.customerId) {
        setAlerts([]);
      } else {
        setAlerts(readMyStockAlerts());
      }
    });
    window.addEventListener("storage", handleStorage);
    window.addEventListener("dawak:reservations-updated", handleReservationsUpdated);
    window.addEventListener("dawak:orders-updated", handleReservationsUpdated);
    window.addEventListener("dawak:session-change", handleReservationsUpdated);
    window.addEventListener("dawak-session-change", handleReservationsUpdated);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("dawak:reservations-updated", handleReservationsUpdated);
      window.removeEventListener("dawak:orders-updated", handleReservationsUpdated);
      window.removeEventListener("dawak:session-change", handleReservationsUpdated);
      window.removeEventListener("dawak-session-change", handleReservationsUpdated);
      unsubscribeSession();
      unsubscribeAlerts();
    };
  }, [loadData]);

  const reservations = data.reservations || [];
  const orders = data.orders || [];
  const activeReservations = reservations.filter((item) =>
    ["pending", "confirmed"].includes(item.status),
  );
  const historyReservations = reservations.filter(
    (item) => !["pending", "confirmed"].includes(item.status),
  );

  const customerName = customer ? displayNameOf(customer) : "";
  const greetName = shortName(customerName) || customerName;

  const stats = useMemo(
    () => [
      { key: "orders", label: isEnglish ? "Delivery Orders" : "طلبات التوصيل", value: orders.length, icon: ShoppingBag },
      { key: "alerts", label: isEnglish ? "Stock Alerts" : "إشعارات التوفر", value: alerts.length, icon: BellRing },
      {
        key: "reservations",
        label: isEnglish ? "My Reservations" : "حجوزاتي",
        value: reservations.length,
        icon: Pill,
      },
    ],
    [orders.length, alerts.length, reservations.length],
  );

  async function handleCancel(id) {
    try {
      await cancelReservation(id);
      setConfirmCancelId(null);
      toast("تم إلغاء الحجز");
      loadData();
    } catch {
      toast("تعذر إلغاء الحجز، حاول مرة أخرى.", { tone: "error" });
    }
  }

  function handleRemoveAlert(alert) {
    removeStockAlert(alert.drugId);
    setAlerts(readMyStockAlerts());
    toast("تم إلغاء تنبيه توفر المنتج 🔕");
  }

  function openCatalogProduct(id, name, fallback = {}) {
    const product = findCatalogProduct(id, name, fallback);
    if (product?.id != null) onOpenProduct?.(product);
  }

  function reorderReservation(item, product) {
    const cartProduct = {
      ...product,
      id: product.id ?? item.drugId,
      name: product.name || item.drugName,
      price: Number(item.price ?? product.price) || 0,
      quantity: 1,
    };
    if (cartProduct.id == null || !cartProduct.name) {
      toast(isEnglish ? "Could not identify this product." : "تعذر تحديد المنتج لإعادة الطلب.", { tone: "error" });
      return;
    }
    if (onAddToCart) onAddToCart(cartProduct);
    else toast(`${isEnglish ? "Added" : "تمت إضافة"} ${cartProduct.name} ${isEnglish ? "to your cart" : "إلى العربة"}`);
  }

  // إضافة المنتج للعربة (طلب فوري)
  function addToCartNow(alert) {
    const item = alertAsCartItem(alert);
    if (!item.name) return;
    if (onAddToCart) {
      onAddToCart(item);
    } else {
      toast(`تمت إضافة ${item.name} إلى العربة`);
    }
    onGoCart?.();
  }

  function toggleAddressExpand(orderId) {
    setExpandedAddresses((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  }

  const displayedOrders = showAllOrders ? orders : orders.slice(0, 3);

  const isGuest = !customer || !customer.customerId;

  return (
    <main className="mrz-page" dir={isEnglish ? "ltr" : "rtl"}>
      <div className="mrz-container">
        {/* رأس الصفحة */}
        <header className="mrz-head">
          <div className="mrz-head-main">
            <span className="mrz-head-icon" aria-hidden="true">
              <CalendarClock size={24} />
            </span>
            <div className="mrz-head-copy">
              <span className="mrz-kicker">{isEnglish ? "Customer Record" : "سجل العميل"}</span>
              <h1>{isEnglish ? "My Reservations & Orders" : "حجوزاتي وطلباتي"}</h1>
              <p>
                {isGuest ? (
                  <>
                    {isEnglish ? (<>Tracking medicine reservations and delivery orders on your device — <strong>Guest</strong></>) : (<>متابعة حجوزات الأدوية وطلبات التوصيل على جهازك — <strong>الزائر</strong></>)}
                    {onLogin ? (
                      <>
                        {" · "}
                        <button type="button" className="mrz-inline-link" onClick={onLogin}>
                          {isEnglish ? "Sign in" : "سجّل دخولك"}
                        </button>{" "}
                        {isEnglish ? "to link them to your account" : "لربطها بحسابك"}
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    {isEnglish ? (<>Welcome <strong>{greetName}</strong></>) : (<>مرحباً <strong>{greetName}</strong></>)}
                    {customer?.phone ? (
                      <>
                        {" · "}
                        <span dir="ltr">{customer.phone}</span>
                      </>
                    ) : null}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="mrz-head-actions">
            {!isGuest && onOpenProfile && (
              <button type="button" className="mrz-btn mrz-btn--ghost" onClick={onOpenProfile}>
                <ClipboardList size={15} />
                {isEnglish ? "Profile" : "الملف الشخصي"}
              </button>
            )}
            {onBrowse && (
              <button type="button" className="mrz-btn mrz-btn--primary" onClick={onBrowse}>
                <ShoppingBag size={15} />
                {isEnglish ? "Continue Shopping" : "متابعة التسوق"}
              </button>
            )}
          </div>
        </header>

        {/* بطاقات الإحصاء / أزرار التبويبات التفاعلية */}
        <div className="mrz-stats" role="tablist" aria-label="أقسام السجل">
          {stats.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mrz-stat${isActive ? " is-active" : ""}`}
                onClick={() => setActiveTab(item.key)}
              >
                <span className="mrz-stat-icon"><Icon size={18} /></span>
                <span className="mrz-stat-text">
                  <span className="mrz-stat-value">{item.value}</span>
                  <span className="mrz-stat-label">{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="mrz-loading" role="status">جارٍ تحميل السجلات...</div>
        ) : error ? (
          <div className="mrz-error" role="alert">{error}</div>
        ) : (
          <div className="mrz-sections">
            {/* ============ تبويب طلبات التوصيل ============ */}
            {activeTab === "orders" && (
              <section className="mrz-section" aria-labelledby="mrz-orders-title">
                <div className="mrz-section-head">
                  <h2 id="mrz-orders-title">
                    <Store size={18} />
                    {isEnglish ? "Delivery Orders & Cart" : "طلبات التوصيل والسلة"}
                  </h2>
                  <span className="mrz-count">{orders.length}</span>
                </div>

                {orders.length === 0 ? (
                  <div className="mrz-empty">
                    <ShoppingBag size={22} />
                    <p>
                      {isGuest
                        ? (isEnglish ? "Please sign in to view and track your previous delivery orders." : "يرجى تسجيل الدخول لعرض طلبات التوصيل السابقة ومتابعتها.")
                        : (isEnglish ? "No delivery orders registered on your account yet." : "لا توجد طلبات توصيل مسجلة على حسابك بعد.")}
                    </p>
                    {isGuest && onLogin && (
                      <button
                        type="button"
                        className="mrz-btn mrz-btn--primary"
                        onClick={onLogin}
                        style={{ marginTop: "10px" }}
                      >
                        {isEnglish ? "Sign In" : "تسجيل الدخول"}
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <ul className="mrz-grid">
                      {displayedOrders.map((order) => {
                        const isExpanded = !!expandedAddresses[order.id];
                        const addressText = order.deliveryAddress || "العنوان غير محدد";
                        const isLongAddress = addressText.length > 42;

                        return (
                          <li key={`order-${order.id}`} className="mrz-card">
                            <div className="mrz-card-top">
                              <span className={`mrz-status mrz-status--${orderStatusTone(order.status)}`}>
                                {ORDER_STATUS_LABELS[order.status] || order.status}
                              </span>
                              <span className="mrz-date">
                                <Clock3 size={12} />
                                {formatDate(order.createdAt)}
                              </span>
                            </div>

                            <h3 className="mrz-card-title">
                              طلب رقم <span dir="ltr">#{order.id}</span>
                            </h3>
                            {order.distributionMode === "split" && Array.isArray(order.pharmacyOrders) && (
                              <div className="mrz-chips">
                                {order.pharmacyOrders.map((branch) => (
                                  <section className="mrz-card" key={branch.id}>
                                    <h4>{branch.pharmacy?.name || "صيدلية مشاركة"} · الطلب الفرعي #{branch.id}</h4>
                                    <div className="mrz-chips">
                                      {(branch.items || []).map((line, index) => (
                                        <button type="button" className="mrz-chip" key={`${branch.id}-${line.productId}-${index}`} onClick={() => openCatalogProduct(line.productId, line.name, line)}>
                                          {line.name} ({line.quantity})
                                        </button>
                                      ))}
                                    </div>
                                    <p>رسوم التوصيل: {money(branch.deliveryFee)} · {branch.estimatedDeliveryTime ? formatDate(branch.estimatedDeliveryTime) : "موعد التوصيل قيد التقدير"}</p>
                                    <span className={`mrz-status mrz-status--${orderStatusTone(branch.status)}`}>{ORDER_STATUS_LABELS[branch.status] || branch.status}</span>
                                    <button type="button" className="mrz-btn mrz-btn--more" disabled={statusUpdating === String(branch.id) || branch.status === "delivered"} onClick={(event) => {
                                      event.stopPropagation();
                                      setStatusUpdating(String(branch.id));
                                      try { advancePharmacyOrderStatus(order.id, branch.id); loadData(); }
                                      catch { setError("تعذر تحديث حالة التوصيل."); }
                                      finally { setStatusUpdating(""); }
                                    }}>{statusUpdating === String(branch.id) ? "جارٍ التحديث…" : branch.status === "delivered" ? "تم التوصيل" : "محاكاة تحديث حالة هذا الفرع"}</button>
                                  </section>
                                ))}
                              </div>
                            )}

                            <dl className="mrz-facts">
                              <div>
                                <dt>الصيدلية</dt>
                                <dd>{order.pharmacy?.name || "صيدلية دواك"}</dd>
                              </div>
                              <div>
                                <dt>الإجمالي</dt>
                                <dd>{money(order.total)}</dd>
                              </div>
                            </dl>

                            <div className="mrz-order-address-box">
                              <p className={`mrz-order-address${isExpanded ? " is-expanded" : ""}`}>
                                <MapPin size={13} />
                                <span>{addressText}</span>
                              </p>
                              {isLongAddress && (
                                <button
                                  type="button"
                                  className="mrz-address-toggle"
                                  onClick={() => toggleAddressExpand(order.id)}
                                >
                                  {isExpanded ? (
                                    <>
                                      <span>عرض أقل</span>
                                      <ChevronUp size={12} />
                                    </>
                                  ) : (
                                    <>
                                      <span>العنوان الكامل</span>
                                      <ChevronDown size={12} />
                                    </>
                                  )}
                                </button>
                              )}
                            </div>

                            <div className="mrz-chips">
                              {(order.items || []).map((line, index) => (
                                  <button
                                    key={`${order.id}-${line.productId ?? index}`}
                                    type="button"
                                    className="mrz-chip"
                                    aria-label={`${isEnglish ? "View details for" : "عرض تفاصيل"} ${line.name}`}
                                    onClick={() => openCatalogProduct(line.productId, line.name, line)}
                                  >
                                    {line.name} ({line.quantity})
                                  </button>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {orders.length > 3 && (
                      <div className="mrz-more-container">
                        <button
                          type="button"
                          className="mrz-btn mrz-btn--more"
                          onClick={() => setShowAllOrders((prev) => !prev)}
                        >
                          {showAllOrders ? (
                            <>
                              <span>عرض آخر 3 طلبات فقط</span>
                              <ChevronUp size={14} />
                            </>
                          ) : (
                            <>
                              <span>عرض جميع الطلبات ({orders.length})</span>
                              <ChevronDown size={14} />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* ============ تبويب إشعارات التوفر ============ */}
            {activeTab === "alerts" && (
              <section className="mrz-section" aria-labelledby="mrz-alerts-title">
                <div className="mrz-section-head">
                  <h2 id="mrz-alerts-title">
                    <BellRing size={18} />
                    {isEnglish ? "Activated Stock Alerts" : "إشعارات توفر الأدوية المفعّلة"}
                  </h2>
                  <span className="mrz-count">{alerts.length}</span>
                </div>

                {alerts.length === 0 ? (
                  <div className="mrz-empty">
                    <Bell size={22} />
                    <p>
                      {isEnglish
                        ? "No active stock alerts. Click the bell icon next to an out-of-stock product to track its availability."
                        : (<>لا توجد إشعارات مفعّلة. اضغط زر الجرس بجوار منتج غير متوفر وسيظهر هنا فورًا لتتابع توفره.</>)}
                    </p>
                  </div>
                ) : (
                  <ul className="mrz-grid">
                    {alerts.map((alert) => {
                      const product =
                        drugs.find((d) => d.id === alert.drugId) || alert.product || {};
                      const available = alert.status === "available";
                      const openProduct = () => onOpenProduct?.(product);
                      return (
                        <li
                          key={`alert-${alert.drugId}`}
                          className={`mrz-card mrz-alert-card is-clickable${available ? " is-available" : ""}`}
                          role="link"
                          tabIndex={0}
                          aria-label={`عرض تفاصيل ${product.name || alert.drugName}`}
                          onClick={openProduct}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openProduct();
                            }
                          }}
                        >
                          <div className="mrz-card-top">
                            <span
                              className={`mrz-status ${available ? "mrz-status--green" : "mrz-status--amber"}`}
                            >
                              {available ? <CheckCircle2 size={12} /> : <BellRing size={12} />}
                              {available ? "متوفر الآن — اطلبه فورًا" : "بانتظار التوفر — تم تفعيل إشعار التوفر 🔔"}
                            </span>
                            <span className="mrz-date">
                              <Clock3 size={12} />
                              {formatDate(alert.createdAt)}
                            </span>
                          </div>

                          <h3 className="mrz-card-title">{product.name || alert.drugName}</h3>

                          <p className="mrz-indication">
                            <Stethoscope size={13} />
                            {product.indication || getIndication(product)}
                          </p>

                          <dl className="mrz-facts">
                            <div>
                              <dt>التركيز / العبوة</dt>
                              <dd>{productDetailLine(product)}</dd>
                            </div>
                            <div>
                              <dt>السعر</dt>
                              <dd>{money(product.price)}</dd>
                            </div>
                            {product.activeIngredient && (
                              <div>
                                <dt>المادة الفعالة</dt>
                                <dd>{product.activeIngredient}</dd>
                              </div>
                            )}
                          </dl>

                          <div className="mrz-card-actions">
                            <button
                              type="button"
                              className="mrz-action mrz-action--danger mrz-action--full"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveAlert(alert);
                              }}
                            >
                              <Trash2 size={14} />
                              إلغاء التنبيه
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {/* ============ تبويب حجوزاتي (النشطة والسابقة) ============ */}
            {activeTab === "reservations" && (
              <div className="mrz-tab-reservations">
                {/* 1) الحجوزات النشطة */}
                <section className="mrz-section" aria-labelledby="mrz-reservations-title">
                  <div className="mrz-section-head">
                    <h2 id="mrz-reservations-title">
                      <Pill size={18} />
                      {isEnglish ? "Active Reservations" : "الحجوزات النشطة"}
                    </h2>
                    <span className="mrz-count">{activeReservations.length}</span>
                  </div>

                  {activeReservations.length === 0 ? (
                    historyReservations.length === 0 ? (
                      <div className="mrz-empty">
                        <Pill size={22} />
                        <p>
                          {isGuest
                            ? (isEnglish ? "Please sign in to view and track your medicine reservations." : "يرجى تسجيل الدخول لعرض حجوزات الأدوية ومتابعتها.")
                            : (isEnglish ? "No active medicine reservations right now. Reserve an out-of-stock product from its card and it will appear here." : "لا توجد حجوزات أدوية نشطة حاليًا. احجز منتجًا غير متوفر من بطاقته وسيظهر هنا.")}
                        </p>
                        {isGuest && onLogin && (
                          <button
                            type="button"
                            className="mrz-btn mrz-btn--primary"
                            onClick={onLogin}
                            style={{ marginTop: "10px" }}
                          >
                            {isEnglish ? "Sign In" : "تسجيل الدخول"}
                          </button>
                        )}
                      </div>
                    ) : null
                  ) : (
                    <ul className="mrz-grid">
                      {activeReservations.map((item) => {
                        const product = item.product || {};
                        const reserveProduct =
                          drugs.find((d) => String(d.id) === String(item.drugId)) || product;
                        const isPending = item.status === "pending";
                        const openProduct = () => {
  // Set hash for smooth scrolling to product-details section
  window.location.hash = "#product-details";
  // Call the original onOpenProduct to handle product navigation
  onOpenProduct?.(reserveProduct);
};
                        return (
                          <li
                            key={`reservation-${item.id}`}
                            className="mrz-card mrz-card--clickable"
                            role="link"
                            tabIndex={0}
                            aria-label={`عرض تفاصيل ${reserveProduct.name || item.drugName || ""}`}
                            onClick={openProduct}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                openProduct();
                              }
                            }}
                          >
                            <div className="mrz-card-top">
                              <span className={`mrz-status mrz-status--${reservationStatusTone(item.status)}`}>
                                {RESERVATION_STATUS_LABELS[item.status] || item.status}
                                {item.type === "waitlist" ? " · انتظار توفر" : " · حجز منتج"}
                              </span>
                              <span className="mrz-date">
                                <Clock3 size={12} />
                                {formatDate(item.createdAt)}
                              </span>
                            </div>

                            <h3 className="mrz-card-title">{product.name || item.drugName}</h3>

                            <p className="mrz-indication">
                              <Stethoscope size={13} />
                              {product.indication || getIndication(product) || "دواعي الاستعمال غير مسجلة"}
                            </p>

                            <dl className="mrz-facts">
                              <div>
                                <dt>التركيز / العبوة</dt>
                                <dd>{productDetailLine(product)}</dd>
                              </div>
                              <div>
                                <dt>السعر</dt>
                                <dd>{money(item.price ?? product.price)}</dd>
                              </div>
                              <div>
                                <dt>رقم الحجز</dt>
                                <dd dir="ltr">#{item.id}</dd>
                              </div>
                              <div>
                                <dt>الصيدلية</dt>
                                <dd>{item.pharmacy?.name || "لم يتم اختيار صيدلية"}</dd>
                              </div>
                              {isPending && (
                                <div>
                                  <dt>ينتهي بعد</dt>
                                  <dd>{countdownLabel(item.expiresAt)}</dd>
                                </div>
                              )}
                            </dl>

                            <div className="mrz-card-actions">
                              {isPending && confirmCancelId !== item.id && (
                                <button
                                  type="button"
                                  className="mrz-action mrz-action--primary"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    openProduct();
                                  }}
                                >
                                  <ShoppingBag size={14} />
                                  طلب من صيدلية أخرى
                                </button>
                              )}

                              {isPending &&
                                (confirmCancelId === item.id ? (
                                  <>
                                    <button
                                      type="button"
                                      className="mrz-action mrz-action--danger-solid"
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        handleCancel(item.id);
                                      }}
                                    >
                                      <Check size={14} />
                                      تأكيد الإلغاء
                                    </button>
                                    <button
                                      type="button"
                                      className="mrz-action"
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        setConfirmCancelId(null);
                                      }}
                                    >
                                      تراجع
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="mrz-action mrz-action--danger"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setConfirmCancelId(item.id);
                                    }}
                                  >
                                    <XCircle size={14} />
                                    إلغاء الحجز
                                  </button>
                                ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {/* 2) سجل الحجوزات السابقة */}
                {historyReservations.length > 0 && (
                  <section className="mrz-section" aria-labelledby="mrz-history-title">
                    <div className="mrz-section-head">
                      <h2 id="mrz-history-title">
                        <ClipboardList size={18} />
                        {isEnglish ? "Past Reservations" : "سجل الحجوزات السابقة"}
                      </h2>
                      <span className="mrz-count">{historyReservations.length}</span>
                    </div>

                    <ul className="mrz-grid">
                      {historyReservations.map((item) => {
                        const product = findCatalogProduct(item.drugId, item.drugName, item.product || {});
                        const productName = product.name || item.drugName;
                        const openProduct = () => openCatalogProduct(item.drugId, productName, product);
                        return (
                          <li
                            key={`history-${item.id}`}
                            className="mrz-card mrz-card--muted mrz-card--clickable"
                            role="link"
                            tabIndex={0}
                            aria-label={`${isEnglish ? "View details for" : "عرض تفاصيل"} ${productName || ""}`}
                            onClick={openProduct}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                openProduct();
                              }
                            }}
                          >
                            <div className="mrz-card-top">
                              <span className={`mrz-status mrz-status--${reservationStatusTone(item.status)}`}>
                                {RESERVATION_STATUS_LABELS[item.status] || item.status}
                              </span>
                              <span className="mrz-date">
                                <Clock3 size={12} />
                                {formatDate(item.createdAt)}
                              </span>
                            </div>
                            <h3 className="mrz-card-title">{productName}</h3>
                            <dl className="mrz-facts">
                              <div>
                                <dt>{isEnglish ? "Price" : "السعر"}</dt>
                                <dd>{money(item.price ?? product.price)}</dd>
                              </div>
                              <div>
                                <dt>{isEnglish ? "Reservation #" : "رقم الحجز"}</dt>
                                <dd className="mrz-history-booking-row">
                                  <span dir="ltr">#{item.id}</span>
                                  <button
                                    type="button"
                                    className="mrz-reorder-button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      reorderReservation(item, product);
                                    }}
                                  >
                                    <ShoppingBag size={13} />
                                    {isEnglish ? "Reorder" : "إعادة طلب"}
                                  </button>
                                </dd>
                              </div>
                            </dl>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default MyReservations;
