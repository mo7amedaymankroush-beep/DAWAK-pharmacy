import { useEffect, useRef, useState } from "react";
import {
  CalendarPlus,
  Plus,
  Lightbulb,
  Bell,
  BellRing,
  Stethoscope,
} from "lucide-react";
import { drugs } from "../data/drugs";
import { useToast } from "./ToastProvider";
import {
  isAlertActive,
  saveStockAlert,
  removeStockAlert,
  subscribeStockAlerts,
} from "../utils/stockAlerts";
import { getIndication } from "../utils/productIndication";
import {
  readSession as readCustomerSession,
  requestCustomerLogin,
} from "../api/customerApi";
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
  const [alertActive, setAlertActive] = useState(() =>
    isAlertActive(product.id),
  );
  const toast = useToast();

  // مزامنة حالة الجرس مع أي تغيير (من بطاقة أخرى أو من صفحة «حجوزاتي»)
  useEffect(() => {
    setAlertActive(isAlertActive(product.id));
    return subscribeStockAlerts(() => setAlertActive(isAlertActive(product.id)));
  }, [product.id]);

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

  // تفعيل/إلغاء إشعار التوفر من زر الجرس
  function toggleAlert(event) {
    event.stopPropagation();
    if (alertActive) {
      removeStockAlert(product.id);
      setAlertActive(false);
      toast("تم إلغاء تنبيه توفر المنتج 🔕");
      return;
    }
    saveStockAlert({ drug: product });
    setAlertActive(true);
    toast("تم تفعيل إشعارات للمنتج، حين توفره ستتلقى رسالة 🔔");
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

        <span className="product-info">
          {product.isOffer && <span className="product-offer-tag">{tr("offerTag")}</span>}

          {/* 1) اسم المنتج */}
          <strong className="product-name" dir="auto">{displayName}</strong>
          <span className="product-brand" dir="auto">{displayBrand}</span>

          {/* 2) الاستخدام الطبي / دواعي الاستعمال */}
          {indication && (
            <span className="product-indication" title="دواعي الاستعمال" dir="auto">
              <Stethoscope size={12} aria-hidden="true" />
              <bdi>{indication}</bdi>
            </span>
          )}

          <span className="product-spec" dir="auto"><bdi>{spec}</bdi></span>

          {/* شارة المادة الفعالة */}
          {product.activeIngredient &&
            product.activeIngredient !== "غير منطبق" && (
              <span className="product-ingredient-tag" title={tr("activeIngredientLabel")} dir="auto">
                {tr("activeIngredientLabel")} <bdi>{product.activeIngredient}</bdi>
              </span>
            )}

          {isOutOfStock && (
            <span className="product-stock-tag">{tr("outOfStockTag")}</span>
          )}

          {discountBadge}

          {/* وهمي: يحتفظ بمساحة شارة التوفر حتى يتساوى ارتفاع البطاقتين */}
          {!isOutOfStock && !discountBadge && (
            <span className="product-stock-tag-placeholder" aria-hidden="true">
              &nbsp;
            </span>
          )}
        </span>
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
              onClick={(event) => {
                event.stopPropagation();
                if (onBook) {
                  onBook(product);
                } else {
                  const session = readCustomerSession();
                  if (!session?.customerId) {
                    requestCustomerLogin();
                    return;
                  }
                }
              }}
            >
              <CalendarPlus size={16} /> {tr("book")}
            </button>

            <button
              className={`product-bell-button${alertActive ? " is-active" : ""}`}
              type="button"
              aria-pressed={alertActive}
              aria-label={
                alertActive
                  ? `إلغاء تنبيه التوفر لـ ${product.name}`
                  : `تفعيل إشعار التوفر لـ ${product.name}`
              }
              title={alertActive ? "إشعار التوفر مفعّل" : "بلغني عند التوفر"}
              onClick={toggleAlert}
            >
              {alertActive ? <BellRing size={17} /> : <Bell size={17} />}
              <span className="product-bell-label">
                {alertActive ? tr("bellActive") : tr("bellAlert")}
              </span>
            </button>
          </div>
        )}

        {isOutOfStock && (
          <button
            className="product-alternatives-button"
            type="button"
            disabled={alternatives.length === 0}
            aria-hidden={alternatives.length === 0}
            tabIndex={alternatives.length === 0 ? -1 : 0}
            aria-label={`عرض البدائل المتاحة لـ ${product.name}`}
            onClick={() => onShowAlternatives?.(product, alternatives)}
          >
            {alternatives.length > 0 && (
              <>
                <Lightbulb size={16} />
                💡 عرض البدائل المتاحة ({alternatives.length})
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
}
