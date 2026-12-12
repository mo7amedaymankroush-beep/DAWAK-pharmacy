import { useEffect, useRef, useState } from "react";
import {
  CalendarPlus,
  Plus,
  Stethoscope,
} from "lucide-react";
import { drugs } from "../data/drugs";
import { useToast } from "./ToastProvider";
import { saveStockAlert } from "../utils/stockAlerts";
import { getIndication } from "../utils/productIndication";
import {
  readSession as readCustomerSession,
  requestCustomerLogin,
} from "../api/customerApi";
import { createProductReservation } from "../api/mockApi";
import { getSessionPhone } from "../api/sessionApi";
import money from "../utils/money";
import { t } from "../i18n/translations";

// بدائل متوفرة بنفس المادة الفعالة
function findAvailableAlternatives(product) {
  if (!product.activeIngredient || product.activeIngredient === "غير منطبق")
    return [];
  return drugs.filter(
    (item) =>
      item.id !== product.id &&
      item.inStock === true &&
      item.activeIngredient === product.activeIngredient,
  );
}

export default function ProductCard({
  product,
  onOpen,
  onAdd,
  onBook,
  onShowAlternatives,
  onViewAlternatives,
  chronicCategory,
  originalPrice,
  priceAfterDiscount,
  isSelectionMode = false,
  isSelected = false,
  onSelectToggle,
  onEnterSelectionMode,
  lang = "ar",
}) {
  const isEnglish = lang === "en";
  const tr = (key) => t(lang, key);
  // الاسم المعروض بحسب اللغة: الإنجليزية تعرض nameEn إن وُجد وإلا الاسم العربي
  const displayName = isEnglish && product.nameEn ? product.nameEn : product.name;
  const displayBrand = isEnglish && product.brandEn ? product.brandEn : product.brand;
  // ===== التحديد المتعدد بالضغط المطول (3 ثوانٍ) =====
  const pressTimerRef = useRef(null);
  const longPressFiredRef = useRef(false);

  function startLongPressTimer() {
    if (typeof onEnterSelectionMode !== "function") return;
    longPressFiredRef.current = false;
    clearTimeout(pressTimerRef.current);
    pressTimerRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      pressTimerRef.current = null;
      onEnterSelectionMode(product.id);
    }, 2000);
  }

  function cancelLongPressTimer() {
    clearTimeout(pressTimerRef.current);
    pressTimerRef.current = null;
  }

  useEffect(() => cancelLongPressTimer, []);

  function handleCardOpenClick() {
    // أولاً وقبل أي شرط آخر: إذا اكتمل الضغط المطول للتو، نتجاهل نقرة الرفع فورًا
    // (عند رفع اليد يُطلق onClick تلقائيًا — نصفّر الراية ونخرج حتى لا يُلغى التحديد الذي تم للتو)
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    // في وضع التحديد: الضغطة العادية تحدد / تلغي التحديد بدل فتح التفاصيل
    if (isSelectionMode && typeof onSelectToggle === "function") {
      onSelectToggle(product.id);
      return;
    }
    onOpen?.(product);
  }
  const spec =
    product.detail || `${product.strength || ""} ${product.form || ""}`.trim();
  const isOutOfStock = product.inStock === false;
  const imageSrc = product.image || `/images/clean/${product.id}.jpg`;
  const toast = useToast();
  // ظهور بطاقة طلب تفعيل التنبيهات مباشرة بعد حجز منتج غير متوفر
  const [showAlertPrompt, setShowAlertPrompt] = useState(false);
  // إشعار सफल الحجز في أسفل الشاشة (Bottom-Right Toast)
  const [showBookingToast, setShowBookingToast] = useState(false);

  // دواعي الاستعمال / الاستخدام الطبي — تُعرض كشارة واضحة
  const indication = product.indication || getIndication(product);

  const alternatives = isOutOfStock ? findAvailableAlternatives(product) : [];

  const discountBadge = originalPrice && priceAfterDiscount
    ? (
      <span className="monthly-rx-badge">
       {tr("monthlyBadge")} 🔄
      </span>
    )
    : null;

  const priceDisplay = originalPrice && priceAfterDiscount ? (
    <div className="product-pricing">
      <span className="original-price">
        {originalPrice} {tr("egp")}
      </span>
      <span className="discounted-price">
        {priceAfterDiscount} {tr("egp")}{' '}
        <small>{tr("monthlyDiscountNote")}</small>
      </span>
    </div>
  ) : (
    <span className="product-price">{money(product.price)}</span>
  );

  // حجز منتج غير متوفر مباشرة (بدون فتح نافذة الحجز ReserveModal)
  // ثم عرض إشعار النجاح في أسفل اليمين + بطاقة طلب تفعيل التنبيهات في منتصف الشاشة
  function handleBookClick(event) {
    event.stopPropagation();
    if (isSelectionMode && typeof onSelectToggle === "function") {
      onSelectToggle(product.id);
      return;
    }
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
    createProductReservation({
      drugId: product.id,
      phone,
      alertMethod: "whatsapp",
    })
      .then(() => {
        setShowBookingToast(true);
        setShowAlertPrompt(true);
      })
      .catch((err) => {
        toast(err?.message || "تعذر إتمام الحجز، حاول مرة أخرى.");
      });
  }

  // تفعيل إشعار التوفر لهذا المنتج وحفظه في stockAlerts ليظهر في «إشعارات التوفر» بـ «حجوزاتي»
  function handleEnableAlert() {
    saveStockAlert({ drug: product });
    setShowAlertPrompt(false);
    toast(tr("alertsEnabled"));
  }

  function handlePromptLater() {
    setShowAlertPrompt(false);
  }

  return (
    <div>
    <article
      className={`product-card select-none${isSelectionMode ? " is-in-selection" : ""}${isSelected ? " is-selected" : ""}`}
    >
      {/* مربع التحديد أعلى يسار الكارت — يظهر فقط في وضع التحديد */}
      {isSelectionMode && (
        <button
          type="button"
          className="product-select-checkbox"
          aria-pressed={isSelected}
          aria-label={isSelected ? `إلغاء تحديد ${product.name}` : `تحديد ${product.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onSelectToggle?.(product.id);
          }}
        >
          {isSelected ? "✓" : ""}
        </button>
      )}
      <div
        className="product-card-open"
        role="button"
        tabIndex={0}
        aria-label={
          isSelectionMode
            ? isSelected ? `إلغاء تحديد ${product.name}` : `تحديد ${product.name}`
            : `عرض تفاصيل ${product.name}`
        }
        onClick={handleCardOpenClick}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleCardOpenClick();
          }
        }}
        onMouseDown={startLongPressTimer}
        onMouseUp={cancelLongPressTimer}
        onMouseLeave={cancelLongPressTimer}
        onTouchStart={startLongPressTimer}
        onTouchEnd={cancelLongPressTimer}
        onTouchCancel={cancelLongPressTimer}
        onTouchMove={cancelLongPressTimer}
      >
        <div className="product-image-wrapper">
          <img
            src={imageSrc}
            alt={product.name}
            draggable={false}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "/dawak-logo.jpg";
            }}
          />
        </div>

        <div className="product-info">
          {/* 1) اسم المنتج */}
          <strong className="product-name" dir="auto">{displayName}</strong>

          {/* شارة المادة الفعالة */}
          {product.activeIngredient &&
            product.activeIngredient !== "غير منطبق" && (
              <span className="product-ingredient-tag" title={tr("activeIngredientLabel")} dir="auto">
                {tr("activeIngredientLabel")} <bdi>{product.activeIngredient}</bdi>
              </span>
            )}

          {/* 2) الاستخدام الطبي / دواعي الاستعمال */}
          {indication && (
            <span className="product-indication" title="دواعي الاستعمال" dir="auto">
              <Stethoscope size={12} aria-hidden="true" />
              <bdi>{indication}</bdi>
            </span>
          )}

          {/* الماركة */}
          <span className="product-brand" dir="auto">{displayBrand}</span>

          {isOutOfStock && (
            <span className="product-stock-tag">{tr("outOfStockTag")}</span>
          )}
        </div>
      </div>

      {/* منطقة الأزرار السفلية: ثابتة في الأسفل وبنفس الارتفاع في كل البطاقات */}
      <div className="product-footer">
        <div className="product-footer-price">{priceDisplay}</div>

        {product.inStock ? (
          <div className="product-footer-actions">
            <button
              className="product-add-button"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (isSelectionMode && typeof onSelectToggle === "function") {
                  onSelectToggle(product.id);
                  return;
                }
                onAdd?.(product);
                if (!onAdd) toast(`تم إضافة ${product.name} للعربة`);
              }}
            >
              <Plus size={16} /> {tr("addToCart")}
            </button>
          </div>
        ) : (
          <div className="product-footer-actions product-book-row">
            <button
              className="product-book-button"
              type="button"
              aria-label={`احجز ${product.name}`}
              onClick={handleBookClick}
            >
              <CalendarPlus size={16} /> {tr("book")}
            </button>

            <button
              className="product-alternative-button"
              type="button"
              disabled={alternatives.length === 0}
              aria-label={
                alternatives.length > 0
                  ? `عرض البدائل المتاحة لـ ${product.name}`
                  : tr("noAlternatives")
              }
              title={
                alternatives.length > 0
                  ? `عرض البدائل المتاحة لـ ${product.name} (${alternatives.length})`
                  : tr("noAlternatives")
              }
              onClick={(event) => {
                event.stopPropagation();
                if (alternatives.length === 0) {
                  toast(tr("noAlternatives"));
                  return;
                }
                if (onViewAlternatives) {
                  onViewAlternatives(product);
                  return;
                }
                onShowAlternatives?.(product, alternatives);
              }}
            >
              {tr("alternative")}
            </button>
          </div>
        )}

      </div>
    </article>

    {/* إشعار نجاح الحجز — منبثق من أسفل اليمين (Bottom-Right Toast) */}
    {showBookingToast && (
      <div
        className="booking-success-toast"
        role="status"
        aria-live="polite"
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          zIndex: 9999,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 10,
          pointerEvents: "auto",
        }}
      >
        <div
          className="booking-toast-card"
          style={{
            background: "#fff",
            border: "1px solid #dcebe6",
            borderRadius: 12,
            padding: "16px 18px",
            boxShadow: "0 8px 24px rgba(18,61,56,0.12)",
            minWidth: 260,
            display: "flex",
            flexDirection: "column",
            gap: 10,
            fontFamily: ' "Cairo", "Inter", sans-serif ',
          }}
        >
          <p
            className="booking-toast-message"
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 700,
              color: "#123d38",
              textAlign: "right",
            }}
          >
            {tr("bookedSuccess")}
          </p>
          <button
            type="button"
            className="booking-toast-btn"
            style={{
              background: "#123d38",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "8px 14px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              alignSelf: "flex-start",
              fontFamily: ' "Cairo", "Inter", sans-serif ',
            }}
            onClick={() => {
              setShowBookingToast(false);
              window.location.hash = "#reservations";
            }}
          >
            {tr("goToReservations")}
          </button>
        </div>
      </div>
    )}

    {/* بطاقة طلب تفعيل التنبيهات — منبثقة مستقلة في منتصف الشاشة */}
    {showAlertPrompt && (
      <div
        className="alert-prompt-overlay"
        onClick={handlePromptLater}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 10000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(18,61,56,0.35)",
          backdropFilter: "blur(4px)",
        }}
      >
        <div
          className="alert-prompt-card"
          onClick={(event) => event.stopPropagation()}
          style={{
            background:
              "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)",
            border: "1.5px solid #F59E0B",
            borderRadius: 16,
            padding: "24px 28px",
            boxShadow: "0 10px 30px rgba(18,61,56,0.18)",
            textAlign: "center",
            maxWidth: 340,
            width: "90%",
            fontFamily: ' "Cairo", "Inter", sans-serif ',
          }}
        >
          <p
            id="product-alert-title"
            className="alert-prompt-message"
            style={{
              margin: "0 0 20px 0",
              fontSize: 16,
              fontWeight: 800,
              color: "#7a4a00",
              lineHeight: 1.5,
            }}
          >
            {tr("enableAlertsTitle")}
          </p>
          <div className="alert-prompt-actions" style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button
              type="button"
              className="alert-prompt-activate"
              style={{
                background: "#F59E0B",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: "10px 20px",
                fontSize: 15,
                fontWeight: 800,
                cursor: "pointer",
                flex: 1,
                fontFamily: ' "Cairo", "Inter", sans-serif ',
              }}
              onClick={(event) => {
                event.stopPropagation();
                handleEnableAlert();
              }}
            >
              {tr("enableAlertsActivate")}
            </button>
            <button
              type="button"
              className="alert-prompt-later"
              style={{
                background: "transparent",
                color: "#7a4a00",
                border: "1.5px solid #F59E0B",
                borderRadius: 10,
                padding: "10px 20px",
                fontSize: 15,
                fontWeight: 800,
                cursor: "pointer",
                flex: 1,
                fontFamily: ' "Cairo", "Inter", sans-serif ',
              }}
              onClick={(event) => {
                event.stopPropagation();
                handlePromptLater();
              }}
            >
              {tr("enableAlertsLater")}
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
