/** Ngư dân chibi cầm cần câu khóc đáng yêu (empty state) — SVG tự vẽ */
export default function CryingFisher({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 220" className={className} aria-hidden>
      {/* nước */}
      <ellipse cx="120" cy="200" rx="110" ry="16" fill="#b2ebf2" />
      <path d="M10 200 Q40 190 70 200 T130 200 T190 200 T240 200" stroke="#4fc3f7" strokeWidth="3" fill="none" />
      {/* cần câu + dây trống */}
      <path d="M150 128 L215 40" stroke="#6d4c41" strokeWidth="6" strokeLinecap="round" />
      <path d="M215 40 Q222 110 214 192" stroke="#90a4ae" strokeWidth="1.6" fill="none" strokeDasharray="4 3" />
      <path d="M210 192 q4 8 8 0" stroke="#90a4ae" strokeWidth="2" fill="none" />
      {/* thân */}
      <path d="M80 196 Q76 140 120 132 Q164 140 160 196 Z" fill="#29b6f6" />
      <path d="M108 134 L120 152 L132 134" fill="#fff" />
      {/* tay cầm cần */}
      <path d="M148 150 Q160 140 154 126" stroke="#ffe0bd" strokeWidth="12" fill="none" strokeLinecap="round" />
      {/* tay dụi mắt */}
      <path d="M86 156 Q78 130 96 108" stroke="#ffe0bd" strokeWidth="12" fill="none" strokeLinecap="round" />
      {/* đầu */}
      <circle cx="120" cy="94" r="44" fill="#ffe0bd" />
      <path d="M76 86 Q78 50 120 48 Q162 50 164 86 Q148 70 126 74 Q102 68 76 86 Z" fill="#3e2723" />
      {/* nón lá */}
      <path d="M58 64 L120 8 L182 64 Q120 78 58 64 Z" fill="#ffe082" stroke="#ffb300" strokeWidth="3" />
      <path d="M86 58 L120 8 M106 62 L120 8 M134 62 L120 8 M154 58 L120 8" stroke="#ffca28" strokeWidth="2" />
      {/* mắt khóc >_< */}
      <path d="M96 92 l12 6 l-12 6" stroke="#3e2723" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M144 92 l-12 6 l12 6" stroke="#3e2723" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* nước mắt */}
      <path d="M100 106 q-6 18 -2 30 q6 -4 6 -14 z" fill="#4fc3f7" opacity=".9">
        <animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="1.2s" repeatCount="indefinite" />
      </path>
      <path d="M140 106 q6 18 2 30 q-6 -4 -6 -14 z" fill="#4fc3f7" opacity=".9">
        <animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="1.2s" begin=".3s" repeatCount="indefinite" />
      </path>
      <ellipse cx="94" cy="114" rx="7" ry="4" fill="#ff8a80" opacity=".6" />
      <ellipse cx="146" cy="114" rx="7" ry="4" fill="#ff8a80" opacity=".6" />
      {/* miệng mếu */}
      <path d="M108 124 Q120 114 132 124" stroke="#6d4c41" strokeWidth="3" fill="#ff8a80" strokeLinecap="round" />
      {/* giọt nước bắn */}
      <circle cx="78" cy="96" r="4" fill="#80deea" />
      <circle cx="164" cy="98" r="3.5" fill="#80deea" />
    </svg>
  );
}
