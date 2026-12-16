// حجز منتج مباشر (بدون نوافذ منبثقة)
// يُنشئ الحجز باسم العميل المسجل ورقم هاتفه من الجلسة، ثم تُredirect الواجهة لصفحة «حجوزاتي»
import { createProductReservation } from "../api/mockApi";
import { readSession as readCustomerSession } from "../api/customerApi";
import { getSessionPhone } from "../api/sessionApi";

export async function reserveProductNow({ drugId, alertMethod = "whatsapp" }) {
  const session = readCustomerSession();
  if (!session?.customerId) {
    const err = new Error("تسجيل الدخول مطلوب");
    err.requiresLogin = true;
    throw err;
  }
  const phone = String(session.phone || getSessionPhone() || "").trim();
  if (!phone) {
    const err = new Error("رقم الجوال غير مسجل في حسابك");
    err.requiresLogin = true;
    throw err;
  }
  return createProductReservation({ drugId, phone, alertMethod });
}
