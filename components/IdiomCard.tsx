

import Link from "next/link";

interface IdiomProps {
  idiom: {
    id: string;
    word: string;
    pinyin: string;
    explanation: string; // Hoặc meaning_vi tùy vào tên cột B đặt
    hsk_level?: string | number;
  };
}

export default function IdiomCard({ idiom }: IdiomProps) {
  // Cắt ngắn đoạn nghĩa nếu quá dài (dưới 100 ký tự)
  const shortExplanation = idiom.explanation?.length > 100 
    ? idiom.explanation.substring(0, 100) + "..." 
    : idiom.explanation;

  return (
    <Link href={`/idiom/${idiom.id}`}>
      <div className="flex flex-col p-6 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md transition-shadow cursor-pointer h-full">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-3xl font-bold text-gray-900">{idiom.word}</h3>
          {idiom.hsk_level && (
            <span className="px-2 py-1 text-xs font-semibold text-blue-600 bg-blue-50 rounded-md">
              HSK {idiom.hsk_level}
            </span>
          )}
        </div>
        <p className="text-lg text-red-600 font-medium mb-3">{idiom.pinyin}</p>
        <p className="text-gray-600 text-sm leading-relaxed line-clamp-3">
          {shortExplanation}
        </p>
      </div>
    </Link>
  );
}