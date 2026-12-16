import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  PackageCheck,
  ShoppingCart,
  CalendarPlus,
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
import { useToast } from "../components/ToastProvider";
import money from "../utils/money";
import { getDrugSafetyWarning, getSameIngredientAlternatives } from "../utils/drugSafety";
import { readSession as readCustomerSession, requestCustomerLogin } from "../api/customerApi";
import { reserveProductNow } from "../utils/reserveDirectly";
import { getSessionPhone } from "../api/sessionApi";

export default function ProductDetailsPage({
  product,
  onBack,
  onAddToCart,
  onQuickOrder,
  onOpenProduct,
}) {
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const showToast = useToast();

  // إضافة للعربة: App يُظهر إشعار «تمت إضافة المنتج إلى العربة بنجاح» ثم نرجع
  function handleAddToCart() {
    onAddToCart?.(product);
    if (onBack) onBack();
  }

  // احجز المنتج مباشرة: يُسجل الحجز باسم المستخدم ورقمه المسجلين في الحساب،
  // ثم يوجّه المستخدم لصفحة «حجوزاتي» مع إشعار تأكيد سريع (بدون نافذة منبثقة).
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
      showToast(`تم حجز ${product?.name || "المنتج"} بنجاح · سيظهر في «حجوزاتي»`);
      window.location.hash = "#reservations?tab=reservations";
      window.scrollTo({ top: 0, behavior: "smooth" });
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
        <header className="product-details-header" style={headerStyle}>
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

        <div className="product-details-grid" style={gridStyle}>
          <div className="product-details-image-col" style={imageColStyle}>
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

          <div className="product-details-info-col" style={infoColStyle}>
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

            <div className="spec-table" style={specTableStyle}>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>القسم</span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.category}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>
                  التصنيف الفرعي
                </span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.subCategory}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>
                  المادة الفعالة
                </span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.activeIngredient}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>التركيز</span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.strength}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>
                  الصيغة الصيدلانية
                </span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.form}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>
                  حجم العبوة
                </span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.size}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>
                  دواعى الاستعمال
                </span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.description}
                </strong>
              </div>
              <div className="spec-row" style={specRowStyle}>
                <span className="spec-label" style={specLabelStyle}>
                  طريقة الاستخدام
                </span>
                <strong className="spec-value" style={specValueStyle}>
                  {product.usage}
                </strong>
              </div>
            </div>

            {/* مربع تنبيه طبي مختصر أسفل طريقة الاستخدام */}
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

            <div className="product-actions" style={actionsStyle}>
              {isOutOfStock ? (
                <button
                  type="button"
                  className="book-btn"
                  style={bookBtnStyle}
                  onClick={handleBook}
                >
                  <CalendarPlus size={16} /> احجز المنتج
                </button>
              ) : (
                <>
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
                    className="order-btn"
                    style={orderBtnStyle}
                    onClick={handleQuickOrder}
                  >
                    <MapPin size={16} /> اطلب الآن
                  </button>
                </>
              )}
            </div>

            {product.requiresPrescription && (
              <p className="prescription-note" style={prescriptionNoteStyle}>
                <PackageCheck size={14} /> هذا المنتج يتطلب وصفة طبية قبل صرفه.
              </p>
            )}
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
            <div className="pharmacy-list" style={pharmacyListStyle}>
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

        {/* قسم البدائل المتاحة بنفس المادة الفعالة */}
        {alternatives.length > 0 && (
          <section className="pd-alternatives-section" id="pd-alternatives">
            <h2 className="section-title" style={sectionTitleStyle}>
              <RefreshCw size={16} /> بدائل متاحة بنفس المادة الفعالة
            </h2>
            <p className="pd-alternatives-sub">
              منتجات تحتوي على نفس المادة الفعالة ({product.activeIngredient})
              — اختر البديل المناسب لك.
            </p>
            <ul className="pd-alternatives-list">
              {alternatives.map((alt) => (
                <li key={alt.id} className="pd-alt-card">
                  <span className="pd-alt-icon" aria-hidden="true">
                    <Pill size={18} />
                  </span>
                  <div className="pd-alt-info">
                    <strong className="pd-alt-name" dir="auto">
                      {alt.name}
                    </strong>
                    <span className="pd-alt-brand" dir="auto">
                      {alt.brand}
                    </span>
                    <span className="pd-alt-price">{money(alt.price)}</span>
                  </div>
                  <div className="pd-alt-actions">
                    {onOpenProduct && (
                      <button
                        type="button"
                        className="pd-alt-btn pd-alt-btn--ghost"
                        onClick={() => onOpenProduct(alt)}
                      >
                        <Eye size={14} /> معاينة
                      </button>
                    )}
                    <button
                      type="button"
                      className="pd-alt-btn pd-alt-btn--primary"
                      onClick={() => onAddToCart?.(alt)}
                    >
                      <Plus size={14} /> إضافة للعربة
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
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
  maxWidth: 1200,
  margin: "0 auto",
  padding: "24px clamp(16px, 4vw, 40px) 0",
  display: "flex",
  flexDirection: "column",
  gap: 24,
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
  paddingTop: 20,
};
const sectionTitleStyle = {
  fontSize: 18,
  fontWeight: 800,
  color: "#123d38",
  margin: "0 0 14px 0",
  display: "flex",
  alignItems: "center",
  gap: 8,
};
const pharmacyListStyle = { display: "grid", gap: 10 };
const pharmacyCardStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "12px 16px",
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