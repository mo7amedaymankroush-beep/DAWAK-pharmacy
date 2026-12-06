// ============================================================================
// الروشتات المحفوظة — روشتات مرفوعة (صور/PDF) + الروشتات الشهرية المجدولة
// تُخزَّن لكل عميل على حدة (مفتاح مرتبط بمعرّف الحساب أو guest).
// ============================================================================

import {
  readMonthlyRxList,
  upsertMonthlyRx,
  deleteMonthlyRx,
} from "../components/MonthlyPrescriptionModal";
import { currentCustomerScope, getCustomerByPhone } from "./customerApi";

/** تحديد نطاق التخزين الموحد: يقبل id أو phone أو يرجع نطاق الجلسة الحالية */
export function resolveCustomerScope(scopeOrPhone) {
  if (scopeOrPhone && scopeOrPhone !== "guest") {
    // إذا كان رقم هاتف، نحاول إيجاد معرّف حسابه إن وجد
    const customer = getCustomerByPhone(scopeOrPhone);
    if (customer?.id) return customer.id;
    return scopeOrPhone;
  }
  return currentCustomerScope();
}

const UPLOADED_KEY = (scope) => `dawak-uploaded-rxs-${resolveCustomerScope(scope)}`;
const SCOPE_EVENT = "dawak:prescriptions-updated";

function readUploaded(scope) {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(UPLOADED_KEY(scope)) || "[]",
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUploaded(scope, list) {
  try {
    localStorage.setItem(UPLOADED_KEY(scope), JSON.stringify(list));
  } catch {
    /* التخزين غير متاح */
  }
  announce();
}

export function announce() {
  try {
    window.dispatchEvent(new CustomEvent(SCOPE_EVENT));
  } catch {
    /* تجاهل */
  }
}

export function subscribePrescriptions(listener) {
  const handler = () => listener();
  window.addEventListener(SCOPE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(SCOPE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    } catch {
      resolve("");
    }
  });
}

/**
 * يحفظ روشتة مرفوعة (صورة أو PDF) في ملف العميل.
 * الملف يُحوّل إلى Data URL لتُعرض لاحقًا داخل صفحة الحساب.
 */
export async function saveUploadedPrescription(
  file,
  { note = "", scope } = {},
) {
  if (!file) throw new Error("لم يتم اختيار ملف.");
  const customerScope = resolveCustomerScope(scope);
  const dataUrl = await readFileAsDataUrl(file);
  const entry = {
    id: `up-${Date.now().toString(36)}`,
    name: file.name || "روشتة",
    type: file.type?.startsWith("image/")
      ? "image"
      : file.type === "application/pdf"
        ? "pdf"
        : "file",
    size: Number(file.size) || 0,
    dataUrl,
    note: String(note || "").trim(),
    phone: "",
    status: "pending",
    createdAt: Date.now(),
  };
  const list = readUploaded(customerScope);
  saveUploaded(customerScope, [entry, ...list]);
  return entry;
}

export function getUploadedPrescriptions(scope) {
  return readUploaded(resolveCustomerScope(scope));
}

export function deleteUploadedPrescription(id, scope) {
  const customerScope = resolveCustomerScope(scope);
  saveUploaded(
    customerScope,
    readUploaded(customerScope).filter((item) => item.id !== id),
  );
}

/** كل الروشتات (المرفوعة + الشهرية) بصيغة موحّدة */
export function getSavedPrescriptions(scope) {
  const customerScope = resolveCustomerScope(scope);
  // للزائر أو عند عدم وجود جلسة، لا نعرض أي روشتات لضمان الخصوصية
  if (!customerScope || customerScope === "guest") {
    return [];
  }
  const uploaded = readUploaded(customerScope).map((item) => ({
    kind: "uploaded",
    ...item,
  }));
  const monthly = readMonthlyRxList(customerScope).map((item) => ({
    kind: "monthly",
    ...item,
  }));
  return [...uploaded, ...monthly].sort(
    (first, second) =>
      Number(second.createdAt || 0) - Number(first.createdAt || 0),
  );
}

export function deleteSavedPrescription(rx, scope) {
  if (!rx) return;
  const customerScope = resolveCustomerScope(scope);
  if (rx.kind === "monthly")
    deleteMonthlyRx(rx.id, customerScope);
  else deleteUploadedPrescription(rx.id, customerScope);
  announce();
}

// إعادة طلب روشتة شهرية محفوظة → إضافة الأدوية للعربة
export function prescriptionCartItems(rx) {
  return (rx?.items || []).map((item) => ({
    id: item.id,
    name: item.name,
    price: Number(item.price) || 0,
    quantity: Number(item.quantity) || 1,
  }));
}

export { upsertMonthlyRx };
