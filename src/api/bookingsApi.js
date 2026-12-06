import { getCustomerOrders } from "./ordersApi";
import { getMyReservations } from "./mockApi";
import { normalizePhone } from "./sessionApi";
import { readSession as readCustomerSession } from "./customerApi";

// سجلات العميل مرتبطة بحسابه (customerId) أو برقم هاتفه: طلبات السلة/الطلب السريع + حجوزات الأدوية
export async function getMyBookings(identity = null) {
  const session = readCustomerSession();
  let targetCustomerId = "";
  let targetPhone = "";

  if (typeof identity === "string") {
    if (identity.startsWith("c_") || identity.startsWith("cust_") || identity.length > 15) {
      targetCustomerId = identity;
    } else {
      targetPhone = normalizePhone(identity);
    }
  } else if (identity && typeof identity === "object") {
    targetCustomerId = identity.customerId || "";
    targetPhone = normalizePhone(identity.phone || "");
  }

  if (!targetCustomerId && !targetPhone && session) {
    targetCustomerId = session.customerId || "";
    targetPhone = normalizePhone(session.phone || "");
  }

  // إذا لم يكن هناك عميل مسجل دخول (زائر)، إرجاع قوائم فارغة فورًا لضمان الخصوصية
  if (!targetCustomerId && !targetPhone) {
    return { orders: [], reservations: [] };
  }

  const [orders, reservations] = await Promise.all([
    getCustomerOrders({ customerId: targetCustomerId, phone: targetPhone }).catch(() => []),
    getMyReservations({ customerId: targetCustomerId, phone: targetPhone }).catch(() => []),
  ]);

  return { orders, reservations };
}
