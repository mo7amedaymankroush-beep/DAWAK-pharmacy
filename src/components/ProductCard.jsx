import { useEffect, useRef } from "react";
import {
  CalendarPlus,
  Plus,
} from "lucide-react";
import { drugs } from "../data/drugs";
import { useBookingNotifications, useToast } from "./ToastProvider";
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
  const { showBookingNotifications } = useBookingNotifications();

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

  // حجز منتج غير متوفر مباشرة (بدون فتح نافذة الحجز ReserveModal)،
  // ثم عرض إشعاري الحجز والتنبيهات عبر المكوّن العام لجميع بطاقات المنتجات.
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
        showBookingNotifications(product, lang);
      })
      .catch((err) => {
        toast(err?.message || "تعذر إتمام الحجز، حاول مرة أخرى.");
      });
  }



  return (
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
          {/* 1) اسم المنتج: مساحة ثابتة تكفي سطرين */}
          <strong className="product-name" dir="auto"><span>{displayName}</span></strong>

          {/* 2) المادة الفعالة: الخانة موجودة دائماً للمحافظة على المحاذاة */}
          <div className="product-ingredient-slot">
            {product.activeIngredient && product.activeIngredient !== "غير منطبق" && (
              <span className="product-ingredient-tag" title={tr("activeIngredientLabel")} dir="auto">
                <span className="product-ingredient-label">{tr("activeIngredientLabel")}</span>
                <bdi>{product.activeIngredient}</bdi>
              </span>
            )}
          </div>

          {/* 3) دواعي الاستعمال — نص فقط دون أيقونات */}
          <div className="product-indication-slot">
            {indication && (
              <span className="product-indication" title="دواعي الاستعمال" dir="auto">
                <bdi>{indication}</bdi>
              </span>
            )}
          </div>

          {/* 4) الشركة / الماركة */}
          <div className="product-brand-slot">
            {displayBrand && <span className="product-brand" dir="auto">{displayBrand}</span>}
          </div>
        </div>
      </div>

      {/* منطقة الأزرار السفلية: ثابتة في الأسفل وبنفس الارتفاع في كل البطاقات */}
      <div className="product-footer">
        <div className="product-footer-stock-slot">
          {isOutOfStock && <span className="product-stock-tag">{tr("outOfStockTag")}</span>}
        </div>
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
  );
}
