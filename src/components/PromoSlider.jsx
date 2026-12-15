import { useEffect, useRef, useState } from "react";
import {
  MapPin,
  Pill,
  Hospital,
  BadgeCheck,
  Check,
  Truck,
  Star,
  Clock,
  ArrowLeft,
  ArrowRight,
  Store,
  CalendarDays,
  Percent,
  BellRing,
} from "lucide-react";
import { pharmacies } from "../data/pharmacies";
import "./PromoSlider.css";

const SLIDE_COUNT = 3;

export default function PromoSlider({ onOpenLocationPicker, onBrowsePharmacies, onOpenMonthlyRx, lang = "ar" }) {
  const isEnglish = lang === "en";
  const [activeSlide, setActiveSlide] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const hoverRef = useRef(false);
  const dragStartXRef = useRef(null);

  // تقليب تلقائي كل 5 ثوانٍ — يتوقف عند تمرير الماوس
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!hoverRef.current) {
        setActiveSlide((current) => (current + 1) % SLIDE_COUNT);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  function goToSlide(index) {
    setActiveSlide((index + SLIDE_COUNT) % SLIDE_COUNT);
  }

  function handleMouseDown(event) {
    if (event.button !== 0 || event.target.closest("button, a, input, textarea, select, [role=\"tab\"]")) return;
    dragStartXRef.current = event.clientX;
    setIsDragging(true);
  }

  function finishMouseDrag(event) {
    if (dragStartXRef.current === null) return;
    const dragDistance = event.clientX - dragStartXRef.current;
    if (Math.abs(dragDistance) >= 50) {
      // السحب لليسار يعرض الشريحة التالية، والسحب لليمين يعيد السابقة.
      goToSlide(activeSlide + (dragDistance < 0 ? 1 : -1));
    }
    dragStartXRef.current = null;
    setIsDragging(false);
  }

  function handleMouseMove(event) {
    if (dragStartXRef.current !== null) event.preventDefault();
  }

  const featuredPharmacies = pharmacies.filter((item) => item.isActive).slice(0, 3);

  return (
    <section
      className={`promo-slider overflow-hidden rounded-2xl w-full select-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      aria-roledescription="carousel"
      aria-label="عروض وخدمات دواك"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={finishMouseDrag}
      onMouseEnter={() => { hoverRef.current = true; }}
      onMouseLeave={(event) => {
        hoverRef.current = false;
        finishMouseDrag(event);
      }}
    >

      {/* في RTL الشرائح تترتب من اليمين لليسار، لذا الإزاحة موجبة. في LTR الإزاحة سالبة. */}
      <div className="promo-viewport">
        <div className="promo-track" style={{ transform: `translateX(${isEnglish ? -activeSlide * 100 : activeSlide * 100}%)` }}>

          {/* الشريحة الأولى — تحديد الموقع الجغرافي */}
          <div
            className={`promo-slide promo-slide--location ${activeSlide === 0 ? "is-active" : ""}`}
            role="group"
            aria-roledescription={isEnglish ? "slide" : "شريحة"}
            aria-label={isEnglish ? "1 of 3" : "1 من 3"}
            aria-hidden={activeSlide !== 0}
          >
            <div className="promo-slide-copy">

              <span className="promo-tag">
                <MapPin size={14} />
                {isEnglish ? "Fast Delivery 📍" : "التوصيل السريع 📍"}
              </span>

              <h2>{isEnglish ? "Set Your Location" : "حدد موقعك"}</h2>

              <p>
                {isEnglish
                  ? "Find the nearest pharmacy and get delivery time instantly."
                  : "اعرف أقرب صيدلية ووقت التوصيل فوراً."}
              </p>

              <button
                type="button"
                className="promo-cta promo-cta--orange"
                onClick={() => {
                  if (onOpenLocationPicker) onOpenLocationPicker();
                  else window.location.hash = "#products";
                }}
              >
                📍 {isEnglish ? "Set Location" : "تحديد الموقع"}
                {isEnglish ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
              </button>

            </div>

            <div className="promo-visual promo-visual--location" aria-hidden="true">
              <div className="promo-map-card">
                <div className="promo-map-grid" />
                <span className="promo-map-road promo-map-road--one" />
                <span className="promo-map-road promo-map-road--two" />
                <span className="promo-map-road promo-map-road--three" />
                <svg className="promo-map-route" viewBox="0 0 320 190" role="presentation">
                  <path d="M62 136 C94 136 94 92 132 92 S181 60 209 70 S235 111 267 56" />
                </svg>
                <span className="promo-map-marker promo-map-marker--pharmacy"><Hospital size={19} /></span>
                <span className="promo-map-marker promo-map-marker--customer"><MapPin size={20} /></span>
                <div className="promo-map-label promo-map-label--pharmacy">{isEnglish ? "Pharmacy" : "صيدلية"}</div>
                <div className="promo-map-label promo-map-label--customer">{isEnglish ? "Your location" : "موقعك"}</div>
                <div className="promo-map-distance"><span className="promo-live-dot" />{isEnglish ? "Nearest pharmacy · 1.2 km" : "أقرب صيدلية على بُعد 1.2 كم"}</div>
                <div className="promo-map-delivery"><Truck size={16} /><span>{isEnglish ? "Fast delivery in 30 min" : "توصيل سريع خلال 30 دقيقة"}<b>⚡</b></span></div>
              </div>
            </div>

          </div>

          {/* الشريحة الثالثة — الصيدليات المسجلة */}
          <div
            className={`promo-slide promo-slide--pharmacies ${activeSlide === 2 ? "is-active" : ""}`}
            role="group"
            aria-roledescription={isEnglish ? "slide" : "شريحة"}
            aria-label={isEnglish ? "3 of 3" : "3 من 3"}
            aria-hidden={activeSlide !== 2}
          >
            <div className="promo-slide-copy">

              <span className="promo-tag promo-tag--light">
                <Store size={14} />
                {isEnglish ? "Pharmacy Network" : "شبكة الصيدليات"}
              </span>

              <h2>{isEnglish ? "Certified Pharmacies at Your Service" : "صيدليات معتمدة في خدمتك"}</h2>

              <p>
                {isEnglish
                  ? "Browse all registered pharmacies in your area, compare availability, and order with one click"
                  : "تصفح جميع الصيدليات المسجلة في منطقتك، قارن التوفر، واطلب دوائك بضغطة زر"}
              </p>

              <button
                type="button"
                className="promo-cta promo-cta--white"
                onClick={() => {
                  if (onBrowsePharmacies) onBrowsePharmacies();
                  else window.location.hash = "#pharmacies";
                }}
              >
                🏥 {isEnglish ? "Browse Registered Pharmacies" : "تصفح الصيدليات المسجلة"}
                {isEnglish ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
              </button>

            </div>

            <div className="promo-visual promo-visual--pharmacies" aria-hidden="true">

              {featuredPharmacies.map((pharmacy, index) => (
                <button
                  type="button"
                  className={`promo-mini-card promo-mini-card--${index + 1}`}
                  key={pharmacy.id}
                  onClick={() => {
                    if (onBrowsePharmacies) onBrowsePharmacies();
                    else window.location.hash = "#pharmacies";
                  }}
                  aria-label={isEnglish ? `Browse ${pharmacy.name}` : `تصفح ${pharmacy.name}`}
                >

                  <div className="promo-mini-card-head">
                    <span className="promo-mini-logo">
                      <Hospital size={16} />
                    </span>

                    <span className="promo-mini-verified">
                      <BadgeCheck size={14} />
                      {isEnglish ? "Verified" : "موثّقة"}
                    </span>
                  </div>

                  <strong>{pharmacy.name.replace("فرع دواك التجريبي - ", "")}</strong>

                  <small>{isEnglish ? `${pharmacy.city} · ${pharmacy.area}` : `${pharmacy.city} · ${pharmacy.area}`}</small>

                  <span className="promo-mini-rating"><Star size={12} fill="currentColor" /> 4.9 <i>·</i> <span className="promo-open-dot" />{isEnglish ? "Open now" : "مفتوح الآن"}</span>
                  <span className="promo-mini-delivery">
                    <Clock size={12} /> {isEnglish ? `Delivery in ${pharmacy.delivery?.estimatedMinutes || 60} mins` : `التوصيل خلال ${pharmacy.delivery?.estimatedMinutes || 60} دقيقة`}
                  </span>

                </button>
              ))}

            </div>

          </div>

          {/* الشريحة الثانية — الروشتة الشهرية */}
          <div
            className={`promo-slide promo-slide--monthly ${activeSlide === 1 ? "is-active" : ""}`}
            role="group"
            aria-roledescription={isEnglish ? "slide" : "شريحة"}
            aria-label={isEnglish ? "2 of 3" : "2 من 3"}
            aria-hidden={activeSlide !== 1}
          >
            <div className="promo-slide-copy">

              <span className="promo-tag promo-tag--monthly">
                <Percent size={14} />
                {isEnglish ? "5% Permanent Discount" : "خصم 5% دائم"}
              </span>

              <h2>{isEnglish ? "Your monthly prescription delivered before it runs out with 5% off 💊" : "روشتتك الشهرية.. توصلك قبل ما تخلص بخصم 5% 💊"}</h2>

              <p>
                {isEnglish
                  ? "Register your blood pressure, diabetes, or monthly meds once and we will remind you and deliver regularly."
                  : "سجّل أدوية الضغط، السكر، أو العلاج الشهري مرة واحدة وهنفكرك ونوصلهالك بانتظام."}
              </p>

              <button
                type="button"
                className="promo-cta promo-cta--mint"
                onClick={() => {
                  if (onOpenMonthlyRx) onOpenMonthlyRx();
                  else window.location.hash = "#consultation";
                }}
              >
                📅 {isEnglish ? "Schedule My Monthly Rx" : "جدولة روشتتي الشهرية"}
                {isEnglish ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
              </button>

            </div>

            <div className="promo-visual promo-visual--monthly" aria-hidden="true">

              <div className="promo-monthly-stack promo-monthly-stack--back" />
              <div className="promo-monthly-card">
                <div className="promo-monthly-head">
                  <span className="promo-monthly-pill-icon"><Pill size={18} /></span>
                  <span className="promo-monthly-badge">{isEnglish ? "Monthly plan" : "جدولك الشهري"}</span>
                </div>
                <strong>{isEnglish ? "Your monthly medicines" : "أدويتك الشهرية"}</strong>
                <div className="promo-med-list">
                  <div><span className="promo-med-icon"><Pill size={14} /></span><span>{isEnglish ? "Tablets · 2 packs" : "شريط أقراص · عبوتان"}</span><Check size={15} /></div>
                  <div><span className="promo-med-icon promo-med-icon--coral">💊</span><span>{isEnglish ? "Capsules · 1 pack" : "كبسولات · عبوة واحدة"}</span><Check size={15} /></div>
                </div>
                <span className="promo-scheduled"><Check size={13} />{isEnglish ? "Automatically scheduled" : "مجدول تلقائياً"}</span>
                <div className="promo-monthly-facts">
                  <span><CalendarDays size={13} /> {isEnglish ? "Next delivery: 15th" : "التوصيل القادم: يوم 15"}</span>
                  <span><BellRing size={13} /> {isEnglish ? "Reminder 2 days before" : "تذكير قبل يومين"}</span>
                </div>
              </div>
              <span className="promo-monthly-float"><Percent size={17} /><span>{isEnglish ? "5% off every month" : "خصم 5% تلقائي كل شهر"}</span></span>

            </div>

          </div>

        </div>
      </div>

      {/* أسهم التنقل الجانبية */}
      <button
        type="button"
        className="promo-arrow promo-arrow--prev"
        aria-label={isEnglish ? "Previous slide" : "الشريحة السابقة"}
        onClick={() => goToSlide(activeSlide - 1)}
      >
        {isEnglish ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
      </button>

      <button
        type="button"
        className="promo-arrow promo-arrow--next"
        aria-label={isEnglish ? "Next slide" : "الشريحة التالية"}
        onClick={() => goToSlide(activeSlide + 1)}
      >
        {isEnglish ? <ArrowRight size={18} /> : <ArrowLeft size={18} />}
      </button>

      {/* نقاط التنقل */}
      <div className="promo-dots" role="tablist" aria-label={isEnglish ? "Slide navigation" : "التنقل بين الشرائح"}>
        {Array.from({ length: SLIDE_COUNT }, (_, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={activeSlide === index}
            aria-label={isEnglish ? `Slide ${index + 1}` : `الشريحة ${index + 1}`}
            className={`promo-dot ${activeSlide === index ? "is-active" : ""}`}
            onClick={() => goToSlide(index)}
          />
        ))}
      </div>

    </section>
  );
}
