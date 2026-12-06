import { useEffect, useState } from "react";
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
}) {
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
       صرف شهري منتظم 🔄
      </span>
    )
    : null;

  const priceDisplay = originalPrice && priceAfterDiscount ? (
    <div className="product-pricing">
      <span className="original-price">
        {originalPrice} ج.م
      </span>
      <span className="discounted-price">
        {priceAfterDiscount} ج.م{' '}
        <small>خصم 5% للصرف الشهري</small>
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
    <article className="product-card">
      <div
        className="product-card-open"
        role="button"
        tabIndex={0}
        aria-label={`عرض تفاصيل ${product.name}`}
        onClick={() => onOpen?.(product)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen?.(product);
          }
        }}
      >
        <div className="product-image-wrapper">
          <img
            src={imageSrc}
            alt={product.name}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "/dawak-logo.jpg";
            }}
          />
        </div>

        <span className="product-info">
          {product.isOffer && <span className="product-offer-tag">عرض</span>}

          {/* 1) اسم المنتج */}
          <strong className="product-name" dir="auto">{product.name}</strong>
          <span className="product-brand" dir="auto">{product.brand}</span>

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
              <span className="product-ingredient-tag" title="المادة الفعالة" dir="auto">
                المادة الفعالة: <bdi>{product.activeIngredient}</bdi>
              </span>
            )}

          {isOutOfStock && (
            <span className="product-stock-tag">غير متوفر حاليًا</span>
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
                onAdd?.(product);
                if (!onAdd) toast(`تم إضافة ${product.name} للعربة`);
              }}
            >
              <Plus size={16} /> إضافة للعربة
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
              <CalendarPlus size={16} /> احجز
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
                {alertActive ? "مفعّل" : "تنبيه"}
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
