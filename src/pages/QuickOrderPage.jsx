import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, Clock3, MapPin, Navigation, PackageCheck, Phone, Sparkles, Store, Truck, Zap } from "lucide-react";
import { pharmacies as mockPharmacies } from "../data/pharmacies";
import { rankPharmaciesForQuickOrder, chooseBestQuickOrderPharmacy } from "../services/smartOrderService";
import { usePharmacy } from "../context/PharmacyContext";
import "./QuickOrderPage.css";

const governorates = [...new Set(mockPharmacies.map((pharmacy) => pharmacy.governorate).filter(Boolean))];
const formatDistance = (meters) => {
  if (!Number.isFinite(meters)) return "المسافة غير محددة";
  return meters < 1000 ? `${Math.round(meters)} م` : `${(meters / 1000).toFixed(1)} كم`;
};

export default function QuickOrderPage({ cart, onChoosePharmacy, onBack }) {
  const { userLocation, chooseLocation, requestLocationGps, gpsStatus } = usePharmacy();
  const [loading, setLoading] = useState(true);
  const [gpsError, setGpsError] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [governorate, setGovernorate] = useState(userLocation?.governorate || "");
  const [city, setCity] = useState(userLocation?.city || "");
  const [pharmacyRows, setPharmacyRows] = useState([]);
  const [loadError, setLoadError] = useState("");

  const loadPharmacies = useCallback(async (location) => {
    setLoading(true);
    setLoadError("");
    try {
      const rows = await rankPharmaciesForQuickOrder(cart || [], location);
      setPharmacyRows(rows);
    } catch {
      setLoadError("تعذر تحميل الصيدليات الآن. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }, [cart]);

  useEffect(() => {
    let alive = true;
    if (userLocation?.mode || userLocation?.governorate) {
      loadPharmacies(userLocation);
      return () => { alive = false; };
    }
    (async () => {
      try {
        setGpsError("");
        const coords = await requestLocationGps();
        if (!alive) return;
        await loadPharmacies({ mode: "gps", ...coords });
      } catch (error) {
        if (!alive) return;
        setGpsError(error?.message || "تعذر تحديد موقعك. يمكنك الاختيار يدويًا.");
        setManualMode(true);
        await loadPharmacies(userLocation?.governorate ? userLocation : {});
      }
    })();
    return () => { alive = false; };
  }, [userLocation?.mode, userLocation?.governorate, userLocation?.city, loadPharmacies]);

  const cities = useMemo(() => [...new Set(mockPharmacies.filter((pharmacy) => !governorate || pharmacy.governorate === governorate).map((pharmacy) => pharmacy.city).filter(Boolean))], [governorate]);

  const applyManualLocation = () => {
    const location = { mode: "manual", governorate, city, area: "" };
    chooseLocation(location);
    setGpsError("");
    loadPharmacies(location);
  };

  const choose = (pharmacy, smart = false) => {
    if (!pharmacy) return;
    onChoosePharmacy(pharmacy);
    if (smart) window.setTimeout(() => window.dispatchEvent(new CustomEvent("dawak:quick-order-smart-choice", { detail: pharmacy })), 0);
  };

  const smartPick = () => {
    const best = chooseBestQuickOrderPharmacy(pharmacyRows, Boolean(cart?.length));
    if (best) choose(best, true);
  };

  return (
    <main className="quick-order-page" dir="rtl">
      <header className="quick-order-heading">
        <button className="quick-order-back" type="button" onClick={onBack}><ArrowRight size={17} /> العودة</button>
        <span className="quick-order-kicker"><Zap size={15} /> طلب ذكي سريع</span>
        <h1>اختر أقرب صيدلية لك</h1>
        <p>نرتّب الخيارات حسب توفر منتجات سلتك، القرب، ووقت التوصيل المتوقع.</p>
      </header>

      <section className="quick-order-location" aria-label="الموقع الحالي">
        <div className="quick-order-location-title"><span className="quick-order-icon"><MapPin size={19} /></span><div><strong>موقع التوصيل</strong><small>{userLocation?.mode === "gps" ? "تم تحديد الموقع عبر GPS" : userLocation?.governorate ? [userLocation.governorate, userLocation.city].filter(Boolean).join("، ") : "نحتاج موقعك لترتيب الصيدليات الأقرب"}</small></div></div>
        <div className="quick-order-location-actions">
          <button type="button" className="quick-order-outline" disabled={gpsStatus === "requesting"} onClick={async () => { try { const coords = await requestLocationGps(); setManualMode(false); setGpsError(""); await loadPharmacies({ mode: "gps", ...coords }); } catch (error) { setGpsError(error?.message || "تعذر تحديد الموقع"); setManualMode(true); } }}><Navigation size={15} />{gpsStatus === "requesting" ? "جارٍ تحديد الموقع…" : "استخدم موقعي"}</button>
          <button type="button" className="quick-order-outline" onClick={() => setManualMode((value) => !value)}>{manualMode ? "إخفاء الاختيار اليدوي" : "اختيار المنطقة يدويًا"}</button>
        </div>
        {(gpsError || manualMode) && <div className="quick-order-manual">
          {gpsError && <p role="status">تعذر الوصول إلى GPS؛ اختر منطقتك يدويًا للمتابعة.</p>}
          <label>المحافظة<select value={governorate} onChange={(event) => { setGovernorate(event.target.value); setCity(""); }}><option value="">كل المحافظات</option>{governorates.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>المنطقة / المدينة<select value={city} onChange={(event) => setCity(event.target.value)}><option value="">كل المدن</option>{cities.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <button type="button" className="quick-order-primary" onClick={applyManualLocation}>عرض الصيدليات القريبة</button>
        </div>}
      </section>

      <div className="quick-order-list-heading"><div><h2>الصيدليات المتاحة</h2><p>{cart?.length ? "تم ترتيب القائمة مع مراعاة توفر منتجات سلتك." : "لا توجد منتجات في السلة — اختر صيدلية للتصفح والطلب الفوري."}</p></div><button type="button" className="quick-order-smart" onClick={smartPick} disabled={loading || !pharmacyRows.length}><Sparkles size={17} /> الاختيار التلقائي الذكي</button></div>
      {loading && <p className="quick-order-state"><Activity size={18} /> جارٍ ترتيب الصيدليات حسب موقعك والتوفر…</p>}
      {loadError && <p className="quick-order-state quick-order-error" role="alert">{loadError}</p>}
      {!loading && !loadError && pharmacyRows.length === 0 && <p className="quick-order-state">لا توجد صيدليات متاحة ضمن هذه المنطقة حاليًا.</p>}
      <section className="quick-order-grid" aria-label="قائمة الصيدليات">
        {pharmacyRows.map((pharmacy, index) => <article className={`quick-order-card${index === 0 ? " is-top-choice" : ""}`} key={pharmacy.id}>
          <div className="quick-order-card-top"><span className="quick-order-pharmacy-icon"><Store size={22} /></span>{index === 0 && <span className="quick-order-recommended"><Sparkles size={13} /> الأنسب لك</span>}</div>
          <h3>{pharmacy.name}</h3>
          <p className="quick-order-address"><MapPin size={14} />{pharmacy.address} · {pharmacy.governorate}</p>
          <div className="quick-order-facts"><span><Navigation size={14} />{formatDistance(pharmacy.distanceMeters)}</span><span><Truck size={14} />{pharmacy.delivery?.available ? `${pharmacy.delivery.estimatedMinutes || 90} دقيقة` : "لا يوجد توصيل"}</span><span><PackageCheck size={14} />{pharmacy.canFulfill === false ? "بعض منتجات السلة غير متاحة" : `${pharmacy.availableProductCount ?? 0} منتج متاح`}</span></div>
          <div className="quick-order-status"><span className={pharmacy.openingStatus === "open" || pharmacy.openingStatus === "unknown" ? "is-open" : "is-unknown"}><Clock3 size={14} />{pharmacy.openingStatus === "open" ? "مفتوحة الآن" : pharmacy.openingStatus === "closed" ? "مغلقة الآن" : pharmacy.delivery?.available ? "متاحة للطلب الفوري" : "حالة العمل غير محددة"}</span><span><Phone size={14} />{pharmacy.phone || "بيانات الاتصال غير متاحة"}</span></div>
          <button type="button" className="quick-order-select" onClick={() => choose(pharmacy)}>{cart?.length && pharmacy.canFulfill === false ? "اختيار الصيدلية رغم نقص التوفر" : "اختيار وتصفح الصيدلية"}<ArrowRight size={16} /></button>
        </article>)}
      </section>
    </main>
  );
}
