"use client";

/* Cảnh biển anime: thuyền lớn + người câu cá + đàn cá bơi (SVG tự vẽ) */

export type FishPhase = "idle" | "casting" | "biting" | "caught";

const FISHES = [
  { y: 74, size: 64, dur: 18, delay: 0, body: "#ffca28", fin: "#ff7043", dir: "r" },
  { y: 84, size: 48, dur: 23, delay: 6, body: "#80deea", fin: "#0288d1", dir: "l" },
  { y: 66, size: 40, dur: 15, delay: 3, body: "#f48fb1", fin: "#ad1457", dir: "r" },
  { y: 90, size: 72, dur: 27, delay: 10, body: "#aed581", fin: "#558b2f", dir: "l" },
  { y: 78, size: 36, dur: 13, delay: 8, body: "#ffab91", fin: "#e64a19", dir: "r" },
];

function MiniFish({ body, fin }: { body: string; fin: string }) {
  return (
    <svg viewBox="0 0 80 50" className="h-full w-full">
      <path d="M58 25 L78 10 L74 25 L78 40 Z" fill={fin} />
      <ellipse cx="34" cy="25" rx="28" ry="17" fill={body} />
      <path d="M30 9 Q40 0 48 10 Z" fill={fin} />
      <circle cx="16" cy="21" r="4.5" fill="#fff" />
      <circle cx="15" cy="21" r="2.6" fill="#263238" />
      <path d="M7 28 Q10 30 13 28" stroke="#263238" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export default function FishingScene({ phase }: { phase: FishPhase }) {
  // Đầu cần câu ở (835, 150). Phao nổi ở mặt nước (960, 405)
  const lineDown = phase !== "idle";
  const bobberY = phase === "idle" ? 200 : 405;
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Bầu trời */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-400 via-sky-200 to-sea-100" />
      <div className="absolute right-[8%] top-[8%]">
        <div className="animate-sun absolute -inset-10 rounded-full bg-yellow-200/70 blur-2xl" />
        <div className="relative h-20 w-20 rounded-full bg-gradient-to-br from-yellow-100 to-amber-400 shadow-[0_0_50px_14px_rgba(253,224,71,.6)]" />
      </div>
      <svg className="animate-cloud absolute left-0 top-[6%] h-32 w-[110%]" viewBox="0 0 1400 160" preserveAspectRatio="none" aria-hidden>
        {[[120, 70, 1], [480, 40, 0.8], [860, 80, 1.2], [1220, 50, 0.9]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity=".92">
            <ellipse cx="0" cy="20" rx="70" ry="26" />
            <ellipse cx="-38" cy="8" rx="36" ry="30" />
            <ellipse cx="22" cy="0" rx="44" ry="40" />
            <ellipse cx="60" cy="14" rx="30" ry="24" />
          </g>
        ))}
      </svg>
      {/* chim hải âu */}
      <svg className="animate-float absolute left-[20%] top-[22%] h-8 w-24" viewBox="0 0 120 40" aria-hidden>
        <path d="M5 20 Q20 5 35 20 Q50 5 65 20" stroke="#37474f" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M75 30 Q85 20 95 30 Q105 20 115 30" stroke="#37474f" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>

      {/* Biển */}
      <div className="absolute inset-x-0 bottom-0 top-[68%] bg-gradient-to-b from-sea-400 via-sea-600 to-sea-900">
        <div className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-white/25 to-transparent" />
        {/* tia nắng dưới nước */}
        {[15, 35, 60, 80].map((l, i) => (
          <div key={i} className="absolute top-0 h-full w-16 -skew-x-12 bg-gradient-to-b from-white/15 to-transparent" style={{ left: `${l}%` }} />
        ))}
        {/* cát + rong biển */}
        <svg className="absolute bottom-0 h-24 w-full" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden>
          <path d="M0 70 Q150 50 300 70 T600 65 T900 72 T1200 62 V100 H0 Z" fill="#ffe0b2" opacity=".9" />
          {[80, 260, 520, 760, 1040].map((x, i) => (
            <path key={i} d={`M${x} 75 C${x - 15} 50 ${x + 15} 35 ${x} 5`} stroke="#43a047" strokeWidth="8" fill="none" strokeLinecap="round" className="animate-bob" style={{ transformOrigin: `${x}px 75px`, animationDelay: `${i * 0.4}s` }} />
          ))}
          {[[180, 78], [640, 80], [980, 76]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path d="M0 -14 L4 -4 L14 -4 L6 2 L9 12 L0 6 L-9 12 L-6 2 L-14 -4 L-4 -4 Z" fill="#ff7043" />
            </g>
          ))}
        </svg>
        {/* đàn cá */}
        {FISHES.map((f, i) => (
          <div
            key={i}
            className="absolute left-0"
            style={{
              top: `${(f.y - 60) * 1.6}%`,
              width: f.size,
              height: f.size * 0.62,
              animation: `${f.dir === "r" ? "swim-r" : "swim-l"} ${f.dur}s linear ${f.delay}s infinite`,
              transform: "translateX(-20vw)",
            }}
          >
            <div className="animate-float h-full w-full">
              <MiniFish body={f.body} fin={f.fin} />
            </div>
          </div>
        ))}
        {/* bong bóng */}
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="animate-bubble absolute bottom-0 rounded-full border border-white/60 bg-white/25" style={{ left: `${(i * 83) % 100}%`, width: 6 + (i % 4) * 4, height: 6 + (i % 4) * 4, animationDuration: `${7 + (i % 5)}s`, animationDelay: `${i * 0.7}s` }} />
        ))}
      </div>

      {/* Thuyền + người câu cá (cùng hệ tọa độ 1200x700, mặt nước y≈392) */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <g transform="translate(0 80)">
        <g className="animate-bob" style={{ transformOrigin: "560px 460px", transformBox: "view-box" }}>
          {/* buồm */}
          <path d="M520 110 L520 330" stroke="#6d4c41" strokeWidth="9" />
          <path d="M528 118 Q640 200 610 318 L528 318 Z" fill="#fff8e1" stroke="#ffcc80" strokeWidth="3" />
          <path d="M512 130 Q430 220 452 318 L512 318 Z" fill="#ffe0b2" stroke="#ffb74d" strokeWidth="3" />
          <text x="566" y="250" fontSize="34" fill="#ff7043" fontWeight="900" style={{ fontFamily: "var(--font-han)" }}>成</text>
          <text x="470" y="270" fontSize="28" fill="#0288d1" fontWeight="900" style={{ fontFamily: "var(--font-han)" }}>语</text>
          <path d="M520 106 L560 116 L520 126 Z" fill="#ff7043" />
          {/* thân thuyền */}
          <path d="M330 330 L800 330 Q780 400 700 420 L420 420 Q350 400 330 330 Z" fill="#8d6e63" />
          <path d="M330 330 L800 330 L792 350 L338 350 Z" fill="#a1887f" />
          <path d="M360 372 L770 372" stroke="#6d4c41" strokeWidth="4" />
          <path d="M390 398 L740 398" stroke="#6d4c41" strokeWidth="3" opacity=".6" />
          <circle cx="430" cy="362" r="9" fill="#e1f5fe" stroke="#5d4037" strokeWidth="3" />
          <circle cx="470" cy="362" r="9" fill="#e1f5fe" stroke="#5d4037" strokeWidth="3" />
          {/* phao cứu sinh */}
          <circle cx="720" cy="362" r="16" fill="none" stroke="#ff7043" strokeWidth="9" />
          <circle cx="720" cy="362" r="16" fill="none" stroke="#fff" strokeWidth="9" strokeDasharray="8 12" />

          {/* người câu cá anime */}
          <g transform="translate(680 230)">
            {/* thân */}
            <path d="M-26 100 Q-30 50 0 44 Q30 50 26 100 Z" fill="#29b6f6" />
            <path d="M-8 46 L0 64 L8 46" fill="#fff" />
            {/* tay cầm cần */}
            <path d="M18 62 Q44 70 58 54" stroke="#ffe0bd" strokeWidth="11" fill="none" strokeLinecap="round" />
            <path d="M-18 62 Q10 84 50 60" stroke="#ffd5b0" strokeWidth="11" fill="none" strokeLinecap="round" />
            {/* đầu */}
            <circle cx="0" cy="18" r="28" fill="#ffe0bd" />
            <path d="M-28 12 Q-26 -14 0 -14 Q28 -14 28 12 Q18 0 4 4 Q-10 -2 -28 12 Z" fill="#3e2723" />
            <ellipse cx="-10" cy="22" rx="4" ry="5.5" fill="#263238" />
            <ellipse cx="12" cy="22" rx="4" ry="5.5" fill="#263238" />
            <circle cx="-8.6" cy="20" r="1.6" fill="#fff" />
            <circle cx="13.4" cy="20" r="1.6" fill="#fff" />
            <ellipse cx="-18" cy="31" rx="5" ry="3" fill="#ff8a80" opacity=".55" />
            <ellipse cx="20" cy="31" rx="5" ry="3" fill="#ff8a80" opacity=".55" />
            <path d="M-4 34 Q1 39 6 34" stroke="#6d4c41" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {/* nón lá */}
            <path d="M-50 2 L0 -40 L50 2 Q0 12 -50 2 Z" fill="#ffe082" stroke="#ffb300" strokeWidth="3" />
            <path d="M-30 -6 L0 -40 M-12 -3 L0 -40 M12 -3 L0 -40 M30 -6 L0 -40" stroke="#ffca28" strokeWidth="2" />
          </g>
          {/* cần câu */}
          <path d="M732 290 L835 150" stroke="#5d4037" strokeWidth="7" strokeLinecap="round" />
          <circle cx="742" cy="278" r="7" fill="#90a4ae" stroke="#455a64" strokeWidth="2" />
        </g>
        {/* dây câu + phao */}
        <path
          d={`M835 150 Q${lineDown ? 930 : 850} ${lineDown ? 220 : 170} 960 ${bobberY}`}
          stroke="#eceff1"
          strokeWidth="2"
          fill="none"
          style={{ transition: "d 0.9s cubic-bezier(.3,1.4,.5,1)" }}
        />
        <g
          style={{ transform: `translateY(${bobberY - 405}px)`, transition: "transform 0.9s cubic-bezier(.3,1.4,.5,1)" }}
          className={phase === "biting" ? "animate-shake" : ""}
        >
          <g className={phase === "biting" ? "animate-bob" : ""} style={{ transformOrigin: "960px 485px", transformBox: "view-box" }}>
            <circle cx="960" cy="400" r="11" fill="#ff5252" />
            <path d="M949 400 A11 11 0 0 0 971 400 Z" fill="#fff" />
            {phase === "biting" && (
              <>
                <circle cx="960" cy="410" r="26" fill="none" stroke="#fff" strokeWidth="2" opacity=".6">
                  <animate attributeName="r" from="12" to="44" dur="1s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from=".8" to="0" dur="1s" repeatCount="indefinite" />
                </circle>
              </>
            )}
          </g>
        </g>
        {/* sóng phía trước thuyền */}
        <path d="M0 396 Q60 380 120 396 T240 396 T360 396 T480 396 T600 396 T720 396 T840 396 T960 396 T1080 396 T1200 396 V430 H0 Z" fill="#4fc3f7" opacity=".75" />
        </g>
      </svg>
    </div>
  );
}
