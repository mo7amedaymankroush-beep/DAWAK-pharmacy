// استشارات الشات بوت المحفوظة محليًا — تظهر فورًا في لوحة الصيدلي
const CONSULTATION_STORAGE_KEY = "pharmacy_consultations";
const CONSULTATION_EVENT = "dawak-consultations-change";

export const consultationStatuses = {
  new: "استشارة جديدة",
  seen: "تم الاطلاع",
  answered: "تم الرد",
};

export function readConsultations() {
  try {
    const stored = JSON.parse(
      localStorage.getItem(CONSULTATION_STORAGE_KEY) || "[]",
    );
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function writeConsultations(list) {
  try {
    localStorage.setItem(CONSULTATION_STORAGE_KEY, JSON.stringify(list));
  } catch {
    throw new Error("تعذر حفظ الاستشارة في هذا المتصفح.");
  }
  window.dispatchEvent(new CustomEvent(CONSULTATION_EVENT, { detail: list }));
}

/**
 * حفظ استشارة جديدة قادمة من الشات بوت أو من نموذج استشارة صيدلي.
 * @param {{ symptomGroupId, symptomLabel, symptoms, audience, history, phone, customerName, customerId, topic, question, source }} consultation
 */
export function saveConsultation(consultation) {
  const list = readConsultations();
  const id =
    list.reduce((maxId, entry) => Math.max(maxId, Number(entry.id) || 0), 0) +
    1;

  const topic = (consultation.topic || consultation.symptomLabel || "سؤال صحي عام").trim();
  const question = (consultation.question || consultation.symptoms || "").trim();

  const record = {
    id,
    source: consultation.source || "consultation_form",
    status: "new",
    createdAt: Date.now(),
    customerId: consultation.customerId || "",
    topic,
    question,
    symptomGroupId: consultation.symptomGroupId || "other",
    symptomLabel: topic,
    symptoms: question,
    audience: consultation.audience || "adult",
    history: (consultation.history || "").trim(),
    phone: consultation.phone || "",
    customerName: consultation.customerName || "",
  };

  writeConsultations([record, ...list]);
  return record;
}

/**
 * جلب استشارات العميل المسجل بالاعتماد على معرّف حسابه أو رقم هاتفه.
 * @param {{ customerId?: string, phone?: string }} identifier
 */
export function getCustomerConsultations({ customerId = "", phone = "" } = {}) {
  const cleanPhone = String(phone || "").replace(/\D+/g, "");
  const list = readConsultations();
  return list.filter((item) => {
    if (customerId && item.customerId && item.customerId === customerId) return true;
    if (cleanPhone && item.phone) {
      const itemClean = String(item.phone).replace(/\D+/g, "");
      if (itemClean && (itemClean === cleanPhone || itemClean.endsWith(cleanPhone) || cleanPhone.endsWith(itemClean))) {
        return true;
      }
    }
    return false;
  });
}

export function updateConsultationStatus(id, status) {
  const list = readConsultations().map((entry) =>
    entry.id === id ? { ...entry, status } : entry,
  );
  writeConsultations(list);
  return list;
}

/**
 * إضافة رسالة جديدة (من العميل أو من الصيدلي) داخل استشارة موجودة
 * وتحديث وقت آخر نشاط لها.
 * @param {number|string} id
 * @param {{ role: "customer"|"pharmacist", text: string }} message
 */
export function addConsultationMessage(id, message) {
  const now = Date.now();
  const list = readConsultations().map((entry) => {
    if (String(entry.id) !== String(id)) return entry;
    const messages = Array.isArray(entry.messages) ? [...entry.messages] : [];
    messages.push({
      id: `m${now}-${messages.length + 1}`,
      role: message.role,
      text: String(message.text || "").trim(),
      createdAt: now,
    });
    return {
      ...entry,
      messages,
      lastMessage: String(message.text || "").trim(),
      lastMessageAt: now,
    };
  });
  writeConsultations(list);
  return list;
}

/** تحديث حقول استشارة محددة (مثل الحالة أو الرد). */
export function updateConsultation(id, patch) {
  const list = readConsultations().map((entry) =>
    String(entry.id) === String(id) ? { ...entry, ...patch } : entry,
  );
  writeConsultations(list);
  return list;
}

/**
 * بناء سجل المحادثة الكامل لاستشارة معينة:
 * رسالة العميل الأصلية + رد الصيدلي (إن وجد) + الرسائل المتبادلة لاحقًا.
 */
export function buildConsultationThread(consultation) {
  if (!consultation) return [];
  const messages = Array.isArray(consultation.messages)
    ? [...consultation.messages]
    : [];

  const question = (consultation.question || consultation.symptoms || "").trim();
  if (question && !messages.some((m) => m.text === question)) {
    messages.unshift({
      id: "seed-question",
      role: "customer",
      text: question,
      createdAt: consultation.createdAt,
    });
  }

  const reply = (consultation.reply || "").trim();
  if (reply && !messages.some((m) => m.text === reply)) {
    const questionIndex = messages.findIndex((m) => m.role === "customer");
    messages.splice(questionIndex + 1, 0, {
      id: "seed-reply",
      role: "pharmacist",
      text: reply,
      createdAt: consultation.replyAt || consultation.createdAt,
    });
  }

  return messages.sort(
    (first, second) => (first.createdAt || 0) - (second.createdAt || 0),
  );
}

export function removeConsultation(id) {
  const list = readConsultations().filter((entry) => entry.id !== id);
  writeConsultations(list);
  return list;
}

// إشعار الواجهة بالتغيير داخل التبويب نفسه وفي التبويبات الأخرى
export function subscribeConsultations(listener) {
  const handleCustom = (event) => listener(event.detail ?? readConsultations());
  const handleStorage = (event) => {
    if (event.key === CONSULTATION_STORAGE_KEY) listener(readConsultations());
  };

  window.addEventListener(CONSULTATION_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(CONSULTATION_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

/** يحول الاستشارة إلى نص مرتب يُقرأ في واتساب أو في لوحة الصيدلي. */
export function formatConsultationMessage(consultation, audienceLabel) {
  return [
    "🏥 استشارة جديدة من تطبيق دواك",
    `🔹 نوع الشكوى: ${consultation.symptomLabel}`,
    `🔸 الأعراض ومدة الاستمرار: ${consultation.symptoms || "غير محدد"}`,
    `👤 الفئة: ${audienceLabel || consultation.audience}`,
    `⚠️ حساسية/أمراض مزمنة: ${consultation.history || "لا يوجد"}`,
    consultation.phone ? `📞 رقم التواصل: ${consultation.phone}` : "",
    `🕒 ${new Date(consultation.createdAt).toLocaleString("ar-EG")}`,
  ]
    .filter(Boolean)
    .join("\n");
}
