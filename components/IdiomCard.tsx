

import Link from "next/link";

interface Idiom {
  id: string | number;
  word: string;
  pinyin: string;
  explanation: string;
}

interface IdiomCardProps {
  idiom: Idiom;
}

export default function IdiomCard({ idiom }: IdiomCardProps) {
  return (
    <Link
      href={`/idiom/${idiom.id}`}
      className="
        group block rounded-2xl border border-gray-200
        bg-white p-6 shadow-sm
        transition-all duration-300 ease-in-out
        hover:-translate-y-1.5
        hover:border-blue-300 hover:shadow-xl
        focus:outline-none focus:ring-2
        focus:ring-blue-500 focus:ring-offset-2
      "
    >
      {/* Chữ Hán */}
      <h2 className="mb-2 text-3xl font-bold tracking-wide text-gray-900 transition-colors duration-300 group-hover:text-blue-600">
        {idiom.word}
      </h2>

      {/* Pinyin */}
      <p className="mb-3 text-sm font-semibold tracking-wide text-blue-500">
        {idiom.pinyin}
      </p>

      {/* Giải thích: tối đa 2 dòng */}
      <p className="line-clamp-2 text-sm leading-relaxed text-gray-600">
        {idiom.explanation}
      </p>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
        <span className="text-xs font-medium text-gray-400">
          Thành ngữ tiếng Trung
        </span>

        <span className="flex items-center gap-1 text-sm font-semibold text-blue-500 transition-all duration-300 group-hover:gap-2">
          Xem chi tiết
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 12h14m-7-7 7 7-7 7"
            />
          </svg>
        </span>
      </div>
    </Link>
  );
}
