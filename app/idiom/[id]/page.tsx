
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SaveButton from "@/components/SaveButton";

// Định nghĩa kiểu dữ liệu cho idiom (14 cột)
interface Idiom {
  id: string | number;
  word: string;
  pinyin: string;
  explanation: string | null;
  char_breakdown: string | null;
  story_cn: string | null;
  story_vi: string | null;
  example_hanzi: string | null;
  example_vi: string | null;
  origin: string | null;
  synonyms: string | null;
  antonyms: string | null;
  confusables: string | null;
  hsk_level?: number | null;
}

// Component con lấy dữ liệu (async)
async function IdiomDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  // Truy vấn Supabase lấy tất cả 14 cột
  const { data: idiom, error } = await supabase
    .from("idioms")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !idiom) {
    console.error("Lỗi lấy chi tiết thành ngữ:", error);
    notFound(); // Trả về trang 404 nếu không tìm thấy
  }

  // Ép kiểu dữ liệu
  const item = idiom as Idiom;

  // Hàm render danh sách từ chuỗi phân tách bằng dấu |
  const renderList = (text: string | null) => {
    if (!text) return null;
    return text.split("|").map((part, index) => (
      <li key={index} className="mb-2 text-gray-700">
        {part.trim()}
      </li>
    ));
  };

  // Hàm render ví dụ (kết hợp hán tự và tiếng Việt)
  const renderExamples = (hanzi: string | null, vi: string | null) => {
    if (!hanzi) return null;
    const hanziArr = hanzi.split("|");
    const viArr = vi ? vi.split("|") : [];

    return hanziArr.map((h, index) => (
      <div
        key={index}
        className="mb-4 p-4 bg-gray-50 rounded-xl border border-gray-100"
      >
        <p className="font-bold text-gray-900 mb-1">{h.trim()}</p>
        <p className="text-gray-600 text-sm italic">
          {viArr[index]?.trim() || ""}
        </p>
      </div>
    ));
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm"
        >
          <span>←</span> Quay lại
        </Link>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-10">
          <header className="mb-10 border-b border-gray-100 pb-8 text-center flex flex-col items-center">
            {/* Nút lưu của B */}
            <SaveButton idiomId={String(item.id)} isSavedInitially={false} />

            <h1 className="mt-4 mb-4 text-5xl font-extrabold tracking-widest text-gray-900 sm:text-7xl">
              {item.word}
            </h1>
            <p className="text-xl font-semibold tracking-wide text-red-500 sm:text-2xl">
              {item.pinyin}
            </p>
            {item.explanation && (
              <p className="mt-4 text-gray-600 text-base max-w-lg mx-auto">
                {item.explanation}
              </p>
            )}
          </header>

          {/* CHIẾT TỰ */}
          {item.char_breakdown && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Chiết tự
              </h2>
              <ul className="list-disc list-inside">
                {renderList(item.char_breakdown)}
              </ul>
            </section>
          )}

          {/* CÂU CHUYỆN */}
          {item.story_vi && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Câu chuyện
              </h2>
              <p className="text-base leading-8 text-gray-600 text-justify">
                {item.story_vi}
              </p>
            </section>
          )}

          {/* VÍ DỤ */}
          {(item.example_hanzi || item.example_vi) && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Ví dụ
              </h2>
              <div>{renderExamples(item.example_hanzi, item.example_vi)}</div>
            </section>
          )}

          {/* NGUỒN GỐC */}
          {item.origin && (
            <section className="mb-8">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
                <span className="h-6 w-1 rounded-full bg-blue-500" />
                Nguồn gốc
              </h2>
              <p className="text-base leading-8 text-gray-600">{item.origin}</p>
            </section>
          )}

          {/* TỪ LIÊN QUAN */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
              <span className="h-6 w-1 rounded-full bg-blue-500" />
              Từ liên quan
            </h2>
            <div className="flex flex-wrap gap-2">
              {item.synonyms?.split(",").map((s, i) => (
                <span
                  key={`syn-${i}`}
                  className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full"
                >
                  {s.trim()}
                </span>
              ))}
              {item.antonyms?.split(",").map((a, i) => (
                <span
                  key={`ant-${i}`}
                  className="px-3 py-1 bg-red-100 text-red-700 text-sm rounded-full"
                >
                  {a.trim()}
                </span>
              ))}
              {item.confusables?.split(",").map((c, i) => (
                <span
                  key={`con-${i}`}
                  className="px-3 py-1 bg-yellow-100 text-yellow-700 text-sm rounded-full"
                >
                  {c.trim()}
                </span>
              ))}
            </div>
          </section>
        </article>
      </div>
    </main>
  );
}

// Component chính bọc trong Suspense
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-center">Đang tải chi tiết...</p>}>
      <IdiomDetail params={params} />
    </Suspense>
  );
}
