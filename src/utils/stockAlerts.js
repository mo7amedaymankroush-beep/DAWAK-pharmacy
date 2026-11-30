// ============================================================================
// تنبيهات توفر الأدوية — تُحفظ في localStorage تحت dawak-stock-alerts
// كل تنبيه يحمل تفاصيل المنتج كاملة (الاسم/الاستخدام/التركيز/السعر) ليظهر
// كبطاقة تفاعلية في «حجوزاتي» وصفحة حساب العميل.
// ============================================================================
import { getIndication } from "./productIndication";
import { readSession as readCustomerSession } from "../api/customerApi";

const STORAGE_KEY = "dawak-stock-alerts";
const EVENT = "dawak:stock-alerts-updated";

export function announceStockAlerts() {
  try {
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* الحدث اختياري */
  }
}

export function subscribeStockAlerts(listener) {
  const handler = () => listener();
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function readStockAlerts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// تنبيهات العميل الحالي فقط (حسب معرّف الحساب أو رقم الجوال)
export function readMyStockAlerts() {
  let session = null;
  try {
    session = readCustomerSession();
  } catch {
    session = null;
  }
  const alerts = readStockAlerts();
  if (!session?.customerId) return alerts;
  return alerts.filter(
    (alert) => !alert.customerId || alert.customerId === session.customerId,
  );
}

function writeAlerts(alerts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    /* التخزين غير متاح */
  }
  announceStockAlerts();
  return alerts;
}

export function isAlertActive(drugId) {
  return readStockAlerts().some(
    (alert) => String(alert.drugId) === String(drugId),
  );
}

// method: "whatsapp" | "sms" — نحتفظ بتفاصيل المنتج كاملة للعرض في «حجوزاتي»
export function saveStockAlert({ drug, phone, method = "whatsapp" }) {
  if (!drug) return readStockAlerts();

  let session = null;
  try {
    session = readCustomerSession();
  } catch {
    session = null;
  }

  const alerts = readStockAlerts().filter(
    (alert) => String(alert.drugId) !== String(drug.id),
  );
  alerts.push({
    drugId: drug.id,
    drugName: drug.name,
    product: {
      id: drug.id,
      name: drug.name,
      brand: drug.brand || "",
      detail: drug.detail || "",
      strength: drug.strength || "",
      form: drug.form || "",
      size: drug.size || "",
      price: Number(drug.price) || 0,
      indication: drug.indication || getIndication(drug),
      activeIngredient: drug.activeIngredient || "",
      category: drug.category || "",
      image: drug.image || null,
    },
    phone: phone || session?.phone || "",
    method,
    customerId: session?.customerId || null,
    status: "waiting",
    createdAt: Date.now(),
  });
  return writeAlerts(alerts);
}

export function removeStockAlert(drugId) {
  return writeAlerts(
    readStockAlerts().filter(
      (alert) => String(alert.drugId) !== String(drugId),
    ),
  );
}

// «محاكاة توفر المنتج الآن» — يحوّل التنبيه إلى حالة «متوفر» ليطلب العميل فورًا
export function markAlertAvailable(drugId) {
  return writeAlerts(
    readStockAlerts().map((alert) =>
      String(alert.drugId) === String(drugId)
        ? { ...alert, status: "available", availableAt: Date.now() }
        : alert,
    ),
  );
}
