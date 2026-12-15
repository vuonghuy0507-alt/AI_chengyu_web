/* Bộ minh họa SVG phong cách anime đại dương (tự vẽ, không dùng ảnh ngoài) */

export function Bubbles({ count = 14, className = "" }: { count?: number; className?: string }) {
  const items = Array.from({ length: count }, (_, i) => {
    const seed = (i * 37) % 100;
    return {
      left: `${(i * 97) % 100}%`,
      size: 6 + ((i * 13) % 16),
      duration: 9 + ((i * 7) % 9),
      delay: (seed / 10) % 8,
    };
  });
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {items.map((b, i) => (
        <span
          key={i}
          className="animate-bubble absolute -bottom-6 rounded-full border border-white/70 bg-white/30"
          style={{
            left: b.left,
            width: b.size,
            height: b.size,
            animationDuration: `${b.duration}s`,
            animationDelay: `${b.delay}s`,
            boxShadow: "inset -2px -2px 4px rgba(255,255,255,.6), inset 2px 2px 3px rgba(2,136,209,.15)",
          }}
        />
      ))}
    </div>
  );
}

const WAVE = "M0 30 Q90 0 180 30 T360 30 T540 30 T720 30 T900 30 T1080 30 T1260 30 T1440 30 V60 H0 Z";
export function WaveStrip({ className = "", fill = "#ffffff", duration = 16, height = 24, flip = false }: { className?: string; fill?: string; duration?: number; height?: number; flip?: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 overflow-hidden ${className}`} style={{ height, transform: flip ? "scaleY(-1)" : undefined }}>
      <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="animate-wave absolute left-0 top-0 h-full w-[200%]" style={{ animationDuration: `${duration}s` }}>
        <path d={WAVE} fill={fill} />
        <path d={WAVE} fill={fill} transform="translate(1440 0)" />
      </svg>
    </div>
  );
}

export function Dolphin({ className = "", color = "#29b6f6" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden>
      <path d="M8 50 C20 20 60 8 92 22 C100 25 106 30 110 36 C104 36 99 38 96 41 C100 47 98 56 90 60 C70 70 40 68 22 60 L8 72 L12 56 Z" fill={color} />
      <path d="M58 16 L70 2 L74 20 Z" fill={color} />
      <path d="M22 58 C40 66 70 66 88 58 C78 64 46 70 22 58 Z" fill="#e1f5fe" />
      <path d="M48 52 C50 60 58 62 62 60 C56 58 52 54 50 50 Z" fill="#0288d1" opacity=".5" />
      <circle cx="86" cy="34" r="4" fill="#0b3d66" />
      <circle cx="87.5" cy="32.5" r="1.4" fill="#fff" />
      <path d="M96 42 C99 44 103 44 106 42" stroke="#0b3d66" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="80" cy="42" rx="4" ry="2.5" fill="#ff8a80" opacity=".6" />
    </svg>
  );
}

export function Starfish({ className = "", color = "#ff7043" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path
        d="M50 6 C55 6 58 30 62 36 C68 40 94 38 95 44 C96 50 74 60 70 66 C70 74 80 94 75 97 C70 100 54 82 50 80 C46 82 30 100 25 97 C20 94 30 74 30 66 C26 60 4 50 5 44 C6 38 32 40 38 36 C42 30 45 6 50 6 Z"
        fill={color}
        stroke="#e64a19"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="48" r="3.4" fill="#3e2723" />
      <circle cx="58" cy="48" r="3.4" fill="#3e2723" />
      <circle cx="43" cy="47" r="1.1" fill="#fff" />
      <circle cx="59" cy="47" r="1.1" fill="#fff" />
      <path d="M45 58 Q50 62 55 58" stroke="#3e2723" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {[[50, 22], [78, 46], [66, 82], [34, 82], [22, 46]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2" fill="#ffccbc" />
      ))}
    </svg>
  );
}

export function Shell({ className = "", color = "#ffab91" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 90" className={className} aria-hidden>
      <path d="M50 84 C20 84 4 60 8 38 C14 14 36 4 50 4 C64 4 86 14 92 38 C96 60 80 84 50 84 Z" fill={color} stroke="#ff7043" strokeWidth="3" />
      {[-36, -18, 0, 18, 36].map((dx, i) => (
        <path key={i} d={`M50 82 Q${50 + dx * 0.6} 40 ${50 + dx} 8`} stroke="#ff7043" strokeWidth="2.5" fill="none" opacity=".7" />
      ))}
      <rect x="38" y="78" width="24" height="10" rx="5" fill="#ff8a65" />
    </svg>
  );
}

/** Linh vật bạch tuộc AI */
export function OctoMascot({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <radialGradient id="octo" cx="40%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ce93d8" />
          <stop offset="100%" stopColor="#8e24aa" />
        </radialGradient>
      </defs>
      {[18, 30, 42, 58, 70, 82].map((x, i) => (
        <path key={i} d={`M${x} 62 C${x - 6} 78 ${x + 6} 86 ${x - 2} 96`} stroke="#8e24aa" strokeWidth="9" fill="none" strokeLinecap="round" />
      ))}
      <ellipse cx="50" cy="44" rx="36" ry="32" fill="url(#octo)" />
      <ellipse cx="38" cy="28" rx="10" ry="6" fill="#fff" opacity=".35" />
      <ellipse cx="38" cy="46" rx="6" ry="7" fill="#fff" />
      <ellipse cx="62" cy="46" rx="6" ry="7" fill="#fff" />
      <circle cx="39" cy="47" r="3.5" fill="#1a237e" />
      <circle cx="63" cy="47" r="3.5" fill="#1a237e" />
      <circle cx="40" cy="45.5" r="1.2" fill="#fff" />
      <circle cx="64" cy="45.5" r="1.2" fill="#fff" />
      <ellipse cx="30" cy="57" rx="5" ry="3" fill="#f48fb1" opacity=".7" />
      <ellipse cx="70" cy="57" rx="5" ry="3" fill="#f48fb1" opacity=".7" />
      <path d="M44 58 Q50 64 56 58" stroke="#4a148c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <text x="50" y="22" textAnchor="middle" fontSize="12" fill="#fff" fontWeight="700">AI</text>
    </svg>
  );
}

export function Fish({ className = "", body = "#ffca28", fin = "#ff7043" }: { className?: string; body?: string; fin?: string }) {
  return (
    <svg viewBox="0 0 80 50" className={className} aria-hidden>
      <path d="M58 25 L78 10 L74 25 L78 40 Z" fill={fin} />
      <ellipse cx="34" cy="25" rx="28" ry="17" fill={body} />
      <path d="M30 9 Q40 0 48 10 Z" fill={fin} />
      <path d="M28 25 Q34 32 40 25" stroke={fin} strokeWidth="2" fill="none" opacity=".6" />
      <circle cx="16" cy="21" r="4.5" fill="#fff" />
      <circle cx="15" cy="21" r="2.6" fill="#263238" />
      <circle cx="14.2" cy="20" r="0.9" fill="#fff" />
      <path d="M7 28 Q10 30 13 28" stroke="#263238" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-white to-sea-100 shadow-md ring-2 ring-white/80">
        <Dolphin className="h-9 w-9 animate-float" />
      </div>
      <div className="hidden leading-tight sm:block">
        <div className="font-han text-xl font-black tracking-widest text-white drop-shadow">成语之洋</div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-white/85">Chengyu Ocean</div>
      </div>
    </div>
  );
}
