// ============================================================================
// برنامج ولاء دواك (DAWAK Loyalty Program)
// يتابع عدد طلبات العميل المؤهلة من 0 إلى 10 طلبات لمنحه خصم 15% على الطلب التالي.
// ============================================================================

import { normalizePhone } from "../api/sessionApi.js";
import { readSession as readCustomerSession } from "../api/customerApi.js";

export const LOYALTY_TARGET_ORDERS = 10;
export const LOYALTY_DISCOUNT_RATE = 0.30;
export const LOYALTY_DISCOUNT_PERCENT = 30;

const ORDERS_STORAGE_KEY = "dawak-orders";
const EXCLUDED_ORDER_STATUSES = new Set(["cancelled", "unavailable", "rejected"]);

/**
 * قراءة الطلبات المخزنة محليًا بأمان.
 */
function readStoredOrders() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * تصفية الطلبات الخاصة بالعميل عبر معرّف الحساب أو رقم الهاتف.
 */
export function filterLoyaltyOrders(orders = [], { customerId = "", phone = "" } = {}) {
  let targetCustomerId = String(customerId || "").trim();
  let targetPhone = normalizePhone(phone);

  if (!targetCustomerId && !targetPhone) {
    try {
      const session = readCustomerSession();
      targetCustomerId = session?.customerId || "";
      targetPhone = normalizePhone(session?.phone || "");
    } catch {
      /* الجلسة غير متاحة */
    }
  }

  if (!targetCustomerId && !targetPhone) {
    return [];
  }

  return (Array.isArray(orders) ? orders : []).filter((order) => {
    if (!order) return false;
    if (targetCustomerId && order.customerId && order.customerId === targetCustomerId) {
      return true;
    }
    return Boolean(targetPhone) && normalizePhone(order.customer?.phone) === targetPhone;
  });
}

/**
 * حساب حالة التقدم في برنامج ولاء دواك انطلاقًا من مصفوفة طلبات العميل.
 */
export function calculateLoyaltyProgress(orders = []) {
  const validOrders = (Array.isArray(orders) ? orders : []).filter(
    (order) => order && !EXCLUDED_ORDER_STATUSES.has(order.status),
  );

  const redeemedCount = validOrders.filter((order) => Boolean(order.loyaltyRedeemed)).length;
  const qualifyingOrdersCount = validOrders.filter((order) => !order.loyaltyRedeemed).length;

  const unredeemedOrders = Math.max(
    0,
    qualifyingOrdersCount - redeemedCount * LOYALTY_TARGET_ORDERS,
  );

  const availableRewards = Math.floor(unredeemedOrders / LOYALTY_TARGET_ORDERS);
  const isRewardUnlocked = availableRewards > 0;
  const progressOrders = isRewardUnlocked
    ? LOYALTY_TARGET_ORDERS
    : unredeemedOrders % LOYALTY_TARGET_ORDERS;
  const remainingOrders = Math.max(0, LOYALTY_TARGET_ORDERS - progressOrders);
  const progressPercent = Math.min(
    100,
    Math.round((progressOrders / LOYALTY_TARGET_ORDERS) * 100),
  );

  return {
    target: LOYALTY_TARGET_ORDERS,
    discountRate: LOYALTY_DISCOUNT_RATE,
    discountPercent: LOYALTY_DISCOUNT_PERCENT,
    totalValidOrders: validOrders.length,
    qualifyingOrdersCount,
    redeemedCount,
    availableRewards,
    isRewardUnlocked,
    progressOrders,
    remainingOrders,
    progressPercent,
  };
}

/**
 * قراءة وحساب حالة الولاء للعميل الحالي مباشرة من التخزين المحلي.
 */
export function getCustomerLoyaltyStatus({ customerId = "", phone = "" } = {}) {
  const allOrders = readStoredOrders();
  const customerOrders = filterLoyaltyOrders(allOrders, { customerId, phone });
  return calculateLoyaltyProgress(customerOrders);
}

/**
 * حساب قيمة خصم الولاء (15%) على إجمالي المنتجات.
 */
export function calculateLoyaltyDiscount(subtotal, isApplied = true) {
  if (!isApplied) return 0;
  const numericSubtotal = Number(subtotal);
  if (!Number.isFinite(numericSubtotal) || numericSubtotal <= 0) return 0;
  return Number((numericSubtotal * LOYALTY_DISCOUNT_RATE).toFixed(2));
}
