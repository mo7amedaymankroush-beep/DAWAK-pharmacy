import { useState, useEffect, useRef, useCallback } from "react";
import {
  Play,
  Pause,
  X,
  Sparkles,
  UserRound,
  FileText,
  ShieldCheck,
  MessageCircle,
  ChevronsLeft,
  RotateCcw,
  FileVideo,
  ArrowLeft,
} from "lucide-react";
import "./HowItWorksGuide.css";

const VIDEO_CHAPTERS = [
  {
    id: 0,
    title: "طريقة التسجيل وطلب منتج",
    videoFile: "1-register-order.mp4",
    videoSrc: "/videos/1-register-order.mp4",
    desc: "تسجيل الدخول السريع برقم الموبايل، وإضافة الأدوية للعربة أو حجز النواقص لتوفيرها وإبلاغك فور وصولها.",
    badge: "الجزء 1 · التسجيل والطلب",
    icon: UserRound,
    duration: "0:50",
  },
  {
    id: 1,
    title: "رفع روشتة طبية",
    videoFile: "2-prescription.mp4",
    videoSrc: "/videos/2-prescription.mp4",
    desc: "تصوير الروشتة الورقية ومراجعتها مع الصيدلي، وجدولة الروشتة الشهرية لتصلك أدويتك تلقائياً.",
    badge: "الجزء 2 · الروشتات",
    icon: FileText,
    duration: "1:00",
  },
  {
    id: 2,
    title: "الطلب بالتأمين الطبي",
    videoFile: "3-insurance.mp4",
    videoSrc: "/videos/3-insurance.mp4",
    desc: "اختيار شركة التأمين أو النقابة، ورفع الكارنيه والروشتة للاستفادة من نسب التحمل والخصومات.",
    badge: "الجزء 3 · التأمين",
    icon: ShieldCheck,
    duration: "0:40",
  },
  {
    id: 3,
    title: "طريقة الاستشارة الطبية",
    videoFile: "4-consultation.mp4",
    videoSrc: "/videos/4-consultation.mp4",
    desc: "التحدث المباشر مع الصيدلي الذكي للاستفسار عن الجرعات والبدائل ومراجعة طلباتك السابقة.",
    badge: "الجزء 4 · الاستشارة",
    icon: MessageCircle,
    duration: "0:45",
  },
];

/**
 * HowItWorksGuide — الأيقونة الخضراء العائمة في أسفل يسار الشاشة فوق المساعد الذكي
 */
export default function HowItWorksGuide({
  isChatOpen = false,
  onOpenGuide,
  lang = "ar",
}) {
  const isEnglish = lang === "en";
  const handleTriggerGuide = useCallback(() => {
    onOpenGuide?.();
  }, [onOpenGuide]);

  return (
    <div
      className={`how-it-works-guide-anchor is-docked${
        isChatOpen ? " is-chat-open" : ""
      }`}
    >
      <button
        type="button"
        className="how-it-works-guide-btn"
        onClick={handleTriggerGuide}
        title={isEnglish ? "DAWAK Usage Guide" : "دليل استخدام دواك"}
        aria-label={isEnglish ? "DAWAK Usage Guide" : "دليل استخدام دواك"}
      >
        <div className="guide-btn-icons-inner" aria-hidden="true">
          <Play size={18} fill="currentColor" className="guide-btn-play" />
          <ChevronsLeft size={18} className="guide-btn-chevrons" />
        </div>

        <span className="guide-icon-pulse-beacon" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * HowItWorksInlineSection — قسم دليل الاستخدام المدمج داخل الصفحة قبل قسم تقييم العملاء
 */
export function HowItWorksInlineSection({
  open = false,
  scrollTicket = 0,
  lang = "ar",
  onClose,
  onOpenChat,
  onStartShopping,
}) {
  const isEnglish = lang === "en";
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);
  const [videoErrors, setVideoErrors] = useState({});
  const [isSimPlaying, setIsSimPlaying] = useState(true);
  const [simProgress, setSimProgress] = useState(0);

  const sectionRef = useRef(null);
  const simIntervalRef = useRef(null);
  const videoElementRef = useRef(null);

  const currentChapter = VIDEO_CHAPTERS[activeChapterIndex];
  const isCurrentVideoMissing = !!videoErrors[currentChapter.videoSrc];

  // التمرير السلس نحو القسم المدمج عند فتحه أو عند الضغط على الأيقونة العائمة
  useEffect(() => {
    if (!open) return;
    setIsSimPlaying(true);
    setSimProgress(0);

    const frame = window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [open, scrollTicket]);

  const handleClose = useCallback(() => {
    if (videoElementRef.current) {
      videoElementRef.current.pause();
    }
    onClose?.();
  }, [onClose]);

  // إغلاق بمفتاح Escape عند فتح القسم المدمج
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, handleClose]);

  // مؤقت المحاكاة التفاعلية البديلة (عندما لا يتوفر ملف MP4 الحقيقي)
  useEffect(() => {
    if (open && isSimPlaying && isCurrentVideoMissing) {
      simIntervalRef.current = setInterval(() => {
        setSimProgress((prev) => {
          const next = prev + 1.25;
          if (next >= 100) return 0;
          return next;
        });
      }, 100);

      return () => {
        if (simIntervalRef.current) clearInterval(simIntervalRef.current);
      };
    }

    if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    return undefined;
  }, [open, isSimPlaying, isCurrentVideoMissing, activeChapterIndex]);

  if (!open) return null;

  const handleVideoError = (src) => {
    setVideoErrors((prev) => ({ ...prev, [src]: true }));
  };

  const handleSelectChapter = (index) => {
    setActiveChapterIndex(index);
    setSimProgress(0);
    setIsSimPlaying(true);
  };

  const handleRestart = () => {
    setSimProgress(0);
    setIsSimPlaying(true);
    if (videoElementRef.current) {
      videoElementRef.current.currentTime = 0;
      videoElementRef.current.play();
    }
  };

  const ChapterIcon = currentChapter.icon;

  const chaptersData = [
    {
      id: 0,
      title: isEnglish ? "Registration & Ordering" : "طريقة التسجيل وطلب منتج",
      desc: isEnglish ? "Quick mobile login, adding items to cart or reserving out-of-stock items for immediate notification." : "تسجيل الدخول السريع برقم الموبايل، وإضافة الأدوية للعربة أو حجز النواقص لتوفيرها وإبلاغك فور وصولها.",
      badge: isEnglish ? "Part 1 · Registration & Order" : "الجزء 1 · التسجيل والطلب",
    },
    {
      id: 1,
      title: isEnglish ? "Uploading Prescription" : "رفع روشتة طبية",
      desc: isEnglish ? "Photographing prescription paper and pharmacist review, plus scheduling monthly prescriptions." : "تصوير الروشتة الورقية ومراجعتها مع الصيدلي، وجدولة الروشتة الشهرية لتصلك أدويتك تلقائياً.",
      badge: isEnglish ? "Part 2 · Prescriptions" : "الجزء 2 · الروشتات",
    },
    {
      id: 2,
      title: isEnglish ? "Medical Insurance Order" : "الطلب بالتأمين الطبي",
      desc: isEnglish ? "Choosing insurance provider, uploading insurance card and prescription for discounts and co-pay." : "اختيار شركة التأمين أو النقابة، ورفع الكارنيه والروشتة للاستفادة من نسب التحمل والخصومات.",
      badge: isEnglish ? "Part 3 · Insurance" : "الجزء 3 · التأمين",
    },
    {
      id: 3,
      title: isEnglish ? "Medical Consultation" : "طريقة الاستشارة الطبية",
      desc: isEnglish ? "Direct chat with smart pharmacist to inquire about doses, alternatives, and previous orders." : "التحدث المباشر مع الصيدلي الذكي للاستفسار عن الجرعات والبدائل ومراجعة طلباتك السابقة.",
      badge: isEnglish ? "Part 4 · Consultation" : "الجزء 4 · الاستشارة",
    },
  ];

  const currentChapterInfo = chaptersData[activeChapterIndex];

  return (
    <section
      id="how-it-works-inline-section"
      ref={sectionRef}
      className="guide-inline-section"
      aria-labelledby="guide-inline-title"
    >
      <button
        type="button"
        className="guide-inline-close-btn"
        onClick={handleClose}
        title={isEnglish ? "Close guide" : "إغلاق الدليل"}
        aria-label={isEnglish ? "Close usage guide section" : "إغلاق قسم دليل الاستخدام"}
      >
        <X size={20} />
      </button>

      <header className="guide-inline-header">
        <span className="guide-modal-badge">
          <Sparkles size={14} />
          <span>{isEnglish ? "DAWAK Explanatory Videos" : "فيديوهات صيدلية دواك التوضيحية"}</span>
        </span>
        <h2 id="guide-inline-title">{isEnglish ? "DAWAK Platform Step-by-Step Guide" : "دليل استخدام منصة دواك خطوة بخطوة"}</h2>
        <p>{isEnglish ? "Choose a tutorial step to learn about all DAWAK services and fast ordering features." : "اختر الخطوة التوضيحية للتعرف على كافة خدمات دواك وميزات الطلب السريع."}</p>
      </header>

      <nav className="guide-chapters-bar" aria-label={isEnglish ? "Video chapters" : "فصول الفيديو التوضيحي"}>
        {VIDEO_CHAPTERS.map((chapter, idx) => {
          const Icon = chapter.icon;
          const isSelected = activeChapterIndex === idx;
          const chapInfo = chaptersData[idx];
          return (
            <button
              key={chapter.id}
              type="button"
              className={`guide-chapter-tab${isSelected ? " is-selected" : ""}`}
              onClick={() => handleSelectChapter(idx)}
            >
              <Icon size={15} className="guide-chapter-tab-icon" />
              <span>{chapInfo.title}</span>
            </button>
          );
        })}
      </nav>

      <div className="guide-video-player-wrap">
        {!isCurrentVideoMissing ? (
          <video
            ref={videoElementRef}
            key={currentChapter.videoSrc}
            src={currentChapter.videoSrc}
            controls
            autoPlay
            playsInline
            className="guide-video-element"
            onError={() => handleVideoError(currentChapter.videoSrc)}
          />
        ) : (
          <div className="guide-interactive-screen">
            <div className="guide-video-missing-notice">
              <div className="guide-missing-head">
                <FileVideo size={22} className="guide-missing-icon" />
                <div>
                  <strong>{isEnglish ? "Tutorial video file:" : "ملف الفيديو التوضيحي:"}</strong>{" "}
                  <code className="guide-missing-file-tag">
                    public/videos/{currentChapter.videoFile}
                  </code>
                </div>
              </div>
              <p className="guide-missing-text">
                {isEnglish
                  ? "Add the MP4 video file inside the folder to play it automatically here. Interactive simulation works as a fallback now:"
                  : "أضف ملف الفيديو بصيغة MP4 داخل المجلد ليتم تشغيله تلقائيًا هنا. المحاكاة التفاعلية تعمل كبديل الآن:"}
              </p>
            </div>

            <div className="guide-scene-content">
              <div className="guide-scene-icon-bubble">
                <ChapterIcon size={42} className="guide-scene-icon" />
              </div>
              <h3>{currentChapterInfo.title}</h3>
              <p>{currentChapterInfo.desc}</p>
            </div>

            <div className="guide-player-controls">
              <button
                type="button"
                className="guide-ctrl-btn"
                onClick={() => setIsSimPlaying((v) => !v)}
                aria-label={isSimPlaying ? (isEnglish ? "Pause" : "إيقاف مؤقت") : (isEnglish ? "Play" : "تشغيل")}
              >
                {isSimPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              </button>

              <button
                type="button"
                className="guide-ctrl-btn"
                onClick={handleRestart}
                aria-label={isEnglish ? "Restart" : "إعادة التشغيل"}
              >
                <RotateCcw size={15} />
              </button>

              <div className="guide-progress-bar-wrap">
                <div
                  className="guide-progress-bar-fill"
                  style={{ width: `${simProgress}%` }}
                />
              </div>

              <span className="guide-player-time">
                {Math.floor((simProgress / 100) * 45)}s / {currentChapter.duration}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="guide-active-chapter-line">
        <span className="guide-active-chapter-badge">{currentChapterInfo.badge}</span>
        <span className="guide-active-chapter-desc">{currentChapterInfo.desc}</span>
        <span className="guide-active-chapter-duration">{currentChapter.duration}</span>
      </div>

      <footer className="guide-inline-footer">
        <button
          type="button"
          className="guide-action-btn guide-action-btn--primary"
          onClick={() => {
            onStartShopping?.();
          }}
        >
          <span>{isEnglish ? "Start shopping & browse medicines" : "ابدأ التسوق وتصفح الأدوية"}</span>
          <ArrowLeft size={16} />
        </button>

        <button
          type="button"
          className="guide-action-btn guide-action-btn--secondary"
          onClick={() => {
            onOpenChat?.();
          }}
        >
          <MessageCircle size={16} />
          <span>{isEnglish ? "Consult Smart Pharmacist" : "استشر الصيدلي الذكي"}</span>
        </button>
      </footer>
    </section>
  );
}
