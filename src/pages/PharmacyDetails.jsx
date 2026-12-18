import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Clock3, MapPin, PackageCheck, Phone, Pill, Search, ShoppingBag, Star, Store, Truck } from "lucide-react";
import { getPharmacyDetails } from "../api/pharmaciesApi";
import { readSession as readCustomerSession, requestCustomerLogin } from "../api/customerApi";
import { reserveProductNow } from "../utils/reserveDirectly";
import { getSessionPhone } from "../api/sessionApi";
import { distanceBetween } from "../utils/locationUtils";
import { useToast } from "../components/ToastProvider";
import "../components/pharmacies.css";

const openingLabels = { open: "مفتوحة الآن", closed: "مغلقة الآن", unknown: "ساعات العمل غير متاحة" };
const weekdayNames = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export default function PharmacyDetails({ pharmacyId, onBack, onOrderFromPharmacy, isQuickOrder = false, userLocation, onChangePharmacy, onAddToCart }) {
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedProduct, setExpandedProduct] = useState(null);
  const [showProducts, setShowProducts] = useState(false);
  const showToast = useToast();
  const requestId = useRef(0);
  const inventorySearchRef = useRef(null);

  const scrollToInventorySearch = () => {
    setShowProducts(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const panel = document.getElementById("pharmacy-inventory-panel");
        panel?.scrollIntoView({ behavior: "smooth", block: "start" });
        inventorySearchRef.current?.focus({ preventScroll: true });
      });
    });
  };

  const startReserve = async (target) => {
    const session = readCustomerSession();
    if (!session?.customerId) {
      requestCustomerLogin();
      return;
    }
    const drug = target.drug;
    const phone = session.phone || getSessionPhone() || "";
    if (!phone) {
      requestCustomerLogin();
      return;
    }
    try {
      await reserveProductNow({ drugId: drug.id });
      showToast(`تم حجز ${drug.name} بنجاح · سيظهر في «حجوزاتي»`);
      window.location.hash = "#reservations?tab=reservations";
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      showToast(err?.message || "تعذر إتمام الحجز، حاول مرة أخرى.");
    }
  };

  useEffect(() => {
    setShowProducts(isQuickOrder);
    setQuery("");
    setExpandedProduct(null);
  }, [pharmacyId, isQuickOrder]);

  useEffect(() => {
    const currentRequest = ++requestId.current;
    let cancelled = false;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(async () => {
      try {
        const result = await getPharmacyDetails(pharmacyId, query);
        if (!cancelled && currentRequest === requestId.current) setData(result);
      } catch {
        if (!cancelled && currentRequest === requestId.current) setError("تعذر تحميل بيانات الصيدلية. حاول مرة أخرى.");
      } finally {
        if (!cancelled && currentRequest === requestId.current) setLoading(false);
      }
    }, query ? 180 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pharmacyId, query]);

  if (loading && !data) return <main className="pharmacy-details-page"><p className="pharmacy-state">جارٍ تحميل بيانات الصيدلية...</p></main>;
  if (error && !data) return <main className="pharmacy-details-page"><p className="pharmacy-state pharmacy-error" role="alert">{error}</p><button className="pharmacy-back-button" onClick={onBack}><ArrowRight size={17} />رجوع</button></main>;

  const pharmacy = data?.pharmacy;
  const pharmacyDistance = userLocation?.mode === "gps" && Number.isFinite(pharmacy?.latitude) && Number.isFinite(pharmacy?.longitude)
    ? distanceBetween(userLocation.latitude, userLocation.longitude, pharmacy.latitude, pharmacy.longitude)
    : null;

  return (
    <main className="pharmacy-details-page">
      <div className="pharmacy-details-topbar">
        <button className="pharmacy-back-button" type="button" onClick={onBack}><ArrowRight size={17} />الرجوع لقائمة الصيدليات</button>
      </div>

      <section className="pharmacy-details-hero">
        <header className="pharmacy-details-header">
          <span className="pharmacy-details-logo"><Store size={30} /></span>
          <div className="pharmacy-details-title-group">
            <span className="pharmacy-demo-label">بيانات تجريبية</span>
            <h1>{pharmacy?.name}</h1>
            <p><MapPin size={16} />{pharmacy?.address} {pharmacy?.governorate ? `· ${pharmacy.governorate}` : ""}</p>
          </div>
        </header>

        <div className="pharmacy-details-facts">
          <span className="pharmacy-fact-badge"><Clock3 size={15} />{openingLabels[pharmacy?.openingStatus] || openingLabels.unknown}</span>
          {isQuickOrder && <span className="pharmacy-fact-badge"><MapPin size={15} />{pharmacyDistance == null ? "المسافة غير محددة" : pharmacyDistance < 1000 ? `${Math.round(pharmacyDistance)} م` : `${(pharmacyDistance / 1000).toFixed(1)} كم`}</span>}
          <span className="pharmacy-fact-badge pharmacy-rating-fact"><Star size={15} />التقييم: 4.{5 + (Number(pharmacyId) % 5)} / 5</span>
          <span className="pharmacy-fact-badge"><Truck size={15} />{pharmacy?.delivery?.available ? `توصيل خلال ${pharmacy.delivery.estimatedMinutes || 90} دقيقة` : "استلام من الصيدلية"}</span>
          {pharmacy?.phone ? (
            <a className="pharmacy-fact-badge" href={`tel:${pharmacy.phone}`}><Phone size={15} />{pharmacy.phone}</a>
          ) : (
            <span className="pharmacy-fact-badge"><Phone size={15} />رقم التواصل غير متاح</span>
          )}
          <span className="pharmacy-fact-badge"><PackageCheck size={15} />{pharmacy?.availableProductCount || 0} منتجات متاحة</span>
        </div>

        {isQuickOrder && <div className="quick-pharmacy-selection-banner"><div><strong>الصيدلية المختارة لطلبك</strong><span>توصيل متوقع خلال {pharmacy?.delivery?.estimatedMinutes || 90} دقيقة · رسوم التوصيل {pharmacy?.delivery?.fee || 0} ج.م</span></div><button type="button" onClick={onChangePharmacy}>تغيير الصيدلية</button></div>}
        {isQuickOrder && <div className="quick-pharmacy-selection-note">السلة مرتبطة بهذه الصيدلية؛ سيظهر تنبيه عند محاولة إضافة منتج من صيدلية مختلفة.</div>}

        <div className="pharmacy-details-actions">
          {isQuickOrder && <button type="button" className="pharmacy-order-cta" onClick={scrollToInventorySearch}><ShoppingBag size={18} />تصفح المنتجات وأضف للسلة</button>}
          {onOrderFromPharmacy && pharmacy && !isQuickOrder && (
            <button
              type="button"
              className="pharmacy-order-cta"
              onClick={() => onOrderFromPharmacy(pharmacy)}
            >
              <ShoppingBag size={18} />
              اطلب من هذه الصيدلية
            </button>
          )}

          {!isQuickOrder && <button
            type="button"
            className={`pharmacy-browse-toggle ${showProducts ? "is-open" : ""}`}
            aria-expanded={showProducts}
            aria-controls="pharmacy-inventory-panel"
            onClick={() => setShowProducts((prev) => !prev)}
          >
            <span>تصفح المنتجات</span>
            <ChevronDown size={18} className="pharmacy-browse-chevron" />
          </button>}
        </div>
      </section>

      {showProducts && (
        <section id="pharmacy-inventory-panel" className="pharmacy-inventory-section">
          <div className="pharmacy-inventory-heading">
            <div><span className="section-kicker">قائمة المنتجات</span><h2>مخزون الصيدلية</h2></div>
            <label className="pharmacy-inventory-search">
              <Search size={17} />
              <input ref={inventorySearchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث داخل المخزون..." aria-label="ابحث داخل مخزون الصيدلية" />
            </label>
          </div>

          {loading && <p className="pharmacy-state" role="status">جارٍ تحديث المخزون...</p>}
          {error && <p className="pharmacy-state pharmacy-error" role="alert">{error}</p>}
          {!loading && !error && data?.products.length === 0 && <p className="pharmacy-state pharmacy-empty">لا توجد منتجات مطابقة في مخزون هذه الصيدلية.</p>}
          {!loading && !error && data?.products.length > 0 && (
            <div className="pharmacy-inventory-list">
              {data.products.map((product) => (
                <article className="pharmacy-inventory-item" key={product.inventoryId}>
                  <div className="pharmacy-inventory-card-top">
                    <span className="pharmacy-product-icon">{product.image ? <img src={product.image} alt="" /> : <Pill size={24} />}</span>
                    <span className={product.isAvailable ? "inventory-availability available" : "inventory-availability unavailable"}>
                      {product.isAvailable ? `متوفر · الكمية ${product.quantity}` : "غير متوفر حاليًا"}
                    </span>
                  </div>

                  <div className="pharmacy-inventory-product">
                    <h3>{product.name}</h3>
                    <p>{product.detail || `${product.strength} · ${product.form}`}</p>
                    {expandedProduct === product.inventoryId && (
                      <div className="pharmacy-product-extra">
                        <p>{product.description || "لا توجد تفاصيل إضافية لهذا المنتج."}</p>
                        <span>المادة الفعالة: {product.activeIngredient}</span>
                      </div>
                    )}
                  </div>

                  <div className="pharmacy-inventory-actions">
                    <strong>{Number(product.price).toLocaleString("ar-EG")} ج.م</strong>
                    <div className="pharmacy-inventory-buttons">
                      <button type="button" className="pharmacy-text-button" onClick={() => setExpandedProduct((current) => current === product.inventoryId ? null : product.inventoryId)}>
                        {expandedProduct === product.inventoryId ? "إخفاء التفاصيل" : "تفاصيل المنتج"}
                      </button>
                      {isQuickOrder ? (
                        <button type="button" className={`pharmacy-reserve-button pharmacy-cart-add${product.isAvailable ? " is-available" : " is-unavailable"}`} disabled={!product.isAvailable} onClick={() => onAddToCart?.(product, pharmacy)}>
                          {product.isAvailable ? "إضافة للعربة" : "غير متوفر"}
                        </button>
                      ) : (
                        <button type="button" className="pharmacy-reserve-button" onClick={() => startReserve({ drug: product, pharmacy })}>
                          {product.isAvailable ? "احجز" : "اطلب عند التوفر"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {pharmacy?.openingHours && (
        <section className="pharmacy-hours">
          <h2>مواعيد العمل</h2>
          <div>
            {Object.entries(pharmacy.openingHours).map(([day, hours]) => (
              <p key={day}>
                <strong>{weekdayNames[Number(day)] || day}</strong>
                <span>{hours?.open && hours?.close ? `${hours.open} - ${hours.close}` : "مغلق"}</span>
              </p>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}