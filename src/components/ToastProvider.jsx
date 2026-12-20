import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { saveStockAlert } from "../utils/stockAlerts";
import { t } from "../i18n/translations";

/** ToastProvider — إشعارات عامة وإشعارات تفاعلية خاصة بتأكيد الحجز. */
const ToastContext = createContext(null);
const BookingNotificationsContext = createContext(null);

// مدة ظهور الإشعار العام
export const TOAST_DURATION = 2500;
const BOOKING_SUCCESS_DURATION = 5000;

export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const [tone, setTone] = useState("success");
  const [toastPlacement, setToastPlacement] = useState("center");
  // نعطي كل إشعار مفتاحًا جديدًا لتُعاد حركة الظهور حتى لو تكرر نفس النص
  const [toastKey, setToastKey] = useState(0);
  const timer = useRef(0);
  const bookingTimer = useRef(0);
  const bookingCardRef = useRef(null);
  const bookingShownAt = useRef(0);
  const [bookingNotifications, setBookingNotifications] = useState({
    product: null,
    lang: "ar",
    showSuccess: false,
    bookingKey: 0,
  });

  const dismissBookingNotification = useCallback(() => {
    window.clearTimeout(bookingTimer.current);
    setBookingNotifications((current) => ({ ...current, showSuccess: false }));
  }, []);

  const showBookingNotifications = useCallback((product, lang = "ar") => {
    window.clearTimeout(bookingTimer.current);
    bookingShownAt.current = Date.now();
    setBookingNotifications((current) => ({
      product,
      lang,
      showSuccess: true,
      bookingKey: current.bookingKey + 1,
    }));
    bookingTimer.current = window.setTimeout(() => {
      setBookingNotifications((current) => ({ ...current, showSuccess: false }));
    }, BOOKING_SUCCESS_DURATION);
  }, []);

  // tone اختياري: "success" (الافتراضي) أو "error" لأخطاء التحقق
  const showToast = useCallback((msg, options = {}) => {
    if (!msg) return;
    window.clearTimeout(timer.current);
    setMessage(String(msg));
    setTone(options?.tone === "error" ? "error" : "success");
    setToastPlacement(options?.placement === "top-center" ? "top-center" : "center");
    setToastKey((key) => key + 1);
    timer.current = window.setTimeout(() => setMessage(null), TOAST_DURATION);
  }, []);

  const activateBookingAlert = useCallback(() => {
    if (!bookingNotifications.product) return;
    saveStockAlert({ drug: bookingNotifications.product });
    dismissBookingNotification();
    showToast(t(bookingNotifications.lang, "alertsEnabled"), { placement: "top-center" });
  }, [bookingNotifications, dismissBookingNotification, showToast]);

  useEffect(() => {
    if (!bookingNotifications.showSuccess) return undefined;
    const handlePointerDown = (event) => {
      if (Date.now() - bookingShownAt.current < 300) return;
      if (bookingCardRef.current && !bookingCardRef.current.contains(event.target)) {
        dismissBookingNotification();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [bookingNotifications.showSuccess, dismissBookingNotification]);

  // نجعل التنبيه متاحًا لأي مكان في التطبيق (App + الصفحات)
  useEffect(() => {
    window.showToast = showToast;
    return () => {
      if (window.showToast === showToast) delete window.showToast;
      window.clearTimeout(timer.current);
      window.clearTimeout(bookingTimer.current);
    };
  }, [showToast]);

  // نفس شكل قيمة App السابقة (دالة مباشرة) حتى يعمل أي كود
  // يعتمد على ToastContext مباشرة أو على useToast بدون تغيير.
  return (
    <ToastContext.Provider value={showToast}>
      <BookingNotificationsContext.Provider value={{ showBookingNotifications }}>
        {children}
        {bookingNotifications.product && bookingNotifications.showSuccess && (
          <div
            key={bookingNotifications.bookingKey}
            className="booking-success-toast"
            role="status"
            aria-live="polite"
            dir={bookingNotifications.lang === "en" ? "ltr" : "rtl"}
          >
            <div className="booking-toast-card" ref={bookingCardRef}>
              <p className="booking-toast-message">{t(bookingNotifications.lang, "bookedSuccess")}</p>
              <button
                type="button"
                className="booking-toast-btn"
                onClick={activateBookingAlert}
              >
                {bookingNotifications.lang === "en" ? "Enable stock alert" : "تفعيل إشعار التوفر"}
              </button>
            </div>
          </div>
        )}
        {message && (
        <div
          key={toastKey}
          className="toast"
          role="status"
          aria-live="polite"
          dir="rtl"
          data-tone={tone}
          data-placement={toastPlacement}
        >
          <div className="toast-card">
            <span className="toast-check" aria-hidden="true">
              {tone === "error" ? (
                <AlertCircle size={30} strokeWidth={2.4} />
              ) : (
                <CheckCircle2 size={30} strokeWidth={2.4} />
              )}
            </span>
            <p className="toast-message">{message}</p>
          </div>
        </div>
        )}
      </BookingNotificationsContext.Provider>
    </ToastContext.Provider>
  );
}

export function useBookingNotifications() {
  return useContext(BookingNotificationsContext) || { showBookingNotifications: () => {} };
}

/** يرجّع showToast من المزوّد، وإلا دالة آمنة تعتمد على window.showToast. */
export function useToast() {
  const context = useContext(ToastContext);
  const fallback = useCallback((message, options) => {
    if (
      typeof window !== "undefined" &&
      typeof window.showToast === "function"
    ) {
      window.showToast(message, options);
    }
  }, []);
  if (!context) return fallback;
  return typeof context === "function" ? context : fallback;
}

export default ToastContext;
