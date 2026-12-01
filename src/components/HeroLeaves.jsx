// أوراق شجر ثابتة (بدون حركة) في خلفية الهيرو — تمتد حتى شريط البحث فقط (420px)
// الألوان مطابقة للوجو DAWAK: #10B981 و #34D399 والعرق الأوسط #0D6E6E

const LEAF_GREEN = "#10B981";
const LEAF_MINT = "#34D399";
const LEAF_VEIN = "#0D6E6E";

// توزيع متوازن: 10 أوراق على الجانبين والأطراف، بأحجام 36→54px وزوايا مختلفة
const HERO_LEAVES = [
  { left: "4%", top: 28, size: 48, rotate: -25, primary: LEAF_GREEN, secondary: LEAF_MINT },
  { left: "15%", top: 150, size: 40, rotate: 20, primary: LEAF_MINT, secondary: LEAF_GREEN },
  { left: "7%", top: 290, size: 54, rotate: -60, primary: LEAF_GREEN, secondary: LEAF_MINT },
  { left: "25%", top: 42, size: 36, rotate: 45, primary: LEAF_MINT, secondary: LEAF_GREEN },
  { left: "39%", top: 330, size: 42, rotate: 15, primary: LEAF_GREEN, secondary: LEAF_MINT },
  { left: "58%", top: 350, size: 38, rotate: -35, primary: LEAF_MINT, secondary: LEAF_GREEN },
  { left: "72%", top: 48, size: 50, rotate: 30, primary: LEAF_GREEN, secondary: LEAF_MINT },
  { left: "86%", top: 140, size: 44, rotate: -15, primary: LEAF_MINT, secondary: LEAF_GREEN },
  { left: "92%", top: 296, size: 52, rotate: 60, primary: LEAF_GREEN, secondary: LEAF_MINT },
  { left: "80%", top: 232, size: 36, rotate: -50, primary: LEAF_MINT, secondary: LEAF_GREEN },
];

const HERO_LEAVES_STYLE = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  height: "420px",
  overflow: "hidden",
  zIndex: 0,
  pointerEvents: "none",
};

// ورقة مزدوجة: ساق + ورقتان متقابلتان بعرق أوسط لكل منهما
function Leaf({ left, top, size, rotate, primary, secondary }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={{
        position: "absolute",
        left,
        top: `${top}px`,
        opacity: 0.22,
        transform: `rotate(${rotate}deg)`,
        transformOrigin: "50% 50%",
      }}
    >
      {/* الساق */}
      <path d="M32 60 V 30" stroke={LEAF_VEIN} strokeWidth="2.2" strokeLinecap="round" />
      {/* الورقة اليسرى */}
      <path d="M32 46 C 26 47, 10 43, 6 24 C 22 24, 32 32, 32 46 Z" fill={primary} />
      <path d="M31 45 C 25 39, 16 32, 9 26" stroke={LEAF_VEIN} strokeWidth="1.6" strokeLinecap="round" />
      {/* الورقة اليمنى */}
      <path d="M32 36 C 38 37, 54 33, 58 14 C 42 14, 32 22, 32 36 Z" fill={secondary} />
      <path d="M33 35 C 39 29, 48 22, 55 16" stroke={LEAF_VEIN} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function HeroLeaves() {
  return (
    <div className="hero-leaves" style={HERO_LEAVES_STYLE} aria-hidden="true">
      {HERO_LEAVES.map((leaf, index) => (
        <Leaf key={index} {...leaf} />
      ))}
    </div>
  );
}
