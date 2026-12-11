import {
  Facebook,
  Instagram,
  MessageCircle,
  Headset,
  ArrowLeft,
  Send,
} from "lucide-react";
import "./Footer.css";

const quickLinks = [
  { label: "الرئيسية", labelEn: "Home", page: "home" },
  { label: "الأدوية والمنتجات", labelEn: "Medicines & Products", page: "products" },
  { label: "حجوزاتي", labelEn: "My Reservations", page: "reservations" },
  { label: "استشارة صيدلي", labelEn: "Pharmacist Consultation", page: "consultation" },
];

const supportLinks = [
  { label: "تواصل معنا", labelEn: "Contact Us", page: "contact" },
  { label: "الأسئلة الشائعة", labelEn: "FAQ", page: "faq" },
  { label: "سياسة الخصوصية", labelEn: "Privacy Policy", page: "privacy" },
  { label: "الشروط والأحكام", labelEn: "Terms & Conditions", page: "terms" },
  { label: "سجّل صيدليتك", labelEn: "Register Your Pharmacy", page: "register-pharmacy" },
  { label: "دخول الصيدليات", labelEn: "Pharmacy Login", page: "pharmacist" },
];

export default function Footer({
  onNavigate,
  onOpenSupportChat,
  onOpenWhatsAppSupport,
  supportWhatsAppNumber = "",
  lang = "ar",
}) {
  const isEnglish = lang === "en";
  const pageUrl = typeof window === "undefined" ? "" : window.location.href;
  const shareText = encodeURIComponent("اكتشف منصة دواك للأدوية والمنتجات الطبية");
  const shareUrl = encodeURIComponent(pageUrl);

  // كل رابط/زر في الفوتر ينقل للصفحة المطلوبة ثم يرجع لأول الصفحة فوراً
  function goTo(page) {
    onNavigate?.(page);
    if (typeof window === "undefined") return;
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, 0);
    }
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function renderPageLink({ label, labelEn, page }) {
    return (
      <li key={page}>
        <a
          href={`#${page}`}
          onClick={(event) => {
            event.preventDefault();
            goTo(page);
          }}
        >
          {isEnglish && labelEn ? labelEn : label}
        </a>
      </li>
    );
  }

  return (
    <footer className="dawak-footer" dir={isEnglish ? "ltr" : "rtl"}>
      <div className="dawak-footer-main">
        <section className="dawak-footer-brand" aria-label={isEnglish ? "About DAWAK" : "عن دواك"}>
          <a
            className="dawak-footer-brand-link"
            href="#home"
            onClick={(event) => {
              event.preventDefault();
              goTo("home");
            }}
          >
            <img
              src="/dawak-logo.jpg"
              alt={isEnglish ? "DAWAK logo" : "شعار دواك"}
              className="dawak-footer-brand-logo"
            />
            <span className="dawak-footer-brand-name">
              <strong>DAWAK</strong>
              <span>{isEnglish ? "DAWAK" : "دواك"}</span>
            </span>
          </a>
          <h2>{isEnglish ? "Your health matters, your comfort is our goal" : "صحتك تهمنا، وراحتك هدفنا"}</h2>
          <p>
            {isEnglish
              ? "DAWAK platform makes it easy to access medicines and medical products, book your needs, and reach a pharmacist."
              : "منصة دواك بتسهّل عليك الوصول للأدوية والمنتجات الطبية وحجز احتياجاتك والتواصل مع الصيدلي."}
          </p>
        </section>

        <nav className="dawak-footer-column" aria-label={isEnglish ? "Quick links" : "روابط سريعة"}>
          <h2>{isEnglish ? "Quick Links" : "روابط سريعة"}</h2>
          <ul>{quickLinks.map(renderPageLink)}</ul>
        </nav>

        <nav className="dawak-footer-column" aria-label={isEnglish ? "Customer support" : "دعم العملاء"}>
          <h2>{isEnglish ? "Customer Support" : "دعم العملاء"}</h2>
          <ul>
            {supportLinks.map(renderPageLink)}
          </ul>
        </nav>

        <section className="dawak-footer-social" aria-labelledby="dawak-footer-social-title">
          <h2 id="dawak-footer-social-title">{isEnglish ? "Follow & share DAWAK" : "تابعنا وشارك دواك"}</h2>
          <p>{isEnglish ? "We'd love for DAWAK to be part of your day." : "يسعدنا أن تكون دواك جزءًا من يومك."}</p>
          <div className="dawak-footer-social-links">
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
              target="_blank"
              rel="noreferrer"
              aria-label={isEnglish ? "Share DAWAK on Facebook" : "مشاركة دواك على فيسبوك"}
              title={isEnglish ? "Share on Facebook" : "مشاركة على فيسبوك"}
            >
              <Facebook size={19} aria-hidden="true" />
            </a>
            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noreferrer"
              aria-label={isEnglish ? "Visit Instagram" : "زيارة إنستغرام"}
              title="Instagram"
            >
              <Instagram size={19} aria-hidden="true" />
            </a>
            <a
              href={`https://wa.me/?text=${shareText}%20${shareUrl}`}
              target="_blank"
              rel="noreferrer"
              aria-label={isEnglish ? "Share DAWAK on WhatsApp" : "مشاركة دواك على واتساب"}
              title={isEnglish ? "Share on WhatsApp" : "مشاركة على واتساب"}
            >
              <MessageCircle size={19} aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>

      <div className="dawak-footer-bottom">
        <p>© 2026 DAWAK – {isEnglish ? "All rights reserved" : "جميع الحقوق محفوظة"}</p>
      </div>

      {/* زر شات الدعم الفني داخل الفوتر (بديل الزر العائم أسفل الشاشة) */}
      <section className="dawak-footer-support" aria-labelledby="dawak-footer-support-title">
        <div className="dawak-footer-support-copy">
          <span className="dawak-footer-support-icon" aria-hidden="true">
            <Headset size={20} />
          </span>
          <div>
            <h2 id="dawak-footer-support-title">{isEnglish ? "Need help with your order?" : "محتاج مساعدة في طلبك؟"}</h2>
            <p>{isEnglish ? "Our technical support team is available to answer your order and booking questions." : "فريق الدعم الفني متاح للرد على استفساراتك عن الطلبات والحجوزات."}</p>
          </div>
        </div>
        <div className="dawak-footer-support-actions">
          <button
            type="button"
            className="dawak-footer-support-btn"
            onClick={() => onOpenSupportChat?.()}
          >
            <Send size={17} aria-hidden="true" />
            {isEnglish ? "Support chat" : "شات الدعم الفني"}
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          {onOpenWhatsAppSupport && (
            <button
              type="button"
              className="dawak-footer-support-btn dawak-footer-support-btn--ghost"
              onClick={() => onOpenWhatsAppSupport?.()}
            >
              <MessageCircle size={17} aria-hidden="true" />
              {isEnglish ? "WhatsApp" : "واتساب"}{supportWhatsAppNumber ? ` · ${supportWhatsAppNumber}` : ""}
            </button>
          )}
        </div>
      </section>
    </footer>
  );
}