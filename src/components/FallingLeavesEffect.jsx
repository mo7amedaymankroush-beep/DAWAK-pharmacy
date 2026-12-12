import { useEffect, useState } from "react";
import "./FallingLeavesEffect.css";

const LEAF_PALETTES = [
  // أوراق خضراء (الوضع النهاري)
  { primary: "#10b981", secondary: "#34d399", vein: "#a7f3d0" },
  { primary: "#059669", secondary: "#10b981", vein: "#6ee7b7" },
  { primary: "#34d399", secondary: "#6ee7b7", vein: "#ecfdf5" },
  // أوراق ذهبية (الوضعان النهاري والليلي)
  { primary: "#f59e0b", secondary: "#fbbf24", vein: "#fef3c7" },
  { primary: "#d97706", secondary: "#f59e0b", vein: "#fef3c7" },
];

const LEAF_COUNT = 40;
const EFFECT_DURATION_MS = 3500; // التأثير ممتلئ للشاشة لمدة 3.5 ثانية
const FADE_OUT_MS = 700; // تلاشٍ سلس بعد المدة

function createLeavesBurst(burstId) {
  return Array.from({ length: LEAF_COUNT }, (_, idx) => {
    const palette = LEAF_PALETTES[idx % LEAF_PALETTES.length];
    // توزيع متساوٍ بعرض الشاشة بالكامل (من اليمين لليسار) مع إزاحة عشوائية طبيعية
    const lanePercent = ((idx + 0.5) / LEAF_COUNT) * 96 + 2;
    const jitter = (Math.random() - 0.5) * 3.5;
    const leftPercent = Math.min(98, Math.max(1.5, lanePercent + jitter));

    const delay = Number((Math.random() * 1.35).toFixed(2));
    const maxFall = Math.max(2.6, 4.9 - delay);
    const fallDuration = Number((Math.min(maxFall, 3.1 + Math.random() * 1.6)).toFixed(2));
    const swayDuration = Number((1.5 + Math.random() * 1.4).toFixed(2));

    const size = Math.round(16 + Math.random() * 26);
    const swayX = Math.round(14 + Math.random() * 30);
    const driftX = Math.round((Math.random() - 0.5) * 110);
    const rotStart = Math.round(-60 + Math.random() * 50);
    const rotEnd = Math.round(20 + Math.random() * 80);
    const opacity = Number((0.75 + Math.random() * 0.22).toFixed(2));
    const variant = idx % 2;

    return {
      id: `${burstId}-${idx}`,
      left: `${leftPercent.toFixed(2)}%`,
      size,
      delay,
      fallDuration,
      swayDuration,
      swayX,
      driftX,
      rotStart,
      rotEnd,
      opacity,
      variant,
      palette,
    };
  });
}

function LeafSvg({ size, variant, palette, uid }) {
  const gradId = `leaf-grad-${uid}`;
  if (variant === 0) {
    return (
      <svg
        className="falling-leaf-svg"
        viewBox="0 0 48 48"
        width={size}
        height={size}
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.secondary} />
            <stop offset="100%" stopColor={palette.primary} />
          </linearGradient>
        </defs>
        <path
          d="M24 44 C 24 38, 24 34, 24 30"
          stroke={palette.vein}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M24 36 C 10 34, 6 20, 14 8 C 28 10, 38 22, 24 36 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M23 34 C 20 26, 17 18, 15 11"
          stroke={palette.vein}
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M20 25 C 16 23, 13 21, 11 18"
          stroke={palette.vein}
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>
    );
  }

  return (
    <svg
      className="falling-leaf-svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="12" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.secondary} />
          <stop offset="100%" stopColor={palette.primary} />
        </linearGradient>
      </defs>
      <path d="M32 58 V 28" stroke={palette.vein} strokeWidth="2.1" strokeLinecap="round" />
      <path d="M32 45 C 24 46, 10 42, 7 24 C 22 24, 32 32, 32 45 Z" fill={`url(#${gradId})`} />
      <path d="M31 44 C 25 38, 17 31, 10 26" stroke={palette.vein} strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
      <path d="M32 34 C 40 35, 54 31, 57 13 C 42 13, 32 21, 32 34 Z" fill={palette.secondary} />
      <path d="M33 33 C 39 27, 47 20, 54 15" stroke={palette.vein} strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export default function FallingLeavesEffect({ burstKey = 0, isDark = false }) {
  const [leaves, setLeaves] = useState([]);
  const [fading, setFading] = useState(false);

  // يعمل في الوضعين النهاري والليلي (isDark يُحتفظ به للتوافق مع الاستدعاء الحالي)
  useEffect(() => {
    if (!burstKey) {
      setLeaves([]);
      setFading(false);
      return undefined;
    }

    setLeaves(createLeavesBurst(burstKey));
    setFading(false);

    const showTimer = window.setTimeout(() => {
      setFading(true); // بدء التلاشي السلس بعد 3.5 ثانية
    }, EFFECT_DURATION_MS);

    const clearTimer = window.setTimeout(() => {
      setLeaves([]);
      setFading(false);
    }, EFFECT_DURATION_MS + FADE_OUT_MS);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(clearTimer);
    };
  }, [burstKey]);

  if (leaves.length === 0) return null;

  return (
    <div
      key={burstKey}
      className={`falling-leaves-overlay${fading ? " is-fading" : ""}`}
      aria-hidden="true"
    >
      {leaves.map((leaf) => (
        <div
          key={leaf.id}
          className="falling-leaf-wrap"
          style={{
            left: leaf.left,
            "--fall-delay": `${leaf.delay}s`,
            "--fall-duration": `${leaf.fallDuration}s`,
            "--sway-duration": `${leaf.swayDuration}s`,
            "--sway-x": `${leaf.swayX}px`,
            "--drift-x": `${leaf.driftX}px`,
            "--rot-start": `${leaf.rotStart}deg`,
            "--rot-end": `${leaf.rotEnd}deg`,
            "--leaf-opacity": leaf.opacity,
          }}
        >
          <span className="falling-leaf-sway">
            <LeafSvg
              size={leaf.size}
              variant={leaf.variant}
              palette={leaf.palette}
              uid={leaf.id}
            />
          </span>
        </div>
      ))}
    </div>
  );
}
