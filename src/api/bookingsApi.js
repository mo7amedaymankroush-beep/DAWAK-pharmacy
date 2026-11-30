import { getCustomerOrders } from "./ordersApi";
import { getMyReservations } from "./mockApi";
import { normalizePhone } from "./sessionApi";
import { readSession as readCustomerSession } from "./customerApi";

// سجلات العميل مرتبطة بحسابه (customerId) أو برقم هاتفه: طلبات السلة/الطلب السريع + حجوزات الأدوية
export async function getMyBookings(phone) {
  const targetPhone = normalizePhone(phone);
  let targetCustomerId = "";
  try {
    targetCustomerId = readCustomerSession()?.customerId || "";
  } catch {
    targetCustomerId = "";
  }

  if (!targetPhone && !targetCustomerId) {
    return { orders: [], reservations: [] };
  }

  const [orders, reservations] = await Promise.all([
    getCustomerOrders().catch(() => []),
    getMyReservations().catch(() => []),
  ]);

  const belongs = (recordPhone, recordCustomerId) => {
    if (targetCustomerId && recordCustomerId && recordCustomerId === targetCustomerId) return true;
    return Boolean(targetPhone) && normalizePhone(recordPhone) === targetPhone;
  };

  return {
    orders: orders.filter((order) => belongs(order.customer?.phone, order.customerId)),
    reservations: reservations.filter((reservation) =>
      belongs(reservation.customerPhone, reservation.customerId),
    ),
  };
}
