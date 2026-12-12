
"use client";

import { use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import SaveButton from "@/components/SaveButton";

export default function IdiomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  // Dữ liệu giả lập 14 cột (để test giao diện trước khi nối DB thật)
  const idiom = {
    id: id,
    word: "亡羊补牢",
    pinyin: "wáng yáng bǔ láo",
    explanation: "Mất bò mới lo làm chuồng...",
    char_breakdown: "亡 (mất) | 羊 (dê) | 补 (sửa) | 牢 (chuồng)",
    story_cn: "从前有个人...",
    story_vi: "Ngày xưa có một người...",
    example_hanzi: "错误已经犯了，现在亡羊补牢还来得及。 | 我们不能总是事后亡羊补牢。 | 亡羊补牢，为时未晚。",
    example_vi: "Sai lầm đã xảy ra rồi, bây giờ sửa chữa vẫn còn kịp. | Chúng ta không thể lúc nào cũng mất bò mới lo làm chuồng. | Mất bò mới lo làm chuồng, vẫn chưa muộn.",
    origin: "Nguồn gốc từ sách Chiến Quốc Sách...",
    synonyms: "知错能改, 改过自新",
    antonyms: "执迷不悟, 一错再错",
    confusables: "亡羊得牛",
  };

  if (!idiom) return notFound();

  // Hàm xử lý tách chuỗi (split) và render
  const renderList = (text: string | null) => {
    if (!text) return null;
    return text.split('|').map((item, index) => (
      <li key={index} className="mb-2 text-gray-700">{item.trim()}</li>
    ));
  };

  const renderExamples = (hanzi: string | null, vi: string | null) => {
    if (!hanzi || !vi) return null;
    const hanziArr = hanzi.split('|');
    const viArr = vi.split('|');
    return hanziArr.map((h, index) => (
      <div key={index} className="mb-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
        <p className="font-bold text-gray-900 mb-1">{h.trim()}</p>
        <p className="text-gray-600 text-sm italic">{viArr[index]?.trim() || ""}</p>
      </div>
    ));
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm">
          <span>←</span> Quay lại
        </Link>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-10">
          <header className="mb-10 border-b border-gray-100 pb-8 text-center flex flex-col items-center">
            {/* NÚT LƯU CỦA B */}
            <SaveButton idiomId={idiom.id} isSavedInitially={false} /> 
            
            <h1 className="mt-4 mb-4 text-5xl font-extrabold tracking-widest text-gray-900 sm:text-7xl">
              {idiom.word}
            </h1>
            <p className="text-xl font-semibold tracking-wide text-red-500 sm:text-2xl">
              {idiom.pinyin}
            </p>
          </header>

          {/* CHIẾT TỰ */}
          {idiom.char_breakdown && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Chiết tự
              </h2>
              <ul className="list-disc list-inside">
                {renderList(idiom.char_breakdown)}
              </ul>
            </section>
          )}

          {/* CÂU CHUYỆN */}
          {idiom.story_vi && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Câu chuyện
              </h2>
              <p className="text-base leading-8 text-gray-600 text-justify">{idiom.story_vi}</p>
            </section>
          )}

          {/* VÍ DỤ */}
          {(idiom.example_hanzi && idiom.example_vi) && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Ví dụ
              </h2>
              <div>{renderExamples(idiom.example_hanzi, idiom.example_vi)}</div>
            </section>
          )}

          {/* NGUỒN GỐC */}
          {idiom.origin && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Nguồn gốc
              </h2>
              <p className="text-base leading-8 text-gray-600">{idiom.origin}</p>
            </section>
          )}

          {/* TỪ LIÊN QUAN (BADGES) */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
              <span className="h-6 w-1 rounded-full bg-blue-500" />
              Từ liên quan
            </h2>
            <div className="flex flex-wrap gap-2">
              {idiom.synonyms?.split(',').map((s, i) => (
                <span key={`syn-${i}`} className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full">{s.trim()}</span>
              ))}
              {idiom.antonyms?.split(',').map((a, i) => (
                <span key={`ant-${i}`} className="px-3 py-1 bg-red-100 text-red-700 text-sm rounded-full">{a.trim()}</span>
              ))}
              {idiom.confusables?.split(',').map((c, i) => (
                <span key={`con-${i}`} className="px-3 py-1 bg-yellow-100 text-yellow-700 text-sm rounded-full">{c.trim()}</span>
              ))}
            </div>
          </section>
        </article>
      </div>
    </main>
  );
}