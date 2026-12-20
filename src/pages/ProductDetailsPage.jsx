import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  PackageCheck,
  ShoppingCart,
  CalendarPlus,
  BellRing,
  MapPin,
  Phone,
  Eye,
  Plus,
  Pill,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import { getPharmaciesForProduct } from "../api/pharmaciesApi";
import { drugs } from "../data/drugs";
import { useToast, useBookingNotifications } from "../components/ToastProvider";
import money from "../utils/money";
import { getDrugSafetyWarning, getSameIngredientAlternatives } from "../utils/drugSafety";
import { readSession as readCustomerSession, requestCustomerLogin } from "../api/customerApi";
import { reserveProductNow } from "../utils/reserveDirectly";
import { getSessionPhone } from "../api/sessionApi";
import NearestPharmacyModal from "../components/NearestPharmacyModal";
import { Minus } from "lucide-react";
import { usePharmacy } from "../context/PharmacyContext";
import { isAlertActive, removeStockAlert, saveStockAlert, subscribeStockAlerts } from "../utils/stockAlerts";
import "./ProductDetailsPage.css";

export default function ProductDetailsPage({
  product,
  lang = "ar",
  onBack,
  onAddToCart,
  onQuickOrder,
  onOpenProduct,
  onGoToCart,
}) {
  const { choosePharmacy: savePharmacyChoice } = usePharmacy();
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const showToast = useToast();
  const { showBookingNotifications } = useBookingNotifications();
  const [alertActive, setAlertActive] = useState(false);
  // عداد الكمية قبل الإضافة للعربة أو الطلب
  const [quantity, setQuantity] = useState(1);
  // نافذة «اطلب من أقرب صيدلية»
  const [showPharmacyPicker, setShowPharmacyPicker] = useState(false);

  // إعادة عداد الكمية وحالة التنبيه عند تغيّر المنتج المعروض
  useEffect(() => {
    setQuantity(1);
    setAlertActive(isAlertActive(product.id));
    const unsubscribe = subscribeStockAlerts(() => setAlertActive(isAlertActive(product.id)));
    return unsubscribe;
  }, [product.id]);

  function toggleStockAlert() {
    if (alertActive) {
      removeStockAlert(product.id);
      setAlertActive(false);
      showToast(lang === "en" ? "Stock alert cancelled." : "تم إلغاء تنبيه توفر المنتج.");
      return;
    }
    saveStockAlert({ drug: product });
    setAlertActive(true);
    showToast(lang === "en" ? "Stock alert enabled." : "تم تفعيل إشعار التوفر لهذا المنتج.", { placement: "top-center" });
  }

  // إضافة للعربة: App يُظهر إشعار «تمت إضافة المنتج إلى العربة بنجاح» ثم نرجع
  function handleAddToCart() {
    onAddToCart?.({ ...product, quantity });
    if (onBack) onBack();
  }

  // احجز المنتج مباشرة ثم اعرض إشعارًا تفاعليًا لتفعيل التنبيه عند توفره.
  async function handleBook() {
    const session = readCustomerSession();
    if (!session?.customerId) {
      requestCustomerLogin();
      return;
    }
    const phone = session.phone || getSessionPhone() || "";
    if (!phone) {
      requestCustomerLogin();
      return;
    }
    try {
      await reserveProductNow({ drugId: product.id });
      showBookingNotifications(product, lang);
    } catch (err) {
      showToast(err?.message || "تعذر إتمام الحجز، حاول مرة أخرى.");
    }
  }

  // quickOrder في App يضيف للعربة ويُظهر الإشعار مرة واحدة
  function handleQuickOrder() {
    onQuickOrder?.(product);
    if (onBack) onBack();
  }

  const imageSrc = useMemo(
    () => product.image || `/images/clean/${product.id}.jpg`,
    [product.image, product.id]
  );

  const isOutOfStock = product.inStock === false;

  // تحذير السلامة الطبي حسب المادة الفعالة
  const safetyWarning = useMemo(() => getDrugSafetyWarning(product), [product]);

  // البدائل المتاحة بنفس المادة الفعالة (مع استبعاد المنتج الحالي)
  const alternatives = useMemo(
    () => getSameIngredientAlternatives(product, drugs),
    [product],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPharmaciesForProduct(product.id, {}, { includeUnavailable: true })
      .then((list) => {
        if (active) setPharmacies(list);
      })
      .catch((err) => {
        if (active) setError(err.message || "تعذر تحميل الصيدليات");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product.id]);

  // تمرير سلس إلى قسم "بدائل متاحة بنفس المادة الفعالة" عند opening من زر "البديل" في الكارت
  useEffect(() => {
    const handleScroll = () => {
      try {
        const hash = window.location.hash;
        const queryString = hash.split("?")[1] || "";
        const params = new URLSearchParams(queryString);
        if (params.get("scrollTo") === "alternatives") {
          const el = document.getElementById("pd-alternatives");
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }
        // Handle smooth scroll to pharmacies section
        if (hash === "#product-details") {
          const el = document.getElementById("pharmacies-section");
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }
      } catch {
        /* تجاهل أخطاء تحليل الرابط */
      }
    };
    // Run on mount and on hash change
    handleScroll();
    window.addEventListener("hashchange", handleScroll);
    return () => window.removeEventListener("hashchange", handleScroll);
  }, []);

  return (
    <main className="product-details-page" style={pageStyle}>
      <div className="product-details-container" style={containerStyle}>
        <header className="product-details-header" style={compactHeaderStyle}>
          <button
            type="button"
            className="back-btn"
            style={backBtnStyle}
            onClick={() => onBack?.()}
          >
            <ArrowLeft size={18} /> رجوع للمنتجات
          </button>
          <div className="breadcrumb" style={breadcrumbStyle}>
            <span style={breadcrumbItemStyle}>{product.category}</span>
            <span style={breadcrumbSepStyle}>/</span>
            <span style={breadcrumbItemStyle}>{product.subCategory}</span>
          </div>
        </header>

        {/* ===== التخطيط العلوي: 3 أعمدة (صورة | معلومات | بطاقة جانبية) ===== */}
        <div className="pd-top-grid">
          {/* العمود الأول (يمين): بطاقة صورة المنتج */}
          <div className="pd-col pd-col--image">
            <div className="product-image-frame" style={imageFrameStyle}>
              <img
                src={imageSrc}
                alt={product.name}
                style={productImageStyle}
                onError={(event) => {
                  event.target.onerror = null;
                  event.target.src = "/dawak-logo.jpg";
                }}
              />
            </div>
          </div>

          {/* العمود الثاني (منتصف): الاسم/الشركة/السعر + شبكة كروت + الوصف */}
          <div className="pd-col pd-col--info">
            <div className="product-header-row" style={headerRowStyle}>
              <h1 className="product-name" style={nameStyle}>
                {product.name}
              </h1>
              <span className="brand-badge" style={brandBadgeStyle}>
                {product.brand}
              </span>
            </div>

            <p className="product-price" style={priceStyle}>
              {money(product.price)}
            </p>

            {/* شبكة كروت مصغرة: المادة الفعالة / التركيز / الصيغة / الحجم */}
            <div className="pd-spec-grid">
              {product.activeIngredient && (
                <div className="pd-spec-chip">
                  <span className="pd-spec-chip-label">المادة الفعالة</span>
                  <strong className="pd-spec-chip-value" dir="auto">{product.activeIngredient}</strong>
                </div>
              )}
              {product.strength && (
                <div className="pd-spec-chip">
                  <span className="pd-spec-chip-label">التركيز</span>
                  <strong className="pd-spec-chip-value">{product.strength}</strong>
                </div>
              )}
              {product.form && (
                <div className="pd-spec-chip">
                  <span className="pd-spec-chip-label">الصيغة الصيدلانية</span>
                  <strong className="pd-spec-chip-value">{product.form}</strong>
                </div>
              )}
              {product.size && (
                <div className="pd-spec-chip">
                  <span className="pd-spec-chip-label">حجم العبوة</span>
                  <strong className="pd-spec-chip-value">{product.size}</strong>
                </div>
              )}
            </div>

            {/* الوصف وطريقة الاستخدام والتحذير الطبي — مضغوطة */}
            {(product.description || product.usage) && (
              <div className="pd-desc-stack">
                {product.description && (
                  <div className="pd-desc-block">
                    <span className="pd-desc-label">الوصف</span>
                    <p className="pd-desc-text" dir="auto">{product.description}</p>
                  </div>
                )}
                {product.usage && (
                  <div className="pd-desc-block">
                    <span className="pd-desc-label">طريقة الاستخدام</span>
                    <p className="pd-desc-text" dir="auto">{product.usage}</p>
                  </div>
                )}
              </div>
            )}

            {safetyWarning && (
              <div
                className={`pd-safety-note pd-safety-note--${safetyWarning.severity}`}
                role="note"
              >
                <span className="pd-safety-icon" aria-hidden="true">
                  <ShieldAlert size={16} />
                </span>
                <div>
                  <strong className="pd-safety-title">تحذير طبي للسلامة</strong>
                  <p className="pd-safety-text">{safetyWarning.warning}</p>
                </div>
              </div>
            )}

            {product.requiresPrescription && (
              <p className="prescription-note" style={prescriptionNoteStyle}>
                <PackageCheck size={14} /> هذا المنتج يتطلب وصفة طبية قبل صرفه.
              </p>
            )}
          </div>

          {/* العمود الثالث (يسار): البدائل + عداد الكمية + الأزرار */}
          <div className="pd-col pd-col--side">
            {/* قائمة البدائل السريعة (Price list) */}
            <div className="pd-side-card pd-side-card--alts" id="pd-alternatives">
              <h3 className="pd-side-title">
                <RefreshCw size={15} /> البدائل المتاحة
              </h3>
              {alternatives.length === 0 ? (
                <p className="pd-side-empty">لا توجد بدائل لنفس المادة الفعالة.</p>
              ) : (
                <ul className="pd-alt-quick-list">
                  {alternatives.map((alt) => (
                    <li key={alt.id} className="pd-alt-quick-row">
                      <button
                        type="button"
                        className="pd-alt-quick-open"
                        onClick={() => onOpenProduct?.(alt)}
                        title={`عرض تفاصيل ${alt.name}`}
                      >
                        <span className="pd-alt-quick-name" dir="auto">{alt.name}</span>
                        <span className="pd-alt-quick-price">{money(alt.price)}</span>
                      </button>
                      <button
                        type="button"
                        className="pd-alt-quick-add"
                        aria-label={`إضافة ${alt.name} للعربة`}
                        onClick={() => onAddToCart?.(alt)}
                      >
                        <Plus size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* عداد الكمية + الأزرار */}
            <div className="pd-side-card pd-side-card--actions">
              {isOutOfStock ? (
                <>
                  <button
                    type="button"
                    className="book-btn"
                    style={bookBtnStyle}
                    onClick={handleBook}
                  >
                    <CalendarPlus size={16} /> احجز المنتج
                  </button>
                  <button
                    type="button"
                    className={`pd-stock-alert-toggle${alertActive ? " is-active" : ""}`}
                    aria-pressed={alertActive}
                    onClick={toggleStockAlert}
                  >
                    <BellRing size={16} />
                    {alertActive ? "تم تفعيل إشعار التوفر ✓" : "تفعيل إشعار التوفر"}
                  </button>
                </>
              ) : (
                <>
                  <div className="pd-qty-row" style={qtyRowStyle}>
                    <span style={qtyLabelStyle}>الكمية</span>
                    <div className="pd-qty-counter" style={qtyCounterStyle}>
                      <button
                        type="button"
                        aria-label="تقليل الكمية"
                        style={qtyBtnStyle}
                        disabled={quantity <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      >
                        <Minus size={14} />
                      </button>
                      <span style={qtyValueStyle} aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        aria-label="زيادة الكمية"
                        style={qtyBtnStyle}
                        onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="add-btn"
                    style={addBtnStyle}
                    onClick={handleAddToCart}
                  >
                    <ShoppingCart size={16} /> إضافة للعربة
                  </button>
                  <button
                    type="button"
                    className="nearest-btn"
                    style={nearestBtnStyle}
                    onClick={() => setShowPharmacyPicker(true)}
                  >
                    <MapPin size={16} /> اطلب من أقرب صيدلية
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <section className="pharmacies-section" id="pharmacies-section" style={pharmaciesSectionStyle}>
          <h2 className="section-title" style={sectionTitleStyle}>
            متوفر في الصيدليات التالية
          </h2>
          {loading ? (
            <p className="loading-msg" style={loadingMsgStyle}>
              جاري تحميل توفر المنتج في الصيدليات المسجلة...
            </p>
          ) : error ? (
            <p className="error-msg" style={errorMsgStyle}>
              تعذر تحميل الصيدليات: {error}
            </p>
          ) : pharmacies.length === 0 ? (
            <p className="empty-msg" style={emptyMsgStyle}>
              غير متوفر حاليًا في الصيدليات المسجلة.
            </p>
          ) : (
            <div className="pd-pharmacy-grid">
              {pharmacies.map((ph) => {
                const qty = ph.quantity ?? 0;
                const status =
                  qty > 0
                    ? qty <= 2
                      ? "كمية محدودة"
                      : "متوفر"
                    : "غير متوفر";
                const statusColor =
                  qty > 0 ? (qty <= 2 ? "#b24636" : "#B08D56") : "#708783";
                return (
                  <div
                    key={ph.id}
                    className="pharmacy-card"
                    style={pharmacyCardStyle}
                  >
                    <div className="pharmacy-info" style={pharmacyInfoStyle}>
                      <strong style={pharmacyNameStyle}>{ph.name}</strong>
                      <span style={pharmacyAddressStyle}>
                        {ph.area}, {ph.city}
                      </span>
                    </div>
                    <div
                      className="pharmacy-status"
                      style={{ ...pharmacyStatusStyle, color: statusColor }}
                    >
                      {status}
                    </div>
                    <button
                      type="button"
                      className="order-pharmacy-btn"
                      style={{
                        ...orderPharmacyBtnStyle,
                        background: qty <= 0 ? "#e2e8f0" : "#B08D56",
                        color: qty <= 0 ? "#708783" : "#fff",
                        borderColor: qty <= 0 ? "#cbd5e1" : "#B08D56",
                        cursor: qty <= 0 ? "not-allowed" : "pointer",
                      }}
                      disabled={qty <= 0}
                      onClick={() => {
                        if (qty > 0 && onQuickOrder) {
                          onQuickOrder(product);
                          if (onBack) onBack();
                        }
                      }}
                    >
                      {qty <= 0 ? "غير متوفر" : "اطلب من هذه الصيدلية"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* نافذة اختيار أقرب صيدلية (GPS أو يدوي) مع المسافة والسعر والتوفر */}
      {showPharmacyPicker && (
        <NearestPharmacyModal
          product={product}
          onClose={() => setShowPharmacyPicker(false)}
          onSelected={(pharmacy) => {
            // 1) حفظ الصيدلية في PharmacyContext + localStorage
            savePharmacyChoice({ id: pharmacy.id, name: pharmacy.name });
            showToast(`سيتم الطلب من: ${pharmacy.name}`);
            // 2) إضافة المنتج بالكمية المحددة للسلة بسعر الصيدلية المختارة
            onAddToCart?.({
              ...product,
              quantity,
              price: pharmacy.price ?? product.price,
            });
            // 3) فتح واجهة الطلب (صفحة العربة المرتبطة بالصيدلية المختارة)
            if (onGoToCart) onGoToCart();
            else if (onBack) onBack();
          }}
        />
      )}
    </main>
  );
}
/* Inline styles aligned with DAWAK identity (index.css / ProductsPage.css) */
const pageStyle = {
  minHeight: "100vh",
  background: "transparent",
  fontFamily: '"Cairo", "Inter", sans-serif',
  color: "var(--text-primary, #123d38)",
  paddingBottom: 40,
};

const containerStyle = {
  maxWidth: 1440,
  margin: "0 auto",
  padding: "16px clamp(12px, 2vw, 28px) 0",
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const compactHeaderStyle = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  marginBottom: 0,
};

const headerStyle = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  marginBottom: 8,
};

const backBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "10px 16px",
  fontSize: 15,
  fontWeight: 700,
  color: "#047857",
  background: "#fff",
  border: "1px solid #dcebe6",
  borderRadius: 10,
  cursor: "pointer",
  boxShadow: "0 4px 12px rgba(6,72,63,.06)",
  fontFamily: 'inherit',
  transition: "background .18s ease, border-color .18s ease",
};
const breadcrumbStyle = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 14,
  color: "#4b5563",
  fontWeight: 700,
};
const breadcrumbItemStyle = { color: "#374151" };
const breadcrumbSepStyle = { margin: "0 4px", color: "#6b7280" };

const gridStyle = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "32px",
  alignItems: "start",
};

const imageColStyle = { display: "flex", flexDirection: "column", gap: 10 };
const imageFrameStyle = {
  border: "1px solid #dcebe6",
  borderRadius: 16,
  background: "#fff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
};
const productImageStyle = {
  maxWidth: 300,
  maxHeight: 300,
  width: "100%",
  objectFit: "contain",
  display: "block",
};

const infoColStyle = { display: "flex", flexDirection: "column", gap: 14 };

const headerRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  flexWrap: "wrap",
};
const nameStyle = {
  fontSize: 28,
  fontWeight: 800,
  margin: 0,
  color: "#052e1f",
  lineHeight: 1.2,
};
const brandBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "6px 12px",
  fontSize: 13,
  fontWeight: 800,
  background: "#e6f7ef",
  color: "#047857",
  border: "1px solid #b9d3cd",
  borderRadius: 8,
  marginLeft: "auto",
};

const priceStyle = {
  fontSize: 26,
  fontWeight: 800,
  color: "#047857",
  margin: 0,
};

const specTableStyle = { display: "flex", flexDirection: "column", gap: 8 };
const specRowStyle = {
  display: "flex",
  alignItems: "baseline",
  gap: 10,
  padding: "10px 14px",
  background: "#fff",
  border: "1px solid #dcebe6",
  borderRadius: 12,
};
const specLabelStyle = {
  fontSize: 13,
  fontWeight: 600,
  color: "#708783",
  minWidth: 110,
};
const specValueStyle = {
  fontSize: 14,
  fontWeight: 700,
  color: "#123d38",
  flex: 1,
};

const qtyRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  marginTop: 4,
};
const qtyLabelStyle = { fontSize: 14, fontWeight: 700, color: "#4b5563" };
const qtyCounterStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  background: "#fff",
  border: "1px solid #dcebe6",
  borderRadius: 10,
  padding: "4px 8px",
};
const qtyBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 28,
  height: 28,
  borderRadius: 8,
  border: "1px solid #dcebe6",
  background: "#f4faf7",
  color: "#047857",
  cursor: "pointer",
};
const qtyValueStyle = {
  minWidth: 28,
  textAlign: "center",
  fontSize: 16,
  fontWeight: 800,
  color: "#123d38",
};

const actionsStyle = { display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 };
const addBtnStyle = {
  flex: 1,
  minWidth: 170,
  padding: "12px 18px",
  fontSize: 15,
  fontWeight: 800,
  color: "#fff",
  background: "#047857",
  border: "1px solid #047857",
  borderRadius: 10,
  cursor: "pointer",
  fontFamily: 'inherit',
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  justifyContent: "center",
  transition: "background .18s ease, border-color .18s ease",
};
const orderBtnStyle = {
  flex: 1,
  minWidth: 170,
  padding: "12px 18px",
  fontSize: 15,
  fontWeight: 800,
  color: "#047857",
  background: "#fff",
  border: "1px solid #047857",
  borderRadius: 10,
  cursor: "pointer",
  fontFamily: 'inherit',
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  justifyContent: "center",
  transition: "background .18s ease, border-color .18s ease",
};
// زر بارز «اطلب من أقرب صيدلية» — أخضر داكن ممتلئ ليكون الأبرز
const nearestBtnStyle = {
  flexBasis: "100%",
  padding: "14px 18px",
  fontSize: 16,
  fontWeight: 800,
  color: "#fff",
  background: "linear-gradient(135deg, #047857, #059669)",
  border: "1px solid #047857",
  borderRadius: 12,
  cursor: "pointer",
  fontFamily: "inherit",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  boxShadow: "0 6px 18px rgba(6, 120, 87, .25)",
  transition: "filter .18s ease",
};

const bookBtnStyle = {
  flex: 1,
  minWidth: 170,
  padding: "12px 18px",
  fontSize: 15,
  fontWeight: 800,
  color: "#b24636",
  background: "#fff3d6",
  border: "1px solid #f5e7b3",
  borderRadius: 10,
  cursor: "pointer",
  fontFamily: 'inherit',
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  justifyContent: "center",
};

const prescriptionNoteStyle = {
  fontSize: 13,
  color: "#7a5200",
  background: "#fff3d6",
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid #f5e7b3",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const pharmaciesSectionStyle = {
  borderTop: "1px solid #dcebe6",
  paddingTop: 12,
};
const sectionTitleStyle = {
  fontSize: 18,
  fontWeight: 800,
  color: "#123d38",
  margin: "0 0 9px 0",
  display: "flex",
  alignItems: "center",
  gap: 8,
};
const pharmacyListStyle = { display: "grid", gap: 10 };
const pharmacyCardStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "8px 10px",
  background: "#fff",
  border: "1px solid #dcebe6",
  borderRadius: 12,
};
const pharmacyInfoStyle = { display: "flex", flexDirection: "column", gap: 2, flex: 1 };
const pharmacyNameStyle = { fontSize: 15, fontWeight: 800, color: "#123d38" };
const pharmacyAddressStyle = { fontSize: 13, color: "#708783" };
const pharmacyStatusStyle = {
  fontSize: 13,
  fontWeight: 800,
  whiteSpace: "nowrap",
};
const orderPharmacyBtnStyle = {
  padding: "8px 14px",
  fontSize: 13,
  fontWeight: 800,
  borderRadius: 8,
  cursor: "pointer",
  fontFamily: 'inherit',
};

const loadingMsgStyle = { color: "#708783", fontSize: 14 };
const errorMsgStyle = { color: "#b24636", fontSize: 14 };
const emptyMsgStyle = { color: "#708783", fontSize: 14 };