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

/**
 * ToastProvider — يوفر دالة showToast لأي مكوّن داخل التطبيق،
 * ويعرض الإشعار نفسه في منتصف الشاشة داخل بطاقة بيضاء أنيقة
 * مع أيقونة صح خضراء، ويختفي تلقائيًا بعد 2.5 ثانية.
 */
const ToastContext = createContext(null);
const BookingNotificationsContext = createContext(null);

// مدة ظهور الإشعار العام
export const TOAST_DURATION = 2500;
const BOOKING_PROMPT_DURATION = 1500;
// Keep success visible for four seconds after the prompt and its transition finish.
const BOOKING_SUCCESS_DURATION = 7000;

export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const [tone, setTone] = useState("success");
  const [toastPlacement, setToastPlacement] = useState("center");
  // نعطي كل إشعار مفتاحًا جديدًا لتُعاد حركة الظهور حتى لو تكرر نفس النص
  const [toastKey, setToastKey] = useState(0);
  const timer = useRef(0);
  const promptTimer = useRef(0);
  const bookingTimer = useRef(0);
  const bookingMoveTimer = useRef(0);
  const [bookingNotifications, setBookingNotifications] = useState({
    product: null,
    lang: "ar",
    showPrompt: false,
    showSuccess: false,
    successArrived: false,
    bookingKey: 0,
  });

  const dismissBookingPrompt = useCallback(() => {
    window.clearTimeout(promptTimer.current);
    setBookingNotifications((current) => ({ ...current, showPrompt: false }));
  }, []);

  const goToReservations = useCallback((tab = "reservations") => {
    window.clearTimeout(promptTimer.current);
    window.clearTimeout(bookingTimer.current);
    window.clearTimeout(bookingMoveTimer.current);
    setBookingNotifications((current) => ({
      ...current,
      showPrompt: false,
      showSuccess: false,
    }));
    window.location.hash = `#reservations?tab=${tab}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const showBookingNotifications = useCallback((product, lang = "ar") => {
    window.clearTimeout(promptTimer.current);
    window.clearTimeout(bookingTimer.current);
    window.clearTimeout(bookingMoveTimer.current);
    setBookingNotifications((current) => ({
      product,
      lang,
      showPrompt: true,
      showSuccess: true,
      successArrived: false,
      bookingKey: current.bookingKey + 1,
    }));
    bookingMoveTimer.current = window.setTimeout(() => {
      setBookingNotifications((current) => ({ ...current, successArrived: true }));
    }, 30);
    promptTimer.current = window.setTimeout(() => {
      setBookingNotifications((current) => ({ ...current, showPrompt: false }));
    }, BOOKING_PROMPT_DURATION);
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

  // نجعل التنبيه متاحًا لأي مكان في التطبيق (App + الصفحات)
  useEffect(() => {
    window.showToast = showToast;
    return () => {
      if (window.showToast === showToast) delete window.showToast;
      window.clearTimeout(timer.current);
      window.clearTimeout(promptTimer.current);
      window.clearTimeout(bookingTimer.current);
      window.clearTimeout(bookingMoveTimer.current);
    };
  }, [showToast]);

  // نفس شكل قيمة App السابقة (دالة مباشرة) حتى يعمل أي كود
  // يعتمد على ToastContext مباشرة أو على useToast بدون تغيير.
  return (
    <ToastContext.Provider value={showToast}>
      <BookingNotificationsContext.Provider value={{ showBookingNotifications }}>
        {children}
        {bookingNotifications.product && (
          <> 
        {bookingNotifications.showPrompt && (
          <div
            className="booking-notification-prompt"
            role="dialog"
            aria-labelledby="booking-notification-prompt-title"
            aria-live="polite"
            dir={bookingNotifications.lang === "en" ? "ltr" : "rtl"}
          >
            <div className="booking-notification-prompt-card">
              <p id="booking-notification-prompt-title" className="booking-notification-prompt-message">
                {t(bookingNotifications.lang, "enableAlertsTitle")}
              </p>
              <div className="booking-notification-prompt-actions">
                <button
                  type="button"
                  className="booking-notification-activate"
                  onClick={() => {
                    saveStockAlert({ drug: bookingNotifications.product });
                    showToast(t(bookingNotifications.lang, "alertsEnabled"), { placement: "top-center" });
                    goToReservations("alerts");
                  }}
                >
                  {t(bookingNotifications.lang, "enableAlertsActivate")}
                </button>
                <button type="button" className="booking-notification-later" onClick={dismissBookingPrompt}>
                  {t(bookingNotifications.lang, "enableAlertsLater")}
                </button>
              </div>
            </div>
          </div>
        )}
        {bookingNotifications.showSuccess && (
          <div
            key={bookingNotifications.bookingKey}
            className={`booking-success-toast${bookingNotifications.showPrompt || !bookingNotifications.successArrived ? " booking-success-toast-waiting" : " booking-success-toast-top"}`}
            role="status"
            aria-live="polite"
            dir={bookingNotifications.lang === "en" ? "ltr" : "rtl"}
          >
            <div className="booking-toast-card">
              <p className="booking-toast-message">{t(bookingNotifications.lang, "bookedSuccess")}</p>
              <button
                type="button"
                className="booking-toast-btn"
                onClick={() => {
                  goToReservations("reservations");
                }}
              >
                {t(bookingNotifications.lang, "goToReservations")}
              </button>
            </div>
          </div>
        )}
          </>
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
