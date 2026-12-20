import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, Ban, Check, CheckCircle2, Clock3, Gift, MapPin, MessageSquareWarning, Minus, PackageCheck, Pill, Plus, ShieldAlert, ShieldCheck, ShoppingBag, Stethoscope, Store, Trash2, LayoutGrid, ListOrdered, History, ChevronRight, Truck } from "lucide-react";
import { Repeat, UserRound } from "lucide-react";
import { getCustomerOrders, getCheckoutPharmacyOptions } from "../api/ordersApi";
import { normalizePhone } from "../api/sessionApi";
import {
  readSession as readCustomerSession,
  CHECKOUT_AUTH_REQUIRED_MESSAGE,
  AUTH_REQUIRED_MESSAGE,
  requestCustomerLogin,
} from "../api/customerApi";
import { useToast } from "../components/ToastProvider";
import { ORDER_STATUS_LABELS as statusLabels } from "../utils/statusLabels";
import { handleWhatsAppSupport } from "../components/WhatsAppSupport";
import { checkCartInteractions, buildConsultationQuestion } from "../utils/drugInteractions";
import { calculateLoyaltyDiscount, getCustomerLoyaltyStatus } from "../utils/loyaltyProgram";
import { analyzeCartDistribution } from "../services/smartOrderService";
import { usePharmacy } from "../context/PharmacyContext";
import "./CartPage.css";

const currency = (amount) => `${Number(amount || 0).toLocaleString("ar-EG")} ج.م`;

function readMonthlyRxDraft() {
  try {
    const parsed = JSON.parse(localStorage.getItem("dawak-monthly-rx") || "null");
    return parsed && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

function saveMonthlyRx(rx) {
  try {
    localStorage.setItem("dawak-monthly-rx", JSON.stringify(rx));
  } catch {
    /* التخزين غير متاح */
  }
}

export default function CartPage({
  cart,
  lang = "ar",
  subtotal,
  deliveryFee,
  discount,
  total,
  onChangeQuantity,
  onRemove,
  onCheckout,
  submitting,
  checkoutError,
  orderConfirmation,
  orderSource = "cart",
  customerId = "",
  initialPharmacyId = null,
  selectedPharmacyName = "",
  userLocation = null,
  onRequestLocation,
  onSelectPharmacy,
  onClearSelectedPharmacy,
  customerPhone = "",
  customerName = "",
  customerAddress = "",
  onBack,
  onTrackOrder,
  onContinueShopping,
  onConsultPharmacist,
  isLoggedIn = false,
  onOpenLogin,
}) {
  const isEnglish = lang === "en";
  const { userLocation: contextLocation, orderPharmacy } = usePharmacy();
  const activeLocation = userLocation || contextLocation || {};
  const toast = useToast();
  const session = readCustomerSession();
  const isUserLoggedIn = Boolean(isLoggedIn || session?.customerId || customerId);

  function requireCheckoutLogin() {
    const msg = CHECKOUT_AUTH_REQUIRED_MESSAGE;
    toast(msg);
    if (onOpenLogin) {
      onOpenLogin(msg);
    } else {
      requestCustomerLogin(msg);
    }
  }

  function handleCheckoutClick(event) {
    if (!isUserLoggedIn) {
      event.preventDefault();
      event.stopPropagation();
      requireCheckoutLogin();
    }
  }

  const [customer, setCustomer] = useState({
    name: customerName,
    phone: customerPhone,
    address: customerAddress,
  });
  const [monthlyRepeat, setMonthlyRepeat] = useState(false);
  const [pharmacyOptions, setPharmacyOptions] = useState([]);
  const [distribution, setDistribution] = useState({ options: [], completePharmacy: null, splitPharmacies: [], missingItems: [] });
  const [distributionMode, setDistributionMode] = useState("");
  const [splitAccepted, setSplitAccepted] = useState(false);
  const [pharmacyLoading, setPharmacyLoading] = useState(false);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(initialPharmacyId ? Number(initialPharmacyId) : Number(orderPharmacy?.id) || null);

  useEffect(() => {
    if (orderPharmacy?.id) setSelectedPharmacyId(Number(orderPharmacy.id));
  }, [orderPharmacy?.id]);

  // مزامنة الصيدلية المختارة حديثًا (من «اطلب من أقرب صيدلية») مع العربة
  useEffect(() => {
    if (initialPharmacyId) setSelectedPharmacyId(Number(initialPharmacyId));
  }, [initialPharmacyId]);
  const [pharmacyPickerOpen, setPharmacyPickerOpen] = useState(false);
  const [pharmacyError, setPharmacyError] = useState("");
  const [loyaltyTick, setLoyaltyTick] = useState(0);

  useEffect(() => {
    const refreshLoyalty = () => setLoyaltyTick((tick) => tick + 1);
    const onStorage = (event) => {
      if (event.key === "dawak-orders") refreshLoyalty();
    };
    window.addEventListener("dawak:orders-updated", refreshLoyalty);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("dawak:orders-updated", refreshLoyalty);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const activeCustomerId = useMemo(() => {
    if (customerId) return customerId;
    try {
      return readCustomerSession()?.customerId || "";
    } catch {
      return "";
    }
  }, [customerId]);

  const loyaltyStatus = useMemo(
    () =>
      getCustomerLoyaltyStatus({
        customerId: activeCustomerId,
        phone: customer.phone || customerPhone,
      }),
    [activeCustomerId, customer.phone, customerPhone, loyaltyTick],
  );

  const [applyLoyalty, setApplyLoyalty] = useState(loyaltyStatus.isRewardUnlocked);

  useEffect(() => {
    setApplyLoyalty(loyaltyStatus.isRewardUnlocked);
  }, [loyaltyStatus.isRewardUnlocked]);

  // بيانات الحساب المسجّل تملأ نموذج التوصيل تلقائيًا (دون الكتابة فوق ما كتبه العميل)
  useEffect(() => {
    setCustomer((current) => ({
      name: current.name || customerName,
      phone: current.phone || customerPhone,
      address: current.address || customerAddress,
    }));
  }, [customerName, customerPhone, customerAddress]);

  useEffect(() => {
    let active = true;
    if (!cart.length) {
      setPharmacyOptions([]);
      setDistribution({ options: [], completePharmacy: null, splitPharmacies: [], missingItems: [] });
      return () => { active = false; };
    }

    setPharmacyLoading(true);
    setPharmacyError("");
    Promise.all([
      getCheckoutPharmacyOptions(cart.map((item) => ({ productId: item.id, quantity: item.quantity })), activeLocation),
      analyzeCartDistribution(cart, activeLocation, initialPharmacyId || orderPharmacy?.id),
    ])
      .then(([options, analysis]) => {
        if (!active) return;
        const orderedOptions = [...options].sort((first, second) => {
          const firstDistance = first.distanceKm ?? (first.distanceMeters != null ? first.distanceMeters / 1000 : Infinity);
          const secondDistance = second.distanceKm ?? (second.distanceMeters != null ? second.distanceMeters / 1000 : Infinity);
          return firstDistance - secondDistance || first.id - second.id;
        });
        const nearbyOptions = orderedOptions.map((option) => ({
          ...option,
          distanceKm: Number.isFinite(Number(option.distanceKm))
            ? Number(option.distanceKm)
            : option.distanceMeters != null ? Number((option.distanceMeters / 1000).toFixed(1)) : null,
        }));
        nearbyOptions.sort((first, second) => {
          if (first.canFulfill !== second.canFulfill) return first.canFulfill ? -1 : 1;
          const etaDifference = (first.delivery?.estimatedMinutes ?? Infinity) - (second.delivery?.estimatedMinutes ?? Infinity);
          return etaDifference || first.distanceKm - second.distanceKm;
        });
        setPharmacyOptions(nearbyOptions);
        setDistribution(analysis);
        const preferred = nearbyOptions.find((option) => option.id === Number(initialPharmacyId || orderPharmacy?.id) && option.canFulfill)
          || nearbyOptions.filter((option) => option.canFulfill).sort((first, second) => {
            const firstEta = first.delivery?.estimatedMinutes ?? Infinity;
            const secondEta = second.delivery?.estimatedMinutes ?? Infinity;
            if (firstEta !== secondEta) return firstEta - secondEta;
            return first.distanceKm - second.distanceKm;
          })[0];
        setSelectedPharmacyId((current) => {
          const currentOption = nearbyOptions.find((option) => option.id === current && option.canFulfill);
          return currentOption?.id ?? preferred?.id ?? nearbyOptions[0]?.id ?? null;
        });
      })
      .catch((requestError) => { if (active) setPharmacyError(requestError.message || "تعذر التحقق من المخزون."); })
      .finally(() => { if (active) setPharmacyLoading(false); });

    return () => { active = false; };
  }, [cart.map((item) => `${item.id}:${item.quantity}`).join("|"), initialPharmacyId, orderPharmacy?.id, activeLocation?.mode, activeLocation?.governorate, activeLocation?.city, activeLocation?.area, activeLocation?.latitude, activeLocation?.longitude]);

  const selectedPharmacy = pharmacyOptions.find((option) => option.id === Number(selectedPharmacyId)) || null;
  const delivery = selectedPharmacy?.delivery || null;
  const splitMode = distributionMode === "split";
  const checkoutSubtotal = selectedPharmacy?.subtotal ?? subtotal;
  const checkoutDeliveryFee = delivery?.fee ?? 0;
  const pricingSubtotal = splitMode ? distribution.splitPharmacies.reduce((sum, branch) => sum + Number(branch.subtotal || 0), 0) : checkoutSubtotal;
  const loyaltyDiscountApplied = Boolean(loyaltyStatus.isRewardUnlocked && applyLoyalty);
  const loyaltyDiscountAmount = calculateLoyaltyDiscount(pricingSubtotal, loyaltyDiscountApplied);
  const monthlyDiscountAmount = monthlyRepeat ? Number((pricingSubtotal * 0.05).toFixed(2)) : 0;
  const checkoutDiscount = Number(Math.min(pricingSubtotal, loyaltyDiscountAmount + monthlyDiscountAmount).toFixed(2));
  const checkoutTotal = Number((checkoutSubtotal + checkoutDeliveryFee - checkoutDiscount).toFixed(2));
  const selectedSplitPharmacies = distribution.splitPharmacies;
  const splitDeliveryFee = selectedSplitPharmacies.reduce((sum, pharmacy) => sum + Number(pharmacy.delivery?.fee || 0), 0);
  const splitSubtotal = selectedSplitPharmacies.reduce((sum, pharmacy) => sum + Number(pharmacy.subtotal || 0), 0);
  const checkoutPharmacyReady = splitMode
    ? selectedSplitPharmacies.length > 1 && !distribution.missingItems.length && splitAccepted
    : distributionMode === "available-only"
      ? Boolean(selectedPharmacy?.items?.some((item) => item.isAvailable))
      : selectedPharmacy?.canFulfill;
  const canConfirm = Boolean(checkoutPharmacyReady && (splitMode || delivery?.available) && !pharmacyLoading && !submitting);

  // فاحص التفاعلات الدوائية الذكي (Drug Interaction Check)
  const interactionCheck = useMemo(() => {
    return checkCartInteractions(cart);
  }, [cart]);

  function updateCustomer(event) {
    setCustomer((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function submit(event) {
    event.preventDefault();
    if (!isUserLoggedIn) {
      requireCheckoutLogin();
      return;
    }
    if (!checkoutPharmacyReady || (!splitMode && !delivery?.available) || submitting) return;
    if (splitMode && !splitAccepted) return;

    if (monthlyRepeat) {
      saveMonthlyRx({
        items: cart.map((item) => ({ id: item.id, name: item.name, price: item.price, quantity: item.quantity })),
        deliveryDay: 15,
        remindBefore: true,
        paused: false,
        updatedAt: Date.now(),
      });
    }

    onCheckout(customer, {
      pharmacyId: selectedPharmacy?.id,
      pharmacyIds: splitMode ? selectedSplitPharmacies.map((pharmacy) => pharmacy.id) : [],
      distributionMode: splitMode ? "split" : distributionMode || "single",
      orderSource,
      applyLoyaltyDiscount: loyaltyDiscountApplied,
      monthlyRepeat,
    });
  }

  if (orderConfirmation) {
    return (
      <main className="cart-page">
        <section className="order-success" role="status">
          <span className="order-success-icon"><ShoppingBag size={25} /></span>
          <p className="section-kicker">تم استلام طلبك</p>
          <h1>طلبك قيد المراجعة</h1>
          <p>رقم الطلب: <strong>#{orderConfirmation.id}</strong></p>
          <p>الإجمالي: <strong>{currency(orderConfirmation.total)}</strong></p>
          {orderConfirmation.loyaltyRedeemed && (
            <p className="cart-success-loyalty">
              🎁 تم تطبيق خصم برنامج ولاء دواك (15%) بقيمة{" "}
              <strong>{currency(orderConfirmation.loyaltyDiscount || orderConfirmation.discount)}</strong>
            </p>
          )}
          <p>سيظهر الطلب لدى الصيدلي لمراجعته وتجهيزه.</p>
          {orderConfirmation.pharmacy && <p>الصيدلية: <strong>{orderConfirmation.pharmacy.name}</strong></p>}
          {orderConfirmation.deliveryService && <p>التوصيل: {currency(orderConfirmation.deliveryFee)} · خلال {orderConfirmation.deliveryService.estimatedMinutes} دقيقة تقريبًا <small>(تقدير تجريبي)</small></p>}
          <p>الطلب محفوظ في سجل الطلبات التجريبي على هذا الجهاز.</p>
          {onTrackOrder && <button type="button" className="info-submit" onClick={() => onTrackOrder(orderConfirmation.id)}>متابعة الطلب</button>}
          {onContinueShopping && (
            <button type="button" className="pharmacy-back-button cart-success-back" onClick={onContinueShopping}>
              متابعة التسوق
            </button>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <header className="cart-page-heading">
        <span className="info-page-icon"><ShoppingBag size={22} /></span>
        <div>
          <span className="section-kicker">{isEnglish ? "Order Review" : "مراجعة الطلب"}</span>
          <h1>{orderSource === "cart" ? (isEnglish ? "Shopping Cart" : "عربة التسوق") : (isEnglish ? "Quick Order Checkout" : "إتمام الطلب السريع")}</h1>
          <p>{isEnglish ? "Review stock, pharmacy, and delivery before confirming your order." : "راجع المخزون والصيدلية والتوصيل قبل تأكيد الطلب."}</p>
        </div>
        {onBack && <button type="button" className="pharmacy-back-button" onClick={onBack}>{isEnglish ? "Back" : "رجوع"}</button>}
      </header>

      {/* شارة الصيدلية المختارة من صفحة «جميع الصيدليات» */}
      {selectedPharmacyName && (
        <div className="cart-pharmacy-badge" role="status">
          <Store size={16} />
          <span>
            {isEnglish ? "Ordering from: " : "الطلب حالياً من: "}<strong>{selectedPharmacyName}</strong>
          </span>
          {onClearSelectedPharmacy && (
            <button
              type="button"
              className="cart-pharmacy-badge-close"
              aria-label="إلغاء تحديد الصيدلية والعودة للطلب العام"
              title="إلغاء التحديد"
              onClick={onClearSelectedPharmacy}
            >
              ×
            </button>
          )}
        </div>
      )}

      {cart.length === 0 ? (
        <section className="cart-empty">
          <ShoppingBag size={32} />
          <h2>{isEnglish ? "Your cart is empty" : "العربة فارغة"}</h2>
          <p>{isEnglish ? "Add products you need and they will appear here for review." : "أضف المنتجات التي تحتاجها، وستظهر هنا للمراجعة."}</p>
          {selectedPharmacyName && (
            <p className="cart-pharmacy-note">{isEnglish ? "Ordering from: " : "الطلب حالياً من: "}<strong>{selectedPharmacyName}</strong></p>
          )}
          {onContinueShopping && (
            <button type="button" className="info-submit" onClick={onContinueShopping}>
              {isEnglish ? "Browse Products" : "تصفّح المنتجات"}
            </button>
          )}
        </section>
      ) : (
        <div className="cart-layout">
          <section className="cart-items" aria-label="منتجات العربة">
            {cart.map((item) => {
              const pharmacyItem = selectedPharmacy?.items.find((stockItem) => stockItem.productId === item.id);
              return <article className="cart-item" key={item.id}>
                <span className="cart-item-image">{item.image ? <img src={item.image} alt="" /> : <Pill size={22} />}</span>
                <div className="cart-item-info">
                  <h2>{item.name}</h2>
                  <p>{item.detail || `${item.strength || ""} ${item.form || ""}`}</p>
                  {selectedPharmacy && !pharmacyItem?.isAvailable ? (
                    <strong className="checkout-line-unavailable">غير متاح لدى {selectedPharmacy.name} · المتاح {pharmacyItem?.availableQuantity || 0}</strong>
                  ) : (
                    <strong>{currency(pharmacyItem?.unitPrice ?? item.price)} للقطعة</strong>
                  )}
                  {selectedPharmacy && pharmacyItem?.isAvailable && <small>{selectedPharmacy.name} · إجمالي هذا الصنف {currency(pharmacyItem.lineTotal)}</small>}
                </div>
                <div className="cart-item-actions">
                  <div className="quantity-control" aria-label={`كمية ${item.name}`}>
                    <button type="button" aria-label="تقليل الكمية" onClick={() => onChangeQuantity(item.id, item.quantity - 1)}>
                      <Minus size={16} />
                    </button>
                    <span>{item.quantity}</span>
                    <button type="button" aria-label="زيادة الكمية" onClick={() => onChangeQuantity(item.id, item.quantity + 1)}>
                      <Plus size={16} />
                    </button>
                  </div>
                  <strong className="cart-line-total">{currency(pharmacyItem?.lineTotal ?? item.price * item.quantity)}</strong>
                  <button className="remove-cart-item" type="button" aria-label={`حذف ${item.name}`} onClick={() => onRemove(item.id)}>
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>;
            })}
            {!activeLocation?.mode && !activeLocation?.governorate && (
              <button type="button" className="info-submit" onClick={onRequestLocation}>
                <MapPin size={16} /> حدد موقعك لعرض الصيدليات المتاحة
              </button>
            )}
            {pharmacyLoading && <p className="dw-sub" role="status">جارٍ التحقق من مخزون الصيدليات...</p>}
            {pharmacyError && <p className="dw-error" role="alert">{pharmacyError}</p>}
            {!pharmacyLoading && distribution.completePharmacy && (
              <div className="checkout-stock-confirmed" role="status">
                <BadgeCheck size={16} /> أفضل خيار متكامل: {distribution.completePharmacy.name} — يتوفر لديها كامل الطلب.
              </div>
            )}
            {!pharmacyLoading && distribution.options.length > 0 && (
              <section className="checkout-pharmacy-selection" aria-label="تحليل توفر الصيدليات">
                {distribution.options.map((option) => (
                  <button type="button" key={`distribution-${option.id}`} className={`cart-nearby-option${option.id === selectedPharmacyId ? " is-selected" : ""}`} onClick={() => { setSelectedPharmacyId(option.id); onSelectPharmacy?.({ id: option.id, name: option.name }); }}>
                    <span className="cart-nearby-option-top"><strong>{option.name}</strong><span>{option.availableCount}/{option.totalCount} منتجات متوفرة</span></span>
                    <span className="cart-nearby-option-meta">
                      <span><MapPin size={13} />{option.distanceMeters != null ? `${(option.distanceMeters / 1000).toFixed(1)} كم` : "المسافة غير محددة"}</span>
                      <span><Clock3 size={13} />{option.delivery?.estimatedMinutes ?? "—"} دقيقة</span>
                      <span>{option.canFulfill ? "أفضل خيار متكامل" : `الناقص: ${option.missingItems.map((item) => item.name).join("، ") || "—"}`}</span>
                    </span>
                    <span className="cart-nearby-option-fee">رسوم التوصيل: {currency(option.delivery?.fee)}</span>
                  </button>
                ))}
              </section>
            )}
            {!pharmacyLoading && distribution.options.length > 0 && !distribution.completePharmacy && (
              <section className="checkout-stock-warning" aria-label="خيارات توزيع الطلب">
                <strong>لا توجد صيدلية واحدة توفر كامل الطلب. اختر طريقة المتابعة:</strong>
                <button type="button" className="info-submit" onClick={() => { setDistributionMode("available-only"); setSelectedPharmacyId(distribution.options[0]?.id ?? null); setSplitAccepted(false); }}>طلب المنتجات المتوفرة فقط من {distribution.options[0]?.name || "أفضل صيدلية"}</button>
                {distribution.splitPharmacies.length > 1 && <button type="button" className="info-submit" onClick={() => { setDistributionMode("split"); setSplitAccepted(false); }}>تقسيم الطلب بين الصيدليات المشاركة</button>}
                <button type="button" className="info-submit" onClick={async () => {
                  setDistributionMode("find-complete");
                  setPharmacyLoading(true);
                  try {
                    const analysis = await analyzeCartDistribution(cart, {}, null);
                    setDistribution(analysis);
                    const fullOption = analysis.completePharmacy;
                    if (fullOption) {
                      setSelectedPharmacyId(fullOption.id);
                      onSelectPharmacy?.({ id: fullOption.id, name: fullOption.name });
                      setDistributionMode("");
                    } else {
                      setPharmacyError("لا توجد صيدلية أخرى توفر الطلب كاملاً حاليًا. يمكنك اختيار الطلب المتوفر أو تقسيمه.");
                    }
                  } catch (error) {
                    setPharmacyError(error.message || "تعذر البحث عن صيدليات أخرى.");
                  } finally {
                    setPharmacyLoading(false);
                  }
                }}>البحث عن صيدلية أخرى توفر الطلب كاملاً</button>
                {distributionMode === "split" && distribution.splitPharmacies.length > 1 && (
                  <div className="checkout-unified-delivery">
                    <h3><Truck size={17} />ملخص الطلب المقسّم</h3>
                    {distribution.splitPharmacies.map((branch) => <div key={`split-${branch.id}`}>
                      <strong>{branch.name}</strong>
                      <p>{branch.items.map((item) => `${item.name} × ${item.quantity}`).join("، ")}</p>
                      <small>رسوم {currency(branch.delivery?.fee)} · التوصيل خلال {branch.delivery?.estimatedMinutes ?? "—"} دقيقة</small>
                    </div>)}
                    <label><input type="checkbox" checked={splitAccepted} onChange={(event) => setSplitAccepted(event.target.checked)} /> أوافق صراحةً على تقسيم الطلب ورسوم ومواعيد التوصيل الموضحة.</label>
                  </div>
                )}
              </section>
            )}
            {!pharmacyLoading && pharmacyOptions.length > 0 && (
              <section className="checkout-pharmacy-selection">
                {selectedPharmacy && (
                  <>
                    <p className="checkout-pharmacy-address"><MapPin size={15} />{selectedPharmacy.address}</p>
                    {!selectedPharmacy.canFulfill && (
                      <div className="checkout-stock-warning" role="alert">
                        <PackageCheck size={17} />
                        <span>الصيدلية لا تستطيع تجهيز كل المنتجات:</span>
                        <ul>
                          {selectedPharmacy.items.filter((item) => !item.isAvailable).map((item) => (
                            <li key={item.productId}>{item.name}: المطلوب {item.quantity}، المتاح {item.availableQuantity}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {selectedPharmacy.canFulfill && (
                      <p className="checkout-stock-confirmed"><BadgeCheck size={16} />المخزون متاح للطلب بالكامل. ستتم إعادة مراجعته عند التأكيد.</p>
                    )}
                    <div className="checkout-unified-delivery">
                      <h3><Clock3 size={17} />التوصيل الموحد</h3>
                      <p>رسوم التوصيل: <strong>{currency(delivery.fee)}</strong></p>
                      <small>الوقت المتوقع: حوالي {delivery.estimatedMinutes} دقيقة <span>(تقدير تجريبي)</span></small>
                    </div>
                  </>
                )}
              </section>
            )}
          </section>

          <aside className="checkout-panel">
            {/* بطاقة فاحص التفاعلات الدوائية الذكي */}
            {cart.length >= 2 && (
              <div className="cart-interaction-container">
                {interactionCheck.hasInteractions ? (
                  <div
                    className={`cart-interaction-alert cart-interaction-alert--${interactionCheck.maxSeverity}`}
                    role="alert"
                  >
                    <div className="cart-interaction-head">
                      <span className="cart-interaction-icon" aria-hidden="true">
                        <ShieldAlert size={20} />
                      </span>
                      <div>
                        <h3>
                          {interactionCheck.maxSeverity === "high"
                            ? "تنبيه طبي: تعارض دوائي عالي الخطورة ⚠️"
                            : "تنبيه طبي: تفاعل دوائي ملحوظ ⚠️"}
                        </h3>
                        <p className="cart-interaction-sub">
                          تم فحص محتويات السلة ووُجد {interactionCheck.count}{" "}
                          {interactionCheck.count === 1 ? "تعارض مسجل" : "تعارضات مسجلة"}
                        </p>
                      </div>
                    </div>

                    <ul className="cart-interaction-list">
                      {interactionCheck.interactions.map((it) => (
                        <li key={it.id} className="cart-interaction-item">
                          <div className="cart-interaction-item-title">
                            <strong>{it.drugA}</strong>
                            <span className="cart-interaction-cross">مع</span>
                            <strong>{it.drugB}</strong>
                          </div>
                          <p className="cart-interaction-desc">{it.description}</p>
                          <p className="cart-interaction-rec">
                            <strong>التوصية: </strong>
                            <span>{it.recommendation}</span>
                          </p>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      className="cart-consult-btn"
                      onClick={() => {
                        const question = buildConsultationQuestion(interactionCheck.interactions);
                        onConsultPharmacist?.(question, "استفسار عن تفاعل دوائي");
                      }}
                    >
                      <Stethoscope size={15} />
                      استشر الصيدلي الآن
                    </button>
                  </div>
                ) : (
                  <div className="cart-interaction-safe" role="status">
                    <span className="cart-interaction-safe-icon" aria-hidden="true">
                      <ShieldCheck size={17} />
                    </span>
                    <p>
                      تم فحص التفاعلات الدوائية: لا توجد تعارضات مسجلة بين أصناف السلة ✓
                    </p>
                  </div>
                )}
              </div>
            )}

            {!pharmacyLoading && selectedPharmacy && (
              <section className="cart-nearby-pharmacies" aria-label={isEnglish ? "Nearby pharmacies" : "الصيدليات القريبة"}>
                <div className="cart-nearby-current">
                  <span className="cart-nearby-icon"><Store size={18} /></span>
                  <div className="cart-nearby-current-info">
                    <small>{isEnglish ? "Selected pharmacy" : "الصيدلية المختارة"}</small>
                    <strong>{selectedPharmacy.name}</strong>
                    <span>
                      <MapPin size={13} /> {selectedPharmacy.distanceKm != null ? `${selectedPharmacy.distanceKm.toLocaleString("ar-EG")} كم` : (isEnglish ? "Distance unavailable" : "المسافة غير محددة")}
                      <i aria-hidden="true">·</i>
                      <Clock3 size={13} /> {isEnglish ? `${delivery?.estimatedMinutes ?? "—"} min` : `${delivery?.estimatedMinutes ?? "—"} دقيقة`}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="cart-pharmacy-change-button"
                    aria-expanded={pharmacyPickerOpen}
                    onClick={() => setPharmacyPickerOpen((open) => !open)}
                  >
                    {pharmacyPickerOpen ? (isEnglish ? "Close" : "إغلاق") : (isEnglish ? "Change pharmacy" : "تغيير الصيدلية")}
                    <ChevronRight size={15} />
                  </button>
                </div>
                <div className="cart-nearby-current-fee">
                  <span>{isEnglish ? "Delivery" : "التوصيل"}</span>
                  <strong>{delivery?.available ? currency(checkoutDeliveryFee) : (isEnglish ? "Unavailable" : "غير متاح")}</strong>
                </div>
                {pharmacyPickerOpen && (
                  <div className="cart-nearby-options" role="list" aria-label={isEnglish ? "Choose a pharmacy" : "اختر صيدلية"}>
                    {pharmacyOptions.map((option) => (
                      <button
                        type="button"
                        role="listitem"
                        key={option.id}
                        className={`cart-nearby-option${option.id === selectedPharmacy.id ? " is-selected" : ""}`}
                        aria-pressed={option.id === selectedPharmacy.id}
                        onClick={() => {
                          setSelectedPharmacyId(option.id);
                          onSelectPharmacy?.({ id: option.id, name: option.name });
                          setPharmacyPickerOpen(false);
                        }}
                      >
                        <span className="cart-nearby-option-top">
                          <strong>{option.name}</strong>
                          {option.id === selectedPharmacy.id && <CheckCircle2 size={17} aria-label={isEnglish ? "Selected" : "مختارة"} />}
                        </span>
                        <span className="cart-nearby-option-meta">
                          <span><MapPin size={13} />{option.distanceKm != null ? `${option.distanceKm.toLocaleString("ar-EG")} كم` : (isEnglish ? "Distance unavailable" : "المسافة غير محددة")}</span>
                          <span><Clock3 size={13} />{isEnglish ? `${option.delivery?.estimatedMinutes ?? "—"} min` : `${option.delivery?.estimatedMinutes ?? "—"} دقيقة`}</span>
                          <span className={option.canFulfill ? "is-stock-ready" : "is-stock-missing"}>
                            {option.canFulfill ? <Check size={13} /> : <Ban size={13} />}
                            {option.canFulfill ? (isEnglish ? "All cart items available" : "منتجات السلة متوفرة") : (isEnglish ? "Some items unavailable" : "بعض المنتجات غير متوفرة")}
                          </span>
                        </span>
                        <span className="cart-nearby-option-fee">{isEnglish ? "Delivery: " : "التوصيل: "}{currency(option.delivery?.fee)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            <h2>{isEnglish ? "Order & Delivery Review" : "مراجعة الطلب والتوصيل"}</h2>
            <form className="info-form" onSubmit={submit}>
              <label>
                الاسم
                <input name="name" autoComplete="name" value={customer.name} onChange={updateCustomer} required maxLength={120} />
              </label>
              <label>
                رقم الهاتف
                <input name="phone" type="tel" autoComplete="tel" value={customer.phone} onChange={updateCustomer} required maxLength={30} />
              </label>
              <label>
                عنوان التوصيل
                <textarea name="address" rows="3" value={customer.address} onChange={updateCustomer} required maxLength={500} />
              </label>

              {loyaltyStatus.isRewardUnlocked ? (
                <button
                  type="button"
                  className={`loyalty-reward-toggle${applyLoyalty ? " is-active" : ""}`}
                  onClick={() => setApplyLoyalty((current) => !current)}
                  aria-pressed={applyLoyalty}
                >
                  <span className="loyalty-reward-mark">
                    <Gift size={15} />
                  </span>
                  <span className="loyalty-reward-text">
                    <strong>🎁 مكافأة برنامج ولاء دواك جاهزة!</strong>
                    <small>
                      {applyLoyalty
                        ? `تم تفعيل خصم ${loyaltyStatus.discountPercent}% تلقائيًا على هذا الطلب`
                        : `اضغط لتفعيل خصم ${loyaltyStatus.discountPercent}% بعد إكمال ${loyaltyStatus.target} طلبات`}
                    </small>
                  </span>
                  <span className="loyalty-reward-badge">-{loyaltyStatus.discountPercent}%</span>
                </button>
              ) : (
                <div className="loyalty-progress-box" aria-label="تقدم برنامج ولاء دواك">
                  <div className="loyalty-progress-head">
                    <span>
                      <Gift size={14} /> برنامج ولاء دواك 🎁
                    </span>
                    <strong dir="ltr">
                      {loyaltyStatus.progressOrders} / {loyaltyStatus.target}
                    </strong>
                  </div>
                  <div
                    className="loyalty-mini-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={loyaltyStatus.target}
                    aria-valuenow={loyaltyStatus.progressOrders}
                  >
                    <div
                      className="loyalty-mini-fill"
                      style={{ width: `${loyaltyStatus.progressPercent}%` }}
                    />
                  </div>
                  <small>
                    متبقي {loyaltyStatus.remainingOrders}{" "}
                    {loyaltyStatus.remainingOrders === 1
                      ? "طلب"
                      : loyaltyStatus.remainingOrders === 2
                        ? "طلبان"
                        : loyaltyStatus.remainingOrders <= 10
                          ? "طلبات"
                          : "طلب"}{" "}
                    للحصول على خصم {loyaltyStatus.discountPercent}%
                  </small>
                </div>
              )}

              <button
                type="button"
                className={`monthly-repeat-toggle${monthlyRepeat ? " is-active" : ""}`}
                onClick={() => {
                  if (!isUserLoggedIn) {
                    const msg = AUTH_REQUIRED_MESSAGE;
                    toast(msg);
                    if (onOpenLogin) onOpenLogin(msg);
                    else requestCustomerLogin(msg);
                    return;
                  }
                  setMonthlyRepeat((current) => !current);
                }}
                aria-pressed={monthlyRepeat}
              >
                <span className="monthly-repeat-mark"><Repeat size={13} /></span>
                <span className="monthly-repeat-text">
                  <strong>🔄 اجعل هذا الطلب روشتة شهرية متكررة</strong>
                  <small>احصل على خصم 5% وتذكير قبل الموعد بيومين</small>
                </span>
                <span className="monthly-repeat-badge">-5%</span>
              </button>

              <div className="order-totals">
                <div><span>{splitMode ? "قيمة المنتجات المقسّمة" : "قيمة المنتجات لدى الصيدلية"}</span><strong>{currency(splitMode ? splitSubtotal : checkoutSubtotal)}</strong></div>
                <div><span>{splitMode ? "رسوم التوصيل للفروع" : "رسوم التوصيل الموحد"}</span><strong>{splitMode ? currency(splitDeliveryFee) : delivery?.available ? currency(checkoutDeliveryFee) : "غير متاح"}</strong></div>
                {loyaltyDiscountAmount > 0 && (
                  <div className="is-loyalty-discount">
                    <span>خصم برنامج ولاء دواك ({loyaltyStatus.discountPercent}%) 🎁</span>
                    <strong>- {currency(loyaltyDiscountAmount)}</strong>
                  </div>
                )}
                {monthlyDiscountAmount > 0 && (
                  <div className="is-monthly-discount">
                    <span>خصم الروشتة الشهرية (5%)</span>
                    <strong>- {currency(monthlyDiscountAmount)}</strong>
                  </div>
                )}
                {loyaltyDiscountAmount === 0 && monthlyDiscountAmount === 0 && (
                  <div>
                    <span>الخصم التجريبي</span>
                    <strong>- {currency(checkoutDiscount)}</strong>
                  </div>
                )}
                <div className="order-grand-total"><span>الإجمالي</span><strong>{currency(splitMode ? splitSubtotal + splitDeliveryFee - checkoutDiscount : checkoutTotal)}</strong></div>
              </div>

              {checkoutError && <p className="dw-error" role="alert">{checkoutError}</p>}
              <button
                className="info-submit checkout-submit"
                type="submit"
                onClick={handleCheckoutClick}
                disabled={!canConfirm}
              >
                {submitting ? "جارٍ إتمام الطلب..." : !checkoutPharmacyReady ? "اختر طريقة طلب متاحة" : "إتمام الطلب"}
              </button>
              <p className="checkout-footnote">{splitMode ? "طلب رئيسي واحد مع توصيل مستقل من كل صيدلية مشاركة." : "طلب من صيدلية واحدة. رسوم ووقت التوصيل المعروضان بيانات تجريبية."}</p>
            </form>
          </aside>
        </div>
      )}
    </main>
  );
}

const trackingStages = [
  { status: "pending", label: "وصلنا طلبك بنجاح! 🎉", label_en: "Order received successfully! 🎉", desc: "طلبك قيد المراجعة الآن لدى أقرب صيدلية معتمدة.", desc_en: "Your order is currently under review at the nearest certified pharmacy.", icon: PackageCheck },
  { status: "pharmacy_accepted", label: "الصيدلي اعتمد طلبك ✅", label_en: "Pharmacist accepted your order ✅", desc: "تم التأكد من توفر جميع الأصناف ومراجعة الجرعات.", desc_en: "All items have been verified and dosages reviewed.", icon: BadgeCheck },
  { status: "preparing", label: "بنجهّز أدويتك بعناية 💊", label_en: "Preparing your meds with care 💊", desc: "يتم الآن تغليف طلبك بأمان وفق معايير الحفظ الطبية.", desc_en: "Your order is being packed safely according to medical storage standards.", icon: Pill },
  { status: "picked_up", label: "طلبك مع الكابتن وجاهز للانطلاق 🛵", label_en: "Order with the courier and ready to go 🛵", desc: "تم تسليم الشحنة لمندوب التوصيل المختص.", desc_en: "The shipment has been handed over to the courier.", icon: Truck },
  { status: "out_for_delivery", label: "الطيار في طريقه إليك الآن 📍", label_en: "Courier is on the way to you now 📍", desc: "دقائق معدودة ويكون دواءك عند باب البيت.", desc_en: "Just a few minutes away from your doorstep.", icon: MapPin },
  { status: "delivered", label: "تم التوصيل بالسلامة! 💚", label_en: "Delivered safely! 💚", desc: "نتمنى لك دوام الصحة والعافية.", desc_en: "We wish you good health and wellness.", icon: Check },
];

const trackingStatusLabels = {
  pending: "قيد المراجعة",
  pharmacy_accepted: "معتمد من الصيدلي",
  preparing: "قيد التجهيز",
  picked_up: "مع المندوب",
  out_for_delivery: "في الطريق إليك",
  delivered: "تم التوصيل",
};

function trackingStageIndex(status) {
  if (status === "ready_for_pickup") return 2;
  return trackingStages.findIndex((stage) => stage.status === status);
}

export function CustomerOrdersPage({
  onBack,
  phone = "",
  customerId = "",
  isLoggedIn = false,
  onLogin,
  onTrackOrder,
  lang = "ar",
}) {
  const isEnglish = lang === "en";
  const [orders, setOrders] = useState([]);
  const session = readCustomerSession();
  const hasUser = Boolean(isLoggedIn || session?.customerId || customerId || phone);
  const isGuest = !hasUser;
  const [activeTab, setActiveTab] = useState("new"); // "new", "old", "tracking", "details"
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      const activeSession = readCustomerSession();
      const currentAuth = Boolean(isLoggedIn || activeSession?.customerId || customerId || phone);
      if (!currentAuth) {
        if (active) setOrders([]);
        return;
      }
      const cId = customerId || activeSession?.customerId || "";
      const ph = phone || activeSession?.phone || "";
      getCustomerOrders({ customerId: cId, phone: ph })
        .then((items) => {
          if (active) setOrders(items || []);
        })
        .catch(() => {
          if (active) setOrders([]);
        });
    };

    refresh();
    const handleStorage = (event) => {
      if (["dawak-orders", "dawak-customer-session", "dawak_phone"].includes(event.key)) {
        refresh();
      }
    };
    const handleLocalUpdate = () => refresh();
    window.addEventListener("storage", handleStorage);
    window.addEventListener("dawak:orders-updated", handleLocalUpdate);
    window.addEventListener("dawak:session-change", handleLocalUpdate);
    window.addEventListener("dawak-session-change", handleLocalUpdate);
    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("dawak:orders-updated", handleLocalUpdate);
      window.removeEventListener("dawak:session-change", handleLocalUpdate);
      window.removeEventListener("dawak-session-change", handleLocalUpdate);
    };
  }, [phone, customerId, isLoggedIn]);

  const newOrders = orders?.filter(o => !["delivered", "cancelled", "unavailable", "rejected"].includes(o.status)) || [];
  const oldOrders = orders?.filter(o => ["delivered", "cancelled", "unavailable", "rejected"].includes(o.status)) || [];

  const displayedOrders = activeTab === "new" ? newOrders : oldOrders;

  const handleShowDetails = (order) => {
    setSelectedOrder(order);
    setActiveTab("details");
  };

  const handleTrackOrder = (order) => {
    setSelectedOrder(order);
    setActiveTab("tracking");
  };

  return (
    <main className="orders-dashboard-layout">
      {/* Sidebar */}
      <aside className="orders-sidebar">
        <div className="orders-sidebar-header">
          <div className="orders-sidebar-icon"><LayoutGrid size={22} /></div>
          <div>
            <strong>{isEnglish ? "Orders Management" : "إدارة الطلبات"}</strong>
            <span>DAWAK Pharmacy</span>
          </div>
        </div>

        <nav className="orders-sidebar-nav">
          <button
            className={`orders-nav-item ${activeTab === "new" ? "active" : ""}`}
            onClick={() => setActiveTab("new")}
          >
            <ListOrdered size={18} />
            {isEnglish ? "New Orders" : "طلباتي الجديدة"}
            <span className="orders-count">{newOrders.length}</span>
          </button>
          <button
            className={`orders-nav-item ${activeTab === "old" ? "active" : ""}`}
            onClick={() => setActiveTab("old")}
          >
            <History size={18} />
            {isEnglish ? "Past Orders" : "طلباتي القديمة"}
            <span className="orders-count">{oldOrders.length}</span>
          </button>
          <button
            className={`orders-nav-item ${activeTab === "tracking" ? "active" : ""}`}
            disabled={!selectedOrder}
            onClick={() => setActiveTab("tracking")}
          >
            <Clock3 size={18} />
            {isEnglish ? "Track Order" : "متابعة الطلب"}
          </button>
          <button
            className={`orders-nav-item ${activeTab === "details" ? "active" : ""}`}
            disabled={!selectedOrder}
            onClick={() => setActiveTab("details")}
          >
            <PackageCheck size={18} />
            {isEnglish ? "Order Details" : "تفاصيل الطلب"}
          </button>
        </nav>

        <button className="orders-back-btn" onClick={onBack}>{isEnglish ? "Back to Home" : "رجوع للرئيسية"}</button>
      </aside>

      {/* Main Area */}
      <section className="orders-main-area">
        <header className="orders-header-bar">
          <div>
            <h1>{activeTab === "new" ? (isEnglish ? "Current Orders" : "الطلبات الحالية") : activeTab === "old" ? (isEnglish ? "Order History" : "سجل الطلبات") : activeTab === "tracking" ? (isEnglish ? "Track Order" : "تتبع الطلب") : (isEnglish ? "Order Details" : "تفاصيل الطلب")}</h1>
            <p>{isEnglish ? `You have ${orders?.length || 0} total orders in your record.` : `لديك إجمالي ${orders?.length || 0} طلب في السجل.`}</p>
          </div>
        </header>

        {isGuest && onLogin && (
          <div className="orders-guest-banner" role="status">
            <UserRound size={17} />
            <span>{isEnglish ? "Please log in to view your previous and current orders" : "يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية"}</span>
            <button type="button" onClick={onLogin}>{isEnglish ? "Login" : "تسجيل الدخول"}</button>
          </div>
        )}

        <div className="orders-content">
          {(activeTab === "new" || activeTab === "old") && (
            <div className="orders-list">
              {isGuest ? (
                <div className="orders-empty-msg" style={{ textAlign: "center", padding: "36px 16px" }}>
                  <PackageCheck size={36} style={{ opacity: 0.6, marginBottom: "10px" }} />
                  <p style={{ fontWeight: 700, fontSize: "16px", marginBottom: "8px" }}>
                    {isEnglish ? "Please log in to view your previous and current orders" : "يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية"}
                  </p>
                  <p style={{ opacity: 0.75, fontSize: "13px", marginBottom: "16px" }}>
                    {isEnglish ? "Log in with your phone number for secure access to your orders and to save your privacy." : "سجل دخولك برقم هاتفك للوصول الآمن لطلباتك وحفظ خصوصيتها."}
                  </p>
                  {onLogin && (
                    <button
                      type="button"
                      className="info-submit"
                      style={{ width: "auto", minWidth: "150px", margin: "0 auto", padding: "10px 24px" }}
                      onClick={onLogin}
                    >
                      {isEnglish ? "Login" : "تسجيل الدخول"}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {orders === null && <p className="dw-sub">{isEnglish ? "Loading orders..." : "جارٍ تحميل الطلبات..."}</p>}
                  {displayedOrders.length === 0 && orders !== null && (
                    <p className="orders-empty-msg">
                      {activeTab === "new"
                        ? (isEnglish ? "No current orders. Add products to your cart and complete an order to see it here immediately." : "لا توجد طلبات حالية. أضف منتجات للعربة وأكمل الطلب لتظهر هنا فورًا.")
                        : (isEnglish ? "No completed or cancelled orders yet." : "لا توجد طلبات مكتملة أو ملغاة بعد.")}
                    </p>
                  )}
                  {displayedOrders.map((order) => {
                const isException = ["cancelled", "unavailable", "rejected"].includes(order.status);
                return (
                  <article className="order-row-card" key={order.id} onClick={() => handleShowDetails(order)}>
                    <div className="order-row-id">#{order.id}</div>
                    <div className="order-row-info">
                      <strong>{order.pharmacy?.name || (isEnglish ? "Trial Pharmacy" : "صيدلية تجريبية")}</strong>
                      <span>
                        {new Date(order.createdAt).toLocaleString(isEnglish ? "en-US" : "ar-EG", { dateStyle: "short", timeStyle: "short" })}
                        {isEnglish ? ` · ${order.items?.length || 0} items` : ` · ${order.items?.length || 0} صنف`}
                      </span>
                    </div>
                    <div className="order-row-total">{currency(order.total)}</div>
                    <div className="order-row-status">
                      <span className={`status-badge ${order.status} ${isException ? "exception" : ""}`}>
                        {statusLabels[order.status] || order.status}
                      </span>
                    </div>
                    <div className="order-row-actions">
                      <button onClick={(e) => { e.stopPropagation(); handleTrackOrder(order); }} title={isEnglish ? "Track" : "تتبع"}><Clock3 size={16} /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleShowDetails(order); }} title={isEnglish ? "Details" : "تفاصيل"}><ChevronRight size={16} /></button>
                    </div>
                  </article>
                );
              })}
                </>
              )}
            </div>
          )}

          {activeTab === "details" && selectedOrder && (
            <div className="order-full-details">
              <div className="details-card">
                <h2>{isEnglish ? `Order contents #${selectedOrder.id}` : `محتويات الطلب #${selectedOrder.id}`}</h2>
                <div className="details-items">
                  {selectedOrder.items.map((item) => (
                    <div key={item.productId} className="details-item">
                      <span>{item.name} × {item.quantity}</span>
                      <strong>{currency(item.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <div className="details-customer">
                  <div className="details-customer-row">
                    <span className="details-customer-label">{isEnglish ? "Customer" : "العميل"}</span>
                    <strong>{selectedOrder.customer?.name || (isEnglish ? "Not registered" : "غير مسجل")}</strong>
                  </div>
                  <div className="details-customer-row">
                    <span className="details-customer-label">{isEnglish ? "Phone" : "الهاتف"}</span>
                    <strong dir="ltr">{selectedOrder.customer?.phone || (isEnglish ? "Not registered" : "غير مسجل")}</strong>
                  </div>
                  <div className="details-customer-row">
                    <span className="details-customer-label">{isEnglish ? "Address" : "العنوان"}</span>
                    <strong>{selectedOrder.deliveryAddress || (isEnglish ? "Not registered" : "غير مسجل")}</strong>
                  </div>
                </div>
                <div className="details-summary">
                  <div><span>{isEnglish ? "Pharmacy" : "الصيدلية"}</span> <span>{selectedOrder.pharmacy?.name}</span></div>
                  <div><span>{isEnglish ? "Delivery Fee" : "رسوم التوصيل"}</span> <span>{currency(selectedOrder.deliveryFee)}</span></div>
                  <div className="grand-total"><span>{isEnglish ? "Total" : "الإجمالي"}</span> <span>{currency(selectedOrder.total)}</span></div>
                </div>
                <button className="details-track-btn" onClick={() => setActiveTab("tracking")}>{isEnglish ? "Track order path" : "تتبع مسار الطلب"}</button>
              </div>
            </div>
          )}

          {activeTab === "tracking" && selectedOrder && (
            <div className="order-tracking-view">
              <OrderTrackingContent order={selectedOrder} isEnglish={isEnglish} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function OrderTrackingContent({ order, onBack, isEnglish = false }) {
  const isException = ["cancelled", "unavailable", "rejected"].includes(order.status);
  const currentStage = trackingStageIndex(order.status);
  const pharmacyName = order.pharmacy?.name || (isEnglish ? "Nearest certified pharmacy" : "أقرب صيدلية معتمدة");
  const eta = order.deliveryService?.estimatedMinutes || order.delivery?.estimatedMinutes || 90;

  return (
    <div className="tracking-modern">

      {/* العمود الرئيسي: مراحل التتبع */}
      <div className="tracking-main">

        {isException ? (
          <div className="tracking-exception-box">
            <AlertTriangle size={24} />
            <p>{order.status === "cancelled" ? (isEnglish ? "Order cancelled." : "تم إلغاء الطلب.") : (isEnglish ? "Order unavailable from the pharmacy." : "تعذر توفير الطلب من قبل الصيدلية.")}</p>
          </div>
        ) : (
          <div className="tracking-timeline">
            {trackingStages.map((stage, index) => {
              const completed = index < currentStage || order.status === "delivered" || (order.status === "ready_for_pickup" && index <= 2);
              const current = index === currentStage && order.status !== "ready_for_pickup" && order.status !== "delivered";
              const StageIcon = stage.icon;
              return (
                <div
                  className={`timeline-step ${completed ? "completed" : ""} ${current ? "current" : ""}`}
                  key={stage.status}
                >
                  <div className="step-rail" aria-hidden="true">
                    <div className="step-icon">
                      {completed ? <Check size={15} /> : <StageIcon size={15} />}
                    </div>
                    {index < trackingStages.length - 1 && <span className="step-line" />}
                  </div>

                  <div className="step-body">
                    <div className="step-label">
                      {isEnglish ? stage.label_en || stage.label : stage.label}
                      {current && <span className="step-current-badge">{isEnglish ? "Current Stage" : "المرحلة الحالية"}</span>}
                    </div>
                    <div className="step-desc">{isEnglish ? stage.desc_en || stage.desc : stage.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="tracking-footer">
          <Clock3 size={14} />
          {isEnglish ? "Last update: " : "آخر تحديث: "} {new Date(order.updatedAt || order.createdAt).toLocaleString(isEnglish ? "en-US" : "ar-EG", {
            dateStyle: "long",
            timeStyle: "short",
          })}
        </div>

      </div>

      {/* العمود الجانبي: ملخص الطلب */}
      <aside className="tracking-side">

        <div className="tracking-side-card">

          <span className="tracking-side-icon"><PackageCheck size={24} /></span>

          <h3>{isEnglish ? "Order Summary" : "ملخص الطلب"}</h3>

          <div className="tracking-side-facts">
            <div><span>{isEnglish ? "Order ID" : "رقم الطلب"}</span><strong>#{order.id}</strong></div>
            <div><span>{isEnglish ? "Pharmacy" : "الصيدلية المنفذة"}</span><strong>{pharmacyName}</strong></div>
            <div><span>{isEnglish ? "Current Status" : "الحالة الحالية"}</span><strong>{trackingStatusLabels[order.status] || statusLabels[order.status] || order.status}</strong></div>
            <div><span>{isEnglish ? "Estimated Arrival" : "وقت الوصول المتوقع"}</span><strong>{order.status === "delivered" ? (isEnglish ? "Delivered ✅" : "تم التوصيل ✅") : `~ ${eta} ${isEnglish ? "mins" : "دقيقة"}`}</strong></div>
            <div><span>{isEnglish ? "Order Total" : "إجمالي الطلب"}</span><strong>{currency(order.total)}</strong></div>
          </div>

          <div className="tracking-side-actions">
            {onBack && (
              <button type="button" className="tracking-side-btn tracking-side-btn--primary" onClick={onBack}>
                {isEnglish ? "Back to my orders" : "العودة لطلباتي"}
              </button>
            )}
            <button
              className="tracking-side-btn tracking-side-btn--ghost"
              onClick={() => handleWhatsAppSupport(order)}
            >
              {isEnglish ? "Contact Us" : "تواصل معنا"}
            </button>
          </div>

        </div>

      </aside>

    </div>
  );
}

export function OrderTrackingPage({ orderId, onBack, lang = "ar" }) {
  const [order, setOrder] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const isEnglish = lang === "en";

  useEffect(() => {
    let active = true;
    const refresh = () => getCustomerOrders()
      .then((orders) => {
        if (active) setOrder(orders.find((entry) => entry.id === Number(orderId)) || null);
      })
      .finally(() => { if (active) setLoaded(true); });
    refresh();
    const handleStorage = (event) => { if (event.key === "dawak-orders") refresh(); };
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, [orderId]);

  if (!loaded) return <main className="cart-page"><p className="dw-sub">{isEnglish ? "Loading tracking details..." : "جارٍ تحميل تتبع الطلب..."}</p></main>;
  if (!order) return <main className="cart-page"><section className="cart-empty"><PackageCheck size={30} /><h1>{isEnglish ? "Order Not Found" : "الطلب غير موجود"}</h1><button className="info-submit" onClick={onBack}>{isEnglish ? "Back to my orders" : "العودة إلى طلباتي"}</button></section></main>;

  return (
    <main className="order-tracking-page">
      <header className="tracking-page-hero">

        <div className="tracking-hero-info">
          <span className="tracking-hero-icon"><PackageCheck size={24} /></span>
          <div>
            <span className="section-kicker">{isEnglish ? "Order Tracking" : "تتبع الشراء"}</span>
            <h1>{isEnglish ? `Tracking Order #${order.id}` : `متابعة الطلب #${order.id}`}</h1>
          </div>
        </div>

        <div className="tracking-hero-side">
          <span className={`status-badge ${order.status} tracking-live-badge`}>
            <Clock3 size={13} />
            {trackingStatusLabels[order.status] || statusLabels[order.status] || order.status}
          </span>
          {onBack && <button type="button" className="tracking-hero-back" onClick={onBack}>{isEnglish ? "My Orders" : "طلباتي"}</button>}
        </div>

      </header>

      <OrderTrackingContent order={order} onBack={onBack} isEnglish={isEnglish} />

      <footer className="tracking-page-date">
        <Clock3 size={14} />
        {isEnglish ? "Order Date: " : "تاريخ الطلب: "} {new Date(order.createdAt).toLocaleString(isEnglish ? "en-US" : "ar-EG", { dateStyle: "long", timeStyle: "short" })}
      </footer>
    </main>
  );
}
