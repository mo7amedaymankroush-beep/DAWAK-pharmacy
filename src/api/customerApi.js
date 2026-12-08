// ============================================================================
// حساب العميل — تسجيل الدخول / إنشاء الحساب + التحقق برمز 6 أرقام (OTP)
// كل البيانات تُحفظ محليًا في localStorage (نسخة تجريبية بدون خادم).
// ============================================================================

import { normalizePhone, validateEgyptianPhone } from "./sessionApi";

const CUSTOMERS_KEY = "dawak-customers";
const SESSION_KEY = "dawak-customer-session";
const OTP_KEY = "dawak-otp-pending";
const LEGACY_PHONE_KEY = "dawak_phone";
const LEGACY_SESSION_EVENT = "dawak-session-change";
const SESSION_EVENT = "dawak:customer-session";
const CUSTOMERS_EVENT = "dawak:customer-updated";

// مدة صلاحية رمز التحقق وإعادة الإرسال
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_SECONDS = 30;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

// ---------------------------------------------------------------------------
// أدوات عامة
// ---------------------------------------------------------------------------

function readJson(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "null");
    return parsed ?? fallback;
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

function emit(name, detail) {
  try {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  } catch {
    /* الحدث اختياري */
  }
}

function toLatinDigits(value) {
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  return String(value ?? "")
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)));
}

function normalizeEmail(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

// خريطة الرقم القياسي لكل عميل — يربط الحجوزات والطلبات والحساب
function customerKeyOf(customer) {
  if (!customer) return "";
  if (customer.phone) return `phone:${normalizePhone(customer.phone)}`;
  if (customer.email) return `email:${normalizeEmail(customer.email)}`;
  return customer.id || "";
}

// ---------------------------------------------------------------------------
// التحقق من البيانات
// ---------------------------------------------------------------------------

/** يكتشف نوع الإدخال: بريد إلكتروني أو رقم موبايل مصري */
export function detectIdentifier(value) {
  const text = String(value ?? "").trim();
  if (!text) return { kind: "empty", valid: false, value: "", error: "" };
  if (text.includes("@") || /[a-zA-Z]/.test(text)) {
    const email = normalizeEmail(text);
    const valid = EMAIL_PATTERN.test(email);
    return {
      kind: "email",
      valid,
      email,
      phone: "",
      value: email,
      error: valid
        ? ""
        : "أدخل بريدًا إلكترونيًا صحيحًا، مثال: name@example.com",
    };
  }
  const check = validateEgyptianPhone(text);
  return {
    kind: "phone",
    valid: check.valid,
    phone: check.phone,
    email: "",
    value: check.phone,
    error: check.error,
  };
}

/** قوة كلمة المرور: 0..4 مع وصف عربي */
export function passwordStrength(password) {
  const value = String(password ?? "");
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Za-z]/.test(value) && /\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  if (!value) score = 0;
  const labels = ["ضعيفة جدًا", "ضعيفة", "متوسطة", "قوية", "قوية جدًا"];
  return {
    score: Math.min(score, 4),
    label: labels[Math.min(score, 4)],
    valid: value.length >= 6,
    error: value.length >= 6 ? "" : "كلمة المرور لازم تكون 6 أحرف على الأقل.",
  };
}

// نسخة مبسطة من التجزئة — لغرض التجربة المحلية فقط
function hashPassword(password) {
  let hash = 5381;
  const text = `dawak::${String(password ?? "")}`;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 33) ^ text.charCodeAt(index);
  }
  return `h${(hash >>> 0).toString(36)}`;
}

// ---------------------------------------------------------------------------
// مخزن العملاء
// ---------------------------------------------------------------------------

export function readCustomers() {
  const stored = readJson(CUSTOMERS_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

function saveCustomers(list) {
  writeJson(CUSTOMERS_KEY, list);
  emit(CUSTOMERS_EVENT, null);
}

function findCustomerByIdentifier({ email, phone }) {
  const list = readCustomers();
  if (phone) {
    const clean = normalizePhone(phone);
    return list.find((item) => normalizePhone(item.phone) === clean) || null;
  }
  if (email) {
    const clean = normalizeEmail(email);
    return list.find((item) => normalizeEmail(item.email) === clean) || null;
  }
  return null;
}

export function getCustomerById(id) {
  if (!id) return null;
  return readCustomers().find((item) => item.id === id) || null;
}

export function getCustomerByPhone(phone) {
  if (!phone) return null;
  const clean = normalizePhone(phone);
  if (!clean) return null;
  return (
    readCustomers().find((item) => normalizePhone(item.phone) === clean) || null
  );
}

function nextCustomerId(list) {
  return `cust-${Date.now().toString(36)}-${(list.length + 1).toString(36)}`;
}

// ---------------------------------------------------------------------------
// المزامنة الكاملة مع لوحة تحكم الأدمن (Full Sync)
// ---------------------------------------------------------------------------

/**
 * يضيف/يحدّث بيانات العميل تلقائيًا في قائمة العملاء المسجلين (dawak-customers)
 * عند كل تسجيل دخول (هاتف / بريد / Google) — بدون أي إدخال يدوي من الأدمن.
 * يعيد بيانات العميل بعد الحفظ ويطلق حدث التحديث ليُحدّث اللوحة لحظيًا.
 */
export function upsertCustomer({ fullName, phone, email, provider = "" } = {}) {
  const cleanPhone = phone ? normalizePhone(phone) : "";
  const cleanEmail = normalizeEmail(email);
  if (!cleanPhone && !cleanEmail) return null;

  const list = readCustomers();
  const index = list.findIndex((item) => {
    const itemPhone = item.phone ? normalizePhone(item.phone) : "";
    if (cleanPhone && itemPhone) return itemPhone === cleanPhone;
    if (cleanEmail && item.email) return normalizeEmail(item.email) === cleanEmail;
    return false;
  });

  const now = Date.now();
  if (index >= 0) {
    const updated = {
      ...list[index],
      fullName: String(fullName || "").trim() || list[index].fullName || "عميل دواك",
      // نكمل الهوية الناقصة (Google قد يضيف بريدًا لحساب رقم موجود والعكس)
      phone: list[index].phone || cleanPhone,
      email: list[index].email || cleanEmail,
      provider: provider || list[index].provider || "",
      lastLoginAt: now,
      updatedAt: now,
    };
    list[index] = updated;
    saveCustomers(list);
    return updated;
  }

  const created = {
    id: nextCustomerId(list),
    fullName: String(fullName || "").trim() || "عميل دواك",
    phone: cleanPhone,
    email: cleanEmail,
    provider,
    addresses: [],
    createdAt: now,
    lastLoginAt: now,
  };
  saveCustomers([...list, created]);
  return created;
}

/** عدّادات تفاعلات كل عميل: طلبات + حجوزات + استشارات + تقييمات */
export function getCustomerActivityStats(customer) {
  const cleanPhone = customer?.phone ? normalizePhone(customer.phone) : "";
  const customerId = customer?.id || "";
  const name = String(customer?.fullName || "").trim().toLowerCase();

  const readList = (key) => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const matchesId = (value) => value && customerId && String(value) === String(customerId);
  const matchesPhone = (value) => {
    if (!cleanPhone || !value) return false;
    const clean = String(value).replace(/\D+/g, "");
    return clean && (clean === cleanPhone.replace(/\D+/g, "") || clean.endsWith(cleanPhone.replace(/\D+/g, "")));
  };
  const matchesName = (value) => !!name && String(value || "").trim().toLowerCase() === name;

  const orders = readList("dawak-orders");
  const reservations = readList("dawak-reservations");
  const consultations = readList("pharmacy_consultations");
  const ratings = readList("dawak-ratings");

  const inList = (list, pick) =>
    list.filter((item) => {
      const fields = pick(item);
      return matchesId(fields.id) || matchesPhone(fields.phone) || matchesName(fields.name);
    }).length;

  return {
    orders: inList(orders, (o) => ({
      id: o.customerId,
      phone: o.customer?.phone,
      name: o.customer?.name,
    })),
    reservations: inList(reservations, (r) => ({
      id: r.customerId,
      phone: r.customerPhone || r.alertPhone,
      name: "",
    })),
    consultations: inList(consultations, (c) => ({
      id: c.customerId,
      phone: c.phone,
      name: c.customerName,
    })),
    ratings: inList(ratings, (r) => ({
      id: r.customerId,
      phone: r.phone,
      name: r.name,
    })),
  };
}

/** إجمالي عدد العملاء المسجلين — يستخدمه عدّاد لوحة الأدمن */
export function customersCount() {
  return readCustomers().length;
}

// ---------------------------------------------------------------------------
// حساب الروشتات الخاصة بكل عميل (تُستخدم في readMonthlyRxList)
// ---------------------------------------------------------------------------

export function currentCustomerScope() {
  const session = readSession();
  if (session?.customerId) return session.customerId;
  return "guest";
}

// ---------------------------------------------------------------------------
// رمز التحقق (OTP)
// ---------------------------------------------------------------------------

function randomOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}



/**
 * يبدأ عملية الدخول/التسجيل ويولّد رمز تحقق تجريبيًا.
 * يرجع { mode, customer, pending } حيث pending يحمل رمز التحقق للعرض فقط في النسخة التجريبية.
 */
export function beginAuth({
  fullName = "",
  identifier = "",
  password = "",
  mode = "auto",
} = {}) {
  const detection = detectIdentifier(identifier);
  if (!detection.valid) {
    throw new Error(
      detection.error || "أدخل بريدًا إلكترونيًا أو رقم موبايل صحيحًا.",
    );
  }

  const strength = passwordStrength(password);
  if (!strength.valid) throw new Error(strength.error);

  const existing = findCustomerByIdentifier(detection);

  // دخول لحساب موجود
  if (existing) {
    if (existing.passwordHash !== hashPassword(password)) {
      throw new Error("كلمة المرور غير صحيحة. جرّب مرة أخرى.");
    }
    const channel = detection.kind === "email" ? "email" : "phone";
    const target = channel === "email" ? existing.email : existing.phone;
    const code = randomOtp();
    const pending = {
      mode: "login",
      customerId: existing.id,
      channel,
      target,
      code,
      expiresAt: Date.now() + OTP_TTL_MS,
      createdAt: Date.now(),
    };
    writeJson(OTP_KEY, pending);
    return { mode: "login", detection, customer: existing, pending };
  }

  // إنشاء حساب جديد
  if (mode === "login") {
    throw new Error("مفيش حساب مسجل بالبيانات دي. أنشئ حساب جديد أولًا.");
  }
  const name = String(fullName ?? "").trim();
  if (name.length < 3) {
    throw new Error("اكتب الاسم الكامل (3 أحرف على الأقل) لإنشاء الحساب.");
  }

  const code = randomOtp();
  const pending = {
    mode: "signup",
    channel: detection.kind === "email" ? "email" : "phone",
    target: detection.kind === "email" ? detection.email : detection.phone,
    fullName: name,
    phone: detection.phone || "",
    email: detection.email || "",
    passwordHash: hashPassword(password),
    code,
    expiresAt: Date.now() + OTP_TTL_MS,
    createdAt: Date.now(),
  };
  writeJson(OTP_KEY, pending);
  return { mode: "signup", detection, pending };
}

/** يعيد إرسال الرمز (يولّد رمزًا جديدًا تجريبيًا) */
export function resendOtp() {
  const pending = readJson(OTP_KEY, null);
  if (!pending) throw new Error("ابدأ تسجيل الدخول من جديد.");
  const next = {
    ...pending,
    code: randomOtp(),
    expiresAt: Date.now() + OTP_TTL_MS,
    createdAt: Date.now(),
  };
  writeJson(OTP_KEY, next);
  return next;
}

export function readPendingOtp() {
  const pending = readJson(OTP_KEY, null);
  if (!pending) return null;
  return pending;
}

/** التحقق من الرمز وإتمام الدخول/إتمام إنشاء الحساب */
export function verifyOtp(code) {
  const pending = readJson(OTP_KEY, null);
  if (!pending) throw new Error("انتهت جلسة التحقق. ابدأ من جديد.");
  if (Date.now() > Number(pending.expiresAt)) {
    throw new Error("انتهت صلاحية الرمز. اضغط «إعادة إرسال الرمز».");
  }
  const value = toLatinDigits(code).replace(/\D/g, "");
  if (value.length !== 6) throw new Error("أدخل الرمز المكوّن من 6 أرقام.");
  if (value !== String(pending.code))
    throw new Error("الرمز غير صحيح. جرّب مرة أخرى.");

  let customer = null;
  let list = readCustomers();

  if (pending.mode === "signup") {
    customer = {
      id: nextCustomerId(list),
      fullName: pending.fullName,
      phone: pending.phone || "",
      email: pending.email || "",
      passwordHash: pending.passwordHash,
      addresses: [],
      createdAt: Date.now(),
    };
    list = [...list, customer];
    saveCustomers(list);
  } else {
    customer = list.find((item) => item.id === pending.customerId) || null;
    if (!customer) throw new Error("تعذر العثور على الحساب. ابدأ من جديد.");
  }

  try {
    localStorage.removeItem(OTP_KEY);
  } catch {
    /* تجاهل */
  }

  return saveSession(customer);
}

export function cancelAuth() {
  try {
    localStorage.removeItem(OTP_KEY);
  } catch {
    /* تجاهل */
  }
}

// ---------------------------------------------------------------------------
// الجلسة
// ---------------------------------------------------------------------------

export function readSession() {
  const stored = readJson(SESSION_KEY, null);
  if (!stored?.customerId) return null;
  const customer = getCustomerById(stored.customerId);
  if (!customer) return null;
  return {
    customerId: customer.id,
    key: customerKeyOf(customer),
    fullName: customer.fullName || "",
    phone: customer.phone || "",
    email: customer.email || "",
    loggedInAt: Number(stored.loggedInAt) || Date.now(),
  };
}

/** يزامن الجلسة القديمة (dawak_phone + dawak-session) التي تعتمد عليها بقية التطبيق */
function syncLegacyPhone(phone) {
  try {
    if (phone) localStorage.setItem(LEGACY_PHONE_KEY, phone);
    else localStorage.removeItem(LEGACY_PHONE_KEY);
  } catch {
    /* تجاهل */
  }

  // sessionApi.getSessionPhone() يقرأ "dawak-session" — بدونه تُحفظ الحجوزات كزائر
  try {
    if (phone) {
      localStorage.setItem(
        "dawak-session",
        JSON.stringify({ phone, loggedInAt: Date.now() }),
      );
      // نطلق الحدث ليحدّث أي صفحة تسمع على تغيّر الجلسة
      window.dispatchEvent(new CustomEvent(LEGACY_SESSION_EVENT));
    } else {
      localStorage.removeItem("dawak-session");
      window.dispatchEvent(new CustomEvent(LEGACY_SESSION_EVENT));
    }
  } catch {
    /* تجاهل */
  }
}

export function saveSession(customer) {
  const session = {
    customerId: customer.id,
    loggedInAt: Date.now(),
  };
  if (!writeJson(SESSION_KEY, session)) {
    throw new Error("تعذر حفظ الجلسة في هذا المتصفح.");
  }
  syncLegacyPhone(customer.phone);
  const current = readSession();
  emit(SESSION_EVENT, current);
  return current;
}

export function logout() {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LEGACY_PHONE_KEY);
    localStorage.removeItem("dawak-session");
  } catch {
    /* تجاهل */
  }
  syncLegacyPhone("");
  emit(SESSION_EVENT, null);
  try {
    window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
    window.dispatchEvent(new CustomEvent("dawak:prescriptions-updated"));
    window.dispatchEvent(new CustomEvent("dawak:reservations-updated"));
    window.dispatchEvent(new CustomEvent("dawak-session-change", { detail: null }));
  } catch {
    /* تجاهل */
  }
}

export function subscribeCustomerSession(listener) {
  const handleCustom = (event) => listener(event.detail ?? readSession());
  const handleStorage = (event) => {
    if (event.key === SESSION_KEY || event.key === LEGACY_PHONE_KEY)
      listener(readSession());
  };
  window.addEventListener(SESSION_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

/** أول اسمين من الاسم الكامل لعرضهما في زر الحساب */
export function shortName(fullName) {
  const parts = String(fullName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return parts.slice(0, 2).join(" ") || "";
}

/** اسم العرض: الاسم الكامل أو رقم الموبايل */
export function displayNameOf(customer) {
  if (!customer) return "";
  return (
    customer.fullName?.trim() || customer.phone || customer.email || "عميل دواك"
  );
}

// ---------------------------------------------------------------------------
// تحديث الملف الشخصي
// ---------------------------------------------------------------------------

export function updateProfile(customerId, { fullName, phone, email }) {
  const list = readCustomers();
  const index = list.findIndex((item) => item.id === customerId);
  if (index < 0) throw new Error("الحساب غير موجود.");

  const name = String(fullName ?? "").trim();
  if (name.length < 3) throw new Error("الاسم لازم يكون 3 أحرف على الأقل.");

  const cleanPhone = String(phone ?? "").trim() ? normalizePhone(phone) : "";
  if (cleanPhone && !/^01[0125]\d{8}$/.test(cleanPhone)) {
    throw new Error(
      "رقم الموبايل المصري 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.",
    );
  }

  const cleanEmail = normalizeEmail(email);
  if (cleanEmail && !EMAIL_PATTERN.test(cleanEmail)) {
    throw new Error("أدخل بريدًا إلكترونيًا صحيحًا.");
  }
  if (!cleanPhone && !cleanEmail) {
    throw new Error("لازم يبقى فيه رقم موبايل أو بريد إلكتروني في حسابك.");
  }

  const duplicatedPhone =
    cleanPhone &&
    list.some(
      (item) =>
        item.id !== customerId && normalizePhone(item.phone) === cleanPhone,
    );
  if (duplicatedPhone) throw new Error("رقم الموبايل ده مستخدم في حساب تاني.");
  const duplicatedEmail =
    cleanEmail &&
    list.some(
      (item) =>
        item.id !== customerId && normalizeEmail(item.email) === cleanEmail,
    );
  if (duplicatedEmail)
    throw new Error("البريد الإلكتروني ده مستخدم في حساب تاني.");

  const nextCustomer = {
    ...list[index],
    fullName: name,
    phone: cleanPhone,
    email: cleanEmail,
    updatedAt: Date.now(),
  };
  list[index] = nextCustomer;
  saveCustomers(list);

  // الرقم القديم كان مرتبطًا بالجلسة — نحدّثه فورًا
  const session = readSession();
  if (session?.customerId === customerId) syncLegacyPhone(nextCustomer.phone);
  emit(SESSION_EVENT, readSession());

  return nextCustomer;
}

// ---------------------------------------------------------------------------
// العناوين والمواقع المحفوظة
// ---------------------------------------------------------------------------

export function getAddresses(customerId) {
  const customer = getCustomerById(customerId);
  return Array.isArray(customer?.addresses) ? customer.addresses : [];
}

function saveAddresses(customerId, addresses) {
  const list = readCustomers();
  const index = list.findIndex((item) => item.id === customerId);
  if (index < 0) throw new Error("الحساب غير موجود.");
  list[index] = { ...list[index], addresses, updatedAt: Date.now() };
  saveCustomers(list);
  return addresses;
}

export function addAddress(customerId, address) {
  const list = getAddresses(customerId);
  const label = String(address?.label ?? "").trim() || "عنوان جديد";
  const details = String(address?.details ?? "").trim();
  if (!details) throw new Error("اكتب تفاصيل العنوان أولًا.");

  const entry = {
    id: `addr-${Date.now().toString(36)}`,
    label,
    details,
    governorate: address.governorate || "",
    city: address.city || "",
    area: address.area || "",
    latitude: address.latitude ?? null,
    longitude: address.longitude ?? null,
    mode: address.mode || "manual",
    isDefault: list.length === 0 ? true : Boolean(address.isDefault),
    createdAt: Date.now(),
  };

  let next = entry.isDefault
    ? [entry, ...list.map((item) => ({ ...item, isDefault: false }))]
    : [...list, entry];

  if (!next.some((item) => item.isDefault)) {
    next = next.map((item, index) => ({ ...item, isDefault: index === 0 }));
  }

  saveAddresses(customerId, next);
  return next;
}

export function removeAddress(customerId, addressId) {
  let next = getAddresses(customerId).filter((item) => item.id !== addressId);
  if (next.length && !next.some((item) => item.isDefault)) {
    next = next.map((item, index) => ({ ...item, isDefault: index === 0 }));
  }
  saveAddresses(customerId, next);
  return next;
}

export function setDefaultAddress(customerId, addressId) {
  const next = getAddresses(customerId).map((item) => ({
    ...item,
    isDefault: item.id === addressId,
  }));
  saveAddresses(customerId, next);
  return next;
}

export function getDefaultAddress(customerId) {
  const list = getAddresses(customerId);
  return list.find((item) => item.isDefault) || list[0] || null;
}

// ---------------------------------------------------------------------------
// أدوات إضافية
// ---------------------------------------------------------------------------

export function formatAddress(address) {
  if (!address) return "";
  const area = [address.governorate, address.city, address.area]
    .filter(Boolean)
    .join(" - ");
  return area ? `${area} · ${address.details}` : address.details;
}

export const customerSessionKey = SESSION_KEY;
export const customerSessionEvent = SESSION_EVENT;
export { customerKeyOf };

// نصوص ورسائل التحقق من تسجيل الدخول
export const AUTH_REQUIRED_MESSAGE =
  "يرجى تسجيل الدخول أولاً لتكون تجربتك سهلة وتُحفظ روشتاتك وطلباتك في ملفك الشخصي";
export const CHECKOUT_AUTH_REQUIRED_MESSAGE =
  "يرجى تسجيل الدخول لإتمام طلبك وحفظه في حسابك والاستفادة من برنامج الولاء";

export function isCustomerLoggedIn() {
  const session = readSession();
  return Boolean(session && session.customerId);
}

export function requestCustomerLogin(reason = AUTH_REQUIRED_MESSAGE) {
  if (typeof window !== "undefined") {
    if (typeof window.showToast === "function") {
      window.showToast(reason);
    }
    window.dispatchEvent(
      new CustomEvent("dawak:open-login", { detail: { reason } })
    );
  }
}
