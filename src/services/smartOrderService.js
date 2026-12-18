// ============================================================
// smartOrderService — خدمة مشتركة للطلب الذكي من الصيدليات
// تعتمد فقط على البيانات الموجودة: pharmacies + pharmacyInventory
// ومسافة هافيرسين من locationUtils — دون تكرار أي منطق في الصفحات.
// ============================================================

import { pharmacies } from "../data/pharmacies";
import { pharmacyInventory } from "../data/pharmacyInventory";
import { distanceBetween } from "../utils/locationUtils";
import { getCheckoutPharmacies, getPharmacies } from "../api/pharmaciesApi";

// مفاتيح التخزين الموحدة (نفس المفاتيح المستخدمة في App.jsx)
export const STORAGE_KEYS = {
  selectedPharmacy: "dawak-selected-pharmacy",
  locationChoice: "dawak-pharmacy-location-choice",
};

// ---------------- 1) طلب GPS عند الطلب فقط ----------------

/**
 * يطلب إذن/موقع GPS للمستخدم عند الضغط على «اطلب» فقط.
 * لا يُطلب الموقع مسبقًا ولا في الخلفية.
 * @returns {Promise<{latitude:number, longitude:number}>}
 * يرفض خطأً عند الرفض/عدم التوفر/انتهاء المهلة — عندئذٍ تعرض الواجهة
 * خيار تحديد المنطقة يدويًا (fallback).
 */
export function requestGpsLocation({ timeoutMs = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("GEOLOCATION_UNSUPPORTED"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        const code =
          error?.code === error?.PERMISSION_DENIED
            ? "GPS_PERMISSION_DENIED"
            : error?.code === error?.POSITION_UNAVAILABLE
              ? "GPS_UNAVAILABLE"
              : "GPS_TIMEOUT";
        reject(new Error(code));
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}

// ---------------- حفظ/قراءة الاختيارات ----------------

/** يحفظ الصيدلية المختارة والموقع في localStorage أثناء التنقل. */
export function persistOrderSelection({
  pharmacy = null,
  location = null,
} = {}) {
  try {
    if (pharmacy?.id) {
      localStorage.setItem(
        STORAGE_KEYS.selectedPharmacy,
        JSON.stringify({ id: pharmacy.id, name: pharmacy.name || "" }),
      );
    } else if (pharmacy === null) {
      localStorage.removeItem(STORAGE_KEYS.selectedPharmacy);
    }
  } catch {
    /* التخزين غير متاح */
  }

  if (location) {
    try {
      const isGps = location.latitude != null && location.longitude != null;
      const payload = isGps
        ? {
            mode: "gps",
            latitude: location.latitude,
            longitude: location.longitude,
          }
        : {
            mode: "manual",
            governorate: location.governorate || "",
            city: location.city || "",
            area: location.area || "",
          };
      localStorage.setItem(
        STORAGE_KEYS.locationChoice,
        JSON.stringify(payload),
      );
    } catch {
      /* التخزين غير متاح */
    }
  }
}

/** يقرأ الصيدلية المختارة محفوظة مسبقًا (أو null). */
export function readStoredPharmacy() {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.selectedPharmacy) || "null",
    );
    if (!parsed || !parsed.id) return null;
    return { id: parsed.id, name: parsed.name || "" };
  } catch {
    return null;
  }
}

/** يقرأ آخر اختيار موقع (GPS أو يدوي) محفوظ مسبقًا (أو null). */
export function readStoredLocation() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.locationChoice) ||
      sessionStorage.getItem(STORAGE_KEYS.locationChoice);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed) return null;
    if (parsed.mode === "gps") {
      return {
        mode: "gps",
        latitude: parsed.latitude ?? null,
        longitude: parsed.longitude ?? null,
      };
    }
    if (parsed.governorate) {
      return {
        mode: "manual",
        governorate: parsed.governorate || "",
        city: parsed.city || "",
        area: parsed.area || "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

// ---------------- 2) الصيدليات المتوفرة بمنتج معين ----------------

/**
 * يُرجع الصيدليات النشطة المتوفر بها المنتج (كمية > 0)
 * مرتبة حسب المسافة من نقطة المستخدم (الأقرب أولًا)،
 * مع مسافة null للصيدليات بلا إحداثيات (تأتي في النهاية).
 * @param {number|string} productId
 * @param {{latitude:number, longitude:number}|null} userLocation
 */
export function findPharmaciesWithProduct(productId, userLocation = null) {
  const availableInventory = pharmacyInventory.filter(
    (item) => String(item.productId) === String(productId) && item.quantity > 0,
  );

  return availableInventory
    .map((item) => {
      const pharmacy = pharmacies.find(
        (ph) => String(ph.id) === String(item.pharmacyId) && ph.isActive,
      );
      if (!pharmacy) return null;
      let distanceMeters = null;
      if (userLocation?.latitude != null && pharmacy.latitude != null) {
        distanceMeters = distanceBetween(
          userLocation.latitude,
          userLocation.longitude,
          pharmacy.latitude,
          pharmacy.longitude,
        );
      }
      return { ...pharmacy, inventory: item, distanceMeters };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.distanceMeters == null && b.distanceMeters == null) return 0;
      if (a.distanceMeters == null) return 1;
      if (b.distanceMeters == null) return -1;
      return a.distanceMeters - b.distanceMeters;
    });
}

/**
 * الترشيح التلقائي للصيدلية الأنسب: متوفرة (كمية > 0) + الأقرب.
 * @returns {object|null} أفضل صيدلية أو null إن لم يوجد توفر.
 */
export function suggestBestPharmacy(productId, userLocation = null) {
  const candidates = findPharmaciesWithProduct(productId, userLocation);
  return candidates[0] || null;
}

/** يرشّح الصيدلية الأفضل لسلة العميل؛ يقدّم اكتمال المخزون ثم القرب والتوصيل. */
export async function rankPharmaciesForQuickOrder(cart = [], userLocation = {}) {
  const [pharmacyList, checkoutOptions] = await Promise.all([
    getPharmacies(userLocation),
    getCheckoutPharmacies(cart, userLocation),
  ]);
  const checkoutById = new Map(checkoutOptions.map((option) => [String(option.id), option]));
  const candidates = pharmacyList.map((pharmacy) => ({
    ...pharmacy,
    ...(checkoutById.get(String(pharmacy.id)) || {}),
  }));
  return candidates.sort((first, second) => {
    if (cart.length && first.canFulfill !== second.canFulfill) return first.canFulfill ? -1 : 1;
    const distanceA = first.distanceMeters ?? Infinity;
    const distanceB = second.distanceMeters ?? Infinity;
    const timeA = first.delivery?.estimatedMinutes ?? Infinity;
    const timeB = second.delivery?.estimatedMinutes ?? Infinity;
    const feeA = first.delivery?.fee ?? Infinity;
    const feeB = second.delivery?.fee ?? Infinity;
    return distanceA - distanceB || timeA - timeB || feeA - feeB;
  });
}

export function chooseBestQuickOrderPharmacy(candidates = [], hasProducts = false) {
  return candidates.find((pharmacy) => !hasProducts || pharmacy.canFulfill) || candidates[0] || null;
}
