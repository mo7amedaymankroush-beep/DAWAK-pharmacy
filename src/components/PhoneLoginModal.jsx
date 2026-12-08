import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, RefreshCw, X } from "lucide-react";
import {
  sendOtpService,
  verifyOtpService,
  googleAuthService,
  resendOtpService,
  cancelAuthService,
  readPendingOtp,
  OTP_LENGTH,
  OTP_RESEND_SECONDS,
} from "../api/authService";
import { useToast } from "./ToastProvider";
import ReflectiveCard from "./ReflectiveCard";
import "./phone-login.css";

// أيقونة Google الرسمية (SVG مضمّن — لا يعتمد على أي مكتبة)
function GoogleIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.2 5.2C36.9 40.4 44 35 44 24c0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}

function maskPhone(phone) {
  const digits = String(phone || "");
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}••••${digits.slice(-3)}`;
}

function maskEmail(email) {
  const [name, domain] = String(email || "").split("@");
  if (!domain) return email || "";
  return `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}

/** عدّاد تنازلي لإعادة إرسال الرمز (30 ثانية) */
function useCountdown(active, seconds = OTP_RESEND_SECONDS) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!active) {
      setLeft(seconds);
      return undefined;
    }
    setLeft(seconds);
    const timer = window.setInterval(() => {
      setLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, seconds]);
  return left;
}

export default function PhoneLoginModal({ reason = "", onClose, onSuccess }) {
  const toast = useToast();

  // استكمال تحقق ناقص لو كان مفتوحًا من قبل (وإلا نبدأ من الخطوة الأولى)
  const pendingAtOpen = useMemo(() => readPendingOtp(), []);
  const [step, setStep] = useState(pendingAtOpen ? "otp" : "identifier");
  const [identifier, setIdentifier] = useState(pendingAtOpen?.target || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // بيانات خطوة الرمز
  const [pending, setPending] = useState(pendingAtOpen);
  const [digits, setDigits] = useState(() =>
    Array.from({ length: OTP_LENGTH }, () => ""),
  );
  const [otpError, setOtpError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const identifierRef = useRef(null);
  const otpRefs = useRef([]);
  const countdown = useCountdown(step === "otp", OTP_RESEND_SECONDS);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        cancelAuthService();
        onClose();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  // تركيز أول خانة من الرمز بعد الانتقال للخطوة الثانية
  useEffect(() => {
    if (step !== "otp") return;
    const timer = window.setTimeout(
      () => otpRefs.current[0]?.focus({ preventScroll: true }),
      80,
    );
    return () => window.clearTimeout(timer);
  }, [step]);

  const otpCode = digits.join("");

  // إظهار كود الدولة +20 تلقائيًا عندما يكتب المستخدم أرقامًا (وليس بريدًا)
  const digitsOnly = identifier.replace(/[\d\s()+\-]/g, "") === "" && /\d/.test(identifier);
  const showCountryCode =
    digitsOnly && !/^\+?20/.test(identifier.replace(/[\s()\-]/g, ""));

  function resetOtp() {
    setDigits(Array.from({ length: OTP_LENGTH }, () => ""));
    setOtpError("");
  }

  // ---------------------------------------------------------------------------
  // الخطوة 1: زر «متابعة» — يرسل رمز التحقق عبر sendOtpService
  // ---------------------------------------------------------------------------
  async function handleContinue(event) {
    event?.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await sendOtpService({ identifier });
      setPending(result.pending);
      resetOtp();
      setStep("otp");
      const where =
        result.channel === "email"
          ? `بريدك الإلكتروني ${maskEmail(result.target)}`
          : `رقمك ${maskPhone(result.target)}`;
      toast(`ستصلك رسالة بها رمز التحقق إلى ${where} 📩`);
    } catch (submitError) {
      const message =
        submitError.message || "تعذر إكمال العملية، حاول مرة أخرى.";
      setError(message);
      toast(message, { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  // ---------------------------------------------------------------------------
  // الخطوة 2: زر «تأكيد» — يتحقق من الرمز عبر verifyOtpService
  // ---------------------------------------------------------------------------
  async function submitOtp() {
    if (verifying) return;
    if (otpCode.length !== OTP_LENGTH) {
      const message = `أدخل الرمز المكوّن من ${OTP_LENGTH} أرقام كاملًا.`;
      setOtpError(message);
      toast(message, { tone: "error" });
      return;
    }
    setVerifying(true);
    setOtpError("");
    try {
      const session = await verifyOtpService(otpCode);
      toast("تم تسجيل الدخول بنجاح 💚");
      onSuccess?.(session);
    } catch (verifyError) {
      const message = verifyError.message || "الرمز غير صحيح.";
      resetOtp();
      setOtpError(message);
      toast(message, { tone: "error" });
      otpRefs.current[0]?.focus({ preventScroll: true });
    } finally {
      setVerifying(false);
    }
  }

  // دخول Google — عبر googleAuthService
  async function handleGoogle() {
    if (googleBusy) return;
    setGoogleBusy(true);
    try {
      const session = await googleAuthService();
      toast("تم تسجيل الدخول بحساب Google بنجاح 💚");
      onSuccess?.(session);
    } catch (googleError) {
      const message = googleError.message || "تعذر الدخول بحساب Google.";
      setError(message);
      toast(message, { tone: "error" });
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleResend() {
    if (countdown > 0) return;
    try {
      const next = await resendOtpService();
      setPending(next);
      resetOtp();
      toast("تم إرسال رمز تحقق جديد 🔄");
      otpRefs.current[0]?.focus({ preventScroll: true });
    } catch (resendError) {
      setOtpError(resendError.message || "تعذر إعادة إرسال الرمز.");
    }
  }

  // ---------------------------------------------------------------------------
  // خانات رمز التحقق (لصق / توزيع تلقائي / أسهم)
  // ---------------------------------------------------------------------------
  function fillOtp(nextDigits) {
    const clean = nextDigits.replace(/\D/g, "").slice(0, OTP_LENGTH);
    const next = Array.from(
      { length: OTP_LENGTH },
      (_, index) => clean[index] || "",
    );
    setDigits(next);
    setOtpError("");
    const focusIndex =
      clean.length >= OTP_LENGTH ? OTP_LENGTH - 1 : clean.length;
    window.setTimeout(
      () => otpRefs.current[focusIndex]?.focus({ preventScroll: true }),
      0,
    );
  }

  function handleOtpChange(index, value) {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      setDigits((current) =>
        current.map((digit, position) => (position === index ? "" : digit)),
      );
      return;
    }
    if (clean.length > 1) {
      fillOtp(digits.slice(0, index).join("") + clean);
      return;
    }
    setDigits((current) =>
      current.map((digit, position) => (position === index ? clean : digit)),
    );
    setOtpError("");
    if (index < OTP_LENGTH - 1) {
      window.setTimeout(
        () => otpRefs.current[index + 1]?.focus({ preventScroll: true }),
        0,
      );
    }
  }

  function handleOtpKeyDown(index, event) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      setDigits((current) =>
        current.map((digit, position) => (position === index - 1 ? "" : digit)),
      );
      otpRefs.current[index - 1]?.focus({ preventScroll: true });
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      otpRefs.current[index - 1]?.focus({ preventScroll: true });
    }
    if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      event.preventDefault();
      otpRefs.current[index + 1]?.focus({ preventScroll: true });
    }
    if (event.key === "Enter") {
      event.preventDefault();
      submitOtp();
    }
  }

  function handleOtpPaste(event) {
    event.preventDefault();
    fillOtp(event.clipboardData?.getData("text") || "");
  }

  // الرجوع للخطوة الأولى لتعديل الرقم/البريد
  function backToForm() {
    setStep("identifier");
    setOtpError("");
    cancelAuthService();
    window.setTimeout(
      () => identifierRef.current?.focus({ preventScroll: true }),
      60,
    );
  }

  const whereLabel =
    pending?.channel === "email"
      ? `بريدك الإلكتروني ${pending?.target || ""}`
      : `رقمك ${pending?.target || ""}`;

  return (
    <div
      className="phone-login-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          cancelAuthService();
          onClose();
        }
      }}
    >
      <ReflectiveCard
        theme="dark"
        tint="#10b981"
        webcam={false}
        width={440}
        height="auto"
        className={`phone-login-card phone-login-card--${step}`}
      >
        <section
          className="phone-login"
          role="dialog"
          aria-modal="true"
          aria-labelledby="phone-login-title"
          dir="rtl"
        >
          <button
            type="button"
            className="phone-login-close"
            aria-label="إغلاق نافذة تسجيل الدخول"
            onClick={() => {
              cancelAuthService();
              onClose();
            }}
          >
            <X size={18} />
          </button>

          {step === "identifier" ? (
            <>
              <h2 id="phone-login-title">مرحباً بك في دواك</h2>
              <p className="phone-login-sub">
                {reason ||
                  "سجّل برقم موبايلك المصري أو بريدك الإلكتروني، ونحفظ طلباتك وحجوزاتك في مكان واحد."}
              </p>

              <form
                onSubmit={handleContinue}
                noValidate
                className="phone-login-form"
              >
                <label
                  className="phone-login-group"
                  htmlFor="phone-login-identifier"
                >
                  <span className="phone-login-label">
                    رقم الهاتف أو البريد الإلكتروني
                  </span>
                  <span
                    className={`phone-login-field${identifier ? " is-filled" : ""}`}
                    dir="ltr"
                  >
                    {showCountryCode && (
                      <span
                        className="phone-login-cc"
                        aria-hidden="true"
                        style={{
                          direction: "ltr",
                          color: "#d1fae5",
                          fontWeight: 700,
                          fontSize: 13,
                          flex: "0 0 auto",
                          whiteSpace: "nowrap",
                        }}
                      >
                        +20
                      </span>
                    )}
                    <input
                      id="phone-login-identifier"
                      ref={identifierRef}
                      type="text"
                      inputMode={
                        /^\+?\d[\d\s]*$/.test(identifier.trim())
                          ? "numeric"
                          : "email"
                      }
                      autoComplete="username"
                      maxLength={60}
                      placeholder="+20 10 1234 5678 أو name@example.com"
                      value={identifier}
                      onChange={(event) => {
                        setIdentifier(event.target.value);
                        if (error) setError("");
                      }}
                    />
                  </span>
                </label>

                {error ? (
                  <p className="phone-login-error" role="alert">
                    {error}
                  </p>
                ) : (
                  <p className="phone-login-hint">
                    {identifier
                      ? "سنرسل لك رمز تحقق للتبديل بين الحسابات المختلفة."
                      : "الحقل الذكي يقبل رقم موبايل مصري (11 رقمًا) أو بريدًا إلكترونيًا."}
                  </p>
                )}

                <button
                  className="phone-login-submit"
                  type="submit"
                  disabled={!identifier.trim() || busy}
                >
                  {busy ? "جارٍ الإرسال..." : "متابعة"}
                  <CheckCircle2 size={16} aria-hidden="true" />
                </button>
              </form>

              <div
                className="phone-login-divider"
                role="separator"
                aria-label="أو"
              >
                <span>أو</span>
              </div>

              <button
                type="button"
                className="phone-login-google"
                onClick={handleGoogle}
                disabled={googleBusy}
              >
                <GoogleIcon size={18} />
                {googleBusy
                  ? "جارٍ التحقق..."
                  : "المتابعة باستخدام حساب Google"}
              </button>

              <p className="phone-login-note">
                بالضغط على «متابعة» أو Google أنت توافق على شروط دواك وسياسة
                الخصوصية.
              </p>
            </>
          ) : (
            <>
              <button
                type="button"
                className="phone-login-back"
                onClick={backToForm}
              >
                <ArrowRight size={14} aria-hidden="true" />
                تعديل الرقم أو البريد
              </button>

              <h2 id="phone-login-title">أدخل رمز التحقق</h2>
              <p className="phone-login-sub">
                ستصلك رسالة خلال ثوانٍ بها رمز التحقق على{" "}
                <strong>{whereLabel}</strong>.
              </p>

              <div
                className={`phone-login-otp${otpError ? " is-invalid" : ""}`}
                dir="ltr"
                onPaste={handleOtpPaste}
              >
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(node) => {
                      otpRefs.current[index] = node;
                    }}
                    className={`phone-login-otp-box${digit ? " is-filled" : ""}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    maxLength={OTP_LENGTH}
                    aria-label={`الخانة ${index + 1} من رمز التحقق`}
                    value={digit}
                    onChange={(event) =>
                      handleOtpChange(index, event.target.value)
                    }
                    onKeyDown={(event) => handleOtpKeyDown(index, event)}
                    onFocus={(event) => event.target.select()}
                  />
                ))}
              </div>

              {otpError ? (
                <p
                  className="phone-login-error phone-login-error--boxed"
                  role="alert"
                  aria-live="assertive"
                >
                  {otpError}
                </p>
              ) : (
                <p className="phone-login-hint">
                  يمكنك لصق الرمز كاملًا في أول خانة وسيتم توزيعه تلقائيًا.
                </p>
              )}

              <button
                className="phone-login-submit"
                type="button"
                onClick={submitOtp}
                disabled={otpCode.length !== OTP_LENGTH || verifying}
              >
                {verifying ? "جارٍ التحقق..." : "تأكيد"}
                <CheckCircle2 size={16} aria-hidden="true" />
              </button>

              <div className="phone-login-resend">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={countdown > 0}
                  className="phone-login-resend-btn"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  إعادة إرسال الرمز
                </button>
                <span className="phone-login-timer" role="status">
                  {countdown > 0
                    ? `متاح الإرسال بعد ${countdown} ثانية`
                    : "يمكنك الآن إعادة الإرسال"}
                </span>
              </div>
            </>
          )}
        </section>
      </ReflectiveCard>
    </div>
  );
}
