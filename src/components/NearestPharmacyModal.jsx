// ============================================================
// NearestPharmacyModal — نافذة موحّدة لطلب منتج من أقرب صيدلية.
// الخطوة 1: تحديد الموقع عبر LocationPickerModal الموجود (GPS أو يدوي)
// الخطوة 2: عرض الصيدليات المتوفرة بالمنتج — المسافة + السعر + التوفر،
//           مع زر «الاختيار التلقائي» (الأنسب: متوفرة + أقرب) واختيار يدوي.
// تعتمد على PharmacyContext لحفظ الصيدلية/الموقع أثناء التنقل.
// ============================================================

import { useEffect, useMemo, useState } from "react";
import {
  X,
  LocateFixed,
  MapPin,
  Navigation,
  Zap,
  CheckCircle2,
  Truck,
  PackageX,
} from "lucide-react";
import LocationPickerModal from "./LocationPickerModal";
import "./location-picker.css";
import { usePharmacy } from "../context/PharmacyContext";
import { getPharmaciesForProduct } from "../api/pharmaciesApi";
import { distanceBetween } from "../utils/locationUtils";
import money from "../utils/money";

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return null;
  if (meters < 1000) return `${Math.round(meters)} م`;
  return `${(meters / 1000).toFixed(1)} كم`;
}

export default function NearestPharmacyModal({
  product,
  onClose,
  onSelected, // (pharmacy) => void — بعد اختيار صيدلية بنجاح
}) {
  const { userLocation, chooseLocation, choosePharmacy } = usePharmacy();
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

  // لو المستخدم حدد موقعًا سابقًا (GPS أو يدوي) نتخطى خطوة الموقع مباشرة
  const hasLocation = Boolean(userLocation);

  // جلب الصيدليات المتوفرة بالمنتج (بدون فلترة جغرافية ثم نرتب بالمسافة)
  useEffect(() => {
    if (!hasLocation) return;
    let active = true;
    setLoading(true);
    getPharmaciesForProduct(product.id)
      .then((list) => {
        if (active) setPharmacies(list);
      })
      .catch(() => {
        if (active) setPharmacies([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product.id, hasLocation]);

  // نقطة المستخدم للمسافة: إحداثيات GPS إن وجدت
  const userPoint = useMemo(() => {
    if (userLocation?.mode === "gps" && userLocation.latitude != null) {
      return {
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
      };
    }
    return null;
  }, [userLocation]);

  // الصيدليات مرتبة: المتوفرة أولًا، ثم الأقرب، ثم الأرخص سعرًا
  const sorted = useMemo(() => {
    return pharmacies
      .map((pharmacy) => {
        let distanceMeters = null;
        if (
          userPoint &&
          Number.isFinite(pharmacy.latitude) &&
          Number.isFinite(pharmacy.longitude)
        ) {
          distanceMeters = distanceBetween(
            userPoint.latitude,
            userPoint.longitude,
            pharmacy.latitude,
            pharmacy.longitude,
          );
        }
        return { ...pharmacy, distanceMeters };
      })
      .sort((a, b) => {
        if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
        const distA = a.distanceMeters ?? Infinity;
        const distB = b.distanceMeters ?? Infinity;
        if (distA !== distB) return distA - distB;
        return (a.price ?? Infinity) - (b.price ?? Infinity);
      });
  }, [pharmacies, userPoint]);

  // الصيدلية الأنسب تلقائيًا: متوفرة + أقرب (أول عنصر في الترتيب)
  const best = useMemo(
    () => sorted.find((ph) => ph.isAvailable) || null,
    [sorted],
  );

  function selectPharmacy(pharmacy) {
    setSelectedId(pharmacy.id);
    choosePharmacy({ id: pharmacy.id, name: pharmacy.name });
    onSelected?.(pharmacy);
    onClose?.();
  }

  // ============ الخطوة 1: تحديد الموقع (إعادة استخدام LocationPickerModal) ============
  if (!hasLocation) {
    return (
      <LocationPickerModal
        initialLocation={null}
        onChoose={(choice) => {
          // mode: "gps" يحمل إحداثيات المستخدم — mode: "manual" يحدد المنطقة فقط
          if (choice?.mode === "gps") {
            chooseLocation({
              mode: "gps",
              latitude: choice.latitude,
              longitude: choice.longitude,
              governorate: choice.governorate || "",
              city: choice.city || "",
              area: choice.area || "",
            });
          } else if (choice?.mode === "manual") {
            // اختيار يدوي: استخدم الصيدلية التي حددها الموقع (إن وُجدت) كاختيار مبدئي
            chooseLocation({
              mode: "manual",
              latitude: choice.latitude ?? null,
              longitude: choice.longitude ?? null,
              governorate: choice.governorate || "",
              city: choice.city || "",
              area: choice.area || "",
              pharmacyId: choice.pharmacyId ?? null,
              pharmacyName: choice.pharmacyName || "",
            });
          } else {
            // تخطي: نكمل بقائمة الصيدليات بدون مسافة
            chooseLocation({ mode: "skipped" });
          }
        }}
        onClose={onClose}
      />
    );
  }

  // ============ الخطوة 2: قائمة الصيدليات القريبة ============
  return (
    <div
      className="np-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="np-card" role="dialog" aria-modal="true" dir="rtl">
        <header className="np-header">
          <div>
            <h2 className="np-title">
              <MapPin size={18} /> اطلب من أقرب صيدلية
            </h2>
            <p className="np-sub">
              «{product.name}» — الصيدليات مرتبة بالأقرب والأرخص والتوفر.
            </p>
          </div>
          <button
            type="button"
            className="np-close"
            onClick={onClose}
            aria-label="إغلاق نافذة اختيار الصيدلية"
          >
            <X size={18} />
          </button>
        </header>

        <div className="np-loc-strip">
          <span className="np-loc-chip">
            {userLocation?.mode === "gps" ? (
              <>
                <LocateFixed size={14} /> موقعي الحالي (GPS)
              </>
            ) : userLocation?.mode === "manual" ? (
              <>
                <MapPin size={14} />{" "}
                {[
                  userLocation.governorate,
                  userLocation.city,
                  userLocation.area,
                ]
                  .filter(Boolean)
                  .join(" - ") || "موقع يدوي"}
              </>
            ) : (
              <>
                <MapPin size={14} /> كل الصيدليات
              </>
            )}
          </span>
          <button
            type="button"
            className="np-loc-change"
            onClick={() => {
              // إعادة فتح خطوة تحديد الموقع (تغيير المنطقة / GPS)
              chooseLocation(null);
            }}
          >
            تغيير الموقع
          </button>
        </div>

        {best && (
          <button
            type="button"
            className="np-auto-btn"
            onClick={() => selectPharmacy(best)}
          >
            <Zap size={16} />
            <span className="np-auto-text">
              <strong>الاختيار التلقائي — الأقرب المتوفر</strong>
              <small>
                {best.name}
                {Number.isFinite(best.distanceMeters) &&
                  ` · ${formatDistance(best.distanceMeters)}`}
                {best.price != null && ` · ${money(best.price)}`}
              </small>
            </span>
            <CheckCircle2 size={18} className="np-auto-arrow" />
          </button>
        )}

        <div className="np-list" role="list">
          {loading ? (
            <p className="np-msg">جاري تحميل الصيدليات المتوفرة...</p>
          ) : sorted.length === 0 ? (
            <p className="np-msg">
              <PackageX size={16} /> لا توجد صيدليات متوفرة بهذا المنتج حاليًا.
            </p>
          ) : (
            sorted.map((pharmacy) => {
              const distance = formatDistance(pharmacy.distanceMeters);
              return (
                <div
                  key={pharmacy.id}
                  className={`np-row${pharmacy.isAvailable ? "" : " np-row--out"}`}
                  role="listitem"
                >
                  <div className="np-row-info">
                    <strong className="np-row-name">{pharmacy.name}</strong>
                    <span className="np-row-address">
                      {[pharmacy.area, pharmacy.city]
                        .filter(Boolean)
                        .join(" - ")}
                    </span>
                    <div className="np-row-meta">
                      {distance && (
                        <span className="np-chip np-chip--dist">
                          <Navigation size={12} /> {distance}
                        </span>
                      )}
                      {pharmacy.price != null && (
                        <span className="np-chip np-chip--price">
                          <Truck size={12} /> {money(pharmacy.price)}
                        </span>
                      )}
                      <span
                        className={`np-chip ${
                          pharmacy.isAvailable
                            ? pharmacy.quantity <= 2
                              ? "np-chip--low"
                              : "np-chip--ok"
                            : "np-chip--out"
                        }`}
                      >
                        {pharmacy.isAvailable
                          ? pharmacy.quantity <= 2
                            ? `كمية محدودة (${pharmacy.quantity})`
                            : `متوفر (${pharmacy.quantity})`
                          : "غير متوفر"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="np-select-btn"
                    disabled={!pharmacy.isAvailable}
                    onClick={() => selectPharmacy(pharmacy)}
                  >
                    {pharmacy.isAvailable ? "اطلب من هنا" : "غير متوفر"}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {selectedId && (
          <p className="np-done" aria-live="polite">
            <CheckCircle2 size={15} /> تم اختيار الصيدلية — جاري إضافة الطلب
            للعربة.
          </p>
        )}
      </div>
    </div>
  );
}
