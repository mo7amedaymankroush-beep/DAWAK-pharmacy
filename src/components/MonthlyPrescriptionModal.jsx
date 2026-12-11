import { useMemo, useState, useEffect } from "react";
import {
  X,
  Search,
  CalendarDays,
  BellRing,
  Pill,
  Percent,
  Trash2,
  ShoppingCart,
  Save,
  Repeat,
  ClipboardList,
  Plus,
  RotateCcw,
  Eye,
  FileText,
  ListPlus,
  CheckCircle2,
  Camera,
} from "lucide-react";
import { drugs } from "../data/drugs";
import {
  currentCustomerScope,
  readSession as readCustomerSession,
  requestCustomerLogin,
} from "../api/customerApi";
import {
  getSavedPrescriptions,
  deleteSavedPrescription,
  subscribePrescriptions,
  resolveCustomerScope,
  saveUploadedPrescription,
} from "../api/prescriptionsApi";
import "./MonthlyPrescriptionModal.css";

// نسبة خصم الروشتة الشهرية وأيام التوصيل المتاحة
const MONTHLY_DISCOUNT = 0.05;
const DELIVERY_DAYS = [5, 10, 15, 20, 25, 30];

export function setMonthlyRxStorageKey(scope) {
  // للرجوع والتوافق
}

/** مفتاح التخزين المعتمد على ملف العميل (حساب مسجّل أو زائر) */
function storageKeyFor(scope) {
  return `dawak-monthly-${resolveCustomerScope(scope || currentCustomerScope())}`;
}

/** قراءة روشتة واحدة محفوظة (الشكل القديم) — للأوافقية فقط */
export function readMonthlyRx(scope) {
  const actualScope = resolveCustomerScope(scope);
  if (!actualScope || actualScope === "guest") return null;
  try {
    const parsed = JSON.parse(
      localStorage.getItem(`dawak-monthly-${actualScope}`) || "null",
    );
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** قراءة سجل الروشتات الشهرية المحفوظة (قائمة) — مخصصة لكل عميل مسجل */
export function readMonthlyRxList(scope) {
  const actualScope = resolveCustomerScope(scope || currentCustomerScope());
  if (!actualScope || actualScope === "guest") return [];
  try {
    const parsed = JSON.parse(
      localStorage.getItem(storageKeyFor(actualScope)) || "[]",
    );
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.items)) return [parsed];
    return [];
  } catch {
    return [];
  }
}

/** حفظ قائمة السجل كاملة */
function saveMonthlyRxList(list, scope) {
  try {
    localStorage.setItem(storageKeyFor(scope), JSON.stringify(list));
  } catch {
    /* التخزين غير متاح */
  }
  try {
    window.dispatchEvent(new CustomEvent("dawak:prescriptions-updated"));
  } catch {
    /* تجاهل */
  }
}

/** إضافة/تحديث روشتة في السجل (بنفس اليوم والأدوية تستبدل القديمة) */
export function upsertMonthlyRx(rx, scope) {
  const targetScope = resolveCustomerScope(scope);
  const list = readMonthlyRxList(targetScope);
  const stamp = Date.now();
  const entry = {
    ...rx,
    id: rx.id || `rx-${stamp}`,
    createdAt: rx.createdAt || stamp,
    updatedAt: stamp,
  };
  const index = list.findIndex(
    (item) =>
      item.id === entry.id ||
      (item.deliveryDay === entry.deliveryDay &&
        JSON.stringify(item.items) === JSON.stringify(entry.items)),
  );
  if (index >= 0) list[index] = { ...list[index], ...entry };
  else list.unshift(entry);
  saveMonthlyRxList(list, targetScope);
  return entry;
}

/** حذف روشتة من السجل */
export function deleteMonthlyRx(id, scope) {
  const targetScope = resolveCustomerScope(scope);
  saveMonthlyRxList(
    readMonthlyRxList(targetScope).filter((item) => item.id !== id),
    targetScope,
  );
}

export default function MonthlyPrescriptionModal({
  onClose,
  onNotice,
  onAddMonthlyToCart,
  onAddToCart,
  onRxCountChange,
  phone = "",
  scope = "",
  lang = "ar",
}) {
  const isEnglish = lang === "en";
  const customerScope = resolveCustomerScope(scope || phone);

  useEffect(() => {
    const session = readCustomerSession();
    if (!session?.customerId) {
      onClose?.();
      requestCustomerLogin();
    }
  }, [onClose]);

  // السجل الموحد (روشتات شهرية + مرفوعة)
  const [unifiedPrescriptions, setUnifiedPrescriptions] = useState(() =>
    getSavedPrescriptions(customerScope),
  );

  const refreshPrescriptions = () => {
    const list = getSavedPrescriptions(customerScope);
    setUnifiedPrescriptions(list);
    onRxCountChange?.(list.length);
  };

  useEffect(() => {
    refreshPrescriptions();
    const unsub = subscribePrescriptions(() => {
      refreshPrescriptions();
    });
    return unsub;
  }, [customerScope]);

  // التبويب النشط: السجل افتراضيًا عند وجود روشتات محفوظة، وإلا نموذج الإضافة
  const [tab, setTab] = useState(() =>
    getSavedPrescriptions(customerScope).length > 0 ? "history" : "new",
  );

  // حالة نموذج إضافة روشتة جديدة
  const [items, setItems] = useState([]);
  const [deliveryDay, setDeliveryDay] = useState(15);
  const [remindBefore, setRemindBefore] = useState(true);
  const [paused, setPaused] = useState(false);
  const [manualName, setManualName] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [unsavedHint, setUnsavedHint] = useState(false);

  // حالة استعراض الروشتة المرفوعة (صورة/PDF)
  const [previewRx, setPreviewRx] = useState(null);

  // ملف/صورة الروشتة المرفوعة داخل تبويب إضافة روشتة جديدة
  const [uploadedRxFile, setUploadedRxFile] = useState(null);
  const [uploadedRxPreview, setUploadedRxPreview] = useState(null);

  // حالة عرض محتويات روشتة معينة (قائمة منبثقة أو تفاعلية تتيح طلب الروشتة كلها أو منتج فردي)
  const [viewingRx, setViewingRx] = useState(null);

  const suggestions = useMemo(() => {
    const term = search.trim();
    if (!term) return [];
    return drugs
      .filter((product) =>
        [product.name, product.brand, product.activeIngredient].some((field) =>
          String(field || "").includes(term),
        ),
      )
      .slice(0, 5);
  }, [search]);

  const subtotal = items.reduce(
    (sum, item) =>
      sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0,
  );
  const discount = Number((subtotal * MONTHLY_DISCOUNT).toFixed(2));
  const total = Number((subtotal - discount).toFixed(2));

  const hasUnsavedChanges =
    items.length > 0 ||
    search.trim() !== "" ||
    manualName.trim() !== "" ||
    uploadedRxFile !== null;

  // إغلاق ذكي: الضغط خارج النافذة يغلق فورًا إذا كانت فارغة تمامًا
  function handleBackdropClick() {
    if (viewingRx || previewRx) {
      setViewingRx(null);
      setPreviewRx(null);
      return;
    }
    if (!hasUnsavedChanges) {
      onClose();
      return;
    }

    setUnsavedHint(true);
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    window.setTimeout(() => setUnsavedHint(false), 3000);
  }

  function addDrug(product) {
    setError("");
    setItems((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [
        ...current,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price) || 0,
          quantity: 1,
        },
      ];
    });
    setSearch("");
  }

  function addManual() {
    const name = manualName.trim();
    if (!name) {
      setError(isEnglish ? "Write the medicine name first" : "اكتب اسم الدواء أولًا");
      return;
    }
    setError("");
    setItems((current) => [
      ...current,
      { id: `manual-${Date.now()}`, name, price: 0, quantity: 1, manual: true },
    ]);
    setManualName("");
  }

  function changeQuantity(id, delta) {
    setItems((current) =>
      current
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function removeItem(id) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const isAllowed = file.type.startsWith("image/") || file.type === "application/pdf";
    if (!isAllowed) {
      setError(isEnglish ? "Please choose a prescription image or a PDF file only" : "من فضلك اختر صورة للروشتة أو ملف PDF فقط");
      return;
    }
    setError("");
    setUploadedRxFile(file);

    // إنشاء رابط معاينة فورية للصورة
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setUploadedRxPreview(url);
    } else {
      setUploadedRxPreview(null);
    }
  }

  function handleRemoveUploadedFile() {
    if (uploadedRxPreview) {
      URL.revokeObjectURL(uploadedRxPreview);
    }
    setUploadedRxFile(null);
    setUploadedRxPreview(null);
  }

  async function handleSave({ silent = false } = {}) {
    if (!items.length && !uploadedRxFile) {
      setError(isEnglish ? "Add at least one medicine or capture the prescription to subscribe" : "أضف دواء واحد على الأقل أو صوّر الروشتة للاشتراك");
      return;
    }

    let savedUploaded = null;
    if (uploadedRxFile) {
      try {
        savedUploaded = await saveUploadedPrescription(uploadedRxFile, {
          scope: customerScope,
          note: items.length
            ? (isEnglish ? `Attached with a monthly prescription (${items.length} items)` : `مرفقة مع روشتة شهرية (${items.length} صنف)`)
            : (isEnglish ? "New captured prescription" : "روشتة مصورة جديدة"),
        });
      } catch {
        /* تجاهل الخطأ في الرفع إذا فشل */
      }
    }

    let saved = null;
    if (items.length) {
      saved = upsertMonthlyRx(
        { items, deliveryDay, remindBefore, paused },
        customerScope,
      );
    }

    refreshPrescriptions();
    setItems([]);
    setSearch("");
    setManualName("");
    handleRemoveUploadedFile();

    if (!silent) {
      onNotice?.(
        uploadedRxFile && items.length
          ? (isEnglish ? "Your monthly prescription and the uploaded image were saved successfully 💚" : "تم حفظ روشتتك الشهرية والصورة المرفوعة بنجاح 💚")
          : uploadedRxFile
            ? (isEnglish ? "The prescription was captured and saved to your account successfully 📄" : "تم حفظ وتصوير الروشتة بنجاح في حسابك 📄")
            : (isEnglish ? "Your monthly prescription was saved successfully 💚" : "تم حفظ روشتتك الشهرية بنجاح 💚"),
      );
      setTab("history");
    }
    return saved || savedUploaded;
  }

  async function handleOrderMonthlyNow() {
    if (!items.length && !uploadedRxFile) {
      setError(isEnglish ? "Add at least one medicine or capture the prescription to subscribe" : "أضف دواء واحد على الأقل أو صوّر الروشتة للاشتراك");
      return;
    }

    await handleSave({ silent: true });

    if (items.length) {
      if (onAddMonthlyToCart) {
        onAddMonthlyToCart(items);
      } else {
        items.forEach((item) => onAddToCart?.(item));
      }
      onNotice?.(isEnglish ? "Your monthly prescription was saved and ordered with 5% off successfully 🛒" : "تم حفظ وطلب روشتتك الشهرية بخصم 5% بنجاح 🛒");
    } else {
      onNotice?.(isEnglish ? "The captured prescription was sent to the pharmacist for review and they will contact you 📄" : "تم إرسال الروشتة المصورة للصيدلي للمراجعة والتواصل معك 📄");
    }
    onClose?.();
  }

  // إضافة منتج فردي واحد للسلة
  function handleAddSingleItem(item) {
    if (!item) return;
    if (onAddToCart) {
      onAddToCart({
        id: item.id,
        name: item.name,
        price: Number(item.price) || 0,
        quantity: 1,
      });
    } else if (onAddMonthlyToCart) {
      onAddMonthlyToCart([
        {
          id: item.id,
          name: item.name,
          price: Number(item.price) || 0,
          quantity: 1,
        },
      ]);
    }
    onNotice?.(isEnglish ? `"${item.name}" was added to the cart successfully 🛒` : `تمت إضافة "${item.name}" إلى السلة بنجاح 🛒`);
  }

  // طلب الروشتة بالكامل
  function handleOrderEntireRx(rx) {
    if (rx.kind === "uploaded") {
      onNotice?.(isEnglish ? "The uploaded prescription was sent to the pharmacist for review and contact 📄" : "تم إرسال الروشتة المرفوعة للصيدلي للمراجعة والتواصل 📄");
      return;
    }
    const rxItems = rx.items || [];
    if (!rxItems.length) {
      onNotice?.(isEnglish ? "This prescription has no medicines to order" : "الروشتة لا تحتوي على أدوية للطلب");
      return;
    }
    if (onAddMonthlyToCart) {
      onAddMonthlyToCart(rxItems);
    } else {
      rxItems.forEach((it) => onAddToCart?.(it));
    }
    onNotice?.(isEnglish ? `${rxItems.length} medicines from the prescription were added to the cart 🛒` : `تمت إضافة ${rxItems.length} دواء من الروشتة إلى العربة 🛒`);
  }

  function handleDelete(rx) {
    deleteSavedPrescription(rx, customerScope);
    refreshPrescriptions();
    onNotice?.(isEnglish ? "The prescription was deleted from your record" : "تم حذف الروشتة من السجل");
  }

  return (
    <div
      className="mpx-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mpx-title"
      onClick={handleBackdropClick}
    >
      <div
        className={`mpx-modal${shake ? " is-shaking" : ""}`}
        dir={isEnglish ? "ltr" : "rtl"}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mpx-head">
          <div className="mpx-head-text">
            <h2 id="mpx-title">{isEnglish ? "Prescription" : "الروشتة"}</h2>
            <p>{isEnglish ? "Register your medicines once.. and we deliver them monthly with 5% off." : "سجّل أدويتك مرة واحدة.. ونوصلهالك كل شهر بخصم 5%"}</p>
          </div>
          <button
            type="button"
            className="mpx-close"
            onClick={onClose}
            aria-label={isEnglish ? "Close" : "إغلاق النافذة"}
          >
            <X size={17} />
          </button>
        </header>

        {/* التبويبات: السجل / إضافة روشتة جديدة */}
        <div className="mpx-tabs" role="tablist" aria-label={isEnglish ? "Monthly prescription" : "الروشتة الشهرية"}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            className={`mpx-tab${tab === "history" ? " is-active" : ""}`}
            onClick={() => setTab("history")}
          >
            <ClipboardList size={15} />
            {isEnglish ? "My Previous Prescriptions" : "سجل روشتاتي السابقة 📋"}
            {unifiedPrescriptions.length > 0 && (
              <em className="mpx-tab-count">{unifiedPrescriptions.length}</em>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "new"}
            className={`mpx-tab${tab === "new" ? " is-active" : ""}`}
            onClick={() => setTab("new")}
          >
            <Plus size={15} />
            {isEnglish ? "+ Add New Prescription" : "إضافة روشتة جديدة"}
          </button>
        </div>

        {tab === "history" ? (
          /* ------- تبويب السجل الموحد ------- */
          <section className="mpx-section mpx-history">
            {unifiedPrescriptions.length === 0 ? (
              <div className="mpx-empty">
                <ClipboardList size={22} />
                <p>{isEnglish ? "No prescriptions saved to your account yet." : "لا توجد روشتات محفوظة في حسابك بعد."}</p>
                <button type="button" onClick={() => setTab("new")}>
                  <Plus size={15} />
                  {isEnglish ? "Create a new monthly prescription" : "إنشاء روشتة شهرية جديدة"}
                </button>
              </div>
            ) : (
              <ul className="mpx-history-list">
                {unifiedPrescriptions.map((rx) => {
                  const isMonthly = rx.kind === "monthly";
                  const rxItems = rx.items || [];
                  const rxSubtotal = rxItems.reduce(
                    (sum, item) =>
                      sum +
                      (Number(item.price) || 0) * (Number(item.quantity) || 1),
                    0,
                  );
                  const rxTotal = Number(
                    (rxSubtotal * (1 - MONTHLY_DISCOUNT)).toFixed(2),
                  );

                  return (
                    <li
                      key={`${rx.kind}-${rx.id}`}
                      className={`mpx-history-item mpx-history-card--${rx.kind}`}
                    >
                      {/* شارة تمييز نوع الروشتة في أعلى البطاقة */}
                      <div className="mpx-card-badge-row">
                        {isMonthly ? (
                          <span className="mpx-chip mpx-chip--monthly">
                            <Repeat size={12} />
                            🔄 {isEnglish ? "Monthly Prescription (5% off)" : "روشتة شهرية (خصم 5%)"}
                          </span>
                        ) : (
                          <span className="mpx-chip mpx-chip--uploaded">
                            <FileText size={12} />
                            📄 {isEnglish ? "Uploaded Prescription" : "روشتة مرفوعة"}
                          </span>
                        )}
                        <span className="mpx-card-date">
                          {rx.createdAt
                            ? new Date(rx.createdAt).toLocaleDateString(
                                isEnglish ? "en-GB" : "ar-EG",
                                {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                },
                              )
                            : ""}
                        </span>
                      </div>

                      <div className="mpx-history-info">
                        {isMonthly ? (
                          <>
                            <h4 className="mpx-history-title">
                              <CalendarDays size={14} />
                              {isEnglish
                                ? `Monthly delivery date: Day ${rx.deliveryDay || 15} of each month${rx.paused ? " · (paused)" : ""}`
                                : `موعد التوصيل الشهري: يوم ${rx.deliveryDay || 15} من كل شهر${rx.paused ? " · (موقوفة مؤقتاً)" : ""}`}
                            </h4>
                            <p className="mpx-history-desc">
                              {isEnglish ? `${rxItems.length} registered medicines: ` : `${rxItems.length} أدوية مسجلة: `}
                              {rxItems.map((item) => item.name).join(isEnglish ? ", " : "، ") ||
                                (isEnglish ? "No medicines" : "لا توجد أدوية")}
                            </p>
                            <div className="mpx-history-meta">
                              <span>
                                {isEnglish ? "Total after discount (5%): " : "الإجمالي بعد الخصم (5%): "}{" "}
                                <strong>
                                  {rxTotal.toLocaleString(isEnglish ? "en-GB" : "ar-EG")} {isEnglish ? "EGP" : "ج.م"}
                                </strong>
                              </span>
                              {rx.remindBefore && (
                                <span className="mpx-remind-tag">
                                  <BellRing size={11} /> {isEnglish ? "Remind 2 days before" : "تذكير قبل الموعد بيومين"}
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <h4 className="mpx-history-title">
                              <FileText size={14} />
                              {rx.name || (isEnglish ? "Uploaded medical prescription" : "روشتة طبية مرفوعة")}
                            </h4>
                            <p className="mpx-history-desc">
                              {rx.type === "pdf"
                                ? (isEnglish ? "Medical PDF file" : "ملف PDF طبي")
                                : (isEnglish ? "Prescription image" : "صورة روشتة علاجية")}
                              {rx.size
                                ? ` · ${(rx.size / 1024 / 1024).toFixed(2)} ${isEnglish ? "MB" : "ميجابايت"}`
                                : ""}
                              {rx.note ? ` · ${isEnglish ? "Note: " : "ملاحظة: "}${rx.note}` : ""}
                            </p>
                          </>
                        )}
                      </div>

                      <div className="mpx-history-actions">
                        {/* زر استعراض الصورة للروشتات العادية */}
                        {!isMonthly && rx.dataUrl && (
                          <button
                            type="button"
                            className="mpx-btn-view"
                            onClick={() => setPreviewRx(rx)}
                          >
                            <Eye size={14} />
                            {isEnglish ? "View Prescription" : "استعراض الروشتة"}
                          </button>
                        )}

                        {/* زر عرض المحتويات للروشتات الشهرية (أو أي روشتة فيها أدوية) */}
                        {isMonthly && (
                          <button
                            type="button"
                            className="mpx-btn-contents"
                            onClick={() => setViewingRx(rx)}
                          >
                            <ListPlus size={14} />
                            {isEnglish ? "View Contents" : "عرض المحتويات"}
                          </button>
                        )}

                        {/* زر إعادة طلب الروشتة بالكامل */}
                        <button
                          type="button"
                          className="mpx-history-reorder"
                          onClick={() => handleOrderEntireRx(rx)}
                        >
                          <RotateCcw size={14} />
                          {isMonthly ? (isEnglish ? "Order Full Prescription" : "طلب الروشتة بالكامل") : (isEnglish ? "Resend" : "إعادة إرسال")}
                        </button>

                        <button
                          type="button"
                          className="mpx-history-delete"
                          aria-label={isEnglish ? "Delete prescription" : "حذف الروشتة"}
                          onClick={() => handleDelete(rx)}
                        >
                          <Trash2 size={14} />
                          {isEnglish ? "Delete" : "حذف"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : (
          /* ------- تبويب إضافة روشتة جديدة المتكامل ------- */
          <>
            {/* اختيار وبحث الأدوية */}
            <section className="mpx-section">
              <div className="mpx-section-header-row">
                <h3>
                  <Pill size={15} />
                  {isEnglish ? "Your Monthly Medicines" : "أدويتك الشهرية"}
                </h3>
                <div className="mpx-upload-btn-wrapper">
                  <input
                    type="file"
                    id="mpx-camera-input"
                    accept="image/*,.pdf"
                    className="mpx-file-input-hidden"
                    onChange={handleFileChange}
                  />
                  <label htmlFor="mpx-camera-input" className="mpx-camera-btn">
                    <Camera size={15} />
                    <span>{isEnglish ? "Capture Prescription" : "صوّر الروشتة"}</span>
                  </label>
                </div>
              </div>

              {/* معاينة الروشتة المصورة / المرفوعة إن وجدت */}
              {uploadedRxFile && (
                <div className="mpx-uploaded-preview-bar">
                  <div className="mpx-uploaded-preview-info">
                    {uploadedRxPreview ? (
                      <img
                        src={uploadedRxPreview}
                        alt={isEnglish ? "Prescription preview" : "معاينة الروشتة"}
                        className="mpx-uploaded-thumb"
                      />
                    ) : (
                      <span className="mpx-uploaded-thumb-icon">
                        <FileText size={18} />
                      </span>
                    )}
                    <div className="mpx-uploaded-meta">
                      <strong className="mpx-uploaded-name">
                        {uploadedRxFile.name || (isEnglish ? "Prescription image" : "صورة الروشتة")}
                      </strong>
                      <span className="mpx-uploaded-size">
                        {uploadedRxFile.type === "application/pdf"
                          ? (isEnglish ? "PDF file" : "ملف PDF")
                          : (isEnglish ? "Prescription image" : "صورة روشتة")}{" "}
                        · {(uploadedRxFile.size / 1024).toFixed(1)} {isEnglish ? "KB" : "ك.ب"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mpx-uploaded-remove-btn"
                    onClick={handleRemoveUploadedFile}
                    title={isEnglish ? "Remove captured prescription" : "حذف الروشتة المصورة"}
                    aria-label={isEnglish ? "Remove captured prescription" : "حذف الروشتة المصورة"}
                  >
                    <Trash2 size={14} />
                    <span>{isEnglish ? "Remove" : "إلغاء"}</span>
                  </button>
                </div>
              )}

              <div className="mpx-search">
                <Search size={15} />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={isEnglish ? "Search for a medicine from site products..." : "ابحث عن دواء من منتجات الموقع..."}
                  aria-label={isEnglish ? "Search medicines" : "بحث في الأدوية"}
                />
              </div>

              {suggestions.length > 0 && (
                <div className="mpx-suggestions">
                  {suggestions.map((product) => (
                    <button
                      type="button"
                      key={product.id}
                      onClick={() => addDrug(product)}
                    >
                      <strong>{product.name}</strong>
                      <span>{product.price} {isEnglish ? "EGP" : "ج.م"}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="mpx-manual">
                <input
                  type="text"
                  value={manualName}
                  onChange={(event) => setManualName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addManual();
                    }
                  }}
                  placeholder={isEnglish ? "Or type an unavailable medicine name manually..." : "أو اكتب اسم دواء غير متوفر يدويًا..."}
                  aria-label={isEnglish ? "Manual medicine name" : "اسم دواء يدوي"}
                  maxLength={80}
                />
                <button type="button" onClick={addManual}>
                  {isEnglish ? "Add" : "إضافة"}
                </button>
              </div>

              {items.length > 0 && (
                <ul className="mpx-items">
                  {items.map((item) => (
                    <li key={item.id}>
                      <span className="mpx-item-name">
                        {item.name}
                        {item.manual ? (isEnglish ? " (manual)" : " (يدوي)") : ""}
                      </span>
                      <span className="mpx-item-price">
                        {item.price ? `${item.price} ${isEnglish ? "EGP" : "ج.م"}` : (isEnglish ? "Price on review" : "سعر عند المراجعة")}
                      </span>
                      <div className="mpx-qty">
                        <button
                          type="button"
                          aria-label={isEnglish ? "Decrease" : "تقليل"}
                          onClick={() => changeQuantity(item.id, -1)}
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={isEnglish ? "Increase" : "زيادة"}
                          onClick={() => changeQuantity(item.id, 1)}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="mpx-remove"
                        aria-label={isEnglish ? `Delete ${item.name}` : `حذف ${item.name}`}
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* موعد التوصيل الشهري وخيار التذكير */}
            <section className="mpx-section">
              <h3>
                <CalendarDays size={15} />
                {isEnglish ? "Monthly Delivery Date" : "موعد التوصيل الشهري"}
              </h3>

              <div className="mpx-days">
                {DELIVERY_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    className={`mpx-day${deliveryDay === day ? " is-active" : ""}`}
                    onClick={() => setDeliveryDay(day)}
                  >
                    {isEnglish ? `Day ${day}` : `يوم ${day}`}
                  </button>
                ))}
              </div>

              <label className="mpx-remind">
                <input
                  type="checkbox"
                  checked={remindBefore}
                  onChange={(event) => setRemindBefore(event.target.checked)}
                />
                <span className="mpx-remind-mark">
                  <BellRing size={12} />
                </span>
                {isEnglish ? "Remind me 2 days before the delivery date" : "تذكيري قبل الموعد بيومين"}
              </label>
            </section>

            {/* بطاقة ملخص وتأكيد أنيقة (Card) في أسفل نموذج الإضافة */}
            <div className="mpx-confirmation-card">
              {/* الصف العلوي: زر "عرض محتويات الروشتة" وبجانبه "حفظ الروشتة" */}
              <div className="mpx-confirmation-top">
                <button
                  type="button"
                  className="mpx-btn-view-draft"
                  onClick={() => {
                    if (!items.length) {
                      setError(isEnglish ? "Add at least one medicine first to view contents" : "أضف دواء واحد على الأقل أولاً لعرض المحتويات");
                      return;
                    }
                    setError("");
                    setViewingRx({
                      id: "draft",
                      kind: "monthly",
                      deliveryDay,
                      items,
                    });
                  }}
                >
                  <ListPlus size={15} />
                  {isEnglish ? "View Prescription Contents" : "عرض محتويات الروشتة"}
                </button>

                <button
                  type="button"
                  className="mpx-save"
                  onClick={() => handleSave()}
                >
                  <Save size={15} />
                  {isEnglish ? "Save Prescription" : "حفظ الروشتة"}
                </button>
              </div>

              {/* كرت ملخص السعر والخصم */}
              <section className="mpx-summary">
                <div className="mpx-summary-row">
                  <span>{isEnglish ? `Medicines Total (${items.length} items)` : `إجمالي الأدوية (${items.length} صنف)`}</span>
                  <strong>
                    {total
                      ? `${subtotal.toLocaleString(isEnglish ? "en-GB" : "ar-EG")} ${isEnglish ? "EGP" : "ج.م"}`
                      : `0 ${isEnglish ? "EGP" : "ج.م"}`}
                  </strong>
                </div>
                <div className="mpx-summary-discount">
                  <span className="mpx-discount-badge">
                    <Percent size={13} /> {isEnglish ? "Monthly prescription discount (5%)" : "قيمة خصم الروشتة الشهرية (5%)"}
                  </span>
                  <strong className="mpx-discount-value">
                    - {discount.toLocaleString(isEnglish ? "en-GB" : "ar-EG")} {isEnglish ? "EGP" : "ج.م"}
                  </strong>
                </div>
                <div className="mpx-summary-total">
                  <span>{isEnglish ? "Final total after discount" : "الإجمالي النهائي بعد الخصم"}</span>
                  <strong className="mpx-total-highlight">
                    {total ? `${total.toLocaleString(isEnglish ? "en-GB" : "ar-EG")} ${isEnglish ? "EGP" : "ج.م"}` : `0 ${isEnglish ? "EGP" : "ج.م"}`}
                  </strong>
                </div>

                {/* زر الطلب الرئيسي بخصم 5% */}
                <button
                  type="button"
                  className="mpx-order"
                  onClick={handleOrderMonthlyNow}
                >
                  <ShoppingCart size={16} />
                  {isEnglish ? "Order My Monthly Prescription Now (5% off)" : "اطلب روشتتي الشهرية الآن (بخصم 5%)"}
                </button>
              </section>
            </div>

            {error && (
              <p className="mpx-error" role="alert">
                {error}
              </p>
            )}

            {unsavedHint && (
              <p className="mpx-unsaved" role="status">
                {isEnglish ? "You have unsaved changes — press the ✕ button to close" : "لديك تعديلات غير محفوظة — اضغط على زر ✕ للإغلاق"}
              </p>
            )}
          </>
        )}

        {/* ---------------- قائمة منبثقة: عرض محتويات الروشتة وإمكانية طلب منتج فردي ---------------- */}
        {viewingRx && (
          <div
            className="mpx-submodal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mpx-contents-title"
            onClick={() => setViewingRx(null)}
          >
            <div className="mpx-submodal" onClick={(e) => e.stopPropagation()}>
              <header className="mpx-submodal-head">
                <div className="mpx-submodal-title">
                  <ListPlus size={18} />
                  <h3 id="mpx-contents-title">{isEnglish ? "Prescription Contents" : "محتويات الروشتة"}</h3>
                </div>
                <button
                  type="button"
                  className="mpx-submodal-close"
                  onClick={() => setViewingRx(null)}
                  aria-label={isEnglish ? "Close" : "إغلاق"}
                >
                  <X size={16} />
                </button>
              </header>

              <div className="mpx-submodal-body">
                <p className="mpx-submodal-desc">
                  {isEnglish
                    ? "You can order the full prescription with 5% off or pick a single item to add to the cart right away:"
                    : (<>يمكنك طلب الروشتة كاملة بخصم 5% أو اختيار منتج واحد فقط لإضافته فوراً للسلة:</>)}
                </p>

                <ul className="mpx-contents-list">
                  {(viewingRx.items || []).map((item) => {
                    const price = Number(item.price) || 0;
                    const qty = Number(item.quantity) || 1;
                    return (
                      <li key={item.id} className="mpx-contents-item">
                        <div className="mpx-contents-info">
                          <strong className="mpx-contents-name">
                            {item.name}
                            {item.manual ? (isEnglish ? " (manual)" : " (يدوي)") : ""}
                          </strong>
                          <div className="mpx-contents-meta">
                            <span>
                              {isEnglish ? "Price: " : "السعر: "}{price ? `${price} ${isEnglish ? "EGP" : "ج.م"}` : (isEnglish ? "On review" : "عند المراجعة")}
                            </span>
                            <span>{isEnglish ? "Qty: " : "الكمية: "}{qty}</span>
                            {price > 0 && (
                              <span>
                                {isEnglish ? "Total: " : "الإجمالي: "}{(price * qty).toFixed(2)} {isEnglish ? "EGP" : "ج.م"}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="mpx-btn-add-single"
                          onClick={() => handleAddSingleItem(item)}
                        >
                          <Plus size={14} />{isEnglish ? "+ Add to Cart" : "+ أضف للسلة"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <footer className="mpx-submodal-foot">
                <button
                  type="button"
                  className="mpx-btn-order-all"
                  onClick={() => {
                    handleOrderEntireRx(viewingRx);
                    setViewingRx(null);
                    onClose?.();
                  }}
                >
                  <ShoppingCart size={15} />
                  {isEnglish ? "Order All Prescription Medicines Together (5% off)" : "طلب كل أدوية الروشتة معاً (بخصم 5%)"}
                </button>
                <button
                  type="button"
                  className="mpx-btn-close-sub"
                  onClick={() => setViewingRx(null)}
                >
                  {isEnglish ? "Close" : "إغلاق"}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ---------------- معاينة صورة أو ملف الروشتة المرفوعة ---------------- */}
        {previewRx && (
          <div
            className="mpx-submodal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mpx-preview-title"
            onClick={() => setPreviewRx(null)}
          >
            <div
              className="mpx-submodal mpx-preview-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="mpx-submodal-head">
                <div className="mpx-submodal-title">
                  <Eye size={18} />
                  <h3 id="mpx-preview-title">
                    {previewRx.name || (isEnglish ? "Prescription preview" : "معاينة الروشتة")}
                  </h3>
                </div>
                <button
                  type="button"
                  className="mpx-submodal-close"
                  onClick={() => setPreviewRx(null)}
                  aria-label={isEnglish ? "Close" : "إغلاق"}
                >
                  <X size={16} />
                </button>
              </header>

              <div className="mpx-preview-body">
                {previewRx.type === "pdf" ? (
                  <iframe
                    src={previewRx.dataUrl}
                    title={previewRx.name}
                    className="mpx-preview-frame"
                  />
                ) : (
                  <img
                    src={previewRx.dataUrl}
                    alt={previewRx.name}
                    className="mpx-preview-img"
                  />
                )}
              </div>

              <footer className="mpx-submodal-foot">
                <button
                  type="button"
                  className="mpx-btn-order-all"
                  onClick={() => {
                    handleOrderEntireRx(previewRx);
                    setPreviewRx(null);
                  }}
                >
                  <CheckCircle2 size={15} />
                  {isEnglish ? "Send to Pharmacist for Review" : "إرسال للصيدلي للمراجعة"}
                </button>
                <button
                  type="button"
                  className="mpx-btn-close-sub"
                  onClick={() => setPreviewRx(null)}
                >
                  {isEnglish ? "Close" : "إغلاق"}
                </button>
              </footer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
