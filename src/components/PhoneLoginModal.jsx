import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  MessageSquareText,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import {
  beginAuth,
  cancelAuth,
  detectIdentifier,
  passwordStrength,
  readPendingOtp,
  resendOtp,
  shortName,
  verifyOtp,
  displayNameOf,
  OTP_RESEND_SECONDS,
} from "../api/customerApi";
import { formatPhone } from "../api/sessionApi";
import { linkGuestReservations } from "../api/mockApi";
import { useToast } from "./ToastProvider";
import ReflectiveCard from "./ReflectiveCard";
import "./phone-login.css";

const OTP_LENGTH = 6;

function maskPhone(phone) {
  const digits = String(phone || "");
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}••••${digits.slice(-3)}`;
}

function maskEmail(email) {
  const [name, domain] = String(email || "").split("@");
  if (!domain) return email || "";
  const head = name.slice(0, 2);
  return `${head}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}

// عدّاد تنازلي لإعادة إرسال الرمز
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

  // نافذة مفتوحة على خطوة إدخال البيانات، أو استكمال رمز تحقق ناقص
  const pendingAtOpen = useMemo(() => readPendingOtp(), []);
  const [step, setStep] = useState(pendingAtOpen ? "otp" : "form");
  const [mode, setMode] = useState(
    pendingAtOpen?.mode === "signup" ? "signup" : "login",
  );
  const [fullName, setFullName] = useState(pendingAtOpen?.fullName || "");
  const [identifier, setIdentifier] = useState(pendingAtOpen?.target || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // بيانات التحقق
  const [pending, setPending] = useState(pendingAtOpen);
  const [digits, setDigits] = useState(() =>
    Array.from({ length: OTP_LENGTH }, () => ""),
  );
  const [otpError, setOtpError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);

  const nameRef = useRef(null);
  const identifierRef = useRef(null);
  const otpRefs = useRef([]);
  const countdown = useCountdown(step === "otp", OTP_RESEND_SECONDS);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        cancelAuth();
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

  const detection = detectIdentifier(identifier);
  const strength = passwordStrength(password);
  const isSignup = mode === "signup";

  const canSubmit = useMemo(() => {
    const base = detection.valid && strength.valid;
    if (!base) return false;
    if (isSignup) return fullName.trim().length >= 3;
    return true;
  }, [detection.valid, strength.valid, isSignup, fullName]);

  const otpCode = digits.join("");

  function resetOtp() {
    setDigits(Array.from({ length: OTP_LENGTH }, () => ""));
    setOtpError("");
  }

  function handleContinue(event) {
    event?.preventDefault();
    if (busy) return;
    setError("");

    const checkName = fullName.trim();
    if (isSignup && checkName.length < 3) {
      setError("اكتب اسمك الكامل (3 أحرف على الأقل) لإنشاء الحساب.");
      nameRef.current?.focus();
      return;
    }
    if (!detection.valid) {
      setError(
        detection.error || "أدخل بريدًا إلكترونيًا أو رقم موبايل صحيحًا.",
      );
      identifierRef.current?.focus();
      return;
    }
    if (!strength.valid) {
      setError(strength.error);
      return;
    }

    setBusy(true);
    try {
      const result = beginAuth({
        fullName: checkName,
        identifier,
        password,
        mode: isSignup ? "signup" : "auto",
      });
      setPending(result.pending);
      setMode(result.pending.mode);
      resetOtp();
      setStep("otp");

      const toEmail = result.pending.channel === "email";
      const where = toEmail
        ? `بريدك الإلكتروني ${maskEmail(result.pending.target)}`
        : `رقمك ${maskPhone(result.pending.target)}`;
      toast(`تم إرسال رمز التحقق المكوّن من 6 أرقام إلى ${where} 📩`);
    } catch (submitError) {
      const message = submitError.message || "تعذر إكمال العملية، حاول مرة أخرى.";
      // أخطاء كلمة المرور/الحساب تظهر inline وفي إشعار بلون الخطأ
      setError(message);
      toast(message, { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode((current) => (current === "signup" ? "login" : "signup"));
    setError("");
  }

  function fillOtp(nextDigits) {
    const clean = nextDigits.replace(/\D/g, "").slice(0, OTP_LENGTH);
    const next = Array.from(
      { length: OTP_LENGTH },
      (_, index) => clean[index] || "",
    );
    setDigits(next);
    setOtpError("");
    // نركّز الخانة التالية الفارغة (أو الأخيرة بعد اكتمال الرمز)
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
      const merged = digits.slice(0, index).join("") + clean;
      fillOtp(merged);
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
    const text = event.clipboardData?.getData("text") || "";
    fillOtp(text);
  }

  function handleResend() {
    if (countdown > 0) return;
    try {
      const next = resendOtp();
      setPending(next);
      resetOtp();
      const where = next.channel === "email" ? "بريدك الإلكتروني" : "رقمك";
      toast(`تم إرسال رمز تحقق جديد إلى ${where} 🔄`);
      otpRefs.current[0]?.focus({ preventScroll: true });
    } catch (resendError) {
      setOtpError(resendError.message || "تعذر إعادة إرسال الرمز.");
    }
  }

  function copyCode() {
    const code = String(pending?.code || "");
    if (!code) return;
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    };
    try {
      navigator.clipboard?.writeText(code).then(done).catch(done);
    } catch {
      done();
    }
  }

  function submitOtp() {
    if (verifying) return;
    if (otpCode.length !== OTP_LENGTH) {
      const message = "أدخل الرمز المكوّن من 6 أرقام كاملًا.";
      setOtpError(message);
      toast(message, { tone: "error" });
      return;
    }
    setVerifying(true);
    setOtpError("");
    try {
      const session = verifyOtp(otpCode);
      const greetName = displayNameOf({
        fullName: pending?.fullName || fullName,
        phone: session?.phone,
        email: session?.email,
      });
      // ربط أي حجوزات تمت كزائر بنفس الرقم بالحساب الجديد
      let linked = 0;
      try {
        linked = session?.phone ? linkGuestReservations(session.phone) : 0;
      } catch {
        linked = 0;
      }
      toast(`تم تسجيل الدخول بنجاح! مرحباً بك ${greetName} 💚`);
      if (linked) {
        window.setTimeout(() => toast(`تم ربط ${linked} حجز سابق بحسابك`), 600);
      }
      onSuccess?.(session);
    } catch (verifyError) {
      const message = verifyError.message || "الرمز غير صحيح.";
      // نمسح الخانات أولًا ثم نعرض الخطأ داخل النافذة (resetOtp يمسح رسالة الخطأ)
      resetOtp();
      setOtpError(message);
      toast(message, { tone: "error" });
      otpRefs.current[0]?.focus({ preventScroll: true });
    } finally {
      setVerifying(false);
    }
  }

  function backToForm() {
    setStep("form");
    setOtpError("");
    cancelAuth();
    window.setTimeout(
      () => identifierRef.current?.focus({ preventScroll: true }),
      60,
    );
  }

  const whereLabel =
    pending?.channel === "email"
      ? `بريدك الإلكتروني ${pending?.target || ""}`
      : `رقمك ${formatPhone(pending?.target || "")}`;

  const greetingName = shortName(pending?.fullName || fullName);

  return (
    <div
      className="phone-login-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          cancelAuth();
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
              cancelAuth();
              onClose();
            }}
          >
            <X size={18} />
          </button>

          {step === "form" ? (
            <>
              <h2 id="phone-login-title">
                {isSignup ? "إنشاء حساب جديد" : "تسجيل الدخول"}
              </h2>
              <p className="phone-login-sub">
                {reason ||
                  "سجّل بالبريد الإلكتروني أو رقم موبايلك، ونحفظ حجوزاتك وطلباتك في مكان واحد."}
              </p>

              <div
                className="phone-login-mode"
                role="tablist"
                aria-label="نوع العملية"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isSignup}
                  className={`phone-login-mode-btn${!isSignup ? " is-active" : ""}`}
                  onClick={() => !isSignup || switchMode()}
                >
                  <LockKeyhole size={14} />
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSignup}
                  className={`phone-login-mode-btn${isSignup ? " is-active" : ""}`}
                  onClick={() => isSignup || switchMode()}
                >
                  <UserRound size={14} />
                  إنشاء حساب
                </button>
              </div>

              <form
                onSubmit={handleContinue}
                noValidate
                className="phone-login-form"
              >
                {isSignup && (
                  <label
                    className="phone-login-group"
                    htmlFor="phone-login-name"
                  >
                    <span className="phone-login-label">الاسم الكامل</span>
                    <span className="phone-login-field">
                      <UserRound size={16} aria-hidden="true" />
                      <input
                        id="phone-login-name"
                        ref={nameRef}
                        type="text"
                        autoComplete="name"
                        maxLength={80}
                        placeholder="مثال: أحمد محمد علي"
                        value={fullName}
                        onChange={(event) => {
                          setFullName(event.target.value);
                          if (error) setError("");
                        }}
                      />
                    </span>
                  </label>
                )}

                <label
                  className="phone-login-group"
                  htmlFor="phone-login-identifier"
                >
                  <span className="phone-login-label">
                    البريد الإلكتروني أو رقم الموبايل
                  </span>
                  <span
                    className={`phone-login-field${detection.valid ? " is-valid" : ""}${identifier && !detection.valid ? " is-invalid" : ""}`}
                  >
                    {detection.kind === "email" ? (
                      <AtSign size={16} aria-hidden="true" />
                    ) : (
                      <Phone size={16} aria-hidden="true" />
                    )}
                    <input
                      id="phone-login-identifier"
                      ref={identifierRef}
                      type={detection.kind === "phone" ? "tel" : "text"}
                      inputMode={
                        detection.kind === "phone" ? "numeric" : "email"
                      }
                      autoComplete="username"
                      dir="ltr"
                      maxLength={60}
                      placeholder="01012345678 أو name@example.com"
                      value={identifier}
                      onChange={(event) => {
                        setIdentifier(event.target.value);
                        if (error) setError("");
                      }}
                      aria-invalid={Boolean(identifier && !detection.valid)}
                    />
                    {detection.valid && (
                      <span
                        className={`phone-login-detect phone-login-detect--${detection.kind}`}
                      >
                        {detection.kind === "email" ? (
                          <Mail size={12} />
                        ) : (
                          <Phone size={12} />
                        )}
                        {detection.kind === "email" ? "بريد" : "موبايل"}
                      </span>
                    )}
                  </span>
                </label>

                <label
                  className="phone-login-group"
                  htmlFor="phone-login-password"
                >
                  <span className="phone-login-label">كلمة المرور</span>
                  <span
                    className={`phone-login-field${password && !strength.valid ? " is-invalid" : ""}`}
                  >
                    <LockKeyhole size={16} aria-hidden="true" />
                    <input
                      id="phone-login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        isSignup ? "new-password" : "current-password"
                      }
                      dir="ltr"
                      placeholder="6 أحرف على الأقل"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (error) setError("");
                      }}
                      aria-describedby="phone-login-strength"
                    />
                    <button
                      type="button"
                      className="phone-login-eye"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={
                        showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                      }
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </label>

                {password && (
                  <div
                    className="phone-login-strength"
                    id="phone-login-strength"
                  >
                    <span
                      className="phone-login-strength-bars"
                      aria-hidden="true"
                    >
                      {[1, 2, 3, 4].map((level) => (
                        <i
                          key={level}
                          className={`is-${strength.score >= level ? "on" : "off"} s${strength.score}`}
                        />
                      ))}
                    </span>
                    <small>قوة كلمة المرور: {strength.label}</small>
                  </div>
                )}

                {error ? (
                  <p className="phone-login-error" role="alert">
                    {error}
                  </p>
                ) : (
                  <p className="phone-login-hint">
                    {identifier
                      ? detection.valid
                        ? detection.kind === "email"
                          ? "هنبعت رمز التحقق على بريدك الإلكتروني."
                          : "رقم موبايل مصري صحيح ✔ سيتم إرسال رمز التحقق إليه."
                        : detection.error
                      : "الحقل الذكي يكتشف تلقائيًا: بريد إلكتروني أو موبايل مصري 11 رقمًا."}
                  </p>
                )}

                <button
                  className="phone-login-submit"
                  type="submit"
                  disabled={!canSubmit || busy}
                >
                  {busy ? "جارٍ التحقق..." : "متابعة"}
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="phone-login-switch"
                  onClick={switchMode}
                >
                  {isSignup
                    ? "لديك حساب بالفعل؟ تسجيل الدخول"
                    : "ليس لديك حساب؟ أنشئ حسابًا جديدًا"}
                </button>
              </form>

              <p className="phone-login-note">
                <ShieldCheck size={15} aria-hidden="true" />
                بياناتك تُحفظ محليًا على الجهاز في النسخة التجريبية، ولن تُشارك
                مع أي جهة.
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
                تعديل البيانات
              </button>

              <h2 id="phone-login-title">
                <MessageSquareText size={20} aria-hidden="true" />
                أدخل رمز التحقق
              </h2>
              <p className="phone-login-sub">
                تم إرسال رمز التحقق المكون من 6 أرقام إلى{" "}
                <strong>{whereLabel}</strong>. اكتبه بالأسفل لإكمال{" "}
                {pending?.mode === "signup" ? "إنشاء حسابك" : "تسجيل الدخول"}
                {greetingName ? ` يا ${greetingName}` : ""}.
              </p>

              {/* رمز تجريبي ظاهر للمستخدم لأنه لا يوجد خدمة رسائل فعلية */}
              <div
                className="phone-login-demo"
                role="status"
                aria-live="polite"
              >
                <div className="phone-login-demo-head">
                  <span className="phone-login-demo-badge">نسخة تجريبية</span>
                  <strong>رمز التحقق التجريبي</strong>
                </div>
                <div className="phone-login-demo-body">
                  <b dir="ltr" className="phone-login-demo-code">
                    {pending?.code || "······"}
                  </b>
                  <button
                    type="button"
                    className="phone-login-demo-copy"
                    onClick={copyCode}
                  >
                    {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                    {copied ? "تم النسخ" : "نسخ"}
                  </button>
                </div>
                <small>
                  لأن التطبيق يعمل محليًا الآن، نعرض الرمز هنا بدل إرسال رسالة
                  حقيقية.
                </small>
              </div>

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
                {verifying ? "جارٍ التحقق..." : "تحقق وأكمل"}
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
