import { useEffect, useState } from "react";
import {
  BadgeHelp,
  Clock3,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
} from "lucide-react";

const questionsAr = [
  {
    question: "كيف أبحث عن منتج؟",
    answer: "اكتب اسم الدواء أو المنتج في مربع البحث، أو اختر قسمًا من التصنيفات. اضغط على بطاقة المنتج لعرض معلوماته والتوافر.",
  },
  {
    question: "هل يمكنني رفع روشتة؟",
    answer: "يمكنك اختيار صورة للروشتة أو ملف PDF من بطاقة رفع الروشتة في الصفحة الرئيسية. إرسال الملف فعليًا يحتاج ربط الخدمة بالخادم.",
  },
  {
    question: "كيف أتابع حجوزاتي؟",
    answer: "افتح صفحة حجوزاتي من القائمة لمراجعة الطلبات المسجلة على هذا المتصفح.",
  },
  {
    question: "هل المنتجات والأسعار نهائية؟",
    answer: "المنتجات والأسعار المعروضة بيانات تجريبية، والتوافر يحتاج ربطًا بمخزون الصيدليات الفعلي.",
  },
];

const questionsEn = [
  {
    question: "How do I search for a product?",
    answer: "Type the name of the medicine or product in the search box, or choose a section from categories. Click on a product card to view details and availability.",
  },
  {
    question: "Can I upload a prescription?",
    answer: "You can upload a prescription photo or PDF file from the prescription upload card on the home page.",
  },
  {
    question: "How do I track my bookings?",
    answer: "Open My Bookings page from the menu to review orders recorded on this browser.",
  },
  {
    question: "Are products and prices final?",
    answer: "Displayed products and prices are demo data, and real availability requires connection to active pharmacy inventory.",
  },
];

function InfoPageLayout({ icon: Icon, eyebrow, title, description, children, centerHeading = false, layoutClass = "", wide = false }) {
  return (
    <main className={`info-page ${layoutClass}`} style={{ maxWidth: wide ? "1024px" : "820px", width: "100%", marginInline: "auto" }}>
      <header className={`info-page-heading ${centerHeading ? "centered" : ""}`}>
        {Icon && <span className="info-page-icon"><Icon size={22} /></span>}
        <div>
          <span className="section-kicker">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </header>
      {children}
    </main>
  );
}

export function ConsultationPage({
  isLoggedIn = false,
  lang = "ar",
  customer = null,
  customerPhone = "",
  initialTopic = "",
  initialQuestion = "",
  onSubmitConsultation,
  onRequireLogin,
  onGoProfileConsultations,
}) {
  const isEnglish = lang === "en";
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState(customer?.fullName || "");
  const [phone, setPhone] = useState(customerPhone || customer?.phone || "");
  const [topic, setTopic] = useState(initialTopic || "");
  const [question, setQuestion] = useState(initialQuestion || "");

  useEffect(() => {
    if (customer?.fullName) setName(customer.fullName);
    if (customerPhone || customer?.phone) setPhone(customerPhone || customer?.phone);
  }, [customer, customerPhone]);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
    if (initialQuestion) setQuestion(initialQuestion);
  }, [initialTopic, initialQuestion]);

  function handleSubmit(event) {
    event.preventDefault();
    if (!isLoggedIn) {
      if (onRequireLogin) {
        onRequireLogin("سجّل الدخول أولاً لتتمكن من حفظ استشارتك ومتابعة الرد عليها.");
      }
      return;
    }

    if (onSubmitConsultation) {
      onSubmitConsultation({
        customerName: name.trim() || customer?.fullName || "عميل دواك",
        phone: phone.trim() || customerPhone || customer?.phone || "",
        topic: topic.trim() || "سؤال صحي عام",
        question: question.trim(),
      });
      setSubmitted(true);
      setQuestion("");
    } else {
      setSubmitted(true);
    }
  }

  return (
    <InfoPageLayout
      layoutClass="consultation-page-shell"
      wide
      eyebrow={isEnglish ? "Health Care & Guidance" : "رعاية وإرشاد صحي"}
      title={isEnglish ? "Pharmacist Consultation" : "استشارة صيدلي"}
      description={isEnglish ? "Write your health question so it's ready for the pharmacist to review." : "اكتب سؤالك الصحي ليكون جاهزًا لمراجعته من الصيدلي."}
      centerHeading={true}
    >
      <div className="consultation-split-card consultation-centered" id="consultation">
        <aside className="consultation-sidebar">
          <ShieldCheck size={40} />
          <h2>{isEnglish ? "Important Note" : "معلومة مهمة"}</h2>
          <p>{isEnglish ? "Consultations here don't replace a doctor's diagnosis or an in-person pharmacist visit — don't use them in emergencies." : "الاستشارة هنا لا تستبدل تشخيص الطبيب أو مراجعة الصيدلي المباشرة، ولا تستخدمها في الحالات الطارئة."}</p>
        </aside>
        <form className="info-form" onSubmit={handleSubmit}>
          <label>
            {isEnglish ? "Full Name" : "الاسم"}
            <input
              name="name"
              autoComplete="name"
              required
              placeholder={isEnglish ? "Your name" : "اسمك"}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            {isEnglish ? "Phone Number" : "رقم الهاتف"}
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              placeholder={isEnglish ? "Contact number" : "رقم للتواصل"}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label>
            {isEnglish ? "Consultation Topic" : "موضوع الاستشارة"}
            <select
              name="topic"
              value={topic}
              required
              onChange={(e) => setTopic(e.target.value)}
            >
              <option value="" disabled>{isEnglish ? "Select topic" : "اختر الموضوع"}</option>
              <option value="طريقة استخدام منتج">{isEnglish ? "Product usage" : "طريقة استخدام منتج"}</option>
              <option value="التوافر والبدائل">{isEnglish ? "Availability & alternatives" : "التوافر والبدائل"}</option>
              <option value="سؤال صحي عام">{isEnglish ? "General health question" : "سؤال صحي عام"}</option>
            </select>
          </label>
          <label>
            {isEnglish ? "Your Question" : "سؤالك"}
            <textarea
              name="question"
              rows={5}
              required
              placeholder={isEnglish ? "Write your inquiry details..." : "اكتب تفاصيل استفسارك"}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <button className="info-submit" type="submit">
            <Send size={17} /> {isEnglish ? "Submit Inquiry" : "إرسال الاستفسار"}
          </button>
          {submitted && (
            <div className="form-feedback" role="status" style={{ display: "grid", gap: 8 }}>
              <p style={{ margin: 0 }}>
                {isEnglish
                  ? "Your consultation has been sent and saved to your account — it will be reviewed by the pharmacist."
                  : "تم إرسال استشارتك وحفظها بنجاح في حسابك وسيتم مراجعتها من قِبل الصيدلي."}
              </p>
              {onGoProfileConsultations && (
                <button
                  type="button"
                  className="profile-btn profile-btn--primary"
                  style={{ justifySelf: "start", marginTop: 4 }}
                  onClick={onGoProfileConsultations}
                >
                  {isEnglish ? "View consultation in my account" : "عرض الاستشارة في حسابي (استشاراتي)"}
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </InfoPageLayout>
  );
}

export function FAQPage({ lang = "ar" }) {
  const isEnglish = lang === "en";
  const list = isEnglish ? questionsEn : questionsAr;

  return (
    <InfoPageLayout
      icon={BadgeHelp}
      eyebrow={isEnglish ? "Quick Answers" : "إجابات سريعة"}
      title={isEnglish ? "Frequently Asked Questions" : "الأسئلة الشائعة"}
      description={isEnglish ? "Information to help you use DAWAK and order products." : "معلومات تساعدك على استخدام دواك وطلب المنتجات."}
    >
      <div className="faq-list">
        {list.map(({ question, answer }) => (
          <details className="faq-item" key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </InfoPageLayout>
  );
}

export function ContactPage({ lang = "ar" }) {
  const isEnglish = lang === "en";
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <InfoPageLayout
      icon={MessageCircle}
      eyebrow={isEnglish ? "We Are Here to Help" : "نحن هنا للمساعدة"}
      title={isEnglish ? "Contact Us" : "اتصل بنا"}
      description={isEnglish ? "Send your message or inquiry, and we will review the contact method." : "أرسل رسالتك أو استفسارك، وسنراجع طريقة التواصل المناسبة بعد ربط الخدمة."}
    >
      <div className="contact-layout">
        <form className="info-form" onSubmit={handleSubmit}>
          <label>
            {isEnglish ? "Name" : "الاسم"}
            <input name="name" autoComplete="name" required placeholder={isEnglish ? "Your name" : "اسمك"} />
          </label>
          <label>
            {isEnglish ? "Email Address" : "البريد الإلكتروني"}
            <input name="email" type="email" autoComplete="email" required placeholder="name@example.com" />
          </label>
          <label>
            {isEnglish ? "Message" : "الرسالة"}
            <textarea name="message" rows="5" required placeholder={isEnglish ? "How can we help you?" : "كيف يمكننا مساعدتك؟"} />
          </label>
          <button className="info-submit" type="submit">
            <Send size={17} /> {isEnglish ? "Send Message" : "إرسال الرسالة"}
          </button>
          {submitted && (
            <p className="form-feedback" role="status">
              {isEnglish
                ? "Message recorded in this preview. Sending requires server connection."
                : "تم تسجيل الرسالة في هذه المعاينة. إرسالها فعليًا يحتاج ربط الخدمة بالخادم."}
            </p>
          )}
        </form>
        <aside className="contact-details">
          <div><Mail size={18} /><span>{isEnglish ? "Contact form available for your inquiries" : "نموذج التواصل متاح لإرسال استفسارك"}</span></div>
          <div><Phone size={18} /><span>{isEnglish ? "Phone details will be added upon live deployment" : "بيانات الهاتف ستضاف عند ربط خدمة التواصل"}</span></div>
          <div><MapPin size={18} /><span>{isEnglish ? "Pharmacy service depends on delivery location" : "خدمة الصيدليات تعتمد على موقع التوصيل"}</span></div>
          <div><Clock3 size={18} /><span>{isEnglish ? "Response times determined upon system operation" : "أوقات الرد تحدد عند تشغيل الخدمة"}</span></div>
        </aside>
      </div>
    </InfoPageLayout>
  );
}

export function PrivacyPolicyPage({ lang = "ar" }) {
  const isEnglish = lang === "en";

  return (
    <InfoPageLayout
      icon={ShieldCheck}
      eyebrow={isEnglish ? "Data & Privacy" : "بياناتك وخصوصيتك"}
      title={isEnglish ? "Privacy Policy" : "سياسة الخصوصية"}
      description={isEnglish ? "This policy explains how the current version of DAWAK handles user data." : "توضح هذه السياسة طريقة تعامل النسخة الحالية من دواك مع البيانات أثناء استخدام الموقع."}
    >
      <div className="legal-content" style={{ width: "100%", maxWidth: "100%", margin: 0, padding: "28px 32px", textAlign: "start" }}>
        {isEnglish ? (
          <>
            <section>
              <h2>Data Handled by the Site</h2>
              <p>Data varies depending on the feature used. When completing an order, the site may send your name, phone number, delivery address, and products to the order server.</p>
              <p>Shopping cart contents are stored in browser local storage. Reservations in demo mode are temporary within the app and not permanent records.</p>
            </section>
            <section>
              <h2>Forms and Prescriptions</h2>
              <p>Contact and consultation forms display a demo confirmation only and do not send data to a live server currently. Choosing a prescription file does not upload or send it in this version.</p>
            </section>
            <section>
              <h2>Data Usage and Storage</h2>
              <p>Order data is used to register, review, and prepare orders. When connected to a live database, customer and order data will be stored securely.</p>
              <p>Data retention and deletion periods depend on system deployment settings.</p>
            </section>
            <section>
              <h2>Data Protection</h2>
              <p>Ensure using the site from a trusted device and do not share credentials or health details over unverified channels.</p>
            </section>
            <section>
              <h2>Policy Updates</h2>
              <p>This policy may change as new services or processing methods are introduced.</p>
            </section>
          </>
        ) : (
          <>
            <section>
              <h2>البيانات التي يتعامل معها الموقع</h2>
              <p>تختلف البيانات بحسب الميزة التي تستخدمها. عند إتمام طلب، قد يرسل الموقع اسمك ورقم هاتفك وعنوان التوصيل والمنتجات والكميات إلى خادم الطلبات.</p>
              <p>تُحفظ محتويات عربة التسوق في التخزين المحلي للمتصفح. الحجوزات في النسخة التجريبية مؤقتة داخل التطبيق وليست سجلًا دائمًا.</p>
            </section>
            <section>
              <h2>النماذج والروشتات</h2>
              <p>نموذجا التواصل والاستشارة يعرضان تأكيدًا تجريبيًا فقط ولا يرسلان البيانات إلى الخادم حاليًا. اختيار ملف الروشتة لا يرفعه أو يرسله من هذه النسخة.</p>
            </section>
            <section>
              <h2>استخدام البيانات وحفظها</h2>
              <p>تُستخدم بيانات الطلب لتسجيل الطلب ومراجعته وتجهيزه. عند تشغيل الخادم وربطه بقاعدة البيانات، تُحفظ بيانات العميل والطلب في قاعدة بيانات MySQL الخاصة بالمشغّل.</p>
              <p>مدة الاحتفاظ بالبيانات وآلية حذفها تعتمد على إعدادات الجهة التي تشغّل الموقع، وهي غير محددة في هذه النسخة التجريبية.</p>
            </section>
            <section>
              <h2>حماية البيانات</h2>
              <p>احرص على استخدام الموقع من جهاز موثوق، ولا تشارك بيانات الدخول أو معلوماتك الصحية عبر قنوات غير معتمدة. على مشغّل الخدمة ضبط الخادم وقاعدة البيانات وصلاحيات الوصول قبل استقبال طلبات حقيقية.</p>
            </section>
            <section>
              <h2>تحديث السياسة</h2>
              <p>قد تتغير هذه السياسة عند إضافة خدمات أو وسائل معالجة جديدة. يجب مراجعة النص وتحديثه بما يناسب طريقة تشغيل الخدمة الفعلية قبل إطلاقها للجمهور.</p>
            </section>
          </>
        )}
      </div>
    </InfoPageLayout>
  );
}

export function TermsPage({ lang = "ar" }) {
  const isEnglish = lang === "en";

  return (
    <InfoPageLayout
      icon={FileText}
      eyebrow={isEnglish ? "Responsible & Clear Use" : "استخدام مسؤول وواضح"}
      title={isEnglish ? "Terms & Conditions" : "الشروط والأحكام"}
      description={isEnglish ? "The following guidelines apply to using the current version of DAWAK." : "تسري الإرشادات التالية على استخدام النسخة الحالية من منصة دواك."}
    >
      <div className="legal-content" style={{ width: "100%", maxWidth: "100%", margin: 0, padding: "28px 32px", textAlign: "start" }}>
        {isEnglish ? (
          <>
            <section>
              <h2>Nature of Service</h2>
              <p>DAWAK helps you browse pharmacy products and submit orders or inquiries based on available services. Some product and availability data are for demo purposes.</p>
            </section>
            <section>
              <h2>Orders and Reservations</h2>
              <p>Adding a product to cart or submitting a demo reservation does not guarantee order acceptance or stock availability until confirmed by the pharmacy.</p>
              <p>Ensure correct contact details and delivery address before submitting orders.</p>
            </section>
            <section>
              <h2>Health Information</h2>
              <p>Content and consultations on the platform do not replace professional medical advice or doctor diagnosis. Do not rely on the platform in emergencies.</p>
            </section>
            <section>
              <h2>Acceptable Use</h2>
              <p>Use the site to provide accurate information and for lawful purposes only. Do not attempt unauthorized access to administrative features.</p>
            </section>
            <section>
              <h2>Terms Updates</h2>
              <p>These terms may be updated as services evolve.</p>
            </section>
          </>
        ) : (
          <>
            <section>
              <h2>طبيعة الخدمة</h2>
              <p>تساعدك دواك على استعراض منتجات صيدلية وإرسال طلبات أو استفسارات بحسب الخدمات المتاحة. بعض بيانات المنتجات والأسعار والتوافر في النسخة الحالية تجريبية، ولا تمثل تأكيدًا لمخزون أو سعر فعلي.</p>
            </section>
            <section>
              <h2>الطلبات والحجوزات</h2>
              <p>إضافة منتج إلى العربة أو تسجيل حجز تجريبي لا يعني قبول الطلب أو ضمان توافر المنتج. يصبح الطلب قابلًا للمعالجة عند تشغيل الخادم وقاعدة البيانات ومراجعته من الصيدلية.</p>
              <p>تأكد من صحة بيانات التواصل وعنوان التوصيل قبل إرسال أي طلب، وتواصل مع الصيدلية لتأكيد التفاصيل عند توفر قنوات التواصل الفعلية.</p>
            </section>
            <section>
              <h2>المعلومات الصحية</h2>
              <p>المحتوى المعروض والاستشارة عبر الموقع لا يغنيان عن تشخيص الطبيب أو مراجعة الصيدلي. لا تعتمد على الموقع في حالات الطوارئ، ولا تبدأ أو توقف دواءً دون الرجوع إلى مختص صحي.</p>
            </section>
            <section>
              <h2>الاستخدام المقبول</h2>
              <p>استخدم الموقع لتقديم معلومات صحيحة ولأغراض مشروعة فقط. لا تحاول تعطيل الخدمة أو الوصول غير المصرح به إلى بيانات أو وظائف إدارية.</p>
            </section>
            <section>
              <h2>تحديث الشروط</h2>
              <p>قد تُحدّث هذه الشروط عند تغير الخدمات أو طريقة تشغيلها. هذه صياغة أولية للنسخة التجريبية، وينبغي مراجعتها قانونيًا قبل اعتمادها كوثيقة نهائية.</p>
            </section>
          </>
        )}
      </div>
    </InfoPageLayout>
  );
}
