
"use client";

interface IdiomCardProps {
  idiom: string;
  pinyin: string;
  meaning: string;
  onClick?: () => void;
}

export default function IdiomCard({
  idiom,
  pinyin,
  meaning,
  onClick,
}: IdiomCardProps) {
  return (
    <div
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className="group cursor-pointer rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl"
    >
      {/* Chinese idiom */}
      <h2 className="mb-2 text-3xl font-bold tracking-wide text-gray-900 transition-colors group-hover:text-blue-600">
        {idiom}
      </h2>

      {/* Pinyin */}
      <p className="mb-3 text-sm font-medium text-blue-500">
        {pinyin}
      </p>

      {/* Meaning */}
      <p className="text-sm leading-relaxed text-gray-600 line-clamp-2">
        {meaning}
      </p>

      {/* View more */}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs font-medium text-gray-400">
          Thành ngữ tiếng Trung
        </span>

        <span className="text-sm font-medium text-blue-500 transition-transform group-hover:translate-x-1">
          Xem chi tiết →
        </span>
      </div>
    </div>
  );
}
