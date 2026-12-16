import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Flame } from "lucide-react";

import ProductCard from "./ProductCard";
import "./weight-loss.css";

export default function WeightLossSection({ products, onOpenProduct, onAddToCart, onBookProduct, onViewAll }) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const isRtlRef = useRef(true);

  // فتح صفحة المنتجات مفلترة على قسم خسارة الوزن (من البانر أو زر عرض الكل)
  const openWeightLossProducts = () => {
    if (onViewAll) {
      onViewAll();
      return;
    }
  };

  const [offset, setOffset] = useState(0);
  const [maxOffset, setMaxOffset] = useState(0);

  // نقيس عرض الشريط بعد الرسم (وبعد تغيّر المقاس) لتحديد حدود التمرير
  useEffect(() => {
    function measure() {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track) return;

      isRtlRef.current = getComputedStyle(track).direction === "rtl";
      setMaxOffset(Math.max(0, track.scrollWidth - viewport.clientWidth));
    }

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [products.length]);

  useEffect(() => {
    setOffset((current) => Math.min(current, maxOffset));
  }, [maxOffset]);

  const atStart = offset <= 0;
  const atEnd = maxOffset === 0 || offset >= maxOffset - 1;

  // التمرير للأمام (1) أو للخلف (-1) بمقدار 80% من عرض الشريط
  function scrollRail(direction) {
    const step = Math.round((viewportRef.current?.clientWidth ?? 320) * 0.8);

    setOffset((current) => {
      const next = current + direction * step;
      return Math.min(Math.max(next, 0), maxOffset);
    });
  }

  // في RTL يتحرك المسار لليمين لإظهار البطاقات التالية
  const shift = isRtlRef.current ? offset : -offset;

  const handleImageError = (event) => {
    event.target.onerror = null;
    event.target.src = "/dawak-logo.jpg";
  };

  // صور البانر الترويجي ( products: 133, 134, 135, 136.jpg )
  const bannerImages = [136, 135, 134, 133];

  return (
    <section className="wl-section" aria-labelledby="weight-loss-title">

      {/* بانر الحملة الترويجي العريض — قابل للضغط للانتقال لصفحة المنتجات مفلترة */}
      <button
        type="button"
        className="wl-banner wl-banner--clickable"
        aria-label="تسوّق كل منتجات رحلة خسارة الوزن من جريبكسون"
        onClick={openWeightLossProducts}
      >
        {/* صور المنتجات على اليسار (RTL end) — مائلة ومتداخلة */}
        <div className="wl-banner-images" aria-hidden="true">
          {bannerImages.map((id) => (
            <img
              key={id}
              src={`/images/clean/${id}.jpg`}
              alt=""
              className="wl-banner-img"
              onError={handleImageError}
            />
          ))}
        </div>

        <div className="wl-banner-copy">
          <span className="wl-banner-icon" aria-hidden="true">
            <Flame size={22} />
          </span>
          <h2 id="weight-loss-title">كل اللي محتاجه لرحلة خسارة الوزن</h2>
          <p>{products.length} منتجات من جريبكسون</p>
        </div>
      </button>

      {/* شريط التحكم: رابط عرض الكل على اليمين + أسهم التمرير */}
      <div className="wl-head">
        <button type="button" className="wl-view-all" onClick={openWeightLossProducts}>
          عرض الكل {'>'}
          <ArrowLeft size={15} aria-hidden="true" />
        </button>

        <div className="wl-arrows" role="group" aria-label="التنقل بين منتجات القسم">
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            disabled={atStart}
            aria-label="عرض المنتجات السابقة"
          >
            <ChevronRight size={16} />
          </button>

          <button
            type="button"
            onClick={() => scrollRail(1)}
            disabled={atEnd}
            aria-label="عرض المزيد من المنتجات"
          >
            <ChevronLeft size={16} />
          </button>
        </div>
      </div>

      {/* شريط المنتجات الأفقي مع تمرير */}
      <div className="wl-viewport" ref={viewportRef}>
        <div
          className="wl-track"
          ref={trackRef}
          style={{ transform: `translateX(${shift}px)` }}
        >
          {products.map((product) => (
            <div className="wl-item" key={product.id}>
              <ProductCard
                product={product}
                onOpen={onOpenProduct}
                onAdd={onAddToCart}
                onBook={onBookProduct}
              />
            </div>
          ))}
        </div>
      </div>

    </section>
  );
}
