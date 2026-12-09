// ============================================================================
// authService — طبقة خدمات المصادقة الموحّدة (خطوتان: إدخال الهوية → رمز التحقق)
// ----------------------------------------------------------------------------
// هذه الطبقة هي نقطة الربط الوحيدة بين الواجهة (PhoneLoginModal) والمصادقة.
// حاليًا تعمل بنسخة تجريبية محلية (localStorage) بدون Backend، وكل دالة
// عليها تعليق  // TODO: Connect to backend API here  لاستبدال منطق المحاكاة
// بنداء REST/GraphQL حقيقي مستقبلًا.
// ============================================================================

import {
  detectIdentifier,
  readCustomers,
  saveSession,
  upsertCustomer,
  readPendingOtp as _readPendingOtp,
} from "./customerApi";

// اسم مدير المنصة — يظهر في الهيدر وترويسة لوحة التحكم عند تفعيل وضع الأدمن
export const PLATFORM_ADMIN_NAME = "Sir Mohamed";
export const PLATFORM_ADMIN_PHONE = "01069147470";
export function isPlatformAdminPhone(phone) {
  const clean = String(phone || "").replace(/\D+/g, "");
  return (
    clean === PLATFORM_ADMIN_PHONE ||
    (clean.length > 10 && clean.endsWith(PLATFORM_ADMIN_PHONE.slice(1)))
  );
}

/** بيانات التحقق المعلّق الحالية (أو null) */
export function readPendingOtp() {
  return _readPendingOtp();
}
import { normalizePhone } from "./sessionApi";

function normalizeEmailSafe(value) {
  return String(value ?? "").trim().toLowerCase();
}

export const OTP_KEY = "dawak-otp-pending";
export const OTP_RESEND_SECONDS = 30;
export const OTP_LENGTH = 4; // رمز تجريبي من 4 أرقام — أي رمز صحيح يعمل الآن
const OTP_TTL_MS = 5 * 60 * 1000;

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* تجاهل */
  }
}

/** العميل الموجود بنفس الهوية (رقم/بريد) إن وُجد */
function findCustomerByIdentifier(target, channel) {
  const clean =
    channel === "email" ? normalizeEmailSafe(target) : normalizePhone(target);
  if (!clean) return null;
  return (
    readCustomers().find((customer) => {
      const value =
        channel === "email"
          ? normalizeEmailSafe(customer.email)
          : normalizePhone(customer.phone);
      return value && value === clean;
    }) || null
  );
}

// ---------------------------------------------------------------------------
// 1) الخطوة الأولى: إرسال رمز التحقق
// ---------------------------------------------------------------------------

/**
 * يتحقق من صحة الهوية (رقم موبايل مصري 11 رقم أو بريد إلكتروني)
 * ويعيد بيانات "التحقق المعلّق" بعد إرسال الرمز.
 * يرمي Error برسالة عربية عند فشل التحقق.
 */
export async function sendOtpService({ identifier, fullName = "" } = {}) {
  const detection = detectIdentifier(identifier);
  if (!detection.valid) {
    throw new Error(
      detection.error ||
        "أدخل رقم موبايل مصري صحيحًا أو بريدًا إلكترونيًا صحيحًا.",
    );
  }

  const channel = detection.kind === "email" ? "email" : "phone";
  const target = channel === "email" ? detection.email : detection.phone;

  // نحفظ بيانات التحقق المعلّق (بدون توليد رمز ظاهر — أي رمز من 4 أرقام يعمل الآن)
  const pending = {
    mode: findCustomerByIdentifier(target, channel) ? "login" : "signup",
    channel,
    target,
    fullName: String(fullName || "").trim(),
    phone: channel === "phone" ? target : "",
    email: channel === "email" ? target : "",
    code: null, // TODO: Connect to backend API here — الـ Backend هو من يولّد الرمز ويرسله SMS/Email
    expiresAt: Date.now() + OTP_TTL_MS,
    createdAt: Date.now(),
  };
  writeJson(OTP_KEY, pending);

  // TODO: Connect to backend API here
  // await api.post("/auth/send-otp", { channel, target, fullName });
  return { channel, target, pending };
}

// ---------------------------------------------------------------------------
// 2) الخطوة الثانية: التحقق من الرمز وتسجيل الدخول
// ---------------------------------------------------------------------------

/**
 * يتحقق من الرمز ويعيد جلسة العميل، أو يرمي Error.
 * في النسخة التجريبية: أي رمز مكوّن من 4 أرقام يعمل بنجاح.
 */
export async function verifyOtpService(code) {
  const pending = readJson(OTP_KEY, null);
  if (!pending) throw new Error("انتهت جلسة التحقق. ابدأ من جديد.");
  if (Date.now() > Number(pending.expiresAt)) {
    throw new Error("انتهت صلاحية الرمز. اضغط «إعادة إرسال الرمز».");
  }

  const value = String(code ?? "").replace(/\D/g, "");
  if (value.length !== OTP_LENGTH) {
    throw new Error(`أدخل الرمز المكوّن من ${OTP_LENGTH} أرقام كاملًا.`);
  }

  // TODO: Connect to backend API here
  // const res = await api.post("/auth/verify-otp", { channel: pending.channel, target: pending.target, code: value });
  // (محليًا) أي 4 أرقام مقبولة — لا نقارن برمز مخزن حتى لا يُعرض الرمز على الشاشة.

  // مزامنة كاملة: يُضاف العميل تلقائيًا لقائمة العملاء المسجلين
  // أو تُحدّث بياناته (آخر دخول / الاسم) — يظهر فورًا في تبويب
  // إدارة العملاء وعداد العملاء في لوحة تحكم الأدمن بدون إدخال يدوي.
  // TODO: Connect to backend API here — الـ Backend هو من يُوفر upsert
  // إنشاء/تحديث عميل تجريبي (mock) بالرقم المُدخل — أي رمز صحيح الطول يُسجّل الدخول
  const customer = upsertCustomer({
    fullName: pending.fullName,
    phone: pending.phone,
    email: pending.email,
    provider: pending.channel === "email" ? "email" : "phone",
  });

  removeKey(OTP_KEY);
  // saveSession تزامن المفاتيح القديمة (dawak_phone / dawak-session) تلقائيًا
  return saveSession(customer);
}

// ---------------------------------------------------------------------------
// 3) الدخول عبر Google
// ---------------------------------------------------------------------------

/**
 * تسجيل الدخول بحساب Google — نسخة تجريبية محلية حاليًا.
 * TODO: Connect to backend API here
 * استبدل المنطق بالقفل التالي:
 *  1. استخدم Google Identity Services على الواجهة ( clientId ) لجلب id_token.
 *  2. أرسل التوكن للـ Backend:  await api.post("/auth/google", { idToken }).
 *  3. الـ Backend يتحقق من التوكن مع Google، يجهز/يحدّث العميل ويعيد الجلسة.
 */
export async function googleAuthService() {
  // محاكاة: حساب Google تجريبي يعمل فورًا بدون Backend
  // مزامنة كاملة: يُضاف/يُحدّث في قائمة العملاء المسجلين تلقائيًا.
  // TODO: Connect to backend API here — بيانات الحساب تأتي من توكن Google
  const demoGoogleCustomer = upsertCustomer({
    fullName: "عميل دواك (Google)",
    phone: "",
    email: "google.user@dawak.app",
    provider: "google",
  });

  // حفظ الجلسة المحلية (بريد بدون رقم — الجلسة القديمة تعتمد الرقم فنبقيها محايدة)
  removeKey(OTP_KEY);
  return {
    customerId: demoGoogleCustomer.id,
    fullName: demoGoogleCustomer.fullName,
    email: demoGoogleCustomer.email,
    phone: "",
    loggedInAt: Date.now(),
    provider: "google",
  };
}

// ---------------------------------------------------------------------------
// أدوات مساعدة
// ---------------------------------------------------------------------------

/** إعادة إرسال الرمز: يجدّد صلاحية التحقق المعلّق ويبدأ العدّاد من جديد */
export async function resendOtpService() {
  const pending = readPendingOtp();
  if (!pending) throw new Error("ابدأ تسجيل الدخول من جديد.");
  const next = {
    ...pending,
    expiresAt: Date.now() + OTP_TTL_MS,
    createdAt: Date.now(),
  };
  writeJson(OTP_KEY, next);
  // TODO: Connect to backend API here — await api.post("/auth/resend-otp", { target: pending.target, channel: pending.channel });
  return next;
}

/** إلغاء عملية التحقق (إغلاق النافذة أو الرجوع للخطوة الأولى) */
export function cancelAuthService() {
  removeKey(OTP_KEY);
}
