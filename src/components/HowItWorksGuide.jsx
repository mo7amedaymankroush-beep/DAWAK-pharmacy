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

/**
 * HowItWorksGuide — دليل صيدلية دواك التفاعلي
 * 1. زر مربع ناعم الحواف (54x54px) بأيقونات تشغيل وسهمين مزدوجين (Play + ChevronsLeft)
 * 2. أثر ضوئي حركي (Motion Trail) وهالة متوهجة عند الصعود إلى المنتصف والنزول
 * 3. نافذة منبثقة بخلفية خضراء فاتحة ناعمة (#ECFDF5 -> #D1FAE5) مع 4 فيديوهات MP4 حقيقية
 *    مع رسالة أنيقة ومحاكاة تفاعلية في حال عدم وجود ملف الفيديو.
 */
export default function HowItWorksGuide({
  targetId = "easy-shopping-section",
  targetSelector = ".categories-section",
  isChatOpen = false,
  onOpenChat,
  onStartShopping,
}) {
  const [stage, setStage] = useState("hidden"); // "hidden" | "center" | "docked"
  const [motionState, setMotionState] = useState("idle"); // "idle" | "rising" | "descending"
  const [isModalOpen, setIsModalOpen] = useState(false);

  // قائمة الفصول الأربعة والفيديوهات التوضيحية الحقيقية
  const videoChapters = [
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

  const [activeChapterIndex, setActiveChapterIndex] = useState(0);
  const [videoErrors, setVideoErrors] = useState({});

  // حالة مشغل المحاكاة التفاعلية (يعمل كبديل تلقائي عند غياب ملف الفيديو)
  const [isSimPlaying, setIsSimPlaying] = useState(true);
  const [simProgress, setSimProgress] = useState(0);

  const hasTriggeredRef = useRef(false);
  const centerTimerRef = useRef(null);
  const motionTimerRef = useRef(null);
  const simIntervalRef = useRef(null);
  const videoElementRef = useRef(null);

  const currentChapter = videoChapters[activeChapterIndex];
  const isCurrentVideoMissing = !!videoErrors[currentChapter.videoSrc];

  // 1. مراقبة قسم «تسوّق بسهولة» عبر IntersectionObserver
  useEffect(() => {
    if (hasTriggeredRef.current) return;

    let observer = null;
    let pollInterval = null;

    const attachObserver = () => {
      const targetElement =
        (targetId ? document.getElementById(targetId) : null) ||
        (targetSelector ? document.querySelector(targetSelector) : null);

      if (!targetElement) return false;

      observer = new IntersectionObserver(
        (entries) => {
          const [entry] = entries;
          if (entry && entry.isIntersecting && !hasTriggeredRef.current) {
            hasTriggeredRef.current = true;

            // انطلاق الزر لأعلى مع أثر حركي مضيء
            setMotionState("rising");
            setStage("center");

            if (motionTimerRef.current) clearTimeout(motionTimerRef.current);
            motionTimerRef.current = setTimeout(() => {
              setMotionState("idle");
            }, 800);

            if (observer) {
              observer.disconnect();
            }
          }
        },
        {
          threshold: 0.2, // ظهور 20% من قسم تسوق بسهولة
        }
      );

      observer.observe(targetElement);
      return true;
    };

    if (!attachObserver()) {
      pollInterval = setInterval(() => {
        if (attachObserver()) {
          clearInterval(pollInterval);
        }
      }, 350);
    }

    return () => {
      if (observer) observer.disconnect();
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [targetId, targetSelector]);

  // 2. مؤقت البقاء في منتصف الشاشة لمدة 3.5 ثوانٍ ثم النزول
  useEffect(() => {
    if (stage === "center") {
      centerTimerRef.current = setTimeout(() => {
        transitionToDocked();
      }, 3500);

      return () => {
        if (centerTimerRef.current) {
          clearTimeout(centerTimerRef.current);
        }
      };
    }
  }, [stage]);

  // الانتقال للأسفل فوق المساعد الذكي مع تفعيل الأثر الحركي (Motion Trail)
  const transitionToDocked = useCallback(() => {
    if (centerTimerRef.current) clearTimeout(centerTimerRef.current);
    setMotionState("descending");
    setStage("docked");

    if (motionTimerRef.current) clearTimeout(motionTimerRef.current);
    motionTimerRef.current = setTimeout(() => {
      setMotionState("idle");
    }, 800);
  }, []);

  // انسحاب فوري عند الضغط خارج الزر في المنتصف
  const handleDismissCenter = useCallback((e) => {
    e?.stopPropagation?.();
    transitionToDocked();
  }, [transitionToDocked]);

  // فتح نافذة الفيديو التوضيحي
  const handleOpenGuide = useCallback(() => {
    if (stage === "center") {
      transitionToDocked();
    }
    setIsModalOpen(true);
    setIsSimPlaying(true);
    setSimProgress(0);
  }, [stage, transitionToDocked]);

  // إغلاق النافذة
  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    if (videoElementRef.current) {
      videoElementRef.current.pause();
    }
  }, []);

  // إغلاق بمفتاح Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isModalOpen) {
        handleCloseModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, handleCloseModal]);

  // قفل السكرول عند فتح النافذة
  useEffect(() => {
    if (isModalOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isModalOpen]);

  // مؤقت المحاكاة التفاعلية البديلة (عندما لا يتوفر ملف MP4 الحقيقي)
  useEffect(() => {
    if (isModalOpen && isSimPlaying && isCurrentVideoMissing) {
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
    } else {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    }
  }, [isModalOpen, isSimPlaying, isCurrentVideoMissing, activeChapterIndex]);

  // معالجة خطأ تحميل ملف الفيديو
  const handleVideoError = (src) => {
    setVideoErrors((prev) => ({ ...prev, [src]: true }));
  };

  // اختيار فصل فيديو آخر
  const handleSelectChapter = (index) => {
    setActiveChapterIndex(index);
    setSimProgress(0);
    setIsSimPlaying(true);
  };

  // إعادة تشغيل الفيديو أو المحاكاة
  const handleRestart = () => {
    setSimProgress(0);
    setIsSimPlaying(true);
    if (videoElementRef.current) {
      videoElementRef.current.currentTime = 0;
      videoElementRef.current.play();
    }
  };

  const ChapterIcon = currentChapter.icon;

  return (
    <>
      {/* 1. طبقة التعتيم الخفيفة أثناء تواجد الزر بالمنتصف (backdrop-filter: blur(3px)) */}
      {stage === "center" && (
        <div
          className="guide-backdrop-overlay"
          onClick={handleDismissCenter}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") handleDismissCenter(e);
          }}
          aria-label="إغلاق التعتيم والانسحاب لأسفل الشاشة"
        />
      )}

      {/* 2. زر الدليل — مربع ناعم الحواف (54x54px) بأيقونات فقط مع أثر ضوئي حركي */}
      <div
        className={`how-it-works-guide-anchor ${
          stage === "hidden"
            ? "is-hidden"
            : stage === "center"
            ? "is-center"
            : "is-docked"
        }${isChatOpen ? " is-chat-open" : ""}`}
      >
        {/* الأثر البصري الحركي (Motion Trail & Glow) أثناء الصعود أو النزول */}
        <div
          className={`guide-motion-trail motion-${motionState}`}
          aria-hidden="true"
        >
          <span className="guide-trail-stream guide-trail-stream--1" />
          <span className="guide-trail-stream guide-trail-stream--2" />
          <span className="guide-trail-stream guide-trail-stream--3" />
          <span className="guide-trail-glow-aura" />
        </div>

        <button
          type="button"
          className={`how-it-works-guide-btn motion-${motionState}`}
          onClick={handleOpenGuide}
          title="دليل استخدام دواك"
          aria-label="دليل استخدام دواك"
        >
          {/* أيقونة التشغيل وأيقونة السهمين المزدوجين للدلالة على الدليل السريع */}
          <div className="guide-btn-icons-inner" aria-hidden="true">
            <Play size={18} fill="currentColor" className="guide-btn-play" />
            <ChevronsLeft size={18} className="guide-btn-chevrons" />
          </div>

          {/* هالة النبضة الضوئية الهادئة */}
          <span className="guide-icon-pulse-beacon" aria-hidden="true" />
        </button>
      </div>

      {/* 3. نافذة الفيديو التوضيحي المنبثقة (Modal) بخلفية خضراء فاتحة ناعمة */}
      {isModalOpen && (
        <div
          className="guide-modal-overlay"
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
        >
          <div
            className="guide-modal-container"
            onClick={(e) => e.stopPropagation()}
          >
            {/* زر إغلاق واضح */}
            <button
              type="button"
              className="guide-modal-close-btn"
              onClick={handleCloseModal}
              title="إغلاق النافذة"
              aria-label="إغلاق نافذة الفيديو التوضيحي"
            >
              <X size={20} />
            </button>

            {/* ترويسة النافذة */}
            <header className="guide-modal-header">
              <span className="guide-modal-badge">
                <Sparkles size={14} />
                <span>فيديوهات صيدلية دواك التوضيحية</span>
              </span>
              <h3 id="guide-modal-title">دليل استخدام منصة دواك خطوة بخطوة</h3>
              <p>اختر الفيديو التوضيحي للتعرف على كافة خدمات دواك وميزات الطلب السريع.</p>
            </header>

            {/* شريط اختيار فصول الفيديو الأربعة */}
            <nav className="guide-chapters-bar" aria-label="فصول الفيديو التوضيحي">
              {videoChapters.map((chapter, idx) => {
                const Icon = chapter.icon;
                const isSelected = activeChapterIndex === idx;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    className={`guide-chapter-tab${isSelected ? " is-selected" : ""}`}
                    onClick={() => handleSelectChapter(idx)}
                  >
                    <Icon size={15} className="guide-chapter-tab-icon" />
                    <span>{chapter.title}</span>
                  </button>
                );
              })}
            </nav>

            {/* إطار عرض الفيديو بالخلفية الخضراء الفاتحة */}
            <div className="guide-video-player-wrap">
              {/* مشغل الفيديو الحقيقي (MP4) */}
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
                /* في حال عدم توفر ملف الفيديو: رسالة أنيقة + المحاكاة التفاعلية تعمل كبديل تلقائي */
                <div className="guide-interactive-screen">
                  {/* رسالة توضيحية لملف الفيديو المطلوب إضافته في مجلد public/videos/ */}
                  <div className="guide-video-missing-notice">
                    <div className="guide-missing-head">
                      <FileVideo size={22} className="guide-missing-icon" />
                      <div>
                        <strong>ملف الفيديو التوضيحي:</strong>{" "}
                        <code className="guide-missing-file-tag">
                          public/videos/{currentChapter.videoFile}
                        </code>
                      </div>
                    </div>
                    <p className="guide-missing-text">
                      أضف ملف الفيديو بصيغة MP4 داخل المجلد ليتم تشغيله تلقائيًا هنا. المحاكاة التفاعلية تعمل كبديل الآن:
                    </p>
                  </div>

                  {/* المشهد المرئي التفاعلي للفصل النشط */}
                  <div className="guide-scene-content">
                    <div className="guide-scene-icon-bubble">
                      <ChapterIcon size={42} className="guide-scene-icon" />
                    </div>
                    <h4>{currentChapter.title}</h4>
                    <p>{currentChapter.desc}</p>
                  </div>

                  {/* شريط التحكم بالمحاكاة التفاعلية */}
                  <div className="guide-player-controls">
                    <button
                      type="button"
                      className="guide-ctrl-btn"
                      onClick={() => setIsSimPlaying((v) => !v)}
                      aria-label={isSimPlaying ? "إيقاف مؤقت" : "تشغيل"}
                    >
                      {isSimPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
                    </button>

                    <button
                      type="button"
                      className="guide-ctrl-btn"
                      onClick={handleRestart}
                      aria-label="إعادة التشغيل"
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

            {/* وصف الفصل النشط والمدة */}
            <div className="guide-active-chapter-line">
              <span className="guide-active-chapter-badge">{currentChapter.badge}</span>
              <span className="guide-active-chapter-desc">{currentChapter.desc}</span>
              <span className="guide-active-chapter-duration">{currentChapter.duration}</span>
            </div>

            {/* أزرار الإجراءات في الفوتر */}
            <footer className="guide-modal-footer">
              <button
                type="button"
                className="guide-action-btn guide-action-btn--primary"
                onClick={() => {
                  handleCloseModal();
                  onStartShopping?.();
                }}
              >
                <span>ابدأ التسوق وتصفح الأدوية</span>
                <ArrowLeft size={16} />
              </button>

              <button
                type="button"
                className="guide-action-btn guide-action-btn--secondary"
                onClick={() => {
                  handleCloseModal();
                  onOpenChat?.();
                }}
              >
                <MessageCircle size={16} />
                <span>استشر الصيدلي الذكي</span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
